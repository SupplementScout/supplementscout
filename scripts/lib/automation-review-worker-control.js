const fs = require("node:fs");
const { canonicalTimestamp } = require("./canonical-timestamp");

const REPOSITORY = "SupplementScout/supplementscout";
const QUEUE_WORKFLOW = ".github/workflows/automation-review-queue-worker.yml";
const WATCHDOG_WORKFLOW = ".github/workflows/automation-reliability-watchdog.yml";

function isTrustedWatchdogDelivery(env, event) {
  const run = event?.workflow_run;
  // A fallback retains its real Actions event and uses only completed
  // first-attempt natural Watchdog runs from the production repository.
  return env.GITHUB_RUN_ATTEMPT === "1"
    && env.GITHUB_WORKFLOW_REF === `${REPOSITORY}/${QUEUE_WORKFLOW}@refs/heads/main`
    && event?.action === "completed"
    && event?.repository?.full_name === REPOSITORY
    && event?.workflow?.path === WATCHDOG_WORKFLOW
    && run?.repository?.full_name === REPOSITORY
    && run?.head_repository?.full_name === REPOSITORY
    && run?.head_branch === "main"
    && run?.event === "schedule"
    && run?.run_attempt === 1
    && run?.status === "completed"
    && ["success", "failure"].includes(run?.conclusion)
    && /^[a-f0-9]{40}$/.test(run?.head_sha || "");
}

function readTrustedWatchdogRun(env) {
  if (env.GITHUB_EVENT_NAME !== "workflow_run" || !env.GITHUB_EVENT_PATH) return null;
  try {
    const event = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
    return isTrustedWatchdogDelivery(env, event) ? event.workflow_run : null;
  } catch {
    return null;
  }
}

function isReviewWorkerDelivery(env) {
  return ["schedule", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME) || !!readTrustedWatchdogRun(env);
}

function isAdmittedReviewQueueRecovery(env) {
  if (env.AUTOMATION_REVIEW_QUEUE_RECOVERY_ADMITTED !== "true" || env.GITHUB_EVENT_NAME !== "workflow_dispatch"
    || env.GITHUB_RUN_ATTEMPT !== "1" || env.GITHUB_WORKFLOW_REF !== `${REPOSITORY}/${QUEUE_WORKFLOW}@refs/heads/main`
    || !env.GITHUB_EVENT_PATH) return false;
  try {
    const event = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
    const { schedule_recovery_intent: intent, ...manualInputs } = event.inputs || {};
    return event.repository?.full_name === REPOSITORY
      && typeof intent === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(intent)
      && Object.values(manualInputs).every(value => value === "" || value === null);
  } catch {
    return false;
  }
}

function invariant(condition, code) {
  if (!condition) { const error = new Error(code); error.code = code; throw error; }
}

