const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Module } = require("node:module");
const test = require("node:test");
const { buildExistingOfferUpdatePlan } = require("./lib/retailer-offer-sync/existing-offer-plan");
const { buildRowManifestStateRequests, projectRowManifestOfferSyncState, readRowManifestState } = require("./lib/reviewed-catalogue-state");
const { buildVerifiedNoChangeDryRun } = require("./verified-no-change-offer-refresh");

process.env.RETAILER_REFRESH_PROFILE = "gladiator-nutrition";
const engine = require("./fit-house-offer-refresh");
const config = require("../config/retailers/gladiator-nutrition-offer-sync.json");
const manifest = require("../config/retailers/gladiator-nutrition-approved-offer-manifest.json");
const stagingConfig = require("../config/retailers/gladiator-nutrition-staging-offer-sync.json");
const stagingManifest = require("../config/retailers/gladiator-nutrition-staging-approved-offer-manifest.json");
const tenRepsConfig = require("../config/retailers/10reps-offer-sync.json");
const simplyConfig = require("../config/retailers/simply-supplements-offer-sync.json");

const ROOT = path.resolve(__dirname, "..");
const FORWARD = "20261027130000_add_gladiator_nutrition_offer_sync_registration.sql";
const ROLLBACK = "20261027130000_add_gladiator_nutrition_offer_sync_registration_rollback.sql";
const CLEAN_URL = "https://gladiatornutrition.co.uk/products/test?variant=57417961800054";
const AFFILIATE_URL = `${CLEAN_URL}&sca_ref=11968733.U3nlV04VwN4S`;
const CAPTURED_AT = "2026-10-26T12:00:00.000Z";

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function sha256Text(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n")).digest("hex");
}

function state({ price = "75.00", shipping = "0.00", total = "75.00", inStock = true } = {}) {
  return {
    product: { id: 1400, name: "Test Product", is_active: true, merged_into_product_id: null, product_format: "powder" },
    variant: { id: 4300, product_id: 1400, variant_key: "test", display_name: "Test", flavour_code: "test", flavour_label: "Test", size_value: "500", size_unit: "g", pack_count: null, product_format: "powder", is_active: true, is_default: false },
    retailer: { id: 15, name: "Gladiator Nutrition", slug: "gladiator-nutrition", website: "https://gladiatornutrition.co.uk" },
    mapping: { id: 5000, retailer_id: 15, product_id: 1400, product_variant_id: 4300, external_product_id: "15640537334134", external_variant_id: "57417961800054", external_sku: "TEST", external_options: { Flavour: "Test" }, external_name: "Test", external_slug: "test", external_gtin: null, external_url: CLEAN_URL, match_method: "EXACT", match_confidence: "1", updated_at: "2026-10-26T11:00:00.000000Z" },
    offer: { id: 6000, product_id: 1400, retailer_id: 15, product_variant_id: 4300, retailer_product_id: 5000, price, shipping_cost: shipping, total_price: total, in_stock: inStock, url: AFFILIATE_URL, last_checked_at: "2026-10-26T11:00:00.000000Z" },
  };
}

function source(values) {
  return {
    external_product_id: values.externalProductId || "15640537334134",
    external_variant_id: "57417961800054",
    price: values.price,
    shipping_cost: values.shipping,
    total_price: values.total,
    in_stock: values.inStock,
    url: AFFILIATE_URL,
  };
}

function stagingBoundedState(request) {
  const byExternalVariant = new Map(stagingManifest.rows.map(row => [String(row.external_variant_id), row]));
  const selected = request.rows.map(row => byExternalVariant.get(String(row.external_variant_id)));
  const productIds = [...new Set(selected.map(row => String(row.canonical_product_id)))];
  return {
    schema_version: 1,
    target_environment: request.target_environment,
    target_project_ref: request.target_project_ref,
    retailer: { id: 12, name: "Gladiator Nutrition", slug: "gladiator-nutrition", website: "https://gladiatornutrition.co.uk", created_at: CAPTURED_AT },
    products: productIds.map(id => ({ id, name: `Product ${id}`, is_active: true, merged_into_product_id: null, product_format: "powder", description: "bounded extra" })),
    product_variants: selected.map(row => ({ id: String(row.canonical_variant_id), product_id: String(row.canonical_product_id), variant_key: `variant-${row.canonical_variant_id}`, display_name: "Test", flavour_code: "test", flavour_label: "Test", size_value: "500", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false, gtin: null })),
    retailer_products: selected.map(row => ({ id: String(row.mapping_id), retailer_id: 12, product_id: String(row.canonical_product_id), product_variant_id: String(row.canonical_variant_id), external_product_id: String(row.external_product_id), external_variant_id: String(row.external_variant_id), external_sku: `SKU-${row.external_variant_id}`, external_options: { Flavour: "Test" }, external_name: "Test", external_slug: "test", external_gtin: null, external_url: `https://gladiatornutrition.co.uk/products/test?variant=${row.external_variant_id}`, match_method: "EXACT", match_confidence: "1", updated_at: CAPTURED_AT, created_at: CAPTURED_AT })),
    offers: selected.map(row => ({ id: String(row.offer_id), product_id: String(row.canonical_product_id), retailer_id: 12, product_variant_id: String(row.canonical_variant_id), retailer_product_id: String(row.mapping_id), price: "75.00", shipping_cost: "0.00", total_price: "75.00", in_stock: true, url: `https://gladiatornutrition.co.uk/products/test?variant=${row.external_variant_id}&sca_ref=11968733.U3nlV04VwN4S`, last_checked_at: "2026-10-26T11:00:00.000Z", created_at: CAPTURED_AT })),
    price_history: selected.map(row => ({ id: String(9000 + Number(row.offer_id)), offer_id: String(row.offer_id), price: "75.00" })),
    counts: { products: 995, product_variants: 2020, retailer_products: 46, offers: 46, price_history: 46 },
  };
}

function updatePlan(current, next) {
  return buildExistingOfferUpdatePlan({
    ...current,
    source: source(next),
    sourceCapturedAt: CAPTURED_AT,
    sourceSnapshotFingerprint: "a".repeat(64),
  });
}

async function isolatedGladiatorRun(change) {
  const reader = require("./lib/shopify-snapshot-reader");
  const products = new Map();
  const records = manifest.rows.map(row => {
    const current = state({ price: "10.00", shipping: "6.99", total: "16.99" });
    Object.assign(current.product, { id: row.canonical_product_id });
    Object.assign(current.variant, { id: row.canonical_variant_id, product_id: row.canonical_product_id });
    const direct = `${config.store_url}/products/test-${row.external_product_id}?variant=${row.external_variant_id}`;
    Object.assign(current.mapping, { id: row.mapping_id, product_id: row.canonical_product_id,
      product_variant_id: row.canonical_variant_id, external_product_id: row.external_product_id,
      external_variant_id: row.external_variant_id, external_url: direct });
    Object.assign(current.offer, { id: row.offer_id, product_id: row.canonical_product_id,
      product_variant_id: row.canonical_variant_id, retailer_product_id: row.mapping_id,
      url: `${direct}&sca_ref=TEST_ONLY` });
    if (!products.has(row.external_product_id)) products.set(row.external_product_id,
      { id: row.external_product_id, handle: `test-${row.external_product_id}`, variants: [] });
    products.get(row.external_product_id).variants.push({ id: row.external_variant_id, price: "10.00", available: true });
    return current;
  });
  for (let index = 0; index < 61; index++) products.set(`unmapped-${index}`, {
    id: `900000${index}`, handle: `unmapped-${index}`,
    variants: Array.from({ length: index === 60 ? 9 : 4 }, (_, n) => ({ id: `990000${index}000${n}`, price: "10.00", available: true })),
  });
  const snapshot = { store_origin: config.store_url, products: [...products.values()] };
  change(records, snapshot.products.flatMap(product => product.variants));
  const filename = path.join(ROOT, "scripts/fit-house-offer-refresh.js");
  const fixtureModule = new Module(filename, module);
  fixtureModule.filename = filename;
  fixtureModule.paths = Module._nodeModulePaths(path.dirname(filename));
  let captures = 0;
  fixtureModule.require = function fixtureRequire(name) {
    if (name === "pg") return { Client: class { constructor() { throw Error("Test must not access a database"); } } };
    if (name === "@supabase/supabase-js") return { createClient() { throw Error("Test must not access Supabase"); } };
    if (name === "./lib/shopify-snapshot-reader") return { ...reader, async readShopifySnapshot(options) {
      captures++;
      const captured = { ...snapshot, captured_at: options.capturedAt,
        source_diagnostic: { pagination_completed: true, final_http_status: 200 } };
      return { ...captured, ...reader.shopifySnapshotFingerprints(captured) };
    } };
    return Module.prototype.require.call(this, name);
  };
  fixtureModule._compile(fs.readFileSync(filename, "utf8"), filename);
  const run = await fixtureModule.exports.buildRun("production", { records, historical_records: [] }, null, null, true);
  return { run, records, captures };
}

