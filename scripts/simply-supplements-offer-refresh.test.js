const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { classifierFixture, compile } = require("./test-fixtures/confirmed-price-policy");
// Preserve the historical v2 quarantine/proof regressions with the common rule
// explicitly off. Its active v3 path is covered by retailer-confirmed-price-policy.test.js.
const legacyClassifier = classifierFixture(false).classifier;

const config = require("../config/retailers/simply-supplements-offer-sync.json");
const { canonicalHash, isolateAggregatePriceChanges, loadApprovedManifest, projectSourceVariants, reconcileMissingMappedVariants, registrationRequest } = require("./simply-supplements-offer-refresh");
const { classifyExistingOffers } = require("./lib/retailer-offer-sync/classifier");
const { baselineHash, verifyPostflight } = require("./retailer-offer-refresh-postflight");

const ROOT = path.resolve(__dirname, "..");
const workflow = fs.readFileSync(path.join(ROOT, ".github/workflows/simply-supplements-offer-refresh.yml"), "utf8");
const automation = fs.readFileSync(path.join(__dirname, "fit-house-offer-refresh.js"), "utf8");

// Synthetic IDs 900001 onward are test data, never historical production IDs.
// Substitute the read-only connector; classification, guards, planning and
// sealing below are the real shared implementation. No DB or HTTP is used.
function priceContractFixture({ changed = 109, identityHeld = 3, secondDrift = false, hardPrice = false, priceIndices = null, newOos = 0, returnedStock = 0, missingIndices = [] } = {}) {
  const records = Array.from({ length: 120 }, (_, i) => {
    const id = String(900001 + i), productId = String(1000001 + i), variantId = String(2000001 + i);
    const direct = `${config.store_url}/products/synthetic-${id}`;
    return {
      product: { id: productId, name: `Synthetic Price Contract ${id}`, is_active: true, merged_into_product_id: null, product_format: "powder" },
      variant: { id: variantId, product_id: productId, variant_key: "unflavoured-250g", display_name: "Unflavoured / 250g", flavour_code: "unflavoured", flavour_label: "Unflavoured", size_value: "250", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: true },
      retailer: { id: 7, name: config.retailer_name, slug: config.retailer_slug, website: config.store_url },
      mapping: { id, retailer_id: 7, product_id: productId, product_variant_id: variantId, external_product_id: productId, external_variant_id: variantId, external_sku: `synthetic-${id}`, external_options: null, external_name: `Synthetic Price Contract ${id}`, external_slug: null, external_gtin: null, external_url: direct, match_method: "reviewed", match_confidence: "100", updated_at: "2026-11-30T00:00:00.000Z" },
      offer: { id, product_id: productId, retailer_id: 7, product_variant_id: variantId, retailer_product_id: id, price: "30.00", shipping_cost: "0.00", total_price: "30.00", in_stock: i >= returnedStock, url: `https://www.awin1.com/cread.php?synthetic=${id}`, last_checked_at: "2026-11-30T00:00:00.000Z" },
    };
  });
  const { canonicalIdentityConflict } = require("./lib/retailer-offer-sync/existing-offer-plan");
  for (const record of records.slice(120 - identityHeld)) record.canonical_identity_conflict = canonicalIdentityConflict(record, [
    { ...record.variant, id: String(Number(record.variant.id) + 100000), is_default: false },
  ]);
  const priceIds = new Set(priceIndices || Array.from({ length: changed }, (_, i) => i));
  const variants = records.map((r, i) => ({ external_product_id: r.mapping.external_product_id, external_variant_id: r.mapping.external_variant_id, external_sku: r.mapping.external_sku, product_handle: `synthetic-${r.offer.id}`, price: priceIds.has(i) ? hardPrice ? "80.00" : "31.00" : "30.00", shipping_cost: "0.00", in_stock: i >= newOos })).filter((_, i) => !missingIndices.includes(i));
  for (let i = 0; variants.length < 485; i++) variants.push({ external_product_id: String(3000000 + i % 156), external_variant_id: String(4000000 + i), external_sku: `synthetic-new-${i}`, product_handle: `synthetic-new-${i}`, price: "30.00", shipping_cost: "0.00", in_stock: true });
  const products = [...Map.groupBy(variants, v => v.external_product_id)].map(([external_product_id, rows]) => ({ external_product_id, variants: rows.map(r => ({ external_variant_id: r.external_variant_id })) }));
  const filename = path.join(ROOT, "scripts/fit-house-offer-refresh.js"), localRequire = createRequire(filename), fixtureModule = { exports: {} };
  let reads = 0;
  const reader = localRequire("./lib/shopify-snapshot-reader");
  const context = {
    module: fixtureModule, exports: fixtureModule.exports, __dirname: path.dirname(filename), __filename: filename,
    require(name) { if (name === "./lib/retailer-offer-sync/classifier") return legacyClassifier;
      return name === "./lib/shopify-snapshot-reader" ? { ...reader,
      async readShopifySnapshot(options) {
        reads++;
        const source = structuredClone(variants);
        if (secondDrift && reads === 2) source[0].price = "32.00";
        return { captured_at: options.capturedAt, products, fixtureVariants: source, semantic_source_fingerprint: canonicalHash(source), source_diagnostic: { pagination_completed: true, final_http_status: 200 } };
      }, projectShopifyVariants(snapshot) { return structuredClone(snapshot.fixtureVariants); },
    } : localRequire(name); },
    process: { ...process, env: { ...process.env, RETAILER_REFRESH_PROFILE: "simply-supplements" } },
    URL, Date, Buffer, console, setTimeout, clearTimeout, AbortController,
  };
  vm.runInNewContext(`${automation}
module.exports.fixtureValidationRequest=validationRequest;
if(typeof confirmedPriceExecutionScope==='function')Object.assign(module.exports,{fixtureObservationFingerprint:priceObservationFingerprint,fixtureConfirmedPriceScope:confirmedPriceExecutionScope});
// Test-only DB reader and SQL validator doubles. The actual dry-run driver,
// classifier, confirmation, partition, plans and seals remain in use.
module.exports.fixtureDryRun=async(state,outDir,env)=>{
  readState=async()=>state; loadEnvironment=()=>{};
  git=(...args)=>args[0]==='branch'?'main':args[0]==='status'?'':env.GITHUB_SHA;
  const requests=[];
  validate=async(run)=>run.artifacts.map(artifact=>{
    const request=validationRequest(run,artifact); requests.push(request);
    return {request,result:{valid:true,status:'DRY_RUN_VALIDATED',row_count:artifact.rows.length},identity:{mock:true}};
  });
  write=(name,value)=>fs.writeFileSync(path.join(outDir,name),JSON.stringify(value));
  const completed=await runWithDiagnostic(['--target=production','--mode=dry-run','--isolate-unsafe=true'],{outDir,env});
  return {...completed,mocked_sql_requests:requests};
};`, context, { filename });
  return { engine: fixtureModule.exports, state: { records, counts: { offers: 120, mappings: 120 } }, reads: () => reads };
}

