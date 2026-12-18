"use strict";

const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { REPOSITORY } = require("../ops/schedule-liveness/lib/github-metadata");
const { workflowLivenessResult } = require("./lib/automation-schedule-liveness");
const config = require("../config/automation-reliability-watchdog.json");

const BRANCH = "main";
const ACTIVE_STATUSES = ["requested", "waiting", "pending", "queued", "in_progress"];
const TERMINAL_STATUS = "completed";
const MAXIMUM_READ_WINDOW_MS = 30000;
const HISTORY_LIMIT = 100;
const MINUTE_MS = 60000;
const runFile = promisify(execFile);

function recoveryChecks(settings) {
  const watchdog = settings.independent_schedule_liveness.watchdog;
  return [
    {
      id: "watchdog_schedule",
      type: "workflow_liveness",
      workflow: watchdog.workflow,
      expected_event: "schedule",
      cadence_minutes: watchdog.cadence_minutes,
      healthy_max_age_minutes: watchdog.cadence_minutes,
      delayed_max_age_minutes: 2 * watchdog.cadence_minutes,
    },
    ...settings.platform_checks.filter(check => check.type === "workflow_liveness"),
  ];
}

function completeListing(page, limit, workflowId, checkedAt, expectedStatus, oldestTime) {
  const count = page?.total_count;
  const runs = page?.workflow_runs;
  if (!Number.isSafeInteger(count) || count < 0 || !Array.isArray(runs)
    || runs.length !== Math.min(count, limit) || (!expectedStatus && count !== runs.length)) {
    throw Error("INCOMPLETE_RUN_LIST");
  }
  const ids = new Set();
  for (const run of runs) {
    const id = String(run?.id);
    const created = Date.parse(run?.created_at);
    const validStatus = run?.status === TERMINAL_STATUS || ACTIVE_STATUSES.includes(run?.status);
    if (!/^[1-9][0-9]*$/.test(id) || ids.has(id) || run.workflow_id !== workflowId
      || run.head_branch !== BRANCH || run.head_repository?.full_name !== REPOSITORY
      || !/^[a-z_]+$/.test(run.event || "") || !validStatus
      || (expectedStatus && run.status !== expectedStatus)
      || !Number.isFinite(created) || created > checkedAt || created < oldestTime
      || (run.status === TERMINAL_STATUS && !/^[a-z_]+$/.test(run.conclusion || ""))) {
      throw Error("UNBOUND_RUN_METADATA");
    }
    ids.add(id);
  }
  return runs;
}

