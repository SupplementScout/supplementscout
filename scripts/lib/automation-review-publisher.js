const crypto = require("node:crypto");
const reasonContract = require("../../config/automation-review-reason-codes.json");

const ACTIVE_STATUSES = new Set(["PENDING", "APPROVED"]);
const TERMINAL_STATUSES = new Set(["EXPIRED", "REJECTED", "IGNORED", "EXECUTED", "FAILED"]);
const REVIEW_KINDS = new Set(["IDENTITY_CONFLICT", "COMMERCIAL_CHANGE", "SOURCE_FAILURE", "MAPPING_DRIFT", "POLICY_REVIEW"]);
const OPERATIONS = new Set([
  "VERIFY_NO_CHANGE",
  "UPDATE_PRICE",
  "UPDATE_STOCK",
  "UPDATE_PRICE_AND_STOCK",
  "IDENTITY_PROMOTION",
  "REBIND_EXISTING_VARIANT",
  "SOURCE_MISSING",
  "UNAVAILABLE_DECISION",
  "MANUAL_REVIEW",
  "MANUAL_REVIEW_IDENTITY",
  "SCOPE_EXPANSION_REVIEW",
]);
if (reasonContract.schema_version !== 1
  || !Array.isArray(reasonContract.reason_codes)
  || reasonContract.reason_codes.length === 0
  || new Set(reasonContract.reason_codes).size !== reasonContract.reason_codes.length
  || reasonContract.reason_codes.some((reason) => !/^[A-Z][A-Z0-9_]*$/.test(reason))) {
  throw new Error("Invalid canonical Review Queue reason contract");
}
const REASON_CODES = new Set(reasonContract.reason_codes);
const HEX64 = /^[0-9a-f]{64}$/;
const REVIEW_EVIDENCE_PROVENANCE = new Set([
  "workflow_run_id", "artifact_id", "artifact_digest", "contract_sha256",
  "source_fingerprint", "review_scope_fingerprint",
]);
const MAX_BATCH_ROWS = 1000;
const CATALOGUE_COUNT_KEYS = Object.freeze([
  "products",
  "product_variants",
  "retailer_products",
  "offers",
  "price_history",
]);

function fail(message) {
  throw new Error(message);
}

function sha256(value) {
  return crypto.createHash("sha256").update(typeof value === "string" ? value : canonicalJson(value)).digest("hex");
}

function sqlJsonCatalogueCounts(value = {}) {
  const keys = Object.keys(value).sort();
  if (keys.length !== CATALOGUE_COUNT_KEYS.length || keys.some((key) => !CATALOGUE_COUNT_KEYS.includes(key))) fail("Unexpected catalogue count keys");
  const out = {};
  for (const key of CATALOGUE_COUNT_KEYS) {
    const raw = value[key];
    if (!/^\d+$/.test(String(raw))) fail(`Invalid catalogue count for ${key}`);
    const number = Number(raw);
    if (!Number.isSafeInteger(number) || number < 0) fail(`Unsafe catalogue count for ${key}`);
    out[key] = number;
  }
  return out;
}

function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
}

function reasonList(value) {
  const values = Array.isArray(value) ? value : String(value || "").split(/[,|]/);
  return values.map((item) => String(item).trim()).filter(Boolean);
}

function activeProblemKey(row) {
  return `${row.retailer_id}:${row.offer_id}`;
}

function rowProblemKey(row) {
  return `${activeProblemKey(row)}:${row.source_row_fingerprint}`;
}

