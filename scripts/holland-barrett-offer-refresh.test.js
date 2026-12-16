const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const { digest } = require("./lib/partnerize-product-feed-projector");
const config = require("../config/retailers/holland-barrett-offer-sync.json");
const manifest = require("../config/retailers/holland-barrett-existing-offer-manifest.json");
const ROOT = path.resolve(__dirname, "..");
const identities = new Map(manifest.source_identity_baseline.map(row => [row.external_variant_id, row]));

const {records,snapshot,loadEngine,build,historicalMigrationBindings}=require('./test-fixtures/holland-barrett');
const { compile } = require("./test-fixtures/confirmed-price-policy");

test("owner-approved H&B scope pins exactly219 existing mappings and identity seals", () => {
  const bytes = fs.readFileSync(path.join(ROOT, config.manifest_path), "utf8").replaceAll("\r\n", "\n");
  assert.equal(digest(bytes), config.manifest_sha256);
  assert.equal(config.preparation_only, false);
  assert.equal(manifest.authorization.status, "OWNER_APPROVED");
  assert.equal(manifest.authorization.production_apply, true);
  assert.equal(config.manifest_sha256, "6c0ca5ee3bba035671ef587de2b9d08ae0a96402f1364e88e413b71f73cea3b8");
  assert.equal(manifest.rows.length, 219);
  assert.equal(identities.size, 219);
  assert.equal(new Set(manifest.rows.map(row => row.mapping_id)).size, 219);
  assert.equal(new Set(manifest.rows.map(row => row.offer_id)).size, 219);
  for (const row of manifest.rows) {
    assert.deepEqual(Object.keys(row).sort(), ["canonical_product_id", "canonical_variant_id", "external_product_id", "external_variant_id", "mapping_id", "offer_id"]);
    const proof = identities.get(row.external_variant_id);
    assert.match(row.external_variant_id, /^\d{6}$/);
    assert.equal(row.external_product_id, proof.identity.sku);
    assert.equal(row.external_variant_id, proof.identity.sku);
    assert.equal(digest(proof.identity), proof.sha256);
  }
});

test("H&B profile uses source delivery with immutable affiliate URLs and report-only discovery", (t) => {
  const engine = loadEngine(t, snapshot());
  const source = snapshot();
  source.source_variants[0].shipping_cost = null;
  assert.equal(engine.projectSourceVariants(source)[0].shipping_cost, null);
  assert.equal(config.guardrails.require_source_identity, true);
  assert.equal(config.guardrails.require_unchanged_shipping, true);
  assert.equal(config.guardrails.preserve_existing_urls, true);
  assert.equal(config.discovery_policy.catalogue_creates, false);
  assert.equal(config.discovery_policy.missing_mapped_variant_mode, "BLOCK");
  const targets = engine.sourceIdentityTargets(records(), manifest);
  assert.equal(targets[0].external_gtin, identities.get(targets[0].external_variant_id).identity.gtin);
  assert.equal(targets[0].source_identity_sha256, identities.get(targets[0].external_variant_id).sha256);
});

test("full shared builder accounts for 217 unchanged and two missing records without OOS or discovery plans", async (t) => {
  const source = snapshot();
  source.source_variants.splice(0, 2);
  source.products.splice(0, 2);
  const name = "production-source-snapshot.json";
  const shared = path.join(ROOT, "tmp", config.output_directory, name);
  const evidenceHash = () => fs.existsSync(shared) ? digest(fs.readFileSync(shared)) : null;
  const before = evidenceHash();
  const { run, engine } = await build(t, source);
  const written = JSON.parse(fs.readFileSync(path.join(engine.fixtureOutputDirectory, name), "utf8"));
  assert.equal(written.captured_at, source.captured_at);
  assert.equal(written.source_variants.length, source.source_variants.length);
  assert.equal(evidenceHash(), before, "the shared snapshot is untouched");
  assert.equal(run.classification.rows.length, 217);
  assert.equal(run.classification.quarantined_rows.length, 2);
  assert.ok(run.classification.quarantined_rows.every(row => row.reason === "SOURCE_VARIANT_MISSING" && row.source === null));
  const plans = run.artifacts.flatMap(artifact => artifact.rows);
  assert.equal(plans.length, 217);
  assert.equal(new Set(plans.map(row => row.offer_id)).size, 217);
  for (const row of plans) {
    assert.equal(row.action, "VERIFY_NO_CHANGE");
    assert.equal(row.atomic_plan.product.action, "existing");
    assert.equal(row.atomic_plan.product_variant.action, "existing");
    assert.equal(row.atomic_plan.retailer_product.action, "noop");
    assert.equal(row.atomic_plan.price_history.action, "noop");
    assert.equal(row.expected_deltas.logical_field_deltas.offer_stock_updates, 0);
  }
});