test("Gladiator confirms only the ordinary price and keeps the larger price in review", async () => {
  const { run, records, captures } = await isolatedGladiatorRun((_records, variants) => {
    const byId = new Map(variants.map(row => [String(row.id), row]));
    byId.get(manifest.rows[0].external_variant_id).price = "20.00";
    byId.get(manifest.rows[1].external_variant_id).price = "10.10";
    byId.get(manifest.rows[2].external_variant_id).available = false;
  });
  assert.equal(run.classification.quarantined_rows.length, 1);
  assert.equal(run.classification.quarantined_rows[0].reason, "HARD_PRICE_ANOMALY");
  assert.equal(run.automaticPriceConfirmation.kind, "retailer-two-capture-price-confirmation-v3");
  assert.deepEqual(run.automaticPriceConfirmation.confirmed_offer_ids, [String(manifest.rows[1].offer_id)]);
  assert.equal(captures, 2);
  const plans = run.artifacts.flatMap(artifact => artifact.rows);
  assert.equal(plans.length, 602);
  assert.ok(plans.every(row => row.offer_id !== String(records[0].offer.id)));
  assert.equal(plans.find(row => row.offer_id === String(records[1].offer.id)).action, "UPDATE_PRICE");
  assert.equal(plans.find(row => row.offer_id === String(records[2].offer.id)).action, "UPDATE_STOCK");
  for (const artifact of run.artifacts) {
    assert.equal(artifact.policy_fingerprint, engine.runtimePolicyFingerprint());
    assert.equal(artifact.source_snapshot_fingerprint, run.snapshot.semantic_source_fingerprint);
  }
  assert.ok(plans.every(row => row.atomic_plan.offer.values.url === records.find(record => String(record.offer.id) === row.offer_id).offer.url));
});

test("Gladiator canonical conflict stays outside every executable child without rebinding identity", async () => {
  const { canonicalIdentityConflict } = require("./lib/retailer-offer-sync/existing-offer-plan");
  const { run, records } = await isolatedGladiatorRun(records => {
    records[0].variant.is_default = true;
    records[0].canonical_identity_conflict = canonicalIdentityConflict(records[0],
      [{ id: "999999", product_id: records[0].product.id, is_active: true, is_default: false }]);
  });
  const held = run.classification.quarantined_rows;
  assert.equal(held.length, 1);
  assert.equal(held[0].reason, "CANONICAL_IDENTITY_CONFLICT");
  assert.equal(held[0].source_record_evidence.canonical_identity.product_id, String(records[0].mapping.product_id));
  const plans = run.artifacts.flatMap(artifact => artifact.rows);
  assert.equal(plans.length, 602);
  assert.ok(plans.every(row => row.offer_id !== String(records[0].offer.id)
    && row.action === "VERIFY_NO_CHANGE" && row.atomic_plan.retailer_product.action === "noop"));
  assert.equal(run.automaticPriceConfirmation, null);
});

test("Gladiator adopts the shared row-manifest profile with exactly 603 existing identities", () => {
  const manifestFile = path.join(ROOT, config.manifest_path);
  assert.equal(config.schema_version, 1);
  assert.equal(config.retailer_id, 15);
  assert.equal(config.source_platform, "SHOPIFY");
  assert.equal(config.manifest_mode, "row_manifest");
  assert.equal(config.approved_mapping_count, 603);
  assert.equal(config.manifest_sha256, "f07122185a4d601e9e4172378d2fcf6636e5ab1833c33c749f69bccd3fcd8078");
  assert.equal(sha256(manifestFile), config.manifest_sha256);
  assert.equal(manifest.approved_mapping_count, 603);
  assert.equal(manifest.rows.length, 603);
  for (const field of ["mapping_id", "offer_id", "canonical_variant_id", "external_variant_id"]) {
    assert.equal(new Set(manifest.rows.map((row) => String(row[field]))).size, 603, `${field} must cover 603 distinct approved identities`);
  }
  assert.equal(new Set(manifest.rows.map((row) => String(row.canonical_product_id))).size, 90);
  assert.equal(new Set(manifest.rows.map((row) => String(row.external_product_id))).size, 94);
  assert.deepEqual(engine.loadApprovedManifest().manifest, manifest);
  assert.equal(config.policy.existing_identity_only, true);
  assert.equal(config.policy.catalogue_creates, false);
  assert.equal(config.policy.mapping_creates, false);
  assert.deepEqual(config.policy.allowed_fields, ["price", "in_stock", "last_checked_at"]);
  assert.equal(config.discovery_policy.mode, "report_only");
  assert.equal(config.schedule, undefined);
});

test("Gladiator registry keeps exact and isolated STAGING 12 and PRODUCTION 15 profiles", () => {
  const { sharedRunnerProfile } = require("./lib/retailer-offer-sync/mixed-refresh-profiles");
  assert.deepEqual(sharedRunnerProfile("gladiator-nutrition-staging"), stagingConfig);
  assert.deepEqual(sharedRunnerProfile("gladiator-nutrition"), config);
  assert.equal(stagingConfig.retailer_id, 12);
  assert.equal(stagingConfig.retailer_slug, "gladiator-nutrition");
  assert.equal(stagingConfig.approved_mapping_count, 46);
  assert.equal(stagingConfig.manifest_path, "config/retailers/gladiator-nutrition-staging-approved-offer-manifest.json");
  assert.equal(stagingConfig.manifest_sha256, "fbee4533e7ea70948a1b229154222200e5275cba6388aea98c0d1d88cf285343");
  assert.equal(sha256(path.join(ROOT, stagingConfig.manifest_path)), stagingConfig.manifest_sha256);
  assert.equal(stagingManifest.retailer.id, 12);
  assert.equal(stagingManifest.approved_mapping_count, 46);
  assert.equal(stagingManifest.rows.length, 46);
  for (const field of ["mapping_id", "offer_id", "canonical_variant_id", "external_variant_id"])
    assert.equal(new Set(stagingManifest.rows.map((row) => String(row[field]))).size, 46, `${field} must cover 46 distinct STAGING identities`);
  assert.equal(config.retailer_id, 15);
  assert.equal(config.approved_mapping_count, 603);
  assert.equal(config.manifest_sha256, "f07122185a4d601e9e4172378d2fcf6636e5ab1833c33c749f69bccd3fcd8078");
});

test("Gladiator STAGING exact 46-row manifest builds one bounded validator request", () => {
  const built = buildRowManifestStateRequests({
    targetEnvironment: "STAGING",
    targetProjectRef: "hxnrsyyqffztlvcrtgbf",
    retailer: stagingManifest.retailer,
    rows: stagingManifest.rows,
  });
  assert.equal(built.requests.length, 1);
  assert.equal(built.requests[0].rows.length, 46);
  assert.deepEqual(
    built.requests[0].rows.map((row) => row.external_variant_id).sort(),
    stagingManifest.rows.map((row) => String(row.external_variant_id)).sort(),
  );
  assert.ok(built.requests[0].rows.every((row) => row.product_id && row.product_variant_id));
});

test("Gladiator STAGING full bounded rows project into 46 closed verified-no-change plans", async () => {
  const client = { query: async (_sql, values) => ({ rows: [{ state: stagingBoundedState(values[0]) }] }) };
  const state = await readRowManifestState(client, {
    targetEnvironment: "STAGING",
    targetProjectRef: "hxnrsyyqffztlvcrtgbf",
    retailer: stagingManifest.retailer,
    rows: stagingManifest.rows,
  });
  const products = new Map(state.products.map(row => [String(row.id), row]));
  const variants = new Map(state.product_variants.map(row => [String(row.id), row]));
  const offers = new Map(state.offers.map(row => [String(row.retailer_product_id), row]));
  const snapshotHash = "a".repeat(64);
  const records = state.retailer_products.map(mapping => {
    const offer = offers.get(String(mapping.id));
    return engine.verificationRecord({
      product: products.get(String(mapping.product_id)),
      variant: variants.get(String(mapping.product_variant_id)),
      retailer: state.retailer,
      mapping,
      offer,
    }, {
      external_product_id: String(mapping.external_product_id),
      external_variant_id: String(mapping.external_variant_id),
      price: offer.price,
      shipping_cost: offer.shipping_cost,
      total_price: offer.total_price,
      in_stock: offer.in_stock,
      url: offer.url,
      external_url: mapping.external_url,
    }, snapshotHash, CAPTURED_AT);
  });
  const dryRun = buildVerifiedNoChangeDryRun(records, {
    expectedCount: 46,
    targetEnvironment: "STAGING",
    targetProjectRef: "hxnrsyyqffztlvcrtgbf",
    sourceSnapshotSha256s: [snapshotHash],
    now: new Date(CAPTURED_AT),
  });
  assert.equal(dryRun.result.planned, 46);
  assert.equal(dryRun.result.report.blockedRows.length, 0);
  for (const { importPlan, offerPlan } of dryRun.result.report.approvedRows) {
    assert.equal(importPlan.product.action, "existing");
    assert.equal(importPlan.product_variant.action, "existing");
    assert.equal(importPlan.retailer_product.action, "noop");
    assert.equal(importPlan.offer.action, "verify_no_change");
    assert.equal(importPlan.price_history.action, "noop");
    assert.equal(offerPlan.createsPriceHistory, false);
  }
});

