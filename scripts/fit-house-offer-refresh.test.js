const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { createClient } = require("@supabase/supabase-js");
const { readPostgresPriceHistoryCount, readPostgrestPriceHistoryCount } =
  require("./lib/retailer-offer-sync/price-history-count");

const config = require("../config/retailers/fit-house-offer-sync.json");
// Preserve the historical 286-row reviewed contracts in their original scope.
// The v2 284+2 lifecycle partition is tested against actual PostgreSQL separately.
Object.assign(config, { manifest_path: "config/retailers/fit-house-approved-offer-manifest.json",
  manifest_sha256: "a1e596f7707c851534e04e30d13f4289439449556787c572736e77b279c75292", approved_mapping_count: 286 });
delete config.physical_mapping_count;
config.guardrails.required_matched_offers = 286;

test("refresh diagnostics read exact price history counts without transferring rows", async () => {
  const initialCount = 77742;
  const afterCount = 77846;
  const readPostgrest = async (contentRange) => {
    const requests = [];
    const client = createClient("https://refresh-count.example", "local-test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: async (url, options) => {
        requests.push({ url: new URL(url), ...options });
        const headers = contentRange ? { "content-range": contentRange } : {};
        return new Response(null, { status: 200, headers });
      } },
    });
    try {
      return await readPostgrestPriceHistoryCount(client);
    } finally {
      assert.equal(requests.length, 1);
      const [request] = requests;
      assert.equal(request.method, "HEAD");
      assert.equal(request.url.pathname, "/rest/v1/price_history");
      assert.equal(new Headers(request.headers).get("prefer"), "count=exact");
      assert.equal(request.url.searchParams.has("offset"), false);
      assert.equal(request.url.searchParams.has("limit"), false);
    }
  };
  assert.equal(await readPostgrest(`*/${initialCount}`), initialCount);
  assert.equal(await readPostgrest("*/0"), 0);
  await assert.rejects(readPostgrest(null), /Exact price history count unavailable/);

  const readPostgres = count => readPostgresPriceHistoryCount({
    async query(sql) {
      assert.match(sql, /^select count\(\*\)::text as count from public\.price_history$/);
      return { rows: [{ count }] };
    },
  });
  assert.equal(await readPostgres(String(afterCount)) - initialCount, 104);
  await assert.rejects(readPostgres(null), /Exact price history count unavailable/);
  await assert.rejects(readPostgres("9007199254740992"), /Exact price history count unavailable/);
});

test("shared refresh blocks owner-excluded existing catalogue scope before source fetch", async () => {
  const { buildRun } = require("./fit-house-offer-refresh");
  const state = { records: [{ product: { id: "unrelated-id", name: "Soma Melatonin 4mg" },
    mapping: { id: "any-mapping" }, variant: { id: "any-variant" }, offer: { id: "any-offer" } }] };
  const before = structuredClone(state);
  await assert.rejects(buildRun("production", state), error => error.code === "CATALOGUE_POLICY_SCOPE_BLOCKED" && error.stage === "CATALOGUE_POLICY");
  assert.deepEqual(state, before);
});
const {
  APPROVED_CANONICAL_REBINDINGS,
  MAXIMUM_SEQUENTIAL_CHILDREN,
  MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD,
  appliedAutomationReviewStockDelta,
  applyApprovedStableOosBaselineGuard,
  approvedStableOosBaseline,
  applyOwnerApprovedMissingVariantGuardBaseline,
  applyReviewedOffer697GuardProof,
  authorizeOwnerApprovedMissingVariant,
  authorizeOwnerApprovedSixStockOnly,
  authorizeReviewedMassOos,
  balancedExecutionBatches,
  controlChildApprovalError,
  controlParentApprovalError,
  controlRegistrationEvidence,
  durableAutomationReviewStockTransitions,
  enforceConfirmationOnly,
  enforceProtectedStockReportScope,
  executionReportContext,
  freshCapturedAt,
  loadAuditedMissingVariantManifest,
  loadOwnerApprovedMissingVariantManifest,
  loadOwnerApprovedReturnIsolationManifest,
  loadOwnerApprovedReturnedOfferManifest,
  loadOwnerApprovedSixAbsentManifest,
  loadReviewedMassOosManifest,
  mappedOfferSourceFingerprint,
  migrationBinding,
  normalizeVerifiedAutomationReviewStockTransitionRows,
  parseArgs,
  prepareSequentialParentApproval,
  readVerifiedAutomationReviewStockTransitionEvidence,
  reconcileAuditedMissingVariants,
  reconcileMissingMappedVariants,
  reconcileOwnerApprovedMissingVariant,
  reconcileOwnerApprovedSixAbsent,
  requireAuditedMissingOwnerApproval,
  reviewReportRow,
  safeRetailerCatalogueError,
  safeUpdateDisabled,
  safeValidatorResult,
  selectOrdinaryExecutionRows,
  selectOwnerReconciledSourceVariants,
  selectOwnerApprovedSixExecutionRows,
  selectReviewQueueExecutionRows,
  sourceHealth,
  validationGuardSummary,
} = require("./fit-house-offer-refresh");
const { prepareAutomationReviewIdempotencyTransition } = require("./lib/retailer-offer-sync/automation-review-decision");
const { isolateAggregateRiskRows } = require("./lib/retailer-offer-sync/classifier");
const { buildRowManifestStateRequests, readRowManifestState, ROW_MANIFEST_OFFER_SYNC_KEYS } = require("./lib/reviewed-catalogue-state");

function boundedManifestRows(count) {
  return Array.from({ length: count }, (_, index) => ({
    mapping_id: String(1000 + index),
    offer_id: String(2000 + index),
    external_product_id: String(3000 + Math.floor(index / 2)),
    external_variant_id: String(4000 + index),
    canonical_product_id: String(5000 + Math.floor(index / 2)),
    canonical_variant_id: String(6000 + index),
  }));
}

function boundedState(request, manifestRows, overrides = {}) {
  const byExternalVariant = new Map(manifestRows.map(row => [row.external_variant_id, row]));
  const selected = request.rows.map(row => byExternalVariant.get(row.external_variant_id)).filter(Boolean);
  const productIds = [...new Set(selected.map(row => row.canonical_product_id))];
  return {
    schema_version: 1,
    target_environment: request.target_environment,
    target_project_ref: request.target_project_ref,
    retailer: { id: request.retailer.id, slug: request.retailer.slug, name: "Bounded Retailer", website: "https://example.test", created_at: "2026-10-27T00:00:00Z" },
    products: productIds.map(id => ({ id, name: `Product ${id}`, is_active: true, merged_into_product_id: null, product_format: "powder", description: "RPC-only extra" })),
    product_variants: selected.map(row => ({ id: row.canonical_variant_id, product_id: row.canonical_product_id, variant_key: `variant-${row.canonical_variant_id}`, display_name: "Test", flavour_code: "test", flavour_label: "Test", size_value: "500", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false, gtin: null })),
    retailer_products: selected.map(row => ({ id: row.mapping_id, retailer_id: request.retailer.id, product_id: row.canonical_product_id, product_variant_id: row.canonical_variant_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: `SKU-${row.external_variant_id}`, external_options: { Flavour: "Test" }, external_name: "Test", external_slug: "test", external_gtin: null, external_url: `https://example.test/products/test?variant=${row.external_variant_id}`, match_method: "EXACT", match_confidence: "1", updated_at: "2026-10-27T00:00:00Z", created_at: "2026-10-27T00:00:00Z" })),
    offers: selected.map(row => ({ id: row.offer_id, retailer_id: request.retailer.id, retailer_product_id: row.mapping_id, product_id: row.canonical_product_id, product_variant_id: row.canonical_variant_id, price: "20.00", shipping_cost: "0.00", total_price: "20.00", in_stock: true, url: `https://example.test/products/test?variant=${row.external_variant_id}`, last_checked_at: "2026-10-27T00:00:00Z", created_at: "2026-10-27T00:00:00Z" })),
    price_history: selected.map(row => ({ id: String(7000 + Number(row.mapping_id)), offer_id: row.offer_id, price: "20.00" })),
    counts: { products: 999, product_variants: 1999, retailer_products: manifestRows.length, offers: manifestRows.length, price_history: manifestRows.length },
    ...overrides,
  };
}

test("review report rows preserve the canonical isolated stock transition", () => {
  const row = reviewReportRow({
    offer_id: "727", retailer_product_id: "900", external_product_id: "product-727", external_variant_id: "variant-727",
    reason: "MASS_OOS", action: "UPDATE_STOCK", changed_fields: { price: false, stock: true, url: false, blocked: false },
    target: { price: "19.99", in_stock: true, url: "https://example.test/offer?affiliate=1" },
    source: { price: "19.99", shipping_cost: "3.99", in_stock: false }, source_captured_at: "2026-10-10T09:01:59.696Z",
  });
  assert.deepEqual(row, {
    offer_id: "727", retailer_product_id: "900", external_product_id: "product-727", external_variant_id: "variant-727",
    reason: "MASS_OOS", action: "UPDATE_STOCK", changed_fields: { price: false, stock: true, url: false, blocked: false },
    old_price: "19.99", new_price: "19.99", old_stock: true, new_stock: false, source_captured_at: "2026-10-10T09:01:59.696Z",
    proposed_offer: { price: "19.99", shipping_cost: "3.99", total_price: "23.98", in_stock: false, url: "https://example.test/offer?affiliate=1" },
  });
});

test("post-apply idempotency accepts only the sealed owner-approved OOS transition", () => {
  const review = { id: 1121, offer_id: 1982, operation_type: "UPDATE_STOCK", source_row_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64), before_state: { in_stock: true }, proposed_state: { in_stock: false } };
  const decision = { kind: "automation-review-owner-decision-v1", execution_request_id: "11111111-1111-4111-8111-111111111111", review_id: "1121", retailer_id: "9", retailer_slug: "fit-house", review_fingerprint: review.source_row_fingerprint, plan_fingerprint: review.plan_fingerprint, idempotency_key: "c".repeat(64) };
  const transition = prepareAutomationReviewIdempotencyTransition({ review, decision });
  const state = { records: [...Array.from({ length: 104 }, (_, index) => ({ offer: { id: String(index + 2000), in_stock: false } })), { offer: { id: "1982", in_stock: false } }] };
  assert.throws(() => applyApprovedStableOosBaselineGuard(state), (error) => error.code === "STABLE_OOS_BASELINE_EXCEEDED");
  assert.equal(appliedAutomationReviewStockDelta(state, transition), 1);
  assert.equal(applyApprovedStableOosBaselineGuard(state, null, transition).result, "PASS");
  assert.throws(() => applyApprovedStableOosBaselineGuard({ records: [...state.records, { offer: { id: "9999", in_stock: false } }] }, null, transition), (error) => error.code === "STABLE_OOS_BASELINE_EXCEEDED");
  assert.throws(() => appliedAutomationReviewStockDelta({ records: state.records.map((record) => String(record.offer.id) === "1982" ? { offer: { ...record.offer, in_stock: true } } : record) }, transition), /AUTOMATION_REVIEW_IDEMPOTENCY_AFTER_STATE_DRIFT/);
});

test("owner-approved synthetic source rows flow into both ordinary and confirmation captures", () => {
  const raw=[{external_variant_id:"raw"}],missing={sourceVariants:[...raw,{external_variant_id:"missing"}]},protectedSix={sourceVariants:[...missing.sourceVariants,{external_variant_id:"protected"}]};
  assert.equal(selectOwnerReconciledSourceVariants(raw,null,null),raw);
  assert.equal(selectOwnerReconciledSourceVariants(raw,missing,null),missing.sourceVariants);
  assert.equal(selectOwnerReconciledSourceVariants(raw,missing,protectedSix),protectedSix.sourceVariants);
});