test("synthetic 109 price / 8 unchanged / 3 identity-held scope survives confirmed aggregate quarantine", async () => {
  const fixture = priceContractFixture(), diagnostic = { source: {}, guard_results: [] };
  const run = await fixture.engine.buildRun("production", fixture.state, diagnostic, null, true);
  assert.equal(fixture.reads(), 2);
  assert.equal(run.automaticPriceConfirmation.first_mapped_fingerprint, run.automaticPriceConfirmation.second_mapped_fingerprint);
  assert.equal(run.automaticPriceConfirmation.confirmed_offer_ids.length, 109);
  assert.equal(run.classification.rows.length, 8);
  assert.ok(run.classification.rows.every(r => r.action === "VERIFY_NO_CHANGE"));
  assert.equal(run.classification.quarantined_rows.filter(r => r.reason === "MASS_PRICE").length, 109);
  assert.equal(run.classification.quarantined_rows.filter(r => r.reason === "CANONICAL_IDENTITY_CONFLICT").length, 3);
  assert.equal(run.artifacts.flatMap(a => a.rows).length, 8);
  assert.ok(run.artifacts.flatMap(a => a.rows).every(r => !r.changed_fields.price));
  for (const artifact of run.artifacts) {
    const request = fixture.engine.fixtureValidationRequest(run, artifact);
    assert.equal(request.retailer_price_confirmation, undefined);
    assert.equal(request.package_fingerprint, canonicalHash({ ...request, package_fingerprint: null }));
    assert.equal(artifact.artifact_fingerprint, require("./lib/retailer-offer-sync/artifacts").fingerprint(Object.fromEntries(Object.entries(artifact).filter(([k]) => k !== "artifact_fingerprint"))));
  }
  assert.equal(diagnostic.price_confirmation_scope.confirmed_observation_offer_ids.length, 109);
  assert.equal(diagnostic.price_confirmation_scope.executable_price_offer_ids.length, 0);
  assert.equal(diagnostic.price_confirmation_scope.exclusions.length, 109);
  assert.equal(diagnostic.price_confirmation_scope.quarantined_offer_ids.length, 112);
  assert.equal(JSON.stringify(diagnostic.price_confirmation_scope).includes("https://"), false);
  assert.equal(Object.hasOwn(diagnostic.price_confirmation_scope, "source"), false);
  const review = run.classification.quarantined_rows.map(fixture.engine.reviewReportRow);
  assert.equal(review.length, 112);
  assert.equal(review.filter(r => r.reason === "MASS_PRICE").length, 109);
  assert.ok(run.classification.guard_evidence.guards.filter(g => ["MASS_PRICE", "MASS_CHANGE"].includes(g.guard)).every(g => g.result === "BLOCK"));
  // Reprocessing a held wave keeps every review and never releases its price.
  const next = await fixture.engine.buildIdempotencyRun("production", fixture.state);
  assert.equal(next.classification.quarantined_rows.length, 112);
  assert.ok(next.artifacts.flatMap(a => a.rows).every(r => r.action === "VERIFY_NO_CHANGE"));
});

function priceScopeInputs(engine, run) {
  const all = [...run.classification.rows, ...run.classification.quarantined_rows];
  const executableIds = new Set(run.artifacts.flatMap(a => a.rows).map(r => r.offer_id));
  return {
    proof: structuredClone(run.automaticPriceConfirmation),
    observations: run.automaticPriceConfirmation.confirmed_offer_ids.map(id => ({ offer_id: id, fingerprint: engine.fixtureObservationFingerprint(all.find(r => r.offer_id === id)) })),
    classification: structuredClone(run.classification), rows: structuredClone(run.classification.rows.filter(r => executableIds.has(r.offer_id))), fingerprint: run.snapshot.semantic_source_fingerprint,
  };
}

function checkPriceScope(engine, input, diagnostic = null) {
  return engine.fixtureConfirmedPriceScope(input.proof, input.observations, input.classification, input.rows, input.fingerprint, diagnostic);
}

const publication = compile("scripts/shared-retailer-automation-review-source.js", {
  "./lib/automation-review-publication-profiles": compile("scripts/lib/automation-review-publication-profiles.js", {
    "./retailer-offer-sync/classifier": legacyClassifier,
  }),
});
const publicationProfile = publication.profileFor("simply-supplements");
const fileHash = file => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

async function publicationFixture(t, options) {
  const fixture = priceContractFixture(options);
  const tmp = path.join(ROOT, "tmp"); fs.mkdirSync(tmp, { recursive: true });
  const directory = fs.mkdtempSync(path.join(tmp, "simply-publication-offline-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "900000001", GITHUB_RUN_ATTEMPT: "1",
    GITHUB_SHA: "7".repeat(40), RETAILER_REFRESH_PHASE: "preflight", GITHUB_OUTPUT: path.join(directory, "github-output"), DURABLE_SEALED_ARTIFACTS_ENFORCEMENT: "ON" };
  const completed = JSON.parse(JSON.stringify(await fixture.engine.fixtureDryRun(fixture.state, directory, env)));
  const snapshot = { retailer_id: "7", retailer_name: config.retailer_name, row_count: 120, rows: fixture.state.records.map(r => ({
    mapping_id: r.mapping.id, retailer_id: "7", mapping_product_id: r.mapping.product_id, mapping_variant_id: r.mapping.product_variant_id,
    external_product_id: r.mapping.external_product_id, external_variant_id: r.mapping.external_variant_id, external_sku: r.mapping.external_sku,
    external_url: r.mapping.external_url, offer_id: r.offer.id, offer_product_id: r.offer.product_id, offer_variant_id: r.offer.product_variant_id,
    price: r.offer.price, shipping_cost: r.offer.shipping_cost, total_price: r.offer.total_price, in_stock: r.offer.in_stock,
    url: r.offer.url, last_checked_at: r.offer.last_checked_at,
  })) };
  const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: "simply-supplements", snapshot };
  baseline.evidence_hash = baselineHash(baseline);
  fs.writeFileSync(path.join(directory, publicationProfile.captureFiles.baseline), JSON.stringify(baseline));
  const current = { offers: fixture.state.records.map(r => r.offer), mappings: fixture.state.records.map(r => r.mapping),
    products: fixture.state.records.map(r => r.product), variants: fixture.state.records.map(r => r.variant), activeRows: [],
    catalogueCounts: { products: 120, product_variants: 120, retailer_products: 120, offers: 120, price_history: 0 } };
  const bind = () => {
    const bound = publication.bindSource(directory, env, "simply-supplements");
    const options = { profile: "simply-supplements", sourceArtifactDir: directory, sourceRunId: env.GITHUB_RUN_ID,
      sourceArtifactId: "900000002", sourceCommitSha: env.GITHUB_SHA, sourceArtifactDigest: "c".repeat(64),
      sourceContractSha256: bound.contract_sha256, output: path.join(directory, "reconciliation.json") };
    const source = publication.verifySourceContract(options, new Date(completed.diagnostic.timestamp));
    const rows = publication.buildManifestRows(source, current, options);
    return { source, rows, options, output: publication.buildOutput(source, current, rows, options, env) };
  };
  return { ...fixture, ...completed, directory, env, current, bind };
}

test("actual PR588 109/8/3 pipeline binds a sealed manual-only publication without releasing prices", async t => {
  const f = await publicationFixture(t);
  assert.equal(f.result.executable_plan_count, 8);
  assert.equal(f.result.review_row_count, 112);
  assert.equal(f.diagnostic.validator_result, "PASS"); // Mock SQL, not production validation.
  assert.ok(f.mocked_sql_requests.every(r => !r.retailer_price_confirmation));
  const { rows, output } = f.bind();
  assert.equal(rows.length, 112);
  assert.equal(output.operations.CREATE, 112);
  assert.equal(output.production_writes, 0);
  for (const row of rows) {
    assert.equal(row.review_status, "PENDING");
    assert.equal(row.proposed_state.catalogue_action, "KEEP_UNCHANGED");
    assert.equal(row.proposed_state.automatic_action, false);
    assert.equal(row.proposed_state.price, undefined);
    assert.equal(row.source_price, null);
    assert.ok(["MANUAL_REVIEW", "MANUAL_REVIEW_IDENTITY"].includes(row.operation_type));
  }
  const observed = rows.find(r => r.source_evidence.reason === "MASS_PRICE");
  assert.equal(observed.source_evidence.source_record_check.observed_offer.price, "31.00");
  assert.equal(observed.before_state.price, "30.00");
  assert.ok(output.request.operations.every(op => !op.execution_binding));
  const { guardDependentMutation, createSealedArtifactsService } = require("./lib/sealed-artifacts");
  const { createInMemorySealedArtifactAdapters } = require("./lib/sealed-artifacts/testing");
  for (const fault of [{ failWrite: true }, { failRegistryInsert: true }, {}]) {
    let mockPublications = 0;
    const adapters = createInMemorySealedArtifactAdapters(fault);
    const seal = () => guardDependentMutation({ artifact: output, exactBytes: Buffer.from(JSON.stringify(output)), serviceFactory: () => createSealedArtifactsService(adapters), mutation: () => { mockPublications++; } });
    if (Object.keys(fault).length) { await assert.rejects(seal(), /injected/); assert.equal(mockPublications, 0); }
    else { await seal(); await seal(); assert.equal(adapters.controls.objectCount(), 1); assert.equal(adapters.controls.registryCount(), 1); }
  }
});