test("H&B price, stock and compound changes use the existing atomic plan and exact history deltas", async (t) => {
  const source = snapshot();
  source.source_variants[0].price = "11.00"; source.source_variants[0].total_price = "14.49";
  source.source_variants[1].in_stock = false;
  source.source_variants[2].price = "9.00"; source.source_variants[2].total_price = "12.49"; source.source_variants[2].in_stock = false;
  const { run, state } = await build(t, source);
  const rows = run.artifacts.flatMap(artifact => artifact.rows);
  const byOffer = new Map(rows.map(row => [row.offer_id, row]));
  assert.equal(rows.length, 219);
  for (const [index, action, history] of [[0, "UPDATE_PRICE", "create"], [1, "UPDATE_STOCK", "noop"], [2, "UPDATE_PRICE_AND_STOCK", "create"]]) {
    const row = byOffer.get(String(state.records[index].offer.id));
    assert.equal(row.action, action);
    assert.equal(row.atomic_plan.price_history.action, history);
    assert.equal(row.atomic_plan.offer.values.url, state.records[index].offer.url);
    assert.equal(row.atomic_plan.retailer_product.values.external_url, state.records[index].mapping.external_url);
    assert.equal(row.atomic_plan.retailer_product.values.external_gtin, state.records[index].mapping.external_gtin);
    assert.equal(row.atomic_plan.retailer_product.values.external_options, null);
    assert.equal(row.atomic_plan.approval.approved, false);
  }
  assert.equal(run.classification.expected_deltas.row_count_deltas.price_history, 2);
  assert.equal(run.classification.expected_deltas.logical_field_deltas.offer_stock_updates, 2);
});

test("full builder keeps invalid source, changed identity and delivery drift outside every child plan", async (t) => {
  const source = snapshot();
  source.source_variants[0].in_stock = null;
  source.source_variants[1].source_identity.product_name = "Changed formulation";
  source.source_variants[2].shipping_cost = "0.00"; source.source_variants[2].total_price = "10.00";
  const { run, engine } = await build(t, source);
  const held = run.classification.quarantined_rows;
  assert.deepEqual(Array.from(held, row => row.reason).sort(), ["SHIPPING_POLICY_DRIFT", "SOURCE_IDENTITY_DRIFT", "SOURCE_RECORD_INVALID"]);
  const reviewIds = new Set(held.map(row => row.offer_id));
  assert.equal(run.artifacts.flatMap(artifact => artifact.rows).length, 216);
  assert.ok(run.artifacts.every(artifact => artifact.rows.every(row => !reviewIds.has(row.offer_id))));
  for (const row of held) {
    const report = engine.reviewReportRow(row);
    assert.equal(report.new_price, null); assert.equal(report.new_stock, null); assert.equal(report.proposed_offer, null);
    assert.ok(report.source_record_evidence);
    assert.ok(report.source_record_evidence.expected_identity.sku);
    assert.ok(report.source_record_evidence.observed_identity.sku);
  }
});

test("H&B full source collapse blocks before any offer plan is available", async (t) => {
  const source = snapshot(); source.products.length = 2000; source.source_variants.length = 2000;
  await assert.rejects(build(t, source), error => error.code === "GENUINE_SOURCE_COLLAPSE");
});

test("H&B hard price anomalies remain read-only reviews and cannot authorize themselves by repeated capture", async (t) => {
  const source = snapshot(); source.source_variants[0].price = "20.00"; source.source_variants[0].total_price = "23.49";
  const { run, engine } = await build(t, source);
  assert.equal(config.guardrails.allow_two_capture_price_confirmation, false);
  assert.equal(run.classification.quarantined_rows[0].reason, "HARD_PRICE_ANOMALY");
  assert.equal(run.classification.quarantined_rows[0].source_record_evidence.observed_offer.price, "20.00");
  assert.equal(run.artifacts.flatMap(artifact => artifact.rows).length, 218);
  assert.equal(run.automaticPriceConfirmation, null);
  assert.equal(engine.fixtureReaderCalls(), 1);
});

