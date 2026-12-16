const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { ROOT, compile, classifierFixture, priceWaveFixture } = require("./test-fixtures/confirmed-price-policy");
const config = require("../config/retailer-confirmed-price-policy.json");
const { migrationBinding } = require("./lib/environment-migrations");

function preHollandBarrettRegistrationBinding(environment) {
  const { versions } = migrationBinding(environment);
  const registration = config.retailers["16"].registration_price_proof_migration;
  return { versions: versions.filter(version => version !== registration) };
}

test("the mixed price child approval cannot outlive its confirmed capture or sealed validation", async t => {
  const { assertConfirmedPriceRegistrationWindow, confirmedPriceApprovalExpiry } = require("./lib/retailer-offer-sync/sequential-execution-progress");
  const now = Date.now();
  const iso = value => new Date(value).toISOString();
  const artifact = { rows: [{ offer_id: "1" }], artifact_fingerprint: "a".repeat(64),
    source_snapshot_fingerprint: "b".repeat(64), source_captured_at: iso(now - 14 * 60_000) };
  const proof = { kind: "retailer-two-capture-price-confirmation-v3", confirmed_offer_ids: ["1"],
    policy_fingerprint: "c".repeat(64), first_source_fingerprint: artifact.source_snapshot_fingerprint,
    second_source_fingerprint: "d".repeat(64), second_captured_at: iso(now - 13 * 60_000) };
  const run = { target: "production", spec: { environment: "PRODUCTION", ref: "fixture", identity: "fixture" },
    binding: { versions: [], fingerprint: "e".repeat(64) }, automaticPriceConfirmation: proof };
  const validation = { request: { artifact_fingerprint: artifact.artifact_fingerprint, validation_expires_at: iso(now + 9 * 60_000),
    retailer_price_confirmation: proof }, result: { valid: true } };
  const registration = { expires_at: iso(now + 10 * 60_000), parent_plan_fingerprint: "f".repeat(64), workflow: { run_id: "1" },
    children: [{ child_plan_id: "fixture-child", artifact }] };
  const cutoff = iso(now + 60_000);
  assert.equal(confirmedPriceApprovalExpiry(run, artifact, validation, registration.expires_at, now), cutoff);
  const earlier = { ...validation, request: { ...validation.request, validation_expires_at: iso(now + 25_000) } };
  assert.equal(confirmedPriceApprovalExpiry(run, artifact, earlier, registration.expires_at, now), earlier.request.validation_expires_at);
  assert.equal(confirmedPriceApprovalExpiry(run, { ...artifact, rows: [{ offer_id: "2" }] }, null, registration.expires_at, now), registration.expires_at);
  assert.throws(() => confirmedPriceApprovalExpiry(run, artifact, validation, registration.expires_at, now + 60_000), /evidence expired/);
  assert.throws(() => assertConfirmedPriceRegistrationWindow(run, registration, []), /lost its sealed validation/);
  const wrongPlan = { ...validation, request: { ...validation.request, artifact_fingerprint: "9".repeat(64) } };
  assert.throws(() => assertConfirmedPriceRegistrationWindow(run, registration, [wrongPlan]), /lost its sealed validation/);
  const seasonal = { ...run, automaticPriceConfirmation: { ...proof, seasonal_price_evidence: [{ offer_id: "1", regular_history_id: "2" }] } };
  assert.throws(() => assertConfirmedPriceRegistrationWindow(seasonal, registration, [validation]), /lost its sealed validation/);
  const sealedSeasonal = { ...validation, request: { ...validation.request, retailer_price_confirmation: seasonal.automaticPriceConfirmation } };
  assert.equal(confirmedPriceApprovalExpiry(seasonal, artifact, sealedSeasonal, registration.expires_at, now), cutoff);
  const expiredArtifact = { ...artifact, source_captured_at: iso(now - 16 * 60_000) };
  const expired = { ...registration, children: [{ ...registration.children[0], artifact: expiredArtifact }] };
  assert.throws(() => assertConfirmedPriceRegistrationWindow(run, expired, [validation]), /evidence expired/);

  for (const adapter of ["fit-house", "jons", "whey-okay"]) {
    await t.test(adapter, async () => {
      const engine = compile(`scripts/${adapter}-offer-refresh.js`, {
        pg: { Client: class { constructor() { throw new Error("Database access is forbidden"); } } },
      }, null, `
        module.exports.fixtureApprovalRequests = [];
        module.exports.fixtureApproveAndExecute = approveAndExecute;
        roleCall = async (_target, kind, _readOnly, callback) => {
          if (kind === "approver") {
            return { result: await callback({ async query(_sql, [request]) {
              module.exports.fixtureApprovalRequests.push(request);
              return { rows: [{ result: { status: "APPROVED", approval_id: "fixture-approval" } }] };
            } }) };
          }
          const result = { status: "APPLIED", row_approvals_created: 1 };
          return { result: { ...result, rows: [{ result }] } };
        };
      `);
      assert.equal((await engine.fixtureApproveAndExecute(run, registration, [validation])).length, 1);
      assert.equal(engine.fixtureApprovalRequests[0].expires_at, cutoff);
      await assert.rejects(engine.fixtureApproveAndExecute(run, expired, [validation]));
      assert.equal(engine.fixtureApprovalRequests.length, 1);
    });
  }
});