test("manual publication accepts only the justified complete ordinary partitions", async t => {
  for (const [name, options, executable, reasons] of [
    ["source-missing only", { changed: 0, identityHeld: 0, missingIndices: [0, 1, 2] }, 117, { SOURCE_VARIANT_MISSING: 3 }],
    ["full price-wave quarantine", { changed: 109, identityHeld: 0 }, 11, { MASS_PRICE: 109 }],
    ["partial price quarantine", { changed: 24, identityHeld: 0 }, 96, { MASS_PRICE: 24 }],
    ["partial price quarantine retains eligible stock", { priceIndices: Array.from({ length: 24 }, (_, i) => i + 4), identityHeld: 0, newOos: 1 }, 96, { MASS_PRICE: 24 }],
    ["missing plus price plus canonical", { missingIndices: [115] }, 7, { MASS_PRICE: 109, SOURCE_VARIANT_MISSING: 1, CANONICAL_IDENTITY_CONFLICT: 3 }],
    ["no reviews", { changed: 0, identityHeld: 0 }, 120, {}],
    ["ordinary commercial row still executable", { changed: 1, identityHeld: 1, missingIndices: [118] }, 118, { SOURCE_VARIANT_MISSING: 1, CANONICAL_IDENTITY_CONFLICT: 1 }],
    ["ordinary stock row still executable", { changed: 0, identityHeld: 1, missingIndices: [118], newOos: 1 }, 118, { SOURCE_VARIANT_MISSING: 1, CANONICAL_IDENTITY_CONFLICT: 1 }],
    ["stock-return MASS_CHANGE without a price proof", { changed: 0, identityHeld: 0, returnedStock: 31 }, 89, { MASS_CHANGE: 31 }],
    ["MASS_CHANGE price and stock observations", { changed: 1, identityHeld: 0, returnedStock: 31 }, 89, { MASS_CHANGE: 31 }],
  ]) await t.test(name, async t => {
    const f = await publicationFixture(t, options), { source, rows, output } = f.bind();
    assert.equal(source.contract.executable_plan_count, executable);
    assert.deepEqual(rows.reduce((counts, row) => { const reason = row.source_evidence.reason; counts[reason] = (counts[reason] || 0) + 1; return counts; }, {}), reasons);
    assert.equal(rows.length + executable, 120);
    assert.equal(output.expected.catalogue_writes, 0);
    assert.ok(rows.every(row => row.proposed_state.catalogue_action === "KEEP_UNCHANGED" && row.source_price === null));
    const held = new Set(rows.map(row => row.offer_id));
    assert.ok(f.mocked_sql_requests.flatMap(request => request.artifact.rows).every(row => !held.has(row.offer_id)));
    assert.equal(f.diagnostic.business_writes_completed, 0);
    assert.equal(f.diagnostic.control_writes_completed, 0);
    if (name.startsWith("stock-return")) assert.equal(f.diagnostic.price_confirmation_scope, undefined);
    if (name.startsWith("ordinary commercial")) assert.equal(f.result.classification.UPDATE_PRICE, 1);
  });
});

test("all-review zero-executable scope remains blocked by the existing SQL validation policy", async t => {
  const f = await publicationFixture(t, { changed: 120, identityHeld: 0 });
  assert.equal(f.result.executable_plan_count, 0);
  assert.equal(f.result.review_row_count, 120);
  assert.equal(f.mocked_sql_requests.length, 0);
  assert.equal(f.diagnostic.validator_result, "NOT_RUN");
  assert.throws(() => publication.buildSourceContract(f.directory, f.env, "simply-supplements"), /complete healthy SQL-validated source/);
});

test("manual partition rejects forged aggregate, source, identity, price and catalogue evidence", async t => {
  const f = await publicationFixture(t, { missingIndices: [115] });
  const mutations = {
    sourceFingerprint: (r, d) => { d.source.fingerprint = "f".repeat(64); },
    invalidSourceFingerprint: (r, d) => { r.source.fingerprint = d.source.fingerprint = "not-a-hash"; },
    manifest: r => { r.approved_manifest_sha256 = "f".repeat(64); },
    missingId: r => { r.execution_offer_ids.pop(); },
    duplicateId: r => { r.review_rows[1] = structuredClone(r.review_rows[0]); },
    overlappingId: r => { r.execution_offer_ids[0] = r.review_rows[0].offer_id; },
    unknownId: r => { r.execution_offer_ids[0] = "999999999"; },
    unsupportedStock: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").reason = "MASS_OOS"; },
    unsupportedSource: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").reason = "SHIPPING_POLICY_DRIFT"; },
    wrongMapping: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").retailer_product_id = "999999"; },
    wrongSourceIdentity: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").external_variant_id = "999999"; },
    wrongBefore: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").old_price = "29.00"; },
    wrongPriceFlag: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").changed_fields.price = false; },
    wrongStock: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").new_stock = false; },
    wrongAction: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").action = "UPDATE_STOCK"; },
    urlChange: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").changed_fields.url = true; },
    shippingChange: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").proposed_offer = { price: "31.00", shipping_cost: "1.99", total_price: "32.99", in_stock: true, url: f.current.offers[0].url }; },
    proposedUrlChange: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").proposed_offer = { price: "31.00", shipping_cost: "0.00", total_price: "31.00", in_stock: true, url: "https://example.invalid/" }; },
    inventedSourceRecord: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").source_record_evidence = { observed_offer: { price: "1.00" } }; },
    missingAggregate: (r, d) => { delete d.aggregate_confirmation; },
    wrongAggregateCapture: (r, d) => { d.aggregate_confirmation.second_mapped_fingerprint = "f".repeat(64); },
    invalidAggregateSource: (r, d) => { d.aggregate_confirmation.second_source_fingerprint = null; },
    staleAggregate: (r, d) => { d.aggregate_confirmation.second_captured_at = "2020-01-01T00:00:00Z"; },
    staleObservation: r => { r.review_rows.find(row => row.reason === "MASS_PRICE").source_captured_at = "2020-01-01T00:00:00Z"; },
    missingPriceScope: (r, d) => { delete d.price_confirmation_scope; },
    missingObservation: (r, d) => { d.price_confirmation_scope.confirmed_observation_offer_ids.pop(); },
    duplicateObservation: (r, d) => { d.price_confirmation_scope.confirmed_observation_offer_ids.push(d.price_confirmation_scope.confirmed_observation_offer_ids[0]); },
    releasedQuarantine: (r, d) => { d.price_confirmation_scope.executable_price_offer_ids.push(d.price_confirmation_scope.quarantined_offer_ids[0]); },
    absentQuarantine: (r, d) => { d.price_confirmation_scope.quarantined_offer_ids.pop(); },
    missingExclusion: (r, d) => { d.price_confirmation_scope.exclusions.pop(); },
    wrongExclusionReason: (r, d) => { d.price_confirmation_scope.exclusions[0].reason = "MASS_OOS"; },
    invalidObservationHash: (r, d) => { d.price_confirmation_scope.exclusions[0].evidence_fingerprint = "not-a-hash"; },
    forgedGuard: (r, d) => { d.classifier_summary.scope.guards.find(g => g.guard === "MASS_PRICE").result = "PASS"; },
    changedThreshold: (r, d) => { d.classifier_summary.scope.guards.find(g => g.guard === "MASS_PRICE").threshold = 0; },
    wrongGuardScope: (r, d) => { d.classifier_summary.scope.scope_name = "OTHER_SCOPE"; },
    forgedDiagnosticGuard: (r, d) => { d.guard_results.find(g => g.guard === "MASS_PRICE").result = "PASS"; },
    missingIdentityEvidence: r => { delete r.review_rows.find(row => row.reason === "CANONICAL_IDENTITY_CONFLICT").source_record_evidence.canonical_identity; },
    wrongCanonicalIdentity: r => { r.review_rows.find(row => row.reason === "CANONICAL_IDENTITY_CONFLICT").source_record_evidence.canonical_identity.variant_id = "999999"; },
    identityPriceProposal: r => { r.review_rows.find(row => row.reason === "CANONICAL_IDENTITY_CONFLICT").new_price = "31.00"; },
    inflatedAbsence: r => { r.discovery.missing_variants++; },
    missingSourceProposal: r => { r.review_rows.find(row => row.reason === "SOURCE_VARIANT_MISSING").new_stock = false; },
  };
  for (const [name, mutate] of Object.entries(mutations)) await t.test(name, () => {
    const report = structuredClone(f.result), diagnostic = structuredClone(f.diagnostic);
    mutate(report, diagnostic);
    fs.writeFileSync(path.join(f.directory, publicationProfile.captureFiles.report), JSON.stringify(report));
    fs.writeFileSync(path.join(f.directory, publicationProfile.captureFiles.diagnostic), JSON.stringify(diagnostic));
    assert.throws(() => publication.loadAndValidateSource(f.directory, "simply-supplements"));
  });
});

