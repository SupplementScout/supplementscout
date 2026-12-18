/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const { createHash } = require("node:crypto");
const { REPOSITORY, WATCHDOG_WORKFLOW, RECOVERY_ACTIVE_STATUSES, createGithubMetadataClient } = require("./github-metadata");
const { PLATFORM_EXECUTION, platformExecutionSucceeded } = require("./observe");
const { assessScheduleRecovery, readScheduleEvidence, recoveryChecks } = require("./recovery-policy");
const { createAdmissionStore, readRecoveryReceipt, reserveScheduleAdmission, recordDispatchOutcome } = require("./recovery-admission");
const config = require("../../../config/automation-reliability-watchdog.json");

const MAX_STAGE_MS = 14000;
const MIN_STAGE_MS = 12000;
const CLAIM_AND_SEND_MS = 6500;
// Two installation tokens, two workflow/definition/history reads, one dispatch, and two active-status scans.
const MAX_RECOVERY_REQUESTS = 9 + 2 * RECOVERY_ACTIVE_STATUSES.length;
const DISPATCH_IN_PROGRESS_MS = 30000;
const ACCEPTED_RECOVERY_GRACE_MS = 30 * 60000;
const CANDIDATE = "CANDIDATE_REQUIRES_SHARED_DURABLE_ADMISSION";
const RACE_STATUSES = new Set(["RECOVERY_ALREADY_COVERED", "ADMISSION_LOST_RACE", "SLOT_ALREADY_ADMITTED", "EXECUTION_COOLDOWN"]);

function workflowDefinitionMatches(definition, expectedSha) {
  if (!/^[a-f0-9]{40}$/.test(expectedSha || "") || definition?.sha !== expectedSha
    || definition.encoding !== "base64" || typeof definition.content !== "string") return false;
  const bytes = Buffer.from(definition.content, "base64");
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex") === expectedSha;
}

async function watchdogCoverage({ store, deadline, clock, evidence, client, scheduledAt }) {
  const receipt = await readRecoveryReceipt(WATCHDOG_WORKFLOW, Date.parse(scheduledAt), { store, clock, deadline });
  if (!receipt) return null;
  const { intent, execution } = receipt;
  if (!intent.outcome) {
    // A duplicate observer can lose the CAS while the other invocation is still sending.
    return clock() - intent.at < DISPATCH_IN_PROGRESS_MS
      ? { status: "WATCHDOG_RECOVERY_PENDING", scheduled_at: scheduledAt } : null;
  }
  const { status, runId, at } = intent.outcome;
  if (status !== "ACCEPTED" || !runId) return null;
  const pending = { status: "WATCHDOG_RECOVERY_PENDING", scheduled_at: scheduledAt, run_id: runId };
  const run = evidence.history.workflow_runs.find(item => String(item.id) === runId);
  if (run && (run.event !== "workflow_dispatch" || run.run_attempt !== 1
    || Date.parse(run.created_at) < Math.floor(intent.at / 1000) * 1000)) return null;
  if (!run || run.status !== "completed") return clock() - at < ACCEPTED_RECOVERY_GRACE_MS ? pending : null;
  if (run.conclusion !== "success" || !execution) return null;

  client.allowRun(run, WATCHDOG_WORKFLOW);
  const { jobs, total_count: count } = await client.fetchJson(
    `https://api.github.com/repos/${REPOSITORY}/actions/runs/${runId}/attempts/1/jobs?per_page=100&page=1`,
  );
  if (!Array.isArray(jobs) || jobs.length !== count || jobs.length > 100 || jobs.some(job =>
    String(job?.run_id) !== runId || job.head_sha !== run.head_sha)) return null;
  return platformExecutionSucceeded(jobs, PLATFORM_EXECUTION.watchdog_schedule)
    ? { status: "WATCHDOG_RECOVERY_VERIFIED", scheduled_at: scheduledAt, run_id: runId } : null;
}

