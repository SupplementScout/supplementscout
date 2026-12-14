const { isDeepStrictEqual } = require("node:util");

const ORDINARY_PRICE_CONFIRMATION = "retailer-two-capture-price-confirmation-v3";
const PRICE_CONFIRMATION_WINDOW_MS = 15 * 60_000;

function invariant(value, message) {
  if (!value) throw new Error(message);
}

function priceConfirmationForChild(confirmation, artifact, fingerprint) {
  if (!confirmation) return null;
  const confirmed = new Set(confirmation.confirmed_offer_ids);
  const ids = artifact.rows.map(row => String(row.offer_id)).filter(id => confirmed.has(id));
  if (!ids.length) return null;
  const { seasonal_price_evidence, ...bindings } = confirmation;
  const evidence = (seasonal_price_evidence ?? []).filter(row => ids.includes(row.offer_id));
  const proof = { ...bindings, confirmed_offer_ids: ids,
    ...(evidence.length ? { seasonal_price_evidence:evidence } : {}), proof_fingerprint:null };
  return { ...proof, proof_fingerprint:fingerprint(proof) };
}

function bindSeasonalRegistration(child, validation) {
  const proof = validation?.request?.retailer_price_confirmation;
  return proof?.seasonal_price_evidence?.length ? { ...child, retailer_price_confirmation:proof } : child;
}

function confirmedPriceApprovalExpiry(run, artifact, validation, requestedExpiry, now = Date.now()) {
  const proof = run.automaticPriceConfirmation;
  if (proof?.kind !== ORDINARY_PRICE_CONFIRMATION) return requestedExpiry;
  const offerIds = artifact.rows.map(row => String(row.offer_id)).filter(id => proof.confirmed_offer_ids.includes(id));
  if (!offerIds.length) return requestedExpiry;

  const request = validation?.request;
  const validatedProof = request?.retailer_price_confirmation;
  const seasonal = (proof.seasonal_price_evidence ?? []).filter(row => offerIds.includes(row.offer_id));
  invariant(validatedProof?.kind === proof.kind && request.artifact_fingerprint === artifact.artifact_fingerprint &&
    validatedProof.first_source_fingerprint === artifact.source_snapshot_fingerprint &&
    validatedProof.policy_fingerprint === proof.policy_fingerprint &&
    validatedProof.second_source_fingerprint === proof.second_source_fingerprint &&
    validatedProof.second_captured_at === proof.second_captured_at &&
    isDeepStrictEqual(validatedProof.confirmed_offer_ids, offerIds) &&
    isDeepStrictEqual(validatedProof.seasonal_price_evidence ?? [], seasonal),
  "Confirmed price approval lost its sealed validation");

  const sourceExpiry = Date.parse(artifact.source_captured_at) + PRICE_CONFIRMATION_WINDOW_MS;
  const expiry = Math.min(Date.parse(requestedExpiry), Date.parse(request.validation_expires_at), sourceExpiry);
  invariant(now < expiry, "Confirmed price evidence expired before approval");
  return new Date(expiry).toISOString();
}

function assertConfirmedPriceRegistrationWindow(run, registration, validations) {
  if (run.automaticPriceConfirmation?.kind !== ORDINARY_PRICE_CONFIRMATION) return;
  for (const [index, child] of registration.children.entries()) {
    confirmedPriceApprovalExpiry(run, child.artifact, validations[index], registration.expires_at);
  }
}

function childIdentity(child, index) {
  const rows = child?.artifact?.rows;
  invariant(child && typeof child.child_plan_id === "string", "sequential child identity is missing");
  invariant(
    typeof child?.artifact?.artifact_fingerprint === "string",
    "sequential child fingerprint is missing",
  );
  invariant(Array.isArray(rows) && rows.length > 0, "sequential child rows are missing");
  return {
    batch_index: index,
    child_plan_id: child.child_plan_id,
    child_plan_fingerprint: child.artifact.artifact_fingerprint,
    row_count: rows.length,
  };
}

function createSequentialExecutionProgress(diagnostic, children) {
  invariant(diagnostic && typeof diagnostic === "object", "sequential diagnostic is required");
  invariant(Array.isArray(children) && children.length > 0, "sequential children are required");
  const identities = children.map(childIdentity);
  const state = {
    status: "READY",
    total_child_count: identities.length,
    total_row_count: identities.reduce((sum, child) => sum + child.row_count, 0),
    approved_child_count: 0,
    completed_child_count: 0,
    completed_row_count: 0,
    current_child: null,
    completed_child_ids: [],
  };
  diagnostic.sequential_execution = state;

  function start(index) {
    invariant(Number.isInteger(index) && index === state.completed_child_count, "sequential child order drift");
    state.status = "APPROVING";
    state.current_child = { ...identities[index], stage: "APPROVER" };
  }

  function approved(approval) {
    invariant(state.current_child?.stage === "APPROVER", "sequential approval state drift");
    invariant(approval?.status === "APPROVED", "sequential approval did not pass");
    state.approved_child_count += 1;
    state.current_child = {
      ...state.current_child,
      stage: "EXECUTOR",
      approval_id: approval.approval_id || null,
    };
    state.status = "EXECUTING";
    diagnostic.approver_result = "PARTIAL";
    diagnostic.approvals_created = state.approved_child_count;
  }

  function applied(result) {
    invariant(state.current_child?.stage === "EXECUTOR", "sequential execution state drift");
    invariant(result?.status === "APPLIED", "sequential execution did not apply");
    state.completed_child_count += 1;
    state.completed_row_count += state.current_child.row_count;
    state.completed_child_ids.push(state.current_child.child_plan_id);
    state.current_child = null;
    state.status = state.completed_child_count === state.total_child_count ? "PASS" : "READY";
    diagnostic.executor_result = state.status === "PASS" ? "PASS" : "PARTIAL";
    diagnostic.approvals_consumed = state.completed_child_count;
    diagnostic.database_writes_completed = state.completed_child_count;
    diagnostic.business_writes_completed = state.completed_row_count;
  }

  function failed(error) {
    const stage = state.current_child?.stage || "SEQUENTIAL_EXECUTION";
    state.status = "FAIL";
    if (stage === "APPROVER") diagnostic.approver_result = "FAIL";
    if (stage === "EXECUTOR") diagnostic.executor_result = "FAIL";
    if (!error.stage) error.stage = stage;
    error.detail = {
      ...(error.detail || {}),
      sequential_execution: JSON.parse(JSON.stringify(state)),
    };
    return error;
  }

  return { start, approved, applied, failed, state };
}

