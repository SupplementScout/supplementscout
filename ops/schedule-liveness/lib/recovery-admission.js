/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const { randomUUID } = require("node:crypto");
const { createPrivateJsonBlobStore } = require("./notifications");
const { REVIEW_QUEUE_WORKFLOW: WORKER } = require("./github-metadata");
const config = require("../../../config/automation-reliability-watchdog.json");

const MINUTE_MS = 60000;
const MINIMUM_EXECUTION_GAP_MS = 15 * MINUTE_MS;
const MAX_RECORDS = 32;
const STORE_DEADLINE_MS = 3500;
const RUN_ID = /^[1-9]\d{0,18}$/;
const DISPATCH_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const ENTRIES = new Map([
  [config.independent_schedule_liveness.watchdog.workflow, {
    offset: 11, cadence: config.independent_schedule_liveness.watchdog.cadence_minutes,
    horizon: 2 * config.independent_schedule_liveness.watchdog.cadence_minutes,
  }],
  ...config.platform_checks.filter(check => check.id === "review_queue_worker_schedule")
    .map(check => [check.workflow, { offset: 8, cadence: check.cadence_minutes, horizon: check.delayed_max_age_minutes }]),
]);
const RECOVERY_WORKFLOWS = Object.freeze([...ENTRIES.keys()]);

function supportsExecutionEvent(workflow, event) {
  return ENTRIES.has(workflow) && (["schedule", "workflow_dispatch"].includes(event)
    || (workflow === WORKER && event === "workflow_run"));
}

function currentSlot(policy, time) {
  const minutes = Math.floor(time / MINUTE_MS) - policy.offset;
  return (minutes - (minutes % policy.cadence) + policy.offset) * MINUTE_MS;
}

function timestamp(value) {
  return Number.isSafeInteger(value) && value > 0 && value < 8.64e15;
}

function validSlot(slot, policy) {
  return timestamp(slot) && slot === currentSlot(policy, slot);
}

function validId(value, pattern) {
  return typeof value === "string" && pattern.test(value);
}

function validDispatchOutcome(outcome, intent) {
  return !!outcome && ["ACCEPTED", "UNCONFIRMED"].includes(outcome.status)
    && timestamp(outcome.at) && outcome.at >= intent.at
    && (outcome.runId === null || (outcome.status === "ACCEPTED" && validId(outcome.runId, RUN_ID)));
}

function validRecoveryScope(requestId, batchRecovery, exactOrBatch) {
  if (batchRecovery !== undefined) return exactOrBatch && batchRecovery === true && requestId === undefined;
  return exactOrBatch ? validId(requestId, DISPATCH_ID) : requestId === undefined;
}

function validateLedger(state, workflow, policy) {
  const records = state?.records;
  if (state?.version !== 1 || state.workflow !== workflow || !Array.isArray(records) || records.length > MAX_RECORDS) {
    throw new Error("RECOVERY_LEDGER_INVALID");
  }
  let previousAt = 0;
  for (const record of records) {
    if (!timestamp(record?.at) || record.at < previousAt || !validSlot(record.slot, policy)
      || record.slot !== currentSlot(policy, record.at)
      || (record.admissionOnly !== undefined && (record.admissionOnly !== true || record.batchRecovery !== true))) {
      throw new Error("RECOVERY_LEDGER_INVALID");
    }
    if (record.kind === "dispatch") {
      if (!validId(record.dispatchId, DISPATCH_ID) || !validSlot(record.occurrence, policy) || record.occurrence > record.slot
        || !validRecoveryScope(record.requestId, record.batchRecovery, workflow === WORKER)
        || (record.outcome !== undefined && !validDispatchOutcome(record.outcome, record))) {
        throw new Error("RECOVERY_LEDGER_INVALID");
      }
    } else if (!supportsExecutionEvent(workflow, record.kind) || !validId(record.runId, RUN_ID)
      || (record.kind === "workflow_dispatch" && !validId(record.dispatchId, DISPATCH_ID))
      || (record.batchRecovery !== undefined && (workflow !== WORKER || record.kind !== "workflow_dispatch" || record.batchRecovery !== true))) {
      throw new Error("RECOVERY_LEDGER_INVALID");
    }
    previousAt = record.at;
  }
  return state;
}

function createAdmissionStore(workflow, env, sdk) {
  const policy = ENTRIES.get(workflow);
  if (!policy || !/^store_[a-zA-Z0-9]+$/.test(env.BLOB_STORE_ID || "") || !env.VERCEL_OIDC_TOKEN
    || env.VERCEL_BLOB_RETRIES !== "0" || env.BLOB_READ_WRITE_TOKEN) throw new Error("RECOVERY_STORE_CONFIGURATION_REQUIRED");
  return createPrivateJsonBlobStore({ pathname: `phase-b/admission/${workflow}.json`, initialState: () => null,
    validate: state => validateLedger(state, workflow, policy), maxBytes: 16384 }, env, sdk);
}

