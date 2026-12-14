const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { createClient } = require("@supabase/supabase-js");
const { assertBaselineBeforeState } = require("./automation-review-shared-retailer-worker");
const { adaptersForWorkerKind } = require("./lib/automation-review-adapter-registry");
const { canonicalJson, normalizeDecimalString } = require("./lib/canonical-json");
const { prepareAutomationReviewIdempotencyTransition } = require("./lib/retailer-offer-sync/automation-review-decision");
const { summariseCommittedRefresh } = require("./lib/retailer-offer-sync/sequential-execution-progress");
const { hash: postflightHash, run: runPostflight, verifyPostflight } = require("./retailer-offer-refresh-postflight");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "tmp", "automation-review-execution");
const APPROVED_EVIDENCE = path.join(ROOT, "docs", "retailer-automation", "evidence");
const MISSING_RECEIPT = "Missing transaction-scoped refresh evidence";
const REQUEST_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ADAPTERS = Object.freeze(Object.fromEntries(adaptersForWorkerKind("shared-retailer").map((entry) => [entry.retailerSlug, entry])));

function invariant(condition, code) {
  if (!condition) { const error = new Error(code); error.code = code; throw error; }
}

function parseArgs(argv) {
  const values = {};
  for (const argument of argv) {
    const match = argument.match(/^--(mode|execution-request-id|artifact-directory|github-output)=(.*)$/);
    invariant(match && values[match[1]] === undefined, "RECOVERY_ARGUMENT_INVALID");
    values[match[1]] = match[2];
  }
  invariant(["metadata", "recover"].includes(values.mode), "RECOVERY_MODE_INVALID");
  invariant(REQUEST_PATTERN.test(values["execution-request-id"] || ""), "RECOVERY_REQUEST_ID_INVALID");
  if (values.mode === "recover") invariant(Boolean(values["artifact-directory"]), "RECOVERY_ARTIFACT_DIRECTORY_REQUIRED");
  return { mode: values.mode, executionRequestId: values["execution-request-id"], artifactDirectory: values["artifact-directory"] || null, githubOutput: values["github-output"] || null };
}

function assertContext(options, env = process.env) {
  invariant(env.GITHUB_ACTIONS === "true" && env.GITHUB_EVENT_NAME === "workflow_dispatch"
    && env.GITHUB_REF === "refs/heads/main" && env.GITHUB_REPOSITORY === "SupplementScout/supplementscout",
  "RECOVERY_CONTEXT_INVALID");
  invariant(env.AUTOMATION_REVIEW_RECOVERY_REQUEST_ID === options.executionRequestId, "RECOVERY_CONTEXT_REQUEST_DRIFT");
  invariant(env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY, "RECOVERY_CONTROL_CREDENTIAL_MISSING");
  invariant(!env.AUTOMATION_REVIEW_RECOVERY_EVIDENCE_SHA256 || (options.mode === "recover"
    && /^[0-9a-f]{64}$/.test(env.AUTOMATION_REVIEW_RECOVERY_EVIDENCE_SHA256)), "RECOVERY_RECEIPT_APPROVAL_INVALID");
}

function client(env = process.env) {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function loadFailedState(db, requestId) {
  const requestResult = await db.from("automation_review_execution_requests").select("*").eq("id", requestId).maybeSingle();
  invariant(!requestResult.error && requestResult.data, "RECOVERY_REQUEST_READ_FAILED");
  const request = requestResult.data;
  const reviewResult = await db.from("product_match_review_queue").select("*").eq("id", String(request.review_id)).maybeSingle();
  invariant(!reviewResult.error && reviewResult.data, "RECOVERY_REVIEW_READ_FAILED");
  const review = reviewResult.data;
  invariant(request.status === "FAILED" && request.last_checkpoint === "EXECUTION_FAILED" && Number(request.database_writes) > 0, "RECOVERY_REQUEST_STATE_INVALID");
  invariant(review.review_status === "FAILED" && String(review.execution_id) === String(request.id), "RECOVERY_REVIEW_STATE_INVALID");
  invariant(request.review_fingerprint === review.source_row_fingerprint && request.plan_fingerprint === review.plan_fingerprint, "RECOVERY_FINGERPRINT_DRIFT");
  invariant(Boolean(ADAPTERS[request.retailer_slug]), "RECOVERY_ADAPTER_UNSUPPORTED");
  return { request, review };
}

function findUnique(directory, basename) {
  const matches = [];
  const visit = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const candidate = path.join(current, entry.name);
      if (entry.isDirectory()) visit(candidate);
      else if (entry.name === basename) matches.push(candidate);
    }
  };
  visit(path.resolve(directory));
  invariant(matches.length === 1, "RECOVERY_ARTIFACT_SCOPE_INVALID");
  return matches[0];
}