const PROTECTED_ROW_COUNTS = ["products", "product_variants", "retailer_products", "offers"];

function assertRefreshChildScope(child) {
  const { artifact } = child;
  const approved = artifact.expected_deltas;
  invariant(approved?.row_count_deltas && approved?.logical_field_deltas, "Missing approved refresh write scope");
  for (const key of PROTECTED_ROW_COUNTS) {
    invariant(approved.row_count_deltas[key] === 0, "Refresh cannot create or remove catalogue rows");
  }
  invariant(Number.isSafeInteger(approved.row_count_deltas.price_history) && approved.row_count_deltas.price_history >= 0, "Invalid refresh history scope");
  invariant(artifact.rows.length > 0, "Empty refresh child scope");
  for (const row of artifact.rows) {
    const plan = row.atomic_plan;
    invariant(String(plan.retailer.id) === String(artifact.retailer_id) &&
      String(plan.offer.id) === String(row.offer_id) && String(plan.retailer_product.id) === String(row.retailer_product_id),
      "Refresh plan touches another retailer or offer");
    invariant(plan.product.action === "existing" && plan.product_variant.action === "existing" &&
      ["noop", "update"].includes(plan.retailer_product.action) &&
      ["verify_no_change", "update"].includes(plan.offer.action) &&
      ["noop", "create"].includes(plan.price_history.action), "Forbidden refresh plan action");
  }
}

// Called within the existing executor transaction. The RPC returns the
// approved deltas only after comparing the locked writes against a stable snapshot.
// Concurrent commits stay outside that snapshot. Conflicting row updates fail in PostgreSQL.
async function applyRefreshChild(client, child, request) {
  assertRefreshChildScope(child);
  const { rows } = await client.query("select public.execute_retailer_offer_sync_batch($1::jsonb) result", [request]);
  invariant(rows.length === 1, "Missing guarded refresh receipt");
  const receipt = rows[0].result;
  invariant(receipt?.status === "APPLIED" && receipt.noop !== true && !receipt.code && receipt.child_plan_id === child.child_plan_id &&
    receipt.execution_fingerprint === request.execution_fingerprint &&
    receipt.actual_migration_fingerprint === request.expected_migration_fingerprint &&
    typeof receipt.run_id === "string" && receipt.run_id.length > 0 &&
    typeof receipt.recovery_manifest_id === "string" && receipt.recovery_manifest_id.length > 0,
  "Invalid guarded refresh receipt identity or status");
  const count = child.artifact.rows.length;
  invariant(receipt.row_approvals_created === count && receipt.row_approvals_consumed === count && receipt.business_writes === count,
    "Guarded refresh receipt row accounting differs from its exact scope");
  invariant(isDeepStrictEqual(receipt.expected_deltas, child.artifact.expected_deltas) &&
    receipt.price_history_delta === child.artifact.expected_deltas.row_count_deltas.price_history,
  "Guarded refresh receipt write accounting differs from the approved deltas");
  return receipt;
}

function summariseCommittedRefresh(children, executions, expected) {
  invariant(children.length === executions.length, "Missing committed refresh receipt");
  const retailerId = String(children[0]?.artifact.retailer_id ?? "");
  invariant(retailerId.length > 0, "Missing committed refresh retailer");
  const uniqueRuns = new Set();
  const byOffer = new Map();
  let history = 0;
  for (const [index, child] of children.entries()) {
    invariant(String(child.artifact.retailer_id) === retailerId, "Committed refresh crosses retailers");
    const result = executions[index].result;
    invariant(result.child_plan_id === child.child_plan_id && !uniqueRuns.has(result.run_id), "Duplicate or mismatched committed refresh receipt");
    uniqueRuns.add(result.run_id);
    history += result.price_history_delta;
    for (const row of child.artifact.rows) {
      const offerId = String(row.offer_id);
      invariant(!byOffer.has(offerId), "Duplicate executed offer scope");
      const { offer, retailer_product: mapping } = row.atomic_plan;
      byOffer.set(offerId, {
        offer_id: offerId, price: offer.values.price, shipping_cost: offer.values.shipping_cost, total_price: offer.values.total_price,
        in_stock: offer.values.in_stock, url: offer.values.url, external_url: mapping.values.external_url, checked_at: offer.values.last_checked_at,
      });
    }
  }
  invariant(history === expected.row_count_deltas.price_history, "Committed refresh history differs from plan");
  return { kind: "mixed-refresh-transaction-receipts-v1", retailer_id: retailerId, price_history_delta: history, offers: [...byOffer.values()] };
}

module.exports = { createSequentialExecutionProgress, applyRefreshChild, summariseCommittedRefresh,
  confirmedPriceApprovalExpiry, assertConfirmedPriceRegistrationWindow, priceConfirmationForChild, bindSeasonalRegistration };