function validateManifest(manifest, options = {}) {
  if (!manifest || typeof manifest !== "object") fail("Review publisher manifest must be an object");
  if (manifest.schema_version !== 1 || manifest.kind !== "automation-review-publisher-manifest") fail("Unexpected review publisher manifest schema");
  if (!manifest.generated_at || Number.isNaN(Date.parse(manifest.generated_at))) fail("Manifest generated_at is required");
  if (!Array.isArray(manifest.rows) || manifest.rows.length > (options.maxRows || MAX_BATCH_ROWS)) fail("Manifest row batch limit exceeded");
  if (!Array.isArray(manifest.observed_offer_ids)) fail("Manifest observed_offer_ids is required");
  const rows = manifest.rows.map((row, index) => validateRow(row, index));
  const observed = manifest.observed_offer_ids.map((id) => String(id));
  if (new Set(rows.map(rowProblemKey)).size !== rows.length) fail("Manifest contains duplicate active problem fingerprints");
  if (new Set(rows.map(activeProblemKey)).size !== rows.length) fail("Manifest contains conflicting active reviews for one retailer offer");
  if (rows.some((row) => !observed.includes(String(row.offer_id)))) fail("Every review row offer must be present in observed_offer_ids");
  if (!manifest.retailer || !manifest.retailer_id) fail("Manifest retailer binding is required");
  if (rows.some((row) => String(row.retailer_id) !== String(manifest.retailer_id) || row.retailer !== manifest.retailer)) fail("Manifest row retailer binding mismatch");
  if (manifest.report_sha256 && !HEX64.test(manifest.report_sha256)) fail("Invalid report_sha256");
  if (manifest.artifact_sha256 && !HEX64.test(manifest.artifact_sha256)) fail("Invalid artifact_sha256");
  if (manifest.commit_sha && !/^[0-9a-f]{7,40}$/.test(manifest.commit_sha)) fail("Invalid commit_sha");
  return { ...manifest, rows, observed_offer_ids: observed };
}

function validateRow(row, index) {
  if (!row || typeof row !== "object") fail(`Review row ${index} must be an object`);
  const required = ["retailer_id", "retailer", "offer_id", "review_status", "review_kind", "operation_type", "reason_codes", "source_row_fingerprint", "source_captured_at", "expires_at"];
  for (const key of required) if (row[key] === undefined || row[key] === null || row[key] === "") fail(`Review row ${index} missing ${key}`);
  if (row.review_status !== "PENDING") fail(`Review row ${index} must be PENDING`);
  if (!REVIEW_KINDS.has(row.review_kind)) fail(`Unknown review kind ${row.review_kind}`);
  if (!OPERATIONS.has(row.operation_type)) fail(`Unknown operation ${row.operation_type}`);
  const reasons = reasonList(row.reason_codes);
  if (!reasons.length || reasons.some((reason) => !REASON_CODES.has(reason))) fail(`Unknown reason code in row ${index}`);
  if (!HEX64.test(row.source_row_fingerprint)) fail(`Invalid source_row_fingerprint in row ${index}`);
  if (row.plan_fingerprint !== undefined && row.plan_fingerprint !== null && row.plan_fingerprint !== "" && !HEX64.test(row.plan_fingerprint)) fail(`Invalid plan_fingerprint in row ${index}`);
  if (Number.isNaN(Date.parse(row.source_captured_at)) || Number.isNaN(Date.parse(row.expires_at)) || Date.parse(row.expires_at) <= Date.parse(row.source_captured_at)) fail(`Invalid timestamps in row ${index}`);
  for (const key of ["before_state", "proposed_state", "impact_summary", "source_evidence"]) {
    if (row[key] !== null && row[key] !== undefined && (typeof row[key] !== "object" || Array.isArray(row[key]))) fail(`Review row ${index} ${key} must be an object or null`);
  }
  return {
    ...row,
    retailer_id: String(row.retailer_id),
    offer_id: String(row.offer_id),
    retailer_product_id: row.retailer_product_id == null ? null : String(row.retailer_product_id),
    current_product_id: row.current_product_id == null ? null : String(row.current_product_id),
    current_variant_id: row.current_variant_id == null ? null : String(row.current_variant_id),
    proposed_product_id: row.proposed_product_id == null ? null : String(row.proposed_product_id),
    proposed_variant_id: row.proposed_variant_id == null ? null : String(row.proposed_variant_id),
    before_state: row.before_state || null,
    proposed_state: row.proposed_state || null,
    impact_summary: row.impact_summary || {},
    source_evidence: row.source_evidence || {},
  };
}

function validateRetailerBinding(manifest, retailers) {
  const matched = (retailers || []).find((row) => String(row.id) === String(manifest.retailer_id));
  if (!matched || matched.name !== manifest.retailer) fail("Review publisher retailer binding mismatch");
}