test("ordinary Fit House runs reuse only durable verified Review Queue OOS evidence", () => {
  const state = {
    records: [...Array.from({ length: 104 }, (_, index) => ({ offer: { id: String(index + 2000), in_stock: false } })), { offer: { id: "1982", in_stock: false } }],
    automationReviews: [{ id: 1121, offer_id: 1982, review_status: "EXECUTED", operation_type: "UPDATE_STOCK", source_row_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64), before_state: { in_stock: true }, proposed_state: { in_stock: false } }],
    automationReviewExecutions: [{ review_id: 1121, retailer_id: 9, operation_type: "UPDATE_STOCK", review_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64), status: "EXECUTED", postflight_hash: "c".repeat(64), executed_offer_ids: ["1982"], failed_offer_ids: [], remaining_offer_ids: [], actual_deltas: { stock: 1 }, database_writes: 20, idempotency_result: "PASS", last_checkpoint: "VERIFIED_POSTFLIGHT_RECOVERY", completed_at: "2026-10-06T17:27:53.098Z" }],
  };
  assert.deepEqual(durableAutomationReviewStockTransitions(state), [{ offer_id: "1982", before_in_stock: true, after_in_stock: false, oos_delta: 1 }]);
  assert.equal(applyApprovedStableOosBaselineGuard(state).result, "PASS");
  assert.deepEqual(applyApprovedStableOosBaselineGuard(state).durable_automation_review_stock_transitions, [{ offer_id: "1982", before_in_stock: true, after_in_stock: false, oos_delta: 1 }]);
  assert.deepEqual(durableAutomationReviewStockTransitions({ ...state, automationReviewExecutions: [{ ...state.automationReviewExecutions[0], postflight_hash: null }] }), []);
  assert.throws(() => applyApprovedStableOosBaselineGuard({ ...state, automationReviewExecutions: [] }), (error) => error.code === "STABLE_OOS_BASELINE_EXCEEDED");
});

test("stable OOS guard accounts for a reviewed return to stock during recovery and later ordinary runs", () => {
  const baseRecords = [
    ...Array.from({ length: 103 }, (_, index) => ({ offer: { id: String(index + 2000), in_stock: false } })),
    { offer: { id: "697", in_stock: true } },
    { offer: { id: "983", in_stock: false } },
    { offer: { id: "1859", in_stock: false } },
  ];
  const reviews = [
    { id: 1113, offer_id: 983, before_state: { in_stock: true }, proposed_state: { in_stock: false } },
    { id: 1114, offer_id: 1859, before_state: { in_stock: true }, proposed_state: { in_stock: false } },
  ].map((row, index) => ({ ...row, review_status: "EXECUTED", operation_type: "UPDATE_STOCK", source_row_fingerprint: String.fromCharCode(97 + index).repeat(64), plan_fingerprint: String.fromCharCode(99 + index).repeat(64) }));
  const executions = reviews.map((review) => ({ review_id: review.id, retailer_id: 9, operation_type: "UPDATE_STOCK", review_fingerprint: review.source_row_fingerprint, plan_fingerprint: review.plan_fingerprint, status: "EXECUTED", postflight_hash: "e".repeat(64), executed_offer_ids: [String(review.offer_id)], failed_offer_ids: [], remaining_offer_ids: [], actual_deltas: { stock: 1 }, database_writes: 20, idempotency_result: "PASS", last_checkpoint: "IDEMPOTENCY_PASSED", completed_at: "2026-10-09T00:42:00.000Z" }));
  const recoveryReview = { id: 1115, offer_id: 697, operation_type: "UPDATE_STOCK", source_row_fingerprint: "f".repeat(64), plan_fingerprint: "1".repeat(64), before_state: { in_stock: false }, proposed_state: { in_stock: true } };
  const recoveryDecision = { kind: "automation-review-owner-decision-v1", execution_request_id: "0f058ea0-20b7-43ea-8e69-83acb831a56c", review_id: "1115", retailer_id: "9", retailer_slug: "fit-house", review_fingerprint: recoveryReview.source_row_fingerprint, plan_fingerprint: recoveryReview.plan_fingerprint, idempotency_key: "2".repeat(64) };
  const transition = prepareAutomationReviewIdempotencyTransition({ review: recoveryReview, decision: recoveryDecision });
  const recovering = { records: baseRecords, automationReviews: reviews, automationReviewExecutions: executions };
  assert.equal(appliedAutomationReviewStockDelta(recovering, transition), -1);
  assert.equal(applyApprovedStableOosBaselineGuard(recovering, null, transition).current_oos_count, 105);
  const recovered = {
    ...recovering,
    automationReviews: [...reviews, { ...recoveryReview, review_status: "EXECUTED" }],
    automationReviewExecutions: [...executions, { review_id: 1115, retailer_id: 9, operation_type: "UPDATE_STOCK", review_fingerprint: recoveryReview.source_row_fingerprint, plan_fingerprint: recoveryReview.plan_fingerprint, status: "EXECUTED", postflight_hash: "3".repeat(64), executed_offer_ids: ["697"], failed_offer_ids: [], remaining_offer_ids: [], actual_deltas: { stock: 1 }, database_writes: 20, idempotency_result: "PASS", last_checkpoint: "VERIFIED_POSTFLIGHT_RECOVERY", completed_at: "2026-10-09T04:20:00.000Z" }],
  };
  assert.equal(applyApprovedStableOosBaselineGuard(recovered).durable_automation_review_stock_delta, 1);
  assert.deepEqual(durableAutomationReviewStockTransitions(recovered).map((row) => [row.offer_id, row.oos_delta]), [["697", -1], ["983", 1], ["1859", 1]]);
});

function durableReviewFixture(offerId, reviewId, beforeInStock, proposedInStock, overrides = {}) {
  const source = String.fromCharCode(97 + (reviewId % 6)).repeat(64);
  const plan = String.fromCharCode(49 + (reviewId % 5)).repeat(64);
  return {
    review: {
      id: String(reviewId), offer_id: String(offerId), review_status: "EXECUTED", operation_type: "UPDATE_STOCK",
      source_row_fingerprint: source, plan_fingerprint: plan,
      before_state: { in_stock: beforeInStock }, proposed_state: { in_stock: proposedInStock },
      ...overrides.review,
    },
    execution: {
      id: `00000000-0000-4000-8000-${String(reviewId).padStart(12, "0")}`,
      review_id: String(reviewId), retailer_id: 9, operation_type: "UPDATE_STOCK",
      review_fingerprint: source, plan_fingerprint: plan, status: "EXECUTED",
      postflight_hash: "f".repeat(64), executed_offer_ids: [String(offerId)],
      failed_offer_ids: [], remaining_offer_ids: [], actual_deltas: { stock: 1 },
      database_writes: 20, idempotency_result: "PASS", last_checkpoint: "IDEMPOTENCY_PASSED",
      completed_at: "2026-10-31T09:00:00.000Z", ...overrides.execution,
    },
  };
}

test("stable OOS accounting nets consecutive verified stock decisions for the same offer", () => {
  const outOfStock = durableReviewFixture(1889, 15071, true, false);
  const restock = durableReviewFixture(1889, 15678, false, true, {
    execution: { completed_at: "2026-11-01T09:00:00.000Z" },
  });
  const unrelated = durableReviewFixture(1982, 1121, true, false);
  const decision = {
    kind: "automation-review-owner-decision-v1",
    execution_request_id: restock.execution.id,
    review_id: restock.review.id,
    retailer_id: "9",
    retailer_slug: "fit-house",
    review_fingerprint: restock.review.source_row_fingerprint,
    plan_fingerprint: restock.review.plan_fingerprint,
    idempotency_key: "e".repeat(64),
  };
  const transition = prepareAutomationReviewIdempotencyTransition({ review: restock.review, decision });
  const records = [
    ...Array.from({ length: 104 }, (_, index) => ({ offer: { id: `baseline-${index}`, in_stock: false } })),
    { offer: { id: "1889", in_stock: true } },
    { offer: { id: "1982", in_stock: false } },
  ];
  const recovering = {
    records,
    automationReviews: [outOfStock.review, unrelated.review],
    automationReviewExecutions: [outOfStock.execution, unrelated.execution],
  };
  const beforeClose = applyApprovedStableOosBaselineGuard(recovering, null, transition);
  assert.equal(beforeClose.current_oos_count, 105);
  assert.equal(beforeClose.durable_automation_review_stock_delta, 2);
  assert.equal(beforeClose.applied_review_stock_delta, -1);

  const recovered = {
    records,
    automationReviews: [restock.review, ...recovering.automationReviews],
    automationReviewExecutions: [restock.execution, ...recovering.automationReviewExecutions],
  };
  assert.deepEqual(durableAutomationReviewStockTransitions(recovered), [
    { offer_id: "1889", before_in_stock: true, after_in_stock: true, oos_delta: 0 },
    { offer_id: "1982", before_in_stock: true, after_in_stock: false, oos_delta: 1 },
  ]);
  assert.equal(applyApprovedStableOosBaselineGuard(recovered).current_oos_count, 105);
  assert.equal(applyApprovedStableOosBaselineGuard(recovered, null, transition).applied_review_stock_delta, 0);
  assert.throws(
    () => applyApprovedStableOosBaselineGuard({
      ...recovered,
      records: [...records, { offer: { id: "unverified", in_stock: false } }],
    }),
    { code: "STABLE_OOS_BASELINE_EXCEEDED" },
  );

  const inconsistent = durableReviewFixture(1889, 15072, true, false, {
    execution: { completed_at: "2026-10-31T10:00:00.000Z" },
  });
  assert.throws(
    () => durableAutomationReviewStockTransitions({
      ...recovered,
      automationReviews: [...recovered.automationReviews, inconsistent.review],
      automationReviewExecutions: [...recovered.automationReviewExecutions, inconsistent.execution],
    }),
    { code: "DURABLE_REVIEW_STOCK_SEQUENCE_INVALID" },
  );
});

test("four current durable stock transitions retain signed +2 and explain OOS 111 without widening baseline", () => {
  const fixtures = [
    durableReviewFixture(697, 1115, false, true),
    durableReviewFixture(983, 1113, true, false),
    durableReviewFixture(1859, 1114, true, false),
    durableReviewFixture(1982, 1121, true, false),
  ];
  const records = [
    ...Array.from({ length: 103 }, (_, index) => ({ offer: { id: `baseline-${index}`, in_stock: false } })),
    ...[718, 749, 757, 913, 940].map((id) => ({ offer: { id: String(id), in_stock: false } })),
    { offer: { id: "759", in_stock: true } },
    { offer: { id: "697", in_stock: true } },
    { offer: { id: "983", in_stock: false } },
    { offer: { id: "1859", in_stock: false } },
    { offer: { id: "1982", in_stock: false } },
  ];
  const state = {
    records,
    automationReviews: fixtures.map((row) => row.review),
    automationReviewExecutions: fixtures.map((row) => row.execution),
  };
  const transitions = durableAutomationReviewStockTransitions(state);
  assert.deepEqual(transitions.map((row) => [row.offer_id, row.oos_delta]), [
    ["697", -1], ["983", 1], ["1859", 1], ["1982", 1],
  ]);
  assert.equal(transitions.reduce((sum, row) => sum + row.oos_delta, 0), 2);
  const guard = applyApprovedStableOosBaselineGuard(state);
  assert.equal(approvedStableOosBaseline().count, 104);
  assert.equal(guard.current_oos_count, 111);
  assert.equal(104 + 5 + guard.durable_automation_review_stock_delta, 111);
  assert.throws(
    () => applyApprovedStableOosBaselineGuard({ ...state, records: [...records, { offer: { id: "unverified", in_stock: false } }] }),
    (error) => error.code === "STABLE_OOS_BASELINE_EXCEEDED" && error.detail.expected_oos_count === 111,
  );
});