async function readRecoveryReceipt(workflow, occurrence, { store, clock, deadline }) {
  const policy = ENTRIES.get(workflow);
  const budget = Math.min(2000, deadline - clock());
  if (!policy || !validSlot(occurrence, policy) || !Number.isSafeInteger(budget) || budget < 1) return null;
  const signal = AbortSignal.timeout(budget);
  const { state, etag } = await store.read(signal);
  if (!etag || signal.aborted) return null;
  const { records } = validateLedger(state, workflow, policy);
  const intent = records.findLast(record => record.kind === "dispatch" && record.occurrence === occurrence);
  if (!intent || intent.at > clock() || intent.outcome?.at > clock()) return null;
  const execution = records.find(record => record.kind === "workflow_dispatch" && record.dispatchId === intent.dispatchId
    && record.runId === intent.outcome?.runId && record.batchRecovery === intent.batchRecovery && record.admissionOnly === intent.admissionOnly
    && record.at >= intent.at && record.at <= clock());
  return { intent, execution };
}

async function recoveryOverlap(lastExecution, createdAt, readCompletion, clock) {
  let completedAt;
  try {
    completedAt = await readCompletion(lastExecution.runId);
  } catch {
    return "RECOVERY_COMPLETION_UNVERIFIED";
  }
  if (completedAt === null) return "RECOVERY_STILL_RUNNING";
  if (!timestamp(completedAt) || completedAt < Math.floor(lastExecution.at / 1000) * 1000 || completedAt > clock()) {
    return "RECOVERY_COMPLETION_UNVERIFIED";
  }
  return createdAt <= completedAt ? "NATIVE_RUN_OVERLAPPED_RECOVERY" : null;
}