test("approved activation grants only the prepared adapters bounded price authority", () => {
  assert.equal(config.enabled, true);
  assert.deepEqual(config.enabled_retailer_ids, Object.entries(config.retailers).filter(([, row]) => row.adapter === "mixed-batch").map(([id]) => id));
  assert.equal(classifierFixture(false).classifier.confirmedPricePolicyFor({ id: 15, slug: "gladiator-nutrition" }), null);
  const { classifier } = classifierFixture();
  for (const id of [1, 11, 12, 13]) assert.equal(classifier.confirmedPricePolicyFor({ id, slug: config.retailers[id]?.slug }), null);
  const sixPack = { id: 11, slug: config.retailers["11"].slug };
  assert.equal(classifier.confirmedPricePolicyFor(sixPack, "production", "atomic-offer").policy_fingerprint,
    classifier.confirmedPricePolicyFor({ id: 15, slug: "gladiator-nutrition" }).policy_fingerprint);
  assert.equal(classifier.confirmedPricePolicyFor(sixPack, "staging", "atomic-offer"), null);
  assert.equal(classifier.confirmedPricePolicyFor({ id: 15, slug: "gladiator-nutrition" }, "staging"), null);
  assert.throws(() => classifier.confirmedPricePolicyFor({ id: 15, slug: "wrong" }), /POLICY_INVALID/);
  assert.equal(config.rules.maximum_relative_change_basis_points, 5000);
  assert.equal(config.rules.maximum_absolute_change_pence, 2000);
});

test("Gladiator seasonal registration requires its production ledger entry", () => {
  const { classifier } = classifierFixture();
  const profile = { id: 15, slug: "gladiator-nutrition" };
  const binding = migrationBinding("PRODUCTION");
  const migration = config.retailers["15"].seasonal_price_migration;
  assert.equal(migration, "20261215043000_enable_gladiator_seasonal_price_evidence");
  const without = binding.versions.filter(version => version !== migration);
  assert.equal(classifier.confirmedSeasonalPricesAllowed(profile, "production", without), false);
  assert.equal(classifier.confirmedSeasonalPricesAllowed(profile, "production", [...without, migration]), true);
  assert.equal(classifier.confirmedSeasonalPricesAllowed(profile, "staging", [...without, migration]), false);
  assert.equal(classifier.confirmedPriceRegistrationAllowed(profile, [...without, migration]), false);
});

test("PPLabs ordinary price proof activates with its SQL ledger entry and preserves the native price ceiling", () => {
  const profile = { id: 17, slug: "precision-performance-labs" };
  const preMigration = compile("scripts/lib/retailer-offer-sync/classifier.js", {
    "../environment-migrations": {
      migrationBinding: () => ({ versions: [] }),
    },
  });
  assert.equal(preMigration.confirmedPricePolicyFor(profile), null);
  const { classifier } = classifierFixture();
  const policy = classifier.confirmedPricePolicyFor(profile);
  assert.deepEqual(policy.registration_price_limits, {
    maximum_relative_change_basis_points: 2500, maximum_absolute_change_pence: 2000,
  });
  const current = { external_product_id: "p", external_variant_id: "v", price: "20.00", shipping_cost: "2.49", in_stock: true };
  const rows = ["24.99", "25.00"].map((price, index) => ({
    offer_id: String(index + 1), action: "UPDATE_PRICE", target: current,
    source: { ...current, price }, changed_fields: { price: true, stock: false, url: false },
  }));
  assert.deepEqual(classifier.ordinaryPriceOnlyOfferIds({ rows }, policy), ["1"]);
  assert.throws(() => classifier.confirmedPricePolicyFor({ ...profile, slug: "wrong" }), /POLICY_INVALID/);
  assert.equal(classifier.confirmedPricePolicyFor(profile, "staging"), null);
});

test("seasonal qualification measures a half-price discount and its double-price return against the same regular price", () => {
  const { qualifySeasonalPricePair } = require("./lib/retailer-offer-sync/classifier");
  const identity = "a".repeat(64);
  const target = {
    offer_id: "122", external_product_id: "p", external_variant_id: "v",
    source_identity_sha256: identity, price: "30.00", shipping_cost: "3.49", in_stock: true,
  };
  const onSale = {
    external_product_id: "p", external_variant_id: "v", identity_sha256: identity, currency: "GBP",
    price: "15.00", regular_price: "30.00", sale_price: "15.00", shipping_cost: "3.49",
  };
  const regular = { ...onSale, price: "30.00", sale_price: null };
  assert.equal(qualifySeasonalPricePair(target, onSale, { ...onSale }).kind, "discount");
  const discounted = { ...target, price: "15.00" };
  const returned = qualifySeasonalPricePair(discounted, regular, { ...regular });
  assert.equal(returned.kind, "return-to-regular");
  assert.equal(returned.regular_pence, 3000);
  assert.equal(returned.discount_pence, 1500);
  assert.equal(qualifySeasonalPricePair({ ...target, price: "14.99" }, regular, regular), null);
  assert.equal(qualifySeasonalPricePair(discounted, regular, { ...regular, regular_price: "31.00" }), null);
  for (const override of [
    { currency: "USD" }, { shipping_cost: "0.00" }, { external_variant_id: "wrong" },
    { identity_sha256: "b".repeat(64) }, { regular_price: "NaN" },
  ]) {
    const wrong = { ...regular, ...override };
    assert.equal(qualifySeasonalPricePair(discounted, wrong, wrong), null);
  }
  assert.equal(qualifySeasonalPricePair({ ...discounted, in_stock: false }, regular, regular), null);
});