async function fetchActiveExecutionRequests(db, retailerId, activeRows) {
  if (!activeRows.some(row => row.review_status === "APPROVED")) return [];
  const { data, error } = await db.from("automation_review_execution_requests")
    .select("id,review_id,retailer_id,retailer_slug,review_fingerprint,plan_fingerprint,operation_type,execution_mode,status,database_writes,run_id,completed_at")
    .eq("retailer_id", retailerId).in("status", ["QUEUED", "DISPATCHED", "EXECUTING"]);
  if (error) throw error;
  return data || [];
}

function expiredQueuedExecution(active, manifest, requests = []) {
  const expires = Date.parse(active.expires_at);
  if (active.review_kind !== "COMMERCIAL_CHANGE"
    || !["UPDATE_PRICE", "UPDATE_STOCK", "UPDATE_PRICE_AND_STOCK"].includes(active.operation_type)
    || !Number.isFinite(expires) || expires > Date.parse(manifest.generated_at)) return null;
  const bound = requests.filter(request => String(request.review_id) === String(active.id));
  if (bound.length !== 1) return null;
  const request = bound[0];
  return request.status === "QUEUED"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request.id)
    && request.review_fingerprint === active.source_row_fingerprint
    && /^[0-9a-f]{64}$/.test(active.plan_fingerprint)
    && request.plan_fingerprint === active.plan_fingerprint
    && String(request.retailer_id) === String(active.retailer_id)
    && request.retailer_slug === manifest.retailer_slug
    && request.operation_type === active.operation_type
    && request.execution_mode === "review-queue"
    && (request.database_writes == null || request.database_writes === 0)
    && request.run_id == null && request.completed_at == null
    ? request : null;
}

function approvedReviewReconciliationConflicts(manifest, activeRows, executionRequests) {
  const incoming = new Set(manifest.rows.map(rowProblemKey));
  const observed = new Set(manifest.observed_offer_ids.map(id => `${manifest.retailer_id}:${id}`));
  return activeRows.filter(row => row.review_status === "APPROVED"
    && observed.has(activeProblemKey(row)) && !incoming.has(rowProblemKey(row))
    && !expiredQueuedExecution(row, manifest, executionRequests));
}

function planPublication(manifestInput, activeRowsInput, options = {}) {
  const manifest = validateManifest(manifestInput, options);
  const activeRows = (activeRowsInput || []).filter((row) => ACTIVE_STATUSES.has(row.review_status));
  if (new Set(activeRows.map(rowProblemKey)).size !== activeRows.length) fail("Existing duplicate active problem fingerprints require controlled reconciliation");
  const incomingByProblem = new Map(manifest.rows.map((row) => [rowProblemKey(row), row]));
  const incomingByOffer = new Map(manifest.rows.map(row => [activeProblemKey(row), row]));
  const created = [];
  const refreshed = [];
  const preserved = [];
  const expired = [];
  const activeByProblem = new Map(activeRows.map((row) => [rowProblemKey(row), row]));
  const activeByOffer = new Map();
  const refreshedProblems = new Set();
  if (options.allowPendingEvidenceRefresh) {
    for (const row of activeRows) {
      const key = activeProblemKey(row);
      activeByOffer.set(key, activeByOffer.has(key) ? null : row);
    }
  }
  for (const row of manifest.rows) {
    const existing = activeByProblem.get(rowProblemKey(row));
    if (existing?.review_status === "APPROVED") preserved.push({ existing, row });
    else if (existing) {
      assertRefreshIdentity(existing, row);
      refreshed.push({ existing, row });
    }
    else {
      const prior = activeByOffer.get(activeProblemKey(row));
      if (prior && canRefreshPendingEvidence(prior, row)) {
        refreshed.push({ existing: prior, row, sourceChanged: true });
        refreshedProblems.add(rowProblemKey(prior));
      } else created.push(row);
    }
  }
  const observed = new Set(manifest.observed_offer_ids.map((id) => `${manifest.retailer_id}:${id}`));
  for (const active of activeRows) {
    const key = activeProblemKey(active);
    if (incomingByProblem.has(rowProblemKey(active)) || refreshedProblems.has(rowProblemKey(active))) continue;
    if (!observed.has(key)) continue;
    if (active.review_status === "APPROVED") {
      const execution = expiredQueuedExecution(active, manifest, options.executionRequests);
      if (!execution) fail("Approved decision requires controlled reconciliation before evidence replacement");
      expired.push({ existing: active, execution_request: execution, replacement: null, replacement_id: null,
        code: "REVIEW_EVIDENCE_EXPIRED", message: "Unstarted execution expired before fresh source reconciliation; new evidence requires a new owner decision." });
      continue;
    }
    // The replacement may already exist (a compatible historical card was
    // previously missed). Link to it instead of falsely resolving the problem.
    const replacement = incomingByOffer.get(key) || null;
    expired.push({
      existing: active,
      replacement,
      replacement_id: replacement ? activeByProblem.get(rowProblemKey(replacement))?.id || null : null,
      code: replacement ? "EVIDENCE_SUPERSEDED" : "RESOLVED_BY_SOURCE",
      message: replacement ? "Fresh evidence produced a new semantic problem fingerprint for this offer." : "Fresh evidence no longer reports this active review problem.",
    });
  }
  return {
    result: "PASS",
    manifest,
    counts: {
      incoming: manifest.rows.length,
      active_existing: activeRows.length,
      created: created.length,
      refreshed: refreshed.length,
      preserved: preserved.length,
      expired: expired.length,
      catalogue_writes: 0,
    },
    created,
    refreshed,
    preserved,
    expired,
    plan_hash: sha256({ manifest: { retailer_id: manifest.retailer_id, rows: manifest.rows.map(rowProblemKey), observed_offer_ids: manifest.observed_offer_ids }, created: created.map(rowProblemKey), refreshed: refreshed.map((item) => item.existing.id), preserved: preserved.map((item) => item.existing.id), expired: expired.map((item) => item.existing.id) }),
  };
}

