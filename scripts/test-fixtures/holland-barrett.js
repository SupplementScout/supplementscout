// Shared offline H&B fixture: real approved identities and builders; connector only is substituted.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createRequire}=require('node:module');
const {digest}=require('../lib/partnerize-product-feed-projector');
const {canonicalTimestamp}=require('../lib/canonical-timestamp');
const { migrationBinding } = require('../lib/environment-migrations');
const { migrationLedgerFingerprint } = require('../lib/retailer-snapshot/staging-execution-contract');
const { migration: historicalMigration } = require('../../docs/retailer-automation/evidence/HB-RECOVERY-BLOCK-2026-12-08.json');
const config=require('../../config/retailers/holland-barrett-offer-sync.json');
const manifest=require('../../config/retailers/holland-barrett-existing-offer-manifest.json');
const ROOT=path.resolve(__dirname,'../..');
const identities=new Map(manifest.source_identity_baseline.map(row=>[row.external_variant_id,row]));

function historicalMigrationBindings() {
  const before = migrationBinding('PRODUCTION').versions.filter(version => version < historicalMigration.identifier);
  const after = [...before, historicalMigration.identifier];
  const binding = (versions, count, expectedFingerprint) => {
    const fingerprint = migrationLedgerFingerprint(versions, 'PRODUCTION');
    assert.equal(versions.length, count);
    assert.equal(fingerprint, expectedFingerprint);
    return { versions, fingerprint };
  };
  return {
    before: binding(before, historicalMigration.pre_count, historicalMigration.pre_fingerprint),
    after: binding(after, historicalMigration.post_count, historicalMigration.post_fingerprint),
  };
}

function records() {
  return manifest.rows.map(row => {
    const identity = identities.get(row.external_variant_id).identity;
    return {
      product: { id: row.canonical_product_id, name: `Fixture ${row.canonical_product_id}`, is_active: true, merged_into_product_id: null, product_format: "capsule" },
      variant: { id: row.canonical_variant_id, product_id: row.canonical_product_id, variant_key: `fixture-${row.canonical_variant_id}`, display_name: "Fixture", flavour_code: null, flavour_label: null, size_value: "60", size_unit: "capsules", pack_count: null, product_format: "capsule", is_active: true, is_default: false },
      retailer: { id: 16, name: config.retailer_name, slug: config.retailer_slug, website: config.store_url },
      mapping: { id: row.mapping_id, retailer_id: 16, product_id: row.canonical_product_id, product_variant_id: row.canonical_variant_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, external_sku: identity.sku, external_options: null, external_name: identity.product_name, external_slug: null, external_gtin: identity.gtin, external_url: identity.merchant_url, match_method: "reviewed", match_confidence: "100", updated_at: "2026-11-16T01:00:00Z" },
      offer: { id: row.offer_id, product_id: row.canonical_product_id, retailer_id: 16, product_variant_id: row.canonical_variant_id, retailer_product_id: row.mapping_id, price: "10.00", shipping_cost: "3.49", total_price: "13.49", in_stock: true, url: `https://prf.hn/click/camref:fixture/destination:${encodeURIComponent(identity.merchant_url)}`, last_checked_at: "2026-11-16T01:00:00Z" },
    };
  });
}

function snapshot() {
  const rows = manifest.rows.map(row => {
    const proof = identities.get(row.external_variant_id);
    return { external_product_id: row.external_product_id, external_variant_id: row.external_variant_id,
      external_sku: proof.identity.sku, external_gtin: proof.identity.gtin, source_identity: structuredClone(proof.identity),
      product_handle: new URL(proof.identity.merchant_url).pathname.slice(1), url: proof.identity.merchant_url,
      price: "10.00", shipping_cost: "3.49", total_price: "13.49", in_stock: true,
      source_validation: { status: "VALID", errors: [], identity_status: "VERIFIED", expected_identity_sha256: proof.sha256,
        observed_identity_sha256: proof.sha256, changed_identity_fields: [] } };
  });
  for (let index = rows.length; index < 4732; index += 1) rows.push({ external_product_id: `fixture-new-${index}`, external_variant_id: `fixture-new-${index}`, external_sku: `fixture-new-${index}`, price: "10.00", in_stock: true, source_validation: { status: "VALID", errors: [], identity_status: "UNREVIEWED" } });
  return { schema_version: 1, captured_at: canonicalTimestamp(new Date()), products: rows.map(row => ({ external_product_id: row.external_product_id, variants: [{ external_variant_id: row.external_variant_id }] })),
    source_variants: rows, issues: [], raw_source_fingerprint: digest("synthetic fixture source"), semantic_source_fingerprint: digest(rows),
    source_diagnostic: { pagination_completed: true, final_http_status: 200, row_count: rows.length, supplier_generated_at: null, http_last_modified: new Date(Date.now() - 3600000).toISOString() } };
}

// Substitute only the read-only connector, never an approval, validator or executor.
function loadEngine(source, environment = {}, dependencies = {}) {
  const filename = path.join(ROOT, "scripts/fit-house-offer-refresh.js");
  const localRequire = createRequire(filename);
  const fixtureModule = { exports: {} };
  let readerCalls = 0;
  let readerOptions;
  const context = { module: fixtureModule, exports: fixtureModule.exports, __dirname: path.dirname(filename), __filename: filename,
    require(name) { return dependencies[name] || (name === "./lib/partnerize-product-feed-reader" ? { async readPartnerizeProductFeed(options) {
      readerCalls += 1;
      readerOptions = options;
      assert.equal(options.feedUrlSha256, config.source_url_sha256);
      assert.equal(options.reviewedIdentities.length, 219);
      assert.equal(options.maximumBytes, 12000000);
      return source;
    } } : localRequire(name)); },
    process: { ...process, env: { ...process.env, RETAILER_REFRESH_PROFILE: "holland-barrett", HOLLAND_BARRETT_PARTNERIZE_FEED_URL: "https://feeds.performancehorizon.com/fixture", ...environment } },
    URL, Date, Buffer, console, setTimeout, clearTimeout, AbortController };
  vm.runInNewContext(fs.readFileSync(filename, "utf8") + "\nmodule.exports.fixtureValidationRequest=validationRequest;", context, { filename });
  return { ...fixtureModule.exports, fixtureReaderCalls: () => readerCalls, fixtureReaderOptions: () => readerOptions };
}

async function build(source = snapshot()) {
  const engine = loadEngine(source);
  const state = { records: records(), counts: { products: 219, product_variants: 219, retailer_products: 219, offers: 219, price_history: 219 } };
  return { engine, state, run: await engine.buildRun("production", state, null, null, true) };
}

module.exports={records,snapshot,loadEngine,build,historicalMigrationBindings};
