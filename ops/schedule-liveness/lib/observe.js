/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";
const { createHash } = require("node:crypto");
const config = require("../../../config/automation-reliability-watchdog.json");
const { retailerProfileIsEnabled, retailerScheduleLiveness, workflowLivenessResult, workflowHistoryListing,
  workflowAttempt, workflowProfileSelection, workflowRunSummary } = require("../../../scripts/lib/automation-schedule-liveness");
const { REPOSITORY, createGithubMetadataClient } = require("./github-metadata");
const PAGE_SIZE = 5, MAX_SHARED_RUNS = 4;
const PLATFORM_EXECUTION = Object.freeze({
  watchdog_schedule: { execution_job: "watchdog", execution_step: "Check retailer automation reliability read-only" },
  review_queue_worker_schedule: { execution_job: "execute-next-approved-review", execution_step: "Execute oldest approved queue request" },
});
function platformExecutionSucceeded(jobs, profile) {
  const matches = jobs.filter(job => job.name === profile.execution_job);
  if (matches.length !== 1) return false;
  const job = matches[0];
  if (job.conclusion !== "success" || job.status !== "completed" || !Array.isArray(job.steps)) return false;
  const executionSteps = job.steps.filter(step => step.name === profile.execution_step);
  return executionSteps.length === 1 && executionSteps[0].conclusion === "success";
}
function invalid() { const error = new Error("METADATA_INVALID"); error.code = "METADATA_INVALID"; throw error; }
function reason(error) { return /^[A-Z][A-Z0-9_]{2,60}$/.test(error?.code || "") ? error.code : "METADATA_INVALID"; }
function targets(settings, env) {
  const self = settings.independent_schedule_liveness.watchdog;
  const platformChecks = [...settings.platform_checks,
    { ...self, id: "watchdog_schedule", name: "Automation Reliability Watchdog",
      type: "workflow_liveness", expected_event: "schedule",
      healthy_max_age_minutes: self.cadence_minutes, delayed_max_age_minutes: self.cadence_minutes * 2,
      warning_code: "WATCHDOG_SCHEDULE_DELAYED", failure_code: "WATCHDOG_SCHEDULE_BROKEN" }];
  return [...settings.retailers.filter(profile => retailerProfileIsEnabled(profile, env)),
    ...platformChecks.map(check => ({ ...check, ...PLATFORM_EXECUTION[check.id], name: check.name || check.id, platform: true }))];
}
async function observe({ env, fetchImpl, jwtProvider, now = new Date(), clock = Date.now, limits, settings = config } = {}) {
  const profiles = targets(settings, env), workflows = [...new Set(profiles.map(p => p.workflow).filter(Boolean))];
  const client = createGithubMetadataClient({ workflows, fetchImpl, clock, limits });
  const cache = new Map(), rows = [];
  function output(profile, result, attempt, codes = [], jobs = []) {
    const execution = attempt?.result || result.last_observed_execution_result || null;
    const publication = !profile.review_publication ? "NOT_CONFIGURED"
      : ["success", "failure", "cancelled", "skipped"].includes(attempt?.review_publication?.conclusion)
        ? attempt.review_publication.conclusion : "UNKNOWN";
    const publicationCodes = [];
    if (profile.review_publication && attempt?.event === "schedule") {
      if (publication === "failure") publicationCodes.push("REVIEW_PUBLICATION_FAILED");
      else if (publication === "cancelled") publicationCodes.push("REVIEW_PUBLICATION_CANCELLED");
      else if (publication !== "success") publicationCodes.push(execution === "COMPLETE_SUCCESS"
        ? publication === "skipped" ? "REVIEW_PUBLICATION_SKIPPED" : "REVIEW_PUBLICATION_EVIDENCE_MISSING"
        : "REVIEW_PUBLICATION_EXPECTATION_UNKNOWN");
      const job = jobs.find(j => j.name === profile.review_publication.job_name);
      const profileSteps = new Set(profiles.filter(p => p.workflow === profile.workflow
        && p.review_publication?.job_name === profile.review_publication.job_name).map(p => p.review_publication.step_name));
      const failedSteps = (job?.steps || []).filter(s => ["failure","cancelled","timed_out","action_required","startup_failure"].includes(s.conclusion));
      if (failedSteps.some(s => !profileSteps.has(s.name))) publicationCodes.push("REVIEW_PUBLICATION_INFRASTRUCTURE_FAILED");
      else if (["failure","cancelled","timed_out","action_required","startup_failure"].includes(job?.conclusion)
        && !failedSteps.length) publicationCodes.push("REVIEW_PUBLICATION_JOB_OUTCOME_UNKNOWN");
    }
    const notices = [...new Set([...codes, ...(result.warning_code ? [result.warning_code] : []),
      ...(result.failure_code ? [result.failure_code] : []),
      ...(execution === "FAILED_OR_INCOMPLETE" ? ["SELECTED_EXECUTION_FAILED_OR_INCOMPLETE"] : []),
      ...(attempt?.event === "schedule" && execution === "READ_ONLY_COMPLETE" && profile.stages?.apply?.length
        ? ["SCHEDULED_APPLY_METADATA_MISSING"] : []), ...publicationCodes])];
    return { retailer_id: profile.platform ? null : String(profile.id), name: profile.name, workflow: profile.workflow,
      status: result.status, last_scheduled_run_id: result.last_scheduled_run_id || null,
      last_scheduled_run_created_at: result.last_scheduled_run_created_at || null,
      age_minutes: result.age_minutes == null ? null : Math.round(result.age_minutes * 100) / 100,
      execution, publication, reasons: notices, owner_attention_required: result.status !== "HEALTHY" || notices.length > 0 };
  }
  function unknown(p, code) { return output(p, { status: "UNKNOWN" }, null, [code]); }
  let authError = null;
  try {
    if (!(now instanceof Date) || !Number.isFinite(now.getTime())) invalid();
    await client.authenticate(env || {}, jwtProvider);
  } catch (error) { authError = reason(error); }
  for (const workflow of workflows) {
    const group = profiles.filter(p => p.workflow === workflow);
    if (authError) { rows.push(...group.map(p => unknown(p, authError))); continue; }
    const pending = new Map(group.map(p => [String(p.id), p]));
    const resolved = new Map();
    let seen = new Set(), examined = 0, complete = false;
    try {
      for (let page = 1; page <= 2 && pending.size; page++) {
        const history = await workflowHistoryListing({ repository: REPOSITORY, workflow, page, event: "schedule",
          snapshotKey: now.toISOString(), freshnessCutoff: new Date(now.getTime() - 48 * 3600000).toISOString(),
          perPage: PAGE_SIZE, branch: "main", cache, fetchJson: client.fetchJson });
        if (history.listedRunCount > PAGE_SIZE) invalid();
        for (const run of history.runs) {
          if (seen.has(String(run.id))) continue;
          seen.add(String(run.id));
          if (run.event !== "schedule" || run.head_branch !== "main" || !Number.isFinite(Date.parse(run.created_at))
            || (run.head_repository && run.head_repository.full_name !== REPOSITORY)
            || Date.parse(run.created_at) > now.getTime()) invalid();
          client.allowRun(run, workflow);
          if (group.length > 1 && ++examined > MAX_SHARED_RUNS) break;
          const jobsKey = "observer-jobs:" + run.id;
          if (!cache.has(jobsKey)) cache.set(jobsKey, (async () => {
            const all = [];
            for (let jp = 1; jp <= 2; jp++) {
              const response = await client.fetchJson("https://api.github.com/repos/" + REPOSITORY + "/actions/runs/" + run.id + "/jobs?per_page=100&page=" + jp);
              if (!Array.isArray(response.jobs) || !Number.isInteger(response.total_count)
                || response.total_count < response.jobs.length || response.jobs.length > 100) invalid();
              all.push(...response.jobs);
              if (all.length === response.total_count) {
                if (new Set(all.map(j => j.id)).size !== all.length) invalid();
                return all;
              }
              if (response.jobs.length < 100) invalid();
            }
            const error = new Error("JOBS_HISTORY_INCOMPLETE"); error.code = "JOBS_HISTORY_INCOMPLETE"; throw error;
          })());
          const jobs = await cache.get(jobsKey);
          for (const [id, p] of pending) {
            let attempt = null;
            if (!p.platform) attempt = workflowAttempt(p, run, jobs);
            if (p.job_name && !attempt) {
              const selection = await workflowProfileSelection(p, run, jobs,
                { repository: REPOSITORY, cache, fetchJson: client.fetchJson });
              if (selection.selection === "EXPECTED_SKIP") continue;
              resolved.set(id, unknown(p, "PROFILE_SELECTION_UNKNOWN")); pending.delete(id); continue;
            }
            if (!p.platform && !attempt && !["queued","waiting","pending","in_progress","requested"].includes(run.status)) {
              resolved.set(id, unknown(p, "JOB_METADATA_INCOMPLETE")); pending.delete(id); continue;
            }
            let result;
            if (p.platform) {
              result = workflowLivenessResult(p, [run], now);
              const failed = jobs.some(j => j.conclusion && !["success","skipped"].includes(j.conclusion));
              const terminal = jobs.length > 0 && jobs.every(j => j.status === "completed"
                && ["success","failure","cancelled","skipped","timed_out","neutral","action_required","startup_failure","stale"].includes(j.conclusion));
              const executed = platformExecutionSucceeded(jobs, p);
              attempt = { result: failed ? "FAILED_OR_INCOMPLETE"
                : run.status === "completed" && executed ? "METADATA_SUCCESS_NOT_COMMERCIAL_PROOF" : "QUEUED_OR_IN_PROGRESS" };
              if ((!terminal || (!failed && !executed)) && run.status === "completed") {
                result = { ...result, status: "UNKNOWN" };
                attempt = { result: "FAILED_OR_INCOMPLETE" };
              }
            } else {
              const summary = workflowRunSummary(run);
              result = retailerScheduleLiveness(p, {
                latest_listed_ordinary_run: summary, latest_ordinary_attempt: attempt,
                history_truncated: false
              }, settings.retailer_schedule_liveness, now);
              if (!attempt) attempt = { result: "QUEUED_OR_IN_PROGRESS" };
            }
            const queued = run.status !== "completed";
            if (queued) attempt = { result: "QUEUED_OR_IN_PROGRESS" };
            resolved.set(id, output(p, result, attempt, queued ? ["NATURAL_EXECUTION_NOT_COMPLETED"] : [], jobs));
            pending.delete(id);
          }
          if (!pending.size) break;
        }
        if (history.listedRunCount < PAGE_SIZE) { complete = true; break; }
        if (group.length > 1 && examined >= MAX_SHARED_RUNS) break;
      }
      for (const [id, p] of pending) {
        if (seen.size) resolved.set(id, unknown(p, "PROFILE_HISTORY_INCOMPLETE"));
        else if (complete) {
          const check = p.platform ? p : { ...settings.retailer_schedule_liveness, id: p.id, workflow: p.workflow,
            type: "workflow_liveness", expected_event: "schedule", failure_code: "RETAILER_SCHEDULE_LIVENESS_BROKEN" };
          resolved.set(id, output(p, workflowLivenessResult(check, [], now)));
        } else resolved.set(id, unknown(p, "HISTORY_INCOMPLETE"));
      }
    } catch (error) {
      // An inconsistent listing or incomplete required evidence cannot retain a tentative healthy result.
      for (const p of group) resolved.set(String(p.id), unknown(p, reason(error)));
    }
    rows.push(...group.map(p => resolved.get(String(p.id))));
  }
  rows.push(...profiles.filter(p => !p.workflow).map(p => ({
    retailer_id: String(p.id), name: p.name, workflow: null, status: "INTENTIONALLY_NOT_SCHEDULED",
    last_scheduled_run_id: null, last_scheduled_run_created_at: null, age_minutes: null,
    execution: null, reasons: ["FROZEN_NO_SCHEDULED_AUTHORITY"], owner_attention_required: false
  })));
  const attention = rows.filter(r => r.owner_attention_required);
  const signature = attention.map(r => [r.retailer_id || r.name, r.workflow, r.status, r.execution, r.reasons, r.last_scheduled_run_id]);
  return { schema_version: 1, observed_at: now.toISOString(), scope: "GITHUB_METADATA_ONLY",
    status: rows.some(r => r.status === "UNKNOWN") ? "UNKNOWN" : attention.length ? "ATTENTION_REQUIRED" : "HEALTHY",
    owner_attention_required: !!attention.length, observations: rows, metrics: client.metrics(),
    limitations: ["CREATION_GAP_NOT_INTENDED_CRON", "METADATA_NOT_COMMERCIAL_FRESHNESS_OR_COVERAGE",
      "MANUAL_RECOVERY_DOES_NOT_RESET_NATURAL_CLOCK", "PUBLICATION_METADATA_NOT_DURABLE_PROOF"],
    early_warning: "Selected execution failure/incompletion is actionable before creation thresholds; no speculative offer-expiry estimate.",
    notification: { delivered: false, channel: "NOT_CONFIGURED", candidate: !!attention.length,
      deduplication_key: attention.length ? createHash("sha256").update(JSON.stringify(signature)).digest("hex") : null } };
}
module.exports = { observe, targets, platformExecutionSucceeded, PLATFORM_EXECUTION };