test("v3 sealed artifacts reject the old v2 authority, expiry and changed observed prices", async t => {
  const f = await publicationFixture(t), { source, options } = f.bind();
  const file = path.join(f.directory, "automation-review-source-contract.json");
  const contract = structuredClone(source.contract);
  contract.review_scope_fingerprint = canonicalHash({ contract: "simply-supplements-automation-review-source-v2", retailer_id: "7", source_fingerprint: source.sourceFingerprint, changed_rows: source.changedRows });
  contract.contract_fingerprint = canonicalHash(Object.fromEntries(Object.entries(contract).filter(([key]) => key !== "contract_fingerprint")));
  const bytes = fs.readFileSync(file);
  fs.writeFileSync(file, JSON.stringify(contract));
  assert.throws(() => publication.verifySourceContract({ ...options, sourceContractSha256: fileHash(file) }, new Date(f.diagnostic.timestamp)), /review scope fingerprint mismatch/);
  fs.writeFileSync(file, bytes);
  assert.throws(() => publication.verifySourceContract(options, new Date(Date.parse(source.contract.expires_at) + 1)), /expiry/);
  const reportFile = path.join(f.directory, publicationProfile.sealedFiles.report), report = JSON.parse(fs.readFileSync(reportFile));
  report.review_rows.find(row => row.reason === "MASS_PRICE").new_price = "32.00";
  fs.writeFileSync(reportFile, JSON.stringify(report));
  assert.throws(() => publication.verifySourceContract(options, new Date(f.diagnostic.timestamp)), /hash mismatch/);
});

test("manual reviews reuse idempotency and protected shared reconciliation without owning other review kinds", async t => {
  const f = await publicationFixture(t), { source, rows, options, output } = f.bind();
  const build = (activeRows, incoming = rows, baseline = f.current) => publication.buildOutput(source, { ...baseline, activeRows }, incoming, options, f.env);
  assert.equal(build([]).request_summary.idempotency_key, output.request_summary.idempotency_key);
  const active = rows.map((row, i) => ({ ...row, id: String(910000001 + i) }));
  assert.equal(build(active).operations.CREATE, 0);
  assert.equal(build(active).operations.REFRESH, 112);
  const laterSource = { ...source, contract: { ...source.contract, created_at: new Date(Date.parse(source.contract.created_at) + 1000).toISOString() } };
  assert.deepEqual(publication.buildManifestRows(laterSource, f.current, options).map(row => row.source_row_fingerprint), rows.map(row => row.source_row_fingerprint));
  const approved = { ...active[0], review_status: "APPROVED", decision_actor: "synthetic-owner", decision_at: source.contract.created_at };
  const preserved = build([approved], [rows[0]]);
  assert.equal(preserved.request.operations.length, 0);
  assert.equal(approved.decision_actor, "synthetic-owner");
  const replaced = structuredClone(rows[0]); replaced.source_row_fingerprint = "d".repeat(64);
  assert.throws(() => build([approved], [replaced]), /Approved decision requires controlled reconciliation/);
  assert.throws(() => build([active[0], { ...active[0], id: "920000001" }]), /duplicate active problem/);

  const missing = rows[0];
  const legacy = { ...missing, id: "920000002", reason_codes: "SOURCE_MISSING", review_kind: "SOURCE_FAILURE", operation_type: "SOURCE_MISSING", source_row_fingerprint: "e".repeat(64), source_evidence: { reason: "SOURCE_VARIANT_MISSING" } };
  const reconciled = build([legacy, active[0]], [missing]);
  assert.equal(reconciled.operations.REFRESH, 1);
  assert.equal(reconciled.operations.SUPERSEDE, 1);
  assert.equal(reconciled.expected.final_active_review_count, 1);
  const unrelated = { ...active[0], review_kind: "COMMERCIAL_CHANGE", operation_type: "UPDATE_STOCK", reason_codes: "STOCK_CHANGE", source_evidence: { reason: "MASS_OOS" } };
  assert.equal(publicationProfile.matchesActiveReview(unrelated), false);
  assert.throws(() => build([unrelated]), /conflicting active review is outside this lifecycle/);
  const otherOffer = { ...unrelated, offer_id: f.result.execution_offer_ids[0] };
  assert.equal(build([otherOffer]).operations.RESOLVE_BY_SOURCE, 0);
  assert.throws(() => publicationProfile.reviewCard(rows[0].before_state, { action: "UPDATE_STOCK", old_stock: true, new_stock: false, new_price: "30.00" }), /does not authorize/);

  const fresh = await publicationFixture(t, { changed: 0, identityHeld: 0 }), boundFresh = fresh.bind();
  const resolved = publication.buildOutput(boundFresh.source, { ...fresh.current, activeRows: active }, boundFresh.rows, boundFresh.options, fresh.env);
  assert.equal(resolved.operations.RESOLVE_BY_SOURCE, 112);
  for (const [field, value] of [["price", "29.00"], ["shipping_cost", "1.00"], ["total_price", "31.00"], ["in_stock", false], ["url", "https://example.invalid/"]]) {
    const baseline = structuredClone(f.current); baseline.offers[0][field] = value;
    assert.throws(() => publication.buildManifestRows(source, baseline, options), /commercial state drift/);
  }
});

test("published manual reviews cannot acquire worker or coordinator execution authority", async t => {
  const f = await publicationFixture(t), { rows } = f.bind();
  const { REVIEW_EXECUTION_ADAPTERS } = require("./lib/automation-review-adapter-registry");
  const { capabilityFor, coordinateReviewExecution } = require("./lib/automation-review-execution-coordinator");
  for (const row of rows) {
    assert.equal(capabilityFor(row.retailer_id, row.operation_type), null);
    assert.ok(REVIEW_EXECUTION_ADAPTERS.every(adapter => !adapter.operationSet.has(row.operation_type)));
  }
  let adapterCalls = 0;
  const adapter = { authorize: () => { adapterCalls++; return true; } };
  for (const operation of ["MANUAL_REVIEW", "MANUAL_REVIEW_IDENTITY"]) {
    const row = rows.find(row => row.operation_type === operation);
    await assert.rejects(coordinateReviewExecution({ reviewItem: row, actor: "synthetic-owner", adapter }), /REVIEW_NOT_APPROVED/);
    await assert.rejects(coordinateReviewExecution({ reviewItem: { ...row, review_status: "APPROVED", decision_actor: "synthetic-owner" }, actor: "synthetic-owner", adapter }), /RETAILER_OPERATION_UNSUPPORTED/);
  }
  assert.equal(adapterCalls, 0);
  // Existing executable operations remain governed by their existing adapters.
  assert.ok(REVIEW_EXECUTION_ADAPTERS.some(adapter => adapter.operationSet.has("UPDATE_STOCK")));
});