test("durable transition predicate rejects every unverified evidence class and current-state drift", () => {
  const base = durableReviewFixture(1982, 1121, true, false);
  const state = (review = base.review, execution = base.execution, inStock = false) => ({
    records: [{ offer: { id: "1982", in_stock: inStock } }],
    automationReviews: [review], automationReviewExecutions: [execution],
  });
  assert.equal(durableAutomationReviewStockTransitions(state()).length, 1);
  for (const invalid of [
    state({ ...base.review, review_status: "APPROVED" }),
    state(base.review, { ...base.execution, status: "FAILED" }),
    state(base.review, { ...base.execution, review_fingerprint: "0".repeat(64) }),
    state(base.review, { ...base.execution, plan_fingerprint: "0".repeat(64) }),
    state(base.review, { ...base.execution, postflight_hash: "invalid" }),
    state(base.review, { ...base.execution, idempotency_result: "FAIL" }),
    state(base.review, { ...base.execution, failed_offer_ids: ["1982"] }),
    state(base.review, { ...base.execution, remaining_offer_ids: ["1982"] }),
    state(base.review, { ...base.execution, retailer_id: 10 }),
    state(base.review, base.execution, true),
  ]) assert.deepEqual(durableAutomationReviewStockTransitions(invalid), []);
});

test("protected validator reader normalizes to service-role-compatible evidence and is absent-safe", async () => {
  const fixture = durableReviewFixture(1982, 1121, true, false);
  const rpcRow = {
    review_id: fixture.review.id,
    execution_request_id: fixture.execution.id,
    offer_id: fixture.review.offer_id,
    retailer_id: fixture.execution.retailer_id,
    review_operation_type: fixture.review.operation_type,
    review_status: fixture.review.review_status,
    source_row_fingerprint: fixture.review.source_row_fingerprint,
    review_plan_fingerprint: fixture.review.plan_fingerprint,
    before_in_stock: fixture.review.before_state.in_stock,
    proposed_in_stock: fixture.review.proposed_state.in_stock,
    execution_operation_type: fixture.execution.operation_type,
    execution_status: fixture.execution.status,
    review_fingerprint: fixture.execution.review_fingerprint,
    execution_plan_fingerprint: fixture.execution.plan_fingerprint,
    postflight_hash: fixture.execution.postflight_hash,
    executed_offer_ids: fixture.execution.executed_offer_ids,
    failed_offer_ids: fixture.execution.failed_offer_ids,
    remaining_offer_ids: fixture.execution.remaining_offer_ids,
    actual_deltas: fixture.execution.actual_deltas,
    database_writes: fixture.execution.database_writes,
    idempotency_result: fixture.execution.idempotency_result,
    last_checkpoint: fixture.execution.last_checkpoint,
    completed_at: new Date(fixture.execution.completed_at),
  };
  const normalized = normalizeVerifiedAutomationReviewStockTransitionRows([rpcRow]);
  assert.deepEqual(normalized.automationReviews, [fixture.review]);
  assert.deepEqual(normalized.automationReviewExecutions, [fixture.execution]);
  assert.deepEqual(
    durableAutomationReviewStockTransitions({ records: [{ offer: { id: "1982", in_stock: false } }], ...normalized }),
    durableAutomationReviewStockTransitions({
      records: [{ offer: { id: "1982", in_stock: false } }],
      automationReviews: [fixture.review], automationReviewExecutions: [fixture.execution],
    }),
  );
  const calls = [];
  const client = { async query(sql, values) {
    calls.push({ sql, values });
    return calls.length === 1 ? { rows: [{ available: true }] } : { rows: [rpcRow] };
  } };
  const evidence = await readVerifiedAutomationReviewStockTransitionEvidence(client, 9);
  assert.equal(evidence.interfaceAvailable, true);
  assert.deepEqual(evidence.automationReviews, [fixture.review]);
  assert.deepEqual(calls[1].values, [9]);
  const absent = await readVerifiedAutomationReviewStockTransitionEvidence({
    async query() { return { rows: [{ available: false }] }; },
  }, 9);
  assert.deepEqual(absent, { automationReviews: [], automationReviewExecutions: [], interfaceAvailable: false });
});

const reviewSelection = { offerId: "900", operation: "UPDATE_STOCK", maximumCommercialChanges: 1, freshnessConfirmationCount: 19 };
const stockChange = (offerId = "900", overrides = {}) => ({
  offer_id: offerId,
  action: "UPDATE_STOCK",
  reason: "MASS_OOS",
  changed_fields: { stock: true, price: false, url: false, blocked: false },
  target: { in_stock: true },
  source: { in_stock: false },
  ...overrides,
});
const unchangedConfirmations = (count = 24) => Array.from({ length: count }, (_, index) => ({
  offer_id: String(index + 1),
  action: "VERIFY_NO_CHANGE",
  changed_fields: { stock: false, price: false, url: false, blocked: false },
  target: { in_stock: true },
  source: { in_stock: true },
}));

test("Review Queue selection preserves ordinary changed-row execution with deterministic confirmations", () => {
  const stable = unchangedConfirmations().reverse();
  const selected = selectReviewQueueExecutionRows({ rows: [stockChange(), ...stable] }, reviewSelection);
  assert.equal(selected.length, 20);
  assert.deepEqual(selected.filter((row) => row.action !== "VERIFY_NO_CHANGE").map((row) => row.offer_id), ["900"]);
  assert.deepEqual(selected.slice(1).map((row) => row.offer_id), Array.from({ length: 19 }, (_, index) => String(index + 1)));
  assert.equal(new Set(selected.map((row) => row.offer_id)).size, 20);
});

test("Review Queue selection accepts an owner-reviewed MASS_OOS row from the quarantined partition", () => {
  const selected = selectReviewQueueExecutionRows({ rows: unchangedConfirmations(), quarantined_rows: [stockChange()] }, reviewSelection);
  assert.equal(selected.length, 20);
  assert.equal(selected[0].offer_id, "900");
  assert.equal(selected[0].reason, "MASS_OOS");
  assert.deepEqual(selected.slice(1).map((row) => row.offer_id), Array.from({ length: 19 }, (_, index) => String(index + 1)));
});

test("Review Queue selection keeps changed and quarantined rows out of freshness confirmations", () => {
  const stable = unchangedConfirmations(18);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: [...stable, stockChange("901")], quarantined_rows: [stockChange()] }, reviewSelection), /REVIEW_EXECUTION_CONFIRMATION_SCOPE_DRIFT/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable, quarantined_rows: [stockChange(), { ...unchangedConfirmations(1)[0], offer_id: "902" }] }, reviewSelection), /REVIEW_EXECUTION_CONFIRMATION_SCOPE_DRIFT/);
});

test("Review Queue selection fails closed on duplicate classifier offer identities", () => {
  const stable = unchangedConfirmations();
  assert.throws(() => selectReviewQueueExecutionRows({ rows: [stockChange(), ...stable], quarantined_rows: [stockChange()] }, reviewSelection), /REVIEW_EXECUTION_CLASSIFIER_PARTITION_DUPLICATE/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: [stockChange(), stable[0], { ...stable[0] }, ...stable.slice(1)] }, reviewSelection), /REVIEW_EXECUTION_CLASSIFIER_PARTITION_DUPLICATE/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable, quarantined_rows: [stockChange(), stockChange()] }, reviewSelection), /REVIEW_EXECUTION_CLASSIFIER_PARTITION_DUPLICATE/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: null }, reviewSelection), /REVIEW_EXECUTION_CLASSIFIER_PARTITIONS_INVALID/);
});

test("Review Queue selection preserves operation and isolated-stock fail-closed guards", () => {
  const stable = unchangedConfirmations();
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable, quarantined_rows: [stockChange("900", { action: "UPDATE_PRICE" })] }, reviewSelection), /REVIEW_EXECUTION_SOURCE_OPERATION_DRIFT/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable, quarantined_rows: [stockChange("900", { changed_fields: { stock: true, price: true, url: false, blocked: false } })] }, reviewSelection), /REVIEW_EXECUTION_NOT_ISOLATED_STOCK_CHANGE/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable, quarantined_rows: [stockChange("900", { changed_fields: { stock: false, price: true, url: false, blocked: false } })] }, reviewSelection), /REVIEW_EXECUTION_NOT_ISOLATED_STOCK_CHANGE/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable, quarantined_rows: [stockChange("900", { changed_fields: { stock: true, price: false, url: false, blocked: true } })] }, reviewSelection), /REVIEW_EXECUTION_NOT_ISOLATED_STOCK_CHANGE/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable }, reviewSelection), /REVIEW_EXECUTION_SOURCE_OPERATION_DRIFT/);
  assert.throws(() => selectReviewQueueExecutionRows({ rows: stable.slice(0, 18), quarantined_rows: [stockChange()] }, reviewSelection), /REVIEW_EXECUTION_CONFIRMATION_SCOPE_DRIFT/);
});

test("zero-execution review reports retain the shared discovery evidence shape", () => {
  const context = executionReportContext({
    scopeSegment: null,
    snapshot: {
      products: [{ id: "p" }],
      semantic_source_fingerprint: "a".repeat(64),
      source_diagnostic: { source: "fixture" },
    },
    sourceVariants: [{ in_stock: true }, { in_stock: false }],
    massOosAuthorization: null,
    discovery: {
      new_variants: [{ id: "new" }],
      missing_variants: [{ id: "review" }],
    },
    classification: {
      quarantined_rows: [{ reason: "SOURCE_VARIANT_MISSING" }],
    },
  });
  assert.deepEqual(context.discovery, {
    new_variants: 1,
    missing_variants: 1,
    missing_variants_review_only: 1,
    missing_variants_marked_unavailable: 0,
    catalogue_creates: 0,
  });
  assert.equal(context.source.variants, 2);
  assert.equal(context.source.available, 1);
});

test("control registration evidence retains exact recovery identity without plan rows", () => {
  const request = {
    parent_plan_id: "11111111-1111-4111-8111-111111111111",
    parent_plan_fingerprint: "a".repeat(64),
    retailer_id: "14",
    retailer_slug: "10-reps",
    source_snapshot_fingerprint: "b".repeat(64),
    manifest_fingerprint: "c".repeat(64),
    expires_at: "2026-09-28T09:47:00.000Z",
    workflow: {
      repository: "SupplementScout/supplementscout",
      run_id: "36400487268",
      run_attempt: "1",
      actor: "SupplementScout",
    },
    children: [{
      child_plan_id: "22222222-2222-4222-8222-222222222222",
      artifact: { artifact_fingerprint: "d".repeat(64), rows: [{ offer_id: "1" }] },
    }],
  };
  const evidence = controlRegistrationEvidence(request, {
    status: "REGISTERED",
    mapping_count: 950,
    child_count: 1,
    business_writes: 0,
    secret: "must-not-leak",
  });

  assert.deepEqual(evidence, {
    status: "REGISTERED",
    parent_plan_id: request.parent_plan_id,
    parent_plan_fingerprint: request.parent_plan_fingerprint,
    retailer_id: "14",
    retailer_slug: "10-reps",
    source_snapshot_fingerprint: request.source_snapshot_fingerprint,
    manifest_fingerprint: request.manifest_fingerprint,
    expires_at: request.expires_at,
    workflow: request.workflow,
    child_count: 1,
    child_plans: [{
      child_plan_id: request.children[0].child_plan_id,
      child_plan_fingerprint: request.children[0].artifact.artifact_fingerprint,
    }],
    mapping_count: 950,
    business_writes: 0,
  });
  assert.doesNotMatch(JSON.stringify(evidence), /offer_id|must-not-leak/);
});

