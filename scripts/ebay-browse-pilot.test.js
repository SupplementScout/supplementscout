// These immutable refresh/artifact fixtures describe the historical v1 scope.
const legacyMembershipPath = require.resolve("../config/retailers/ebay-approved-membership.json");
require.cache[legacyMembershipPath] = { id: legacyMembershipPath, filename: legacyMembershipPath, loaded: true, exports: require("./fixtures/ebay-membership-v1.json") };
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { parse } = require("csv-parse/sync");
const { DEFAULT_POLICY, assertConfig, browseIdentity, buildReport, evaluateIdentity, evaluateItem, getApplicationToken, resetTokenCache, sellerMatchesCurrentSource } = require("./lib/ebay-browse-pilot");
const { buildDiscoveryRows, buildItemRefreshInput, buildTitleLeadInput, currentOfferEvidence, parseArgs, parseQuarantinedGtins, readExactItem, sealInput } = require("./ebay-browse-pilot");
const { hash } = require("./lib/retailer-snapshot/fingerprints");
const { loadDryRunArtifact, writeDryRunArtifact } = require("./import-products");
const { CONFIRMATION: REFRESH_CONFIRMATION, SCOPES: REFRESH_SCOPES, SCOPE: REFRESH_SCOPE, actionForPlan: refreshActionForPlan, assertExecutionContext, buildSource: buildRefreshSource, classifyContinuity, initialImporterPlanTargetsExactScope, mappingUpdateIsSerializedNoop, parseArgs: parseRefreshArgs, partitionSourceFailures, rowFromEvaluation, run: runRefresh, validatePlan: validateRefreshPlan, validatePreparedArtifact } = require("./ebay-offer-refresh");
const { approvalConfirmation, approvedFromEnv, bindSemanticEvidence, buildSemanticPlanRows, buildSemanticSourceRows, canonicalHash, fileSha256, loadAndVerifyContract, stableAffiliateUrl, verifyDatabaseBaseline, verifyFreshReport, writeDryRunContract } = require("./lib/ebay-artifact-bound-contract");
const { assertApplyResult: assertEbayReviewApplyResult, assertCombinedPriceStockReviewExecution, assertCommercialEvidence, assertDatabaseBeforeState: assertEbayDatabaseBeforeState, assertHardPriceReviewExecution, assertIdempotencyPrepared: assertEbayReviewIdempotency, assertPostflightResult: assertEbayReviewPostflight, expectedDeltas: expectedEbayReviewDeltas, loadControlState: loadEbayControlState } = require("./automation-review-ebay-worker");
const { downloadAndVerify, writeBaselineDiagnostic } = require("./ebay-artifact-bound-verifier");
const { CONFIRMATION: CANARY_CONFIRMATION, EXPECTED_SCOPE: CANARY_SCOPE, LIVE_EXPECTATIONS: CANARY_LIVE, parseArgs: parseCanaryArgs, validateLiveSources, validateRollout, withEbayPlanExecutor } = require("./ebay-offer-canary-executor");
const { CONFIRMATION: BATCH_H_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_H_IDENTITIES, parseArgs: parseBatchHArgs, validateRollout: validateBatchHRollout } = require("./ebay-offer-batch-h-executor");
const { EXPECTED_IDENTITIES: BATCH_H_RECOVERY_IDENTITIES, validateRollout: validateBatchHRecovery } = require("./ebay-offer-batch-h-recovery-executor");
const { CONFIRMATION: BATCH_I_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_I_IDENTITIES, parseArgs: parseBatchIArgs, validateRollout: validateBatchIRollout } = require("./ebay-offer-batch-i-executor");
const { CONFIRMATION: BATCH_J_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_J_IDENTITIES, parseArgs: parseBatchJArgs, validateLiveSources: validateBatchJLiveSources, validateRollout: validateBatchJRollout } = require("./ebay-offer-batch-j-executor");
const { CONFIRMATION: BATCH_K_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_K_IDENTITIES, parseArgs: parseBatchKArgs, validateLiveSources: validateBatchKLiveSources, validateRollout: validateBatchKRollout } = require("./ebay-offer-batch-k-executor");
const { EXPECTED_IDENTITIES: BATCH_K_RECOVERY_IDENTITIES, parseArgs: parseBatchKRecoveryArgs, validateRollout: validateBatchKRecoveryRollout } = require("./ebay-offer-batch-k-recovery-executor");
const { CONFIRMATION: BATCH_L_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_L_IDENTITIES, parseArgs: parseBatchLArgs, validateLiveSources: validateBatchLLiveSources, validateRollout: validateBatchLRollout } = require("./ebay-offer-batch-l-executor");
const { CONFIRMATION: BATCH_M_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_M_IDENTITIES, parseArgs: parseBatchMArgs, validateLiveSources: validateBatchMLiveSources, validateRollout: validateBatchMRollout } = require("./ebay-offer-batch-m-executor");
const { CONFIRMATION: BATCH_N_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_N_IDENTITIES, parseArgs: parseBatchNArgs, validateLiveSources: validateBatchNLiveSources, validateRollout: validateBatchNRollout } = require("./ebay-offer-batch-n-executor");
const { CONFIRMATION: BATCH_O_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_O_IDENTITIES, parseArgs: parseBatchOArgs, validateLiveSources: validateBatchOLiveSources, validateRollout: validateBatchORollout } = require("./ebay-offer-batch-o-executor");
const { CONFIRMATION: BATCH_P_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_P_IDENTITIES, parseArgs: parseBatchPArgs, validateLiveSources: validateBatchPLiveSources, validateRollout: validateBatchPRollout } = require("./ebay-offer-batch-p-executor");
const { CONFIRMATION: BATCH_Q_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_Q_IDENTITIES, parseArgs: parseBatchQArgs, validateLiveSources: validateBatchQLiveSources, validateRollout: validateBatchQRollout } = require("./ebay-offer-batch-q-executor");
const { CONFIRMATION: BATCH_R_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_R_IDENTITIES, parseArgs: parseBatchRArgs, validateLiveSources: validateBatchRLiveSources, validateRollout: validateBatchRRollout } = require("./ebay-offer-batch-r-executor");
const { CONFIRMATION: BATCH_S_CONFIRMATION, EXPECTED_IDENTITIES: BATCH_S_IDENTITIES, parseArgs: parseBatchSArgs, validateLiveSources: validateBatchSLiveSources, validateRollout: validateBatchSRollout } = require("./ebay-offer-batch-s-executor");

const identity = {
  product_id: "11", variant_id: "1002", brand: "USN", product_name: "USN Blue Lab Whey 2kg",
  variant: "Caramel Chocolate / 2kg", flavour_label: "Caramel Chocolate", size_value: 2, size_unit: "kg",
  pack_count: 1, unit_count: null, unit_type: null, net_weight_g: 2000, product_format: "powder",
  gtin: "6009544910770", category: "Whey Protein", current_retailer_count: 1, current_best_delivered_price: 35,
};

function item(overrides = {}) {
  return {
    itemId: "v1|123|0", legacyItemId: "123", title: "USN Blue Lab Whey Caramel Chocolate 2kg Powder",
    listingMarketplaceId: "EBAY_GB", condition: "New", conditionId: "1000", buyingOptions: ["FIXED_PRICE"],
    gtin: identity.gtin, brand: "USN", price: { value: "29.00", currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: "3.00", currency: "GBP" } }],
    seller: { username: "trusted-seller", sellerAccountType: "BUSINESS", feedbackPercentage: "99.8", feedbackScore: 5000 },
    localizedAspects: [{ name: "Flavour", value: "Caramel Chocolate" }, { name: "Size", value: "2 kg" }, { name: "Formulation", value: "Powder" }],
    itemWebUrl: "https://www.ebay.co.uk/itm/123", itemAffiliateWebUrl: "https://www.ebay.co.uk/itm/123?campid=redacted",
    ...overrides,
  };
}

test("an exact new fixed-price GB listing with complete shipping is AUTO_ELIGIBLE", () => {
  const result = evaluateItem(identity, item());
  assert.equal(result.decision, "AUTO_ELIGIBLE");
  assert.deepEqual(result.delivered_price, { value: 32, currency: "GBP" });
  assert.equal(result.match_tier, "A");
  assert.equal(result.affiliate_ready, false);
  assert.equal(evaluateItem(identity, item(), { ...DEFAULT_POLICY, affiliate_campaign_configured: true }).affiliate_ready, true);
});

test("hard listing and identity conflicts are rejected", () => {
  const fixtures = [
    [item({ buyingOptions: ["AUCTION"] }), "NOT_FIXED_PRICE"],
    [item({ condition: "Used", conditionId: "3000" }), "CONDITION_NOT_NEW"],
    [item({ gtin: "6009544910718" }), "GTIN_MISMATCH"],
    [item({ brand: "Other", localizedAspects: item().localizedAspects }), "BRAND_MISMATCH"],
    [item({ title: "USN sample sachet", localizedAspects: [] }), "TITLE_HARD_BLOCKER"],
    [item({ localizedAspects: [{ name: "Flavour", value: "Vanilla" }, { name: "Size", value: "2 kg" }, { name: "Formulation", value: "Powder" }] }), "FLAVOUR_MISMATCH"],
    [item({ localizedAspects: [{ name: "Flavour", value: "Caramel Chocolate" }, { name: "Size", value: "500 g" }, { name: "Formulation", value: "Powder" }] }), "SIZE_MISMATCH"],
  ];
  for (const [fixture, code] of fixtures) {
    const result = evaluateItem(identity, fixture);
    assert.equal(result.decision, "REJECT", code);
    assert.ok(result.blockers.includes(code), code);
  }
});

test("unknown shipping and proposed seller threshold fail closed to REVIEW", () => {
  const unknownShipping = evaluateItem(identity, item({ shippingOptions: [] }));
  assert.equal(unknownShipping.decision, "REVIEW");
  assert.equal(unknownShipping.delivered_price, null);
  assert.ok(unknownShipping.review_reasons.includes("UK_SHIPPING_UNKNOWN"));
  const lowSeller = evaluateItem(identity, item({ seller: { username: "new", feedbackPercentage: 97, feedbackScore: 10 } }));
  assert.equal(lowSeller.decision, "REVIEW");
  assert.ok(lowSeller.review_reasons.includes("SELLER_FEEDBACK_BELOW_PROPOSED_THRESHOLD"));
  assert.ok(lowSeller.review_reasons.includes("SELLER_SCORE_BELOW_PROPOSED_THRESHOLD"));
  assert.equal(lowSeller.match_tier, "B");
});

test("seller account type is a fail-closed business requirement", () => {
  const individual = evaluateItem(identity, item({ seller: { username: "private-seller", sellerAccountType: "INDIVIDUAL", feedbackPercentage: 100, feedbackScore: 5000 } }));
  assert.equal(individual.decision, "REJECT");
  assert.ok(individual.blockers.includes("SELLER_ACCOUNT_NOT_BUSINESS"));

  const unknown = evaluateItem(identity, item({ seller: { username: "seller", feedbackPercentage: 100, feedbackScore: 5000 } }));
  assert.equal(unknown.decision, "REVIEW");
  assert.ok(unknown.review_reasons.includes("SELLER_ACCOUNT_TYPE_UNPROVEN"));
});

test("an explicitly out-of-stock listing is isolated instead of refreshed as available", () => {
  const unavailable = evaluateItem(identity, item({
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "OUT_OF_STOCK", estimatedSoldQuantity: 20, estimatedRemainingQuantity: 0 }],
  }));
  assert.equal(unavailable.decision, "REJECT");
  assert.ok(unavailable.blockers.includes("LISTING_OUT_OF_STOCK"));
  assert.equal(unavailable.listing_stability.availability_status, "OUT_OF_STOCK");
  assert.equal(unavailable.listing_stability.estimated_remaining_quantity, 0);
});

test("an eBay seller matching the current retailer is not independent coverage", () => {
  const sameRetailer = { ...identity, source_locations: ["https://www.simplysupplements.co.uk/products/example"] };
  const result = evaluateItem(sameRetailer, item({ seller: { username: "simplyssupplements", feedbackPercentage: 99.8, feedbackScore: 50000 } }));
  assert.equal(result.decision, "REJECT");
  assert.ok(result.blockers.includes("SELLER_NOT_INDEPENDENT"));
  assert.equal(sellerMatchesCurrentSource(sameRetailer, "unrelated-seller"), false);
});

test("unit-count mismatch and bundles are rejected", () => {
  const counted = { ...identity, unit_count: 120, unit_type: "capsule", size_value: null, size_unit: null };
  const mismatch = evaluateItem(counted, item({ title: "USN capsules 60 capsules", localizedAspects: [{ name: "Count", value: "60" }] }));
  assert.equal(mismatch.decision, "REJECT");
  assert.ok(mismatch.blockers.includes("UNIT_COUNT_MISMATCH"));
  const bundle = evaluateItem(identity, item({ title: "USN Blue Lab Whey Caramel Chocolate 2kg bundle" }));
  assert.equal(bundle.decision, "REJECT");
  assert.ok(bundle.blockers.includes("TITLE_HARD_BLOCKER"));
});

test("identity selection prioritizes qualification over a cheaper rejected listing and selects one", () => {
  const result = evaluateIdentity(identity, [item(), item({ itemId: "cheap", gtin: "6009544910718", price: { value: "1", currency: "GBP" } })]);
  assert.equal(result.selected_offer.item_id, "v1|123|0");
  assert.equal(result.decision, "AUTO_ELIGIBLE");
  assert.equal(result.ebay_would_be_second_retailer, true);
  assert.equal(result.ebay_is_lower_delivered_price, true);
  assert.equal(result.rejected_candidates.length, 1);
  assert.equal(result.candidate_evidence.length, 2);
});

test("identity selection prefers an established high-volume business listing before price", () => {
  const olderStable = item({
    itemId: "stable",
    price: { value: "31", currency: "GBP" },
    itemCreationDate: "2024-01-01T00:00:00.000Z",
    topRatedBuyingExperience: true,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK", estimatedSoldQuantity: 250, estimatedRemainingQuantity: 40 }],
  });
  const cheaperOneOff = item({
    itemId: "cheap",
    price: { value: "25", currency: "GBP" },
    itemCreationDate: "2026-09-01T00:00:00.000Z",
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK", estimatedSoldQuantity: 1, estimatedRemainingQuantity: 1 }],
  });
  const result = evaluateIdentity(identity, [cheaperOneOff, olderStable]);
  assert.equal(result.selected_offer.item_id, "stable");
  assert.equal(result.selected_offer.listing_stability.estimated_sold_quantity, 250);
});

test("ePID is not mistaken for a returned GTIN and marketplace ID is mandatory", () => {
  const noGtin = evaluateItem(identity, item({ gtin: undefined, epid: identity.gtin }));
  assert.equal(noGtin.decision, "REVIEW");
  assert.equal(noGtin.returned_gtin, null);
  const noMarketplace = evaluateItem(identity, item({ listingMarketplaceId: undefined, itemLocation: { country: "GB" } }));
  assert.equal(noMarketplace.decision, "REJECT");
  assert.ok(noMarketplace.blockers.includes("MARKETPLACE_MISMATCH"));
});

test("not found is explicit and report preserves zero-write KPI", () => {
  const missing = evaluateIdentity(identity, []);
  assert.equal(missing.decision, "NOT_FOUND");
  const input = { artifact_fingerprint: "input", rows: [identity] };
  const report = buildReport(input, [missing], DEFAULT_POLICY, { captured_at: "2026-08-13T12:00:00.000Z" });
  assert.equal(report.summary.NOT_FOUND, 1);
  assert.equal(report.summary.database_writes, 0);
  assert.match(report.artifact_fingerprint, /^[a-f0-9]{64}$/);
});

test("input fingerprint is stable across capture time and preview refresh", () => {
  const first = sealInput([identity], "2026-08-13T12:00:00.000Z", "preview-one");
  const second = sealInput([identity], "2026-08-14T12:00:00.000Z", "preview-two");
  assert.equal(first.artifact_fingerprint, second.artifact_fingerprint);
  assert.notEqual(first.captured_at, second.captured_at);
  assert.notEqual(first.source_preview_fingerprint, second.source_preview_fingerprint);
  assert.notEqual(sealInput([{ ...identity, gtin: "6009544910718" }], first.captured_at, "preview-one").artifact_fingerprint, first.artifact_fingerprint);
});

test("current retailer evidence never treats unknown shipping as free", () => {
  const mappings = [{ id: "1", product_id: "11", product_variant_id: "1002" }, { id: "2", product_id: "11", product_variant_id: "1002" }];
  const evidence = currentOfferEvidence(identity, mappings, [
    { retailer_product_id: "1", retailer_id: "1", price: 10, shipping_cost: null, in_stock: true },
    { retailer_product_id: "2", retailer_id: "2", price: 12, shipping_cost: 2, in_stock: true },
  ]);
  assert.deepEqual(evidence, { current_retailer_count: 2, current_best_delivered_price: 14 });
});

test("product-level GTIN identity includes its product-level mapping without broadening variant identity", () => {
  const productIdentity = { ...identity, destination_field: "products.gtin" };
  const evidence = currentOfferEvidence(productIdentity, [{ id: "1", product_id: "11", product_variant_id: null }], [
    { retailer_product_id: "1", retailer_id: "1", price: 10, shipping_cost: 0, in_stock: true },
  ]);
  assert.deepEqual(evidence, { current_retailer_count: 1, current_best_delivered_price: 10 });
});

