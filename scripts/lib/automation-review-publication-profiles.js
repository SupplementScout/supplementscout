const { reasonList, sha256 } = require("./automation-review-publisher");
const { addDecimalStrings } = require("./canonical-json");
const { canonicalTimestamp } = require("./canonical-timestamp");
const { actionForChanges } = require("./retailer-offer-sync/action-contract");
const { buildGuardEvidence, confirmedPricePolicyFor, isolateAggregateRiskRows } = require("./retailer-offer-sync/classifier");
const stockIdentity = require("./fit-house-stock-identity");
const sourceProfile = require("../../config/retailers/holland-barrett-offer-sync.json");
const pplabsProfile = require("../../config/retailers/precision-performance-labs-offer-sync.json");
const simplySourceProfile = require("../../config/retailers/simply-supplements-offer-sync.json");
const SOURCE_REVIEW_POLICIES = Object.freeze({
  CATALOGUE_POLICY_DEFERRED: Object.freeze({ reasonCode: "POLICY_REVIEW", reviewKind: "POLICY_REVIEW", operation: "MANUAL_REVIEW" }),
  CANONICAL_IDENTITY_CONFLICT: Object.freeze({ reasonCode: "IDENTITY_CONFLICT", reviewKind: "IDENTITY_CONFLICT", operation: "MANUAL_REVIEW_IDENTITY" }),
  SOURCE_RECORD_INVALID: Object.freeze({ reasonCode: "SOURCE_FAILURE", reviewKind: "SOURCE_FAILURE", operation: "MANUAL_REVIEW" }),
  SOURCE_IDENTITY_DRIFT: Object.freeze({ reasonCode: "IDENTITY_CONFLICT", reviewKind: "IDENTITY_CONFLICT", operation: "MANUAL_REVIEW_IDENTITY" }),
  SHIPPING_POLICY_DRIFT: Object.freeze({ reasonCode: "POLICY_REVIEW", reviewKind: "POLICY_REVIEW", operation: "MANUAL_REVIEW" }),
  LISTING_OUT_OF_STOCK: Object.freeze({ reasonCode: "POLICY_REVIEW", reviewKind: "POLICY_REVIEW", operation: "MANUAL_REVIEW" }),
  HARD_PRICE_ANOMALY: Object.freeze({ reasonCode: "HARD_PRICE_ANOMALY", reviewKind: "POLICY_REVIEW", operation: "MANUAL_REVIEW" }),
  MASS_PRICE: Object.freeze({ reasonCode: "POLICY_REVIEW", reviewKind: "POLICY_REVIEW", operation: "MANUAL_REVIEW" }),
  MASS_CHANGE: Object.freeze({ reasonCode: "POLICY_REVIEW", reviewKind: "POLICY_REVIEW", operation: "MANUAL_REVIEW" }),
});

const STANDARD_CAPTURE_FILES = Object.freeze({
  report: "production-dry-run.json",
  diagnostic: "production-preflight-diagnostic.json",
  baseline: "production-db-baseline.json",
});
const STANDARD_SEALED_FILES = Object.freeze({
  report: "automation-review-classification.json",
  diagnostic: "automation-review-preflight-diagnostic.json",
  baseline: "automation-review-db-baseline.json",
});
const WHEY_CAPTURE_FILES = Object.freeze({
  report: "production-preflight-dry-run.json",
  diagnostic: "production-preflight-diagnostic.json",
  baseline: "production-db-baseline.json",
  immutable: "production-preflight-immutable.json",
});
const WHEY_SEALED_FILES = Object.freeze({
  report: "automation-review-classification.json",
  diagnostic: "automation-review-preflight-diagnostic.json",
  baseline: "automation-review-db-baseline.json",
  immutable: "automation-review-preflight-immutable.json",
});
const SIX_PACK_CAPTURE_FILES = Object.freeze({
  report: "production-preflight-report.json",
  artifact: "production-preflight-artifact.json",
  baseline: "production-db-baseline.json",
});
const SIX_PACK_SEALED_FILES = Object.freeze({
  report: "automation-review-classification.json",
  artifact: "automation-review-executable-artifact.json",
  baseline: "automation-review-db-baseline.json",
});

function noWriteDiagnostic(diagnostic, label, invariant) {
  invariant(diagnostic.result === "PASS" && diagnostic.failure_stage == null, `${label} preflight diagnostic is not PASS`);
  for (const key of ["database_writes_attempted", "database_writes_completed", "business_writes_completed", "control_writes_completed", "approvals_created", "approvals_consumed", "recovery_calls"]) {
    invariant(Number(diagnostic[key] || 0) === 0, `${label} preflight diagnostic contains writes`);
  }
}

function validateOrdinaryPartition(profile, report, invariant) {
  const label = profile.retailer.name;
  const executableCount = Number(report.executable_plan_count);
  const reviewCount = Number(report.review_row_count);
  invariant(Number.isInteger(executableCount) && executableCount >= 0 && Number(report.executed_plan_count) === 0, `${label} dry-run executable scope drifted`);
  invariant(Number.isInteger(reviewCount) && reviewCount >= 0 && reviewCount <= profile.approvedMappingCount, `${label} review scope drifted`);
  invariant(executableCount + reviewCount === profile.approvedMappingCount, `${label} ordinary partition is incomplete`);
  return { executableCount, reviewCount };
}

function validateStandardCapture(profile, { report, diagnostic, invariant }) {
  const label = profile.retailer.name;
  const expectedResult = Number(report.review_row_count) > 0 ? "PASS_WITH_REVIEW" : "PASS";
  invariant(report.result === expectedResult && report.mode === "dry-run" && report.target === "production", `${label} pre-execution report is not publishable`);
  invariant(report.approved_mapping_count === profile.approvedMappingCount && report.blocked_row_count === 0, `${label} apply scope drifted`);
  invariant(!profile.approvedManifestSha256 || report.approved_manifest_sha256 === profile.approvedManifestSha256, `${label} approved manifest binding drifted`);
  invariant(diagnostic && diagnostic.approved_mapping_count === profile.approvedMappingCount && profile.sourceFingerprint({ source: diagnostic.source }) === profile.sourceFingerprint(report), `${label} preflight source binding drifted`);
  if (profile.requireCompleteSourceValidation) {
    const guards = diagnostic.guard_results || [];
    const passed = name => {
      const results = guards.filter(row => row.guard === name);
      return results.length === 1 && results[0].result === "PASS";
    };
    const coverage = guards.filter(row => row.guard === "APPROVED_MAPPING_COVERAGE");
    invariant(report.source?.diagnostic?.final_http_status === 200 && report.source.diagnostic.pagination_completed === true
      && diagnostic.source?.http_status === 200 && diagnostic.source.pagination_completed === true
      && passed("SOURCE_HEALTH") && passed("VALIDATOR") && diagnostic.validator_result === "PASS",
    `${label} publication requires complete healthy SQL-validated source`);
    invariant(coverage.length === 1 && ["PASS", "REVIEW_ISOLATED"].includes(coverage[0].result)
      && coverage[0].expected === profile.approvedMappingCount
      && coverage[0].matched + coverage[0].source_absent_review_rows === profile.approvedMappingCount
      && coverage[0].source_absent_review_rows === report.discovery?.missing_variants
      && coverage[0].source_absent_marked_unavailable === 0
      && report.discovery.missing_variants_review_only === report.discovery.missing_variants
      && report.discovery.missing_variants_marked_unavailable === 0 && report.discovery.catalogue_creates === 0,
    `${label} publication requires full approved source coverage`);
    invariant(profile.reviewType !== "source-missing" || report.discovery.missing_variants === report.review_row_count,
      `${label} source-missing review partition drifted`);
    if (profile.manualReviewOnly) invariant(Array.isArray(report.review_rows)
      && report.review_rows.length === report.review_row_count
      && report.discovery.missing_variants === report.review_rows.filter(row => row.reason === "SOURCE_VARIANT_MISSING").length,
    `${label} source-missing review partition drifted`);
  }
}

function validateJonsCapture(profile, { report, diagnostic, invariant }) {
  const label = profile.retailer.name;
  const expectedResult = Number(report.review_row_count) > 0 ? "PASS_WITH_REVIEW" : "PASS";
  invariant(report.result === expectedResult && report.mode === "dry-run" && report.target === "production", `${label} pre-execution report is not publishable`);
  invariant(report.approved_mapping_count === profile.approvedMappingCount && report.blocked_row_count === 0, `${label} apply scope drifted`);
  invariant(diagnostic && diagnostic.approved_mapping_count === profile.approvedMappingCount, `${label} preflight source binding drifted`);
}

function validateStandardChangedRows(profile, changedRows, invariant) {
  const validStockChange = (row) => row.action === "UPDATE_STOCK"
    && row.old_price === row.new_price && row.old_stock !== row.new_stock;
  const validCompoundChange = (row) => !profile.stockOnlyCommercialChanges && row.action === "UPDATE_PRICE_AND_STOCK"
    && row.old_price !== row.new_price && row.old_stock !== row.new_stock;
  const valid = profile.reviewType === "stock"
    ? changedRows.every(validStockChange)
    : profile.reviewType === "mixed"
      ? changedRows.every((row) => row.action === "SOURCE_MISSING"
        ? row.old_price === row.new_price && row.old_stock === row.new_stock
        : row.action === "READ_ONLY_REVIEW" && profile.readOnlyReviewPolicies?.[row.evidence_reason]
          ? row.old_price === row.new_price && row.old_stock === row.new_stock
        : row.action === "IDENTITY_REVIEW" && profile.identityReviewReasons?.includes(row.evidence_reason)
          ? row.old_price === row.new_price && row.old_stock === row.new_stock
          : !profile.manualReviewOnly && (validStockChange(row) || validCompoundChange(row)))
      : changedRows.every((row) => row.action === "SOURCE_MISSING" && row.old_price === row.new_price && row.old_stock === row.new_stock);
  invariant(valid, `${profile.retailer.name} review scope contains an unsafe catalogue change`);
}