test("H&B seals exact seasonal changes only after a durable anchor and matching captures", async (t) => {
  const cases = [
    { name: "discount", kind: "discount", qualified: true, captures: 2 },
    { name: "regular-price return", kind: "return-to-regular", qualified: true, captures: 2 },
    { name: "no history", kind: "return-to-regular", captures: 1, checkOlderHistory: true },
    { name: "older history without a receipt", kind: "return-to-regular", captures: 1, checkOlderHistory: true, hasOlderHistory: true },
    { name: "receipt-backed regular-price return", kind: "return-to-regular", qualified: true, captures: 2,
      checkOlderHistory: true, hasOlderHistory: true, receiptId: "0386f943-aed4-4e95-b3ec-d305cf34cb2e" },
    { name: "changed quote", kind: "return-to-regular", captures: 2 },
    { name: "capture unavailable", kind: "return-to-regular", captures: 2 },
  ];
  for (const scenario of cases) {
    const { name, kind, qualified } = scenario;
    const discount = kind === "discount";
    const source = snapshot();
    const variant = source.source_variants[0];
    variant.price = discount ? "10.00" : "20.00";
    variant.total_price = discount ? "13.49" : "23.49";
    source.seasonal_price_quotes = [{
      external_product_id: variant.external_product_id, external_variant_id: variant.external_variant_id,
      identity_sha256: variant.source_validation.expected_identity_sha256, currency: "GBP",
      price: variant.price, regular_price: "20.00", sale_price: discount ? "10.00" : null, shipping_cost: "3.49",
    }];
    const state = { records: records(), counts: { products: 219, product_variants: 219, retailer_products: 219, offers: 219, price_history: 219 } };
    const offer = state.records[0].offer;
    if (discount) Object.assign(offer, { price: "20.00", total_price: "23.49" });
    const offerId = String(offer.id);
    let captures = 0;
    const historyQueries = [];
    let receiptReads = 0;
    let readOnly = false;
    class ReadOnlyHistory {
      async connect() {}
      async end() {}
      async query(statement, params = []) {
        if (statement === "begin read only") readOnly = true;
        if (statement.startsWith("select current_user")) {
          return { rows: [{ current_user: "retailer_catalogue_production_validator", ro: "on" }] };
        }
        if (statement.includes("jsonb_to_recordset")) {
          assert.equal(readOnly, true);
          const olderHistory = params[3];
          historyQueries.push(olderHistory);
          const requested = JSON.parse(params[0]);
          assert.deepEqual(requested.map(row => row.offer_id), [offerId]);
          assert.equal(requested[0].kind, kind);
          assert.equal(requested[0].regular_pence, 2000);
          assert.equal(requested[0].discount_pence, 1000);
          if ((scenario.checkOlderHistory && !olderHistory) || (olderHistory && !scenario.hasOlderHistory)) return { rows: [] };
          return { rows: [{
            offer_id: offerId, identity_series_id: "32", current_history_id: "20", regular_history_id: discount ? "20" : "19",
            current_history_status: "proven", regular_checked_at: "2026-12-01T00:00:00Z",
          }] };
        }
        if (statement.startsWith("select public.validate_retailer_offer_sync_batch_read_only(")) {
          assert.equal(readOnly, true);
          receiptReads++;
          assert.deepEqual(JSON.parse(params[0]), {
            kind: "seasonal-receipt-continuity-v1",
            retailer_id: "16",
            candidates: [{ offer_id: offerId, history_id: "20" }],
          });
          return { rows: [{ result: {
            kind: "seasonal-receipt-continuity-v1",
            anchors: scenario.receiptId ? [{ offer_id: offerId, history_id: "20", receipt_id: scenario.receiptId }] : [],
          } }] };
        }
        assert.match(statement, /^(select (current_setting|set_config)|set role|begin read only|rollback)/i);
        return { rows: [{}] };
      }
    }
    const engine = loadEngine(t, source, {
      GITHUB_SHA: "a".repeat(40), RETAILER_REFRESH_PHASE: "preflight",
      RETAILER_REFRESH_VALIDATOR_DATABASE_URL: "postgresql://validator@isolated.test/postgres",
    }, {
      pg: { Client: ReadOnlyHistory },
      "./lib/secure-postgres": { postgresClientConfig: options => options },
      "./lib/partnerize-product-feed-reader": { async readPartnerizeProductFeed() {
        captures++;
        if (captures === 2 && name === "capture unavailable") throw new Error("PARTNERIZE_FEED_TRANSPORT_FAILED");
        const copy = structuredClone(source);
        copy.captured_at = new Date().toISOString();
        if (captures === 2 && name === "changed quote") copy.seasonal_price_quotes[0].regular_price = "21.00";
        return copy;
      } },
    });
    const diagnostic = engine.diagnosticTemplate(["--target=production", "--mode=dry-run", "--isolate-unsafe=true"]);
    const run = await engine.buildRun("production", state, diagnostic, null, true);
    assert.deepEqual(historyQueries, scenario.checkOlderHistory ? [false, true] : [false], name);
    assert.equal(receiptReads, scenario.hasOlderHistory ? 1 : 0, name);
    assert.equal(captures, scenario.captures, name);
    assert.equal(diagnostic.seasonal_price_history.result, name === "capture unavailable" ? "FAIL" : "PASS", name);
    assert.deepEqual(Array.from(diagnostic.seasonal_price_history.qualified || [], proof => proof.offer_id),
      qualified ? [offerId] : [], name);
    const planned = run.artifacts.flatMap(artifact => artifact.rows);
    assert.equal(planned.length, qualified ? 219 : 218, name);
    assert.deepEqual(Array.from(planned.filter(row => row.action === "UPDATE_PRICE"), row => row.offer_id), qualified ? [offerId] : [], name);
    assert(planned.every(row => row.action === "VERIFY_NO_CHANGE" || row.action === "UPDATE_PRICE"), name);
    if (qualified) {
      const priceArtifact = run.artifacts.find(artifact => artifact.rows.some(row => row.offer_id === offerId));
      const validation = engine.fixtureValidationRequest(run, priceArtifact);
      const proof = validation.retailer_price_confirmation;
      assert.deepEqual(Array.from(proof.confirmed_offer_ids), [offerId], name);
      assert.equal(proof.seasonal_price_evidence[0].kind, kind, name);
      assert.equal(proof.seasonal_price_evidence[0].receipt_id, scenario.receiptId, name);
      const registration = engine.registrationRequest(run, run.artifacts.map(artifact => ({
        request: engine.fixtureValidationRequest(run, artifact),
      })));
      assert.equal(registration.children.filter(child => child.retailer_price_confirmation).length, 1, name);
    } else {
      assert.equal(run.automaticPriceConfirmation, null, name);
      assert.equal(run.classification.quarantined_rows[0].reason, "HARD_PRICE_ANOMALY", name);
    }
  }
});