test("partial MASS_OOS isolation preserves the confirmed observation and exact executable child proof", async () => {
  const f = priceContractFixture({ identityHeld: 0, priceIndices: [0, 4], hardPrice: true, newOos: 4 });
  const d = { source: {}, guard_results: [] }, run = await f.engine.buildRun("production", f.state, d, null, true);
  assert.equal(f.reads(), 2);
  assert.deepEqual(Array.from(run.automaticPriceConfirmation.confirmed_offer_ids), ["900001", "900005"]);
  assert.equal(run.classification.quarantined_rows.length, 4);
  assert.ok(run.classification.quarantined_rows.every(r => r.reason === "MASS_OOS"));
  assert.deepEqual(Array.from(d.price_confirmation_scope.executable_price_offer_ids), ["900005"]);
  assert.equal(d.price_confirmation_scope.exclusions[0].offer_id, "900001");
  for (const artifact of run.artifacts) {
    const request = f.engine.fixtureValidationRequest(run, artifact), prices = artifact.rows.filter(r => r.changed_fields.price).map(r => r.offer_id);
    assert.deepEqual(Array.from(request.retailer_price_confirmation?.confirmed_offer_ids || []), prices);
    if (prices.length) assert.equal(request.retailer_price_confirmation.proof_fingerprint, canonicalHash({ ...request.retailer_price_confirmation, proof_fingerprint: null }));
    assert.ok(artifact.rows.every(r => !["900001", "900002", "900003", "900004"].includes(r.offer_id)));
  }
});

test("ordinary confirmed execution keeps unchanged rows unprivileged and becomes idempotent after its exact planned values", async () => {
  const f = priceContractFixture({ changed: 1, identityHeld: 0, hardPrice: true }), run = await f.engine.buildRun("production", f.state, null, null, true);
  assert.equal(run.classification.quarantined_rows.length, 0);
  assert.equal(run.artifacts.flatMap(a => a.rows).length, 120);
  assert.deepEqual(Array.from(run.automaticPriceConfirmation.confirmed_offer_ids), ["900001"]);
  for (const a of run.artifacts) {
    const request = f.engine.fixtureValidationRequest(run, a);
    assert.ok((request.retailer_price_confirmation?.confirmed_offer_ids || []).every(id => a.rows.some(r => r.offer_id === id && r.changed_fields.price)));
    for (const r of a.rows) Object.assign(f.state.records.find(record => record.offer.id === r.offer_id).offer, r.atomic_plan.offer.values);
  }
  const next = await f.engine.buildIdempotencyRun("production", f.state);
  assert.equal(next.automaticPriceConfirmation, null);
  assert.ok(next.artifacts.flatMap(a => a.rows).every(r => r.action === "VERIFY_NO_CHANGE"));
});

test("confirmed IDs cannot disappear through selection or become VERIFY_NO_CHANGE", async () => {
  const f = priceContractFixture({ changed: 1, identityHeld: 0, hardPrice: true }), run = await f.engine.buildRun("production", f.state, null, null, true);
  const missing = priceScopeInputs(f.engine, run); missing.rows = missing.rows.filter(r => r.offer_id !== "900001");
  assert.throws(() => checkPriceScope(f.engine, missing), /disappeared without quarantine/);
  const unchanged = priceScopeInputs(f.engine, run); unchanged.rows.find(r => r.offer_id === "900001").changed_fields.price = false;
  assert.throws(() => checkPriceScope(f.engine, unchanged), /unrelated executable action/);
  // An owner scope restriction cannot implicitly authorize or discard a price.
  const restricted = f.engine.selectApprovedScopeSegment(run.artifacts.flatMap(a => a.rows), run.classification, { scope_segments: { synthetic: ["900002"] } }, "synthetic");
  assert.equal(restricted.length, 1); const scoped = priceScopeInputs(f.engine, run); scoped.rows = structuredClone(restricted);
  assert.throws(() => checkPriceScope(f.engine, scoped), /disappeared without quarantine/);
});

test("additional price changes, missing observations and changed evidence stay fail closed", async () => {
  const f = priceContractFixture({ changed: 1, identityHeld: 0, hardPrice: true }), run = await f.engine.buildRun("production", f.state, null, null, true);
  const extra = priceScopeInputs(f.engine, run); extra.rows.find(r => r.offer_id === "900002").changed_fields.price = true;
  assert.throws(() => checkPriceScope(f.engine, extra), /unconfirmed executable price/);
  const absent = priceScopeInputs(f.engine, run); absent.proof = null;
  assert.throws(() => checkPriceScope(f.engine, absent), /missing price confirmation/);
  const erased = priceScopeInputs(f.engine, run); erased.observations = [];
  assert.throws(() => checkPriceScope(f.engine, erased), /observation evidence drift/);
  for (const field of ["first_source_fingerprint", "second_mapped_fingerprint", "second_source_fingerprint"]) {
    const corrupt = priceScopeInputs(f.engine, run); corrupt.proof[field] = "invalid";
    assert.throws(() => checkPriceScope(f.engine, corrupt), /source binding drift/);
  }
  const moved = priceScopeInputs(f.engine, run); moved.rows.find(r => r.offer_id === "900001").source.price = "81.00";
  assert.throws(() => checkPriceScope(f.engine, moved), /observation changed after capture/);
});

test("quarantine exclusions need the actual blocked aggregate predicate and unchanged observation binding", async () => {
  const f = priceContractFixture(), run = await f.engine.buildRun("production", f.state, null, null, true);
  const unsupported = priceScopeInputs(f.engine, run); unsupported.classification.quarantined_rows[3].reason = "UNKNOWN_HOLD";
  assert.throws(() => checkPriceScope(f.engine, unsupported), /lacks guard evidence/);
  const noGuard = priceScopeInputs(f.engine, run); noGuard.classification.guard_evidence.guards.find(g => g.guard === "MASS_PRICE").result = "PASS";
  assert.throws(() => checkPriceScope(f.engine, noGuard), /lacks guard evidence/);
  const rebound = priceScopeInputs(f.engine, run); rebound.classification.quarantined_rows[3].source.price = "999.00";
  assert.throws(() => checkPriceScope(f.engine, rebound), /observation changed after capture/);
  const release = priceScopeInputs(f.engine, run); release.rows.push(structuredClone(run.classification.quarantined_rows[3]));
  assert.throws(() => checkPriceScope(f.engine, release), /quarantined confirmed price cannot execute/);
  const fakeOos = priceScopeInputs(f.engine, run); fakeOos.classification.quarantined_rows[3].reason = "MASS_OOS";
  fakeOos.classification.guard_evidence.guards.find(g => g.guard === "MASS_OOS").result = "BLOCK";
  const diagnostic = {};
  assert.throws(() => checkPriceScope(f.engine, fakeOos, diagnostic), e => e.code === "PRICE_CONFIRMATION_SCOPE_DRIFT" && e.stage === "EXECUTION_SCOPE");
  assert.equal(diagnostic.price_confirmation_scope.confirmed_observation_offer_ids.length, 109);
  assert.equal(diagnostic.price_confirmation_scope.executable_price_offer_ids.length, 0);
});

test("a bound stock identity hold remains excluded and cannot be converted into price authorization", async () => {
  const f = priceContractFixture({ changed: 1, identityHeld: 0, hardPrice: true }), run = await f.engine.buildRun("production", f.state, null, null, true);
  const input = priceScopeInputs(f.engine, run), held = input.rows.find(r => r.offer_id === "900001");
  input.rows = input.rows.filter(r => r !== held); held.reason = "OWNER_HOLD"; held.action = "BLOCK_IDENTITY_DRIFT";
  held.changed_fields = { price: false, stock: false, url: false, blocked: true };
  held.identity_evidence = { status: "OWNER_HOLD", source_fingerprint: input.fingerprint, owner_hold: { offer_id: held.offer_id } };
  input.classification.quarantined_rows.push(held);
  assert.equal(checkPriceScope(f.engine, input).length, 0);
  held.identity_evidence.owner_hold.offer_id = "900002";
  assert.throws(() => checkPriceScope(f.engine, input), /lacks guard evidence/);
});