test("shared refresh seals only the seasonal rows with matching native quotes and durable anchors", async () => {
  for (const profile of ["gladiator-nutrition","jons-supplements","whey-okay"]) {
    const nativeWhey = profile === "whey-okay";
    for (const [before, after, kind, fault] of [
      ["15.00","30.00","return-to-regular",null],
      ["30.00","15.00","discount",null],
      ["15.00","30.00","return-to-regular","quote drift"],
      ["15.00","30.00","return-to-regular","missing anchor"],
    ]) {
      const identity = "a".repeat(64);
      const fixture = priceWaveFixture({
        profile, ordinary: 1, proposed: after,
        secondDrift: nativeWhey && fault === "quote drift" ? "promotion" : false,
        mutate(records, rows) {
          const offer = records[0].offer;
          offer.price = before;
          offer.total_price = (Number(before)+Number(offer.shipping_cost)).toFixed(2);
          if (nativeWhey) rows[0].price_terms = { regular_price: "30.00", sale_price: "15.00" };
        },
        seasonal(readCount, rows) {
          return rows.map(({ target, source }) => ({
            external_product_id:target.external_product_id,external_variant_id:target.external_variant_id,
            price:source.price,shipping_cost:source.shipping_cost,currency:"GBP",identity_sha256:identity,
            regular_price:fault==="quote drift" && readCount===2 ? "31.00" : "30.00",
            sale_price:kind==="discount" ? after : null,
          }));
        },
      });
      fixture.engine.fixtureRoleCall(async (target, role, readOnly, callback) => {
        assert.equal(target,"production");
        assert.equal(role,"validator");
        assert.equal(readOnly,true);
        return { result:await callback({ async query(_, [scope]) {
          const [witness] = JSON.parse(scope);
          assert.equal(witness.offer_id,"900001");
          assert.equal(witness.kind,kind);
          return { rows:fault==="missing anchor" ? [] : [{
            offer_id:witness.offer_id,identity_series_id:"3",current_history_id:"4",
            current_history_status:"proven",regular_history_id:kind==="discount" ? "4" : "2",
            regular_checked_at:"2026-12-01T00:00:00Z",
          }] };
        } }) };
      });
      const diagnostic = fixture.engine.diagnosticTemplate(["--target=production","--mode=dry-run","--isolate-unsafe=true"]);
      const build = nativeWhey
        ? fixture.engine.buildRun("production",fixture.state,diagnostic,{isolateUnsafe:true})
        : fixture.engine.buildRun("production",fixture.state,diagnostic,null,true);
      if (nativeWhey && fault === "quote drift") {
        await assert.rejects(build,{ code:"SOURCE_SCOPE_DRIFT" });
        assert.equal(fixture.reads(),2);
        continue;
      }
      const run = await build;
      const batches = run.artifacts.map(artifact => ({ request:fixture.engine.fixtureValidationRequest(run,artifact) }));
      const approved = batches.filter(entry => entry.request.retailer_price_confirmation?.seasonal_price_evidence?.length);
      const registration = fixture.engine.registrationRequest(run,batches);
      assert.equal(approved.length,fault ? 0 : 1,fault ?? kind);
      assert.equal(registration.children.filter(child=>child.retailer_price_confirmation).length,fault ? 0 : 1);
      const selected = run.artifacts.flatMap(artifact=>artifact.rows).some(row=>row.offer_id==="900001");
      assert.equal(selected,!fault,fault ?? kind);
      if (!fault) {
        assert.equal(fixture.reads(),2);
        assert.equal(approved[0].request.retailer_price_confirmation.seasonal_price_evidence[0].kind,kind);
        assert.deepEqual(approved[0].request.retailer_price_confirmation.confirmed_offer_ids,["900001"]);
      }
    }
  }
});

test("legacy captured-wave shape remains held with the new policy disabled", async () => {
  const fixture = priceWaveFixture({ enabled: false, mixed: 36, stockOnly: 8 });
  const run = await fixture.engine.buildRun("production", fixture.state, null, null, true);
  assert.equal(fixture.reads(), 2);
  assert.equal(run.classification.rows.length, 179);
  assert.equal(run.classification.quarantined_rows.length, 424);
  assert.equal(run.automaticPriceConfirmation, null);
});

test("active Simply price wave releases109 prices and keeps three canonical conflicts held", async () => {
  const fixture = priceWaveFixture({ profile: "simply-supplements", ordinary: 109, identityHeld: 3 });
  const run = await fixture.engine.buildRun("production", fixture.state, null, null, true);
  assert.equal(fixture.reads(), 2);
  assert.equal(run.automaticPriceConfirmation.kind, "retailer-two-capture-price-confirmation-v3");
  assert.equal(run.automaticPriceConfirmation.confirmed_offer_ids.length, 109);
  assert.equal(run.classification.rows.length, 117);
  assert.equal(run.classification.quarantined_rows.length, 3);
  assert(run.classification.quarantined_rows.every(row => row.reason === "CANONICAL_IDENTITY_CONFLICT"));
});

test("confirmed price wave releases only its price-only rows and preserves every mixed/stock hold", async () => {
  const fixture = priceWaveFixture({ mixed: 36, stockOnly: 8 });
  const diagnostic = { source: {}, guard_results: [] };
  const run = await fixture.engine.buildRun("production", fixture.state, diagnostic, null, true);
  assert.equal(fixture.reads(), 2);
  assert.equal(run.automaticPriceConfirmation.kind, "retailer-two-capture-price-confirmation-v3");
  assert.equal(run.automaticPriceConfirmation.confirmed_offer_ids.length, 380);
  assert.equal(run.classification.rows.length, 559);
  assert.equal(run.classification.quarantined_rows.length, 44);
  const plans = run.artifacts.flatMap(artifact => artifact.rows);
  assert.equal(plans.filter(row => row.action === "UPDATE_PRICE").length, 380);
  assert.equal(plans.filter(row => row.action === "VERIFY_NO_CHANGE").length, 179);
  assert(plans.every(row => !row.changed_fields.stock));
  assert(run.classification.guard_evidence.guards.filter(row => ["MASS_PRICE", "MASS_CHANGE"].includes(row.guard)).every(row => row.result === "BLOCK"));
  assert.equal(diagnostic.price_confirmation_scope.kind, run.automaticPriceConfirmation.kind);
});

