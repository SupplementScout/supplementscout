const assert = require("node:assert/strict");

require("node:test")("owner policy cannot be bypassed by rebuilding a reviewed existing import plan", () => {
  const { buildAtomicImportPlan } = require("./import-products");
  for (const name of ["Melatonin 1mg", "Melatonin 4mg", "Ultra Nutrio Limitless Nootropic 100 Capsules"]) {
    assert.throws(() => buildAtomicImportPlan({ row: { product_name: name, __reviewed_catalogue_identity: { approved: true } } }),
      /prohibited catalogue type|catalogue policy deferred/);
    assert.throws(() => buildAtomicImportPlan({ row: { product_name: "Other source alias" }, product: { name } }),
      error => error.code === "CATALOGUE_POLICY_SCOPE_BLOCKED");
  }
});
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { parse } = require("csv-parse/sync");

const {
  applyArtifactPlan,
  approveArtifactPlan,
  assessVariantCompatibility,
  buildDryRunArtifact,
  buildRetailerProductPayload,
  buildRowLevelOfferResults,
  buildVariantEvidence,
  collectCanonicalVariantEvidence,
  createManualDryRunPlanner,
  formatPreflightReport,
  getExternalGtin,
  getProductLevelGtin,
  getOfferUrl,
  getRetailerProductUrl,
  isAmbiguousFeedRow,
  isExactEbayCrossProductParentVariant,
  isExactPredatorsGearCrossProductParentVariant,
  isExactEbayBatchRAnimalPakUnitCount,
  isProductGtinVerified,
  loadDryRunArtifact,
  parseArgs,
  parseFlavour,
  parsePackCount,
  parseExternalOptions,
  parseProductFormat,
  parseStrictBoolean,
  parseSize,
  parseVariantIdentity,
  normalizeCategory,
  normalizeFlavour,
  normalizeCanonicalRetailerFeedRows,
  planFingerprint,
  normalizeShippingForImport,
  priceHistoryTotal,
  resolvePlanTimestamp,
  runImportRows: runImportRowsRaw,
  setSupabaseForTests,
  shouldLogCategoryNormalization,
  sourceFingerprintProjection,
  sourceRowFingerprint,
  validatePilotApply,
  writeDryRunArtifact,
} = require("./import-products");
const {
  getSafeCreateExclusionReasons,
  isSafeCreateRowAmbiguous,
  rowIdentityKey,
} = require("./lib/feed-variant-guards");
const {
  canonicalJson,
  normalizeDecimalString,
} = require("./lib/canonical-json");
const {
  canonicalEvidenceSha256,
} = require("./lib/reviewed-catalogue-canonical-evidence");
const predatorsReviewedNewProducts = require("../config/retailers/predators-gear-reviewed-new-products-v1.json");
const predatorsReviewedNewProductsV3 = require("../config/retailers/predators-gear-reviewed-new-products-v3.json");
const predatorsReviewedCm3MissingVariants = require("../config/retailers/predators-gear-reviewed-cm3-missing-variants-v1.json");
const tenRepsReviewedNewProductsV8 = require("../config/retailers/10reps-reviewed-new-products-v8.json");
const tenRepsReviewedNewProductsV9 = require("../config/retailers/10reps-reviewed-new-products-v9-large-101.json");
const tenRepsReviewedCatalogueV10 = require("../config/retailers/10reps-reviewed-catalogue-v10-93.json");

test("new import serialization preserves UTF-16 and numeric-looking key order", () => {
  const { assertPostgresJsonCompatible } = require("./lib/canonical-json");
  const value = {
    "2": "second", "10": "tenth", Supply: "30", pack_count: "1",
    Flavour: "Orange", "\uE000": "private", "\u{10000}": "supplementary",
    nested: [true, null, { "e\u0301": "combining", "é": "precomposed", "😀": "face" }],
  };
  assertPostgresJsonCompatible(value);
  assert.equal(canonicalJson(value),
    '{"10":"tenth","2":"second","Flavour":"Orange","Supply":"30","nested":[true,null,{"é":"combining","é":"precomposed","😀":"face"}],"pack_count":"1","𐀀":"supplementary","":"private"}');
  assert.equal(canonicalJson({ schema_version: 1, amount: 1.25, decimal: "1.250" }),
    '{"amount":1.25,"decimal":"1.250","schema_version":1}');
  assert.equal(canonicalJson({ quote: '"\\\b\f\n\r\t' }), '{"quote":"\\\"\\\\\\b\\f\\n\\r\\t"}');
});

test("new import contracts reject values that cannot survive PostgreSQL jsonb before hashing", () => {
  const { assertPostgresJsonCompatible } = require("./lib/canonical-json");
  for (const value of ["\u0000", "\ud800", "\udc00", { "bad\u0000": "key" },
    { a: undefined }, [undefined], new Array(1), NaN, Infinity, new Date(0), 12n]) {
    assert.throws(() => assertPostgresJsonCompatible(value), /NUL|surrogate|JSON|undefined|finite/);
    assert.throws(() => planFingerprint({ meta: { version: "4" }, value }), /NUL|surrogate|JSON|undefined|finite/);
  }
  const cycle = {}; cycle.self = cycle;
  assert.throws(() => assertPostgresJsonCompatible(cycle), /Cyclic/);
  const shared = { value: "valid" };
  assert.doesNotThrow(() => assertPostgresJsonCompatible([shared, shared, "😀", "𐀀"]));
});

test("contract version and review state remain part of the immutable plan fingerprint", () => {
  const plan = { meta: { version: "4", plan_kind: "manual", operation_type: "standard_import", plan_fingerprint: null },
    expected_state: { product: { id: "9007199254740993", name: "Example" } },
    approval: { approved: false, approval_type: "none" } };
  const fingerprint = planFingerprint(plan);
  for (const mutate of [p => { p.meta.version = "2"; },
    p => { p.expected_state.product.name = "Changed"; },
    p => { p.approval.approved = true; }]) {
    const changed = structuredClone(plan); mutate(changed);
    assert.notEqual(planFingerprint(changed), fingerprint);
  }
  const legacy = { meta: { version: "2", plan_fingerprint: null }, value: { Supply: "30", physical_format: "powder" } };
  assert.equal(planFingerprint(legacy), crypto.createHash("md5").update(canonicalJson(legacy)).digest("hex"));
});

test("v4 CLI requires explicit manual dry-run and never switches the default producer", () => {
  assert.equal(parseArgs(["--dry-run"]).contractVersion, undefined);
  assert.equal(parseArgs(["--dry-run", "--mode=manual", "--contract-version=4"]).contractVersion, "4");
  for (const args of [["--contract-version=4"], ["--dry-run", "--mode=feed", "--contract-version=4"],
    ["--dry-run", "--contract-version=99"], ["--dry-run", "--contract-version=4", "--approve-plan"],
    ["--dry-run", "--contract-version=4", "--contract-version=4"]]) assert.throws(() => parseArgs(args));
});

test("manual v4 physical count selects exact tablets and seals the actual count", async () => {
  const { createStateClient } = require("./lib/reviewed-catalogue-state");
  const product = { id: "101", name: "Example Mineral", slug: "example-mineral", brand: "Example", category: "Minerals",
    product_format: "tablet", gtin: null, is_active: true, merged_into_product_id: null };
  const variants = [60, 120].map((count, index) => ({ id: String(201 + index), product_id: "101",
    variant_key: `unflavoured-${count}tablets`, display_name: `Unflavoured / ${count} tablets`,
    flavour_code: "unflavoured", flavour_label: "Unflavoured", size_value: null, size_unit: null,
    pack_count: "1", product_format: "tablet", gtin: null, is_active: true, is_default: false }));
  const rowFor = count => baseFeedRow({ product_id: "101", product_variant_id: String(count === 60 ? 201 : 202),
    source_captured_at: "2026-11-24T12:00:00.000Z",
    product_name: product.name, slug: product.slug, brand: product.brand, category: product.category,
    variant_name: `Unflavoured / ${count} tablets`, flavour: "Unflavoured", size: "", size_unit: "",
    product_format: "tablet", unit_count: String(count), unit_type: "tablets", pack_count: "1",
    gtin: "", external_gtin: "", external_product_id: "parent", external_variant_id: String(count),
    external_url: `https://retailer.test/mineral?variant=${count}`,
    external_options: JSON.stringify({ Flavour: "Unflavoured", physical_unit_count: String(count), physical_format: "tablet" }) });
  const run = async row => {
    setSupabaseForTests(createStateClient({ retailer: { id: "1", name: "Retailer One", slug: "retailer-one", website: "https://retailer.test" },
      products: [product], product_variants: variants, retailer_products: [], offers: [], price_history: [] }));
    return runImportRowsRaw([row], { mode: "manual", dryRun: true, contractVersion: "4" });
  };
  for (const count of [60, 120]) {
    const result = await run(rowFor(count));
    assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
    const plan = result.report.approvedRows[0].importPlan;
    assert.equal(plan.product_variant.id, String(count === 60 ? 201 : 202));
    assert.equal(plan.product_variant.evidence.unit_count, String(count));
    assert.equal(plan.product_variant.evidence.unit_type, "tablets");
    assert.equal(plan.meta.version, "4");
    assert.equal(plan.approval.approved, false);
    assert.equal(plan.offer.values.last_checked_at, "2026-11-24T12:00:00.000Z");
  }
  for (const change of [
    { source_captured_at: "" }, { source_captured_at: "2026-11-24T12:00:00" },
    { unit_count: "", unit_type: "", product_variant_id: "" },
    { unit_type: "servings" }, { unit_type: "capsules" }, { unit_count: "500", unit_type: "mg" },
    { variant_name: "Unflavoured / 120 tablets" },
    { variant_name: "2 x 60 tablets", pack_count: "1" },
    { unit_count: "120", product_variant_id: "201", variant_name: "Unflavoured / 120 tablets",
      external_options: JSON.stringify({ Flavour: "Unflavoured", physical_unit_count: "120" }) },
  ]) {
    const result = await run({ ...rowFor(60), ...change });
    assert.equal(result.planned, 0, JSON.stringify(change));
    assert.equal(result.blockedRows.length, 1);
  }
  assert.equal(collectCanonicalVariantEvidence(rowFor(60)).unitCount, undefined, "legacy generic evidence remains unchanged");
});

test("manual V4 retains native physical Size for a verified product-level count", async () => {
  const { createStateClient } = require("./lib/reviewed-catalogue-state");
  const retailer = { id: "1", name: "Retailer One", slug: "retailer-one", website: "https://retailer.test" };
  const product = { id: "101", name: "Example Mineral", slug: "example-mineral", brand: "Example", category: "Minerals",
    product_format: "capsule", is_active: true, merged_into_product_id: null, gtin: null,
    unit_count: 120, unit_type: "capsule", serving_count_verified: 60, unit_pricing_verified: true };
  const variant = { id: "201", product_id: product.id, variant_key: "60-servings", display_name: "60 Servings",
    flavour_code: null, flavour_label: null, size_value: "60", size_unit: "servings",
    pack_count: 1, product_format: "capsule", is_active: true, is_default: false, gtin: null };
  const row = baseFeedRow({ product_id: product.id, product_variant_id: variant.id,
    source_captured_at: "2026-11-24T12:00:00.000Z", product_name: product.name, slug: product.slug, brand: product.brand,
    category: product.category, variant_name: "120 Caps", flavour: "", size: "60", size_unit: "servings",
    product_format: "capsule", unit_count: "120", unit_type: "capsule", pack_count: "1",
    gtin: "", external_gtin: "", external_product_id: "parent", external_variant_id: "120",
    external_url: "https://retailer.test/mineral?variant=120", external_options: JSON.stringify({ Size: "120 Caps" }) });
  const run = (source, facts = product) => {
    setSupabaseForTests(createStateClient({ retailer, products: [facts], product_variants: [variant],
      retailer_products: [], offers: [], price_history: [] }));
    return runImportRowsRaw([source], { mode: "manual", dryRun: true, contractVersion: "4" });
  };
  const result = await run(row);
  assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product_variant.evidence.size_value, "60");
  assert.equal(plan.product_variant.evidence.unit_count, "120");
  assert.deepEqual(plan.product_variant.evidence.external_options, { Size: "120 Caps" });
  assert.deepEqual(plan.retailer_product.values.external_options, { Size: "120 Caps" });
  assert.equal((await run({ ...row, external_options: JSON.stringify({ Size: "60 Caps" }) })).planned, 0);
  assert.equal((await run(row, { ...product, unit_pricing_verified: false })).planned, 0);
  assert.equal((await run(row, { ...product, serving_count_verified: null })).planned, 0);
});

test("canonical count parser stays strict by default and rejects ambiguous pack identities", () => {
  const { parseCount } = require("./lib/reviewed-catalogue-v3");
  assert.equal(parseCount("Unflavoured / 60 tablets"), null);
  assert.deepEqual(parseCount("unflavoured-60tablets", { canonicalDisplay: true }), { count_value: "60", count_unit: "tablets" });
  for (const value of ["2 x 60 tablets", "1 pack of 120 tablets", "60 tablets / 120 tablets", "500 mg", "60 servings"]) {
    const count = parseCount(value, { canonicalDisplay: true });
    assert.ok(count === null || count.count_unit === "servings", value);
  }
});

test("manual v4 reviewed parent membership permits exact cross-size siblings and rejects peer drift", async () => {
  const { createStateClient } = require("./lib/reviewed-catalogue-state");
  const { buildExpectedImportState } = require("./import-products");
  const { reviewedParentPeerState, normalizeSharedParentPeer, sha256Canonical } = require("./lib/retailer-shared-parent-identity");
  const retailer = { id: "1", name: "Retailer One", slug: "retailer-one", website: "https://retailer.test" };
  const product = { id: "101", name: "TEST ONLY protein 908g", slug: "test-protein", brand: "Example", category: "Protein",
    product_format: "powder", gtin: null, is_active: true, merged_into_product_id: null };
  const peer = { id: "301", retailer_id: "1", product_id: "102", product_variant_id: "203",
    external_product_id: "parent", external_variant_id: "1816", external_sku: "peer-sku", external_gtin: null,
    external_options: { Flavour: "Tiramisu", Size: "1816g" }, external_url: "https://retailer.test/shared?variant=1816",
    updated_at: "2026-11-24T12:00:00.123456Z" };
  for (const flavour of ["Strawberry", "Vanilla"]) {
    const variant = { id: "201", product_id: "101", variant_key: `${flavour.toLowerCase()}-908g`,
      display_name: `${flavour} / 908g`, flavour_code: flavour.toLowerCase(), flavour_label: flavour,
      size_value: "908", size_unit: "g", pack_count: "1", product_format: "powder", gtin: null, is_active: true, is_default: false };
    const raw = baseFeedRow({ product_id: "101", product_variant_id: "201", product_name: product.name, slug: product.slug,
      source_captured_at: "2026-11-24T12:00:00.000Z",
      brand: product.brand, category: product.category, flavour, variant_name: variant.display_name, size: "908", size_unit: "g",
      product_format: "powder", pack_count: "1", gtin: "", external_gtin: "", external_sku: "incoming-sku",
      external_product_id: "parent", external_variant_id: `908-${flavour}`, external_url: `https://retailer.test/shared?variant=908-${flavour}`,
      source_seller: "test-seller", product_version: "TEST ONLY 908g", source_evidence_fingerprint: "e".repeat(64),
      external_options: JSON.stringify({ Flavour: flavour, Size: "908g" }) });
    const reset = (peers = [peer]) => setSupabaseForTests(createStateClient({ retailer, products: [product], product_variants: [variant],
      retailer_products: peers, offers: [], price_history: [] }));
    reset();
    assert.equal((await runImportRowsRaw([raw], { mode: "manual", dryRun: true, contractVersion: "4" })).planned, 0);
    const expectedPeers = [reviewedParentPeerState(peer)];
    const incoming = normalizeSharedParentPeer({ retailer_id: retailer.id, product_id: product.id, product_variant_id: variant.id,
      canonical_variant: null, external_product_id: raw.external_product_id, external_variant_id: raw.external_variant_id,
      external_sku: raw.external_sku, external_gtin: null, external_options: JSON.parse(raw.external_options), external_url: raw.external_url, legacy: false });
    const row = testOnlyManualResolution(structuredClone(raw), buildExpectedImportState({ product, retailer, productVariant: variant }),
      { parentMembership: { complete_scope: true, incoming, expected_peers: expectedPeers, peer_set_fingerprint: sha256Canonical(expectedPeers) } });
    reset();
    const result = await runImportRowsRaw([row], { mode: "manual", dryRun: true, contractVersion: "4" });
    assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
    assert.equal(result.report.approvedRows[0].importPlan.approval.approved, false);
    assert.deepEqual(peer.external_options, { Flavour: "Tiramisu", Size: "1816g" });
    for (const peers of [[{ ...peer, updated_at: "2026-11-25T12:00:00Z" }], [{ ...peer, product_id: "999" }],
      [peer, { ...peer, id: "302", external_variant_id: "unknown-sibling" }], []]) {
      reset(peers);
      const changed = await runImportRowsRaw([row], { mode: "manual", dryRun: true, contractVersion: "4" });
      assert.equal(changed.planned, 0, JSON.stringify(peers));
    }
  }
});

function testOnlyManualResolution(row, expectedState, { flavourAlias = null, parentMembership = null } = {}) {
  const { MANUAL_OWNER_RESOLUTION_KIND, canonicalEvidenceSha256 } = require("./lib/reviewed-catalogue-canonical-evidence");
  const { normalizeNumbersToDecimalStrings } = require("./lib/canonical-json");
  const review = { kind: MANUAL_OWNER_RESOLUTION_KIND, decision: "OWNER_CONFIRMED_EXACT_IDENTITY_RESOLUTION",
    authorized_by: "phase14-test-owner", authorized_at: "2026-11-25T10:00:00.000Z", source_row_fingerprint: null,
    expected_state_fingerprint: canonicalEvidenceSha256(normalizeNumbersToDecimalStrings(expectedState)),
    binding: { seller: row.source_seller, brand: row.brand, product_name: row.product_name,
      product_version: row.product_version, source_evidence_fingerprint: row.source_evidence_fingerprint },
    flavour_aliases: flavourAlias ? { [row.external_variant_id]: { ...flavourAlias, resolution: "OWNER_CONFIRMED_EQUIVALENT_PRODUCT_VARIANT" } } : null,
    parent_membership: parentMembership, decision_evidence_sha256: null };
  row.owner_resolutions = review;
  review.source_row_fingerprint = sourceRowFingerprint(row);
  review.decision_evidence_sha256 = canonicalEvidenceSha256(normalizeNumbersToDecimalStrings(review));
  return row;
}

test("manual v4 uses exact scoped owner flavour resolutions while preserving literal source options", async () => {
  const { createStateClient } = require("./lib/reviewed-catalogue-state");
  const { buildExpectedImportState } = require("./import-products");
  const pairs = [["Cola Millions", "Millions Cola"], ["Pineapple Millions", "Millions Pineapple"],
    ["Ice Blue Razz", "Icy Blue Raz"], ["Icy Blue Razz", "Icy Blue Raz"],
    ["Pineapple Millions", "Millions Pineapple"], ["Grape Gazillionz", "Grape Gazillions"],
    ["Cookies & Cream", "Cookies N Cream"], ["Icy Blue Razz", "Icy Blue Raz"],
    ["Icy Blue Razz", "Icy Blue Raz"], ["Peach Iced Tea", "Peach Ice Tea"],
    ["Strawberry & Cream", "Strawberry Cream"]];
  for (const [canonical, source] of pairs) {
    const retailer = { id: "1", name: "Retailer One", slug: "retailer-one", website: "https://retailer.test" };
    const product = { id: "101", name: "TEST ONLY Powder", slug: "test-only-powder", brand: "Example", category: "Protein",
      product_format: "powder", gtin: null, is_active: true, merged_into_product_id: null };
    const variant = { id: "201", product_id: "101", variant_key: "exact-1000g", display_name: `${canonical} / 1000g`,
      flavour_code: normalizeFlavour(canonical), flavour_label: canonical, size_value: "1000", size_unit: "g",
      pack_count: "1", product_format: "powder", gtin: null, is_active: true, is_default: false };
    const reset = () => setSupabaseForTests(createStateClient({ retailer, products: [product], product_variants: [variant],
      retailer_products: [], offers: [], price_history: [] }));
    const raw = baseFeedRow({ product_id: "101", product_variant_id: "201", product_name: product.name, slug: product.slug,
      source_captured_at: "2026-11-24T12:00:00.000Z",
      brand: product.brand, category: product.category, flavour: canonical, variant_name: variant.display_name,
      size: "1000", size_unit: "g", product_format: "powder", pack_count: "1", gtin: "", external_gtin: "",
      external_product_id: "parent", external_variant_id: "variation", source_seller: "test-seller",
      product_version: "TEST ONLY exact version", source_evidence_fingerprint: "e".repeat(64),
      external_options: JSON.stringify({ Flavour: source, physical_format: "powder", pack_count: "1" }) });
    reset();
    const blocked = await runImportRowsRaw([raw], { mode: "manual", dryRun: true, contractVersion: "4" });
    assert.equal(blocked.planned, 0);
    const row = testOnlyManualResolution(structuredClone(raw), buildExpectedImportState({ product, retailer, productVariant: variant }),
      { flavourAlias: { source, canonical } });
    reset();
    const result = await runImportRowsRaw([row], { mode: "manual", dryRun: true, contractVersion: "4" });
    assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
    const plan = result.report.approvedRows[0].importPlan;
    assert.equal(plan.retailer_product.values.external_options.Flavour, source);
    assert.equal(plan.product_variant.evidence.external_options.Flavour, source);
    assert.equal(plan.approval.approved, false);
    assert.equal(row.flavour, canonical);
    for (const mutate of [r => { r.source_seller = "another-seller"; }, r => { r.external_variant_id = "other"; },
      r => { r.product_variant_id = "999"; }, r => { r.size = "810"; }, r => { r.product_version = "another-version"; },
      r => { r.brand = "Other"; }, r => { r.owner_resolutions.decision = "PROPOSED"; },
      r => { r.owner_resolutions.decision_evidence_sha256 = "0".repeat(64); },
      r => { r.external_options = JSON.stringify({ Flavour: "Blue Raspberry" }); }]) {
      const changed = structuredClone(row); mutate(changed); reset();
      const rejected = await runImportRowsRaw([changed], { mode: "manual", dryRun: true, contractVersion: "4" });
      assert.equal(rejected.planned, 0, `${canonical}: ${JSON.stringify(changed)}`);
    }
    reset();
    const legacy = await runImportRowsRaw([row], { mode: "manual", dryRun: true });
    assert.equal(legacy.planned, 0, "new resolution cannot downgrade to the legacy contract");
  }
});

const PREDATORS_REVIEWED_NEW_PRODUCTS_SHA =
  predatorsReviewedNewProducts.canonical_csv.sha256;
const PREDATORS_REVIEWED_NEW_PRODUCTS_SIMPLE2_SHA =
  predatorsReviewedNewProducts.post_create_remaining_simple_profile.sha256;
const PREDATORS_REVIEWED_NEW_PRODUCTS_SIBLING2_SHA =
  predatorsReviewedNewProducts.post_create_remaining_sibling_profile.sha256;
const PREDATORS_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA =
  predatorsReviewedNewProductsV3.initial_anchor_profile.sha256;
const PREDATORS_REVIEWED_NEW_PRODUCTS_V3_REMAINING_SHA =
  predatorsReviewedNewProductsV3.remaining_sibling_profile.sha256;
const PREDATORS_REVIEWED_CM3_MISSING_VARIANTS_SHA =
  predatorsReviewedCm3MissingVariants.canonical_csv.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_SHA =
  tenRepsReviewedNewProductsV8.bootstrap_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_SHA =
  tenRepsReviewedNewProductsV8.time4_remaining_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_REMAINING_SHA =
  tenRepsReviewedNewProductsV8.remaining_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_SHA =
  tenRepsReviewedNewProductsV9.bootstrap_profile.sha256;
const TEN_REPS_REVIEWED_CATALOGUE_V10_SHA =
  tenRepsReviewedCatalogueV10.bootstrap_profile.sha256;

function tenRepsReviewedCatalogueV10BootstrapRows() {
  const ids = new Set(tenRepsReviewedCatalogueV10.bootstrap_profile.external_variant_ids);
  return tenRepsReviewedCatalogueV10.rows
    .filter((reviewed) => ids.has(reviewed.external_variant_id))
    .map((reviewed) => baseCanonicalFeedRow({
      retailer_name: tenRepsReviewedCatalogueV10.retailer.name,
      retailer_website: tenRepsReviewedCatalogueV10.retailer.website,
      product_id: "", product_variant_id: "",
      external_product_id: reviewed.external_product_id,
      external_variant_id: reviewed.external_variant_id,
      external_sku: reviewed.external_sku || "", external_gtin: "",
      external_options: JSON.stringify(reviewed.external_options),
      product_name: reviewed.product_name, variant_name: reviewed.variant_name,
      brand: reviewed.brand, category: reviewed.category, description: "",
      image: reviewed.image, slug: reviewed.slug,
      external_url: reviewed.source_url, affiliate_url: reviewed.source_url,
      price: reviewed.price.toFixed(2), shipping_known: "true", shipping_cost: "3.99",
      total_price: reviewed.delivered_price.toFixed(2), in_stock: "true", is_for_sale: "true",
      size: String(reviewed.size), size_unit: reviewed.size_unit, flavour: reviewed.flavour,
      product_format: reviewed.product_format, pack_count: "1",
    }));
}

function tenRepsReviewedNewProductsV9BootstrapRows() {
  const ids = new Set(tenRepsReviewedNewProductsV9.bootstrap_profile.external_variant_ids);
  return tenRepsReviewedNewProductsV9.rows
    .filter((reviewed) => ids.has(reviewed.external_variant_id))
    .map((reviewed) => baseCanonicalFeedRow({
      retailer_name: tenRepsReviewedNewProductsV9.retailer.name,
      retailer_website: tenRepsReviewedNewProductsV9.retailer.website,
      product_id: "",
      product_variant_id: "",
      external_product_id: reviewed.external_product_id,
      external_variant_id: reviewed.external_variant_id,
      external_sku: reviewed.external_sku || "",
      external_gtin: "",
      external_options: JSON.stringify(reviewed.external_options),
      product_name: reviewed.product_name,
      variant_name: reviewed.variant_name,
      brand: reviewed.brand,
      category: reviewed.category,
      description: "",
      image: reviewed.image,
      slug: reviewed.slug,
      external_url: reviewed.source_url,
      affiliate_url: reviewed.source_url,
      price: reviewed.price.toFixed(2),
      shipping_known: "true",
      shipping_cost: "3.99",
      total_price: reviewed.delivered_price.toFixed(2),
      in_stock: "true",
      is_for_sale: "true",
      size: String(reviewed.size),
      size_unit: reviewed.size_unit,
      flavour: reviewed.flavour,
      product_format: reviewed.product_format,
      pack_count: "1",
    }));
}

function tenRepsReviewedNewProductsV8BootstrapRows() {
  const ids = new Set(
    tenRepsReviewedNewProductsV8.bootstrap_profile.external_variant_ids
  );
  return tenRepsReviewedNewProductsV8.rows
    .filter((reviewed) => ids.has(reviewed.external_variant_id))
    .map((reviewed) =>
      baseCanonicalFeedRow({
        retailer_name: tenRepsReviewedNewProductsV8.retailer.name,
        retailer_website: tenRepsReviewedNewProductsV8.retailer.website,
        product_id: "",
        product_variant_id: "",
        external_product_id: reviewed.external_product_id,
        external_variant_id: reviewed.external_variant_id,
        external_sku: reviewed.external_sku || "",
        external_gtin: "",
        external_options: JSON.stringify(reviewed.external_options),
        product_name: reviewed.product_name,
        variant_name: reviewed.variant_name || "",
        brand: reviewed.brand,
        category: reviewed.category,
        description: "",
        image: reviewed.image,
        slug: reviewed.slug,
        external_url: reviewed.source_url,
        affiliate_url: reviewed.source_url,
        price: reviewed.price.toFixed(2),
        shipping_known: "true",
        shipping_cost: "3.99",
        total_price: reviewed.delivered_price.toFixed(2),
        in_stock: "true",
        is_for_sale: "true",
        size: String(reviewed.size),
        size_unit: reviewed.size_unit,
        flavour: reviewed.flavour || "",
        product_format: reviewed.product_format,
        pack_count: "1",
      })
    );
}

function tenRepsReviewedNewProductsV8RemainingRows() {
  const ids = new Set(tenRepsReviewedNewProductsV8.remaining_profile.external_variant_ids);
  return tenRepsReviewedNewProductsV8.rows
    .filter((reviewed) => ids.has(reviewed.external_variant_id))
    .map((reviewed) => baseCanonicalFeedRow({
      retailer_name: tenRepsReviewedNewProductsV8.retailer.name,
      retailer_website: tenRepsReviewedNewProductsV8.retailer.website,
      product_id: String(tenRepsReviewedNewProductsV8.remaining_profile.parent_product_ids[reviewed.external_product_id]),
      product_variant_id: "",
      external_product_id: reviewed.external_product_id,
      external_variant_id: reviewed.external_variant_id,
      external_sku: reviewed.external_sku || "",
      external_gtin: "",
      external_options: JSON.stringify(reviewed.external_options),
      product_name: reviewed.product_name,
      variant_name: reviewed.variant_name,
      brand: reviewed.brand,
      category: reviewed.category,
      description: "",
      image: reviewed.image,
      slug: reviewed.slug,
      external_url: reviewed.source_url,
      affiliate_url: reviewed.source_url,
      price: reviewed.price.toFixed(2),
      shipping_known: "true",
      shipping_cost: "3.99",
      total_price: reviewed.delivered_price.toFixed(2),
      in_stock: String(reviewed.in_stock),
      is_for_sale: "true",
      size: String(reviewed.size),
      size_unit: reviewed.size_unit,
      flavour: reviewed.flavour,
      product_format: reviewed.product_format,
      pack_count: "1",
    }));
}

function predatorsReviewedNewProductRows() {
  return predatorsReviewedNewProducts.rows.map((reviewed) =>
    baseCanonicalFeedRow({
      retailer_name: predatorsReviewedNewProducts.retailer.name,
      retailer_website: predatorsReviewedNewProducts.retailer.website,
      product_id: "",
      product_variant_id: "",
      external_product_id: reviewed.external_product_id,
      external_variant_id: reviewed.external_variant_id,
      external_sku: reviewed.external_sku,
      external_options: reviewed.external_options
        ? JSON.stringify(reviewed.external_options)
        : "",
      product_name: reviewed.product_name,
      variant_name: reviewed.variant_name || "",
      brand: reviewed.brand,
      category: reviewed.category,
      description: "",
      image: reviewed.image,
      slug: reviewed.slug,
      external_url: reviewed.source_url,
      affiliate_url: reviewed.source_url,
      external_gtin: reviewed.external_gtin,
      price: String(reviewed.price),
      shipping_known: "true",
      shipping_cost: "0",
      total_price: String(reviewed.price),
      in_stock: "true",
      is_for_sale: "true",
      size: reviewed.size || "",
      size_unit: reviewed.size_unit || "",
      flavour: reviewed.flavour || "",
      product_format: reviewed.product_format,
      pack_count: "1",
      source_updated_at: "2026-08-27T13:35:38.747Z",
    })
  );
}

function predatorsReviewedNewProductV3Rows(initialOnly = true) {
  const included = new Set(
    initialOnly
      ? predatorsReviewedNewProductsV3.initial_anchor_profile.included_review_rows
      : predatorsReviewedNewProductsV3.rows.map((row) => row.review_row)
  );
  return predatorsReviewedNewProductsV3.rows
    .filter((reviewed) => included.has(reviewed.review_row))
    .map((reviewed) => baseCanonicalFeedRow({
      retailer_name: predatorsReviewedNewProductsV3.retailer.name,
      retailer_website: predatorsReviewedNewProductsV3.retailer.website,
      product_id: "",
      product_variant_id: "",
      external_product_id: reviewed.external_product_id,
      external_variant_id: reviewed.external_variant_id,
      external_sku: reviewed.external_sku,
      external_options: reviewed.external_options
        ? JSON.stringify(reviewed.external_options)
        : "",
      product_name: reviewed.product_name,
      variant_name: reviewed.variant_name || "",
      brand: reviewed.brand,
      category: reviewed.category,
      description: "",
      image: reviewed.image,
      slug: reviewed.slug,
      external_url: reviewed.source_url,
      affiliate_url: reviewed.source_url,
      external_gtin: reviewed.external_gtin,
      price: String(reviewed.price),
      shipping_known: "true",
      shipping_cost: "0",
      total_price: String(reviewed.price),
      in_stock: "true",
      is_for_sale: "true",
      size: reviewed.size || "",
      size_unit: reviewed.size_unit || "",
      flavour: reviewed.flavour || "",
      product_format: reviewed.product_format,
      pack_count: "1",
    }));
}

function predatorsReviewedCm3MissingVariantRows() {
  return predatorsReviewedCm3MissingVariants.rows.map((reviewed) =>
    baseCanonicalFeedRow({
      retailer_name: predatorsReviewedCm3MissingVariants.retailer.name,
      retailer_website: predatorsReviewedCm3MissingVariants.retailer.website,
      product_id: "",
      product_variant_id: "",
      external_product_id: reviewed.external_product_id,
      external_variant_id: reviewed.external_variant_id,
      external_sku: reviewed.external_sku,
      external_gtin: reviewed.external_gtin,
      external_options: JSON.stringify(reviewed.external_options),
      product_name: reviewed.product_name,
      variant_name: reviewed.variant_name,
      brand: reviewed.brand,
      category: reviewed.category,
      description: "",
      image: predatorsReviewedCm3MissingVariants.image,
      slug: reviewed.slug,
      external_url: predatorsReviewedCm3MissingVariants.parent_url,
      affiliate_url: predatorsReviewedCm3MissingVariants.parent_url,
      price: reviewed.price,
      shipping_known: "true",
      shipping_cost: "0",
      total_price: reviewed.price,
      in_stock: "true",
      is_for_sale: "true",
      size: reviewed.size,
      size_unit: reviewed.size_unit,
      flavour: reviewed.flavour,
      product_format: reviewed.product_format,
      pack_count: "1",
      source_updated_at: "2026-08-28T12:00:00.000Z",
    })
  );
}

test("mixed planning accepts one exact source capture while legacy planning still uses current UTC time", () => {
  const capture = "2026-07-18T16:09:19.507Z";
  assert.equal(resolvePlanTimestamp(capture), capture);
  assert.match(resolvePlanTimestamp(), /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.throws(() => resolvePlanTimestamp("2026-07-18T16:09:19Z"), /exact UTC RFC3339/);
  assert.throws(() => resolvePlanTimestamp("not-a-timestamp"), /Invalid time value/);
});
test("reviewed Six Pack RTD evidence preserves the sealed catalogue format", () => {
  const row = {
    pack_count: "1",
    external_options: "{}",
    __reviewed_six_pack_family_identity: {
      flavour: "Double Chocolate",
      size_value: "500",
      size_unit: "ml",
      product_format: "ready-to-drink",
    },
  };
  const evidence = collectCanonicalVariantEvidence(row);
  const planEvidence = buildVariantEvidence(row, null);
  assert.equal(evidence.productFormat, "liquid");
  assert.equal(planEvidence.product_format, "ready-to-drink");
  assert.equal(evidence.size.value, "500");
  assert.equal(evidence.size.unit, "ml");
});

test("canonical evidence accepts numeric size with a separate size unit", () => {
  const evidence = collectCanonicalVariantEvidence({
    size: "480",
    size_unit: "g",
    external_options: JSON.stringify({ Size: "480g", Flavour: "Blueberry" }),
    flavour: "Blueberry",
    variant_name: "Blueberry / 480g",
    product_format: "powder",
    pack_count: "1",
  });

  assert.deepEqual(evidence.size, { value: "480", unit: "g", dimension: "mass" });
  assert.equal(evidence.flavour, "blueberry");
});

test("exact eBay variants may share a listing parent across canonical product pages only with closed identity evidence", () => {
  const input = {
    retailer: { slug: "ebay-uk" },
    externalProductId: "323304007010",
    externalVariantId: "v1|323304007010|512368831135",
    row: {
      product_id: "14",
      product_variant_id: "1725",
      external_url: "https://www.ebay.co.uk/itm/323304007010?var=512368831135",
      external_options: JSON.stringify({ Size: "908g", Flavour: "Banana" }),
    },
    parentPeers: [{
      external_product_id: "323304007010",
      external_variant_id: "v1|323304007010|515705810394",
      external_url: "https://www.ebay.co.uk/itm/323304007010?var=515705810394",
    }],
  };
  assert.equal(isExactEbayCrossProductParentVariant(input), true);
  assert.equal(isExactEbayCrossProductParentVariant({ ...input, retailer: { slug: "other" } }), false);
  assert.equal(isExactEbayCrossProductParentVariant({ ...input, externalProductId: "wrong" }), false);
  assert.equal(isExactEbayCrossProductParentVariant({ ...input, externalVariantId: "v1|323304007010|0" }), false);
  assert.equal(isExactEbayCrossProductParentVariant({ ...input, row: { ...input.row, external_options: "{}" } }), false);
  assert.equal(isExactEbayCrossProductParentVariant({ ...input, row: { ...input.row, external_url: "https://evil.example/itm/323304007010?var=512368831135" } }), false);
  assert.equal(isExactEbayCrossProductParentVariant({ ...input, row: { ...input.row, product_id: "999" } }), false);
});

test("Batch O BioTech sizes share one eBay parent only for the five owner-approved exact variations", () => {
  const input = {
    retailer: { slug: "ebay-uk" },
    externalProductId: "323304007010",
    externalVariantId: "v1|323304007010|515705810399",
    row: {
      product_id: "10",
      product_variant_id: "1707",
      external_url: "https://www.ebay.co.uk/itm/323304007010?var=515705810399",
      external_options: JSON.stringify({ Size: "1816g", Flavour: "Salted Caramel" }),
    },
    parentPeers: [{
      external_product_id: "323304007010",
      external_variant_id: "v1|323304007010|512368831135",
      external_url: "https://www.ebay.co.uk/itm/323304007010?var=512368831135",
    }],
  };
  assert.equal(isExactEbayCrossProductParentVariant(input), true);
  assert.equal(isExactEbayCrossProductParentVariant({
    ...input,
    externalVariantId: "v1|323304007010|515705810398",
    row: {
      ...input.row,
      external_variant_id: "v1|323304007010|515705810398",
      external_url: "https://www.ebay.co.uk/itm/323304007010?var=515705810398",
    },
  }), false);
});

async function runImportRows(rows, options = {}) {
  if (options.dryRun) {
    return runImportRowsRaw(rows, options);
  }

  const preflight = await runImportRowsRaw(rows, { ...options, dryRun: true });
  const successfulRows = [];
  const failedRows = [];
  for (const item of preflight.report.approvedRows || []) {
    const row = rows[item.rowNumber - 2];
    const singlePreflight = {
      ...preflight,
      report: {
        ...preflight.report,
        approvedRows: [{
          ...item,
          rowNumber: 2,
        }],
      },
      blockedRows: [],
      skipped: 0,
    };
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "supplementscout-plan-test-"));
    const artifactPath = path.join(directory, "plan.json");
    try {
      const artifact = writeDryRunArtifact([row], singlePreflight, {
        artifactPath,
        sourceContent: JSON.stringify(row),
        sourceFileName: "test-row.json",
        environmentMarker: "test",
      });
      const fingerprint = artifact.artifact.plans[0].plan_fingerprint;
      const approved = await approveArtifactPlan({ artifactPath, planFingerprint: fingerprint });
      const applied = await applyArtifactPlan({
        artifactPath,
        planFingerprint: fingerprint,
        approvalId: approved.approvalId,
        pilotApply: true,
      });
      successfulRows.push(...applied.successfulRows);
    } catch (error) {
      failedRows.push({ error: error?.message || String(error) });
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  }
  return {
    ...preflight,
    successful: successfulRows.length,
    failed: failedRows.length + (options.mode === "manual" ? preflight.blockedRows.length : 0),
    planned: 0,
    successfulRows,
    failedRows,
  };
}

function baseFeedRow(overrides = {}) {
  return {
    retailer_name: "Retailer One",
    retailer_website: "https://retailer.test",
    product_name: "BioTech USA Iso Whey Zero 1816g Chocolate powder",
    slug: "biotech-usa-iso-whey-zero-1816g",
    brand: "BioTech USA",
    category: "Whey Protein",
    price: "29.99",
    shipping_cost: "0",
    in_stock: "true",
    url: "https://retailer.test/iso-whey-zero-chocolate",
    gtin: "0001234567890",
    ...overrides,
  };
}

function baseSafeCreateFeedRow(overrides = {}) {
  return baseFeedRow({
    retailer_name: "Simply Supplements",
    retailer_website: "https://www.simplysupplements.co.uk",
    merchant_id: "5959",
    merchant_name: "Simply Supplements",
    product_name: "Vitamin C 500mg Capsules",
    slug: "vitamin-c-500mg-capsules",
    brand: "Simply Supplements",
    category: "Vitamins",
    price: "4.99",
    shipping_cost: undefined,
    delivery_cost: "",
    in_stock: "true",
    is_for_sale: "1",
    image: "https://cdn.example.test/vitamin-c.jpg",
    merchant_image_url: "https://cdn.example.test/vitamin-c.jpg",
    gtin: "",
    external_gtin: "5056049515772",
    product_gtin_verified: "false",
    external_id: "C149",
    merchant_product_id: "C149",
    aw_product_id: "45010750732",
    external_name: "Vitamin C 500mg Capsules",
    external_url: "https://www.simplysupplements.co.uk/products/vitamin-c-500mg",
    merchant_deep_link: "https://www.simplysupplements.co.uk/products/vitamin-c-500mg",
    aw_deep_link: "https://www.awin1.com/pclick.php?p=45010750732&a=2973875&m=5959",
    affiliate_url: "https://www.awin1.com/pclick.php?p=45010750732&a=2973875&m=5959",
    url: "https://www.awin1.com/pclick.php?p=45010750732&a=2973875&m=5959",
    evidence_name: "Vitamin C 500mg Capsules",
    evidence_size: "500mg",
    evidence_format: "capsules",
    ...overrides,
  });
}

function baseCanonicalFeedRow(overrides = {}) {
  return {
    retailer_name: "Example Nutrition",
    retailer_website: "https://example.test",
    external_product_id: "prod_100",
    external_variant_id: "var_100_500",
    product_name: "Example Creatine Monohydrate 500g",
    variant_name: "Unflavoured / 500g",
    brand: "Example Nutrition",
    category: "Creatine",
    description: "Pure creatine monohydrate",
    image: "https://example.test/images/creatine.jpg",
    slug: "example-creatine-monohydrate-500g",
    external_url: "https://example.test/products/creatine?variant=var_100_500",
    affiliate_url: "https://example.test/products/creatine?variant=var_100_500",
    external_gtin: "5012345678901",
    price: "19.99",
    shipping_known: "false",
    shipping_cost: "",
    in_stock: "true",
    is_for_sale: "true",
    size: "500",
    size_unit: "g",
    flavour: "unflavoured",
    product_format: "powder",
    pack_count: "1",
    source_updated_at: "2026-07-10T09:30:00.000Z",
    ...overrides,
  };
}

function createVariantFixture(rowOverrides = {}, seedOverrides = {}) {
  const row = baseCanonicalFeedRow({
    retailer_name: "Example Nutrition",
    retailer_website: "https://example.test",
    external_product_id: "prod_100",
    external_variant_id: "var_100_choc",
    external_sku: "SKU-CHOC-500",
    external_options: JSON.stringify({ Flavour: "Chocolate" }),
    product_name: "Example Creatine Monohydrate 500g",
    variant_name: "Chocolate / 500g",
    slug: "example-creatine-monohydrate-500g",
    flavour: "Chocolate",
    size: "500",
    size_unit: "g",
    product_format: "powder",
    pack_count: "1",
    ...rowOverrides,
  });
  const seed = {
    retailers: [{ id: "r1", name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test" }],
    products: [{
      id: "p100",
      name: "Example Creatine Monohydrate 500g",
      brand: "Example Nutrition",
      category: "Creatine",
      gtin: null,
      slug: "example-creatine-monohydrate-500g",
      is_active: true,
      merged_into_product_id: null,
      product_format: "powder",
    }],
    product_variants: [{
      id: "pv-default",
      product_id: "p100",
      variant_key: "default",
      display_name: "Default",
      flavour_code: null,
      flavour_label: null,
      size_value: null,
      size_unit: null,
      pack_count: null,
      product_format: "powder",
      is_active: true,
      is_default: true,
    }],
    retailer_products: [],
    offers: [],
    price_history: [],
    ...seedOverrides,
  };
  return { row, seed };
}

function baseReviewedParentVariantRow(overrides = {}) {
  return baseCanonicalFeedRow({
    retailer_name: "Jon's Supplements",
    retailer_website: "https://jonssupplements.co.uk",
    external_product_id: "10032290431314",
    external_variant_id: "50602336321874",
    external_sku: "CNP09007",
    external_options: JSON.stringify({ Flavour: "Cereal Milk" }),
    product_name: "CNP Premium Whey 2kg",
    variant_name: "Cereal Milk / 2000g",
    brand: "CNP",
    category: "Whey Protein",
    description: "",
    image: "https://cdn.shopify.com/s/files/1/0956/0047/6498/files/cnp-whey.webp",
    slug: "cnp-premium-whey-2kg",
    external_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336321874",
    affiliate_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336321874",
    external_gtin: "",
    price: "49.99",
    shipping_known: "true",
    shipping_cost: "3.99",
    in_stock: "true",
    is_for_sale: "true",
    size: "2000",
    size_unit: "g",
    flavour: "Cereal Milk",
    product_format: "powder",
    pack_count: "1",
    ...overrides,
  });
}

function tbjpReviewedParentVariantRow(productName, overrides = {}) {
  const configs = {
    "Trained By JP ISO PRO 1.8kg": {
      variant: "Vanilla",
      size: "1.8kg",
      external_product_id: "10088772632914",
      external_variant_id: "50838844440914",
      external_sku: "TBJ06011",
      url: "https://jonssupplements.co.uk/products/trained-by-jp-iso-pro-1-8kg?variant=50838844440914",
      category: "Whey Protein",
    },
    "Trained By JP Performance Isolate Tri Blend 2kg": {
      variant: "Coffee Caramel",
      size: "2kg",
      external_product_id: "10272336970066",
      external_variant_id: "51546965377362",
      external_sku: "TBJ14015",
      url: "https://jonssupplements.co.uk/products/trained-by-jp-performance-isolate-tri-blend-2kg?variant=51546965377362",
      category: "Whey Protein",
    },
    "Trained By JP Performance Protein 1kg": {
      variant: "Chocolate Caramel",
      size: "1kg",
      external_product_id: "10088760148306",
      external_variant_id: "50838720446802",
      external_sku: "",
      url: "https://jonssupplements.co.uk/products/trained-by-jp-performance-protein-1kg?variant=50838720446802",
      category: "Whey Protein",
    },
    "Trained By JP Performance Protein 2kg": {
      variant: "Vanilla Ice Cream",
      size: "2kg",
      external_product_id: "10088752939346",
      external_variant_id: "50883922198866",
      external_sku: "TBJ04006",
      url: "https://jonssupplements.co.uk/products/trained-by-jp-performance-protein-2kg?variant=50883922198866",
      category: "Whey Protein",
    },
    "Trained By JP DNFM PRE 40 Servings": {
      variant: "Apple Sourz",
      size: "40 servings",
      external_product_id: "10022207160658",
      external_variant_id: "50570816651602",
      external_sku: "TBJ11001",
      url: "https://jonssupplements.co.uk/products/dnfm-high-stim-pre-workout-40-servings?variant=50570816651602",
      category: "Pre Workout",
      servings: "40",
    },
    "Trained By JP PrePare Pro 400g": {
      variant: "Blue Slushie",
      size: "400g",
      external_product_id: "10088778432850",
      external_variant_id: "50838880878930",
      external_sku: "TBJ08004",
      url: "https://jonssupplements.co.uk/products/trained-by-jp-prepare-pro-400g?variant=50838880878930",
      category: "Pre Workout",
    },
    "Trained By JP Pumpage Pre Workout 400g": {
      variant: "Sour Peach Ring",
      size: "400g",
      external_product_id: "10022280986962",
      external_variant_id: "51000351097170",
      external_sku: "TBJ09008",
      url: "https://jonssupplements.co.uk/products/trained-by-jp-pumpage-pre-workout-400g-40-servings?variant=51000351097170",
      category: "Pre Workout",
    },
  };
  const config = configs[productName];
  if (!config) throw new Error(`missing TBJP test config: ${productName}`);
  return baseReviewedParentVariantRow({
    product_name: productName,
    slug: productName.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    brand: "Trained By JP",
    category: config.category,
    external_product_id: config.external_product_id,
    external_variant_id: config.external_variant_id,
    external_sku: config.external_sku,
    external_options: JSON.stringify({ Flavour: config.variant, Size: config.size }),
    variant_name: `${config.variant} / ${config.size}`,
    flavour: config.variant,
    size: config.size,
    size_unit: "",
    servings: config.servings || "",
    price: config.category === "Whey Protein" ? "59.49" : "34.99",
    external_url: config.url,
    affiliate_url: config.url,
    ...overrides,
  });
}

function preworkoutReviewedParentVariantRow(productName, overrides = {}) {
  const configs = {
    "ABE All Black Everything Pre-Workout 375g": {
      brand: "ABE All",
      variant: "Baddy Berry",
      size: "375g",
      external_product_id: "10281884975442",
      external_variant_id: "51591755137362",
      external_sku: "",
      url: "https://jonssupplements.co.uk/products/abe-all-black-everything-pre-workout-375g?variant=51591755137362",
      price: "20.99",
    },
    "PER4M Energy Pre Workout 390g": {
      brand: "PER4M",
      variant: "Cherry Fizz",
      size: "390g",
      external_product_id: "10414854668626",
      external_variant_id: "52087824122194",
      external_sku: "PFM24001",
      url: "https://jonssupplements.co.uk/products/per4m-energy-pre-workout-390g?variant=52087824122194",
      price: "19.95",
    },
    "HR Labs DEFIB V3 Pre-Workout 420g": {
      brand: "HR Labs",
      variant: "Cherryade",
      size: "420g",
      external_product_id: "10289985454418",
      external_variant_id: "51634233737554",
      external_sku: "",
      url: "https://jonssupplements.co.uk/products/hr-labs-defib-v3-pre-workout-420g?variant=51634233737554",
      price: "31.49",
    },
    "Gas Mark 10 No Games Pre Workout 30 Servings": {
      brand: "Gas Mark 10",
      variant: "Apple Mango",
      size: "30 servings",
      external_product_id: "10289980834130",
      external_variant_id: "51634167284050",
      external_sku: "GMK01001",
      url: "https://jonssupplements.co.uk/products/gas-mark-10-no-games-pre-workout-30-servings?variant=51634167284050",
      price: "36.99",
      servings: "30",
    },
    "Innovapharm MVPRE 3.0 Pre Workout 437g": {
      brand: "Innovapharm",
      variant: "Jungle Juice",
      size: "437g",
      external_product_id: "10076138045778",
      external_variant_id: "50786195177810",
      external_sku: "INP01006",
      url: "https://jonssupplements.co.uk/products/innovapharm-mvpre-3-0-pre-workout-437g?variant=50786195177810",
      price: "34.99",
    },
  };
  const config = configs[productName];
  if (!config) throw new Error(`missing pre-workout test config: ${productName}`);
  return baseReviewedParentVariantRow({
    product_name: productName,
    slug: productName.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    brand: config.brand,
    category: "Pre Workout",
    external_product_id: config.external_product_id,
    external_variant_id: config.external_variant_id,
    external_sku: config.external_sku,
    external_options: JSON.stringify({ Flavour: config.variant, Size: config.size }),
    variant_name: `${config.variant} / ${config.size}`,
    flavour: config.variant,
    size: config.size,
    size_unit: "",
    servings: config.servings || "",
    price: config.price,
    external_url: config.url,
    affiliate_url: config.url,
    ...overrides,
  });
}

function hydrationBarReviewedParentVariantRow(productName, overrides = {}) {
  const configs = {
    "Conteh Sports Hydra Flow 300g": {
      brand: "Conteh Sports", category: "Health Supplements", format: "powder",
      variant: "Mango", size: "300g", productId: "10341391466834", variantId: "51821171442002", sku: "CTH08003",
      handle: "conteh-sports-hydra-flow-300g", price: "24.99", packCount: "1",
    },
    "PER4M Hydrate Electrolyte Mix 210g": {
      brand: "PER4M", category: "Health Supplements", format: "powder",
      variant: "Blackberry", size: "210g", productId: "10460316533074", variantId: "52233394258258", sku: "PFM15015",
      handle: "per4m-hydrate-electrolyte-mix-210g", price: "21.99", packCount: "1",
    },
    "PER4M Protein Bars Box of 12 x 62g": {
      brand: "PER4M", category: "Protein Bars", format: "bar",
      variant: "Caramel Biscuit Box Of 12", size: "62g", productId: "10020052500818", variantId: "50565656609106", sku: "PFM26010",
      handle: "per4m-protein-bars-20g-per-bar", price: "23.99", packCount: "12",
    },
    "Strom Sports HydraMax 420g": {
      brand: "Strom", category: "Health Supplements", format: "powder",
      variant: "Acai Berry", size: "420g", productId: "10476113887570", variantId: "52294365413714", sku: "STM07055",
      handle: "strom-sports-hydramax-420g", price: "29.99", packCount: "1",
    },
    "Strom Sports HydraMax 1.08kg": {
      brand: "Strom", category: "Health Supplements", format: "powder",
      variant: "Acai Berry", size: "1.08kg", productId: "10031181627730", variantId: "50598416744786", sku: "STM07007",
      handle: "strom-sports-hydramax-1-08kg", price: "49.99", packCount: "1",
    },
  };
  const config = configs[productName];
  if (!config) throw new Error(`missing hydration/bar test config: ${productName}`);
  const url = `https://jonssupplements.co.uk/products/${config.handle}?variant=${config.variantId}`;
  return baseReviewedParentVariantRow({
    product_name: productName,
    slug: productName.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    brand: config.brand,
    category: config.category,
    product_format: config.format,
    external_product_id: config.productId,
    external_variant_id: config.variantId,
    external_sku: config.sku,
    external_options: JSON.stringify({ Flavour: config.variant, Size: config.size, ...(config.packCount === "12" ? { Pack: "12" } : {}) }),
    variant_name: `${config.variant} / ${config.size}`,
    flavour: config.variant,
    size: config.size,
    size_unit: "",
    pack_count: config.packCount,
    price: config.price,
    external_url: url,
    affiliate_url: url,
    ...overrides,
  });
}

function nutritionReviewedParentVariantRow(productName, overrides = {}) {
  const configs = {
    "Strom Sports CarbMax 1.5kg": { brand: "Strom", category: "Health Supplements", size: "1.5kg", variant: "Cherry", productId: "10031206334802", variantId: "50598468845906", handle: "strom-sports-carbmax-1-5kg-50-servings" },
    "Strom Sports MealMAX 2.5kg": { brand: "Strom", category: "Health Supplements", size: "2.5kg", variant: "Chocolate", productId: "10085611667794", variantId: "50824956641618", handle: "strom-sports-mealmax-2-5kg" },
    "Strom Sports PerforMAX 900g": { brand: "Strom", category: "Health Supplements", size: "900g", variant: "Cherry", productId: "10085613699410", variantId: "50824993636690", handle: "strom-sports-performax-900g" },
    "PER4M Plant Protein 2kg": { brand: "PER4M", category: "Whey Protein", size: "2kg", variant: "Choconut", productId: "10109459431762", variantId: "50913923465554", handle: "per4m-plant-protein-2kg" },
    "Efectiv Hydration Electrolytes 330g": { brand: "Efectiv", category: "Health Supplements", size: "330g", variant: "Fresh Orange", productId: "10079896273234", variantId: "50804634059090", handle: "efectiv-hydration-electrolytes-330g" },
    "Strom Sports VelosiWhey 1.2kg": { brand: "Strom", category: "Whey Protein", size: "1.2kg", variant: "Custard Cream", productId: "10085538722130", variantId: "50824854176082", handle: "strom-sports-velosiwhey-1-2kg" },
    "Time 4 Pre Workout Professional 300g": { brand: "Time 4", category: "Pre Workout", size: "300g", variant: "Bubble Gum", productId: "10064791257426", variantId: "50756488954194", handle: "time-4-pre-workout-professional-300g" },
    "Conteh Sports Conviction ELITE Pre-Workout 375g": { brand: "Conteh Sports", category: "Pre Workout", size: "375g", variant: "Candy Apple", productId: "10286448578898", variantId: "51591944044882", handle: "conteh-sports-conviction-elite-pre-workout-375g" },
    "CNP Professional Full Tilt V2 Stim Pre Workout 570g": { brand: "CNP", category: "Pre Workout", size: "570g", variant: "Cherry Berry Bomb", productId: "10094528242002", variantId: "50845123576146", handle: "cnp-professional-full-tilt-v2-stim-pre-workout-570g" },
    "Strom Sports Nihpro Hydrolysed Protein Isolate 40 Servings": { brand: "Strom", category: "Whey Protein", size: "40 servings", variant: "Chocolate Cake Batter", productId: "10297152606546", variantId: "51680643875154", handle: "strom-sports-nihpro-hydrolysed-protein-isolate-40-servings" },
    "Conteh Sports The Pump 414g": { brand: "Conteh Sports", category: "Pre Workout", size: "414g", variant: "Berry", productId: "10564078928210", variantId: "52614983319890", handle: "conteh-sports-the-pump-414g" },
    "Efectiv Nutrition Legacy Pre-Workout 380g": { brand: "Efectiv", category: "Pre Workout", size: "380g", variant: "Tropical Storm", productId: "10143716700498", variantId: "51022738686290", handle: "efectiv-nutrition-legacy-pre-workout-380g" },
    "Strom Sports VelosiWhey ISO 1kg": { brand: "Strom", category: "Whey Protein", size: "1kg", variant: "Chocolate Caramel", productId: "10102141780306", variantId: "50886508511570", handle: "strom-sports-nutrition-velosiwhey-iso-1kg" },
    "Strom Sports FocusMax 36 Servings": { brand: "Strom", category: "Health Supplements", size: "36 servings", variant: "Raspberry Cloud", productId: "10373913674066", variantId: "51945135538514", handle: "strom-sports-focusmax-36-servings-raspberry-cloud" },
    "Strom Sports GlutathioneMAX 200g": { brand: "Strom", category: "Health Supplements", size: "200g", variant: "Cherry", productId: "10101053983058", variantId: "50816375128402", handle: "strom-sports-glutathionemax-200g" },
    "Strom Sports SystolMAX 495g": { brand: "Strom", category: "Health Supplements", size: "495g", variant: "Blueberry Lemonade", productId: "10109726097746", variantId: "50844865560914", handle: "strom-sports-systolmax-495g-blueberry-lemonade" },
    "Strom Sports DigestMax 480g": { brand: "Strom", category: "Health Supplements", size: "480g", variant: "Raspberry", productId: "10073152258386", variantId: "50781349183826", handle: "strom-sports-digestmax-480g" },
    "Strom MSM (Methylsulfonylmethane) 83 Servings": { brand: "Strom", category: "Health Supplements", size: "83 servings", variant: "Lemon Lime", productId: "10031241298258", variantId: "50598594347346", handle: "strom-msm-methylsulfonylmethane-83-servings-lemon-lime" },
  };
  const config = configs[productName];
  if (!config) throw new Error(`missing nutrition test config: ${productName}`);
  const url = `https://jonssupplements.co.uk/products/${config.handle}?variant=${config.variantId}`;
  return baseReviewedParentVariantRow({
    product_name: productName,
    slug: productName.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    brand: config.brand,
    category: config.category,
    product_format: "powder",
    external_product_id: config.productId,
    external_variant_id: config.variantId,
    external_sku: `SKU-${config.variantId}`,
    external_options: JSON.stringify({ Flavour: config.variant, Size: config.size }),
    variant_name: `${config.variant} / ${config.size}`,
    flavour: config.variant,
    size: config.size,
    size_unit: "",
    servings: config.size.endsWith("servings") ? config.size.split(" ")[0] : "",
    pack_count: "1",
    external_url: url,
    affiliate_url: url,
    ...overrides,
  });
}

function reviewedSeed(overrides = {}) {
  return {
    retailers: [{ id: "10", name: "Jon's Supplements", slug: "jon-s-supplements", website: "https://jonssupplements.co.uk" }],
    products: [],
    product_variants: [],
    retailer_products: [],
    offers: [],
    price_history: [],
    ...overrides,
  };
}

function createMockSupabase(seed = {}) {
  const tables = {
    retailers: seed.retailers || [
      { id: "r1", name: "Retailer One", slug: "retailer-one" },
    ],
    products: seed.products || [
      {
        id: "p1",
        name: "BioTech USA Iso Whey Zero 1816g powder",
        brand: "BioTech USA",
        category: "Whey Protein",
        gtin: null,
        slug: "biotech-usa-iso-whey-zero-1816g",
      },
    ],
    product_variants: seed.product_variants || [],
    retailer_products: seed.retailer_products || [],
    offers: seed.offers || [],
    price_history: seed.price_history || [],
  };
  if (seed.product_variants === undefined) {
    tables.product_variants = tables.products.map((product, index) => ({
      id: `default-variant-${index + 1}`,
      product_id: product.id,
      variant_key: "default",
      display_name: "Default",
      flavour_code: null,
      flavour_label: null,
      size_value: null,
      size_unit: null,
      pack_count: null,
      product_format: null,
      is_active: true,
      is_default: true,
    }));
  }
  const writes = [];
  const operations = [];

  class Query {
    constructor(table) {
      this.table = table;
      this.filters = [];
      this.operation = "select";
      this.payload = null;
      this.limitCount = null;
    }

    select() {
      return this;
    }

    eq(field, value) {
      this.filters.push({ field, value });
      return this;
    }

    limit(count) {
      this.limitCount = count;
      return this;
    }

    insert(payload) {
      this.operation = "insert";
      this.payload = payload;
      return this;
    }

    update(payload) {
      this.operation = "update";
      this.payload = payload;
      return this;
    }

    upsert(payload) {
      this.operation = "upsert";
      this.payload = payload;
      return this;
    }

    matchingRows() {
      return tables[this.table].filter((row) =>
        this.filters.every((filter) => String(row[filter.field]) === String(filter.value))
      );
    }

    executeRead() {
      operations.push({ type: "read", table: this.table, filters: this.filters });
      const rows = this.matchingRows();
      return this.limitCount === null ? rows : rows.slice(0, this.limitCount);
    }

    executeWrite() {
      operations.push({ type: "write", table: this.table, operation: this.operation });
      writes.push({ table: this.table, operation: this.operation, payload: this.payload });

      if (this.operation === "insert") {
        const row = {
          ...this.payload,
          id: this.payload.id || `${this.table}-${tables[this.table].length + 1}`,
        };
        tables[this.table].push(row);
        return row;
      }

      if (this.operation === "update") {
        const rows = this.matchingRows();
        for (const row of rows) {
          Object.assign(row, this.payload);
        }
        return rows[0] || null;
      }

      if (this.operation === "upsert") {
        const existing = tables[this.table].find((row) =>
          this.table === "retailer_products"
            ? row.retailer_id === this.payload.retailer_id &&
              (this.payload.external_variant_id
                ? row.external_variant_id === this.payload.external_variant_id
                : row.external_url === this.payload.external_url)
            : false
        );

        if (existing) {
          Object.assign(existing, this.payload);
          return existing;
        }

        const row = {
          ...this.payload,
          id: this.payload.id || `${this.table}-${tables[this.table].length + 1}`,
        };
        tables[this.table].push(row);
        return row;
      }

      return null;
    }

    maybeSingle() {
      return Promise.resolve({ data: this.executeRead()[0] || null, error: null });
    }

    single() {
      if (this.operation === "select") {
        return Promise.resolve({ data: this.executeRead()[0] || null, error: null });
      }

      return Promise.resolve({ data: this.executeWrite(), error: null });
    }

    then(resolve, reject) {
      try {
        if (this.operation === "select") {
          resolve({ data: this.executeRead(), error: null });
          return;
        }

        this.executeWrite();
        resolve({ error: null });
      } catch (error) {
        reject(error);
      }
    }
  }

  const approvedPlans = new Map();

  return {
    tables,
    writes,
    operations,
    async rpc(name, args) {
      operations.push({ type: "rpc", name, args });
      if (name === "approve_product_import_plan") {
        const id = `approval-${approvedPlans.size + 1}`;
        approvedPlans.set(id, {
          plan: structuredClone(args.p_plan),
          metadata: {
            artifact_sha256: args.p_artifact_sha256,
            run_id: args.p_run_id,
            plan_fingerprint: args.p_plan.meta.plan_fingerprint,
            source_row_fingerprint: args.p_plan.meta.source_row_fingerprint,
            retailer_id: args.p_plan.retailer.action === "existing" ? args.p_plan.retailer.id : null,
            plan_kind: args.p_plan.meta.plan_kind,
          },
          consumed: false,
        });
        return {
          data: {
            approval_id: id,
            expires_at: new Date(Date.now() + 900000).toISOString(),
            ...approvedPlans.get(id).metadata,
            status: "approved",
          },
          error: null,
        };
      }
      if (name !== "apply_approved_product_import_plan") {
        return { data: null, error: new Error(`Unknown RPC ${name}`) };
      }

      const approval = approvedPlans.get(args.p_approval_id);
      if (!approval) return { data: null, error: new Error("approved import plan not found") };
      if (approval.consumed) return { data: null, error: new Error("approved import plan already consumed") };
      for (const [key, value] of Object.entries(approval.metadata)) {
        const argument = {
          artifact_sha256: args.p_artifact_sha256,
          run_id: args.p_run_id,
          plan_fingerprint: args.p_plan_fingerprint,
          source_row_fingerprint: args.p_source_row_fingerprint,
          retailer_id: args.p_retailer_id,
          plan_kind: args.p_plan_kind,
        }[key];
        if ((argument ?? null) !== (value ?? null)) {
          return { data: null, error: new Error(`approved import plan ${key} mismatch`) };
        }
      }
      const snapshot = structuredClone(tables);
      const writesLength = writes.length;
      const plan = approval.plan;
      try {
        let retailerId = plan.retailer.id;
        if (plan.retailer.action === "create") {
          const row = {
            ...plan.retailer.values,
            id: `retailers-${tables.retailers.length + 1}`,
          };
          tables.retailers.push(row);
          writes.push({ table: "retailers", operation: "insert", payload: row });
          retailerId = row.id;
        }

        let productId = plan.product.id;
        if (plan.product.action === "create_or_reuse_reviewed") {
          const existing = tables.products.find((product) =>
            product.slug === plan.product.values.slug ||
            String(product.name).toLowerCase() === String(plan.product.values.name).toLowerCase()
          );
          if (existing) {
            productId = existing.id;
          } else {
            const row = {
              ...materializeDecimalFields(plan.product.values, [
                "price", "servings", "net_weight_g", "net_volume_ml", "serving_count_verified",
                "serving_size_g", "serving_size_ml", "protein_per_serving_g",
                "creatine_per_serving_g", "unit_count",
              ]),
              id: `products-${tables.products.length + 1}`,
              gtin: null,
              is_active: true,
              merged_into_product_id: null,
              merged_at: null,
            };
            tables.products.push(row);
            writes.push({ table: "products", operation: "insert", payload: row });
            productId = row.id;
          }
        } else if (plan.product.action === "create") {
          const row = {
            ...materializeDecimalFields(plan.product.values, [
              "price", "servings", "net_weight_g", "net_volume_ml", "serving_count_verified",
              "serving_size_g", "serving_size_ml", "protein_per_serving_g",
              "creatine_per_serving_g", "unit_count",
            ]),
            id: `products-${tables.products.length + 1}`,
            gtin: null,
            is_active: true,
          };
          tables.products.push(row);
          writes.push({ table: "products", operation: "insert", payload: row });
          productId = row.id;
        }
        if (seed.rpc_failure_at === "after_product") throw new Error("after product");

        let productVariantId = plan.product_variant.id;
        if (plan.product_variant.action === "create_default") {
          const row = {
            id: `product_variants-${tables.product_variants.length + 1}`,
            product_id: productId,
            variant_key: "default",
            display_name: "Default",
            flavour_code: null,
            flavour_label: null,
            size_value: null,
            size_unit: null,
            pack_count: null,
            product_format: null,
            is_active: true,
            is_default: true,
          };
          tables.product_variants.push(row);
          writes.push({ table: "product_variants", operation: "insert", payload: row });
          productVariantId = row.id;
        } else if (["create_variant", "create_reviewed_variant"].includes(plan.product_variant.action)) {
          const row = {
            ...materializeDecimalFields(plan.product_variant.values, ["size_value", "pack_count"]),
            id: `product_variants-${tables.product_variants.length + 1}`,
            product_id: productId,
            is_active: true,
            is_default: false,
          };
          tables.product_variants.push(row);
          writes.push({ table: "product_variants", operation: "insert", payload: row });
          productVariantId = row.id;
        }
        if (seed.rpc_failure_at === "after_default_variant") {
          throw new Error("after default variant");
        }

        let mappingId = plan.retailer_product.id;
        if (plan.retailer_product.action === "create") {
          const row = {
            ...materializeDecimalFields(plan.retailer_product.values, ["match_confidence"]),
            id: `retailer_products-${tables.retailer_products.length + 1}`,
            retailer_id: retailerId,
            product_id: productId,
            product_variant_id: productVariantId,
          };
          tables.retailer_products.push(row);
          writes.push({ table: "retailer_products", operation: "insert", payload: row });
          mappingId = row.id;
        } else if (plan.retailer_product.action === "update") {
          const row = tables.retailer_products.find(({ id }) => id === mappingId);
          if (!row) throw new Error("stale retailer product");
          Object.assign(row, materializeDecimalFields(plan.retailer_product.values, ["match_confidence"]), {
            retailer_id: retailerId,
            product_id: productId,
            product_variant_id: productVariantId,
          });
          writes.push({ table: "retailer_products", operation: "update", payload: plan.retailer_product.values });
        }
        if (seed.rpc_failure_at === "after_retailer_product") throw new Error("after retailer product");

        let offerId = plan.offer.id;
        if (plan.offer.action === "create") {
          const row = {
            ...materializeDecimalFields(plan.offer.values, ["price", "shipping_cost", "total_price"]),
            id: `offers-${tables.offers.length + 1}`,
            product_id: productId,
            retailer_id: retailerId,
            product_variant_id: productVariantId,
            retailer_product_id: mappingId,
          };
          tables.offers.push(row);
          writes.push({ table: "offers", operation: "insert", payload: row });
          offerId = row.id;
        } else if (plan.offer.action === "update") {
          const row = tables.offers.find(({ id }) => id === offerId);
          if (!row) throw new Error("stale offer");
          const materializedOfferValues = materializeDecimalFields(
            plan.offer.values,
            ["price", "shipping_cost", "total_price"]
          );
          const changed = Object.fromEntries(
            Object.entries(materializedOfferValues).filter(
              ([key, value]) => key === "last_checked_at" || !valuesEqualForTest(row[key], value)
            )
          );
          Object.assign(row, materializedOfferValues);
          writes.push({ table: "offers", operation: "update", payload: changed });
        }
        if (seed.rpc_failure_at === "after_offer") throw new Error("after offer");
        if (seed.rpc_failure_at === "before_price_history") throw new Error("before price history");

        if (plan.price_history.action === "create") {
          const row = {
            id: `price_history-${tables.price_history.length + 1}`,
            offer_id: offerId,
            price: Number(plan.offer.values.price),
            shipping_cost: plan.offer.values.shipping_cost === null ? null : Number(plan.offer.values.shipping_cost),
            total_price: plan.offer.values.total_price === null ? null : Number(plan.offer.values.total_price),
            checked_at: plan.offer.values.last_checked_at,
          };
          tables.price_history.push(row);
          writes.push({ table: "price_history", operation: "insert", payload: row });
        }

        approval.consumed = true;
        return {
          data: {
            approval_id: args.p_approval_id, product_id: productId,
            product_variant_id: productVariantId, retailer_product_id: mappingId, offer_id: offerId,
            consumed_at: new Date().toISOString(), ...approval.metadata,
          },
          error: null,
        };
      } catch (error) {
        for (const [table, rows] of Object.entries(snapshot)) {
          tables[table].splice(0, tables[table].length, ...rows);
        }
        writes.splice(writesLength);
        return { data: null, error };
      }
    },
    from(table) {
      return new Query(table);
    },
  };
}

function valuesEqualForTest(left, right) {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

function materializeDecimalFields(values, fields) {
  const result = { ...values };
  for (const field of fields) {
    if (result[field] !== null && result[field] !== undefined) result[field] = Number(result[field]);
  }
  return result;
}

async function assertInvalidFeedRowHasZeroWrites(overrides) {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseFeedRow(overrides)], { mode: "feed" });

  assert.equal(result.report.invalidRows.length, 1);
  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(supabase.writes.length, 0);
}

async function preflightExistingOffer({ rowOverrides = {}, offerOverrides = {} } = {}) {
  const row = baseFeedRow(rowOverrides);
  const supabase = createMockSupabase({
    retailer_products: [{
      id: "rp1", retailer_id: "r1", product_id: "p1",
      product_variant_id: "default-variant-1", external_url: row.url,
      external_gtin: row.gtin || null,
    }],
    offers: [
      {
        id: "o1",
        product_id: "p1",
        retailer_id: "r1",
        product_variant_id: "default-variant-1",
        retailer_product_id: "rp1",
        price: 29.99,
        shipping_cost: 0,
        total_price: 29.99,
        in_stock: true,
        url: baseFeedRow().url,
        ...offerOverrides,
      },
    ],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], {
    mode: "feed",
    dryRun: true,
  });

  return { report: result.report, result, supabase };
}

function outOfStockSafeCreateFixture(overrides = {}) {
  const row = baseSafeCreateFeedRow({
    price: "16.99",
    shipping_cost: "3.99",
    delivery_cost: "3.99",
    in_stock: "false",
    is_for_sale: "false",
    ...overrides,
  });
  const retailer = {
    id: "r1",
    name: row.retailer_name,
    slug: "simply-supplements",
  };
  const product = {
    id: "p458",
    name: row.product_name,
    slug: row.slug,
    brand: row.brand,
    category: row.category,
    gtin: null,
  };

  return { row, retailer, product };
}

function buildFitHouseCanonicalRows(config) {
  return config.products.map((product) => {
    const url = `${config.retailer.website}/products/${product.expected_handle}?variant=${product.shopify_variant_id}`;

    return {
      retailer_name: config.retailer.name,
      retailer_website: config.retailer.website,
      external_product_id: product.shopify_product_id,
      external_variant_id: product.shopify_variant_id,
      product_name: product.canonical_name,
      variant_name: product.variant_name,
      brand: product.brand,
      category: product.category,
      description: "",
      image: `https://cdn.shopify.com/s/files/fit-house/${product.shopify_variant_id}.jpg`,
      slug: product.canonical_slug,
      external_url: url,
      affiliate_url: url,
      external_gtin: "",
      price: String(product.approved_price),
      shipping_known: String(config.shipping.known),
      shipping_cost: String(config.shipping.cost),
      in_stock: String(product.approved_in_stock),
      is_for_sale: String(product.is_for_sale),
      size: product.size === null ? "" : String(product.size),
      size_unit: product.size_unit || "",
      flavour: product.flavour || "",
      product_format: product.product_format,
      pack_count: String(product.pack_count),
      source_updated_at: "2026-07-11T14:18:26+01:00",
    };
  });
}

function assertFitHouseApprovedScope(config, rows) {
  const approvedMappings = new Set(
    config.products.map(
      (product) => `${product.shopify_product_id}:${product.shopify_variant_id}`
    )
  );

  if (
    rows.length !== config.products.length ||
    rows.some(
      (row) =>
        !approvedMappings.has(
          `${row.external_product_id}:${row.external_variant_id}`
        )
    )
  ) {
    throw new Error("Fit House preflight rows must exactly match approved config");
  }
}

test("feed safe-create plans a missing non-default variant under an existing product", async () => {
  const { row, seed } = createVariantFixture();
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.productVariantsToCreate.length, 1);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product.action, "existing");
  assert.equal(plan.product.id, "p100");
  assert.equal(plan.product_variant.action, "create_variant");
  assert.equal(plan.product_variant.values.display_name, "Chocolate / 500g");
  assert.equal(plan.product_variant.values.flavour_code, "chocolate");
  assert.equal(plan.product_variant.values.size_value, "500");
  assert.equal(plan.retailer_product.action, "create");
  assert.equal(plan.offer.action, "create");
  assert.equal(plan.price_history.action, "create");
  assert.equal(plan.expected_state.product_variant, null);
});

test("feed safe-create plans a verified Shopify create_variant row without SKU", async () => {
  const { row, seed } = createVariantFixture({
    product_id: "p100",
    brand: "",
    slug: "shopify-source-handle-not-canonical-slug",
    external_product_id: "10538625761618",
    external_variant_id: "53629499965778",
    external_sku: "",
    external_gtin: "",
    external_options: JSON.stringify({ Flavour: "Chocolate", Size: "500g" }),
    external_url: "https://example.test/products/example-creatine?variant=53629499965778",
    affiliate_url: "https://example.test/products/example-creatine?variant=53629499965778",
  });
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product_variant.action, "create_variant");
  assert.equal(plan.retailer_product.values.external_sku, null);
  assert.equal(plan.retailer_product.values.external_variant_id, "53629499965778");
});

test("feed safe-create keeps SKU mandatory outside strict Shopify no-SKU create_variant evidence", async () => {
  const nonShopify = createVariantFixture({
    external_sku: "",
    external_options: JSON.stringify({ Flavour: "Chocolate", Size: "500g" }),
  });
  let supabase = createMockSupabase(nonShopify.seed);
  setSupabaseForTests(supabase);
  let result = await runImportRows([nonShopify.row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.match(result.report.blockedRows[0].block_reason, /strict Shopify product and variant identity/);

  const bundle = createVariantFixture({
    external_product_id: "10538625761618",
    external_variant_id: "53629499965778",
    external_sku: "",
    external_gtin: "",
    external_options: JSON.stringify({ Flavour: "Chocolate", Size: "500g" }),
    external_url: "https://example.test/products/example-creatine?variant=53629499965778",
    affiliate_url: "https://example.test/products/example-creatine?variant=53629499965778",
    product_name: "Example Creatine Monohydrate 500g Bundle",
  });
  supabase = createMockSupabase(bundle.seed);
  setSupabaseForTests(supabase);
  result = await runImportRows([bundle.row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.match(result.report.blockedRows[0].block_reason, /bundle\/free\/BBE\/dated/);
});

test("strict Shopify no-SKU identity may add a variant when the reviewed parent has no active default", async () => {
  const fixture = createVariantFixture({
    product_id: "p100",
    brand: "",
    external_product_id: "10460316533074",
    external_variant_id: "52233394127186",
    external_sku: "",
    external_gtin: "",
    external_options: JSON.stringify({ Flavour: "Lemon Sherbert Fizz", Size: "500g" }),
    flavour: "Lemon Sherbert Fizz",
    variant_name: "Lemon Sherbert Fizz / 500g",
    external_url: "https://example.test/products/example-creatine?variant=52233394127186",
    affiliate_url: "https://example.test/products/example-creatine?variant=52233394127186",
  }, { product_variants: [{
    id: "pv-vanilla", product_id: "p100", variant_key: "vanilla-500g", display_name: "Vanilla / 500g",
    flavour_code: "vanilla", flavour_label: "Vanilla", size_value: 500, size_unit: "g", pack_count: 1,
    product_format: "powder", is_active: true, is_default: false,
  }] });
  let supabase = createMockSupabase(fixture.seed);
  setSupabaseForTests(supabase);
  let result = await runImportRows([fixture.row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.productVariantsToCreate.length, 1);

  supabase = createMockSupabase(fixture.seed);
  setSupabaseForTests(supabase);
  result = await runImportRows([{ ...fixture.row, external_sku: "DUPLICATE-SKU" }], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.match(result.report.blockedRows[0].block_reason, /exactly one active default/);

  supabase = createMockSupabase({ ...fixture.seed, product_variants: [defaultVariant({ product_id: "p100" }), defaultVariant({ id: "pv-default-2", product_id: "p100" })] });
  setSupabaseForTests(supabase);
  result = await runImportRows([fixture.row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.match(result.report.blockedRows[0].block_reason, /exactly one active default/);
});

test("create_variant apply creates variant, mapping, offer and initial price history without creating product", async () => {
  const { row, seed } = createVariantFixture();
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const beforeProducts = supabase.tables.products.length;
  const result = await runImportRows([row], { mode: "feed", safeCreate: true });
  assert.equal(result.successful, 1);
  assert.equal(result.failed, 0);
  assert.equal(supabase.tables.products.length, beforeProducts);
  assert.equal(supabase.tables.product_variants.length, 2);
  assert.equal(supabase.tables.retailer_products.length, 1);
  assert.equal(supabase.tables.offers.length, 1);
  assert.equal(supabase.tables.price_history.length, 1);
  const createdVariant = supabase.tables.product_variants.find((variant) => variant.id !== "pv-default");
  assert.equal(createdVariant.product_id, "p100");
  assert.equal(createdVariant.is_default, false);
  assert.equal(supabase.tables.retailer_products[0].product_variant_id, createdVariant.id);
  assert.equal(supabase.tables.offers[0].product_variant_id, createdVariant.id);
});

test("create_variant reuses an equivalent existing variant instead of creating a duplicate", async () => {
  const base = createVariantFixture();
  const { row, seed } = createVariantFixture({}, {
    product_variants: [
      base.seed.product_variants[0],
      {
        id: "pv-choc",
        product_id: "p100",
        variant_key: "chocolate-500g",
        display_name: "Chocolate / 500g",
        flavour_code: "chocolate",
        flavour_label: "Chocolate",
        size_value: 500,
        size_unit: "g",
        pack_count: 1,
        product_format: "powder",
        is_active: true,
        is_default: false,
      },
    ],
  });
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.productVariantsToCreate.length, 0);
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.action, "existing");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.id, "pv-choc");
});

test("create_variant blocks duplicate Shopify variant ID and missing source identity", async () => {
  const duplicateVariant = createVariantFixture({}, {
    retailer_products: [{
      id: "rp-existing",
      retailer_id: "r1",
      product_id: "p100",
      product_variant_id: "pv-default",
      external_variant_id: "var_100_choc",
      external_url: "https://example.test/old",
      external_sku: "OTHER-SKU",
    }],
  });
  let supabase = createMockSupabase(duplicateVariant.seed);
  setSupabaseForTests(supabase);
  let result = await runImportRows([duplicateVariant.row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.match(result.report.blockedRows[0].block_reason, /conflicting variant evidence|missing canonical product_variant/);

  const missingIdentity = createVariantFixture({ external_variant_id: "", external_sku: "" });
  supabase = createMockSupabase(missingIdentity.seed);
  setSupabaseForTests(supabase);
  await assert.rejects(
    () => runImportRows([missingIdentity.row], { mode: "feed", safeCreate: true, dryRun: true }),
    /missing external_variant_id/
  );
});

test("create_variant blocks inactive or merged products and rolls back injected failures", async () => {
  const inactive = createVariantFixture({}, {
    products: [{ ...createVariantFixture().seed.products[0], is_active: false }],
  });
  let supabase = createMockSupabase(inactive.seed);
  setSupabaseForTests(supabase);
  let result = await runImportRows([inactive.row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.blockedRows[0].block_reason, "canonical product is inactive or merged");

  const fixture = createVariantFixture({}, { rpc_failure_at: "after_retailer_product" });
  supabase = createMockSupabase(fixture.seed);
  setSupabaseForTests(supabase);
  result = await runImportRows([fixture.row], { mode: "feed", safeCreate: true });
  assert.equal(result.successful, 0);
  assert.equal(result.failed, 1);
  assert.equal(supabase.tables.product_variants.length, 1);
  assert.equal(supabase.tables.retailer_products.length, 0);
  assert.equal(supabase.tables.offers.length, 0);
  assert.equal(supabase.tables.price_history.length, 0);
});

test("create_variant batch allows repeated retailer SKU when Shopify variant identity is distinct", async () => {
  const first = createVariantFixture().row;
  const second = createVariantFixture({
    external_variant_id: "var_100_vanilla",
    external_options: JSON.stringify({ Flavour: "Vanilla" }),
    variant_name: "Vanilla / 500g",
    flavour: "Vanilla",
  }).row;
  const supabase = createMockSupabase(createVariantFixture().seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows([first, second], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 2);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.productVariantsToCreate.length, 2);
});

test("create_variant batch blocks duplicate planned canonical variant identities", async () => {
  const first = createVariantFixture().row;
  const second = createVariantFixture({
    external_variant_id: "var_100_choc_alt",
    external_sku: "SKU-CHOC-500-ALT",
    external_options: JSON.stringify({ Flavour: "Chocolate!" }),
    variant_name: "Chocolate! / 500g",
    flavour: "Chocolate!",
  }).row;
  const supabase = createMockSupabase(createVariantFixture().seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows([first, second], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.blockedRows.length, 2);
  assert.equal(result.report.blockedRows[0].block_reason, "multiple unresolved feed variants share one retailer-product identity");
});

test("normalizes pre-workout variants to Pre Workout", () => {
  assert.equal(normalizeCategory("Pre-Workout"), "Pre Workout");
  assert.equal(normalizeCategory("pre-workout"), "Pre Workout");
  assert.equal(normalizeCategory(" PRE-WORKOUT "), "Pre Workout");
});

test("normalizes mapped supplement category aliases", () => {
  assert.equal(normalizeCategory("Creatine Supplements"), "Creatine");
  assert.equal(normalizeCategory("Amino Acid Supplements"), "Amino Acids");
});

test("leaves product-level categories unmapped except whitespace cleanup", () => {
  assert.equal(normalizeCategory("Health Supplements"), "Health Supplements");
  assert.equal(normalizeCategory("Protein Powder"), "Protein Powder");
  assert.equal(normalizeCategory("  Whey   Protein  "), "Whey Protein");
  assert.equal(normalizeCategory(" Weight Management "), "Weight Management");
});

test("logs only when canonical mapping changes category after whitespace cleanup", () => {
  assert.equal(
    shouldLogCategoryNormalization(" Pre-Workout ", normalizeCategory(" Pre-Workout ")),
    true
  );
  assert.equal(
    shouldLogCategoryNormalization("Whey   Protein", normalizeCategory("Whey   Protein")),
    false
  );
  assert.equal(
    shouldLogCategoryNormalization(
      "Health Supplements",
      normalizeCategory("Health Supplements")
    ),
    false
  );
  assert.equal(
    shouldLogCategoryNormalization("pre-workout", normalizeCategory("pre-workout")),
    true
  );
});

test("feed GTIN is blocked from products.gtin unless explicitly product-verified", () => {
  const flavourSpecificRow = {
    import_mode: "awin",
    product_name: "Optimum Nutrition Gold Standard Whey 908g Chocolate",
    gtin: "5060469989242",
  };

  assert.equal(getExternalGtin(flavourSpecificRow), "5060469989242");
  assert.equal(getProductLevelGtin(flavourSpecificRow, "feed"), null);
  assert.equal(
    getProductLevelGtin({
      ...flavourSpecificRow,
      product_gtin_verified: "true",
    }, "feed"),
    "5060469989242"
  );
});

test("product GTIN verification flags stay false unless explicitly truthy", () => {
  for (const value of [false, undefined, null, "", "false", "0", "definitely"]) {
    assert.equal(isProductGtinVerified({ product_gtin_verified: value }), false);
    assert.equal(parseStrictBoolean(value), false);
  }

  assert.equal(isProductGtinVerified({ product_gtin_verified: "true" }), true);
  assert.equal(isProductGtinVerified({ product_gtin_verified: "1" }), true);
});

test("legacy manually imported GTIN behaviour remains intact", () => {
  assert.equal(
    getProductLevelGtin({
      product_name: "Verified Manual Product",
      gtin: "5060469983615",
    }),
    "5060469983615"
  );
});

test("variant parsing extracts conservative flavour, size, pack count, and format", () => {
  assert.equal(parseFlavour("Chocolate flavour"), "chocolate");
  assert.deepEqual(parseSize("908g"), {
    value: "908",
    unit: "g",
    dimension: "mass",
  });
  assert.deepEqual(parseSize("0.908kg"), {
    value: "908",
    unit: "g",
    dimension: "mass",
  });
  assert.deepEqual(parseSize("Optimum Nutrition Whey 2.27kg"), {
    value: "2270",
    unit: "g",
    dimension: "mass",
  });
  assert.deepEqual(parseSize("2,27kg"), {
    value: "2270",
    unit: "g",
    dimension: "mass",
  });
  assert.deepEqual(parseSize("1.8 kg"), {
    value: "1800",
    unit: "g",
    dimension: "mass",
  });
  assert.deepEqual(parseSize("500ml"), {
    value: "500",
    unit: "ml",
    dimension: "volume",
  });
  assert.equal(parsePackCount("Barebells Vegan Protein Bars 12x55g"), 12);
  assert.equal(parsePackCount("Barebells Vegan Protein Bars 12 x 55 g"), 12);
  assert.equal(parsePackCount("pack of 12"), 12);
  assert.equal(parsePackCount("single bar"), 1);
  assert.equal(parsePackCount("30 servings"), null);
  assert.equal(parseProductFormat("60 capsules"), "capsule");
  assert.equal(parseProductFormat("60 caps"), "capsule");
  assert.equal(parseProductFormat("120 tablets"), "tablet");
  assert.equal(parseProductFormat("softgel"), "softgel");
  assert.equal(parseProductFormat("softgels"), "softgel");
  assert.equal(parseProductFormat("soft gel"), "softgel");
  assert.equal(parseProductFormat("soft gels"), "softgel");
  assert.equal(parseProductFormat("ready to drink liquid 500ml"), "liquid");
  assert.equal(parseProductFormat("ready-to-drink"), "liquid");
  assert.equal(parseProductFormat("ready_to_drink"), "liquid");
  assert.equal(parseProductFormat("330ml"), "liquid");
  assert.equal(parseProductFormat("330 ml"), "liquid");
  assert.equal(parseProductFormat("500ml"), "liquid");
  assert.equal(parseProductFormat("500mg"), null);
  assert.equal(parseProductFormat("SKU330mlX"), null);
  assert.equal(parseProductFormat("https://example.test/products/barebells-330mlx"), null);
  assert.equal(parseProductFormat("Barebells High Protein Milkshake 330ml"), "liquid");
  assert.equal(parseProductFormat("Strawberry Milkshake / 25 servings"), null);
  assert.equal(parseProductFormat("whey powder"), "powder");
  assert.equal(parseProductFormat("snack"), "snack");
  assert.equal(parseProductFormat("unclear merch item"), null);
  assert.deepEqual(parseSize("50 servings"), { value: "50", unit: "servings", dimension: "count" });
  assert.deepEqual(parseSize("20 serves"), { value: "20", unit: "servings", dimension: "count" });
  assert.deepEqual(parseVariantIdentity({ size: "30", size_unit: "servings" }).size, {
    value: "30",
    unit: "servings",
    dimension: "count",
  });
  assert.notEqual(parseVariantIdentity({ size: "30", size_unit: "servings" }).size.unit, "g");
});

test("908g feed row does not match 2.27kg product", () => {
  const compatibility = assessVariantCompatibility(
    {
      import_mode: "awin",
      product_name: "Optimum Nutrition Gold Standard Whey 908g Chocolate",
      brand: "Optimum Nutrition",
    },
    {
      name: "Optimum Nutrition Gold Standard Whey 2.27kg",
      brand: "Optimum Nutrition",
    }
  );

  assert.equal(compatibility.compatible, false);
  assert(compatibility.reasons.includes("size conflict"));
});

test("single bar does not match 12-pack", () => {
  const compatibility = assessVariantCompatibility(
    {
      import_mode: "awin",
      product_name: "Barebells Vegan Protein Bar single bar 55g Salty Peanut",
      brand: "Barebells",
    },
    {
      name: "Barebells Vegan Protein Bars 12x55g",
      brand: "Barebells",
    }
  );

  assert.equal(compatibility.compatible, false);
  assert(
    compatibility.reasons.includes("pack-count conflict") ||
      compatibility.reasons.includes("single item conflicts with multipack")
  );
});

test("powder does not match capsules", () => {
  const compatibility = assessVariantCompatibility(
    {
      import_mode: "awin",
      product_name: "Optimum Nutrition Creatine Powder 300g",
      brand: "Optimum Nutrition",
    },
    {
      name: "Optimum Nutrition Creatine 2500mg Capsules",
      brand: "Optimum Nutrition",
    }
  );

  assert.equal(compatibility.compatible, false);
  assert(compatibility.reasons.includes("format conflict"));
});

test("explicit product_format agrees with stored product_format when title has only serving evidence", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "Strom Sports Creatine HCL - 80 Servings",
      brand: "Strom",
      product_format: "capsule",
    },
    {
      name: "Strom Sports Creatine HCL - 80 Servings",
      brand: "Strom",
      product_format: "capsule",
    }
  );

  assert.equal(compatibility.compatible, true);
  assert.equal(compatibility.reasons.includes("format conflict"), false);
});

test("explicit product_format agrees with stored product_format when title has no format evidence", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "Example Daily Support",
      brand: "Example",
      product_format: "capsule",
    },
    {
      name: "Example Daily Support",
      brand: "Example",
      product_format: "capsule",
    }
  );

  assert.equal(compatibility.compatible, true);
  assert.equal(compatibility.reasons.includes("format conflict"), false);
});

test("explicit product_format still blocks stored format conflicts", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "Example Daily Support",
      brand: "Example",
      product_format: "capsule",
    },
    {
      name: "Example Daily Support",
      brand: "Example",
      product_format: "powder",
    }
  );

  assert.equal(compatibility.compatible, false);
  assert(compatibility.reasons.includes("format conflict"));
});

test("explicit product_format still blocks clear conflicting title evidence", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "Example Creatine Capsules 120 Capsules",
      brand: "Example",
      product_format: "powder",
    },
    {
      name: "Example Creatine Powder",
      brand: "Example",
      product_format: "powder",
    }
  );

  assert.equal(compatibility.compatible, false);
  assert(compatibility.reasons.includes("format conflict"));
});

test("title-derived product_format behaviour is preserved without explicit format", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "Example Daily Capsules",
      brand: "Example",
    },
    {
      name: "Example Daily Capsules",
      brand: "Example",
    }
  );

  assert.equal(compatibility.compatible, true);
  assert.equal(compatibility.reasons.includes("format conflict"), false);
});

test("missing explicit and title format evidence remains compatible with warning", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "Example Daily Support",
      brand: "Example",
    },
    {
      name: "Example Daily Support",
      brand: "Example",
    }
  );

  assert.equal(compatibility.compatible, true);
  assert(compatibility.warnings.includes("incomplete format evidence"));
});

test("missing optional variant data lowers evidence but does not block compatibility", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "BioTech USA Iso Whey Zero powder",
      brand: "BioTech USA",
    },
    {
      name: "BioTech USA Iso Whey Zero 1816g powder",
      brand: "BioTech USA",
    }
  );

  assert.equal(compatibility.compatible, true);
  assert(compatibility.warnings.includes("incomplete size evidence"));
});

test("ambiguous feed rows are skipped", () => {
  const row = {
    product_name: "Mystery Supplement",
    brand: "Unknown",
  };

  assert.equal(isAmbiguousFeedRow(row), true);
});

test("external_gtin is the storage target for unverified feed GTINs", () => {
  const row = {
    import_mode: "awin",
    product_name: "Rule1 R1 Protein 2.2kg Vanilla powder",
    gtin: "858925004081",
  };
  const identity = parseVariantIdentity({
    ...row,
  });
  const payload = buildRetailerProductPayload({
    row,
    retailerId: "3",
    productId: "182",
    name: row.product_name,
    slug: "rule1-r1-protein-22kg-vanilla",
    offerUrl: "https://example.com/rule1-r1-protein-22kg-vanilla",
    matchMethod: "slug",
    matchConfidence: 90,
  });

  assert.equal(identity.flavour, "vanilla");
  assert.equal(identity.productFormat, "powder");
  assert.equal(getExternalGtin({ gtin: "858925004081" }), "858925004081");
  assert.equal(getProductLevelGtin(row, "feed"), null);
  assert.equal(payload.external_gtin, "858925004081");
  assert.equal(payload.product_id, "182");
});

test("feed mode is explicit and ordinary CSV columns do not activate it", () => {
  assert.equal(parseArgs([]).mode, "manual");
  assert.equal(parseArgs(["--mode=feed"]).mode, "feed");
  assert.equal(parseArgs(["--mode=feed", "--safe-create"]).safeCreate, true);
  assert.throws(() => parseArgs(["--safe-create"]), /only supported with --mode=feed/);
  assert.equal(getProductLevelGtin({ import_mode: "awin", gtin: "123" }), "123");
  assert.equal(getProductLevelGtin({ import_mode: "awin", gtin: "123" }, "feed"), null);
});

test("approval and pilot apply require an artifact, fingerprint and one approval ID", () => {
  const artifact = "tmp/import-plans/review.json";
  const fingerprint = "a".repeat(32);
  const pilot = parseArgs([
    "--mode=feed", "--pilot-apply", `--artifact=${artifact}`,
    `--plan-fingerprint=${fingerprint}`, "--approval-id=approval-1",
  ]);
  assert.equal(pilot.pilotApply, true);
  assert.equal(pilot.approvalId, "approval-1");
  assert.equal(parseArgs([
    "--mode=feed", "--approve-plan", `--artifact=${artifact}`,
    `--plan-fingerprint=${fingerprint}`,
  ]).approvePlan, true);
  assert.throws(
    () => parseArgs(["--mode=feed", "--pilot-apply", "--dry-run"]),
    /cannot be combined/i
  );
  assert.throws(() => parseArgs(["--pilot-apply"]), /artifact and --plan-fingerprint/i);
  assert.throws(() => validatePilotApply([{}], { dryRun: false }), /artifact approval workflow/i);
  assert.doesNotThrow(() => validatePilotApply([{}, {}], { dryRun: true }));
});

test("safe-create blocks canonical feed rows with flavour and size evidence", async () => {
  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseCanonicalFeedRow()], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.invalidRows.length, 0);
  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.blockedRows.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's parent plus explicit variant safe-create plans one parent and one named variant", async () => {
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseReviewedParentVariantRow()], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 1);
  assert.equal(result.report.productVariantsToCreate.length, 1);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product.action, "create_or_reuse_reviewed");
  assert.equal(plan.product_variant.action, "create_reviewed_variant");
  assert.equal(plan.product_variant.values.display_name, "Cereal Milk / 2000g");
  assert.notEqual(plan.product_variant.values.variant_key, "default");
  assert.equal(plan.approval.approval_type, "reviewed_parent_variant_safe_create");
  assert.equal(plan.approval.has_variant_evidence, true);
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's multiple flavours under one new parent count parent once", async () => {
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);

  const rows = [
    baseReviewedParentVariantRow(),
    baseReviewedParentVariantRow({
      external_variant_id: "50602336256338",
      external_sku: "CNP09004",
      external_options: JSON.stringify({ Flavour: "Banana" }),
      variant_name: "Banana / 2000g",
      flavour: "Banana",
      external_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336256338",
      affiliate_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336256338",
    }),
  ];
  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 2);
  assert.equal(result.report.newProductsToCreate.length, 1);
  assert.equal(result.report.productVariantsToCreate.length, 2);
  assert.deepEqual(
    result.report.productVariantsToCreate.map((row) => row.values.display_name).sort(),
    ["Banana / 2000g", "Cereal Milk / 2000g"]
  );
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's CNP sizes/families and Strom versions stay separate", async () => {
  const rows = [
    baseReviewedParentVariantRow({
      product_name: "CNP Premium Whey 900g",
      slug: "cnp-premium-whey-900g",
      external_product_id: "10032497394002",
      external_variant_id: "50603324637522",
      external_sku: "CNP09056",
      external_options: JSON.stringify({ Flavour: "Banana" }),
      variant_name: "Banana / 900g",
      flavour: "Banana",
      size: "900",
      external_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-900g?variant=50603324637522",
      affiliate_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-900g?variant=50603324637522",
    }),
    baseReviewedParentVariantRow(),
    baseReviewedParentVariantRow({
      product_name: "CNP Whey Isolate 1.8kg",
      slug: "cnp-whey-isolate-1-8kg",
      external_product_id: "10136944968018",
      external_variant_id: "51006403641682",
      external_sku: "CNP48013",
      external_options: JSON.stringify({ Size: "1.8kg", Flavour: "Cereal Milk" }),
      variant_name: "Cereal Milk / 1800g",
      flavour: "Cereal Milk",
      size: "1800",
      external_url: "https://jonssupplements.co.uk/products/cnp-whey-protein-isolate-100-whey-isolate-powder-900g-1-8kg-v2?variant=51006403641682",
      affiliate_url: "https://jonssupplements.co.uk/products/cnp-whey-protein-isolate-100-whey-isolate-powder-900g-1-8kg-v2?variant=51006403641682",
    }),
    baseReviewedParentVariantRow({
      product_name: "Strom StimuMAX OG Pre Workout 360g",
      slug: "strom-stimumax-og-pre-workout-360g",
      brand: "Strom",
      category: "Pre Workout",
      external_product_id: "10101107884370",
      external_variant_id: "50884219863378",
      external_sku: "STM041",
      external_options: JSON.stringify({ Flavour: "Cola" }),
      variant_name: "Cola / 360g",
      flavour: "Cola",
      size: "360",
      price: "23.99",
      external_url: "https://jonssupplements.co.uk/products/strom-stimumax-og-pre-workout-360g-30-servings?variant=50884219863378",
      affiliate_url: "https://jonssupplements.co.uk/products/strom-stimumax-og-pre-workout-360g-30-servings?variant=50884219863378",
    }),
    baseReviewedParentVariantRow({
      product_name: "Strom StimuMAX PRO Pre Workout 360g",
      slug: "strom-stimumax-pro-pre-workout-360g",
      brand: "Strom",
      category: "Pre Workout",
      external_product_id: "10020406231378",
      external_variant_id: "50566788415826",
      external_sku: "STM15002",
      external_options: JSON.stringify({ Flavour: "Strawberry Kiwi" }),
      variant_name: "Strawberry Kiwi / 360g",
      flavour: "Strawberry Kiwi",
      size: "360",
      price: "29.95",
      external_url: "https://jonssupplements.co.uk/products/strom-stimumax-pro-pre-workout-360g-30-servings?variant=50566788415826",
      affiliate_url: "https://jonssupplements.co.uk/products/strom-stimumax-pro-pre-workout-360g-30-servings?variant=50566788415826",
    }),
  ];
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 5);
  assert.equal(result.report.newProductsToCreate.length, 5);
  assert.deepEqual(
    result.report.newProductsToCreate.map((row) => row.slug).sort(),
    [
      "cnp-premium-whey-2kg",
      "cnp-premium-whey-900g",
      "cnp-whey-isolate-1-8kg",
      "strom-stimumax-og-pre-workout-360g",
      "strom-stimumax-pro-pre-workout-360g",
    ]
  );
});

test("reviewed Jon's TBJP parent explicit-variant allowlist covers only approved families", async () => {
  const productNames = [
    "Trained By JP ISO PRO 1.8kg",
    "Trained By JP Performance Isolate Tri Blend 2kg",
    "Trained By JP Performance Protein 1kg",
    "Trained By JP Performance Protein 2kg",
    "Trained By JP DNFM PRE 40 Servings",
    "Trained By JP PrePare Pro 400g",
    "Trained By JP Pumpage Pre Workout 400g",
  ];
  const rows = productNames.map((productName) => tbjpReviewedParentVariantRow(productName));
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);

  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 7);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 7);
  assert.equal(result.report.productVariantsToCreate.length, 7);
  assert.deepEqual(
    result.report.newProductsToCreate.map((row) => row.productName).sort(),
    productNames.sort()
  );
  assert(result.report.productVariantsToCreate.every((row) => row.values.display_name !== "Default"));
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's TBJP multiple flavours under one parent count parent once", async () => {
  const rows = [
    tbjpReviewedParentVariantRow("Trained By JP Performance Protein 2kg"),
    tbjpReviewedParentVariantRow("Trained By JP Performance Protein 2kg", {
      external_variant_id: "50838709633362",
      external_sku: "TBJ025",
      external_options: JSON.stringify({ Flavour: "Chocolate Orange", Size: "2kg" }),
      variant_name: "Chocolate Orange / 2kg",
      flavour: "Chocolate Orange",
      external_url: "https://jonssupplements.co.uk/products/trained-by-jp-performance-protein-2kg?variant=50838709633362",
      affiliate_url: "https://jonssupplements.co.uk/products/trained-by-jp-performance-protein-2kg?variant=50838709633362",
    }),
  ];
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);

  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 2);
  assert.equal(result.report.newProductsToCreate.length, 1);
  assert.equal(result.report.productVariantsToCreate.length, 2);
  assert.deepEqual(
    result.report.productVariantsToCreate.map((row) => row.values.display_name).sort(),
    ["Chocolate Orange / 2kg", "Vanilla Ice Cream / 2kg"]
  );
});

test("reviewed Jon's TBJP exact family, size and formula blockers remain closed", async () => {
  const cases = [
    ["ISO PRO mixed with Tri Blend size", tbjpReviewedParentVariantRow("Trained By JP ISO PRO 1.8kg", { size: "2kg", external_options: JSON.stringify({ Flavour: "Vanilla", Size: "2kg" }), variant_name: "Vanilla / 2kg" }), /exact size mismatch/],
    ["Performance Protein 1kg mixed with 2kg", tbjpReviewedParentVariantRow("Trained By JP Performance Protein 1kg", { size: "2kg", external_options: JSON.stringify({ Flavour: "Chocolate Caramel", Size: "2kg" }), variant_name: "Chocolate Caramel / 2kg" }), /exact size mismatch/],
    ["DNFM mixed with PrePare Pro", tbjpReviewedParentVariantRow("Trained By JP DNFM PRE 40 Servings", { product_name: "Trained By JP PrePare Pro 400g", slug: "trained-by-jp-prepare-pro-400g" }), /exact size mismatch|requires strict Shopify variant URL identity/],
    ["Pumpage mixed with stimulant pre-workout", tbjpReviewedParentVariantRow("Trained By JP Pumpage Pre Workout 400g", { product_name: "Trained By JP DNFM PRE 40 Servings", slug: "trained-by-jp-dnfm-pre-40-servings" }), /exact size mismatch|requires strict Shopify variant URL identity/],
    ["wrong category for newly reviewed TBJP family", tbjpReviewedParentVariantRow("Trained By JP ISO PRO 1.8kg", { product_name: "Trained By JP Hydration 300g", slug: "trained-by-jp-hydration-300g" }), /category mismatch/],
    ["missing size", tbjpReviewedParentVariantRow("Trained By JP PrePare Pro 400g", { size: "", external_options: JSON.stringify({ Flavour: "Blue Slushie" }), variant_name: "Blue Slushie" }), /exact size mismatch|invalid size evidence/],
    ["missing flavour", tbjpReviewedParentVariantRow("Trained By JP PrePare Pro 400g", { flavour: "", external_options: JSON.stringify({ Size: "400g" }), variant_name: "400g" }), /requires explicit flavour/],
    ["brand mismatch", tbjpReviewedParentVariantRow("Trained By JP Pumpage Pre Workout 400g", { brand: "TBJP Nutrition" }), /brand mismatch/],
    ["bundle/free", tbjpReviewedParentVariantRow("Trained By JP Pumpage Pre Workout 400g", { product_name: "Trained By JP Pumpage Pre Workout 400g Plus Free Shaker" }), /does not allow this canonical family|bundle/],
    ["out of stock", tbjpReviewedParentVariantRow("Trained By JP Pumpage Pre Workout 400g", { in_stock: "false" }), /requires in-stock for-sale source row/],
  ];

  for (const [name, row, pattern] of cases) {
    const supabase = createMockSupabase(reviewedSeed());
    setSupabaseForTests(supabase);
    const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });

    assert.equal(result.report.approvedRows.length, 0, name);
    assert.equal(result.report.blockedRows.length, 1, name);
    assert.match(result.report.blockedRows[0].reason, pattern, name);
  }
});

test("reviewed Jon's pre-workout parent explicit-variant allowlist covers only Marek-approved families", async () => {
  const productNames = [
    "ABE All Black Everything Pre-Workout 375g",
    "PER4M Energy Pre Workout 390g",
    "HR Labs DEFIB V3 Pre-Workout 420g",
    "Gas Mark 10 No Games Pre Workout 30 Servings",
    "Innovapharm MVPRE 3.0 Pre Workout 437g",
  ];
  const rows = productNames.map((productName) => preworkoutReviewedParentVariantRow(productName));
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);

  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 5);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 5);
  assert.equal(result.report.productVariantsToCreate.length, 5);
  assert.deepEqual(
    result.report.newProductsToCreate.map((row) => row.productName).sort(),
    productNames.sort()
  );
  assert(result.report.productVariantsToCreate.every((row) => row.values.display_name !== "Default"));
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's pre-workout multiple flavours under one parent count parent once", async () => {
  const rows = [
    preworkoutReviewedParentVariantRow("PER4M Energy Pre Workout 390g"),
    preworkoutReviewedParentVariantRow("PER4M Energy Pre Workout 390g", {
      external_variant_id: "52087824154962",
      external_sku: "PFM24002",
      external_options: JSON.stringify({ Flavour: "Pineapple Rings", Size: "390g" }),
      variant_name: "Pineapple Rings / 390g",
      flavour: "Pineapple Rings",
      external_url: "https://jonssupplements.co.uk/products/per4m-energy-pre-workout-390g?variant=52087824154962",
      affiliate_url: "https://jonssupplements.co.uk/products/per4m-energy-pre-workout-390g?variant=52087824154962",
    }),
  ];
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);

  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 2);
  assert.equal(result.report.newProductsToCreate.length, 1);
  assert.equal(result.report.productVariantsToCreate.length, 2);
  assert.deepEqual(
    result.report.productVariantsToCreate.map((row) => row.values.display_name).sort(),
    ["Cherry Fizz / 390g", "Pineapple Rings / 390g"]
  );
});

test("reviewed Jon's pre-workout exact family, size and formula blockers remain closed", async () => {
  const cases = [
    ["DEFIB V3 mixed with Original", preworkoutReviewedParentVariantRow("HR Labs DEFIB V3 Pre-Workout 420g", { product_name: "HR Labs DEFIB Original Pre-Workout 420g", slug: "hr-labs-defib-original-pre-workout-420g" }), /does not allow this canonical family/],
    ["DEFIB V3 wrong size", preworkoutReviewedParentVariantRow("HR Labs DEFIB V3 Pre-Workout 420g", { size: "480g", external_options: JSON.stringify({ Flavour: "Cherryade", Size: "480g" }), variant_name: "Cherryade / 480g" }), /exact size mismatch/],
    ["MVPRE 3.0 mixed with legacy family", preworkoutReviewedParentVariantRow("Innovapharm MVPRE 3.0 Pre Workout 437g", { product_name: "Innovapharm MVPRE Pre-Workout 3.0 40/20 servings", slug: "innovapharm-mvpre-pre-workout-3-0-40-20-servings" }), /does not allow this canonical family|exact size mismatch/],
    ["No Games wrong serving count", preworkoutReviewedParentVariantRow("Gas Mark 10 No Games Pre Workout 30 Servings", { size: "40 servings", servings: "40", external_options: JSON.stringify({ Flavour: "Apple Mango", Size: "40 servings" }), variant_name: "Apple Mango / 40 servings" }), /exact size mismatch/],
    ["missing flavour", preworkoutReviewedParentVariantRow("PER4M Energy Pre Workout 390g", { flavour: "", external_options: JSON.stringify({ Size: "390g" }), variant_name: "390g" }), /requires explicit flavour/],
    ["brand mismatch", preworkoutReviewedParentVariantRow("ABE All Black Everything Pre-Workout 375g", { brand: "ABE" }), /brand mismatch/],
    ["bundle/free", preworkoutReviewedParentVariantRow("PER4M Energy Pre Workout 390g", { product_name: "PER4M Energy Pre Workout 390g Plus Free Shaker" }), /does not allow this canonical family|bundle/],
    ["out of stock", preworkoutReviewedParentVariantRow("Gas Mark 10 No Games Pre Workout 30 Servings", { in_stock: "false" }), /requires in-stock for-sale source row/],
    ["unreviewed ABE product", preworkoutReviewedParentVariantRow("ABE All Black Everything Pre-Workout 375g", { product_name: "ABE Energy 315g", slug: "abe-energy-315g" }), /does not allow this canonical family/],
  ];

  for (const [name, row, pattern] of cases) {
    const supabase = createMockSupabase(reviewedSeed());
    setSupabaseForTests(supabase);
    const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });

    assert.equal(result.report.approvedRows.length, 0, name);
    assert.equal(result.report.blockedRows.length, 1, name);
    assert.match(result.report.blockedRows[0].reason, pattern, name);
  }
});

test("reviewed Jon's hydration and bar allowlist covers only the five approved canonical families", async () => {
  const productNames = [
    "Conteh Sports Hydra Flow 300g",
    "PER4M Hydrate Electrolyte Mix 210g",
    "PER4M Protein Bars Box of 12 x 62g",
    "Strom Sports HydraMax 420g",
    "Strom Sports HydraMax 1.08kg",
  ];
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const result = await runImportRows(productNames.map(hydrationBarReviewedParentVariantRow), {
    mode: "feed", safeCreate: true, dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 5);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 5);
  assert.equal(result.report.productVariantsToCreate.length, 5);
  assert.equal(
    result.report.productVariantsToCreate.find((row) => row.productName === "PER4M Protein Bars Box of 12 x 62g").values.pack_count,
    "12"
  );
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's hydration and bar family boundaries remain closed", async () => {
  const cases = [
    ["HydraMax sizes mixed", hydrationBarReviewedParentVariantRow("Strom Sports HydraMax 420g", { size: "1080g", external_options: JSON.stringify({ Flavour: "Acai Berry", Size: "1.08kg" }) }), /exact size mismatch|conflicting variant evidence/],
    ["bar pack count missing", hydrationBarReviewedParentVariantRow("PER4M Protein Bars Box of 12 x 62g", { pack_count: "", variant_name: "Caramel Biscuit Box Of 12 / 62g" }), /exact pack count mismatch/],
    ["bar weight conflict", hydrationBarReviewedParentVariantRow("PER4M Protein Bars Box of 12 x 62g", { size: "60g", external_options: JSON.stringify({ Flavour: "Caramel Biscuit Box Of 12", Size: "60g", Pack: "12" }) }), /exact size mismatch|conflicting variant evidence/],
    ["bars collapsed with powder", hydrationBarReviewedParentVariantRow("PER4M Protein Bars Box of 12 x 62g", { product_format: "powder" }), /product format mismatch|conflicting variant evidence/],
    ["unreviewed hydration family", hydrationBarReviewedParentVariantRow("Conteh Sports Hydra Flow 300g", { product_name: "Conteh Sports Hydra Flow 500g", slug: "conteh-sports-hydra-flow-500g" }), /does not allow this canonical family/],
    ["missing flavour", hydrationBarReviewedParentVariantRow("PER4M Hydrate Electrolyte Mix 210g", { flavour: "", external_options: JSON.stringify({ Size: "210g" }), variant_name: "210g" }), /requires explicit flavour/],
    ["bundle", hydrationBarReviewedParentVariantRow("Strom Sports HydraMax 420g", { product_name: "Strom Sports HydraMax 420g Plus Free Shaker" }), /does not allow this canonical family|bundle/],
    ["OOS", hydrationBarReviewedParentVariantRow("Conteh Sports Hydra Flow 300g", { in_stock: "false" }), /requires in-stock for-sale source row/],
  ];

  for (const [name, row, pattern] of cases) {
    const supabase = createMockSupabase(reviewedSeed());
    setSupabaseForTests(supabase);
    const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
    assert.equal(result.report.approvedRows.length, 0, name);
    assert.equal(result.report.blockedRows.length, 1, name);
    assert.match(result.report.blockedRows[0].block_reason || result.report.blockedRows[0].reason, pattern, name);
    assert.equal(supabase.writes.length, 0, name);
  }
});

test("reviewed Jon's nutrition allowlist covers only the thirteen approved canonical families", async () => {
  const productNames = [
    "Strom Sports CarbMax 1.5kg", "Strom Sports MealMAX 2.5kg", "Strom Sports PerforMAX 900g",
    "PER4M Plant Protein 2kg", "Efectiv Hydration Electrolytes 330g", "Strom Sports VelosiWhey 1.2kg",
    "Time 4 Pre Workout Professional 300g", "Conteh Sports Conviction ELITE Pre-Workout 375g",
    "CNP Professional Full Tilt V2 Stim Pre Workout 570g", "Strom Sports Nihpro Hydrolysed Protein Isolate 40 Servings",
    "Conteh Sports The Pump 414g", "Efectiv Nutrition Legacy Pre-Workout 380g", "Strom Sports VelosiWhey ISO 1kg",
  ];
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const result = await runImportRows(productNames.map(nutritionReviewedParentVariantRow), { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 13);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 13);
  assert.equal(result.report.productVariantsToCreate.length, 13);
  assert.ok(result.report.productVariantsToCreate.every((row) => row.values.display_name !== "Default"));
  assert.equal(supabase.writes.length, 0);
});

test("final Jon's closeout reviewed-parent allowlist covers only the exact eight approved families", async () => {
  const configs = [
    ["CNP ProDough Protein Bars Box of 12 x 60g", "CNP", "Protein Bars", "bar", "60g", "Biscuit Spread", "12"],
    ["Efectiv Whey Protein 2kg", "Efectiv", "Whey Protein", "powder", "2000g", "Honey Nut Cereal", "1"],
    ["PER4M Hydrate Unflavoured 159g", "PER4M", "Health Supplements", "powder", "159g", "Unflavoured", "1"],
    ["Strom Sports LipidMax 400g", "Strom", "Health Supplements", "powder", "400g", "Passion Fruit", "1"],
    ["Time 4 Whey Protein Professional 1.8kg", "Time 4", "Whey Protein", "powder", "1800g", "Jaffa Cake", "1"],
    ["Trained By JP Collagen Powder 300g", "Trained By JP", "Health Supplements", "powder", "300g", "Peach", "1"],
    ["Trained By JP Hydration 300g", "Trained By JP", "Health Supplements", "powder", "300g", "Pink Lemonade", "1"],
    ["Trained By JP Join-In 210g", "Trained By JP", "Health Supplements", "powder", "210g", "Cherry", "1"],
  ];
  const rows = configs.map(([name, brand, category, format, size, flavour, pack], index) => {
    const externalVariantId = String(53000000000000 + index);
    const externalProductId = String(52000000000000 + index);
    return baseReviewedParentVariantRow({
      product_name: name, slug: `final-family-${index}`, brand, category, product_format: format,
      external_product_id: externalProductId, external_variant_id: externalVariantId,
      external_sku: `FINAL-${index}`, external_options: JSON.stringify({ Flavour: flavour, Size: size, ...(pack === "12" ? { Pack: pack } : {}) }),
      variant_name: `${flavour} / ${size}`, flavour, size, size_unit: "", pack_count: pack,
      external_url: `https://jonssupplements.co.uk/products/final-family-${index}?variant=${externalVariantId}`,
      affiliate_url: `https://jonssupplements.co.uk/products/final-family-${index}?variant=${externalVariantId}`,
    });
  });
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(
    result.report.approvedRows.length,
    8,
    JSON.stringify(result.report.blockedRows)
  );
  assert.equal(result.report.blockedRows.length, 0);

  const wrongSize = { ...rows[1], size: "1800g", external_options: JSON.stringify({ Flavour: "Honey Nut Cereal", Size: "1800g" }), variant_name: "Honey Nut Cereal / 1800g" };
  const blocked = await runImportRows([wrongSize], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(blocked.report.approvedRows.length, 0);
  assert.match(blocked.report.blockedRows[0].block_reason, /exact size mismatch/);
});

test("Cellucor C4 Ripped safe-create exception is exact", () => {
  assert.deepEqual(getSafeCreateExclusionReasons({ product_name: "Cellucor C4 Ripped 180g", category: "Pre Workout", product_format: "powder", size: "180g" }), []);
  assert.deepEqual(getSafeCreateExclusionReasons({ product_name: "Cellucor C4 Original 180g", category: "Pre Workout", product_format: "powder", size: "180g" }), ["category is not allowed for safe-create"]);
});

test("final reviewed variant families remain eligible on idempotent feed reruns", () => {
  const reviewed = [
    { product_name: "CNP ProDough Protein Bars Box of 12 x 60g", category: "Protein Bars", product_format: "bar", size: "60g" },
    { product_name: "Time 4 Whey Protein Professional 1.8kg", external_name: "Time 4 Whey Protein Professional 1.8kg / Custard Cream", category: "Whey Protein", product_format: "powder", size: "1800g" },
    { product_name: "Trained By JP Performance Protein 1kg", category: "Whey Protein", product_format: "powder", size: "1000g" },
    { product_name: "Trained By JP Performance Protein 2kg", category: "Whey Protein", product_format: "powder", size: "2000g" },
  ];
  for (const row of reviewed) assert.deepEqual(getSafeCreateExclusionReasons(row), [], row.product_name);
  assert.deepEqual(getSafeCreateExclusionReasons({ product_name: "Unreviewed Protein Bars Box of 12 x 60g", category: "Protein Bars", product_format: "bar", size: "60g" }), ["category is not allowed for safe-create"]);
  assert.deepEqual(getSafeCreateExclusionReasons({ product_name: "Time 4 Whey Protein Professional 2.5kg", category: "Whey Protein", product_format: "powder", size: "2500g" }), ["category is not allowed for safe-create"]);
});

test("Six Pack V12 food exceptions are exact and format-bound", () => {
  const reviewed = [
    {
      product_name: "7Nutrition Seven Protein Bar 77g",
      category: "Protein Bars",
      product_format: "bar",
      size: "77g",
    },
    {
      product_name: "6Pak Nutrition Protein Wafer 40g",
      category: "Protein Bars",
      product_format: "snack",
      size: "40g",
    },
    {
      product_name: "7Nutrition Cream Crunch 750g",
      category: "Protein Bars",
      product_format: "spread",
      size: "750g",
    },
  ];
  for (const row of reviewed) {
    assert.deepEqual(
      getSafeCreateExclusionReasons(row),
      [],
      row.product_name
    );
  }
  assert.deepEqual(
    getSafeCreateExclusionReasons({
      product_name: "Unreviewed Protein Bar 77g",
      category: "Protein Bars",
      product_format: "bar",
      size: "77g",
    }),
    ["category is not allowed for safe-create"]
  );
  assert.deepEqual(
    getSafeCreateExclusionReasons({
      product_name: "7Nutrition Cream Crunch 750g",
      category: "Protein Bars",
      product_format: "bar",
      size: "750g",
    }),
    ["unsupported reviewed product format"]
  );
});

test("reviewed parent no-SKU row may use exact parent-policy size with an exact Shopify flavour option", async () => {
  const row = nutritionReviewedParentVariantRow("Conteh Sports The Pump 414g", {
    external_sku: "",
    external_options: JSON.stringify({ Flavour: "Berry" }),
  });
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.productVariantsToCreate[0].values.display_name, "Berry / 414g");
  assert.equal(supabase.writes.length, 0);
});

test("reviewed nutrition families preserve exact family, size, and formula boundaries", async () => {
  const cases = [
    ["CarbMax cannot collapse into MealMAX", nutritionReviewedParentVariantRow("Strom Sports CarbMax 1.5kg", { product_name: "Strom Sports MealMAX 1.5kg" }), /does not allow this canonical family/],
    ["MealMAX exact size", nutritionReviewedParentVariantRow("Strom Sports MealMAX 2.5kg", { size: "1.5kg", external_options: JSON.stringify({ Flavour: "Chocolate", Size: "1.5kg" }) }), /exact size mismatch|conflicting variant evidence/],
    ["PerforMAX exact size", nutritionReviewedParentVariantRow("Strom Sports PerforMAX 900g", { size: "1.5kg", external_options: JSON.stringify({ Flavour: "Cherry", Size: "1.5kg" }) }), /exact size mismatch|conflicting variant evidence/],
    ["Plant Protein stays separate from whey", nutritionReviewedParentVariantRow("PER4M Plant Protein 2kg", { product_name: "PER4M Whey Protein 2kg" }), /does not allow this canonical family/],
    ["Hydration stays separate from EAA", nutritionReviewedParentVariantRow("Efectiv Hydration Electrolytes 330g", { product_name: "Efectiv EAA 330g" }), /does not allow this canonical family/],
    ["missing flavour", nutritionReviewedParentVariantRow("Strom Sports VelosiWhey 1.2kg", { flavour: "", external_options: JSON.stringify({ Size: "1.2kg" }) }), /requires explicit flavour/],
    ["OOS", nutritionReviewedParentVariantRow("Time 4 Pre Workout Professional 300g", { in_stock: "false" }), /requires in-stock for-sale source row/],
    ["bundle", nutritionReviewedParentVariantRow("Conteh Sports The Pump 414g", { product_name: "Conteh Sports The Pump 414g Plus Free Shaker" }), /does not allow this canonical family|bundle/],
  ];
  for (const [name, row, pattern] of cases) {
    const supabase = createMockSupabase(reviewedSeed());
    setSupabaseForTests(supabase);
    const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
    assert.equal(result.report.approvedRows.length, 0, name);
    assert.equal(result.report.blockedRows.length, 1, name);
    assert.match(result.report.blockedRows[0].block_reason || result.report.blockedRows[0].reason, pattern, name);
    assert.equal(supabase.writes.length, 0, name);
  }
});

test("SARM and peptide catalogue identities are permanently excluded without blocking protein peptides", async () => {
  for (const product_name of [
    "Optimised Research Labs AN-VAR Oxandro 60 Capsules",
    "Research Ostarine MK-2866 60 Capsules",
    "BPC-157 Peptide 10mg",
    "MetaHuman Elite Cortagen 500mcg",
    "MetaHuman Elite Selank 350mcg",
    "MetaHuman Elite Semax 350mcg",
    "Soma GHK-Cu 30 Capsules",
    "Soma BPC KPV PEA 30 Capsules",
  ]) {
    assert.deepEqual(getSafeCreateExclusionReasons({ product_name, category: "Health Supplements", product_format: "capsule", size: "60 capsules" }), ["prohibited catalogue type: SARM or peptide"]);
  }
  assert.doesNotMatch(
    (getSafeCreateExclusionReasons({ product_name: "CNP Peptide Whey Protein Blend 2.27kg", category: "Whey Protein", product_format: "powder", size: "2.27kg" }) || []).join(" "),
    /prohibited catalogue type/i
  );
  const row = nutritionReviewedParentVariantRow("Strom Sports VelosiWhey 1.2kg", { product_name: "Research RAD-140 1.2kg" });
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.match(result.report.blockedRows[0].reason, /prohibited catalogue type/);
});

test("reviewed whey flavour names may contain cream without allowing topical cream products", () => {
  const reviewedFlavour = nutritionReviewedParentVariantRow("Strom Sports VelosiWhey 1.2kg", {
    external_name: "Strom Sports VelosiWhey 1.2kg - Custard Cream",
    flavour: "Custard Cream",
    variant_name: "Custard Cream / 1.2kg",
  });

  assert.deepEqual(getSafeCreateExclusionReasons(reviewedFlavour), []);
  assert.deepEqual(
    getSafeCreateExclusionReasons({
      product_name: "Generic Skin Cream 120g",
      category: "Health Supplements",
      product_format: "powder",
      size: "120g",
    }),
    ["excluded product type"],
  );
});

test("reviewed Strom health-support families preserve exact named formula boundaries", async () => {
  const names = [
    "Strom Sports FocusMax 36 Servings",
    "Strom Sports GlutathioneMAX 200g",
    "Strom Sports SystolMAX 495g",
    "Strom Sports DigestMax 480g",
    "Strom MSM (Methylsulfonylmethane) 83 Servings",
  ];
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const result = await runImportRows(names.map(nutritionReviewedParentVariantRow), { mode: "feed", safeCreate: true, dryRun: true });
  assert.equal(result.report.approvedRows.length, names.length);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, names.length);
  assert.equal(result.report.productVariantsToCreate.length, names.length);
  assert.ok(result.report.productVariantsToCreate.every((row) => row.values.display_name !== "Default"));
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Strom health-support products cannot cross formula, size, format, or scope", async () => {
  const cases = [
    ["DigestMax into FocusMax", nutritionReviewedParentVariantRow("Strom Sports DigestMax 480g", { product_name: "Strom Sports FocusMax 480g" }), /does not allow this canonical family/],
    ["GlutathioneMAX into LipidMax", nutritionReviewedParentVariantRow("Strom Sports GlutathioneMAX 200g", { product_name: "Strom Sports LipidMax 200g" }), /does not allow this canonical family/],
    ["wrong size", nutritionReviewedParentVariantRow("Strom Sports SystolMAX 495g", { size: "400g", external_options: JSON.stringify({ Flavour: "Blueberry Lemonade", Size: "400g" }) }), /exact size mismatch|conflicting variant evidence/],
    ["wrong format", nutritionReviewedParentVariantRow("Strom Sports GlutathioneMAX 200g", { product_format: "capsule" }), /product format mismatch|conflicting variant evidence/],
    ["unreviewed Strom", nutritionReviewedParentVariantRow("Strom Sports DigestMax 480g", { product_name: "Strom Sports UnknownMAX 480g" }), /does not allow this canonical family/],
    ["missing flavour", nutritionReviewedParentVariantRow("Strom Sports FocusMax 36 Servings", { flavour: "", external_options: JSON.stringify({ Size: "36 servings" }) }), /requires explicit flavour|requires exact Shopify flavour option/],
    ["OOS", nutritionReviewedParentVariantRow("Strom MSM (Methylsulfonylmethane) 83 Servings", { in_stock: "false" }), /requires in-stock for-sale source row/],
    ["bundle", nutritionReviewedParentVariantRow("Strom Sports DigestMax 480g", { product_name: "Strom Sports DigestMax 480g Plus Free Shaker" }), /does not allow this canonical family|bundle/],
  ];
  for (const [name, row, pattern] of cases) {
    const supabase = createMockSupabase(reviewedSeed());
    setSupabaseForTests(supabase);
    const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });
    assert.equal(result.report.approvedRows.length, 0, name);
    assert.equal(result.report.blockedRows.length, 1, name);
    assert.match(result.report.blockedRows[0].block_reason || result.report.blockedRows[0].reason, pattern, name);
    assert.equal(supabase.writes.length, 0, name);
  }
});

test("reviewed Jon's parent explicit-variant policy keeps hard blockers closed", async () => {
  const cases = [
    ["missing Shopify variant ID", { external_variant_id: "", external_url: "https://jonssupplements.co.uk/products/cnp?variant=" }, /missing external_variant_id|requires Shopify product and variant IDs/],
    ["missing exact size", { size: "", variant_name: "Cereal Milk", external_options: JSON.stringify({ Flavour: "Cereal Milk" }) }, /exact size mismatch|explicit size evidence/],
    ["missing flavour", { flavour: "", variant_name: "2000g", external_options: JSON.stringify({ Size: "2kg" }) }, /requires explicit flavour/],
    ["inactive canonical parent collision", {}, /inactive|merged|collision|possible duplicate/],
    ["SKU conflict", { external_variant_id: "50602336354642", external_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336354642" }, /SKU conflict/],
    ["GTIN conflict", { external_gtin: "1234567890123" }, /GTIN conflict/],
    ["brand mismatch", { brand: "Wrong" }, /brand mismatch/],
    ["family mismatch", { product_name: "CNP Full Tilt Pre Workout 435g", slug: "cnp-full-tilt-pre-workout-435g" }, /does not allow this canonical family/],
    ["bundle/free", { product_name: "CNP Premium Whey 2kg Plus Free Shaker" }, /does not allow this canonical family|bundle/],
    ["unsupported category", { category: "Accessories" }, /category mismatch/],
    ["mixed format", { product_format: "capsule" }, /product format mismatch|conflicting variant evidence/],
    ["unreviewed family", { product_name: "Trained By JP ISO PRO 2kg", slug: "trained-by-jp-iso-pro-2kg", brand: "Trained By JP" }, /does not allow this canonical family/],
  ];

  for (const [name, overrides, pattern] of cases) {
    const seed = reviewedSeed();
    if (name === "inactive canonical parent collision") {
      seed.products = [{
        id: "p-existing",
        name: "CNP Premium Whey 2kg",
        slug: "cnp-premium-whey-2kg",
        brand: "CNP",
        category: "Whey Protein",
        gtin: null,
        is_active: false,
        merged_into_product_id: null,
        product_format: "powder",
      }];
      seed.product_variants = [{
        id: "pv-existing",
        product_id: "p-existing",
        variant_key: "default",
        display_name: "Default",
        is_active: true,
        is_default: true,
      }];
    }
    if (name === "SKU conflict") {
      seed.retailer_products = [{
        id: "rp-existing",
        retailer_id: "10",
        product_id: "p-other",
        product_variant_id: "pv-other",
        external_sku: "CNP09007",
        external_variant_id: "different",
      }];
    }
    if (name === "GTIN conflict") {
      seed.retailer_products = [{
        id: "rp-existing",
        retailer_id: "99",
        product_id: "p-other",
        product_variant_id: "pv-other",
        external_gtin: "1234567890123",
        external_variant_id: "different",
      }];
    }
    const supabase = createMockSupabase(seed);
    setSupabaseForTests(supabase);
    try {
      const result = await runImportRows([baseReviewedParentVariantRow(overrides)], {
        mode: "feed",
        safeCreate: true,
        dryRun: true,
      });
      assert.equal(result.report.approvedRows.length, 0, name);
      assert.match(result.report.blockedRows[0].block_reason || result.report.blockedRows[0].reason || (result.report.blockedRows[0].reasons || []).join("; "), pattern, name);
      assert.equal(supabase.writes.length, 0, name);
    } catch (error) {
      assert.match(error?.message || String(error), pattern, name);
      assert.equal(supabase.writes.length, 0, name);
    }
  }
});

test("reviewed Jon's parent explicit-variant batch blocks duplicate planned flavour", async () => {
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const rows = [
    baseReviewedParentVariantRow(),
    baseReviewedParentVariantRow({
      external_variant_id: "50602336354642",
      external_sku: "CNP09001",
      external_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336354642",
      affiliate_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336354642",
    }),
  ];
  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.collisionGroups.length, 1);
  assert.match(result.report.blockedRows[0].block_reason, /multiple unresolved feed variants/);
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's parent explicit-variant batch blocks duplicate Shopify variant ID", async () => {
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);
  const rows = [
    baseReviewedParentVariantRow(),
    baseReviewedParentVariantRow({
      external_sku: "CNP-DIFFERENT",
      flavour: "Banana",
      variant_name: "Banana / 2000g",
      external_options: JSON.stringify({ Flavour: "Banana" }),
    }),
  ];
  const result = await runImportRows(rows, { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.invalidRows.length, 2);
  assert.match(result.report.blockedRows[0].block_reason, /duplicate variant identity/);
  assert.equal(supabase.writes.length, 0);
});

test("reviewed Jon's parent explicit-variant apply is idempotent through exact parent reuse", async () => {
  const supabase = createMockSupabase(reviewedSeed());
  setSupabaseForTests(supabase);

  const rows = [
    baseReviewedParentVariantRow(),
    baseReviewedParentVariantRow({
      external_variant_id: "50602336256338",
      external_sku: "CNP09004",
      external_options: JSON.stringify({ Flavour: "Banana" }),
      variant_name: "Banana / 2000g",
      flavour: "Banana",
      external_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336256338",
      affiliate_url: "https://jonssupplements.co.uk/products/cnp-professional-premium-whey-protein-2kg?variant=50602336256338",
    }),
  ];
  const result = await runImportRows(rows, { mode: "feed", safeCreate: true });

  assert.equal(result.successful, 2);
  assert.equal(result.failed, 0);
  assert.equal(supabase.tables.products.length, 1);
  assert.equal(supabase.tables.product_variants.length, 2);
  assert.equal(supabase.tables.retailer_products.length, 2);
  assert.equal(supabase.tables.offers.length, 2);
  assert.equal(supabase.tables.price_history.length, 2);
  assert.equal(
    supabase.tables.product_variants.some((variant) => variant.display_name === "Default"),
    false
  );
});

test("canonical signature triggers full required-header validation", async () => {
  const row = baseCanonicalFeedRow();
  delete row.affiliate_url;

  await assert.rejects(
    () => runImportRows([row], { mode: "feed", dryRun: true }),
    /missing required column\(s\): affiliate_url/
  );
});

test("variant_name alone does not activate canonical normalization", () => {
  const rows = [baseFeedRow({ variant_name: "Chocolate" })];

  assert.strictEqual(normalizeCanonicalRetailerFeedRows(rows), rows);
});

test("size_unit alone does not activate canonical normalization", () => {
  const rows = [baseFeedRow({ size_unit: "g" })];

  assert.strictEqual(normalizeCanonicalRetailerFeedRows(rows), rows);
});

test("external IDs without shipping_known do not activate canonical normalization", () => {
  const rows = [
    baseFeedRow({ external_product_id: "prod_100", external_variant_id: "var_100" }),
  ];

  assert.strictEqual(normalizeCanonicalRetailerFeedRows(rows), rows);
});

test("canonical retailer feed rejects forbidden product verification columns", async () => {
  await assert.rejects(
    () =>
      runImportRows(
        [baseCanonicalFeedRow({ serving_count_verified: "50" })],
        { mode: "feed", dryRun: true }
      ),
    /forbidden column\(s\): serving_count_verified/
  );
});

test("canonical shipping validation distinguishes unknown, free, and paid shipping", () => {
  const unknown = normalizeCanonicalRetailerFeedRows([
    baseCanonicalFeedRow({ shipping_known: "false", shipping_cost: "" }),
  ])[0];
  const free = normalizeCanonicalRetailerFeedRows([
    baseCanonicalFeedRow({ shipping_known: "true", shipping_cost: "0" }),
  ])[0];
  const paid = normalizeCanonicalRetailerFeedRows([
    baseCanonicalFeedRow({ shipping_known: "true", shipping_cost: "2.99" }),
  ])[0];

  assert.equal(unknown.shipping_cost, null);
  assert.equal(free.shipping_cost, 0);
  assert.equal(paid.shipping_cost, 2.99);
  assert.throws(
    () =>
      normalizeCanonicalRetailerFeedRows([
        baseCanonicalFeedRow({ shipping_known: "false", shipping_cost: "2.99" }),
      ]),
    /shipping_cost must be blank when shipping_known is false/
  );
  assert.throws(
    () =>
      normalizeCanonicalRetailerFeedRows([
        baseCanonicalFeedRow({ shipping_known: "true", shipping_cost: "" }),
      ]),
    /shipping_cost is required when shipping_known is true/
  );
});

test("canonical variant fields map to evidence understood by variant guards", () => {
  const originalRow = baseCanonicalFeedRow({
    variant_name: "Unflavoured / 500g",
    size: "500",
    size_unit: "g",
    pack_count: "2",
  });
  const [row] = normalizeCanonicalRetailerFeedRows([originalRow]);
  const identity = parseVariantIdentity(row);

  assert.notStrictEqual(row, originalRow);
  assert.equal(originalRow.size, "500");
  assert.equal(Object.prototype.hasOwnProperty.call(originalRow, "variant"), false);
  assert.equal(row.size, "500 g");
  assert.match(row.variant, /Unflavoured \/ 500g/);
  assert.equal(identity.size.value, "500");
  assert.equal(identity.size.unit, "g");
  assert.equal(identity.flavour, "unflavoured");
  assert.equal(identity.packCount, 2);
});

test("Predators Gear reviewed new-product package plans exactly three products and five offer rows", async () => {
  const rows = predatorsReviewedNewProductRows();
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{
      id: "13",
      name: "Predators Gear",
      slug: "predators-gear",
      website: "https://predatorsgear.co.uk/",
      is_active: true,
    }],
  }));
  setSupabaseForTests(supabase);

  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SHA,
  });

  assert.equal(result.report.approvedRows.length, 5);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 3);
  assert.equal(result.report.productVariantsToCreate.length, 3);
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product.action),
    [
      "create_or_reuse_reviewed",
      "create_or_reuse_reviewed",
      "create_or_reuse_reviewed",
      "create",
      "create",
    ]
  );
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product_variant.action),
    [
      "create_reviewed_variant",
      "create_reviewed_variant",
      "create_reviewed_variant",
      "create_default",
      "create_default",
    ]
  );
  assert.ok(
    result.report.approvedRows.every(
      (item) => Number(item.importPlan.offer.values.shipping_cost) === 0
    )
  );
  assert.ok(
    result.report.approvedRows.every(
      (item) => item.importPlan.retailer.action === "existing" &&
        String(item.importPlan.retailer.id) === "13"
    )
  );
  assert.ok(
    result.report.approvedRows.slice(0, 3).every(
      (item) => item.row.product_name === "DY Nutrition The Creatine Complex 316g" &&
        !item.row.product_id &&
        !item.row.product_variant_id
    )
  );
  assert.equal(supabase.writes.length, 0);
});

test("generic reviewed catalogue profile supplies format and source identity without retailer-specific code", () => {
  const originalRow = baseCanonicalFeedRow({
    retailer_name: "Example Shop",
    external_product_id: "p-7",
    external_variant_id: "v-short",
    product_name: "Example Liquid",
    brand: "Example",
    category: "Amino Acids",
    product_format: "liquid",
    variant_name: "Berry",
    flavour: "Berry",
    size: "500",
    size_unit: "ml",
    pack_count: "1",
    external_url: "https://shop.example/product/p-7",
    affiliate_url: "https://shop.example/product/p-7",
  });
  const reviewed = {
    review_row: 1, external_product_id: "p-7", external_variant_id: "v-short",
    action: "create_product_with_variant", brand: "Example", category: "Amino Acids",
    flavour: "Berry", size_value: "500", size_unit: "ml", pack_count: "1",
    product_format: "liquid", source_url: "https://shop.example/product/p-7",
  };
  const [row] = normalizeCanonicalRetailerFeedRows([originalRow], {
    safeCreate: true,
    reviewedCatalogueProfile: {
      manifest: { retailer: { slug: "example-shop" } },
      profile: { row_count: 1, rows: [reviewed] },
    },
  });
  assert.deepEqual(row.__reviewed_catalogue_identity, {
    contract: "reviewed-catalogue-package-v1", retailer_slug: "example-shop",
    review_row: 1, action: "create_reviewed_product_variant",
    external_product_id: "p-7", external_variant_id: "v-short", flavour: "Berry",
    product_id: undefined, product_variant_id: undefined,
    product_name: undefined, variant_name: undefined,
    size_value: "500", size_unit: "ml", pack_count: "1", product_format: "liquid",
    unit_count: null, unit_type: null,
    source_url: "https://shop.example/product/p-7", brand: "Example", category: "Amino Acids",
  });
  const evidence = collectCanonicalVariantEvidence(row);
  assert.equal(evidence.productFormat, "liquid");
  assert.equal(evidence.size.value, "500");
  assert.equal(evidence.size.unit, "ml");
});

test("generic reviewed catalogue plans explicit-size and simple default new products", async () => {
  const explicit = baseCanonicalFeedRow({
    retailer_name: "Example Shop", retailer_website: "https://shop.example/",
    external_product_id: "p-7", external_variant_id: "v-7", external_sku: "EX-7", external_gtin: "",
    external_options: JSON.stringify({ Flavour: "Berry", Size: "10 x 50ml" }),
    product_name: "Example Liquid Aminos 10 x 50ml", variant_name: "Berry", brand: "Example", category: "Amino Acids",
    product_format: "liquid", flavour: "Berry", size: "50", size_unit: "ml", pack_count: "10", slug: "example-liquid-aminos-10-x-50ml",
    external_url: "https://shop.example/product/p-7?attribute_flavour=Berry", affiliate_url: "https://shop.example/product/p-7?attribute_flavour=Berry",
  });
  const simple = baseCanonicalFeedRow({
    retailer_name: "Example Shop", retailer_website: "https://shop.example/",
    external_product_id: "c-60", external_variant_id: "c-60", external_sku: "EX-60", external_gtin: "",
    external_options: JSON.stringify({ Size: "60 Capsules" }),
    product_name: "Example Vitamin C 60 Capsules", variant_name: "", brand: "Example", category: "Vitamins",
    product_format: "capsule", flavour: "", size: "", size_unit: "", slug: "example-vitamin-c-60-capsules",
    external_url: "https://shop.example/product/c-60", affiliate_url: "https://shop.example/product/c-60",
  });
  const reviewedRows = [
    {
      review_row: 1, external_product_id: "p-7", external_variant_id: "v-7", action: "create_product_with_variant",
      product_id: null, product_variant_id: null, product_name: explicit.product_name, variant_name: "Berry", brand: "Example", category: "Amino Acids",
      flavour: "Berry", size_value: "50", size_unit: "ml", pack_count: "10", product_format: "liquid", source_url: explicit.external_url,
    },
    {
      review_row: 2, external_product_id: "c-60", external_variant_id: "c-60", action: "create_product_with_default_variant",
      product_id: null, product_variant_id: null, product_name: simple.product_name, variant_name: "", brand: "Example", category: "Vitamins",
      flavour: null, size_value: null, size_unit: null, pack_count: "1", product_format: "capsule", source_url: simple.external_url,
    },
  ];
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "14", name: "Example Shop", slug: "example-shop", website: "https://shop.example/", is_active: true }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([explicit, simple], {
    mode: "feed", safeCreate: true, dryRun: true,
    reviewedCatalogueProfile: { manifest: { retailer: { slug: "example-shop" } }, profile: { row_count: 2, rows: reviewedRows } },
  });
  assert.deepEqual(result.report.blockedRows, []);
  assert.equal(result.report.approvedRows.length, 2);
  assert.deepEqual(result.report.approvedRows.map((item) => item.importPlan.product.action), ["create_or_reuse_reviewed", "create"]);
  assert.deepEqual(result.report.approvedRows.map((item) => item.importPlan.product_variant.action), ["create_reviewed_variant", "create_default"]);
  assert.deepEqual(result.report.approvedRows[1].importPlan.product_variant.evidence.external_options, {});
  assert.deepEqual(result.report.approvedRows[1].importPlan.retailer_product.values.external_options, {});
  assert.equal(supabase.writes.length, 0);
});

test("generic reviewed catalogue plans an owner-reviewed count product without inventing a weight or serving size", async () => {
  const row = baseCanonicalFeedRow({
    retailer_name: "Example Shop", retailer_website: "https://shop.example/",
    external_product_id: "gummy-parent", external_variant_id: "gummy-peach", external_sku: "GUM-60", external_gtin: "",
    external_options: JSON.stringify({ Flavour: "Peach", Size: "60 Gummies" }),
    product_name: "Example Creatine Gummies", variant_name: "Peach / 60 gummies", brand: "Example", category: "Creatine",
    product_format: "gummy", flavour: "Peach", size: "", size_unit: "", pack_count: "1", slug: "example-creatine-gummies",
    external_url: "https://shop.example/product/gummies?attribute_flavour=Peach", affiliate_url: "https://shop.example/product/gummies?attribute_flavour=Peach",
  });
  const reviewed = {
    review_row: 1, external_product_id: "gummy-parent", external_variant_id: "gummy-peach", action: "create_product_with_variant",
    product_id: null, product_variant_id: null, product_name: row.product_name, variant_name: row.variant_name,
    brand: "Example", category: "Creatine", flavour: "Peach", size_value: null, size_unit: null,
    pack_count: "1", product_format: "gummy", unit_count: 60, unit_type: "gummies", source_url: row.external_url,
  };
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "14", name: "Example Shop", slug: "example-shop", website: "https://shop.example/", is_active: true }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([row], {
    mode: "feed", safeCreate: true, dryRun: true,
    reviewedCatalogueProfile: { manifest: { retailer: { slug: "example-shop" } }, profile: { row_count: 1, rows: [reviewed] } },
  });
  assert.deepEqual(result.report.blockedRows, []);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product.action, "create_or_reuse_reviewed");
  assert.equal(plan.product.values.unit_count, "60");
  assert.equal(plan.product.values.unit_type, "gummies");
  assert.equal(plan.product_variant.action, "create_reviewed_variant");
  assert.equal(plan.product_variant.values.size_value, null);
  assert.equal(plan.product_variant.values.size_unit, null);
  assert.equal(plan.product_variant.values.variant_key, "peach-60-gummies");
  assert.equal(plan.product_variant.evidence.unit_count, "60");
  assert.equal(plan.product_variant.evidence.unit_type, "gummies");
  assert.equal(supabase.writes.length, 0);
});

test("generic reviewed catalogue permits an exact count sibling whose WooCommerce URL uses a size option", async () => {
  const url = "https://shop.example/product/turkesterone/?attribute_size=90%20Caps";
  const row = baseCanonicalFeedRow({
    retailer_name: "Example Shop", retailer_website: "https://shop.example/",
    external_product_id: "7971", external_variant_id: "7973", external_sku: "CHA071", external_gtin: "",
    external_options: JSON.stringify({ Size: "90 Caps" }), product_name: "Example Turkesterone 500mg",
    variant_name: "Unflavoured / 90 Capsules", brand: "Example", category: "Testosterone Boosters",
    product_format: "capsule", flavour: "Unflavoured", size: "", size_unit: "", pack_count: "1",
    slug: "example-turkesterone-500mg", external_url: url, affiliate_url: url, product_id: "1363", product_variant_id: "",
  });
  const reviewed = {
    review_row: 1, external_product_id: "7971", external_variant_id: "7973", action: "create_variant_on_existing_product",
    product_id: 1363, product_variant_id: null, product_name: row.product_name, variant_name: row.variant_name,
    brand: "Example", category: "Testosterone Boosters", flavour: "Unflavoured", size_value: null, size_unit: null,
    pack_count: "1", product_format: "capsule", unit_count: 90, unit_type: "capsules", source_url: url,
  };
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "14", name: "Example Shop", slug: "example-shop", website: "https://shop.example/", is_active: true }],
    products: [{ id: "1363", name: row.product_name, slug: row.slug, brand: "Example", category: "Testosterone Boosters", product_format: "capsule", is_active: true, merged_into_product_id: null }],
    product_variants: [{ id: "3968", product_id: "1363", variant_key: "unflavoured-60-capsules", display_name: "Unflavoured / 60 Capsules", flavour_code: "unflavoured", flavour_label: "Unflavoured", size_value: null, size_unit: null, pack_count: 1, product_format: "capsule", is_active: true, is_default: false }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([row], {
    mode: "feed", safeCreate: true, dryRun: true,
    reviewedCatalogueProfile: { manifest: { retailer: { slug: "example-shop" } }, profile: { row_count: 1, rows: [reviewed] } },
  });
  assert.deepEqual(result.report.blockedRows, []);
  assert.equal(result.report.approvedRows[0].importPlan.product.action, "existing");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.action, "create_variant");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.evidence.unit_count, "90");
  assert.equal(supabase.writes.length, 0);
});

function countedV2Fixture({ count = 180, format = "capsule", existing = true,
  name = "Example Gentle Iron 20mg Vegetable 180 Capsules", parentName = "Gentle Iron 20 mg 90 Vege Capsules",
  retailerName = "Registered & Nutrition", retailerSlug = "registered-nutrition" } = {}) {
  const unit = format === "tablet" ? "tablets" : "capsules";
  const row = baseCanonicalFeedRow({ retailer_name: retailerName, retailer_website: "https://example.test",
    product_name: name, brand: "Example", category: "Health Supplements", slug: "example-counted-product",
    external_product_id: "111001", external_variant_id: "111001", external_sku: "COUNT-" + count,
    external_gtin: "4006381333931", external_options: JSON.stringify({ Size: `${count} ${unit}` }),
    product_id: existing ? "396" : "", product_variant_id: "", variant_name: `Unflavoured / ${count} ${unit}`,
    flavour: "Unflavoured", size: "", size_unit: "", product_format: format, shipping_known: "true", shipping_cost: "3.49" });
  const profile = reviewedV2Profile("PRODUCTION");
  profile.manifest.retailer = { id: 16, name: retailerName, slug: retailerSlug, website: row.retailer_website };
  Object.assign(profile.profile.rows[0], { external_product_id: row.external_product_id, external_variant_id: row.external_variant_id,
    product_name: row.product_name, brand: row.brand, category: row.category, variant_name: row.variant_name,
    action: existing ? "create_variant_on_existing_product" : "create_product_with_variant", product_id: existing ? 396 : null,
    flavour: "Unflavoured", size_value: null, size_unit: null, unit_count: count, unit_type: unit,
    product_format: format, external_url: row.external_url, affiliate_url: row.affiliate_url });
  const product = { id: 396, name: parentName, brand: "Example", slug: row.slug, category: row.category,
    product_format: null, gtin: null, is_active: true, merged_into_product_id: null };
  const seed = reviewedSeed({ retailers: [profile.manifest.retailer,
    { id: 17, name: "Decoy", slug: "registered-and-nutrition", website: "https://decoy.test" }],
    products: existing ? [product] : [], product_variants: existing
      ? [{ id: 372, product_id: 396, variant_key: "default", display_name: "Default", is_active: true, is_default: true }] : [] });
  return { row, profile, seed, product };
}

async function runCountedV2(fixture) {
  const client = createMockSupabase(fixture.seed);
  setSupabaseForTests(client);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", safeCreate: true, dryRun: true,
    reviewedCatalogueProfile: fixture.profile });
  assert.equal(client.writes.length, 0);
  return result;
}

test("reviewed new-parent and existing-parent count plans reuse the registered retailer slug generically", async () => {
  for (const [retailerName, retailerSlug] of [["Registered & Nutrition", "registered-nutrition"],
    ["Other Retailer Display Name", "stable-retailer-key"]]) {
    for (const existing of [true, false]) {
      const fixture = countedV2Fixture({ existing, retailerName, retailerSlug });
      const result = await runCountedV2(fixture);
      assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
      const plan = result.report.approvedRows[0].importPlan;
      assert.equal(String(plan.retailer.id), "16");
      assert.equal(plan.expected_state.retailer.slug, retailerSlug);
      assert.equal(plan.product_variant.action, existing ? "create_variant" : "create_reviewed_variant");
      fixture.seed.retailers = [fixture.seed.retailers[1]];
      const missing = await runCountedV2(fixture);
      assert.equal(missing.planned, 0);
      assert.match(missing.blockedRows[0].block_reason, /reviewed catalogue retailer not found/);
    }
  }
});

test("reviewed V2 NEW plans never silently reuse a parent found by slug", async () => {
  for (const change of [
    {}, { name: "Example Biotin 5000mcg Capsules" }, { brand: "Another Brand" },
    { name: "Example Magnesium Oxide Tablets" }, { name: "Example Magnesium Citrate 200mg Tablets" },
    { product_format: "tablet" }, { is_active: false }, { merged_into_product_id: 99 },
  ]) {
    const fixture = countedV2Fixture({ existing: false });
    fixture.seed.products = [{ ...fixture.product, name: fixture.row.product_name, ...change }];
    const result = await runCountedV2(fixture);
    assert.equal(result.planned, 0, JSON.stringify(change));
    assert.match(result.blockedRows[0].block_reason, /identity collision|inactive or merged/);
  }
});

test("reviewed V2 explicit existing-parent plans keep the count variant path", async () => {
  const fixture = countedV2Fixture({ count: 120, format: "tablet",
    name: "Example Magnesium Citrate 120 Tablets", parentName: "Example Magnesium Citrate Tablets" });
  const result = await runCountedV2(fixture);
  assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product.action, "existing");
  assert.equal(plan.product.id, "396");
  assert.equal(plan.product_variant.action, "create_variant");
  assert.equal(plan.product_variant.evidence.unit_count, "120");
});

test("reviewed V2 default tablet and capsule plans seal the exact count on the product", async () => {
  const { validatePlan } = require("./lib/reviewed-catalogue-package");
  for (const [format, count] of [["tablet", 120], ["capsule", 200]]) {
    const unit = format + "s";
    const fixture = countedV2Fixture({ format, count, existing: false, name: `Example ${count} ${unit}` });
    Object.assign(fixture.row, {
      variant_name: "Default", flavour: "", pack_count: "1",
      external_options: JSON.stringify({ Title: "Default Title" }),
    });
    const reviewed = fixture.profile.profile.rows[0];
    Object.assign(reviewed, {
      action: "create_product_with_default_variant", variant_name: "Default", flavour: null, pack_count: 1,
      external_sku: fixture.row.external_sku, external_gtin: fixture.row.external_gtin,
      price: Number(fixture.row.price), in_stock: true,
    });
    const result = await runCountedV2(fixture);
    assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
    const plan = result.report.approvedRows[0].importPlan;
    assert.equal(plan.product_variant.action, "create_default");
    assert.equal(plan.product.values.unit_count, String(count));
    assert.equal(plan.product.values.unit_type, unit);
    assert.deepEqual(Object.keys(plan.product_variant.evidence).sort(), [
      "approved_mapping_id", "external_options", "flavour", "pack_count", "product_format", "size_unit", "size_value",
    ]);

    const retailer = { ...fixture.profile.manifest.retailer, shipping_cost: Number(fixture.row.shipping_cost) };
    const assertPlan = candidate => {
      const fingerprint = planFingerprint(candidate);
      const source = candidate.meta.source_row_fingerprint;
      return validatePlan({ resolved_plan: candidate, plan_fingerprint: fingerprint, source_row_fingerprint: source },
        { ...reviewed, plan_fingerprint: fingerprint, source_row_fingerprint: source }, retailer, fixture.profile.manifest.kind);
    };
    assert.doesNotThrow(() => assertPlan(plan));
    const wrongCount = structuredClone(plan);
    wrongCount.product.values.unit_count = String(count + 1);
    assert.throws(() => assertPlan(wrongCount), /Reviewed product count identity mismatch/);
    const legacy = structuredClone(plan);
    Object.assign(legacy.product_variant.evidence, { unit_count: String(count), unit_type: unit });
    assert.doesNotThrow(() => assertPlan(legacy));
    legacy.product_variant.evidence.unit_type = "servings";
    assert.throws(() => assertPlan(legacy), /Reviewed variant count evidence mismatch/);
  }
});

test("reviewed count variants preserve exact unit identity and reject strength, family, format and duplicate drift", async () => {
  for (const options of [undefined, { count: 120, format: "tablet", name: "Example Magnesium Citrate 120 Tablets",
    parentName: "Example Magnesium Citrate 60 Tablets" }]) {
    const fixture = countedV2Fixture(options);
    const result = await runCountedV2(fixture);
    assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
    const plan = result.report.approvedRows[0].importPlan;
    assert.equal(plan.product_variant.values.size_value, null);
    assert.equal(plan.product_variant.values.size_unit, null);
    assert.equal(plan.product_variant.evidence.unit_count, String(fixture.profile.profile.rows[0].unit_count));
    assert.equal(plan.product_variant.values.pack_count, "1");
    assert.equal(plan.expected_state.product_variant, null);
    for (const change of [
      f => { f.row.product_name = f.row.product_name.replace(/20mg|Citrate/, "Different Formula"); },
      f => { f.row.product_name = f.row.product_name.replace(/20mg|Citrate/, "25mg Different Formula"); },
      f => { f.row.product_name = f.row.product_name.replace(/180|120/, "999"); },
      f => { f.row.product_format = f.row.product_format === "tablet" ? "capsule" : "tablet"; },
      f => { f.seed.product_variants.push({ id: 900, product_id: 396, ...plan.product_variant.values, is_default: false, is_active: true }); },
      f => { f.seed.retailer_products.push({ id: 901, retailer_id: 16, product_id: 396, product_variant_id: 372,
        external_variant_id: f.row.external_variant_id, external_product_id: f.row.external_product_id,
        external_sku: f.row.external_sku, external_gtin: "5901234123457", external_url: f.row.external_url }); },
    ]) {
      const altered = structuredClone(fixture); change(altered);
      const blocked = await runCountedV2(altered);
      assert.equal(blocked.planned, 0, JSON.stringify(altered.row));
    }
  }
});

test("reviewed count sibling preparation uses an actual fresh parent and leaves the first count intact", async () => {
  const first = countedV2Fixture({ count: 60, format: "tablet", existing: false, name: "Example Magnesium Citrate Tablets" });
  const anchor = await runCountedV2(first);
  assert.equal(anchor.planned, 1, JSON.stringify(anchor.blockedRows));
  const firstPlan = anchor.report.approvedRows[0].importPlan;
  assert.equal(firstPlan.product.values.unit_count, "60");
  const sibling = countedV2Fixture({ count: 120, format: "tablet", name: "Example Magnesium Citrate 120 Tablets",
    parentName: first.row.product_name });
  sibling.seed.products = [{ ...sibling.product, ...firstPlan.product.values, id: 396 }];
  sibling.seed.product_variants = [{ id: 800, product_id: 396, ...firstPlan.product_variant.values, is_active: true, is_default: false }];
  const second = await runCountedV2(sibling);
  assert.equal(second.planned, 1, JSON.stringify(second.blockedRows));
  const secondPlan = second.report.approvedRows[0].importPlan;
  assert.equal(secondPlan.product.action, "existing");
  assert.equal(secondPlan.product.values, undefined);
  assert.equal(sibling.seed.products[0].unit_count, "60");
  assert.equal(secondPlan.expected_state.product.name, first.row.product_name);
  assert.equal(secondPlan.product_variant.evidence.unit_count, "120");
  assert.notEqual(firstPlan.meta.plan_fingerprint, secondPlan.meta.plan_fingerprint);
});

test("generic reviewed catalogue accepts an explicitly reviewed unflavoured variant with or without a source flavour option", async () => {
  const row = baseCanonicalFeedRow({
    retailer_name: "Example Shop", retailer_website: "https://shop.example/",
    external_product_id: "creatine-parent", external_variant_id: "creatine-1kg",
    external_sku: "CRE-1KG", external_gtin: "", external_options: JSON.stringify({ Size: "1kg" }),
    product_name: "Example Creatine Monohydrate Unflavoured", variant_name: "Unflavoured",
    brand: "Example", category: "Creatine", product_format: "powder", flavour: "Unflavoured",
    size: "1000", size_unit: "g", pack_count: "1", slug: "example-creatine-monohydrate-unflavoured",
    external_url: "https://shop.example/product/creatine", affiliate_url: "https://shop.example/product/creatine",
  });
  const optionedRow = {
    ...row,
    external_product_id: "creatine-optioned-parent",
    external_variant_id: "creatine-optioned-1kg",
    external_sku: "CRE-OPT-1KG",
    external_options: JSON.stringify({ Flavour: "Unflavoured", Size: "1kg" }),
    product_name: "Example Optioned Creatine Monohydrate Unflavoured",
    slug: "example-optioned-creatine-monohydrate-unflavoured",
    external_url: "https://shop.example/product/creatine-optioned",
    affiliate_url: "https://shop.example/product/creatine-optioned",
  };
  const reviewed = {
    review_row: 1, external_product_id: "creatine-parent", external_variant_id: "creatine-1kg",
    action: "create_product_with_variant", product_id: null, product_variant_id: null,
    product_name: row.product_name, variant_name: "Unflavoured", brand: "Example", category: "Creatine",
    flavour: "Unflavoured", size_value: "1000", size_unit: "g", pack_count: "1", product_format: "powder",
    source_url: row.external_url,
  };
  const optionedReviewed = {
    ...reviewed,
    review_row: 2,
    external_product_id: optionedRow.external_product_id,
    external_variant_id: optionedRow.external_variant_id,
    product_name: optionedRow.product_name,
    source_url: optionedRow.external_url,
  };
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "14", name: "Example Shop", slug: "example-shop", website: "https://shop.example/", is_active: true }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([row, optionedRow], {
    mode: "feed", safeCreate: true, dryRun: true,
    reviewedCatalogueProfile: { manifest: { retailer: { slug: "example-shop" } }, profile: { row_count: 2, rows: [reviewed, optionedReviewed] } },
  });
  assert.deepEqual(result.report.blockedRows, []);
  assert.equal(result.report.approvedRows.length, 2);
  assert.equal(result.report.approvedRows[0].importPlan.product.action, "create_or_reuse_reviewed");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.action, "create_reviewed_variant");
  assert.equal(supabase.writes.length, 0);
});

test("generic reviewed catalogue can bind an exact existing variant across retailer naming", () => {
  const row = {
    product_name: "Retailer Advanced Product 2.01kg",
    brand: "Example",
    category: "Whey Protein",
    product_format: "powder",
    flavour: "Chocolate",
    size: "2010 g",
    pack_count: "1",
    __reviewed_catalogue_identity: {
      action: "map_existing_variant",
      product_id: 995,
      product_variant_id: 1950,
      size_value: "2010",
      size_unit: "g",
      pack_count: "1",
      product_format: "powder",
    },
  };
  const product = { id: 995, name: "Canonical Whey Advanced Protein 2010g", brand: "Example", product_format: "powder" };
  const variant = { id: 1950, is_active: true, is_default: false, flavour_label: "Chocolate", size_value: "2010", size_unit: "g", pack_count: 1, product_format: "powder" };
  assert.deepEqual(assessVariantCompatibility(row, product, variant).reasons, []);
  assert.match(assessVariantCompatibility(row, { ...product, id: 996 }, variant).reasons.join(" "), /reviewed target conflict/);
  assert.equal(collectCanonicalVariantEvidence({
    ...row,
    variant_name: "Gummy Worms / 210g",
    variant: "Gummy Worms / 210g",
    external_options: JSON.stringify({ Flavours: "Gummy Worms" }),
  }).productFormat, "powder");
});

test("feed dry-run carries a generic reviewed existing-variant binding through resolution", async () => {
  const row = baseCanonicalFeedRow({
    retailer_name: "10 Reps",
    retailer_website: "https://www.10reps.co.uk/",
    product_id: "995",
    product_variant_id: "1950",
    external_product_id: "7535",
    external_variant_id: "9876",
    external_sku: "PER047",
    external_gtin: "",
    external_options: JSON.stringify({ Flavours: "Gummy Worms" }),
    product_name: "Retailer Advanced Product 2.01kg",
    variant_name: "Gummy Worms / 2010g",
    flavour: "Gummy Worms",
    size: "2010",
    size_unit: "g",
    brand: "Example",
    category: "Whey Protein",
    product_format: "powder",
    slug: "retailer-advanced-product-2010g",
    external_url: "https://www.10reps.co.uk/product/example/?attribute_flavours=Gummy%20Worms",
    affiliate_url: "https://www.10reps.co.uk/product/example/?attribute_flavours=Gummy%20Worms",
    shipping_known: "true",
    shipping_cost: "3.99",
  });
  const reviewedRow = {
    review_row: 1,
    external_product_id: "7535",
    external_variant_id: "9876",
    action: "map_existing_variant",
    product_id: 995,
    product_variant_id: 1950,
    product_name: "Canonical Advanced Protein 2010g",
    variant_name: "Gummy Worms / 2010g",
    flavour: "Gummy Worms",
    size_value: "2010",
    size_unit: "g",
    pack_count: "1",
    product_format: "powder",
    source_url: row.external_url,
    brand: "Example",
    category: "Whey Protein",
  };
  const supabase = createMockSupabase({
    retailers: [{ id: "14", name: "10 Reps", slug: "10-reps", is_active: true }],
    products: [{ id: "995", name: "Canonical Advanced Protein 2010g", slug: row.slug, brand: "Example", category: "Whey Protein", product_format: "powder", is_active: true, merged_into_product_id: null }],
    product_variants: [{ id: "1950", product_id: "995", display_name: "Gummy Worms / 2010g", flavour_code: "gummy worms", flavour_label: "Gummy Worms", size_value: 2010, size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false }],
    retailer_products: [], offers: [], price_history: [],
  });
  setSupabaseForTests(supabase);
  const result = await runImportRows([row], {
    mode: "feed", safeCreate: true, dryRun: true,
    reviewedCatalogueProfile: {
      manifest: { retailer: { slug: "10-reps" } },
      profile: { row_count: 1, rows: [reviewedRow] },
    },
  });
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.approvedRows[0].importPlan.product.id, "995");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.id, "1950");
  assert.equal(result.report.productVariantsToCreate.length, 0);
  assert.equal(supabase.writes.length, 0);
});

test("10 Reps reviewed v8 bootstrap plans only four owner-approved new products", async () => {
  const rows = tenRepsReviewedNewProductsV8BootstrapRows();
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_SHA,
  });
  assert.deepEqual(
    normalized.map((row) => row.external_variant_id),
    ["3840", "8099", "559", "582"]
  );
  assert.ok(normalized.every((row) =>
    row.__reviewed_10reps_new_product_identity.contract ===
      tenRepsReviewedNewProductsV8.kind
  ));

  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{
      id: "14",
      name: "10 Reps",
      slug: "10-reps",
      website: "https://www.10reps.co.uk/",
      is_active: true,
    }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_SHA,
  });
  assert.equal(result.report.approvedRows.length, 4);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 4);
  assert.equal(result.report.productVariantsToCreate.length, 3);
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product.action),
    ["create_or_reuse_reviewed", "create_or_reuse_reviewed", "create_or_reuse_reviewed", "create"]
  );
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product_variant.action),
    ["create_reviewed_variant", "create_reviewed_variant", "create_reviewed_variant", "create_default"]
  );
  assert.deepEqual(result.report.approvedRows[3].importPlan.product_variant.evidence, {
    approved_mapping_id: null,
    external_options: {},
    flavour: null,
    pack_count: "1",
    product_format: "powder",
    size_unit: null,
    size_value: null,
  });
  assert.ok(result.report.approvedRows.every((item) =>
    item.importPlan.retailer.action === "existing" &&
      String(item.importPlan.retailer.id) === "14" &&
      Number(item.importPlan.offer.values.shipping_cost) === 3.99 &&
      Number(item.importPlan.offer.values.total_price) ===
        (Math.round(Number(item.importPlan.offer.values.price) * 100) + 399) / 100
  ));
  assert.equal(supabase.writes.length, 0);
});

test("10 Reps reviewed v9 large bootstrap plans only seven owner-approved product anchors", async () => {
  const rows = tenRepsReviewedNewProductsV9BootstrapRows();
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_SHA,
  });
  assert.deepEqual(
    normalized.map((row) => row.external_variant_id),
    tenRepsReviewedNewProductsV9.bootstrap_profile.external_variant_ids
  );
  assert.ok(normalized.every((row) =>
    row.__reviewed_10reps_new_product_identity.contract === tenRepsReviewedNewProductsV9.kind
  ));
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "14", name: "10 Reps", slug: "10-reps", website: "https://www.10reps.co.uk/", is_active: true }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_SHA,
  });
  assert.equal(result.report.approvedRows.length, 7);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 7);
  assert.equal(result.report.productVariantsToCreate.length, 7);
  assert.ok(result.report.approvedRows.every(item =>
    item.importPlan.product.action === "create_or_reuse_reviewed" &&
    item.importPlan.product_variant.action === "create_reviewed_variant" &&
    item.importPlan.retailer.id === "14" &&
    item.importPlan.offer.values.shipping_cost === "3.99"
  ));
  assert.equal(supabase.writes.length, 0);
});

test("10 Reps reviewed v10 bootstrap plans only eight owner-approved product anchors", async () => {
  const rows = tenRepsReviewedCatalogueV10BootstrapRows();
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: TEN_REPS_REVIEWED_CATALOGUE_V10_SHA,
  });
  assert.deepEqual(
    normalized.map((row) => row.external_variant_id),
    tenRepsReviewedCatalogueV10.bootstrap_profile.external_variant_ids,
  );
  assert.ok(normalized.every((row) =>
    row.__reviewed_10reps_new_product_identity.contract === tenRepsReviewedCatalogueV10.kind
  ));
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "14", name: "10 Reps", slug: "10-reps", website: "https://www.10reps.co.uk/", is_active: true }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed", safeCreate: true, dryRun: true,
    sourceFileSha256: TEN_REPS_REVIEWED_CATALOGUE_V10_SHA,
  });
  assert.equal(result.report.approvedRows.length, 8);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 8);
  assert.equal(result.report.productVariantsToCreate.length, 8);
  assert.ok(result.report.approvedRows.every((item) =>
    item.importPlan.product.action === "create_or_reuse_reviewed" &&
    item.importPlan.product_variant.action === "create_reviewed_variant" &&
    item.importPlan.retailer.id === "14" &&
    item.importPlan.offer.values.shipping_cost === "3.99"
  ));
  assert.equal(supabase.writes.length, 0);
});

test("10 Reps reviewed v8 Time 4 remaining plan keeps source size but creates a safe default variant", async () => {
  const rows = tenRepsReviewedNewProductsV8BootstrapRows().filter(
    (row) => row.external_variant_id === "582"
  );
  rows[0].external_options = "{}";
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_SHA,
  });
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].external_variant_id, "582");

  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{
      id: "14",
      name: "10 Reps",
      slug: "10-reps",
      website: "https://www.10reps.co.uk/",
      is_active: true,
    }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_SHA,
  });
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 1);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product.action, "create");
  assert.equal(plan.product_variant.action, "create_default");
  assert.deepEqual(plan.product_variant.evidence, {
    approved_mapping_id: null,
    external_options: {},
    flavour: null,
    pack_count: "1",
    product_format: "powder",
    size_unit: null,
    size_value: null,
  });
  assert.equal(supabase.writes.length, 0);
});

test("10 Reps reviewed v8 remaining profile plans exactly 18 variants under the three live parents", async () => {
  const rows = tenRepsReviewedNewProductsV8RemainingRows();
  const products = [
    { id: "1161", name: "Chaos Crew Whey Protein Powder 720g", slug: "chaos-crew-whey-protein-powder-720g", brand: "Chaos Crew", category: "Whey Protein", product_format: "powder", is_active: true, merged_into_product_id: null },
    { id: "1162", name: "AK-47 Labs Pre-Workout 240g", slug: "ak-47-labs-pre-workout-240g", brand: "AK - 47", category: "Pre Workout", product_format: "powder", is_active: true, merged_into_product_id: null },
    { id: "1163", name: "Efectiv Whey – Advanced Protein Complex 900g", slug: "efectiv-whey-advanced-protein-complex-900g", brand: "Efectiv", category: "Whey Protein", product_format: "powder", is_active: true, merged_into_product_id: null },
  ];
  const productVariants = [
    { id: "3232", product_id: "1161", variant_key: "vanilla-ice-cream-720g", display_name: "Vanilla Ice Cream", flavour_code: "vanilla ice cream", flavour_label: "Vanilla Ice Cream", size_value: "720", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false },
    { id: "3233", product_id: "1162", variant_key: "cotton-candy-240g", display_name: "Cotton Candy", flavour_code: "cotton candy", flavour_label: "Cotton Candy", size_value: "240", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false },
    { id: "3234", product_id: "1163", variant_key: "banana-cr-me-900g", display_name: "Banana Crème", flavour_code: "banana crème", flavour_label: "Banana Crème", size_value: "900", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false },
  ];
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "14", name: "10 Reps", slug: "10-reps", website: "https://www.10reps.co.uk/", is_active: true }],
    products,
    product_variants: productVariants,
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_REMAINING_SHA,
  });
  assert.equal(result.report.approvedRows.length, 18);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 0);
  assert.equal(result.report.productVariantsToCreate.length, 18);
  assert.ok(result.report.approvedRows.every(item =>
    item.importPlan.product.action === "existing" &&
    item.importPlan.product_variant.action === "create_variant" &&
    item.importPlan.retailer.id === "14" &&
    item.importPlan.offer.values.shipping_cost === "3.99"
  ));
  assert.equal(result.report.approvedRows.filter(item => item.importPlan.offer.values.in_stock).length, 9);
  assert.equal(supabase.writes.length, 0);
});

test("10 Reps reviewed v8 bootstrap rejects SHA, row-set, identity, GTIN, category, and shipping drift", () => {
  const rows = tenRepsReviewedNewProductsV8BootstrapRows();
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(rows, {
      safeCreate: true,
      sourceFileSha256: "0".repeat(64),
    }),
    /source SHA mismatch/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(rows.slice(0, 3), {
      safeCreate: true,
      sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_SHA,
    }),
    /requires exactly 4 rows/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows([rows[0], rows[0], ...rows.slice(2)], {
      safeCreate: true,
      sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_SHA,
    }),
    /row set mismatch/
  );
  for (const [field, value, pattern] of [
    ["product_name", "Other Product 720g", /product_name mismatch/],
    ["category", "Amino Acids", /category mismatch/],
    ["external_gtin", "05000000000000", /external_gtin mismatch/],
    ["shipping_cost", "4.99", /commercial fields mismatch/],
    ["product_id", "1", /canonical IDs mismatch/],
  ]) {
    assert.throws(
      () => normalizeCanonicalRetailerFeedRows(
        rows.map((row, index) => index === 0 ? { ...row, [field]: value } : row),
        {
          safeCreate: true,
          sourceFileSha256: TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_SHA,
        }
      ),
      pattern
    );
  }
});

test("10 Reps reviewed v8 SQL policy is exact and does not mutate catalogue rows", () => {
  const migration = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/20260906143000_allow_10reps_reviewed_new_products_v8.sql"
    ),
    "utf8"
  );
  for (const value of [
    "Chaos Crew Whey Protein Powder 720g",
    "AK-47 Labs Pre-Workout 240g",
    "Efectiv Whey – Advanced Protein Complex 900g",
    "atomic_import_10reps_v8_parent_variant_transport_allowed",
    "shipping_cost}' = '3.99'",
    "v_retailer_id = 13",
  ]) {
    assert.match(migration, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(
    migration,
    /revoke all on function[\s\S]*from public, anon, authenticated, service_role/i
  );
  assert.doesNotMatch(
    migration,
    /\b(insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from)\b/i
  );
});

test("10 Reps reviewed v8 sibling policy is fingerprint-bound and changes no catalogue rows", () => {
  const migration = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/20260906153000_allow_10reps_v8_sibling_variants_without_default.sql"
    ),
    "utf8"
  );
  for (const value of [
    "atomic_import_10reps_v8_sibling_variant_allowed",
    "e1a52211982ad9e86eb31227fd8868e0",
    "6228303288bd43a228926e3658b6f01a",
    "'1161','469','11125','CHA074'",
    "'1162','530','8097','AKL037'",
    "'1163','554','562',null",
    "shipping_cost}' = '3.99'",
    "3a909be49aad0919c619c4ccfb1b30b796fd0bed6f209d7a607a1c3aca38e1f9",
  ]) assert.match(migration, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(migration, /revoke all on function[\s\S]*from public, anon, authenticated, service_role/i);
  assert.doesNotMatch(migration, /\b(insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from)\b/i);
});

test("10 Reps reviewed v9 bootstrap SQL policy is exact and changes no catalogue rows", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20260906200000_allow_10reps_reviewed_new_products_v9.sql"),
    "utf8"
  );
  for (const value of [
    "atomic_import_10reps_v9_parent_variant_transport_allowed",
    "b685b77f476a0105f3a0a1c833780002",
    "928153e3c6ca5971a8ae2122dfa66bf8",
    "NXT Nutrition Pure Whey Deluxe 510g",
    "Cellucor C4 Original Pre-Workout Powder 30 Servings",
    "Per4m Isolate Zero 2kg",
    "Darkstims Electrolytes Advanced Hydration Formula 195g",
    "shipping_cost}' = '3.99'",
  ]) assert.match(migration, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(migration, /revoke all on function[\s\S]*from public, anon, authenticated, service_role/i);
  assert.doesNotMatch(migration, /\b(insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from)\b/i);
});

test("10 Reps reviewed v10 bootstrap SQL policy is exact and changes no catalogue rows", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20260906220000_allow_10reps_reviewed_catalogue_v10.sql"),
    "utf8",
  );
  for (const value of [
    "atomic_import_10reps_v10_parent_variant_transport_allowed",
    "afb4c93d5874c24aa5ce864a2d0b8607",
    "9bce2f76fd2e7ee920c765a1fd9b3d03",
    "NXT Nutrition Beef Protein Isolate 540g",
    "Warrior EAA Essential Amino Acids 360g",
    "Applied Nutrition L-Carnitine 3000 Liquid 480ml",
    "shipping_cost}'='3.99'",
  ]) assert.match(migration, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(migration, /revoke all on function[\s\S]*from public,anon,authenticated,service_role/i);
  assert.doesNotMatch(migration, /\b(insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from)\b/i);
});

test("10 Reps v10 short-source bridge reuses only the fingerprint-bound transport", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20260907070000_allow_10reps_v10_short_source_ids.sql"),
    "utf8",
  );
  assert.match(migration, /atomic_import_10reps_v10_parent_variant_transport_allowed/);
  assert.match(migration, /atomic_import_validate_pre_source_metadata_plan_core/);
  assert.match(migration, /10 Reps short WooCommerce source IDs/);
  assert.doesNotMatch(migration, /\b(create\s+or\s+replace\s+function\s+public\.atomic_import_10reps_v10_parent_variant_transport_allowed|insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from|grant\s+)\b/i);
});

test("10 Reps v10 reviewed-liquid bridge is exact and changes no catalogue rows", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20260907080000_allow_10reps_v10_reviewed_liquid_parent.sql"),
    "utf8",
  );
  assert.match(migration, /atomic_import_10reps_v10_parent_variant_transport_allowed/);
  assert.match(migration, /product_format' not in \('powder','bar'\)/);
  assert.match(migration, /single reviewed/);
  assert.doesNotMatch(migration, /\b(create\s+or\s+replace\s+function\s+public\.atomic_import_10reps_v10_parent_variant_transport_allowed|insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from|grant\s+)\b/i);
});

test("10 Reps v10 sibling policy is fingerprint-bound to exactly 71 reviewed plans", () => {
  const migration = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20260907090000_allow_10reps_v10_sibling_variants_without_default.sql"),
    "utf8",
  );
  assert.match(migration, /atomic_import_10reps_v10_sibling_variant_allowed/);
  assert.match(migration, /exactly the 71 owner-reviewed/);
  assert.equal((migration.match(/^      \('[0-9a-f]{32}'/gm) || []).length, 71);
  assert.match(migration, /shipping_cost}' = '3\.99'/);
  assert.doesNotMatch(migration, /\b(insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from)\b/i);
});

test("Predators Gear reviewed new-product v3 initial profile plans only seven exact owner-approved anchors", async () => {
  const rows = predatorsReviewedNewProductV3Rows();
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA,
  });
  assert.equal(normalized.length, 7);
  assert.deepEqual(
    normalized.map((row) => row.external_variant_id),
    [
      "8594181605941",
      "8594181607617",
      "8594181608219",
      "8594181608222",
      "8594181603369",
      "8594181603399",
      "8594181605030",
    ]
  );
  assert.ok(normalized.every((row) =>
    row.__reviewed_predators_new_product_identity.contract ===
      predatorsReviewedNewProductsV3.kind
  ));
  assert.equal(
    normalized.filter((row) =>
      row.__reviewed_predators_new_product_identity.safe_create_category_reviewed
    ).length,
    1
  );

  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{
      id: "13",
      name: "Predators Gear",
      slug: "predators-gear",
      website: "https://predatorsgear.co.uk/",
      is_active: true,
    }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA,
  });
  assert.equal(result.report.approvedRows.length, 7);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 7);
  assert.equal(result.report.productVariantsToCreate.length, 3);
  assert.ok(result.report.approvedRows.every((item) =>
    item.importPlan.retailer.action === "existing" &&
      String(item.importPlan.retailer.id) === "13" &&
      Number(item.importPlan.offer.values.shipping_cost) === 0
  ));
  assert.equal(supabase.writes.length, 0);
});

test("Predators Gear reviewed new-product v3 remaining profile reuses exact live parents for only three sibling variants", async () => {
  const included = new Set(predatorsReviewedNewProductsV3.remaining_sibling_profile.included_review_rows);
  const rows = predatorsReviewedNewProductV3Rows(false).filter((_, index) =>
    included.has(predatorsReviewedNewProductsV3.rows[index].review_row)
  );
  const anchors = [
    { product: 1158, variant: 3211, review: 5, flavour: "fruit-punch" },
    { product: 1159, variant: 3212, review: 7, flavour: "lemon" },
  ];
  const products = anchors.map(({ product, review }) => {
    const row = predatorsReviewedNewProductsV3.rows.find((entry) => entry.review_row === review);
    return { id: String(product), name: row.product_name, slug: row.slug, brand: row.brand, category: row.category, product_format: row.product_format, is_active: true, merged_into_product_id: null };
  });
  const productVariants = anchors.map(({ product, variant, review, flavour }) => {
    const row = predatorsReviewedNewProductsV3.rows.find((entry) => entry.review_row === review);
    return { id: String(variant), product_id: String(product), display_name: row.variant_name, variant_key: `${flavour}-500g`, flavour_code: flavour, flavour_label: row.flavour, size_value: "500", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false };
  });
  const retailerProducts = anchors.map(({ product, variant, review }) => {
    const row = predatorsReviewedNewProductsV3.rows.find((entry) => entry.review_row === review);
    return { id: `rp-${review}`, retailer_id: "13", product_id: String(product), product_variant_id: String(variant), external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: row.external_sku, external_gtin: row.external_gtin, external_options: row.external_options, external_url: row.source_url };
  });
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "13", name: "Predators Gear", slug: "predators-gear", website: "https://predatorsgear.co.uk/", is_active: true }],
    products,
    product_variants: productVariants,
    retailer_products: retailerProducts,
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_V3_REMAINING_SHA,
  });
  assert.equal(result.report.approvedRows.length, 3);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 2);
  assert.equal(result.report.productVariantsToCreate.length, 3);
  assert.ok(result.report.approvedRows.every((item) => item.importPlan.product.action === "create_or_reuse_reviewed" && item.importPlan.product_variant.action === "create_reviewed_variant" && Number(item.importPlan.offer.values.shipping_cost) === 0));
  assert.equal(supabase.writes.length, 0);
});

test("Predators Gear reviewed new-product v3 profile rejects SHA, row-set, identity, category, and shipping drift", () => {
  const rows = predatorsReviewedNewProductV3Rows();
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(rows, {
      safeCreate: true,
      sourceFileSha256: "0".repeat(64),
    }),
    /source SHA mismatch/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(rows.slice(0, 6), {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA,
    }),
    /requires exactly 7 rows/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(
      rows.map((row, index) => index === 0 ? { ...row, category: "Amino Acids" } : row),
      {
        safeCreate: true,
        sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA,
      }
    ),
    /category mismatch/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(
      rows.map((row, index) => index === 0 ? { ...row, shipping_cost: "1" } : row),
      {
        safeCreate: true,
        sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA,
      }
    ),
    /commercial fields mismatch|total_price must equal/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(
      [rows[0], rows[0], ...rows.slice(2)],
      {
        safeCreate: true,
        sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA,
      }
    ),
    /row set mismatch/
  );
  assert.deepEqual(
    getSafeCreateExclusionReasons({
      product_name: "Unreviewed AAKG Nitric Oxide 120 Capsules",
      category: "Pre Workout",
      product_format: "capsule",
      size: "120 capsules",
    }),
    ["category is not allowed for safe-create"]
  );
});

test("Predators Gear reviewed new-product v3 SQL policy is exact and does not mutate business rows", () => {
  const migration = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/20260829100000_allow_predators_gear_reviewed_new_products_v3.sql"
    ),
    "utf8"
  );

  assert.match(migration, /Olimp AAKG 1250 Extreme Mega Caps 120 Capsules/);
  assert.match(migration, /Olimp BCAA Xplode 500g/);
  assert.match(migration, /Olimp Glutamine Xplode 500g/);
  assert.match(migration, /Olimp EAA Xplode 520g/);
  assert.match(migration, /atomic_import_predators_v3_parent_variant_transport_allowed/);
  assert.match(migration, /p_plan#>>'\{offer,values,shipping_cost\}' = '0'/);
  assert.match(migration, /p_plan#>>'\{retailer,id\}' = '13'/);
  assert.match(
    migration,
    /revoke all on function[\s\S]*from public, anon, authenticated, service_role/i
  );
  assert.doesNotMatch(
    migration,
    /\b(insert\s+into|update\s+(products|product_variants|retailers|retailer_products|offers|price_history)|delete\s+from)\b/i
  );
});

test("Predators Gear reviewed new-product contract rejects SHA, row-count, identity, and 400g-family drift", () => {
  const rows = predatorsReviewedNewProductRows();
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(rows, {
      safeCreate: true,
      sourceFileSha256: "0".repeat(64),
    }),
    /source SHA mismatch/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(rows.slice(0, 4), {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SHA,
    }),
    /requires exactly 5 rows/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(
      [rows[0], rows[0], rows[2], rows[3], rows[4]],
      {
        safeCreate: true,
        sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SHA,
      }
    ),
    /row set mismatch/
  );

  const driftCases = [
    ["retailer", { retailer_name: "Other Retailer" }, /outside the approved manifest/],
    ["parent", { external_product_id: "8594181604893" }, /external_product_id mismatch/],
    ["variant", { external_variant_id: "8594181604999" }, /row set mismatch|outside the approved manifest/],
    ["URL", { external_url: "https://predatorsgear.co.uk/?p=8594181604892" }, /external_url mismatch/],
    ["GTIN", { external_gtin: "05060763890504" }, /external_gtin mismatch/],
    ["name", { product_name: "DY Nutrition The Creatine Complex 400g" }, /product_name mismatch/],
    ["size", { size: "400" }, /size mismatch/],
    ["flavour", { flavour: "Blue Raspberry" }, /flavour mismatch/],
    ["options", { external_options: JSON.stringify({ Flavour: "Blue Raspberry" }) }, /external_options mismatch/],
    ["category", { category: "Health Supplements" }, /category mismatch/],
    ["existing 400g product", { product_id: "754" }, /cannot supply canonical IDs/],
  ];
  for (const [name, overrides, pattern] of driftCases) {
    const drifted = rows.map((row, index) =>
      index === 0 ? { ...row, ...overrides } : row
    );
    assert.throws(
      () => normalizeCanonicalRetailerFeedRows(drifted, {
        safeCreate: true,
        sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SHA,
      }),
      pattern,
      name
    );
  }

  const held = rows.map((row, index) => index === 4
    ? {
        ...row,
        external_product_id: "8594181606997",
        external_variant_id: "8594181606997",
        product_name: "DY Nutrition Joint Support",
      }
    : row);
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(held, {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SHA,
    }),
    /row set mismatch|outside the approved manifest/
  );
});

test("Predators Gear post-create simple profile is exact to the two remaining simple products", () => {
  const rows = predatorsReviewedNewProductRows().slice(3);
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SIMPLE2_SHA,
  });
  assert.equal(normalized.length, 2);
  assert.deepEqual(normalized.map((row) => row.external_variant_id), [
    "8594181608172",
    "8594181606995",
  ]);
  assert.ok(normalized.every((row) => !row.product_id && !row.product_variant_id));
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows([predatorsReviewedNewProductRows()[1], rows[1]], {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SIMPLE2_SHA,
    }),
    /outside the approved remaining scope|row set mismatch/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows([{ ...rows[0], product_id: "1143" }, rows[1]], {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SIMPLE2_SHA,
    }),
    /post-create canonical ID mismatch/
  );
});

test("Predators Gear post-create sibling profile reuses only exact product 1143 and creates Peach and Strawberry", async () => {
  const rows = predatorsReviewedNewProductRows().slice(1, 3);
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SIBLING2_SHA,
  });
  assert.deepEqual(normalized.map((row) => row.external_variant_id), [
    "8594181604896",
    "8594181604897",
  ]);
  assert.ok(normalized.every((row) => row.__reviewed_predators_new_product_identity.post_create_sibling));

  const product = {
    id: "1143",
    name: "DY Nutrition The Creatine Complex 316g",
    slug: "dy-nutrition-the-creatine-complex-316g",
    brand: "DY Nutrition",
    category: "Creatine",
    product_format: "powder",
    gtin: null,
    is_active: true,
    merged_into_product_id: null,
  };
  const cherry = {
    id: "3188",
    product_id: "1143",
    variant_key: "cherry-316g",
    display_name: "Cherry / 316g",
    flavour_code: "cherry",
    flavour_label: "Cherry",
    size_value: "316",
    size_unit: "g",
    pack_count: "1",
    product_format: "powder",
    is_active: true,
    is_default: false,
  };
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{ id: "13", name: "Predators Gear", slug: "predators-gear", website: "https://predatorsgear.co.uk/" }],
    products: [product],
    product_variants: [cherry],
    retailer_products: [{
      id: "2981", retailer_id: "13", product_id: "1143", product_variant_id: "3188",
      external_product_id: "8594181604892", external_variant_id: "8594181604895",
      external_sku: "5060763890503", external_gtin: "05060763890503",
      external_options: { Flavour: "Cherry" }, external_url: rows[0].external_url,
    }],
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SIBLING2_SHA,
  });
  assert.equal(result.report.approvedRows.length, 2);
  assert.equal(result.report.blockedRows.length, 0);
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product.action),
    ["create_or_reuse_reviewed", "create_or_reuse_reviewed"]
  );
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product_variant.action),
    ["create_reviewed_variant", "create_reviewed_variant"]
  );
  assert.ok(result.report.approvedRows.every((item) => item.importPlan.offer.values.shipping_cost === "0"));
  assert.equal(supabase.writes.length, 0);

  assert.throws(
    () => normalizeCanonicalRetailerFeedRows([predatorsReviewedNewProductRows()[0], rows[1]], {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_NEW_PRODUCTS_SIBLING2_SHA,
    }),
    /outside the approved remaining scope|row set mismatch/
  );
});

test("Predators Gear reviewed CM3 profile creates only five variants under products 361 and 1067", async () => {
  const rows = predatorsReviewedCm3MissingVariantRows();
  const normalized = normalizeCanonicalRetailerFeedRows(rows, {
    safeCreate: true,
    sourceFileSha256: PREDATORS_REVIEWED_CM3_MISSING_VARIANTS_SHA,
  });
  assert.equal(normalized.length, 5);
  assert.ok(normalized.every((row) =>
    row.__reviewed_predators_new_product_identity.cm3_missing_variant === true &&
    !row.product_id &&
    !row.product_variant_id
  ));

  const products = predatorsReviewedCm3MissingVariants.existing_products.map((product) => ({
    id: String(product.product_id),
    name: product.name,
    slug: product.slug,
    brand: product.brand,
    category: product.category,
    product_format: product.product_format,
    gtin: null,
    is_active: true,
    merged_into_product_id: null,
  }));
  const variant = (id, productId, flavour, size) => ({
    id: String(id),
    product_id: String(productId),
    variant_key: `${normalizeFlavour(flavour).replaceAll(" ", "-")}-${size}g`,
    display_name: `${flavour} / ${size}g`,
    flavour_code: normalizeFlavour(flavour),
    flavour_label: flavour,
    size_value: String(size),
    size_unit: "g",
    pack_count: "1",
    product_format: "powder",
    is_active: true,
    is_default: false,
  });
  const existingMappings = [
    {
      id: "cm3-500-anchor", retailer_id: "13", product_id: "1067",
      product_variant_id: "2250", external_product_id: "8594181607503",
      external_variant_id: "8594181607509", external_sku: "5902114017742",
      external_gtin: "05902114017742",
      external_options: { Size: "500g", Flavour: "White Cola" },
      external_url: "https://predatorsgear.co.uk/?p=8594181607503",
    },
    {
      id: "cm3-250-grapefruit", retailer_id: "13", product_id: "361",
      product_variant_id: "1694", external_product_id: "8594181607503",
      external_variant_id: "8594181607979", external_sku: "5902114017743",
      external_gtin: "05902114017743",
      external_options: { Size: "250g", Flavour: "Pink Grapefruit" },
      external_url: predatorsReviewedCm3MissingVariants.parent_url,
    },
    {
      id: "cm3-250-pineapple", retailer_id: "13", product_id: "361",
      product_variant_id: "1043", external_product_id: "8594181607503",
      external_variant_id: "8594181607980", external_sku: "5902114017736",
      external_gtin: "05902114017736",
      external_options: { Size: "250g", Flavour: "Fresh Pineapple" },
      external_url: predatorsReviewedCm3MissingVariants.parent_url,
    },
  ];
  const supabase = createMockSupabase(reviewedSeed({
    retailers: [{
      id: "13", name: "Predators Gear", slug: "predators-gear",
      website: "https://predatorsgear.co.uk/",
    }],
    products,
    product_variants: [
      variant(1043, 361, "Fresh Pineapple", 250),
      variant(1694, 361, "Pink Grapefruit", 250),
      variant(2250, 1067, "White Cola", 500),
    ],
    retailer_products: existingMappings,
  }));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    sourceFileSha256: PREDATORS_REVIEWED_CM3_MISSING_VARIANTS_SHA,
  });
  assert.equal(result.report.approvedRows.length, 5);
  assert.equal(result.report.blockedRows.length, 0);
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product.action),
    Array(5).fill("existing")
  );
  assert.deepEqual(
    result.report.approvedRows.map((item) => item.importPlan.product_variant.action),
    Array(5).fill("create_variant")
  );
  assert.deepEqual(
    result.report.approvedRows.map((item) => String(item.importPlan.product.id)),
    ["361", "361", "1067", "1067", "1067"]
  );
  assert.ok(result.report.approvedRows.every((item) =>
    item.importPlan.offer.values.shipping_cost === "0" &&
    item.importPlan.offer.values.total_price === item.importPlan.offer.values.price &&
    item.importPlan.retailer_product.identity_contract.approved_url_peers.every(
      (peer) => peer.product_id === String(item.importPlan.product.id)
    )
  ));
  assert.equal(supabase.writes.length, 0);

  assert.throws(
    () => normalizeCanonicalRetailerFeedRows(rows.slice(0, 4), {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_CM3_MISSING_VARIANTS_SHA,
    }),
    /requires exactly 5 rows/
  );
  assert.throws(
    () => normalizeCanonicalRetailerFeedRows([
      { ...rows[0], flavour: "Lemon" }, ...rows.slice(1),
    ], {
      safeCreate: true,
      sourceFileSha256: PREDATORS_REVIEWED_CM3_MISSING_VARIANTS_SHA,
    }),
    /flavour mismatch/
  );
});

test("Predators Gear reviewed CM3 SQL guard is exact and validator-only", () => {
  const migration = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/20260828100000_allow_predators_gear_reviewed_cm3_missing_variants.sql"
    ),
    "utf8"
  );
  assert.match(migration, /atomic_import_predators_cm3_missing_variant_allowed/);
  assert.match(migration, /atomic_import_predators_cm3_parent_cohort_exact/);
  assert.match(migration, /'361','8594181607507','5902114018818','05902114018818'/);
  assert.match(migration, /'1067','8594181607977','5902114017750','05902114017750'/);
  assert.match(migration, /shipping_cost}' = '0'/);
  assert.match(migration, /product,action}' = 'existing'/);
  assert.match(migration, /product_variant,action}' = 'create_variant'/);
  assert.match(migration, /revoke all on function/);
  assert.doesNotMatch(migration, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history)/i);
  assert.doesNotMatch(migration, /apply_approved_product_import_plan/);
});

test("Predators Gear reviewed 316g SQL policy adds one exact tuple and preserves fail-closed apply validation", () => {
  const migration = fs.readFileSync(
    path.join(
      process.cwd(),
      "supabase/migrations/20260827200000_allow_predators_gear_reviewed_creatine_316g.sql"
    ),
    "utf8"
  );
  assert.match(migration, /DY Nutrition The Creatine Complex 316g/);
  assert.match(migration, /''DY Nutrition'',''Creatine'',''powder'',''316'',''g''/);
  assert.match(migration, /DY Nutrition The Creatine Complex 400g/);
  assert.match(migration, /Health Supplements/);
  assert.match(migration, /validate_product_import_plan_read_only/);
  assert.doesNotMatch(migration, /apply_approved_product_import_plan/);
  assert.doesNotMatch(migration, /insert\s+into\s+(products|product_variants|offers|retailer_products)/i);
});

test("reviewed Six Pack WooCommerce identity is exact and fail-closed", () => {
  const approved = baseCanonicalFeedRow({
    retailer_name: "6 Pack Supplements",
    external_product_id: "6229",
    external_variant_id: "6232",
    product_id: "126",
    product_variant_id: "",
    flavour: "Chocolate Perfection",
    variant_name: "Chocolate Perfection / 5.4kg",
    size: "5400",
    size_unit: "g",
    product_format: "powder",
    external_options: JSON.stringify({ Flavour: "Chocolate Perfection" }),
  });
  const [normalized] = normalizeCanonicalRetailerFeedRows([approved], {
    safeCreate: true,
  });
  assert.deepEqual(normalized.__reviewed_six_pack_family_identity, {
    contract: "six-pack-reviewed-family-batch-v1",
    external_variant_id: "6232",
    canonical_product_id: "126",
    canonical_product_variant_id: null,
    flavour: "Chocolate Perfection",
    size_value: "5400",
    size_unit: "g",
    product_format: "powder",
  });

  const [drifted] = normalizeCanonicalRetailerFeedRows(
    [{ ...approved, size: "5000" }],
    { safeCreate: true }
  );
  assert.equal(drifted.__reviewed_six_pack_family_identity, undefined);
});

test("reviewed Six Pack size overrides a formula token such as Pump 3G", () => {
  const compatibility = assessVariantCompatibility(
    {
      product_name: "Applied Nutrition Pump 3G Pre-Workout 375g",
      brand: "Applied Nutrition",
      flavour: "Icy Blue Raz",
      size: "375 g",
      product_format: "powder",
      __reviewed_six_pack_family_identity: {
        canonical_product_variant_id: "2239",
        size_value: "375",
        size_unit: "g",
        product_format: "powder",
      },
    },
    {
      name: "Applied Nutrition Pump 3G Pre-Workout 375g",
      brand: "Applied Nutrition",
      product_format: "powder",
    }
  );
  assert.equal(compatibility.reasons.includes("size conflict"), false);
});

test("canonical shipping ignores delivery_cost as an alternative", () => {
  const [unknown] = normalizeCanonicalRetailerFeedRows([
    baseCanonicalFeedRow({
      shipping_known: "false",
      shipping_cost: "",
      delivery_cost: "4.99",
    }),
  ]);

  assert.equal(unknown.shipping_cost, null);
  assert.equal(unknown.delivery_cost, undefined);
  assert.throws(
    () =>
      normalizeCanonicalRetailerFeedRows([
        baseCanonicalFeedRow({
          shipping_known: "true",
          shipping_cost: "",
          delivery_cost: "4.99",
        }),
      ]),
    /shipping_cost is required when shipping_known is true/
  );
});

test("legacy Awin-shaped feeds bypass canonical normalization", () => {
  const rows = [baseSafeCreateFeedRow()];

  assert.strictEqual(normalizeCanonicalRetailerFeedRows(rows), rows);
});

test("default feed mode remains match-only for unmatched rows", async () => {
  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseSafeCreateFeedRow()], { mode: "feed" });

  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.unmatchedRows.length, 1);
  assert.equal(result.report.newRetailersToCreate.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 0);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create approves safe unmatched rows for planned creation", async () => {
  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseSafeCreateFeedRow()], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.unmatchedRows.length, 0);
  assert.equal(result.report.newRetailersToCreate.length, 1);
  assert.equal(result.report.newProductsToCreate.length, 1);
  assert.equal(result.report.retailerProductsToCreate.length, 1);
  assert.equal(result.report.offersToCreate.length, 1);
  assert.equal(result.report.priceHistoryRowsToCreate.length, 1);
  assert.equal(result.report.shippingInferredFromPolicy.length, 1);
  assert.equal(result.report.productGtinBlocked.length, 1);
  assert.equal(result.report.externalGtinStoredOrUpdated.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create emits a closed v2 plan with integrity fingerprints and approval metadata", async () => {
  const supabase = createMockSupabase({
    retailers: [], products: [], retailer_products: [], offers: [], price_history: [],
  });
  setSupabaseForTests(supabase);
  const result = await runImportRows([baseSafeCreateFeedRow()], {
    mode: "feed", safeCreate: true, dryRun: true,
  });
  const plan = result.report.approvedRows[0].importPlan;
  assert.deepEqual(Object.keys(plan).sort(), [
    "approval", "expected_state", "meta", "offer", "price_history",
    "product", "product_variant", "retailer", "retailer_product",
  ]);
  assert.equal(plan.meta.version, "2");
  assert.equal(plan.meta.plan_kind, "feed");
  assert.equal(plan.meta.operation_type, "standard_import");
  assert.match(plan.meta.source_row_fingerprint, /^[0-9a-f]{64}$/);
  assert.match(plan.meta.plan_fingerprint, /^[0-9a-f]{32}$/);
  assert.equal(plan.approval.approved, true);
  assert.equal(plan.approval.approval_type, "safe_create");
  assert.equal(plan.approval.approved_category, plan.product.values.category);
  assert.equal(plan.approval.canonical_name, plan.product.values.name);
  assert.equal(plan.approval.source_row_fingerprint, plan.meta.source_row_fingerprint);
  assert.equal(plan.approval.has_variant_evidence, false);
  assert.match(plan.approval.approval_fingerprint, /^[0-9a-f]{32}$/);
});

test("Fit House safe-create plans only neutral rows and blocks variant evidence", { concurrency: false }, async () => {
  const config = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../config/retailers/fit-house-shopify.json"),
      "utf8"
    )
  );
  config.products = config.products.slice(0, 10);
  const rows = buildFitHouseCanonicalRows(config);
  const uniqueCount = (field) => new Set(rows.map((row) => row[field])).size;

  assert.equal(config.products.length, 10);
  assert.equal(rows.length, 10);
  assert.equal(uniqueCount("external_product_id"), 10);
  assert.equal(uniqueCount("external_variant_id"), 10);
  assert.equal(uniqueCount("slug"), 10);
  assert.equal(uniqueCount("external_url"), 10);
  assertFitHouseApprovedScope(config, rows);

  for (const row of rows) {
    assert.equal(
      priceHistoryTotal(row.price, row.shipping_cost),
      Math.round((Number(row.price) + 3.99) * 100) / 100
    );
  }

  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const logs = [];
  const originalLog = console.log;
  let result;

  console.log = (...values) => logs.push(values.join(" "));
  try {
    result = await runImportRows(rows, {
      mode: "feed",
      safeCreate: true,
      dryRun: true,
    });
  } finally {
    console.log = originalLog;
  }

  assert.equal(result.report.approvedRows.length, 4);
  assert.equal(result.report.invalidRows.length, 0);
  assert.equal(result.report.ambiguousRows.length, 6);
  assert.equal(result.report.exclusions.length, 0);
  assert.equal(result.report.newRetailersToCreate.length, 1);
  assert.equal(result.report.newRetailersToCreate[0].slug, "fit-house");
  assert.equal(result.report.newProductsToCreate.length, 4);
  assert.equal(result.report.retailerProductsToCreate.length, 4);
  assert.equal(result.report.offersToCreate.length, 4);
  assert.equal(result.report.offersToUpdate.length, 0);
  assert.equal(result.report.priceHistoryRowsToCreate.length, 4);
  assert.equal(result.report.blockedRows.length, 6);
  assert.equal(result.planned, 4);
  assert.equal(result.skipped, 6);
  assert.equal(supabase.writes.length, 0);
  assert.equal(
    logs.some((line) => line.includes("Dry run: no database writes performed.")),
    true
  );
});

test("Fit House existing defaults pass while unsafe new variant rows stay blocked", { concurrency: false }, async () => {
  const config = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../config/retailers/fit-house-shopify.json"),
      "utf8"
    )
  );
  config.products = config.products.slice(0, 22);
  const rows = buildFitHouseCanonicalRows(config);
  const batchOneRows = rows.slice(0, 10);
  const products = batchOneRows.map((row, index) => ({
    id: `fit-product-${index + 1}`,
    name: row.product_name,
    slug: row.slug,
    brand: row.brand,
    category: row.category,
    product_format: row.product_format,
    gtin: null,
  }));
  const retailerProducts = batchOneRows.map((row, index) => ({
    id: `fit-mapping-${index + 1}`,
    retailer_id: "fit-house-retailer",
    product_id: products[index].id,
    product_variant_id: `default-variant-${index + 1}`,
    external_url: row.external_url,
    external_gtin: null,
  }));
  const offers = batchOneRows.map((row, index) => ({
    id: `fit-offer-${index + 1}`,
    retailer_id: "fit-house-retailer",
    product_id: products[index].id,
    product_variant_id: `default-variant-${index + 1}`,
    retailer_product_id: `fit-mapping-${index + 1}`,
    price: Number(row.price),
    shipping_cost: Number(row.shipping_cost),
    total_price: priceHistoryTotal(row.price, row.shipping_cost),
    in_stock: true,
    url: row.affiliate_url,
  }));
  const supabase = createMockSupabase({
    retailers: [{
      id: "fit-house-retailer",
      name: "Fit House",
      slug: "fit-house",
      website: "https://fithouse.uk",
    }],
    products,
    retailer_products: retailerProducts,
    offers,
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const softgelRows = rows.filter((row) => row.product_format === "softgel");
  assert.equal(softgelRows.length, 4);
  assert.ok(softgelRows.every((row) => !isSafeCreateRowAmbiguous(row)));

  const originalLog = console.log;
  let result;
  console.log = () => {};
  try {
    result = await runImportRows(rows, {
      mode: "feed",
      safeCreate: true,
      dryRun: true,
    });
  } finally {
    console.log = originalLog;
  }

  assert.equal(result.report.approvedRows.length, 12);
  assert.equal(result.report.invalidRows.length, 0);
  assert.equal(result.report.ambiguousRows.length, 10);
  assert.equal(result.report.collisionGroups.length, 0);
  assert.equal(result.report.newRetailersToCreate.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 8);
  assert.equal(result.report.retailerProductsToCreate.length, 8);
  assert.equal(result.report.offersToCreate.length, 8);
  assert.equal(result.report.offersToUpdate.length, 0);
  assert.equal(result.report.offersUnchanged.length, 4);
  assert.equal(result.report.priceHistoryRowsToCreate.length, 8);
  assert.equal(result.report.blockedRows.length, 10);
  assert.equal(supabase.writes.length, 0);
});

test("Fit House scope guard rejects an unmapped eleventh row before importer", async () => {
  const config = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../config/retailers/fit-house-shopify.json"),
      "utf8"
    )
  );
  config.products = config.products.slice(0, 10);
  const rows = buildFitHouseCanonicalRows(config);
  rows.push({
    ...rows[0],
    external_product_id: "9999999999999",
    external_variant_id: "99999999999999",
    slug: "unmapped-fit-house-product",
    external_url: "https://fithouse.uk/products/unmapped?variant=99999999999999",
    affiliate_url: "https://fithouse.uk/products/unmapped?variant=99999999999999",
  });
  let importerCalls = 0;

  async function guardedRun() {
    assertFitHouseApprovedScope(config, rows);
    importerCalls += 1;
    return runImportRows(rows, {
      mode: "feed",
      safeCreate: true,
      dryRun: true,
    });
  }

  await assert.rejects(guardedRun, /must exactly match approved config/);
  assert.equal(importerCalls, 0);
});

test("offer preflight plans a new offer and price history row", async () => {
  const supabase = createMockSupabase({ offers: [] });
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseFeedRow()], {
    mode: "feed",
    dryRun: true,
  });

  assert.equal(result.report.offersToCreate.length, 1);
  assert.equal(result.report.offersToUpdate.length, 0);
  assert.equal(result.report.offersUnchanged.length, 0);
  assert.equal(result.report.priceHistoryRowsToCreate.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("offer preflight marks an identical offer unchanged", async () => {
  const { report, supabase } = await preflightExistingOffer();

  assert.equal(report.offersToCreate.length, 0);
  assert.equal(report.offersToUpdate.length, 0);
  assert.equal(report.offersUnchanged.length, 1);
  assert.equal(report.priceHistoryRowsToCreate.length, 0);
  assert.equal(supabase.writes.length, 0);
});

test("offer preflight plans price changes with price history", async () => {
  const { report } = await preflightExistingOffer({
    rowOverrides: { price: "31.99" },
  });

  assert.equal(report.offersToUpdate.length, 1);
  assert.equal(report.priceChanges.length, 1);
  assert.equal(report.priceHistoryRowsToCreate.length, 1);
});

test("offer preflight plans shipping changes with price history", async () => {
  const { report } = await preflightExistingOffer({
    rowOverrides: { shipping_cost: "1.49" },
  });

  assert.equal(report.offersToUpdate.length, 1);
  assert.equal(report.shippingChanges.length, 1);
  assert.equal(report.priceHistoryRowsToCreate.length, 1);
});

test("offer preflight preserves existing shipping when feed shipping is unknown", async () => {
  const { report } = await preflightExistingOffer({
    rowOverrides: { shipping_cost: undefined, delivery_cost: "" },
    offerOverrides: { shipping_cost: 2.99, total_price: 32.98 },
  });

  assert.equal(report.offersToUpdate.length, 0);
  assert.equal(report.offersUnchanged.length, 1);
  assert.equal(report.priceHistoryRowsToCreate.length, 0);
});

test("offer preflight classifies stock-only changes without price history", async () => {
  const { report } = await preflightExistingOffer({
    rowOverrides: { in_stock: "false" },
  });

  assert.equal(report.offersToUpdate.length, 1);
  assert.equal(report.stockOnlyChanges.length, 1);
  assert.equal(report.urlOnlyChanges.length, 0);
  assert.equal(report.priceHistoryRowsToCreate.length, 0);
});

test("offer preflight classifies URL-only changes without price history", async () => {
  const { report } = await preflightExistingOffer({
    rowOverrides: { affiliate_url: "https://affiliate.test/new-offer" },
  });

  assert.equal(report.offersToUpdate.length, 1);
  assert.equal(report.stockOnlyChanges.length, 0);
  assert.equal(report.urlOnlyChanges.length, 1);
  assert.equal(report.priceHistoryRowsToCreate.length, 0);
});

test("offer preflight does not call combined stock and URL changes only changes", async () => {
  const { report } = await preflightExistingOffer({
    rowOverrides: {
      in_stock: "false",
      affiliate_url: "https://affiliate.test/new-offer",
    },
  });

  assert.equal(report.offersToUpdate.length, 1);
  assert.equal(report.stockOnlyChanges.length, 0);
  assert.equal(report.urlOnlyChanges.length, 0);
  assert.equal(report.priceHistoryRowsToCreate.length, 0);
});

async function applyExistingOffer(rowOverrides = {}, offerOverrides = {}) {
  const row = baseFeedRow(rowOverrides);
  const supabase = createMockSupabase({
    retailer_products: [{
      id: "rp1", retailer_id: "r1", product_id: "p1",
      product_variant_id: "default-variant-1", external_url: row.url,
      external_gtin: row.gtin || null,
    }],
    offers: [{
      id: "o1", product_id: "p1", retailer_id: "r1", price: 29.99,
      product_variant_id: "default-variant-1", retailer_product_id: "rp1",
      shipping_cost: 0, total_price: 29.99, in_stock: true,
      url: baseFeedRow().url, ...offerOverrides,
    }],
  });
  setSupabaseForTests(supabase);
  const messages = [];
  const originalLog = console.log;
  console.log = (...args) => messages.push(args.join(" "));
  try {
    const result = await runImportRows([row], { mode: "feed" });
    return { result, supabase, messages };
  } finally {
    console.log = originalLog;
  }
}

test("unchanged offer is a true atomic-plan noop", async () => {
  const { result, supabase } = await applyExistingOffer();
  const offerUpdate = supabase.writes.find((write) => write.table === "offers");
  assert.equal(offerUpdate, undefined);
  assert.equal(supabase.writes.some((write) => write.table === "price_history"), false);
  assert.deepEqual(result.rowLevelOffers, [{ rowNumber: 2, slug: baseFeedRow().slug, offerAction: "unchanged" }]);
});

test("business offer changes keep full updates and price history rules", async () => {
  const cases = [
    { overrides: { price: "31.99" }, action: "update", history: true },
    { overrides: { shipping_cost: "1.49" }, action: "update", history: true },
    { overrides: { in_stock: "false" }, action: "update", history: false },
    { overrides: { affiliate_url: "https://affiliate.test/new-offer" }, action: "update", history: false },
  ];
  for (const item of cases) {
    const { result, supabase } = await applyExistingOffer(item.overrides);
    const offerUpdate = supabase.writes.find((write) => write.table === "offers");
    assert.equal(Object.hasOwn(offerUpdate.payload, "last_checked_at"), true);
    assert.equal(Object.hasOwn(offerUpdate.payload, "product_id"), false);
    assert.equal(Object.hasOwn(offerUpdate.payload, "retailer_product_id"), false);
    assert.equal(supabase.writes.some((write) => write.table === "price_history"), item.history);
    assert.equal(result.rowLevelOffers[0].offerAction, item.action);
  }
});

test("new offer reports row-level create", async () => {
  const supabase = createMockSupabase({ offers: [] });
  setSupabaseForTests(supabase);
  const result = await runImportRows([baseFeedRow()], { mode: "feed", dryRun: true });
  assert.deepEqual(result.rowLevelOffers, [{ rowNumber: 2, slug: baseFeedRow().slug, offerAction: "create" }]);
  assert.deepEqual(buildRowLevelOfferResults(result.report), result.rowLevelOffers);
});

test("formatPreflightReport includes detailed offer plan counters", async () => {
  const { report } = await preflightExistingOffer();
  const output = formatPreflightReport(report);

  assert.match(output, /offers would be created: 0/);
  assert.match(output, /offers would be updated: 0/);
  assert.match(output, /offers unchanged: 1/);
  assert.match(output, /price_history rows would be created: 0/);
  assert.match(output, /price changes: 0/);
  assert.match(output, /shipping changes: 0/);
  assert.match(output, /stock-only changes: 0/);
  assert.match(output, /URL-only changes: 0/);
});

test("safe-create requires is_for_sale to be present and a valid boolean", async () => {
  for (const overrides of [
    { is_for_sale: undefined },
    { is_for_sale: "" },
    { is_for_sale: "not-sure" },
  ]) {
    const supabase = createMockSupabase({
      retailers: [],
      products: [],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows([baseSafeCreateFeedRow(overrides)], {
      mode: "feed",
      safeCreate: true,
    });

    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(result.report.invalidRows.length, 1);
    assert.equal(supabase.writes.length, 0);
  }

  for (const is_for_sale of ["true", "1", "yes"]) {
    const supabase = createMockSupabase({
      retailers: [],
      products: [],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows([baseSafeCreateFeedRow({ is_for_sale })], {
      mode: "feed",
      safeCreate: true,
      dryRun: true,
    });

    assert.equal(result.report.approvedRows.length, 1);
    assert.equal(supabase.writes.length, 0);
  }
});

test("safe-create allows an out-of-stock offer for an existing canonical product", async () => {
  const { row, retailer, product } = outOfStockSafeCreateFixture();
  const supabase = createMockSupabase({
    retailers: [retailer],
    products: [product],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.invalidRows.length, 0);
  assert.equal(result.report.newProductsToCreate.length, 0);
  assert.equal(result.report.retailerProductsToCreate.length, 1);
  assert.equal(result.report.offersToCreate.length, 1);
  assert.equal(result.report.priceHistoryRowsToCreate.length, 1);
  assert.equal(
    result.report.approvedRows[0].importPlan.retailer_product.values.match_method,
    "gtin"
  );
  assert.equal(
    result.report.approvedRows[0].importPlan.retailer_product.values.match_confidence,
    "100"
  );
  assert.equal(supabase.writes.length, 0);
});

test("safe-create apply writes an out-of-stock offer without writing products", async () => {
  const { row, retailer, product } = outOfStockSafeCreateFixture();
  const supabase = createMockSupabase({
    retailers: [retailer],
    products: [{ ...product }],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  await runImportRows([row], { mode: "feed", safeCreate: true });

  assert.equal(supabase.tables.retailer_products.length, 1);
  assert.equal(supabase.tables.offers.length, 1);
  assert.equal(supabase.tables.offers[0].in_stock, false);
  assert.equal(supabase.tables.price_history.length, 1);
  assert.equal(
    supabase.writes.some((write) => write.table === "products"),
    false
  );
});

test("safe-create blocks an out-of-stock row without a canonical match", async () => {
  const { row, retailer } = outOfStockSafeCreateFixture();
  const supabase = createMockSupabase({
    retailers: [retailer],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.invalidRows.length, 1);
  assert.equal(result.report.newProductsToCreate.length, 0);
  assert.equal(result.report.retailerProductsToCreate.length, 0);
  assert.equal(result.report.retailerProductsToUpdate.length, 0);
  assert.equal(result.report.retailerProductsUnchanged.length, 0);
  assert.equal(result.report.offersToCreate.length, 0);
  assert.deepEqual(result.report.invalidRows[0].reasons, [
    "in_stock must be true to create a new canonical product",
    "is_for_sale must be true to create a new canonical product",
  ]);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create plans an out-of-stock offer returning to stock as stock-only", async () => {
  const { row, retailer, product } = outOfStockSafeCreateFixture({
    in_stock: "true",
    is_for_sale: "true",
  });
  const supabase = createMockSupabase({
    retailers: [retailer],
    products: [product],
    retailer_products: [{
      id: "rp458",
      retailer_id: retailer.id,
      product_id: product.id,
      product_variant_id: "default-variant-1",
      external_url: getRetailerProductUrl(row),
      external_gtin: row.external_gtin,
    }],
    offers: [
      {
        id: "o458",
        product_id: product.id,
        retailer_id: retailer.id,
        product_variant_id: "default-variant-1",
        retailer_product_id: "rp458",
        price: 16.99,
        shipping_cost: 3.99,
        total_price: 20.98,
        in_stock: false,
        url: getOfferUrl(row),
      },
    ],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.offersToUpdate.length, 1);
  assert.equal(result.report.stockOnlyChanges.length, 1);
  assert.equal(result.report.priceHistoryRowsToCreate.length, 0);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create blocks variant-ambiguous new product rows", async () => {
  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows(
    [
      baseSafeCreateFeedRow({
        product_name: "Mystery Supplement",
        external_name: "Mystery Supplement",
        slug: "mystery-supplement",
        description: "Unclear supplement with no useful product identity evidence",
        evidence_name: "",
        evidence_size: "",
        evidence_format: "",
      }),
    ],
    { mode: "feed", safeCreate: true }
  );

  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.ambiguousRows.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create only allows approved supplement categories", async () => {
  for (const category of ["Vitamins", "Health Supplements", "Amino Acids", "Creatine"]) {
    const supabase = createMockSupabase({
      retailers: [],
      products: [],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows(
      [baseSafeCreateFeedRow({ category, product_name: `${category} 500mg Capsules`, slug: `${category.toLowerCase().replace(/\s+/g, "-")}-500mg-capsules` })],
      { mode: "feed", safeCreate: true, dryRun: true }
    );

    assert.equal(result.report.approvedRows.length, 1);
    assert.equal(supabase.writes.length, 0);
  }

  for (const category of [
    "Accessories",
    "Whey Protein",
    "Protein Bars",
    "Mass Gainer",
    "Pre Workout",
    "Weight Management",
    "Unclear",
  ]) {
    const supabase = createMockSupabase({
      retailers: [],
      products: [],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows([baseSafeCreateFeedRow({ category })], {
      mode: "feed",
      safeCreate: true,
    });

    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(result.report.exclusions.length, 1);
    assert.equal(supabase.writes.length, 0);
  }
});

test("generic owner-reviewed catalogue package permits its exact sealed canonical category", async () => {
  const row = baseSafeCreateFeedRow({
    retailer_name: "Example Shop",
    external_product_id: "caffeine-1",
    external_variant_id: "caffeine-1",
    product_name: "Example Caffeine Tablets",
    category: "Energy Supplements",
    product_format: "tablet",
  });
  row.__reviewed_catalogue_identity = {
    contract: "reviewed-catalogue-package-v1",
    category: "Energy Supplements",
  };
  const supabase = createMockSupabase({
    retailers: [], products: [], retailer_products: [], offers: [], price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], { mode: "feed", safeCreate: true, dryRun: true });

  assert.equal(result.report.approvedRows.length, 1);
  assert.deepEqual(result.report.blockedRows, []);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create permits an exact existing product and variant outside the new-product category allowlist", async () => {
  const row = baseCanonicalFeedRow({
    retailer_name: "Predators Gear",
    retailer_website: "https://predatorsgear.co.uk/",
    product_id: "510",
    product_variant_id: "1068",
    external_product_id: "8594181608254",
    external_variant_id: "8594181608257",
    external_options: "",
    product_name: "GYM HIGH Whey Pro Synergy Dynamic 600g",
    variant_name: "Belgian Chocolate / 600g",
    brand: "GYM HIGH",
    category: "Whey Protein",
    description: "",
    image: "https://predatorsgear.co.uk/wp-content/uploads/whey.webp",
    slug: "gym-high-whey-pro-synergy-dynamic-600g",
    external_url: "https://predatorsgear.co.uk/?p=8594181608254",
    affiliate_url: "https://predatorsgear.co.uk/?p=8594181608254",
    external_gtin: "00640516587918",
    shipping_known: "true",
    shipping_cost: "0",
    size: "600",
    size_unit: "g",
    flavour: "Belgian Chocolate",
  });
  const product = {
    id: "510",
    name: row.product_name,
    slug: row.slug,
    brand: row.brand,
    category: "Whey Protein",
    gtin: null,
    product_format: "powder",
    is_active: true,
    merged_into_product_id: null,
  };
  const variant = {
    id: "1068",
    product_id: "510",
    variant_key: "belgian-chocolate-600g",
    display_name: "Belgian Chocolate / 600g",
    flavour_code: "belgian chocolate",
    flavour_label: "Belgian Chocolate",
    size_value: 600,
    size_unit: "g",
    pack_count: 1,
    product_format: "powder",
    is_active: true,
    is_default: false,
  };
  const supabase = createMockSupabase({
    retailers: [],
    products: [product],
    product_variants: [variant],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([row], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.newRetailersToCreate.length, 1);
  assert.equal(result.report.newProductsToCreate.length, 0);
  assert.equal(result.report.productVariantsToCreate.length, 0);
  assert.equal(result.report.approvedRows[0].importPlan.product.action, "existing");
  assert.equal(result.report.approvedRows[0].importPlan.product.id, "510");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.action, "existing");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.id, "1068");
  assert.equal(supabase.writes.length, 0);

  const mismatchedSupabase = createMockSupabase({
    retailers: [],
    products: [product],
    product_variants: [variant],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(mismatchedSupabase);
  const mismatched = await runImportRows(
    [{ ...row, category: "Health Supplements" }],
    { mode: "feed", safeCreate: true, dryRun: true }
  );
  assert.equal(mismatched.report.approvedRows.length, 0);
  assert.equal(mismatched.report.blockedRows.length, 1);
  assert.match(
    mismatched.report.blockedRows[0].block_reason,
    /category conflicts with existing canonical product/
  );
  assert.equal(mismatchedSupabase.writes.length, 0);

  const unsafeBindingCases = [
    {
      name: "missing explicit product id",
      candidateRow: { ...row, product_id: "" },
      candidateProduct: product,
      candidateVariant: variant,
    },
    {
      name: "missing explicit variant id",
      candidateRow: { ...row, product_variant_id: "" },
      candidateProduct: product,
      candidateVariant: variant,
    },
    {
      name: "inactive product",
      candidateRow: row,
      candidateProduct: { ...product, is_active: false },
      candidateVariant: variant,
    },
    {
      name: "inactive variant",
      candidateRow: row,
      candidateProduct: product,
      candidateVariant: { ...variant, is_active: false },
    },
    {
      name: "variant belongs to another product",
      candidateRow: row,
      candidateProduct: product,
      candidateVariant: { ...variant, product_id: "999" },
    },
  ];

  for (const unsafeCase of unsafeBindingCases) {
    const unsafeSupabase = createMockSupabase({
      retailers: [],
      products: [unsafeCase.candidateProduct],
      product_variants: [unsafeCase.candidateVariant],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(unsafeSupabase);
    const unsafeResult = await runImportRows([unsafeCase.candidateRow], {
      mode: "feed",
      safeCreate: true,
      dryRun: true,
    });
    assert.equal(
      unsafeResult.report.approvedRows.length,
      0,
      unsafeCase.name
    );
    assert.equal(unsafeSupabase.writes.length, 0, unsafeCase.name);
  }
});

test("exact existing safe-create category bypass remains category-exact and keeps exclusions", () => {
  const row = {
    product_name: "GYM HIGH Whey Pro Synergy Dynamic 600g",
    category: "Whey Protein",
    product_format: "powder",
    size: "600g",
  };
  const exact = {
    exactExistingProductVariant: true,
    canonicalCategory: "Whey Protein",
  };

  assert.deepEqual(getSafeCreateExclusionReasons(row, exact), []);
  assert.deepEqual(
    getSafeCreateExclusionReasons(
      { ...row, category: "whey protein" },
      exact
    ),
    ["category is not allowed for safe-create"]
  );
  assert.deepEqual(
    getSafeCreateExclusionReasons({ ...row, category: "" }, exact),
    ["category is not allowed for safe-create"]
  );
  assert.deepEqual(
    getSafeCreateExclusionReasons(
      { ...row, category: "Arbitrary New Category" },
      exact
    ),
    ["category is not allowed for safe-create"]
  );
  assert.deepEqual(
    getSafeCreateExclusionReasons(
      { ...row, description: "Bundle with free shaker" },
      exact
    ),
    ["excluded product type"]
  );
});

test("safe-create allows only Marek-reviewed Jon's supplement families beyond the base allowlist", async () => {
  const cases = [
    {
      product_name: "Efectiv Whey Protein 60 Serving 1.8kg",
      slug: "efectiv-whey-protein-60-serving-1-8kg",
      brand: "Efectiv",
      category: "Whey Protein",
    },
    {
      product_name: "Efectiv Grass Fed Whey Protein Isolate 2kg",
      slug: "efectiv-grass-fed-whey-protein-isolate-2kg",
      brand: "Efectiv",
      category: "Whey Protein",
    },
    {
      product_name: "PER4M Egg White Protein 1.8kg",
      slug: "per4m-egg-white-protein-1-8kg",
      brand: "Per4m",
      category: "Whey Protein",
    },
    {
      product_name: "Gas Mark 10 Pitbull Pump Pre Workout 25 Servings",
      slug: "gas-mark-10-pitbull-pump-pre-workout-25-servings",
      brand: "Gas Mark 10",
      category: "Pre Workout",
    },
    {
      product_name: "Conteh Sports Mega Pump Elite 30 Servings",
      slug: "conteh-sports-mega-pump-elite-30-servings",
      brand: "Conteh Sports",
      category: "Pre Workout",
    },
    {
      product_name: "Conteh Sports Essential Gains EAA 465g",
      slug: "conteh-sports-essential-gains-eaa-465g",
      brand: "Conteh Sports",
      category: "Amino Acids",
    },
    {
      product_name: "PER4M Greens 150g",
      slug: "per4m-greens-150g",
      brand: "Per4m",
      category: "Health Supplements",
    },
    {
      product_name: "Strom Sports Cream of Rice 2kg",
      slug: "strom-sports-cream-of-rice-2kg",
      brand: "Strom",
      category: "Health Supplements",
    },
    {
      product_name: "Apex Formulas Cream of Oats 2kg",
      slug: "apex-formulas-cream-of-oats-2kg",
      brand: "Apex Formulas",
      category: "Health Supplements",
    },
    {
      product_name: "PER4M Protein Pancakes 16 Servings",
      slug: "per4m-protein-pancakes-16-servings",
      brand: "Per4m",
      category: "Health Supplements",
    },
  ];

  for (const [index, item] of cases.entries()) {
    const supabase = createMockSupabase({
      retailers: [],
      products: [],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows(
      [baseSafeCreateFeedRow({
        ...item,
        product_format: "powder",
        evidence_format: "powder",
        external_gtin: "",
        external_id: `JONS-PRODUCT-${index}`,
        merchant_product_id: `JONS-PRODUCT-${index}`,
        aw_product_id: `JONS-AW-${index}`,
        external_name: item.product_name,
        external_url: `https://jonssupplements.co.uk/products/${item.slug}?variant=${5000 + index}`,
        merchant_deep_link: `https://jonssupplements.co.uk/products/${item.slug}?variant=${5000 + index}`,
        aw_deep_link: `https://jonssupplements.co.uk/products/${item.slug}?variant=${5000 + index}`,
        affiliate_url: `https://jonssupplements.co.uk/products/${item.slug}?variant=${5000 + index}`,
        url: `https://jonssupplements.co.uk/products/${item.slug}?variant=${5000 + index}`,
      })],
      { mode: "feed", safeCreate: true, dryRun: true }
    );

    assert.equal(result.report.approvedRows.length, 1, item.product_name);
    assert.equal(result.report.exclusions.length, 0, item.product_name);
    assert.equal(result.report.ambiguousRows.length, 0, item.product_name);
    assert.equal(supabase.writes.length, 0);
  }
});

test("safe-create keeps reviewed-family negative safeguards fail-closed", async () => {
  const blockedCases = [
    {
      name: "bundle/free item",
      overrides: {
        product_name: "Efectiv Whey Protein 60 Serving 1.8kg Plus Free Shaker",
        slug: "efectiv-whey-protein-plus-free-shaker",
        brand: "Efectiv",
        category: "Whey Protein",
        product_format: "powder",
        evidence_format: "powder",
      },
      reportKey: "exclusions",
    },
    {
      name: "dated/BBE title",
      overrides: {
        product_name: "Efectiv Whey Protein 60 Serving 1.8kg BBE 08/26",
        slug: "efectiv-whey-protein-bbe",
        brand: "Efectiv",
        category: "Whey Protein",
        product_format: "powder",
        evidence_format: "powder",
      },
      reportKey: "exclusions",
    },
    {
      name: "unsupported unrelated category",
      overrides: {
        product_name: "Example Lifting Straps",
        slug: "example-lifting-straps",
        brand: "Example",
        category: "Accessories",
        product_format: "",
        evidence_format: "",
      },
      reportKey: "exclusions",
    },
    {
      name: "missing source URL identity",
      overrides: {
        product_name: "Efectiv Whey Protein 60 Serving 1.8kg",
        slug: "efectiv-whey-protein-missing-url",
        brand: "Efectiv",
        category: "Whey Protein",
        product_format: "powder",
        evidence_format: "powder",
        external_url: "",
        merchant_deep_link: "",
        aw_deep_link: "",
        affiliate_url: "",
        url: "",
      },
      reportKey: "invalidRows",
    },
    {
      name: "conflicting product format",
      overrides: {
        product_name: "Efectiv Whey Protein 60 Serving 1.8kg",
        slug: "efectiv-whey-protein-capsules",
        brand: "Efectiv",
        category: "Whey Protein",
        product_format: "capsule",
        evidence_format: "capsules",
      },
      reportKey: "exclusions",
    },
    {
      name: "unclear formula/version",
      overrides: {
        product_name: "HR Labs DEFIB V3 480g",
        slug: "hr-labs-defib-v3-480g",
        brand: "HR Labs",
        category: "Pre Workout",
        product_format: "powder",
        evidence_format: "powder",
      },
      reportKey: "exclusions",
    },
  ];

  for (const { name, overrides, reportKey } of blockedCases) {
    const supabase = createMockSupabase({
      retailers: [],
      products: [],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows(
      [baseSafeCreateFeedRow({
        ...overrides,
        external_name: overrides.product_name,
      })],
      { mode: "feed", safeCreate: true, dryRun: true }
    );

    assert.equal(result.report.approvedRows.length, 0, name);
    assert.equal(result.report[reportKey].length, 1, name);
    assert.equal(supabase.writes.length, 0);
  }

  const duplicateSupabase = createMockSupabase({
    retailers: [],
    products: [{
      id: "existing-whey",
      name: "Efectiv Whey Protein 60 Serving 1.8kg",
      slug: "existing-efectiv-whey-protein",
      brand: "Efectiv",
      category: "Whey Protein",
      gtin: null,
    }],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(duplicateSupabase);
  const duplicateResult = await runImportRows(
    [baseSafeCreateFeedRow({
      product_name: "Efectiv Whey Protein 60 Serving 1.8kg",
      slug: "efectiv-whey-protein-60-serving-1-8kg",
      brand: "Efectiv",
      category: "Whey Protein",
      product_format: "powder",
      evidence_format: "powder",
      external_name: "Efectiv Whey Protein 60 Serving 1.8kg",
    })],
    { mode: "feed", safeCreate: true, dryRun: true }
  );

  assert.equal(duplicateResult.report.approvedRows.length, 0);
  assert.equal(duplicateResult.report.invalidRows.length, 1);
  assert.match(duplicateResult.report.invalidRows[0].reasons.join(" "), /possible duplicate product/);
  assert.equal(duplicateSupabase.writes.length, 0);

  const duplicateVariantSupabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(duplicateVariantSupabase);
  const duplicateVariantRows = [
    baseSafeCreateFeedRow({
      product_name: "Efectiv Whey Protein 60 Serving 1.8kg",
      slug: "efectiv-whey-protein-60-serving-1-8kg",
      brand: "Efectiv",
      category: "Whey Protein",
      product_format: "powder",
      evidence_format: "powder",
      external_name: "Efectiv Whey Protein 60 Serving 1.8kg",
      external_product_id: "jons-product-1",
      external_variant_id: "jons-variant-1",
      price: "29.99",
    }),
    baseSafeCreateFeedRow({
      product_name: "Efectiv Whey Protein 60 Serving 1.8kg",
      slug: "efectiv-whey-protein-60-serving-1-8kg",
      brand: "Efectiv",
      category: "Whey Protein",
      product_format: "powder",
      evidence_format: "powder",
      external_name: "Efectiv Whey Protein 60 Serving 1.8kg",
      external_product_id: "jons-product-1",
      external_variant_id: "jons-variant-1",
      price: "31.99",
    }),
  ];
  const duplicateVariantResult = await runImportRows(duplicateVariantRows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(duplicateVariantResult.report.approvedRows.length, 0);
  assert.equal(duplicateVariantResult.report.invalidRows.length, 2);
  assert.equal(duplicateVariantSupabase.writes.length, 0);

  const brandConflict = assessVariantCompatibility(
    { product_name: "Apex Formulas Cream of Oats 2kg", brand: "Wrong Brand", product_format: "powder" },
    { name: "Apex Formulas Cream of Oats 2kg", brand: "Apex Formulas", product_format: "powder" }
  );
  assert.equal(brandConflict.compatible, false);
  assert(brandConflict.reasons.includes("brand conflict"));

  const sizeConflict = assessVariantCompatibility(
    { product_name: "Efectiv Whey Protein 1kg", brand: "Efectiv", product_format: "powder" },
    { name: "Efectiv Whey Protein 60 Serving 1.8kg", brand: "Efectiv", product_format: "powder" }
  );
  assert.equal(sizeConflict.compatible, false);
  assert(sizeConflict.reasons.includes("size conflict"));
});

test("safe-create dry-run reports planned rows instead of skipped approved rows", async () => {
  const safeSupabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(safeSupabase);

  const safeResult = await runImportRows([baseSafeCreateFeedRow()], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(safeResult.planned, 1);
  assert.equal(safeResult.skipped, 0);
  assert.equal(safeSupabase.writes.length, 0);

  const matchOnlySupabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(matchOnlySupabase);

  const matchOnlyResult = await runImportRows([baseSafeCreateFeedRow()], {
    mode: "feed",
    dryRun: true,
  });

  assert.equal(matchOnlyResult.planned, 0);
  assert.equal(matchOnlyResult.skipped, 1);
  assert.equal(matchOnlySupabase.writes.length, 0);
});

test("Simply Supplements sample-shaped safe-create rows still approve twenty rows", async () => {
  const productNames = [
    "Vitamin C 500mg Capsules",
    "Immunity Support with Vitamin C, Vitamin D & Zinc",
    "Multivitamins A,B,C,D & E 100% NRV",
    "Vitamin D3 Tablets 2,000iu",
    "Gentle Vitamin C 1000mg Capsules",
    "Glucosamine Sulphate 500mg",
    "Glucosamine Sulphate 1,000mg - Tablets",
    "Vitamin B Complex Tablets",
    "Zinc Tablets 15mg",
    "Cod Liver Oil Capsules 550mg",
    "Omega 3 Capsules 500mg",
    "Omega 3 for Kids 500mg",
    "Selenium 220mcg with Multivitamins & Iron",
    "Folic Acid 400mcg",
    "Glucosamine 1,000mg with Vitamin C Tablets",
    "Potassium Chloride 1000mg",
    "Biotin Tablets 10,000mcg",
    "Chewable Calcium & Vitamin D3 Tablets",
    "Cod Liver Oil Capsules 1,000mg",
    "Max Strength Glucosamine Sulphate 1858mg 2KCl",
  ];
  const rows = productNames.map((product_name, index) =>
    baseSafeCreateFeedRow({
      product_name,
      external_name: product_name,
      slug: `simply-sample-${index + 1}`,
      category: index === 5 || index === 6 || index === 14 || index === 15 || index === 19
        ? "Health Supplements"
        : "Vitamins",
      external_gtin: `505604951${String(1000 + index).padStart(4, "0")}`,
      external_id: `C${100 + index}`,
      merchant_product_id: `C${100 + index}`,
      merchant_deep_link: `https://www.simplysupplements.co.uk/products/sample-${index + 1}`,
      external_url: `https://www.simplysupplements.co.uk/products/sample-${index + 1}`,
      direct_url: `https://www.simplysupplements.co.uk/products/sample-${index + 1}`,
      aw_deep_link: `https://www.awin1.com/pclick.php?p=${45010750000 + index}&a=2973875&m=5959`,
      affiliate_url: `https://www.awin1.com/pclick.php?p=${45010750000 + index}&a=2973875&m=5959`,
      url: `https://www.awin1.com/pclick.php?p=${45010750000 + index}&a=2973875&m=5959`,
      description: `${product_name} capsules tablets supplement`,
      evidence_name: product_name,
      evidence_size: product_name,
      evidence_format: product_name,
    })
  );
  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows(rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 20);
  assert.equal(result.report.ambiguousRows.length, 0);
  assert.equal(result.planned, 20);
  assert.equal(result.skipped, 0);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create writes direct retailer URL to mapping and affiliate URL to offer", async () => {
  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const row = baseSafeCreateFeedRow();
  const result = await runImportRows([row], {
    mode: "feed",
    safeCreate: true,
  });
  const mappingWrite = supabase.writes.find(
    (write) => write.table === "retailer_products"
  );
  const offerWrite = supabase.writes.find((write) => write.table === "offers");
  const productWrite = supabase.writes.find((write) => write.table === "products");

  assert.equal(result.successful, 1);
  assert.equal(getRetailerProductUrl(row), row.merchant_deep_link);
  assert.equal(getOfferUrl(row), row.aw_deep_link);
  assert.equal(mappingWrite.payload.external_url, row.merchant_deep_link);
  assert.equal(mappingWrite.payload.external_gtin, row.external_gtin);
  assert.equal(offerWrite.payload.url, row.aw_deep_link);
  assert.equal(offerWrite.payload.shipping_cost, 1.99);
  assert.equal(offerWrite.payload.total_price, 6.98);
  assert.equal(productWrite.payload.gtin, null);
});

test("safe-create blocks excluded and unsafe rows", async () => {
  const cases = [
    { product_name: "CBD Oil Capsules", description: "CBD supplement" },
    { product_name: "Dog Multivitamin Tablets", description: "pet vitamins" },
    { product_name: "Magnesium Massage Gel", description: "topical massage gel" },
    { product_name: "Vitamin D Blood Test Kit", description: "medical test kit" },
    { aw_deep_link: "", affiliate_url: "", url: "" },
    { merchant_deep_link: "", external_url: "", direct_url: "" },
  ];

  for (const overrides of cases) {
    const supabase = createMockSupabase({
      retailers: [],
      products: [],
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows([baseSafeCreateFeedRow(overrides)], {
      mode: "feed",
      safeCreate: true,
    });

    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(supabase.writes.length, 0);
  }
});

test("feed collision group produces zero writes and is order independent", async () => {
  const rows = [
    baseFeedRow(),
    baseFeedRow({
      product_name: "BioTech USA Iso Whey Zero 1816g Vanilla powder",
      url: "https://retailer.test/iso-whey-zero-vanilla",
      gtin: "0001234567891",
    }),
  ];

  for (const orderedRows of [rows, [...rows].reverse()]) {
    const supabase = createMockSupabase();
    setSupabaseForTests(supabase);

    const result = await runImportRows(orderedRows, { mode: "feed" });

    assert.equal(result.report.collisionGroups.length, 1);
    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(result.report.externalGtinStoredOrUpdated.length, 0);
    assert.equal(result.report.productGtinBlocked.length, 0);
    assert.equal(supabase.writes.length, 0);
  }
});

test("no writes occur before complete feed preflight", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  await runImportRows([baseFeedRow({ gtin: "" })], { mode: "feed" });

  const firstWrite = supabase.operations.findIndex((operation) => operation.type === "rpc");
  const readsBeforeFirstWrite = supabase.operations
    .slice(0, firstWrite)
    .filter((operation) => operation.type === "read");

  assert(firstWrite > -1);
  assert(readsBeforeFirstWrite.length >= 3);
});

test("conflicting verified product GTIN produces zero product GTIN update", async () => {
  const supabase = createMockSupabase({
    products: [
      {
        id: "p1",
        name: "BioTech USA Iso Whey Zero 1816g powder",
        brand: "BioTech USA",
        category: "Whey Protein",
        gtin: "existing-gtin",
        slug: "biotech-usa-iso-whey-zero-1816g",
      },
    ],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows(
    [baseFeedRow({ product_gtin_verified: "true", gtin: "different-gtin" })],
    { mode: "feed" }
  );

  assert.equal(result.report.gtinConflicts.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("identical existing product GTIN is accepted unchanged", async () => {
  const supabase = createMockSupabase({
    products: [
      {
        id: "p1",
        name: "BioTech USA Iso Whey Zero 1816g powder",
        brand: "BioTech USA",
        category: "Whey Protein",
        gtin: "0001234567890",
        slug: "biotech-usa-iso-whey-zero-1816g",
      },
    ],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows(
    [baseFeedRow({ product_gtin_verified: "true" })],
    { mode: "feed" }
  );
  assert.equal(result.report.gtinConflicts.length, 0);
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(
    supabase.writes.some(
      (write) => write.table === "products" && write.operation === "update"
    ),
    false
  );
});

test("existing canonical product is never updated by a canonical retailer feed", async () => {
  const existingProduct = {
    id: "p1",
    name: "BioTech USA Iso Whey Zero 1816g powder",
    slug: "biotech-usa-iso-whey-zero-1816g",
    brand: "BioTech USA",
    category: "Whey Protein",
    servings: 50,
    description: "Existing canonical description",
    image: "https://canonical.test/existing.jpg",
    price: 44.99,
    gtin: "0001234567890",
    net_weight_g: 1816,
    net_volume_ml: 500,
    serving_count_verified: 50,
    serving_size_g: 36,
    serving_size_ml: 10,
    protein_per_serving_g: 25,
    creatine_per_serving_g: 3,
    unit_count: 60,
    unit_type: "scoop",
    product_format: "powder",
    unit_pricing_verified: true,
    nutrition_verified: true,
  };
  const supabase = createMockSupabase({
    products: [{ ...existingProduct }],
  });
  setSupabaseForTests(supabase);

  await runImportRows(
    [baseFeedRow({ description: "", image: "https://retailer.test/new.jpg", price: "29.99" })],
    { mode: "feed" }
  );

  assert.equal(
    supabase.writes.some(
      (write) => write.table === "products" && write.operation === "update"
    ),
    false
  );
  assert.deepEqual(supabase.tables.products[0], existingProduct);
  assert.equal(supabase.tables.retailer_products.length, 1);
  assert.equal(supabase.tables.retailer_products[0].external_gtin, "0001234567890");
  assert.equal(supabase.tables.offers.length, 1);
  assert.equal(supabase.tables.offers[0].price, 29.99);
  assert.equal(supabase.tables.price_history.length, 1);
  assert.equal(supabase.tables.price_history[0].price, 29.99);
});

test("new product create keeps validated metrics but isolates retailer GTIN", async () => {
  const supabase = createMockSupabase({ products: [] });
  setSupabaseForTests(supabase);

  await runImportRows(
    [
      baseSafeCreateFeedRow({
        gtin: "5056049515772",
        external_gtin: "5056049515772",
        product_gtin_verified: "true",
        net_weight_g: "60",
        serving_count_verified: "60",
        serving_size_g: "1",
        protein_per_serving_g: "0.5",
        creatine_per_serving_g: "0.2",
        unit_count: "60",
        unit_type: "capsule",
        product_format: "capsule",
        unit_pricing_verified: "true",
        nutrition_verified: "true",
      }),
    ],
    { mode: "feed", safeCreate: true }
  );

  const productInsert = supabase.writes.find(
    (write) => write.table === "products" && write.operation === "insert"
  );

  assert(productInsert);
  assert.equal(productInsert.payload.gtin, null);
  assert.equal(productInsert.payload.net_weight_g, 60);
  assert.equal(productInsert.payload.serving_count_verified, 60);
  assert.equal(productInsert.payload.product_format, "capsule");
  assert.equal(productInsert.payload.unit_pricing_verified, true);
  assert.equal(productInsert.payload.nutrition_verified, true);
});

test("existing mapping stores compatible external_gtin", async () => {
  const supabase = createMockSupabase({
    retailer_products: [
      {
        id: "rp1",
        retailer_id: "r1",
        product_id: "p1",
        product_variant_id: "default-variant-1",
        external_url: "https://retailer.test/iso-whey-zero-chocolate",
        external_gtin: null,
      },
    ],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseFeedRow()], { mode: "feed" });

  assert.equal(result.report.externalGtinStoredOrUpdated.length, 1);
  assert.equal(result.report.retailerProductsToUpdate.length, 1);
  assert.deepEqual(
    result.report.retailerProductsToUpdate[0].changes.external_gtin,
    { before: null, after: "0001234567890" }
  );
  assert.equal(result.report.retailerProductsUnchanged.length, 0);
  assert.equal(
    supabase.writes.some(
      (write) =>
        write.table === "retailer_products" &&
        write.payload.external_gtin === "0001234567890"
    ),
    true
  );
});

test("conflicting existing external_gtin is blocked", async () => {
  const supabase = createMockSupabase({
    retailer_products: [
      {
        retailer_id: "r1",
        product_id: "p1",
        external_url: "https://retailer.test/iso-whey-zero-chocolate",
        external_gtin: "existing-external-gtin",
      },
    ],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseFeedRow()], { mode: "feed" });

  assert.equal(result.report.externalGtinConflicts.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("repeated identical feed rows are deduplicated and reruns are idempotent", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  const rows = [baseFeedRow({ gtin: "" }), baseFeedRow({ gtin: "" })];
  const first = await runImportRows(rows, { mode: "feed" });
  const writesAfterFirstRun = supabase.writes.length;
  const second = await runImportRows(rows, { mode: "feed" });

  assert.equal(first.report.deduplicatedRows.length, 1);
  assert.equal(first.report.approvedRows.length, 1);
  assert.equal(second.report.deduplicatedRows.length, 1);
  assert.equal(second.report.approvedRows.length, 1);
  assert.equal(supabase.writes.length, writesAfterFirstRun);
  assert.equal(supabase.tables.offers.length, 1);
  assert.equal(
    supabase.writes.some(
      (write) => write.table === "products" && write.operation === "update"
    ),
    false
  );
});

test("invalid feed prices produce zero writes", async () => {
  await assertInvalidFeedRowHasZeroWrites({ price: undefined });
  await assertInvalidFeedRowHasZeroWrites({ price: "" });
  await assertInvalidFeedRowHasZeroWrites({ price: "0" });
  await assertInvalidFeedRowHasZeroWrites({ price: "-1" });
  await assertInvalidFeedRowHasZeroWrites({ price: "NaN" });
  await assertInvalidFeedRowHasZeroWrites({ price: "Infinity" });
});

test("invalid feed shipping produces zero writes", async () => {
  await assertInvalidFeedRowHasZeroWrites({ shipping_cost: "NaN" });
  await assertInvalidFeedRowHasZeroWrites({ shipping_cost: "Infinity" });
  await assertInvalidFeedRowHasZeroWrites({ shipping_cost: "-1" });
  await assertInvalidFeedRowHasZeroWrites({
    shipping_cost: undefined,
    delivery_cost: "NaN",
  });
});

test("unknown feed shipping remains allowed", async () => {
  for (const shipping_cost of [undefined, "", null]) {
    const supabase = createMockSupabase();
    setSupabaseForTests(supabase);

    const result = await runImportRows([baseFeedRow({ gtin: "", shipping_cost })], {
      mode: "feed",
    });

    assert.equal(result.report.invalidRows.length, 0);
    assert.equal(result.report.approvedRows.length, 1);
    assert(supabase.writes.length > 0);
  }
});

test("existing offer keeps known shipping when feed shipping is unknown", async () => {
  const supabase = createMockSupabase({
    retailer_products: [{
      id: "rp1", retailer_id: "r1", product_id: "p1",
      product_variant_id: "default-variant-1",
      external_url: baseFeedRow().url, external_gtin: null,
    }],
    offers: [
      {
        id: "o1",
        product_id: "p1",
        retailer_id: "r1",
        product_variant_id: "default-variant-1",
        retailer_product_id: "rp1",
        price: 10,
        shipping_cost: 2.99,
        total_price: 12.99,
      },
    ],
  });
  setSupabaseForTests(supabase);

  await runImportRows(
    [baseFeedRow({ price: "10", shipping_cost: undefined, delivery_cost: "", gtin: "" })],
    { mode: "feed" }
  );

  const historyWrites = supabase.writes.filter(
    (write) => write.table === "price_history"
  );

  assert.equal(supabase.tables.offers[0].shipping_cost, 2.99);
  assert.equal(supabase.tables.offers[0].total_price, 12.99);
  assert.equal(historyWrites.length, 0);
});

test("existing offer records explicit shipping changes including free delivery", async () => {
  for (const [shipping_cost, expectedTotal] of [["0", 10], ["1.49", 11.49]]) {
    const supabase = createMockSupabase({
      retailer_products: [{
        id: "rp1", retailer_id: "r1", product_id: "p1",
        product_variant_id: "default-variant-1",
        external_url: baseFeedRow().url, external_gtin: null,
      }],
      offers: [
        {
          id: "o1",
          product_id: "p1",
          retailer_id: "r1",
          product_variant_id: "default-variant-1",
          retailer_product_id: "rp1",
          price: 10,
          shipping_cost: 2.99,
          total_price: 12.99,
        },
      ],
    });
    setSupabaseForTests(supabase);

    await runImportRows(
      [baseFeedRow({ price: "10", shipping_cost, gtin: "" })],
      { mode: "feed" }
    );

    const offerUpdate = supabase.writes.find(
      (write) => write.table === "offers" && write.operation === "update"
    );
    const historyWrite = supabase.writes.find(
      (write) => write.table === "price_history"
    );

    assert.equal(offerUpdate.payload.shipping_cost, Number(shipping_cost));
    assert.equal(offerUpdate.payload.total_price, expectedTotal);
    assert.equal(historyWrite.payload.shipping_cost, Number(shipping_cost));
    assert.equal(historyWrite.payload.total_price, expectedTotal);
  }
});

test("new offer without shipping keeps null shipping and total", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  await runImportRows(
    [baseFeedRow({ shipping_cost: undefined, delivery_cost: "", gtin: "" })],
    { mode: "feed" }
  );

  const offerInsert = supabase.writes.find(
    (write) => write.table === "offers" && write.operation === "insert"
  );

  assert.equal(offerInsert.payload.shipping_cost, null);
  assert.equal(offerInsert.payload.total_price, null);
});

test("Simply Supplements blank delivery is inferred from retailer policy", async () => {
  const cases = [
    { price: "4.99", expectedShipping: 1.99, expectedTotal: 6.98 },
    { price: "19.99", expectedShipping: 1.99, expectedTotal: 21.98 },
    { price: "20.00", expectedShipping: 0, expectedTotal: 20 },
    { price: "23.99", expectedShipping: 0, expectedTotal: 23.99 },
    { price: "25.00", expectedShipping: 0, expectedTotal: 25 },
  ];

  for (const { price, expectedShipping, expectedTotal } of cases) {
    const row = baseFeedRow({
      retailer_name: "Simply Supplements",
      retailer_website: "https://www.simplysupplements.co.uk",
      merchant_id: "5959",
      merchant_name: "Simply Supplements",
      price,
      shipping_cost: undefined,
      delivery_cost: "",
      gtin: "",
    });
    const supabase = createMockSupabase({
      retailers: [
        { id: "r1", name: "Simply Supplements", slug: "simply-supplements" },
      ],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows([row], { mode: "feed" });
    const offerWrite = supabase.writes.find((write) => write.table === "offers");

    assert.equal(result.report.shippingInferredFromPolicy.length, 1);
    assert.equal(
      result.report.shippingInferredFromPolicy[0].reason,
      "shipping inferred from retailer policy"
    );
    assert.equal(offerWrite.payload.shipping_cost, expectedShipping);
    assert.equal(offerWrite.payload.total_price, expectedTotal);
    assert.notEqual(offerWrite.payload.total_price, 0);
  }
});

test("other retailer blank delivery does not infer shipping", () => {
  const result = normalizeShippingForImport(
    baseFeedRow({ shipping_cost: undefined, delivery_cost: "" }),
    "feed"
  );

  assert.equal(result.shippingInferredFromPolicy, false);
  assert.equal(result.row.shipping_cost, null);
});

test("valid feed delivery_cost overrides inferred Simply Supplements rule", () => {
  const result = normalizeShippingForImport(
    baseFeedRow({
      retailer_name: "Simply Supplements",
      merchant_id: "5959",
      merchant_name: "Simply Supplements",
      price: "25.00",
      shipping_cost: undefined,
      delivery_cost: "2.49",
    }),
    "feed"
  );

  assert.equal(result.shippingInferredFromPolicy, false);
  assert.equal(result.row.shipping_cost, 2.49);
});

test("price history total is null when shipping is unknown", async () => {
  assert.equal(priceHistoryTotal("19.99", null), null);
  assert.equal(priceHistoryTotal("19.99", ""), null);
  assert.equal(priceHistoryTotal("19.99", 0), 19.99);

  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  await runImportRows(
    [baseFeedRow({ gtin: "", shipping_cost: undefined, delivery_cost: "" })],
    { mode: "feed" }
  );

  const historyWrite = supabase.writes.find(
    (write) => write.table === "price_history"
  );
  const offerWrite = supabase.writes.find((write) => write.table === "offers");

  assert.equal(offerWrite.payload.shipping_cost, null);
  assert.equal(offerWrite.payload.total_price, null);
  assert.equal(historyWrite.payload.shipping_cost, null);
  assert.equal(historyWrite.payload.total_price, null);
});

test("manual import offer total_price uses known shipping", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  await runImportRows([baseFeedRow({ shipping_cost: "2.50" })]);

  const offerWrite = supabase.writes.find((write) => write.table === "offers");
  const historyWrite = supabase.writes.find(
    (write) => write.table === "price_history"
  );

  assert.equal(offerWrite.payload.total_price, 32.49);
  assert.equal(historyWrite.payload.total_price, 32.49);
  assert.notEqual(offerWrite.payload.total_price, 0);
});

test("additional variant conflicts are blocked", () => {
  const sizeConflict = assessVariantCompatibility(
    { product_name: "Test Product 1.8kg powder", brand: "Test" },
    { name: "Test Product 2kg powder", brand: "Test" }
  );
  const formatConflict = assessVariantCompatibility(
    { product_name: "Test Product 60 capsules", brand: "Test" },
    { name: "Test Product 120 tablets", brand: "Test" }
  );
  const liquidPowderConflict = assessVariantCompatibility(
    { product_name: "Test Product liquid 500ml", brand: "Test" },
    { name: "Test Product powder 500g", brand: "Test" }
  );

  assert.equal(sizeConflict.compatible, false);
  assert(sizeConflict.reasons.includes("size conflict"));
  assert.equal(formatConflict.compatible, false);
  assert(formatConflict.reasons.includes("format conflict"));
  assert.equal(liquidPowderConflict.compatible, false);
  assert(liquidPowderConflict.reasons.includes("size conflict"));
  assert(liquidPowderConflict.reasons.includes("format conflict"));
});

test("feed dry-run performs zero writes", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  await runImportRows([baseFeedRow({ gtin: "" })], {
    mode: "feed",
    dryRun: true,
  });

  assert.equal(supabase.writes.length, 0);
});

test("manual import attaches an offer to an existing product without creating a product", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseFeedRow({ gtin: "manual-retailer-gtin" })], {
    mode: "manual",
  });

  assert.equal(result.successful, 1);
  assert.equal(supabase.writes.some((write) => write.table === "products"), false);
  assert.equal(supabase.writes.some((write) => write.table === "retailer_products"), true);
  assert.equal(supabase.writes.some((write) => write.table === "offers"), true);
  assert.equal(supabase.writes.some((write) => write.table === "price_history"), true);
});

test("manual import blocks an unknown canonical product before all writes", async () => {
  const supabase = createMockSupabase({
    retailers: [],
    products: [],
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRows([baseFeedRow({ gtin: "manual-gtin" })], {
    mode: "manual",
  });

  assert.equal(result.successful, 0);
  assert.equal(result.failed, 1);
  assert.match(result.report.blockedRows[0].reason, /existing canonical product/i);
  assert.equal(result.blockedRows.length, 1);
  assert.match(result.blockedRows[0].block_reason, /existing canonical product/i);
  assert.equal(supabase.writes.length, 0);
});

async function resolveDefaultFixture(rowOverrides, productVariants, seedOverrides = {}) {
  const row = baseFeedRow({ gtin: "", ...rowOverrides });
  const product = {
    id: "p1", name: row.product_name, slug: row.slug, brand: row.brand,
    category: row.category, product_format: row.product_format || null, gtin: null,
  };
  const supabase = createMockSupabase({
    ...seedOverrides,
    products: [product],
    product_variants: productVariants,
  });
  setSupabaseForTests(supabase);
  return runImportRows([row], { mode: "feed", dryRun: true });
}

function defaultVariant(overrides = {}) {
  return {
    id: "pv-default", product_id: "p1", flavour_code: null, flavour_label: null,
    size_value: null, size_unit: null, pack_count: null, product_format: null,
    is_active: true, is_default: true, ...overrides,
  };
}

test("KIOR-like pack_count 1 capsule evidence resolves the neutral default", async () => {
  const result = await resolveDefaultFixture(
    { product_name: "KIOR Daily Capsules", slug: "kior-daily-capsules", brand: "KIOR", pack_count: "1", product_format: "capsule" },
    [defaultVariant()]
  );
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.id, "pv-default");
});

test("Fit House-like format-only evidence resolves one neutral default", async () => {
  const result = await resolveDefaultFixture(
    { product_name: "Fit House Creatine Powder", slug: "fit-house-creatine", brand: "Fit House", product_format: "powder", pack_count: "1" },
    [defaultVariant()]
  );
  assert.equal(result.report.approvedRows.length, 1);
});

test("Fit House Barebells milkshake resolves ready_to_drink canonical variant", async () => {
  const chocolate330 = {
    ...defaultVariant({ id: "pv-barebells-chocolate", is_default: false }),
    variant_key: "chocolate-330ml",
    display_name: "Chocolate / 330ml",
    flavour_code: "chocolate",
    flavour_label: "Chocolate",
    size_value: 330,
    size_unit: "ml",
    pack_count: 1,
    product_format: "ready_to_drink",
  };
  const result = await resolveDefaultFixture(
    {
      product_name: "Barebells High Protein Milkshake 330ml",
      slug: "barebells-high-protein-milkshake-330ml",
      brand: "Barebells",
      category: "Protein Bars",
      external_options: JSON.stringify({ Flavor: "Chocolate" }),
      variant_name: "Chocolate / 330ml",
      size: "330ml",
      size_unit: "",
      flavour: "Chocolate",
      product_format: "",
      pack_count: "1",
    },
    [defaultVariant(), chocolate330]
  );
  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.id, "pv-barebells-chocolate");
});

test("Batch P Critical Cookie box shares its eBay parent only for the owner-approved exact variation", () => {
  const input = {
    retailer: { slug: "ebay-uk" },
    externalProductId: "406431647826",
    externalVariantId: "v1|406431647826|676750282319",
    row: {
      product_id: "468",
      product_variant_id: "2710",
      external_url: "https://www.ebay.co.uk/itm/406431647826?var=676750282319",
      external_options: JSON.stringify({ Size: "73g", Flavour: "Salted Caramel" }),
    },
    parentPeers: [{
      external_product_id: "406431647826",
      external_variant_id: "v1|406431647826|676750282312",
      external_url: "https://www.ebay.co.uk/itm/406431647826?var=676750282312",
    }],
  };
  assert.equal(isExactEbayCrossProductParentVariant(input), true);
  assert.equal(isExactEbayCrossProductParentVariant({
    ...input,
    externalVariantId: "v1|406431647826|676750282318",
    row: {
      ...input.row,
      external_variant_id: "v1|406431647826|676750282318",
      external_url: "https://www.ebay.co.uk/itm/406431647826?var=676750282318",
    },
  }), false);
});

test("Batch R cross-product parent exceptions are exact to Prolific and Chocolate Chip variations", () => {
  const parentPeers = [{
    external_product_id: "406431647826",
    external_variant_id: "v1|406431647826|676750282312",
    external_url: "https://www.ebay.co.uk/itm/406431647826?var=676750282312",
  }];
  const critical = {
    retailer: { slug: "ebay-uk" },
    externalProductId: "406431647826",
    externalVariantId: "v1|406431647826|676750282318",
    row: {
      product_id: "468", product_variant_id: "2697",
      external_url: "https://www.ebay.co.uk/itm/406431647826?var=676750282318",
      external_options: JSON.stringify({ Size: "73g", Flavour: "Chocolate Chip" }),
    },
    parentPeers,
  };
  assert.equal(isExactEbayCrossProductParentVariant(critical), true);
  assert.equal(isExactEbayCrossProductParentVariant({ ...critical, row: { ...critical.row, product_variant_id: "2710" } }), false);

  const prolific = {
    retailer: { slug: "ebay-uk" },
    externalProductId: "167879148689",
    externalVariantId: "v1|167879148689|467421651920",
    row: {
      product_id: "24", product_variant_id: "1583",
      external_url: "https://www.ebay.co.uk/itm/167879148689?var=467421651920",
      external_options: JSON.stringify({ Size: "280g", Flavour: "Raspberry Lemonade" }),
    },
    parentPeers: [{ external_product_id: "167879148689", external_variant_id: "v1|167879148689|467421651919", external_url: "https://www.ebay.co.uk/itm/167879148689?var=467421651919" }],
  };
  assert.equal(isExactEbayCrossProductParentVariant(prolific), true);
  assert.equal(isExactEbayCrossProductParentVariant({ ...prolific, externalVariantId: "v1|167879148689|467421651921" }), false);
});

test("Predators Gear CM3 cross-product parent exception is exact and requires the live 500g anchor", () => {
  const anchor = {
    product_id: "1067",
    product_variant_id: "2250",
    external_product_id: "8594181607503",
    external_variant_id: "8594181607509",
    external_url: "https://predatorsgear.co.uk/?p=8594181607503",
    external_options: { Size: "500g", Flavour: "White Cola" },
  };
  const input = {
    retailer: { slug: "predators-gear" },
    externalProductId: "8594181607503",
    externalVariantId: "8594181607979",
    row: {
      product_id: "361",
      product_variant_id: "1694",
      external_url: "https://predatorsgear.co.uk/supplements-vitamins-shop/creatine-cm3/",
      external_options: JSON.stringify({ Size: "250g", Flavour: "Pink Grapefruit" }),
    },
    parentPeers: [anchor],
  };
  assert.equal(isExactPredatorsGearCrossProductParentVariant(input), true);
  assert.equal(isExactPredatorsGearCrossProductParentVariant({
    ...input,
    row: { ...input.row, product_variant_id: "1043" },
  }), false);
  assert.equal(isExactPredatorsGearCrossProductParentVariant({
    ...input,
    row: { ...input.row, external_options: JSON.stringify({ Size: "500g", Flavour: "Pink Grapefruit" }) },
  }), false);
  assert.equal(isExactPredatorsGearCrossProductParentVariant({
    ...input,
    parentPeers: [{ ...anchor, product_variant_id: "999" }],
  }), false);
  assert.equal(isExactPredatorsGearCrossProductParentVariant({
    ...input,
    retailer: { slug: "another-retailer" },
  }), false);

  const pineapple = {
    ...input,
    externalVariantId: "8594181607980",
    row: {
      ...input.row,
      product_variant_id: "1043",
      external_options: JSON.stringify({ Size: "250g", Flavour: "Fresh Pineapple" }),
    },
  };
  assert.equal(isExactPredatorsGearCrossProductParentVariant(pineapple), true);
  assert.equal(isExactPredatorsGearCrossProductParentVariant({
    ...pineapple,
    row: {
      ...pineapple.row,
      external_options: JSON.stringify({ Size: "250g", Flavour: "Pineapple" }),
    },
  }), false);
  assert.equal(isExactPredatorsGearCrossProductParentVariant({
    ...pineapple,
    parentPeers: [anchor, {
      product_id: "361",
      product_variant_id: "1694",
      external_product_id: "8594181607503",
      external_variant_id: "8594181607979",
      external_url: "https://predatorsgear.co.uk/supplements-vitamins-shop/creatine-cm3/",
      external_options: { Size: "250g", Flavour: "Pink Grapefruit" },
    }],
  }), true);
  assert.equal(isExactPredatorsGearCrossProductParentVariant({
    ...input,
    parentPeers: [{
      product_id: "999",
      product_variant_id: "999",
      external_product_id: "8594181607503",
      external_variant_id: "unknown",
      external_url: input.row.external_url,
      external_options: { Size: "250g", Flavour: "Unknown" },
    }],
  }), false);
});

test("Batch R Animal Pak treats 44 packs as units inside one retail pack only for the exact approved item", () => {
  const row = {
    product_id: "1104", product_variant_id: "2395", external_product_id: "235526727416",
    external_variant_id: "v1|235526727416|0", external_url: "https://www.ebay.co.uk/itm/235526727416",
    variant_name: "Unflavoured / 44 packs", pack_count: "1", flavour: "Unflavoured", product_format: "pack",
  };
  assert.equal(isExactEbayBatchRAnimalPakUnitCount(row), true);
  assert.equal(collectCanonicalVariantEvidence(row).packCount, 1);
  assert.equal(isExactEbayBatchRAnimalPakUnitCount({ ...row, external_variant_id: "v1|235526727417|0" }), false);
  assert.throws(() => collectCanonicalVariantEvidence({ ...row, product_id: "999" }), /conflicting variant evidence: pack count/);
});

test("an explicit canonical variant ID may use its exact flavour label when a legacy flavour code is stale", async () => {
  const saltedCaramel = {
    ...defaultVariant({ id: "2710", is_default: false }),
    variant_key: "salted-caramel-73g-12-pack",
    display_name: "Salted Caramel Box of 12 / 73g",
    flavour_code: "salted-caramel-85g-12-pack",
    flavour_label: "Salted Caramel",
    size_value: 73,
    size_unit: "g",
    pack_count: 12,
    product_format: "snack",
  };
  const exact = await resolveDefaultFixture(
    {
      product_name: "Critical Cookie 12 x 73g",
      slug: "critical-cookie-12-x-85g",
      brand: "Applied Nutrition",
      category: "Protein Bars",
      product_variant_id: "2710",
      variant_name: "Salted Caramel Box of 12 / 73g",
      flavour: "Salted Caramel",
      size: "73",
      size_unit: "g",
      pack_count: "12",
      product_format: "snack",
      external_options: JSON.stringify({ Flavour: "Salted Caramel", Size: "73g" }),
    },
    [defaultVariant(), saltedCaramel]
  );
  assert.equal(exact.report.blockedRows.length, 0, JSON.stringify(exact.report.blockedRows));
  assert.equal(exact.report.approvedRows[0].importPlan.product_variant.id, "2710");

  const exactExisting = await resolveDefaultFixture(
    {
      product_name: "Critical Cookie 12 x 73g",
      slug: "critical-cookie-12-x-85g",
      brand: "Applied Nutrition",
      category: "Protein Bars",
      product_id: "p1",
      product_variant_id: "2710",
      variant_name: "Salted Caramel Box of 12 / 73g",
      flavour: "Salted Caramel",
      size: "73",
      size_unit: "g",
      pack_count: "12",
      product_format: "snack",
      external_product_id: "406431647826",
      external_variant_id: "v1|406431647826|676750282319",
      external_options: JSON.stringify({ Flavour: "Salted Caramel", Size: "73g" }),
    },
    [defaultVariant(), saltedCaramel],
    {
      retailer_products: [{
        id: "rp-critical-cookie",
        retailer_id: "r1",
        product_id: "p1",
        product_variant_id: "2710",
        external_product_id: "406431647826",
        external_variant_id: "v1|406431647826|676750282319",
        external_url: "https://retailer.test/iso-whey-zero-chocolate",
      }],
    }
  );
  assert.equal(exactExisting.report.blockedRows.length, 0, JSON.stringify(exactExisting.report.blockedRows));
  assert.equal(exactExisting.report.approvedRows[0].importPlan.product_variant.id, "2710");
  assert.equal(exactExisting.report.approvedRows[0].importPlan.retailer_product.action, "update");

  const unpinned = await resolveDefaultFixture(
    {
      product_name: "Critical Cookie 12 x 73g",
      slug: "critical-cookie-12-x-85g",
      brand: "Applied Nutrition",
      category: "Protein Bars",
      variant_name: "Salted Caramel Box of 12 / 73g",
      flavour: "Salted Caramel",
      size: "73",
      size_unit: "g",
      pack_count: "12",
      product_format: "snack",
      external_options: JSON.stringify({ Flavour: "Salted Caramel", Size: "73g" }),
    },
    [defaultVariant(), saltedCaramel]
  );
  assert.equal(unpinned.report.approvedRows.length, 0);
  assert.match(unpinned.report.blockedRows[0].reason, /missing canonical product_variant/i);
});

test("exact reviewed PER4M 12 x 62g bar family passes the final safe-create guard", () => {
  assert.deepEqual(getSafeCreateExclusionReasons({
    product_name: "PER4M Protein Bars Box of 12 x 62g",
    category: "Protein Bars",
    product_format: "bar",
    size: "62",
    size_unit: "g",
  }), []);
});

test("reviewed bar guard remains exact and blocks wrong format or unrelated bars", () => {
  assert.deepEqual(getSafeCreateExclusionReasons({
    product_name: "PER4M Protein Bars Box of 12 x 62g",
    category: "Protein Bars",
    product_format: "powder",
    size: "62",
    size_unit: "g",
  }), ["unsupported reviewed product format"]);
  assert.deepEqual(getSafeCreateExclusionReasons({
    product_name: "Unreviewed Protein Bars Box of 12 x 62g",
    category: "Protein Bars",
    product_format: "bar",
    size: "62",
    size_unit: "g",
  }), ["category is not allowed for safe-create"]);
});

test("liquid evidence still blocks a powder canonical variant", async () => {
  const chocolatePowder = {
    ...defaultVariant({ id: "pv-chocolate-powder", is_default: false }),
    variant_key: "chocolate-330ml",
    display_name: "Chocolate / 330ml",
    flavour_code: "chocolate",
    flavour_label: "Chocolate",
    size_value: 330,
    size_unit: "ml",
    pack_count: 1,
    product_format: "powder",
  };
  const result = await resolveDefaultFixture(
    {
      product_name: "Barebells High Protein Milkshake 330ml",
      slug: "barebells-high-protein-milkshake-330ml",
      brand: "Barebells",
      category: "Protein Bars",
      external_options: JSON.stringify({ Flavor: "Chocolate" }),
      variant_name: "Chocolate / 330ml",
      size: "330ml",
      size_unit: "",
      flavour: "Chocolate",
      product_format: "",
      pack_count: "1",
    },
    [defaultVariant(), chocolatePowder]
  );
  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.blockedRows.length, 1);
  assert.match(result.report.blockedRows[0].reason, /format conflict|canonical product_variant/i);
});

test("default fallback is fail-closed for non-default, missing, and duplicate defaults", async () => {
  const nonDefault = {
    ...defaultVariant({ id: "pv-chocolate", is_default: false }),
    flavour_code: "chocolate", flavour_label: "Chocolate",
  };
  for (const variants of [
    [defaultVariant(), nonDefault],
    [],
    [defaultVariant(), defaultVariant({ id: "pv-default-2" })],
  ]) {
    const result = await resolveDefaultFixture({}, variants);
    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(result.report.blockedRows.length, 1);
  }
});

test("non-default variants require complete distinguishing evidence or an approved mapping", async () => {
  const chocolate500 = {
    ...defaultVariant({ id: "pv-chocolate-500", is_default: false }),
    flavour_code: "chocolate", flavour_label: "Chocolate", size_value: 500, size_unit: "g",
  };
  const vanilla500 = {
    ...chocolate500, id: "pv-vanilla-500", flavour_code: "vanilla", flavour_label: "Vanilla",
  };
  for (const evidence of [
    { flavour: "chocolate" },
    { size: "500g" },
    { external_options: JSON.stringify({ Flavour: "Chocolate" }) },
  ]) {
    const result = await resolveDefaultFixture(evidence, [chocolate500, vanilla500]);
    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(result.report.blockedRows.length, 1);
  }

  const exact = await resolveDefaultFixture(
    { flavour: "chocolate", size: "500g" },
    [chocolate500, vanilla500]
  );
  assert.equal(exact.report.approvedRows[0].importPlan.product_variant.id, "pv-chocolate-500");
});

test("manual Stage 2 existing-product import creates full identity, is idempotent, and dry-run shares the plan", async () => {
  const row = baseFeedRow({ gtin: "manual-retailer-gtin" });
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);

  const dryRun = await runImportRows([row], { mode: "manual", dryRun: true });
  assert.equal(dryRun.planned, 1);
  assert.equal(supabase.writes.length, 0);
  assert.equal(dryRun.report.approvedRows[0].importPlan.product_variant.action, "existing");
  assert.equal(dryRun.report.approvedRows[0].importPlan.approval.approved, false);

  const first = await runImportRows([row], { mode: "manual" });
  const second = await runImportRows([row], { mode: "manual" });
  assert.equal(first.successful, 1);
  assert.equal(second.successful, 1);
  assert.equal(supabase.tables.product_variants.length, 1);
  assert.equal(supabase.tables.retailer_products.length, 1);
  assert.equal(supabase.tables.offers.length, 1);
  assert.equal(supabase.tables.offers[0].retailer_product_id, supabase.tables.retailer_products[0].id);
  assert.equal(supabase.tables.offers[0].product_variant_id, supabase.tables.product_variants[0].id);
  assert.equal(supabase.writes.some((write) => write.table === "products"), false);
});

test("manual dry-run planner shares only retailer reads within one planning session", async () => {
  const row = baseFeedRow({ gtin: "manual-retailer-gtin" });
  const supabase = createMockSupabase();
  const from = supabase.from.bind(supabase);
  const reads = [];
  supabase.from = (table) => {
    reads.push(table);
    return from(table);
  };
  setSupabaseForTests(supabase);

  const plan = createManualDryRunPlanner();
  const first = await plan([row]);
  const second = await plan([row]);
  assert.equal(first.planned, 1);
  assert.equal(second.planned, 1);
  assert.deepEqual(first.report.approvedRows[0].importPlan.expected_state,
    second.report.approvedRows[0].importPlan.expected_state);
  assert.equal(reads.filter((table) => table === "retailers").length, 1);
  assert.equal(reads.filter((table) => table === "retailer_products").length, 2);
  await createManualDryRunPlanner()([row]);
  assert.equal(reads.filter((table) => table === "retailers").length, 2);
  assert.equal(supabase.writes.length, 0);
});

test("manual import with ambiguous defaults blocks before any write", async () => {
  const supabase = createMockSupabase({
    product_variants: [defaultVariant(), defaultVariant({ id: "pv-default-2" })],
  });
  setSupabaseForTests(supabase);
  const result = await runImportRows([baseFeedRow()], { mode: "manual" });
  assert.equal(result.successful, 0);
  assert.equal(result.failed, 1);
  assert.equal(result.report.blockedRows.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("safe-create RPC failures roll back product, default, mapping, offer, and history", async () => {
  for (const rpc_failure_at of [
    "after_product", "after_default_variant", "after_retailer_product",
    "after_offer", "before_price_history",
  ]) {
    const supabase = createMockSupabase({
      retailers: [], products: [], retailer_products: [], offers: [], price_history: [], rpc_failure_at,
    });
    setSupabaseForTests(supabase);
    const result = await runImportRows([baseSafeCreateFeedRow()], { mode: "feed", safeCreate: true });
    assert.equal(result.failed, 1);
    assert.equal(result.failedRows.length, 1);
    for (const table of ["products", "product_variants", "retailer_products", "offers", "price_history"]) {
      assert.equal(supabase.tables[table].length, 0, `${rpc_failure_at} left ${table}`);
    }
  }
});

function discountStage2Fixture() {
  const retailer = {
    id: "discount-retailer",
    name: "Discount Supplements",
    slug: "discount-supplements",
  };
  const product = {
    id: "discount-product",
    name: "Applied Nutrition ISO-XP Whey Protein",
    slug: "applied-nutrition-iso-xp-whey-protein",
    brand: "Applied Nutrition",
    category: "Whey Protein",
    product_format: "powder",
    gtin: "canonical-product-gtin",
  };
  const productVariants = [
    {
      id: "pv-chocolate-500g",
      product_id: product.id,
      variant_key: "chocolate-500g",
      display_name: "Chocolate / 500g",
      flavour_code: "chocolate",
      flavour_label: "Chocolate",
      size_value: 500,
      size_unit: "g",
      pack_count: 1,
      product_format: "powder",
      is_active: true,
      is_default: false,
    },
    {
      id: "pv-vanilla-1kg",
      product_id: product.id,
      variant_key: "vanilla-1000g",
      display_name: "Vanilla / 1kg",
      flavour_code: "vanilla",
      flavour_label: "Vanilla",
      size_value: 1000,
      size_unit: "g",
      pack_count: 1,
      product_format: "powder",
      is_active: true,
      is_default: false,
    },
  ];
  const shared = {
    retailer_name: retailer.name,
    retailer_website: "https://www.discount-supplements.co.uk",
    external_product_id: "shopify-product-9001",
    product_name: product.name,
    brand: product.brand,
    category: product.category,
    description: "Applied Nutrition ISO-XP whey protein powder",
    image: "https://cdn.shopify.com/s/files/discount/iso-xp.webp",
    slug: product.slug,
    shipping_known: "true",
    shipping_cost: "4.99",
    in_stock: "true",
    is_for_sale: "true",
    product_format: "powder",
    pack_count: "1",
  };
  const rows = [
    baseCanonicalFeedRow({
      ...shared,
      external_variant_id: "shopify-variant-chocolate-500g",
      external_sku: "ISOXP-CHOC-500",
      external_options: JSON.stringify({ Size: "500g", Flavour: "Chocolate" }),
      variant_name: "Chocolate / 500g",
      external_url: "https://www.discount-supplements.co.uk/products/iso-xp?variant=shopify-variant-chocolate-500g",
      affiliate_url: "https://www.discount-supplements.co.uk/products/iso-xp?variant=shopify-variant-chocolate-500g",
      external_gtin: "retailer-gtin-chocolate",
      price: "24.99",
      size: "500",
      size_unit: "g",
      flavour: "Chocolate",
    }),
    baseCanonicalFeedRow({
      ...shared,
      external_variant_id: "shopify-variant-vanilla-1kg",
      external_sku: "ISOXP-VAN-1000",
      external_options: JSON.stringify({ Size: "1kg", Flavour: "Vanilla" }),
      variant_name: "Vanilla / 1kg",
      external_url: "https://www.discount-supplements.co.uk/products/iso-xp?variant=shopify-variant-vanilla-1kg",
      affiliate_url: "https://www.discount-supplements.co.uk/products/iso-xp?variant=shopify-variant-vanilla-1kg",
      external_gtin: "retailer-gtin-vanilla",
      price: "39.99",
      size: "1000",
      size_unit: "g",
      flavour: "Vanilla",
    }),
  ];

  return { product, productVariants, retailer, rows };
}

function stage2Seed({ withMappings = false, withOffers = false } = {}) {
  const fixture = discountStage2Fixture();
  const retailerProducts = withMappings
    ? fixture.rows.map((row, index) => ({
        id: `rp-${index + 1}`,
        retailer_id: fixture.retailer.id,
        product_id: fixture.product.id,
        product_variant_id: fixture.productVariants[index].id,
        external_product_id: row.external_product_id,
        external_variant_id: row.external_variant_id,
        external_sku: row.external_sku,
        external_options: JSON.parse(row.external_options),
        external_name: row.product_name,
        external_slug: row.slug,
        external_gtin: row.external_gtin,
        external_url: row.external_url,
        match_method: "slug",
        match_confidence: 90,
        updated_at: "2026-07-13T12:00:00.000Z",
      }))
    : [];
  const offers = withOffers
    ? fixture.rows.map((row, index) => ({
        id: `offer-${index + 1}`,
        product_id: fixture.product.id,
        retailer_id: fixture.retailer.id,
        retailer_product_id: retailerProducts[index].id,
        product_variant_id: fixture.productVariants[index].id,
        price: Number(row.price),
        shipping_cost: 4.99,
        total_price: priceHistoryTotal(Number(row.price), 4.99),
        url: row.affiliate_url,
        in_stock: true,
      }))
    : [];

  return {
    fixture,
    seed: {
      retailers: [fixture.retailer],
      products: [{ ...fixture.product }],
      product_variants: fixture.productVariants.map((variant) => ({ ...variant })),
      retailer_products: retailerProducts,
      offers,
      price_history: [],
    },
  };
}

function ekmSharedParentFixture({ mappedVariants = 1 } = {}) {
  const fixture = discountStage2Fixture();
  const retailer = {
    id: 3,
    name: "Whey Okay",
    slug: "whey-okay",
    website: "https://wheyokay.com",
  };
  const parentUrl = "https://wheyokay.com/exact-shared-parent-9000-p.asp";
  const rows = fixture.rows.map((row, index) => ({
    ...row,
    retailer_name: retailer.name,
    retailer_website: retailer.website,
    product_id: fixture.product.id,
    product_variant_id: fixture.productVariants[index].id,
    external_product_id: "9000",
    external_variant_id: String(9001 + index),
    external_sku: `EKM-SKU-${index + 1}`,
    external_gtin: `0500000000000${index + 1}`,
    external_url: parentUrl,
    affiliate_url: parentUrl,
  }));
  const retailerProducts = rows.slice(0, mappedVariants).map((row, index) => ({
    id: `ekm-mapping-${index + 1}`,
    retailer_id: retailer.id,
    product_id: fixture.product.id,
    product_variant_id: fixture.productVariants[index].id,
    external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id,
    external_sku: row.external_sku,
    external_gtin: row.external_gtin,
    external_options: JSON.parse(row.external_options),
    external_name: row.product_name,
    external_slug: row.slug,
    external_url: parentUrl,
    match_method: "slug",
    match_confidence: 90,
    updated_at: "2026-07-23T12:00:00.000Z",
  }));
  const offers = retailerProducts.map((mapping, index) => ({
    id: `ekm-offer-${index + 1}`,
    retailer_id: retailer.id,
    product_id: fixture.product.id,
    product_variant_id: fixture.productVariants[index].id,
    retailer_product_id: mapping.id,
    price: Number(rows[index].price),
    shipping_cost: Number(rows[index].shipping_cost),
    total_price: priceHistoryTotal(
      rows[index].price,
      rows[index].shipping_cost
    ),
    in_stock: true,
    url: parentUrl,
    last_checked_at: "2026-07-23T12:00:00.000Z",
  }));
  return {
    fixture,
    parentUrl,
    retailer,
    rows,
    seed: {
      retailers: [retailer],
      products: [{ ...fixture.product }],
      product_variants: fixture.productVariants.map((variant) => ({ ...variant })),
      retailer_products: retailerProducts,
      offers,
      price_history: [],
    },
  };
}

const BATCH_A_PRODUCTS = {
  17: {
    name: "Optimum Nutrition Gold Standard Pre-Workout 330g",
    slug: "optimum-nutrition-gold-standard-pre-workout-330g",
    brand: "Optimum Nutrition",
    category: "Pre Workout",
    externalProductId: "4666319241263",
    price: "20.99",
    size: 330,
    path: "optimum-nutrition-gold-standard-pre-workout-330g",
  },
  36: {
    name: "Applied Nutrition Amino Fuel EAA 390g",
    slug: "applied-nutrition-amino-fuel-eaa-390g",
    brand: "Applied Nutrition",
    category: "Amino Acids",
    externalProductId: "7078560301252",
    price: "18.99",
    size: 390,
    path: "applied-nutrition-amino-fuel-eaa-390g",
  },
  38: {
    name: "Applied Nutrition Pump Pre Workout 375g",
    slug: "applied-nutrition-pump-pre-workout-375g",
    brand: "Applied Nutrition",
    category: "Pre Workout",
    externalProductId: "7060933935300",
    price: "18.99",
    size: 375,
    path: "applied-pump-3g-pre-workout-375g",
  },
  80: {
    name: "Optimum Nutrition Amino Energy 270g",
    slug: "optimum-nutrition-amino-energy-270g",
    brand: "Optimum Nutrition",
    category: "Amino Acids",
    externalProductId: "4666259931183",
    price: "21.99",
    size: 270,
    path: "optimum-nutrition-amin-o-energy-270g",
  },
  178: {
    name: "Applied Nutrition ISO-XP 1.8kg",
    slug: "applied-nutrition-iso-xp-18kg",
    brand: "Applied Nutrition",
    category: "Whey Protein",
    externalProductId: "7562236985540",
    price: "69.99",
    size: 1800,
    optionSize: "1.8kg",
    displaySize: "1.8kg",
    path: "applied-nutrition-iso-xp-whey-isolate-1-8kg",
  },
  248: {
    name: "Optimum Nutrition 100% Isolate 930g",
    slug: "optimum-nutrition-100-isolate-930g",
    brand: "Optimum Nutrition",
    category: "Health Supplements",
    externalProductId: "4666280181807",
    price: "49.99",
    size: 930,
    path: "optimum-nutrition-gold-standard-100-isolate-903g",
  },
};

const BATCH_A_VARIANTS = [
  [732, 178, "43894716432580", "APNU-0659", "Banana"],
  [733, 178, "42855717994692", "APNU-0635", "Chocolate"],
  [734, 178, "42855718027460", "APNU-0636", "Strawberry"],
  [735, 178, "42855718060228", "APNU-0637", "Vanilla"],
  [726, 38, "41231522627780", "APNU-0367", "Fruit Burst"],
  [727, 38, "41231522660548", "APNU-0368", "Icy Blue Razz"],
  [728, 38, "41859737485508", "APNU-0539", "Rainbow Unicorn"],
  [718, 36, "41292466880708", "APNU-0400", "Candy Ice Blast"],
  [719, 36, "55756327977338", "APNU-0740", "Cherry Limeade"],
  [720, 36, "55756328010106", "APNU-0741", "Cola Millions"],
  [721, 36, "41292466913476", "APNU-0401", "Fruit Burst"],
  [722, 36, "41859721396420", "APNU-0510", "Fruit Salad"],
  [723, 36, "41292466979012", "APNU-0402", "Icy Blue Razz"],
  [724, 36, "55756328042874", "APNU-0742", "Pineapple Millions"],
  [725, 36, "55756328075642", "APNU-0743", "Raspberry Mojito"],
  [714, 17, "32611701260335", "OPNU-0303", "Blue Raspberry"],
  [715, 17, "37383501349060", "OPNU-0130", "Fruit Punch"],
  [716, 17, "37383501381828", "OPNU-0127", "Green Apple"],
  [717, 17, "37383501480132", "OPNU-0128", "Watermelon"],
  [729, 80, "37383496892612", "OPNU-0007", "Fruit Fusion"],
  [730, 80, "37383496958148", "OPNU-0209", "Lemon Lime"],
  [731, 80, "37383497023684", "OPNU-0006", "Orange"],
  [736, 248, "32397723271215", "OPNU-0290", "Chocolate"],
  [737, 248, "32397723303983", "OPNU-0291", "Strawberry"],
  [738, 248, "32397723336751", "OPNU-0292", "Vanilla"],
];

function batchA25Fixture() {
  const products = Object.entries(BATCH_A_PRODUCTS).map(([id, product]) => ({
    id: Number(id),
    name: product.name,
    slug: product.slug,
    brand: product.brand,
    category: product.category,
    gtin: null,
    is_active: true,
    merged_into_product_id: null,
    product_format: "powder",
  }));
  const defaultVariants = products.map((product) => ({
    id: `default-${product.id}`,
    product_id: product.id,
    variant_key: "default",
    display_name: "Default",
    flavour_code: null,
    flavour_label: null,
    size_value: null,
    size_unit: null,
    pack_count: null,
    product_format: null,
    is_active: true,
    is_default: true,
  }));
  const productVariants = BATCH_A_VARIANTS.map(
    ([id, productId, externalVariantId, sku, flavour]) => {
      const product = BATCH_A_PRODUCTS[productId];
      return {
        id,
        product_id: productId,
        variant_key: `${normalizeFlavour(flavour).replace(/ /g, "-")}-${product.size}g`,
        display_name: `${flavour} / ${product.displaySize || `${product.size}g`}`,
        flavour_code: normalizeFlavour(flavour),
        flavour_label: flavour,
        size_value: product.size,
        size_unit: "g",
        pack_count: 1,
        product_format: "powder",
        is_active: true,
        is_default: false,
        externalVariantId,
        sku,
      };
    }
  );
  const rows = parse(
    fs.readFileSync(
      path.join(
        __dirname,
        "test-fixtures",
        "discount-supplements-batch-a-25-variants.csv"
      ),
      "utf8"
    ),
    { columns: true, skip_empty_lines: true, trim: true }
  );
  return { products, productVariants: [...defaultVariants, ...productVariants], rows };
}

function legacyMapping948Fixture({ rowOverrides = {}, offerOverrides = {} } = {}) {
  const updatedAt = "2026-07-12T12:37:52.563+00:00";
  const url = "https://www.discount-supplements.co.uk/products/cnp-pro-creatine-250g?variant=54879874810234";
  const row = baseCanonicalFeedRow({
    retailer_name: "Discount Supplements",
    retailer_website: "https://www.discount-supplements.co.uk",
    external_product_id: "6788065329348",
    external_variant_id: "54879874810234",
    external_sku: "CNP-0508",
    external_options: JSON.stringify({ Size: "250g", Flavour: "Unflavoured" }),
    product_name: "CNP Creatine Monohydrate 250g",
    variant_name: "250g / Unflavoured",
    brand: "CNP",
    category: "Creatine",
    slug: "cnp-creatine-monohydrate-250g",
    external_url: url,
    affiliate_url: url,
    external_gtin: "",
    price: "12.99",
    shipping_known: "true",
    shipping_cost: "4.99",
    in_stock: "true",
    is_for_sale: "true",
    size: "250",
    size_unit: "g",
    flavour: "Unflavoured",
    product_format: "powder",
    pack_count: "1",
    legacy_mapping_upgrade: "true",
    retailer_product_id: "948",
    expected_retailer_product_updated_at: updatedAt,
    ...rowOverrides,
  });
  const mapping = {
    id: 948,
    retailer_id: 4,
    product_id: 407,
    product_variant_id: 386,
    external_product_id: null,
    external_variant_id: null,
    external_sku: null,
    external_options: null,
    external_name: row.product_name,
    external_slug: row.slug,
    external_gtin: null,
    external_url: url,
    match_method: "slug",
    match_confidence: 90,
    updated_at: updatedAt,
  };
  const offer = {
    id: 762,
    product_id: 407,
    retailer_id: 4,
    retailer_product_id: 948,
    product_variant_id: 386,
    price: 12.99,
    shipping_cost: 4.99,
    total_price: 17.98,
    in_stock: true,
    url,
    last_checked_at: "2026-07-12T12:37:52.674+00:00",
    ...offerOverrides,
  };
  const seed = {
    retailers: [{ id: 4, name: "Discount Supplements", slug: "discount-supplements", website: "https://www.discount-supplements.co.uk" }],
    products: [{ id: 407, name: row.product_name, slug: row.slug, brand: "CNP", category: "Creatine", gtin: null, is_active: true, merged_into_product_id: null, product_format: null }],
    product_variants: [{ id: 386, product_id: 407, variant_key: "default", display_name: "Default", flavour_code: null, flavour_label: null, size_value: null, size_unit: null, pack_count: null, product_format: null, is_default: true, is_active: true }],
    retailer_products: [mapping],
    offers: [offer],
    price_history: [],
  };
  return { row, seed, mapping, offer, url, updatedAt };
}

function optionedLegacyMappingFixture({
  rowOverrides = {},
  seedMutate = null,
  offerOverrides = {},
} = {}) {
  const updatedAt = "2026-07-15T20:00:00.000+00:00";
  const url = "https://www.wheyokay.co.uk/time-4-mass-6000g-banana-686-p.asp?variant=687";
  const row = baseCanonicalFeedRow({
    retailer_name: "Whey Okay",
    retailer_website: "https://www.wheyokay.co.uk",
    external_product_id: "686",
    external_variant_id: "687",
    external_sku: "T4M-BAN-6000",
    external_options: JSON.stringify({ Size: "6000g", Flavour: "Banana" }),
    product_name: "Time 4 Mass 6000g",
    variant_name: "Banana / 6000g",
    brand: "Time 4 Nutrition",
    category: "Mass Gainer",
    slug: "time-4-mass-6000g",
    external_url: url,
    affiliate_url: url,
    external_gtin: "",
    price: "39.99",
    shipping_known: "true",
    shipping_cost: "4.99",
    in_stock: "true",
    is_for_sale: "true",
    size: "6000",
    size_unit: "g",
    flavour: "Banana",
    product_format: "powder",
    pack_count: "1",
    product_id: "124",
    product_variant_id: "771",
    legacy_mapping_upgrade: "true",
    legacy_mapping_optioned: "true",
    legacy_duplicate_source_listing: "false",
    legacy_identity_drift: "false",
    retailer_product_id: "161",
    expected_retailer_product_updated_at: updatedAt,
    ...rowOverrides,
  });
  const mapping = {
    id: 161,
    retailer_id: 3,
    product_id: 124,
    product_variant_id: 700,
    external_product_id: null,
    external_variant_id: null,
    external_sku: null,
    external_options: null,
    external_name: row.product_name,
    external_slug: row.slug,
    external_gtin: null,
    external_url: url,
    match_method: "slug",
    match_confidence: 90,
    updated_at: updatedAt,
  };
  const offer = {
    id: 1610,
    product_id: 124,
    retailer_id: 3,
    retailer_product_id: 161,
    product_variant_id: 700,
    price: 39.99,
    shipping_cost: 4.99,
    total_price: 44.98,
    in_stock: true,
    url,
    last_checked_at: "2026-07-15T20:01:00.000+00:00",
    ...offerOverrides,
  };
  const seed = {
    retailers: [{ id: 3, name: "Whey Okay", slug: "whey-okay", website: "https://www.wheyokay.co.uk" }],
    products: [{
      id: 124, name: row.product_name, slug: row.slug, brand: "Time 4 Nutrition",
      category: "Mass Gainer", gtin: null, is_active: true,
      merged_into_product_id: null, product_format: "powder",
    }],
    product_variants: [
      {
        id: 700, product_id: 124, variant_key: "default", display_name: "Default",
        flavour_code: null, flavour_label: null, size_value: null, size_unit: null,
        pack_count: null, product_format: null, is_default: true, is_active: true,
      },
      {
        id: 771, product_id: 124, variant_key: "banana-6000g",
        display_name: "Banana / 6000g", flavour_code: "banana",
        flavour_label: "Banana", size_value: 6000, size_unit: "g",
        pack_count: 1, product_format: "powder", is_default: false, is_active: true,
      },
      {
        id: 772, product_id: 124, variant_key: "chocolate-6000g",
        display_name: "Chocolate / 6000g", flavour_code: "chocolate",
        flavour_label: "Chocolate", size_value: 6000, size_unit: "g",
        pack_count: 1, product_format: "powder", is_default: false, is_active: true,
      },
    ],
    retailer_products: [mapping],
    offers: [offer],
    price_history: [],
  };
  if (seedMutate) seedMutate(seed);
  return { row, seed, mapping, offer, url, updatedAt };
}

test("legacy mapping upgrade fixture 948 produces one exact update and no offer write", async () => {
  const fixture = legacyMapping948Fixture();
  const supabase = createMockSupabase(structuredClone(fixture.seed));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });

  assert.equal(result.blockedRows.length, 0);
  assert.equal(result.report.approvedRows.length, 1);
  const item = result.report.approvedRows[0];
  const plan = item.importPlan;
  assert.equal(plan.meta.operation_type, "legacy_mapping_upgrade");
  assert.equal(item.product.id, 407);
  assert.equal(item.productVariant.id, 386);
  assert.equal(item.mapping.id, 948);
  assert.equal(item.existingOffer.id, 762);
  assert.equal(plan.retailer_product.action, "update");
  assert.equal(plan.retailer_product.id, "948");
  assert.equal(plan.offer.action, "noop");
  assert.equal(plan.offer.id, "762");
  assert.equal(plan.price_history.action, "noop");
  assert.equal(plan.product.action, "existing");
  assert.equal(plan.product_variant.action, "existing");
  assert.equal(plan.product_variant.id, "386");
  assert.equal(plan.expected_state.retailer_product.id, "948");
  assert.equal(plan.expected_state.retailer_product.product_id, "407");
  assert.equal(plan.expected_state.retailer_product.retailer_id, "4");
  assert.equal(plan.expected_state.retailer_product.product_variant_id, "386");
  assert.equal(plan.expected_state.retailer_product.updated_at, fixture.updatedAt);
  assert.equal(plan.expected_state.retailer_product.external_variant_id, null);
  assert.deepEqual(plan.retailer_product.values, {
    external_product_id: "6788065329348",
    external_variant_id: "54879874810234",
    external_sku: "CNP-0508",
    external_options: { Size: "250g", Flavour: "Unflavoured" },
    external_name: fixture.mapping.external_name,
    external_slug: fixture.mapping.external_slug,
    external_gtin: null,
    external_url: fixture.url,
    match_method: "slug",
    match_confidence: "90",
    product_variant_id: "386",
  });
  assert.equal(result.report.retailerProductsToCreate.length, 0);
  assert.equal(result.report.retailerProductsToUpdate.length, 1);
  assert.equal(result.report.offersToCreate.length, 0);
  assert.equal(result.report.offersToUpdate.length, 0);
  assert.equal(result.report.offersUnchanged.length, 1);
  assert.equal(supabase.writes.length, 0);

  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "legacy-mapping-948-"));
  try {
    const written = writeDryRunArtifact([fixture.row], result, {
      artifactPath: path.join(directory, "legacy-948.json"),
      sourceContent: JSON.stringify(fixture.row),
      sourceFileName: "legacy-948.json",
      environmentMarker: "test",
    });
    const entry = written.artifact.plans[0];
    assert.equal(entry.operation_type, "legacy_mapping_upgrade");
    assert.equal(entry.operation_type, entry.resolved_plan.meta.operation_type);
    assert.equal(entry.retailer_product_id, "948");
    assert.deepEqual(entry.before, plan.expected_state.retailer_product);
    assert.deepEqual(entry.after, plan.retailer_product.values);
    assert.equal(entry.exact_url_evidence, fixture.url);
    assert.equal(entry.expected_updated_at, fixture.updatedAt);

    const lfBytes = fs.readFileSync(written.artifactPath, "utf8");
    fs.writeFileSync(written.artifactPath, lfBytes.replace(/\n/g, "\r\n"));
    const windowsCheckout = loadDryRunArtifact(written.artifactPath);
    assert.equal(windowsCheckout.artifactSha256, written.artifactSha256);
    fs.appendFileSync(written.artifactPath, "tamper");
    assert.throws(() => loadDryRunArtifact(written.artifactPath), /artifact SHA-256 mismatch/i);

    const mismatchedArtifact = structuredClone(written.artifact);
    mismatchedArtifact.plans[0].operation_type = "standard_import";
    const mismatchedPath = path.join(directory, "legacy-948-mismatched.json");
    const mismatchedBytes = Buffer.from(`${JSON.stringify(mismatchedArtifact, null, 2)}\n`);
    fs.writeFileSync(mismatchedPath, mismatchedBytes);
    fs.writeFileSync(
      `${mismatchedPath}.sha256`,
      `${crypto.createHash("sha256").update(mismatchedBytes).digest("hex")}\n`
    );
    assert.throws(
      () => loadDryRunArtifact(mismatchedPath),
      /artifact plan metadata mismatch/i
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("eBay offer canary accepts only the exact owner-reviewed Batch G nine", () => {
  const { CONFIRMATION, EXPECTED_SCOPE, parseArgs: parseCanaryArgs, validateRollout } = require("./ebay-offer-canary-executor");
  const result = validateRollout();
  assert.equal(result.entries.length, 9);
  assert.equal(result.rollout.owner_confirmation, CONFIRMATION);
  assert.deepEqual(result.rollout.entries.map((entry) => ({
    product_id: entry.product_id,
    product_variant_id: entry.product_variant_id,
    gtin: entry.gtin,
    external_product_id: entry.external_product_id,
    external_variant_id: entry.external_variant_id,
    flavour: entry.flavour,
    size_value: entry.size_value,
    size_unit: entry.size_unit,
    pack_count: entry.pack_count,
    product_format: entry.product_format,
    price: entry.price,
    shipping_cost: entry.shipping_cost,
    total_price: entry.total_price,
  })), EXPECTED_SCOPE);
  for (const { entry } of result.entries) {
    assert.equal(entry.resolved_plan.retailer_product.values.match_method, "slug");
    assert.equal(String(entry.resolved_plan.retailer_product.values.match_confidence), "90");
    assert.match(entry.resolved_plan.offer.values.url, /[?&]campid=\d+/);
  }
  assert.equal(parseCanaryArgs(["--mode=validate", "--output=tmp/ebay-offer-canary/test.json"]).mode, "validate");
  assert.throws(() => parseCanaryArgs(["--mode=other", "--output=tmp/x.json"]), /preflight\|validate\|apply/);
  assert.throws(() => parseCanaryArgs(["--mode=apply", "--output=docs/x.json"]), /inside repository tmp/);
});

test("eBay offer canary workflow is manual, exact-confirmation guarded and role separated", () => {
  const workflow = fs.readFileSync(path.resolve(__dirname, "../.github/workflows/ebay-offer-canary.yml"), "utf8");
  assert.match(workflow, /name: eBay Offer Canary/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /\bschedule:|\bpush:/);
  assert.match(workflow, /default: validate/);
  assert.match(workflow, /- postflight/);
  assert.match(workflow, /OWNER_APPROVED_EBAY_BATCH_G_EXACT_9/);
  assert.match(workflow, /environment: production-readonly/);
  assert.match(workflow, /JONS_SYNC_APPROVER_DATABASE_URL/);
  assert.match(workflow, /JONS_SYNC_EXECUTOR_DATABASE_URL/);
  assert.match(workflow, /npm run verify:quick/);
  const qualityStep = workflow.indexOf("Run quality gate without production credentials");
  const secretStep = workflow.indexOf("EBAY_CANARY_APPROVER_DATABASE_URL");
  assert.ok(qualityStep > -1 && secretStep > qualityStep);
  assert.match(workflow, /a\.plans\.length!==9/);
  assert.doesNotMatch(workflow, /exactCriticalMetadataNoop/);
  assert.match(workflow, /retailer_product\.action!=="noop"/);
});

test("Simply identity-only legacy upgrade stores exact reviewed options and preserves all offer fields", async () => {
  const fixture = legacyMapping948Fixture({
    rowOverrides: {
      retailer_name: "Simply Supplements",
      retailer_website: "https://www.simplysupplements.co.uk",
      external_options: JSON.stringify({ Size: "250g", Subscription: "[Multibuy 1]" }),
      size: "",
      size_unit: "",
      flavour: "",
      legacy_mapping_identity_only: "true",
      legacy_duplicate_source_listing: "false",
      legacy_identity_drift: "false",
    },
  });
  fixture.seed.retailers[0].name = "Simply Supplements";
  fixture.seed.retailers[0].slug = "simply-supplements";
  fixture.seed.retailers[0].website = "https://www.simplysupplements.co.uk";
  const supabase = createMockSupabase(structuredClone(fixture.seed));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });
  assert.equal(result.blockedRows.length, 0);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.meta.operation_type, "legacy_mapping_upgrade");
  assert.equal(plan.retailer_product.action, "update");
  assert.deepEqual(plan.retailer_product.values.external_options, { Size: "250g", Subscription: "[Multibuy 1]" });
  assert.equal(plan.offer.action, "noop");
  assert.deepEqual(plan.offer.values, plan.expected_state.offer && {
    price: plan.expected_state.offer.price,
    shipping_cost: plan.expected_state.offer.shipping_cost,
    total_price: plan.expected_state.offer.total_price,
    url: plan.expected_state.offer.url,
    in_stock: plan.expected_state.offer.in_stock,
    last_checked_at: plan.expected_state.offer.last_checked_at,
  });
  assert.equal(plan.price_history.action, "noop");
  assert.equal(supabase.writes.length, 0);
});

test("identity-only legacy upgrade is rejected outside Simply Supplements", async () => {
  const fixture = legacyMapping948Fixture({
    rowOverrides: {
      external_options: JSON.stringify({ Size: "250g", Subscription: "[Multibuy 1]" }),
      size: "",
      size_unit: "",
      flavour: "",
      legacy_mapping_identity_only: "true",
      legacy_duplicate_source_listing: "false",
      legacy_identity_drift: "false",
    },
  });
  const supabase = createMockSupabase(structuredClone(fixture.seed));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });
  assert.equal(result.report.approvedRows.length, 0);
  assert.match(result.blockedRows[0].block_reason || result.report.blockedRows[0].reason, /reviewed retailers|Simply Supplements/);
});

test("optioned legacy mapping upgrade moves current default mapping to exact existing non-default variant", async () => {
  const fixture = optionedLegacyMappingFixture();
  const supabase = createMockSupabase(structuredClone(fixture.seed));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });

  assert.equal(result.blockedRows.length, 0);
  assert.equal(result.report.approvedRows.length, 1);
  const item = result.report.approvedRows[0];
  const plan = item.importPlan;
  assert.equal(plan.meta.operation_type, "legacy_mapping_upgrade");
  assert.equal(item.mapping.id, 161);
  assert.equal(item.productVariant.id, 771);
  assert.equal(plan.product_variant.id, "771");
  assert.equal(plan.expected_state.product_variant.is_default, false);
  assert.equal(plan.expected_state.retailer_product.product_variant_id, "700");
  assert.equal(plan.retailer_product.values.product_variant_id, "771");
  assert.equal(plan.retailer_product.values.external_product_id, "686");
  assert.equal(plan.retailer_product.values.external_variant_id, "687");
  assert.deepEqual(plan.retailer_product.values.external_options, {
    Size: "6000g",
    Flavour: "Banana",
  });
  assert.equal(plan.product_variant.evidence.flavour, "banana");
  assert.equal(plan.product_variant.evidence.size_value, "6000");
  assert.equal(plan.product_variant.evidence.size_unit, "g");
  assert.equal(plan.offer.action, "identity_update");
  assert.equal(plan.expected_state.offer.product_variant_id, "700");
  assert.equal(plan.offer.values.product_variant_id, "771");
  assert.equal(plan.offer.values.price, "39.99");
  assert.equal(plan.price_history.action, "noop");
  assert.equal(result.report.retailerProductsToUpdate.length, 1);
  assert.equal(result.report.offersToUpdate.length, 0);
  assert.equal(result.report.offersUnchanged.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("optioned legacy mapping upgrade accepts flavour-only source option with parent size evidence", async () => {
  const fixture = optionedLegacyMappingFixture({
    rowOverrides: {
      external_options: JSON.stringify({ Flavour: "Banana" }),
      legacy_option_tuple_mode: "flavour_only_parent_size",
      legacy_parent_size_value: "6000",
      legacy_parent_size_unit: "g",
      legacy_parent_size_source: "parent_product_title",
      legacy_parent_size_all_variants_same: "true",
    },
  });
  const supabase = createMockSupabase(structuredClone(fixture.seed));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });

  assert.equal(result.blockedRows.length, 0);
  assert.equal(result.report.approvedRows.length, 1);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.retailer_product.values.product_variant_id, "771");
  assert.deepEqual(plan.retailer_product.values.external_options, { Flavour: "Banana" });
  assert.deepEqual(plan.product_variant.evidence.external_options, { Flavour: "Banana" });
  assert.equal(plan.product_variant.evidence.size_value, "6000");
  assert.equal(plan.product_variant.evidence.size_unit, "g");
  assert.equal(plan.product_variant.evidence.legacy_option_tuple_mode, "flavour_only_parent_size");
  assert.equal(plan.product_variant.evidence.legacy_parent_size_value, "6000");
  assert.equal(plan.product_variant.evidence.legacy_parent_size_unit, "g");
  assert.equal(plan.product_variant.evidence.legacy_parent_size_source, "parent_product_title");
  assert.equal(plan.product_variant.evidence.legacy_parent_size_all_variants_same, true);
  assert.equal(plan.offer.action, "identity_update");
  assert.equal(plan.offer.values.product_variant_id, "771");
  assert.equal(plan.price_history.action, "noop");
  assert.equal(supabase.writes.length, 0);
});

test("optioned legacy mapping upgrade supports reviewed retailer controls and rejects other retailers", async () => {
  const fitHouse = optionedLegacyMappingFixture({
    rowOverrides: {
      retailer_name: "Fit House",
      retailer_website: "https://fithouse.uk",
    },
    seedMutate(seed) {
      Object.assign(seed.retailers[0], {
        name: "Fit House",
        slug: "fit-house",
        website: "https://fithouse.uk",
      });
    },
  });
  setSupabaseForTests(createMockSupabase(structuredClone(fitHouse.seed)));
  const approved = await runImportRowsRaw([fitHouse.row], { mode: "feed", dryRun: true });
  assert.equal(approved.report.approvedRows.length, 1);
  assert.equal(approved.blockedRows.length, 0);

  const noSkuUrl =
    "https://fithouse.uk/products/time-4-mass?variant=47200433537264";
  const noSku = optionedLegacyMappingFixture({
    rowOverrides: {
      retailer_name: "Fit House",
      retailer_website: "https://fithouse.uk",
      external_product_id: "9347715301616",
      external_variant_id: "47200433537264",
      external_sku: "",
      external_url: noSkuUrl,
      affiliate_url: noSkuUrl,
    },
    seedMutate(seed) {
      Object.assign(seed.retailers[0], {
        name: "Fit House",
        slug: "fit-house",
        website: "https://fithouse.uk",
      });
      seed.retailer_products[0].external_url = noSkuUrl;
      seed.offers[0].url = noSkuUrl;
    },
  });
  setSupabaseForTests(createMockSupabase(structuredClone(noSku.seed)));
  const noSkuApproved = await runImportRowsRaw(
    [noSku.row],
    { mode: "feed", dryRun: true },
  );
  assert.equal(noSkuApproved.report.approvedRows.length, 1);
  assert.equal(noSkuApproved.blockedRows.length, 0);
  assert.equal(
    noSkuApproved.report.approvedRows[0].legacyMappingUpgrade
      .approvedEvidence.reviewed_fit_house_no_sku_identity,
    true,
  );

  const gymHigh = optionedLegacyMappingFixture({
    rowOverrides: {
      retailer_name: "GYM HIGH",
      retailer_website: "https://gymhigh.co.uk",
    },
    seedMutate(seed) {
      Object.assign(seed.retailers[0], {
        name: "GYM HIGH",
        slug: "gym-high",
        website: "https://gymhigh.co.uk",
      });
    },
  });
  setSupabaseForTests(createMockSupabase(structuredClone(gymHigh.seed)));
  const gymHighApproved = await runImportRowsRaw(
    [gymHigh.row],
    { mode: "feed", dryRun: true },
  );
  assert.equal(gymHighApproved.report.approvedRows.length, 1);
  assert.equal(gymHighApproved.blockedRows.length, 0);

  const unaddressed = optionedLegacyMappingFixture({
    rowOverrides: {
      retailer_name: "Fit House",
      retailer_website: "https://fithouse.uk",
      external_product_id: "9347715301616",
      external_variant_id: "47200433537264",
      external_sku: "",
      external_url: "https://fithouse.uk/products/time-4-mass",
      affiliate_url: "https://fithouse.uk/products/time-4-mass",
    },
    seedMutate(seed) {
      Object.assign(seed.retailers[0], {
        name: "Fit House",
        slug: "fit-house",
        website: "https://fithouse.uk",
      });
      seed.retailer_products[0].external_url =
        "https://fithouse.uk/products/time-4-mass";
      seed.offers[0].url = "https://fithouse.uk/products/time-4-mass";
    },
  });
  setSupabaseForTests(createMockSupabase(structuredClone(unaddressed.seed)));
  const unaddressedResult = await runImportRowsRaw(
    [unaddressed.row],
    { mode: "feed", dryRun: true },
  );
  assert.equal(unaddressedResult.report.approvedRows.length, 0);
  assert.match(
    unaddressedResult.blockedRows[0].block_reason,
    /complete external identity evidence/i,
  );

  const other = optionedLegacyMappingFixture({
    rowOverrides: {
      retailer_name: "Other Retailer",
      retailer_website: "https://other.example",
    },
    seedMutate(seed) {
      Object.assign(seed.retailers[0], {
        name: "Other Retailer",
        slug: "other-retailer",
        website: "https://other.example",
      });
    },
  });
  setSupabaseForTests(createMockSupabase(structuredClone(other.seed)));
  const blocked = await runImportRowsRaw([other.row], { mode: "feed", dryRun: true });
  assert.equal(blocked.report.approvedRows.length, 0);
  assert.equal(blocked.blockedRows.length, 1);
  assert.match(blocked.blockedRows[0].block_reason, /limited to reviewed retailers/i);
});

test("optioned legacy mapping upgrade permits only the exact reviewed GYM HIGH no-SKU identity", async () => {
  const url = "https://gymhigh.co.uk/?post_type=product&p=703";
  const fixture = optionedLegacyMappingFixture({
    rowOverrides: {
      retailer_name: "GYM HIGH",
      retailer_website: "https://gymhigh.co.uk",
      external_product_id: "703",
      external_variant_id: "704",
      external_sku: "",
      external_options: JSON.stringify({ Size: "600g", Flavour: "Berry Bliss" }),
      product_name: "GYM HIGH Vegan Plant-Based-Protein Blend 600g",
      variant_name: "Berry Bliss / 600g",
      brand: "GYM HIGH",
      category: "Health Supplements",
      slug: "gym-high-vegan-plant-based-protein-blend-600g",
      external_url: url,
      affiliate_url: url,
      size: "600",
      flavour: "Berry Bliss",
      product_id: "390",
      product_variant_id: "1064",
      retailer_product_id: "78",
    },
    seedMutate(seed) {
      Object.assign(seed.retailers[0], {
        id: 1,
        name: "GYM HIGH",
        slug: "gym-high",
        website: "https://gymhigh.co.uk",
      });
      Object.assign(seed.products[0], {
        id: 390,
        name: "GYM HIGH Vegan Plant-Based-Protein Blend 600g",
        slug: "gym-high-vegan-plant-based-protein-blend-600g",
        brand: "GYM HIGH",
        category: "Health Supplements",
      });
      Object.assign(seed.product_variants[0], {
        id: 556,
        product_id: 390,
      });
      Object.assign(seed.product_variants[1], {
        id: 1064,
        product_id: 390,
        variant_key: "berry-bliss-600g",
        display_name: "Berry Bliss / 600g",
        flavour_code: "berry bliss",
        flavour_label: "Berry Bliss",
        size_value: 600,
      });
      Object.assign(seed.product_variants[2], { product_id: 390 });
      Object.assign(seed.retailer_products[0], {
        id: 78,
        retailer_id: 1,
        product_id: 390,
        product_variant_id: 556,
        external_url: url,
        external_name: "GYM HIGH Vegan Plant-Based-Protein Blend 600g",
        external_slug: "gym-high-vegan-plant-based-protein-blend-600g",
      });
      Object.assign(seed.offers[0], {
        retailer_id: 1,
        product_id: 390,
        product_variant_id: 556,
        retailer_product_id: 78,
        url,
      });
    },
  });
  setSupabaseForTests(createMockSupabase(structuredClone(fixture.seed)));
  const approved = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });
  assert.equal(approved.report.approvedRows.length, 1);
  assert.equal(approved.blockedRows.length, 0);
  assert.equal(
    approved.report.approvedRows[0].legacyMappingUpgrade
      .approvedEvidence.reviewed_gym_high_no_sku_identity,
    true,
  );

  const drifted = structuredClone(fixture);
  drifted.row.external_variant_id = "705";
  setSupabaseForTests(createMockSupabase(structuredClone(drifted.seed)));
  const blocked = await runImportRowsRaw([drifted.row], { mode: "feed", dryRun: true });
  assert.equal(blocked.report.approvedRows.length, 0);
  assert.match(blocked.blockedRows[0].block_reason, /complete external identity evidence/i);
});

test("optioned legacy mapping upgrade fails closed for identity and mutation guards", async () => {
  const scenarios = [
    ["missing optioned flag keeps default/non-default block", ({ row }) => { delete row.legacy_mapping_optioned; }, /cannot use a default variant/i],
    ["standalone and optioned are mutually exclusive", ({ row }) => { row.legacy_mapping_standalone = "true"; }, /cannot be both standalone and optioned/i],
    ["missing duplicate source proof", ({ row }) => { delete row.legacy_duplicate_source_listing; }, /duplicate source listings/i],
    ["identity drift proof true", ({ row }) => { row.legacy_identity_drift = "true"; }, /identity drift/i],
    ["matching product and variant IDs", ({ row }) => { row.external_variant_id = row.external_product_id; }, /distinct EKM product and variant IDs/i],
    ["missing size option", ({ row }) => { row.external_options = JSON.stringify({ Flavour: "Banana" }); }, /exactly Size and Flavour/i],
    ["missing flavour option", ({ row }) => { row.external_options = JSON.stringify({ Size: "6000g" }); }, /exactly Size and Flavour/i],
    ["flavour mismatch", ({ row }) => { row.flavour = "Chocolate"; row.external_options = JSON.stringify({ Size: "6000g", Flavour: "Chocolate" }); }, /missing canonical product_variant/i],
    ["size mismatch", ({ row }) => { row.size = "5000"; row.external_options = JSON.stringify({ Size: "5000g", Flavour: "Banana" }); }, /conflicting variant evidence: size/i],
    ["target default", ({ row }) => { row.product_variant_id = "700"; }, /missing canonical product_variant/i],
    ["target inactive", ({ seed }) => { seed.product_variants.find((variant) => variant.id === 771).is_active = false; }, /missing canonical product_variant/i],
    ["current mapping no longer on default", ({ seed }) => { seed.retailer_products[0].product_variant_id = 772; }, /requires current default variant/i],
    ["offer update", ({ row }) => { row.price = "41.99"; }, /cannot change offer/i],
    ["offer identity drift", ({ seed }) => { seed.offers[0].retailer_product_id = 999; }, /offer identity mismatch/i],
    ["second mapping", ({ seed }) => { seed.retailer_products.push({ ...seed.retailer_products[0], id: 162, external_url: "https://example.test/other" }); }, /exactly one retailer\/product mapping/i],
  ];

  for (const [label, mutate, reason] of scenarios) {
    const fixture = optionedLegacyMappingFixture();
    mutate(fixture);
    const supabase = createMockSupabase(fixture.seed);
    setSupabaseForTests(supabase);
    const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });
    assert.equal(result.report.approvedRows.length, 0, label);
    assert.equal(result.blockedRows.length, 1, label);
    assert.match(result.blockedRows[0].block_reason, reason, label);
    assert.equal(supabase.writes.length, 0, label);
  }
});

test("optioned legacy mapping flavour-only parent-size mode fails closed for parent size drift", async () => {
  const scenarios = [
    ["missing parent size", ({ row }) => { row.legacy_parent_size_value = ""; }, /parent size evidence/i],
    ["parent size mismatch", ({ row }) => { row.legacy_parent_size_value = "5000"; }, /parent size evidence mismatch/i],
    ["missing parent proof source", ({ row }) => { row.legacy_parent_size_source = ""; }, /parent size proof source/i],
    ["mixed parent sizes", ({ row }) => { row.legacy_parent_size_all_variants_same = "false"; }, /parent size to be constant/i],
    ["hidden size option", ({ row }) => { row.external_options = JSON.stringify({ Size: "6000g", Flavour: "Banana" }); }, /requires exactly Flavour external option/i],
    ["missing flavour option", ({ row }) => { row.external_options = JSON.stringify({}); }, /requires exactly Flavour external option/i],
  ];

  for (const [label, mutate, reason] of scenarios) {
    const fixture = optionedLegacyMappingFixture({
      rowOverrides: {
        external_options: JSON.stringify({ Flavour: "Banana" }),
        legacy_option_tuple_mode: "flavour_only_parent_size",
        legacy_parent_size_value: "6000",
        legacy_parent_size_unit: "g",
        legacy_parent_size_source: "parent_product_title",
        legacy_parent_size_all_variants_same: "true",
      },
    });
    mutate(fixture);
    const supabase = createMockSupabase(fixture.seed);
    setSupabaseForTests(supabase);
    const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });
    assert.equal(result.report.approvedRows.length, 0, label);
    assert.equal(result.blockedRows.length, 1, label);
    assert.match(result.blockedRows[0].block_reason, reason, label);
    assert.equal(supabase.writes.length, 0, label);
  }
});

test("legacy mapping upgrade treats historical null total_price as mapping-only noop", async () => {
  const fixture = legacyMapping948Fixture({ offerOverrides: { total_price: null } });
  const supabase = createMockSupabase(structuredClone(fixture.seed));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });

  assert.equal(result.blockedRows.length, 0);
  assert.equal(result.report.approvedRows.length, 1);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.meta.operation_type, "legacy_mapping_upgrade");
  assert.equal(plan.retailer_product.action, "update");
  assert.equal(plan.offer.action, "noop");
  assert.equal(plan.offer.values.total_price, null);
  assert.equal(plan.expected_state.offer.total_price, null);
  assert.equal(plan.price_history.action, "noop");
  assert.equal(result.report.offersToUpdate.length, 0);
  assert.equal(result.report.offersUnchanged.length, 1);
  assert.equal(supabase.writes.length, 0);
});

test("standard import still treats historical null total_price as offer drift", async () => {
  const { result, supabase } = await applyExistingOffer({}, { total_price: null });
  const offerUpdate = supabase.writes.find((write) => write.table === "offers");
  const historyWrite = supabase.writes.find((write) => write.table === "price_history");

  assert.equal(result.successful, 1);
  assert.equal(result.rowLevelOffers[0].offerAction, "update");
  assert.equal(offerUpdate.payload.total_price, 29.99);
  assert.equal(historyWrite.payload.total_price, 29.99);
});

test("legacy mapping upgrade with existing correct total_price remains mapping-only noop", async () => {
  const fixture = legacyMapping948Fixture();
  const supabase = createMockSupabase(structuredClone(fixture.seed));
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });

  assert.equal(result.blockedRows.length, 0);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.meta.operation_type, "legacy_mapping_upgrade");
  assert.equal(plan.offer.action, "noop");
  assert.equal(plan.offer.values.total_price, "17.98");
  assert.equal(plan.price_history.action, "noop");
});

test("legacy mapping upgrade fixture 948 fails closed for every identity and mutation guard", async () => {
  const scenarios = [
    ["operation type cannot enable legacy without the input flag", ({ row }) => { delete row.legacy_mapping_upgrade; row.operation_type = "legacy_mapping_upgrade"; }, /operation_type is derived/i],
    ["missing flag keeps the existing block", ({ row }) => { delete row.legacy_mapping_upgrade; delete row.retailer_product_id; delete row.expected_retailer_product_updated_at; }, /conflicting variant evidence/i],
    ["missing mapping id", ({ row }) => { delete row.retailer_product_id; }, /requires retailer_product_id/i],
    ["missing expected timestamp", ({ row }) => { delete row.expected_retailer_product_updated_at; }, /requires expected_retailer_product_updated_at/i],
    ["stale timestamp", ({ row }) => { row.expected_retailer_product_updated_at = "2026-07-12T12:37:51.000+00:00"; }, /updated_at is stale/i],
    ["different URL", ({ row }) => { row.external_url += "-different"; row.affiliate_url = row.external_url; }, /exact external_url/i],
    ["existing different external variant", ({ seed }) => { seed.retailer_products[0].external_variant_id = "other-variant"; }, /null legacy external_variant_id/i],
    ["external variant collision", ({ seed }) => { seed.retailer_products.push({ ...seed.retailer_products[0], id: 949, product_id: 999, external_variant_id: "54879874810234", external_url: "https://example.test/other" }); }, /external_variant_id conflicts/i],
    ["second retailer product", ({ seed }) => { seed.retailer_products.push({ ...seed.retailer_products[0], id: 949, external_url: "https://example.test/other" }); }, /exactly one retailer\/product mapping/i],
    ["second offer", ({ seed }) => { seed.offers.push({ ...seed.offers[0], id: 763, retailer_product_id: 949 }); }, /exactly one retailer\/product offer/i],
    ["offer points to another mapping", ({ seed }) => { seed.offers[0].retailer_product_id = 949; }, /offer identity mismatch/i],
    ["offer points to another variant", ({ seed }) => { seed.offers[0].product_variant_id = 999; }, /offer identity mismatch/i],
    ["attempted product variant change", ({ row }) => { row.product_variant_id = "999"; }, /cannot change product_variant_id/i],
    ["different size evidence", ({ row }) => { row.external_options = JSON.stringify({ Size: "1kg", Flavour: "Unflavoured" }); }, /conflicting variant evidence/i],
    ["different flavour evidence", ({ row }) => { row.external_options = JSON.stringify({ Size: "250g", Flavour: "Chocolate" }); }, /conflicting variant evidence/i],
    ["price change", ({ row }) => { row.price = "13.99"; }, /cannot change offer/i],
    ["shipping change", ({ row }) => { row.shipping_cost = "5.99"; }, /cannot change offer/i],
    ["stock change", ({ row }) => { row.in_stock = "false"; }, /cannot change offer/i],
    ["non-null total drift", ({ seed }) => { seed.offers[0].total_price = 99.99; }, /cannot change offer/i],
  ];

  for (const [label, mutate, reason] of scenarios) {
    const fixture = legacyMapping948Fixture();
    mutate(fixture);
    const supabase = createMockSupabase(fixture.seed);
    setSupabaseForTests(supabase);
    const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });
    assert.equal(result.report.approvedRows.length, 0, label);
    assert.equal(result.blockedRows.length, 1, label);
    assert.match(result.blockedRows[0].block_reason, reason, label);
    assert.equal(supabase.writes.length, 0, label);
  }
});

test("legacy mapping upgrade rerun is an exact idempotent noop", async () => {
  const fixture = legacyMapping948Fixture();
  Object.assign(fixture.seed.retailer_products[0], {
    external_product_id: fixture.row.external_product_id,
    external_variant_id: fixture.row.external_variant_id,
    external_sku: fixture.row.external_sku,
    external_options: JSON.parse(fixture.row.external_options),
    external_gtin: null,
  });
  const supabase = createMockSupabase(fixture.seed);
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.row], { mode: "feed", dryRun: true });
  assert.equal(result.blockedRows.length, 0);
  assert.equal(result.report.approvedRows[0].importPlan.retailer_product.action, "noop");
  assert.equal(result.report.approvedRows[0].importPlan.meta.operation_type, "legacy_mapping_upgrade");
  assert.equal(result.report.approvedRows[0].importPlan.offer.action, "noop");
  assert.equal(result.report.approvedRows[0].importPlan.price_history.action, "noop");
  assert.equal(supabase.writes.length, 0);
});

test("EKM shared-parent URL creates an exact sibling only from distinct complete source identity", async () => {
  const { rows, seed } = ekmSharedParentFixture();
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRowsRaw([rows[1]], {
    mode: "feed",
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product.id, String(seed.products[0].id));
  assert.equal(plan.product_variant.id, String(seed.product_variants[1].id));
  assert.equal(plan.retailer_product.action, "create");
  assert.equal(plan.retailer_product.values.external_product_id, "9000");
  assert.equal(plan.retailer_product.values.external_variant_id, "9002");
  assert.equal(plan.offer.action, "create");
  assert.equal(plan.price_history.action, "create");
  assert.equal(supabase.writes.length, 0);
});

test("EKM shared-parent URL seals a planned canonical variant without a pre-existing variant ID", async () => {
  const parentUrl = "https://wheyokay.com/planned-shared-parent-100-p.asp";
  const fixture = createVariantFixture({
    product_id: "p100",
    external_url: parentUrl,
    affiliate_url: parentUrl,
  });
  fixture.seed.retailer_products.push({
    id: "existing-parent-sibling",
    retailer_id: "r1",
    product_id: "p100",
    product_variant_id: "pv-default",
    external_product_id: "prod_100",
    external_variant_id: "var_100_default",
    external_sku: "SKU-DEFAULT-500",
    external_gtin: "5012345678900",
    external_options: { Flavour: "Unflavoured" },
    external_url: parentUrl,
  });
  const supabase = createMockSupabase(fixture.seed);
  setSupabaseForTests(supabase);

  const result = await runImportRowsRaw([fixture.row], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });

  assert.equal(result.report.approvedRows.length, 1);
  assert.equal(result.report.blockedRows.length, 0);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product_variant.action, "create_variant");
  assert.equal(plan.retailer_product.values.product_variant_id, null);
  assert.equal(plan.retailer_product.identity_contract.version, "1");
  assert.equal(
    plan.retailer_product.identity_contract.approved_url_peers.length,
    2
  );
  assert.equal(supabase.writes.length, 0);
});

test("EKM shared-parent identity collisions remain fail-closed", async () => {
  const scenarios = [
    ["duplicate variant ID", ({ rows }) => {
      rows[1].external_variant_id = rows[0].external_variant_id;
    }, /missing canonical product_variant|conflicting variant evidence/i],
    ["SKU collision", ({ rows }) => {
      rows[1].external_sku = rows[0].external_sku;
    }, /external SKU collision/i],
    ["GTIN collision", ({ rows }) => {
      rows[1].external_gtin = rows[0].external_gtin;
    }, /external GTIN collision/i],
    ["option tuple collision", ({ rows, seed }) => {
      seed.retailer_products[0].external_options =
        JSON.parse(rows[1].external_options);
    }, /option tuple collision/i],
    ["parent ID drift", ({ seed }) => {
      seed.retailer_products[0].external_product_id = "different-parent";
    }, /external product ID drift/i],
    ["variant ID drift", ({ seed }) => {
      seed.retailer_products[0].product_variant_id =
        seed.product_variants[1].id;
    }, /canonical variant collision|variant ID drift/i],
    ["inactive canonical variant", ({ seed }) => {
      seed.product_variants[1].is_active = false;
    }, /missing canonical product_variant/i],
    ["merged canonical product", ({ seed }) => {
      seed.products[0].merged_into_product_id = "merged-product";
    }, /inactive or merged/i],
  ];

  {
    const fixture = ekmSharedParentFixture();
    fixture.rows[1].external_variant_id = "";
    const supabase = createMockSupabase(fixture.seed);
    setSupabaseForTests(supabase);
    await assert.rejects(
      runImportRowsRaw([fixture.rows[1]], { mode: "feed", dryRun: true }),
      /missing external_variant_id/i
    );
    assert.equal(supabase.writes.length, 0);
  }

  for (const [label, mutate, reason] of scenarios) {
    const fixture = ekmSharedParentFixture();
    mutate(fixture);
    const supabase = createMockSupabase(fixture.seed);
    setSupabaseForTests(supabase);
    const result = await runImportRowsRaw([fixture.rows[1]], {
      mode: "feed",
      dryRun: true,
    });
    assert.equal(result.report.approvedRows.length, 0, label);
    assert.equal(result.report.blockedRows.length, 1, label);
    assert.match(
      result.report.blockedRows[0].reason ||
        result.report.blockedRows[0].reasons?.join(" ") ||
        "",
      reason,
      label
    );
    assert.equal(supabase.writes.length, 0, label);
  }
});

test("EKM shared-parent batch blocks duplicate SKU, GTIN, option and canonical identities", async () => {
  const mutations = [
    ["SKU", (rows) => { rows[1].external_sku = rows[0].external_sku; }],
    ["GTIN", (rows) => { rows[1].external_gtin = rows[0].external_gtin; }],
    ["option tuple", (rows) => { rows[1].external_options = rows[0].external_options; }],
    ["parent drift", (rows) => { rows[1].external_product_id = "other-parent"; }],
    ["canonical variant", (rows) => {
      rows[1].product_variant_id = rows[0].product_variant_id;
      rows[1].variant_name = rows[0].variant_name;
      rows[1].size = rows[0].size;
      rows[1].flavour = rows[0].flavour;
      rows[1].external_options = rows[0].external_options;
    }],
  ];
  for (const [label, mutate] of mutations) {
    const fixture = ekmSharedParentFixture({ mappedVariants: 0 });
    mutate(fixture.rows);
    fixture.seed.retailer_products.push({
      id: "legacy-parent-peer",
      retailer_id: fixture.retailer.id,
      product_id: fixture.fixture.product.id,
      product_variant_id: "legacy-default",
      external_product_id: null,
      external_variant_id: null,
      external_sku: null,
      external_gtin: null,
      external_options: null,
      external_url: fixture.parentUrl,
    });
    const supabase = createMockSupabase(fixture.seed);
    setSupabaseForTests(supabase);
    const result = await runImportRowsRaw(fixture.rows, {
      mode: "feed",
      dryRun: true,
    });
    assert.equal(result.report.approvedRows.length, 0, label);
    assert.equal(result.report.blockedRows.length, 2, label);
    assert.equal(
      result.report.blockedRows.some((row) =>
        (row.reasons || [row.reason]).some((reason) =>
          /batch (?:source identity .* collision|shared parent URL external product ID drift)/i
            .test(reason)
        )
      ),
      true,
      label
    );
  }
});

test("EKM shared-parent evidence preserves exact flavour and size separation", async () => {
  const { rows, seed } = ekmSharedParentFixture();
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([rows[1]], {
    mode: "feed",
    dryRun: true,
  });
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product_variant.id, String(seed.product_variants[1].id));
  assert.equal(plan.product_variant.evidence.flavour, "vanilla");
  assert.equal(plan.product_variant.evidence.size_value, "1000");
  assert.equal(plan.product_variant.evidence.size_unit, "g");
});

test("EKM shared-parent pack and format evidence selects only the exact variant", async () => {
  const fixture = ekmSharedParentFixture();
  const baseVariant = fixture.seed.product_variants[1];
  const exactVariant = {
    ...baseVariant,
    id: "pv-vanilla-1kg-2-pack-capsule",
    variant_key: "vanilla-1kg-2-pack-capsule",
    display_name: "Vanilla / 1kg / 2 pack / Capsule",
    pack_count: 2,
    product_format: "capsule",
  };
  fixture.seed.products[0].product_format = null;
  fixture.seed.product_variants[1] = exactVariant;
  fixture.rows[1] = {
    ...fixture.rows[1],
    product_variant_id: exactVariant.id,
    external_options: JSON.stringify({
      Size: "1kg",
      Flavour: "Vanilla",
      Pack: "2",
      Format: "Capsule",
    }),
    variant_name: exactVariant.display_name,
    pack_count: "2",
    product_format: "capsule",
  };
  const supabase = createMockSupabase(fixture.seed);
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.rows[1]], {
    mode: "feed",
    dryRun: true,
  });
  assert.equal(result.report.approvedRows.length, 1);
  const evidence = result.report.approvedRows[0].importPlan.product_variant.evidence;
  assert.equal(evidence.pack_count, "2");
  assert.equal(evidence.product_format, "capsule");
  assert.equal(
    result.report.approvedRows[0].importPlan.product_variant.id,
    exactVariant.id
  );
});

test("EKM shared-parent rerun is idempotent and variant-addressed Shopify semantics stay unchanged", async () => {
  const ekm = ekmSharedParentFixture({ mappedVariants: 2 });
  let supabase = createMockSupabase(ekm.seed);
  setSupabaseForTests(supabase);
  const rerun = await runImportRowsRaw(ekm.rows, {
    mode: "feed",
    dryRun: true,
  });
  assert.equal(rerun.report.approvedRows.length, 2);
  assert.equal(rerun.report.retailerProductsUnchanged.length, 2);
  assert.equal(rerun.report.offersUnchanged.length, 2);
  assert.equal(rerun.report.priceHistoryRowsToCreate.length, 0);
  assert.equal(supabase.writes.length, 0);

  const shopify = stage2Seed({ withMappings: true, withOffers: true });
  shopify.seed.retailer_products[0].external_product_id = null;
  shopify.seed.retailer_products[0].external_variant_id = null;
  supabase = createMockSupabase(shopify.seed);
  setSupabaseForTests(supabase);
  const unchanged = await runImportRowsRaw([shopify.fixture.rows[0]], {
    mode: "feed",
    dryRun: true,
  });
  assert.equal(unchanged.report.approvedRows.length, 1);
  assert.equal(
    unchanged.report.approvedRows[0].importPlan.retailer_product.action,
    "update"
  );
  assert.equal(unchanged.report.approvedRows[0].mapping.id, "rp-1");
});

test("Stage 2 retailer product payload preserves Shopify variant identity and retailer-only GTIN", () => {
  const { fixture } = stage2Seed();
  const row = fixture.rows[0];
  const payload = buildRetailerProductPayload({
    row,
    retailerId: fixture.retailer.id,
    productId: fixture.product.id,
    name: row.product_name,
    slug: row.slug,
    offerUrl: row.affiliate_url,
    matchMethod: "external_variant_id",
    matchConfidence: 100,
  });

  assert.equal(payload.external_product_id, row.external_product_id);
  assert.equal(payload.external_variant_id, row.external_variant_id);
  assert.equal(payload.external_sku, row.external_sku);
  assert.deepEqual(payload.external_options, JSON.parse(row.external_options));
  assert.equal(payload.external_gtin, row.external_gtin);
  assert.equal(Object.hasOwn(payload, "gtin"), false);
});

test("Stage 2 external_options accepts only JSON objects and blocks invalid rows", async () => {
  assert.deepEqual(parseExternalOptions('{"Size":"500g"}'), { Size: "500g" });
  assert.throws(() => parseExternalOptions("not-json"), /valid JSON object/i);
  assert.throws(() => parseExternalOptions('["500g"]'), /JSON object/i);
  assert.throws(() => parseExternalOptions('"500g"'), /JSON object/i);

  for (const externalOptions of ["not-json", '["500g"]', '"500g"']) {
    const { fixture, seed } = stage2Seed();
    const supabase = createMockSupabase(seed);
    setSupabaseForTests(supabase);

    const result = await runImportRows(
      [{ ...fixture.rows[0], external_options: externalOptions }],
      { mode: "feed", dryRun: true }
    );

    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(result.report.invalidRows.length, 1);
    assert.equal(supabase.writes.length, 0);
  }
});

test("Stage 2 identity distinguishes two Shopify variants where product plus retailer does not", () => {
  const { fixture } = stage2Seed();
  const legacyKeys = new Set(
    fixture.rows.map(() => `${fixture.product.id}:${fixture.retailer.id}`)
  );
  const stage2Keys = new Set(
    fixture.rows.map(
      (row) => `${fixture.retailer.id}:${row.external_variant_id}`
    )
  );

  assert.equal(legacyKeys.size, 1);
  assert.equal(stage2Keys.size, 2);
});

test("Stage 2 dry-run plans two retailer products and two offers for one retailer and canonical product", async () => {
  const { fixture, seed } = stage2Seed();
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows(fixture.rows, { mode: "feed", dryRun: true });

  assert.equal(result.report.collisionGroups.length, 0);
  assert.equal(result.report.approvedRows.length, 2);
  assert.equal(result.report.retailerProductsToCreate.length, 2);
  assert.equal(result.report.offersToCreate.length, 2);
  assert.equal(result.planned, 2);
  assert.equal(supabase.writes.length, 0);
});

test("Stage 2 mixed batch never reuses variant A offer when variant B mapping is new", async () => {
  const { fixture, seed } = stage2Seed({ withMappings: true, withOffers: true });
  seed.retailer_products = seed.retailer_products.slice(0, 1);
  seed.offers = seed.offers.slice(0, 1);
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const dryRun = await runImportRows([fixture.rows[1]], {
    mode: "feed",
    dryRun: true,
  });
  assert.equal(dryRun.report.retailerProductsToCreate.length, 1);
  assert.equal(dryRun.report.offersToCreate.length, 1);
  assert.equal(dryRun.report.offersToUpdate.length, 0);
  assert.equal(dryRun.report.approvedRows[0].existingOffer, null);

  const apply = await runImportRows([fixture.rows[1]], { mode: "feed" });
  assert.equal(apply.successful, 1);
  assert.equal(apply.successfulRows.length, 1);
  assert.equal(apply.failedRows.length, 0);
  assert.equal(supabase.tables.retailer_products.length, 2);
  assert.equal(supabase.tables.offers.length, 2);
  assert.equal(supabase.tables.offers[0].retailer_product_id, "rp-1");
  assert.notEqual(supabase.tables.offers[1].retailer_product_id, "rp-1");
  assert.equal(supabase.tables.offers[1].product_variant_id, "pv-vanilla-1kg");
});

test("Stage 2 apply creates separate linked retailer products and offers without changing products.gtin", async () => {
  const { fixture, seed } = stage2Seed();
  const originalProduct = structuredClone(seed.products[0]);
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows(fixture.rows, { mode: "feed" });

  assert.equal(result.successful, 2);
  assert.equal(supabase.tables.retailer_products.length, 2);
  assert.equal(supabase.tables.offers.length, 2);
  assert.equal(new Set(supabase.tables.retailer_products.map((row) => row.id)).size, 2);
  assert.equal(new Set(supabase.tables.retailer_products.map((row) => row.external_variant_id)).size, 2);
  for (let index = 0; index < fixture.rows.length; index += 1) {
    const row = fixture.rows[index];
    const mapping = supabase.tables.retailer_products.find(
      (candidate) => candidate.external_variant_id === row.external_variant_id
    );
    const offer = supabase.tables.offers.find(
      (candidate) => candidate.retailer_product_id === mapping?.id
    );

    assert(mapping);
    assert(offer);
    assert.equal(mapping.external_product_id, row.external_product_id);
    assert.equal(mapping.external_sku, row.external_sku);
    assert.deepEqual(mapping.external_options, JSON.parse(row.external_options));
    assert.equal(mapping.external_gtin, row.external_gtin);
    assert.equal(mapping.product_variant_id, fixture.productVariants[index].id);
    assert.equal(offer.product_variant_id, fixture.productVariants[index].id);
  }
  assert.deepEqual(supabase.tables.products[0], originalProduct);
});

test("Stage 2 rerun is idempotent and looks up offers by retailer product identity", async () => {
  const { fixture, seed } = stage2Seed({ withMappings: true, withOffers: true });
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows(fixture.rows, { mode: "feed", dryRun: true });

  assert.equal(result.report.retailerProductsToCreate.length, 0);
  assert.equal(result.report.retailerProductsToUpdate.length, 0);
  assert.equal(result.report.retailerProductsUnchanged.length, 2);
  assert.equal(result.report.offersToCreate.length, 0);
  assert.equal(result.report.offersToUpdate.length, 0);
  assert.equal(result.report.offersUnchanged.length, 2);
  assert.equal(
    supabase.operations.some(
      (operation) =>
        operation.type === "read" &&
        operation.table === "retailer_products" &&
        operation.filters.some((filter) => filter.field === "external_variant_id")
    ),
    true
  );
  assert.equal(
    supabase.operations.some(
      (operation) =>
        operation.type === "read" &&
        operation.table === "offers" &&
        operation.filters.some((filter) => filter.field === "retailer_product_id")
    ),
    true
  );
  assert.equal(
    supabase.operations.some(
      (operation) =>
        operation.type === "read" &&
        operation.table === "offers" &&
        operation.filters.some((filter) => filter.field === "product_id") &&
        operation.filters.some((filter) => filter.field === "retailer_id")
    ),
    false
  );
  assert.equal(supabase.writes.length, 0);
});

test("Stage 2 price update changes only the selected Shopify variant offer", async () => {
  const { fixture, seed } = stage2Seed({ withMappings: true, withOffers: true });
  const originalFirstOffer = structuredClone(seed.offers[0]);
  const updatedVanilla = { ...fixture.rows[1], price: "37.49" };
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows([updatedVanilla], { mode: "feed" });

  assert.equal(result.successful, 1);
  assert.deepEqual(result.report.offersToUpdate[0].changes.price, {
    before: 39.99,
    after: "37.49",
  });
  assert.deepEqual(supabase.tables.offers[0], originalFirstOffer);
  assert.equal(supabase.tables.offers[1].price, 37.49);
  assert.equal(supabase.tables.offers[1].retailer_product_id, "rp-2");
  const offerUpdate = supabase.writes.find(
    (write) => write.table === "offers" && write.operation === "update"
  );
  assert.deepEqual(
    Object.keys(offerUpdate.payload).sort(),
    ["last_checked_at", "price", "total_price"].sort()
  );
});

test("Stage 2 stock and URL updates remain scoped to the selected Shopify variant", async () => {
  const scenarios = [
    {
      overrides: { in_stock: "false" },
      expected: { in_stock: false },
      keys: ["in_stock", "last_checked_at"],
    },
    {
      overrides: {
        affiliate_url: "https://www.discount-supplements.co.uk/products/iso-xp-vanilla-new?variant=shopify-variant-vanilla-1kg",
      },
      expected: {
        url: "https://www.discount-supplements.co.uk/products/iso-xp-vanilla-new?variant=shopify-variant-vanilla-1kg",
      },
      keys: ["last_checked_at", "url"],
    },
  ];

  for (const scenario of scenarios) {
    const { fixture, seed } = stage2Seed({ withMappings: true, withOffers: true });
    const originalFirstOffer = structuredClone(seed.offers[0]);
    const supabase = createMockSupabase(seed);
    setSupabaseForTests(supabase);

    const result = await runImportRows(
      [{ ...fixture.rows[1], ...scenario.overrides }],
      { mode: "feed" }
    );

    assert.equal(result.successful, 1);
    assert.deepEqual(supabase.tables.offers[0], originalFirstOffer);
    assert.equal(supabase.tables.offers[1].retailer_product_id, "rp-2");
    for (const [field, value] of Object.entries(scenario.expected)) {
      assert.equal(supabase.tables.offers[1][field], value);
    }
    const offerUpdate = supabase.writes.find(
      (write) => write.table === "offers" && write.operation === "update"
    );
    assert.equal(Object.hasOwn(offerUpdate.payload, "last_checked_at"), true);
    for (const key of Object.keys(scenario.expected)) {
      assert.equal(Object.hasOwn(offerUpdate.payload, key), true);
    }
    assert.equal(Object.hasOwn(offerUpdate.payload, "retailer_product_id"), false);
  }
});

test("Stage 2 resolves flavour and size evidence to the exact canonical product variant", async () => {
  const { fixture, seed } = stage2Seed();

  for (let index = 0; index < fixture.rows.length; index += 1) {
    const isolatedSeed = {
      ...seed,
      products: seed.products.map((row) => ({ ...row })),
      product_variants: seed.product_variants.map((row) => ({ ...row })),
      retailer_products: [],
      offers: [],
      price_history: [],
    };
    const supabase = createMockSupabase(isolatedSeed);
    setSupabaseForTests(supabase);

    const result = await runImportRows([fixture.rows[index]], { mode: "feed" });
    const mapping = supabase.tables.retailer_products[0];
    const offer = supabase.tables.offers[0];

    assert.equal(result.successful, 1);
    assert.equal(mapping.product_variant_id, fixture.productVariants[index].id);
    assert.equal(offer.retailer_product_id, mapping.id);
    assert.equal(offer.product_variant_id, fixture.productVariants[index].id);
  }
});

test("explicit Shopify flavour evidence preserves full multi-word identity", () => {
  const flavours = [
    "Fruit Burst",
    "Fruit Fusion",
    "Fruit Punch",
    "Fruit Salad",
    "Icy Blue Razz",
    "Blue Raspberry",
    "Rainbow Unicorn",
    "Candy Ice Blast",
    "Green Apple",
    "Watermelon",
    "Pineapple Millions",
    "Cola Millions",
    "Cherry Limeade",
    "Raspberry Mojito",
  ];
  const normalized = flavours.map(normalizeFlavour);

  assert.equal(new Set(normalized).size, flavours.length);
  assert.notEqual(normalizeFlavour("Fruit Burst"), normalizeFlavour("Fruit Fusion"));
  assert.notEqual(normalizeFlavour("Fruit Burst"), normalizeFlavour("Fruit Punch"));
  assert.notEqual(normalizeFlavour("Fruit Burst"), normalizeFlavour("Fruit Salad"));
  assert.notEqual(normalizeFlavour("Blue Raspberry"), normalizeFlavour("Icy Blue Razz"));
  assert.notEqual(normalizeFlavour("Cola Millions"), normalizeFlavour("Pineapple Millions"));

  for (const flavour of flavours) {
    const row = {
      retailer_name: "Discount Supplements",
      retailer_website: "https://www.discount-supplements.co.uk",
      external_variant_id: `variant-${normalizeFlavour(flavour).replace(/ /g, "-")}`,
      external_options: JSON.stringify({ Size: "390g", Flavour: flavour }),
      flavour,
      product_name: "Applied Nutrition Amino Fuel EAA 390g",
      product_format: "powder",
    };
    assert.equal(parseVariantIdentity(row).flavour, normalizeFlavour(flavour));
    assert.match(rowIdentityKey(row), new RegExp(`\\|${row.external_variant_id}$`));
  }
});

test("Batch A exact 25-row fixture produces 25 isolated create plans", async () => {
  const fixture = batchA25Fixture();
  const supabase = createMockSupabase({
    retailers: [{
      id: 4,
      name: "Discount Supplements",
      slug: "discount-supplements",
      website: "https://www.discount-supplements.co.uk",
    }],
    products: fixture.products,
    product_variants: fixture.productVariants,
    retailer_products: [],
    offers: [],
    price_history: [],
  });
  setSupabaseForTests(supabase);

  const result = await runImportRowsRaw(fixture.rows, { mode: "feed", dryRun: true });
  const plans = result.report.approvedRows.map((item) => item.importPlan);
  const externalVariantIds = plans.map(
    (plan) => plan.retailer_product.values.external_variant_id
  );
  const planFingerprints = plans.map((plan) => plan.meta.plan_fingerprint);

  assert.equal(result.planned, 25);
  assert.equal(result.report.blockedRows.length, 0);
  assert.equal(result.report.deduplicatedRows.length, 0);
  assert.equal(new Set(externalVariantIds).size, 25);
  assert.equal(new Set(planFingerprints).size, 25);
  assert.equal(plans.every((plan) => plan.meta.operation_type === "standard_import"), true);
  assert.equal(plans.every((plan) => plan.retailer_product.action === "create"), true);
  assert.equal(plans.every((plan) => plan.offer.action === "create"), true);
  assert.equal(plans.every((plan) => plan.price_history.action === "create"), true);

  for (let index = 0; index < plans.length; index += 1) {
    const expectedVariant = fixture.productVariants.find(
      (variant) => variant.externalVariantId === fixture.rows[index].external_variant_id
    );
    assert.equal(plans[index].product_variant.id, String(expectedVariant.id));
    assert.equal(
      plans[index].product_variant.evidence.flavour,
      normalizeFlavour(fixture.rows[index].flavour)
    );
  }

  const formerlyProblematicRows = [5, 6, 7, 8, 11, 12, 13, 14, 17, 18, 19];
  for (const rowNumber of formerlyProblematicRows) {
    const item = result.report.approvedRows.find((row) => row.rowNumber === rowNumber + 1);
    assert(item, `source row ${rowNumber} must produce a plan`);
    assert.equal(
      item.importPlan.product_variant.evidence.flavour,
      normalizeFlavour(fixture.rows[rowNumber - 1].flavour)
    );
  }
});

test("Shopify flavour conflicts and external variant duplicate drift are fail-closed", async () => {
  const fixture = batchA25Fixture();
  const seed = {
    retailers: [{ id: 4, name: "Discount Supplements", slug: "discount-supplements" }],
    products: fixture.products,
    product_variants: fixture.productVariants,
    retailer_products: [],
    offers: [],
    price_history: [],
  };

  let supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);
  const mismatch = await runImportRowsRaw([{
    ...fixture.rows[4],
    flavour: "Fruit Fusion",
  }], { mode: "feed", dryRun: true });
  assert.equal(mismatch.report.approvedRows.length, 0);
  assert.match(mismatch.report.blockedRows[0].block_reason, /conflicting variant evidence/i);

  supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);
  const identical = await runImportRowsRaw(
    [fixture.rows[4], structuredClone(fixture.rows[4])],
    { mode: "feed", dryRun: true }
  );
  assert.equal(identical.report.approvedRows.length, 1);
  assert.equal(identical.report.deduplicatedRows.length, 1);

  supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);
  const drift = await runImportRowsRaw(
    [fixture.rows[4], { ...fixture.rows[4], price: "19.99" }],
    { mode: "feed", dryRun: true }
  );
  assert.equal(drift.report.approvedRows.length, 0);
  assert.equal(drift.report.deduplicatedRows.length, 0);
  assert.equal(drift.report.blockedRows.length, 2);
  assert.equal(
    drift.report.blockedRows.every((row) =>
      /duplicate variant identity has conflicting source row data/i.test(row.block_reason)
    ),
    true
  );
});

test("Stage 2 dry-run blocks missing and ambiguous canonical variant resolution", async () => {
  const { fixture, seed } = stage2Seed();
  const cases = [
    {
      label: "missing",
      variants: seed.product_variants.slice(1),
      reason: /missing canonical product_variant/i,
    },
    {
      label: "ambiguous",
      variants: [
        seed.product_variants[0],
        {
          ...seed.product_variants[0],
          id: "pv-chocolate-500g-duplicate",
          variant_key: "chocolate-500g-duplicate",
        },
      ],
      reason: /ambiguous canonical product_variant/i,
    },
  ];

  for (const scenario of cases) {
    const supabase = createMockSupabase({
      ...seed,
      product_variants: scenario.variants,
      retailer_products: [],
      offers: [],
      price_history: [],
    });
    setSupabaseForTests(supabase);

    const result = await runImportRows([fixture.rows[0]], {
      mode: "feed",
      dryRun: true,
    });

    assert.equal(result.report.approvedRows.length, 0, scenario.label);
    assert.equal(result.report.ambiguousRows.length, 1, scenario.label);
    assert.match(result.report.ambiguousRows[0].reason, scenario.reason);
    assert.equal(supabase.writes.length, 0);
  }
});

test("Stage 2 dry-run blocks conflicting row and external option evidence", async () => {
  const { fixture, seed } = stage2Seed();
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const result = await runImportRows(
    [
      {
        ...fixture.rows[0],
        external_options: JSON.stringify({ Size: "1kg", Flavour: "Chocolate" }),
      },
    ],
    { mode: "feed", dryRun: true }
  );

  assert.equal(result.report.approvedRows.length, 0);
  assert.equal(result.report.ambiguousRows.length, 1);
  assert.match(result.report.ambiguousRows[0].reason, /conflicting variant evidence/i);
  assert.equal(supabase.writes.length, 0);
});

test("size normalization uses base mass and volume units and rejects invalid evidence", async () => {
  assert.deepEqual(parseSize("0.5kg"), {
    value: "500",
    unit: "g",
    dimension: "mass",
  });
  assert.deepEqual(parseSize("1L"), {
    value: "1000",
    unit: "ml",
    dimension: "volume",
  });
  assert.equal(parseSize("500oz"), null);
  assert.equal(parseSize("0kg"), null);

  const { fixture, seed } = stage2Seed();
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);
  const accepted = await runImportRowsRaw([fixture.rows[1]], {
    mode: "feed",
    dryRun: true,
  });
  assert.equal(accepted.report.approvedRows.length, 1);
  assert.equal(accepted.report.approvedRows[0].importPlan.product_variant.evidence.size_value, "1000");
  assert.equal(accepted.report.approvedRows[0].importPlan.product_variant.evidence.size_unit, "g");

  for (const Size of ["1L", "500oz", "0kg"]) {
    const blocked = await runImportRowsRaw(
      [{ ...fixture.rows[1], external_options: JSON.stringify({ Size, Flavour: "Vanilla" }) }],
      { mode: "feed", dryRun: true }
    );
    assert.equal(blocked.report.approvedRows.length, 0);
    assert.equal(blocked.report.blockedRows.length, 1);
  }
});

test("canonical feed rows accept explicit servings as count size evidence", async () => {
  const { fixture, seed } = stage2Seed();
  fixture.rows[1] = {
    ...fixture.rows[1],
    external_variant_id: "shopify-variant-sberry-peaches-25-servings",
    external_sku: "ISOXP-SBERRY-25SERV",
    external_options: JSON.stringify({ Size: "25 servings", Flavour: "S'Berry & Peaches" }),
    variant_name: "S'Berry & Peaches / 25 servings",
    external_url: "https://www.discount-supplements.co.uk/products/iso-xp?variant=shopify-variant-sberry-peaches-25-servings",
    affiliate_url: "https://www.discount-supplements.co.uk/products/iso-xp?variant=shopify-variant-sberry-peaches-25-servings",
    size: "25",
    size_unit: "servings",
    flavour: "S'Berry & Peaches",
  };
  seed.product_variants[1] = {
    ...seed.product_variants[1],
    variant_key: "s-berry-and-peaches-25-servings",
    display_name: "S'Berry & Peaches / 25 servings",
    flavour_code: "s'berry and peaches",
    flavour_label: "S'Berry & Peaches",
    size_value: 25,
    size_unit: "servings",
  };

  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const accepted = await runImportRowsRaw([fixture.rows[1]], {
    mode: "feed",
    dryRun: true,
  });

  assert.equal(accepted.report.approvedRows.length, 1);
  assert.equal(accepted.report.blockedRows.length, 0);
  assert.equal(accepted.report.approvedRows[0].importPlan.product_variant.evidence.flavour, "s'berry and peaches");
  assert.equal(accepted.report.approvedRows[0].importPlan.product_variant.evidence.size_value, "25");
  assert.equal(accepted.report.approvedRows[0].importPlan.product_variant.evidence.size_unit, "servings");
});

test("total_price-only drift updates once, records one history row, then becomes noop", async () => {
  const { fixture, seed } = stage2Seed({ withMappings: true, withOffers: true });
  seed.offers[1].total_price = 999;
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);

  const applied = await runImportRows([fixture.rows[1]], { mode: "feed" });
  assert.equal(applied.successful, 1);
  assert.deepEqual(applied.report.offersToUpdate[0].changes.total_price, {
    before: 999,
    after: "44.98",
  });
  assert.equal(supabase.tables.offers[1].price, 39.99);
  assert.equal(supabase.tables.offers[1].shipping_cost, 4.99);
  assert.equal(supabase.tables.offers[1].total_price, 44.98);
  assert.equal(supabase.tables.price_history.length, 1);

  const rerun = await runImportRowsRaw([fixture.rows[1]], { mode: "feed", dryRun: true });
  assert.equal(rerun.report.offersToUpdate.length, 0);
  assert.equal(rerun.report.offersUnchanged.length, 1);
  assert.equal(supabase.tables.price_history.length, 1);
});

test("external_options key order is canonically equal and does not cause an update", async () => {
  const { fixture, seed } = stage2Seed({ withMappings: true, withOffers: true });
  seed.retailer_products[1].external_options = { Flavour: "Vanilla", Size: "1kg" };
  const supabase = createMockSupabase(seed);
  setSupabaseForTests(supabase);
  const result = await runImportRowsRaw([fixture.rows[1]], { mode: "feed", dryRun: true });
  assert.equal(result.report.retailerProductsToUpdate.length, 0);
  assert.equal(result.report.retailerProductsUnchanged.length, 1);
  assert.deepEqual(result.report.retailerProductsUnchanged[0].changes, {});
});

test("manual import strictly blocks invalid shared input fields", async () => {
  const scenarios = [
    { in_stock: "maybe" },
    { url: "", aw_deep_link: "", affiliate_url: "", external_url: "", merchant_deep_link: "" },
    { price: "not-a-price" },
    { external_options: "{broken" },
  ];
  for (const overrides of scenarios) {
    const supabase = createMockSupabase();
    setSupabaseForTests(supabase);
    const result = await runImportRowsRaw([baseFeedRow(overrides)], {
      mode: "manual",
      dryRun: true,
    });
    assert.equal(result.report.approvedRows.length, 0);
    assert.equal(result.blockedRows.length, 1);
    assert.equal(supabase.writes.length, 0);
  }
});

test("programmatic CSV writes are disabled in favour of the artifact workflow", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);
  await assert.rejects(
    runImportRowsRaw([baseFeedRow()], { mode: "feed" }),
    /artifact approval workflow/i
  );
  await assert.rejects(
    runImportRowsRaw([baseFeedRow(), baseFeedRow()], {
      mode: "feed",
      pilotApply: true,
      approvalId: "approval-1",
    }),
    /artifact approval workflow/i
  );
  await assert.rejects(
    runImportRowsRaw([baseFeedRow()], { mode: "feed", pilotApply: true }),
    /artifact approval workflow/i
  );
  await assert.rejects(
    runImportRowsRaw([baseFeedRow()], {
      mode: "feed",
      pilotApply: true,
      approvalIds: ["approval-1", "approval-2"],
    }),
    /artifact approval workflow/i
  );
});

test("canonical JSON rejects undefined and decimal strings cover cross-runtime vectors", () => {
  for (const [input, expected] of [
    ["0.0000001", "0.0000001"],
    ["0.000001", "0.000001"],
    ["1e21", "1000000000000000000000"],
    ["1000.0", "1000"],
    [-0, "0"],
  ]) {
    assert.equal(normalizeDecimalString(input), expected);
  }
  assert.throws(() => canonicalJson({ value: undefined }), /undefined is not allowed/);
  assert.throws(() => canonicalJson([undefined]), /undefined is not allowed/);
  assert.equal(canonicalJson({ value: null }), '{"value":null}');
});

test("dry-run artifact is the sole immutable input for approval and pilot apply", async () => {
  const supabase = createMockSupabase();
  setSupabaseForTests(supabase);
  const rowA = baseFeedRow();
  const rowB = baseFeedRow({ price: "31.25" });
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "supplementscout-artifact-workflow-"));
  const sourceA = Buffer.from(JSON.stringify(rowA));
  const sourceBPath = path.join(directory, "source-b.json");
  fs.writeFileSync(sourceBPath, JSON.stringify(rowB));
  try {
    const dryRunA = await runImportRowsRaw([rowA], { mode: "feed", dryRun: true });
    const artifactAPath = path.join(directory, "artifact-a.json");
    const artifactA = writeDryRunArtifact([rowA], dryRunA, {
      artifactPath: artifactAPath,
      runId: "artifact-run-a",
      sourceBytes: sourceA,
      sourceFileName: "source-a.json",
      environmentMarker: "test",
    });
    const entryA = artifactA.artifact.plans[0];
    assert.equal(artifactA.artifact.row_count, "1");
    assert.equal(entryA.operation_type, "standard_import");
    assert.equal(entryA.operation_type, entryA.resolved_plan.meta.operation_type);
    assert.equal(entryA.resolved_plan.offer.values.price, "29.99");
    assert.equal(typeof entryA.resolved_plan.retailer.id, "string");
    assert.equal(supabase.writes.length, 0);

    const approvedA = await approveArtifactPlan({
      artifactPath: artifactAPath,
      planFingerprint: entryA.plan_fingerprint,
    });
    assert.equal(approvedA.artifactSha256, artifactA.artifactSha256);
    assert.equal(approvedA.sourceRowFingerprint, entryA.source_row_fingerprint);
    assert.ok(approvedA.expiresAt);
    assert.equal(supabase.writes.length, 0);

    const dryRunB = await runImportRowsRaw([rowB], { mode: "feed", dryRun: true });
    const artifactBPath = path.join(directory, "artifact-b.json");
    const artifactB = writeDryRunArtifact([rowB], dryRunB, {
      artifactPath: artifactBPath,
      runId: "artifact-run-b",
      sourceContent: JSON.stringify(rowB),
      sourceFileName: "source-b.json",
      environmentMarker: "test",
    });
    await assert.rejects(
      applyArtifactPlan({
        artifactPath: artifactBPath,
        planFingerprint: artifactB.artifact.plans[0].plan_fingerprint,
        approvalId: approvedA.approvalId,
        pilotApply: true,
      }),
      /artifact_sha256 mismatch/
    );
    await assert.rejects(
      approveArtifactPlan({
        artifactPath: artifactAPath,
        planFingerprint: entryA.plan_fingerprint,
        sourcePath: sourceBPath,
      }),
      /Source file SHA-256/
    );

    fs.appendFileSync(artifactAPath, " ");
    await assert.rejects(
      applyArtifactPlan({
        artifactPath: artifactAPath,
        planFingerprint: entryA.plan_fingerprint,
        approvalId: approvedA.approvalId,
        pilotApply: true,
      }),
      /artifact SHA-256 mismatch/i
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

function reviewedV2Profile(target = "STAGING") {
  const project = target === "STAGING" ? "hxnrsyyqffztlvcrtgbf" : "aftboxmrdgyhizicfsfu";
  return {
    manifest: {
      kind: "reviewed-catalogue-package-v2",
      target_environment: target,
      target_project_ref: project,
      retailer: { id: 12, name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test" },
    },
    profile: { row_count: 1, rows: [{
      review_row: 1,
      action: "create_product_with_variant",
      external_product_id: "10000000000001",
      external_variant_id: "20000000000001",
      product_id: null,
      product_variant_id: null,
      product_name: "Example Creatine Monohydrate 500g",
      variant_name: "Unflavoured / 500g",
      flavour: "unflavoured",
      size_value: "500",
      size_unit: "g",
      pack_count: 1,
      product_format: "powder",
      unit_count: null,
      unit_type: null,
      external_url: "https://example.test/products/creatine?variant=20000000000001",
      affiliate_url: "https://affiliate.example/click?variant=20000000000001",
      brand: "Example Nutrition",
      category: "Creatine",
    }] },
  };
}

function reviewedV3Profile(reviewed, target = "STAGING") {
  const project = target === "STAGING" ? "hxnrsyyqffztlvcrtgbf" : "aftboxmrdgyhizicfsfu";
  return {
    manifest: {
      schema_version: 3,
      kind: "reviewed-catalogue-package-v3",
      source_platform: "shopify",
      target_environment: target,
      target_project_ref: project,
      retailer: { id: 12, name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test" },
    },
    profile: { row_count: 1, rows: [reviewed] },
  };
}

function reviewedV3CanonicalEvidenceSourceRow({ productIdentity, brand, externalVariantId }) {
  return {
    retailer_name: "Example Nutrition",
    retailer_website: "https://example.test",
    external_product_id: `product-${externalVariantId}`,
    external_variant_id: externalVariantId,
    external_sku: `SKU-${externalVariantId}`,
    external_options: JSON.stringify({ Size: "12 x Packs of 2 x 22g Cups", Weight: "265g" }),
    product_name: productIdentity,
    variant_name: "Milk Chocolate Hazelnut / 12 Pack",
    brand,
    category: "Protein Bars",
    product_format: "bar",
    price: "19.99",
    in_stock: true,
    __reviewed_catalogue_identity: {
      contract: "reviewed-catalogue-package-v3",
      source_row_fingerprint: null,
      canonical_identity_evidence: {
        contract_version: "1",
        binding: {
          external_variant_id: externalVariantId,
          source_row_fingerprint: null,
        },
        raw_source_facts: [{
          fact_id: "raw-pack-structure",
          role: "pack_structure",
          raw_value: "12 x Packs of 2 x 22g Cups",
          source_key: "Size",
          source_row_fingerprint: null,
        }],
        external_evidence_facts: [{
          fact_id: "manufacturer-pack-count",
          role: "pack_count",
          normalized_value: "12",
          unit: "packs",
          source_content_sha256: "b".repeat(64),
        }],
        derived_facts: [],
        canonical_selected_facts: [{
          role: "pack_count",
          selected_fact_id: "manufacturer-pack-count",
          normalized_value: "12",
          unit: "packs",
        }],
        conflict_records: [],
        evidence_review_decision: {
          decision: "ACCEPT_EXACT_FACTS_FOR_CANONICAL_IDENTITY",
          decision_evidence_sha256: null,
        },
      },
    },
  };
}

function finalizeReviewedV3CanonicalEvidenceSourceRow(row, fingerprint, evidenceSha) {
  const finalized = structuredClone(row);
  const identity = finalized.__reviewed_catalogue_identity;
  const evidence = identity.canonical_identity_evidence;
  identity.source_row_fingerprint = fingerprint;
  evidence.binding.source_row_fingerprint = fingerprint;
  for (const fact of evidence.raw_source_facts) fact.source_row_fingerprint = fingerprint;
  evidence.evidence_review_decision.decision_evidence_sha256 = evidenceSha;
  return finalized;
}

test("legacy source-row fingerprint remains byte-for-byte compatible", () => {
  const row = {
    retailer_name: "Legacy Nutrition",
    external_product_id: "100",
    external_variant_id: "200",
    price: "10.00",
    in_stock: true,
    external_options: '{"Size":"60 Capsules"}',
  };
  assert.equal(
    sourceRowFingerprint(row),
    "e3f0ccd0e3e0d524f13e5ee1c6f22e707e81d0e8ae9d7bae090d34bf05fa29c3",
  );
});

test("reviewed V3 source projection neutralizes only canonical-evidence self references", () => {
  const provisional = reviewedV3CanonicalEvidenceSourceRow({
    productIdentity: "KAYOW Protein Butter Cups",
    brand: "KAYOW",
    externalVariantId: "57417961668982",
  });
  const sourceFingerprint = sourceRowFingerprint(provisional);
  const finalized = finalizeReviewedV3CanonicalEvidenceSourceRow(
    provisional,
    sourceFingerprint,
    "c".repeat(64),
  );
  const projection = sourceFingerprintProjection(finalized);

  assert.equal(sourceRowFingerprint(finalized), sourceFingerprint);
  assert.equal(projection.__reviewed_catalogue_identity.source_row_fingerprint, null);
  assert.equal(projection.__reviewed_catalogue_identity.canonical_identity_evidence.binding.source_row_fingerprint, null);
  assert.equal(projection.__reviewed_catalogue_identity.canonical_identity_evidence.raw_source_facts[0].source_row_fingerprint, null);
  assert.equal(projection.__reviewed_catalogue_identity.canonical_identity_evidence.evidence_review_decision.decision_evidence_sha256, null);
  assert.equal(projection.price, "19.99");
  assert.equal(projection.__reviewed_catalogue_identity.canonical_identity_evidence.raw_source_facts[0].raw_value, "12 x Packs of 2 x 22g Cups");
  assert.equal(finalized.__reviewed_catalogue_identity.source_row_fingerprint, sourceFingerprint);
});

test("reviewed V3 canonical-evidence finalization is stable for TWP and KAYOW while meaningful drift stays bound", () => {
  for (const fixture of [
    { productIdentity: "TWP Tongkat Ali", brand: "TWP", externalVariantId: "41706864803885" },
    { productIdentity: "KAYOW Protein Butter Cups", brand: "KAYOW", externalVariantId: "57417961668982" },
  ]) {
    const provisional = reviewedV3CanonicalEvidenceSourceRow(fixture);
    const firstSourceFingerprint = sourceRowFingerprint(provisional);
    const finalized = finalizeReviewedV3CanonicalEvidenceSourceRow(
      provisional,
      firstSourceFingerprint,
      "d".repeat(64),
    );
    const secondSourceFingerprint = sourceRowFingerprint(finalized);
    const firstPlan = {
      meta: { source_row_fingerprint: secondSourceFingerprint, plan_fingerprint: null },
      product_variant: { evidence: finalized.__reviewed_catalogue_identity.canonical_identity_evidence },
    };
    const repeatedPlan = structuredClone(firstPlan);

    assert.equal(secondSourceFingerprint, firstSourceFingerprint, fixture.productIdentity);
    assert.equal(planFingerprint(firstPlan), planFingerprint(repeatedPlan), fixture.productIdentity);

    const changedRawFact = structuredClone(finalized);
    changedRawFact.__reviewed_catalogue_identity.canonical_identity_evidence.raw_source_facts[0].raw_value = "11 x Packs of 2 x 22g Cups";
    assert.notEqual(sourceRowFingerprint(changedRawFact), secondSourceFingerprint, fixture.productIdentity);

    const changedCommercialValue = { ...finalized, price: "20.00" };
    assert.notEqual(sourceRowFingerprint(changedCommercialValue), secondSourceFingerprint, fixture.productIdentity);

    const changedIdentity = { ...finalized, external_sku: `${finalized.external_sku}-CHANGED` };
    assert.notEqual(sourceRowFingerprint(changedIdentity), secondSourceFingerprint, fixture.productIdentity);

    const changedEvidenceSha = structuredClone(firstPlan);
    changedEvidenceSha.product_variant.evidence.evidence_review_decision.decision_evidence_sha256 = "e".repeat(64);
    assert.notEqual(planFingerprint(changedEvidenceSha), planFingerprint(firstPlan), fixture.productIdentity);
  }
});

test("evidence-backed reviewed V3 dry-run artifact freezes and reloads deterministically", () => {
  const provisional = reviewedV3CanonicalEvidenceSourceRow({
    productIdentity: "TWP Tongkat Ali",
    brand: "TWP",
    externalVariantId: "41706864803885",
  });
  provisional.external_options = JSON.stringify({ Size: "60/30 Servings" });
  provisional.__reviewed_catalogue_identity.canonical_identity_evidence.raw_source_facts[0] = {
    fact_id: "raw-servings",
    role: "serving_count",
    raw_value: "60/30 Servings",
    source_key: "Size",
    source_row_fingerprint: null,
  };
  const sourceFingerprint = sourceRowFingerprint(provisional);
  const finalized = finalizeReviewedV3CanonicalEvidenceSourceRow(
    provisional,
    sourceFingerprint,
    "f".repeat(64),
  );
  const plan = {
    meta: {
      source_row_fingerprint: sourceFingerprint,
      plan_fingerprint: null,
      plan_kind: "atomic_product_import_v1",
      operation_type: "standard_import",
    },
    retailer: { action: "existing", id: "15" },
    product_variant: {
      evidence: finalized.__reviewed_catalogue_identity.canonical_identity_evidence,
    },
  };
  plan.meta.plan_fingerprint = planFingerprint(plan);
  const result = {
    report: { approvedRows: [{ rowNumber: 2, row: finalized, importPlan: plan }] },
    blockedRows: [],
    skipped: 0,
  };
  const options = {
    runId: "reviewed-v3-evidence-freeze",
    createdAt: "2026-10-25T12:00:00.000Z",
    sourceContent: canonicalJson(finalized),
    sourceFileName: "frozen-source.json",
    environmentMarker: "test",
  };
  const first = buildDryRunArtifact([finalized], result, options);
  const second = buildDryRunArtifact([structuredClone(finalized)], structuredClone(result), options);
  assert.deepEqual(second, first);
  assert.equal(first.source_rows[0].source_row_fingerprint, sourceFingerprint);
  assert.equal(first.plans[0].plan_fingerprint, plan.meta.plan_fingerprint);

  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "supplementscout-evidence-artifact-"));
  const artifactPath = path.join(directory, "artifact.json");
  try {
    writeDryRunArtifact([finalized], result, { ...options, artifactPath });
    const loaded = loadDryRunArtifact(artifactPath);
    assert.deepEqual(loaded.artifact, first);
    assert.equal(loaded.artifact.plans[0].source_row_fingerprint, loaded.artifact.source_rows[0].source_row_fingerprint);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("reviewed V3 source projection fails closed on partial canonical-evidence self-reference shapes", () => {
  const row = reviewedV3CanonicalEvidenceSourceRow({
    productIdentity: "KAYOW Protein Butter Cups",
    brand: "KAYOW",
    externalVariantId: "57417961668982",
  });
  delete row.__reviewed_catalogue_identity.canonical_identity_evidence.raw_source_facts[0].source_row_fingerprint;
  assert.throws(
    () => sourceRowFingerprint(row),
    /V3_CANONICAL_EVIDENCE_FINGERPRINT_SELF_REFERENCE_SHAPE_INVALID/,
  );
});

test("reviewed V2 keeps direct and affiliate URLs separate and hash-locks its target", async () => {
  const row = baseCanonicalFeedRow({
    external_product_id: "10000000000001",
    external_variant_id: "20000000000001",
    external_sku: "EX-CREATINE-500",
    external_url: "https://example.test/products/creatine?variant=20000000000001",
    affiliate_url: "https://affiliate.example/click?variant=20000000000001",
  });
  const seed = reviewedSeed({
    retailers: [{ id: 12, name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test" }],
  });
  const plans = [];
  for (const target of ["STAGING", "PRODUCTION"]) {
    const profile = reviewedV2Profile(target);
    const normalized = normalizeCanonicalRetailerFeedRows([row], {
      safeCreate: true,
      reviewedCatalogueProfile: profile,
    });
    assert.equal(normalized[0].__reviewed_catalogue_identity.contract, "reviewed-catalogue-package-v2");
    assert.equal(normalized[0].__reviewed_catalogue_identity.target_environment, target);
    assert.equal(normalized[0].__reviewed_catalogue_identity.external_url, row.external_url);
    assert.equal(normalized[0].__reviewed_catalogue_identity.affiliate_url, row.affiliate_url);
    const supabase = createMockSupabase(seed);
    setSupabaseForTests(supabase);
    const result = await runImportRowsRaw(normalized, { mode: "feed", dryRun: true, safeCreate: true, rowsAlreadyNormalized: true });
    assert.equal(result.report.approvedRows.length, 1, JSON.stringify(result.blockedRows));
    const plan = result.report.approvedRows[0].importPlan;
    assert.equal(plan.retailer_product.values.external_url, row.external_url);
    assert.equal(plan.offer.values.url, row.affiliate_url);
    plans.push(plan);
  }
  assert.notEqual(plans[0].meta.source_row_fingerprint, plans[1].meta.source_row_fingerprint);
  assert.notEqual(plans[0].meta.plan_fingerprint, plans[1].meta.plan_fingerprint);
  const swapped = { ...row, external_url: row.affiliate_url, affiliate_url: row.external_url };
  const swappedRows = normalizeCanonicalRetailerFeedRows([swapped], { safeCreate: true, reviewedCatalogueProfile: reviewedV2Profile() });
  setSupabaseForTests(createMockSupabase(seed));
  const blocked = await runImportRowsRaw(swappedRows, { mode: "feed", dryRun: true, safeCreate: true, rowsAlreadyNormalized: true });
  assert.equal(blocked.report.approvedRows.length, 0);
  assert.match(blocked.blockedRows[0].reason, /parent identity contract mismatch|URL/);
});

test("reviewed Shopify creation carries the exact native image to the protected product plan", async () => {
  const profile = reviewedV2Profile("PRODUCTION");
  const source = profile.profile.rows[0];
  const website = "https://www.precisionperformancelabs.co.uk";
  const retailer = { id: 17, name: "Precision Performance Labs", slug: "precision-performance-labs", website };
  profile.manifest.retailer = retailer;
  source.external_url = website + "/products/creatine?variant=" + source.external_variant_id;
  const image = "https://cdn.shopify.com/s/files/1/1234/creatine.png?v=42";
  const row = baseCanonicalFeedRow({
    retailer_name: retailer.name, retailer_website: retailer.website,
    external_product_id: source.external_product_id, external_variant_id: source.external_variant_id,
    external_sku: "EX-CREATINE-500", external_url: source.external_url, affiliate_url: source.affiliate_url,
    image: "", merchant_image_url: image, shopify_image_capture_sha256: "a".repeat(64),
  });
  const snapshot = { store_origin: website, products: [{
    id: source.external_product_id, handle: "creatine", title: row.product_name,
    variants: [{ id: source.external_variant_id, sku: row.external_sku }],
    images: [{ product_id: source.external_product_id, variant_ids: [source.external_variant_id], src: image }],
  }] };
  const options = { safeCreate: true, reviewedCatalogueProfile: profile,
    reviewedShopifySource: { snapshot, sha256: row.shopify_image_capture_sha256 } };
  const normalized = normalizeCanonicalRetailerFeedRows([row], options);
  setSupabaseForTests(createMockSupabase(reviewedSeed({ retailers: [profile.manifest.retailer] })));
  const result = await runImportRowsRaw(normalized, { mode: "feed", dryRun: true, safeCreate: true, rowsAlreadyNormalized: true });
  assert.equal(result.report.approvedRows.length, 1, JSON.stringify(result.blockedRows));
  assert.equal(result.report.approvedRows[0].importPlan.product.values.image, image);
  assert.notEqual(sourceRowFingerprint(normalized[0]), sourceRowFingerprint({ ...normalized[0], merchant_image_url: "" }));

  const missing = { ...row, merchant_image_url: "" };
  const noCapture = { mode: "feed", dryRun: true, safeCreate: true, reviewedCatalogueProfile: profile };
  await assert.rejects(() => runImportRowsRaw(
    [{ ...missing, shopify_image_capture_sha256: "" }], noCapture,
  ), /reviewed Shopify image snapshot is required/);
  await assert.rejects(() => runImportRowsRaw(
    [{ ...missing, shopify_image_exception: "Approved packaging unavailable" }], noCapture,
  ), /reviewed Shopify image snapshot is required/);
  const mapped = structuredClone(profile);
  mapped.profile.rows[0].action = "map_existing_variant";
  assert.doesNotThrow(() => normalizeCanonicalRetailerFeedRows(
    [{ ...missing, shopify_image_capture_sha256: "" }],
    { safeCreate: true, reviewedCatalogueProfile: mapped },
  ));
  assert.throws(() => normalizeCanonicalRetailerFeedRows([missing], options), /exact Shopify merchant_image_url/);
  const exception = { ...missing, shopify_image_exception: "Owner-reviewed packaging evidence unavailable" };
  setSupabaseForTests(createMockSupabase(reviewedSeed({ retailers: [retailer] })));
  const reviewedException = normalizeCanonicalRetailerFeedRows([exception], options);
  const allowedException = await runImportRowsRaw(reviewedException, { ...noCapture, rowsAlreadyNormalized: true });
  assert.equal(allowedException.report.approvedRows.length, 1, JSON.stringify(allowedException.blockedRows));
  assert.equal(allowedException.report.approvedRows[0].importPlan.product.values.image, null);
  assert.throws(() => normalizeCanonicalRetailerFeedRows([row], {
    ...options, reviewedShopifySource: { ...options.reviewedShopifySource, sha256: "b".repeat(64) },
  }), /image capture or source identity mismatch/);

  for (const changedIdentity of [
    p => { p.id = "10000000000999"; },
    p => { p.variants[0].id = "20000000000999"; },
  ]) {
    const changed = structuredClone(snapshot);
    changedIdentity(changed.products[0]);
    assert.throws(() => normalizeCanonicalRetailerFeedRows([row], {
      ...options, reviewedShopifySource: { ...options.reviewedShopifySource, snapshot: changed },
    }), /image capture or source identity mismatch/);
  }
  const ambiguous = structuredClone(snapshot);
  ambiguous.products[0].variants.push({ id: "20000000000999" });
  Object.assign(ambiguous.products[0].images[0], { variant_ids: [], position: 1 });
  assert.throws(() => normalizeCanonicalRetailerFeedRows([row], {
    ...options, reviewedShopifySource: { ...options.reviewedShopifySource, snapshot: ambiguous },
  }), /exact Shopify merchant_image_url/);

  for (const invalidImage of [
    { product_id: "another-product" },
    { src: "https://cdn.shopify.com/s/files/a%ZZ.png" },
    { src: "https://cdn.shopify.com/s/files/a%5Cb.png" },
    { src: "https://cdn.shopify.com.evil.test/s/files/a.png" },
  ]) {
    const changed = structuredClone(snapshot);
    Object.assign(changed.products[0].images[0], invalidImage);
    assert.throws(() => normalizeCanonicalRetailerFeedRows([row], {
      ...options, reviewedShopifySource: { ...options.reviewedShopifySource, snapshot: changed },
    }), /exact Shopify merchant_image_url/);
  }
});

test("reviewed V2 reuses a persisted retailer slug instead of deriving it from the display name", async () => {
  const row = baseCanonicalFeedRow({ retailer_name: "Registered & Nutrition", product_id: "742" });
  const profile = reviewedV2Profile("PRODUCTION");
  profile.manifest.retailer = { id: 16, name: row.retailer_name, slug: "registered-nutrition", website: row.retailer_website };
  Object.assign(profile.profile.rows[0], {
    action: "map_existing_variant", product_id: 742, product_variant_id: 795,
    external_product_id: row.external_product_id, external_variant_id: row.external_variant_id,
    external_url: row.external_url, affiliate_url: row.affiliate_url,
  });
  const product = { id: 742, name: row.product_name, slug: row.slug, brand: row.brand, category: row.category, gtin: null, product_format: "powder", is_active: true };
  const variant = { id: 795, product_id: 742, variant_key: "unflavoured-500g", display_name: row.variant_name, flavour_label: "Unflavoured", size_value: 500, size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false };
  const decoy = { id: 17, name: "Other registered identity", slug: "registered-and-nutrition", website: "https://other.test" };
  for (const registered of [true, false]) {
    const normalized = normalizeCanonicalRetailerFeedRows([row], { safeCreate: true, reviewedCatalogueProfile: profile });
    setSupabaseForTests(createMockSupabase(reviewedSeed({
      retailers: registered ? [profile.manifest.retailer, decoy] : [decoy],
      products: [product], product_variants: [variant],
    })));
    const result = await runImportRowsRaw(normalized, { mode: "feed", dryRun: true, safeCreate: true, rowsAlreadyNormalized: true });
    if (registered) {
      assert.equal(result.planned, 1, JSON.stringify(result.blockedRows));
      const plan = result.report.approvedRows[0].importPlan;
      assert.equal(plan.retailer.action, "existing");
      assert.equal(String(plan.retailer.id), "16");
      assert.equal(String(plan.product_variant.id), "795");
      assert.equal(plan.expected_state.retailer.name, row.retailer_name);
    } else {
      assert.equal(result.planned, 0);
      assert.match(result.blockedRows[0].block_reason, /reviewed catalogue retailer not found/);
    }
  }
});

test("reviewed V2 keeps source size, flavour and format checks with separate outbound URLs", async () => {
  for (const incompatible of [{ size: "1000" }, { flavour: "chocolate" }, { product_format: "capsules" }]) {
    const source = baseCanonicalFeedRow({
      external_product_id: "10000000000001", external_variant_id: "20000000000001",
      external_url: "https://example.test/products/creatine?variant=20000000000001",
      affiliate_url: "https://affiliate.example/click?variant=20000000000001",
      ...incompatible,
    });
    const rows = normalizeCanonicalRetailerFeedRows([source], { safeCreate: true, reviewedCatalogueProfile: reviewedV2Profile() });
    setSupabaseForTests(createMockSupabase(reviewedSeed({ retailers: [{ id: 12, name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test" }] })));
    const result = await runImportRowsRaw(rows, { mode: "feed", dryRun: true, safeCreate: true, rowsAlreadyNormalized: true });
    assert.equal(result.report.approvedRows.length, 0, JSON.stringify(incompatible));
    assert.ok(result.blockedRows.length > 0);
  }
});

test("reviewed V2 CLI requires an explicit protected target while legacy arguments stay compatible", () => {
  const base = ["--mode=feed", "--safe-create", "--dry-run", "--csv=tmp/feed.csv", "--reviewed-manifest=config/retailers/example.json", `--reviewed-manifest-sha256=${"a".repeat(64)}`, "--reviewed-profile=batch-1"];
  assert.equal(parseArgs([...base, "--target=staging"]).reviewedTarget, "staging");
  assert.throws(() => parseArgs(["--target=staging", "--dry-run"]), /only for reviewed catalogue/);
  const legacy = parseArgs(["--mode=feed", "--dry-run", "--csv=tmp/feed.csv"]);
  assert.equal(legacy.reviewedTarget, null);
});

test("reviewed V3 plans plural flavour with raw Size and Weight semantics without source rewriting", async () => {
  const externalOptions = { Flavours: "Grapefruit", Size: "35 Servings", Weight: "875g" };
  const row = baseCanonicalFeedRow({
    retailer_name: "Example Nutrition", retailer_website: "https://example.test",
    external_product_id: "7462538510381", external_variant_id: "41660010364973", external_sku: "",
    external_options: JSON.stringify(externalOptions),
    external_url: "https://example.test/products/clear-whey?variant=41660010364973",
    affiliate_url: "https://affiliate.example/click?variant=41660010364973",
    product_name: "Applied Nutrition Clear Whey 875g", variant_name: "Grapefruit / 875g",
    brand: "Applied Nutrition", category: "Whey Protein", product_format: "powder",
    flavour: "Grapefruit", size: "875", size_unit: "g", pack_count: "1",
    slug: "applied-nutrition-clear-whey-875g", description: "caffeine stack wording is formulation prose",
  });
  const reviewed = {
    review_row: 1, action: "create_product_with_variant", external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id, product_id: null, product_variant_id: null,
    product_name: row.product_name, variant_name: row.variant_name, brand: row.brand, category: row.category,
    flavour: "Grapefruit", size_value: "875", size_unit: "g", pack_count: "1", product_format: "powder",
    unit_count: null, unit_type: null, external_url: row.external_url, affiliate_url: row.affiliate_url,
    external_options: externalOptions,
    option_roles: {
      flavour: { source_key: "Flavours", source_value: "Grapefruit" },
      physical_size: { source_key: "Weight", source_value: "875g", size_value: "875", size_unit: "g" },
      count: { source_key: "Size", source_value: "35 Servings", count_value: "35", count_unit: "servings" },
    },
    source_structure: { product_variant_count: 12, meaningful_variant_axes: ["flavour"] },
  };
  const normalized = normalizeCanonicalRetailerFeedRows([row], { safeCreate: true, reviewedCatalogueProfile: reviewedV3Profile(reviewed) });
  assert.deepEqual(JSON.parse(normalized[0].external_options), externalOptions);
  setSupabaseForTests(createMockSupabase(reviewedSeed({ retailers: [{ id: 12, name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test", is_active: true }] })));
  const result = await runImportRowsRaw(normalized, { mode: "feed", safeCreate: true, dryRun: true, rowsAlreadyNormalized: true });
  assert.deepEqual(result.report.blockedRows, []);
  const plan = result.report.approvedRows[0].importPlan;
  assert.equal(plan.product.action, "create_or_reuse_reviewed");
  assert.equal(plan.product_variant.action, "create_reviewed_variant");
  assert.deepEqual(plan.retailer_product.values.external_options, externalOptions);

  const bundleRows = normalizeCanonicalRetailerFeedRows([{ ...row, product_name: `${row.product_name} Bundle` }], { safeCreate: true, reviewedCatalogueProfile: reviewedV3Profile({ ...reviewed, product_name: `${row.product_name} Bundle` }) });
  setSupabaseForTests(createMockSupabase(reviewedSeed({ retailers: [{ id: 12, name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test", is_active: true }] })));
  const blocked = await runImportRowsRaw(bundleRows, { mode: "feed", safeCreate: true, dryRun: true, rowsAlreadyNormalized: true });
  assert.match(blocked.report.blockedRows[0].block_reason, /bundle\/free\/BBE\/dated/);
});

test("reviewed V3 derives the existing create_default model from one source variant without a flavour axis", async () => {
  const externalOptions = { Size: "60 Servings" };
  const row = baseCanonicalFeedRow({
    retailer_name: "Example Nutrition", retailer_website: "https://example.test",
    external_product_id: "14654194286966", external_variant_id: "53561109741942", external_sku: "",
    external_options: JSON.stringify(externalOptions), external_url: "https://example.test/products/magnesium?variant=53561109741942",
    affiliate_url: "https://affiliate.example/click?variant=53561109741942",
    product_name: "Supplement Needs Magnesium Bisglycinate", variant_name: "", flavour: "",
    brand: "Supplement Needs", category: "Vitamins", product_format: "capsule", size: "", size_unit: "", pack_count: "1",
    slug: "supplement-needs-magnesium-bisglycinate",
  });
  const reviewed = {
    review_row: 1, action: "create_product_with_default_variant", external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id, product_id: null, product_variant_id: null,
    product_name: row.product_name, variant_name: "", brand: row.brand, category: row.category,
    flavour: null, size_value: null, size_unit: null, pack_count: "1", product_format: "capsule",
    unit_count: 60, unit_type: "servings", external_url: row.external_url, affiliate_url: row.affiliate_url,
    external_options: externalOptions,
    option_roles: { flavour: null, physical_size: null, count: { source_key: "Size", source_value: "60 Servings", count_value: "60", count_unit: "servings" } },
    source_structure: { product_variant_count: 1, meaningful_variant_axes: [] },
  };
  const normalized = normalizeCanonicalRetailerFeedRows([row], { safeCreate: true, reviewedCatalogueProfile: reviewedV3Profile(reviewed) });
  assert.deepEqual(JSON.parse(normalized[0].external_options), externalOptions);
  setSupabaseForTests(createMockSupabase(reviewedSeed({ retailers: [{ id: 12, name: "Example Nutrition", slug: "example-nutrition", website: "https://example.test", is_active: true }] })));
  const result = await runImportRowsRaw(normalized, { mode: "feed", safeCreate: true, dryRun: true, rowsAlreadyNormalized: true });
  assert.deepEqual(result.report.blockedRows, []);
  assert.equal(result.report.approvedRows[0].importPlan.product.action, "create");
  assert.equal(result.report.approvedRows[0].importPlan.product_variant.action, "create_default");
  assert.deepEqual(result.report.approvedRows[0].importPlan.retailer_product.values.external_options, externalOptions);
});

function reviewedTimestampEvidence({ kind, authorizedAt, reviewedAt }) {
  const twp = kind === "twp";
  const externalProductId = twp ? "7500539297837" : "15640537334134";
  const externalVariantId = twp ? "41706864803885" : "57417961668982";
  const brand = twp ? "TWP" : "KAYOW";
  const productIdentity = twp ? "TWP Tongkat Ali" : "KAYOW Protein Butter Cups";
  const externalSku = twp ? null : "KBC-12";
  const rawSourceFacts = twp
    ? [{
        fact_id: "raw-servings",
        role: "serving_count",
        raw_value: "60/30 Servings",
        source_key: "Size",
        source_row_fingerprint: null,
      }]
    : [
        {
          fact_id: "raw-pack-structure",
          role: "pack_structure",
          raw_value: "12 x Packs of 2 x 22g Cups",
          source_key: "Size",
          source_row_fingerprint: null,
        },
        {
          fact_id: "raw-weight",
          role: "physical_size",
          raw_value: "265g",
          source_key: "Weight",
          source_row_fingerprint: null,
        },
      ];
  const identityBinding = {
    brand,
    product_identity: productIdentity,
    external_gtin: null,
    external_sku: externalSku,
    pack_configuration: twp ? "60 capsules" : "12 packs x 2 cups x 22g",
  };
  const externalEvidenceFacts = twp
    ? [{
        fact_id: "manufacturer-count",
        role: "container_count",
        normalized_value: "60",
        unit: "capsules",
        evidence_source_type: "manufacturer_product_page",
        source_url: "https://manufacturer.example/tongkat",
        captured_at: "2026-10-25T10:00:00.000Z",
        source_content_sha256: "b".repeat(64),
        identity_binding: identityBinding,
      }]
    : [
        {
          fact_id: "cups",
          role: "piece_count",
          normalized_value: "2",
          unit: "pieces",
          evidence_source_type: "manufacturer_label",
          source_url: "https://manufacturer.example/cups",
          captured_at: "2026-10-25T10:00:00.000Z",
          source_content_sha256: "b".repeat(64),
          identity_binding: identityBinding,
        },
        {
          fact_id: "cup-size",
          role: "physical_size",
          normalized_value: "22",
          unit: "g",
          evidence_source_type: "manufacturer_label",
          source_url: "https://manufacturer.example/cups",
          captured_at: "2026-10-25T10:00:00.000Z",
          source_content_sha256: "b".repeat(64),
          identity_binding: identityBinding,
        },
        {
          fact_id: "packs",
          role: "pack_count",
          normalized_value: "12",
          unit: "packs",
          evidence_source_type: "manufacturer_label",
          source_url: "https://manufacturer.example/cups",
          captured_at: "2026-10-25T10:00:00.000Z",
          source_content_sha256: "b".repeat(64),
          identity_binding: identityBinding,
        },
      ];
  const derive = (factId, role, operandFactIds, normalizedValue) => {
    const allFacts = [...externalEvidenceFacts];
    const orderedOperands = operandFactIds.map((factIdValue) => {
      const fact = allFacts.find((candidate) => candidate.fact_id === factIdValue);
      return {
        fact_id: factIdValue,
        normalized_value: fact.normalized_value,
        unit: fact.unit,
      };
    });
    return {
      fact_id: factId,
      role,
      formula_id: "multiply_exact_decimal_v1",
      operand_fact_ids: operandFactIds,
      normalized_value: normalizedValue,
      unit: "g",
      derivation_sha256: canonicalEvidenceSha256({
        formula_id: "multiply_exact_decimal_v1",
        ordered_operands: orderedOperands,
        result: normalizedValue,
        unit: "g",
      }),
    };
  };
  const derivedFacts = twp
    ? []
    : [derive("pack-size", "physical_size", ["cups", "cup-size"], "44")];
  if (!twp) {
    const orderedOperands = [
      { fact_id: "packs", normalized_value: "12", unit: "packs" },
      { fact_id: "pack-size", normalized_value: "44", unit: "g" },
    ];
    derivedFacts.push({
      fact_id: "total",
      role: "total_content",
      formula_id: "multiply_exact_decimal_v1",
      operand_fact_ids: ["packs", "pack-size"],
      normalized_value: "528",
      unit: "g",
      derivation_sha256: canonicalEvidenceSha256({
        formula_id: "multiply_exact_decimal_v1",
        ordered_operands: orderedOperands,
        result: "528",
        unit: "g",
      }),
    });
  }
  const canonicalSelectedFacts = twp
    ? [{
        role: "container_count",
        selected_fact_id: "manufacturer-count",
        normalized_value: "60",
        unit: "capsules",
        evidence_review_decision: "ACCEPT_FOR_CANONICAL_IDENTITY",
      }]
    : [
        {
          role: "physical_size",
          selected_fact_id: "pack-size",
          normalized_value: "44",
          unit: "g",
          evidence_review_decision: "ACCEPT_FOR_CANONICAL_IDENTITY",
        },
        {
          role: "pack_count",
          selected_fact_id: "packs",
          normalized_value: "12",
          unit: "packs",
          evidence_review_decision: "ACCEPT_FOR_CANONICAL_IDENTITY",
        },
      ];
  return {
    contract_version: "1",
    binding: {
      retailer_id: "12",
      external_product_id: externalProductId,
      external_variant_id: externalVariantId,
      source_row_fingerprint: null,
      brand,
      product_identity: productIdentity,
      external_gtin: null,
      external_sku: externalSku,
      package_authorized_at: authorizedAt,
    },
    raw_source_facts: rawSourceFacts,
    external_evidence_facts: externalEvidenceFacts,
    derived_facts: derivedFacts,
    canonical_selected_facts: canonicalSelectedFacts,
    conflict_records: twp
      ? [{
          raw_fact_id: "raw-servings",
          canonical_fact_id: "manufacturer-count",
          classification: "SERVING_COUNT_NOT_CONTAINER_COUNT",
          disposition: "PRESERVE_RAW_DO_NOT_USE_FOR_CANONICAL_IDENTITY",
        }]
      : [{
          raw_fact_id: "raw-weight",
          canonical_fact_id: "pack-size",
          classification: "UNEXPLAINED_CONFLICTING_METADATA",
          disposition: "PRESERVE_RAW_DO_NOT_USE_FOR_CANONICAL_IDENTITY",
        }],
    evidence_review_decision: {
      decision: "ACCEPT_EXACT_FACTS_FOR_CANONICAL_IDENTITY",
      reviewed_fact_ids: canonicalSelectedFacts.map((fact) => fact.selected_fact_id),
      reviewed_by: "catalogue-evidence-reviewer:marek",
      reviewed_at: reviewedAt,
      decision_evidence_sha256: null,
    },
  };
}

function reviewedTimestampPlannerFixture({
  kind = "twp",
  sourceTimestamp = "2026-10-25T20:27:55+00:00",
  authorizedAt = "2026-10-25T20:32:54.324Z",
  reviewedAt = "2026-10-25T20:32:53.324Z",
} = {}) {
  const twp = kind === "twp";
  const externalOptions = twp
    ? { Size: "60/30 Servings" }
    : {
        Flavour: "Milk Chocolate Hazelnut",
        Size: "12 x Packs of 2 x 22g Cups",
        Weight: "265g",
      };
  const externalVariantId = twp ? "41706864803885" : "57417961668982";
  const row = baseCanonicalFeedRow({
    retailer_name: "Example Nutrition",
    retailer_website: "https://example.test",
    external_product_id: twp ? "7500539297837" : "15640537334134",
    external_variant_id: externalVariantId,
    external_sku: twp ? "" : "KBC-12",
    external_gtin: "",
    external_options: JSON.stringify(externalOptions),
    external_url: `https://example.test/products/${twp ? "twp-tongkat-ali" : "kayow-protein-butter-cups"}?variant=${externalVariantId}`,
    affiliate_url: `https://affiliate.example/click?variant=${externalVariantId}`,
    product_name: twp ? "TWP Tongkat Ali" : "KAYOW Protein Butter Cups",
    variant_name: twp ? "Default" : "Milk Chocolate Hazelnut / 12 x 44g",
    brand: twp ? "TWP" : "KAYOW",
    category: twp ? "Health Supplements" : "Protein Bars",
    product_format: twp ? "capsule" : "bar",
    flavour: twp ? "" : "Milk Chocolate Hazelnut",
    size: twp ? "" : "44",
    size_unit: twp ? "" : "g",
    pack_count: twp ? "1" : "12",
    source_updated_at: sourceTimestamp,
    slug: twp ? "twp-tongkat-ali" : "kayow-protein-butter-cups",
  });
  const evidence = reviewedTimestampEvidence({ kind, authorizedAt, reviewedAt });
  const reviewed = {
    review_row: 1,
    action: twp ? "create_product_with_default_variant" : "create_product_with_variant",
    external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id,
    external_sku: row.external_sku || null,
    external_gtin: null,
    product_id: null,
    product_variant_id: null,
    product_name: row.product_name,
    variant_name: row.variant_name,
    brand: row.brand,
    category: row.category,
    flavour: twp ? null : row.flavour,
    size_value: twp ? null : "44",
    size_unit: twp ? null : "g",
    pack_count: twp ? "1" : "12",
    product_format: row.product_format,
    unit_count: twp ? 60 : null,
    unit_type: twp ? "capsules" : null,
    external_url: row.external_url,
    affiliate_url: row.affiliate_url,
    external_options: externalOptions,
    option_roles: twp
      ? {
          flavour: null,
          physical_size: null,
          count: {
            source_key: "Size",
            source_value: "60/30 Servings",
            count_value: "60/30",
            count_unit: "servings",
          },
        }
      : {
          flavour: {
            source_key: "Flavour",
            source_value: "Milk Chocolate Hazelnut",
          },
          physical_size: {
            source_key: "Weight",
            source_value: "265g",
            size_value: "265",
            size_unit: "g",
          },
          count: null,
        },
    source_structure: {
      product_variant_count: twp ? 1 : 5,
      meaningful_variant_axes: twp ? [] : ["flavour"],
    },
    source_row_fingerprint: null,
    canonical_identity_evidence: evidence,
  };
  const profile = reviewedV3Profile(reviewed);
  profile.manifest.authorized_at = authorizedAt;
  const provisional = normalizeCanonicalRetailerFeedRows([row], {
    safeCreate: true,
    reviewedCatalogueProfile: profile,
  });
  const sourceFingerprint = sourceRowFingerprint(provisional[0]);
  reviewed.source_row_fingerprint = sourceFingerprint;
  evidence.binding.source_row_fingerprint = sourceFingerprint;
  for (const fact of evidence.raw_source_facts) {
    fact.source_row_fingerprint = sourceFingerprint;
  }
  evidence.evidence_review_decision.decision_evidence_sha256 =
    canonicalEvidenceSha256(evidence);
  const normalized = normalizeCanonicalRetailerFeedRows([row], {
    safeCreate: true,
    reviewedCatalogueProfile: profile,
  });
  assert.equal(sourceRowFingerprint(normalized[0]), sourceFingerprint);
  return {
    row,
    normalized,
    profile,
    sourceFingerprint,
    decisionHash: evidence.evidence_review_decision.decision_evidence_sha256,
    sourceTimestamp,
    expectedTimestamp: new Date(sourceTimestamp).toISOString(),
    seed: reviewedSeed({
      retailers: [{
        id: 12,
        name: "Example Nutrition",
        slug: "example-nutrition",
        website: "https://example.test",
        is_active: true,
      }],
    }),
  };
}

async function planReviewedTimestampFixture(fixture) {
  setSupabaseForTests(createMockSupabase(structuredClone(fixture.seed)));
  const result = await runImportRowsRaw(structuredClone(fixture.normalized), {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    rowsAlreadyNormalized: true,
  });
  assert.deepEqual(result.report.blockedRows, []);
  assert.equal(result.report.approvedRows.length, 1);
  return { result, plan: result.report.approvedRows[0].importPlan };
}

test("reviewed V3 TWP actual planner is deterministic across three complete passes", async () => {
  const fixture = reviewedTimestampPlannerFixture();
  const passes = [];
  for (let index = 0; index < 3; index += 1) {
    passes.push((await planReviewedTimestampFixture(fixture)).plan);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.deepEqual(passes[1], passes[0]);
  assert.deepEqual(passes[2], passes[0]);
  assert.equal(passes[0].offer.values.last_checked_at, fixture.expectedTimestamp);
  assert.equal(passes[0].meta.source_row_fingerprint, fixture.sourceFingerprint);
  assert.equal(new Set(passes.map((plan) => plan.meta.plan_fingerprint)).size, 1);
  assert.equal(
    passes[0].product_variant.evidence.canonical_identity_evidence
      .evidence_review_decision.decision_evidence_sha256,
    fixture.decisionHash,
  );
});

test("reviewed V3 accepts every strict UTC source timestamp form and canonicalizes it", async () => {
  for (const [sourceTimestamp, expectedTimestamp] of [
    ["2026-10-25T20:27:55Z", "2026-10-25T20:27:55.000Z"],
    ["2026-10-25T20:27:55.1Z", "2026-10-25T20:27:55.100Z"],
    ["2026-10-25T20:27:55.12+00:00", "2026-10-25T20:27:55.120Z"],
    ["2026-10-25T20:27:55.123+00:00", "2026-10-25T20:27:55.123Z"],
  ]) {
    const fixture = reviewedTimestampPlannerFixture({ sourceTimestamp });
    const { plan } = await planReviewedTimestampFixture(fixture);
    assert.equal(plan.offer.values.last_checked_at, expectedTimestamp);
  }
});

test("reviewed V3 KAYOW actual planner preserves nested-pack evidence deterministically", async () => {
  const fixture = reviewedTimestampPlannerFixture({
    kind: "kayow",
    sourceTimestamp: "2026-10-25T20:27:55.000Z",
  });
  const first = (await planReviewedTimestampFixture(fixture)).plan;
  const second = (await planReviewedTimestampFixture(fixture)).plan;
  assert.deepEqual(second, first);
  assert.equal(first.offer.values.last_checked_at, fixture.expectedTimestamp);
  assert.deepEqual(first.retailer_product.values.external_options, {
    Flavour: "Milk Chocolate Hazelnut",
    Size: "12 x Packs of 2 x 22g Cups",
    Weight: "265g",
  });
  assert.equal(first.product_variant.values.size_value, "44");
  assert.equal(first.product_variant.values.size_unit, "g");
  assert.equal(first.product_variant.values.pack_count, "12");
  assert.equal(
    first.product_variant.evidence.canonical_identity_evidence.derived_facts
      .find((fact) => fact.fact_id === "total").normalized_value,
    "528",
  );
});

test("reviewed V2/V3 source timestamps fail closed before plan construction", async () => {
  for (const [value, expected] of [
    [undefined, "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_REQUIRED"],
    ["", "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_REQUIRED"],
    ["2026-10-25T20:27:55", "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_INVALID"],
    ["2026-10-25T21:27:55.000+01:00", "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_INVALID"],
    ["2026-10-25T15:27:55-05:00", "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_INVALID"],
    ["2026-10-25T20:27:55-00:00", "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_INVALID"],
    ["2026-02-30T20:27:55Z", "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_INVALID"],
    ["not-a-timestamp", "REVIEWED_SOURCE_CAPTURE_TIMESTAMP_INVALID"],
  ]) {
    const fixture = reviewedTimestampPlannerFixture();
    if (value === undefined) delete fixture.normalized[0].source_updated_at;
    else fixture.normalized[0].source_updated_at = value;
    setSupabaseForTests(createMockSupabase(structuredClone(fixture.seed)));
    const result = await runImportRowsRaw(fixture.normalized, {
      mode: "feed",
      safeCreate: true,
      dryRun: true,
      rowsAlreadyNormalized: true,
    });
    assert.equal(result.report.approvedRows.length, 0);
    assert.match(
      result.blockedRows[0].reason || result.blockedRows[0].block_reason,
      new RegExp(expected),
    );
  }

  const v2Row = baseCanonicalFeedRow({
    external_product_id: "10000000000001",
    external_variant_id: "20000000000001",
    external_sku: "EX-CREATINE-500",
    external_url: "https://example.test/products/creatine?variant=20000000000001",
    affiliate_url: "https://affiliate.example/click?variant=20000000000001",
  });
  const v2Rows = normalizeCanonicalRetailerFeedRows([v2Row], {
    safeCreate: true,
    reviewedCatalogueProfile: reviewedV2Profile(),
  });
  delete v2Rows[0].source_updated_at;
  setSupabaseForTests(createMockSupabase(reviewedSeed({
    retailers: [{
      id: 12,
      name: "Example Nutrition",
      slug: "example-nutrition",
      website: "https://example.test",
      is_active: true,
    }],
  })));
  const v2Result = await runImportRowsRaw(v2Rows, {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
    rowsAlreadyNormalized: true,
  });
  assert.equal(v2Result.report.approvedRows.length, 0);
  assert.match(
    v2Result.blockedRows[0].reason || v2Result.blockedRows[0].block_reason,
    /REVIEWED_SOURCE_CAPTURE_TIMESTAMP_REQUIRED/,
  );
});

test("reviewed timestamp is hash-bound while authorization and review clocks never replace it", async () => {
  const original = reviewedTimestampPlannerFixture();
  const changedTimestamp = reviewedTimestampPlannerFixture({
    sourceTimestamp: "2026-10-25T20:27:56+00:00",
  });
  const changedAuthorization = reviewedTimestampPlannerFixture({
    authorizedAt: "2026-10-25T21:32:54.324Z",
  });
  const changedReview = reviewedTimestampPlannerFixture({
    reviewedAt: "2026-10-25T21:32:53.324Z",
  });
  const originalPlan = (await planReviewedTimestampFixture(original)).plan;
  const timestampPlan = (await planReviewedTimestampFixture(changedTimestamp)).plan;
  const authorizationPlan = (await planReviewedTimestampFixture(changedAuthorization)).plan;
  const reviewPlan = (await planReviewedTimestampFixture(changedReview)).plan;

  assert.notEqual(changedTimestamp.sourceFingerprint, original.sourceFingerprint);
  assert.notEqual(timestampPlan.meta.plan_fingerprint, originalPlan.meta.plan_fingerprint);
  assert.equal(timestampPlan.offer.values.last_checked_at, changedTimestamp.expectedTimestamp);
  assert.equal(authorizationPlan.offer.values.last_checked_at, original.expectedTimestamp);
  assert.equal(reviewPlan.offer.values.last_checked_at, original.expectedTimestamp);
});

test("reviewed V3 artifact freeze, write, load and replan preserve the full plan", async () => {
  const fixture = reviewedTimestampPlannerFixture();
  const first = await planReviewedTimestampFixture(fixture);
  const artifactOptions = {
    runId: "reviewed-source-timestamp-determinism",
    createdAt: "2026-10-26T00:00:00.000Z",
    sourceContent: JSON.stringify(fixture.normalized[0]),
    sourceFileName: "reviewed-source.csv",
    environmentMarker: "test",
  };
  const expectedArtifact = buildDryRunArtifact(
    fixture.normalized,
    first.result,
    artifactOptions,
  );
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "reviewed-timestamp-artifact-"));
  const artifactPath = path.join(directory, "artifact.json");
  try {
    writeDryRunArtifact(fixture.normalized, first.result, {
      ...artifactOptions,
      artifactPath,
    });
    const loaded = loadDryRunArtifact(artifactPath);
    const replay = await planReviewedTimestampFixture(fixture);
    assert.deepEqual(loaded.artifact, expectedArtifact);
    assert.deepEqual(replay.plan, first.plan);
    assert.equal(
      loaded.artifact.plans[0].source_row_fingerprint,
      fixture.sourceFingerprint,
    );
    assert.equal(
      loaded.artifact.plans[0].plan_fingerprint,
      first.plan.meta.plan_fingerprint,
    );
    assert.equal(
      loaded.artifact.plans[0].resolved_plan.offer.values.last_checked_at,
      fixture.expectedTimestamp,
    );
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("non-reviewed feed keeps legacy clock fallback and uses a supplied canonical timestamp", async () => {
  const timestamp = "2026-10-25T20:27:55.000Z";
  const withTimestamp = baseSafeCreateFeedRow({ source_updated_at: `  ${timestamp}  ` });
  const withoutTimestamp = { ...withTimestamp };
  delete withoutTimestamp.source_updated_at;
  const seed = reviewedSeed({
    retailers: [{
      id: 12,
      name: "Simply Supplements",
      slug: "simply-supplements",
      website: "https://www.simplysupplements.co.uk",
      is_active: true,
    }],
  });

  setSupabaseForTests(createMockSupabase(structuredClone(seed)));
  const deterministic = await runImportRowsRaw([withTimestamp], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });
  assert.equal(
    deterministic.report.approvedRows[0].importPlan.offer.values.last_checked_at,
    timestamp,
  );

  setSupabaseForTests(createMockSupabase(structuredClone(seed)));
  const legacy = await runImportRowsRaw([withoutTimestamp], {
    mode: "feed",
    safeCreate: true,
    dryRun: true,
  });
  assert.match(
    legacy.report.approvedRows[0].importPlan.offer.values.last_checked_at,
    /^\d{4}-\d{2}-\d{2}T/,
  );
});
