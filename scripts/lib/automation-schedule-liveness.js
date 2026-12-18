// Shared metadata semantics only. No database, source, filesystem, application or executor imports.
const { createHash } = require("node:crypto");
function invariant(condition, message) { if (!condition) throw new Error(message); }
// The previous watchdog canonicalHash(string) hashes the JSON string representation.
function workflowDefinitionHash(source) { return createHash("sha256").update(JSON.stringify(source)).digest("hex"); }
const WORKFLOW_STAGE_NAMES = Object.freeze([
  "capture",
  "apply",
  "db_postflight",
  "idempotency",
]);

function retailerProfileIsEnabled(profile, env = {}) {
  return profile.activation_gate === undefined
    ? profile.enabled !== false
    : env[profile.activation_gate] === "true";
}

function retailerScheduleLiveness(profile, stages, settings, now) {
  if (!profile.workflow) return null;
  const listed = stages.latest_listed_ordinary_run;
  const attempt = stages.latest_ordinary_attempt;
  const run = profile.job_name ? attempt : listed || attempt;
  const unknown = stages.history_truncated || listed === undefined || (profile.job_name && listed?.run_id !== attempt?.run_id)
    || (profile.job_name && attempt && attempt.profile_selection_confirmed !== true
      && !attempt.stages?.capture?.conclusion)
    || (run && (run.event !== "schedule" || !Number.isFinite(Date.parse(run.created_at)) || Date.parse(run.created_at) > now.getTime()));
  const check = { ...settings, id: `retailer_${profile.id}_schedule`, type: "workflow_liveness", workflow: profile.workflow,
    expected_event: "schedule", warning_code: "RETAILER_SCHEDULE_LIVENESS_DELAYED", failure_code: "RETAILER_SCHEDULE_LIVENESS_BROKEN" };
  const result = workflowLivenessResult(check, !unknown && run ? [{ id: run.run_id, event: run.event,
    created_at: run.created_at, html_url: run.run_url }] : [], now);
  return { ...result,
    ...(unknown ? { status: "UNKNOWN", failure_code: "RETAILER_SCHEDULE_EVIDENCE_UNKNOWN" } : {}),
    observation: "PROFILE_SELECTED_SCHEDULE_CREATION_GAP_NOT_INTENDED_CRON_OCCURRENCE",
    last_observed_execution_result: listed?.run_id === attempt?.run_id ? attempt?.result || null : listed?.run_status || null,
    last_listed_run_status: listed?.run_status || null,
    history_truncated: stages.history_truncated === true,
  };
}

function workflowLivenessResult(check, workflowRuns, now = new Date()) {
  invariant(Array.isArray(workflowRuns), "Workflow liveness response is invalid");
  invariant(now instanceof Date && Number.isFinite(now.getTime()), "Workflow liveness time is invalid");
  const scheduledRuns = workflowRuns
    .filter((run) => run?.event === check.expected_event)
    .map((run) => {
      const createdAt = Date.parse(run.created_at || "");
      invariant(Number.isFinite(createdAt), "Scheduled workflow run creation time is invalid");
      invariant(run.id !== undefined && run.id !== null, "Scheduled workflow run ID is missing");
      return { run, createdAt };
    })
    .sort((left, right) => right.createdAt - left.createdAt || Number(right.run.id) - Number(left.run.id));
  const latest = scheduledRuns[0] || null;
  const ageMinutes = latest
    ? Math.max(0, (now.getTime() - latest.createdAt) / (60 * 1000))
    : null;
  let status = "BROKEN";
  if (ageMinutes !== null && ageMinutes <= check.healthy_max_age_minutes) status = "HEALTHY";
  else if (ageMinutes !== null && ageMinutes <= check.delayed_max_age_minutes) status = "DELAYED";
  return {
    id: check.id,
    type: check.type,
    workflow: check.workflow,
    expected_event: check.expected_event,
    cadence_minutes: check.cadence_minutes,
    healthy_max_age_minutes: check.healthy_max_age_minutes,
    delayed_max_age_minutes: check.delayed_max_age_minutes,
    status,
    last_scheduled_run_id: latest ? String(latest.run.id) : null,
    last_scheduled_run_url: latest?.run.html_url || null,
    last_scheduled_run_created_at: latest?.run.created_at || null,
    age_minutes: ageMinutes,
    warning_code: status === "DELAYED" ? check.warning_code : null,
    failure_code: status === "BROKEN" ? check.failure_code : null,
  };
}