test("changed independent capture blocks the actual pipeline before price scope reconciliation", async () => {
  const f = priceContractFixture({ secondDrift: true });
  await assert.rejects(f.engine.buildRun("production", f.state, null, null, true), /mapped offers changed between confirmation captures/);
  assert.equal(f.reads(), 2);
});

test("Simply automation is bound to the approved 120-row identity authority", () => {
  const authority = loadApprovedManifest();
  assert.equal(authority.sha256, config.manifest_sha256);
  assert.equal(authority.manifest.artifact_fingerprint, config.authority_artifact_fingerprint);
  assert.equal(config.approved_mapping_count, 120);
  assert.match(config.approved_scope_fingerprint, /^[0-9a-f]{64}$/);
});

test("Simply schedule isolates unsafe rows", () => {
  assert.match(workflow, /--isolate-unsafe=true/g);
  assert.match(automation, /approved_mapping_count:config\.approved_mapping_count,.*executable_plan_count:executablePlanCount,executed_plan_count:0,review_row_count:reviewRows\.length,blocked_row_count:0/);
  assert.match(automation, /missing_variants_review_only:missingReviewOnly,missing_variants_marked_unavailable:run\.discovery\.missing_variants\.length-missingReviewOnly/);
  assert.match(automation, /executed_plan_count:appliedRows/);
});

test("Simply scheduled publication reuses the sealed source and manual review-only is not released", () => {
  const parsed = require("js-yaml").load(workflow);
  const refresh = parsed.jobs["simply-supplements-offer-refresh"];
  assert.equal(parsed.on.schedule[0].cron, "7 5 * * *");
  assert.equal(parsed.on.workflow_dispatch.inputs.operation.default, "dry-run");
  assert.deepEqual(parsed.on.workflow_dispatch.inputs.operation.options, ["dry-run", "apply"]);
  const bind = refresh.steps.findIndex(step => step.id === "review_source");
  const baseline = refresh.steps.findIndex(step => step.name === "Capture Simply Supplements DB baseline read-only");
  const apply = refresh.steps.findIndex(step => step.name === "Apply approved Simply Supplements offer refresh");
  assert.ok(baseline < bind && bind < apply);
  assert.doesNotMatch(refresh.steps[baseline].if, /review-only/);
  assert.doesNotMatch(refresh.steps[apply].if, /review-only/);
  assert.equal(refresh.steps.find(step => step.id === "source_artifact")["continue-on-error"], undefined);
  const publisher = parsed.jobs["refresh-review-queue"];
  assert.deepEqual(publisher.needs, ["simply-supplements-offer-refresh"]);
  assert.match(publisher.if, /artifact_digest != ''/);
  assert.match(publisher.if, /source_contract_sha256 != ''/);
  assert.match(publisher.if, /review_scope_fingerprint != ''/);
  const action = publisher.steps.find(step => step.uses === "./.github/actions/publish-automation-review-queue");
  assert.equal(action.with.profile, "simply-supplements");
  assert.equal(action.with["durable-sealed-artifacts-enforcement"], "${{ vars.DURABLE_SEALED_ARTIFACTS_ENFORCEMENT }}");
  const monitor = require("../config/automation-reliability-watchdog.json").retailers.find(row => row.id === 7);
  assert.ok(publisher.steps.some(step => step.name === monitor.review_publication.step_name && step.run.includes("sha256sum --check --strict")));
});

test("Simply build start does not inherit the Fit House stable OOS exception", () => {
  const engine = require("./simply-supplements-offer-refresh");
  assert.equal(config.approved_stable_oos_baseline, undefined);
  assert.equal(engine.approvedStableOosBaseline(), null);
  const diagnostic = { guard_results: [] };
  assert.equal(engine.applyApprovedStableOosBaselineGuard({ records: [] }, diagnostic), null);
  assert.deepEqual(diagnostic.guard_results, []);
  try {
    config.approved_stable_oos_baseline = { count: 103 };
    assert.throws(() => engine.approvedStableOosBaseline(), /must not define the Fit House stable OOS baseline/);
  } finally {
    delete config.approved_stable_oos_baseline;
  }
});

test("Simply workflow isolates manual dry-run, PR and feature branches and requires every source binding", () => {
  const parsed = require("js-yaml").load(workflow), refresh = parsed.jobs["simply-supplements-offer-refresh"], publisher = parsed.jobs["refresh-review-queue"];
  const evaluate = (expression, github, inputs, outputs) => Function("github", "inputs", "needs", "success", "always", `return (${expression.replace(/^\$\{\{\s*|\s*\}\}$/g, "").replaceAll("needs.simply-supplements-offer-refresh", "needs.refresh")});`)(github, inputs, { refresh: { outputs } }, () => true, () => true);
  const outputs = { artifact_id: "1", artifact_digest: "a".repeat(64), source_contract_sha256: "b".repeat(64), review_scope_fingerprint: "c".repeat(64), publication_mode: "AUTOMATIC" };
  for (const [event_name, ref, operation, expectedRefresh, expectedApply, expectedPublish] of [
    ["schedule", "refs/heads/main", "", true, true, true],
    ["workflow_dispatch", "refs/heads/main", "apply", true, true, false],
    ["workflow_dispatch", "refs/heads/main", "review-only", true, false, false],
    ["workflow_dispatch", "refs/heads/main", "dry-run", true, false, false],
    ["workflow_dispatch", "refs/heads/feature", "apply", false, false, false],
    ["pull_request", "refs/heads/main", "apply", false, false, false],
    ["push", "refs/heads/main", "apply", false, false, false],
  ]) {
    const github = { event_name, ref }, inputs = { operation, validation_context: "schedule" };
    assert.equal(evaluate(refresh.if, github, inputs, outputs), expectedRefresh);
    const apply = refresh.steps.find(step => step.name === "Apply approved Simply Supplements offer refresh");
    assert.equal(expectedRefresh && evaluate(apply.if, github, inputs, outputs), expectedApply);
    assert.equal(evaluate(publisher.if, github, inputs, outputs), expectedPublish);
  }
  for (const field of Object.keys(outputs)) {
    assert.equal(evaluate(publisher.if, { event_name: "schedule", ref: "refs/heads/main" }, {}, { ...outputs, [field]: "" }), false);
  }
  assert.equal(require("./shared-retailer-automation-review-source").profileFor("simply-supplements").publicationMode, "AUTOMATIC");
  const publicationStep = publisher.steps.find(step => step.uses === "./.github/actions/publish-automation-review-queue");
  const monitoredStep = require("../config/automation-reliability-watchdog.json").retailers.find(row => row.id === 7).review_publication.step_name;
  assert.notEqual(publicationStep.name, monitoredStep);
  const receipt = publisher.steps.find(step => step.name === monitoredStep);
  assert.match(receipt.run, /REFRESH_RESULT.*success/);
  assert.match(receipt.run, /APPLIED|ALREADY_APPLIED/);
  assert.match(receipt.env.PUBLICATION_STATUS, /steps.publication.outputs.publication-status/);
  const action = fs.readFileSync(path.join(ROOT, ".github/actions/publish-automation-review-queue/action.yml"), "utf8");
  assert.match(action, /steps\.reconciliation\.outputs\.publication_mode == 'AUTOMATIC'/);
});

test("Simply shipping follows the existing £20 threshold", () => {
  const rows = projectSourceVariants({ products: [{ id: 1, handle: "p", variants: [
    { id: 2, price: "19.99", available: true },
    { id: 3, price: "20.00", available: true },
  ] }] });
  assert.equal(rows[0].shipping_cost, "1.99");
  assert.equal(rows[1].shipping_cost, "0.00");
});