test("H&B seasonal authority is bound to the installed validator ledger", () => {
  const { confirmedPriceRegistrationAllowed, confirmedSeasonalPricesAllowed } = require("./lib/retailer-offer-sync/classifier");
  const { migrationBinding } = require("./lib/environment-migrations");
  const { seasonal_price_migration: seasonal } = require("../config/retailer-confirmed-price-policy.json").retailers["16"];
  const { versions } = migrationBinding("PRODUCTION");
  assert.equal(confirmedPriceRegistrationAllowed(config, versions), true);
  assert.equal(confirmedSeasonalPricesAllowed(config, "production", versions), true);
  assert.equal(confirmedSeasonalPricesAllowed(config, "production", versions.filter(id => id !== seasonal)), false);
  assert.equal(confirmedSeasonalPricesAllowed(config, "staging", versions), false);
});

test("shared confirmation fingerprint binds mapped GTIN, source validation, delivery and unknown stock", (t) => {
  const current = snapshot(), engine = loadEngine(t, current), scope = records();
  const before = engine.mappedOfferSourceFingerprint(scope, current.source_variants);
  for (const change of [row => { row.external_gtin = "changed"; }, row => { row.shipping_cost = "0.00"; },
    row => { row.in_stock = null; }, row => { row.source_validation.status = "INVALID"; },
    row => { row.source_validation.observed_identity_sha256 = "a".repeat(64); }]) {
    const next = structuredClone(current); change(next.source_variants[0]);
    assert.notEqual(engine.mappedOfferSourceFingerprint(scope, next.source_variants), before);
  }
  current.source_variants.at(-1).price = "99.00";
  assert.equal(engine.mappedOfferSourceFingerprint(scope, current.source_variants), before);
});