test("price-only changes above the old 25% limit require matching captures and stay below 50% and GBP20", async () => {
  const fixture = priceWaveFixture({ ordinary: 380, proposed: "44.99" });
  const run = await fixture.engine.buildRun("production", fixture.state, null, null, true);
  assert.equal(fixture.reads(), 2);
  assert.equal(run.classification.quarantined_rows.length, 0);
  assert.equal(run.automaticPriceConfirmation.confirmed_offer_ids.length, 380);
  assert.equal(run.artifacts.flatMap(artifact => artifact.rows).length, 603);
});

for (const [name, options] of [
  ["price drift", { secondDrift: true }], ["source failure", { sourceFailure: true }],
]) test(`second capture ${name} fails before a plan can execute`, async () => {
  const fixture = priceWaveFixture(options);
  await assert.rejects(fixture.engine.buildRun("production", fixture.state, null, null, true), /changed between confirmation captures|TEST_SOURCE_UNAVAILABLE/);
  assert.equal(fixture.reads(), 2);
});

test("delivery is part of both confirmation fingerprints even when the legacy profile does not require source identity", () => {
  const fixture = priceWaveFixture();
  const before = fixture.engine.mappedOfferSourceFingerprint(fixture.state.records, fixture.variants);
  const changed = structuredClone(fixture.variants); changed[0].shipping_cost = "9.99";
  assert.notEqual(fixture.engine.mappedOfferSourceFingerprint(fixture.state.records, changed), before);
});

test("proportional stock confirmation binds explicit native availability and exact missing membership", () => {
  const engine = compile("scripts/fit-house-offer-refresh.js", {},
    { ...process.env, RETAILER_REFRESH_PROFILE: "precision-performance-labs" },
    "\nmodule.exports.projectSourceVariants=projectSourceVariants;\n");
  const records = [{ offer: { id: "3" }, mapping: { external_product_id: "1", external_variant_id: "2" } }];
  const native = { products: [{ id: "1", variants: [{ id: "2", price: "30.00", available: false }] }] };
  const observed = engine.projectSourceVariants(native);
  assert.equal(observed[0].in_stock, false);
  const expected = engine.mappedOfferSourceFingerprint(records, observed);
  delete native.products[0].variants[0].available;
  const unknown = engine.projectSourceVariants(native);
  assert.equal(unknown[0].in_stock, null);
  assert.notEqual(engine.mappedOfferSourceFingerprint(records, unknown), expected);
  assert.notEqual(engine.mappedOfferSourceFingerprint(records, []), expected);
});

test("validation counts the exact 25 percent boundary in pence, as PostgreSQL does", async () => {
  // Captured H&B offer 4645 changed GBP6.40 -> GBP8.00. Binary pound
  // subtraction produced 0.24999999999999994 and disagreed with SQL numeric.
  const fixture = priceWaveFixture({ ordinary: 1, proposed: "8.00", mutate(records) {
    records[0].offer.price = "6.40";
    records[0].offer.total_price = "6.40";
  } });
  const run = await fixture.engine.buildRun("production", fixture.state, null, null, true);
  const artifact = run.artifacts.find(item => item.rows.some(row => row.offer_id === "900001"));
  const request = fixture.engine.fixtureValidationRequest(run, artifact);
  assert.equal(request.guardrails.price_anomaly_count, 1);
  assert.equal(request.guardrails.limits.price_anomaly_ratio, "0.25");
  assert.equal(request.retailer_price_confirmation.kind, "retailer-two-capture-price-confirmation-v3");
  assert.deepEqual(request.retailer_price_confirmation.confirmed_offer_ids, ["900001"]);
});

test("shared dry-run reports every mixed price and stock transition for publication", async t => {
  const directory = fs.mkdtempSync(path.join(ROOT, "tmp", "mixed-stock-report-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const fixture = priceWaveFixture({ ordinary: 0, mutate(records, variants) {
    for (let i = 0; i < 13; i++) {
      records[i].offer.in_stock = false;
      if (i < 12) variants[i].price = "33.00";
    }
  } });
  await fixture.engine.fixtureDryRun(fixture.state, directory, {
    GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
    GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "900000002",
    GITHUB_RUN_ATTEMPT: "1", GITHUB_SHA: "7".repeat(40), RETAILER_REFRESH_PHASE: "preflight",
  });
  const result = JSON.parse(fs.readFileSync(path.join(directory, "production-dry-run.json"), "utf8"));
  assert.equal(result.classification.UPDATE_PRICE_AND_STOCK, 12);
  assert.equal(result.classification.UPDATE_STOCK, 1);
  assert.deepEqual(result.stock_change_offer_ids, Array.from({ length: 13 }, (_, i) => String(900001 + i)));
  assert.equal(result.expected_deltas.logical_field_deltas.offer_stock_updates, 13);
  assert.equal(result.executed_plan_count, 0);
});

test("Whey feed delivery drift invalidates confirmation while preserving its reviewed catalogue shipping authority", async () => {
  const fixture = priceWaveFixture({ profile: "whey-okay", secondDrift: "shipping" });
  await assert.rejects(fixture.engine.buildRun("production", fixture.state, null, { isolateUnsafe: true }), /changed between confirmation captures/);
  assert.equal(fixture.reads(), 2);
});