test("configuration is explicit and fixed to EBAY_GB", () => {
  assert.throws(() => assertConfig({}), /EBAY_CLIENT_ID, EBAY_CLIENT_SECRET, EBAY_UK_DELIVERY_POSTCODE/);
  assert.throws(() => assertConfig({ EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A1AA", EBAY_MARKETPLACE_ID: "EBAY_US" }), /must be EBAY_GB/);
  const config = assertConfig({ EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA" });
  assert.equal(config.marketplace_id, "EBAY_GB");
  assert.equal(config.campaign_id, null);
});

test("OAuth uses client credentials, caches only in memory and redacts failures", async () => {
  resetTokenCache();
  let calls = 0;
  const mockFetch = async (_url, options) => {
    calls += 1;
    assert.match(options.headers.Authorization, /^Basic /);
    assert.equal(String(options.body), "grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope");
    return { ok: true, json: async () => ({ access_token: "private-token", expires_in: 7200 }) };
  };
  const config = { client_id: "client", client_secret: "secret" };
  assert.equal(await getApplicationToken(config, mockFetch, 0), "private-token");
  assert.equal(await getApplicationToken(config, mockFetch, 1), "private-token");
  assert.equal(calls, 1);
  resetTokenCache();
  await assert.rejects(() => getApplicationToken(config, async () => ({ ok: false, status: 401 }), 0), (error) => {
    assert.doesNotMatch(error.message, /secret|private-token/);
    return true;
  });
});

test("mock Browse request has exact read-only filters, follows safe detail URL and no write method", async () => {
  resetTokenCache();
  const requests = [];
  const mockFetch = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    if (String(url).includes("item_summary/search")) return { ok: true, json: async () => ({ itemSummaries: [{ itemHref: "https://api.ebay.com/buy/browse/v1/item/v1%7C123%7C0" }] }) };
    return { ok: true, json: async () => item() };
  };
  const rows = await browseIdentity(identity, { client_id: "id", client_secret: "secret", marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: null }, mockFetch);
  assert.equal(rows.length, 1);
  const search = requests.find((request) => request.url.includes("item_summary/search"));
  assert.match(search.url, /gtin=6009544910770/);
  assert.match(decodeURIComponent(search.url), /buyingOptions:\{FIXED_PRICE\},conditions:\{NEW\},deliveryCountry:GB/);
  assert.match(decodeURIComponent(search.url), /sellerAccountTypes:\{BUSINESS\}/);
  assert.equal(search.options.headers["X-EBAY-C-MARKETPLACE-ID"], "EBAY_GB");
  assert.match(search.options.headers["X-EBAY-C-ENDUSERCTX"], /contextualLocation=/);
  assert.ok(requests.slice(1).every((request) => !request.options.method || request.options.method === "GET"));
});

test("eBay source reads retry one transient response and expose bounded evidence", async () => {
  resetTokenCache();
  let calls = 0;
  let searchCalls = 0;
  const mockFetch = async (url) => {
    calls += 1;
    if (String(url).includes("oauth2/token")) {
      return { ok: true, status: 200, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    }
    searchCalls += 1;
    if (searchCalls === 1) return { ok: false, status: 503 };
    return { ok: true, status: 200, json: async () => ({ itemSummaries: [] }) };
  };
  const rows = await browseIdentity(
    identity,
    { client_id: "id", client_secret: "secret", marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: null },
    mockFetch,
    { maximumAttempts: 2, retryBaseDelayMs: 0 }
  );

  assert.equal(calls, 3);
  assert.deepEqual(rows.source_retry, {
    request_count: 2,
    retry_count: 1,
    maximum_attempts_used: 2,
  });
  resetTokenCache();
});

test("scaled discovery caps exact-GTIN result and detail reads", async () => {
  resetTokenCache();
  const requests = [];
  const mockFetch = async (url) => {
    requests.push(String(url));
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    if (String(url).includes("item_summary/search")) return { ok: true, json: async () => ({ itemSummaries: Array.from({ length: 5 }, (_, index) => ({ itemHref: `https://api.ebay.com/buy/browse/v1/item/${index}` })) }) };
    return { ok: true, json: async () => item() };
  };
  const rows = await browseIdentity(identity, { client_id: "id", client_secret: "secret", marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: null }, mockFetch, { limit: 5, maxDetails: 2 });
  assert.equal(rows.length, 2);
  assert.match(requests.find((url) => url.includes("item_summary/search")), /limit=5/);
  assert.equal(requests.filter((url) => url.includes("\/buy\/browse\/v1\/item\/") && !url.includes("item_summary")).length, 2);
});

test("title-lead search remains GET-only and does not pretend to be exact-GTIN search", async () => {
  resetTokenCache();
  const requests = [];
  const mockFetch = async (url) => {
    requests.push(String(url));
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    return { ok: true, json: async () => ({ itemSummaries: [] }) };
  };
  await browseIdentity(identity, { client_id: "id", client_secret: "secret", marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: null }, mockFetch, { limit: 5, maxDetails: 5, searchMode: "title" });
  const search = requests.find((url) => url.includes("item_summary/search"));
  assert.match(search, /[?&]q=/);
  assert.doesNotMatch(search, /[?&]gtin=/);
});

test("official-store search is bounded to the exact business seller username", async () => {
  resetTokenCache();
  const requests = [];
  const mockFetch = async (url) => {
    requests.push(String(url));
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    return { ok: true, json: async () => ({ itemSummaries: [] }) };
  };
  await browseIdentity(identity, { client_id: "id", client_secret: "secret", marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: null }, mockFetch, { limit: 5, maxDetails: 5, searchMode: "title", sellers: ["appliednutritionplc"] });
  const search = new URL(requests.find((url) => url.includes("item_summary/search")));
  assert.match(search.searchParams.get("filter"), /sellerAccountTypes:\{BUSINESS\}/);
  assert.match(search.searchParams.get("filter"), /sellers:\{appliednutritionplc\}/);
  assert.rejects(() => browseIdentity(identity, { client_id: "id", client_secret: "secret", marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: null }, mockFetch, { searchMode: "title", sellers: ["unsafe|seller"] }), /safe eBay usernames/);
  resetTokenCache();
});

test("eBay refresh is frozen to the exact 237 approved existing offers", () => {
  assert.deepEqual(parseRefreshArgs(["--target=production", "--mode=dry-run"]), { target: "production", mode: "dry-run" });
  assert.deepEqual(parseRefreshArgs(["--target=production", "--mode=execute-apply"]), { target: "production", mode: "execute-apply" });
  assert.throws(() => parseRefreshArgs(["--target=staging", "--mode=execute-apply"]), /production/);
  const approval = { GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/main", GITHUB_EVENT_NAME: "workflow_dispatch", EBAY_APPROVED_DRY_RUN_ID: "1", EBAY_APPROVED_ARTIFACT_ID: "2", EBAY_APPROVED_COMMIT_SHA: "a".repeat(40), EBAY_APPROVED_FULL_CAPTURE_FINGERPRINT: "b".repeat(64), EBAY_APPROVED_EXECUTABLE_SOURCE_FINGERPRINT: "f".repeat(64), EBAY_APPROVED_REVIEW_SCOPE_FINGERPRINT: "9".repeat(64), EBAY_APPROVED_PLAN_FINGERPRINT: "c".repeat(64), EBAY_APPROVED_MANIFEST_SHA256: "d".repeat(64), EBAY_APPROVED_REPORT_SHA256: "e".repeat(64), EBAY_REFRESH_OWNER_CONFIRMATION: approvalConfirmation("c".repeat(64), "d".repeat(64)) };
  assert.throws(() => assertExecutionContext("execute-apply", { ...approval, EBAY_REFRESH_OWNER_CONFIRMATION: "wrong" }), /owner confirmation/);
  assert.doesNotThrow(() => assertExecutionContext("execute-apply", approval));
  assert.equal(REFRESH_CONFIRMATION, "OWNER_APPROVED_EBAY_REFRESH");
  assert.equal(REFRESH_SCOPE.offer_id, "2558");
  assert.equal(REFRESH_SCOPE.retailer_product_id, "2743");
  assert.equal(REFRESH_SCOPE.external_variant_id, "v1|204137434720|0");
  assert.equal(REFRESH_SCOPES.length, 237);
  assert.deepEqual(REFRESH_SCOPES.map((scope) => scope.offer_id), Array.from({ length: 237 }, (_, index) => String(2539 + index)));
  assert.deepEqual(REFRESH_SCOPES.slice(0, 60).map((scope) => scope.retailer_product_id), Array.from({ length: 60 }, (_, index) => String(2724 + index)));
  assert.equal(new Set(REFRESH_SCOPES.map((scope) => scope.external_variant_id)).size, 237);
  assert.deepEqual(REFRESH_SCOPES.slice(-2).map((scope) => ({ product_id: scope.product_id, product_variant_id: scope.product_variant_id, retailer_product_id: scope.retailer_product_id, offer_id: scope.offer_id })), [
    { product_id: "513", product_variant_id: "486", retailer_product_id: "2960", offer_id: "2774" },
    { product_id: "519", product_variant_id: "473", retailer_product_id: "2961", offer_id: "2775" },
  ]);
  assert.equal(new Set(REFRESH_SCOPES.slice(0, 22).map((scope) => scope.gtin)).size, 22);
  assert.ok(REFRESH_SCOPES.slice(22, 31).every((scope) => scope.gtin === ""));
  assert.ok(REFRESH_SCOPES.slice(31, 42).every((scope) => /^5056555\d{6}$/.test(scope.gtin)));
  assert.equal(REFRESH_SCOPES[42].gtin, "");
  assert.ok(REFRESH_SCOPES.slice(43, 50).every((scope) => /^506042031\d{4}$/.test(scope.gtin)));
  assert.deepEqual(REFRESH_SCOPES.slice(50, 60).map((scope) => ({
    product_id: scope.product_id,
    product_variant_id: scope.product_variant_id,
    retailer_product_id: scope.retailer_product_id,
    offer_id: scope.offer_id,
  })), [
    { product_id: "482", product_variant_id: "1697", retailer_product_id: "2774", offer_id: "2589" },
    { product_id: "482", product_variant_id: "1698", retailer_product_id: "2775", offer_id: "2590" },
    { product_id: "93", product_variant_id: "1011", retailer_product_id: "2776", offer_id: "2591" },
    { product_id: "93", product_variant_id: "1638", retailer_product_id: "2777", offer_id: "2592" },
    { product_id: "93", product_variant_id: "1639", retailer_product_id: "2778", offer_id: "2593" },
    { product_id: "93", product_variant_id: "1640", retailer_product_id: "2779", offer_id: "2594" },
    { product_id: "93", product_variant_id: "1641", retailer_product_id: "2780", offer_id: "2595" },
    { product_id: "93", product_variant_id: "1643", retailer_product_id: "2781", offer_id: "2596" },
    { product_id: "222", product_variant_id: "752", retailer_product_id: "2782", offer_id: "2597" },
    { product_id: "222", product_variant_id: "755", retailer_product_id: "2783", offer_id: "2598" },
  ]);
  assert.deepEqual(REFRESH_SCOPES.slice(60, 80).map((scope) => ({
    product_id: scope.product_id,
    product_variant_id: scope.product_variant_id,
    retailer_product_id: scope.retailer_product_id,
    offer_id: scope.offer_id,
  })), [
    { product_id: "71", product_variant_id: "1625", retailer_product_id: "2784", offer_id: "2599" },
    { product_id: "19", product_variant_id: "769", retailer_product_id: "2785", offer_id: "2600" },
    { product_id: "528", product_variant_id: "1848", retailer_product_id: "2786", offer_id: "2601" },
    { product_id: "36", product_variant_id: "1595", retailer_product_id: "2787", offer_id: "2602" },
    { product_id: "93", product_variant_id: "1642", retailer_product_id: "2788", offer_id: "2603" },
    { product_id: "220", product_variant_id: "1810", retailer_product_id: "2789", offer_id: "2604" },
    { product_id: "788", product_variant_id: "1073", retailer_product_id: "2790", offer_id: "2605" },
    { product_id: "112", product_variant_id: "1012", retailer_product_id: "2791", offer_id: "2606" },
    { product_id: "166", product_variant_id: "1759", retailer_product_id: "2792", offer_id: "2607" },
    { product_id: "166", product_variant_id: "1761", retailer_product_id: "2793", offer_id: "2608" },
    { product_id: "324", product_variant_id: "1060", retailer_product_id: "2794", offer_id: "2609" },
    { product_id: "14", product_variant_id: "1725", retailer_product_id: "2796", offer_id: "2610" },
    { product_id: "77", product_variant_id: "1630", retailer_product_id: "2797", offer_id: "2611" },
    { product_id: "24", product_variant_id: "1004", retailer_product_id: "2798", offer_id: "2612" },
    { product_id: "27", product_variant_id: "1588", retailer_product_id: "2799", offer_id: "2613" },
    { product_id: "520", product_variant_id: "1700", retailer_product_id: "2800", offer_id: "2614" },
    { product_id: "789", product_variant_id: "1091", retailer_product_id: "2801", offer_id: "2615" },
    { product_id: "423", product_variant_id: "1048", retailer_product_id: "2802", offer_id: "2616" },
    { product_id: "124", product_variant_id: "1754", retailer_product_id: "2803", offer_id: "2617" },
    { product_id: "470", product_variant_id: "445", retailer_product_id: "2804", offer_id: "2618" },
  ]);
  assert.deepEqual(REFRESH_SCOPES.slice(80, 102).map((scope) => ({
    product_id: scope.product_id,
    product_variant_id: scope.product_variant_id,
    retailer_product_id: scope.retailer_product_id,
    offer_id: scope.offer_id,
  })), [
    { product_id: "27", product_variant_id: "1589", retailer_product_id: "2805", offer_id: "2619" },
    { product_id: "788", product_variant_id: "1075", retailer_product_id: "2806", offer_id: "2620" },
    { product_id: "1033", product_variant_id: "2162", retailer_product_id: "2807", offer_id: "2621" },
    { product_id: "294", product_variant_id: "1774", retailer_product_id: "2808", offer_id: "2622" },
    { product_id: "295", product_variant_id: "1777", retailer_product_id: "2809", offer_id: "2623" },
    { product_id: "791", product_variant_id: "2881", retailer_product_id: "2810", offer_id: "2624" },
    { product_id: "796", product_variant_id: "2882", retailer_product_id: "2811", offer_id: "2625" },
    { product_id: "799", product_variant_id: "2883", retailer_product_id: "2812", offer_id: "2626" },
    { product_id: "800", product_variant_id: "2893", retailer_product_id: "2813", offer_id: "2627" },
    { product_id: "882", product_variant_id: "1396", retailer_product_id: "2814", offer_id: "2628" },
    { product_id: "887", product_variant_id: "1445", retailer_product_id: "2815", offer_id: "2629" },
    { product_id: "927", product_variant_id: "2927", retailer_product_id: "2816", offer_id: "2630" },
    { product_id: "481", product_variant_id: "763", retailer_product_id: "2817", offer_id: "2631" },
    { product_id: "770", product_variant_id: "943", retailer_product_id: "2818", offer_id: "2632" },
    { product_id: "770", product_variant_id: "944", retailer_product_id: "2819", offer_id: "2633" },
    { product_id: "66", product_variant_id: "1620", retailer_product_id: "2820", offer_id: "2634" },
    { product_id: "522", product_variant_id: "497", retailer_product_id: "2821", offer_id: "2635" },
    { product_id: "794", product_variant_id: "2943", retailer_product_id: "2822", offer_id: "2636" },
    { product_id: "673", product_variant_id: "513", retailer_product_id: "2823", offer_id: "2637" },
    { product_id: "696", product_variant_id: "568", retailer_product_id: "2824", offer_id: "2638" },
    { product_id: "457", product_variant_id: "1050", retailer_product_id: "2825", offer_id: "2639" },
    { product_id: "746", product_variant_id: "1196", retailer_product_id: "2826", offer_id: "2640" },
  ]);
  assert.deepEqual(REFRESH_SCOPES.slice(22, 31).map((scope) => ({
    product_id: scope.product_id,
    product_variant_id: scope.product_variant_id,
    external_variant_id: scope.external_variant_id,
    retailer_product_id: scope.retailer_product_id,
    offer_id: scope.offer_id,
  })), [
    { product_id: "865", product_variant_id: "1307", external_variant_id: "v1|234804379561|534609926235", retailer_product_id: "2746", offer_id: "2561" },
    { product_id: "865", product_variant_id: "1308", external_variant_id: "v1|234804379561|534609926237", retailer_product_id: "2747", offer_id: "2562" },
    { product_id: "868", product_variant_id: "1322", external_variant_id: "v1|406077245568|676400597329", retailer_product_id: "2748", offer_id: "2563" },
    { product_id: "885", product_variant_id: "1420", external_variant_id: "v1|267663811829|567469691560", retailer_product_id: "2749", offer_id: "2564" },
    { product_id: "789", product_variant_id: "1090", external_variant_id: "v1|236709473396|537208106165", retailer_product_id: "2750", offer_id: "2565" },
    { product_id: "1026", product_variant_id: "2148", external_variant_id: "v1|800474478717|0", retailer_product_id: "2751", offer_id: "2566" },
    { product_id: "1048", product_variant_id: "2192", external_variant_id: "v1|386965889224|0", retailer_product_id: "2752", offer_id: "2567" },
    { product_id: "1021", product_variant_id: "2138", external_variant_id: "v1|325098747981|0", retailer_product_id: "2753", offer_id: "2568" },
    { product_id: "1028", product_variant_id: "2152", external_variant_id: "v1|366034420732|0", retailer_product_id: "2754", offer_id: "2569" },
  ]);
});

test("eBay refresh converts only a fully qualified exact listing into importer input", () => {
  const evaluation = evaluateItem({ ...identity, product_id: REFRESH_SCOPE.product_id, variant_id: REFRESH_SCOPE.product_variant_id, gtin: REFRESH_SCOPE.gtin, brand: REFRESH_SCOPE.brand, product_name: REFRESH_SCOPE.product_name, flavour_label: REFRESH_SCOPE.flavour_label, size_value: 400, size_unit: "g" }, item({
    itemId: REFRESH_SCOPE.external_variant_id, legacyItemId: REFRESH_SCOPE.external_product_id,
    gtin: REFRESH_SCOPE.gtin, brand: REFRESH_SCOPE.brand,
    title: "Trec Nutrition Creatine Monohydrate Taurine Unflavoured 400g Powder",
    localizedAspects: [{ name: "Flavour", value: "Unflavoured" }, { name: "Size", value: "400g" }, { name: "Formulation", value: "Powder" }],
    itemWebUrl: REFRESH_SCOPE.direct_url,
  }), { ...DEFAULT_POLICY, affiliate_campaign_configured: true });
  const row = rowFromEvaluation(REFRESH_SCOPE, evaluation);
  assert.equal(row.product_id, "1107");
  assert.equal(row.product_variant_id, "2401");
  assert.equal(row.external_gtin, REFRESH_SCOPE.gtin);
  assert.equal(row.price, "29.00");
  assert.equal(row.affiliate_url, REFRESH_SCOPE.affiliate_url);
  assert.notEqual(row.affiliate_url, evaluation.affiliate_url);
  assert.throws(() => rowFromEvaluation(REFRESH_SCOPE, { ...evaluation, returned_gtin: identity.gtin }), /no longer eligible/);
});

test("eBay existing-listing continuity tolerates only narrow evidence disappearance", () => {
  const base = {
    decision: "AUTO_ELIGIBLE", item_id: REFRESH_SCOPE.external_variant_id,
    legacy_item_id: REFRESH_SCOPE.external_product_id, returned_gtin: REFRESH_SCOPE.gtin,
    blockers: [], review_reasons: [], affiliate_ready: true,
    affiliate_url: REFRESH_SCOPE.affiliate_url,
  };
  assert.equal(classifyContinuity(REFRESH_SCOPE, base).tier, "live_exact_gtin");
  assert.equal(classifyContinuity(REFRESH_SCOPE, { ...base, decision: "REVIEW", review_reasons: ["FORMAT_UNPROVEN"] }).tier, "live_exact_gtin_with_metadata_gap");
  assert.equal(classifyContinuity(REFRESH_SCOPE, { ...base, decision: "REVIEW", returned_gtin: null, review_reasons: ["RETURNED_GTIN_UNPROVEN"] }).tier, "sealed_existing_identity_continuity");
  assert.equal(classifyContinuity(REFRESH_SCOPE, { ...base, decision: "REVIEW", returned_gtin: null, review_reasons: ["RETURNED_GTIN_UNPROVEN", "FORMAT_UNPROVEN"] }).eligible, false);
  assert.equal(classifyContinuity(REFRESH_SCOPE, { ...base, decision: "REJECT", returned_gtin: "842595109191", blockers: ["GTIN_MISMATCH"] }).eligible, false);
  assert.equal(classifyContinuity(REFRESH_SCOPE, { ...base, decision: "REJECT", blockers: ["LISTING_OUT_OF_STOCK"] }).eligible, false);
  assert.equal(classifyContinuity(REFRESH_SCOPE, { ...base, item_id: "v1|other|0" }).eligible, false);
  assert.equal(classifyContinuity(REFRESH_SCOPE, { ...base, affiliate_ready: false, affiliate_url: null }).eligible, false);
});

test("Batch F refresh continuity is exact to each reviewed item, seller and missing-evidence set", () => {
  const [olimp, dymatize] = REFRESH_SCOPES.slice(20, 22);
  const evaluation = (scope, seller, review_reasons) => ({
    decision: "REVIEW",
    item_id: scope.external_variant_id,
    legacy_item_id: scope.external_product_id,
    returned_gtin: null,
    blockers: [],
    review_reasons,
    affiliate_ready: true,
    affiliate_url: scope.affiliate_url,
    seller: { username: seller, account_type: "BUSINESS" },
  });

  assert.equal(classifyContinuity(olimp, evaluation(olimp, "muscle-factory-co-uk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"])).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  assert.equal(classifyContinuity(dymatize, evaluation(dymatize, "snober_trade_ltd", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"])).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  assert.equal(classifyContinuity(olimp, evaluation(olimp, "different-seller", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"])).eligible, false);
  assert.equal(classifyContinuity(olimp, evaluation(olimp, "muscle-factory-co-uk", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"])).eligible, false);
  assert.equal(classifyContinuity(dymatize, { ...evaluation(dymatize, "snober_trade_ltd", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]), item_id: "v1|other|0" }).eligible, false);
});

test("Batch G refresh continuity remains sealed to the nine reviewed listings and business sellers", () => {
  const scopes = REFRESH_SCOPES.slice(22, 31);
  const reviewed = [
    ["icebergsupplements", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]],
    ["icebergsupplements", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]],
    ["muscle-factory-co-uk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]],
    ["gorilla_muscle", ["RETURNED_GTIN_UNPROVEN"]],
    ["dcelectricsltd", ["RETURNED_GTIN_UNPROVEN"]],
    ["ccolta", ["FLAVOUR_UNPROVEN", "RETURNED_GTIN_UNPROVEN", "UNIT_COUNT_UNPROVEN"]],
    ["ccolta", ["FLAVOUR_UNPROVEN", "FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN", "UNIT_COUNT_UNPROVEN"]],
    ["trainingfuels", ["FLAVOUR_UNPROVEN", "RETURNED_GTIN_UNPROVEN", "UNIT_COUNT_UNPROVEN"]],
    ["healthyessentialsuk", ["FLAVOUR_UNPROVEN", "FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN", "UNIT_COUNT_UNPROVEN"]],
  ];
  const evaluation = (scope, seller, reasons, accountType = "BUSINESS") => ({
    decision: "REVIEW", item_id: scope.external_variant_id, legacy_item_id: scope.external_product_id,
    returned_gtin: null, blockers: ["CANONICAL_GTIN_INVALID"], review_reasons: reasons, affiliate_ready: true,
    affiliate_url: scope.affiliate_url, seller: { username: seller, account_type: accountType },
  });

  for (let index = 0; index < scopes.length; index += 1) {
    assert.equal(classifyContinuity(scopes[index], evaluation(scopes[index], ...reviewed[index])).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  }
  assert.equal(classifyContinuity(scopes[0], evaluation(scopes[0], "different-seller", reviewed[0][1])).eligible, false);
  assert.equal(classifyContinuity(scopes[0], evaluation(scopes[0], reviewed[0][0], reviewed[0][1], "INDIVIDUAL")).eligible, false);
  assert.equal(classifyContinuity(scopes[0], evaluation(scopes[0], reviewed[0][0], ["RETURNED_GTIN_UNPROVEN"])).eligible, false);
  assert.equal(classifyContinuity(scopes[0], { ...evaluation(scopes[0], reviewed[0][0], reviewed[0][1]), blockers: ["CANONICAL_GTIN_INVALID", "GTIN_MISMATCH"], returned_gtin: "6009544910770" }).eligible, false);
});

test("Batch H refresh permits only the exact reviewed official-store metadata exceptions", () => {
  const [cream, , beef, , oats, , , , strawberry] = REFRESH_SCOPES.slice(31);
  const evaluation = (scope, blockers, reasons = []) => ({
    decision: "REJECT", item_id: scope.external_variant_id, legacy_item_id: scope.external_product_id,
    returned_gtin: scope.gtin, blockers, review_reasons: reasons, affiliate_ready: true,
    affiliate_url: scope.affiliate_url, seller: { username: "appliednutritionplc", account_type: "BUSINESS" },
  });
  assert.equal(classifyContinuity(cream, evaluation(cream, ["UNIT_COUNT_MISMATCH"], ["SIZE_UNPROVEN"])).tier, "sealed_owner_reviewed_exact_gtin_metadata_continuity");
  assert.equal(classifyContinuity(beef, evaluation(beef, ["UNIT_COUNT_MISMATCH"], ["SIZE_UNPROVEN"])).eligible, true);
  assert.equal(classifyContinuity(oats, evaluation(oats, ["UNIT_COUNT_MISMATCH"])).eligible, true);
  assert.equal(classifyContinuity(strawberry, evaluation(strawberry, ["FLAVOUR_MISMATCH"])).eligible, true);
  assert.equal(classifyContinuity(cream, { ...evaluation(cream, ["UNIT_COUNT_MISMATCH"], ["SIZE_UNPROVEN"]), returned_gtin: "5056555200001" }).eligible, false);
  assert.equal(classifyContinuity(cream, { ...evaluation(cream, ["UNIT_COUNT_MISMATCH"], ["SIZE_UNPROVEN"]), seller: { username: "other", account_type: "BUSINESS" } }).eligible, false);
  assert.equal(classifyContinuity(strawberry, evaluation(strawberry, ["FLAVOUR_MISMATCH", "SIZE_MISMATCH"])).eligible, false);
});

test("Batch I refresh permits only the exact reviewed Time 4 continuity exceptions", () => {
  const [collagen, enzymes, gda, , omega, , testBooster, whey] = REFRESH_SCOPES.slice(42);
  const evaluation = (scope, blockers, reasons = [], returnedGtin = scope.gtin) => ({
    decision: "REJECT", item_id: scope.external_variant_id, legacy_item_id: scope.external_product_id,
    returned_gtin: returnedGtin || null, blockers, review_reasons: reasons, affiliate_ready: true,
    affiliate_url: scope.affiliate_url, seller: { username: "time4nutrition", account_type: "BUSINESS" },
  });
  assert.equal(classifyContinuity(collagen, evaluation(collagen, ["CANONICAL_GTIN_INVALID"], ["RETURNED_GTIN_UNPROVEN"], null)).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  for (const scope of [enzymes, gda, omega, testBooster]) {
    assert.equal(classifyContinuity(scope, evaluation(scope, ["UNIT_COUNT_MISMATCH"])).tier, "sealed_owner_reviewed_exact_gtin_metadata_continuity");
  }
  assert.equal(classifyContinuity(whey, evaluation(whey, ["SIZE_MISMATCH"])).eligible, true);
  assert.equal(classifyContinuity(enzymes, evaluation(enzymes, ["UNIT_COUNT_MISMATCH", "SIZE_MISMATCH"])).eligible, false);
  assert.equal(classifyContinuity(whey, { ...evaluation(whey, ["SIZE_MISMATCH"]), seller: { username: "other", account_type: "BUSINESS" } }).eligible, false);
  assert.equal(classifyContinuity(whey, evaluation(whey, ["SIZE_MISMATCH"], [], "5060420310000")).eligible, false);
});

test("owner-reviewed eBay offer 2581 uses the existing exact 405g canonical variant", () => {
  const scope = REFRESH_SCOPES.find((row) => row.offer_id === "2581");
  assert.equal(scope.retailer_product_id, "2766");
  assert.equal(scope.product_id, "831");
  assert.equal(scope.product_variant_id, "2920");
  assert.equal(scope.variant_name, "405g");
  assert.equal(scope.size_value, "405");
  assert.equal(scope.size_unit, "g");
});

test("eBay refresh scope follows all 23 applied reviewed existing-variant rebinds", () => {
  const expected = new Map([
    ["2582", "2910"], ["2583", "2911"], ["2584", "2912"], ["2585", "2946"], ["2586", "2929"], ["2587", "2913"],
    ["2624", "2881"], ["2625", "2882"], ["2626", "2883"], ["2627", "2893"], ["2630", "2927"], ["2636", "2943"],
    ["2646", "3014"], ["2647", "3052"], ["2648", "3063"], ["2649", "3064"], ["2650", "2995"], ["2651", "3165"],
    ["2653", "2894"], ["2654", "2895"], ["2655", "2900"], ["2656", "2901"], ["2727", "2880"],
  ]);
  assert.equal(expected.size, 23);
  for (const [offerId, productVariantId] of expected) {
    const scope = REFRESH_SCOPES.find((row) => row.offer_id === offerId);
    assert.ok(scope, `missing eBay refresh offer ${offerId}`);
    assert.equal(scope.product_variant_id, productVariantId, offerId);
  }
  assert.equal(new Set(REFRESH_SCOPES.map((row) => row.product_variant_id)).size, 237);
});

test("eBay refresh reads the approved item directly and remains GET-only", async () => {
  resetTokenCache();
  const requests = [];
  const exact = item({ itemId: REFRESH_SCOPE.external_variant_id, legacyItemId: REFRESH_SCOPE.external_product_id, gtin: REFRESH_SCOPE.gtin, brand: REFRESH_SCOPE.brand, title: "Trec Nutrition Creatine Monohydrate Taurine Unflavoured 400g Powder", localizedAspects: [{ name: "Flavour", value: "Unflavoured" }, { name: "Size", value: "400g" }, { name: "Formulation", value: "Powder" }] });
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "private", expires_in: 7200 }) };
    return { ok: true, json: async () => exact };
  };
  const result = await buildRefreshSource(REFRESH_SCOPE, { client_id: "id", client_secret: "secret", marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: "123" }, fetchImpl);
  assert.equal(result.returned_gtin, REFRESH_SCOPE.gtin);
  assert.match(requests[1].url, /\/item\/v1%7C204137434720%7C0$/);
  assert.ok(requests.slice(1).every((request) => !request.options.method || request.options.method === "GET"));
  resetTokenCache();
});

test("eBay refresh retries transient direct reads and records bounded source evidence", async () => {
  let attempts = 0;
  const exact = item({ itemId: REFRESH_SCOPE.external_variant_id, legacyItemId: REFRESH_SCOPE.external_product_id, gtin: REFRESH_SCOPE.gtin, brand: REFRESH_SCOPE.brand, title: "Trec Nutrition Creatine Monohydrate Taurine Unflavoured 400g Powder", localizedAspects: [{ name: "Flavour", value: "Unflavoured" }, { name: "Size", value: "400g" }, { name: "Formulation", value: "Powder" }] });
  const fetchImpl = async () => {
    attempts += 1;
    if (attempts < 3) return { ok: false, status: 503, body: { cancel: async () => {} } };
    return { ok: true, status: 200, json: async () => exact };
  };
  const result = await buildRefreshSource(
    REFRESH_SCOPE,
    { marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: "123" },
    fetchImpl,
    "test-token",
    { retryBaseDelayMs: 0, sleepImpl: async () => {} },
  );
  assert.equal(attempts, 3);
  assert.deepEqual(result.source_retry, { attempts: 3, retry_count: 2 });
  assert.deepEqual(result.http_metadata, { status: 200 });
});

test("eBay refresh classifies unavailable items per row while systemic source errors remain global", async () => {
  await assert.rejects(
    buildRefreshSource(
      REFRESH_SCOPE,
      { marketplace_id: "EBAY_GB", postcode: "SW1A 1AA", campaign_id: null },
      async () => ({ ok: false, status: 404 }),
      "test-token",
      { retryBaseDelayMs: 0, sleepImpl: async () => {} },
    ),
    (error) => error.source_failure_scope === "ROW"
      && error.source_retry.attempts === 1
      && error.http_metadata.status === 404,
  );
  const rows = [
    { offer_id: "2552", source_error: "SOURCE_READ_FAILED", source_failure_scope: "ROW", http_metadata: { status: 404 } },
    { offer_id: "2686", source_error: "SOURCE_READ_FAILED", source_failure_scope: "ROW", http_metadata: { status: 404 } },
  ];
  assert.equal(partitionSourceFailures(rows).globalBlocked.length, 0);
  assert.deepEqual(partitionSourceFailures(rows).sourceFailureReview.map((row) => row.offer_id), ["2552", "2686"]);
  const outage = rows.concat({ offer_id: "2708", source_error: "SOURCE_READ_FAILED", source_failure_scope: "GLOBAL", http_metadata: { status: 503 } });
  assert.deepEqual(partitionSourceFailures(outage).globalBlocked.map((row) => row.offer_id), ["2708"]);
});

test("Batch K refresh continuity is sealed to the nine owner-reviewed missing-GTIN items", () => {
  const scopes = REFRESH_SCOPES.slice(71, 80);
  const reviewed = [
    ["trainingfuels", ["RETURNED_GTIN_UNPROVEN"]],
    ["mpbioscence", ["RETURNED_GTIN_UNPROVEN"]],
    ["planszowki", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["welzohealth", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["muscle-factory-co-uk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["dcelectricsltd", ["RETURNED_GTIN_UNPROVEN"]],
    ["welzohealth", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]],
    ["the_sup_store", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]],
    ["muscle-factory-co-uk", ["RETURNED_GTIN_UNPROVEN"]],
  ];
  const evaluation = (scope, seller, reasons) => ({
    decision: "REJECT", item_id: scope.external_variant_id, legacy_item_id: scope.external_product_id,
    returned_gtin: null, blockers: ["CANONICAL_GTIN_INVALID"], review_reasons: reasons,
    affiliate_ready: true, affiliate_url: scope.affiliate_url,
    seller: { username: seller, account_type: "BUSINESS" },
  });
  assert.equal(scopes.length, 9);
  for (let index = 0; index < scopes.length; index += 1) {
    assert.equal(classifyContinuity(scopes[index], evaluation(scopes[index], ...reviewed[index])).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  }
  assert.equal(classifyContinuity(scopes[0], evaluation(scopes[0], "different-seller", reviewed[0][1])).eligible, false);
  assert.equal(classifyContinuity(scopes[0], evaluation(scopes[0], reviewed[0][0], ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"])).eligible, false);
  assert.equal(classifyContinuity(scopes[0], { ...evaluation(scopes[0], ...reviewed[0]), item_id: "v1|other|0" }).eligible, false);
});

test("Batch L refresh continuity is sealed to the six exact reviewed exceptions", () => {
  const scopes = new Map(REFRESH_SCOPES.slice(80).map((scope) => [scope.offer_id, scope]));
  const evaluation = (offerId, seller, blockers, reasons, returnedGtin) => ({
    decision: blockers.length ? "REJECT" : "REVIEW",
    item_id: scopes.get(offerId).external_variant_id,
    legacy_item_id: scopes.get(offerId).external_product_id,
    returned_gtin: returnedGtin,
    blockers,
    review_reasons: reasons,
    affiliate_ready: true,
    affiliate_url: scopes.get(offerId).affiliate_url,
    seller: { username: seller, account_type: "BUSINESS" },
  });
  assert.equal(classifyContinuity(scopes.get("2621"), evaluation("2621", "trainingfuels", ["CANONICAL_GTIN_INVALID"], ["FLAVOUR_UNPROVEN", "RETURNED_GTIN_UNPROVEN"], null)).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  assert.equal(classifyContinuity(scopes.get("2631"), evaluation("2631", "appliednutritionplc", ["UNIT_COUNT_MISMATCH"], [], scopes.get("2631").gtin)).eligible, true);
  assert.equal(classifyContinuity(scopes.get("2632"), evaluation("2632", "appliednutritionplc", ["FLAVOUR_MISMATCH", "UNIT_COUNT_MISMATCH"], [], scopes.get("2632").gtin)).eligible, true);
  assert.equal(classifyContinuity(scopes.get("2633"), evaluation("2633", "appliednutritionplc", ["UNIT_COUNT_MISMATCH"], [], scopes.get("2633").gtin)).eligible, true);
  for (const offerId of ["2637", "2638"]) {
    assert.equal(classifyContinuity(scopes.get(offerId), evaluation(offerId, "superfoodmarket", [], ["FORMAT_UNPROVEN", "SELLER_FEEDBACK_BELOW_PROPOSED_THRESHOLD"], scopes.get(offerId).gtin)).eligible, true);
  }
  assert.equal(classifyContinuity(scopes.get("2637"), evaluation("2637", "different-seller", [], ["FORMAT_UNPROVEN", "SELLER_FEEDBACK_BELOW_PROPOSED_THRESHOLD"], scopes.get("2637").gtin)).eligible, false);
  assert.equal(classifyContinuity(scopes.get("2632"), evaluation("2632", "appliednutritionplc", ["UNIT_COUNT_MISMATCH"], [], scopes.get("2632").gtin)).eligible, false);
});

test("Batch O refresh continuity is sealed to the nine owner-reviewed missing-GTIN listings", () => {
  const scopes = new Map(REFRESH_SCOPES.filter((scope) => Number(scope.offer_id) >= 2660 && Number(scope.offer_id) <= 2679).map((scope) => [scope.offer_id, scope]));
  const reviewed = new Map([
    ["2661", ["trainingfuels", ["RETURNED_GTIN_UNPROVEN"]]],
    ["2662", ["trainingfuels", ["RETURNED_GTIN_UNPROVEN"]]],
    ["2663", ["trainingfuels", ["RETURNED_GTIN_UNPROVEN"]]],
    ["2664", ["trainingfuels", ["RETURNED_GTIN_UNPROVEN"]]],
    ["2665", ["dcelectricsltd", ["RETURNED_GTIN_UNPROVEN"]]],
    ["2666", ["dcelectricsltd", ["RETURNED_GTIN_UNPROVEN"]]],
    ["2667", ["protein_ni", ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]]],
    ["2668", ["mpbioscence", ["RETURNED_GTIN_UNPROVEN"]]],
    ["2674", ["ukesupps-2008", ["RETURNED_GTIN_UNPROVEN"]]],
  ]);
  const evaluation = (scope, seller, reasons, accountType = "BUSINESS") => ({
    decision: "REJECT", item_id: scope.external_variant_id, legacy_item_id: scope.external_product_id,
    returned_gtin: null, blockers: ["CANONICAL_GTIN_INVALID"], review_reasons: reasons,
    affiliate_ready: true, affiliate_url: scope.affiliate_url,
    seller: { username: seller, account_type: accountType },
  });
  assert.equal(reviewed.size, 9);
  for (const [offerId, [seller, reasons]] of reviewed) {
    const scope = scopes.get(offerId);
    assert.equal(classifyContinuity(scope, evaluation(scope, seller, reasons)).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  }
  const scope = scopes.get("2661"), [seller, reasons] = reviewed.get("2661");
  assert.equal(classifyContinuity(scope, evaluation(scope, "different-seller", reasons)).eligible, false);
  assert.equal(classifyContinuity(scope, evaluation(scope, seller, reasons, "INDIVIDUAL")).eligible, false);
  assert.equal(classifyContinuity(scope, evaluation(scope, seller, [...reasons, "SIZE_UNPROVEN"])).eligible, false);
  assert.equal(classifyContinuity(scope, { ...evaluation(scope, seller, reasons), item_id: "v1|other|0" }).eligible, false);
});

test("Batch P refresh continuity is sealed to its exact owner-reviewed exceptions", () => {
  const scopes = new Map(REFRESH_SCOPES.filter((scope) => Number(scope.offer_id) >= 2680 && Number(scope.offer_id) <= 2699).map((scope) => [scope.offer_id, scope]));
  const evaluation = (offerId, seller, blockers, reasons, returnedGtin) => {
    const scope = scopes.get(offerId);
    return {
      decision: blockers.length ? "REJECT" : "REVIEW",
      item_id: scope.external_variant_id,
      legacy_item_id: scope.external_product_id,
      returned_gtin: returnedGtin,
      blockers,
      review_reasons: reasons,
      affiliate_ready: true,
      affiliate_url: scope.affiliate_url,
      seller: { username: seller, account_type: "BUSINESS" },
    };
  };
  const exactGtin = [
    ["2680", "superfoodmarket", ["SELLER_FEEDBACK_BELOW_PROPOSED_THRESHOLD"]],
    ["2681", "superfoodmarket", ["FORMAT_UNPROVEN", "SELLER_FEEDBACK_BELOW_PROPOSED_THRESHOLD"]],
    ["2682", "ihrisironworks", ["SELLER_SCORE_BELOW_PROPOSED_THRESHOLD"]],
    ["2688", "vikingshopsuple", ["SELLER_FEEDBACK_BELOW_PROPOSED_THRESHOLD"]],
  ];
  for (const [offerId, seller, reasons] of exactGtin) {
    const scope = scopes.get(offerId);
    assert.equal(classifyContinuity(scope, evaluation(offerId, seller, [], reasons, scope.gtin)).tier, "sealed_owner_reviewed_exact_gtin_metadata_continuity");
  }
  const missingGtin = [
    ["2691", "food-grade-hydrogen-peroxide", ["RETURNED_GTIN_UNPROVEN"]],
    ["2692", "ultimate_fitness_4u", ["RETURNED_GTIN_UNPROVEN"]],
    ["2693", "mpbioscence", ["RETURNED_GTIN_UNPROVEN"]],
    ["2694", "soovital", ["FLAVOUR_UNPROVEN", "FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["2695", "thesupplementstoreuk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["2696", "soovital", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["2697", "muscle-factory-co-uk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["2698", "muscle-factory-co-uk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
    ["2699", "muscle-factory-co-uk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN"]],
  ];
  for (const [offerId, seller, reasons] of missingGtin) {
    assert.equal(classifyContinuity(scopes.get(offerId), evaluation(offerId, seller, ["CANONICAL_GTIN_INVALID"], reasons, null)).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  }
  assert.equal(classifyContinuity(scopes.get("2680"), evaluation("2680", "different-seller", [], exactGtin[0][2], scopes.get("2680").gtin)).eligible, false);
  assert.equal(classifyContinuity(scopes.get("2694"), evaluation("2694", "soovital", ["CANONICAL_GTIN_INVALID"], ["RETURNED_GTIN_UNPROVEN"], null)).eligible, false);
});

test("Batch Q refresh continuity is sealed to its eight exact owner-reviewed exceptions", () => {
  const scopes = new Map(REFRESH_SCOPES.filter((scope) => Number(scope.offer_id) >= 2700 && Number(scope.offer_id) <= 2719).map((scope) => [scope.offer_id, scope]));
  const evaluation = (offerId, seller, blockers, reasons, returnedGtin) => {
    const scope = scopes.get(offerId);
    return {
      decision: blockers.length ? "REJECT" : "REVIEW",
      item_id: scope.external_variant_id,
      legacy_item_id: scope.external_product_id,
      returned_gtin: returnedGtin,
      blockers,
      review_reasons: reasons,
      affiliate_ready: true,
      affiliate_url: scope.affiliate_url,
      seller: { username: seller, account_type: "BUSINESS" },
    };
  };
  const missingGtin = [
    ["2705", "gymstop", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]],
    ["2707", "soovital", ["RETURNED_GTIN_UNPROVEN"]],
    ["2709", "muscle-factory-co-uk", ["FORMAT_UNPROVEN", "RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"]],
    ["2716", "1thetreehouse", ["RETURNED_GTIN_UNPROVEN"]],
    ["2717", "z.m.s.limited", ["RETURNED_GTIN_UNPROVEN"]],
    ["2718", "ccolta", ["RETURNED_GTIN_UNPROVEN"]],
    ["2719", "premium_supps", ["RETURNED_GTIN_UNPROVEN"]],
  ];
  for (const [offerId, seller, reasons] of missingGtin) {
    assert.equal(classifyContinuity(scopes.get(offerId), evaluation(offerId, seller, ["CANONICAL_GTIN_INVALID"], reasons, null)).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  }
  const exactScope = scopes.get("2708");
  const exactReasons = ["FORMAT_UNPROVEN", "SELLER_FEEDBACK_BELOW_PROPOSED_THRESHOLD"];
  assert.equal(classifyContinuity(exactScope, evaluation("2708", "superfoodmarket", [], exactReasons, exactScope.gtin)).tier, "sealed_owner_reviewed_exact_gtin_metadata_continuity");
  assert.equal(classifyContinuity(exactScope, evaluation("2708", "different-seller", [], exactReasons, exactScope.gtin)).eligible, false);
  assert.equal(classifyContinuity(scopes.get("2705"), evaluation("2705", "gymstop", ["CANONICAL_GTIN_INVALID"], ["RETURNED_GTIN_UNPROVEN"], null)).eligible, false);
});

test("Batch R refresh continuity remains sealed to the exact approved item, seller and anomalies", () => {
  const scopes = new Map(REFRESH_SCOPES.filter((scope) => Number(scope.offer_id) >= 2720 && Number(scope.offer_id) <= 2757).map((scope) => [scope.offer_id, scope]));
  const evaluation = (offerId, seller, blockers, reasons, returnedGtin) => {
    const scope = scopes.get(offerId);
    return {
      decision: blockers.length ? "REJECT" : "REVIEW",
      item_id: scope.external_variant_id,
      legacy_item_id: scope.external_product_id,
      returned_gtin: returnedGtin,
      blockers,
      review_reasons: reasons,
      affiliate_ready: true,
      affiliate_url: scope.affiliate_url,
      seller: { username: seller, account_type: "BUSINESS" },
    };
  };
  const missing = scopes.get("2720");
  assert.equal(classifyContinuity(missing, evaluation("2720", "themadtitansupplements", ["CANONICAL_GTIN_INVALID", "FLAVOUR_MISMATCH"], ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"], null)).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  const returned = scopes.get("2731");
  assert.equal(classifyContinuity(returned, evaluation("2731", "fitgamerltd", ["CANONICAL_GTIN_INVALID", "FLAVOUR_MISMATCH", "GTIN_MISMATCH"], [], "5060245603423")).tier, "sealed_owner_reviewed_missing_gtin_continuity");
  const exact = scopes.get("2722");
  assert.equal(classifyContinuity(exact, evaluation("2722", "powerbodyltd", ["BRAND_MISMATCH"], [], exact.gtin)).tier, "sealed_owner_reviewed_exact_gtin_metadata_continuity");
  assert.equal(classifyContinuity(missing, evaluation("2720", "different-seller", ["CANONICAL_GTIN_INVALID", "FLAVOUR_MISMATCH"], ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"], null)).eligible, false);
  assert.equal(classifyContinuity(returned, evaluation("2731", "fitgamerltd", ["CANONICAL_GTIN_INVALID", "FLAVOUR_MISMATCH", "GTIN_MISMATCH"], [], "different-gtin")).eligible, false);
  assert.equal(classifyContinuity(exact, evaluation("2722", "powerbodyltd", [], [], exact.gtin)).eligible, false);
});

test("eBay refresh isolates one source failure per row and keeps a systemic multi-row failure global", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts/ebay-offer-refresh.js"), "utf8");
  assert.match(source, /catch \(error\) \{[\s\S]*blockers: \["SOURCE_READ_FAILED"\][\s\S]*continuity: \{ eligible: false, tier: "blocked" \}/);
  assert.deepEqual(partitionSourceFailures([{ offer_id: "2686", source_error: "SOURCE_READ_FAILED" }]), {
    globalBlocked: [],
    sourceFailureReview: [{ offer_id: "2686", source_error: "SOURCE_READ_FAILED", review_type: "SOURCE_FAILURE" }],
  });
  assert.equal(partitionSourceFailures([{ offer_id: "2685", source_error: "SOURCE_READ_FAILED" }]).sourceFailureReview.length, 1);
  assert.equal(partitionSourceFailures([{ offer_id: "2686", source_error: "SOURCE_READ_FAILED" }, { offer_id: "2685", source_error: "SOURCE_READ_FAILED" }]).globalBlocked.length, 2);
  assert.match(source, /executableRows = globalBlocked\.length \? \[\]/);
  assert.match(source, /automatic_oos: "blocked"/);
  assert.doesNotMatch(source, /SOURCE_READ_FAILED[\s\S]{0,300}in_stock:\s*false/);
});

test("eBay full source outage retains evidence without preparing any database plans", async (t) => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-source-outage-test-"));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  const outage = REFRESH_SCOPES[0];
  const evaluations = new Map(REFRESH_SCOPES.map((scope) => [scope.offer_id, {
    item_id: scope.external_variant_id,
    decision: "AUTO_ELIGIBLE",
    continuity: { eligible: true, tier: "test_exact" },
  }]));
  evaluations.set(outage.offer_id, {
    item_id: outage.external_variant_id,
    decision: "NOT_FOUND",
    blockers: ["SOURCE_READ_FAILED"],
    source_error: "SOURCE_READ_FAILED",
    source_failure_scope: "GLOBAL",
    http_metadata: { status: 503 },
    continuity: { eligible: false, tier: "blocked" },
  });

  const report = await runRefresh({ mode: "dry-run" }, {
    env: {}, config: {}, token: "test-token", outDir, evaluations,
    runImportRows: () => assert.fail("An already blocked source must not plan any row"),
    writeDryRunArtifact: () => assert.fail("An already blocked source must not prepare an artifact"),
  });
  assert.equal(report.result, "BLOCK");
  assert.deepEqual(report.execution_offer_ids, []);
  assert.equal(report.source_row_fingerprints.length, REFRESH_SCOPES.length);
  assert.deepEqual(report.blocked_rows.map((row) => row.offer_id), [outage.offer_id]);
});

test("eBay stops the catalogue capture after an exhausted rate limit", async (t) => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-rate-limit-test-"));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  const requests = [];
  const report = await runRefresh({ mode: "dry-run", emitApprovalContract: true }, {
    env: {}, config: { postcode: "SW1A 1AA", marketplace_id: "EBAY_GB" }, token: "test-token", outDir,
    fetchImpl: async url => {
      requests.push(url);
      return new Response(null, { status: 429, headers: { "retry-after": "60" } });
    },
    sourceFetchOptions: { sleepImpl: async () => assert.fail("The rate-limit window exceeds the retry budget") },
    runImportRows: () => assert.fail("An incomplete capture cannot plan any offer"),
    writePendingBatch: () => assert.fail("An incomplete capture cannot prepare execution"),
  });
  assert.equal(requests.length, 1);
  assert.equal(report.result, "BLOCK");
  assert.deepEqual(report.execution_offer_ids, []);
  assert.equal(report.blocked_rows[0].http_metadata.status, 429);
  assert.deepEqual(report.unattempted_source_offer_ids, REFRESH_SCOPES.slice(1).map(scope => scope.offer_id));
  assert.equal(report.source_row_fingerprints.length, REFRESH_SCOPES.length);
  assert.equal(fs.existsSync(path.join(outDir, "production-dry-run-contract.json")), false);
});

test("eBay batch keeps two connections and separate role transactions without retrying a failed offer", async () => {
  const connections = new Map();
  const events = [];
  const connect = async (kind) => {
    assert(!connections.has(kind));
    const queries = [];
    connections.set(kind, queries);
    return {
      async query(sql, params) {
        queries.push(sql);
        if (sql.startsWith("select session_user")) return { rows: [{ current_user: `retailer_catalogue_production_${kind}` }] };
        if (sql.includes("approve_product_import_plan")) {
          assert.equal(kind, "approver");
          const id = params[0].offer.id;
          events.push(`approve:${id}`);
          return { rows: [{ result: { status: "approved", approval_id: id, artifact_sha256: params[1],
            plan_fingerprint: `plan-${id}`, source_row_fingerprint: `source-${id}` } }] };
        }
        if (sql.includes("apply_approved_product_import_plan")) {
          assert.equal(kind, "executor");
          const id = params[0];
          events.push(`apply:${id}`);
          if (id === "3") throw new Error("execution rejected");
          return { rows: [{ result: { approval_status: "consumed", plan_fingerprint: params[2], offer_id: id } }] };
        }
        return { rows: [] };
      },
      async end() { queries.push("closed"); },
    };
  };
  const item = (id) => ({
    loaded: { artifactSha256: "sealed-artifact", artifact: { run_id: "run" } },
    entry: { resolved_plan: { offer: { id } }, plan_fingerprint: `plan-${id}`, source_row_fingerprint: `source-${id}` },
  });

  await assert.rejects(withEbayPlanExecutor(async execute => {
    for (const id of ["1", "2", "3", "4"]) assert.equal((await execute(item(id))).offer_id, id);
  }, connect), /execution rejected/);

  assert.deepEqual(events, ["approve:1", "apply:1", "approve:2", "apply:2", "approve:3", "apply:3"]);
  for (const [kind, queries] of connections) {
    assert.equal(queries.filter(query => query === "begin").length, 3);
    assert.equal(queries.filter(query => query === `set local role retailer_catalogue_production_${kind}`).length, 3);
    assert.equal(queries.filter(query => query === "commit").length, kind === "approver" ? 3 : 2);
    assert.equal(queries.filter(query => query === "rollback").length, kind === "approver" ? 0 : 1);
    assert.equal(queries.at(-1), "closed");
  }
});

test("eBay per-row preflight isolates identity and commercial review without polluting production artifacts", async (t) => {
  const conflictId = "2582";
  const commercialId = "2549";
  const hardPriceId = "2560";
  const shippingId = "2739"; // Run 45028324611: delivery 2.99 -> 2.50, price 21.95 -> 21.90.
  const testOut = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-offer-refresh-test-"));
  t.after(() => fs.rmSync(testOut, { recursive: true, force: true }));
  const sharedReport = path.join(process.cwd(), "tmp", "ebay-offer-refresh", "production-dry-run.json");
  const sharedReportBefore = fs.existsSync(sharedReport) ? fs.readFileSync(sharedReport) : null;
  const evaluations = new Map(REFRESH_SCOPES.map((scope) => [scope.offer_id, {
    item_id: scope.external_variant_id,
    legacy_item_id: scope.external_product_id,
    returned_gtin: scope.gtin || null,
    decision: "AUTO_ELIGIBLE",
    blockers: [],
    review_reasons: [],
    affiliate_ready: true,
    affiliate_url: scope.affiliate_url,
    item_price: { value: Number(scope.price), currency: "GBP" },
    uk_shipping: { value: Number(scope.shipping_cost), currency: "GBP" },
    delivered_price: { value: Number(scope.price) + Number(scope.shipping_cost), currency: "GBP" },
    continuity: { eligible: true, tier: "test_exact" },
  }]));
  const commercialEvaluation = evaluations.get(commercialId);
  commercialEvaluation.item_price = { value: Number(REFRESH_SCOPES.find((scope) => scope.offer_id === commercialId).price) - 2, currency: "GBP" };
  commercialEvaluation.delivered_price = { value: commercialEvaluation.item_price.value + commercialEvaluation.uk_shipping.value, currency: "GBP" };
  const conflictScope = REFRESH_SCOPES.find((scope) => scope.offer_id === conflictId);
  const conflictEvaluation = evaluations.get(conflictId);
  conflictEvaluation.item_price = { value: Number(conflictScope.price) + 20, currency: "GBP" };
  conflictEvaluation.delivered_price = { value: conflictEvaluation.item_price.value + conflictEvaluation.uk_shipping.value, currency: "GBP" };
  const hardPriceEvaluation = evaluations.get(hardPriceId);
  hardPriceEvaluation.item_price = { value: 129, currency: "GBP" };
  hardPriceEvaluation.delivered_price = { value: 129 + hardPriceEvaluation.uk_shipping.value, currency: "GBP" };
  Object.assign(evaluations.get(shippingId), { item_price: { value: 21.90, currency: "GBP" },
    uk_shipping: { value: 2.50, currency: "GBP" }, delivered_price: { value: 24.40, currency: "GBP" } });
  const plans = new Map();
  const report = await runRefresh({ target: "production", mode: "dry-run" }, {
    config: {}, token: "test-token", evaluations, outDir: testOut, now: new Date("2026-10-01T12:00:01.000Z"),
    runImportRows: async ([row]) => {
      const scope = REFRESH_SCOPES.find((candidate) => candidate.external_variant_id === row.external_variant_id);
      if (scope.offer_id === conflictId) return { report: { approvedRows: [] }, blockedRows: [{ block_reason: "conflicting variant evidence: retailer product mapping" }] };
      if ([commercialId, hardPriceId, shippingId].includes(scope.offer_id)) {
        const beforePrice = scope.offer_id === hardPriceId ? "149.00" : scope.price;
        const mappingValues = {
          external_product_id: scope.external_product_id, external_variant_id: scope.external_variant_id, external_sku: null,
          external_options: { "Pack Count": "12" }, external_name: "Test listing", external_slug: "test-listing",
          external_gtin: scope.gtin, external_url: scope.external_url, match_method: "gtin", match_confidence: "100",
          product_variant_id: scope.product_variant_id,
        };
        const plan = {
          product: { action: "existing", id: scope.product_id },
          product_variant: { action: "existing", id: scope.product_variant_id },
          retailer: { action: "existing", id: "12" },
          retailer_product: { action: "update", id: scope.retailer_product_id, values: mappingValues },
          offer: { action: "update", id: scope.offer_id, values: { price: row.price, shipping_cost: row.shipping_cost, total_price: (Number(row.price) + Number(row.shipping_cost)).toFixed(2), in_stock: true, url: scope.affiliate_url, last_checked_at: "2026-10-01T12:00:00.000Z" } },
          price_history: { action: "create" },
          expected_state: {
            product: { id: scope.product_id, name: "Test product", is_active: true, merged_into_product_id: null, product_format: "bar" },
            product_variant: { id: scope.product_variant_id, product_id: scope.product_id, variant_key: "default", display_name: "Default", flavour_code: null, flavour_label: null, size_value: null, size_unit: null, pack_count: "12", product_format: "bar", is_active: true, is_default: true },
            retailer: { id: "12", name: "eBay UK", slug: "ebay-uk", website: "https://www.ebay.co.uk" },
            retailer_product: { id: scope.retailer_product_id, retailer_id: "12", product_id: scope.product_id, ...mappingValues, updated_at: "2026-09-01T00:00:00.000Z" },
            offer: { id: scope.offer_id, product_id: scope.product_id, retailer_id: "12", product_variant_id: scope.product_variant_id, retailer_product_id: scope.retailer_product_id, price: beforePrice, shipping_cost: scope.shipping_cost, total_price: (Number(beforePrice) + Number(scope.shipping_cost)).toFixed(2), in_stock: true, url: scope.affiliate_url, last_checked_at: "2026-09-01T00:00:00.000Z" },
          },
        };
        plans.set(scope.offer_id, plan);
        return { report: { approvedRows: [{ importPlan: plan }] } };
      }
      const plan = {
        product: { action: "existing", id: scope.product_id },
        product_variant: { action: "existing", id: scope.product_variant_id },
        retailer: { action: "existing", id: "12" },
        retailer_product: { action: "noop", id: scope.retailer_product_id },
        offer: { action: "verify_no_change", id: scope.offer_id, values: { price: row.price, shipping_cost: row.shipping_cost, total_price: (Number(row.price) + Number(row.shipping_cost)).toFixed(2), in_stock: true, url: scope.affiliate_url } },
        price_history: { action: "noop" },
        expected_state: { offer: { price: row.price, shipping_cost: row.shipping_cost, total_price: (Number(row.price) + Number(row.shipping_cost)).toFixed(2), in_stock: true, url: scope.affiliate_url, retailer_product_id: scope.retailer_product_id } },
      };
      plans.set(scope.offer_id, plan);
      return { report: { approvedRows: [{ importPlan: plan }] } };
    },
    writeDryRunArtifact: (rows, result, options) => {
      const plan = result.report.approvedRows[0].importPlan;
      if (plan.meta?.operation_type === "standard_import") {
        const written = writeDryRunArtifact(rows, result, options);
        const loaded = loadDryRunArtifact(options.artifactPath);
        assert.equal(loaded.artifactSha256, written.artifactSha256);
        assert.equal(loaded.artifact.plans[0].row_number, "2");
        assert.equal(loaded.artifact.source_rows[0].status, "planned");
        assert.equal(loaded.artifact.plans[0].resolved_plan.price_history.action, "create");
        return loaded;
      }
      return { artifact: { blocked_rows: [], plans: [{ plan_kind: "manual", retailer_id: "12", resolved_plan: plan }] }, artifactSha256: "a".repeat(64) };
    },
  });
  assert.equal(report.result, "PASS_WITH_REVIEW");
  assert.equal(report.approved_mapping_count, 237);
  assert.equal(report.executable_plan_count, 233);
  assert.equal(report.executed_plan_count, 0);
  assert.equal(report.review_row_count, 4);
  assert.equal(report.blocked_row_count, 0);
  assert.equal(report.identity_conflict_count, 1);
  assert.equal(report.commercial_change_count, 2);
  assert.equal(report.classification.VERIFY_NO_CHANGE, 233);
  assert.equal(report.classification.UPDATE_PRICE, 2);
  assert.deepEqual(report.review_rows.map((row) => row.offer_id), [commercialId, hardPriceId, conflictId, shippingId]);
  const shippingReview = report.review_rows.find(row => row.offer_id === shippingId);
  assert.equal(shippingReview.review_type, "POLICY_REVIEW");
  assert.equal(shippingReview.action, "MANUAL_REVIEW");
  assert.equal(shippingReview.reason, "SHIPPING_POLICY_DRIFT");
  assert.equal(Number(shippingReview.source_record_evidence.expected_offer.shipping_cost), 2.99);
  assert.equal(Number(shippingReview.source_record_evidence.observed_offer.shipping_cost), 2.50);
  assert.ok(report.semantic_source_rows.find(row => row.offer_id === shippingId).review_reasons.includes("SHIPPING_POLICY_DRIFT"));
  assert.equal(report.execution_offer_ids.includes(shippingId), false);
  assert.equal(report.execution_offer_ids.includes(commercialId), false);
  assert.equal(report.execution_offer_ids.includes(hardPriceId), false);
  assert.equal(report.execution_offer_ids.includes("2558"), true);
  assert.equal(report.review_rows.filter((row) => row.offer_id === hardPriceId).length, 1);
  assert.deepEqual(report.review_rows.find((row) => row.offer_id === hardPriceId), {
    offer_id: hardPriceId,
    action: "UPDATE_PRICE",
    review_type: "COMMERCIAL_CHANGE",
    reason: "HARD_PRICE_ANOMALY",
    price_change: { before_price: "149.00", proposed_price: "129.00", absolute_delta: "20.00", ratio: 20 / 149, ratio_hard_limit: 0.6, absolute_hard_limit: "20.00" },
  });
  const identityPrecedence = report.review_rows.find((row) => row.offer_id === conflictId);
  assert.equal(Number((conflictEvaluation.item_price.value - Number(conflictScope.price)).toFixed(2)), 20);
  assert.equal(identityPrecedence.review_type, "IDENTITY_CONFLICT");
  assert.notEqual(identityPrecedence.reason, "HARD_PRICE_ANOMALY");
  assert.equal(report.review_rows.find((row) => row.offer_id === commercialId).reason, undefined);
  assert.equal(plans.has(conflictId), false);
  assert.equal(fs.existsSync(path.join(testOut, "production-dry-run.json")), true);
  if (sharedReportBefore === null) assert.equal(fs.existsSync(sharedReport), false);
  else assert.deepEqual(fs.readFileSync(sharedReport), sharedReportBefore);
});

test("eBay automatic action contract keeps commercial changes in review", () => {
  const base = { price: "10.00", in_stock: true };
  const plan = (values) => ({ offer: { action: "update", values }, expected_state: { offer: base } });
  assert.equal(refreshActionForPlan({ offer: { action: "verify_no_change" } }), "VERIFY_NO_CHANGE");
  assert.equal(refreshActionForPlan(plan({ price: "11.00", in_stock: true })), "UPDATE_PRICE");
  assert.equal(refreshActionForPlan(plan({ price: "10.00", in_stock: false })), "UPDATE_STOCK");
  assert.equal(refreshActionForPlan(plan({ price: "11.00", in_stock: false })), "UPDATE_PRICE_AND_STOCK");
});

test("eBay offer-only repair accepts only an exact serialized mapping no-op", () => {
  const values = {
    external_product_id: "100", external_variant_id: "v1|100|200", external_sku: null,
    external_options: { "Pack Count": "12" }, external_name: "Test", external_slug: "test",
    external_gtin: "12345678", external_url: "https://www.ebay.co.uk/itm/100?var=200",
    match_method: "gtin", match_confidence: "100", product_variant_id: "2",
  };
  const plan = { retailer_product: { action: "update", values }, expected_state: { retailer_product: { id: "3", retailer_id: "12", product_id: "1", ...values } } };
  assert.equal(mappingUpdateIsSerializedNoop(plan), true);
  assert.equal(mappingUpdateIsSerializedNoop({ ...plan, retailer_product: { ...plan.retailer_product, values: { ...values, external_options: { "Pack Count": 12 } } } }), false);
  const missingIdentity = { ...values };
  delete missingIdentity.external_gtin;
  assert.equal(mappingUpdateIsSerializedNoop({ ...plan, retailer_product: { ...plan.retailer_product, values: missingIdentity } }), false);
  assert.equal(mappingUpdateIsSerializedNoop({ ...plan, retailer_product: { ...plan.retailer_product, values: { ...values, external_variant_id: "v1|100|201" } } }), false);

  const scoped = {
    product: { action: "existing", id: REFRESH_SCOPE.product_id },
    product_variant: { action: "existing", id: REFRESH_SCOPE.product_variant_id },
    retailer: { action: "existing", id: REFRESH_SCOPE.retailer_id },
    retailer_product: { action: "update", id: REFRESH_SCOPE.retailer_product_id, values },
    offer: { action: "update", id: REFRESH_SCOPE.offer_id },
    price_history: { action: "create" },
    expected_state: { retailer_product: { ...values } },
  };
  assert.equal(initialImporterPlanTargetsExactScope(REFRESH_SCOPE, scoped), true);
  const exactNoop = { ...scoped, offer: { action: "noop", id: REFRESH_SCOPE.offer_id }, price_history: { action: "noop" } };
  assert.equal(initialImporterPlanTargetsExactScope(REFRESH_SCOPE, exactNoop), true);
  assert.equal(initialImporterPlanTargetsExactScope(REFRESH_SCOPE, { ...exactNoop, retailer_product: { ...exactNoop.retailer_product, values: { ...values, external_variant_id: "v1|100|201" } } }), false);
  assert.equal(initialImporterPlanTargetsExactScope(REFRESH_SCOPE, { ...scoped, retailer_product: { action: "create", id: REFRESH_SCOPE.retailer_product_id, values } }), false);
  assert.equal(initialImporterPlanTargetsExactScope(REFRESH_SCOPE, { ...scoped, product: { action: "create", id: REFRESH_SCOPE.product_id } }), false);
  assert.equal(initialImporterPlanTargetsExactScope(REFRESH_SCOPE, { ...scoped, product_variant: { action: "existing", id: "999" } }), false);
  assert.equal(initialImporterPlanTargetsExactScope(REFRESH_SCOPE, { ...scoped, retailer: { action: "existing", id: "999" } }), false);
});

test("eBay refresh plan permits only noop or bounded update of offer 2558", () => {
  const plan = {
    product: { action: "existing", id: "1107" }, product_variant: { action: "existing", id: "2401" },
    retailer: { action: "existing", id: "12" }, retailer_product: { action: "noop", id: "2743" },
    offer: { action: "update", id: "2558", values: { price: "20.95", shipping_cost: "0", total_price: "20.95", in_stock: true, url: REFRESH_SCOPE.affiliate_url } },
    price_history: { action: "create" }, expected_state: { offer: { id: "2558", product_id: "1107", product_variant_id: "2401", price: "19.95", shipping_cost: "0", total_price: "19.95", in_stock: true, url: REFRESH_SCOPE.affiliate_url, retailer_product_id: "2743" } },
  };
  const loaded = { artifact: { blocked_rows: [], plans: [{ plan_kind: "manual", retailer_id: "12", resolved_plan: plan }] }, artifactSha256: "a".repeat(64) };
  assert.equal(validateRefreshPlan(REFRESH_SCOPE, loaded).hardPriceAnomaly, false);
  assert.throws(() => validateRefreshPlan(REFRESH_SCOPE, { ...loaded, artifact: { ...loaded.artifact, plans: [{ ...loaded.artifact.plans[0], resolved_plan: { ...plan, product: { action: "existing", id: "999" } } }] } }), /escaped/);
  const priced = (beforePrice, proposedPrice) => ({
    ...loaded,
    artifact: { ...loaded.artifact, plans: [{ ...loaded.artifact.plans[0], resolved_plan: {
      ...plan,
      offer: { ...plan.offer, values: { ...plan.offer.values, price: proposedPrice, total_price: proposedPrice } },
      expected_state: { ...plan.expected_state, offer: { ...plan.expected_state.offer, price: beforePrice, total_price: beforePrice } },
    } }] },
  });
  assert.equal(validateRefreshPlan(REFRESH_SCOPE, priced("30.00", "12.01")).hardPriceAnomaly, false);
  assert.equal(validateRefreshPlan(REFRESH_SCOPE, priced("30.00", "12.00")).hardPriceAnomaly, true);
  const absolute = validateRefreshPlan(REFRESH_SCOPE, priced("149.00", "129.00"));
  assert.equal(absolute.hardPriceAnomaly, true);
  assert.deepEqual(absolute.priceChange, { before_price: "149.00", proposed_price: "129.00", absolute_delta: "20.00", ratio: 20 / 149, ratio_hard_limit: 0.6, absolute_hard_limit: "20.00" });
  for (const price of ["0", "-1", "not-a-number"]) assert.throws(() => validateRefreshPlan(REFRESH_SCOPE, priced("19.95", price)), /invalid proposed price/);
  assert.throws(() => validateRefreshPlan(REFRESH_SCOPE, { ...loaded, artifact: { ...loaded.artifact, plans: [{ ...loaded.artifact.plans[0], resolved_plan: { ...plan, offer: { ...plan.offer, values: { ...plan.offer.values, url: "https://example.test/drift" } } } }] } }), /identity, URL or guarded stock policy/);
  assert.throws(() => validateRefreshPlan(REFRESH_SCOPE, { ...loaded, artifact: { ...loaded.artifact, plans: [{ ...loaded.artifact.plans[0], resolved_plan: { ...plan, offer: { ...plan.offer, values: { ...plan.offer.values, in_stock: false } } } }] } }), /identity, URL or guarded stock policy/);
  const fresh = { ...loaded, artifact: { ...loaded.artifact, environment_marker: "production", created_at: "2026-08-17T10:00:00.000Z" } };
  assert.throws(() => validatePreparedArtifact(REFRESH_SCOPE, fresh, new Date("2026-08-17T10:14:59.000Z")), /Only VERIFY_NO_CHANGE/);
  const verified = { ...fresh, artifact: { ...fresh.artifact, plans: [{ ...fresh.artifact.plans[0], resolved_plan: { ...plan, offer: { ...plan.offer, action: "verify_no_change", values: { ...plan.offer.values, price: "19.95", total_price: "19.95" } }, price_history: { action: "noop" } } }] } };
  assert.equal(validatePreparedArtifact(REFRESH_SCOPE, verified, new Date("2026-08-17T10:14:59.000Z")).entry.resolved_plan.offer.id, "2558");
  assert.throws(() => validatePreparedArtifact(REFRESH_SCOPE, { ...verified, artifact: { ...verified.artifact, plans: [{ ...verified.artifact.plans[0], resolved_plan: priced("149.00", "129.00").artifact.plans[0].resolved_plan }] } }, new Date("2026-08-17T10:14:59.000Z")), /Only VERIFY_NO_CHANGE/);
  assert.throws(() => validatePreparedArtifact(REFRESH_SCOPE, verified, new Date("2026-08-17T10:15:01.000Z")), /not fresh/);
  const { confirmedPricePolicyFor } = require("./lib/retailer-offer-sync/classifier");
  const policy = confirmedPricePolicyFor({ id: 12, slug: "ebay-uk" }, "production", "atomic-offer");
  const independent = structuredClone(fresh);
  const entry = independent.artifact.plans[0];
  entry.plan_kind = "feed";
  entry.resolved_plan.meta = { source_captured_at: "2026-08-17T10:00:00Z" };
  entry.resolved_plan.expected_state.retailer_product = {
    external_product_id: REFRESH_SCOPE.external_product_id, external_variant_id: REFRESH_SCOPE.external_variant_id,
  };
  const proof = { offer_id: REFRESH_SCOPE.offer_id, artifact_sha256: independent.artifactSha256,
    first_captured_at: "2026-08-17T10:00:00.000Z", second_captured_at: "2026-08-17T10:01:00Z",
    observation_sha256: "b".repeat(64), policy_fingerprint: policy.policy_fingerprint };
  const now = new Date("2026-08-17T10:01:30Z");
  assert.equal(validatePreparedArtifact(REFRESH_SCOPE, independent, now, proof).approval_expires_at, "2026-08-17T10:15:00.000Z");
  for (const invalid of [
    { offer_id: "2650" }, { artifact_sha256: "c".repeat(64) }, { policy_fingerprint: "d".repeat(64) },
    { first_captured_at: "2026-08-17T10:00:00.001Z" }, { second_captured_at: "2026-08-17T10:02:00Z" },
  ]) assert.throws(() => validatePreparedArtifact(REFRESH_SCOPE, independent, now, { ...proof, ...invalid }), /invalid or expired/);
  assert.throws(() => validatePreparedArtifact(REFRESH_SCOPE, independent, new Date("2026-08-17T10:15:00Z"), proof), /invalid or expired/);
  entry.resolved_plan.offer.values.shipping_cost = "1";
  entry.resolved_plan.offer.values.total_price = "21.95";
  assert.throws(() => validatePreparedArtifact(REFRESH_SCOPE, independent, now, proof), /invalid or expired/);
});

test("eBay hard-price isolation is generic and contains no offer-2560 runtime branch", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts/ebay-offer-refresh.js"), "utf8");
  assert.doesNotMatch(source, /if\s*\([^)]*offer_id\s*===\s*["']2560["']/);
  assert.doesNotMatch(source, /if\s*\([^)]*offerId\s*===\s*["']2560["']/);
  assert.match(source, /ratio\s*>=\s*HARD_PRICE_RATIO_LIMIT\s*\|\|\s*absolute\s*>=\s*HARD_PRICE_ABSOLUTE_LIMIT/);
});

test("eBay scheduled execution preserves proof, exact row, receipt and expiry through the existing writer", async t => {
  const scope = REFRESH_SCOPE;
  const now = new Date("2026-08-17T10:02:00Z");
  const capture = "2026-08-17T10:00:00Z";
  const old = { retailer_product_id: scope.retailer_product_id, price: "19.95", shipping_cost: "0.00",
    total_price: "19.95", url: scope.affiliate_url, in_stock: true, last_checked_at: "2026-08-16T10:00:00Z" };
  const mapping = { external_product_id: scope.external_product_id, external_variant_id: scope.external_variant_id, external_url: scope.external_url };
  const plan = { meta: { source_captured_at: capture },
    product: { action: "existing", id: scope.product_id }, product_variant: { action: "existing", id: scope.product_variant_id },
    retailer: { action: "existing", id: scope.retailer_id }, retailer_product: { action: "noop", id: scope.retailer_product_id, values: mapping },
    offer: { action: "update", id: scope.offer_id, values: { ...old, price: "22.95", total_price: "22.95", last_checked_at: capture } },
    price_history: { action: "create" }, expected_state: { offer: old, retailer_product: mapping },
  };
  const entry = { operation_type: "standard_import", plan_kind: "feed", retailer_id: scope.retailer_id, resolved_plan: plan };
  const artifact = { artifactSha256: "a".repeat(64), artifact: {
    environment_marker: "production", created_at: capture, blocked_rows: [], plans: [entry],
  } };
  const semantic = buildSemanticPlanRows([{ offer_id: scope.offer_id, action: "UPDATE_PRICE", confirmed_price: true,
    approved: { entry } }], [], []).executable[0];
  const { confirmedPricePolicyFor } = require("./lib/retailer-offer-sync/classifier");
  const policy = confirmedPricePolicyFor({ id: 12, slug: "ebay-uk" }, "production", "atomic-offer");
  const proof = { offer_id: scope.offer_id, artifact_sha256: artifact.artifactSha256,
    first_captured_at: capture, second_captured_at: "2026-08-17T10:01:00Z",
    observation_sha256: "b".repeat(64), policy_fingerprint: policy.policy_fingerprint };
  const env = { GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/main", GITHUB_EVENT_NAME: "schedule",
    GITHUB_RUN_ATTEMPT: "1", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_SHA: "c".repeat(40) };
  const manifest = { commit_sha: env.GITHUB_SHA, review_rows: [], price_confirmations: [proof], confirmed_price_plans: [semantic],
    source_row_fingerprints: [{ offer_id: scope.offer_id, semantic_fingerprint: proof.observation_sha256 }],
    plan_row_fingerprints: [{ offer_id: scope.offer_id, semantic_fingerprint: canonicalHash(semantic) }],
  };
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-independent-price-"));
  t.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  const received = [];
  const dependencies = { outDir, now, env, loadPendingBatch: () => ({ executable: new Set([scope.offer_id]), manifest }),
    loadDryRunArtifact: () => artifact, executePlan: async item => {
      received.push(item);
      return { offer_id: scope.offer_id, price_history_id: "101" };
    } };
  const options = { target: "production", mode: "execute-apply" };
  const result = await runRefresh(options, dependencies);
  assert.equal(received.length, 1);
  assert.equal(received[0].approval_expires_at, "2026-08-17T10:15:00.000Z");
  assert.equal(result.expected_deltas.row_count_deltas.price_history, 1);
  assert.equal(result.expected_deltas.logical_field_deltas.offer_price_updates, 1);
  assert.equal(result.expected_deltas.logical_field_deltas.offer_stock_updates, 0);
  await assert.rejects(runRefresh(options, { ...dependencies, env: { ...env, GITHUB_RUN_ATTEMPT: "2" } }), /scheduled source binding/);
  manifest.source_row_fingerprints[0].semantic_fingerprint = "d".repeat(64);
  await assert.rejects(runRefresh(options, dependencies), /scheduled source binding/);
  assert.equal(received.length, 1);
});

test("eBay schedules exact restocks after independent native delivery observations", async t => {
  const scope = REFRESH_SCOPE;
  const env = { GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/main", GITHUB_EVENT_NAME: "schedule",
    GITHUB_RUN_ATTEMPT: "1", GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_SHA: "c".repeat(40) };
  const config = { marketplace_id: "EBAY_GB", postcode: "SW1A 1AA" };
  const shipping = { deliveryOptions: ["SHIP_TO_HOME"], estimatedAvailabilityStatus: "IN_STOCK" };
  const available = item({
    itemId: scope.external_variant_id, legacyItemId: scope.external_product_id,
    gtin: scope.gtin, brand: scope.brand, title: "Trec Nutrition Creatine Monohydrate Taurine Unflavoured 400g Powder",
    localizedAspects: [{ name: "Flavour", value: "Unflavoured" }, { name: "Size", value: "400g" }, { name: "Formulation", value: "Powder" }],
    itemWebUrl: scope.direct_url, itemAffiliateWebUrl: scope.affiliate_url,
    price: { value: scope.price, currency: "GBP" }, shippingOptions: [{ shippingCost: { value: scope.shipping_cost, currency: "GBP" } }],
    seller: { ...item().seller, username: scope.seller_username || item().seller.username },
    estimatedAvailabilities: [shipping],
  });
  const mapping = { id: scope.retailer_product_id, retailer_id: "12", product_id: scope.product_id,
    product_variant_id: scope.product_variant_id, external_product_id: scope.external_product_id,
    external_variant_id: scope.external_variant_id, external_url: scope.external_url,
    updated_at: "2026-08-16T10:00:00Z" };
  const before = { id: scope.offer_id, retailer_id: "12", product_id: scope.product_id, product_variant_id: scope.product_variant_id,
    retailer_product_id: mapping.id, price: scope.price, shipping_cost: scope.shipping_cost,
    total_price: (Number(scope.price) + Number(scope.shipping_cost)).toFixed(2), in_stock: false, url: scope.affiliate_url, last_checked_at: "2026-08-16T10:00:00Z" };
  const plan = { product: { action: "existing", id: scope.product_id },
    product_variant: { action: "existing", id: scope.product_variant_id }, retailer: { action: "existing", id: "12" },
    retailer_product: { action: "noop", id: mapping.id }, offer: { action: "update", id: scope.offer_id },
    price_history: { action: "noop" }, expected_state: {
      product: { id: scope.product_id, name: scope.product_name, is_active: true, product_format: scope.product_format },
      product_variant: { id: scope.product_variant_id, product_id: scope.product_id, is_active: true, product_format: scope.product_format },
      retailer: { id: "12", slug: "ebay-uk", name: "eBay UK", website: "https://www.ebay.co.uk" },
      retailer_product: mapping, offer: before,
    } };
  const response = value => ({ status: 200, ok: true, json: async () => value });
  const first = await buildRefreshSource(scope, config, async () => response(available), "test-token");
  assert.equal(classifyContinuity(scope, first).tier, "live_exact_gtin");
  const evaluations = new Map(REFRESH_SCOPES.map(row => [row.offer_id, row === scope ? first : {
    continuity: { eligible: false, tier: "blocked" }, item_id: row.external_variant_id, blockers: ["GTIN_MISMATCH"], review_reasons: [],
  }]));
  const prepare = async (testContext, second, { firstObservation = first, importPlan = plan } = {}) => {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-confirmed-restock-"));
    testContext.after(() => fs.rmSync(outDir, { recursive: true, force: true }));
    let independentReads = 0;
    const sourceEvaluations = new Map(evaluations).set(scope.offer_id, firstObservation);
    const report = await runRefresh({ target: "production", mode: "prepare-apply" }, { outDir, env, config, token: "test-token", evaluations: sourceEvaluations,
      runImportRows: async () => ({ report: { approvedRows: [{ importPlan }] } }),
      fetchImpl: async (url, options) => {
        assert.equal(decodeURIComponent(new URL(url).pathname.split("/").at(-1)), scope.external_variant_id);
        assert.equal(options.cache, "no-store");
        independentReads++;
        await new Promise(resolve => setTimeout(resolve, 5));
        return second;
      },
    });
    assert.equal(independentReads, 1);
    return { report, outDir };
  };
  const { report, outDir } = await prepare(t, response(available));
  assert.deepEqual(report.execution_offer_ids, [scope.offer_id]);
  assert.equal(report.restock_confirmations[0].availability_status, "IN_STOCK");
  assert.equal(report.review_row_count, REFRESH_SCOPES.length - 1);
  const executed = [];
  const options = { target: "production", mode: "execute-apply" };
  const dependencies = { outDir, env, executePlan: async approved => {
    executed.push(approved);
    return { offer_id: scope.offer_id, price_history_id: null };
  } };
  await assert.rejects(runRefresh(options, { ...dependencies, env: { ...env, GITHUB_RUN_ATTEMPT: "2" } }), /scheduled source binding/);
  const result = await runRefresh(options, dependencies);
  assert.equal(executed.length, 1);
  assert.equal(executed[0].confirmed_action, "UPDATE_STOCK");
  assert.equal(executed[0].approval_expires_at, new Date(Date.parse(report.restock_confirmations[0].first_captured_at) + 900_000).toISOString());
  assert.equal(executed[0].entry.resolved_plan.offer.values.in_stock, true);
  assert.equal(result.expected_deltas.logical_field_deltas.offer_stock_updates, 1);
  assert.equal(result.expected_deltas.logical_field_deltas.offer_price_updates, 0);
  assert.equal(result.expected_deltas.logical_field_deltas.offer_shipping_updates, 0);
  assert.equal(result.expected_deltas.row_count_deltas.price_history, 0);
  await assert.rejects(runRefresh(options, { ...dependencies, executePlan: async () => ({ offer_id: "999" }) }), /restock receipt is incomplete/);

  for (const [name, second] of [
    ["missing delivery status", response({ ...available, estimatedAvailabilities: [] })],
    ["pickup only", response({ ...available, estimatedAvailabilities: [{ ...shipping, deliveryOptions: ["PICKUP_IN_STORE"] }] })],
    ["out of stock", response({ ...available, estimatedAvailabilities: [{ ...shipping, estimatedAvailabilityStatus: "OUT_OF_STOCK" }] })],
    ["ambiguous delivery stock", response({ ...available, estimatedAvailabilities: [shipping, { ...shipping, estimatedAvailabilityStatus: "OUT_OF_STOCK" }] })],
    ["delivery price drift", response({ ...available, shippingOptions: [{ shippingCost: { value: "5.00", currency: "GBP" } }] })],
    ["native price treatment appears", response({ ...available, marketingPrice: {
      originalPrice: { value: "35.00", currency: "GBP" }, priceTreatment: "LIST_PRICE",
    } })],
    ["coupon availability changes", response({ ...available, availableCoupons: true })],
    ["missing native listing", { status: 404, ok: false }],
  ]) {
    await t.test(name, async child => {
      const { report: rejected } = await prepare(child, second);
      assert.equal(rejected.executable_plan_count, 0);
      assert.equal(rejected.restock_confirmations, undefined);
      assert.ok(rejected.review_rows.some(row => row.offer_id === scope.offer_id && row.action === "UPDATE_STOCK"));
    });
  }

  await t.test("only stable promotion terms qualify an ordinary price change", async child => {
    const regular = Number(scope.price) + 1;
    const importPlan = structuredClone(plan);
    importPlan.expected_state.offer = { ...before, price: regular.toFixed(2),
      total_price: (regular + Number(scope.shipping_cost)).toFixed(2), in_stock: true };
    importPlan.price_history = { action: "create" };
    const promotion = { ...available, marketingPrice: {
      originalPrice: { value: regular.toFixed(2), currency: "GBP" },
      discountAmount: { value: "1.00", currency: "GBP" }, priceTreatment: "LIST_PRICE",
    } };
    const firstObservation = await buildRefreshSource(scope, config, async () => response(promotion), "test-token");
    const options = { firstObservation, importPlan };
    const { report: confirmed } = await prepare(child, response(promotion), options);
    assert.equal(confirmed.price_confirmations.length, 1);
    assert.deepEqual(confirmed.execution_offer_ids, [scope.offer_id]);

    const drift = { ...promotion, marketingPrice: { ...promotion.marketingPrice,
      originalPrice: { value: (regular + 1).toFixed(2), currency: "GBP" },
      discountAmount: { value: "2.00", currency: "GBP" },
    } };
    const { report: unconfirmed } = await prepare(child, response(drift), options);
    assert.equal(unconfirmed.executable_plan_count, 0);
    assert.equal(unconfirmed.price_confirmations, undefined);
    assert.ok(unconfirmed.review_rows.some(row => row.offer_id === scope.offer_id && row.action === "UPDATE_PRICE"));
  });
});

test("approved eBay price binding canonicalizes decimal scale while rejecting real drift", () => {
  const evidence = Object.fromEntries([
    "workflow_run_id", "artifact_id", "artifact_digest", "contract_sha256",
    "report_sha256", "artifact_content_sha256", "source_fingerprint",
    "review_scope_fingerprint",
  ].map((field) => [field, field]));
  const fixture = ({ offerId, reviewId, sourcePrice, planPrice }) => {
    const scope = REFRESH_SCOPES.find((candidate) => candidate.offer_id === offerId);
    assert.ok(scope, `missing fixture scope for review ${reviewId}`);
    const numericPrice = Number(planPrice);
    const evaluation = {
      item_id: scope.external_variant_id,
      legacy_item_id: scope.external_product_id,
      returned_gtin: scope.gtin,
      decision: "AUTO_ELIGIBLE",
      blockers: [],
      review_reasons: [],
      continuity: { eligible: true, tier: "live_exact_gtin" },
      seller: { username: "exact-business-seller", account_type: "BUSINESS" },
      affiliate_ready: true,
      affiliate_url: scope.affiliate_url,
      item_price: { value: numericPrice, currency: "GBP" },
      uk_shipping: { value: 0, currency: "GBP" },
      delivered_price: { value: numericPrice, currency: "GBP" },
    };
    const review = {
      id: reviewId,
      offer_id: offerId,
      review_kind: "COMMERCIAL_CHANGE",
      operation_type: "UPDATE_PRICE",
      reason_codes: "PRICE_CHANGE",
      source_price: sourcePrice,
      source_row_fingerprint: canonicalHash(buildSemanticSourceRows([scope], [evaluation])[0]),
      plan_fingerprint: "b".repeat(64),
      source_evidence: evidence,
    };
    return { evaluation, plan: { offer: { values: { price: planPrice } } }, review };
  };

  for (const sample of [
    { reviewId: "3315", offerId: "2543", sourcePrice: 18.5, planPrice: "18.50" },
    { reviewId: "3316", offerId: "2601", sourcePrice: 18.5, planPrice: "18.50" },
    { reviewId: "3317", offerId: "2603", sourcePrice: 32.2, planPrice: "32.20" },
    { reviewId: "3320", offerId: "2715", sourcePrice: 8.6, planPrice: "8.60" },
    { reviewId: "1029", offerId: "2774", sourcePrice: 10.99, planPrice: "10.99" },
  ]) {
    const { review, plan, evaluation } = fixture(sample);
    assert.doesNotThrow(() => assertCommercialEvidence(review, plan, evaluation), `review ${sample.reviewId}`);
  }

  for (const sample of [
    { reviewId: "price-drift-18", offerId: "2543", sourcePrice: 18.49, planPrice: "18.50" },
    { reviewId: "price-drift-32", offerId: "2603", sourcePrice: 32.21, planPrice: "32.20" },
    { reviewId: "price-drift-8", offerId: "2715", sourcePrice: 8.61, planPrice: "8.60" },
  ]) {
    const { review, plan, evaluation } = fixture(sample);
    assert.throws(() => assertCommercialEvidence(review, plan, evaluation), /APPROVED_PRICE_DRIFT/);
  }

  const exact = fixture({ reviewId: "source-fingerprint", offerId: "2603", sourcePrice: 32.2, planPrice: "32.20" });
  assert.throws(() => assertCommercialEvidence({ ...exact.review, source_row_fingerprint: "f".repeat(64) }, exact.plan, exact.evaluation), /SOURCE_FINGERPRINT_DRIFT/);

  const workerSource = fs.readFileSync(path.join(process.cwd(), "scripts/automation-review-ebay-worker.js"), "utf8");
  assert.doesNotMatch(workerSource, /(?:3315|3316|3317|3320|2543|2601|2603|2715)/);
});

test("owner-approved hard-price execution remains bound to exact review, source, before and proposed state", () => {
  const scope = REFRESH_SCOPES.find((candidate) => candidate.offer_id === "2560");
  const evaluation = {
    item_id: scope.external_variant_id,
    legacy_item_id: scope.external_product_id,
    returned_gtin: null,
    decision: "REVIEW",
    blockers: [],
    review_reasons: ["RETURNED_GTIN_UNPROVEN", "SIZE_UNPROVEN"],
    continuity: { eligible: true, tier: "sealed_owner_reviewed_missing_gtin_continuity" },
    seller: { username: "snober_trade_ltd", account_type: "BUSINESS" },
    affiliate_ready: true,
    affiliate_url: scope.affiliate_url,
    item_price: { value: 129, currency: "GBP" },
    uk_shipping: { value: 0, currency: "GBP" },
    delivered_price: { value: 129, currency: "GBP" },
  };
  const mapping = { id: scope.retailer_product_id, retailer_id: "12", product_id: scope.product_id, product_variant_id: scope.product_variant_id, external_product_id: scope.external_product_id, external_variant_id: scope.external_variant_id, external_url: scope.external_url };
  const before = { id: scope.offer_id, retailer_product_id: scope.retailer_product_id, product_id: scope.product_id, product_variant_id: scope.product_variant_id, price: "149.00", shipping_cost: "0.00", total_price: "149.00", in_stock: true, url: scope.affiliate_url };
  const proposed = { price: "129.00", shipping_cost: "0.00", total_price: "129.00", in_stock: true, url: scope.affiliate_url };
  const plan = { offer: { action: "update", id: scope.offer_id, values: proposed }, price_history: { action: "create" }, expected_state: { offer: before, retailer_product: mapping } };
  const sourceRow = buildSemanticSourceRows([scope], [evaluation])[0];
  const review = {
    offer_id: scope.offer_id,
    retailer_product_id: scope.retailer_product_id,
    review_kind: "COMMERCIAL_CHANGE",
    operation_type: "UPDATE_PRICE",
    reason_codes: "HARD_PRICE_ANOMALY",
    source_price: "129.00",
    source_row_fingerprint: canonicalHash(sourceRow),
    plan_fingerprint: "b".repeat(64),
    before_state: { offer_id: scope.offer_id, retailer_product_id: scope.retailer_product_id, product_id: scope.product_id, product_variant_id: scope.product_variant_id, price: "149.00", shipping_cost: "0.00", total_price: "149.00", in_stock: true, url: scope.affiliate_url, external_url: scope.external_url, external_product_id: scope.external_product_id, external_variant_id: scope.external_variant_id },
    proposed_state: { offer: proposed },
    source_evidence: Object.fromEntries(["workflow_run_id", "artifact_id", "artifact_digest", "contract_sha256", "report_sha256", "artifact_content_sha256", "source_fingerprint", "review_scope_fingerprint"].map((field) => [field, field])),
  };
  const deltas = expectedEbayReviewDeltas(plan);
  assert.equal(deltas.logical_field_deltas.offer_price_updates, 1);
  assert.equal(deltas.row_count_deltas.price_history, 1);
  assert.doesNotThrow(() => assertCommercialEvidence(review, plan, evaluation));
  assert.doesNotThrow(() => assertHardPriceReviewExecution({ ...review, source_price: 129 }, plan));
  assert.throws(() => assertHardPriceReviewExecution({ ...review, source_price: 128.99 }, plan), /APPROVED_PRICE_DRIFT/);
  assert.doesNotThrow(() => assertHardPriceReviewExecution({ ...review, reason_codes: "PRICE_CHANGE" }, { offer: { action: "noop" } }));
  assert.throws(() => assertHardPriceReviewExecution({ ...review, operation_type: "UPDATE_STOCK" }, plan), /HARD_PRICE_REVIEW_OPERATION_INVALID/);
  assert.throws(() => assertHardPriceReviewExecution(review, { ...plan, price_history: { action: "noop" } }), /HARD_PRICE_REVIEW_OPERATION_INVALID/);
  assert.throws(() => assertHardPriceReviewExecution({ ...review, before_state: { ...review.before_state, external_variant_id: "wrong-identity" } }, plan), /HARD_PRICE_REVIEW_IDENTITY_DRIFT/);
  assert.throws(() => assertHardPriceReviewExecution({ ...review, proposed_state: null }, plan), /HARD_PRICE_REVIEW_STATE_MISSING/);
  assert.throws(() => assertHardPriceReviewExecution({ ...review, before_state: { ...review.before_state, price: "148.00" } }, plan), /HARD_PRICE_REVIEW_BEFORE_STATE_DRIFT/);
  assert.throws(() => assertHardPriceReviewExecution({ ...review, proposed_state: { offer: { ...proposed, price: "128.00" } } }, plan), /HARD_PRICE_REVIEW_PROPOSED_STATE_DRIFT/);
  const shippingPlan = { ...plan, offer: { ...plan.offer, values: { ...proposed, shipping_cost: "1.00", total_price: "130.00" } } };
  const shippingReview = { ...review, proposed_state: { offer: shippingPlan.offer.values } };
  assert.throws(() => assertHardPriceReviewExecution(shippingReview, shippingPlan), /HARD_PRICE_REVIEW_EXTRA_COMMERCIAL_CHANGE/);
  const belowThresholdBefore = { ...before, price: "80.00", total_price: "80.00" };
  const belowThresholdAfter = { ...proposed, price: "70.00", total_price: "70.00" };
  const belowThresholdPlan = { ...plan, expected_state: { ...plan.expected_state, offer: belowThresholdBefore }, offer: { ...plan.offer, values: belowThresholdAfter } };
  const belowThresholdReview = { ...review, source_price: "70.00", before_state: { ...review.before_state, price: "80.00", total_price: "80.00" }, proposed_state: { offer: belowThresholdAfter } };
  assert.throws(() => assertHardPriceReviewExecution(belowThresholdReview, belowThresholdPlan), /HARD_PRICE_REVIEW_THRESHOLD_MISMATCH/);
  assert.throws(() => assertCommercialEvidence(review, plan, { ...evaluation, item_price: { value: 128, currency: "GBP" }, delivered_price: { value: 128, currency: "GBP" } }), /SOURCE_FINGERPRINT_DRIFT/);
});

test("owner-approved combined eBay decision binds one atomic price-and-stock transition end to end", () => {
  for (const fixtureOfferId of ["2749", "2769", "2774"]) {
    const fixtureScope = REFRESH_SCOPES.find((candidate) => candidate.offer_id === fixtureOfferId);
    assert.ok(fixtureScope);
    const fixturePlan = { offer: { action: "update", values: { price: "19.50", shipping_cost: "0.00", total_price: "19.50", in_stock: true, url: fixtureScope.affiliate_url } }, price_history: { action: "create" }, expected_state: { offer: { price: "21.00", shipping_cost: "0.00", total_price: "21.00", in_stock: false, url: fixtureScope.affiliate_url } } };
    assert.equal(refreshActionForPlan(fixturePlan), "UPDATE_PRICE_AND_STOCK");
    assert.equal(expectedEbayReviewDeltas(fixturePlan).logical_field_deltas.offer_price_updates, 1);
    assert.equal(expectedEbayReviewDeltas(fixturePlan).logical_field_deltas.offer_stock_updates, 1);
  }
  const scope = REFRESH_SCOPES.find((candidate) => candidate.offer_id === "2749");
  assert.ok(scope);
  const evaluation = {
    item_id: scope.external_variant_id,
    legacy_item_id: scope.external_product_id,
    returned_gtin: scope.gtin,
    decision: "AUTO_ELIGIBLE",
    blockers: [],
    review_reasons: [],
    continuity: { eligible: true, tier: "live_exact_gtin" },
    seller: { username: "exact-business-seller", account_type: "BUSINESS" },
    affiliate_ready: true,
    affiliate_url: scope.affiliate_url,
    item_price: { value: 19.5, currency: "GBP" },
    uk_shipping: { value: 0, currency: "GBP" },
    delivered_price: { value: 19.5, currency: "GBP" },
  };
  const mapping = { id: scope.retailer_product_id, retailer_id: scope.retailer_id, product_id: scope.product_id, product_variant_id: scope.product_variant_id, external_product_id: scope.external_product_id, external_variant_id: scope.external_variant_id, external_url: scope.external_url };
  const before = { id: scope.offer_id, retailer_product_id: scope.retailer_product_id, product_id: scope.product_id, product_variant_id: scope.product_variant_id, price: "21.00", shipping_cost: "0.00", total_price: "21.00", in_stock: false, url: scope.affiliate_url };
  const proposed = { price: "19.50", shipping_cost: "0.00", total_price: "19.50", in_stock: true, url: scope.affiliate_url };
  const plan = {
    product: { action: "existing", id: scope.product_id }, product_variant: { action: "existing", id: scope.product_variant_id },
    retailer: { action: "existing", id: scope.retailer_id }, retailer_product: { action: "noop", id: scope.retailer_product_id },
    offer: { action: "update", id: scope.offer_id, values: proposed }, price_history: { action: "create" },
    expected_state: { offer: before, retailer_product: mapping },
  };
  const sourceRow = buildSemanticSourceRows([scope], [evaluation])[0];
  const review = {
    retailer_id: scope.retailer_id, offer_id: scope.offer_id, retailer_product_id: scope.retailer_product_id,
    current_product_id: scope.product_id, current_variant_id: scope.product_variant_id,
    review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_PRICE_AND_STOCK", reason_codes: "PRICE_AND_STOCK_CHANGE",
    source_price: "19.50", source_row_fingerprint: canonicalHash(sourceRow), plan_fingerprint: "c".repeat(64),
    before_state: { offer_id: scope.offer_id, retailer_product_id: scope.retailer_product_id, product_id: scope.product_id, product_variant_id: scope.product_variant_id, price: before.price, shipping_cost: before.shipping_cost, total_price: before.total_price, in_stock: before.in_stock, url: before.url, external_url: scope.external_url, external_product_id: scope.external_product_id, external_variant_id: scope.external_variant_id },
    proposed_state: { offer: proposed },
    source_evidence: Object.fromEntries(["workflow_run_id", "artifact_id", "artifact_digest", "contract_sha256", "report_sha256", "artifact_content_sha256", "source_fingerprint", "review_scope_fingerprint"].map((field) => [field, field])),
  };
  assert.deepEqual(expectedEbayReviewDeltas(plan), {
    logical_field_deltas: { offer_price_updates: 1, offer_stock_updates: 1, offer_shipping_updates: 0, offer_total_updates: 1, offer_url_updates: 0, mapping_url_updates: 0, last_checked_at_updates: 1 },
    row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 1 },
  });
  assert.doesNotThrow(() => assertCombinedPriceStockReviewExecution(review, plan, evaluation, review.plan_fingerprint));
  assert.doesNotThrow(() => assertCommercialEvidence(review, plan, evaluation, review.plan_fingerprint));
  assert.throws(() => assertCombinedPriceStockReviewExecution(review, plan, evaluation, "d".repeat(64)), /COMBINED_REVIEW_PLAN_FINGERPRINT_DRIFT/);
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, reason_codes: "PRICE_CHANGE" }, plan, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_OPERATION_INVALID/);
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, current_variant_id: "wrong-variant" }, plan, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_IDENTITY_DRIFT/);
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, before_state: { ...review.before_state, price: "20.00" } }, plan, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_BEFORE_STATE_DRIFT/);
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, proposed_state: { offer: { ...proposed, in_stock: false } } }, plan, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_PROPOSED_STATE_DRIFT/);
  assert.throws(() => assertCombinedPriceStockReviewExecution(review, { ...plan, price_history: { action: "noop" } }, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_OPERATION_INVALID/);
  const shippingProposed = { ...proposed, shipping_cost: "1.00", total_price: "20.50" };
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, proposed_state: { offer: shippingProposed } }, { ...plan, offer: { ...plan.offer, values: shippingProposed } }, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_EXTRA_COMMERCIAL_CHANGE/);
  const urlProposed = { ...proposed, url: "https://example.test/unreviewed-url" };
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, proposed_state: { offer: urlProposed } }, { ...plan, offer: { ...plan.offer, values: urlProposed } }, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_EXTRA_COMMERCIAL_CHANGE/);
  const priceOnlyBefore = { ...before, in_stock: true };
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, before_state: { ...review.before_state, in_stock: true } }, { ...plan, expected_state: { ...plan.expected_state, offer: priceOnlyBefore } }, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_DELTA_INVALID/);
  const stockOnlyBefore = { ...before, price: proposed.price, total_price: proposed.total_price };
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, before_state: { ...review.before_state, price: proposed.price, total_price: proposed.total_price } }, { ...plan, expected_state: { ...plan.expected_state, offer: stockOnlyBefore } }, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_DELTA_INVALID/);
  assert.throws(() => assertCombinedPriceStockReviewExecution(review, plan, { ...evaluation, item_price: { value: 19.49, currency: "GBP" } }, review.plan_fingerprint), /COMBINED_REVIEW_SOURCE_DRIFT/);

  assert.doesNotThrow(() => assertEbayReviewApplyResult({ offer_id: scope.offer_id, price_history_id: "991" }, "UPDATE_PRICE_AND_STOCK", scope.offer_id));
  assert.throws(() => assertEbayReviewApplyResult({ offer_id: scope.offer_id, price_history_id: null }, "UPDATE_PRICE_AND_STOCK", scope.offer_id), /APPLY_RESULT_SCOPE_DRIFT/);
  assert.doesNotThrow(() => assertEbayReviewApplyResult({ offer_id: scope.offer_id, price_history_id: "992" }, "UPDATE_PRICE", scope.offer_id));
  assert.doesNotThrow(() => assertEbayReviewApplyResult({ offer_id: scope.offer_id, price_history_id: null }, "UPDATE_STOCK", scope.offer_id));
  assert.doesNotThrow(() => assertEbayReviewApplyResult({ offer_id: scope.offer_id, price_history_id: null }, "VERIFY_NO_CHANGE", scope.offer_id));
  const postflight = { result: "PASS", price_change_count: 1, stock_change_count: 1, shipping_change_count: 0, total_change_count: 1, offer_url_change_count: 0, mapping_url_change_count: 0, freshness_change_count: 1, price_history_delta: 1 };
  assert.doesNotThrow(() => assertEbayReviewPostflight(postflight, plan));
  assert.throws(() => assertEbayReviewPostflight({ ...postflight, stock_change_count: 0 }, plan), /POSTFLIGHT_STOCK_DRIFT/);
  const noChangePlan = { offer: { action: "verify_no_change", values: proposed }, price_history: { action: "noop" }, expected_state: { offer: proposed } };
  assert.doesNotThrow(() => assertEbayReviewIdempotency({ approved: { entry: { resolved_plan: noChangePlan } } }));
  assert.throws(() => assertEbayReviewIdempotency({ approved: { entry: { resolved_plan: plan } } }), /IDEMPOTENCY_FAILED/);

  const workerSource = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-ebay-worker.js"), "utf8");
  assert.doesNotMatch(workerSource, /\b(?:2749|2769|2774)\b/);
});

test("combined worker compares only the fresh affiliate destination semantically", () => {
  const planUrl = "https://www.ebay.co.uk:444/itm/generic-worker?campid=1&mkevt=1&tag=alpha&tag=beta";
  const before = { id: "offer-fixture", retailer_product_id: "mapping-fixture", product_id: "product-fixture", product_variant_id: "variant-fixture", price: "20.00", shipping_cost: "0.00", total_price: "20.00", in_stock: false, url: planUrl };
  const proposed = { price: "19.00", shipping_cost: "0.00", total_price: "19.00", in_stock: true, url: planUrl };
  const mapping = { id: "mapping-fixture", retailer_id: "12", product_id: "product-fixture", product_variant_id: "variant-fixture", external_product_id: "external-product", external_variant_id: "external-variant", external_url: "https://www.ebay.co.uk/itm/generic-worker" };
  const plan = {
    product: { action: "existing", id: "product-fixture" },
    product_variant: { action: "existing", id: "variant-fixture" },
    retailer: { action: "existing", id: "12" },
    retailer_product: { action: "noop", id: "mapping-fixture" },
    offer: { action: "update", id: "offer-fixture", values: proposed },
    price_history: { action: "create" },
    expected_state: { offer: before, retailer_product: mapping },
  };
  const review = {
    retailer_id: "12", offer_id: "offer-fixture", retailer_product_id: "mapping-fixture",
    current_product_id: "product-fixture", current_variant_id: "variant-fixture",
    review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_PRICE_AND_STOCK", reason_codes: "PRICE_AND_STOCK_CHANGE",
    source_row_fingerprint: "a".repeat(64), plan_fingerprint: "b".repeat(64),
    before_state: { offer_id: "offer-fixture", retailer_product_id: "mapping-fixture", product_id: "product-fixture", product_variant_id: "variant-fixture", price: "20.00", shipping_cost: "0.00", total_price: "20.00", in_stock: false, url: planUrl, external_url: mapping.external_url, external_product_id: mapping.external_product_id, external_variant_id: mapping.external_variant_id },
    proposed_state: { offer: proposed },
  };
  const evaluation = {
    item_price: { value: 19 }, uk_shipping: { value: 0 }, delivered_price: { value: 19 },
    affiliate_url: "https://www.ebay.co.uk:444/itm/generic-worker?tag=alpha&mkevt=1&amdata=technical&campid=1&tag=beta",
  };

  assert.doesNotThrow(() => assertCombinedPriceStockReviewExecution(review, plan, evaluation, review.plan_fingerprint));
  assert.throws(() => assertCombinedPriceStockReviewExecution(review, plan, { ...evaluation, affiliate_url: "https://example.test:444/itm/generic-worker?campid=1&mkevt=1&tag=alpha&tag=beta" }, review.plan_fingerprint), /COMBINED_REVIEW_SOURCE_DRIFT/);
  assert.throws(() => assertCombinedPriceStockReviewExecution(review, plan, { ...evaluation, affiliate_url: "https://www.ebay.co.uk:444/itm/generic-worker?campid=2&mkevt=1&tag=alpha&tag=beta" }, review.plan_fingerprint), /COMBINED_REVIEW_SOURCE_DRIFT/);
  assert.throws(() => assertCombinedPriceStockReviewExecution({ ...review, proposed_state: { offer: { ...proposed, url: evaluation.affiliate_url } } }, plan, evaluation, review.plan_fingerprint), /COMBINED_REVIEW_PROPOSED_STATE_DRIFT/);

  const workerSource = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-review-ebay-worker.js"), "utf8");
  assert.match(workerSource, /stableAffiliateUrl\(evaluation\.affiliate_url\)\s*===\s*stableAffiliateUrl\(after\.url\)/);
  assert.doesNotMatch(workerSource, /function\s+stableAffiliateUrl\s*\(/);
});

test("worker DB/protected-plan offer URL baseline remains exact", () => {
  const expected = { price: "19.00", shipping_cost: "0.00", total_price: "19.00", in_stock: true, url: "https://www.ebay.co.uk/itm/generic-worker?campid=1&mkevt=1", last_checked_at: "2026-11-05T08:00:00.000Z" };
  assert.doesNotThrow(() => assertEbayDatabaseBeforeState({ ...expected }, expected));
  assert.throws(() => assertEbayDatabaseBeforeState({ ...expected, url: "https://www.ebay.co.uk/itm/generic-worker?mkevt=1&campid=1" }, expected), /DATABASE_BEFORE_STATE_DRIFT_URL/);
});

test("unapproved eBay hard-price review cannot reach the executor", async () => {
  const fingerprint = "a".repeat(64), planFingerprint = "b".repeat(64), requestId = "11111111-1111-4111-8111-111111111111";
  const review = { id: "77", retailer_id: "12", retailer_product_id: "2745", offer_id: "2560", review_status: "PENDING", review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_PRICE", reason_codes: "HARD_PRICE_ANOMALY", source_row_fingerprint: fingerprint, plan_fingerprint: planFingerprint, source_captured_at: "2026-10-28T05:43:00.000Z", expires_at: "2099-10-28T05:43:00.000Z", decision_actor: "authenticated-admin", decision_at: "2026-10-28T06:00:00.000Z", before_state: { price: "149.00" }, proposed_state: { offer: { price: "129.00" } } };
  const request = { id: requestId, review_id: "77", status: "DISPATCHED", retailer_id: "12", retailer_slug: "ebay-uk", workflow_name: "automation-review-queue-worker.yml", environment_name: "production-readonly", execution_mode: "review-queue", operation_type: "UPDATE_PRICE", review_fingerprint: fingerprint, plan_fingerprint: planFingerprint, idempotency_key: "c".repeat(64) };
  const approval = { previous_status: "PENDING", new_status: "APPROVED", actor: "authenticated-admin", source_row_fingerprint: fingerprint, plan_fingerprint: planFingerprint, created_at: review.decision_at };
  const client = (row) => ({ from(table) { const value = table === "product_match_review_queue" ? row : table === "automation_review_execution_requests" ? request : [approval]; const query = { select: () => query, eq: () => query, order: async () => ({ data: value, error: null }), maybeSingle: async () => ({ data: value, error: null }) }; return query; } });
  const options = { reviewItemId: "77", executionRequestId: requestId, retailer: "ebay-uk", reviewFingerprint: fingerprint, reviewPlanFingerprint: planFingerprint, executionIdempotencyKey: request.idempotency_key, mode: "review-queue" };
  await assert.rejects(() => loadEbayControlState(client(review), options, {}), /REVIEW_BINDING_DRIFT/);
  const approved = await loadEbayControlState(client({ ...review, review_status: "APPROVED" }), options, {});
  assert.equal(approved.review.review_status, "APPROVED");
  await assert.rejects(
    () => loadEbayControlState(client({ ...review, review_status: "APPROVED" }), { ...options, reviewPlanFingerprint: "d".repeat(64) }, {}),
    /EXECUTION_REQUEST_BINDING_DRIFT/,
  );
});

test("eBay refresh workflow is scheduled, default dry-run and has no push trigger", () => {
  const workflow = fs.readFileSync(path.resolve(__dirname, "../.github/workflows/ebay-offer-refresh.yml"), "utf8");
  assert.match(workflow, /name: eBay Offer Refresh/);
  assert.match(workflow, /schedule:/);
  assert.match(workflow, /default: dry-run/);
  assert.doesNotMatch(workflow, /\bpush:/);
  for (const input of ["approved_dry_run_id", "approved_artifact_id", "approved_commit_sha", "approved_full_capture_fingerprint", "approved_executable_source_fingerprint", "approved_review_scope_fingerprint", "approved_plan_fingerprint", "approved_manifest_sha256", "approved_report_sha256", "owner_confirmation"]) assert.match(workflow, new RegExp(`${input}:`));
  assert.match(workflow, /OWNER_APPROVED_EBAY_REFRESH:\$APPROVED_PLAN_FINGERPRINT:\$APPROVED_MANIFEST_SHA256/);
  assert.doesNotMatch(workflow, /OWNER_APPROVED_EBAY_REFRESH_EXACT_237/);
  assert.match(workflow, /actions: read/);
  assert.match(workflow, /ebay-artifact-bound-verifier\.js --mode=download/);
  assert.match(workflow, /--approved-contract=tmp\/ebay-offer-refresh\/approved-artifact\/production-dry-run-contract\.json/);
  const prepareStep = workflow.match(/- name: Prepare exact approved existing-offer refresh[\s\S]*?run: npm run ebay:refresh[^\n]+/)?.[0] || "";
  assert.doesNotMatch(prepareStep, /--emit-approval-contract=true/);
  const previousEventName = process.env.GITHUB_EVENT_NAME;
  try {
    process.env.GITHUB_EVENT_NAME = "schedule";
    assert.throws(
      () => parseRefreshArgs(["--target=production", "--mode=prepare-apply", "--emit-approval-contract=true"]),
      /Only a dry-run may emit a review source contract/,
    );
    process.env.GITHUB_EVENT_NAME = "workflow_dispatch";
    assert.throws(
      () => parseRefreshArgs(["--target=production", "--mode=prepare-apply"]),
      /Artifact-bound manual apply requires --approved-contract/,
    );
  } finally {
    if (previousEventName === undefined) delete process.env.GITHUB_EVENT_NAME;
    else process.env.GITHUB_EVENT_NAME = previousEventName;
  }
  assert.match(workflow, /EBAY_CLIENT_ID/);
  assert.match(workflow, /JONS_SYNC_APPROVER_DATABASE_URL/);
  assert.match(workflow, /vars\.EBAY_REFRESH_ENABLED == 'true'/);
  assert.match(workflow, /Capture eBay UK DB baseline read-only/);
  assert.match(workflow, /Verify exact approved DB before-state before approval RPC/);
  assert.match(workflow, /Verify eBay UK DB postflight read-only/);
  assert.match(workflow, /--profile=ebay-uk/);
  assert.match(workflow, /Verify fresh no-op after apply/);
  const idempotencyStep = workflow.match(/- name: Verify fresh no-op after apply[\s\S]*?run: npm run ebay:refresh[^\n]+/)?.[0] || "";
  assert.match(idempotencyStep, /run: npm run ebay:refresh -- --target=production --mode=dry-run --emit-approval-contract=true/);
  assert.match(workflow, /refresh:[\s\S]{0,300}?timeout-minutes: 40/);
  const applyStep = workflow.match(/- name: Apply exact approved existing-offer refresh[\s\S]*?run: npm run ebay:refresh -- --target=production --mode=execute-apply/)?.[0] || "";
  assert.match(applyStep, /EBAY_CANARY_APPROVER_DATABASE_URL/);
  assert.doesNotMatch(applyStep, /SUPABASE_SERVICE_ROLE_KEY|EBAY_CLIENT_SECRET/);
  assert(workflow.indexOf("Verify and download exact owner-approved dry-run artifact") < workflow.indexOf("Prepare exact approved existing-offer refresh"));
  assert(workflow.indexOf("Verify exact approved DB before-state before approval RPC") < workflow.indexOf("Apply exact approved existing-offer refresh"));
});

function artifactBoundFixture(now = new Date("2026-08-30T18:00:00.000Z")) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-artifact-bound-"));
  const allIds = Array.from({ length: 237 }, (_, index) => String(2539 + index));
  const executableIds = allIds.filter((id) => id !== "2686").slice(0, 197);
  const reviewIds = allIds.filter((id) => !executableIds.includes(id));
  const semanticSourceRows = REFRESH_SCOPES.map((scope) => ({ offer_id: scope.offer_id, mapping_id: scope.retailer_product_id, retailer_id: scope.retailer_id, product_id: scope.product_id, product_variant_id: scope.product_variant_id, external_product_id: scope.external_product_id, external_variant_id: scope.external_variant_id, item_id: scope.external_variant_id, price: "10.00", shipping: "0.00", total: "10.00", in_stock: true, url: scope.external_url }));
  const executable = executableIds.map((id) => ({ offer_id: id, operation_type: "VERIFY_NO_CHANGE", importer_operation_type: "verify_offer_no_change", plan_kind: "feed", retailer_id: "12", product: { action: "existing", id: `p-${id}` }, product_variant: { action: "existing", id: `v-${id}` }, retailer: { action: "existing", id: "12" }, retailer_product: { action: "noop", id: `m-${id}` }, offer: { action: "verify_no_change", id, values: { price: "10", shipping_cost: "0", total_price: "10", in_stock: true, url: `https://www.ebay.co.uk/itm/${id}` } }, price_history: { action: "noop" }, before_state: { offer: { id, product_id: `p-${id}`, product_variant_id: `v-${id}`, retailer_id: "12", retailer_product_id: `m-${id}`, price: "10", shipping_cost: "0", total_price: "10", in_stock: true, url: `https://www.ebay.co.uk/itm/${id}`, last_checked_at: "2026-08-29T00:00:00.000Z" }, retailer_product: { id: `m-${id}`, retailer_id: "12", product_id: `p-${id}`, product_variant_id: `v-${id}`, external_product_id: `ep-${id}`, external_variant_id: `ev-${id}`, external_sku: null, external_gtin: null, external_options: {}, external_url: `https://www.ebay.co.uk/itm/${id}` } } }));
  const reviewRows = reviewIds.map((offer_id, index) => offer_id === "2686" ? { offer_id, review_type: "SOURCE_FAILURE", source_error: "SOURCE_READ_FAILED" } : { offer_id, review_type: index < 7 ? "COMMERCIAL_CHANGE" : "IDENTITY_CONFLICT", action: index < 7 ? "UPDATE_PRICE" : "IDENTITY_CONFLICT" });
  const semanticPlanRows = { executable, review: reviewRows, blocked: [] };
  const base = { result: "PASS_WITH_REVIEW", mode: "dry-run", approved_mapping_count: 237, executable_plan_count: 197, executed_plan_count: 0, review_row_count: 40, blocked_row_count: 0, execution_offer_ids: executableIds, review_rows: reviewRows, blocked_rows: [], classification: { VERIFY_NO_CHANGE: 197, UPDATE_PRICE: 7 }, expected_deltas: { logical_field_deltas: { offer_price_updates: 0, offer_stock_updates: 0, offer_shipping_updates: 0, offer_total_updates: 0, offer_url_updates: 0, mapping_url_updates: 0, last_checked_at_updates: 197 }, row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 } }, commit_sha: "a".repeat(40) };
  const report = bindSemanticEvidence(base, semanticSourceRows, semanticPlanRows);
  fs.writeFileSync(path.join(directory, "production-dry-run.json"), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(directory, "dry-run-evidence.json"), `${JSON.stringify({ result: "PASS", database_writes: 0 })}\n`);
  const github = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", GITHUB_REF: "refs/heads/main", GITHUB_RUN_ID: "123", GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: report.commit_sha };
  const emitted = writeDryRunContract(directory, report, github, now);
  const env = { ...github, EBAY_APPROVED_DRY_RUN_ID: "123", EBAY_APPROVED_ARTIFACT_ID: "456", EBAY_APPROVED_COMMIT_SHA: report.commit_sha, EBAY_APPROVED_FULL_CAPTURE_FINGERPRINT: report.full_capture_fingerprint, EBAY_APPROVED_EXECUTABLE_SOURCE_FINGERPRINT: report.executable_source_fingerprint, EBAY_APPROVED_REVIEW_SCOPE_FINGERPRINT: report.review_scope_fingerprint, EBAY_APPROVED_PLAN_FINGERPRINT: report.plan_fingerprint, EBAY_APPROVED_MANIFEST_SHA256: emitted.manifestSha256, EBAY_APPROVED_REPORT_SHA256: emitted.reportSha256, EBAY_REFRESH_OWNER_CONFIRMATION: approvalConfirmation(report.plan_fingerprint, emitted.manifestSha256) };
  return { directory, report, emitted, env, now };
}

test("scheduled post-apply dry-run may seal evidence without minting owner approval", () => {
  const fixture = artifactBoundFixture();
  fs.unlinkSync(path.join(fixture.directory, "production-dry-run-contract.json"));
  const scheduled = {
    GITHUB_ACTIONS: "true",
    GITHUB_EVENT_NAME: "schedule",
    GITHUB_REF: "refs/heads/main",
    GITHUB_RUN_ID: "124",
    GITHUB_RUN_ATTEMPT: "1",
    GITHUB_SHA: fixture.report.commit_sha,
  };
  const emitted = writeDryRunContract(fixture.directory, fixture.report, scheduled, fixture.now);
  assert.equal(emitted.manifest.run_id, "124");
  assert.equal(emitted.manifest.commit_sha, fixture.report.commit_sha);
  assert.equal(Object.hasOwn(emitted.manifest, "owner_confirmation"), false);
  assert.equal(Object.hasOwn(emitted.manifest, "approved_by"), false);
  assert.throws(() => approvedFromEnv(scheduled), /Approved run or artifact ID is missing/);

  fs.unlinkSync(path.join(fixture.directory, "production-dry-run-contract.json"));
  assert.throws(
    () => writeDryRunContract(fixture.directory, fixture.report, { ...scheduled, GITHUB_EVENT_NAME: "push" }, fixture.now),
    /scheduled or manual main-branch GitHub run/,
  );
  assert.throws(
    () => writeDryRunContract(fixture.directory, fixture.report, { ...scheduled, GITHUB_REF: "refs/heads/feature" }, fixture.now),
    /scheduled or manual main-branch GitHub run/,
  );
  assert.throws(
    () => writeDryRunContract(fixture.directory, fixture.report, { ...scheduled, GITHUB_ACTIONS: "false" }, fixture.now),
    /scheduled or manual main-branch GitHub run/,
  );
});

test("eBay artifact-bound approval requires every immutable input and an exact derived confirmation", () => {
  const fixture = artifactBoundFixture();
  assert.equal(approvedFromEnv(fixture.env).runId, "123");
  for (const field of ["EBAY_APPROVED_DRY_RUN_ID", "EBAY_APPROVED_ARTIFACT_ID", "EBAY_APPROVED_COMMIT_SHA", "EBAY_APPROVED_FULL_CAPTURE_FINGERPRINT", "EBAY_APPROVED_EXECUTABLE_SOURCE_FINGERPRINT", "EBAY_APPROVED_REVIEW_SCOPE_FINGERPRINT", "EBAY_APPROVED_PLAN_FINGERPRINT", "EBAY_APPROVED_MANIFEST_SHA256", "EBAY_APPROVED_REPORT_SHA256", "EBAY_REFRESH_OWNER_CONFIRMATION"]) {
    assert.throws(() => approvedFromEnv({ ...fixture.env, [field]: "" }), /missing|invalid|confirmation/);
  }
});

test("eBay dry-run contract verifies exact file, report, manifest and semantic hashes", () => {
  const fixture = artifactBoundFixture();
  const approved = approvedFromEnv(fixture.env);
  const verified = loadAndVerifyContract(fixture.directory, approved, new Date(fixture.now.getTime() + 1000));
  assert.equal(verified.report.executable_plan_count, 197);
  assert.equal(verified.manifest.artifact_content_sha256, fixture.emitted.artifactContentSha256);
  const reportPath = path.join(fixture.directory, "production-dry-run.json");
  fs.appendFileSync(reportPath, " ");
  assert.throws(() => loadAndVerifyContract(fixture.directory, approved, new Date(fixture.now.getTime() + 1000)), /report SHA-256|file set or content/);
  assert.equal(fileSha256(path.join(fixture.directory, "production-dry-run-contract.json")), fixture.emitted.manifestSha256);
  assert.equal(fixture.emitted.manifest.source_row_fingerprints.length, 237);
  assert.equal(fixture.emitted.manifest.plan_row_fingerprints.length, 197);
});

test("stable affiliate URL contract ignores only ordering and amdata while preserving destination meaning", () => {
  const canonical = "https://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta";
  const reordered = "https://www.ebay.co.uk:444/itm/generic-listing?tag=alpha&mkevt=1&amdata=technical&campid=1&tag=beta";
  assert.equal(stableAffiliateUrl(reordered), stableAffiliateUrl(canonical));

  for (const changed of [
    "https://example.test:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:444/itm/other-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:444/itm/generic-listing?campid=2&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha",
    "https://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta&extra=1",
    "http://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:445/itm/generic-listing?campid=1&mkevt=1&tag=alpha&tag=beta",
    "https://www.ebay.co.uk:444/itm/generic-listing?campid=1&mkevt=1&tag=beta&tag=alpha",
  ]) {
    assert.notEqual(stableAffiliateUrl(changed), stableAffiliateUrl(canonical));
  }

  assert.equal(stableAffiliateUrl("not a url"), "not a url");
  assert.notEqual(stableAffiliateUrl("not a url"), stableAffiliateUrl("another invalid url"));
});

test("eBay semantic fingerprints exclude freshness time, row/key order, affiliate amdata and decimal noise", () => {
  const scope = { offer_id: "1", retailer_product_id: "2", retailer_id: "12", product_id: "3", product_variant_id: "4", external_product_id: "5", external_variant_id: "v1|5|0", external_url: "https://www.ebay.co.uk/itm/5", affiliate_url: "https://www.ebay.co.uk/itm/5?campid=1" };
  const evaluation = { item_id: "v1|5|0", legacy_item_id: "5", returned_gtin: "123", decision: "AUTO_ELIGIBLE", blockers: [], review_reasons: [], continuity: { tier: "live_exact_gtin" }, seller: { username: "seller", account_type: "BUSINESS" }, item_price: { value: 41.99 }, uk_shipping: { value: 5.99 }, delivered_price: { value: 47.980000000000004 }, affiliate_ready: true, affiliate_url: "https://www.ebay.co.uk/itm/5?campid=1&amdata=volatile-a" };
  const firstSource = buildSemanticSourceRows([scope], [evaluation]);
  const secondSource = buildSemanticSourceRows([scope], [{ ...evaluation, affiliate_url: "https://www.ebay.co.uk/itm/5?amdata=volatile-b&campid=1", source_captured_at: "later", retry_metadata: { attempts: 2 }, http_metadata: { request_id: "other" } }]);
  assert.deepEqual(firstSource, secondSource);
  assert.equal(firstSource[0].total, "47.98");
  assert.equal(stableAffiliateUrl(evaluation.affiliate_url), "https://www.ebay.co.uk/itm/5?campid=1");
  const plan = (lastCheckedAt) => ({ offer_id: "1", action: "VERIFY_NO_CHANGE", approved: { entry: { operation_type: "verify_offer_no_change", plan_kind: "feed", retailer_id: "12", resolved_plan: { product: { action: "existing", id: "3" }, product_variant: { action: "existing", id: "4" }, retailer: { action: "existing", id: "12" }, retailer_product: { action: "noop", id: "2" }, offer: { action: "verify_no_change", id: "1", values: { price: "41.99", shipping_cost: "5.99", total_price: "47.98", in_stock: true, url: scope.affiliate_url, last_checked_at: lastCheckedAt } }, price_history: { action: "noop" }, expected_state: { offer: { id: "1", last_checked_at: "2026-08-30T00:00:00.000Z" } } } } } });
  assert.deepEqual(buildSemanticPlanRows([plan("2026-08-30T10:00:00.000Z")], [], []), buildSemanticPlanRows([plan("2026-08-30T11:00:00.000Z")], [], []));
  const refreshSource = fs.readFileSync(path.join(process.cwd(), "scripts/ebay-offer-refresh.js"), "utf8");
  assert.match(refreshSource, /captured_at: now\.toISOString\(\).*source_retry: evaluation\.source_retry.*http_metadata: evaluation\.http_metadata/s);
});

test("eBay semantic evidence binds native promotion terms without storing their values", async () => {
  const scope = REFRESH_SCOPE;
  const config = { marketplace_id: "EBAY_GB", postcode: "SW1A 1AA" };
  const base = item({
    itemId: scope.external_variant_id, legacyItemId: scope.external_product_id,
    price: { value: "20.00", currency: "GBP" },
  });
  const observe = async item => {
    const evaluation = await buildRefreshSource(scope, config, async () => ({
      status: 200, ok: true, json: async () => item,
    }), "test-token");
    return buildSemanticSourceRows([scope], [evaluation])[0];
  };
  const terms = {
    originalPrice: { value: "40.00", currency: "GBP" }, discountAmount: { value: "20.00", currency: "GBP" },
    discountPercentage: "50", priceTreatment: "LIST_PRICE",
  };
  const ordinary = await observe(base);
  assert.deepEqual(await observe({ ...base, availableCoupons: false }), ordinary);
  assert.equal(ordinary.native_price_terms_sha256, undefined);

  const discounted = await observe({ ...base, marketingPrice: terms });
  const equal = await observe({ ...base, marketingPrice: {
    priceTreatment: "LIST_PRICE", discountPercentage: "50",
    discountAmount: { currency: "GBP", value: "20.00" }, originalPrice: { currency: "GBP", value: "40.00" },
  } });
  assert.equal(discounted.price, ordinary.price);
  assert.deepEqual(discounted, equal);
  assert.match(discounted.native_price_terms_sha256, /^[0-9a-f]{64}$/);
  assert.equal(discounted.marketingPrice, undefined);
  assert.equal(discounted.originalPrice, undefined);
  assert.equal(discounted.availableCoupons, undefined);
  assert.notEqual(canonicalHash(discounted), canonicalHash(ordinary));
  for (const changed of [
    { marketingPrice: { ...terms, originalPrice: { value: "41.00", currency: "GBP" } } },
    { marketingPrice: { ...terms, discountAmount: { value: "21.00", currency: "GBP" } } },
    { marketingPrice: { ...terms, priceTreatment: "STP" } },
    { marketingPrice: terms, availableCoupons: true },
  ]) {
    assert.notEqual(canonicalHash(discounted), canonicalHash(await observe({ ...base, ...changed })));
  }
});

test("eBay semantic evidence binds the explicit home delivery availability", () => {
  const scope = REFRESH_SCOPE;
  const project = availability => buildSemanticSourceRows([scope], [{
    item_id: scope.external_variant_id,
    legacy_item_id: scope.external_product_id,
    item_price: { value: 17.99 },
    uk_shipping: { value: 4.99 },
    delivered_price: { value: 22.98 },
    shipping_availability_status: availability,
  }])[0];
  const available = project("IN_STOCK");
  const unavailable = project("OUT_OF_STOCK");
  const unknown = project(null);
  assert.equal(available.shipping_availability_status, "IN_STOCK");
  assert.equal(unavailable.shipping_availability_status, "OUT_OF_STOCK");
  assert.equal(unknown.shipping_availability_status, undefined);
  assert.equal(available.total, unavailable.total);
  assert.notEqual(canonicalHash(available), canonicalHash(unavailable));
  assert.notEqual(canonicalHash(available), canonicalHash(unknown));
});

test("eBay fresh semantic revalidation ignores technical metadata and isolates review-only drift", () => {
  const fixture = artifactBoundFixture();
  const approved = { report: fixture.report };
  const technical = structuredClone(fixture.report);
  technical.captured_at = "2026-08-30T18:05:00.000Z";
  technical.http_metadata = { request_id: "volatile" };
  technical.retry_metadata = { attempts: 2 };
  technical.semantic_source_rows.reverse();
  assert.equal(verifyFreshReport(approved, technical).drift_scope, "NONE");
  const reviewOnly = structuredClone(fixture.report);
  const reviewId = fixture.report.review_rows[0].offer_id;
  reviewOnly.semantic_source_rows.find((row) => row.offer_id === reviewId).price = "99.00";
  const bounded = verifyFreshReport(approved, reviewOnly);
  assert.equal(bounded.drift_scope, "REVIEW_ONLY");
  assert.equal(bounded.executable_plan_count, 197);
  assert.equal(bounded.review_row_count, 40);
  const promoted = structuredClone(fixture.report);
  promoted.review_rows = promoted.review_rows.filter((row) => row.offer_id !== reviewId);
  promoted.execution_offer_ids.push(reviewId);
  promoted.semantic_plan_rows.executable.push({ ...structuredClone(promoted.semantic_plan_rows.executable[0]), offer_id: reviewId, offer: { ...structuredClone(promoted.semantic_plan_rows.executable[0].offer), id: reviewId } });
  promoted.semantic_plan_rows.review = promoted.semantic_plan_rows.review.filter((row) => row.offer_id !== reviewId);
  promoted.classifications = { [reviewId]: "VERIFY_NO_CHANGE" };
  const stillBounded = verifyFreshReport(approved, promoted);
  assert.equal(stillBounded.execution_offer_ids.includes(reviewId), false);
  assert.equal(stillBounded.review_rows.find((row) => row.offer_id === reviewId).review_type, "UNAPPROVED_EXECUTABLE_CANDIDATE");
});

test("eBay review-only commercial, identity and source-error drift stays isolated from approved executable rows", () => {
  const fixture = artifactBoundFixture();
  const approved = { report: fixture.report };
  const reviewId = fixture.report.review_rows[0].offer_id;
  for (const reviewPatch of [
    { review_type: "COMMERCIAL_CHANGE", action: "UPDATE_PRICE" },
    { review_type: "IDENTITY_CONFLICT", action: "IDENTITY_CONFLICT", reason: "fresh identity evidence" },
    { review_type: "SOURCE_FAILURE", source_error: "SOURCE_READ_FAILED" },
  ]) {
    const fresh = structuredClone(fixture.report);
    fresh.review_rows = fresh.review_rows.map((row) => row.offer_id === reviewId ? { offer_id: reviewId, ...reviewPatch } : row);
    fresh.semantic_plan_rows.review = structuredClone(fresh.review_rows);
    fresh.semantic_source_rows.find((row) => row.offer_id === reviewId).continuity_tier = reviewPatch.review_type;
    const bounded = verifyFreshReport(approved, fresh);
    assert.deepEqual(bounded.execution_offer_ids, fixture.report.execution_offer_ids);
    assert.equal(bounded.executable_plan_count, 197);
    assert.equal(bounded.review_row_count, 40);
    assert.equal(bounded.review_rows.find((row) => row.offer_id === reviewId).review_type, reviewPatch.review_type);
    assert.equal(bounded.drift_scope, "REVIEW_ONLY");
  }
});

test("eBay fresh revalidation safely demotes an approved row and executes only the unchanged subset", () => {
  const fixture = artifactBoundFixture();
  const approved = { report: fixture.report };
  const fresh = structuredClone(fixture.report);
  const demotedId = fresh.execution_offer_ids[0];
  fresh.execution_offer_ids = fresh.execution_offer_ids.filter((id) => id !== demotedId);
  fresh.semantic_plan_rows.executable = fresh.semantic_plan_rows.executable.filter((row) => row.offer_id !== demotedId);
  fresh.review_rows.push({ offer_id: demotedId, review_type: "IDENTITY_CONFLICT", blockers: ["LISTING_OUT_OF_STOCK"] });
  fresh.semantic_plan_rows.review = structuredClone(fresh.review_rows);
  fresh.semantic_source_rows.find((row) => row.offer_id === demotedId).continuity_tier = "blocked";
  const bounded = verifyFreshReport(approved, fresh);
  assert.equal(bounded.drift_scope, "EXECUTABLE_DEMOTED_TO_REVIEW");
  assert.equal(bounded.executable_plan_count, fixture.report.executable_plan_count - 1);
  assert.equal(bounded.review_row_count, fixture.report.review_row_count + 1);
  assert.equal(bounded.execution_offer_ids.includes(demotedId), false);
  assert.equal(bounded.review_rows.some((row) => row.offer_id === demotedId), true);
  assert.equal(bounded.expected_deltas.logical_field_deltas.last_checked_at_updates, fixture.report.executable_plan_count - 1);
  assert.equal(bounded.approved_executable_source_fingerprint, fixture.report.executable_source_fingerprint);
  assert.equal(bounded.approved_plan_fingerprint, fixture.report.plan_fingerprint);
  assert.notEqual(bounded.executable_source_fingerprint, fixture.report.executable_source_fingerprint);
  assert.notEqual(bounded.plan_fingerprint, fixture.report.plan_fingerprint);
});

test("eBay fresh revalidation evidence is emitted before verification and pending batch preparation", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts/ebay-offer-refresh.js"), "utf8");
  const evidence = source.indexOf('"fresh-revalidation-candidate.json"');
  const verification = source.indexOf("report = verifyFreshReport(approved, report)");
  const pendingBatch = source.indexOf("const binding = (dependencies.writePendingBatch || writePendingBatch)(report, now, outDir)");
  const execution = source.indexOf("await withEbayPlanExecutor(applyPlans)");
  assert.ok(evidence > 0 && evidence < verification && verification < pendingBatch);
  assert.ok(execution > 0 && source.indexOf('if (options.mode === "execute-apply")') < execution);
  assert.match(source, /plan_row_fingerprints: batch\.manifest\.plan_row_fingerprints/);
});

test("eBay fresh semantic revalidation blocks any approved executable, plan, inventory or global drift", () => {
  const fixture = artifactBoundFixture();
  const approved = { report: fixture.report };
  const mutations = [
    (value) => { value.semantic_source_rows[0].price = "11.00"; },
    (value) => { value.semantic_plan_rows.executable[0].offer.values.price = "11"; },
    (value) => { value.semantic_plan_rows.executable[0].offer.values.in_stock = false; },
    (value) => { value.semantic_plan_rows.executable[0].offer.values.url += "?drift=1"; },
    (value) => { value.semantic_plan_rows.executable[0].product_variant.id = "other"; },
    (value) => { value.semantic_plan_rows.executable[0].retailer_product.id = "other"; },
    (value) => { value.semantic_plan_rows.executable[0].operation_type = "UPDATE_PRICE"; },
    (value) => { value.execution_offer_ids.pop(); },
    (value) => { value.semantic_source_rows.pop(); },
    (value) => { value.semantic_source_rows.find((row) => row.offer_id === fixture.report.review_rows[0].offer_id).mapping_id = "other-review-mapping"; },
    (value) => { value.blocked_rows.push({ offer_id: "1" }); value.blocked_row_count = 1; },
  ];
  for (const mutate of mutations) {
    const changed = structuredClone(fixture.report); mutate(changed);
    assert.throws(() => verifyFreshReport(approved, changed), /drift|contract|missing|no longer/);
  }
});

test("eBay DB before-state validation blocks stale commercial, identity, mapping, URL and freshness state", () => {
  const fixture = artifactBoundFixture();
  const contract = { report: fixture.report };
  const rows = fixture.report.semantic_plan_rows.executable.map((plan) => { const offer = plan.before_state.offer, mapping = plan.before_state.retailer_product; return { mapping_id: mapping.id, retailer_id: mapping.retailer_id, mapping_product_id: mapping.product_id, mapping_variant_id: mapping.product_variant_id, external_product_id: mapping.external_product_id, external_variant_id: mapping.external_variant_id, external_sku: mapping.external_sku, external_gtin: mapping.external_gtin, external_options: mapping.external_options, external_url: mapping.external_url, offer_id: offer.id, offer_product_id: offer.product_id, offer_variant_id: offer.product_variant_id, price: offer.price, shipping_cost: offer.shipping_cost, total_price: offer.total_price, in_stock: offer.in_stock, url: offer.url, last_checked_at: offer.last_checked_at }; });
  for (const source of fixture.report.semantic_source_rows) if (!rows.some((row) => row.offer_id === source.offer_id)) rows.push({ offer_id: source.offer_id });
  const baseline = { result: "PASS", profile: "ebay-uk", snapshot: { row_count: 237, rows } };
  assert.equal(verifyDatabaseBaseline(contract, baseline), true);
  const equivalent = structuredClone(baseline);
  for (const plan of contract.report.semantic_plan_rows.executable) plan.before_state.offer.last_checked_at = "2026-08-30T14:11:22.619000Z";
  for (const row of equivalent.snapshot.rows.filter((row) => row.last_checked_at)) row.last_checked_at = "2026-08-30T14:11:22.619Z";
  assert.equal(verifyDatabaseBaseline(contract, equivalent), true);
  assert.equal(canonicalHash({ last_checked_at: "2026-08-30T14:11:22.619000Z" }), canonicalHash({ last_checked_at: "2026-08-30T14:11:22.619Z" }));
  assert.notEqual(canonicalHash({ last_checked_at: "2026-08-30T14:11:22.619001Z" }), canonicalHash({ last_checked_at: "2026-08-30T14:11:22.619000Z" }));
  const moneyEquivalent = structuredClone(equivalent); moneyEquivalent.snapshot.rows.find((row) => row.price).price = "10.0000";
  assert.equal(verifyDatabaseBaseline(contract, moneyEquivalent), true);
  const microsecondDrift = structuredClone(equivalent); microsecondDrift.snapshot.rows.find((row) => row.last_checked_at).last_checked_at = "2026-08-30T14:11:22.619001Z";
  let diagnosticError;
  try { verifyDatabaseBaseline(contract, microsecondDrift); } catch (error) { diagnosticError = error; }
  assert.equal(diagnosticError.code, "DB_BEFORE_STATE_DRIFT");
  assert.equal(diagnosticError.diagnostic.differences[0].reason_code, "TIMESTAMP_INSTANT_DRIFT");
  assert.equal(diagnosticError.diagnostic.differences[0].canonical_artifact_value, "2026-08-30T14:11:22.619Z");
  assert.equal(diagnosticError.diagnostic.differences[0].canonical_database_value, "2026-08-30T14:11:22.619001Z");
  const diagnosticPath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "ebay-db-diagnostic-")), "diagnostic.json");
  assert.equal(writeBaselineDiagnostic(diagnosticError, diagnosticPath), true);
  const persisted = JSON.parse(fs.readFileSync(diagnosticPath, "utf8"));
  assert.equal(persisted.result, "BLOCK"); assert.equal(persisted.database_writes, 0); assert.equal(persisted.differences[0].offer_id, fixture.report.semantic_plan_rows.executable[0].offer_id);
  for (const field of ["price", "shipping_cost", "total_price", "in_stock", "url", "mapping_id", "mapping_variant_id", "external_variant_id", "last_checked_at"]) {
    const changed = structuredClone(equivalent); changed.snapshot.rows[0][field] = field === "in_stock" ? false : "drift";
    assert.throws(() => verifyDatabaseBaseline(contract, changed), /DB before-state drift/);
  }
});

test("eBay approved artifact metadata is repository, workflow, run, branch, commit, result and expiry bound before extraction", async () => {
  const fixture = artifactBoundFixture();
  const baseEnv = { ...fixture.env, GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_TOKEN: "token" };
  const run = { id: 123, repository: { full_name: "SupplementScout/supplementscout" }, path: ".github/workflows/ebay-offer-refresh.yml@refs/heads/main", name: "eBay Offer Refresh", conclusion: "success", status: "completed", event: "workflow_dispatch", head_branch: "main", head_sha: fixture.env.GITHUB_SHA, created_at: fixture.now.toISOString() };
  const artifact = { id: 456, workflow_run: { id: 123 }, name: "ebay-offer-refresh-123-1", expired: false, created_at: new Date(fixture.now.getTime() + 500).toISOString(), size_in_bytes: 1 };
  const response = (value) => ({ ok: true, status: 200, json: async () => value, arrayBuffer: async () => new Uint8Array([1]).buffer });
  for (const [label, mutate] of [
    ["repo", (r) => { r.repository.full_name = "other/repo"; }], ["workflow", (r) => { r.path = ".github/workflows/other.yml@main"; }],
    ["result", (r) => { r.conclusion = "failure"; }], ["branch", (r) => { r.head_branch = "other"; }], ["commit", (r) => { r.head_sha = "f".repeat(40); }],
  ]) {
    const changed = structuredClone(run); mutate(changed);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), `ebay-meta-${label}-`));
    await assert.rejects(() => downloadAndVerify({ env: baseEnv, outDirectory: out, fetchImpl: async (url) => response(String(url).includes("/runs/") ? changed : artifact) }), /mismatch|belongs|status/);
  }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-meta-artifact-"));
  await assert.rejects(() => downloadAndVerify({ env: baseEnv, outDirectory: out, fetchImpl: async (url) => response(String(url).includes("/runs/") ? run : { ...artifact, expired: true }) }), /expired/);
});