test("retrieval cannot make an old, unknown or future-dated Partnerize file fresh", async (t) => {
  for (const [modified, code] of [
    [null, "SOURCE_FILE_FRESHNESS_UNKNOWN"], ["unknown", "SOURCE_FILE_FRESHNESS_UNKNOWN"],
    [new Date(Date.now() - 25 * 3600000).toISOString(), "SOURCE_FILE_STALE"],
    [new Date(Date.now() + 10 * 60000).toISOString(), "SOURCE_FILE_FUTURE_TIMESTAMP"],
  ]) {
    const source = snapshot(); source.source_diagnostic.http_last_modified = modified;
    await assert.rejects(build(t, source), error => error.code === code);
  }
  const source = snapshot(); source.source_diagnostic.http_last_modified = new Date(Date.now() - 23 * 3600000).toISOString();
  const { run } = await build(t, source);
  assert.equal(run.classification.rows.length, 219);
  assert.equal(run.snapshot.source_diagnostic.supplier_generated_at, null);
});

test("H&B preparation blocks control writes before credentials and still requires manifest authority if the flag changes", async (t) => {
  const fixtureManifest = { ...manifest, authorization: { status: "OWNER_APPROVAL_REQUIRED", production_apply: false } };
  const bytes = JSON.stringify(fixtureManifest, null, 2) + "\n";
  const fixtureConfig = { ...config, preparation_only: true, manifest_sha256: digest(bytes) };
  const engine = loadEngine(t, snapshot(), {}, {
    "./lib/retailer-offer-sync/mixed-refresh-profiles": { sharedRunnerProfile: () => fixtureConfig },
    "node:fs": { ...fs, readFileSync(file, encoding) {
      if (path.resolve(file) === path.join(ROOT, config.manifest_path)) return encoding ? bytes : Buffer.from(bytes);
      if (String(file).includes("credentials")) throw new Error("UNEXPECTED_CREDENTIAL_ACCESS");
      return fs.readFileSync(file, encoding);
    } },
    pg: { Client: class { constructor() { throw new Error("UNEXPECTED_DATABASE_ACCESS"); } } },
  });
  await assert.rejects(engine.register({ target: "production" }, {}), /REFRESH_PROFILE_NOT_ACTIVATED/);
  fixtureConfig.preparation_only = false;
  await assert.rejects(engine.register({ target: "production" }, {}), /REFRESH_SOURCE_SCOPE_NOT_AUTHORIZED/);
});

test("approved H&B worker joins the existing registry with the exact stock-only postflight contract", () => {
  const registry = require("../config/automation-review-execution-adapters.json");
  const { REVIEW_EXECUTION_ADAPTERS, adaptersForWorkerKind } = require("./lib/automation-review-adapter-registry");
  const publication = require("./lib/automation-review-publication-profiles").PROFILES["holland-barrett"];
  const postflight = require("./retailer-offer-refresh-postflight").PROFILES["holland-barrett"];
  const prepared = registry.adapters.find(row => row.retailer_id === "16");
  assert.equal(prepared.enabled, true);
  assert.deepEqual(prepared.operations, ["UPDATE_STOCK"]);
  assert.deepEqual(prepared.reason_codes, ["STOCK_CHANGE"]);
  assert.equal(prepared.shared_engine.engine_module, "scripts/fit-house-offer-refresh.js");
  assert.equal(prepared.shared_engine.profile, "holland-barrett");
  assert.equal(prepared.shared_engine.expected_commercial_changes, 1);
  assert.equal(prepared.shared_engine.freshness_confirmation_count, 19);
  assert.deepEqual(REVIEW_EXECUTION_ADAPTERS.map(row => row.retailerId), ["12", "9", "14", "3", "15", "16"]);
  assert.ok(adaptersForWorkerKind("shared-retailer").some(row => row.retailerId === "16"));
  assert.equal(publication.publicationEnabled, true);
  assert.equal(publication.approvedMappingCount, config.approved_mapping_count);
  assert.equal(postflight.approvedMappingCount, config.approved_mapping_count);
  assert.equal(postflight.manifestPath, config.manifest_path);
});