test("strict boundaries reject 50%, GBP20, zero, malformed prices and changed stock or delivery", () => {
  const { classifier } = classifierFixture(), policy = classifier.confirmedPricePolicyFor({ id: 15, slug: "gladiator-nutrition" });
  const row = (before, after) => ({ offer_id: "1", action: "UPDATE_PRICE", changed_fields: { price: true, stock: false, url: false },
    target: { external_product_id: "1", external_variant_id: "2", price: before, shipping_cost: "0.00", in_stock: true },
    source: { external_product_id: "1", external_variant_id: "2", price: after, shipping_cost: "0.00", in_stock: true } });
  for (const [before, after, accepted] of [["30.00", "44.99", true], ["30.00", "45.00", false], ["30.00", "15.00", false], ["149.00", "129.00", false], ["149.00", "129.01", true], ["30.00", "0.00", false], ["0.00", "10.00", false], ["30.00", "NaN", false], ["30.00", "1,99", false]]) {
    assert.equal(classifier.ordinaryPriceOnlyOfferIds({ rows: [row(before, after)] }, policy).length, accepted ? 1 : 0, `${before} -> ${after}`);
  }
  const stock = row("30.00", "33.00"); stock.source.in_stock = false;
  const shipping = row("30.00", "33.00"); shipping.source.shipping_cost = "3.99";
  const identity = row("30.00", "33.00"); identity.source.external_variant_id = "other";
  for (const unsafe of [stock, shipping, identity]) assert.deepEqual(classifier.ordinaryPriceOnlyOfferIds({ rows: [unsafe] }, policy), []);
  assert.deepEqual(classifier.ordinaryPriceOnlyOfferIds({ rows: [row("30.00", "33.00")] }, { ...policy, maximum_relative_change_basis_points: 9000 }), []);
});