function expectedRecoveryOccurrence(check, definition, checkedAt) {
  if (definition?.path !== `.github/workflows/${check.workflow}` || definition.type !== "file"
    || definition.encoding !== "base64" || !/^[a-f0-9]{40}$/.test(definition.sha || "")
    || !Number.isSafeInteger(definition.size) || definition.size < 1 || definition.size > 256 * 1024
    || typeof definition.content !== "string") return null;
  const bytes = Buffer.from(definition.content, "base64");
  if (bytes.length !== definition.size) return null;

  const lines = bytes.toString("utf8").split(/\r?\n/);
  const triggerStart = lines.indexOf("on:");
  if (triggerStart < 0 || lines.lastIndexOf("on:") !== triggerStart) return null;
  const triggerEnd = lines.findIndex((line, index) => index > triggerStart && /^[^\s#]/.test(line));
  const triggers = lines.slice(triggerStart + 1, triggerEnd === -1 ? undefined : triggerEnd);
  const scheduleStart = triggers.indexOf("  schedule:");
  if (scheduleStart < 0 || triggers.lastIndexOf("  schedule:") !== scheduleStart) return null;
  const scheduleEnd = triggers.findIndex((line, index) => index > scheduleStart && /^  [^\s#]/.test(line));
  const schedule = triggers.slice(scheduleStart + 1, scheduleEnd === -1 ? undefined : scheduleEnd)
    .filter(line => line.trim() && !line.trimStart().startsWith("#"));
  if (schedule.length !== 1) return null;

  // Both platform workflows use one UTC entry and an evenly spaced daily cadence.
  const entry = schedule[0].match(/^    - cron: (["'])([0-9,]+) (\*|\*\/[0-9]+) \* \* \*\1$/);
  if (!entry) return null;
  const minutes = entry[2].split(",").map(Number);
  const hourStep = entry[3] === "*" ? 1 : Number(entry[3].slice(2));
  if (!hourStep || 24 % hourStep || minutes.some(minute => minute > 59)) return null;

  const occurrences = [];
  for (let hour = 0; hour < 24; hour += hourStep) {
    for (const minute of minutes) occurrences.push(hour * 60 + minute);
  }
  if (occurrences.some((minute, index) => {
    const next = occurrences[index + 1] ?? 1440 + occurrences[0];
    return next - minute !== check.cadence_minutes;
  })) return null;

  const allowance = check.delayed_max_age_minutes - check.healthy_max_age_minutes;
  const cutoff = Math.floor(checkedAt / MINUTE_MS) - allowance;
  const day = Math.floor(cutoff / 1440) * 1440;
  const elapsed = cutoff - day;
  const latest = occurrences.findLast(minute => minute <= elapsed) ?? occurrences.at(-1) - 1440;
  return {
    scheduled_at: new Date((day + latest) * MINUTE_MS).toISOString(),
    workflow_blob_sha: definition.sha,
    delay_allowance_minutes: allowance,
  };
}

function assessScheduleRecovery(check, evidence) {
  const base = { workflow: check.workflow, dispatch_allowed: false };
  const hold = (decision, extra = {}) => ({ ...base, decision, ...extra });
  if (evidence?.workflow?.state !== "active") return hold("HOLD_WORKFLOW_INACTIVE_OR_UNKNOWN");

  const validPolicy = [check.cadence_minutes, check.healthy_max_age_minutes, check.delayed_max_age_minutes]
    .every(value => Number.isSafeInteger(value) && value > 0)
    && check.expected_event === "schedule"
    && check.healthy_max_age_minutes < check.delayed_max_age_minutes;
  const { workflow, startedAt, checkedAt, historySince } = evidence;
  const validEvidence = Number.isSafeInteger(workflow.id) && workflow.id > 0
    && workflow.path === `.github/workflows/${check.workflow}`
    && [startedAt, checkedAt, historySince].every(value => Number.isSafeInteger(value) && value >= 0)
    && checkedAt >= startedAt && checkedAt - startedAt <= MAXIMUM_READ_WINDOW_MS
    && historySince <= checkedAt - check.delayed_max_age_minutes * MINUTE_MS;
  if (!validPolicy || !validEvidence) return hold("HOLD_UNBOUND_OR_STALE_EVIDENCE");

  let history, active;
  try {
    history = completeListing(evidence.history, HISTORY_LIMIT, workflow.id, checkedAt, null, historySince);
    active = ACTIVE_STATUSES.flatMap(status => completeListing(
      evidence.active?.[status], 1, workflow.id, checkedAt, status, 0,
    ));
  } catch {
    return hold("HOLD_INCOMPLETE_OR_UNBOUND_RUNS");
  }

  if (active.length || history.some(run => run.status !== TERMINAL_STATUS)) {
    return hold("HOLD_EXISTING_ACTIVE_RUN");
  }

  const liveness = workflowLivenessResult(check, history, new Date(checkedAt));
  const latestNative = history.find(run => String(run.id) === liveness.last_scheduled_run_id);
  const native = {
    creation_liveness: liveness.status,
    last_scheduled_run_id: liveness.last_scheduled_run_id,
    last_scheduled_created_at: liveness.last_scheduled_run_created_at,
    last_scheduled_conclusion: latestNative?.conclusion ?? null,
  };
  if (liveness.status !== "BROKEN") {
    if (latestNative?.conclusion !== "success") return hold("HOLD_NATIVE_EXECUTION_FAILED", native);
    return hold(liveness.status === "HEALTHY" ? "HOLD_NATIVE_DELIVERY_PRESENT" : "HOLD_GITHUB_DELAY_ALLOWANCE", native);
  }

  const cooldownStarts = checkedAt - check.cadence_minutes * MINUTE_MS;
  if (history.some(run => run.event !== "schedule" && Date.parse(run.created_at) >= cooldownStarts)) {
    return hold("HOLD_RECENT_ALTERNATE_RUN", native);
  }
  const occurrence = expectedRecoveryOccurrence(check, evidence.definition, checkedAt);
  if (!occurrence || historySince > Date.parse(occurrence.scheduled_at)) {
    return hold("HOLD_UNBOUND_OR_UNCOVERED_OCCURRENCE", native);
  }
  return hold("CANDIDATE_REQUIRES_SHARED_DURABLE_ADMISSION", {
    ...native, workflow_id: workflow.id, candidate_occurrence: occurrence,
  });
}

async function readScheduleEvidence(check, read, clock = Date.now) {
  const startedAt = clock();
  const historySince = startedAt - (check.delayed_max_age_minutes + 1) * MINUTE_MS;
  const endpoint = `repos/${REPOSITORY}/actions/workflows/${encodeURIComponent(check.workflow)}`;
  const source = `repos/${REPOSITORY}/contents/.github/workflows/${encodeURIComponent(check.workflow)}?ref=${BRANCH}`;
  const runs = params => read(`${endpoint}/runs?${new URLSearchParams({ branch: BRANCH, ...params })}`);
  const [workflow, definition, history, ...statuses] = await Promise.all([
    read(endpoint),
    read(source),
    runs({ created: `>=${new Date(historySince).toISOString()}`, per_page: String(HISTORY_LIMIT) }),
    ...ACTIVE_STATUSES.map(status => runs({ status, per_page: "1" })),
  ]);
  const active = Object.fromEntries(ACTIVE_STATUSES.map((status, index) => [status, statuses[index]]));
  return { workflow, definition, history, active, historySince, startedAt, checkedAt: clock() };
}

async function readGitHub(endpoint) {
  const { stdout } = await runFile("gh", ["api", endpoint, "--method", "GET",
    "-H", "X-GitHub-Api-Version: 2026-03-10"], { timeout: 12000, maxBuffer: 2 * 1024 * 1024, windowsHide: true });
  return JSON.parse(stdout);
}

async function main() {
  const assessments = await Promise.all(recoveryChecks(config).map(async check => {
    try {
      return assessScheduleRecovery(check, await readScheduleEvidence(check, readGitHub));
    } catch {
      return { workflow: check.workflow, decision: "HOLD_METADATA_UNAVAILABLE", dispatch_allowed: false };
    }
  }));
  console.log(JSON.stringify({ mode: "dry-run", assessed_at: new Date().toISOString(), assessments }, null, 2));
  if (assessments.some(row => /^HOLD_(?:INCOMPLETE|UNBOUND|METADATA)/.test(row.decision))) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { assessScheduleRecovery, readScheduleEvidence, recoveryChecks };