test("H&B reuses shared steps and permits only explicitly selected guarded manual apply", () => {
  const workflow = require("js-yaml").load(fs.readFileSync(path.join(ROOT, ".github/workflows/fit-house-offer-refresh.yml"), "utf8"));
  const hb = workflow.jobs["holland-barrett-offer-refresh"], legacy = workflow.jobs["gladiator-nutrition-offer-refresh"];
  assert.equal(hb.steps, legacy.steps, "YAML alias must reuse one step sequence");
  assert.equal(hb.outputs, legacy.outputs);
  assert.deepEqual(hb.needs, ["gladiator-nutrition-offer-refresh"], "scheduled writers must be sequential");
  assert.equal(hb.env.RETAILER_REFRESH_PROFILE, "holland-barrett");
  assert.equal(hb.env.RETAILER_REFRESH_MANUAL_APPLY, "true");
  assert.equal(hb.env.RETAILER_SOURCE_SECRET, "HOLLAND_BARRETT_PARTNERIZE_FEED_URL");
  assert.equal(hb.env.RETAILER_REFRESH_OUTPUT_DIRECTORY, "tmp/holland-barrett-offer-refresh");
  assert.deepEqual(workflow.concurrency, { group: "retailer-offer-production-write", "cancel-in-progress": false, queue: "max" });
  const expression = hb.if.slice(3, -2).trim();
  for (const enabled of ["", "false", "true"]) for (const event of ["schedule", "workflow_dispatch", "push"]) {
    for (const operation of ["dry-run", "review-only", "apply", "control-recovery"]) for (const ref of ["refs/heads/main", "refs/heads/test"]) {
      const context = { always: () => true, vars: { HOLLAND_BARRETT_REFRESH_ENABLED: enabled }, github: { ref, event_name: event, event: { schedule: "17 8 * * *" } }, inputs: { retailer: "holland-barrett", operation } };
      const allowed = Boolean(vm.runInNewContext(expression, context));
      assert.equal(allowed, enabled === "true" && ref === "refs/heads/main" && (event === "schedule" || event === "workflow_dispatch" && ["dry-run", "review-only", "apply"].includes(operation)));
    }
  }
  const scripts = hb.steps.filter(step => step.run);
  const apply = scripts.find(step => step.run.includes("--mode=apply"));
  assert.match(apply.if, /github.event_name == 'schedule'/);
  assert.match(apply.if, /env.RETAILER_REFRESH_CRON/);
  assert.match(apply.if, /github.event_name == 'workflow_dispatch'/);
  assert.match(apply.if, /inputs.retailer == env.RETAILER_REFRESH_PROFILE/);
  assert.match(apply.if, /env.RETAILER_REFRESH_MANUAL_APPLY == 'true'/);
  for (const step of hb.steps.filter(step => /Install dependencies|Test .*contracts/.test(step.name || ""))) assert.equal(step.env, undefined, "dependency installation/tests receive no production credential");
  assert.ok(workflow.jobs["refresh-review-queue"].needs.includes("holland-barrett-offer-refresh"));
  const publish = workflow.jobs["refresh-review-queue"].steps.find(step => step.with?.profile === "holland-barrett");
  assert.equal(publish.uses, "./.github/actions/publish-automation-review-queue");
  assert.equal(config.preparation_only, false);
  const worker = require("js-yaml").load(fs.readFileSync(path.join(ROOT, ".github/workflows/automation-review-queue-worker.yml"), "utf8"));
  const steps = Object.values(worker.jobs).flatMap(job => job.steps || []);
  const execute = steps.find(step => step.name === "Execute oldest approved queue request");
  assert.equal(execute.env.HOLLAND_BARRETT_PARTNERIZE_FEED_URL, "${{ secrets.HOLLAND_BARRETT_PARTNERIZE_FEED_URL }}");
  for (const role of ["VALIDATOR", "APPROVER", "EXECUTOR"]) assert.equal(execute.env[`HOLLAND_BARRETT_REFRESH_${role}_DATABASE_URL`], `\u0024{{ secrets.JONS_SYNC_${role}_DATABASE_URL }}`);
});