function normalizeMissingRows(report, baselineByOffer, label, invariant, reasons = ["SOURCE_VARIANT_MISSING"], readOnlyPolicies = {}) {
  invariant(Array.isArray(report.review_rows), `${label} review rows are missing`);
  return [...report.review_rows].map((review) => {
    const offerId = String(review.offer_id);
    const before = baselineByOffer.get(offerId);
    invariant(before, `${label} baseline missing for review offer ${offerId}`);
    invariant(reasons.includes(review.reason), `${label} review reason drifted for offer ${offerId}`);
    invariant(String(review.external_product_id) === String(before.external_product_id) && String(review.external_variant_id) === String(before.external_variant_id), `${label} source identity drift for offer ${offerId}`);
    if (review.reason === "CANONICAL_IDENTITY_CONFLICT" && readOnlyPolicies[review.reason]) {
      const identity = review.source_record_evidence?.canonical_identity;
      const siblings = identity?.active_explicit_variant_ids;
      invariant(identity?.reason === review.reason && identity.default_variant === true
        && /^\d+$/.test(identity.product_id) && /^\d+$/.test(identity.variant_id)
        && identity.product_id === String(before.offer_product_id)
        && identity.variant_id === String(before.offer_variant_id)
        && String(before.mapping_product_id) === identity.product_id
        && String(before.mapping_variant_id) === identity.variant_id
        && Array.isArray(siblings) && siblings.length > 0
        && siblings.every(id => typeof id === "string" && /^\d+$/.test(id) && id !== identity.variant_id)
        && new Set(siblings).size === siblings.length,
      `${label} canonical review evidence is incomplete for offer ${offerId}`);
      invariant(review.action === "BLOCK_IDENTITY_DRIFT" && review.proposed_offer === null
        && review.new_price === null && review.new_stock === null
        && review.changed_fields?.price === false && review.changed_fields?.stock === false
        && review.changed_fields?.url === false && review.changed_fields?.blocked === true,
      `${label} canonical review must preserve the catalogue for offer ${offerId}`);
    }
    if (review.reason === "CATALOGUE_POLICY_DEFERRED") {
      invariant(String(review.retailer_product_id) === String(before.mapping_id)
        && review.source_record_evidence?.catalogue_policy_code === "DEFER_INGREDIENT_REVIEW"
        && review.action === "BLOCK_SOURCE_ANOMALY" && review.proposed_offer === null
        && review.new_price === null && review.new_stock === null
        && review.changed_fields?.price === false && review.changed_fields?.stock === false
        && review.changed_fields?.url === false && review.changed_fields?.blocked === true,
      `${label} catalogue deferral must preserve the approved mapping and offer ${offerId}`);
    }
    if (review.reason === "SOURCE_RECORD_INVALID" && review.source_record_evidence?.validation == null) {
      invariant(String(review.retailer_product_id) === String(before.mapping_id)
        && review.old_stock === before.in_stock && Number(review.old_price) === Number(before.price)
        && review.source_record_evidence?.observed_offer?.in_stock === null
        && review.action === "BLOCK_SOURCE_ANOMALY" && review.proposed_offer === null
        && review.new_price === null && review.new_stock === null
        && review.changed_fields?.price === false && review.changed_fields?.stock === false
        && review.changed_fields?.url === false && review.changed_fields?.blocked === true,
      `${label} unknown stock must preserve the approved mapping and offer ${offerId}`);
    }
    return {
      offer_id: offerId,
      retailer_product_id: String(before.mapping_id),
      external_product_id: String(before.external_product_id),
      external_variant_id: String(before.external_variant_id),
      old_price: String(before.price),
      new_price: String(before.price),
      old_stock: before.in_stock === true,
      new_stock: before.in_stock === true,
      action: review.reason === "SOURCE_VARIANT_MISSING" ? "SOURCE_MISSING" : readOnlyPolicies[review.reason] ? "READ_ONLY_REVIEW" : "IDENTITY_REVIEW",
      reason: review.reason,
      ...(readOnlyPolicies[review.reason] ? { evidence_reason: review.reason } : {}),
      ...(review.identity_evidence ? { evidence_reason: review.reason, identity_evidence: review.identity_evidence } : {}),
      ...(review.source_record_evidence ? { source_record_evidence: review.source_record_evidence } : {}),
    };
  }).sort((a, b) => Number(a.offer_id) - Number(b.offer_id));
}

function normalizeCommercialReviewRows(report, baselineByOffer, label, invariant, allowedActions) {
  invariant(Array.isArray(report.review_rows), `${label} review rows are missing`);
  return [...report.review_rows].map((review) => {
    const offerId = String(review.offer_id);
    const before = baselineByOffer.get(offerId);
    invariant(before, `${label} baseline missing for review offer ${offerId}`);
    invariant(["OWNER_DEFERRED_STOCK_REVIEW", "MASS_OOS"].includes(review.reason), `${label} review reason drifted for offer ${offerId}`);
    invariant(allowedActions.includes(review.action) && review.changed_fields?.stock === true
      && review.changed_fields?.price === (review.action === "UPDATE_PRICE_AND_STOCK")
      && review.changed_fields?.url === false,
    `${label} review action drifted for offer ${offerId}`);
    invariant(String(review.retailer_product_id) === String(before.mapping_id)
      && String(review.external_product_id) === String(before.external_product_id)
      && String(review.external_variant_id) === String(before.external_variant_id),
    `${label} source identity drift for offer ${offerId}`);
    invariant(Number.isFinite(Number(review.old_price)) && Number.isFinite(Number(review.new_price))
      && Number(review.old_price).toFixed(2) === Number(before.price).toFixed(2)
      && typeof review.old_stock === "boolean" && typeof review.new_stock === "boolean"
      && review.old_stock === before.in_stock && review.old_stock !== review.new_stock,
    `${label} review before-state or stock transition drifted for offer ${offerId}`);
    const oldPrice = Number(review.old_price).toFixed(2);
    const newPrice = Number(review.new_price).toFixed(2);
    invariant(review.action === "UPDATE_PRICE_AND_STOCK" ? oldPrice !== newPrice : oldPrice === newPrice,
      `${label} review price transition drifted for offer ${offerId}`);
    invariant(review.reason !== "MASS_OOS" || (review.old_stock === true && review.new_stock === false), `${label} mass OOS transition drifted for offer ${offerId}`);
    if (review.proposed_offer) {
      const proposed = review.proposed_offer;
      invariant(Object.keys(proposed).length === 5 && Object.keys(proposed).every(key => ["price", "shipping_cost", "total_price", "in_stock", "url"].includes(key))
        && Number(proposed.price).toFixed(2) === newPrice && proposed.in_stock === review.new_stock
        && proposed.url === before.url && proposed.shipping_cost != null && Number(proposed.shipping_cost) >= 0
        && proposed.total_price != null && addDecimalStrings(proposed.price, proposed.shipping_cost) === addDecimalStrings(proposed.total_price, "0"),
      `${label} commercial source proposal drifted for offer ${offerId}`);
    }
    return {
      offer_id: offerId,
      retailer_product_id: String(review.retailer_product_id),
      external_product_id: String(review.external_product_id),
      external_variant_id: String(review.external_variant_id),
      old_price: oldPrice,
      new_price: newPrice,
      old_stock: review.old_stock,
      new_stock: review.new_stock,
      action: review.action,
      evidence_reason: review.reason,
      ...(review.proposed_offer ? { proposed_offer: review.proposed_offer } : {}),
      ...(review.identity_evidence ? { identity_evidence: review.identity_evidence } : {}),
    };
  }).sort((a, b) => Number(a.offer_id) - Number(b.offer_id));
}

function normalizeStockReviewRows(report, baselineByOffer, label, invariant) {
  return normalizeCommercialReviewRows(report, baselineByOffer, label, invariant, ["UPDATE_STOCK"]);
}

function normalizeMixedReviewRows(report, baselineByOffer, label, invariant, stockOnly = false, identityReasons = [], readOnlyPolicies = {}) {
  const readOnlyReasons = ["SOURCE_VARIANT_MISSING", ...identityReasons, ...Object.keys(readOnlyPolicies)];
  const missingRows = report.review_rows.filter((row) => readOnlyReasons.includes(row.reason));
  const stockRows = report.review_rows.filter((row) => !readOnlyReasons.includes(row.reason));
  const normalizedMissing = normalizeMissingRows({ review_rows: missingRows }, baselineByOffer, label, invariant, readOnlyReasons, readOnlyPolicies);
  const normalizedStock = normalizeCommercialReviewRows(
    { review_rows: stockRows }, baselineByOffer, label, invariant,
    stockOnly ? ["UPDATE_STOCK"] : ["UPDATE_STOCK", "UPDATE_PRICE_AND_STOCK"],
  );
  return [...normalizedMissing, ...normalizedStock].sort((a, b) => Number(a.offer_id) - Number(b.offer_id));
}