test("the exact staging sample validates selected confirmations and accounts for the complete manifest", async t => {
  const scope = require("./lib/retailer-offer-sync/exact-confirmation-scope");
  const { sealArtifact } = require("./lib/retailer-offer-sync/artifacts");
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "exact-staging-confirmations-"));
  const relative = "config/retailers/staging-sample.json";
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  t.after(() => {
    fs.unlinkSync(file);
    fs.rmdirSync(path.dirname(file));
    fs.rmdirSync(path.join(root, "config"));
    fs.rmdirSync(root);
  });

  const manifestIds = stagingManifest.rows.map(row => String(row.offer_id));
  const [offerId, deferredId, ...reviewIds] = manifestIds;
  const projectRef = "hxnrsyyqffztlvcrtgbf";
  const targetIdentity = `supplementscout-staging:${projectRef}`;
  const bounded = projectRowManifestOfferSyncState(stagingBoundedState({ rows: [stagingManifest.rows[0]],
    target_environment: "STAGING", target_project_ref: projectRef }));
  const [offer] = bounded.offers;
  const [mapping] = bounded.retailer_products;
  const sourceHash = "a".repeat(64);
  const observation = engine.verificationRecord({ retailer: bounded.retailer, product: bounded.products[0],
    variant: bounded.product_variants[0], mapping, offer }, { external_product_id: mapping.external_product_id,
    external_variant_id: mapping.external_variant_id, price: offer.price, in_stock: offer.in_stock, url: offer.url,
    external_url: mapping.external_url }, sourceHash, CAPTURED_AT);
  const { result } = buildVerifiedNoChangeDryRun([observation], { expectedCount: 1, targetEnvironment: "STAGING",
    targetProjectRef: projectRef, sourceSnapshotSha256s: [sourceHash], now: new Date(CAPTURED_AT) });
  assert.equal(result.planned, 1);
  const changedFields = { price: false, stock: false, url: false, blocked: false };
  const row = { offer_id: offerId, action: "VERIFY_NO_CHANGE", changed_fields: changedFields,
    expected_deltas: require("./lib/retailer-offer-sync/action-contract").deltasForChanges(changedFields),
    atomic_plan: result.report.approvedRows[0].importPlan };
  const artifact = sealArtifact({ rows: [row], expected_deltas: row.expected_deltas,
    source_captured_at: CAPTURED_AT, source_snapshot_fingerprint: sourceHash, state: "DRY_RUN_READY", block: null });
  const binding = engine.migrationBinding("STAGING");
  const proof = { active: "b".repeat(64), historical: "c".repeat(64), mapped_source: "d".repeat(64) };
  const evidence = { schema_version: 1, kind: "owner-approved-exact-confirmation-subset", authority: "synthetic-test",
    segment: "staged_sample", retailer_id: 12, retailer_slug: stagingConfig.retailer_slug, target_environment: "STAGING",
    target_project_ref: projectRef, target_database_identity: targetIdentity, approved_manifest_sha256: stagingConfig.manifest_sha256,
    active_count: manifestIds.length, execution_count: 1, review_count: reviewIds.length,
    execution_offer_ids: [offerId], execution_ids_sha256: scope.idsHash([offerId]), review_offer_ids: reviewIds,
    deferred_confirmation_offer_ids: [deferredId], source_evidence: { staging_dry_run_sha256: "e".repeat(64) },
    expected_migration_fingerprint: binding.fingerprint, expected_migration_count: binding.versions.length,
    active_state_sha256: proof.active, historical_state_sha256: proof.historical, mapped_source_fingerprint: proof.mapped_source };
  function profile(value = evidence) {
    fs.writeFileSync(file, JSON.stringify(value));
    return { ...stagingConfig, exact_confirmation_scope: { segment: value.segment, authority: value.authority,
      path: relative, sha256: sha256(file), target_environment: "STAGING" } };
  }
  const approvedProfile = profile();
  const approval = scope.loadExactConfirmationScope(root, approvedProfile);
  const runnerPath = path.join(ROOT, "scripts/fit-house-offer-refresh.js");
  const runner = new Module(runnerPath, module);
  runner.filename = runnerPath;
  runner.paths = Module._nodeModulePaths(path.dirname(runnerPath));
  runner.require = function fixtureRequire(name) {
    if (name === "./lib/retailer-offer-sync/mixed-refresh-profiles") return { sharedRunnerProfile: () => approvedProfile };
    if (name === "./lib/retailer-offer-sync/exact-confirmation-scope") {
      return { ...scope, loadExactConfirmationScope: (_root, config) => scope.loadExactConfirmationScope(root, config) };
    }
    return Module.prototype.require.call(this, name);
  };
  runner._compile(fs.readFileSync(runnerPath, "utf8") + `
    git = operation => operation === "branch" ? "main" : "";
    readState = async () => { throw new Error("STAGING_READ_BOUNDARY"); };
  `, runnerPath);
  const run = { target: "staging", spec: { ref: projectRef, identity: targetIdentity }, binding, capturedAt: CAPTURED_AT,
    snapshot: { source_diagnostic: { pagination_completed: true } }, isolateUnsafe: true,
    classification: { state: "DRY_RUN_READY_WITH_REVIEW", rows: [row, { offer_id: deferredId, action: "VERIFY_NO_CHANGE" }],
      quarantined_rows: reviewIds.map(offer_id => ({ offer_id })) },
    artifacts: [artifact], exactConfirmationState: proof };
  const now = Date.parse(CAPTURED_AT);
  const validations = [{ request: { artifact, validation_expires_at: new Date(now + 60_000).toISOString() },
    result: { valid: true, status: "DRY_RUN_VALIDATED", row_count: 1 } }];
  const check = candidate => scope.enforceExactConfirmationScope(candidate, approval, validations, approvedProfile, now);

  assert.equal(check(run).deferred_confirmation_count, 1);
  assert.deepEqual(runner.exports.selectApprovedScopeSegment(run.classification.rows, run.classification, stagingManifest, approval.segment), [row]);
  const args = { target: "staging", mode: "apply", scopeSegment: approval.segment, isolateUnsafe: true };
  await assert.rejects(runner.exports.executeRefresh(args, {}), /STAGING_READ_BOUNDARY/);
  for (const change of [{ scopeSegment: undefined }, { target: "production" }, { isolateUnsafe: false }]) {
    await assert.rejects(runner.exports.executeRefresh({ ...args, ...change }, {}), /staging exact confirmation requires its approved segment/);
  }
  assert.throws(() => check({ ...run, target: "production" }), /unsupported execution context/);
  assert.throws(() => check({ ...run, exactConfirmationState: { ...proof, active: "0".repeat(64) } }), /source\/DB state drift/);
  for (const action of ["UPDATE_STOCK", "UPDATE_PRICE"]) {
    const rows = [row, { offer_id: deferredId, action }];
    assert.throws(() => check({ ...run, classification: { ...run.classification, rows } }), /additional\/changed executable classifier rows/);
  }
  const overlapping = profile({ ...evidence, deferred_confirmation_offer_ids: [offerId] });
  assert.throws(() => scope.loadExactConfirmationScope(root, overlapping), /duplicate offer IDs/);
  const wrongTarget = profile({ ...evidence, target_environment: "PRODUCTION" });
  assert.throws(() => scope.loadExactConfirmationScope(root, wrongTarget), /approval environment mismatch/);
});

