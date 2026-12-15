const fs = require("node:fs");
const path = require("node:path");
const { Module } = require("node:module");
const ROOT = path.resolve(__dirname, "../..");

// Only the connector and database transports are replaced. Classification,
// confirmation, planning, proof construction and artifact sealing are real.
function compile(file, overrides = {}, environment = null, testExports = "") {
  const filename = path.join(ROOT, file), instance = new Module(filename, module);
  instance.filename = filename;
  instance.paths = Module._nodeModulePaths(path.dirname(filename));
  instance.fixtureProcess = environment ? { ...process, env: environment } : process;
  instance.require = name => Object.hasOwn(overrides, name) ? overrides[name] : Module.prototype.require.call(instance, name);
  instance._compile("const process=module.fixtureProcess;\n" + fs.readFileSync(filename, "utf8") + testExports, filename);
  return instance.exports;
}

function classifierFixture(enabled = true) {
  const configuration = structuredClone(require("../../config/retailer-confirmed-price-policy.json"));
  configuration.enabled = enabled;
  configuration.enabled_retailer_ids = enabled ? Object.keys(configuration.retailers) : [];
  return { configuration, classifier: compile("scripts/lib/retailer-offer-sync/classifier.js", {
    "../../../config/retailer-confirmed-price-policy.json": configuration,
  }) };
}