test("eBay exact artifact download path verifies content once and blocks replay", async () => {
  const fixture = artifactBoundFixture();
  const env = { ...fixture.env, GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_TOKEN: "token", GITHUB_API_URL: "https://api.github.test" };
  const run = { id: 123, repository: { full_name: "SupplementScout/supplementscout" }, path: ".github/workflows/ebay-offer-refresh.yml@refs/heads/main", name: "eBay Offer Refresh", conclusion: "success", status: "completed", event: "workflow_dispatch", head_branch: "main", head_sha: env.GITHUB_SHA, created_at: fixture.now.toISOString() };
  const artifact = { id: 456, workflow_run: { id: 123 }, name: "ebay-offer-refresh-123-1", expired: false, created_at: new Date(fixture.now.getTime() + 500).toISOString(), size_in_bytes: 1 };
  const response = (value, zip = false) => ({ ok: true, status: 200, json: async () => value, arrayBuffer: async () => zip ? new Uint8Array([1]).buffer : new Uint8Array().buffer });
  const fetchImpl = async (url) => String(url).endsWith("/runs/123") ? response(run) : String(url).endsWith("/artifacts/456") ? response(artifact) : response(null, true);
  const files = fs.readdirSync(fixture.directory);
  const spawn = (_command, args) => {
    if (args[0] === "-Z1") return { status: 0, stdout: `${files.join("\n")}\n` };
    const destination = args[args.indexOf("-d") + 1]; fs.mkdirSync(destination, { recursive: true });
    for (const file of files) fs.copyFileSync(path.join(fixture.directory, file), path.join(destination, file));
    return { status: 0, stdout: "" };
  };
  const outDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "ebay-artifact-success-"));
  const result = await downloadAndVerify({ env, fetchImpl, spawn, outDirectory, now: new Date(fixture.now.getTime() + 1000) });
  assert.equal(result.result, "PASS");
  assert.equal(result.artifact_content_sha256, fixture.emitted.artifactContentSha256);
  await assert.rejects(() => downloadAndVerify({ env, fetchImpl, spawn, outDirectory, now: new Date(fixture.now.getTime() + 1000) }), /replay is blocked/);
  assert.throws(() => loadAndVerifyContract(fixture.directory, approvedFromEnv(fixture.env), new Date(fixture.now.getTime() + 24 * 60 * 60 * 1000 + 1)), /expired/);
});