test("Gladiator OOS limits match the shared read-only validator policy", () => {
  const assertCompatible = (profile) => {
    const guardrails = profile.guardrails;
    assert.ok(guardrails.full_snapshot_minimum_source_count_ratio >= 0.9 && guardrails.full_snapshot_minimum_source_count_ratio <= 1);
    assert.ok(guardrails.mass_oos_block_count - 1 >= 0 && guardrails.mass_oos_block_count - 1 <= 3);
    assert.ok(guardrails.maximum_oos_increase_percentage_points >= 0 && guardrails.maximum_oos_increase_percentage_points <= 0.15);
    assert.ok(guardrails.maximum_total_oos_ratio >= 0 && guardrails.maximum_total_oos_ratio <= 0.35);
    assert.ok(guardrails.maximum_changed_record_ratio >= 0 && guardrails.maximum_changed_record_ratio <= 0.25);
    assert.ok(guardrails.mass_price_change_block_ratio > 0 && guardrails.mass_price_change_block_ratio <= 0.2);
    assert.ok(guardrails.per_row_price_hard_block_ratio > 0 && guardrails.per_row_price_hard_block_ratio <= 0.6);
    assert.ok(Number(guardrails.per_row_price_hard_block_absolute_gbp) > 0 && Number(guardrails.per_row_price_hard_block_absolute_gbp) <= 20);
  };
  assert.equal(config.guardrails.maximum_total_oos_ratio, 0.35);
  assert.equal(stagingConfig.guardrails.maximum_total_oos_ratio, 0.35);
  assert.equal(tenRepsConfig.guardrails.maximum_total_oos_ratio, 0.35);
  assert.equal(simplyConfig.guardrails.maximum_total_oos_ratio, 0.35);
  assertCompatible(config);
  assertCompatible(stagingConfig);
});

test("environment binding freezes the classifier, reader, executor and Phase-B guarded atomic importer", () => {
  const immutable = {
    // Source identity and delivery quarantine are explicit policy capabilities;
    // existing Shopify profiles retain their behavior with the common policy off.
    // The owner catalogue policy now gates approved observations and reviewed plans.
    // 8 December: intersect declared registration limits before confirmation;
    // other profiles retain their existing common-price authority.
    // Separate confirmed prices and preserve source ingredient deferrals as review-only evidence.
    // The proportional stock profile bounds missing variants and keeps native availability explicit.
    // A single native quote can screen candidates before the independent two-capture proof.
    // Unknown Shopify availability is retained as evidence and held before planning.
    "scripts/lib/retailer-offer-sync/classifier.js": "8950d4dd953d6f58a827b861f46525038896f53e95493cce0a8b6dfff6e603ce",
    "scripts/lib/shopify-snapshot-reader.js": "dd3dd8f22dd6ff79106a45f6a55f69ab96a340d9747a1ebb6eacf53d4c033fd2",
    "scripts/lib/bounded-source-fetch.js": "fd9da375080f39241e22b8380a4989ac5d78c3a3e289e5a080e4c282dd66f91e",
    // All sealed plans now pass read-only identity validation before any approval.
    "scripts/reviewed-catalogue-package-executor.js": "ddfa571eba1b11266be79ce4961a90f69a24f3354ddb2448aa28cd934d162e3e",
    // Phase 14B preserves numeric source options in explicit identity-only v5.
    // Default v2 and reviewed V2 NEW rejection retain their regression coverage.
    // Exact reviewed Shopify creation image evidence is checked only on its opted-in dry run.
    // eBay can reuse retailer metadata within a read-only planning session.
    // Reviewed V2 default tablets and capsules bind their exact count to the product.
    "scripts/import-products.js": "181488f1da9fcffd1bc6e0a58665f66d08c28a3f5c55619d6ab8827eae1c7530",
    "supabase/migrations/20260718170000_add_read_only_mixed_batch_validator.sql": "09ece7d68328ee7e383375f6d13f55933e7c18be88137fa0108046d69f121510",
  };
  for (const [relative, expected] of Object.entries(immutable)) assert.equal(sha256Text(path.join(ROOT, relative)), expected, relative);
});

test("reviewed Shopify formulation evidence remains exact and subject to catalogue policy", () => {
  const { shopifySnapshotFingerprints } = require("./lib/shopify-snapshot-reader");
  const { assertCataloguePolicyAllowsRecords } = require("./lib/feed-variant-guards");
  const record = state();
  record.product.name = "Creatine Monohydrate + Peptide";
  record.mapping.external_name = "Creatine Monohydrate + Peptide";
  const ids = {
    external_product_id: record.mapping.external_product_id,
    external_variant_id: record.mapping.external_variant_id,
  };
  const description = "<p>PeptiStrong is a fava bean protein hydrolysate.</p>";
  const raw = {
    store_origin: config.store_url, source_diagnostic: { pagination_completed: true },
    products: [{ id: ids.external_product_id, title: record.product.name, body_html: description,
      variants: [{ id: ids.external_variant_id, price: "75.00", available: true }] }],
  };
  const fingerprint = snapshot => Object.assign(snapshot, shopifySnapshotFingerprints(snapshot));
  const proof = value => ({ ...ids, source_evidence_sha256: engine.canonicalHash({ ...ids, description: value }) });
  const manifestRow = { ...ids, offer_id: record.offer.id, mapping_id: record.mapping.id };
  const reviewed = entry => engine.reviewedShopifyFormulationEvidence({ rows: [manifestRow], source_formulation_evidence: [entry] });
  const project = (snap, evidence = reviewed(proof(description))) =>
    engine.bindReviewedShopifyFormulation(snap, engine.projectSourceVariants(snap), [record], evidence);
  fingerprint(raw);
  assert.throws(() => assertCataloguePolicyAllowsRecords([record]), /catalogue policy/);
  const [source] = project(raw);
  assert.equal(source.description, description);
  assert.equal(source.reviewed_formulation_evidence_sha256, proof(description).source_evidence_sha256);
  assert.doesNotThrow(() => buildExistingOfferUpdatePlan({
    ...record, source: { ...source, price: "75.00", shipping_cost: "0.00", total_price: "75.00", in_stock: false, url: AFFILIATE_URL },
    sourceCapturedAt: CAPTURED_AT, sourceSnapshotFingerprint: raw.semantic_source_fingerprint,
  }));

  const prohibited = "<p>Ingredients: fava bean protein hydrolysate, BPC-157.</p>";
  const bad = structuredClone(raw);
  bad.products[0].body_html = prohibited;
  assert.throws(() => project(fingerprint(bad), reviewed(proof(prohibited))), /catalogue policy/);
  for (const change of [
    p => { delete p.products[0].body_html; },
    p => { p.products[0].body_html += " Formula changed."; },
    p => { p.products[0].id = "different-parent"; },
    p => { p.products[0].variants[0].id = "different-variant"; },
  ]) {
    const changed = structuredClone(raw);
    change(changed);
    assert.throws(() => project(fingerprint(changed)), /formulation/);
  }
  assert.throws(() => project(raw, reviewed({ ...proof(description), source_evidence_sha256: "b".repeat(64) })), /evidence fingerprint changed/);
  assert.throws(() => project({ ...raw, semantic_source_fingerprint: "c".repeat(64) }), /source capture is incomplete or changed/);
  assert.throws(() => reviewed({ ...proof(description), external_product_id: "different-parent" }), /approved native identities/);

  const other = state();
  other.offer.id = 6001;
  Object.assign(other.mapping, { id: 5001, external_product_id: "1", external_variant_id: "2" });
  const segmented = {
    rows: [manifestRow, { offer_id: 6001, mapping_id: 5001, external_product_id: "1", external_variant_id: "2" }],
    scope_segments: { first: [6001], second: [6000] },
    source_formulation_evidence: [proof(description)],
  };
  const select = (segment, records) => engine.reviewedShopifyFormulationEvidence(segmented, segment, records);
  assert.equal(select("first", [other]).size, 0, "a narrow segment excludes unrelated reviewed proof");
  assert.equal(select("first", [other, record]).size, 1, "a full-state run still classifies unrelated active rows");
  assert.throws(() => engine.bindReviewedShopifyFormulation(raw, engine.projectSourceVariants(raw), [other],
    select("second", [other])), /identity changed/, "a selected segment requires its reviewed mapping");
  const activeProof = select("second", [record]);
  assert.equal(project(raw, activeProof)[0].description, description);
  const changedCapture = structuredClone(raw);
  changedCapture.products[0].body_html += " Formula changed.";
  assert.throws(() => project(fingerprint(changedCapture), activeProof), /evidence fingerprint changed/);
  const wrongMapping = { ...record, mapping: { ...record.mapping, id: 5002 } };
  assert.throws(() => engine.bindReviewedShopifyFormulation(raw, engine.projectSourceVariants(raw),
    [wrongMapping], activeProof), /identity changed/);
});