function priceWaveFixture({ enabled = true, ordinary = 380, mixed = 0, stockOnly = 0,
  proposed = "33.00", secondDrift = false, sourceFailure = false,
  identityHeld = 0, profile = "gladiator-nutrition", mutate = null, seasonal = null } = {}) {
  const { configuration, classifier } = classifierFixture(enabled);
  const config = require(`../../config/retailers/${profile}-offer-sync.json`);
  const nativeJons = profile === "jons-supplements";
  const nativeWhey = profile === "whey-okay";
  const count = config.approved_mapping_count ?? (nativeJons ? 506 : undefined);
  const retailerId = config.retailer_id ?? (nativeJons ? 10 : undefined);
  const shipping = config.shipping_policy?.mode === "threshold"
    ? (30 >= Number(config.shipping_policy.free_from_gbp) ? "0.00" : Number(config.shipping_policy.standard_gbp).toFixed(2)) : "0.00";
  const records = Array.from({ length: count }, (_, i) => {
    const id = String(900001 + i), productId = String(1000001 + i), variantId = String(2000001 + i);
    const direct = `${config.store_url}/products/synthetic-${id}?variant=${variantId}`;
    return {
      ...(nativeWhey ? { source_key: `${productId}:${variantId}` } : {}),
      product: { id: productId, name: `Synthetic Price Contract ${id}`, is_active: true, merged_into_product_id: null, product_format: "powder" },
      variant: { id: variantId, product_id: productId, variant_key: "unflavoured-250g", display_name: "Unflavoured / 250g", flavour_code: "unflavoured", flavour_label: "Unflavoured", size_value: "250", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: true },
      retailer: { id: retailerId, name: config.retailer_name || "Jon's Supplements", slug: config.retailer_slug, website: config.store_url },
      mapping: { id, retailer_id: retailerId, product_id: productId, product_variant_id: variantId, external_product_id: productId, external_variant_id: variantId, external_sku: `synthetic-${id}`, external_options: null, external_name: `Synthetic Price Contract ${id}`, external_slug: null, external_gtin: null, external_url: direct, match_method: "reviewed", match_confidence: "100", updated_at: "2026-12-04T00:00:00.000Z" },
      offer: { id, product_id: productId, retailer_id: retailerId, product_variant_id: variantId, retailer_product_id: id, price: "30.00", shipping_cost: nativeJons ? "3.99" : shipping, total_price: (30 + Number(nativeJons ? "3.99" : shipping)).toFixed(2), in_stock: true,
        url: config.retailer_slug === "simply-supplements" ? `https://www.awin1.com/cread.php?synthetic=${id}` : direct,
        last_checked_at: "2026-12-04T00:00:00.000Z" },
    };
  });
  const variants = records.map((record, i) => ({ external_product_id: record.mapping.external_product_id, external_variant_id: record.mapping.external_variant_id,
    ...(nativeWhey ? { source_key: record.source_key, url: record.mapping.external_url, feed_shipping_cost: shipping } : {}),
    external_sku: record.mapping.external_sku, product_handle: `synthetic-${record.offer.id}`, price: i < ordinary + mixed ? proposed : "30.00",
    shipping_cost: nativeJons ? "3.99" : shipping, in_stock: !(i >= ordinary && i < ordinary + mixed + stockOnly) }));
  for (const record of records.slice(count - identityHeld)) {
    record.canonical_identity_conflict = { reason: "CANONICAL_IDENTITY_CONFLICT", product_id: record.product.id, variant_id: record.variant.id, default_variant: true, active_explicit_variant_ids: ["9999999"] };
  }
  if (mutate) mutate(records, variants);
  for (let i = variants.length; i < (config.source_baseline.variant_count ?? config.source_baseline.row_count); i++) variants.push({ external_product_id: String(3000000 + i), external_variant_id: String(4000000 + i), external_sku: null, product_handle: `unmapped-${i}`, price: "30.00", shipping_cost: shipping, in_stock: true,
    ...(nativeWhey ? { source_key: `${3000000 + i}:${4000000 + i}`, url: `${config.store_url}/unmapped-${i}`, feed_shipping_cost: shipping } : {}) });
  const reader = require("../lib/shopify-snapshot-reader");
  const { fingerprint } = require("../lib/retailer-offer-sync/artifacts");
  let reads = 0;
  const feedReader = async options => {
    reads++;
    if (sourceFailure && reads === 2) throw new Error("TEST_SOURCE_UNAVAILABLE");
    const rows = structuredClone(variants);
    if (secondDrift === "shipping" && reads === 2) rows[0].feed_shipping_cost = "9.99";
    else if (secondDrift === "promotion" && reads === 2) rows[0].price_terms.regular_price = "31.00";
    else if (secondDrift && reads === 2) rows[0].price = "32.00";
    const semantic = fingerprint(rows);
    return { rows, product_count: config.source_baseline.product_count, row_count: rows.length,
      semantic_fingerprint: semantic, captured_at: options.capturedAt,
      diagnostic: { semantic_fingerprint: semantic, captured_at: options.capturedAt, source_url: config.source_url,
        final_http_status: 200, pagination_completed: true, product_count: config.source_baseline.product_count, row_count: rows.length } };
  };
  const engine = compile(nativeJons ? "scripts/jons-offer-refresh.js" : nativeWhey ? "scripts/whey-okay-offer-refresh.js" : "scripts/fit-house-offer-refresh.js", {
    pg: { Client: class { constructor() { throw new Error("Database access is forbidden in this fixture"); } } },
    "@supabase/supabase-js": { createClient() { throw new Error("Supabase access is forbidden in this fixture"); } },
    "./lib/retailer-offer-sync/classifier": seasonal ? { ...classifier, confirmedSeasonalPricesAllowed: () => true } : classifier,
    "./lib/ekm-google-product-feed-reader": { ...require("../lib/ekm-google-product-feed-reader"), readEkmGoogleProductFeed: feedReader },
    "./lib/shopify-snapshot-reader": { ...reader,
      ...(seasonal ? { readShopifySeasonalQuotes: (_snapshot, rows) => seasonal(reads, rows) } : {}),
      async readShopifySnapshot(options) {
        reads++;
        if (sourceFailure && reads === 2) throw new Error("TEST_SOURCE_UNAVAILABLE");
        const rows = structuredClone(variants);
        if (secondDrift && reads === 2) rows[0].price = "32.00";
        return { captured_at: options.capturedAt, products: rows.map(row => ({ id: row.external_product_id, variants: [{ id: row.external_variant_id }] })), fixtureVariants: rows,
          semantic_source_fingerprint: fingerprint(rows), source_diagnostic: { pagination_completed: true, final_http_status: 200 } };
      },
      projectShopifyVariants(snapshot, options = {}) {
        const rows = structuredClone(snapshot.fixtureVariants);
        if (options.shippingCost != null) for (const row of rows) row.shipping_cost = Number(options.shippingCost).toFixed(2);
        return rows;
      },
    },
  }, { ...process.env, RETAILER_REFRESH_PROFILE: nativeWhey || nativeJons ? undefined : profile }, `
module.exports.fixtureValidationRequest=validationRequest;
module.exports.fixtureRoleCall=callback=>{roleCall=callback;};
module.exports.fixtureDryRun=async(state,directory,env,validateRequest=null)=>{
  Object.assign(process.env,env);
  readState=async()=>state;loadEnvironment=()=>{};
  git=(...args)=>args[0]==='branch'?'main':args[0]==='status'?'':env.GITHUB_SHA;
  const requests=[];
  validate=async(run)=>{
    const results=[];
    for(const artifact of run.artifacts){const request=validationRequest(run,artifact);requests.push(request);
      const result=validateRequest?await validateRequest(request):{valid:true,status:'DRY_RUN_VALIDATED',row_count:artifact.rows.length,business_writes:0,control_writes:0};
      results.push({request,result,identity:{test_double:true}});
    }
    return results;
  };
  write=(name,value)=>fs.writeFileSync(path.join(directory,name),JSON.stringify(value));
  const result=await runWithDiagnostic(['--target=production','--mode=dry-run','--isolate-unsafe=true'],{outDir:directory,env});
  return {result,requests};
};
`);
  return { engine, classifier, configuration, state: { records, historical_records: [], counts: { offers: count, mappings: count } }, reads: () => reads, variants };
}

module.exports = { ROOT, compile, classifierFixture, priceWaveFixture };