// Manual publication owns a complete partition, never a commercial proposal.
// Reuse the producer's guard calculation and isolation predicate rather than
// reproducing thresholds or trusting a reason string on an arbitrary change.
function validateManualReviewEvidence(profile, { report, diagnostic, baselineByOffer, invariant, sameJson, sortedIds }) {
  const label = profile.retailer.name;
  const reviewIds = report.review_rows.map(row => String(row.offer_id));
  const allIds = [...report.execution_offer_ids.map(String), ...reviewIds];
  invariant(allIds.length === profile.approvedMappingCount && new Set(allIds).size === allIds.length
    && allIds.every(id => baselineByOffer.has(id)), `${label} approved partition IDs drifted`);
  const aggregate = report.review_rows.filter(row => profile.classifierReviewReasons.includes(row.reason));
  for (const row of report.review_rows) {
    invariant(row.reason === "SOURCE_VARIANT_MISSING" || Object.hasOwn(profile.readOnlyReviewPolicies, row.reason), `${label} review reason drifted`);
    const before = baselineByOffer.get(String(row.offer_id));
    invariant(String(row.retailer_product_id) === String(before.mapping_id)
      && Number(row.old_price) === Number(before.price) && row.old_stock === before.in_stock,
    `${label} review before-state binding drifted`);
    if (row.reason === "SOURCE_VARIANT_MISSING") invariant(row.action === "BLOCK_SOURCE_ANOMALY" && row.proposed_offer === null
      && row.new_price === null && row.new_stock === null && row.changed_fields?.blocked === true
      && row.changed_fields.price === false && row.changed_fields.stock === false && row.changed_fields.url === false
      && row.source_record_evidence == null && row.identity_evidence == null,
    `${label} source-missing review must preserve the catalogue`);
  }
  if (!aggregate.length) return report;

  const scope = diagnostic.classifier_summary.scope;
  const changed = new Map([...diagnostic.classifier_summary.changed_rows, ...aggregate].map(row => [String(row.offer_id), row]));
  const classifierRows = scope.scope_row_ids.map(id => {
    id = String(id);
    const before = baselineByOffer.get(id), row = changed.get(id);
    if (!row) return { offer_id: id, action: "VERIFY_NO_CHANGE", changed_fields: { price: false, stock: false, url: false, blocked: false }, target: { in_stock: before.in_stock }, source: { in_stock: before.in_stock } };
    invariant(String(row.retailer_product_id) === String(before.mapping_id)
      && String(row.external_product_id) === String(before.external_product_id)
      && String(row.external_variant_id) === String(before.external_variant_id)
      && /^\d+\.\d{2}$/.test(row.old_price) && /^\d+\.\d{2}$/.test(row.new_price) && Number(row.new_price) > 0
      && Number(row.old_price) === Number(before.price) && row.old_stock === before.in_stock
      && typeof row.new_stock === "boolean" && row.changed_fields?.price === (Number(row.old_price) !== Number(row.new_price))
      && row.changed_fields.stock === (row.old_stock !== row.new_stock) && row.changed_fields.url === false
      && row.changed_fields.blocked === false && row.action === actionForChanges(row.changed_fields),
    `${label} aggregate observation or before-state drifted for offer ${id}`);
    // Executable diagnostic rows have no proposal; their actual plans are SQL
    // validated. Only raw quarantined stock/compound observations carry one.
    if (aggregate.includes(row) && ["UPDATE_STOCK", "UPDATE_PRICE_AND_STOCK"].includes(row.action)) invariant(row.proposed_offer && Object.keys(row.proposed_offer).length === 5
      && Object.keys(row.proposed_offer).every(key => ["price", "shipping_cost", "total_price", "in_stock", "url"].includes(key))
      && row.proposed_offer.price === row.new_price && row.proposed_offer.in_stock === row.new_stock
      && row.proposed_offer.url === before.url && Number(row.proposed_offer.shipping_cost) === Number(before.shipping_cost)
      && addDecimalStrings(row.proposed_offer.price, row.proposed_offer.shipping_cost) === addDecimalStrings(row.proposed_offer.total_price, "0"),
    `${label} aggregate source proposal drifted for offer ${id}`);
    else invariant(row.proposed_offer == null, `${label} aggregate review contains an unexpected proposal`);
    return { ...row, target: { in_stock: row.old_stock }, source: { in_stock: row.new_stock } };
  });
  const expectedGuard = buildGuardEvidence(classifierRows, profile.aggregateGuardPolicy, { name: profile.guardScopeName, retailer: profile.retailer.name });
  const guardFingerprint = sha256(scope);
  invariant(guardFingerprint === sha256(expectedGuard), `${label} aggregate guard evidence drifted`);
  for (const guard of expectedGuard.guards) {
    const recorded = diagnostic.guard_results.filter(row => row.guard === guard.guard);
    invariant(recorded.length === 1 && sha256(recorded[0]) === sha256({ ...guard, scope_name: scope.scope_name, retailer: scope.retailer, scope_row_ids: scope.scope_row_ids }),
      `${label} aggregate diagnostic guard drifted`);
  }
  const confirmation = diagnostic.aggregate_confirmation;
  const hash = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
  invariant(confirmation?.result === "PASS" && hash(confirmation.first_mapped_fingerprint)
    && confirmation.first_mapped_fingerprint === confirmation.second_mapped_fingerprint && hash(confirmation.second_source_fingerprint)
    && Date.parse(confirmation.second_captured_at) >= Date.parse(diagnostic.timestamp)
    && Date.parse(confirmation.second_captured_at) <= Date.parse(diagnostic.completed_at)
    && aggregate.every(row => Date.parse(row.source_captured_at) >= Date.parse(diagnostic.timestamp)
      && Date.parse(row.source_captured_at) <= Date.parse(confirmation.second_captured_at)), `${label} aggregate confirmation binding drifted`);
  const priceReviews = aggregate.filter(row => row.changed_fields.price);
  const prices = diagnostic.price_confirmation_scope;
  // A stock-return MASS_CHANGE has no price observations and needs no price proof.
  if ((priceReviews.length || prices) && !profile.confirmedPricePolicy) {
    invariant(prices && prices.first_mapped_fingerprint === confirmation.first_mapped_fingerprint
      && prices.second_mapped_fingerprint === confirmation.second_mapped_fingerprint, `${label} price confirmation binding drifted`);
    const checkIds = (actual, expected) => {
      invariant(Array.isArray(actual) && sortedIds(actual).length === actual.length, `${label} price confirmation IDs drifted`);
      sameJson(sortedIds(actual), sortedIds(expected), `${label} price confirmation partition drifted`);
    };
    const executablePrices = diagnostic.classifier_summary.changed_rows.filter(row => row.changed_fields.price).map(row => String(row.offer_id));
    checkIds(prices.executable_price_offer_ids, executablePrices);
    checkIds(prices.confirmed_observation_offer_ids, [...priceReviews.map(row => String(row.offer_id)), ...executablePrices]);
    checkIds(prices.quarantined_offer_ids, reviewIds);
    invariant(Array.isArray(prices.exclusions), `${label} price confirmation exclusions missing`);
    checkIds(prices.exclusions.map(row => row.offer_id), priceReviews.map(row => String(row.offer_id)));
    invariant(prices.exclusions.every(row => hash(row.evidence_fingerprint)
      && priceReviews.some(review => String(review.offer_id) === row.offer_id && review.reason === row.reason)), `${label} price confirmation exclusion evidence drifted`);
  }
  return { ...report, review_rows: report.review_rows.map(row => {
    if (!aggregate.includes(row)) return row;
    const guard = scope.guards.find(guard => guard.guard === row.reason);
    invariant(guard?.result === "BLOCK" && isolateAggregateRiskRows({ reason: row.reason, rows: [classifierRows.find(item => item.offer_id === String(row.offer_id))], quarantined_rows: [], guard_evidence: scope }).quarantined_rows[0]?.reason === row.reason,
      `${label} aggregate quarantine predicate drifted`);
    invariant(row.source_record_evidence == null && row.identity_evidence == null, `${label} aggregate review evidence drifted`);
    return { ...row, source_record_evidence: {
      observed_offer: { price: row.new_price, in_stock: row.new_stock }, changed_fields: row.changed_fields,
      aggregate_guard: guard, aggregate_guard_sha256: guardFingerprint,
      mapped_source_fingerprint: confirmation.first_mapped_fingerprint,
      ...(row.changed_fields.price ? { observation_sha256: profile.confirmedPricePolicy
        ? sha256({ offer_id: row.offer_id, old_price: row.old_price, new_price: row.new_price, changed_fields: row.changed_fields, source_fingerprint: confirmation.first_mapped_fingerprint })
        : prices.exclusions.find(item => item.offer_id === String(row.offer_id)).evidence_fingerprint } : {}),
    } };
  }) };
}