test("Gladiator threshold shipping is exact at 74.99, 75.00 and 75.01", () => {
  const rows = engine.projectSourceVariants({ products: [{ id: "1", handle: "test", variants: [
    { id: "1", price: "74.99", available: true },
    { id: "2", price: "75.00", available: true },
    { id: "3", price: "75.01", available: true },
  ] }] });
  assert.deepEqual(rows.map((row) => ({ price: row.price, shipping: row.shipping_cost, total: (Number(row.price) + Number(row.shipping_cost)).toFixed(2) })), [
    { price: "74.99", shipping: "6.99", total: "81.98" },
    { price: "75.00", shipping: "0.00", total: "75.00" },
    { price: "75.01", shipping: "0.00", total: "75.01" },
  ]);
});

test("threshold crossings preserve shared price-history and delivered-price semantics", () => {
  const belowToAbove = updatePlan(
    state({ price: "74.99", shipping: "6.99", total: "81.98" }),
    { price: "75.00", shipping: "0.00", total: "75.00", inStock: true },
  );
  const aboveToBelow = updatePlan(
    state({ price: "75.00", shipping: "0.00", total: "75.00" }),
    { price: "74.99", shipping: "6.99", total: "81.98", inStock: true },
  );
  for (const built of [belowToAbove, aboveToBelow]) {
    assert.deepEqual(built.changed, { price: true, stock: false, url: false });
    assert.equal(built.plan.price_history.action, "create");
  }
  assert.equal(Number(belowToAbove.plan.offer.values.shipping_cost), 0);
  assert.equal(Number(belowToAbove.plan.offer.values.total_price), 75);
  assert.equal(Number(aboveToBelow.plan.offer.values.shipping_cost), 6.99);
  assert.equal(Number(aboveToBelow.plan.offer.values.total_price), 81.98);
});

test("all shared action shapes preserve the clean mapping URL and exact affiliate offer URL", () => {
  const current = state();
  const verification = engine.verificationRecord(current, source({ price: "75.00", shipping: "0.00", total: "75.00", inStock: true }), "b".repeat(64), CAPTURED_AT);
  assert.equal(verification.target.retailer_product.external_url, CLEAN_URL);
  assert.equal(verification.target.offer.url, AFFILIATE_URL);
  assert.equal(verification.source.url, AFFILIATE_URL);

  const cases = [
    [{ price: "74.00", shipping: "6.99", total: "80.99", inStock: true }, { price: true, stock: false, url: false }],
    [{ price: "75.00", shipping: "0.00", total: "75.00", inStock: false }, { price: false, stock: true, url: false }],
    [{ price: "74.00", shipping: "6.99", total: "80.99", inStock: false }, { price: true, stock: true, url: false }],
  ];
  for (const [next, changed] of cases) {
    const built = updatePlan(current, next);
    assert.deepEqual(built.changed, changed);
    assert.equal(built.plan.expected_state.retailer_product.external_url, CLEAN_URL);
    assert.equal(built.plan.expected_state.offer.url, AFFILIATE_URL);
    assert.equal(built.plan.offer.values.url, AFFILIATE_URL);
    assert.equal(built.plan.retailer_product.action, "noop");
  }
  assert.equal(new URL(CLEAN_URL).searchParams.has("sca_ref"), false);
  assert.deepEqual(new URL(AFFILIATE_URL).searchParams.getAll("sca_ref"), ["11968733.U3nlV04VwN4S"]);
});

test("unknown, missing, identity-mismatched and collapsed sources remain isolated fail-closed", () => {
  const target = { external_product_id: "product-1", external_variant_id: "variant-1", in_stock: true, external_url: CLEAN_URL };
  const mapped = { external_product_id: "product-1", external_variant_id: "variant-1", price: "10.00", shipping_cost: "6.99", in_stock: true };
  const unknown = { external_product_id: "product-2", external_variant_id: "variant-2", price: "10.00", shipping_cost: "6.99", in_stock: true };
  const present = engine.reconcileMissingMappedVariants([target], [mapped, unknown], config.discovery_policy, { isolateUnsafe: true });
  assert.equal(present.sourceVariants.includes(unknown), true);
  assert.deepEqual(present.missingVariantIds, []);
  assert.equal(config.discovery_policy.catalogue_creates, false);

  const missing = engine.reconcileMissingMappedVariants([target], [unknown], config.discovery_policy, { isolateUnsafe: true });
  assert.deepEqual(missing.missingVariantIds, ["variant-1"]);
  assert.equal(missing.reviewOnly, true);
  assert.equal(missing.newUnavailableCount, 0);

  assert.throws(() => updatePlan(state(), { price: "75.00", shipping: "0.00", total: "75.00", inStock: false, externalProductId: "wrong" }), /identity drift/);
  const collapsedProducts = Array.from({ length: 100 }, (_, index) => ({ id: String(index), variants: Array.from({ length: 5 }, (__, variant) => ({ id: `${index}-${variant}` })) }));
  const health = engine.sourceHealth({ products: collapsedProducts }, Array.from({ length: 500 }, (_, index) => ({ external_variant_id: String(index) })));
  assert.notEqual(health.result, "PASS");
});

test("shared workflow retains declared cron routing and unaffected retailer runtimes", () => {
  const workflow = fs.readFileSync(path.join(ROOT, ".github/workflows/fit-house-offer-refresh.yml"), "utf8");
  const fitHouseJob = workflow.match(/  fit-house-offer-refresh:[\s\S]*?(?=\n  ten-reps-offer-refresh:)/)?.[0] || "";
  const tenRepsJob = workflow.match(/  ten-reps-offer-refresh:[\s\S]*?(?=\n  gladiator-nutrition-offer-refresh:)/)?.[0] || "";
  const gladiatorJob = workflow.match(/  gladiator-nutrition-offer-refresh:[\s\S]*?(?=\n  refresh-review-queue:)/)?.[0] || "";
  assert.equal((workflow.match(/cron: "47 2 \* \* \*"/g) || []).length, 1);
  assert.equal((workflow.match(/cron: "17 8 \* \* \*"/g) || []).length, 1);
  assert.match(fitHouseJob, /github\.event_name == 'schedule' && github\.event\.schedule == '47 2 \* \* \*'/);
  assert.doesNotMatch(fitHouseJob, /github\.event\.schedule == '17 8 \* \* \*'/);
  assert.match(tenRepsJob, /github\.event_name == 'schedule' && github\.event\.schedule == '47 2 \* \* \*'/);
  assert.doesNotMatch(tenRepsJob, /github\.event\.schedule == '17 8 \* \* \*'/);
  assert.match(gladiatorJob, /github\.event_name == 'schedule' && github\.event\.schedule == '17 8 \* \* \*'/);
  assert.doesNotMatch(gladiatorJob, /github\.event\.schedule == '47 2 \* \* \*'/);
  assert.match(workflow, /group: retailer-offer-production-write[\s\S]*cancel-in-progress: false/);

  const runtimeBody = (job) => job.slice(job.indexOf("\n    runs-on:"));
  // Resealed after retiring the consumed Fit selector; 10 Reps runtime stays pinned below.
  assert.equal(crypto.createHash("sha256").update(runtimeBody(fitHouseJob).replaceAll("\r\n", "\n")).digest("hex"), "87b56fccdab6a542d9dc548b94f094dded0063581ee48f80801a76410bfa525f");
  assert.equal(crypto.createHash("sha256").update(runtimeBody(tenRepsJob).replaceAll("\r\n", "\n")).digest("hex"), "9b0d7ead1f35faa61ae9efebd189bb40932c76c1dbe0092a5cfc7531f6e676eb");
});