test("only ordinary production runs call the separate sequential parent approver", async () => {
  const registration = {
    parent_plan_id: "11111111-1111-4111-8111-111111111111",
    parent_plan_fingerprint: "a".repeat(64),
    expires_at: "2026-12-15T15:45:00.000Z",
    workflow: { repository: "SupplementScout/supplementscout", run_id: "123", run_attempt: "1", actor: "fixture" },
  };
  const approved = { status: "APPROVED", business_writes: 0, retailer_id: "9" };
  const calls = [];
  const callRole = async (target, kind, readOnly, query) => ({
    result: await query({ query(sql, parameters) {
      calls.push({ target, kind, readOnly, sql, parameters });
      return { rows: [{ result: approved }] };
    } }),
  });
  const stage = { target: "staging", spec: { ref: "staging-ref", identity: "staging-identity" } };
  assert.equal(await prepareSequentialParentApproval(stage, registration, callRole), null);
  const production = { target: "production", spec: { ref: "production-ref", identity: "production-identity" } };
  assert.equal(await prepareSequentialParentApproval({ ...production, reviewed: true }, registration, callRole), null);
  assert.equal(calls.length, 0);
  assert.equal(await prepareSequentialParentApproval(production, registration, callRole), approved);
  assert.deepEqual(calls, [{
    target: "production", kind: "approver", readOnly: false,
    sql: "select public.prepare_sequential_retailer_offer_sync_parent_approval($1::jsonb) result",
    parameters: [{
      schema_version: 1, ...registration, retailer_id: "9", approved_by: "github-fit-house-sync:123",
      production_project_ref: production.spec.ref, production_database_identity: production.spec.identity,
    }],
  }]);
});

test("parent approval timeout preserves the registered plan as an unknown outcome", () => {
  const evidence = {
    status: "REGISTERED",
    parent_plan_id: "11111111-1111-4111-8111-111111111111",
    parent_plan_fingerprint: "a".repeat(64),
  };
  const error = controlParentApprovalError(new Error("Query read timeout"), evidence);

  assert.equal(error.code, "CONTROL_PARENT_APPROVAL_OUTCOME_UNKNOWN");
  assert.equal(error.stage, "CONTROL_PARENT_APPROVAL");
  assert.equal(error.message, "registered control plan parent approval outcome is unknown");
  assert.deepEqual(error.detail, { control_registration: evidence });
});

test("child approval timeout identifies the exact registered child without leaking rows", () => {
  const evidence = {
    status: "REGISTERED",
    parent_plan_id: "11111111-1111-4111-8111-111111111111",
    parent_plan_fingerprint: "a".repeat(64),
  };
  const child = {
    child_plan_id: "22222222-2222-4222-8222-222222222222",
    artifact: {
      artifact_fingerprint: "b".repeat(64),
      rows: [{ offer_id: "secret-row" }],
    },
  };
  const error = controlChildApprovalError(new Error("Query read timeout"), evidence, child, 0);

  assert.equal(error.code, "CONTROL_CHILD_APPROVAL_OUTCOME_UNKNOWN");
  assert.equal(error.stage, "CONTROL_CHILD_APPROVAL");
  assert.equal(error.message, "registered control plan child approval outcome is unknown");
  assert.deepEqual(error.detail, {
    control_registration: evidence,
    control_child: {
      batch_index: 0,
      child_plan_id: child.child_plan_id,
      child_plan_fingerprint: child.artifact.artifact_fingerprint,
    },
  });
  assert.doesNotMatch(JSON.stringify(error.detail), /secret-row|offer_id|rows/);
});

test("validator diagnostics expose only safe database code, summary, and bounded result fields",()=>{
  const databaseError={code:"P0001",message:JSON.stringify({code:"RSBI_GUARDRAIL_EXCEEDED",summary:"Read-only mass OOS guard blocked the batch",detail:{database_url:"postgres://secret",source_url:"https://private.example"}})};
  assert.deepEqual(safeRetailerCatalogueError(databaseError),{validator_code:"RSBI_GUARDRAIL_EXCEEDED",validator_summary:"Read-only mass OOS guard blocked the batch"});
  assert.deepEqual(safeRetailerCatalogueError({code:"P0001",message:JSON.stringify({code:"RSBI_GUARDRAIL_EXCEEDED",summary:"postgres://secret"})}),{validator_code:"RSBI_GUARDRAIL_EXCEEDED",validator_summary:"validator rejected the batch"});
  const unstructured=safeRetailerCatalogueError({code:"P0001",message:"not JSON"});
  assert.deepEqual(unstructured,{validator_code:null,validator_summary:"validator rejected the batch",sqlstate:"P0001",
    database_error_fingerprint:require("node:crypto").createHash("sha256").update(require("./lib/canonical-json").canonicalJson({code:"P0001",message:"not JSON"})).digest("hex"),diagnostic_code:"UNSTRUCTURED_DATABASE_EXCEPTION"});
  const identity=safeRetailerCatalogueError({code:"P0001",message:"variant evidence does not match default product variant"});
  assert.equal(identity.database_message,"variant evidence does not match default product variant");
  assert.equal(identity.diagnostic_code,"UNSTRUCTURED_DATABASE_EXCEPTION");
  assert.deepEqual(safeValidatorResult({valid:false,status:"BLOCKED",row_count:22,secret:"private"}),{valid:false,status:"BLOCKED",row_count:22});
  assert.deepEqual(safeValidatorResult({valid:false,status:"postgres://secret",row_count:"bad"}),{valid:false,status:null,row_count:null});
});

test("validator diagnostic records only batch guard numbers and limits before the RPC",()=>{
  const request={artifact:{rows:Array.from({length:22},()=>({}))},guardrails:{new_oos_count:3,total_oos_count:3,previous_oos_count:0,changed_row_count:3,limits:{maximum_new_oos_count:"3",maximum_oos_increase_ratio:"0.15",maximum_total_oos_ratio:"0.35",maximum_changed_record_ratio:"0.25"}}};
  assert.deepEqual(validationGuardSummary(request,2),{batch_index:2,batch_size:22,new_oos_count:3,total_oos_count:3,previous_oos_count:0,changed_row_count:3,limits:request.guardrails.limits});
  assert.ok(3/22<Number(request.guardrails.limits.maximum_oos_increase_ratio));
});

test("only the exact owner-approved offer 759 return is executable", () => {
  const manifest=loadOwnerApprovedSixAbsentManifest().manifest;
  const approved=manifest.rows.filter(row=>row.old_stock);
  const returned=loadOwnerApprovedReturnedOfferManifest().manifest;
  const isolation=loadOwnerApprovedReturnIsolationManifest().manifest;
  const selected=approved.map(row=>row.offer_id===returned.offer_id
    ?{offer_id:row.offer_id,external_variant_id:row.external_variant_id,action:"UPDATE_STOCK",target:{in_stock:false},source:{in_stock:true},changed_fields:{stock:true,price:false,url:false}}
    :{offer_id:row.offer_id,external_variant_id:row.external_variant_id,action:"VERIFY_NO_CHANGE",target:{in_stock:false},source:{in_stock:false},changed_fields:{stock:false,price:false,url:false}});
  const deferred=isolation.deferred_rows.map(row=>({offer_id:row.offer_id,retailer_product_id:row.mapping_id,external_product_id:row.external_product_id,external_variant_id:row.external_variant_id,action:"UPDATE_STOCK",target:{price:row.price,in_stock:row.old_stock},source:{price:row.price,in_stock:row.new_stock},changed_fields:{stock:true,price:false,url:false,blocked:false}}));
  const stable=Array.from({length:266},(_,i)=>({offer_id:String(10000+i),action:"VERIFY_NO_CHANGE",target:{in_stock:true},source:{in_stock:true},changed_fields:{stock:false,price:false,url:false}}));
  const classified={state:"BLOCKED",reason:"MASS_OOS",rows:[...selected,...deferred,...stable],quarantined_rows:[]};
  const owner={approved_rows:approved,newUnavailableCount:0,authorizedChangeCount:1,returned,isolation};
  const result=authorizeOwnerApprovedSixStockOnly(classified,owner);
  assert.equal(result.state,"DRY_RUN_READY_WITH_REVIEW");
  assert.deepEqual(result.deferred_changed_offer_ids,isolation.deferred_rows.map(row=>row.offer_id));
  assert.deepEqual(result.quarantined_rows.map(row=>row.reason),Array(14).fill("OWNER_DEFERRED_STOCK_REVIEW"));
  const execution=selectOwnerApprovedSixExecutionRows(result,owner);
  assert.equal(execution.length,20);
  assert.deepEqual(execution.filter(row=>row.action==="UPDATE_STOCK").map(row=>row.offer_id),["759"]);
  assert.deepEqual(execution.filter(row=>row.action==="VERIFY_NO_CHANGE").map(row=>row.offer_id),stable.slice(0,19).map(row=>row.offer_id));
  assert.ok(execution.every(row=>!result.deferred_changed_offer_ids.includes(row.offer_id)));
  const batches=balancedExecutionBatches(execution.map(row=>({...row,atomic_plan:{expected_state:{offer:{in_stock:row.target.in_stock}},offer:{values:{in_stock:row.source.in_stock}}}})),50,3);
  assert.deepEqual(batches.map(batch=>batch.length),[20]);
  assert.deepEqual(batches.map(batch=>batch.filter(row=>row.action==="UPDATE_STOCK").length),[1]);
  assert.ok(batches.every(batch=>batch.filter(row=>row.action==="UPDATE_STOCK").length/batch.length<0.15));
  assert.throws(()=>selectOwnerApprovedSixExecutionRows({...result,rows:[...selected,...deferred,...stable.slice(0,18)]},owner),/confirmation scope mismatch/);
  const changedPrice=structuredClone(classified);changedPrice.rows[0].changed_fields.price=true;
  assert.throws(()=>authorizeOwnerApprovedSixStockOnly(changedPrice,owner),error=>error.code==="FIT_HOUSE_ISOLATION_SCOPE_MISMATCH");
  const deferredPrice=structuredClone(classified);deferredPrice.rows[6].source.price="99.99";
  assert.throws(()=>authorizeOwnerApprovedSixStockOnly(deferredPrice,owner),error=>error.code==="FIT_HOUSE_ISOLATION_SCOPE_MISMATCH");
  const deferredDirection=structuredClone(classified);deferredDirection.rows[6].source.in_stock=deferredDirection.rows[6].target.in_stock;
  assert.throws(()=>authorizeOwnerApprovedSixStockOnly(deferredDirection,owner),error=>error.code==="FIT_HOUSE_ISOLATION_SCOPE_MISMATCH");
  const unrelated=structuredClone(classified);unrelated.rows[20]={...unrelated.rows[20],action:"UPDATE_STOCK",target:{in_stock:false},source:{in_stock:true},changed_fields:{stock:true,price:false,url:false}};
  assert.throws(()=>authorizeOwnerApprovedSixStockOnly(unrelated,owner),error=>error.code==="FIT_HOUSE_ISOLATION_SCOPE_MISMATCH");
  const replay=structuredClone(classified);
  const returnedRow=replay.rows.find(row=>row.offer_id===returned.offer_id);returnedRow.action="VERIFY_NO_CHANGE";returnedRow.target.in_stock=true;returnedRow.changed_fields.stock=false;
  const replayOwner={...owner,authorizedChangeCount:0},replayAuthorized=authorizeOwnerApprovedSixStockOnly(replay,replayOwner);
  assert.deepEqual(selectOwnerApprovedSixExecutionRows(replayAuthorized,replayOwner),[]);
  const ordinaryReplay=selectOrdinaryExecutionRows(replayAuthorized,replayOwner);
  assert.equal(ordinaryReplay.length,272);
  assert.ok(ordinaryReplay.every(row=>row.action==="VERIFY_NO_CHANGE"));
  assert.ok(ordinaryReplay.every(row=>!replayAuthorized.deferred_changed_offer_ids.includes(row.offer_id)));
  assert.deepEqual(selectOrdinaryExecutionRows(result,owner),execution);
  assert.deepEqual(replayAuthorized.deferred_changed_offer_ids,isolation.deferred_rows.map(row=>row.offer_id));
  const oneResolved=structuredClone(replay);
  const resolvedDeferred=oneResolved.rows.find(row=>row.offer_id===isolation.deferred_rows[0].offer_id);
  resolvedDeferred.action="VERIFY_NO_CHANGE";resolvedDeferred.target.in_stock=resolvedDeferred.source.in_stock;resolvedDeferred.changed_fields.stock=false;
  const partial=authorizeOwnerApprovedSixStockOnly(oneResolved,replayOwner);
  assert.equal(partial.deferred_changed_offer_ids.length,13);
  assert.ok(!partial.deferred_changed_offer_ids.includes(isolation.deferred_rows[0].offer_id));
  assert.equal(partial.quarantined_rows.length,13);
  const nextCycle=structuredClone(replay);
  for(const resolved of isolation.deferred_rows.slice(0,4)){
    const row=nextCycle.rows.find(item=>item.offer_id===resolved.offer_id);
    row.action="VERIFY_NO_CHANGE";row.target.in_stock=row.source.in_stock;row.changed_fields.stock=false;
  }
  nextCycle.rows[20]={...nextCycle.rows[20],action:"UPDATE_STOCK",target:{in_stock:true},source:{in_stock:false},changed_fields:{stock:true,price:false,url:false}};
  const safelyReleased=authorizeOwnerApprovedSixStockOnly(nextCycle,replayOwner,{isolateUnsafe:true});
  assert.equal(safelyReleased.reason,"MASS_OOS");
  assert.equal(safelyReleased.deferred_changed_offer_ids.length,10);
  assert.equal(safelyReleased.quarantined_rows.length,10);
  const nextPartition=isolateAggregateRiskRows(safelyReleased);
  assert.equal(nextPartition.state,"DRY_RUN_READY_WITH_REVIEW");
  assert.equal(nextPartition.rows.length,275);
  assert.equal(nextPartition.quarantined_rows.length,11);
  assert.ok(nextPartition.quarantined_rows.some(row=>row.offer_id===nextCycle.rows[20].offer_id&&row.reason==="MASS_OOS"));
  assert.ok(!nextPartition.rows.some(row=>row.offer_id===nextCycle.rows[20].offer_id));
});