test("title-lead input accepts only intact read-only discovery reports and one row per missing product", () => {
  const report = {
    operation_type: "EBAY_BROWSE_API_DISCOVERY", write_enabled: false,
    rows: [{ ...identity, decision: "NOT_FOUND" }, { ...identity, variant_id: "1003", decision: "NOT_FOUND" }, { ...identity, product_id: "12", decision: "REVIEW" }],
    artifact_fingerprint: null,
  };
  report.artifact_fingerprint = hash("EBAY-BROWSE-REPORT:1", report);
  const input = buildTitleLeadInput(report, 10, "2026-08-14T14:00:00.000Z");
  assert.equal(input.rows.length, 1);
  assert.equal(input.rows[0].product_id, "11");
  assert.equal(buildTitleLeadInput({ ...report, operation_type: "EBAY_BROWSE_API_PILOT", artifact_fingerprint: hash("EBAY-BROWSE-REPORT:1", { ...report, operation_type: "EBAY_BROWSE_API_PILOT", artifact_fingerprint: null }) }, 10).rows.length, 1);
  assert.throws(() => buildTitleLeadInput({ ...report, artifact_fingerprint: "tampered" }, 10), /fingerprint mismatch/);
});

test("exact-item refresh accepts only intact review evidence that still matches current identity", () => {
  const report = {
    operation_type: "EBAY_BROWSE_API_NEXT_30_REVIEW_REFRESH",
    write_enabled: false,
    rows: [{ ...identity, decision: "REVIEW", selected_offer: { item_id: "v1|123|0", legacy_item_id: "123" } }],
    artifact_fingerprint: null,
  };
  report.artifact_fingerprint = hash("EBAY-BROWSE-REPORT:1", report);
  const input = buildItemRefreshInput(report, [identity], "2026-08-17T15:00:00.000Z");
  assert.equal(input.rows.length, 1);
  assert.equal(input.rows[0].refresh_item_id, "v1|123|0");
  assert.equal(input.rows[0].refresh_legacy_item_id, "123");
  assert.throws(() => buildItemRefreshInput({ ...report, artifact_fingerprint: "tampered" }, [identity]), /fingerprint mismatch/);
  assert.throws(() => buildItemRefreshInput(report, [{ ...identity, gtin: "96385074" }]), /No current unresolved exact items/);
});

