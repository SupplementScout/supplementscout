const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const fixture = require("./test-fixtures/retailer-offer-sync/jons-supplements-26.json");
const config = require("../config/retailers/jons-supplements-offer-sync.json");
const { ACTIONS, actionForChanges } = require("./lib/retailer-offer-sync/action-contract");
const { fingerprint, sortRows } = require("./lib/retailer-offer-sync/artifacts");
const { classifyExistingOffers, confirmedPricePolicyFor, isolateAggregateRiskRows, ordinaryPriceOnlyOfferIds, partitionExecutableRows } = require("./lib/retailer-offer-sync/classifier");
const { canTransition, transition } = require("./lib/retailer-offer-sync/state-machine");
const { buildDryRun, buildExecutionArtifact, executeApprovedBatch, parseArgs } = require("./retailer-offer-sync");
const { REQUIRED_COLUMNS, projectCsvRows, readCsvProductFeed, safeFeedUrl } = require("./lib/csv-product-feed-reader");
const { projectShopifyVariants } = require("./lib/shopify-snapshot-reader");

function inventory() {
  const targets = [];
  for (const group of fixture.groups) group.external_variant_ids.forEach((variant, index) => {
    const price = group.price;
    const url = `${config.store_url}/products/${group.product_handle}?variant=${variant}`;
    targets.push({ offer_id: group.offer_ids[index], retailer_product_id: group.retailer_product_ids[index], external_product_id: group.external_product_id, external_variant_id: variant, price, shipping_cost: fixture.defaults.shipping_cost, total_price: (Number(price) + Number(fixture.defaults.shipping_cost)).toFixed(2), in_stock: fixture.defaults.in_stock, url, external_url: url, last_checked_at: fixture.defaults.last_checked_at });
  });
  const sourceVariants = targets.map((row) => ({ external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, product_handle: new URL(row.url).pathname.split("/").pop(), price: row.price, shipping_cost: row.shipping_cost, in_stock: row.in_stock }));
  return { targets, sourceVariants };
}
function input(changes = () => {}) {
  const data = inventory(); changes(data);
  return { ...data, policy: { store_url: config.store_url, ...config.guardrails }, retailerSlug: config.retailer_slug, retailerId: "9001", targetEnvironment: "STAGING", targetProjectRef: "hxnrsyyqffztlvcrtgbf", targetDatabaseIdentity: "supplementscout-staging:hxnrsyyqffztlvcrtgbf", expectedMigrationVersions: ["20260718150000_add_verified_no_change_offer_refresh", "20260718160000_add_retailer_offer_mixed_batch_executor"], expectedMigrationFingerprint: "9".repeat(64), migrationFingerprintAlgorithm: "SHA-256", migrationFingerprintVersion: "RSBI-CJ1", sourceSnapshotFingerprint: fixture.source_manifest_sha256, rawSourceFingerprint: "7".repeat(64), semanticSourceFingerprint: fixture.source_manifest_sha256, adapterFingerprint: "a".repeat(64), policyFingerprint: "b".repeat(64), codeCommit: "bc9ae1630c56cd7daeda3f94f93d9b6cfaedd7c8", expectedStateFingerprint: fixture.inventory_fingerprint, sourceCapturedAt: fixture.captured_at, now: new Date("2026-07-18T17:00:00.000Z"), sourceProductCount: 5, previousSourceProductCount: 5 };
}
function sizedInput(count, scopeName = `TEST_SCOPE_${count}`) {
  const scenario = input();
  while (scenario.targets.length < count) {
    const index = scenario.targets.length;
    const template = scenario.targets[index % fixture.groups.length];
    const externalProductId = `extra-product-${index}`;
    const externalVariantId = `extra-variant-${index}`;
    const url = `${config.store_url}/products/extra-${index}?variant=${externalVariantId}`;
    scenario.targets.push({
      ...template,
      offer_id: String(900_000 + index),
      retailer_product_id: String(800_000 + index),
      external_product_id: externalProductId,
      external_variant_id: externalVariantId,
      external_sku: null,
      url,
      external_url: url,
    });
    scenario.sourceVariants.push({
      external_product_id: externalProductId,
      external_variant_id: externalVariantId,
      external_sku: null,
      product_handle: `extra-${index}`,
      price: template.price,
      shipping_cost: template.shipping_cost,
      in_stock: template.in_stock,
    });
  }
  scenario.targets = scenario.targets.slice(0, count);
  scenario.sourceVariants = scenario.sourceVariants.slice(0, count);
  scenario.policy = { ...scenario.policy, required_matched_offers: count };
  scenario.guardScope = { name: scopeName, retailer: "Test Retailer" };
  return scenario;
}

test("shared execution partition keeps safe rows and excludes every review row", () => {
  const safe = [{ offer_id: "1", action: "VERIFY_NO_CHANGE" }, { offer_id: "2", action: "UPDATE_PRICE" }];
  const deferred = { offer_id: "3", action: "UPDATE_STOCK" };
  const standaloneReview = { offer_id: "4", action: "BLOCK_SOURCE_ANOMALY" };
  const classification = { rows: [...safe, deferred], quarantined_rows: [deferred, standaloneReview] };
  const partition = partitionExecutableRows(classification);
  assert.deepEqual(partition.executable_rows, safe);
  assert.deepEqual(partition.review_rows, [deferred, standaloneReview]);
  assert.deepEqual(partition.review_offer_ids, ["3", "4"]);
  assert.equal(classification.rows.length, 3);
  assert.throws(() => partitionExecutableRows({ rows: safe, quarantined_rows: [deferred, deferred] }), /CLASSIFICATION_REVIEW_SCOPE_INVALID/);
  assert.throws(() => partitionExecutableRows({ rows: [safe[0], safe[0]], quarantined_rows: [] }), /CLASSIFICATION_EXECUTION_SCOPE_INVALID/);
});