test("ordinary safe partition is not constrained by the consumed one-time 1+19 report", () => {
  const verificationOfferIds=Array.from({length:272},(_,index)=>String(index+1));
  assert.doesNotThrow(()=>enforceProtectedStockReportScope(
    {classification:{action:"OWNER_APPROVED_PROTECTED_STOCK_ONLY"},protectedStockExecutionActive:false},
    {executionOfferIds:verificationOfferIds,stockChangeOfferIds:[],verificationOfferIds},
  ));
  const protectedVerificationIds=Array.from({length:19},(_,index)=>String(index+2));
  assert.doesNotThrow(()=>enforceProtectedStockReportScope(
    {classification:{action:"OWNER_APPROVED_PROTECTED_STOCK_ONLY"},protectedStockExecutionActive:true},
    {executionOfferIds:["1",...protectedVerificationIds],stockChangeOfferIds:["1"],verificationOfferIds:protectedVerificationIds},
  ));
  assert.throws(()=>enforceProtectedStockReportScope(
    {classification:{action:"OWNER_APPROVED_PROTECTED_STOCK_ONLY"},protectedStockExecutionActive:true},
    {executionOfferIds:["1",...protectedVerificationIds.slice(1)],stockChangeOfferIds:["1"],verificationOfferIds:protectedVerificationIds.slice(1)},
  ),/protected-offer report scope mismatch/);
});

test("offer 759 return is exact, the other six protected offers remain OOS, and replay is idempotent", () => {
  const reviewed=loadOwnerApprovedSixAbsentManifest(),returnedReview=loadOwnerApprovedReturnedOfferManifest(),returned=returnedReview.manifest,rows=reviewed.manifest.rows;
  const records=rows.map(row=>({product:{id:row.canonical_product_id},variant:{id:row.canonical_variant_id},mapping:{id:row.mapping_id,external_product_id:row.external_product_id,external_variant_id:row.external_variant_id,external_sku:null,external_url:row.url},offer:{id:row.offer_id,price:row.old_price,in_stock:false,url:row.url,shipping_cost:"3.99",total_price:(Number(row.old_price)+3.99).toFixed(2)}}));
  const padding=Array.from({length:103},(_,i)=>({offer:{id:String(20000+i),in_stock:false}}));
  const scope=[...records,...padding],live={external_product_id:returned.external_product_id,external_variant_id:returned.external_variant_id,product_handle:returned.product_handle,external_sku:null,price:returned.price,shipping_cost:"3.99",in_stock:true},fingerprint="8".repeat(64);
  const first=reconcileOwnerApprovedSixAbsent(scope,[live],fingerprint,reviewed,returnedReview);
  assert.equal(first.newUnavailableCount,0);
  assert.equal(first.authorizedChangeCount,1);
  assert.deepEqual(first.approved_rows.map(row=>row.offer_id),["718","749","757","759","913","940"]);
  assert.equal(first.sourceVariants.length,7);
  assert.equal(first.sourceVariants.find(row=>row.external_variant_id===returned.external_variant_id),live);
  assert.ok(first.sourceVariants.filter(row=>row.external_variant_id!==returned.external_variant_id).every(row=>row.in_stock===false));
  records.find(record=>record.offer.id===returned.offer_id).offer.in_stock=true;
  assert.equal(reconcileOwnerApprovedSixAbsent(scope,[live],"0".repeat(64),reviewed,returnedReview).authorizedChangeCount,0);
  const postReviewScope=[...scope,{offer:{id:"1982",in_stock:false}}];
  assert.throws(()=>reconcileOwnerApprovedSixAbsent(postReviewScope,[live],fingerprint,reviewed,returnedReview),/stable OOS baseline drift/);
  assert.equal(reconcileOwnerApprovedSixAbsent(postReviewScope,[live],fingerprint,reviewed,returnedReview,undefined,1).applied,5);
  assert.throws(()=>reconcileOwnerApprovedSixAbsent(postReviewScope,[live],fingerprint,reviewed,returnedReview,undefined,2),/stable OOS baseline drift/);
  assert.throws(()=>reconcileOwnerApprovedSixAbsent(scope,[],fingerprint,reviewed,returnedReview),/returned source identity\/state drift/);
  assert.throws(()=>reconcileOwnerApprovedSixAbsent(scope,[live,{external_variant_id:rows[0].external_variant_id}],fingerprint,reviewed,returnedReview),/protected absent source identity returned/);
  records.find(record=>record.offer.id===returned.offer_id).offer.in_stock=false;
  assert.throws(()=>reconcileOwnerApprovedSixAbsent(scope,[{...live,price:"12.00"}],fingerprint,reviewed,returnedReview),/returned source identity\/state drift/);
  records[0].mapping.external_product_id="wrong";
  assert.throws(()=>reconcileOwnerApprovedSixAbsent(scope,[live],fingerprint,reviewed,returnedReview),/identity\/state drift/);
});

test("confirmation-only execution stops changed or incomplete live plans before registration", () => {
  const rows=Array.from({length:286},(_,i)=>({offer_id:String(i),action:"VERIFY_NO_CHANGE"}));
  const run={classification:{rows,quarantined_rows:[]},artifacts:[{rows}]};
  assert.doesNotThrow(()=>enforceConfirmationOnly(run,"true"));
  for(const action of ["UPDATE_STOCK","UPDATE_PRICE","UPDATE_PRICE_AND_STOCK"]){
    const changed={...run,classification:{rows:[{...rows[0],action},...rows.slice(1)]}};
    assert.throws(()=>enforceConfirmationOnly(changed,"true"),/scope changed/);
  }
  assert.throws(()=>enforceConfirmationOnly({...run,classification:{rows:rows.slice(1),quarantined_rows:[rows[0]]}},"true"),/scope changed/);
  assert.throws(()=>enforceConfirmationOnly({...run,artifacts:[]},"true"),/scope changed/);
  assert.throws(()=>enforceConfirmationOnly(run,"yes"),/invalid confirmations-only/);
});

test("approved Fit House 944 migration binds source, exact delta and both protected validators", () => {
  const name="20260909093000_apply_reviewed_fit_house_944_oos.sql";
  const sql=fs.readFileSync(path.join(__dirname,"../supabase/migrations",name),"utf8");
  const approval=fs.readFileSync(path.join(__dirname,"../docs/rollouts/shared-automation-owner-approval-2026-09-09.json"),"utf8");
  const digest=crypto.createHash("sha256").update(approval).digest("hex");
  assert.equal(digest,config.approved_stable_oos_baseline.reviewed_manifest_sha256);
  assert(sql.includes(digest));
  assert.match(sql,/update public\.offers set in_stock=false where id=944 and in_stock/);
  assert.match(sql,/v_rows<>1/);
  assert.match(sql,/before-state changed/);
  assert.match(sql,/source evidence expired/);
  assert.match(sql,/v_total_oos>v_previous_oos/);
  assert.match(sql,/p\.proacl is not distinct from v_function\.proacl/);
  assert.match(sql,/p\.proconfig is not distinct from v_function\.proconfig/);
  assert.match(sql,/validate_fit_house_confirmed_price_read_only/);
  assert.doesNotMatch(sql,/update public\.(products|product_variants|retailer_products)|insert into public\.price_history/i);
});

test("manual Fit House confirmation mode is scoped and runs its guard before registration", () => {
  const workflow=fs.readFileSync(path.join(__dirname,"../.github/workflows/fit-house-offer-refresh.yml"),"utf8");
  assert.match(workflow,/inputs\.retailer == 'all' \|\| inputs\.retailer == 'fit-house'/);
  assert.match(workflow,/inputs\.retailer == 'all' \|\| inputs\.retailer == '10reps'/);
  assert.match(workflow,/FIT_HOUSE_REFRESH_CONFIRMATIONS_ONLY:.*inputs\.confirmations_only/);
  const source=fs.readFileSync(path.join(__dirname,"fit-house-offer-refresh.js"),"utf8");
  const execution=source.slice(source.indexOf("async function executeRefresh("));
  assert(execution.indexOf("enforceConfirmationOnly(run,")<execution.indexOf("await validate(run,diagnostic)"));
  assert(execution.indexOf("enforceConfirmationOnly(run,")<execution.indexOf("await executeGuardedParent(run,"));
});

test("shared role sessions accept only an unset or explicitly disabled legacy SAFE_UPDATE setting", () => {
  for (const value of [null, undefined, "", "  ", "0", "false", "FALSE", "off"]) assert.equal(safeUpdateDisabled(value), true);
  for (const value of ["1", "true", "on", "enabled"]) assert.equal(safeUpdateDisabled(value), false);
});