test("exact-item refresh reads only the sealed item and rejects identity drift", async () => {
  resetTokenCache();
  const current = { ...identity, refresh_item_id: "v1|123|0", refresh_legacy_item_id: "123" };
  const config = { marketplace_id: "EBAY_GB", postcode: "SW1A1AA", campaign_id: "campaign" };
  const requests = [];
  const fetchItem = async (url) => {
    requests.push(String(url));
    return { ok: true, status: 200, json: async () => ({ itemId: "v1|123|0", legacyItemId: "123" }) };
  };
  const items = await readExactItem(current, config, fetchItem, "token");
  assert.equal(items.length, 1);
  assert.deepEqual(requests, ["https://api.ebay.com/buy/browse/v1/item/v1%7C123%7C0"]);
  await assert.rejects(() => readExactItem(current, config, async () => ({ ok: true, status: 200, json: async () => ({ itemId: "v1|999|0", legacyItemId: "999" }) }), "token"), /identity drift/);
});

test("Batch F dry-run review is sealed to exactly two rows and cannot authorize apply", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-f-review.json"), "utf8"));
  const csvBuffer = fs.readFileSync(path.join(process.cwd(), review.csv));
  const rows = parse(csvBuffer, { columns: true, skip_empty_lines: true });
  assert.equal(crypto.createHash("sha256").update(csvBuffer).digest("hex"), review.csv_sha256);
  assert.equal(review.owner_approval.approved_for_production_dry_run, true);
  assert.equal(review.owner_approval.approved_for_production_apply, false);
  assert.equal(review.dry_run.plan_count, 2);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.deepEqual(rows.map((row) => `${row.product_id}:${row.product_variant_id}:${row.external_variant_id}`), [
    "520:1025:v1|407021140091|677211935188",
    "134:1644:v1|306694054274|0",
  ]);
  assert.deepEqual(review.entries.map((row) => `${row.product_id}:${row.product_variant_id}:${row.external_variant_id}`), [
    "520:1025:v1|407021140091|677211935188",
    "134:1644:v1|306694054274|0",
  ]);
  assert.ok(review.entries.every((row) => row.planned_actions.join(",") === "retailer_product:create,offer:create,price_history:create"));
});