function expectedState(row) {
  return {
    review_id: row && row.id != null ? String(row.id) : null,
    review_status: row && row.review_status ? row.review_status : null,
    source_row_fingerprint: row && row.source_row_fingerprint ? row.source_row_fingerprint : null,
    superseded_by_review_id: row && row.superseded_by_review_id != null ? String(row.superseded_by_review_id) : null,
  };
}

function publicationRow(row) {
  const textOrNull = (value) => value == null || value === "" ? null : String(value);
  const numberOrNull = (value) => value == null || value === "" ? null : String(value);
  return {
    snapshot_id: textOrNull(row.snapshot_id) || `automation-review-${row.retailer_id}-${row.offer_id}`,
    review_item_id: textOrNull(row.review_item_id) || `${row.retailer_id}:${row.offer_id}:${row.source_row_fingerprint}`,
    source_record_id: textOrNull(row.source_record_id) || `${row.retailer_id}:${row.offer_id}`,
    retailer: row.retailer,
    product_title: row.product_title || `Offer ${row.offer_id}`,
    variant_title: textOrNull(row.variant_title),
    primary_status: row.primary_status || row.review_status || "PENDING",
    reason_codes: Array.isArray(row.reason_codes) ? row.reason_codes.join(",") : String(row.reason_codes || ""),
    confidence: row.confidence || "LOW",
    canonical_candidates: Array.isArray(row.canonical_candidates) ? row.canonical_candidates : [],
    source_sku: textOrNull(row.source_sku),
    source_gtin: textOrNull(row.source_gtin),
    source_weight: textOrNull(row.source_weight),
    source_price: row.source_price == null || row.source_price === "" ? null : String(row.source_price),
    source_url: textOrNull(row.source_url),
    suggested_action: row.suggested_action || row.operation_type || "",
    retailer_id: String(row.retailer_id),
    retailer_product_id: numberOrNull(row.retailer_product_id),
    offer_id: String(row.offer_id),
    current_product_id: numberOrNull(row.current_product_id),
    current_variant_id: numberOrNull(row.current_variant_id),
    proposed_product_id: numberOrNull(row.proposed_product_id),
    proposed_variant_id: numberOrNull(row.proposed_variant_id),
    review_status: row.review_status,
    review_kind: row.review_kind,
    operation_type: row.operation_type,
    before_state: row.before_state || null,
    proposed_state: row.proposed_state || null,
    impact_summary: row.impact_summary || {},
    source_evidence: row.source_evidence || {},
    source_captured_at: row.source_captured_at,
    expires_at: row.expires_at,
    workflow_run_url: textOrNull(row.workflow_run_url),
    artifact_url: textOrNull(row.artifact_url),
    source_row_fingerprint: row.source_row_fingerprint,
    artifact_fingerprint: row.artifact_fingerprint || row.source_row_fingerprint,
    plan_fingerprint: textOrNull(row.plan_fingerprint),
    plan_artifact_sha256: textOrNull(row.plan_artifact_sha256),
  };
}