test("Gladiator manual apply reuses the scheduled guarded flow without changing the executor", () => {
  const runtime = fs.readFileSync(path.join(ROOT, "scripts/fit-house-offer-refresh.js"), "utf8");
  const workflow = fs.readFileSync(path.join(ROOT, ".github/workflows/fit-house-offer-refresh.yml"), "utf8");
  const parsedJob = require("js-yaml").load(workflow).jobs["gladiator-nutrition-offer-refresh"];
  const gladiatorJob = (workflow.match(/  gladiator-nutrition-offer-refresh:[\s\S]*?(?=\n  holland-barrett-offer-refresh:)/)?.[0] || "")
    .replaceAll("${{ env.RETAILER_DISPLAY_NAME }}", parsedJob.env.RETAILER_DISPLAY_NAME)
    .replaceAll("${{ env.RETAILER_REFRESH_PROFILE }}", parsedJob.env.RETAILER_REFRESH_PROFILE)
    .replaceAll("$RETAILER_REFRESH_PROFILE", parsedJob.env.RETAILER_REFRESH_PROFILE)
    .replaceAll("env.RETAILER_REFRESH_CRON", `'${parsedJob.env.RETAILER_REFRESH_CRON}'`);
  assert.doesNotMatch(runtime, /gladiator-nutrition/);
  // Reviewed reseal: generic Default/sibling quarantine, exact partition accounting and safe SQL diagnostics.
  // Other profiles keep the shared pre-source owner-policy gate and generic path.
  // The source-kind adapter and preparation guard add no retailer condition to core.
  // Generic environment aliases retain precedence of every existing profile value.
  // 7 December: complete mixed-stock reporting and pence-based validator metrics.
  // Preserve approval and threshold bindings while verifying mixed-refresh receipts in a repeatable-read transaction.
  // The shared runner binds exact raw formulation only for manifests carrying reviewed evidence.
  // Exact manual confirmations share the sequential capacity and executor.
  // Include source catalogue decisions in the independent mapped capture comparison.
  // Seasonal history is evidence-only in mixed refresh. Exact reviewed stock keeps its existing path.
  // The opted-in stock profile preserves explicit availability across both captures.
  // Seasonal-only evidence reuses the mapped-source comparison and retains the existing review boundary.
  // Fit House reconciles consecutive verified stock decisions using the existing approval evidence.
  // Emit availability calibration alongside the existing classifier diagnostics.
  // Keep confirmed price child approvals within the original capture window.
  // Bind exact seasonal history to the capture-bound approval window.
  // Mapped source comparison preserves unknown stock across both captures.
  // Staging uses the existing approval transaction that binds both parent and child.
  // An exact staging confirmation can leave explicitly identified unchanged offers outside the sample.
  assert.equal(sha256Text(path.join(ROOT, "scripts/fit-house-offer-refresh.js")), "174835c533c7942842fb8052494261c6e4b2fea5fe7e2da6add150d088bd79eb");
  assert.doesNotMatch(runtime, /retailer_id\s*={2,3}\s*15|config\.retailer_id\s*={2,3}\s*15/);
  assert.match(gladiatorJob, /github\.event_name == 'workflow_dispatch'/);
  assert.match(gladiatorJob, /inputs\.operation == 'dry-run'[\s\S]*inputs\.operation == 'review-only'/);
  assert.match(gladiatorJob, /dry-run\|review-only/);
  assert.match(gladiatorJob, /inputs\.operation == 'apply'/);
  assert.equal(parsedJob.env.RETAILER_REFRESH_MANUAL_APPLY, "true");
  assert.match(gladiatorJob, /RETAILER_REFRESH_PROFILE: gladiator-nutrition/);
  assert.equal((gladiatorJob.match(/--mode=dry-run --isolate-unsafe=true/g) || []).length, 2);
  assert.equal((gladiatorJob.match(/--mode=apply --isolate-unsafe=true/g) || []).length, 1);
  assert.match(gladiatorJob, /--mode=baseline/);
  assert.match(gladiatorJob, /--mode=bind --profile="gladiator-nutrition"/);
  assert.match(gladiatorJob, /Apply safe Gladiator Nutrition offer refresh rows[\s\S]*github\.event_name == 'schedule' && github\.event\.schedule == '17 8 \* \* \*'/);
  for (const credential of ["VALIDATOR", "APPROVER", "EXECUTOR"])
    assert.match(gladiatorJob, new RegExp(`RETAILER_REFRESH_${credential}_DATABASE_URL: \\$\\{\\{ secrets\\.JONS_SYNC_${credential}_DATABASE_URL \\}\\}`));
  const orderedSteps = [
    "Dry-run exact approved Gladiator Nutrition offers",
    "Capture Gladiator Nutrition DB baseline read-only",
    "Validate fresh Gladiator Nutrition Review Queue binding",
    "Apply safe Gladiator Nutrition offer refresh rows",
    "Verify Gladiator Nutrition DB postflight read-only",
    "Verify Gladiator Nutrition idempotency with a fresh source capture",
    "Upload Gladiator Nutrition refresh evidence",
  ];
  for (let index = 1; index < orderedSteps.length; index += 1)
    assert.ok(gladiatorJob.indexOf(orderedSteps[index - 1]) < gladiatorJob.indexOf(orderedSteps[index]), `${orderedSteps[index]} must follow ${orderedSteps[index - 1]}`);
  assert.match(gladiatorJob, /--mode=postflight[\s\S]*production-db-postflight\.json/);
  assert.match(gladiatorJob, /actions\/upload-artifact@v7[\s\S]*gladiator-nutrition-offer-refresh-/);
  assert.doesNotMatch(gladiatorJob, /SUPABASE_SERVICE_ROLE_KEY|approve_automation_review|PENDING\s*(?:->|→)\s*APPROVED|register_gladiator/);
});

test("Gladiator scheduled and manual review evidence use the existing shared queue publisher without automatic owner approval", () => {
  const workflow = fs.readFileSync(path.join(ROOT, ".github/workflows/fit-house-offer-refresh.yml"), "utf8");
  const queueJob = workflow.slice(workflow.indexOf("\n  refresh-review-queue:"), workflow.indexOf("\n  expired-control-plan-recovery:"));
  assert.match(queueJob, /inputs\.retailer == 'gladiator-nutrition'[\s\S]*inputs\.operation == 'review-only'/);
  assert.match(queueJob, /github\.event_name == 'schedule' && github\.event\.schedule == '17 8 \* \* \*'/);
  assert.match(queueJob, /profile: gladiator-nutrition/);
  assert.match(queueJob, /uses: \.\/\.github\/actions\/publish-automation-review-queue/);
  assert.doesNotMatch(queueJob, /--mode=apply|register_gladiator|APPROVER_DATABASE_URL|EXECUTOR_DATABASE_URL/);
  assert.doesNotMatch(queueJob, /approve_automation_review|PENDING\s*(?:->|→)\s*APPROVED/);
  const workerPath = path.join(ROOT, ".github/workflows/automation-review-queue-worker.yml");
  assert.equal(sha256Text(workerPath), "d3a4782b7aa88871a619eb73ad32be4799169ab4300f13836369ae465175c612");
  // Removing the admission input, jobs and gate must recover the exact owner-reviewed workflow.
  const reviewed = fs.readFileSync(workerPath, "utf8").replace(/\r\n/g, "\n")
    .replace(/\n      schedule_recovery_intent:\n        description: "[^"\n]+"\n        required: false\n        type: string/, "")
    .replace(/\njobs:\n[\s\S]*?(?=  execute-next-approved-review:\n)/, "\njobs:\n")
    .replace(/(  execute-next-approved-review:\n)    needs: schedule-admission\n    if: >-\n[\s\S]*?\n {12}\((github\.ref[^\n]+)\)\n {12}\|\|[\s\S]*?\n {10}\) }}/, "$1    if: ${{ $2 }}")
    .replace(/\n          AUTOMATION_REVIEW_(?:WATCHDOG_ADMITTED|QUEUE_RECOVERY_ADMITTED):[^\n]+/g, "");
  assert.equal(crypto.createHash("sha256").update(reviewed).digest("hex"), "61591d336e7041b2c18643fbec66cba21ac090a1d0bc9603240738400a78b988");
});