test("shared artifacts use one canonical source timestamp for unchanged and changed rows", () => {
  assert.equal(freshCapturedAt(new Date("2026-09-08T18:18:52.660Z")), "2026-09-08T18:18:52.66Z");
});

test("mapped source confirmation fingerprints a missing review row without inventing price or stock", () => {
  const records = [{ offer: { id: 2 }, mapping: { external_product_id: "3", external_variant_id: "4" } }];
  assert.equal(mappedOfferSourceFingerprint(records, []), mappedOfferSourceFingerprint(records, []));
  assert.notEqual(mappedOfferSourceFingerprint(records, []), mappedOfferSourceFingerprint(records, [{ external_product_id: "3", external_variant_id: "4", product_handle: "returned", price: "10.00", in_stock: true }]));
});

const ROOT = path.resolve(__dirname, "..");
const automation = fs.readFileSync(
  path.join(__dirname, "fit-house-offer-refresh.js"),
  "utf8",
);

test("KIOR, Discount Supplements, and Gladiator share the corrected production migration binding", () => {
  const binding = migrationBinding("PRODUCTION");
  assert.equal(binding.versions.length, require("./supabase-migration-selector").CONTRACTS.PRODUCTION.ledgerCount);
  assert.equal(
    binding.fingerprint,
    require("./supabase-migration-selector").CONTRACTS.PRODUCTION.ledgerFingerprint,
  );
  for (const identifier of [
    "20261104120000_allow_automation_review_hard_price_anomaly",
    "20261105100000_refresh_pending_review_execution_binding",
  ]) assert.ok(binding.versions.includes(identifier));

  assert.match(automation, /binding=migrationBinding\(spec\.environment\)/);
  const { sharedRunnerProfile } = require("./lib/retailer-offer-sync/mixed-refresh-profiles");
  assert.match(automation, /sharedRunnerProfile\(PROFILE\)/);
  for (const profile of ["discount-supplements", "kior-health", "gladiator-nutrition"]) {
    assert.equal(sharedRunnerProfile(profile)?.retailer_slug, profile);
  }
  assert.doesNotMatch(automation, /migrationBinding\([^)]*(?:retailer_slug|PROFILE|config)/);
});

test("approved manifest is immutable, unique, and bound to 286 stable Shopify variants", () => {
  const file = path.join(ROOT, config.manifest_path);
  const bytes = fs.readFileSync(file);
  const manifest = JSON.parse(bytes);
  assert.equal(
    crypto.createHash("sha256").update(bytes).digest("hex"),
    config.manifest_sha256,
  );
  assert.equal(manifest.retailer.id, 9);
  assert.equal(manifest.retailer.slug, "fit-house");
  assert.equal(manifest.rows.length, 286);
  assert.equal(new Set(manifest.rows.map((row) => row.external_variant_id)).size, 286);
  assert.ok(manifest.rows.every((row) =>
    /^\d{10,}$/.test(row.external_product_id) &&
    /^\d{10,}$/.test(row.external_variant_id)));
});

test("source growth is healthy and does not alter the approved scope", () => {
  const snapshot = {
    products: Array.from({ length: 240 }, () => ({ variants: [{}] })),
    source_diagnostic: { pagination_completed: true },
  };
  const variants = Array.from({ length: 370 }, () => ({}));
  assert.equal(sourceHealth(snapshot, variants).result, "PASS");
  assert.equal(config.discovery_policy.catalogue_creates, false);
});

test("owner-approved stable Fit House OOS baseline is exact and does not raise generic limits", () => {
  assert.deepEqual(approvedStableOosBaseline(), {
    retailer_id: 9,
    approved_mapping_count: 286,
    count: 104,
    maximum_new_oos_count: 3,
    require_total_oos_not_above_previous: true,
    authority: "owner-approved-chat-2026-09-09-fit-house-944-and-39-monitored-offers",
    reviewed_manifest_sha256: "3bcac846d086c8bc71ce9c5bf5bf8e135f704f8e6eed543d03ab7bbaae0d578c",
  });
  assert.equal(config.guardrails.maximum_total_oos_ratio, 0.35);
  assert.equal(config.guardrails.mass_oos_block_count, 4);
});

test("source collapse remains fail closed", () => {
  const snapshot = {
    products: Array.from({ length: 100 }, () => ({ variants: [{}] })),
    source_diagnostic: { pagination_completed: true },
  };
  const result = sourceHealth(snapshot, Array.from({ length: 150 }, () => ({})));
  assert.equal(result.result, "BLOCK");
  assert.equal(result.code, "GENUINE_SOURCE_COLLAPSE");
});

test("missing approved Shopify variants become bounded unavailable evidence", () => {
  const targets = [
    {
      external_product_id: "8147819069680",
      external_variant_id: "44818828853424",
      external_sku: "FH-OLD",
      price: "36.99",
      shipping_cost: "3.99",
      total_price: "40.98",
      in_stock: true,
      url: "https://fithouse.uk/products/7nutrition-whey-isolate-90-1kg?variant=44818828853424",
      external_url: "https://fithouse.uk/products/7nutrition-whey-isolate-90-1kg?variant=44818828853424",
    },
  ];
  const result = reconcileMissingMappedVariants(targets, [], {
    missing_mapped_variant_mode: "MARK_UNAVAILABLE",
    maximum_missing_mapped_variants: 1,
    maximum_missing_mapped_variant_ratio: 1,
  });
  assert.equal(result.newUnavailableCount, 1);
  assert.deepEqual(result.missingVariantIds, ["44818828853424"]);
  assert.equal(result.sourceVariants[0].in_stock, false);
  assert.equal(result.sourceVariants[0].price, "36.99");
  assert.equal(result.sourceVariants[0].product_handle, "7nutrition-whey-isolate-90-1kg");
});

test("missing mapped variant reconciliation fails closed outside its exact limits", () => {
  const target = {
    external_product_id: "8147819069680",
    external_variant_id: "44818828853424",
    price: "36.99",
    shipping_cost: "3.99",
    total_price: "40.98",
    in_stock: true,
    url: "https://fithouse.uk/products/7nutrition-whey-isolate-90-1kg?variant=44818828853424",
  };
  assert.throws(() => reconcileMissingMappedVariants([target], [], {
    missing_mapped_variant_mode: "MARK_UNAVAILABLE",
    maximum_missing_mapped_variants: 0,
    maximum_missing_mapped_variant_ratio: 0,
  }), /safety limit exceeded/);
  assert.throws(() => reconcileMissingMappedVariants([{...target,url:"https://example.com/products/wrong"}], [], {
    missing_mapped_variant_mode: "MARK_UNAVAILABLE",
    maximum_missing_mapped_variants: 1,
    maximum_missing_mapped_variant_ratio: 1,
  }), /URL domain drift/);
});

test("audited 78-row absence manifest is immutable evidence and not owner OOS authority", () => {
  const audited = loadAuditedMissingVariantManifest();
  assert.equal(audited.sha256, config.discovery_policy.audited_missing_variant_manifest_sha256);
  assert.equal(audited.manifest.row_count, 78);
  assert.equal(audited.manifest.review_status, "OWNER_OOS_APPROVAL_REQUIRED");
  assert.equal(audited.manifest.owner_authority, "owner-approved-only-two-rebinds-2026-08-10-no-approval-for-78-oos");
  assert.equal(audited.manifest.audit.capture_a.semantic_source_fingerprint, audited.manifest.audit.capture_b.semantic_source_fingerprint);
  assert.equal(new Set(audited.manifest.rows.map((row) => row.external_variant_id)).size, 78);
  assert.ok(!audited.manifest.rows.some((row) => ["45060374167792", "48124051816688"].includes(row.external_variant_id)));
});

test("owner approval is immutable and limited to missing Fit House offer 697", () => {
  const reviewed = loadOwnerApprovedMissingVariantManifest();
  assert.equal(reviewed.sha256, "613575ec4fc1dfb989c0113c67032d9f5ad30a24c68c23f87b6b04969a3b23a7");
  assert.equal(reviewed.manifest.row_count, 1);
  assert.equal(reviewed.manifest.rows[0].offer_id, "697");
  assert.equal(reviewed.manifest.rows[0].external_variant_id, "49744956850416");
  assert.equal(reviewed.manifest.audit.capture_a.semantic_source_fingerprint, reviewed.manifest.audit.capture_b.semantic_source_fingerprint);
});

test("owner-approved Fit House absence becomes exact OOS once and is replay-safe", () => {
  const reviewed = loadOwnerApprovedMissingVariantManifest();
  const row = reviewed.manifest.rows[0];
  const record = {
    product: { id: row.canonical_product_id },
    variant: { id: row.canonical_variant_id },
    mapping: { id: row.mapping_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: null, external_url: row.url },
    offer: { id: row.offer_id, price: row.old_price, shipping_cost: "0.00", total_price: row.old_price, in_stock: true, url: row.url },
  };
  const first = reconcileOwnerApprovedMissingVariant([record], [], reviewed);
  assert.equal(first.newUnavailableCount, 1);
  assert.deepEqual(first.missingVariantIds, [row.external_variant_id]);
  assert.equal(first.sourceVariants[0].in_stock, false);
  assert.equal(first.sourceVariants[0].owner_approved_source_absent, true);
  const classification = { rows: [{ offer_id: row.offer_id, external_variant_id:row.external_variant_id, target: { in_stock: true }, source: { in_stock: false } }] };
  assert.doesNotThrow(() => requireAuditedMissingOwnerApproval(loadAuditedMissingVariantManifest(), first, classification, null, first));

  record.offer.in_stock = false;
  const replay = reconcileOwnerApprovedMissingVariant([record], [], reviewed);
  assert.equal(replay.newUnavailableCount, 0);
  assert.equal(replay.sourceVariants[0].in_stock, false);
});

test("owner-approved Fit House absence accepts only the later exact-pack canonical successor", () => {
  const reviewed = loadOwnerApprovedMissingVariantManifest();
  const row = reviewed.manifest.rows[0];
  const record = {
    product: { id: row.canonical_product_id },
    variant: { id: "2988", variant_key: "1000g", display_name: "1kg", size_value: 1000, size_unit: "g", pack_count: 1, product_format: "powder" },
    mapping: { id: row.mapping_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: null, external_url: row.url },
    offer: { id: row.offer_id, price: row.old_price, shipping_cost: "3.99", total_price: "30.98", in_stock: false, url: row.url },
  };
  assert.doesNotThrow(() => reconcileOwnerApprovedMissingVariant([record], [], reviewed));
  assert.throws(() => reconcileOwnerApprovedMissingVariant([{ ...record, variant: { ...record.variant, size_value: 300 } }], [], reviewed), /no longer matches live canonical state/);
});

test("audited missing evidence accepts only four owner-approved exact-pack rebindings", () => {
  assert.deepEqual(APPROVED_CANONICAL_REBINDINGS.map((row) => row.mapping_id), ["689", "736", "864", "865"]);
  assert.equal(new Set(APPROVED_CANONICAL_REBINDINGS.map((row) => row.from_variant_id)).size, 4);
});

test("reviewed offer 697 presents one exact OOS as a blocked guard proof without weakening routine limits", () => {
  const guard = { required_source_rows: 1, matched_source_rows: 1, changed_row_count: 1, new_oos_count: 1, limits: { maximum_new_oos_count: "3" }, result: "PASS" };
  const reviewed = { manifest: { authority: "owner-approved-chat-2026-08-18-mutant-creakong-offer-697-oos", row_count: 1, immutable_scope_offer_ids: ["697"] } };
  const result = applyReviewedOffer697GuardProof(guard, reviewed);
  assert.equal(result.limits.maximum_new_oos_count, "0");
  assert.equal(result.result, "BLOCK");
  const routine = { ...guard, limits: { maximum_new_oos_count: "3" }, result: "PASS" };
  assert.equal(applyReviewedOffer697GuardProof(routine, null).limits.maximum_new_oos_count, "3");
  assert.throws(() => applyReviewedOffer697GuardProof({ ...guard, new_oos_count: 2 }, reviewed), /scope mismatch/);
});