async function readActionsEvidence(pathname, env, fetchImpl) {
  invariant(env.GITHUB_TOKEN, "QUEUE_WORKER_SCHEDULE_READ_CREDENTIAL_MISSING");
  const response = await fetchImpl(`https://api.github.com/repos/${REPOSITORY}/actions/${pathname}`, {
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

async function watchdogFallbackHold(env, fetchImpl = fetch, now = Date.now) {
  const run = readTrustedWatchdogRun(env);
  invariant(run, "QUEUE_WORKER_WATCHDOG_RUN_UNBOUND");
  if (!await watchdogFallbackDue(env, fetchImpl, now)) return "ROUTINE_SCHEDULE_PRESENT";
  if (!await watchdogExecutionStarted(run, env, fetchImpl)) return "WATCHDOG_EXECUTION_SKIPPED";
  return null;
}

function controlClient(env = process.env) {
  const { createClient } = require("@supabase/supabase-js");
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function checkpoint(client, requestId, status, name, evidence = {}, env = process.env) {
  const { data, error } = await client.rpc("record_automation_review_execution_checkpoint", {
    p_execution_request_id: requestId,
    p_actor: `github-actions:${env.GITHUB_ACTOR || "unknown"}`,
    p_new_status: status,
    p_checkpoint: name,
    p_evidence: evidence,
  });
  invariant(!error && data, "EXECUTION_CHECKPOINT_FAILED");
  return data;
}

async function claimDispatched(client, request, options, env = process.env) {
  if (request.status === "DISPATCHED") return request;
  invariant(request.status === "QUEUED", "EXECUTION_REQUEST_BINDING_DRIFT");
  return checkpoint(client, options.executionRequestId, "DISPATCHED", "WORKFLOW_DISPATCH_CLAIMED", {
    run_id: String(env.GITHUB_RUN_ID),
    run_url: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`,
    commit_sha: env.GITHUB_SHA,
    database_writes: 0,
  }, env);
}

async function loadControlState(client, options, contract, env = process.env) {
  const [{ data: review, error: reviewError }, { data: request, error: requestError }, { data: events, error: eventsError }] = await Promise.all([
    client.from("product_match_review_queue").select("*").eq("id", options.reviewItemId).maybeSingle(),
    client.from("automation_review_execution_requests").select("*").eq("id", options.executionRequestId).maybeSingle(),
    client.from("product_match_review_events").select("event_type,actor,previous_status,new_status,source_row_fingerprint,plan_fingerprint,created_at").eq("review_id", options.reviewItemId).order("created_at", { ascending: false }),
  ]);
  invariant(!reviewError && review, "REVIEW_ITEM_NOT_FOUND");
  invariant(!requestError && request, "EXECUTION_REQUEST_NOT_FOUND");
  invariant(!eventsError && events, "APPROVAL_AUDIT_READ_FAILED");
  invariant(String(request.review_id) === options.reviewItemId
    && request.review_fingerprint === options.reviewFingerprint
    && request.idempotency_key === options.executionIdempotencyKey
    && request.retailer_slug === options.retailer
    && request.execution_mode === options.mode,
  "EXECUTION_REQUEST_BINDING_DRIFT");
  invariant(request.plan_fingerprint === options.reviewPlanFingerprint
    && String(request.retailer_id) === String(contract.retailerId)
    && request.workflow_name === contract.workflowName
    && request.environment_name === contract.environment,
  "EXECUTION_REQUEST_BINDING_DRIFT");
  invariant(review.review_status === "APPROVED"
    && review.source_row_fingerprint === options.reviewFingerprint
    && review.plan_fingerprint === options.reviewPlanFingerprint
    && contract.operations.has(review.operation_type)
    && String(review.retailer_id) === String(contract.retailerId)
    && options.retailer === contract.retailerSlug,
  "REVIEW_BINDING_DRIFT");
  invariant(review.expires_at && Date.parse(review.expires_at) > Date.now(), "REVIEW_EVIDENCE_EXPIRED");
  const approvalEvent = events.find((event) => event.previous_status === "PENDING" && event.new_status === "APPROVED"
    && event.source_row_fingerprint === review.source_row_fingerprint
    && event.plan_fingerprint === review.plan_fingerprint);
  invariant(review.decision_actor && review.decision_at
    && approvalEvent?.actor === "authenticated-admin",
  "APPROVAL_AUDIT_MISSING");
  let canonicalCapture = null;
  try { canonicalCapture = canonicalTimestamp(review.source_captured_at, "source_captured_at"); } catch {}
  invariant(review.plan_fingerprint && review.before_state && review.proposed_state && canonicalCapture, "REVIEW_PLAN_EVIDENCE_MISSING");
  invariant(request.operation_type === review.operation_type, "EXECUTION_REQUEST_BINDING_DRIFT");
  const claimedRequest = await claimDispatched(client, request, options, env);
  return { review, request: claimedRequest };
}

if (require.main === module) {
  watchdogFallbackHold(process.env).then(reason => {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `eligible=${reason === null}\n`);
    console.log(reason ?? "WATCHDOG_FALLBACK_ELIGIBLE");
  }).catch(() => {
    console.error("Could not verify Watchdog fallback eligibility");
    process.exitCode = 1;
  });
}

module.exports = { checkpoint, claimDispatched, controlClient, invariant, isAdmittedReviewQueueRecovery, isReviewWorkerDelivery, isTrustedWatchdogDelivery,
  loadControlState, readTrustedWatchdogRun, watchdogFallbackDue, watchdogExecutionStarted, watchdogFallbackHold };
