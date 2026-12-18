/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const { createHash } = require("node:crypto");
const { REPOSITORY, WATCHDOG_WORKFLOW, createGithubMetadataClient } = require("./github-metadata");
const { assessScheduleRecovery, readScheduleEvidence, recoveryChecks } = require("./recovery-policy");
const { createAdmissionStore, reserveScheduleAdmission, recordDispatchOutcome } = require("./recovery-admission");
const config = require("../../../config/automation-reliability-watchdog.json");

const MAX_STAGE_MS = 14000;
const MIN_STAGE_MS = 12000;
const CLAIM_AND_SEND_MS = 6500;

function workflowDefinitionMatches(definition, expectedSha) {
  if (!/^[a-f0-9]{40}$/.test(expectedSha || "") || definition?.sha !== expectedSha
    || definition.encoding !== "base64" || typeof definition.content !== "string") return false;
  const bytes = Buffer.from(definition.content, "base64");
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex") === expectedSha;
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
    limits: { requests: 11, bytes: 3 * 1024 * 1024, durationMs: budget, httpMs: 3000 } });

  let evidence;
  try {
    await client.authenticate(env, jwtProvider);
    evidence = await readScheduleEvidence(check, route => client.fetchJson(`https://api.github.com/${route}`), clock);
  } catch {
    return { status: "WATCHDOG_RECOVERY_METADATA_UNAVAILABLE" };
  }
  const assessment = assessScheduleRecovery(check, evidence);
  if (assessment.decision !== "CANDIDATE_REQUIRES_SHARED_DURABLE_ADMISSION") return { status: assessment.decision };
  if (!workflowDefinitionMatches(evidence.definition, env.SCHEDULE_WATCHDOG_WORKFLOW_BLOB_SHA)) {
    return { status: "WATCHDOG_RECOVERY_WORKFLOW_DRIFT" };
  }

  let send;
  let store;
  try {
    store = openStore(WATCHDOG_WORKFLOW, env);
    send = await client.prepareWatchdogDispatch(env, jwtProvider);
  } catch {
    return { status: "WATCHDOG_RECOVERY_CAPABILITY_UNAVAILABLE" };
  }
  if (recoveryDeadline - clock() < CLAIM_AND_SEND_MS) return { status: "WATCHDOG_RECOVERY_DEADLINE" };

  const scheduledAt = assessment.candidate_occurrence.scheduled_at;
  const reservation = await reserveScheduleAdmission(WATCHDOG_WORKFLOW,
    { kind: "dispatch", occurrence: Date.parse(scheduledAt) }, { store, clock });
  if (reservation.status !== "DISPATCH_RESERVED") return { status: reservation.status, scheduled_at: scheduledAt };

  // Once committed, including an ambiguous HTTP outcome, the same occurrence cannot send again.
  const sent = await send(reservation.record.dispatchId).catch(() => null);
  const outcome = { status: sent ? "ACCEPTED" : "UNCONFIRMED", runId: sent?.runId ?? null };
  const recorded = await recordDispatchOutcome(WATCHDOG_WORKFLOW, reservation.record.dispatchId, outcome,
    { store, clock, deadline: recoveryDeadline });
  return { status: sent ? "WATCHDOG_DISPATCH_ACCEPTED" : "WATCHDOG_DISPATCH_UNCONFIRMED", scheduled_at: scheduledAt,
    run_id: outcome.runId, outcome_recorded: recorded };
}

module.exports = { recoverWatchdog };
