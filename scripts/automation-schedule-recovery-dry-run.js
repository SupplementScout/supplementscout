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

function assessScheduleRecovery(check, evidence) {
  const base = { workflow: check.workflow, dispatch_allowed: false };
  const hold = (decision, extra = {}) => ({ ...base, decision, ...extra });
  if (evidence?.workflow?.state !== "active") return hold("HOLD_WORKFLOW_INACTIVE_OR_UNKNOWN");

  const validPolicy = [check.cadence_minutes, check.healthy_max_age_minutes, check.delayed_max_age_minutes]
    .every(value => Number.isSafeInteger(value) && value > 0)
    && check.expected_event === "schedule"
    && check.healthy_max_age_minutes <= check.delayed_max_age_minutes;
  const { workflow, startedAt, checkedAt, historySince } = evidence;
  const validEvidence = Number.isSafeInteger(workflow.id) && workflow.id > 0
    && workflow.path === `.github/workflows/${check.workflow}`
    && [startedAt, checkedAt, historySince].every(value => Number.isSafeInteger(value) && value >= 0)
    && checkedAt >= startedAt && checkedAt - startedAt <= MAXIMUM_READ_WINDOW_MS
    && historySince <= checkedAt - check.delayed_max_age_minutes * 60000;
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

  const cooldownStarts = checkedAt - check.cadence_minutes * 60000;
  if (history.some(run => run.event !== "schedule" && Date.parse(run.created_at) >= cooldownStarts)) {
    return hold("HOLD_RECENT_ALTERNATE_RUN", native);
  }
  return hold("CANDIDATE_REQUIRES_SHARED_DURABLE_ADMISSION", native);
}

async function readScheduleEvidence(check, read, clock = Date.now) {
  const startedAt = clock();
  const historySince = startedAt - (check.delayed_max_age_minutes + 1) * 60000;
  const endpoint = `repos/${REPOSITORY}/actions/workflows/${encodeURIComponent(check.workflow)}`;
  const runs = params => read(`${endpoint}/runs?${new URLSearchParams({ branch: BRANCH, ...params })}`);
  const [workflow, history, ...statuses] = await Promise.all([
    read(endpoint),
    runs({ created: `>=${new Date(historySince).toISOString()}`, per_page: String(HISTORY_LIMIT) }),
    ...ACTIVE_STATUSES.map(status => runs({ status, per_page: "1" })),
  ]);
  const active = Object.fromEntries(ACTIVE_STATUSES.map((status, index) => [status, statuses[index]]));
  return { workflow, history, active, historySince, startedAt, checkedAt: clock() };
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