test("Batch G owner review is sealed to exactly nine approved rows and excludes both rejected items", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-g-review.json"), "utf8"));
  const csvBuffer = fs.readFileSync(path.join(process.cwd(), review.csv));
  const rows = parse(csvBuffer, { columns: true, skip_empty_lines: true });
  assert.equal(crypto.createHash("sha256").update(csvBuffer).digest("hex"), review.csv_sha256);
  assert.equal(review.owner_approval.confirmation, "tak wdrozmy te 9");
  assert.equal(review.owner_approval.approved_for_production_apply, true);
  assert.equal(review.dry_run.plan_count, 9);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(rows.length, 9);
  assert.ok(rows.every((row) => row.product_id !== "1071" && row.product_id !== "1019"));
  assert.ok(review.entries.every((row) => row.planned_actions.join(",") === "retailer_product:create,offer:create,price_history:create"));
});

test("Batch H owner review seals exactly eleven official Applied Nutrition variants without apply authority", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-h-review.json"), "utf8"));
  const csvBuffer = fs.readFileSync(path.join(process.cwd(), review.csv));
  const artifactBuffer = fs.readFileSync(path.join(process.cwd(), review.artifact));
  const rows = parse(csvBuffer, { columns: true, skip_empty_lines: true });
  assert.equal(crypto.createHash("sha256").update(csvBuffer).digest("hex"), review.csv_sha256);
  assert.equal(crypto.createHash("sha256").update(artifactBuffer).digest("hex"), review.artifact_sha256);
  assert.equal(review.owner_approval.confirmation, "Zatwierdzam Batch H — dokładnie te 11");
  assert.equal(review.owner_approval.approved_for_guarded_preparation, true);
  assert.equal(review.owner_approval.approved_for_production_apply, false);
  assert.equal(review.seller, "appliednutritionplc");
  assert.equal(review.dry_run.plan_count, 11);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.deepEqual(rows.map((row) => `${row.product_id}:${row.product_variant_id}:${row.external_variant_id}`), [
    "423:1840:v1|134544280111|434047778882",
    "750:859:v1|134958705150|434408005073",
    "748:844:v1|136417907667|435227077948",
    "748:846:v1|136417907667|435227077952",
    "1100:2387:v1|134969867983|434417692669",
    "1100:2497:v1|134969867983|434417692667",
    "1100:2498:v1|134969867983|434417692668",
    "1126:2459:v1|134504071381|433990375237",
    "1126:2461:v1|134504071381|433990375234",
    "1126:2463:v1|134504071381|433990375233",
    "1126:2465:v1|134504071381|433990375235",
  ]);
  assert.ok(rows.every((row) => row.external_gtin && row.shipping_known === "true" && row.shipping_cost === "0.00"));
  assert.ok(review.entries.every((row) => row.planned_actions.join(",") === "retailer_product:create,offer:create,price_history:create"));
});