test("shared workflow environment aliases retain profile-specific source and validator precedence", async (t) => {
  const source = snapshot(), alias = "https://feeds.performancehorizon.com/shared-fixture";
  const fallback = loadEngine(t, source, { HOLLAND_BARRETT_PARTNERIZE_FEED_URL: undefined, RETAILER_REFRESH_SOURCE_URL: alias });
  await fallback.readSourceSnapshot();
  assert.equal(fallback.fixtureReaderOptions().feedUrl, alias);
  const specific = loadEngine(t, source, { RETAILER_REFRESH_SOURCE_URL: alias });
  await specific.readSourceSnapshot();
  assert.equal(specific.fixtureReaderOptions().feedUrl, "https://feeds.performancehorizon.com/fixture");
  const secure = require("./lib/secure-postgres");
  for (const preferred of [false, true]) {
    let connection;
    const generic = "postgresql://fixture@database.example.invalid:5432/postgres";
    const profile = generic.replace("fixture@", "profile@");
    const engine = loadEngine(t, source, { RETAILER_REFRESH_VALIDATOR_DATABASE_URL: generic, HOLLAND_BARRETT_REFRESH_VALIDATOR_DATABASE_URL: preferred ? profile : undefined }, { "./lib/secure-postgres": {
      ...secure,
      postgresClientConfig: options => secure.postgresClientConfig({ ...options, tlsOptions: { env: { PGSSLROOTCERT: secure.BUNDLED_SUPABASE_CA } } }),
    }, pg: { Client: class {
      constructor(options) { connection = options.connectionString; assert.equal(options.ssl.rejectUnauthorized, true); }
      async connect() { throw new Error("FIXTURE_STOP_BEFORE_NETWORK"); }
    } } });
    await assert.rejects(engine.readState("production"), /FIXTURE_STOP_BEFORE_NETWORK/);
    assert.equal(new URL(connection).username, preferred ? "profile" : "fixture");
  }
});


test("approved H&B source minimum is85percent with unchanged4732 baseline and exact whole-record boundary", (t) => {
  assert.equal(config.source_baseline.product_count,4732);
  assert.equal(config.source_baseline.variant_count,4732);
  assert.equal(config.source_baseline.minimum_count_ratio,.85);
  assert.equal(config.guardrails.full_snapshot_minimum_source_count_ratio,.85);
  assert.equal(config.source_baseline.maximum_file_age_hours,24);
  for(const [count,expected] of [[4022,"BLOCK"],[4023,"PASS"],[4258,"PASS"]]){
    const source=snapshot();source.products.length=count;source.source_variants.length=count;
    const engine=loadEngine(t, source);
    assert.equal(engine.sourceHealth(source,source.source_variants).result,expected);
  }
});

test("H&B partial refresh isolates absent/changed identity and permits returned SKUs without false OOS", async (t) => {
  const first=snapshot(),missing=first.source_variants.slice(0,24),held=first.source_variants[24];
  const missingOffers=new Set(manifest.rows.slice(0,24).map(row=>String(row.offer_id)));
  first.source_variants.splice(0,24);first.products.splice(0,24);
  first.source_variants.length=4258;first.products.length=4258;
  held.source_validation.identity_status="DRIFT";
  held.source_validation.changed_identity_fields=["product_name","merchant_url"];
  const before=JSON.stringify(records());
  const {run,state}=await build(t, first);
  const planned=run.artifacts.flatMap(child=>child.rows);
  assert.equal(planned.length,194);
  assert.equal(run.classification.quarantined_rows.filter(row=>row.reason==="SOURCE_VARIANT_MISSING").length,24);
  assert.equal(run.classification.quarantined_rows.filter(row=>row.reason==="SOURCE_IDENTITY_DRIFT").length,1);
  assert(planned.every(row=>!missingOffers.has(String(row.offer_id))&&row.action==="VERIFY_NO_CHANGE"));
  assert.equal(JSON.stringify(state.records),before,"the input records are not changed by planning");
  const returned=structuredClone(first);
  returned.source_variants.push(...missing);
  returned.products.push(...missing.map(row=>({external_product_id:row.external_product_id,variants:[{external_variant_id:row.external_variant_id}]})));
  const next=await build(t, returned);
  const nextRows=next.run.artifacts.flatMap(child=>child.rows);
  assert.equal(nextRows.length,218);
  for(const id of missingOffers)assert(nextRows.some(row=>String(row.offer_id)===id&&row.action==="VERIFY_NO_CHANGE"));
  assert.equal(next.run.classification.quarantined_rows.length,1,"identity hold persists on the returning source");
});