test("Simply missing mapped variants stay unchanged in review while safe rows remain executable", () => {
  const missing = { offer_id: "1", retailer_product_id: "2", external_product_id: "3", external_variant_id: "4", external_sku: null, price: "10.00", shipping_cost: "1.99", total_price: "11.99", in_stock: true, url: "https://www.awin1.com/pclick.php?p=1", external_url: "https://www.simplysupplements.co.uk/products/missing?variant=4" };
  assert.throws(() => reconcileMissingMappedVariants([missing], [], config.discovery_policy), /safety limit exceeded/);
  const isolated = reconcileMissingMappedVariants([missing], [], config.discovery_policy, { isolateUnsafe: true });
  assert.deepEqual(isolated.missingVariantIds, ["4"]);
  assert.equal(isolated.sourceVariants.length, 0);
  assert.equal(isolated.newUnavailableCount, 0);
  const classification = classifyExistingOffers({
    targets: [missing], sourceVariants: isolated.sourceVariants,
    policy: { ...config.guardrails, required_matched_offers: 1, store_url: config.store_url },
    sourceCapturedAt: "2026-08-30T00:00:00.000Z", now: new Date("2026-08-30T00:00:01.000Z"),
    sourceProductCount: 269, previousSourceProductCount: 276, guardScope: { name: "SIMPLY_TEST" }, quarantineUnsafeRows: true,
  });
  assert.equal(classification.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.equal(classification.rows.length, 0);
  assert.deepEqual(classification.quarantined_rows.map((row) => [row.offer_id, row.reason]), [["1", "SOURCE_VARIANT_MISSING"]]);
  assert.equal(classification.quarantined_rows[0].source, null);
});

test("Simply holds a confirmed aggregate price wave while unchanged and stock-only rows remain executable", () => {
  const unchanged = { offer_id: "1", action: "VERIFY_NO_CHANGE", changed_fields: { price: false } };
  const price = { offer_id: "2", action: "UPDATE_PRICE", changed_fields: { price: true } };
  const combined = { offer_id: "3", action: "UPDATE_PRICE_AND_STOCK", changed_fields: { price: true, stock: true } };
  const stock = { offer_id: "4", action: "UPDATE_STOCK", changed_fields: { price: false, stock: true } };
  const isolated = isolateAggregatePriceChanges({ state: "BLOCKED", reason: "MASS_PRICE", rows: [unchanged, price, combined, stock], quarantined_rows: [{ offer_id: "5", reason: "SOURCE_VARIANT_MISSING" }] });
  assert.equal(isolated.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.equal(isolated.reason, null);
  assert.deepEqual(isolated.rows.map((row) => row.offer_id), ["1", "4"]);
  assert.deepEqual(isolated.quarantined_rows.map((row) => [row.offer_id, row.reason]), [["5", "SOURCE_VARIANT_MISSING"], ["2", "MASS_PRICE"], ["3", "MASS_PRICE"]]);
});

test("aggregate confirmation covers every price row, not only hard price anomalies", () => {
  assert.match(automation, /config\.retailer_id===7\?\(classification\.rows\|\|\[\]\)\.filter\(row=>Boolean\(row\.changed_fields\?\.price\)\)/);
  assert.match(automation, /confirmed_offer_ids:confirmedPriceOfferIds/);
  assert.doesNotMatch(automation, /confirmed_offer_ids:hardPriceOfferIds/);
  const migration = fs.readFileSync(path.join(ROOT, "supabase/migrations/20260919220000_allow_simply_confirmed_aggregate_price_wave.sql"), "utf8");
  assert.match(migration, /v_kind='retailer-two-capture-price-confirmation-v2' and p_retailer_id='7'/);
  assert.match(migration, /where \(value#>>'\{changed_fields,price\}'\)::boolean/);
  assert.doesNotMatch(migration, /(?:insert into|delete from|update) public\.(?:products|product_variants|retailer_products|offers|price_history)/i);
  const guardMigration = fs.readFileSync(path.join(ROOT, "supabase/migrations/20260919223000_apply_simply_confirmed_aggregate_guard.sql"), "utf8");
  assert.match(guardMigration, /v_changed-v_price_changed/);
  assert.match(guardMigration, /app\.simply_aggregate_price_confirmation/);
  assert.doesNotMatch(guardMigration, /(?:insert into|delete from|update) public\.(?:products|product_variants|retailer_products|offers|price_history)/i);
});

test("scheduled workflow reuses protected roles and contains no Awin credential", () => {
  assert.match(workflow, /cron: "7 5 \* \* \*"/);
  assert.match(workflow, /permissions:\s*\n\s*contents: read/);
  assert.match(workflow, /JONS_SYNC_VALIDATOR_DATABASE_URL/);
  assert.match(workflow, /simply-supplements-offer-refresh\.js --target=production --mode=apply/);
  assert.doesNotMatch(workflow, /AWIN.*(?:SECRET|TOKEN|PASSWORD)/i);
  assert.match(automation, /config\.registration_rpc/);
  assert.doesNotMatch(automation, /set_config\('app\.safe_update'/);
  assert.equal(config.discovery_policy.catalogue_creates, false);
  assert.equal(config.source_fetch.pagination_completion, "empty-page");
  assert.match(automation, /paginationCompletion:config\.source_fetch\.pagination_completion\|\|"short-page"/);
  const baselineIndex = workflow.indexOf("Capture Simply Supplements DB baseline read-only");
  const applyIndex = workflow.indexOf("Apply approved Simply Supplements offer refresh");
  const postflightIndex = workflow.indexOf("Verify Simply Supplements DB postflight read-only");
  assert.ok(baselineIndex > -1 && applyIndex > baselineIndex && postflightIndex > applyIndex);
  for (const name of ["Capture Simply Supplements DB baseline read-only", "Verify Simply Supplements DB postflight read-only"]) {
    const step = workflow.slice(workflow.indexOf(name), workflow.indexOf("\n      - name:", workflow.indexOf(name) + 1));
    assert.match(step, /SIMPLY_SUPPLEMENTS_REFRESH_VALIDATOR_DATABASE_URL/);
    assert.doesNotMatch(step, /APPROVER_DATABASE_URL|EXECUTOR_DATABASE_URL|SUPABASE_SERVICE_ROLE_KEY/);
  }
});

test("Simply DB postflight proves executable freshness, review isolation and planned stock delta", () => {
  const row = (offerId, stock, checked) => ({ mapping_id: `m${offerId}`, retailer_id: "7", mapping_product_id: "10", mapping_variant_id: "11", external_product_id: "p", external_variant_id: `v${offerId}`, external_sku: null, external_gtin: null, external_options: {}, external_url: "https://www.simplysupplements.co.uk/products/p", offer_id: String(offerId), offer_product_id: "10", offer_variant_id: "11", price: "10.00", shipping_cost: "1.99", total_price: "11.99", in_stock: stock, url: "https://www.awin1.com/pclick.php?p=1", last_checked_at: checked });
  const snapshot = { row_count: 2, price_history_count: 4, rows: [row(1, true, "2026-08-29T00:00:00Z"), row(2, true, "2026-08-29T00:00:00Z")] };
  const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: "simply-supplements", snapshot };
  baseline.evidence_hash = baselineHash(baseline);
  const report = { result: "PASS_WITH_REVIEW", approved_mapping_count: 2, executable_plan_count: 1, executed_plan_count: 1, review_row_count: 1, blocked_row_count: 0, review_rows: [{ offer_id: "2" }], expected_deltas: { row_count_deltas: { price_history: 0 }, logical_field_deltas: { offer_price_updates: 0, offer_stock_updates: 1, last_checked_at_updates: 1 } } };
  const after = { row_count: 2, price_history_count: 4, rows: [row(1, false, "2026-08-30T00:00:00Z"), row(2, true, "2026-08-29T00:00:00Z")] };
  const { summariseCommittedRefresh } = require("./lib/retailer-offer-sync/sequential-execution-progress");
  const withReceipt = (report, rows) => {
    const count = rows.length;
    const expected = { ...report.expected_deltas, row_count_deltas: {
      products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0,
    } };
    const receipt = { status: "APPLIED", child_plan_id: "child-1", run_id: "run-1",
      recovery_manifest_id: "recovery-1", execution_fingerprint: "a".repeat(64), actual_migration_fingerprint: "b".repeat(64),
      business_writes: count, row_approvals_created: count, row_approvals_consumed: count, price_history_delta: 0, expected_deltas: expected };
    const child = { child_plan_id: "child-1", artifact: { retailer_id: rows[0].retailer_id, rows: rows.map(row => ({
      offer_id: row.offer_id, atomic_plan: { offer: { values: row }, retailer_product: { values: { external_url: row.external_url } } },
    })) } };
    return { ...report, expected_deltas: expected, executions: [receipt],
      transaction_scoped_verification: summariseCommittedRefresh([child], [{ result: receipt }], expected) };
  };
  const execution = withReceipt(report, [after.rows[0]]);
  const result = verifyPostflight(baseline, after, execution);
  assert.equal(result.result, "PASS");
  assert.equal(result.freshness_change_count, 1);
  assert.equal(result.stock_change_count, 1);
  const observedBaseline = { ...baseline, snapshot: { ...baseline.snapshot, business_price_history_count: 4, daily_confirmation_count: 10, price_history_count: 14 } };
  observedBaseline.evidence_hash = baselineHash(observedBaseline);
  const observedAfter = { ...after, business_price_history_count: 4, daily_confirmation_count: 11, price_history_count: 15 };
  const observed = verifyPostflight(observedBaseline, observedAfter, execution);
  assert.equal(observed.price_history_delta, 0);
  assert.equal(observed.daily_confirmation_delta, 1);
  assert.equal(observed.raw_price_history_delta, 1);
  assert.equal(verifyPostflight(baseline, {
    ...after,
    rows: [after.rows[0], { ...after.rows[1], last_checked_at: new Date(after.rows[1].last_checked_at) }],
  }, execution).result, "PASS");
  assert.throws(() => verifyPostflight(baseline, { ...after, rows: [after.rows[0], { ...after.rows[1], last_checked_at: "2026-08-30T00:00:00Z" }] }, execution), /Review offer 2 changed/);

  const rowBoundExecution = { ...execution, review_rows: undefined, rows: [{ offer_id: "1" }] };
  assert.equal(verifyPostflight(baseline, after, rowBoundExecution).freshness_change_count, 1);
  assert.throws(
    () => verifyPostflight(baseline, after, { ...rowBoundExecution, execution_offer_ids: ["1", "2"] }),
    /Execution offer scope differs from executed plan count/
  );

  const freshnessOnlyExecution = { result: "PASS", approved_mapping_count: 2, executable_plan_count: 2, executed_plan_count: 2, review_row_count: 0, blocked_row_count: 0, review_rows: [] };
  const freshnessOnlyAfter = { row_count: 2, price_history_count: 4, rows: [row(1, true, "2026-08-30T00:00:00Z"), row(2, true, "2026-08-30T00:00:00Z")] };
  assert.equal(verifyPostflight(baseline, freshnessOnlyAfter, withReceipt(freshnessOnlyExecution, freshnessOnlyAfter.rows)).freshness_change_count, 2);
});

test("DB baseline evidence hash is stable across PostgreSQL Date serialization", () => {
  const baseline = {
    schema_version: 1,
    kind: "retailer-offer-refresh-db-baseline",
    result: "PASS",
    profile: "simply-supplements",
    snapshot: {
      captured_at: new Date("2026-08-30T05:55:33.210Z"),
      rows: [{ last_checked_at: new Date("2026-08-24T05:50:16.642Z") }],
    },
  };
  const beforeSerialization = baselineHash(baseline);
  const persisted = JSON.parse(JSON.stringify({
    ...baseline,
    evidence_hash: beforeSerialization,
  }));
  assert.equal(persisted.evidence_hash, baselineHash(persisted));
});

test("authority file bytes remain frozen", () => {
  const bytes = fs.readFileSync(path.join(ROOT, config.manifest_path));
  assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), config.manifest_sha256);
});

test("Simply preserves the Awin offer URL and direct Shopify mapping URL", () => {
  const result = classifyExistingOffers({
    targets: [{ offer_id: "1", retailer_product_id: "2", external_product_id: "3", external_variant_id: "4", external_sku: "C1", price: "10.00", shipping_cost: "1.99", total_price: "11.99", in_stock: true, url: "https://www.awin1.com/pclick.php?p=1", external_url: "https://www.simplysupplements.co.uk/products/example?variant=4" }],
    sourceVariants: [{ external_product_id: "3", external_variant_id: "4", external_sku: "C1", product_handle: "example", price: "10.00", shipping_cost: "1.99", total_price: "11.99", in_stock: true, url: "https://www.simplysupplements.co.uk/products/example?variant=4" }],
    policy: { ...config.guardrails, required_matched_offers: 1, store_url: config.store_url },
    sourceCapturedAt: "2026-08-03T18:00:00.000Z",
    now: new Date("2026-08-03T18:00:00.000Z"),
    sourceProductCount: 276,
    previousSourceProductCount: 276,
    guardScope: { name: "SIMPLY_URL_TEST", retailer: "Simply Supplements" },
  });
  assert.equal(result.state, "DRY_RUN_READY");
  assert.equal(result.rows[0].action, "VERIFY_NO_CHANGE");
  assert.equal(result.rows[0].changed_fields.url, false);
});

test("reviewed registration directly fingerprints the complete mapping manifest", () => {
  const expiresAt = "2026-08-03T20:14:00.000Z";
  const run = {
    reviewed: {},
    reviewedContract: { reviewed_contract_hash: "a".repeat(64) },
    reviewedExpiresAt: expiresAt,
    manifest: [{ mapping_id: "1", offer_id: "2", external_product_id: "3", external_variant_id: "4", canonical_product_id: "5", canonical_variant_id: "6" }],
    manifestFingerprint: "b".repeat(64),
    artifacts: [{ artifact_fingerprint: "c".repeat(64) }],
    snapshot: { semantic_source_fingerprint: "d".repeat(64) },
    capturedAt: "2026-08-03T20:00:00.000Z",
    head: "e".repeat(40),
    spec: { environment: "PRODUCTION", ref: "aftboxmrdgyhizicfsfu", identity: "supplementscout-production:aftboxmrdgyhizicfsfu" },
  };
  const request = registrationRequest(run);
  const reviewedManifest = [{ mapping_id: "1", offer_id: "2", external_product_id: "3", external_variant_id: "4" }];
  const expectedManifestFingerprint = canonicalHash(reviewedManifest);
  assert.deepEqual(request.manifest, reviewedManifest);
  assert.equal(request.manifest_fingerprint, expectedManifestFingerprint);
  assert.notEqual(request.manifest_fingerprint, run.manifestFingerprint);
  assert.equal(request.parent_plan_fingerprint, canonicalHash({
    schema_version: 1,
    kind: "retailer-existing-offer-sync-parent",
    parent_plan_id: request.parent_plan_id,
    target_environment: run.spec.environment,
    target_project_ref: run.spec.ref,
    target_database_identity: run.spec.identity,
    retailer_id: String(config.retailer_id),
    source_country: "GB",
    source_snapshot_fingerprint: run.snapshot.semantic_source_fingerprint,
    source_captured_at: run.capturedAt,
    manifest_fingerprint: expectedManifestFingerprint,
    child_plan_ids: request.children.map((row) => row.child_plan_id),
    child_fingerprints: request.children.map((row) => row.artifact.artifact_fingerprint),
    code_commit: run.head,
    expires_at: expiresAt,
    workflow: request.workflow,
  }));
});