function textOrNull(value) {
  return value == null || value === "" ? null : String(value);
}

function refreshIdentity(row) {
  return {
    retailer_id: String(row.retailer_id),
    retailer_product_id: textOrNull(row.retailer_product_id),
    offer_id: String(row.offer_id),
    current_product_id: textOrNull(row.current_product_id),
    current_variant_id: textOrNull(row.current_variant_id),
    proposed_product_id: textOrNull(row.proposed_product_id),
    proposed_variant_id: textOrNull(row.proposed_variant_id),
    review_kind: row.review_kind,
    operation_type: row.operation_type,
    reason_codes: reasonList(row.reason_codes).join(","),
    source_row_fingerprint: row.source_row_fingerprint,
  };
}

function reviewProblem(row) {
  return {
    before_state: row.before_state || null,
    proposed_state: row.proposed_state || null,
    impact_summary: row.impact_summary || {},
  };
}

function reviewSourceSemantics(row) {
  return Object.fromEntries(Object.entries(row.source_evidence || {})
    .filter(([name]) => !REVIEW_EVIDENCE_PROVENANCE.has(name)));
}

function canRefreshPendingEvidence(existing, incoming) {
  const beforeSource = existing.source_evidence?.source_fingerprint;
  const afterSource = incoming.source_evidence?.source_fingerprint;
  if (existing.review_status !== "PENDING"
    || !(Date.parse(incoming.source_captured_at) > Date.parse(existing.source_captured_at))
    || !HEX64.test(beforeSource || "") || !HEX64.test(afterSource || "") || beforeSource === afterSource) return false;
  const { source_row_fingerprint: beforeFingerprint, ...beforeIdentity } = refreshIdentity(existing);
  const { source_row_fingerprint: afterFingerprint, ...afterIdentity } = refreshIdentity(incoming);
  return beforeFingerprint !== afterFingerprint
    && canonicalJson(beforeIdentity) === canonicalJson(afterIdentity)
    && canonicalJson(reviewProblem(existing)) === canonicalJson(reviewProblem(incoming))
    && canonicalJson(reviewSourceSemantics(existing)) === canonicalJson(reviewSourceSemantics(incoming))
    && textOrNull(existing.source_url) === textOrNull(incoming.source_url)
    && (existing.source_price == null || incoming.source_price == null
      ? existing.source_price == null && incoming.source_price == null
      : Number(existing.source_price) === Number(incoming.source_price));
}

function assertRefreshIdentity(existing, incoming) {
  const expected = refreshIdentity(existing);
  const next = refreshIdentity(incoming);
  for (const key of Object.keys(next)) {
    if (expected[key] !== next[key]) fail(`PENDING refresh immutable identity drift: ${key}`);
  }
}

function refreshExecutionBinding(row) {
  if (row.review_kind !== "COMMERCIAL_CHANGE") return null;
  if (!["UPDATE_PRICE", "UPDATE_STOCK", "UPDATE_PRICE_AND_STOCK"].includes(row.operation_type)
      || !row.before_state || !row.proposed_state
      || !HEX64.test(row.plan_fingerprint || "") || !HEX64.test(row.plan_artifact_sha256 || "")) {
    fail("Commercial PENDING refresh requires one complete execution binding");
  }
  return {
    source_price: row.source_price == null || row.source_price === "" ? null : String(row.source_price),
    source_url: textOrNull(row.source_url),
    before_state: row.before_state,
    proposed_state: row.proposed_state,
    impact_summary: row.impact_summary || {},
    artifact_fingerprint: row.artifact_fingerprint || row.source_row_fingerprint,
    plan_fingerprint: row.plan_fingerprint,
    plan_artifact_sha256: row.plan_artifact_sha256,
  };
}