function recoveryTransition(review, request) {
  return prepareAutomationReviewIdempotencyTransition({
    review,
    decision: {
      kind: "automation-review-owner-decision-v1",
      execution_request_id: String(request.id),
      review_id: String(review.id),
      retailer_id: String(request.retailer_id),
      retailer_slug: request.retailer_slug,
      review_fingerprint: request.review_fingerprint,
      plan_fingerprint: request.plan_fingerprint,
      idempotency_key: request.idempotency_key,
    },
  });
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function recoveryOfferFingerprint(offer) {
  const { offer_id, price, shipping_cost, total_price, in_stock, url, external_url, last_checked_at } = offer;
  return postflightHash({ offer_id: String(offer_id), price: normalizeDecimalString(price),
    shipping_cost: normalizeDecimalString(shipping_cost), total_price: normalizeDecimalString(total_price),
    in_stock, url, external_url, last_checked_at });
}

function restoreCommittedEvidence({ request, review, originals, proof, approvedDigest }) {
  invariant(/^[0-9a-f]{64}$/.test(approvedDigest || "") && sha256(canonicalJson(proof)) === approvedDigest,
    "RECOVERY_RECEIPT_OWNER_APPROVAL_MISMATCH");
  const { baseline, execution, postflight } = Object.fromEntries(Object.entries(originals)
    .map(([name, bytes]) => [name, JSON.parse(bytes)]));
  invariant(request.error_code === MISSING_RECEIPT && postflight.result === "FAIL" && postflight.reason === MISSING_RECEIPT
    && postflight.baseline_hash === baseline.evidence_hash
    && execution.executions === undefined && execution.transaction_scoped_verification === undefined,
  "RECOVERY_RECEIPT_INCIDENT_MISMATCH");
  invariant(proof.kind === "automation-review-committed-receipt-recovery-v1"
    && proof.execution_request_id === request.id && proof.review_id === String(review.id)
    && proof.retailer_id === String(request.retailer_id) && proof.original_run_id === String(request.run_id)
    && proof.original_commit_sha === request.commit_sha
    && proof.review_fingerprint === request.review_fingerprint && proof.plan_fingerprint === request.plan_fingerprint
    && proof.baseline_hash === request.before_state_hash
    && Object.entries(originals).every(([name, bytes]) => sha256(bytes) === proof.original_sha256?.[name]),
  "RECOVERY_RECEIPT_ORIGINAL_BINDING_DRIFT");
  const { receipt, offer_fingerprints: fingerprints } = proof;
  const offerIds = new Set(execution.execution_offer_ids.map(String));
  invariant(receipt?.status === "APPLIED" && receipt.business_writes === Number(request.database_writes)
    && canonicalJson(receipt.expected_deltas ?? null) === canonicalJson(execution.expected_deltas)
    && fingerprints && Object.keys(fingerprints).length === offerIds.size && [...offerIds].every(id => Object.hasOwn(fingerprints, id)),
  "RECOVERY_RECEIPT_SCOPE_DRIFT");
  const rows = postflight.snapshot.rows.filter(row => offerIds.has(String(row.offer_id))).map(row => {
    invariant(recoveryOfferFingerprint(row) === fingerprints[row.offer_id], "RECOVERY_RECEIPT_OFFER_STATE_DRIFT");
    const { offer_id, price, shipping_cost, total_price, in_stock, url, external_url, last_checked_at } = row;
    return { offer_id, atomic_plan: { offer: { values: { price, shipping_cost, total_price, in_stock, url, last_checked_at } },
      retailer_product: { values: { external_url } } } };
  });
  const child = { child_plan_id: receipt.child_plan_id, artifact: { retailer_id: proof.retailer_id, rows } };
  const enriched = { ...execution, executions: [receipt],
    transaction_scoped_verification: summariseCommittedRefresh([child], [{ result: receipt }], execution.expected_deltas) };
  const verified = verifyPostflight(baseline, postflight.snapshot, enriched);
  invariant(verified.postflight_hash === postflight.postflight_hash && verified.stock_change_count === 1
    && verified.freshness_change_count === 20 && verified.price_history_delta === 0, "RECOVERY_RECEIPT_READBACK_DRIFT");
  const selected = row => String(row.offer_id) === String(review.offer_id);
  invariant(review.before_state.in_stock !== review.proposed_state.in_stock, "RECOVERY_RECEIPT_APPROVED_STOCK_UNCHANGED");
  assertBaselineBeforeState(baseline.snapshot.rows.find(selected), review);
  assertBaselineBeforeState(postflight.snapshot.rows.find(selected), { ...review, before_state: review.proposed_state });
  return { execution: enriched, verified };
}

async function run(options, dependencies = {}) {
  const env = dependencies.env || process.env;
  assertContext(options, env);
  const db = dependencies.client || client(env);
  const { request, review } = await loadFailedState(db, options.executionRequestId);
  if (options.mode === "metadata") {
    invariant(/^[1-9][0-9]*$/.test(String(request.run_id || "")), "RECOVERY_ORIGINAL_RUN_ID_INVALID");
    if (options.githubOutput) fs.appendFileSync(options.githubOutput, `original_run_id=${request.run_id}\n`);
    return { result: "PASS", mode: "metadata", original_run_id: String(request.run_id), database_writes: 0 };
  }

  const adapter = ADAPTERS[request.retailer_slug];
  const approvedDigest = env.AUTOMATION_REVIEW_RECOVERY_EVIDENCE_SHA256 || "";
  env.RETAILER_REFRESH_PROFILE = adapter.sharedEngine.profile;
  const engine = dependencies.engine || require(path.join(ROOT, adapter.sharedEngine.engineModule));
  const baselinePath = findUnique(options.artifactDirectory, `${request.id}-baseline.json`);
  let executionPath = findUnique(options.artifactDirectory, `${request.id}-execution.json`);
  const originalPostflightPath = findUnique(options.artifactDirectory, `${request.id}-postflight.json`);
  const originals = { baseline: fs.readFileSync(baselinePath), execution: fs.readFileSync(executionPath),
    postflight: fs.readFileSync(originalPostflightPath) };
  const baseline = JSON.parse(originals.baseline);
  const execution = JSON.parse(originals.execution);
  const originalPostflight = JSON.parse(originals.postflight);
  invariant(baseline.result === "PASS" && baseline.evidence_hash === request.before_state_hash, "RECOVERY_BASELINE_BINDING_DRIFT");
  invariant(execution.result === "PASS_WITH_REVIEW" && execution.executed_plan_count === 20 && execution.execution_offer_ids.includes(String(review.offer_id)), "RECOVERY_EXECUTION_ARTIFACT_DRIFT");
  const outDir = dependencies.outDir || OUT;
  let rebound = null;
  if (approvedDigest) {
    const filename = `REVIEW-QUEUE-APPLIED-${request.id}.json`;
    const evidenceDir = dependencies.evidenceDirectory || APPROVED_EVIDENCE;
    const proof = JSON.parse(fs.readFileSync(path.join(evidenceDir, filename), "utf8"));
    rebound = restoreCommittedEvidence({ request, review, originals, proof, approvedDigest });
  } else {
    invariant(originalPostflight.result === "PASS" && originalPostflight.baseline_hash === baseline.evidence_hash && originalPostflight.stock_change_count === 1 && originalPostflight.freshness_change_count === 20 && originalPostflight.price_history_delta === 0, "RECOVERY_ORIGINAL_POSTFLIGHT_DRIFT");
  }

  fs.mkdirSync(outDir, { recursive: true });
  if (rebound) {
    executionPath = path.join(outDir, `${request.id}-receipt-bound-execution.json`);
    fs.writeFileSync(executionPath, `${JSON.stringify(rebound.execution, null, 2)}\n`, { flag: "wx" });
  }
  const recoveryPostflightPath = path.join(outDir, `${request.id}-recovery-postflight.json`);
  const postflight = await (dependencies.runPostflight || runPostflight)({ profile: adapter.sharedEngine.postflightProfile, mode: "postflight", baseline: baselinePath, execution: executionPath, output: recoveryPostflightPath }, dependencies);
  invariant(postflight.result === "PASS" && postflight.stock_change_count === 1 && postflight.freshness_change_count === 20 && postflight.price_history_delta === 0, "RECOVERY_POSTFLIGHT_FAILED");

  const after = await engine.readState("production");
  const fresh = await engine.buildIdempotencyRun("production", after, recoveryTransition(review, request));
  const selectedAfter = fresh.classification.rows.find((row) => String(row.offer_id) === String(review.offer_id));
  invariant(selectedAfter?.action === "VERIFY_NO_CHANGE", "RECOVERY_IDEMPOTENCY_FAILED");
  const confirmations = execution.execution_offer_ids.filter((offerId) => String(offerId) !== String(review.offer_id));
  invariant(confirmations.length === 19, "RECOVERY_CONFIRMATION_SCOPE_DRIFT");
  const evidence = {
    kind: "automation-review-verified-postflight-recovery-v1",
    original_run_id: String(request.run_id),
    original_commit_sha: request.commit_sha,
    recovery_run_id: String(env.GITHUB_RUN_ID),
    recovery_commit_sha: env.GITHUB_SHA,
    baseline_hash: baseline.evidence_hash,
    postflight_hash: postflight.postflight_hash,
    executed_offer_ids: [String(review.offer_id)],
    freshness_confirmation_offer_ids: confirmations,
    actual_deltas: { freshness: postflight.freshness_change_count, price: postflight.price_change_count, stock: postflight.stock_change_count, shipping: postflight.shipping_change_count, total: postflight.total_change_count, offer_url: postflight.offer_url_change_count, mapping_url: postflight.mapping_url_change_count },
    price_history_delta: postflight.price_history_delta,
    database_writes: Number(request.database_writes),
    idempotency_result: "PASS",
    ...(rebound ? { recovery_evidence_sha256: approvedDigest, original_reconstructed_postflight_hash: rebound.verified.postflight_hash } : {}),
  };
  const result = await db.rpc("reconcile_automation_review_verified_postflight", { p_execution_request_id: request.id, p_actor: `github-actions:${env.GITHUB_ACTOR || "unknown"}`, p_evidence: evidence });
  invariant(!result.error && result.data?.status === "EXECUTED", "RECOVERY_CONTROL_RECONCILIATION_FAILED");
  const report = { schema_version: 1, kind: "automation-review-verified-postflight-recovery-v1", result: "PASS", execution_request_id: request.id, review_id: String(review.id), retailer_slug: request.retailer_slug, control_status: result.data.status, catalogue_writes: 0, ...evidence };
  fs.writeFileSync(path.join(outDir, `${request.id}-recovery-result.json`), `${JSON.stringify(report, null, 2)}\n`, { flag: "wx" });
  return report;
}

if (require.main === module) run(parseArgs(process.argv.slice(2))).then((result) => console.log(JSON.stringify(result))).catch((error) => { console.error(error.stack || error.message); process.exitCode = 1; });

module.exports = { ADAPTERS, assertContext, findUnique, loadFailedState, parseArgs, recoveryOfferFingerprint, recoveryTransition, restoreCommittedEvidence, run };
