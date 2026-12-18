/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const { createHash } = require("node:crypto");
const { REPOSITORY, WATCHDOG_WORKFLOW, REVIEW_QUEUE_WORKFLOW, recoveryMode, RECOVERY_ACTIVE_STATUSES,
  createGithubMetadataClient } = require("./github-metadata");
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

async function recoveryCoverage({ check, prefix, store, deadline, clock, evidence, client, scheduledAt }) {
  const receipt = await readRecoveryReceipt(check.workflow, Date.parse(scheduledAt), { store, clock, deadline });
  if (!receipt) return null;
  const { intent, execution } = receipt;
  if (check.workflow === REVIEW_QUEUE_WORKFLOW && intent.batchRecovery !== true) return null;
  if (intent.admissionOnly === true) {
    return { status: "REVIEW_QUEUE_ADMISSION_ONLY_RESERVED", scheduled_at: scheduledAt,
      run_id: intent.outcome?.runId ?? null };
  }
  if (!intent.outcome) {
    // A duplicate observer can lose the CAS while the other invocation is still sending.
    return clock() - intent.at < DISPATCH_IN_PROGRESS_MS
      ? { status: `${prefix}_RECOVERY_PENDING`, scheduled_at: scheduledAt } : null;
  }
  const { status, runId, at } = intent.outcome;
  if (status !== "ACCEPTED" || !runId) return null;
  const pending = { status: `${prefix}_RECOVERY_PENDING`, scheduled_at: scheduledAt, run_id: runId };
  const run = evidence.history.workflow_runs.find(item => String(item.id) === runId);
  if (run && (run.event !== "workflow_dispatch" || run.run_attempt !== 1
    || Date.parse(run.created_at) < Math.floor(intent.at / 1000) * 1000)) return null;
  if (!run || run.status !== "completed") return clock() - at < ACCEPTED_RECOVERY_GRACE_MS ? pending : null;
  if (run.conclusion !== "success" || !execution) return null;

  client.allowRun(run, check.workflow);
  const { jobs, total_count: count } = await client.fetchJson(
    `https://api.github.com/repos/${REPOSITORY}/actions/runs/${runId}/attempts/1/jobs?per_page=100&page=1`,
  );
  if (!Array.isArray(jobs) || jobs.length !== count || jobs.length > 100 || jobs.some(job =>
    String(job?.run_id) !== runId || job.head_sha !== run.head_sha)) return null;
  return platformExecutionSucceeded(jobs, PLATFORM_EXECUTION[check.id])
    ? { status: `${prefix}_RECOVERY_VERIFIED`, scheduled_at: scheduledAt, run_id: runId } : null;
}