function configuredStage(profile, stage) {
  const names = profile?.stages?.[stage];
  invariant(
    Array.isArray(names),
    `Watchdog ${stage} stage is not configured for retailer ${profile?.id ?? "unknown"}`,
  );
  return names;
}

function stageDefinitions(profile) {
  return WORKFLOW_STAGE_NAMES
    .map((stage) => [stage, configuredStage(profile, stage)])
    .filter(([, names]) => names.length > 0);
}

function resolveWorkflowStage(profile, stage, acceptedNames, run, job) {
  const accepted = new Set(acceptedNames);
  const matches = (job.steps || []).filter((step) => accepted.has(step.name));
  const executed = matches.filter((step) => step.conclusion !== "skipped");
  invariant(
    executed.length <= 1,
    `Multiple executed steps match ${stage} for retailer profile ${profile.id}`,
  );
  const step = executed[0] || matches[0] || null;
  return step ? {
    run_id: String(run.id),
    run_url: run.html_url,
    job_id: job.id === undefined || job.id === null ? null : String(job.id),
    job_name: job.name || null,
    step_name: step.name,
    completed_at: step.completed_at || run.updated_at,
    head_sha: run.head_sha || null,
    conclusion: step.conclusion || null,
  } : null;
}

function workflowAttempt(profile, run, jobs) {
  const definitions = stageDefinitions(profile);
  if (!definitions.length) return null;
  const captureNames = new Set(configuredStage(profile, "capture"));
  const matchingJobs = (jobs || []).filter((job) => {
    if (profile.job_name) return job.name === profile.job_name;
    const names = new Set((job.steps || []).map((step) => step.name));
    return [...captureNames].some((name) => names.has(name));
  });
  invariant(matchingJobs.length <= 1, `Multiple jobs match retailer profile ${profile.id}`);
  if (!matchingJobs.length) return null;
  const job = matchingJobs[0];
  if (job.conclusion === "skipped" && !(job.steps || []).length) return null;
  const jobConclusion = job.conclusion || run.conclusion || null;
  const stages = {};
  for (const [stage, acceptedNames] of definitions) {
    stages[stage] = resolveWorkflowStage(
      profile,
      stage,
      acceptedNames,
      run,
      job,
    );
  }
  const applyConclusion = stages.apply?.conclusion;
  const captureConclusion = stages.capture?.conclusion;
  const operation = applyConclusion && applyConclusion !== "skipped"
    ? "APPLY_ATTEMPT"
    : captureConclusion === "success"
      ? "READ_ONLY"
      : "INCOMPLETE";
  const complete = jobConclusion === "success" &&
    definitions.every(([stage]) => stages[stage]?.conclusion === "success");
  const readOnlyComplete = jobConclusion === "success" &&
    operation === "READ_ONLY" &&
    definitions
      .filter(([stage]) => stage !== "capture")
      .every(([stage]) => stages[stage]?.conclusion === "skipped");
  const result = complete
    ? "COMPLETE_SUCCESS"
    : readOnlyComplete
      ? "READ_ONLY_COMPLETE"
      : "FAILED_OR_INCOMPLETE";
  let reviewPublication = null;
  if (profile.review_publication) {
    const publicationJobs = (jobs || []).filter(
      (candidate) => candidate.name === profile.review_publication.job_name,
    );
    invariant(
      publicationJobs.length <= 1,
      `Multiple review publication jobs match retailer profile ${profile.id}`,
    );
    const publicationJob = publicationJobs[0] || null;
    const publicationSteps = (publicationJob?.steps || []).filter(
      (step) => step.name === profile.review_publication.step_name,
    );
    invariant(
      publicationSteps.length <= 1,
      `Multiple review publication steps match retailer profile ${profile.id}`,
    );
    const publicationStep = publicationSteps[0] || null;
    if (publicationJob || publicationStep) {
      reviewPublication = {
        run_id: String(run.id),
        job_id: publicationJob?.id == null ? null : String(publicationJob.id),
        job_name: publicationJob?.name || null,
        job_conclusion: publicationJob?.conclusion || null,
        step_name: publicationStep?.name || null,
        conclusion: publicationStep?.conclusion || null,
      };
    }
  }
  return {
    run_id: String(run.id),
    run_url: run.html_url,
    event: run.event || null,
    head_sha: run.head_sha || null,
    run_conclusion: run.conclusion || null,
    job_conclusion: jobConclusion,
    created_at: run.created_at || null,
    updated_at: run.updated_at || null,
    job_id: job.id === undefined || job.id === null ? null : String(job.id),
    job_name: job.name || null,
    ...(profile.job_name ? { profile_selection_confirmed: (job.steps || []).some(step =>
      (step.conclusion && step.conclusion !== "skipped") || step.status === "in_progress") } : {}),
    operation,
    result,
    stages,
    review_publication: reviewPublication,
  };
}