async function recoverWatchdog({ env, clock = Date.now, deadline, fetchImpl, jwtProvider,
  openStore = createAdmissionStore } = {}) {
  if (env.VERCEL_ENV !== "production" || env.SCHEDULE_WATCHDOG_RECOVERY_ENABLED !== "true"
    || env.SCHEDULE_ADMISSION_ENABLED !== "true") return { status: "WATCHDOG_RECOVERY_DISABLED" };

  const check = recoveryChecks(config).find(check => check.workflow === WATCHDOG_WORKFLOW);
  const budget = Math.min(MAX_STAGE_MS, deadline - clock());
  if (!check || !env.VERCEL_OIDC_TOKEN || !Number.isSafeInteger(budget) || budget < MIN_STAGE_MS) {
    return { status: "WATCHDOG_RECOVERY_PREFLIGHT_INCOMPLETE" };
  }
  const recoveryDeadline = clock() + budget;
  const client = createGithubMetadataClient({ workflows: [WATCHDOG_WORKFLOW], watchdogRecovery: true, fetchImpl, clock,
    limits: { requests: MAX_RECOVERY_REQUESTS, bytes: 3 * 1024 * 1024, durationMs: budget, httpMs: 3000 } });
  const read = route => client.fetchJson(`https://api.github.com/${route}`);

  let evidence;
  try {
    await client.authenticate(env, jwtProvider);
    evidence = await readScheduleEvidence(check, read, clock);
  } catch {
    return { status: "WATCHDOG_RECOVERY_METADATA_UNAVAILABLE" };
  }
  const assessment = assessScheduleRecovery(check, evidence);
  const scheduledAt = assessment.candidate_occurrence?.scheduled_at;
  if (!scheduledAt) return { status: assessment.decision };
  if (!workflowDefinitionMatches(evidence.definition, env.SCHEDULE_WATCHDOG_WORKFLOW_BLOB_SHA)) {
    return { status: "WATCHDOG_RECOVERY_WORKFLOW_DRIFT" };
  }

  let store;
  try {
    store = openStore(WATCHDOG_WORKFLOW, env);
  } catch {
    return { status: "WATCHDOG_RECOVERY_CAPABILITY_UNAVAILABLE" };
  }
  const coverage = () => watchdogCoverage({ store, deadline: recoveryDeadline, clock, evidence, client, scheduledAt });
  // Validated run history and the current occurrence are required for both scheduling and alert deferral.
  try {
    const covered = await coverage();
    if (covered) return covered;
  } catch {
    return { status: "WATCHDOG_RECOVERY_EVIDENCE_UNAVAILABLE" };
  }
  if (assessment.decision !== CANDIDATE) return { status: assessment.decision };
  let send;
  try {
    send = await client.prepareWatchdogDispatch(env, jwtProvider);
  } catch {
    return { status: "WATCHDOG_RECOVERY_CAPABILITY_UNAVAILABLE" };
  }
  if (recoveryDeadline - clock() < CLAIM_AND_SEND_MS) return { status: "WATCHDOG_RECOVERY_DEADLINE" };

  // The target or its run history may have changed while the write token was minted.
  const workflowId = evidence.workflow.id;
  try {
    evidence = await readScheduleEvidence(check, read, clock);
  } catch {
    return { status: "WATCHDOG_RECOVERY_METADATA_UNAVAILABLE", scheduled_at: scheduledAt };
  }
  if (evidence.workflow?.id !== workflowId || !workflowDefinitionMatches(evidence.definition, env.SCHEDULE_WATCHDOG_WORKFLOW_BLOB_SHA)) {
    return { status: "WATCHDOG_RECOVERY_WORKFLOW_DRIFT", scheduled_at: scheduledAt };
  }
  const latest = assessScheduleRecovery(check, evidence);
  if (latest.decision !== CANDIDATE) return { status: latest.decision, scheduled_at: scheduledAt };
  if (latest.candidate_occurrence?.scheduled_at !== scheduledAt) return { status: "WATCHDOG_RECOVERY_OCCURRENCE_CHANGED", scheduled_at: scheduledAt };
  if (recoveryDeadline - clock() < CLAIM_AND_SEND_MS) return { status: "WATCHDOG_RECOVERY_DEADLINE", scheduled_at: scheduledAt };

  const reservation = await reserveScheduleAdmission(WATCHDOG_WORKFLOW,
    { kind: "dispatch", occurrence: Date.parse(scheduledAt) }, { store, clock });
  if (reservation.status !== "DISPATCH_RESERVED") {
    const covered = RACE_STATUSES.has(reservation.status) ? await coverage().catch(() => null) : null;
    return covered || { status: reservation.status, scheduled_at: scheduledAt };
  }

  // Once committed, including an ambiguous HTTP outcome, the same occurrence cannot send again.
  const sent = await send(reservation.record.dispatchId).catch(() => null);
  const outcome = { status: sent ? "ACCEPTED" : "UNCONFIRMED", runId: sent?.runId ?? null };
  const recorded = await recordDispatchOutcome(WATCHDOG_WORKFLOW, reservation.record.dispatchId, outcome,
    { store, clock, deadline: recoveryDeadline });
  return { status: sent ? "WATCHDOG_DISPATCH_ACCEPTED" : "WATCHDOG_DISPATCH_UNCONFIRMED", scheduled_at: scheduledAt,
    run_id: outcome.runId, outcome_recorded: recorded };
}

function coversWatchdogGap(recovery) {
  return recovery?.status === "WATCHDOG_RECOVERY_PENDING" || recovery?.status === "WATCHDOG_RECOVERY_VERIFIED"
    || (recovery?.status === "WATCHDOG_DISPATCH_ACCEPTED" && recovery.outcome_recorded === true
      && typeof recovery.run_id === "string" && /^[1-9]\d{0,18}$/.test(recovery.run_id));
}

module.exports = { recoverWatchdog, coversWatchdogGap };