test("registration migration is a thin exact-scope boundary and rollback is lineage-guarded", () => {
  const forwardPath = path.join(ROOT, "supabase", "migrations", FORWARD);
  const rollbackPath = path.join(ROOT, "supabase", "rollbacks", ROLLBACK);
  const forward = fs.readFileSync(forwardPath, "utf8");
  const rollback = fs.readFileSync(rollbackPath, "utf8");
  assert.equal(sha256(forwardPath), "88342c090c8c3e78d9c8413d1182972820cce5b588ed55ca4205f24a82d262c4");
  assert.equal(sha256(rollbackPath), "41ac86b81c02a831017ccd454519b3f82b6e7e8ce584ae694a8e287c00f21324");
  for (const token of ["create or replace function public.register_gladiator_nutrition_offer_sync_control_plan", "v_retailer_id:=12", "v_retailer_id:=15", "v_expected_manifest_count:=46", "v_expected_manifest_count:=603", "fbee4533e7ea70948a1b229154222200e5275cba6388aea98c0d1d88cf285343", "80a6183e2454b9ccfcfddf54680e6e3c0493f8095ce81ff01b050fcf801cb455", "f07122185a4d601e9e4172378d2fcf6636e5ab1833c33c749f69bccd3fcd8078", "f2e46baa948348ccd92535095ad6833ee2a4b3b7a11547335c580e7a1b07962a", "retailer_catalogue_assert_migration_ledger", "security definer", "set search_path = pg_catalog, public, pg_temp"]) assert.match(forward.toLowerCase(), new RegExp(token.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(forward, /where\s+(?:rp\.)?retailer_id\s*=\s*(?:12|15)\b/i);
  assert.doesNotMatch(forward, /dependency_group'\s*,\s*'retailer-offer-sync:(?:12|15):/i);
  assert.doesNotMatch(forward, /pg_get_functiondef\s*\(\s*['"]public\.register_fit_house_offer_sync_control_plan/i);
  assert.doesNotMatch(forward, /register_fit_house_offer_sync_control_plan/i);
  assert.doesNotMatch(forward, /replace\s*\(\s*v_definition\s*,/i);
  assert.doesNotMatch(forward, /overlay\s*\(/i);
  assert.doesNotMatch(forward, /execute\s+v_definition/i);
  assert.match(forward, /revoke all[\s\S]*from public, anon, authenticated, service_role/);
  assert.match(forward, /creates no catalogue, offer, mapping, approval or price-history row/);
  assert.doesNotMatch(forward, /insert into public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/);
  assert.match(rollback, /v_sha256 <> '[0-9a-f]{64}'/);
  assert.doesNotMatch(rollback, /__GLADIATOR_REGISTRATION_FUNCTION_SHA256__/);
  assert.match(rollback, /rollback lineage or security guard failed/);
});

// Owner-authorized Fit House schedule restoration uses the existing contracts.
const vm = require("node:vm");
const pauseWorkflow = fs.readFileSync(path.join(__dirname, "../.github/workflows/fit-house-offer-refresh.yml"), "utf8").replaceAll("\r\n", "\n");
const pauseStarts = [...pauseWorkflow.matchAll(/^  ([a-z0-9-]+):\n/gm)];
const pauseJobs = Object.fromEntries(pauseStarts.map((match, index) => [match[1], pauseWorkflow.slice(match.index, pauseStarts[index+1]?.index || pauseWorkflow.length)]));
const pauseEmptyOutputs = () => ({artifact_id:"",artifact_digest:"",source_contract_sha256:"",review_scope_fingerprint:""});
function pauseContext(event, cron="47 2 * * *", retailer="fit-house", operation="dry-run", ref="refs/heads/main") {
  return { github:{ref,event_name:event,event:{schedule:cron}}, inputs:{retailer,operation}, vars:{}, always:()=>true, success:()=>true, cancelled:()=>false,
    steps:Object.fromEntries(["publication-checkout","publication-node","publication-install"].map(id=>[id,{outcome:"success"}])),
    needs:Object.fromEntries(["fit-house-offer-refresh","ten-reps-offer-refresh","gladiator-nutrition-offer-refresh","holland-barrett-offer-refresh","pplabs-offer-refresh"].map(name=>[name,{outputs:pauseEmptyOutputs()}])) };
}
function pauseEvaluate(expression, ctx) { return Boolean(vm.runInNewContext(expression.replace(/(needs|steps)\.([a-z0-9-]+)/g, (_, object, key) => object + "[" + JSON.stringify(key) + "]"),ctx,{timeout:1000})); }
function pauseEligible(job, ctx) {
  const line=pauseJobs[job]?.match(/^    if: \$\{\{ (.*) \}\}$/m);
  assert.ok(line,"Missing existing job guard: "+job);return pauseEvaluate(line[1],ctx);
}

test("manual Gladiator APPLY runs the existing write/postflight stages only for its protected selection", () => {
  const workflow=require("js-yaml").load(pauseWorkflow), gladiator=workflow.jobs["gladiator-nutrition-offer-refresh"], hb=workflow.jobs["holland-barrett-offer-refresh"];
  const stages=gladiator.steps.filter(step=>/^(Apply safe|Verify .* DB postflight|Verify .* idempotency)/.test(step.name||""));
  assert.equal(stages.length,3);
  assert.equal(new Set(stages.map(step=>step.if)).size,1,"all write/postflight stages share one guard");
  for(const retailer of ["gladiator-nutrition","holland-barrett","fit-house","10reps","all"])
    for(const operation of ["apply","dry-run","review-only","control-recovery"])
      for(const ref of ["refs/heads/main","refs/heads/feature"]){
        const ctx=pauseContext("workflow_dispatch","",retailer,operation,ref);
        ctx.env={...gladiator.env};ctx.inputs.validation_context="schedule";
        const selected=retailer==="gladiator-nutrition"&&ref==="refs/heads/main"&&["apply","dry-run","review-only"].includes(operation);
        assert.equal(pauseEligible("gladiator-nutrition-offer-refresh",ctx),selected);
        for(const stage of stages)assert.equal(pauseEligible("gladiator-nutrition-offer-refresh",ctx)&&pauseEvaluate(stage.if.slice(3,-2),ctx),selected&&operation==="apply");
      }
  const hbContext=pauseContext("workflow_dispatch","","holland-barrett","apply");
  hbContext.env={...hb.env};hbContext.vars.HOLLAND_BARRETT_REFRESH_ENABLED="true";
  assert.equal(pauseEligible("holland-barrett-offer-refresh",hbContext),true);
  for(const stage of stages)assert.equal(pauseEvaluate(stage.if.slice(3,-2),hbContext),true,"H&B uses the same explicitly authorized guarded stages");
  for(const job of [gladiator,hb]){
    const ctx=pauseContext("schedule","17 8 * * *");ctx.env={...job.env};ctx.vars.HOLLAND_BARRETT_REFRESH_ENABLED="true";
    for(const stage of stages)assert.equal(pauseEvaluate(stage.if.slice(3,-2),ctx),true,"existing scheduled stages remain enabled");
  }
  for(const phase of ["apply","idempotency"]){
    const step=gladiator.steps.find(step=>step.env?.RETAILER_REFRESH_PHASE===phase);
    assert.equal(step.env.RETAILER_REFRESH_TRIGGER_TYPE,"${{ github.event_name }}");
  }
  const contextStep=gladiator.steps[0].run;
  assert.match(contextStep,/apply\) test "\$RETAILER_REFRESH_MANUAL_APPLY" = "true"/);
  assert.match(contextStep,/test "\$SELECTED_RETAILER" = "\$RETAILER_REFRESH_PROFILE"/);
});

test("manual Gladiator APPLY publishes sealed held rows through the existing queue only",()=>{
  const workflow=require("js-yaml").load(pauseWorkflow);
  const step=workflow.jobs["refresh-review-queue"].steps.find(step=>step.with?.profile==="gladiator-nutrition");
  for(const operation of ["apply","review-only","dry-run"]){
    const ctx=pauseContext("workflow_dispatch","","gladiator-nutrition",operation);
    const outputs={artifact_id:"artifact",artifact_digest:"digest",source_contract_sha256:"contract",review_scope_fingerprint:"scope"};
    Object.assign(ctx.needs["gladiator-nutrition-offer-refresh"].outputs,outputs);
    assert.equal(pauseEligible("refresh-review-queue",ctx),operation!=="dry-run");
    assert.equal(pauseEvaluate(step.if.slice(3,-2),ctx),operation!=="dry-run");
    for(const key of Object.keys(outputs)){
      ctx.needs["gladiator-nutrition-offer-refresh"].outputs[key]="";
      assert.equal(pauseEligible("refresh-review-queue",ctx),false,"unsealed source must fail closed");
      assert.equal(pauseEvaluate(step.if.slice(3,-2),ctx),false);
      ctx.needs["gladiator-nutrition-offer-refresh"].outputs[key]=outputs[key];
    }
  }
});

test("Fit House restores only its exact daily cron on main",()=>{
  for(const cron of ["47 2 * * *","17 8 * * *","unknown"])
    for(const retailer of ["fit-house","all","10reps","gladiator-nutrition"])
      for(const operation of ["dry-run","apply","review-only"])
        assert.equal(pauseEligible("fit-house-offer-refresh",pauseContext("schedule",cron,retailer,operation)),cron==="47 2 * * *");
  assert.equal(pauseEligible("fit-house-offer-refresh",pauseContext("schedule","47 2 * * *","fit-house","","refs/heads/other")),false);
});
test("10 Reps and Gladiator retain their own exact scheduled cron routing",()=>{
  assert.equal(pauseEligible("ten-reps-offer-refresh",pauseContext("schedule")),true);
  assert.equal(pauseEligible("gladiator-nutrition-offer-refresh",pauseContext("schedule","17 8 * * *")),true);
  assert.equal(pauseEligible("ten-reps-offer-refresh",pauseContext("schedule","17 8 * * *")),false);
  assert.equal(pauseEligible("gladiator-nutrition-offer-refresh",pauseContext("schedule")),false);
});
test("manual Fit House dry-run stays available on main and cannot cross retailer or ref",()=>{
  for(const retailer of ["fit-house","all"])assert.equal(pauseEligible("fit-house-offer-refresh",pauseContext("workflow_dispatch","",retailer)),true);
  for(const retailer of ["10reps","gladiator-nutrition"])assert.equal(pauseEligible("fit-house-offer-refresh",pauseContext("workflow_dispatch","",retailer)),false);
  assert.equal(pauseEligible("fit-house-offer-refresh",pauseContext("workflow_dispatch","","fit-house","dry-run","refs/heads/feature")),false);
});

test("Fit scheduled execution and manual review-only retain their existing steps; dry-run cannot write or publish",()=>{
  const workflow=require("js-yaml").load(pauseWorkflow),fit=workflow.jobs["fit-house-offer-refresh"];
  const steps=["Capture Fit House DB baseline read-only","Bind fresh Fit House Review Queue source","Apply all approved Fit House offer refresh","Verify Fit House DB postflight read-only","Verify idempotency with a fresh source capture"];
  for(const name of steps){
    const step=fit.steps.find(row=>row.name===name);assert.ok(step?.if,name);
    const expression=step.if.replace(/^\$\{\{\s*|\s*\}\}$/g,"");
    assert.equal(pauseEvaluate(expression,pauseContext("workflow_dispatch","","fit-house","dry-run")),false,name);
    assert.equal(pauseEvaluate(expression,pauseContext("schedule")),true,name);
    assert.equal(pauseEvaluate(expression,pauseContext("workflow_dispatch","","fit-house","review-only")),name.startsWith("Capture")||name.startsWith("Bind"),name);
  }
  assert.equal(pauseEligible("refresh-review-queue",pauseContext("workflow_dispatch","","fit-house","dry-run")),false);
  const healthy=pauseContext("schedule");Object.assign(healthy.needs["fit-house-offer-refresh"].outputs,{artifact_id:"fit",artifact_digest:"digest",source_contract_sha256:"contract",review_scope_fingerprint:"scope"});
  assert.equal(pauseEligible("refresh-review-queue",healthy),true);
  const fitStep=workflow.jobs["refresh-review-queue"].steps.find(row=>row.name==="Reconcile and publish fresh Fit House Review Queue source");
  assert.equal(pauseEvaluate(fitStep.if.replace(/^\$\{\{\s*|\s*\}\}$/g,""),healthy),true);
  assert.equal(fitStep.with["source-run-id"],"${{ github.run_id }}");assert.equal(fitStep.with["source-commit-sha"],"${{ github.sha }}");
  assert.equal(fitStep.with["artifact-id"],"${{ needs.fit-house-offer-refresh.outputs.artifact_id }}");
  for(const key of Object.keys(healthy.needs["fit-house-offer-refresh"].outputs)){
    const missing=pauseContext("schedule");Object.assign(missing.needs["fit-house-offer-refresh"].outputs,healthy.needs["fit-house-offer-refresh"].outputs,{[key]:""});
    assert.equal(pauseEligible("refresh-review-queue",missing),false,key);
  }
  assert.deepEqual(workflow.permissions,{contents:"read",actions:"read"});assert.equal(workflow.concurrency.group,"retailer-offer-production-write");
});
test("manual read-only control discovery/preflight and existing recovery retain their independent job",()=>{
  for(const operation of ["control-discovery","control-preflight","control-recovery"]){
    const ctx=pauseContext("workflow_dispatch","","fit-house",operation);
    assert.equal(pauseEligible("fit-house-offer-refresh",ctx),false);
    assert.equal(pauseEligible("expired-control-plan-recovery",ctx),true);
  }
});
test("shared scheduled queue publication cannot publish missing Fit outputs while other retailer evidence stays eligible",()=>{
  const ctx=pauseContext("schedule");Object.assign(ctx.needs["ten-reps-offer-refresh"].outputs,{artifact_id:"ten",artifact_digest:"digest",source_contract_sha256:"contract",review_scope_fingerprint:"scope"});
  assert.equal(pauseEligible("refresh-review-queue",ctx),true);
  const fitStep=pauseJobs["refresh-review-queue"].match(/- name: Reconcile and publish fresh Fit House Review Queue source\n        if: \$\{\{ (.*) \}\}/);
  assert.ok(fitStep);assert.equal(pauseEvaluate(fitStep[1],ctx),false);
});
test("the reviewed Gladiator manual workflow retains the separately pinned Fit House and 10 Reps runtimes",()=>{
  assert.equal(crypto.createHash("sha256").update(pauseWorkflow).digest("hex"),"c1298c2dd52434dfa9d5d8861c7d6617e4aba86b5611940a3537f13e1512abc0");
});

test("existing independent queue worker performs zero writes with an empty QUEUED inventory, a separate rollout precondition",async()=>{
  const {run}=require("./automation-review-queue-worker");const reads=[];const query={select(){return this},eq(key,value){reads.push([key,value]);return this},order(){return this},async limit(){return{data:[],error:null}}};
  const result=await run({env:{GITHUB_ACTIONS:"true",GITHUB_EVENT_NAME:"schedule",GITHUB_REF:"refs/heads/main",GITHUB_REPOSITORY:"SupplementScout/supplementscout",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",SUPABASE_SERVICE_ROLE_KEY:"test-only"},client:{from(table){assert.equal(table,"automation_review_execution_requests");return query}},persistReport(){}});
  assert.deepEqual(reads,[["status","QUEUED"]]);assert.equal(result.database_writes,0);assert.equal(result.processed,0);
});


test("shared publications isolate retailer failures while retaining setup, artifact and cancellation prerequisites", () => {
  const steps = require("js-yaml").load(pauseWorkflow).jobs["refresh-review-queue"].steps;
  const publications = steps.filter(step => step.uses === "./.github/actions/publish-automation-review-queue");
  assert.equal(publications.length, 5);
  const pplabs = publications.find(step => step.with.profile === "precision-performance-labs");
  const existing = publications.filter(step => step !== pplabs);
  const ready = pauseContext("schedule", "17 8 * * *");
  for (const item of Object.values(ready.needs)) Object.assign(item.outputs, { artifact_id:"123", artifact_digest:"digest", source_contract_sha256:"contract", review_scope_fingerprint:"scope" });
  const eligible = (step, ctx) => {
    const expression = step.if.replace(/^\$\{\{\s*|\s*\}\}$/g, "");
    // GitHub adds success() unless the expression contains a status function.
    return (/\b(?:success|failure|always|cancelled)\(/.test(expression) || ctx.success()) && pauseEvaluate(expression, ctx);
  };
  for (const failed of [null, "gladiator-nutrition", "holland-barrett"]) {
    ready.success = () => failed === null;
    for (const step of existing) assert.equal(eligible(step, ready), true, (failed || "both valid") + ": " + step.with.profile);
    assert.equal(eligible(pplabs, ready), false);
  }
  for (const step of existing) {
    const job = step.with["source-contract-sha256"].match(/needs\.([a-z-]+)\./)[1];
    for (const key of Object.keys(ready.needs[job].outputs)) {
      const old = ready.needs[job].outputs[key]; ready.needs[job].outputs[key] = "";
      assert.equal(eligible(step, ready), false, key); ready.needs[job].outputs[key] = old;
    }
    for (const prerequisite of Object.values(ready.steps)) {
      prerequisite.outcome = "failure"; assert.equal(eligible(step, ready), false); prerequisite.outcome = "success";
    }
    ready.cancelled = () => true; assert.equal(eligible(step, ready), false); ready.cancelled = () => false;
    assert.equal(step["continue-on-error"], undefined);
  }
  const schedule = pauseContext("schedule", "17 9,21 * * *");
  schedule.github.run_attempt = "1";
  const scope = schedule.needs["pplabs-offer-refresh"];
  scope.result = "success";
  Object.assign(scope.outputs, { artifact_id:"123", artifact_digest:"digest", source_contract_sha256:"contract", review_scope_fingerprint:"scope" });
  assert.equal(pauseEligible("pplabs-offer-refresh", schedule), false);
  assert.equal(eligible(pplabs, schedule), false);
  schedule.vars.PPLABS_REFRESH_ENABLED = "true";
  assert.equal(pauseEligible("pplabs-offer-refresh", schedule), true);
  assert.equal(pauseEligible("refresh-review-queue", schedule), true);
  assert.equal(eligible(pplabs, schedule), true);
  scope.result = "failure";
  assert.equal(eligible(pplabs, schedule), false);
  scope.result = "success";
  schedule.github.run_attempt = "2";
  assert.equal(pauseEligible("pplabs-offer-refresh", schedule), false);
  assert.equal(eligible(pplabs, schedule), false);
  schedule.github.run_attempt = "1";
  schedule.github.event_name = "workflow_dispatch";
  assert.equal(pauseEligible("pplabs-offer-refresh", schedule), false);
  assert.equal(eligible(pplabs, schedule), false);
  const composite = fs.readFileSync(path.join(ROOT, ".github/actions/publish-automation-review-queue/action.yml"), "utf8");
  assert.match(composite, /--source-artifact-digest=/);
  assert.match(composite, /--source-contract-sha256=/);
  assert.doesNotMatch(composite, /continue-on-error|if:.*always\(/);
});