function workflowRunSummary(run) {
  return {
    run_id: String(run.id),
    run_url: run.html_url,
    event: run.event || null,
    head_sha: run.head_sha || null,
    run_conclusion: run.conclusion || null,
    ...(run.status ? { run_status: run.status } : {}),
    created_at: run.created_at || null,
    updated_at: run.updated_at || null,
  };
}

// Recognize only existing disjoint schedule/dispatch conditions; never evaluate workflow text.
function scheduledJobCron(source, jobName) {
  const lines = source.split(/\r?\n/);
  const starts = lines.flatMap((line, index) => line === `  ${jobName}:` ? [index] : []);
  if (starts.length !== 1) return null;
  const start = starts[0] + 1;
  const end = lines.findIndex((line, index) => index >= start && /^  [a-z0-9-]+:/.test(line));
  const conditions = lines.slice(start, end < 0 ? undefined : end).filter(line => /^    if: /.test(line));
  if (conditions.length !== 1) return null;
  const scheduleOnly = conditions[0].match(/^    if: \$\{\{ vars\.[A-Z0-9_]+_REFRESH_ENABLED == 'true' && github\.ref == 'refs\/heads\/main' && github\.event_name == 'schedule' && github\.event\.schedule == '([^']+)' && github\.run_attempt == '1' \}\}$/);
  if (scheduleOnly) return scheduleOnly[1];
  const match = conditions[0].match(/^    if: \$\{\{ (.*?)\(\(github\.event_name == 'schedule' && github\.event\.schedule == '([^']+)'\) \|\| \(github\.event_name == 'workflow_dispatch' && (.*)\)\) \}\}$/);
  if (!match) return null;
  const prefix = match[1].replace(/(?:inputs|vars)\.[a-zA-Z_]+ (?:==|!=) '[^']*'|github\.ref == 'refs\/heads\/main'|always\(\)/g, "");
  if (!/^[\s&]+$/.test(prefix)) return null;
  const manual = match[3].replace(/inputs\.[a-zA-Z_]+ (?:==|!=) '[^']*'/g, "");
  if (!/^[\s&|()]+$/.test(manual)) return null;
  let depth = 0;
  for (const char of manual) {
    if (char === "(") depth++;
    if (char === ")" && --depth < 0) return null;
  }
  return depth === 0 ? match[2] : null;
}

async function workflowProfileSelection(profile, run, jobs, { repository, token, cache, fetchJson }) {
  const candidates = jobs.filter(job => job.name === profile.job_name);
  const job = candidates.length === 1 ? candidates[0] : null;
  const unknown = { selection: "INCOMPLETE", expectation: "UNKNOWN", job_name: profile.job_name || null };
  if (!job || job.conclusion !== "skipped" || (job.steps || []).length) return unknown;
  if (run.event !== "schedule") return { ...unknown, selection: "NOT_SELECTED" };
  if (!/^[a-f0-9]{40}$/.test(run.head_sha || "")) return unknown;
  const key = `workflow-definition:${repository}:${profile.workflow}:${run.head_sha}`;
  if (!cache.has(key)) cache.set(key, fetchJson(`https://api.github.com/repos/${repository}/contents/.github/workflows/${encodeURIComponent(profile.workflow)}?ref=${run.head_sha}`, token));
  const file = await cache.get(key);
  invariant(file.encoding === "base64" && file.size <= 256 * 1024 && typeof file.content === "string", "Workflow definition evidence is invalid");
  const source = Buffer.from(file.content, "base64").toString("utf8");
  const targetCron = scheduledJobCron(source, job.name);
  if (!targetCron) return unknown;
  const selected = jobs.filter(row => row.conclusion !== "skipped" && (row.steps || []).length)
    .map(row => ({ job_id: String(row.id), job_name: row.name, cron: scheduledJobCron(source, row.name) }))
    .filter(row => row.cron !== null);
  const crons = new Set(selected.map(row => row.cron));
  if (crons.size !== 1 || crons.has(targetCron)) return { ...unknown, expected_cron: targetCron, selected_jobs: selected };
  return { selection: "EXPECTED_SKIP", expectation: "NOT_SELECTED", job_name: job.name, job_id: String(job.id), expected_cron: targetCron, selected_jobs: selected, head_sha: run.head_sha, workflow_blob_sha: file.sha, workflow_definition_sha256: workflowDefinitionHash(source) };
}

async function workflowHistoryListing({ repository, workflow, token, page, event = null, snapshotKey, freshnessCutoff, cache = new Map(), fetchJson, perPage = 25, branch = null }) {
  invariant(event === null || event === "schedule", "Workflow history event filter is invalid");
  invariant(typeof snapshotKey === "string" && /^[A-Za-z0-9_.:-]{1,100}$/.test(snapshotKey), "Workflow history snapshot key is invalid");
  invariant(typeof freshnessCutoff === "string" && Number.isFinite(Date.parse(freshnessCutoff)), "Workflow history freshness cutoff is invalid");
  const key = `listing:${snapshotKey}:${freshnessCutoff}:${workflow}:${event || "all"}:${page}:${perPage}:${branch || "all"}`;
  if (!cache.has(key)) cache.set(key, (async () => {
      const base = `https://api.github.com/repos/${repository}`;
      const encodedWorkflow = encodeURIComponent(workflow);
      const encodedSnapshot = encodeURIComponent(snapshotKey);
      const eventQuery = event ? `event=${event}&` : "";
      const branchQuery = branch ? `branch=${encodeURIComponent(branch)}&` : "";
      const listing = await fetchJson(`${base}/actions/workflows/${encodedWorkflow}/runs?${eventQuery}${branchQuery}per_page=${perPage}&page=${page}&watchdog_snapshot=${encodedSnapshot}`, token);
      invariant(Array.isArray(listing.workflow_runs), "Workflow history response is invalid");
      const listedRuns = listing.workflow_runs;
      let anchorRuns = [];
      if (page === 1) {
        const encodedCreated = encodeURIComponent(`>=${freshnessCutoff}`);
        const anchor = await fetchJson(`${base}/actions/workflows/${encodedWorkflow}/runs?${eventQuery}${branchQuery}created=${encodedCreated}&per_page=1&page=1&watchdog_snapshot=${encodedSnapshot}`, token);
        invariant(Array.isArray(anchor.workflow_runs), "Workflow history freshness anchor response is invalid");
        invariant(anchor.workflow_runs.length <= 1, "Workflow history freshness anchor returned too many runs");
        anchorRuns = anchor.workflow_runs;
        for (const run of anchorRuns) {
          invariant(run.id !== undefined && run.id !== null, "Workflow history freshness anchor run ID is missing");
          const createdAt = Date.parse(run.created_at || "");
          invariant(
            Number.isFinite(createdAt) && createdAt >= Date.parse(freshnessCutoff),
            "Workflow history freshness anchor returned a run older than the requested cutoff",
          );
        }
      }
      const listedIds = new Set(listedRuns.map((run) => String(run.id)));
      const recoveredRunIds = anchorRuns
        .filter((run) => !listedIds.has(String(run.id)))
        .map((run) => String(run.id));
      const uniqueRuns = new Map();
      for (const run of [...anchorRuns, ...listedRuns]) {
        if (!uniqueRuns.has(String(run.id))) uniqueRuns.set(String(run.id), run);
      }
      const runs = [...uniqueRuns.values()].sort((left, right) => {
        const timeDifference = Date.parse(right.created_at || 0) - Date.parse(left.created_at || 0);
        if (timeDifference !== 0) return timeDifference;
        return Number(right.id || 0) - Number(left.id || 0);
      });

      return { runs, listedRunCount: listedRuns.length, recoveredRunIds };
  })());
  return cache.get(key);
}

module.exports = { WORKFLOW_STAGE_NAMES, retailerProfileIsEnabled, retailerScheduleLiveness, workflowLivenessResult, configuredStage, stageDefinitions, resolveWorkflowStage, workflowAttempt, workflowRunSummary, scheduledJobCron, workflowProfileSelection, workflowHistoryListing };