test("availability calibration uses previously available variants without changing the active guard", () => {
  const scenario = sizedInput(1200);
  for (const row of scenario.sourceVariants.slice(-9)) row.in_stock = false;
  const result = classifyExistingOffers(scenario);
  assert.equal(result.reason, "MASS_OOS");
  assert.equal(result.availability_calibration.result, "PASS");
  assert.equal(result.availability_calibration.gross_threshold, 12);
  assert.equal(result.availability_calibration.newly_unavailable, 9);
});

test("availability calibration reports concentrated OOS even when restocks offset it", () => {
  const scenario = sizedInput(100);
  const family = scenario.targets[0].external_product_id;
  const familyRows = scenario.sourceVariants.filter(row => row.external_product_id === family);
  assert(familyRows.length >= 2);
  for (const row of familyRows) row.in_stock = false;
  for (const row of scenario.targets.slice(-familyRows.length)) row.in_stock = false;
  const result = classifyExistingOffers(scenario);
  assert.equal(result.availability_calibration.net_increase, 0);
  assert(result.availability_calibration.reasons.includes("PRODUCT_FAMILY_OOS"));
  assert.equal(result.availability_calibration.concentrated_families[0].external_product_id, family);
  assert.equal(result.guard_evidence.guards.find(guard => guard.guard === "MASS_OOS").result, "PASS");
  scenario.policy.proportional_stock_availability = "confirmed-catalogue-stock-v1";
  assert.notEqual(classifyExistingOffers(scenario).reason, "MASS_OOS");
  const optedIn = classifyExistingOffers({ ...scenario, enforceProportionalStock: true });
  assert.equal(optedIn.reason, "MASS_OOS");
  const qualified = isolateAggregateRiskRows(optedIn, { confirmedProportionalStock: true });
  assert(qualified.quarantined_rows.length >= familyRows.length);
  assert(qualified.rows.some(row => row.action === "UPDATE_STOCK" && row.source.in_stock === true));
});

test("availability calibration withholds a conclusion when a mapped source variant is missing", () => {
  const scenario = sizedInput(100);
  scenario.sourceVariants.pop();
  const result = classifyExistingOffers({ ...scenario, quarantineUnsafeRows: true });
  assert.equal(result.quarantined_rows.length, 1);
  assert.deepEqual(result.availability_calibration, { result: "INCOMPLETE_SCOPE" });
});

test("availability calibration distinguishes unknown source stock from an explicit OOS observation", () => {
  const scenario = sizedInput(100);
  scenario.sourceVariants[0].in_stock = null;
  const result = classifyExistingOffers(scenario);
  assert.deepEqual(result.availability_calibration, { result: "INCOMPLETE_SCOPE" });
});

test("confirmed proportional stock releases only independent stock rows from a fixed-count alert", () => {
  const scenario = sizedInput(1200);
  const familyId = scenario.sourceVariants[0].external_product_id;
  const family = scenario.sourceVariants.filter(row => row.external_product_id === familyId);
  for (const row of [...family, ...scenario.sourceVariants.slice(-5)]) row.in_stock = false;
  const classified = classifyExistingOffers(scenario);
  assert.equal(classified.reason, "MASS_OOS");
  assert.deepEqual(classified.availability_calibration.reasons, ["PRODUCT_FAMILY_OOS"]);
  assert.equal(isolateAggregateRiskRows(classified).quarantined_rows.length, family.length + 5);
  const confirmed = isolateAggregateRiskRows(classified, { confirmedProportionalStock: true });
  assert.equal(confirmed.proportional_stock_offer_ids.length, 5);
  assert.equal(confirmed.quarantined_rows.length, family.length);
  assert(confirmed.quarantined_rows.every(row => row.external_product_id === familyId));
});

test("confirmed proportional stock retains a large gross wave and an incomplete stock scope", () => {
  const scenario = sizedInput(1200);
  for (const row of scenario.sourceVariants.slice(-20)) row.in_stock = false;
  const complete = classifyExistingOffers(scenario);
  assert(complete.availability_calibration.reasons.includes("GROSS_OOS"));
  assert.equal(isolateAggregateRiskRows(complete, { confirmedProportionalStock: true }).quarantined_rows.length, 20);
  scenario.sourceVariants.splice(0, 1);
  const incomplete = classifyExistingOffers({ ...scenario, quarantineUnsafeRows: true });
  assert.equal(incomplete.availability_calibration.result, "INCOMPLETE_SCOPE");
  assert.equal(isolateAggregateRiskRows(incomplete, { confirmedProportionalStock: true }).quarantined_rows.length, 21);
});