// The caller must verify the workflow identity and fresh GitHub metadata before invoking this gate.
// Every admitted event is recorded with an origin read and a conditional write before it can execute.
async function reserveScheduleAdmission(workflow, command, { store, clock = Date.now, readRecoveryCompletion } = {}) {
  const policy = ENTRIES.get(workflow);
  const now = clock();
  if (!policy || !timestamp(now)) return { status: "INVALID_ADMISSION_REQUEST" };
  const slot = currentSlot(policy, now);
  const { kind, occurrence, runId, createdAt, dispatchId, requestId, batchRecovery, admissionOnly } = command || {};
  if (!validRecoveryScope(requestId, batchRecovery, workflow === WORKER && ["dispatch", "workflow_dispatch"].includes(kind))
    || (admissionOnly !== undefined && (kind !== "dispatch" || admissionOnly !== true || batchRecovery !== true))) {
    return { status: "INVALID_ADMISSION_REQUEST" };
  }
  if (kind === "dispatch") {
    if (!validSlot(occurrence, policy) || occurrence > slot || now - occurrence > policy.horizon * MINUTE_MS) {
      return { status: "INVALID_ADMISSION_REQUEST" };
    }
  } else if (!supportsExecutionEvent(workflow, kind) || !validId(runId, RUN_ID)
    || !timestamp(createdAt) || createdAt > now || now - createdAt >= policy.cadence * MINUTE_MS
    || (kind === "workflow_dispatch" && !validId(dispatchId, DISPATCH_ID))) {
    return { status: "INVALID_ADMISSION_REQUEST" };
  }

  const storageDeadline = performance.now() + STORE_DEADLINE_MS;
  const signal = AbortSignal.timeout(STORE_DEADLINE_MS);
  const storageExpired = () => signal.aborted || performance.now() >= storageDeadline;
  try {
    const { state, etag } = await store.read(signal);
    if (storageExpired()) return { status: "ADMISSION_STORAGE_UNAVAILABLE" };
    if (typeof etag !== "string" || !etag) return { status: "RECOVERY_LEDGER_NOT_INITIALIZED" };
    const { records } = validateLedger(state, workflow, policy);
    if (records.at(-1)?.at > now) return { status: "ADMISSION_CLOCK_OUT_OF_ORDER" };

    const lastExecution = records.findLast(record => record.kind !== "dispatch");
    if (lastExecution?.slot === slot) return { status: "SLOT_ALREADY_ADMITTED" };
    if (lastExecution && now - lastExecution.at < MINIMUM_EXECUTION_GAP_MS) return { status: "EXECUTION_COOLDOWN" };

    let record;
    if (kind === "dispatch") {
      if ((lastExecution && lastExecution.slot >= occurrence) || records.some(item => item.kind === "dispatch"
        && (item.occurrence >= occurrence || item.slot === slot))) return { status: "RECOVERY_ALREADY_COVERED" };
      record = { kind, slot, at: now, occurrence, dispatchId: randomUUID(),
        ...(requestId ? { requestId } : {}), ...(batchRecovery ? { batchRecovery } : {}), ...(admissionOnly ? { admissionOnly } : {}) };
    } else {
      if (records.some(item => item.runId === runId)) return { status: "RUN_ALREADY_ADMITTED" };
      if (kind === "schedule" && currentSlot(policy, createdAt) !== slot) return { status: "NATIVE_RUN_OUTSIDE_SLOT" };
      if (kind !== "workflow_dispatch" && lastExecution?.kind === "workflow_dispatch") {
        // GitHub can queue the native run behind recovery across a schedule boundary.
        // Keep the original ETag and deadline across the completion lookup.
        const overlap = await recoveryOverlap(lastExecution, createdAt, readRecoveryCompletion, clock);
        if (overlap) return { status: overlap };
        if (currentSlot(policy, clock()) !== slot) return { status: "NATIVE_RUN_OUTSIDE_SLOT" };
      }
      let intent;
      if (kind === "workflow_dispatch") {
        intent = records.find(item => item.kind === "dispatch" && item.dispatchId === dispatchId);
        if (!intent || intent.slot !== slot || intent.requestId !== requestId || intent.batchRecovery !== batchRecovery
          || createdAt < Math.floor(intent.at / 1000) * 1000
          || (intent.outcome?.runId && intent.outcome.runId !== runId)) {
          return { status: "RECOVERY_DISPATCH_INTENT_REQUIRED" };
        }
        if (workflow === WORKER) {
          if (!intent.outcome) return { status: "RECOVERY_DISPATCH_RECEIPT_PENDING" };
          if (intent.outcome.status !== "ACCEPTED" || intent.outcome.runId !== runId) {
            return { status: "RECOVERY_DISPATCH_INTENT_REQUIRED" };
          }
        }
      }
      record = { kind, slot, at: now, runId, ...(kind === "workflow_dispatch" ? { dispatchId } : {}),
        ...(batchRecovery ? { batchRecovery } : {}), ...(intent?.admissionOnly ? { admissionOnly: true } : {}) };
    }

    const next = { ...state, records: [...records.slice(1 - MAX_RECORDS), record] };
    if (storageExpired()) return { status: "ADMISSION_STORAGE_UNAVAILABLE" };
    const written = await store.write(next, etag, signal);
    if (storageExpired() || typeof written !== "string" || !written || written === etag) return { status: "ADMISSION_WRITE_UNCONFIRMED" };
    return { status: kind === "dispatch" ? "DISPATCH_RESERVED" : "EXECUTION_RESERVED", record };
  } catch (error) {
    return { status: error?.code === "STATE_CONFLICT" ? "ADMISSION_LOST_RACE" : "ADMISSION_STORAGE_UNAVAILABLE" };
  }
}

async function recordDispatchOutcome(workflow, dispatchId, result, { store, clock = Date.now, deadline } = {}) {
  const policy = ENTRIES.get(workflow);
  const now = clock();
  const budget = Math.min(STORE_DEADLINE_MS, deadline - now);
  if (!policy || !validId(dispatchId, DISPATCH_ID) || !Number.isSafeInteger(budget) || budget < 1) return false;
  const signal = AbortSignal.timeout(budget);
  for (let attempt = 0; attempt < 2 && !signal.aborted; attempt++) {
    try {
      const { state, etag } = await store.read(signal);
      if (!etag || signal.aborted) return false;
      const { records } = validateLedger(state, workflow, policy);
      const index = records.findIndex(record => record.kind === "dispatch" && record.dispatchId === dispatchId);
      if (index < 0 || records[index].outcome !== undefined) return false;
      const outcome = { status: result.status, runId: result.runId, at: now };
      if (!validDispatchOutcome(outcome, records[index])) return false;
      const next = { ...state, records: records.with(index, { ...records[index], outcome }) };
      const written = await store.write(next, etag, signal);
      return !signal.aborted && typeof written === "string" && !!written && written !== etag;
    } catch (error) {
      // GitHub can start the admitted run before the sender records its response.
      // An explicit ETag conflict allows one fresh read within the same deadline.
      if (error?.code !== "STATE_CONFLICT") return false;
    }
  }
  return false;
}

module.exports = { RECOVERY_WORKFLOWS, supportsExecutionEvent, createAdmissionStore, readRecoveryReceipt, reserveScheduleAdmission, recordDispatchOutcome };