test("Batch I owner review seals exactly eight Time 4 listings without production apply authority", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-i-review.json"), "utf8"));
  const csvBuffer = fs.readFileSync(path.join(process.cwd(), review.csv));
  const artifactBuffer = fs.readFileSync(path.join(process.cwd(), review.artifact));
  const rows = parse(csvBuffer, { columns: true, skip_empty_lines: true });
  assert.equal(crypto.createHash("sha256").update(csvBuffer).digest("hex"), review.csv_sha256);
  assert.equal(crypto.createHash("sha256").update(artifactBuffer).digest("hex"), review.artifact_sha256);
  assert.equal(review.owner_approval.confirmation, "Zatwierdzam Batch I — dokładnie te 8");
  assert.equal(review.owner_approval.approved_for_guarded_preparation, true);
  assert.equal(review.owner_approval.approved_for_production_apply, false);
  assert.equal(review.seller, "time4nutrition");
  assert.equal(review.seller_legal_name, "Matrix Nutrition Limited");
  assert.equal(review.dry_run.plan_count, 8);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.deepEqual(rows.map((row) => `${row.product_id}:${row.product_variant_id}:${row.external_variant_id}`), [
    "831:1178:v1|313270204105|0", "832:1179:v1|315370516891|0",
    "833:1180:v1|312254514051|0", "834:1181:v1|203966597198|0",
    "862:1267:v1|196375064210|0", "932:1541:v1|311415993246|0",
    "934:1543:v1|311968225657|0", "936:1547:v1|314611114352|613147465749",
  ]);
  assert.equal(rows.filter((row) => row.external_gtin).length, 7);
  assert.equal(review.identity_summary.exact_gtin_rows, 7);
  assert.equal(review.identity_summary.exact_item_missing_gtin_exceptions, 1);
  assert.equal(review.entries.filter((row) => row.missing_gtin_exception).length, 1);
  assert.ok(rows.every((row) => row.shipping_known === "true" && row.shipping_cost === "0.00"));
  assert.ok(review.entries.every((row) => row.planned_actions.join(",") === "retailer_product:create,offer:create,price_history:create"));
  assert.ok(rows.every((row) => !/193325232056/.test(row.external_variant_id)));
});

test("Batch J owner review seals exactly ten Welzo business listings without production apply authority", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-j-review.json"), "utf8"));
  const csvBuffer = fs.readFileSync(path.join(process.cwd(), review.csv));
  const artifactBuffer = fs.readFileSync(path.join(process.cwd(), review.artifact));
  const rows = parse(csvBuffer, { columns: true, skip_empty_lines: true });
  assert.equal(crypto.createHash("sha256").update(csvBuffer).digest("hex"), review.csv_sha256);
  assert.equal(crypto.createHash("sha256").update(artifactBuffer).digest("hex"), review.artifact_sha256);
  assert.equal(review.owner_approval.confirmation, "Zatwierdzam Batch J — dokładnie te 10");
  assert.equal(review.owner_approval.approved_for_guarded_preparation, true);
  assert.equal(review.owner_approval.approved_for_production_apply, false);
  assert.equal(review.seller, "welzohealth");
  assert.equal(review.seller_legal_name, "Welzo Ltd");
  assert.equal(review.dry_run.plan_count, 10);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.deepEqual(rows.map((row) => `${row.product_id}:${row.product_variant_id}:${row.external_variant_id}`), [
    "482:1697:v1|227339481787|526541736174", "482:1698:v1|227339481787|526541736170",
    "93:1011:v1|227339480945|526541656197", "93:1638:v1|227339480945|526541656195",
    "93:1639:v1|227339480945|526541656194", "93:1640:v1|227339480945|526541656193",
    "93:1641:v1|227339480945|526541656192", "93:1643:v1|227339480945|526541656198",
    "222:752:v1|227319961531|526525449487", "222:755:v1|227319961531|526525449491",
  ]);
  assert.equal(review.identity_summary.exact_gtin_rows, 10);
  assert.equal(review.identity_summary.exact_item_missing_gtin_exceptions, 0);
  assert.ok(rows.every((row) => /^\d{8,14}$/.test(row.external_gtin) && row.shipping_known === "true" && row.shipping_cost === "3.99"));
  assert.ok(review.entries.every((row) => row.match_method === "gtin" && row.match_confidence === "100" && row.seller === "welzohealth" && row.seller_legal_name === "Welzo Ltd"));
  assert.ok(review.entries.every((row) => row.planned_actions.join(",") === "retailer_product:create,offer:create,price_history:create"));
});

test("Batch J production rollout is bound to the exact ten approved plans", () => {
  const validated = validateBatchJRollout();
  assert.equal(BATCH_J_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_J_EXACT_10");
  assert.equal(validated.entries.length, 10);
  assert.deepEqual(BATCH_J_IDENTITIES, [
    "482:1697:v1|227339481787|526541736174", "482:1698:v1|227339481787|526541736170",
    "93:1011:v1|227339480945|526541656197", "93:1638:v1|227339480945|526541656195",
    "93:1639:v1|227339480945|526541656194", "93:1640:v1|227339480945|526541656193",
    "93:1641:v1|227339480945|526541656192", "93:1643:v1|227339480945|526541656198",
    "222:752:v1|227319961531|526525449487", "222:755:v1|227319961531|526525449491",
  ]);
  assert.equal(parseBatchJArgs(["--mode=preflight", "--output=tmp/batch-j-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchJArgs(["--mode=execute", "--output=tmp/batch-j.json"]), /preflight\|validate\|apply/);
  assert.ok(validated.entries.every(({ approved }) => approved.match_method === "gtin" && approved.match_confidence === "100"));
});

test("Batch J live preflight rechecks all ten exact Welzo items and fails on drift", async () => {
  resetTokenCache();
  const { entries } = validateBatchJRollout();
  const fixtures = entries.map(({ approved }, index) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.external_product_id,
    title: index < 2 ? "JNX Sports The Curse!" : index < 8 ? "JNX Sports The Ripper! 150 grams" : "Mutant Mutant Mass",
    gtin: approved.gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: "welzohealth", sellerAccountType: "BUSINESS", sellerLegalInfo: { name: "Welzo Ltd" }, feedbackPercentage: "99.7", feedbackScore: 2974 },
    localizedAspects: [{ name: "Flavour", value: `${approved.flavour} / ${approved.size_value} grams` }, { name: "Size", value: `${approved.size_value} grams` }],
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.external_product_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => {
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    return { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  };
  assert.equal((await validateBatchJLiveSources(fetchImpl, config)).length, 10);
  await assert.rejects(() => validateBatchJLiveSources(async (url) => {
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    const found = fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId)));
    return { ok: true, status: 200, json: async () => found === fixtures[0] ? { ...found, price: { value: "1.00", currency: "GBP" } } : found };
  }, config), /live safety evidence drift/);
  resetTokenCache();
});

test("Batch J workflow requires exact production confirmation and ten-row postflight", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-j.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_J_EXACT_10/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /--mode=.*apply/);
  assert.match(workflow, /plans\.length!==10/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:/);
});