function validateStandard(profile, context) {
  const { report, diagnostic, baselineByOffer, invariant, sameJson, sortedIds } = context;
  const label = profile.retailer.name;
  const { executableCount } = validateOrdinaryPartition(profile, report, invariant);
  noWriteDiagnostic(diagnostic, label, invariant);

  const executionIds = sortedIds(Array.isArray(report.execution_offer_ids) ? report.execution_offer_ids : []);
  const verificationIds = sortedIds(Array.isArray(report.verification_offer_ids) ? report.verification_offer_ids : []);
  const stockChangeIds = sortedIds(Array.isArray(report.stock_change_offer_ids) ? report.stock_change_offer_ids : []);
  invariant(executionIds.length === executableCount
    && executionIds.length === report.execution_offer_ids.length
    && verificationIds.length === report.verification_offer_ids.length
    && stockChangeIds.length === report.stock_change_offer_ids.length,
  `${label} executable offer IDs drifted`);

  if (profile.confirmedPricePolicy && profile.confirmationOnlyCommercialScope) {
    const prices = diagnostic.price_confirmation_scope;
    const confirmed = sortedIds((prices?.confirmed_observation_offer_ids || []).filter(id => executionIds.includes(id)));
    invariant(stockChangeIds.length === 0 && verificationIds.length + confirmed.length === executableCount,
      `${label} confirmed-price execution scope drifted`);
    sameJson(sortedIds([...verificationIds, ...confirmed]), executionIds, `${label} confirmed-price offer IDs drifted`);
    invariant(Number(report.classification?.VERIFY_NO_CHANGE || 0) === verificationIds.length
      && Number(report.classification?.UPDATE_PRICE || 0) === confirmed.length
      && Object.entries(report.classification || {}).every(([action, count]) => ["VERIFY_NO_CHANGE", "UPDATE_PRICE"].includes(action) || Number(count) === 0),
    `${label} confirmed-price classification drifted`);
  } else if (profile.reviewType === "stock" || profile.stockOnlyCommercialChanges) {
    invariant(stockChangeIds.length === 0, `${label} executable offer IDs drifted`);
    invariant(verificationIds.length === executableCount, `${label} verification offer IDs drifted`);
    sameJson(executionIds, verificationIds, `${label} executable and verified scopes differ`);
    invariant(Number(report.classification?.VERIFY_NO_CHANGE || 0) === executableCount
      && Object.entries(report.classification || {}).every(([action, count]) => action === "VERIFY_NO_CHANGE" || Number(count) === 0),
    `${label} ordinary classification drifted`);
  }
  const classifierScope = diagnostic.classifier_summary?.scope;
  const reviewIds = sortedIds(report.review_rows.map((row) => row.offer_id));
  const classifierCoversReview = profile.classifierCoverage === "full-partition";
  const classifierReviewRows = profile.classifierCoverage === "mixed-partition"
    ? report.review_rows.filter((row) => profile.classifierReviewReasons.includes(row.reason) && (!profile.identityReviewReasons || row.identity_evidence?.source_variant_present !== false))
    : [];
  const classifierReviewIds = sortedIds(classifierReviewRows.map((row) => row.offer_id));
  const expectedClassifierIds = classifierCoversReview || classifierReviewIds.length > 0
    ? sortedIds([...executionIds, ...(classifierCoversReview ? reviewIds : classifierReviewIds)])
    : executionIds;
  const expectedClassifierCount = classifierCoversReview
    ? profile.approvedMappingCount
    : executableCount + classifierReviewIds.length;
  invariant(classifierScope && Number(classifierScope.blocked_rows || 0) === 0 && classifierScope.reconciled === true && Number(classifierScope.reconciled_total) === expectedClassifierCount, `${label} preflight classifier scope drifted`);
  const classifierIds = classifierScope.scope_row_ids;
  invariant(Array.isArray(classifierIds) && classifierIds.length === expectedClassifierCount
    && sortedIds(classifierIds).length === classifierIds.length, `${label} preflight classifier IDs drifted`);
  sameJson(sortedIds(classifierIds), expectedClassifierIds, `${label} preflight classifier IDs drifted`);
  sameJson(diagnostic.classifier_summary.action_counts || {}, report.classification || {}, `${label} preflight classifier actions drifted`);
  if (classifierCoversReview) {
    const executableChangedRows = Array.isArray(diagnostic.classifier_summary.changed_rows) ? diagnostic.classifier_summary.changed_rows : [];
    const executableChangedIds = sortedIds(executableChangedRows.map((row) => row.offer_id));
    invariant(executableChangedIds.length === executableChangedRows.length, `${label} preflight changed IDs drifted`);
    sameJson(executableChangedIds, sortedIds(diagnostic.classifier_summary.changed_row_ids || []), `${label} preflight changed IDs drifted`);
    invariant(executableChangedIds.every((offerId) => executionIds.includes(offerId) && !reviewIds.includes(offerId)), `${label} executable changed and review scopes overlap`);
    invariant(new Set([...executionIds, ...reviewIds]).size === profile.approvedMappingCount, `${label} approved partition is incomplete`);
  } else {
    const executableChangedRows = Array.isArray(diagnostic.classifier_summary.changed_rows) ? diagnostic.classifier_summary.changed_rows : [];
    const executableChangedIds = sortedIds(executableChangedRows.map((row) => row.offer_id));
    invariant(executableChangedIds.length === executableChangedRows.length, `${label} preflight changed IDs drifted`);
    sameJson(executableChangedIds, sortedIds(diagnostic.classifier_summary.changed_row_ids || []), `${label} preflight changed IDs drifted`);
    invariant(executableChangedIds.every((offerId) => executionIds.includes(offerId)), `${label} classifier changed scope drifted`);
    invariant(verificationIds.every((offerId) => !executableChangedIds.includes(offerId)), `${label} executable changed and verified scopes overlap`);
    sameJson(sortedIds([...verificationIds, ...executableChangedIds]), executionIds, `${label} executable classifier partition drifted`);
    sameJson(stockChangeIds, sortedIds(executableChangedRows.filter((row) => row.changed_fields?.stock === true).map((row) => row.offer_id)), `${label} executable stock-change IDs drifted`);
    const actionCounts = Object.values(report.classification || {});
    invariant(actionCounts.every((count) => Number.isInteger(Number(count)) && Number(count) >= 0)
      && actionCounts.reduce((sum, count) => sum + Number(count), 0) === executableCount
      && Number(report.classification?.VERIFY_NO_CHANGE || 0) === verificationIds.length,
    `${label} ordinary classification drifted`);
  }

  const reviewReport = profile.manualReviewOnly ? validateManualReviewEvidence(profile, context) : report;
  const changedRows = profile.manualReviewOnly
    ? normalizeMissingRows(reviewReport, baselineByOffer, label, invariant, ["SOURCE_VARIANT_MISSING", ...Object.keys(profile.readOnlyReviewPolicies)], profile.readOnlyReviewPolicies)
    : profile.reviewType === "stock"
    ? normalizeStockReviewRows(report, baselineByOffer, label, invariant)
    : profile.reviewType === "mixed"
      ? normalizeMixedReviewRows(report, baselineByOffer, label, invariant, profile.stockOnlyCommercialChanges, profile.identityReviewReasons, profile.readOnlyReviewPolicies)
      : normalizeMissingRows(report, baselineByOffer, label, invariant);
  if (profile.reviewType === "stock" || profile.stockOnlyCommercialChanges) {
    const deferredReviewIds = sortedIds(report.review_rows
      .filter((row) => row.reason === "OWNER_DEFERRED_STOCK_REVIEW")
      .map((row) => row.offer_id));
    sameJson(deferredReviewIds, sortedIds(report.deferred_changed_offer_ids), `${label} deferred review IDs drifted`);
  }
  return { executableCount, executionIds, changedRows, reviewIds };
}

function validateWhey(profile, context) {
  const { report, diagnostic, baselineByOffer, files, invariant, sameJson, sortedIds } = context;
  const label = profile.retailer.name;
  const { executableCount, reviewCount } = validateOrdinaryPartition(profile, report, invariant);
  noWriteDiagnostic(diagnostic, label, invariant);
  invariant(diagnostic.commit && /^[0-9a-f]{40}$/.test(diagnostic.commit), `${label} diagnostic commit is missing`);

  const { loadImmutablePreflight } = require("../whey-okay-offer-refresh");
  const loaded = loadImmutablePreflight(files.immutable, { target: "production", mode: "apply", isolateUnsafe: true }, {
    currentHead: diagnostic.commit,
    now: new Date(diagnostic.completed_at || diagnostic.timestamp),
  });
  const run = loaded.run;
  invariant(run.approvedMappingCount === profile.approvedMappingCount, `${label} immutable approved scope drifted`);
  invariant(run.feed?.semantic_fingerprint === report.source?.semantic_fingerprint, `${label} immutable source fingerprint drifted`);
  invariant(run.classification?.rows?.length === executableCount && run.classification?.quarantined_rows?.length === reviewCount, `${label} immutable partition drifted`);
  const executionIds = sortedIds(run.classification.rows.map((row) => row.offer_id));
  const artifactIds = sortedIds(run.artifacts.flatMap((artifact) => artifact.rows.map((row) => row.offer_id)));
  sameJson(executionIds, artifactIds, `${label} executable artifacts drifted`);
  const reviewIds = sortedIds(report.review_rows.map((row) => row.offer_id));
  sameJson(reviewIds, sortedIds(run.classification.quarantined_rows.map((row) => row.offer_id)), `${label} quarantined review scope drifted`);
  const missingIds = profile.confirmedPricePolicy
    ? sortedIds(report.review_rows.filter(row => row.reason === "SOURCE_VARIANT_MISSING").map(row => row.offer_id)) : reviewIds;
  sameJson(missingIds, sortedIds(run.discovery.missing_rows.map((row) => row.offer_id)), `${label} missing-source scope drifted`);
  invariant(executionIds.every((offerId) => !reviewIds.includes(offerId)), `${label} executable and review scopes overlap`);
  invariant(new Set([...executionIds, ...reviewIds]).size === profile.approvedMappingCount, `${label} approved scope is incomplete`);
  const actionCounts = {};
  for (const row of run.classification.rows) actionCounts[row.action] = (actionCounts[row.action] || 0) + 1;
  sameJson(actionCounts, report.classification || {}, `${label} classification counts drifted`);
  const changedRows = normalizeMissingRows(report, baselineByOffer, label, invariant,
    profile.confirmedPricePolicy ? ["SOURCE_VARIANT_MISSING", ...Object.keys(profile.readOnlyReviewPolicies)] : undefined,
    profile.readOnlyReviewPolicies);
  return { executableCount, executionIds, changedRows, reviewIds, codeCommit: run.head,
    ...(profile.confirmedPricePolicy ? { executableRows: run.classification.rows } : {}) };
}

