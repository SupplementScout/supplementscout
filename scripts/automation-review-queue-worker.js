const fs = require("node:fs");
const path = require("node:path");
const { createClient } = require("@supabase/supabase-js");
const { run: runEbay } = require("./automation-review-ebay-worker");
const { run: runSharedRetailer } = require("./automation-review-shared-retailer-worker");
const { REVIEW_EXECUTION_ADAPTERS } = require("./lib/automation-review-adapter-registry");
const { isReviewWorkerDelivery, readTrustedWatchdogRun } = require("./lib/automation-review-worker-control");
const { checkRetailerResourceCapacity } = require("./lib/retailer-resource-capacity");

const RUNNERS = Object.freeze({ ebay: runEbay, "shared-retailer": runSharedRetailer });
const WORKERS = Object.freeze(Object.fromEntries(REVIEW_EXECUTION_ADAPTERS.map((adapter) => [
  adapter.retailerSlug,
  Object.freeze({ workflow: adapter.workflow, workerKind: adapter.workerKind, run: RUNNERS[adapter.workerKind] }),
])));
const REPORT_DIRECTORY = path.resolve(__dirname, "..", "tmp", "automation-review-execution");
const REQUEST_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAXIMUM_CAPACITY_AGE_MS = 3 * 60000;

function invariant(condition, code) {
  if (!condition) { const error = new Error(code); error.code = code; throw error; }
}

function assertContext(env = process.env) {
  invariant(env.GITHUB_ACTIONS === "true", "QUEUE_WORKER_CONTEXT_INVALID");
  invariant(isReviewWorkerDelivery(env), "QUEUE_WORKER_EVENT_INVALID");
  invariant(env.GITHUB_REF === "refs/heads/main" && env.GITHUB_REPOSITORY === "SupplementScout/supplementscout", "QUEUE_WORKER_REPOSITORY_INVALID");
  invariant(env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY, "QUEUE_WORKER_CONTROL_CREDENTIAL_MISSING");
  const requestId = String(env.AUTOMATION_REVIEW_EXECUTION_REQUEST_ID || "").trim();
  if (env.GITHUB_EVENT_NAME === "workflow_dispatch") invariant(REQUEST_ID_PATTERN.test(requestId), "QUEUE_WORKER_EXACT_REQUEST_ID_INVALID");
  else invariant(requestId.length === 0, "QUEUE_WORKER_SCHEDULE_SCOPE_INVALID");
}