function refreshPayload(row, sourceChanged) {
  return {
    identity: refreshIdentity(row),
    execution_binding: refreshExecutionBinding(row),
    source_evidence: row.source_evidence || {},
    source_captured_at: row.source_captured_at,
    expires_at: row.expires_at,
    workflow_run_url: row.workflow_run_url || null,
    artifact_url: row.artifact_url || null,
    ...(sourceChanged ? { unchanged_problem: reviewProblem(row) } : {}),
  };
}

function buildPublicationChangeset(manifestInput, activeRowsInput, options = {}) {
  const plan = planPublication(manifestInput, activeRowsInput, options);
  const insertedIdsByKey = options.insertedIdsByProblemKey || {};
  const operations = [];
  for (const row of plan.created) {
    operations.push({
      op: "CREATE",
      expected: expectedState(null),
      row: publicationRow(row),
      replacement_row: null,
    });
  }
  for (const item of plan.refreshed) {
    operations.push({
      op: "REFRESH",
      expected: expectedState(item.existing),
      row: refreshPayload(item.row, item.sourceChanged),
      replacement_row: null,
    });
  }
  for (const item of plan.expired) {
    const op = item.execution_request ? "EXPIRE" : item.replacement ? "SUPERSEDE" : "RESOLVE_BY_SOURCE";
    operations.push({
      op,
      expected: expectedState(item.existing),
      row: item.execution_request ? { execution_request_id: item.execution_request.id, plan_fingerprint: item.existing.plan_fingerprint, expires_at: item.existing.expires_at } : null,
      replacement_row: item.replacement
        ? {
          id: insertedIdsByKey[rowProblemKey(item.replacement)] || item.replacement_id,
          offer_id: String(item.replacement.offer_id),
          source_row_fingerprint: item.replacement.source_row_fingerprint,
        }
        : null,
    });
  }
  return {
    ...plan,
    operations,
    changeset_fingerprint: sha256({
      retailer_id: plan.manifest.retailer_id,
      observed_offer_ids: plan.manifest.observed_offer_ids,
      operations,
    }),
  };
}

function buildPublicationRpcRequest(manifestInput, activeRowsInput, options = {}) {
  const activeRows = activeRowsInput || [];
  const changeset = buildPublicationChangeset(manifestInput, activeRows, options);
  const manifest = changeset.manifest;
  const catalogueCounts = options.expectedBaseline ? null : sqlJsonCatalogueCounts(options.catalogueCounts || {});
  const idempotencySeed = {
    retailer_id: manifest.retailer_id,
    publisher_batch_fingerprint: changeset.plan_hash,
    changeset_fingerprint: changeset.changeset_fingerprint,
    workflow_run_id: manifest.workflow_run_id || null,
    artifact_id: manifest.artifact_id || null,
    commit_sha: manifest.commit_sha || null,
  };
  return {
    // Older deployed RPCs must reject coupled request expiry before any write.
    schema_version: changeset.operations.some(op => op.op === "REFRESH" && op.row?.unchanged_problem) ? 3
      : changeset.operations.some(op => op.op === "EXPIRE" && op.row?.execution_request_id) ? 2 : 1,
    kind: "automation-review-queue-publication",
    retailer: {
      id: String(manifest.retailer_id),
      slug: manifest.retailer_slug || manifest.retailer_slug_hint || String(manifest.retailer).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    },
    publisher_batch_fingerprint: changeset.plan_hash,
    idempotency_key: options.idempotencyKey || sha256(idempotencySeed),
    changeset_fingerprint: changeset.changeset_fingerprint,
    workflow_run_id: String(manifest.workflow_run_id || ""),
    artifact_id: String(manifest.artifact_id || ""),
    commit_sha: String(manifest.commit_sha || ""),
    capture_timestamp: manifest.generated_at,
    expected_baseline: options.expectedBaseline || {
      active_review_count: activeRows.length,
      catalogue_counts: catalogueCounts,
      catalogue_hash_without_review_queue: options.catalogueHashWithoutReviewQueue || sha256(catalogueCounts),
    },
    operations: changeset.operations,
  };
}

