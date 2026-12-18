/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";
const { createHash } = require("node:crypto");
const { targets } = require("./observe");
const { WATCHDOG_WORKFLOW, REVIEW_QUEUE_WORKFLOW, RECOVERY_FLAGS } = require("./github-metadata");
const settings = require("../../../config/automation-reliability-watchdog.json");

const RECIPIENT = "marcus@supplementscout.co.uk";
const STATE_PATH = "phase-a/notification-state-v1.json";
const RECOVERY_HISTORY_LIMIT = 24;
const RECOVERY_HISTORY = [
  [WATCHDOG_WORKFLOW, "watchdog_recovery"],
  [REVIEW_QUEUE_WORKFLOW, "review_queue_recovery"],
];
const LIMITS = Object.freeze({ stateBytes: 32768, messageBytes: 8192, stateMs: 2000, smtpMs: 7000,
  notificationMs: 14000, handlerMs: 44000, maximumReads: 1, maximumWrites: 2, maximumSends: 1 });
const PROFILES = new Map(targets(settings).filter(p => p.workflow).map(p =>
  [(p.platform ? p.name : String(p.id)) + ":" + p.workflow, p]));
const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const code = value => typeof value === "string" && /^[A-Z][A-Z0-9_]{0,80}$/.test(value);
function isIsoTimestamp(value) {
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}
function recoveryDecision(result) {
  const { status, scheduled_at = null, run_id = null, outcome_recorded = null } = result ?? {};
  if (!code(status) || (scheduled_at !== null && !isIsoTimestamp(scheduled_at))
    || (run_id !== null && (typeof run_id !== "string" || !/^[1-9]\d{0,18}$/.test(run_id)))
    || (outcome_recorded !== null && typeof outcome_recorded !== "boolean")) return null;
  return { status, scheduled_at, run_id, outcome_recorded };
}
function invalid() { throw new Error("NOTIFICATION_STATE_OR_OBSERVATION_INVALID"); }
function profileKey(row) { return (row.retailer_id || row.name) + ":" + row.workflow; }
function notificationConfigurationIssue(env) {
  if (env.VERCEL_ENV !== "production" || env.SCHEDULE_LIVENESS_ENABLED !== "true") return "PRODUCTION_FLAGS";
  if (env.SCHEDULE_SMTP_SENDER_AUTHORIZED !== "true") return "SMTP_SENDER_APPROVAL";
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@supplementscout\.co\.uk$/.test(env.SCHEDULE_SMTP_USER || "")) return "SMTP_USER_FORMAT";
  if (!/^[a-z]{20}$/.test(env.SCHEDULE_SMTP_APP_PASSWORD || "")) return "SMTP_APP_PASSWORD_FORMAT";
  if (!/^store_[a-zA-Z0-9]+$/.test(env.BLOB_STORE_ID || "") || !env.VERCEL_OIDC_TOKEN
    || env.VERCEL_BLOB_RETRIES !== "0" || env.BLOB_READ_WRITE_TOKEN) return "PRIVATE_BLOB_CONFIGURATION";
  return null;
}
function notificationConfiguration(env) {
  if (env.SCHEDULE_NOTIFICATIONS_ENABLED !== "true") return "DISABLED";
  return notificationConfigurationIssue(env) ? "CONFIGURATION_REQUIRED" : "READY";
}
function emptyState() { return { version: 1, observed_at: null, active: {}, pending: null, last_email_hour: null }; }
function validateState(state) {
  if (!state || state.version !== 1 || !state.active || Array.isArray(state.active)
    || Object.keys(state.active).length > PROFILES.size
    || (state.observed_at !== null && !Number.isFinite(Date.parse(state.observed_at)))
    || (state.last_email_hour !== null && !/^\d{4}-\d{2}-\d{2}T\d{2}$/.test(state.last_email_hour))) invalid();
  for (const [key, incident] of Object.entries(state.active)) {
    if (!PROFILES.has(key) || !/^[a-f0-9]{64}$/.test(incident.signature || "") || !code(incident.status)) invalid();
  }
  if (state.pending !== null && (!state.pending || !/^[a-f0-9]{64}$/.test(state.pending.id || "")
    || !["RESERVED", "SMTP_REJECTED", "SMTP_TIMEOUT", "SMTP_OUTCOME_UNKNOWN", "SMTP_NOT_ATTEMPTED"].includes(state.pending.outcome)
    || !Number.isFinite(Date.parse(state.pending.started_at)) || !Array.isArray(state.pending.changes)
    || !state.pending.changes.length || state.pending.changes.length > PROFILES.size)) invalid();
  for (const [, field] of RECOVERY_HISTORY) {
    const history = state[`${field}_history`];
    if (history === undefined) continue;
    if (!Array.isArray(history) || history.length > RECOVERY_HISTORY_LIMIT) invalid();
    let previousAt = "";
    for (const entry of history) {
      if (!isIsoTimestamp(entry?.observed_at) || entry.observed_at <= previousAt
        || !state.observed_at || entry.observed_at > state.observed_at || !recoveryDecision(entry.decision)) invalid();
      previousAt = entry.observed_at;
    }
  }
  if (Buffer.byteLength(JSON.stringify(state)) > LIMITS.stateBytes) invalid();
  return state;
}
function changesFor(report, state, now, coveredWatchdogGap, coveredReviewQueueGap) {
  const observed = Date.parse(report?.observed_at);
  if (report?.scope !== "GITHUB_METADATA_ONLY" || !Number.isFinite(observed) || new Date(observed).toISOString() !== report.observed_at
    || observed > now || now - observed > LIMITS.handlerMs || !Array.isArray(report.observations)
    || report.observations.length > PROFILES.size + 1) invalid();
  const next = { ...state.active }, changes = [], seen = new Set();
  let deferredRecovery = null;
  for (const row of report.observations) {
    if (!row.workflow && row.status === "INTENTIONALLY_NOT_SCHEDULED" && !row.owner_attention_required) continue;
    const key = profileKey(row), profile = PROFILES.get(key);
    if (!profile || seen.has(key) || !code(row.status) || !Array.isArray(row.reasons)
      || row.reasons.length > 16 || !row.reasons.every(code) || typeof row.owner_attention_required !== "boolean"
      || (row.execution !== null && !code(row.execution))
      || (row.publication !== undefined && !["success", "failure", "cancelled", "skipped", "UNKNOWN", "NOT_CONFIGURED"].includes(row.publication))) invalid();
    seen.add(key);
    const reasons = [...new Set(row.reasons)].sort();
    if (row.status === "BROKEN" && row.owner_attention_required && reasons.length === 1) {
      if (coveredWatchdogGap && row.workflow === WATCHDOG_WORKFLOW && reasons[0] === "WATCHDOG_SCHEDULE_BROKEN") {
        deferredRecovery ??= "DEFERRED_WATCHDOG_RECOVERY";
        continue;
      }
      if (coveredReviewQueueGap && row.workflow === REVIEW_QUEUE_WORKFLOW && reasons[0] === "REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN") {
        deferredRecovery ??= "DEFERRED_REVIEW_QUEUE_RECOVERY";
        continue;
      }
    }
    const signature = digest([row.status, row.execution, row.publication || "NOT_CONFIGURED", reasons]);
    const previous = state.active[key];
    if (row.owner_attention_required) {
      next[key] = { signature, status: row.status };
      if (!previous || previous.signature !== signature) changes.push({ key, kind: previous ? "CHANGED" : "NEW",
        status: row.status, execution: row.execution, reasons });
    } else if (previous) {
      // Recovery is limited to complete, selected natural-run metadata, never commercial freshness.
      const complete = ["COMPLETE_SUCCESS", "READ_ONLY_COMPLETE", "METADATA_SUCCESS_NOT_COMMERCIAL_PROOF"].includes(row.execution);
      if (row.status === "HEALTHY" && !reasons.length && complete
        && (!profile.review_publication || row.publication === "success")
        && typeof row.last_scheduled_run_id === "string"
        && /^[1-9]/.test(row.last_scheduled_run_id) && !/[^0-9]/.test(row.last_scheduled_run_id)
        && Number.isFinite(Date.parse(row.last_scheduled_run_created_at))
        && Date.parse(row.last_scheduled_run_created_at) <= observed) {
        delete next[key]; changes.push({ key, kind: "RECOVERED", status: "HEALTHY", execution: row.execution, reasons: [] });
      }
    }
  }
  // A partial report cannot silently remove a previously open incident or claim any recovery.
  if (seen.size !== PROFILES.size) invalid();
  return { next, changes, deferredRecovery };
}
function message(changes, id, sender) {
  const lines = ["SupplementScout Phase A — GitHub schedule metadata", "",
    ...changes.map(c => `${c.kind}: ${PROFILES.get(c.key).name} | ${c.status} | ${c.execution || "UNKNOWN"} | ${c.reasons.join(",")}\nhttps://github.com/SupplementScout/supplementscout/actions/workflows/${PROFILES.get(c.key).workflow}`),
    "", "RECOVERED means verified schedule/execution metadata recovery only.",
    "Commercial offer freshness, source health and publication durability are not verified by this observer.",
    "Inspect the affected workflow/profile in https://github.com/SupplementScout/supplementscout/actions .",
    "Do not run recovery, approve reviews or change data without the existing owner authorization.",
    "SMTP acceptance does not confirm inbox delivery."];
  const text = lines.join("\n");
  if (Buffer.byteLength(text) > LIMITS.messageBytes) invalid();
  return { from: sender, to: RECIPIENT, envelope: { from: sender, to: [RECIPIENT] },
    subject: "SupplementScout Phase A: actionable metadata change", messageId: `<phase-a-${id}@supplementscout.co.uk>`,
    text, disableFileAccess: true, disableUrlAccess: true };
}
function createPrivateJsonBlobStore({ pathname, initialState, validate, maxBytes }, env, sdk = require("@vercel/blob")) {
  const auth = { storeId: env.BLOB_STORE_ID, oidcToken: env.VERCEL_OIDC_TOKEN, access: "private" };
  const invalidState = () => { throw new Error("PRIVATE_BLOB_STATE_INVALID"); };
  return {
    async read(signal) {
      const result = await sdk.get(pathname, { ...auth, useCache: false, abortSignal: signal });
      if (result === null) return { state: initialState(), etag: null };
      if (result.statusCode !== 200 || !result.stream || !result.blob?.etag
        || result.blob.size > maxBytes) invalidState();
      const reader = result.stream.getReader(), chunks = []; let bytes = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          bytes += value.byteLength;
          if (bytes > maxBytes) invalidState();
          chunks.push(Buffer.from(value));
        }
      } finally { await reader.cancel().catch(() => {}); }
      return { state: validate(JSON.parse(Buffer.concat(chunks).toString("utf8"))), etag: result.blob.etag };
    },
    async write(state, etag, signal) {
      validate(state);
      const body = JSON.stringify(state);
      if (Buffer.byteLength(body) > maxBytes || (etag !== null && (typeof etag !== "string" || !etag))) invalidState();
      try {
        const result = await sdk.put(pathname, body, { ...auth, addRandomSuffix: false,
          allowOverwrite: etag !== null, ...(etag !== null ? { ifMatch: etag } : {}),
          contentType: "application/json", cacheControlMaxAge: 60, abortSignal: signal });
        if (!result.etag) invalidState();
        return result.etag;
      } catch (error) {
        // The SDK subclass retains Error.name="Error"; use its supported constructor, not the name.
        if (typeof sdk.BlobPreconditionFailedError === "function" && error instanceof sdk.BlobPreconditionFailedError)
          throw Object.assign(new Error("STATE_CONFLICT"), { code: "STATE_CONFLICT" });
        throw error;
      }
    }
  };
}
function createBlobState(env, sdk) {
  return createPrivateJsonBlobStore({ pathname: STATE_PATH, initialState: emptyState,
    validate: validateState, maxBytes: LIMITS.stateBytes }, env, sdk);
}
function createSmtpSender(env, library = require("nodemailer")) {
  return async (mail, signal) => {
    if (signal.aborted) return "SMTP_NOT_ATTEMPTED";
    if (mail.from !== env.SCHEDULE_SMTP_USER || mail.to !== RECIPIENT || mail.envelope?.from !== mail.from
      || JSON.stringify(mail.envelope?.to) !== JSON.stringify([RECIPIENT])
      || mail.subject !== "SupplementScout Phase A: actionable metadata change"
      || Object.keys(mail).some(key => !["from", "to", "envelope", "subject", "messageId", "text", "disableFileAccess", "disableUrlAccess"].includes(key))) return "SMTP_REJECTED";
    const transport = library.createTransport({ host: "smtp.purelymail.com", port: 465, secure: true,
      tls: { minVersion: "TLSv1.2", rejectUnauthorized: true, servername: "smtp.purelymail.com" },
      auth: { user: env.SCHEDULE_SMTP_USER, pass: env.SCHEDULE_SMTP_APP_PASSWORD },
      pool: false, logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
      connectionTimeout: 3000, greetingTimeout: 2000, dnsTimeout: 2000, socketTimeout: 3000 });
    try {
      const info = await transport.sendMail({ ...mail, signal });
      return info.accepted?.length === 1 && info.accepted[0] === RECIPIENT && !info.rejected?.length
        && /^250[ -]/.test(info.response || "") ? "SMTP_ACCEPTED" : "SMTP_OUTCOME_UNKNOWN";
    } catch (error) {
      if (signal.aborted || ["ETIMEDOUT", "ABORT_ERR"].includes(error.code)) return "SMTP_TIMEOUT";
      return error.responseCode >= 400 && error.responseCode <= 599 && error.command !== "QUIT"
        ? "SMTP_REJECTED" : "SMTP_OUTCOME_UNKNOWN";
    } finally { transport.close(); }
  };
}
async function notify({ report, env, store, send, coveredWatchdogGap, coveredReviewQueueGap, clock = Date.now, deadline = clock() + LIMITS.notificationMs }) {
  const metrics = { state_reads: 0, state_writes: 0, smtp_attempts: 0 };
  const result = (status, extra = {}) => ({ channel: "PURELYMAIL_SMTP", status, delivered: false,
    smtp_accepted: false, inbox_delivery_confirmed: false,
    owner_attention_required: !["DISABLED", "UNCHANGED", "DEFERRED_SAME_HOUR", "DEFERRED_WATCHDOG_RECOVERY", "DEFERRED_REVIEW_QUEUE_RECOVERY",
      "SMTP_ACCEPTED", "STATE_CONFLICT", "STALE_OBSERVATION"].includes(status),
    ...metrics, ...extra });
  const configuration = notificationConfiguration(env);
  if (configuration !== "READY") return result(configuration);
  deadline = Math.min(deadline, clock() + LIMITS.notificationMs);
  // Every I/O has a real abort signal, including SMTP DATA; no detached background send or SDK retry.
  const signal = ms => {
    const left = deadline - clock(); if (left < ms) throw new Error("NOTIFICATION_DEADLINE");
    return AbortSignal.timeout(ms);
  };
  let state, etag;
  try {
    store ||= createBlobState(env); send ||= createSmtpSender(env);
    metrics.state_reads++;
    ({ state, etag } = await store.read(signal(LIMITS.stateMs)));
    validateState(state);
    // An absent object may mean lost incident history. Initialization requires a separate owner action.
    if (etag === null) return result("INITIAL_STATE_REQUIRED");
    if (state.observed_at && Date.parse(state.observed_at) > clock()) invalid();
    if (state.pending) return result("DELIVERY_UNRESOLVED", { outcome: state.pending.outcome, message_id: state.pending.id });
    if (state.observed_at && Date.parse(state.observed_at) >= Date.parse(report.observed_at)) return result("STALE_OBSERVATION");
    const { next, changes, deferredRecovery } = changesFor(report, state, clock(), coveredWatchdogGap, coveredReviewQueueGap);
    const updated = { ...state, observed_at: report.observed_at };
    for (const [workflow, field] of RECOVERY_HISTORY) {
      if (env.SCHEDULE_ADMISSION_ENABLED !== "true" || env[RECOVERY_FLAGS[workflow]] !== "true") continue;
      const decision = recoveryDecision(report[field]);
      const key = `${field}_history`;
      const history = state[key] ?? [];
      if (decision && JSON.stringify(history.at(-1)?.decision) !== JSON.stringify(decision)) {
        updated[key] = [...history.slice(1 - RECOVERY_HISTORY_LIMIT), { observed_at: report.observed_at, decision }];
      }
    }
    const hour = report.observed_at.slice(0, 13);
    if (!changes.length || state.last_email_hour === hour) {
      // Do not acknowledge deferred changes; they remain candidates on the next eligible observation.
      metrics.state_writes++;
      await store.write(updated, etag, signal(LIMITS.stateMs));
      const status = changes.length ? "DEFERRED_SAME_HOUR" : deferredRecovery ?? "UNCHANGED";
      return result(status, { events_count: changes.length });
    }
    const id = digest([report.observed_at, etag, changes]);
    const mail = message(changes, id, env.SCHEDULE_SMTP_USER);
    if (deadline - clock() < LIMITS.stateMs * 2 + LIMITS.smtpMs) return result("NOTIFICATION_DEADLINE");
    updated.pending = { id, started_at: report.observed_at, outcome: "RESERVED", changes };
    updated.last_email_hour = hour;
    metrics.state_writes++;
    etag = await store.write(updated, etag, signal(LIMITS.stateMs)); // CAS BEFORE any SMTP attempt.
    let outcome;
    try {
      const smtpSignal = signal(LIMITS.smtpMs); metrics.smtp_attempts++;
      outcome = await send(mail, smtpSignal);
      if (!["SMTP_ACCEPTED", "SMTP_REJECTED", "SMTP_TIMEOUT", "SMTP_NOT_ATTEMPTED"].includes(outcome)) outcome = "SMTP_OUTCOME_UNKNOWN";
    } catch { outcome = "SMTP_OUTCOME_UNKNOWN"; }
    const completed = outcome === "SMTP_ACCEPTED"
      ? { ...updated, active: next, pending: null }
      : { ...updated, pending: { ...updated.pending, outcome } };
    try {
      metrics.state_writes++;
      await store.write(completed, etag, signal(LIMITS.stateMs));
    } catch {
      return result(outcome === "SMTP_ACCEPTED" ? "SMTP_ACCEPTED_STATE_UNCONFIRMED" : "DELIVERY_STATE_UNCONFIRMED",
        { smtp_accepted: outcome === "SMTP_ACCEPTED", outcome, message_id: id });
    }
    return result(outcome, { smtp_accepted: outcome === "SMTP_ACCEPTED", events_count: changes.length, message_id: id });
  } catch (error) {
    return result(error?.code === "STATE_CONFLICT" ? "STATE_CONFLICT" : "STATE_UNAVAILABLE");
  }
}
module.exports = { RECIPIENT, STATE_PATH, LIMITS, PROFILES, notificationConfiguration, notificationConfigurationIssue, emptyState,
  validateState, changesFor, message, createPrivateJsonBlobStore, createBlobState, createSmtpSender, notify };