test("exact offer 697 owner approval converts only its bounded MASS_OOS classification", () => {
  const approved = loadOwnerApprovedMissingVariantManifest();
  const row = approved.manifest.rows[0];
  const changed = { offer_id: row.offer_id, retailer_product_id: row.mapping_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, action: "UPDATE_STOCK", target: { in_stock: true }, source: { in_stock: false } };
  const rows = [changed, ...Array.from({ length: 285 }, (_, index) => ({ offer_id: String(10_000 + index), action: "VERIFY_NO_CHANGE" }))];
  const classification = { state: "BLOCKED", reason: "MASS_OOS", rows, guard_evidence: { current_oos: 103, new_oos: 1 } };
  const result = authorizeOwnerApprovedMissingVariant(classification, { newUnavailableCount: 1 });
  assert.equal(result.state, "DRY_RUN_READY");
  assert.equal(result.reason, null);
  assert.throws(() => authorizeOwnerApprovedMissingVariant({ ...classification, guard_evidence: { current_oos: 104, new_oos: 1 } }, { newUnavailableCount: 1 }), /scope mismatch/);
});

test("offer 697 validation uses only the already approved stable OOS baseline of 103", () => {
  const original = { new_oos_count: 1, total_oos_count: 18, previous_oos_count: 17 };
  const authorization = { offer_id: "697", manifest_sha256: "613575ec4fc1dfb989c0113c67032d9f5ad30a24c68c23f87b6b04969a3b23a7", global_total_oos_count: 103 };
  assert.equal(applyOwnerApprovedMissingVariantGuardBaseline({ ...original }, authorization).previous_oos_count, 18);
  assert.equal(applyOwnerApprovedMissingVariantGuardBaseline({ ...original }, null).previous_oos_count, 17);
  assert.throws(() => applyOwnerApprovedMissingVariantGuardBaseline({ ...original }, { ...authorization, global_total_oos_count: 104 }), /baseline proof mismatch/);
});

function auditedRecord(row, overrides = {}) {
  return {
    product: { id: row.canonical_product_id },
    variant: { id: row.canonical_variant_id },
    mapping: {
      id: row.mapping_id,
      external_product_id: row.external_product_id,
      external_variant_id: row.external_variant_id,
      external_sku: row.external_sku,
      external_url: `https://fithouse.uk/products/audited-${row.mapping_id}?variant=${row.external_variant_id}`,
    },
    offer: { id: row.offer_id, price: "10.00", shipping_cost: "3.99", total_price: "13.99", in_stock: true },
    ...overrides,
  };
}

test("audited reconciliation synthesizes only exact absences and a returned allowlisted variant uses live source", () => {
  const audited = loadAuditedMissingVariantManifest();
  const records = audited.manifest.rows.map((row) => auditedRecord(row));
  const returned = audited.manifest.rows[0];
  const live = {
    external_product_id: returned.external_product_id,
    external_variant_id: returned.external_variant_id,
    product_handle: "returned-live",
    external_sku: returned.external_sku,
    price: "7.77",
    shipping_cost: "3.99",
    in_stock: true,
  };
  const result = reconcileAuditedMissingVariants(records, [live], audited);
  assert.equal(result.sourceVariants.length, 78);
  assert.equal(result.sourceVariants[0], live);
  assert.deepEqual(result.returnedLive, [returned.external_variant_id]);
  assert.equal(result.missingVariantIds.length, 77);
  assert.ok(result.sourceVariants.slice(1).every((row) => row.audited_source_absent === true && row.in_stock === false));
  assert.equal(result.review_status, "OWNER_OOS_APPROVAL_REQUIRED");
});

test("a 79th missing mapping and any allowlisted tuple drift fail closed", () => {
  const audited = loadAuditedMissingVariantManifest();
  const records = audited.manifest.rows.map((row) => auditedRecord(row));
  const extra = auditedRecord({
    mapping_id: "99999", offer_id: "99998", canonical_product_id: "1", canonical_variant_id: "2",
    external_product_id: "3", external_variant_id: "4", external_sku: null,
  });
  assert.throws(
    () => reconcileAuditedMissingVariants([...records, extra], [], audited),
    (error) => error.code === "IDENTITY_DRIFT" && error.detail.unallowlisted_missing_variants.length === 1,
  );
  const drifted = structuredClone(records);
  drifted[0].variant.id = "999";
  assert.throws(() => reconcileAuditedMissingVariants(drifted, [], audited), /no longer matches its canonical mapping/);
});