function validateJons(profile, context) {
  const { report, diagnostic, baselineByOffer, invariant, sameJson, sortedIds } = context;
  const label = profile.retailer.name;
  const { executableCount } = validateOrdinaryPartition(profile, report, invariant);
  noWriteDiagnostic(diagnostic, label, invariant);
  const reviewIds = sortedIds(report.review_rows.map((row) => row.offer_id));
  const classifier = diagnostic.classifier_summary;
  const aggregateIds = profile.confirmedPricePolicy
    ? report.review_rows.filter(row => profile.classifierReviewReasons.includes(row.reason)).map(row => String(row.offer_id)) : [];
  invariant(classifier?.scope?.reconciled === true && classifier.scope.reconciled_total === executableCount + aggregateIds.length && classifier.scope.blocked_rows === 0, `${label} preflight classifier scope drifted`);
  const executionIds = sortedIds((classifier.scope.scope_row_ids || []).filter(id => !aggregateIds.includes(String(id))));
  invariant(executionIds.length === executableCount && new Set([...executionIds, ...reviewIds]).size === profile.approvedMappingCount, `${label} preflight classifier IDs drifted`);
  sameJson(sortedIds((classifier.quarantined_rows || []).map((row) => row.offer_id)), reviewIds, `${label} quarantined review scope drifted`);
  sameJson(classifier.action_counts || {}, report.classification || {}, `${label} preflight classifier actions drifted`);
  invariant(executionIds.every((offerId) => !reviewIds.includes(offerId)), `${label} executable offer IDs drifted`);
  const changedRows = normalizeMissingRows(report, baselineByOffer, label, invariant,
    profile.confirmedPricePolicy ? ["SOURCE_VARIANT_MISSING", ...Object.keys(profile.readOnlyReviewPolicies)] : undefined,
    profile.readOnlyReviewPolicies);
  return { executableCount, executionIds, changedRows, reviewIds };
}

function validateSixPackCapture(profile, { report, diagnostic, files, invariant }) {
  const label = profile.retailer.name;
  invariant(diagnostic === null, `${label} must not invent a diagnostic envelope`);
  invariant(report.schema_version === 1 && report.kind === "six-pack-approved-offer-refresh-dry-run", `${label} report schema drifted`);
  invariant(report.result === (Number(report.review_row_count) > 0 ? "PASS_WITH_REVIEW" : "PASS") && report.classification_state === (Number(report.review_row_count) > 0 ? "DRY_RUN_READY_WITH_REVIEW" : "DRY_RUN_READY"), `${label} pre-execution report is not publishable`);
  invariant(report.approved_mapping_count === profile.approvedMappingCount && report.blocked_row_count === 0 && report.database_writes === 0, `${label} apply scope drifted`);
  const artifact = JSON.parse(require("node:fs").readFileSync(files.artifact, "utf8"));
  invariant(Number(artifact.artifact_version) === 1 && Number(artifact.row_count) === report.executable_plan_count && artifact.plans?.length === report.executable_plan_count && artifact.source_rows?.length === report.executable_plan_count && artifact.blocked_rows?.length === 0, `${label} executable artifact drifted`);
  invariant(artifact.created_at === report.source_captured_at, `${label} capture timestamp drifted`);
  const capturedAt = canonicalTimestamp(report.source_captured_at, `${label} report capture`);
  invariant(artifact.source_rows.every((row) =>
    row.normalized_source_row?.source_snapshot_sha256 === report.source_snapshot_fingerprint
    && canonicalTimestamp(row.normalized_source_row.source_captured_at, `${label} offer capture`) === capturedAt),
  `${label} executable source binding drifted`);
  const artifactOfferIds = artifact.source_rows.map((row) => String(row.normalized_source_row?.target?.offer?.id || ""));
  invariant(artifactOfferIds.every(Boolean) && new Set(artifactOfferIds).size === artifactOfferIds.length, `${label} executable offer IDs drifted`);
}

function validateSixPack(profile, context) {
  const { report, baselineByOffer, files, invariant, sortedIds } = context;
  const label = profile.retailer.name;
  invariant(Array.isArray(report.review_rows) && report.review_rows.length === report.review_row_count, `${label} review rows drifted`);
  const artifact = JSON.parse(require("node:fs").readFileSync(files.artifact, "utf8"));
  const executionIds = sortedIds(artifact.source_rows.map((row) => row.normalized_source_row.target.offer.id));
  const changedRows = report.review_rows.map((review) => {
    const offerId = String(review.offer_id);
    const before = baselineByOffer.get(offerId);
    invariant(before && String(review.mapping_id) === String(before.mapping_id), `${label} baseline missing for review offer ${offerId}`);
    invariant(String(review.external_product_id) === String(before.external_product_id) && String(review.external_variant_id) === String(before.external_variant_id), `${label} source identity drift for offer ${offerId}`);
    invariant(review.current_offer && Number.isFinite(Number(review.current_offer.price)) && Number.isFinite(Number(before.price)) && Number(review.current_offer.price).toFixed(2) === Number(before.price).toFixed(2) && Boolean(review.current_offer.in_stock) === Boolean(before.in_stock), `${label} current state drift for offer ${offerId}`);
    invariant(["SOURCE_VARIANT_MISSING", "IDENTITY_CONFLICT", "HARD_PRICE_ANOMALY", "MASS_OOS"].includes(review.reason), `${label} review reason drifted for offer ${offerId}`);
    if (review.reason === "IDENTITY_CONFLICT") {
      const evidence = (report.normalization_review_rows || []).filter(row => row.offer_id === offerId);
      invariant(review.proposed_offer === null && evidence.length === 1
        && review.changed_fields?.price === false && review.changed_fields?.stock === false && review.changed_fields?.url === false
        && JSON.stringify(evidence[0]) === JSON.stringify(review.source_failure)
        && evidence[0].mapping_id === String(before.mapping_id)
        && evidence[0].product_id === String(before.external_product_id)
        && evidence[0].external_variant_id === String(before.external_variant_id)
        && ["SOURCE_IDENTITY_CONFLICT", "SOURCE_IDENTITY_UNVERIFIED"].includes(evidence[0].disposition)
        && evidence[0].identity?.commercial_identity === "UNVERIFIED"
        && evidence[0].identity?.authority === "MANUAL_REVIEW_ONLY"
        && evidence[0].source_provenance?.http_status === 200 && evidence[0].source_provenance?.body_complete === true
        && /^[a-f0-9]{64}$/.test(evidence[0].source_provenance?.html_sha256 || ""),
      `${label} noncommercial identity evidence drifted for offer ${offerId}`);
    }
    const unresolvedCommercial = ["WILDCARD_COMMERCIAL_UNIT_UNRESOLVED", "UNBUYABLE_PARENT_VARIANTS_UNRESOLVED", "UNBUYABLE_SIMPLE_OFFER_UNRESOLVED"]
      .includes(review.source_failure?.disposition);
    if (unresolvedCommercial) {
      const failure = (report.source_failures || []).filter((row) => row.product_id === review.external_product_id);
      invariant(review.reason === "SOURCE_VARIANT_MISSING" && review.proposed_offer === null
        && failure.length === 1 && failure[0].disposition === review.source_failure.disposition
        && failure[0].manifest_sha256 === report.manifest_sha256
        && failure[0].approved_variation_ids?.includes(String(review.external_variant_id))
        && /^[a-f0-9]{64}$/.test(failure[0].source_document?.html_sha256 || "")
        && failure[0].source_document.html_sha256 === review.source_failure.source_document?.html_sha256,
      `${label} unresolved commercial source evidence drifted for offer ${offerId}`);
    }
    const proposed = review.proposed_offer || review.current_offer;
    return {
      offer_id: offerId,
      retailer_product_id: String(before.mapping_id),
      external_product_id: String(before.external_product_id),
      external_variant_id: String(before.external_variant_id),
      old_price: String(review.current_offer.price),
      new_price: String(proposed.price),
      old_stock: before.in_stock === true,
      new_stock: proposed.in_stock === true,
      action: review.reason === "SOURCE_VARIANT_MISSING" ? "SOURCE_MISSING" : review.reason === "IDENTITY_CONFLICT" ? "IDENTITY_REVIEW" : "MANUAL_REVIEW",
      evidence_reason: unresolvedCommercial || review.reason === "IDENTITY_CONFLICT" ? review.source_failure.disposition : review.reason,
      ...(review.reason === "IDENTITY_CONFLICT" ? { identity_evidence: review.source_failure } : {}),
      proposed_url: proposed.url || before.url || null,
    };
  }).sort((a, b) => Number(a.offer_id) - Number(b.offer_id));
  const reviewIds = sortedIds(changedRows.map((row) => row.offer_id));
  invariant(executionIds.length === report.executable_plan_count && new Set([...executionIds, ...reviewIds]).size === profile.approvedMappingCount, `${label} ordinary partition is incomplete`);
  invariant(executionIds.every((offerId) => !reviewIds.includes(offerId)), `${label} executable and review scopes overlap`);
  return { executableCount: executionIds.length, executionIds, changedRows, reviewIds };
}