async function recoverWorkflow(workflow, { env, clock = Date.now, deadline, fetchImpl, jwtProvider,
  openStore = createAdmissionStore } = {}) {
  const reviewQueue = workflow === REVIEW_QUEUE_WORKFLOW;
  const prefix = reviewQueue ? "REVIEW_QUEUE" : "WATCHDOG";
  const mode = recoveryMode(env, workflow);
  if (env.VERCEL_ENV !== "production" || !mode
    || env.SCHEDULE_ADMISSION_ENABLED !== "true") return { status: `${prefix}_RECOVERY_DISABLED` };

  const expectedSha = reviewQueue ? env.SCHEDULE_REVIEW_QUEUE_WORKFLOW_BLOB_SHA : env.SCHEDULE_WATCHDOG_WORKFLOW_BLOB_SHA;
  const check = recoveryChecks(config).find(check => check.workflow === workflow);
  const budget = Math.min(MAX_STAGE_MS, deadline - clock());
  if (!check || !env.VERCEL_OIDC_TOKEN || !Number.isSafeInteger(budget) || budget < MIN_STAGE_MS) {
    return { status: `${prefix}_RECOVERY_PREFLIGHT_INCOMPLETE` };
  }
  const recoveryDeadline = clock() + budget;
  const client = createGithubMetadataClient({ workflows: [workflow], recoveryWorkflow: workflow, fetchImpl, clock,
    limits: { requests: MAX_RECOVERY_REQUESTS, bytes: 3 * 1024 * 1024, durationMs: budget, httpMs: 3000 } });
  const read = route => client.fetchJson(`https://api.github.com/${route}`);

  let evidence;
  try {
    await client.authenticate(env, jwtProvider);
    evidence = await readScheduleEvidence(check, read, clock);
  } catch {
    return { status: `${prefix}_RECOVERY_METADATA_UNAVAILABLE` };
  }
  const assessment = assessScheduleRecovery(check, evidence);
  const scheduledAt = assessment.candidate_occurrence?.scheduled_at;
  if (!scheduledAt) return { status: assessment.decision };
  if (!workflowDefinitionMatches(evidence.definition, expectedSha)) {
    return { status: `${prefix}_RECOVERY_WORKFLOW_DRIFT` };
  }

  let store;
  try {
    store = openStore(workflow, env);
  } catch {
    return { status: `${prefix}_RECOVERY_CAPABILITY_UNAVAILABLE` };
  }
  const coverage = () => recoveryCoverage({ check, prefix, store, deadline: recoveryDeadline, clock, evidence, client, scheduledAt });
  // Validated run history and the current occurrence are required for both scheduling and alert deferral.
  try {
    const covered = await coverage();
    if (covered) return covered;
  } catch {
    return { status: `${prefix}_RECOVERY_EVIDENCE_UNAVAILABLE` };
  }
  if (assessment.decision !== CANDIDATE) return { status: assessment.decision };
  let send;
  try {
    send = await client.prepareRecoveryDispatch(env, jwtProvider);
  } catch {
    return { status: `${prefix}_RECOVERY_CAPABILITY_UNAVAILABLE` };
  }
  if (recoveryDeadline - clock() < CLAIM_AND_SEND_MS) return { status: `${prefix}_RECOVERY_DEADLINE` };

  // The target or its run history may have changed while the write token was minted.
  const workflowId = evidence.workflow.id;
  try {
    evidence = await readScheduleEvidence(check, read, clock);
  } catch {
    return { status: `${prefix}_RECOVERY_METADATA_UNAVAILABLE`, scheduled_at: scheduledAt };
  }
  if (evidence.workflow?.id !== workflowId || !workflowDefinitionMatches(evidence.definition, expectedSha)) {
    return { status: `${prefix}_RECOVERY_WORKFLOW_DRIFT`, scheduled_at: scheduledAt };
  }
  const latest = assessScheduleRecovery(check, evidence);
  if (latest.decision !== CANDIDATE) return { status: latest.decision, scheduled_at: scheduledAt };
  if (latest.candidate_occurrence?.scheduled_at !== scheduledAt) return { status: `${prefix}_RECOVERY_OCCURRENCE_CHANGED`, scheduled_at: scheduledAt };
  if (recoveryDeadline - clock() < CLAIM_AND_SEND_MS) return { status: `${prefix}_RECOVERY_DEADLINE`, scheduled_at: scheduledAt };

  const reservation = await reserveScheduleAdmission(workflow, {
    kind: "dispatch",
    occurrence: Date.parse(scheduledAt),
    ...(reviewQueue ? { batchRecovery: true } : {}),
    ...(mode === "admission-only" ? { admissionOnly: true } : {}),
  }, { store, clock });
  if (reservation.status !== "DISPATCH_RESERVED") {
    const covered = RACE_STATUSES.has(reservation.status) ? await coverage().catch(() => null) : null;
    return covered || { status: reservation.status, scheduled_at: scheduledAt };
  }

  // Once committed, including an ambiguous HTTP outcome, the same occurrence cannot send again.
  const sent = await send(reservation.record.dispatchId).catch(() => null);
  const outcome = { status: sent ? "ACCEPTED" : "UNCONFIRMED", runId: sent?.runId ?? null };
  const recorded = await recordDispatchOutcome(workflow, reservation.record.dispatchId, outcome,
    { store, clock, deadline: recoveryDeadline });
  const resultPrefix = mode === "admission-only" ? "REVIEW_QUEUE_ADMISSION_ONLY" : prefix;
  return { status: `${resultPrefix}_DISPATCH_${sent ? "ACCEPTED" : "UNCONFIRMED"}`, scheduled_at: scheduledAt,
    run_id: outcome.runId, outcome_recorded: recorded };
}

function coversWatchdogGap(recovery) {
  return recovery?.status === "WATCHDOG_RECOVERY_PENDING" || coversConfirmedGap(recovery, "WATCHDOG");
}

function coversConfirmedGap(recovery, prefix) {
  return typeof recovery?.run_id === "string" && /^[1-9]\d{0,18}$/.test(recovery.run_id)
    && (recovery.status === `${prefix}_RECOVERY_PENDING` || recovery.status === `${prefix}_RECOVERY_VERIFIED`
      || (recovery.status === `${prefix}_DISPATCH_ACCEPTED` && recovery.outcome_recorded === true));
}

module.exports = {
  recoverWatchdog: options => recoverWorkflow(WATCHDOG_WORKFLOW, options),
  recoverReviewQueue: options => recoverWorkflow(REVIEW_QUEUE_WORKFLOW, options),
  coversWatchdogGap,
  coversReviewQueueGap: recovery => coversConfirmedGap(recovery, "REVIEW_QUEUE"),
};