test("confirmed proportional stock isolates exact missing variants and bounds their worst case", () => {
  const scenario = sizedInput(1339);
  scenario.policy.proportional_stock_availability = "confirmed-catalogue-stock-v1";
  for (const index of [30, 31, 32, 33, 34]) {
    scenario.targets[index].external_product_id = "verified-family";
    scenario.sourceVariants[index].external_product_id = "verified-family";
  }
  for (let index = 100; index < 322; index += 1) {
    scenario.targets[index].in_stock = false;
    scenario.sourceVariants[index].in_stock = index < 104;
  }
  for (const index of [30, 31, 32, 50, 51, 52, 53, 54, 55]) {
    scenario.sourceVariants[index].in_stock = false;
  }
  const missingIds = new Set([...scenario.targets.slice(110, 126), ...scenario.targets.slice(401, 403)]
    .map(row => row.external_variant_id));
  const sourceVariants = scenario.sourceVariants.filter(row => !missingIds.has(row.external_variant_id));
  const classify = variants => classifyExistingOffers({ ...scenario, sourceVariants: variants,
    quarantineUnsafeRows: true, enforceProportionalStock: true });
  const observed = classify(sourceVariants);
  assert.equal(observed.reason, "MASS_OOS");
  assert.equal(observed.availability_calibration.worst_case_newly_unavailable, 11);
  assert.equal(observed.availability_calibration.worst_case_net_increase, 7);
  assert.equal(observed.availability_calibration.gross_threshold, 12);
  assert.deepEqual(observed.availability_calibration.reasons, ["PRODUCT_FAMILY_OOS"]);
  assert.equal(isolateAggregateRiskRows(observed).quarantined_rows.length, 27);
  const confirmed = isolateAggregateRiskRows(observed, { confirmedProportionalStock: true });
  assert.deepEqual(confirmed.proportional_stock_offer_ids, scenario.targets.slice(50, 56).map(row => row.offer_id));
  assert.equal(confirmed.quarantined_rows.filter(row => row.reason === "SOURCE_VARIANT_MISSING").length, 18);
  assert.equal(confirmed.quarantined_rows.filter(row => row.reason === "MASS_OOS").length, 3);

  // An unobserved member prevents independent execution within its family.
  scenario.targets[110].external_product_id = scenario.targets[50].external_product_id;
  const sameFamily = isolateAggregateRiskRows(classify(sourceVariants), { confirmedProportionalStock: true });
  assert.deepEqual(sameFamily.proportional_stock_offer_ids, scenario.targets.slice(51, 56).map(row => row.offer_id));

  const moreMissing = classify(sourceVariants.filter(row => row.external_variant_id !== scenario.targets[403].external_variant_id));
  assert(moreMissing.availability_calibration.reasons.includes("GROSS_OOS"));
  assert.equal(isolateAggregateRiskRows(moreMissing, { confirmedProportionalStock: true }).proportional_stock_offer_ids, undefined);

  const invalidStock = classify(sourceVariants.map((row, index) => index === 30 ? { ...row, in_stock: null } : row));
  assert.equal(invalidStock.availability_calibration.result, "INCOMPLETE_SCOPE");
  assert.equal(isolateAggregateRiskRows(invalidStock, { confirmedProportionalStock: true }).proportional_stock_offer_ids, undefined);
});