function validateSixPackChangedRows(profile, changedRows, invariant) {
  invariant(changedRows.every((row) => ["SOURCE_MISSING", "IDENTITY_REVIEW"].includes(row.action)
    ? row.old_price === row.new_price && row.old_stock === row.new_stock
      && (row.action !== "IDENTITY_REVIEW" || ["SOURCE_IDENTITY_CONFLICT", "SOURCE_IDENTITY_UNVERIFIED"].includes(row.evidence_reason))
    : row.action === "MANUAL_REVIEW" && ["HARD_PRICE_ANOMALY", "MASS_OOS"].includes(row.evidence_reason)), `${profile.retailer.name} review scope contains an unsafe catalogue change`);
}

function sixPackReviewCard(beforeState, changed) {
  if (changed.action === "IDENTITY_REVIEW") {
    // The sealed source report retains the validated HTML digest and size.
    // Changing those document bytes does not change the identity decision.
    const sourceProvenance = { ...changed.identity_evidence.source_provenance };
    delete sourceProvenance.html_sha256;
    delete sourceProvenance.html_bytes;
    return {
      ...reviewCard({ reviewType: "source-missing" }, beforeState, changed), reasonCodes: "IDENTITY_CONFLICT",
      evidenceReason: changed.evidence_reason,
      identityEvidence: { ...changed.identity_evidence, source_provenance: sourceProvenance },
    };
  }
  if (changed.action === "SOURCE_MISSING") return {
    ...reviewCard({ reviewType: "source-missing" }, beforeState, changed), evidenceReason: changed.evidence_reason,
  };
  return {
    proposedState: { ...beforeState, price: changed.new_price, in_stock: changed.new_stock, url: changed.proposed_url },
    reasonCodes: "POLICY_REVIEW", confidence: "LOW", sourcePrice: changed.new_price,
    reviewKind: "POLICY_REVIEW", operationType: "MANUAL_REVIEW", evidenceReason: changed.evidence_reason,
  };
}

function sixPackMatchesActiveReview(row) {
  return (row.review_kind === "IDENTITY_CONFLICT" && row.operation_type === "MANUAL_REVIEW_IDENTITY"
    && (reasonList(row.reason_codes).includes("SOURCE_MISSING") || (reasonList(row.reason_codes).includes("IDENTITY_CONFLICT")
      && ["SOURCE_IDENTITY_CONFLICT", "SOURCE_IDENTITY_UNVERIFIED"].includes(row.source_evidence?.reason))))
    || (row.review_kind === "POLICY_REVIEW" && row.operation_type === "MANUAL_REVIEW" && reasonList(row.reason_codes).includes("POLICY_REVIEW"));
}

function reviewCard(profile, beforeState, changed) {
  const shippingDrift = changed.proposed_offer
    && (beforeState.shipping_cost == null || Number(changed.proposed_offer.shipping_cost) !== Number(beforeState.shipping_cost));
  const evidenceReason = shippingDrift ? "SHIPPING_POLICY_DRIFT" : changed.evidence_reason;
  const policy = profile.readOnlyReviewPolicies?.[evidenceReason];
  if (shippingDrift && !policy) throw new Error("Shipping change requires an existing review-only policy");
  if (policy) return {
    proposedState: { catalogue_action: "KEEP_UNCHANGED", review_only: true, automatic_action: false },
    reasonCodes: policy.reasonCode, reviewKind: policy.reviewKind, operationType: policy.operation,
    confidence: "LOW", sourcePrice: null, evidenceReason,
    sourceRecordEvidence: shippingDrift ? { expected_offer: beforeState, observed_offer: changed.proposed_offer } : changed.source_record_evidence || null,
  };
  if (profile.manualReviewOnly && changed.action !== "SOURCE_MISSING") throw new Error("Manual publication does not authorize this review action");
  if (profile.reviewType === "stock" || (profile.reviewType === "mixed" && changed.action === "UPDATE_STOCK")) return {
    proposedState: { ...beforeState, ...(changed.proposed_offer || { in_stock: changed.new_stock }) },
    reasonCodes: "STOCK_CHANGE", confidence: "HIGH", sourcePrice: changed.new_price,
    reviewKind: "COMMERCIAL_CHANGE", operationType: "UPDATE_STOCK", evidenceReason: changed.evidence_reason,
  };
  if (profile.reviewType === "mixed" && changed.action === "UPDATE_PRICE_AND_STOCK") return {
    proposedState: { ...beforeState, ...(changed.proposed_offer || { price: changed.new_price,
      total_price: beforeState.shipping_cost == null ? null : addDecimalStrings(changed.new_price, beforeState.shipping_cost),
      in_stock: changed.new_stock }) },
    reasonCodes: "PRICE_AND_STOCK_CHANGE", confidence: "HIGH", sourcePrice: changed.new_price,
    reviewKind: "COMMERCIAL_CHANGE", operationType: "UPDATE_PRICE_AND_STOCK", evidenceReason: changed.evidence_reason,
  };
  return {
    proposedState: { catalogue_action: "KEEP_UNCHANGED", identity_review: "READ_ONLY", automatic_action: false },
    reasonCodes: "SOURCE_MISSING", confidence: "LOW", sourcePrice: null,
    reviewKind: "IDENTITY_CONFLICT", operationType: "MANUAL_REVIEW_IDENTITY", evidenceReason: "SOURCE_VARIANT_MISSING",
  };
}

function matchesActiveReview(profile, row) {
  const policy = profile.readOnlyReviewPolicies?.[row.source_evidence?.reason];
  if (policy) return row.review_kind === policy.reviewKind && row.operation_type === policy.operation && reasonList(row.reason_codes).includes(policy.reasonCode);
  if (profile.reviewType === "mixed" && !profile.manualReviewOnly) return (row.review_kind === "COMMERCIAL_CHANGE" && row.operation_type === "UPDATE_STOCK" && reasonList(row.reason_codes).includes("STOCK_CHANGE"))
    || (row.review_kind === "COMMERCIAL_CHANGE" && row.operation_type === "UPDATE_PRICE_AND_STOCK" && reasonList(row.reason_codes).includes("PRICE_AND_STOCK_CHANGE"))
    || (row.review_kind === "IDENTITY_CONFLICT" && row.operation_type === "MANUAL_REVIEW_IDENTITY" && reasonList(row.reason_codes).some(reason => reason === "SOURCE_MISSING" || (profile.identityReviewReasons?.includes(row.source_evidence?.reason) && reason === "IDENTITY_CONFLICT")))
    || (profile.identityReviewReasons?.includes(row.source_evidence?.reason) && row.review_kind === "POLICY_REVIEW" && row.operation_type === "MANUAL_REVIEW" && reasonList(row.reason_codes).includes("POLICY_REVIEW"));
  return profile.reviewType === "stock"
    ? row.review_kind === "COMMERCIAL_CHANGE" && row.operation_type === "UPDATE_STOCK" && reasonList(row.reason_codes).includes("STOCK_CHANGE")
    : reasonList(row.reason_codes).includes("SOURCE_MISSING")
      && ((row.review_kind === "IDENTITY_CONFLICT" && row.operation_type === "MANUAL_REVIEW_IDENTITY")
        || (row.review_kind === "SOURCE_FAILURE" && row.operation_type === "SOURCE_MISSING"));
}

function validateConfirmedPriceEvidence(profile, context, validated) {
  const { diagnostic, invariant, sameJson, sortedIds } = context;
  const prices = diagnostic.price_confirmation_scope;
  if (!prices) return;
  const confirmation = diagnostic.aggregate_confirmation;
  const hash = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
  invariant(prices.kind === "retailer-two-capture-price-confirmation-v3"
    && prices.policy_fingerprint === profile.confirmedPricePolicy.policy_fingerprint
    && confirmation?.result === "PASS" && hash(confirmation.first_mapped_fingerprint)
    && confirmation.first_mapped_fingerprint === confirmation.second_mapped_fingerprint
    && prices.first_mapped_fingerprint === confirmation.first_mapped_fingerprint
    && prices.second_mapped_fingerprint === confirmation.second_mapped_fingerprint,
  `${profile.retailer.name} ordinary price confirmation binding drifted`);
  const observed = prices.confirmed_observation_offer_ids;
  invariant(Array.isArray(observed) && observed.length > 0 && sortedIds(observed).length === observed.length
    && Array.isArray(prices.exclusions), `${profile.retailer.name} ordinary price scope drifted`);
  const changed = diagnostic.classifier_summary?.changed_rows
    || validated.executableRows?.filter(row => row.action !== "VERIFY_NO_CHANGE") || [];
  const priceIds = changed.filter(row => row.changed_fields.price).map(row => String(row.offer_id));
  sameJson(sortedIds(prices.executable_price_offer_ids), sortedIds(priceIds), `${profile.retailer.name} ordinary executable price scope drifted`);
  sameJson(sortedIds(prices.quarantined_offer_ids), validated.reviewIds, `${profile.retailer.name} ordinary review scope drifted`);
  invariant(observed.every(id => validated.executionIds.includes(id)
    ? changed.some(row => String(row.offer_id) === id && row.action === "UPDATE_PRICE" && row.changed_fields.stock === false && row.changed_fields.url === false)
    : prices.exclusions.some(row => row.offer_id === id && validated.reviewIds.includes(id) && hash(row.evidence_fingerprint))),
  `${profile.retailer.name} ordinary price observation escaped its partition`);
}