function validateRpcResult(request, result) {
  if (!result || typeof result !== "object") fail("Review publisher RPC returned no result");
  if (result.batch_fingerprint !== request.publisher_batch_fingerprint) fail("Review publisher RPC batch fingerprint mismatch");
  if (result.changeset_fingerprint !== request.changeset_fingerprint) fail("Review publisher RPC changeset fingerprint mismatch");
  if (result.idempotency_key !== request.idempotency_key) fail("Review publisher RPC idempotency key mismatch");
  if (Number(result.catalogue_writes || 0) !== 0) fail("Review publisher RPC reported catalogue writes");
}

async function publishReviewManifestViaRpc(manifestInput, store, options = {}) {
  if (!store || typeof store.callRpc !== "function") fail("Review publisher requires a single-RPC store");
  const activeRows = options.activeRows || [];
  const request = buildPublicationRpcRequest(manifestInput, activeRows, options);
  if (options.mode === "dry-run") return { request, mode: "dry-run", database_writes: 0 };
  const result = await store.callRpc("publish_automation_review_queue_changes", { p_request: request });
  validateRpcResult(request, result);
  return { request, result, mode: "apply", database_writes: Number(result.database_writes || 0) };
}

async function publishReviewManifest(manifestInput, store, options = {}) {
  if (!store || typeof store.transaction !== "function") fail("Review publisher requires a transaction-capable store");
  const manifest = validateManifest(manifestInput, options);
  return store.transaction(async (tx) => {
    validateRetailerBinding(manifest, await tx.fetchRetailers([manifest.retailer_id]));
    const activeRows = await tx.fetchActiveRows(manifest.retailer_id, manifest.observed_offer_ids);
    const plan = planPublication(manifest, activeRows, options);
    if (options.mode === "dry-run") return { ...plan, mode: "dry-run", database_writes: 0 };
    if (plan.refreshed.some(item => item.sourceChanged)) fail("Pending evidence replacement requires the existing atomic publisher RPC");
    if (plan.expired.some(item => item.execution_request)) fail("Execution expiry requires the existing atomic publisher RPC");
    const insertedByKey = new Map();
    for (const row of plan.created) {
      const inserted = await tx.insertReviewRow({ ...row, decision_actor: "automation-review-publisher", decision_at: null });
      insertedByKey.set(rowProblemKey(row), inserted);
    }
    for (const item of plan.refreshed) {
      await tx.refreshReviewRow(item.existing.id, item.existing.source_row_fingerprint, {
        ...refreshPayload(item.row),
        decision_actor: "automation-review-publisher",
      });
    }
    for (const item of plan.expired) {
      const replacement = item.replacement ? insertedByKey.get(rowProblemKey(item.replacement)) : null;
      await tx.expireReviewRow(item.existing.id, item.existing.source_row_fingerprint, {
        superseded_by_review_id: replacement ? replacement.id : item.replacement_id,
        execution_error_code: item.code,
        execution_error_message: item.message,
        decision_actor: "automation-review-publisher",
      });
    }
    return {
      ...plan,
      mode: "apply",
      database_writes: plan.created.length + plan.refreshed.length + plan.expired.length,
      inserted_review_ids: [...insertedByKey.values()].map((row) => row.id),
    };
  });
}

module.exports = {
  ACTIVE_STATUSES,
  approvedReviewReconciliationConflicts,
  TERMINAL_STATUSES,
  MAX_BATCH_ROWS,
  activeProblemKey,
  buildPublicationChangeset,
  buildPublicationRpcRequest,
  canonicalJson,
  fetchActiveExecutionRequests,
  planPublication,
  publishReviewManifest,
  publishReviewManifestViaRpc,
  reasonList,
  refreshPayload,
  rowProblemKey,
  sha256,
  sqlJsonCatalogueCounts,
  validateRpcResult,
  validateManifest,
};