test("aggregate guard failures isolate only risky rows through the shared review partition", () => {
  const unchanged = { offer_id: "1", action: "VERIFY_NO_CHANGE", changed_fields: { price: false, stock: false }, target: { in_stock: true }, source: { in_stock: true } };
  const newOos = { offer_id: "2", action: "UPDATE_STOCK", changed_fields: { price: false, stock: true }, target: { in_stock: true }, source: { in_stock: false } };
  const returned = { offer_id: "3", action: "UPDATE_STOCK", changed_fields: { price: false, stock: true }, target: { in_stock: false }, source: { in_stock: true } };
  const priorReview = { offer_id: "4", action: "UPDATE_STOCK", reason: "OWNER_DEFERRED_STOCK_REVIEW", changed_fields: { stock: true }, target: { in_stock: true }, source: { in_stock: false } };
  const isolatedOos = isolateAggregateRiskRows({ state: "BLOCKED", reason: "MASS_OOS", rows: [unchanged, newOos, returned], quarantined_rows: [priorReview] });
  assert.equal(isolatedOos.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.deepEqual(isolatedOos.rows.map((row) => row.offer_id), ["1", "3"]);
  assert.deepEqual(isolatedOos.quarantined_rows.map((row) => [row.offer_id, row.reason]), [["4", "OWNER_DEFERRED_STOCK_REVIEW"], ["2", "MASS_OOS"]]);
  const isolatedChange = isolateAggregateRiskRows({ state: "BLOCKED", reason: "MASS_CHANGE", rows: [unchanged, newOos, returned], quarantined_rows: [] });
  assert.deepEqual(isolatedChange.rows.map((row) => row.offer_id), ["1"]);
  assert.deepEqual(isolatedChange.quarantined_rows.map((row) => row.offer_id), ["2", "3"]);
  const priceReturn = { ...returned, offer_id: "5", action: "UPDATE_PRICE_AND_STOCK", changed_fields: { price: true, stock: true } };
  const combinedGuards = isolateAggregateRiskRows({
    state: "BLOCKED", reason: "MASS_OOS", rows: [unchanged, newOos, priceReturn], quarantined_rows: [],
    guard_evidence: { guards: [{ guard: "MASS_OOS", result: "BLOCK" }, { guard: "MASS_PRICE", result: "BLOCK" }, { guard: "MASS_CHANGE", result: "PASS" }] },
  });
  assert.deepEqual(combinedGuards.rows.map((row) => row.offer_id), ["1"]);
  assert.deepEqual(combinedGuards.quarantined_rows.map((row) => [row.offer_id, row.reason]), [["2", "MASS_OOS"], ["5", "MASS_PRICE"]]);
  assert.throws(() => isolateAggregateRiskRows({ state: "BLOCKED", reason: "IDENTITY_DRIFT", rows: [unchanged], quarantined_rows: [] }), /AGGREGATE_RISK_ISOLATION_INVALID/);
  assert.throws(() => isolateAggregateRiskRows({ state: "BLOCKED", reason: "MASS_OOS", rows: [unchanged], quarantined_rows: [] }), /AGGREGATE_RISK_ISOLATION_EMPTY/);
});

test("aggregate isolation preserves an existing identity quarantine without blocking unchanged offers", () => {
  const unchanged = { offer_id: "1", action: "VERIFY_NO_CHANGE", changed_fields: { price: false, stock: false }, target: { in_stock: true }, source: { in_stock: true } };
  // The identity guard has already removed the stock transition which triggered
  // MASS_OOS. Its original source/target evidence remains in quarantine.
  const held = { offer_id: "2", action: "BLOCK_IDENTITY_DRIFT", reason: "SOURCE_VARIANT_FLAVOUR_CONFLICT",
    changed_fields: { price: false, stock: false, url: false, blocked: true }, target: { in_stock: true }, source: { in_stock: false } };
  const input = { state: "BLOCKED", reason: "MASS_OOS", rows: [unchanged], quarantined_rows: [held],
    guard_evidence: { guards: [{ guard: "MASS_OOS", result: "BLOCK" }] } };
  const result = isolateAggregateRiskRows(input);
  assert.equal(result.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.deepEqual(result.rows, [unchanged]);
  assert.deepEqual(result.quarantined_rows, [held]);
  assert.deepEqual(result.guard_evidence, input.guard_evidence);
  assert.deepEqual(partitionExecutableRows(result, { approvedOfferIds: ["1", "2"] }).executable_rows, [unchanged]);
  assert.throws(() => isolateAggregateRiskRows({ ...input, quarantined_rows: [{ ...held, target: { in_stock: false } }] }), /AGGREGATE_RISK_ISOLATION_EMPTY/);
});

test("a confirmed promotion does not hold independent restocks within the ordinary change limit", () => {
  const policy = confirmedPricePolicyFor({ id: "10", slug: config.retailer_slug });
  const promotion = (restocks) => {
    const scenario = sizedInput(26);
    for (let index = 0; index < 8; index++) {
      const row = scenario.sourceVariants[index];
      row.price = (Number(row.price) - 1).toFixed(2);
    }
    for (let index = 8; index < 8 + restocks; index++) {
      scenario.targets[index].in_stock = false;
      scenario.sourceVariants[index].in_stock = true;
    }
    return classifyExistingOffers(scenario);
  };

  const oneRestock = promotion(1);
  assert.equal(oneRestock.reason, "MASS_CHANGE");
  const confirmed = ordinaryPriceOnlyOfferIds(oneRestock, policy);
  assert.equal(confirmed.length, 8);
  assert.equal(isolateAggregateRiskRows(oneRestock).rows.some(row => row.action === "UPDATE_STOCK"), false);
  const safe = isolateAggregateRiskRows(oneRestock, { confirmedPriceOfferIds: confirmed, confirmedPricePolicy: policy });
  assert.equal(safe.rows.filter(row => row.action === "UPDATE_STOCK").length, 1);
  assert.equal(safe.quarantined_rows.length, 0);

  const sixRestocks = promotion(6);
  const held = isolateAggregateRiskRows(sixRestocks, { confirmedPriceOfferIds: confirmed, confirmedPricePolicy: policy });
  assert.equal(held.rows.filter(row => row.action === "UPDATE_PRICE").length, 8);
  assert.equal(held.quarantined_rows.filter(row => row.reason === "MASS_CHANGE").length, 6);
});

test("a source ingredient deferral isolates the exact variants without relaxing exclusions or identity checks", () => {
  const scenario = sizedInput(26);
  for (const source of scenario.sourceVariants.slice(0, 2)) {
    source.catalogue_policy_code = "DEFER_INGREDIENT_REVIEW";
  }
  const heldIds = scenario.targets.slice(0, 2).map(row => String(row.offer_id)).sort();
  assert.equal(classifyExistingOffers(scenario).reason, "CATALOGUE_POLICY_SCOPE_BLOCKED");

  const result = classifyExistingOffers({ ...scenario, quarantineUnsafeRows: true });
  assert.equal(result.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.equal(result.rows.length, 24);
  assert.deepEqual(result.quarantined_rows.map(row => row.offer_id).sort(), heldIds);
  for (const held of result.quarantined_rows) {
    assert.equal(held.reason, "CATALOGUE_POLICY_DEFERRED");
    assert.equal(held.source_record_evidence.catalogue_policy_code, "DEFER_INGREDIENT_REVIEW");
    assert.deepEqual(held.changed_fields, { price: false, stock: false, url: false, blocked: true });
  }

  scenario.sourceVariants[0].product_name = "Melatonin";
  const excluded = classifyExistingOffers({ ...scenario, quarantineUnsafeRows: true });
  assert.equal(excluded.detail.policy_code, "EXCLUDE_MELATONIN");
  assert.equal(excluded.reason, "CATALOGUE_POLICY_SCOPE_BLOCKED");

  scenario.sourceVariants[0].product_name = undefined;
  scenario.sourceVariants[0].external_product_id = "unapproved-parent";
  assert.equal(classifyExistingOffers({ ...scenario, quarantineUnsafeRows: true }).reason, "IDENTITY_DRIFT");
});

test("closed action enum and changed-field bitmap cover all six executable actions", () => {
  assert.equal(ACTIONS.length, 8);
  assert.equal(config.target_shopify_identity_groups.flatMap((group) => group.external_variant_ids.map((variant) => `${group.external_product_id}:${variant}`)).length, 26);
  assert.deepEqual([[false,false,false],[true,false,false],[false,true,false],[true,true,false],[false,false,true],[true,false,true]].map(([price,stock,url]) => actionForChanges({ price, stock, url })), ["VERIFY_NO_CHANGE","UPDATE_PRICE","UPDATE_STOCK","UPDATE_PRICE_AND_STOCK","UPDATE_URL","UPDATE_PRICE_STOCK_URL"]);
});
test("full 26-row Jon's fixture classifies as deterministic verified no-change", () => {
  const first = buildDryRun(input()); const second = buildDryRun(input());
  assert.equal(first.state, "DRY_RUN_READY"); assert.equal(first.rows.length, 26); assert.equal(first.rows.every((row) => row.action === "VERIFY_NO_CHANGE"), true);
  assert.equal(first.expected_deltas.logical_field_deltas.last_checked_at_updates, 26); assert.equal(first.expected_deltas.row_count_deltas.price_history, 0); assert.equal(first.artifact_fingerprint, second.artifact_fingerprint);
  const classification = classifyExistingOffers(input());
  assert.equal(classification.action_manifest_fingerprint, fingerprint({ state: classification.state, rows: classification.rows, expected_deltas: classification.expected_deltas }));
});
test("single price, stock, combined, URL and composite changes classify exactly", () => {
  const scenarios = [
    ["UPDATE_PRICE", (d) => { d.sourceVariants[0].price = "17.49"; }],
    ["UPDATE_STOCK", (d) => { d.sourceVariants[0].in_stock = false; }],
    ["UPDATE_PRICE_AND_STOCK", (d) => { d.sourceVariants[0].price = "17.49"; d.sourceVariants[0].in_stock = false; }],
    ["UPDATE_URL", (d) => { d.sourceVariants[0].product_handle = "new-valid-handle"; }],
    ["UPDATE_PRICE_STOCK_URL", (d) => { d.sourceVariants[0].product_handle = "new-valid-handle"; d.sourceVariants[0].price = "17.49"; }],
  ];
  for (const [expected, mutate] of scenarios) { const result = classifyExistingOffers(input(mutate)); assert.equal(result.state, "DRY_RUN_READY"); assert.equal(result.rows.find((row) => row.action !== "VERIFY_NO_CHANGE").action, expected); }
});
test("identity, coverage, freshness and source-collapse anomalies block the whole run", () => {
  assert.equal(classifyExistingOffers(input((d) => d.sourceVariants.pop())).state, "BLOCKED");
  assert.equal(classifyExistingOffers(input((d) => { d.sourceVariants[0].external_product_id = "wrong"; })).action, "BLOCK_IDENTITY_DRIFT");
  const strictSkuPolicy=input((d) => { d.sourceVariants[0].external_sku = "unexpected"; });strictSkuPolicy.policy.ignore_source_sku=false;
  assert.equal(classifyExistingOffers(strictSkuPolicy).action, "BLOCK_IDENTITY_DRIFT");
  assert.equal(classifyExistingOffers({ ...input(), sourceCapturedAt: "2026-07-16T00:00:00.000Z" }).state, "BLOCKED");
  assert.equal(classifyExistingOffers({ ...input(), sourceProductCount: 4, previousSourceProductCount: 5 }).reason, "SOURCE_COLLAPSE");
  assert.equal(classifyExistingOffers(input((d) => { d.sourceVariants[0].shipping_cost = "0.00"; })).reason, "SHIPPING_POLICY_DRIFT");
});
test("unknown Shopify availability is held without inferring stock or hiding a proven sibling", () => {
  const scenario = input((data) => {
    const [wasUnavailable, wasAvailable, confirmedRestock] = data.targets;
    wasUnavailable.in_stock = false;
    confirmedRestock.in_stock = false;
    const product = {
      id: wasUnavailable.external_product_id,
      handle: data.sourceVariants[0].product_handle,
      variants: [
        { id: wasUnavailable.external_variant_id, price: wasUnavailable.price, available: "false" },
        { id: wasAvailable.external_variant_id, price: wasAvailable.price },
        { id: confirmedRestock.external_variant_id, price: confirmedRestock.price, available: true },
      ],
    };
    data.sourceVariants.splice(0, 3, ...projectShopifyVariants({ products: [product] }, { shippingCost: wasAvailable.shipping_cost }));
  });
  const result = classifyExistingOffers({ ...scenario, quarantineUnsafeRows: true });
  assert.equal(result.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.deepEqual(result.quarantined_rows.map(row => [row.offer_id, row.reason, row.source_record_evidence.observed_offer.in_stock]),
    scenario.targets.slice(0, 2).map(row => [row.offer_id, "SOURCE_RECORD_INVALID", null]));
  assert.deepEqual(result.rows.filter(row => row.action !== "VERIFY_NO_CHANGE").map(row => [row.offer_id, row.action]),
    [[scenario.targets[2].offer_id, "UPDATE_STOCK"]]);
  assert.equal(classifyExistingOffers(scenario).reason, "SOURCE_RECORD_INVALID");
});
test("execution artifacts bind semantic source fingerprints and reject semantic package reuse", () => {
  const first = buildDryRun(input());
  const changed = buildDryRun({ ...input(), semanticSourceFingerprint: "6".repeat(64) });
  const metadataOnly = input((data) => data.sourceVariants.forEach((row) => { row.source_updated_at = "2026-07-19T01:00:00.000Z"; }));
  metadataOnly.rawSourceFingerprint = "5".repeat(64);
  const metadataOnlyArtifact = buildDryRun(metadataOnly);
  assert.equal(first.source_snapshot_fingerprint, fixture.source_manifest_sha256);
  assert.equal(changed.source_snapshot_fingerprint, "6".repeat(64));
  assert.notEqual(first.artifact_fingerprint, changed.artifact_fingerprint);
  assert.equal(metadataOnlyArtifact.artifact_fingerprint, first.artifact_fingerprint);
  assert.throws(() => buildDryRun({ ...input(), semanticSourceFingerprint: "bad" }), /Raw and semantic source fingerprints/);
});
test("OOS, changed-row, mass-price and hard-price guardrails fail closed", () => {
  assert.equal(classifyExistingOffers(input((d) => d.sourceVariants.slice(0, 3).forEach((r) => { r.in_stock = false; }))).state, "DRY_RUN_READY");
  assert.equal(classifyExistingOffers(input((d) => d.sourceVariants.slice(0, 4).forEach((r) => { r.in_stock = false; }))).reason, "MASS_OOS");
  assert.equal(classifyExistingOffers(input((d) => d.sourceVariants.slice(0, 7).forEach((r) => { r.product_handle = `changed-${r.external_variant_id}`; }))).reason, "MASS_CHANGE");
  assert.equal(classifyExistingOffers(input((d) => d.sourceVariants.slice(0, 6).forEach((r) => { r.price = (Number(r.price) + 0.1).toFixed(2); }))).reason, "MASS_PRICE");
  assert.equal(classifyExistingOffers(input((d) => { d.sourceVariants[0].price = "40.00"; })).reason, "HARD_PRICE_ANOMALY");
});
test("a hard price anomaly can be reviewed only for one exact offer and must be consumed", () => {
  const scenario = input((data) => { data.sourceVariants[0].price = "40.00"; });
  scenario.reviewedPriceAnomalyOfferIds = [scenario.targets[0].offer_id];
  const reviewed = classifyExistingOffers(scenario);
  assert.equal(reviewed.state, "DRY_RUN_READY");
  assert.equal(reviewed.rows.filter((row) => row.action !== "VERIFY_NO_CHANGE").length, 1);
  assert.equal(reviewed.rows.find((row) => row.offer_id === scenario.targets[0].offer_id).action, "UPDATE_PRICE");

  const wrongScope = { ...scenario, reviewedPriceAnomalyOfferIds: [scenario.targets[1].offer_id] };
  assert.equal(classifyExistingOffers(wrongScope).reason, "HARD_PRICE_ANOMALY");
  const unused = input();
  unused.reviewedPriceAnomalyOfferIds = [unused.targets[0].offer_id];
  assert.equal(classifyExistingOffers(unused).reason, "REVIEWED_PRICE_SCOPE_MISMATCH");
});
test("isolation mode quarantines one hard price anomaly without hiding safe rows", () => {
  const scenario = input((data) => {
    data.sourceVariants[0].price = "40.00";
    data.sourceVariants[1].in_stock = false;
  });
  scenario.quarantineUnsafeRows = true;
  const isolated = classifyExistingOffers(scenario);
  assert.equal(isolated.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.equal(isolated.rows.length, 25);
  assert.equal(isolated.rows.filter((row) => row.action === "UPDATE_STOCK").length, 1);
  assert.deepEqual(isolated.quarantined_rows.map((row) => ({ offer_id: row.offer_id, action: row.action, reason: row.reason })), [{
    offer_id: scenario.targets[0].offer_id,
    action: "BLOCK_SOURCE_ANOMALY",
    reason: "HARD_PRICE_ANOMALY",
  }]);
  assert.equal(isolated.quarantined_rows[0].expected_deltas.logical_field_deltas.offer_price_updates, 0);
});
test("MASS_OOS ignores an unchanged historical OOS baseline but blocks genuine new transitions", () => {
  function fiveOfferInput(previousOos) {
    const scenario = input((data) => {
      data.targets = data.targets.slice(0, 5);
      data.sourceVariants = data.sourceVariants.slice(0, 5);
      for (let index = 0; index < previousOos; index += 1) {
        data.targets[index].in_stock = false;
        data.sourceVariants[index].in_stock = false;
      }
    });
    scenario.policy = { ...scenario.policy, required_matched_offers: 5 };
    return scenario;
  }

  const twoHistoricalOos = classifyExistingOffers(fiveOfferInput(2));
  assert.equal(twoHistoricalOos.state, "DRY_RUN_READY");
  assert.equal(twoHistoricalOos.rows.every((row) => row.action === "VERIFY_NO_CHANGE"), true);

  const allHistoricalOos = classifyExistingOffers(fiveOfferInput(5));
  assert.equal(allHistoricalOos.state, "DRY_RUN_READY");
  assert.equal(allHistoricalOos.rows.every((row) => row.action === "VERIFY_NO_CHANGE"), true);

  const restock = fiveOfferInput(1);
  restock.sourceVariants[0].in_stock = true;
  const restockResult = classifyExistingOffers(restock);
  assert.equal(restockResult.state, "DRY_RUN_READY");
  assert.equal(restockResult.rows.find((row) => row.offer_id === restock.targets[0].offer_id).action, "UPDATE_STOCK");

  for (const count of [4, 5]) {
    const scenario = fiveOfferInput(0);
    scenario.sourceVariants.slice(0, count).forEach((source) => { source.in_stock = false; });
    const blocked = classifyExistingOffers(scenario);
    assert.equal(blocked.reason, "MASS_OOS");
    assert.equal(blocked.detail.new_oos, count);
  }
});
test("MASS_OOS permits normal stock turnover when total OOS falls and all other global guards pass", () => {
  const scenario=sizedInput(506,"JONS_FULL_506_TURNOVER");
  for(let index=0;index<14;index+=1){scenario.targets[index].in_stock=false;scenario.sourceVariants[index].in_stock=true}
  for(let index=14;index<21;index+=1)scenario.sourceVariants[index].in_stock=false;
  const result=classifyExistingOffers(scenario);
  assert.equal(result.state,"DRY_RUN_READY");
  assert.equal(result.guard_evidence.previous_oos,14);
  assert.equal(result.guard_evidence.current_oos,7);
  assert.equal(result.guard_evidence.new_oos,7);
  assert.equal(result.guard_evidence.changed,21);
  assert.equal(result.guard_evidence.guards.find((guard)=>guard.guard==="MASS_OOS").result,"PASS");
  assert.equal(result.guard_evidence.guards.find((guard)=>guard.guard==="MASS_CHANGE").result,"PASS");
});
test("30 of 30 VERIFY_NO_CHANGE rows reconcile to zero changes and cannot produce MASS_CHANGE", () => {
  const result = classifyExistingOffers(sizedInput(30, "CREATINE_HEALTHY_30"));
  assert.equal(result.state, "DRY_RUN_READY");
  assert.equal(result.rows.length, 30);
  assert.equal(result.rows.every((row) => row.action === "VERIFY_NO_CHANGE"), true);
  assert.equal(result.guard_evidence.scope_name, "CREATINE_HEALTHY_30");
  assert.equal(result.guard_evidence.total, 30);
  assert.equal(result.guard_evidence.no_change, 30);
  assert.equal(result.guard_evidence.changed, 0);
  assert.equal(result.guard_evidence.changed_ratio, 0);
  assert.equal(result.guard_evidence.reconciled_total, 30);
  assert.equal(result.guard_evidence.guards.find((guard) => guard.guard === "MASS_CHANGE").result, "PASS");
});
test("guard evidence counts one real change exactly once and preserves the MASS_CHANGE boundary", () => {
  const atBoundary = sizedInput(4, "BOUNDARY_25_PERCENT");
  atBoundary.targets[0].in_stock = false;
  const boundaryResult = classifyExistingOffers(atBoundary);
  assert.equal(boundaryResult.state, "DRY_RUN_READY");
  assert.equal(boundaryResult.guard_evidence.changed, 1);
  assert.equal(boundaryResult.guard_evidence.action_counts.UPDATE_STOCK, 1);
  assert.equal(boundaryResult.guard_evidence.changed_ratio, 0.25);
  assert.equal(boundaryResult.guard_evidence.guards.find((guard) => guard.guard === "MASS_CHANGE").result, "PASS");

  const aboveBoundary = sizedInput(4, "ABOVE_BOUNDARY");
  aboveBoundary.targets[0].in_stock = false;
  aboveBoundary.targets[1].in_stock = false;
  const blocked = classifyExistingOffers(aboveBoundary);
  assert.equal(blocked.reason, "MASS_CHANGE");
  assert.equal(blocked.rows.length, 4);
  assert.equal(blocked.guard_evidence.changed, 2);
  assert.equal(blocked.guard_evidence.reconciled, true);
  assert.equal(Object.values(blocked.guard_evidence.action_counts).reduce((sum, count) => sum + count, 0), 4);
});
test("sequential classifications and stale blocked artifacts cannot leak guard state", () => {
  const blockedInput = sizedInput(5, "JONS_CHILD_5");
  blockedInput.targets[0].in_stock = false;
  blockedInput.targets[1].in_stock = false;
  const blocked = classifyExistingOffers(blockedInput);
  assert.equal(blocked.reason, "MASS_CHANGE");
  assert.equal(JSON.parse(JSON.stringify(blocked)).guard_evidence.changed, 2);

  const fresh = classifyExistingOffers(sizedInput(5, "JONS_CHILD_5"));
  assert.equal(fresh.state, "DRY_RUN_READY");
  assert.equal(fresh.guard_evidence.changed, 0);
  assert.equal(fresh.guard_evidence.guards.find((guard) => guard.guard === "MASS_CHANGE").result, "PASS");
  assert.deepEqual(fresh.guard_evidence.scope_row_ids, fresh.rows.map((row) => String(row.offer_id)));
});
test("artifact ordering and state transitions are stable and closed", () => {
  assert.deepEqual(sortRows([{ offer_id: "10" }, { offer_id: "2" }]).map((x) => x.offer_id), ["2", "10"]);
  assert.equal(fingerprint({ b: 2, a: 1 }), fingerprint({ a: 1, b: 2 })); assert.equal(canTransition("DRY_RUN_READY", "APPROVED"), true); assert.equal(transition("APPLYING", "APPLIED"), "APPLIED"); assert.throws(() => transition("BLOCKED", "APPROVED"), /Forbidden/);
});
test("CLI is dry-run only and approved execution needs injected RPC and approval", async () => {
  assert.throws(() => parseArgs([]), /requires/); assert.throws(() => parseArgs(["--input=x", "--output=outside.json"]), /inside tmp/);
  const dryRun = buildDryRun(input());
  assert.throws(() => buildDryRun({ ...input(), expectedMigrationVersions: undefined }), /migration versions/);
  assert.throws(() => buildDryRun({ ...input(), expectedMigrationFingerprint: undefined }), /migration fingerprint/);
  await assert.rejects(executeApprovedBatch({ approvalId: "approval", artifact: dryRun, rpc: async () => ({}) }), /execution artifact/);
  const plans = Object.fromEntries(dryRun.rows.map((row) => [row.offer_id, { meta: { operation_type: "verify_offer_no_change" } }]));
  const artifact = buildExecutionArtifact(dryRun, plans);
  const calls = []; const result = await executeApprovedBatch({ approvalId: "approval", executionFingerprint: "8".repeat(64), artifact, rpc: async (...args) => { calls.push(args); return { data: "ok" }; } });
  assert.equal(result.data, "ok"); assert.equal(calls[0][0], "execute_retailer_offer_sync_batch");
  assert.deepEqual(calls[0][1].p_request.expected_migration_versions, artifact.expected_migration_versions); assert.equal(calls[0][1].p_request.expected_migration_fingerprint, artifact.expected_migration_fingerprint);
});

test("shared CSV feed reader projects exact commercial rows without exposing its protected URL", async () => {
  const values = { product_id: "10", variant_id: "11", product_name: "Example", brand: "Brand", category: "Creatine", variant_name: "Berry", flavour: "Berry", size: "300g", sku: "SKU-11", ean: "", price: "20.00", sale_price: "18.99", current_price: "18.99", stock_status: "instock", product_url: "https://shop.example/product/example/?attribute_flavour=Berry", image_url: "https://shop.example/image.jpg", last_updated: "2026-09-08T10:00:00Z" };
  const csv = `${REQUIRED_COLUMNS.join(",")}\n${REQUIRED_COLUMNS.map(column => values[column]).join(",")}\n`;
  const projected = projectCsvRows(Buffer.from(csv), { storeUrl: "https://shop.example/", capturedAt: "2026-09-08T11:00:00Z" });
  assert.deepEqual(projected.sourceVariants[0], { external_product_id: "10", external_variant_id: "11", external_sku: "SKU-11", product_handle: "product/example", price: "18.99", in_stock: true, url: values.product_url, external_url: values.product_url, source_updated_at: values.last_updated });
  const result = await readCsvProductFeed({ feedUrl: "https://shop.example/?private_feed=secret-value", storeUrl: "https://shop.example/", maximumAttempts: 1, fetchImpl: async () => new Response(csv, { status: 200, headers: { "content-type": "text/csv; charset=utf-8" } }) });
  assert.equal(result.source_variants.length, 1);
  assert.equal(JSON.stringify(result).includes("secret-value"), false);
  assert.throws(() => safeFeedUrl("https://other.example/?private_feed=secret-value", "https://shop.example/"), /retailer HTTPS origin/);
});

test("shared CSV feed reader fails closed on schema, identity, stock and price drift", () => {
  const base = Object.fromEntries(REQUIRED_COLUMNS.map(column => [column, "x"]));
  Object.assign(base, { product_id: "10", variant_id: "11", current_price: "10.00", stock_status: "instock", product_url: "https://shop.example/product/x", last_updated: "2026-09-08T10:00:00Z" });
  const csv = rows => Buffer.from(`${REQUIRED_COLUMNS.join(",")}\n${rows.map(row => REQUIRED_COLUMNS.map(column => row[column]).join(",")).join("\n")}\n`);
  assert.throws(() => projectCsvRows(csv([{ ...base, current_price: "free" }]), { storeUrl: "https://shop.example/" }), /invalid current price/);
  assert.throws(() => projectCsvRows(csv([{ ...base, stock_status: "maybe" }]), { storeUrl: "https://shop.example/" }), /unknown stock status/);
  assert.throws(() => projectCsvRows(csv([base, base]), { storeUrl: "https://shop.example/" }), /duplicate source identity/);
});

test("shared CSV reader stops on denied access and respects a bounded Retry-After", async () => {
  const feedUrl = "https://shop.example/feed";
  const storeUrl = "https://shop.example/";
  const waits = [];
  let calls = 0;
  const options = { feedUrl, storeUrl, sleepImpl: async wait => { waits.push(wait); } };
  await assert.rejects(readCsvProductFeed({
    ...options,
    fetchImpl: async () => { calls += 1; return new Response("denied", { status: 403 }); },
  }), error => error.diagnostic.final_http_status === 403 && error.diagnostic.retry_count === 0);
  assert.equal(calls, 1);
  assert.deepEqual(waits, []);

  calls = 0;
  await assert.rejects(readCsvProductFeed({
    ...options,
    fetchImpl: async () => ++calls === 1
      ? new Response("", { status: 429, headers: { "retry-after": "2" } })
      : new Response("", { status: 429, headers: { "retry-after": "120" } }),
  }), error => error.diagnostic.final_http_status === 429 && error.diagnostic.retry_count === 1);
  assert.equal(calls, 2);
  assert.deepEqual(waits, [2000]);

  calls = 0;
  await assert.rejects(readCsvProductFeed({
    ...options,
    fetchImpl: async () => { calls += 1; return new Response("", { status: 429 }); },
  }), error => error.diagnostic.final_http_status === 429 && error.diagnostic.retry_count === 0);
  assert.equal(calls, 1);
  assert.deepEqual(waits, [2000]);
});

test("shared CSV reader cancels an oversized stream before parsing or retrying", async () => {
  let cancelled = false;
  let calls = 0;
  const body = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(8)); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(readCsvProductFeed({
    feedUrl: "https://shop.example/feed",
    storeUrl: "https://shop.example/",
    maximumBytes: 4,
    fetchImpl: async () => {
      calls += 1;
      return new Response(body, { headers: { "content-type": "text/csv" } });
    },
  }), /CSV feed size is outside the approved boundary/);
  assert.equal(cancelled, true);
  assert.equal(calls, 1);
});

test("10 Reps uses the shared refresh profile with one frozen existing-offer scope", () => {
  const config = require("../config/retailers/10reps-offer-sync.json");
  const file = path.join(__dirname, "..", config.manifest_path);
  const bytes = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const manifest = JSON.parse(bytes);
  assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), config.manifest_sha256);
  assert.equal(config.source_platform, "CSV_PRODUCT_FEED");
  assert.equal(config.approved_mapping_count, 950);
  assert.equal(config.discovery_policy.catalogue_creates, false);
  assert.equal(config.policy.mapping_creates, false);
  assert.deepEqual(config.policy.allowed_fields, ["price", "in_stock", "last_checked_at"]);
  assert.equal(config.shipping_policy.cost_gbp, "3.99");
  assert.equal(manifest.rows.length, 950);
  assert.equal(new Set(manifest.rows.map(row => row.external_variant_id)).size, 950);
  assert.ok(manifest.rows.every(row => row.mapping_id && row.offer_id && row.canonical_product_id && row.canonical_variant_id));
});

test("shared refresh source accepts a BOM-prefixed protected local environment file", () => {
  const source = fs.readFileSync(path.join(__dirname, "fit-house-offer-refresh.js"), "utf8");
  assert.match(source, /line\.replace\(\/\^\\uFEFF\//);
  assert.match(source, /config\.local_env_path==="\.\.\/supplementscout\.env\.10reps\.local"/);
});

test("database validation shares the classifier rule for an unchanged historical OOS baseline", () => {
  const migration = fs.readFileSync(path.resolve(
    "supabase/migrations/20261008100000_align_shared_stable_oos_validation.sql",
  ), "utf8");
  const rollback = fs.readFileSync(path.resolve(
    "supabase/rollbacks/20261008100000_align_shared_stable_oos_validation.sql",
  ), "utf8");

  assert.match(migration,
    /v_new_oos>0 and v_total_oos::numeric\/v_row_count>v_maximum_total_oos/);
  assert.match(migration,
    /md5\(v_shared_definition\) <> '49d36240cb3f7c9fed12f63b145e93f0'/);
  assert.match(migration,
    /v_shared_definition, v_old_oos_guard, v_new_oos_guard/);
  assert.match(migration,
    /retailer_offer_sync_validate_batch_read_only_unreviewed_interna/);
  assert.match(migration,
    /return public\.retailer_offer_sync_validate_before_reviewed_mixed\(p_request\)/);
  assert.match(migration,
    /replace\(v_dispatch_definition, v_fit_route, ''\)/);
  assert.doesNotMatch(migration,
    /v_dispatch_definition\s*:=\s*replace\([^;]+validate_fit_house_stable_oos_read_only[^;]+validate_fit_house_stable_oos_read_only/);
  assert.doesNotMatch(migration,
    /(?:insert into|update|delete from) public\.(?:products|product_variants|retailer_products|offers|price_history)/i);
  assert.match(rollback, /49d36240cb3f7c9fed12f63b145e93f0/);
  assert.match(rollback, /a9e191f447a1efda3cf788019b5bd79a/);
  assert.match(rollback,
    /v_dispatch_definition, v_dispatch_anchor, v_fit_route \|\| v_dispatch_anchor/);
  assert.doesNotMatch(rollback,
    /(?:insert into|update|delete from) public\.(?:products|product_variants|retailer_products|offers|price_history)/i);
});

module.exports = { input, inventory };