test("H&B85policy is pinned by the existing SQL contract and leaves other profile thresholds unchanged", (t) => {
  const engine=loadEngine(t, snapshot());
  assert.equal(engine.runtimePolicyFingerprint(),"fb28e4c4f053031d27aca2ac98a377f5c2c3dafea66b20fde8589854d65545d5");
  const sql=fs.readFileSync(path.join(ROOT,"supabase/migrations/20261208090000_allow_holland_barrett_partial_source_refresh.sql"),"utf8");
  assert(sql.includes(engine.runtimePolicyFingerprint()));
  assert(sql.includes(config.manifest_sha256));
  assert.match(sql,/retailer_offer_sync_parent_profiles/);
  assert.match(sql,/join public\.retailers/);
  for(const name of fs.readdirSync(path.join(ROOT,"config/retailers")).filter(name=>name.endsWith("-offer-sync.json")&&!name.startsWith("holland-barrett"))){
    const profile=JSON.parse(fs.readFileSync(path.join(ROOT,"config/retailers",name),"utf8"));
    if(profile.source_baseline?.minimum_count_ratio!==undefined)assert(profile.source_baseline.minimum_count_ratio>=.9,name);
    if(profile.guardrails?.full_snapshot_minimum_source_count_ratio!==undefined)assert(profile.guardrails.full_snapshot_minimum_source_count_ratio>=.9,name);
  }
});

test("H&B keeps its registration price boundary held before two-capture confirmation and planning", async (t) => {
  const source=snapshot();
  for(const [index,price] of [[0,"12.49"],[1,"12.50"],[2,"7.50"],[3,"12.51"],[4,"7.49"]]){
    source.source_variants[index].price=price;
    source.source_variants[index].total_price=(Number(price)+3.49).toFixed(2);
  }
  const classifier = compile("scripts/lib/retailer-offer-sync/classifier.js", {
    "../environment-migrations": { migrationBinding: () => historicalMigrationBindings().after },
  });
  const engine = loadEngine(t, source, {}, { "./lib/retailer-offer-sync/classifier": classifier });
  const run = await engine.buildRun("production", { records: records(), counts: {} }, null, null, true);
  assert.equal(engine.fixtureReaderCalls(),2,"eligible ordinary price changes still require two captures");
  const ids=manifest.rows.slice(0,5).map(row=>String(row.offer_id));
  assert(run.artifacts.some(child=>child.rows.some(row=>String(row.offer_id)===ids[0]&&row.action==="UPDATE_PRICE")));
  for(const id of ids.slice(1)){
    assert(run.classification.quarantined_rows.some(row=>String(row.offer_id)===id&&row.reason==="HARD_PRICE_ANOMALY"));
    assert(!run.automaticPriceConfirmation.confirmed_offer_ids.includes(id));
    assert(!run.artifacts.some(child=>child.rows.some(row=>String(row.offer_id)===id)));
  }
  const activated = await build(t, source);
  assert.equal(activated.engine.fixtureReaderCalls(), 2);
  assert.deepEqual(Array.from(activated.run.automaticPriceConfirmation.confirmed_offer_ids).sort(), ids.sort());
  assert.equal(activated.run.artifacts.flatMap(child => child.rows).filter(row => row.action === "UPDATE_PRICE").length, ids.length);
});

test("H&B cannot use registration-compatible price limits to accept differing confirmation captures", async (t) => {
  const first=snapshot(),second=structuredClone(first);
  first.source_variants[0].price="11.00";first.source_variants[0].total_price="14.49";
  second.source_variants[0].price="11.01";second.source_variants[0].total_price="14.50";
  let reads=0;
  const engine=loadEngine(t, first,{}, {"./lib/partnerize-product-feed-reader":{readPartnerizeProductFeed:async()=>++reads===1?first:second}});
  await assert.rejects(()=>engine.buildRun("production",{records:records(),counts:{}},null,null,true),/mapped offers changed between confirmation captures/);
  assert.equal(reads,2);
});