test("approved production activation preserves staging, unsupported adapters and branch Preview isolation", () => {
  const bindings = require("./lib/environment-migrations");
  assert.equal(bindings.migrationBinding("PRODUCTION").versions.length, require("./supabase-migration-selector").CONTRACTS.PRODUCTION.ledgerCount);
  assert.equal(config.enabled, true);
  assert(config.enabled_retailer_ids.every(id => config.retailers[id].adapter === "mixed-batch"));
  assert(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8").includes('"feat/confirmed-price-policy-20261205": false'));
});

test("production price-policy closeout matches the actual one-migration receipt without changing staging", () => {
  const receipt = require("../docs/retailer-automation/evidence/CONFIRMED-PRICE-PRODUCTION-275-CLOSEOUT-2026-12-05.json");
  const { CONTRACTS, sha256File } = require("./supabase-migration-selector");
  const { migrationBinding } = require("./lib/environment-migrations");
  assert.equal(receipt.pre_state.ledger_count, 274);
  assert.equal(receipt.post_state.ledger_count, 275);
  assert.equal(receipt.consumed_pending.count, 1);
  assert.deepEqual(receipt.consumed_pending.ordered_filenames, ["20261205120000_add_common_confirmed_price_policy.sql"]);
  assert.equal(sha256File(path.join(ROOT, "supabase/migrations", receipt.consumed_pending.ordered_filenames[0])), receipt.consumed_pending.ordered_sha256[0]);
  assert.equal(CONTRACTS.PRODUCTION.ledgerFingerprint, migrationBinding("PRODUCTION").fingerprint);
  assert(!CONTRACTS.PRODUCTION.pending.some(row=>receipt.consumed_pending.ordered_filenames.includes(row.filename)),"the historical price-policy migration remains applied");
  assert.equal(require("./lib/retailer-snapshot/staging-execution-contract").migrationLedgerFingerprint(migrationBinding("PRODUCTION").versions.slice(0, receipt.post_state.ledger_count), "PRODUCTION"), receipt.post_state.ledger_fingerprint, "the historical applied prefix is preserved exactly");
  const filename = receipt.consumed_pending.ordered_filenames[0];
  const staging = migrationBinding("STAGING");
  assert.equal(staging.versions.length, 121);
  assert.equal(staging.fingerprint, CONTRACTS.STAGING.ledgerFingerprint);
  assert.ok(!staging.versions.includes(filename.slice(0, -4)));
  assert.ok(!CONTRACTS.STAGING.pending.some((entry) => entry.filename === filename));
  assert.equal(CONTRACTS.STAGING.excluded[filename], receipt.consumed_pending.ordered_sha256[0]);
});

test("owner and identity holds retain their entire existing dependency group", () => {
  const { classifier } = classifierFixture();
  const policy = classifier.confirmedPricePolicyFor({ id: 15, slug: "gladiator-nutrition" });
  const row = id => ({ offer_id: id, action: "UPDATE_PRICE", changed_fields: { price: true, stock: false, url: false },
    target: { external_product_id: "10", external_variant_id: id, price: "30.00", shipping_cost: "0.00", in_stock: true },
    source: { external_product_id: "10", external_variant_id: id, price: "33.00", shipping_cost: "0.00", in_stock: true } });
  for (const reason of ["OWNER_HOLD", "CANONICAL_IDENTITY_CONFLICT", "SOURCE_IDENTITY_DRIFT", "SHIPPING_POLICY_DRIFT"]) {
    const held = { ...row("2"), reason };
    const records = ["1", "2"].map(id => ({ offer: { id }, mapping: { product_id: "10", product_variant_id: "20" } }));
    assert.deepEqual(classifier.ordinaryPriceOnlyOfferIds({ rows: [row("1")], quarantined_rows: [held] }, policy, records), [], reason);
  }
  const missingIdentity = row("1"); delete missingIdentity.target.external_variant_id; delete missingIdentity.source.external_variant_id;
  assert.deepEqual(classifier.ordinaryPriceOnlyOfferIds({ rows: [missingIdentity] }, policy), []);
});

for (const profile of ["simply-supplements", "jons-supplements", "whey-okay"]) {
  test(`${profile} uses the same bounded proof while keeping every larger price in review`, async () => {
    const fixture = priceWaveFixture({ profile, ordinary: profile === "simply-supplements" ? 90 : 380,
      mutate(_records, rows) { rows.at(-1).price = "60.00"; } });
    const diagnostic = { source: {}, guard_results: [] };
    const run = profile === "whey-okay"
      ? await fixture.engine.buildRun("production", fixture.state, diagnostic, { isolateUnsafe: true })
      : await fixture.engine.buildRun("production", fixture.state, diagnostic, null, true);
    assert.equal(fixture.reads(), 2);
    assert.equal(run.automaticPriceConfirmation.kind, "retailer-two-capture-price-confirmation-v3");
    assert.equal(run.classification.quarantined_rows.length, 1);
    assert.equal(run.classification.quarantined_rows[0].reason, "HARD_PRICE_ANOMALY");
    assert(run.artifacts.every(artifact => artifact.rows.every(row => row.action === "UPDATE_PRICE")
      || artifact.rows.every(row => row.action === "VERIFY_NO_CHANGE")));
    for (const artifact of run.artifacts) {
      const request = fixture.engine.fixtureValidationRequest(run, artifact);
      if (artifact.rows.some(row => row.action === "UPDATE_PRICE")) {
        assert.equal(request.retailer_price_confirmation.kind, "retailer-two-capture-price-confirmation-v3");
        assert.equal(request.jons_price_confirmation, undefined);
      }
    }
  });
}

for (const profile of ["gladiator-nutrition", "jons-supplements", "whey-okay"]) {
  test(`${profile} activation preserves the installed registration policy fingerprint`, async () => {
    const runs = [];
    for (const enabled of [false, true]) {
      const fixture = priceWaveFixture({ profile, enabled, ordinary: 0 });
      runs.push(profile === "whey-okay"
        ? await fixture.engine.buildRun("production", fixture.state, null, { isolateUnsafe: true })
        : await fixture.engine.buildRun("production", fixture.state, null, null, true));
    }
    assert.equal(runs[1].artifacts[0].policy_fingerprint, runs[0].artifacts[0].policy_fingerprint);
    assert.equal(runs[1].automaticPriceConfirmation, null);
    assert.equal(runs[0].automaticPriceConfirmation, null);
  });
}

test("captured price-wave replay respects native registration limits and preserves other retailers", () => {
  const captured = require("./test-fixtures/confirmed-price-policy-captured-2026-12-04.json");
  const expected = { "simply-supplements": 105, "gladiator-nutrition": 380, "holland-barrett": 42 };
  const { configuration } = classifierFixture();
  const classifier = compile("scripts/lib/retailer-offer-sync/classifier.js", {
    "../../../config/retailer-confirmed-price-policy.json": configuration,
    "../environment-migrations": { migrationBinding: preHollandBarrettRegistrationBinding },
  });
  const comparisonConfiguration = structuredClone(configuration);
  comparisonConfiguration.rules.maximum_relative_change_basis_points = 2500;
  const previous = compile("scripts/lib/retailer-offer-sync/classifier.js", {
    "../../../config/retailer-confirmed-price-policy.json": comparisonConfiguration,
    "../environment-migrations": { migrationBinding: preHollandBarrettRegistrationBinding },
  });
  let total = 0, previousTotal = 0;
  for (const retailer of captured.retailers) {
    const policy = classifier.confirmedPricePolicyFor(require(`../config/retailers/${retailer.profile}-offer-sync.json`));
    const rows = retailer.rows.map(t => ({ offer_id: t[0], retailer_product_id: t[1], reason: t[6], action: t[7],
      changed_fields: { price: t[9] != null && Number(t[8]) !== Number(t[9]), stock: t[11] != null && t[10] !== t[11], url: false },
      target: { external_product_id: t[4], external_variant_id: t[5], price: t[8], in_stock: t[10], shipping_cost: t[12] },
      source: t[9] == null ? null : { external_product_id: t[4], external_variant_id: t[5], price: t[9], in_stock: t[11], shipping_cost: t[13] },
    }));
    const records = retailer.rows.map(t => ({ offer: { id: t[0] }, mapping: { product_id: t[2], product_variant_id: t[3] } }));
    const ids = classifier.ordinaryPriceOnlyOfferIds({ rows: rows.filter(row => !row.reason), quarantined_rows: rows.filter(row => row.reason) }, policy, records);
    const previousPolicy = previous.confirmedPricePolicyFor(require(`../config/retailers/${retailer.profile}-offer-sync.json`));
    previousTotal += previous.ordinaryPriceOnlyOfferIds({ rows: rows.filter(row => !row.reason), quarantined_rows: rows.filter(row => row.reason) }, previousPolicy, records).length;
    assert.equal(ids.length, expected[retailer.profile]);
    assert(ids.every(id => {
      const row = rows.find(row => row.offer_id === id);
      return (row.action === "UPDATE_PRICE" || row.reason === "HARD_PRICE_ANOMALY")
        && !row.changed_fields.stock && Number(row.source.shipping_cost) === Number(row.target.shipping_cost);
    }));
    total += ids.length;
  }
  assert.equal(total, 527);
  assert.equal(previousTotal, 516);
  assert.equal(total - previousTotal, 11);
});

test("H&B qualification intersects the existing registration policy using exact pence in both directions", () => {
  const classifier = compile("scripts/lib/retailer-offer-sync/classifier.js", {
    "../environment-migrations": { migrationBinding: preHollandBarrettRegistrationBinding },
  });
  const hb = classifier.confirmedPricePolicyFor({ id: 16, slug: "holland-barrett" });
  const native = require("../config/retailers/holland-barrett-offer-sync.json").policy;
  assert.equal(hb.registration_price_limits.maximum_relative_change_basis_points, native.maximum_price_change_ratio * 10000);
  assert.equal(hb.registration_price_limits.maximum_absolute_change_pence, Number(native.maximum_price_change_absolute_gbp) * 100);
  assert.equal(hb.policy_fingerprint, classifier.confirmedPricePolicyFor({ id: 15, slug: "gladiator-nutrition" }).policy_fingerprint, "the SQL common proof is unchanged");
  const row = (before, after) => ({ offer_id: "1", action: "UPDATE_PRICE", changed_fields: { price: true, stock: false, url: false },
    target: { external_product_id: "1", external_variant_id: "2", price: before, shipping_cost: "3.49", in_stock: true },
    source: { external_product_id: "1", external_variant_id: "2", price: after, shipping_cost: "3.49", in_stock: true } });
  for (const [before, after, accepted] of [
    ["40.00", "49.99", true], ["40.00", "30.01", true],
    ["40.00", "50.00", false], ["40.00", "30.00", false],
    ["40.00", "50.01", false], ["40.00", "29.99", false],
    // Exactly24.99% in integer pennies requires a GBP100 base (or multiple);
    // its GBP24.99 difference must still fail the unchanged GBP20 boundary.
    ["100.00", "124.99", false], ["100.00", "75.01", false],
    ["6.40", "8.00", false], ["6.40", "7.99", true],
  ]) assert.equal(classifier.ordinaryPriceOnlyOfferIds({ rows: [row(before, after)] }, hb).length, accepted ? 1 : 0, `${before} -> ${after}`);
  const mixed = row("40.00", "44.00"); mixed.source.in_stock = false; mixed.changed_fields.stock = true;
  const shipping = row("40.00", "44.00"); shipping.source.shipping_cost = "0.00";
  const identity = row("40.00", "44.00"); identity.source.external_variant_id = "other";
  for (const held of [mixed, shipping, identity]) assert.deepEqual(classifier.ordinaryPriceOnlyOfferIds({ rows: [held] }, hb), []);
  for (const [id, entry] of Object.entries(config.retailers).filter(([, entry]) => entry.adapter === "mixed-batch")) {
    const policy = classifier.confirmedPricePolicyFor({ id, slug: entry.slug });
    assert.equal(Boolean(policy.registration_price_limits), id === "16", entry.slug);
    if (id !== "16") assert.equal(classifier.ordinaryPriceOnlyOfferIds({ rows: [row("40.00", "50.00")] }, policy).length, 1, entry.slug);
  }
  const activated = classifierFixture().classifier;
  const hbProfile = { id: 16, slug: "holland-barrett" };
  const policy = activated.confirmedPricePolicyFor(hbProfile);
  assert.equal(policy.registration_price_limits, undefined);
  assert.equal(policy.policy_fingerprint, hb.policy_fingerprint);
  const activatedVersions = migrationBinding("PRODUCTION").versions;
  assert.equal(activated.confirmedPriceRegistrationAllowed(hbProfile, activatedVersions), true);
  assert.equal(activated.confirmedPriceRegistrationAllowed(hbProfile, []), false);
  assert.equal(activated.confirmedPriceRegistrationAllowed({ ...hbProfile, slug: "wrong" }, activatedVersions), false);
  for (const [before, after, accepted] of [
    ["40.00", "50.00", true], ["40.00", "30.00", true],
    ["20.00", "29.99", true], ["20.00", "30.00", false], ["20.00", "10.00", false],
    ["100.00", "120.00", false], ["10.00", "20.00", false],
  ]) assert.equal(activated.ordinaryPriceOnlyOfferIds({ rows: [row(before, after)] }, policy).length, accepted ? 1 : 0, `${before} -> ${after}`);
  for (const held of [mixed, shipping, identity]) {
    assert.deepEqual(activated.ordinaryPriceOnlyOfferIds({ rows: [held] }, policy), []);
  }
});

test("Whey Okay excludes held stock changes from the postflight scope and expected deltas", async t => {
  const directory = fs.mkdtempSync(path.join(ROOT, "tmp", "whey-aggregate-postflight-"));
  t.after(() => {
    assert(path.resolve(directory).startsWith(path.join(ROOT, "tmp") + path.sep));
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const fixture = priceWaveFixture({ profile: "whey-okay", ordinary: 0, stockOnly: 4 });
  const env = { GITHUB_SHA: "7".repeat(40), WHEY_OKAY_REFRESH_PHASE: "preflight" };
  await fixture.engine.fixtureDryRun(fixture.state, directory, env);
  const report = JSON.parse(fs.readFileSync(path.join(directory, "production-preflight-dry-run.json"), "utf8"));
  assert.equal(report.review_rows.filter(row => row.reason === "MASS_OOS").length, 4);
  assert.equal(report.expected_deltas.logical_field_deltas.offer_stock_updates, 0);
  assert.equal(report.expected_deltas.logical_field_deltas.last_checked_at_updates, fixture.state.records.length - 4);
  assert.equal(report.execution_offer_ids.length, report.executable_plan_count);
  assert(report.review_rows.every(row => !report.execution_offer_ids.includes(row.offer_id)));
});

for (const profileKey of ["simply-supplements", "jons-supplements", "whey-okay"]) {
  test(`${profileKey} publishes larger prices through the existing manual review contract without an approval`, async t => {
    const directory = fs.mkdtempSync(path.join(ROOT, "tmp", "confirmed-price-publication-"));
    t.after(() => {
      assert(path.resolve(directory).startsWith(path.join(ROOT, "tmp") + path.sep));
      fs.rmSync(directory, { recursive: true, force: true });
    });
    const fixture = priceWaveFixture({ profile: profileKey, ordinary: profileKey === "simply-supplements" ? 90 : 380,
      mixed: profileKey === "simply-supplements" ? 2 : 0, stockOnly: profileKey === "simply-supplements" ? 1 : 0,
      mutate(_records, rows) { rows.at(-1).price = "60.00"; } });
    const profiles = compile("scripts/lib/automation-review-publication-profiles.js", {
      "./retailer-offer-sync/classifier": fixture.classifier,
      "../whey-okay-offer-refresh": fixture.engine,
    });
    const publication = compile("scripts/shared-retailer-automation-review-source.js", {
      "./lib/automation-review-publication-profiles": profiles,
    });
    const profile = publication.profileFor(profileKey);
    const env = { GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "schedule", GITHUB_REF: "refs/heads/main",
      GITHUB_REPOSITORY: "SupplementScout/supplementscout", GITHUB_RUN_ID: "900000001", GITHUB_RUN_ATTEMPT: "1",
      GITHUB_SHA: "7".repeat(40), RETAILER_REFRESH_PHASE: "preflight", JONS_REFRESH_PHASE: "preflight",
      WHEY_OKAY_REFRESH_PHASE: "preflight", GITHUB_OUTPUT: path.join(directory, "github-output"),
      DURABLE_SEALED_ARTIFACTS_ENFORCEMENT: "ON" };
    await fixture.engine.fixtureDryRun(fixture.state, directory, env);
    const reportFile = path.join(directory, profile.captureFiles.report);
    const diagnosticFile = path.join(directory, profile.captureFiles.diagnostic);
    assert(fs.existsSync(reportFile), fs.readdirSync(directory).join(","));
    assert(fs.existsSync(diagnosticFile), fs.readdirSync(directory).join(","));
    const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
    const diagnostic = JSON.parse(fs.readFileSync(diagnosticFile, "utf8"));
    const snapshot = { retailer_id: profile.retailer.id, retailer_name: profile.retailer.name,
      row_count: fixture.state.records.length, rows: fixture.state.records.map(row => ({
        mapping_id: String(row.mapping.id), retailer_id: profile.retailer.id,
        mapping_product_id: String(row.mapping.product_id), mapping_variant_id: String(row.mapping.product_variant_id),
        external_product_id: String(row.mapping.external_product_id), external_variant_id: String(row.mapping.external_variant_id),
        external_url: row.mapping.external_url, external_sku: row.mapping.external_sku,
        offer_id: String(row.offer.id), offer_product_id: String(row.offer.product_id), offer_variant_id: String(row.offer.product_variant_id),
        price: row.offer.price, shipping_cost: row.offer.shipping_cost, total_price: row.offer.total_price,
        in_stock: row.offer.in_stock, url: row.offer.url, last_checked_at: row.offer.last_checked_at,
      })) };
    const baseline = { schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: profileKey, snapshot };
    baseline.evidence_hash = require("./retailer-offer-refresh-postflight").baselineHash(baseline);
    fs.writeFileSync(path.join(directory, profile.captureFiles.baseline), JSON.stringify(baseline));
    for (const mutate of [
      value => { value.price_confirmation_scope.policy_fingerprint = "f".repeat(64); },
      value => { value.price_confirmation_scope.executable_price_offer_ids.pop(); },
      value => { value.price_confirmation_scope.confirmed_observation_offer_ids.push(value.price_confirmation_scope.confirmed_observation_offer_ids[0]); },
    ]) {
      const altered = structuredClone(diagnostic); mutate(altered);
      fs.writeFileSync(diagnosticFile, JSON.stringify(altered));
      assert.throws(() => publication.buildSourceContract(directory, env, profileKey), /ordinary.*drifted/);
    }
    fs.writeFileSync(diagnosticFile, JSON.stringify(diagnostic));
    const bound = publication.bindSource(directory, env, profileKey);
    const source = publication.verifySourceContract({ profile: profileKey, sourceArtifactDir: directory,
      sourceContractSha256: bound.contract_sha256, sourceRunId: env.GITHUB_RUN_ID, sourceCommitSha: env.GITHUB_SHA }, new Date(diagnostic.timestamp));
    const held = source.changedRows.filter(row => row.reason === "HARD_PRICE_ANOMALY");
    assert.equal(held.length, 1);
    assert.equal(held[0].action, "READ_ONLY_REVIEW");
    assert.equal(held[0].old_price, held[0].new_price);
    assert.equal(held[0].old_stock, held[0].new_stock);
    assert.equal(held[0].source_record_evidence.observed_offer.price, "60.00");
    assert.equal(source.report.classification.UPDATE_PRICE, profileKey === "simply-supplements" ? 90 : 380);
    assert.equal(report.executed_plan_count, 0);
    assert.equal(fixture.reads(), 2);
  });
}