function profile(values) {
  const ordinary = confirmedPricePolicyFor(values.retailer);
  if (ordinary) {
    const sourceMissing = values.reviewType === "source-missing";
    values = { ...values, confirmedPricePolicy: ordinary,
      confirmationOnlyCommercialScope: values.reviewType === "stock" || values.stockOnlyCommercialChanges === true,
      reviewType: ["source-missing", "stock"].includes(values.reviewType) ? "mixed" : values.reviewType,
      classifierCoverage: "mixed-partition",
      manualReviewOnly: values.manualReviewOnly || sourceMissing,
      classifierReviewReasons: [...new Set([...(values.classifierReviewReasons || []), "MASS_PRICE", "MASS_CHANGE", "MASS_OOS"])],
      readOnlyReviewPolicies: Object.freeze({
        HARD_PRICE_ANOMALY: SOURCE_REVIEW_POLICIES.HARD_PRICE_ANOMALY,
        SHIPPING_POLICY_DRIFT: SOURCE_REVIEW_POLICIES.SHIPPING_POLICY_DRIFT,
        MASS_PRICE: SOURCE_REVIEW_POLICIES.MASS_PRICE, MASS_CHANGE: SOURCE_REVIEW_POLICIES.MASS_CHANGE,
        CANONICAL_IDENTITY_CONFLICT: SOURCE_REVIEW_POLICIES.CANONICAL_IDENTITY_CONFLICT,
        ...(sourceMissing ? { MASS_OOS: SOURCE_REVIEW_POLICIES.MASS_CHANGE } : {}),
        ...values.readOnlyReviewPolicies,
      }),
    };
  }
  const publicationMode = values.publicationMode || "AUTOMATIC";
  const validate = values.validate || validateStandard;
  if (!["AUTOMATIC", "OWNER_AUTHORIZED_ARTIFACT_ONLY"].includes(publicationMode)) throw new Error("Invalid publication mode");
  return Object.freeze({
    ...values,
    ...(values.reviewType === "mixed" ? {
      readOnlyReviewPolicies: Object.freeze({
        ...values.readOnlyReviewPolicies,
        CATALOGUE_POLICY_DEFERRED: SOURCE_REVIEW_POLICIES.CATALOGUE_POLICY_DEFERRED,
        SOURCE_RECORD_INVALID: SOURCE_REVIEW_POLICIES.SOURCE_RECORD_INVALID,
      }),
    } : {}),
    publicationMode,
    requireCompleteSourceValidation: publicationMode === "OWNER_AUTHORIZED_ARTIFACT_ONLY" || values.requireCompleteSourceValidation === true,
    postflightProfile: values.postflightProfile || values.retailer.slug,
    captureFiles: values.captureFiles || STANDARD_CAPTURE_FILES,
    sealedFiles: values.sealedFiles || STANDARD_SEALED_FILES,
    sourceFingerprint: values.sourceFingerprint || ((report) => report.source?.fingerprint),
    captureTimestamp: values.captureTimestamp || ((source) => source.diagnostic.timestamp),
    validateCapture: values.validateCapture || validateStandardCapture,
    validate: ordinary ? (profile, context) => {
      const result = validate(profile, context);
      validateConfirmedPriceEvidence(profile, context, result);
      return result;
    } : validate,
    validateChangedRows: values.validateChangedRows || validateStandardChangedRows,
    reviewCard(beforeState, changed, context) {
      return values.reviewCard && changed.evidence_reason !== "SOURCE_RECORD_INVALID"
        ? values.reviewCard(beforeState, changed, context)
        : reviewCard(this, beforeState, changed);
    },
    matchesActiveReview: values.matchesActiveReview || function activeReview(row) { return matchesActiveReview(this, row); },
  });
}

function validateCatalogueCapture(profile, { report, files, invariant }) {
  invariant(report.kind === "gym-high-guarded-existing-offer-refresh" && report.database_writes === 0, "Guarded catalogue capture is invalid");
  invariant(report.mode === "dry-run" && report.target === "production" && report.approved_mapping_count === profile.approvedMappingCount
    && report.executable_plan_count === report.executable_row_count && Number.isInteger(report.executable_plan_count)
    && report.executed_plan_count === 0 && report.blocked_row_count === 0, "Guarded catalogue shared publication contract is incomplete");
  require("../gym-high-full-catalogue-executor").validateInputs({report:files.report,artifact:files.artifact});
}
function validateCataloguePartition(profile, { report, baselineByOffer, invariant, sortedIds }) {
  const executionIds = sortedIds(report.execution_offer_ids || []);
  const reviewIds = sortedIds(report.review_rows.map(row => row.offer_id));
  invariant(executionIds.length === report.executable_row_count && executionIds.length + reviewIds.length === profile.approvedMappingCount
    && new Set([...executionIds,...reviewIds]).size === profile.approvedMappingCount
    && [...executionIds,...reviewIds].every(id => baselineByOffer.has(id)), "Guarded catalogue partition is incomplete");
  const { hasHardAbsolutePriceChange } = require("../gym-high-full-catalogue-executor");
  for (const row of report.review_rows.filter(row => row.reason === "HARD_PRICE_ANOMALY")) {
    const before = baselineByOffer.get(String(row.offer_id));
    const evidence = row.source_record_evidence;
    const observed = evidence?.observed_offer;
    invariant(String(row.retailer_product_id) === String(before.mapping_id) &&
      row.source_captured_at === report.source_captured_at && /^[0-9a-f]{64}$/.test(evidence?.source_row_fingerprint || "") &&
      /^\d+(?:\.\d{1,2})?$/.test(String(observed?.price)) && Number(observed.price) > 0 &&
      hasHardAbsolutePriceChange(before.price, observed.price) && observed.url === before.url &&
      before.in_stock === true && observed.in_stock === true &&
      before.shipping_cost != null && observed.shipping_cost != null &&
      Number(observed.shipping_cost) === Number(before.shipping_cost),
    `Guarded catalogue price review evidence is invalid for offer ${row.offer_id}`);
  }
  const changedRows = normalizeMissingRows(report,baselineByOffer,profile.retailer.name,invariant,
    ["SOURCE_IDENTITY_DRIFT","CANONICAL_IDENTITY_CONFLICT","HARD_PRICE_ANOMALY"],profile.readOnlyReviewPolicies);
  return { executionIds, reviewIds, changedRows };
}