function client(env = process.env) {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

function safeErrorCode(error) {
  const value = String(error?.code || error?.message || "QUEUE_WORKER_REQUEST_FAILED");
  return /^[A-Z0-9_:.-]{1,120}$/.test(value) ? value : "QUEUE_WORKER_REQUEST_FAILED";
}

function isSafeRevalidation(errorCode, databaseWrites) {
  return Number(databaseWrites) === 0
    && /(?:^|_)(?:DRIFT|EXPIRED|REVALIDATION|BINDING|EVIDENCE|OUTSIDE|FORBIDDEN|MISSING|SCOPE)(?:_|$)/.test(errorCode);
}

async function readRequestStatus(db, executionRequestId) {
  const { data, error } = await db
    .from("automation_review_execution_requests")
    .select("status")
    .eq("id", executionRequestId)
    .maybeSingle();
  invariant(!error && data, "QUEUE_WORKER_DISPOSITION_READ_FAILED");
  return data.status;
}

function selectCompatibleRequests(requests) {
  let sharedRetailer = null;
  const selected = [], deferred = [];
  for (const request of requests) {
    const adapter = WORKERS[request.retailer_slug];
    if (adapter?.workerKind === "shared-retailer") {
      if (sharedRetailer && sharedRetailer !== request.retailer_slug) {
        deferred.push(request);
        continue;
      }
      sharedRetailer = request.retailer_slug;
    }
    selected.push(request);
  }
  return { selected, deferred };
}

function persistReport(report, env = process.env) {
  const runId = /^[1-9][0-9]*$/.test(String(env.GITHUB_RUN_ID || "")) ? String(env.GITHUB_RUN_ID) : "local";
  fs.mkdirSync(REPORT_DIRECTORY, { recursive: true });
  const output = path.join(REPORT_DIRECTORY, `queue-worker-${runId}-batch.json`);
  fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`, { flag: "wx" });
  return output;
}

async function readActionsEvidence(pathname, env, fetchImpl) {
  invariant(env.GITHUB_TOKEN, "QUEUE_WORKER_SCHEDULE_READ_CREDENTIAL_MISSING");
  const response = await fetchImpl(`https://api.github.com/repos/SupplementScout/supplementscout/actions/${pathname}`, {
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${env.GITHUB_TOKEN}` },
    redirect: "error", signal: AbortSignal.timeout(10000),
  });
  invariant(response.ok, "QUEUE_WORKER_SCHEDULE_READ_FAILED");
  return response.json();
}

async function watchdogFallbackDue(env, fetchImpl = fetch, now = Date.now) {
  const { total_count: count, workflow_runs: runs } = await readActionsEvidence(
    "workflows/automation-review-queue-worker.yml/runs?branch=main&event=schedule&per_page=1", env, fetchImpl,
  );
  invariant(Number.isSafeInteger(count) && count >= 0 && Array.isArray(runs)
    && runs.length === Math.min(count, 1), "QUEUE_WORKER_SCHEDULE_EVIDENCE_INVALID");
  if (count === 0) return true;
  const [latest] = runs;
  const created = Date.parse(latest.created_at);
  invariant(latest.event === "schedule" && latest.head_branch === "main" && latest.status
    && Number.isFinite(created) && created <= now(), "QUEUE_WORKER_SCHEDULE_EVIDENCE_INVALID");
  return latest.status === "completed" && now() - created > 120 * 60000;
}

async function watchdogExecutionStarted(run, env, fetchImpl = fetch) {
  const id = String(run?.id || "");
  invariant(/^[1-9]\d{0,18}$/.test(id) && /^[a-f0-9]{40}$/.test(run?.head_sha || ""), "QUEUE_WORKER_WATCHDOG_RUN_UNBOUND");
  const { total_count: count, jobs } = await readActionsEvidence(`runs/${id}/attempts/1/jobs?per_page=100`, env, fetchImpl);
  invariant(Number.isSafeInteger(count) && count > 0 && count <= 100 && Array.isArray(jobs) && jobs.length === count,
    "QUEUE_WORKER_WATCHDOG_JOBS_INCOMPLETE");
  const matches = jobs.filter(job => job?.name === "watchdog");
  const [job] = matches;
  invariant(matches.length === 1 && String(job.run_id) === id && job.head_sha === run.head_sha && job.run_attempt === 1
    && job.status === "completed" && ["success", "failure", "skipped"].includes(job.conclusion), "QUEUE_WORKER_WATCHDOG_JOB_UNBOUND");
  return job.conclusion !== "skipped";
}

async function run(dependencies = {}) {
  const env = dependencies.env || process.env;
  assertContext(env);
  const db = dependencies.client || client(env);
  const exactRequestId = String(env.AUTOMATION_REVIEW_EXECUTION_REQUEST_ID || "").trim();
  let requestQuery = db
    .from("automation_review_execution_requests")
    .select("id,review_id,retailer_slug,workflow_name,review_fingerprint,plan_fingerprint,idempotency_key,status")
    .eq("status", "QUEUED");
  requestQuery = exactRequestId
    ? requestQuery.eq("id", exactRequestId)
    : requestQuery.order("requested_at", { ascending: true });
  const { data, error } = await requestQuery.limit(exactRequestId ? 1 : 5);
  invariant(!error, "QUEUE_WORKER_READ_FAILED");
  if (exactRequestId) invariant(data?.length === 1 && data[0].id === exactRequestId, "QUEUE_WORKER_EXACT_REQUEST_UNAVAILABLE");
  const saveReport = dependencies.persistReport || ((report) => persistReport(report, env));
  const fallback = env.GITHUB_EVENT_NAME === "workflow_run";
  const selectionMode = exactRequestId ? "exact-request" : fallback ? "watchdog-fallback" : "scheduled-batch";
  if (!data?.length) {
    const output = { result: "PASS", selection_mode: selectionMode, processed: 0, deferred: [], completed: [], safe_revalidation: [], failed: [], database_writes: 0 };
    saveReport(output);
    return output;
  }
  if (fallback) {
    let reason = null;
    if (!await watchdogFallbackDue(env, dependencies.fetchImpl, dependencies.now)) reason = "ROUTINE_SCHEDULE_PRESENT";
    else if (!await watchdogExecutionStarted(readTrustedWatchdogRun(env), env, dependencies.fetchImpl)) reason = "WATCHDOG_EXECUTION_SKIPPED";
    if (reason) {
      const output = { result: "PASS", selection_mode: selectionMode, processed: 0, deferred: data.map(request => request.id), completed: [], safe_revalidation: [], failed: [], database_writes: 0, reason };
      saveReport(output);
      return output;
    }
  }
  const { selected, deferred } = selectCompatibleRequests(data);
  const checkCapacity = dependencies.checkCapacity || checkRetailerResourceCapacity;
  const now = dependencies.now || Date.now;
  let capacity = await checkCapacity(env);
  let measuredAt = now();
  if (capacity.status !== "PASS") {
    const output = { result: "PASS_WITH_REVIEW", selection_mode: selectionMode, processed: 0, deferred: data.map(request => request.id), completed: [], safe_revalidation: [], failed: [], database_writes: 0, resource_capacity: capacity };
    saveReport(output);
    return output;
  }
  const completed = [], safeRevalidation = [], failed = [];
  const requestStatus = dependencies.readRequestStatus || ((requestId) => readRequestStatus(db, requestId));
  for (const [index, request] of selected.entries()) {
    if (now() - measuredAt >= MAXIMUM_CAPACITY_AGE_MS) {
      capacity = await checkCapacity(env);
      measuredAt = now();
      if (capacity.status !== "PASS") {
        deferred.push(...selected.slice(index));
        break;
      }
    }
    try {
      const adapter = WORKERS[request.retailer_slug];
      invariant(adapter && request.workflow_name === adapter.workflow, "QUEUE_WORKER_ADAPTER_UNSUPPORTED");
      const injected = adapter.workerKind === "ebay" ? dependencies.runEbay : dependencies.runSharedRetailer;
      const worker = injected || adapter.run;
      const result = await worker({ reviewItemId: String(request.review_id), executionRequestId: request.id, retailer: request.retailer_slug, reviewFingerprint: request.review_fingerprint, reviewPlanFingerprint: request.plan_fingerprint, executionIdempotencyKey: request.idempotency_key, mode: "review-queue" }, { ...dependencies, client: db, env });
      completed.push({ execution_request_id: request.id, worker_result: result.result, database_writes: result.database_writes });
    } catch (error) {
      const databaseWrites = Number.isSafeInteger(error?.databaseWrites) && error.databaseWrites >= 0 ? error.databaseWrites : 0;
      const failure = { execution_request_id: request.id, retailer_slug: request.retailer_slug, review_id: String(request.review_id), error_code: safeErrorCode(error), database_writes: databaseWrites };
      if (isSafeRevalidation(failure.error_code, databaseWrites)) {
        try {
          const status = await requestStatus(request.id);
          if (status === "EXPIRED") {
            safeRevalidation.push({ ...failure, request_status: status });
            continue;
          }
          failure.disposition_status = status;
        } catch (dispositionError) {
          failure.disposition_error = safeErrorCode(dispositionError);
        }
      }
      failed.push(failure);
    }
  }
  const processed = [...completed, ...safeRevalidation, ...failed];
  const output = { result: failed.length ? "FAIL" : safeRevalidation.length || capacity.status !== "PASS" ? "PASS_WITH_REVIEW" : "PASS", selection_mode: selectionMode, processed: processed.length, deferred: deferred.map((request) => request.id), completed, safe_revalidation: safeRevalidation, failed, database_writes: processed.reduce((sum, row) => sum + Number(row.database_writes || 0), 0), resource_capacity: capacity };
  saveReport(output);
  if (failed.length) { const error = new Error(`QUEUE_WORKER_BATCH_FAILED:${failed.length}`); error.report = output; throw error; }
  return output;
}

if (require.main === module) run().then((result) => console.log(JSON.stringify(result))).catch((error) => { if (error.report) console.error(JSON.stringify(error.report)); console.error(error.stack || error.message); process.exitCode = 1; });

module.exports = { WORKERS, assertContext, isSafeRevalidation, persistReport, readRequestStatus, run, safeErrorCode, selectCompatibleRequests, watchdogFallbackDue, watchdogExecutionStarted };