test("Batch I production rollout is bound to the exact eight approved plans", () => {
  const validated = validateBatchIRollout();
  assert.equal(BATCH_I_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_I_EXACT_8");
  assert.equal(validated.entries.length, 8);
  assert.deepEqual(BATCH_I_IDENTITIES, [
    "831:1178:v1|313270204105|0", "832:1179:v1|315370516891|0",
    "833:1180:v1|312254514051|0", "834:1181:v1|203966597198|0",
    "862:1267:v1|196375064210|0", "932:1541:v1|311415993246|0",
    "934:1543:v1|311968225657|0", "936:1547:v1|314611114352|613147465749",
  ]);
  assert.equal(validated.entries.filter(({ approved }) => approved.missing_gtin_exception).length, 1);
  assert.equal(parseBatchIArgs(["--mode=preflight", "--output=tmp/batch-i-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchIArgs(["--mode=execute", "--output=tmp/batch-i.json"]), /preflight\|validate\|apply/);
});

test("Batch I workflow requires exact production confirmation and eight-row postflight", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-i.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_I_EXACT_8/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /--mode=.*apply/);
  assert.match(workflow, /plans\.length!==8/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:/);
});

test("Batch H production rollout is bound to the exact eleven approved plans", () => {
  const validated = validateBatchHRollout();
  assert.equal(BATCH_H_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_H_EXACT_11");
  assert.equal(validated.entries.length, 11);
  assert.deepEqual(BATCH_H_IDENTITIES, [
    "423:1840:v1|134544280111|434047778882", "750:859:v1|134958705150|434408005073",
    "748:844:v1|136417907667|435227077948", "748:846:v1|136417907667|435227077952",
    "1100:2387:v1|134969867983|434417692669", "1100:2497:v1|134969867983|434417692667",
    "1100:2498:v1|134969867983|434417692668", "1126:2459:v1|134504071381|433990375237",
    "1126:2461:v1|134504071381|433990375234", "1126:2463:v1|134504071381|433990375233",
    "1126:2465:v1|134504071381|433990375235",
  ]);
  assert.equal(parseBatchHArgs(["--mode=preflight", "--output=tmp/batch-h-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchHArgs(["--mode=execute", "--output=tmp/batch-h.json"]), /preflight\|validate\|apply/);
});

test("Batch H workflow requires exact production confirmation and postflight", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-h.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_H_EXACT_11/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /--mode=.*apply/);
  assert.match(workflow, /plans\.length!==11/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
});

test("Batch H recovery is sealed to seven existing rows and exactly four unapplied shake offers", () => {
  const validated = validateBatchHRecovery();
  assert.equal(validated.noops.length, 7);
  assert.equal(validated.entries.length, 4);
  assert.deepEqual(BATCH_H_RECOVERY_IDENTITIES, [
    "1126:2459:v1|134504071381|433990375237", "1126:2461:v1|134504071381|433990375234",
    "1126:2463:v1|134504071381|433990375233", "1126:2465:v1|134504071381|433990375235",
  ]);
  assert.ok(validated.entries.every(({ entry }) => entry.resolved_plan.product_variant.evidence.product_format === "ready-to-drink"));
});

test("Batch G production rollout is bound to the exact nine approved plans", () => {
  const validated = validateRollout();
  assert.equal(CANARY_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_G_EXACT_9");
  assert.equal(validated.entries.length, 9);
  assert.deepEqual(CANARY_SCOPE.map((row) => `${row.product_id}:${row.product_variant_id}:${row.external_variant_id}`), [
    "865:1307:v1|234804379561|534609926235",
    "865:1308:v1|234804379561|534609926237",
    "868:1322:v1|406077245568|676400597329",
    "885:1420:v1|267663811829|567469691560",
    "789:1090:v1|236709473396|537208106165",
    "1026:2148:v1|800474478717|0",
    "1048:2192:v1|386965889224|0",
    "1021:2138:v1|325098747981|0",
    "1028:2152:v1|366034420732|0",
  ]);
  assert.equal(parseCanaryArgs(["--mode=preflight", "--output=tmp/batch-g-preflight.json"]).mode, "preflight");
  assert.throws(() => parseCanaryArgs(["--mode=execute", "--output=tmp/batch-g.json"]), /preflight\|validate\|apply/);
});

test("Batch G live preflight rechecks all nine exact items and fails on drift", async () => {
  resetTokenCache();
  const fixtures = CANARY_SCOPE.map((scope, index) => item({
    itemId: scope.external_variant_id, legacyItemId: scope.external_product_id,
    title: CANARY_LIVE[index].title, gtin: "Does not apply",
    price: { value: scope.price, currency: "GBP" }, shippingOptions: [{ shippingCost: { value: scope.shipping_cost, currency: "GBP" } }],
    seller: { username: CANARY_LIVE[index].seller, sellerAccountType: "BUSINESS", feedbackPercentage: "99.9", feedbackScore: 5000 },
    localizedAspects: CANARY_LIVE[index].flavour ? [{ name: "Flavour", value: CANARY_LIVE[index].flavour }] : [],
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${scope.external_product_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => {
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    return { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  };
  const rows = await validateLiveSources(fetchImpl, config);
  assert.equal(rows.length, 9);
  await assert.rejects(() => validateLiveSources(async (url) => {
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    const found = fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId)));
    return { ok: true, status: 200, json: async () => found === fixtures[0] ? { ...found, price: { value: "70.99", currency: "GBP" } } : found };
  }, config), /live safety evidence drift/);
  resetTokenCache();
});

test("eBay canary workflow exposes only the exact Batch G apply and nine-row postflight", () => {
  const workflow = fs.readFileSync(path.resolve(__dirname, "../.github/workflows/ebay-offer-canary.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_G_EXACT_9/);
  assert.doesNotMatch(workflow, /OWNER_APPROVED_EBAY_BATCH_F_EXACT_2/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /batch-g\.csv/);
  assert.match(workflow, /a\.plans\.length!==9/);
  assert.doesNotMatch(workflow, /\bpush:/);
});

test("one-retailer discovery excludes canonical, quarantined, duplicate and ambiguous GTIN identities", () => {
  const products = [{ id: 1, name: "Safe", brand: "Brand", category: "Creatine", unit_count: 60, is_active: true, gtin: null }, { id: 2, name: "Other", brand: "Brand", category: "Vitamins", unit_count: 30, is_active: true, gtin: "12345670" }];
  const variants = [{ id: 11, product_id: 1, display_name: "60 caps", product_format: "capsule", is_active: true, gtin: null }, { id: 12, product_id: 2, display_name: "30 caps", product_format: "capsule", is_active: true, gtin: null }];
  const mappings = [
    { id: 101, retailer_id: 7, product_id: 1, product_variant_id: 11, external_gtin: "96385074", external_url: "https://retailer.example/safe" },
    { id: 102, retailer_id: 7, product_id: 2, product_variant_id: 12, external_gtin: "12345670" },
  ];
  const offers = [{ retailer_product_id: 101, retailer_id: 7, price: 10, shipping_cost: 0, in_stock: true }];
  const rows = buildDiscoveryRows({ products, variants, mappings, offers }, "", 10);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].gtin, "96385074");
  assert.deepEqual([...parseQuarantinedGtins("| x | `96385074` | `CONFLICT` |")], ["96385074"]);
  assert.equal(buildDiscoveryRows({ products, variants, mappings, offers }, "| x | `96385074` | `CONFLICT` |", 10).length, 0);
});

test("runner and library contain no production mutation or public publication path", () => {
  const source = ["scripts/ebay-browse-pilot.js", "scripts/lib/ebay-browse-pilot.js"].map((file) => fs.readFileSync(path.join(process.cwd(), file), "utf8")).join("\n");
  assert.doesNotMatch(source, /\.insert\s*\(|\.update\s*\(|\.upsert\s*\(|\.delete\s*\(|\.rpc\s*\(/);
  assert.doesNotMatch(source, /offers\).*insert|retailer_products\).*insert/);
  assert.deepEqual(parseArgs(["--prepare-input"]).prepareInput, true);
  assert.equal(parseArgs(["--discover-one-retailer", "--max-identities=200"]).maxIdentities, 200);
  assert.equal(parseArgs(["--scope=owner-reviewed-36"]).scope, "owner-reviewed-36");
  assert.throws(() => parseArgs(["--scope=other"]), /Unsupported eBay pilot identity scope/);
  assert.throws(() => parseArgs(["--discover-one-retailer", "--scope=owner-reviewed-36"]), /cannot be combined/);
  assert.throws(() => parseArgs(["--max-identities=200"]), /requires --discover-one-retailer/);
  assert.throws(() => parseArgs(["--title-leads-from=tmp/ebay-uk-coverage/report.json"]), /requires --discover-one-retailer/);
  assert.match(parseArgs(["--refresh-items-from=tmp/ebay-uk-coverage/report.json"]).refreshItemsReport, /report\.json$/);
  assert.throws(() => parseArgs(["--refresh-items-from=docs/report.json"]), /inside repository tmp/);
  assert.throws(() => parseArgs(["--refresh-items-from=tmp/report.json", "--discover-one-retailer"]), /cannot be combined/);
  assert.throws(() => parseArgs(["--apply"]), /Unsupported argument/);
});

test("Batch K owner review seals exactly twenty approved business listings", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-k-review.json"), "utf8"));
  const csvBuffer = fs.readFileSync(path.join(process.cwd(), review.csv));
  const artifactBuffer = fs.readFileSync(path.join(process.cwd(), review.artifact));
  const rows = parse(csvBuffer, { columns: true, skip_empty_lines: true });
  assert.equal(crypto.createHash("sha256").update(csvBuffer).digest("hex"), review.csv_sha256);
  assert.equal(crypto.createHash("sha256").update(artifactBuffer).digest("hex"), review.artifact_sha256);
  assert.equal(review.owner_approval.approved_for_guarded_preparation, true);
  assert.equal(review.owner_approval.approved_for_production_apply, true);
  assert.equal(review.owner_approval.approved_count, 20);
  assert.equal(review.dry_run.plan_count, 20);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.exact_gtin_rows, 11);
  assert.equal(review.identity_summary.exact_item_missing_gtin_exceptions, 9);
  assert.equal(rows.length, 20);
  assert.equal(new Set(rows.map((row) => row.external_variant_id)).size, 20);
  assert.equal(rows.filter((row) => row.external_gtin).length, 11);
  assert.ok(rows.every((row) => row.shipping_known === "true" && Number.isFinite(Number(row.shipping_cost))));
  assert.ok(review.entries.every((row) => row.seller_account_type === "BUSINESS" && row.seller && row.seller_legal_name));
  assert.ok(review.entries.every((row) => row.planned_actions.join(",") === "retailer_product:create,offer:create,price_history:create"));
});

test("Batch K production rollout is bound to the exact twenty approved plans", () => {
  const validated = validateBatchKRollout();
  assert.equal(BATCH_K_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_K_EXACT_20");
  assert.equal(validated.entries.length, 20);
  assert.equal(BATCH_K_IDENTITIES.length, 20);
  assert.equal(new Set(BATCH_K_IDENTITIES).size, 20);
  assert.equal(validated.entries.filter(({ approved }) => approved.gtin).length, 11);
  assert.equal(validated.entries.filter(({ approved }) => !approved.gtin).length, 9);
  assert.equal(parseBatchKArgs(["--mode=preflight", "--output=tmp/batch-k-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchKArgs(["--mode=execute", "--output=tmp/batch-k.json"]), /preflight\|validate\|apply/);
});

test("Batch K live preflight rechecks all twenty items and fails on drift", async () => {
  resetTokenCache();
  const { entries } = validateBatchKRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: "99.9", feedbackScore: 5000 },
    localizedAspects: [approved.flavour ? { name: "Flavour", value: approved.flavour } : null, approved.size_value ? { name: "Size", value: `${approved.size_value}${approved.size_unit}` } : null].filter(Boolean),
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => {
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    return { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  };
  assert.equal((await validateBatchKLiveSources(fetchImpl, config)).length, 20);
  await assert.rejects(() => validateBatchKLiveSources(async (url) => {
    if (String(url).includes("oauth2/token")) return { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) };
    const found = fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId)));
    return { ok: true, status: 200, json: async () => found === fixtures[0] ? { ...found, seller: { ...found.seller, username: "different-seller" } } : found };
  }, config), /live safety evidence drift/);
  resetTokenCache();
});

test("Batch K workflow requires exact production confirmation and twenty-row postflight", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-k.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_K_EXACT_20/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /--mode=.*apply/);
  assert.match(workflow, /plans\.length!==20/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:/);
});

test("Batch K recovery is bound to eleven existing offers and exactly nine creates", () => {
  const validated = validateBatchKRecoveryRollout();
  assert.equal(validated.noops.length, 11);
  assert.equal(validated.entries.length, 9);
  assert.equal(BATCH_K_RECOVERY_IDENTITIES.length, 9);
  assert.deepEqual(validated.entries.map(({ approved }) => `${approved.product_id}:${approved.product_variant_id}:${approved.external_variant_id}`), BATCH_K_RECOVERY_IDENTITIES);
  assert.ok(validated.entries.every(({ approved }) => approved.external_product_id));
  assert.equal(parseBatchKRecoveryArgs(["--mode=apply", "--output=tmp/batch-k-recovery.json"]).mode, "apply");
  assert.throws(() => parseBatchKRecoveryArgs(["--mode=execute", "--output=tmp/batch-k-recovery.json"]), /validate\|apply/);
});

test("Batch K recovery workflow is manual, exact-confirmation guarded and twenty-row idempotent", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-k-recovery.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_K_EXACT_20/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /remaining nine/);
  assert.match(workflow, /plans\.length!==20/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch L owner review and rollout seal exactly the corrected twenty", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-l-review.json"), "utf8"));
  const validated = validateBatchLRollout();
  assert.equal(BATCH_L_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_L_EXACT_20");
  assert.equal(review.owner_approval.confirmation, "Zatwierdzam poprawiony Batch L — dokładnie te 20, wraz z przygotowaniem i produkcyjnym apply");
  assert.equal(review.owner_approval.approved_count, 20);
  assert.equal(review.dry_run.plan_count, 20);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.exact_gtin_rows, 18);
  assert.equal(review.identity_summary.exact_item_missing_gtin_exceptions, 2);
  assert.equal(validated.entries.length, 20);
  assert.equal(BATCH_L_IDENTITIES.length, 20);
  assert.equal(new Set(BATCH_L_IDENTITIES).size, 20);
  assert.equal(parseBatchLArgs(["--mode=preflight", "--output=tmp/batch-l-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchLArgs(["--mode=execute", "--output=tmp/batch-l.json"]), /preflight\|validate\|apply/);
});

test("Batch L live preflight rechecks all twenty and preserves the narrow seller threshold", async () => {
  resetTokenCache();
  const { entries } = validateBatchLRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: 5000 },
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchLLiveSources(fetchImpl, config)).length, 20);
  resetTokenCache();
});

test("Batch L workflow is manual, exact-confirmation guarded and verifies twenty no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-l.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_L_EXACT_20/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==20/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch M owner review and rollout seal exactly the two approved isolates", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-m-review.json"), "utf8"));
  const validated = validateBatchMRollout();
  assert.equal(BATCH_M_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_M_EXACT_2");
  assert.equal(review.owner_approval.confirmation, "Zatwierdzam te 2 oferty eBay");
  assert.equal(review.owner_approval.approved_count, 2);
  assert.equal(review.dry_run.plan_count, 2);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.exact_gtin_rows, 2);
  assert.equal(review.identity_summary.whey_isolate_rows, 2);
  assert.equal(validated.entries.length, 2);
  assert.deepEqual(BATCH_M_IDENTITIES, ["457:1050:v1|403884115915|673770851190", "746:1196:v1|386193771567|653735928444"]);
  assert.equal(parseBatchMArgs(["--mode=preflight", "--output=tmp/batch-m-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchMArgs(["--mode=execute", "--output=tmp/batch-m.json"]), /preflight\|validate\|apply/);
});

test("Batch M live preflight rechecks both exact GTIN, flavour and size identities", async () => {
  resetTokenCache();
  const { entries } = validateBatchMRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: 5000 },
    localizedAspects: [{ name: "Flavour", value: approved.flavour }, { name: "Size", value: `${approved.size_value}${approved.size_unit}` }],
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchMLiveSources(fetchImpl, config)).length, 2);
  resetTokenCache();
});

test("Batch M workflow is manual, exact-confirmation guarded and verifies two no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-m.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_M_EXACT_2/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==2/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch N owner review excludes original row five and seals exactly nineteen business listings", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-n-review.json"), "utf8"));
  const validated = validateBatchNRollout();
  assert.equal(BATCH_N_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_N_EXACT_19");
  assert.equal(review.owner_approval.confirmation, "oprocz nr 5, reszta jest dobra");
  assert.equal(review.owner_approval.approved_count, 19);
  assert.deepEqual(review.owner_approval.excluded_original_review_numbers, [5]);
  assert.equal(review.dry_run.plan_count, 19);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.exact_returned_gtin_rows, 1);
  assert.equal(review.identity_summary.owner_reviewed_missing_returned_gtin_rows, 18);
  assert.equal(review.identity_summary.creates_second_retailer_products, 17);
  assert.equal(review.identity_summary.expands_existing_ebay_products, 2);
  assert.equal(validated.entries.length, 19);
  assert.equal(BATCH_N_IDENTITIES.length, 19);
  assert.equal(new Set(BATCH_N_IDENTITIES).size, 19);
  assert.equal(review.entries.some((entry) => entry.original_review_number === 5), false);
  assert.equal(parseBatchNArgs(["--mode=preflight", "--output=tmp/batch-n-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchNArgs(["--mode=execute", "--output=tmp/batch-n.json"]), /preflight\|validate\|apply/);
});

test("Batch N live preflight rechecks all nineteen exact owner-reviewed item identities", async () => {
  resetTokenCache();
  const { entries } = validateBatchNRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.expected_returned_gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: 5000 },
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchNLiveSources(fetchImpl, config)).length, 19);
  resetTokenCache();
});

test("Batch N workflow is manual, exact-confirmation guarded and verifies nineteen no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-n.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_N_EXACT_19/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==19/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch O owner review seals exactly twenty business listings and five second-retailer products", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-o-review.json"), "utf8"));
  const validated = validateBatchORollout();
  assert.equal(BATCH_O_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_O_EXACT_20");
  assert.equal(review.owner_approval.approved_count, 20);
  assert.deepEqual(review.owner_approval.excluded_original_review_numbers, []);
  assert.equal(review.cross_product_parent_contract, "ebay-reviewed-cross-product-parent-batch-o-v1");
  assert.equal(review.dry_run.plan_count, 20);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.exact_returned_gtin_rows, 11);
  assert.equal(review.identity_summary.owner_reviewed_missing_returned_gtin_rows, 9);
  assert.equal(review.identity_summary.creates_second_retailer_products, 5);
  assert.equal(review.identity_summary.expands_existing_ebay_products, 15);
  assert.equal(validated.entries.length, 20);
  assert.equal(BATCH_O_IDENTITIES.length, 20);
  assert.equal(new Set(BATCH_O_IDENTITIES).size, 20);
  assert.equal(parseBatchOArgs(["--mode=preflight", "--output=tmp/batch-o-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchOArgs(["--mode=execute", "--output=tmp/batch-o.json"]), /preflight\|validate\|apply/);
});

test("Batch O live preflight rechecks all twenty exact owner-reviewed item identities", async () => {
  resetTokenCache();
  const { entries } = validateBatchORollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.expected_returned_gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: 5000 },
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchOLiveSources(fetchImpl, config)).length, 20);
  resetTokenCache();
});

test("Batch O workflow is manual, exact-confirmation guarded and verifies twenty no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-o.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_O_EXACT_20/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==20/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch P owner review seals exactly twenty business listings and nine second-retailer products", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-p-review.json"), "utf8"));
  const validated = validateBatchPRollout();
  assert.equal(BATCH_P_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_P_EXACT_20");
  assert.equal(review.owner_approval.approved_count, 20);
  assert.deepEqual(review.owner_approval.excluded_original_review_numbers, []);
  assert.equal(review.cross_product_parent_contract, "ebay-reviewed-cross-product-parent-batch-p-v1");
  assert.equal(review.dry_run.plan_count, 20);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.exact_returned_gtin_rows, 11);
  assert.equal(review.identity_summary.owner_reviewed_missing_returned_gtin_rows, 9);
  assert.equal(review.identity_summary.creates_second_retailer_products, 9);
  assert.equal(review.identity_summary.expands_existing_ebay_products, 11);
  assert.equal(review.identity_summary.owner_reviewed_seller_feedback_exceptions, 3);
  assert.equal(review.identity_summary.owner_reviewed_seller_score_exceptions, 1);
  assert.equal(validated.entries.length, 20);
  assert.equal(BATCH_P_IDENTITIES.length, 20);
  assert.equal(new Set(BATCH_P_IDENTITIES).size, 20);
  assert.equal(parseBatchPArgs(["--mode=preflight", "--output=tmp/batch-p-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchPArgs(["--mode=execute", "--output=tmp/batch-p.json"]), /preflight\|validate\|apply/);
});

test("Batch P live preflight rechecks all twenty exact owner-reviewed item identities", async () => {
  resetTokenCache();
  const { entries } = validateBatchPRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.expected_returned_gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: approved.minimum_feedback_score },
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchPLiveSources(fetchImpl, config)).length, 20);
  resetTokenCache();
});

test("Batch P workflow is manual, exact-confirmation guarded and verifies twenty no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-p.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_P_EXACT_20/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==20/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch Q owner review seals twenty product-level second-retailer listings after two replacements", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-q-review.json"), "utf8"));
  const validated = validateBatchQRollout();
  assert.equal(BATCH_Q_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_Q_EXACT_20");
  assert.equal(review.owner_approval.approved_count, 20);
  assert.deepEqual(review.owner_approval.rejected_original_review_numbers, [3, 5]);
  assert.deepEqual(review.owner_approval.replacement_final_review_numbers, [3, 5]);
  assert.equal(review.dry_run.plan_count, 20);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.exact_returned_gtin_rows, 13);
  assert.equal(review.identity_summary.owner_reviewed_missing_returned_gtin_rows, 7);
  assert.equal(review.identity_summary.creates_second_retailer_products, 20);
  assert.equal(review.identity_summary.expands_existing_ebay_products, 0);
  assert.equal(review.identity_summary.owner_reviewed_seller_feedback_exceptions, 1);
  assert.equal(review.identity_summary.owner_reviewed_future_expiry_disclosures, 2);
  assert.equal(validated.entries.length, 20);
  assert.equal(BATCH_Q_IDENTITIES.length, 20);
  assert.equal(new Set(BATCH_Q_IDENTITIES).size, 20);
  assert.equal(new Set(validated.entries.map(({ approved }) => approved.product_id)).size, 20);
  assert.equal(parseBatchQArgs(["--mode=preflight", "--output=tmp/batch-q-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchQArgs(["--mode=execute", "--output=tmp/batch-q.json"]), /preflight\|validate\|apply/);
});

test("Batch Q live preflight rechecks all twenty exact owner-reviewed item identities", async () => {
  resetTokenCache();
  const { entries } = validateBatchQRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.expected_returned_gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: approved.minimum_feedback_score },
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchQLiveSources(fetchImpl, config)).length, 20);
  resetTokenCache();
});

test("Batch Q workflow is manual, exact-confirmation guarded and verifies twenty no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-q.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_Q_EXACT_20/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==20/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch R owner review seals 39 approvals as 38 actionable plans and one verified existing no-op", () => {
  const review = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/rollouts/ebay-offer-canary/batch-r-review.json"), "utf8"));
  const validated = validateBatchRRollout();
  assert.equal(BATCH_R_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_R_EXACT_39");
  assert.equal(review.owner_approval.confirmation, "zatwierdzam 11 zamian i produkcyjny apply Batch R");
  assert.equal(review.owner_approval.approved_count, 39);
  assert.equal(review.owner_approval.approved_replacement_count, 11);
  assert.equal(review.owner_approval.actionable_count, 38);
  assert.equal(review.owner_approval.verified_existing_count, 1);
  assert.equal(review.dry_run.plan_count, 38);
  assert.equal(review.dry_run.blocked_row_count, 0);
  assert.equal(review.dry_run.database_writes, 0);
  assert.equal(review.identity_summary.creates_product_level_second_retailer, 21);
  assert.equal(review.identity_summary.adds_first_ebay_variant_to_multi_retailer_product, 4);
  assert.equal(review.identity_summary.expands_existing_ebay_product, 13);
  assert.equal(review.verified_existing.review_number, 28);
  assert.equal(review.verified_existing.disposition, "VERIFIED_EXISTING_NOOP_NO_DUPLICATE_WRITE");
  assert.equal(validated.entries.length, 38);
  assert.equal(BATCH_R_IDENTITIES.length, 38);
  assert.equal(new Set(BATCH_R_IDENTITIES).size, 38);
  assert.equal(parseBatchRArgs(["--mode=preflight", "--output=tmp/batch-r-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchRArgs(["--mode=execute", "--output=tmp/batch-r.json"]), /preflight\|validate\|apply/);
});

test("Batch R live preflight rechecks all 38 actionable owner-reviewed item identities", async () => {
  resetTokenCache();
  const { entries } = validateBatchRRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.expected_returned_gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: approved.minimum_feedback_score },
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchRLiveSources(fetchImpl, config)).length, 38);
  resetTokenCache();
});

test("Batch R workflow is manual, exact-confirmation guarded and verifies 38 no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-r.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_R_EXACT_39/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==38/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});

test("Batch S owner approval seals exactly 18 second-retailer plans", () => {
  const validated = validateBatchSRollout();
  assert.equal(BATCH_S_CONFIRMATION, "OWNER_APPROVED_EBAY_BATCH_S_EXACT_18");
  assert.equal(validated.rollout.owner_words, "wszystkie sa dobre");
  assert.equal(validated.rollout.production_kpi_before, 232);
  assert.equal(validated.entries.length, 18);
  assert.equal(BATCH_S_IDENTITIES.length, 18);
  assert.equal(new Set(BATCH_S_IDENTITIES).size, 18);
  assert.equal(parseBatchSArgs(["--mode=preflight", "--output=tmp/batch-s-preflight.json"]).mode, "preflight");
  assert.throws(() => parseBatchSArgs(["--mode=execute", "--output=tmp/batch-s.json"]), /preflight\|validate\|apply/);
});

test("Batch S live preflight rechecks all 18 approved item identities", async () => {
  resetTokenCache();
  const { entries } = validateBatchSRollout();
  const fixtures = entries.map(({ approved }) => item({
    itemId: approved.external_variant_id,
    legacyItemId: approved.legacy_item_id,
    title: approved.live_title,
    gtin: approved.expected_returned_gtin,
    price: { value: approved.price, currency: "GBP" },
    shippingOptions: [{ shippingCost: { value: approved.shipping_cost, currency: "GBP" } }],
    seller: { username: approved.seller, sellerAccountType: "BUSINESS", sellerLegalInfo: { name: approved.seller_legal_name }, feedbackPercentage: approved.minimum_feedback_percentage, feedbackScore: approved.minimum_feedback_score },
    itemAffiliateWebUrl: `https://www.ebay.co.uk/itm/${approved.legacy_item_id}?campid=123`,
    estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK" }],
  }));
  const config = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret", EBAY_UK_DELIVERY_POSTCODE: "SW1A 1AA", EBAY_EPN_CAMPAIGN_ID: "123" };
  const fetchImpl = async (url) => String(url).includes("oauth2/token")
    ? { ok: true, json: async () => ({ access_token: "token", expires_in: 7200 }) }
    : { ok: true, status: 200, json: async () => fixtures.find((entry) => String(url).includes(encodeURIComponent(entry.itemId))) };
  assert.equal((await validateBatchSLiveSources(fetchImpl, config)).length, 18);
  resetTokenCache();
});

test("Batch S workflow is manual, exact-confirmation guarded and verifies 18 no-ops", () => {
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/ebay-offer-batch-s.yml"), "utf8");
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_S_EXACT_18/);
  assert.match(workflow, /--mode=preflight/);
  assert.match(workflow, /plans\.length!==18/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
  assert.doesNotMatch(workflow, /schedule:|\bpush:/);
});