const PROFILES = Object.freeze({
  "discount-supplements": profile({ key:"discount-supplements", retailer:Object.freeze({id:"4",name:"Discount Supplements",slug:"discount-supplements"}),
    approvedMappingCount:109, sourceDirectory:"discount-supplements-offer-refresh",artifactPrefix:"discount-supplements-offer-refresh-review-source",
    reconciliationFile:"discount-supplements-reconciliation-dry-run.json",contractName:"discount-supplements-automation-review-source-v1",
    workflow:".github/workflows/creatine-offer-refresh.yml",workflowName:"Discount Supplements Offer Refresh",reviewType:"mixed",
    classifierCoverage:"mixed-partition",classifierReviewReasons:Object.freeze(["MASS_OOS", "MASS_PRICE", "MASS_CHANGE"]),readOnlyReviewPolicies:SOURCE_REVIEW_POLICIES }),
  "gym-high": profile({ key:"gym-high",retailer:Object.freeze({id:"1",name:"GYM HIGH",slug:"gym-high"}),approvedMappingCount:66,
    sourceDirectory:"gym-high-reviewed-catalogue",artifactPrefix:"gym-high-full-catalogue-review-source",reconciliationFile:"gym-high-reconciliation-dry-run.json",
    contractName:"gym-high-automation-review-source-v1",workflow:".github/workflows/gym-high-full-catalogue-apply.yml",workflowName:"GYM HIGH reviewed full catalogue apply",
    reviewType:"mixed",readOnlyReviewPolicies:SOURCE_REVIEW_POLICIES,
    captureFiles:{report:"refresh-report.json",artifact:"refresh-artifact.json",artifactSha:"refresh-artifact.json.sha256",baseline:"production-db-baseline.json"},
    sealedFiles:{report:"automation-review-classification.json",artifact:"automation-review-executable-artifact.json",artifactSha:"automation-review-executable-artifact.json.sha256",baseline:"automation-review-db-baseline.json"},
    sourceFingerprint:report=>report.source_identity_fingerprint,captureTimestamp:source=>source.report.source_captured_at,
    validateCapture:validateCatalogueCapture,validate:validateCataloguePartition }),
  "holland-barrett": profile({ key: "holland-barrett", retailer: Object.freeze({ id: String(sourceProfile.retailer_id), name: sourceProfile.retailer_name, slug: sourceProfile.retailer_slug }), approvedMappingCount: sourceProfile.approved_mapping_count,
    sourceDirectory: sourceProfile.output_directory, artifactPrefix: sourceProfile.output_directory, reconciliationFile: "holland-barrett-reconciliation-dry-run.json", contractName: "holland-barrett-automation-review-source-v1",
    workflow: ".github/workflows/fit-house-offer-refresh.yml", workflowName: "Shared Retailer Offer Refresh", reviewType: "mixed", classifierCoverage: "mixed-partition",
    classifierReviewReasons: Object.freeze(["MASS_OOS", "MASS_PRICE", "MASS_CHANGE"]), readOnlyReviewPolicies: SOURCE_REVIEW_POLICIES, publicationEnabled: sourceProfile.preparation_only !== true }),
  "fit-house": profile({ key: "fit-house", retailer: Object.freeze({ id: "9", name: "Fit House", slug: "fit-house" }), approvedMappingCount: 284, sourceDirectory: "fit-house-offer-refresh", artifactPrefix: "fit-house-offer-refresh", reconciliationFile: "fit-house-reconciliation-dry-run.json", contractName: "fit-house-automation-review-source-v1", workflow: ".github/workflows/fit-house-offer-refresh.yml", workflowName: "Shared Retailer Offer Refresh", reviewType: "mixed", stockOnlyCommercialChanges: true, identityReviewReasons: stockIdentity.IDENTITY_REASONS, reviewCard: stockIdentity.reviewCard, classifierCoverage: "mixed-partition", classifierReviewReasons: Object.freeze(["MASS_OOS", "OWNER_DEFERRED_STOCK_REVIEW", ...stockIdentity.IDENTITY_REASONS]) }),
  "precision-performance-labs": profile({
    key: pplabsProfile.retailer_slug,
    retailer: Object.freeze({ id: String(pplabsProfile.retailer_id), name: pplabsProfile.retailer_name, slug: pplabsProfile.retailer_slug }),
    approvedMappingCount: pplabsProfile.approved_mapping_count,
    sourceDirectory: pplabsProfile.output_directory,
    artifactPrefix: `${pplabsProfile.retailer_slug}-offer-refresh`,
    reconciliationFile: "pplabs-reconciliation-dry-run.json",
    contractName: "pplabs-automation-review-source-v1",
    workflow: ".github/workflows/fit-house-offer-refresh.yml",
    workflowName: "Shared Retailer Offer Refresh",
    reviewType: "mixed",
    classifierCoverage: "mixed-partition",
    classifierReviewReasons: Object.freeze(["MASS_OOS", "MASS_PRICE", "MASS_CHANGE"]),
    readOnlyReviewPolicies: Object.freeze({ ...SOURCE_REVIEW_POLICIES, MASS_OOS: SOURCE_REVIEW_POLICIES.MASS_CHANGE }),
    aggregateGuardPolicy: pplabsProfile.guardrails,
    guardScopeName: pplabsProfile.guard_scope_name,
    approvedManifestSha256: pplabsProfile.manifest_sha256,
    manualReviewOnly: true,
    requireCompleteSourceValidation: true,
    requireBoundPublicationAuthority: true,
    automaticPublicationEvents: Object.freeze(["schedule"]),
    publicationEnabled: process.env[pplabsProfile.scheduled_execution.gate] === "true"
      && process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_EVENT_NAME === "schedule",
  }),
  "gladiator-nutrition": profile({ key: "gladiator-nutrition", retailer: Object.freeze({ id: "15", name: "Gladiator Nutrition", slug: "gladiator-nutrition" }), approvedMappingCount: 603, sourceDirectory: "gladiator-nutrition-offer-refresh", artifactPrefix: "gladiator-nutrition-offer-refresh", reconciliationFile: "gladiator-nutrition-reconciliation-dry-run.json", contractName: "gladiator-nutrition-automation-review-source-v1", workflow: ".github/workflows/fit-house-offer-refresh.yml", workflowName: "Shared Retailer Offer Refresh", reviewType: "mixed", classifierCoverage: "mixed-partition",
    classifierReviewReasons: Object.freeze(["MASS_OOS", "MASS_PRICE", "MASS_CHANGE"]),
    readOnlyReviewPolicies: Object.freeze({ MASS_PRICE: SOURCE_REVIEW_POLICIES.MASS_PRICE, MASS_CHANGE: SOURCE_REVIEW_POLICIES.MASS_CHANGE,
      SHIPPING_POLICY_DRIFT: SOURCE_REVIEW_POLICIES.SHIPPING_POLICY_DRIFT,
      HARD_PRICE_ANOMALY: SOURCE_REVIEW_POLICIES.HARD_PRICE_ANOMALY, CANONICAL_IDENTITY_CONFLICT: SOURCE_REVIEW_POLICIES.CANONICAL_IDENTITY_CONFLICT }) }),
  "10-reps": profile({ key: "10-reps", retailer: Object.freeze({ id: "14", name: "10 Reps", slug: "10-reps" }), publicationMode: "OWNER_AUTHORIZED_ARTIFACT_ONLY", approvedMappingCount: 950, sourceDirectory: "10reps-offer-refresh", artifactPrefix: "10reps-offer-refresh", reconciliationFile: "10reps-reconciliation-dry-run.json", contractName: "10-reps-automation-review-source-v1", workflow: ".github/workflows/fit-house-offer-refresh.yml", workflowName: "Shared Retailer Offer Refresh", reviewType: "mixed", classifierCoverage: "mixed-partition", classifierReviewReasons: Object.freeze(["MASS_OOS"]), readOnlyReviewPolicies: Object.freeze({ CANONICAL_IDENTITY_CONFLICT: SOURCE_REVIEW_POLICIES.CANONICAL_IDENTITY_CONFLICT }) }),
  "whey-okay": profile({ key: "whey-okay", retailer: Object.freeze({ id: "3", name: "Whey Okay", slug: "whey-okay" }), approvedMappingCount: 589, sourceDirectory: "whey-okay-offer-refresh", artifactPrefix: "whey-okay-offer-refresh", reconciliationFile: "whey-okay-reconciliation-dry-run.json", contractName: "whey-okay-automation-review-source-v1", workflow: ".github/workflows/whey-okay-offer-refresh.yml", workflowName: "Whey Okay Offer Refresh", reviewType: "source-missing", captureFiles: WHEY_CAPTURE_FILES, sealedFiles: WHEY_SEALED_FILES, sourceFingerprint: (report) => report.source?.semantic_fingerprint, validate: validateWhey }),
  "jons-supplements": profile({ key: "jons-supplements", retailer: Object.freeze({ id: "10", name: "Jon's Supplements", slug: "jon-s-supplements" }), postflightProfile: "jons-supplements", approvedMappingCount: 506, sourceDirectory: "jons-offer-refresh", artifactPrefix: "jons-offer-refresh", reconciliationFile: "jons-reconciliation-dry-run.json", contractName: "jons-automation-review-source-v1", workflow: ".github/workflows/jons-offer-refresh.yml", workflowName: "Jon's Offer Refresh", reviewType: "source-missing", validateCapture: validateJonsCapture, validate: validateJons }),
  // v3 needs a separate exact owner release; the 28 November v2 authority was SOURCE_MISSING-only.
  "simply-supplements": profile({ key: "simply-supplements", retailer: Object.freeze({ id: String(simplySourceProfile.retailer_id), name: simplySourceProfile.retailer_name, slug: simplySourceProfile.retailer_slug }), publicationMode: "AUTOMATIC", requireCompleteSourceValidation: true, requireBoundPublicationAuthority: true, automaticPublicationEvents: Object.freeze(["schedule"]), approvedMappingCount: simplySourceProfile.approved_mapping_count, approvedManifestSha256: simplySourceProfile.manifest_sha256, sourceDirectory: simplySourceProfile.output_directory, artifactPrefix: simplySourceProfile.output_directory, reconciliationFile: "simply-supplements-reconciliation-dry-run.json", contractName: "simply-supplements-automation-review-source-v3", workflow: ".github/workflows/simply-supplements-offer-refresh.yml", workflowName: "Simply Supplements Offer Refresh", reviewType: "mixed", manualReviewOnly: true,
    classifierCoverage: "mixed-partition", classifierReviewReasons: Object.freeze(["MASS_PRICE", "MASS_CHANGE"]), aggregateGuardPolicy: Object.freeze({ ...simplySourceProfile.guardrails }), guardScopeName: simplySourceProfile.guard_scope_name,
    readOnlyReviewPolicies: Object.freeze({ MASS_PRICE: SOURCE_REVIEW_POLICIES.MASS_PRICE, MASS_CHANGE: SOURCE_REVIEW_POLICIES.MASS_CHANGE, CANONICAL_IDENTITY_CONFLICT: SOURCE_REVIEW_POLICIES.CANONICAL_IDENTITY_CONFLICT }) }),
  "six-pack-supplements": profile({ key: "six-pack-supplements", retailer: Object.freeze({ id: "11", name: "6 Pack Supplements", slug: "6-pack-supplements" }), postflightProfile: "six-pack-supplements", approvedMappingCount: 504, sourceDirectory: "six-pack-offer-refresh", artifactPrefix: "six-pack-offer-refresh", reconciliationFile: "six-pack-reconciliation-dry-run.json", contractName: "six-pack-automation-review-source-v1", workflow: ".github/workflows/six-pack-offer-refresh.yml", workflowName: "6 Pack Supplements Offer Refresh", reviewType: "mixed-policy", captureFiles: SIX_PACK_CAPTURE_FILES, sealedFiles: SIX_PACK_SEALED_FILES, sourceFingerprint: (report) => report.source_snapshot_fingerprint, captureTimestamp: (source) => source.report.source_captured_at, validateCapture: validateSixPackCapture, validate: validateSixPack, validateChangedRows: validateSixPackChangedRows, reviewCard: sixPackReviewCard, matchesActiveReview: sixPackMatchesActiveReview }),
});

function profileFor(value = "fit-house", invariant = (condition, message) => { if (!condition) throw new Error(message); }) {
  const selected = PROFILES[value];
  invariant(selected, `Unknown retailer review profile ${value}`);
  return selected;
}

function profileForRetailerId(value) {
  return Object.values(PROFILES).find(profile => profile.retailer.id === String(value)) || null;
}

module.exports = { PROFILES, SOURCE_REVIEW_POLICIES, profileFor, profileForRetailerId };