test("audited evidence does not weaken generic missing or MASS_OOS limits", () => {
  assert.equal(config.discovery_policy.maximum_missing_mapped_variants, 28);
  assert.equal(config.discovery_policy.maximum_missing_mapped_variant_ratio, 0.1);
  assert.equal(config.guardrails.mass_oos_block_count, 4);
  assert.doesNotMatch(automation, /mass_oos_block_count:\s*config\.guardrails\.mass_oos_block_count\s*\+/);
  assert.match(automation, /review_status:\s*reconciled\.review_status/);
  assert.match(automation, /if\(auditedMissing\)\{\s*requireAuditedMissingOwnerApproval\(auditedMissing,reconciled,classified,reviewed,ownerApprovedMissing\);\s*massOosAuthorization=\{classification:classified,review:null\};/);
});

test("three newly absent audited rows require owner approval before artifacts or registration", () => {
  const audited = loadAuditedMissingVariantManifest();
  const records = audited.manifest.rows.map((row, index) => auditedRecord(row, {
    offer: { id: row.offer_id, price: "10.00", shipping_cost: "3.99", total_price: "13.99", in_stock: index >= 75 },
  }));
  const reconciled = reconcileAuditedMissingVariants(records, [], audited);
  assert.equal(reconciled.missingVariantIds.length, 78);
  assert.equal(reconciled.newUnavailableCount, 3);
  const classification = { state: "DRY_RUN_READY", reason: null, rows: [] };
  assert.throws(
    () => requireAuditedMissingOwnerApproval(audited, reconciled, classification, null),
    (error) => error.code === "OWNER_OOS_APPROVAL_REQUIRED"
      && error.stage === "OWNER_APPROVAL"
      && error.detail.new_unavailable_count === 3
      && error.detail.artifacts_created === 0
      && error.detail.registration_attempted === false,
  );
  assert.ok(automation.indexOf("requireAuditedMissingOwnerApproval(auditedMissing,reconciled,classified,reviewed,ownerApprovedMissing)") < automation.indexOf("const artifactGroups="));
});

test("a returned audited variant may restock but cannot become absent again without owner approval", () => {
  const audited = loadAuditedMissingVariantManifest();
  const returned = audited.manifest.rows[0];
  const initiallyOos = audited.manifest.rows.map((row) => auditedRecord(row, {
    offer: { id: row.offer_id, price: "10.00", shipping_cost: "3.99", total_price: "13.99", in_stock: false },
  }));
  const live = {
    external_product_id: returned.external_product_id,
    external_variant_id: returned.external_variant_id,
    product_handle: "returned-live",
    external_sku: returned.external_sku,
    price: "10.00",
    shipping_cost: "3.99",
    in_stock: true,
  };
  const restock = reconcileAuditedMissingVariants(initiallyOos, [live], audited);
  assert.equal(restock.newUnavailableCount, 0);
  assert.doesNotThrow(() => requireAuditedMissingOwnerApproval(audited, restock, { state: "DRY_RUN_READY", reason: null }, null));

  const afterRestock = structuredClone(initiallyOos);
  afterRestock[0].offer.in_stock = true;
  const absentAgain = reconcileAuditedMissingVariants(afterRestock, [], audited);
  assert.equal(absentAgain.newUnavailableCount, 1);
  assert.throws(
    () => requireAuditedMissingOwnerApproval(audited, absentAgain, { state: "DRY_RUN_READY", reason: null }, null),
    (error) => error.code === "OWNER_OOS_APPROVAL_REQUIRED"
      && error.detail.artifacts_created === 0
      && error.detail.registration_attempted === false,
  );
});

test("reviewed mass OOS authorization is hash-bound to the exact source and rows", () => {
  const reviewed = loadReviewedMassOosManifest();
  assert.equal(reviewed.sha256, config.discovery_policy.reviewed_mass_oos_manifest_sha256);
  assert.equal(reviewed.manifest.row_count, 18);
  const rows = reviewed.manifest.rows.map((row) => ({
    offer_id: row.offer_id,
    retailer_product_id: row.mapping_id,
    external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id,
    action: row.action,
    target: { price: row.old_price, in_stock: row.old_stock },
    source: { price: row.new_price, in_stock: row.new_stock },
  }));
  const classification = { state: "BLOCKED", reason: "MASS_OOS", rows };
  const authorized = authorizeReviewedMassOos(
    classification,
    reviewed.manifest.source_snapshot_fingerprint,
  );
  assert.equal(authorized.classification.state, "DRY_RUN_READY");
  assert.equal(authorized.review.row_count, 18);
  assert.throws(
    () => authorizeReviewedMassOos(classification, "0".repeat(64)),
    /source fingerprint drift/,
  );
  const drifted = structuredClone(classification);
  drifted.rows[0].source.price = "6.99";
  assert.throws(
    () => authorizeReviewedMassOos(
      drifted,
      reviewed.manifest.source_snapshot_fingerprint,
    ),
    /scope drift/,
  );
  assert.deepEqual(
    authorizeReviewedMassOos(classification, "0".repeat(64), { isolateUnsafe: true }),
    { classification, review: null },
  );
  assert.deepEqual(
    authorizeReviewedMassOos(drifted, reviewed.manifest.source_snapshot_fingerprint, { isolateUnsafe: true }),
    { classification: drifted, review: null },
  );
});

test("historical OOS rows are balanced across validator children without changing coverage", () => {
  const rows = Array.from({ length: 286 }, (_, index) => ({
    offer_id: String(index + 1),
    atomic_plan: {
      expected_state: { offer: { in_stock: index >= 61 } },
      offer: { values: { in_stock: index >= 61 } },
    },
  }));
  const batches = balancedExecutionBatches(rows, 50);
  assert.equal(batches.length, 6);
  assert.equal(batches.flat().length, 286);
  assert.equal(new Set(batches.flat()).size, 286);
  assert.ok(batches.every((batch) =>
    batch.filter((row) => !row.atomic_plan.offer.values.in_stock).length / batch.length < 0.35));
});

test("price and other changes are spread below per-child database guard ratios", () => {
  const rows = Array.from({ length: 120 }, (_, index) => ({
    offer_id: String(index + 1),
    action: index < 17 ? "UPDATE_PRICE" : index < 19 ? "UPDATE_STOCK" : "VERIFY_NO_CHANGE",
    changed_fields: { price: index < 17, stock: index >= 17 && index < 19, url: false, blocked: false },
    atomic_plan: {
      expected_state: { offer: { in_stock: true } },
      offer: { values: { in_stock: true } },
    },
  }));
  const batches = balancedExecutionBatches(rows, 50, 3);
  assert.equal(batches.length, 3);
  assert.equal(batches.flat().length, 120);
  for (const batch of batches) {
    assert.ok(batch.filter((row) => row.changed_fields.price).length / batch.length < 0.2);
    assert.ok(batch.filter((row) => row.action !== "VERIFY_NO_CHANGE").length / batch.length <= 0.25);
  }
});

test("two-capture confirmed prices bypass only the duplicate per-child ratio check", () => {
  const rows = Array.from({ length: 119 }, (_, index) => ({
    offer_id: String(index + 1),
    action: index < 31 ? "UPDATE_PRICE" : "VERIFY_NO_CHANGE",
    changed_fields: { price: index < 31 },
    atomic_plan: {
      expected_state: { offer: { in_stock: true } },
      offer: { values: { in_stock: true } },
    },
  }));
  assert.throws(() => balancedExecutionBatches(rows, 50, 3), /price-change ratio drift/);
  const confirmed = rows.slice(0, 31).map((row) => row.offer_id);
  const batches = balancedExecutionBatches(rows, 50, 3, confirmed);
  assert.equal(batches.flat().length, 119);
  assert.throws(
    () => balancedExecutionBatches(rows, 50, 3, [...confirmed, "999"]),
    /confirmed price scope drift/,
  );
  assert.throws(
    () => balancedExecutionBatches(rows, 50, 3, confirmed.slice(0, 1)),
    /price-change ratio drift/,
  );
});

test("new unavailable rows are split within the database validator limit", () => {
  const rows = Array.from({ length: 286 }, (_, index) => ({
    offer_id: String(index + 1),
    atomic_plan: {
      expected_state: { offer: { in_stock: true } },
      offer: { values: { in_stock: index >= 20 } },
    },
  }));
  const batches = balancedExecutionBatches(rows, 50, 3);
  assert.equal(batches.length, 7);
  assert.equal(batches.flat().length, 286);
  assert.ok(batches.every((batch) =>
    batch.filter((row) =>
      row.atomic_plan.expected_state.offer.in_stock &&
      !row.atomic_plan.offer.values.in_stock
    ).length <= 3));
});

test("the live 10 Reps OOS wave fits the shared sequential parent capacity", () => {
  const rows = Array.from({ length: 934 }, (_, index) => ({
    offer_id: String(index + 1),
    action: index < 65 ? "UPDATE_STOCK" : "VERIFY_NO_CHANGE",
    changed_fields: { price: false, stock: index < 65, url: false, blocked: false },
    atomic_plan: {
      expected_state: { offer: { in_stock: true } },
      offer: { values: { in_stock: index >= 65 } },
    },
  }));
  const batches = balancedExecutionBatches(rows);
  assert.equal(batches.length, 47);
  assert.ok(batches.length <= MAXIMUM_SEQUENTIAL_CHILDREN);
  assert.equal(batches.flat().length, 934);
  assert.ok(batches.every((batch) => batch.length <= MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD));
  assert.ok(batches.every((batch) => batch.length < 43));
  assert.ok(batches.every((batch) => batch.filter((row) =>
    row.atomic_plan.expected_state.offer.in_stock &&
    !row.atomic_plan.offer.values.in_stock).length <= 3));
});

test("CLI exposes guarded isolation only alongside normal dry-run and apply modes", () => {
  assert.deepEqual(parseArgs(["--target=production", "--mode=dry-run"]), {
    target: "production",
    mode: "dry-run",
    isolateUnsafe: false,
  });
  assert.equal(parseArgs(["--target=production", "--mode=apply", "--isolate-unsafe=true"]).isolateUnsafe, true);
  assert.throws(
    () => parseArgs(["--target=production", "--mode=apply", "--reviewed-manifest=x"]),
    /invalid argument/,
  );
});

test("shared isolation and price confirmation stay retailer-scoped", () => {
  const migration = fs.readFileSync(path.join(ROOT, "supabase/migrations/20260818120000_add_shared_isolated_confirmed_price_refresh.sql"), "utf8");
  for (const token of ["retailer-two-capture-price-confirmation-v1", "first_mapped_fingerprint", "second_mapped_fingerprint", "confirmed_offer_ids", "validate_fit_house_confirmed_price_read_only", "validate_simply_confirmed_price_read_only", "validate_dolphin_confirmed_price_read_only", "Isolated child rows do not reconcile with the approved manifest"]) assert.ok(migration.includes(token), `missing ${token}`);
  assert.doesNotMatch(migration, /(?:insert into|delete from|update) public\.(?:products|product_variants|retailer_products|offers|price_history)/i);
});

test("automation is retailer-scoped, keeps SAFE_UPDATE unset, and creates no catalogue rows", () => {
  assert.match(automation, /config\.retailer_id/);
  assert.match(automation, /config\.approved_mapping_count/);
  assert.match(automation, /missing_mapped_variant_mode/);
  assert.doesNotMatch(automation, /missing mapped source identity/);
  assert.doesNotMatch(automation, /set_config\('app\.safe_update'/);
  assert.doesNotMatch(automation, /register_jons_offer_sync_control_plan/);
  assert.match(automation, /config\.registration_rpc/);
  assert.match(automation, /manifest_sha256\.toUpperCase\(\)/);
  assert.equal(config.shipping_policy.cost_gbp, "3.99");
  assert.equal(config.guardrails.ignore_source_sku, true);
  assert.match(automation, /connectionTimeoutMillis:DATABASE_CONNECTION_TIMEOUT_MS/);
  assert.match(automation, /query\.abortSignal\(controller\.signal\)/);
});

test("staging row-manifest state uses only the bounded RPC and reconstructs exact scope", async () => {
  const rows = boundedManifestRows(46);
  const queries = [];
  const client = { query: async (sql, values) => {
    queries.push(sql);
    return { rows: [{ state: boundedState(values[0], rows) }] };
  } };
  const state = await readRowManifestState(client, {
    targetEnvironment: "STAGING",
    targetProjectRef: "hxnrsyyqffztlvcrtgbf",
    retailer: { id: 12, slug: "gladiator-nutrition" },
    rows,
  });
  assert.equal(state.retailer_products.length, 46);
  assert.equal(state.offers.length, 46);
  assert.deepEqual(Object.keys(state.retailer), ROW_MANIFEST_OFFER_SYNC_KEYS.retailer);
  for (const [key, expected] of Object.entries(ROW_MANIFEST_OFFER_SYNC_KEYS)) {
    if (key === "retailer") continue;
    assert.ok(state[key].length > 0);
    assert.deepEqual(Object.keys(state[key][0]), expected, key);
  }
  assert.equal(state.products[0].description, undefined);
  assert.equal(state.retailer_products[0].updated_at, "2026-10-27T00:00:00Z");
  assert.equal(state.offers[0].last_checked_at, "2026-10-27T00:00:00Z");
  assert.equal(state.retailer_products[0].external_url, `https://example.test/products/test?variant=${state.retailer_products[0].external_variant_id}`);
  assert.equal(state.offers[0].price, "20.00");
  assert.equal(state.offers[0].in_stock, true);
  assert.equal(queries.length, 1);
  assert.equal(queries[0], "select public.read_reviewed_catalogue_import_state($1::jsonb) state");
  for (const table of ["retailers", "products", "product_variants", "retailer_products", "offers", "price_history"])
    assert.doesNotMatch(queries.join("\n"), new RegExp(`from public\\.${table}\\b`, "i"));
});

test("row-manifest closed projection fails when any required entity field is absent", async () => {
  const rows = boundedManifestRows(1);
  const options = { targetEnvironment: "STAGING", targetProjectRef: "staging-ref", retailer: { id: 77, slug: "generic-retailer" }, rows };
  const cases = [
    ["retailer", "name"],
    ["products", "product_format"],
    ["product_variants", "display_name"],
    ["retailer_products", "updated_at"],
    ["offers", "last_checked_at"],
    ["price_history", "id"],
  ];
  for (const [entity, field] of cases) {
    const client = { query: async (_sql, values) => {
      const response = boundedState(values[0], rows);
      if (entity === "retailer") delete response.retailer[field];
      else delete response[entity][0][field];
      return { rows: [{ state: response }] };
    } };
    await assert.rejects(readRowManifestState(client, options), new RegExp(`${entity === "products" ? "product" : entity.replace(/s$/, "")}.*(?:${field}|identity missing)`, "i"));
  }
});

test("row-manifest bounded requests chunk deterministically at 200 without inferred identities", () => {
  const rows = boundedManifestRows(201).reverse();
  const built = buildRowManifestStateRequests({
    targetEnvironment: "STAGING",
    targetProjectRef: "staging-ref",
    retailer: { id: 77, slug: "generic-retailer" },
    rows,
  });
  assert.deepEqual(built.requests.map(request => request.rows.length), [200, 1]);
  assert.equal(built.requests.flatMap(request => request.rows).length, 201);
  assert.deepEqual(built.requests.flatMap(request => request.rows).map(row => row.external_variant_id),
    [...rows].map(row => row.external_variant_id).sort((left, right) => left.localeCompare(right)));
  assert.ok(built.requests.every(request => request.rows.every(row => row.external_gtin === null && row.external_sku === null && row.product_name_key === null)));
  assert.throws(() => buildRowManifestStateRequests({
    targetEnvironment: "STAGING", targetProjectRef: "staging-ref", retailer: { id: 77, slug: "generic-retailer" }, rows: [rows[0], rows[0]],
  }), /duplicate mapping_id/);
});

test("bounded state merge supports more than 200 rows and rejects missing or conflicting identities", async () => {
  const rows = boundedManifestRows(201);
  const stateFor = request => boundedState(request, rows);
  const passingClient = { query: async (_sql, values) => ({ rows: [{ state: stateFor(values[0]) }] }) };
  const options = { targetEnvironment: "STAGING", targetProjectRef: "staging-ref", retailer: { id: 77, slug: "generic-retailer" }, rows };
  const state = await readRowManifestState(passingClient, options);
  assert.equal(state.retailer_products.length, 201);
  assert.equal(state.offers.length, 201);

  const missingClient = { query: async (_sql, values) => {
    const response = stateFor(values[0]);
    response.retailer_products = response.retailer_products.slice(1);
    return { rows: [{ state: response }] };
  } };
  await assert.rejects(readRowManifestState(missingClient, { ...options, rows: rows.slice(0, 2) }), /mapping identity mismatch/);

  let call = 0;
  const conflictClient = { query: async (_sql, values) => {
    const response = stateFor(values[0]);
    response.products.push({ id: "shared", name: call++ ? "Changed" : "Original", is_active: true });
    return { rows: [{ state: response }] };
  } };
  await assert.rejects(readRowManifestState(conflictClient, options), /products identity conflict/);
});

test("bounded state rejects wrong environment and retailer while production direct path remains available", async () => {
  const rows = boundedManifestRows(1);
  const options = { targetEnvironment: "STAGING", targetProjectRef: "staging-ref", retailer: { id: 77, slug: "generic-retailer" }, rows };
  const wrongEnvironment = { query: async (_sql, values) => ({ rows: [{ state: boundedState(values[0], rows, { target_environment: "PRODUCTION" }) }] }) };
  await assert.rejects(readRowManifestState(wrongEnvironment, options), /environment mismatch/);
  const wrongRetailer = { query: async (_sql, values) => ({ rows: [{ state: boundedState(values[0], rows, { retailer: { id: 78, slug: "other" } }) }] }) };
  await assert.rejects(readRowManifestState(wrongRetailer, options), /retailer mismatch/);
  assert.match(automation, /if\(exactRows&&\(target==="staging"\|\|config\.scheduled_execution\)\).*?else \[retailers,products,variants,mappings,offers,historyCount\]=await Promise\.all.*?readPostgresPriceHistoryCount\(client\)/s);
  assert.match(automation, /select id,name,slug,website from public\.retailers where id=\$1/);
});
