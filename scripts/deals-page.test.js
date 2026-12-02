const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

function compileModule(filename, mocks = {}) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  });
  const mod = new Module(filename, module);
  const originalLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent === mod && Object.hasOwn(mocks, request)) return mocks[request];
    if (request.endsWith("/indexabilityLifecycle")) return compileModule(path.join(process.cwd(), "app/lib/indexabilityLifecycle.ts"));
    if (request.endsWith("/lifecycleDataCache")) return { createLifecycleDataLoader: (_path, _version, load) => load };
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    mod._compile(outputText, filename);
  } finally {
    Module._load = originalLoad;
  }
  return mod.exports;
}

const pricing = compileModule(path.join(process.cwd(), "app/lib/pricing.ts"));
const freshness = compileModule(path.join(process.cwd(), "app/lib/offerFreshness.ts"));
const dealsPath = path.join(process.cwd(), "app/lib/dealsPriceIntelligence.ts");

function loadDeals(rows = [], rpcResult = { data: [], error: null }) {
  const builder = { select: () => builder, eq: () => builder, gt: () => builder, order: () => builder, range: () => ({ data: rows, error: null }) };
  return compileModule(dealsPath, {
    "server-only": {},
    react: { cache: (fn) => fn },
    "./offerFreshness": freshness,
    "./pricing": pricing,
    "./supabaseAdmin": { supabaseAdmin: { from: () => builder, rpc: async () => rpcResult } },
  });
}

function rawDropEvidence(overrides = {}) {
  return {
    drop_observation_id: 9001,
    identity_series_id: 501,
    offer_id: 1337,
    retailer_id: 10,
    retailer_slug: "jon-s-supplements",
    retailer_name: "Jon's Supplements",
    product_name: "HR Labs Defib Pre-Workout",
    product_slug: "hr-labs-defib-pre-workout",
    product_brand: "HR Labs",
    product_image: null,
    product_active: true,
    product_merged_into_id: null,
    variant_active: true,
    pack_count: 1,
    size_value: 420,
    size_unit: "g",
    offer_url: "https://jons.example/defib-jelly-bean",
    current_product_price: 27.48,
    current_shipping_cost: 0,
    current_total_price: 27.48,
    current_in_stock: true,
    current_last_checked_at: "2026-10-09T11:00:00.000Z",
    previous_total_price: 35.48,
    drop_total_price: 27.48,
    drop_checked_at: "2026-09-28T10:00:00.000Z",
    drop_observation_date: "2026-09-28",
    drop_evidence_status: "proven",
    drop_anomaly_flags: [],
    first_proven_at: "2026-08-25T10:00:00.000Z",
    distinct_proven_dates: 40,
    prior_stable_dates: 7,
    prior_conflicts: 0,
    subsequent_conflicts: 0,
    offer_series_count: 1,
    identity_matches: true,
    latest_matches: true,
    producer_enabled: true,
    producer_public_use: "eligible-after-separate-approval",
    producer_approved_scope: "reviewed-current-sync",
    release_enabled: true,
    ...overrides,
  };
}

const NOW = new Date("2026-08-24T12:00:00.000Z");
function rawOffer(id, productId, variantId, retailerId, overrides = {}) {
  const product = {
    id: productId, name: `Product ${productId}`, slug: `product-${productId}`,
    brand: "Example", image: null, is_active: true, merged_into_product_id: null,
  };
  const variant = {
    id: variantId, product_id: productId,
    pack_count: 1, size_value: 500, size_unit: "g", is_active: true,
  };
  return {
    id, product_id: productId, retailer_id: retailerId, retailer_product_id: id + 1000,
    price: 20 + retailerId, shipping_cost: 0, in_stock: true,
    last_checked_at: "2026-08-24T11:00:00.000Z", url: `https://retailer.example/${id}`,
    retailer: { id: retailerId, name: `Retailer ${retailerId}`, slug: `retailer-${retailerId}` },
    product,
    retailer_product: { id: id + 1000, product_id: productId, product_variant_id: variantId, external_product_id: `product-${productId}`, external_variant_id: `variant-${variantId}`, product_variant: variant },
    ...overrides,
  };
}

test("selector fails closed unless identity, exact pack, freshness and delivered price agree", () => {
  const deals = loadDeals();
  const rows = [
    rawOffer(1, 1, 101, 1),
    rawOffer(2, 1, 101, 2),
    rawOffer(3, 2, 201, 1),
    rawOffer(4, 2, 202, 2),
    rawOffer(5, 3, 301, 1),
    rawOffer(6, 3, 301, 2, { shipping_cost: null }),
    rawOffer(7, 4, 401, 1),
    rawOffer(8, 4, 401, 2, { last_checked_at: "2026-08-23T11:59:59.000Z" }),
    rawOffer(9, 5, 501, 1),
    rawOffer(10, 5, 501, 2, { retailer_product: { id: 1010, product_id: 999, product_variant_id: 501, external_product_id: "p", external_variant_id: "v", product_variant: { id: 501, product_id: 5, pack_count: 1, size_value: 500, size_unit: "g", is_active: true } } }),
  ];
  const result = deals.normalizeDeals(rows, NOW);
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "1");
  assert.equal(result[0].retailerCount, 2);
  assert.equal(result[0].packLabel, "500g");
});

test("one product selects one deterministic exact variant and one lowest offer per retailer", () => {
  const deals = loadDeals();
  const rows = deals.normalizeDeals([
    rawOffer(11, 1, 101, 1, { price: 25 }),
    rawOffer(12, 1, 101, 1, { price: 20 }),
    rawOffer(13, 1, 101, 2, { price: 22 }),
    rawOffer(14, 1, 102, 1, { price: 15 }),
    rawOffer(15, 1, 102, 2, { price: 16 }),
  ], NOW);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].offerCount, 2);
  assert.equal(rows[0].variantId, "102");
  assert.equal(rows[0].bestOffer.id, "14");
});

test("gate counts every qualifying exact-variant offer before one-row product reduction", () => {
  const deals = loadDeals();
  const result = deals.buildDealsResult([
    rawOffer(21, 1, 101, 1), rawOffer(22, 1, 101, 2),
    rawOffer(23, 1, 102, 1), rawOffer(24, 1, 102, 2),
  ], NOW);
  assert.equal(result.rows.length, 1);
  assert.equal(result.summary.qualifyingOffers, 4);
  assert.equal(result.summary.productsWithMultipleFreshRetailers, 1);
});

test("readiness gate requires 12 products, 30 offers, 4 retailers and two retailers per row", () => {
  const { DEALS_INDEX_GATE, evaluateDealsIndexability } = loadDeals();
  assert.deepEqual(DEALS_INDEX_GATE, { minimumProducts: 12, minimumOffers: 30, minimumRetailers: 4, minimumRetailersPerProduct: 2 });
  const summary = { visibleProducts: 12, qualifyingOffers: 30, freshRetailers: 4, productsWithMultipleFreshRetailers: 12, latestOfferCheckedAt: null };
  assert.equal(evaluateDealsIndexability(summary, true).indexable, true);
  assert.equal(evaluateDealsIndexability({ ...summary, visibleProducts: 11, productsWithMultipleFreshRetailers: 11 }, true).indexable, false);
  assert.equal(evaluateDealsIndexability({ ...summary, qualifyingOffers: 29 }, true).indexable, false);
  assert.equal(evaluateDealsIndexability(summary, false).indexable, false);
});

test("automatic Stage 3 selector accepts new proven offers without a product allowlist but publishes only released retailers", () => {
  const deals = loadDeals();
  assert.equal(deals.isVerifiedPriceDropsEnabled({ SEO15_STAGE3_ENABLED: "true" }), true);
  assert.equal(deals.isVerifiedPriceDropsEnabled({ SEO15_STAGE3_ENABLED: "TRUE" }), false);
  assert.equal(deals.isPriceDropCandidateMonitorEnabled({ SEO15_STAGE3_MONITOR_ENABLED: "true" }), true);
  assert.equal(deals.isPriceDropCandidateMonitorEnabled({ SEO15_STAGE3_MONITOR_ENABLED: "TRUE" }), false);

  const rows = deals.normalizeVerifiedPriceDrops([
    rawDropEvidence(),
    rawDropEvidence({ drop_observation_id: 9002, identity_series_id: 502, offer_id: 1339 }),
    rawDropEvidence({ drop_observation_id: 9003, identity_series_id: 503, offer_id: 1401 }),
    rawDropEvidence({ drop_observation_id: 9004, identity_series_id: 504, offer_id: 991, retailer_id: 9, retailer_slug: "fit-house", retailer_name: "Fit House", producer_approved_scope: "approved-286", release_enabled: false }),
  ], new Date("2026-10-09T12:00:00.000Z"));
  assert.deepEqual(rows.map((row) => row.offer.id), ["1337", "1339", "1401"]);
  assert.equal(rows[0].savingAmount, 8);
  assert.equal(rows[0].savingPercent, 22.5);
});

test("candidate inventory recomputes safe counts and fails closed on an invalid envelope", () => {
  const deals = loadDeals();
  const raw = {
    schema_version: 1,
    kind: "seo15-stage3-candidate-inventory",
    captured_at: "2026-10-09T12:00:00.000Z",
    database_writes: 0,
    candidates: [
      rawDropEvidence(),
      rawDropEvidence({ drop_observation_id: 9004, identity_series_id: 504, offer_id: 991, retailer_id: 9, retailer_slug: "fit-house", retailer_name: "Fit House", producer_approved_scope: "approved-286", release_enabled: false }),
    ],
  };
  const inventory = deals.normalizePriceDropCandidateInventory(raw, new Date("2026-10-09T12:00:00.000Z"));
  assert.equal(inventory.available, true);
  assert.equal(inventory.candidateCount, 2);
  assert.equal(inventory.releasedCandidateCount, 1);
  assert.equal(inventory.awaitingRetailerApprovalCount, 1);
  assert.equal(deals.normalizePriceDropCandidateInventory({ ...raw, database_writes: 1 }).error, true);
});

test("candidate inventory accepts exact penny totals without floating-point rejection", () => {
  const deals = loadDeals();
  const candidates = deals.normalizePriceDropCandidates([
    rawDropEvidence({
      current_product_price: 23.49,
      current_shipping_cost: 3.99,
      current_total_price: 27.48,
      drop_total_price: 27.48,
    }),
  ], new Date("2026-10-09T12:00:00.000Z"));
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].offer.deliveredPrice.totalPrice, 27.48);
});

test("verified drops fail closed for every historical, identity and current-state guard", () => {
  const deals = loadDeals();
  const invalid = [
    { previous_total_price: 29 },
    { distinct_proven_dates: 2 },
    { first_proven_at: "2026-10-01T10:00:00.000Z" },
    { prior_stable_dates: 6 },
    { prior_conflicts: 1 },
    { subsequent_conflicts: 1 },
    { offer_series_count: 2 },
    { identity_matches: false },
    { latest_matches: false },
    { drop_evidence_status: "quarantined" },
    { drop_anomaly_flags: ["RAPID_REVERSAL"] },
    { current_in_stock: false },
    { current_last_checked_at: "2026-10-08T11:59:59.000Z" },
    { current_total_price: 28.48 },
    { producer_enabled: false },
    { producer_public_use: "owner-deferred" },
    { producer_approved_scope: "" },
  ];
  for (const override of invalid) {
    assert.deepEqual(
      deals.normalizeVerifiedPriceDrops([rawDropEvidence(override)], new Date("2026-10-09T12:00:00.000Z")),
      [],
      JSON.stringify(override)
    );
  }
});

test("Stage 3 database boundary is read-only, exact-scope and unavailable to public roles", () => {
  const migration = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/20261009140000_add_seo15_bounded_stage3_evidence.sql"), "utf8");
  const rollback = fs.readFileSync(path.join(process.cwd(), "supabase/rollbacks/20261009140000_add_seo15_bounded_stage3_evidence.sql"), "utf8");
  assert.match(migration, /stable\s+security definer/i);
  assert.match(migration, /s\.retailer_id=10 and s\.offer_id in \(1337,1339\)/i);
  assert.match(migration, /o\.id in \(1337,1339\) and o\.retailer_id<>10/i);
  assert.match(migration, /v_environment not in \('STAGING','PRODUCTION'\)/i);
  assert.match(migration, /v_environment='PRODUCTION' and v_scope_count<>2/i);
  assert.match(migration, /revoke all on function public\.get_seo15_bounded_stage3_evidence\(\) from public,anon,authenticated,service_role/i);
  assert.match(migration, /grant execute on function public\.get_seo15_bounded_stage3_evidence\(\) to service_role/i);
  assert.doesNotMatch(migration, /\b(insert|update|delete|truncate)\s+(into\s+|from\s+)?public\./i);
  assert.match(rollback, /drop function if exists public\.get_seo15_bounded_stage3_evidence\(\)/i);
});

test("automatic candidate inventory has one source-level release gate and no offer allowlist", () => {
  const migration = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/20261009160000_add_seo15_automatic_candidate_inventory.sql"), "utf8");
  const rollback = fs.readFileSync(path.join(process.cwd(), "supabase/rollbacks/20261009160000_add_seo15_automatic_candidate_inventory.sql"), "utf8");
  assert.match(migration, /create table public\.seo15_stage3_retailer_releases/i);
  assert.match(migration, /jons-stage3-automatic-candidates-v1/i);
  assert.match(migration, /where pop\.enabled and pop\.public_use='eligible-after-separate-approval'/i);
  assert.match(migration, /current_last_checked_at>=clock_timestamp\(\)-interval '24 hours'/i);
  assert.match(migration, /released_candidate_count/i);
  assert.match(migration, /awaiting_retailer_approval_count/i);
  assert.doesNotMatch(migration, /s\.offer_id in \(/i);
  assert.match(migration, /revoke all on table public\.seo15_stage3_retailer_releases from public,anon,authenticated,service_role/i);
  assert.match(migration, /grant execute on function public\.get_seo15_stage3_candidate_inventory\(\) to service_role/i);
  assert.match(rollback, /drop function if exists public\.get_seo15_stage3_candidate_inventory\(\)/i);
  assert.match(rollback, /drop table if exists public\.seo15_stage3_retailer_releases/i);
});

test("automatic candidate inventory computes shared price evidence once without widening access", () => {
  const migration = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/20261009180000_optimize_seo15_candidate_inventory.sql"), "utf8");
  const rollback = fs.readFileSync(path.join(process.cwd(), "supabase/rollbacks/20261009180000_optimize_seo15_candidate_inventory.sql"), "utf8");
  const decreases = migration.match(/decreases as \(\s*([\s\S]*?)\s*\),\s*evaluated as \(/i)?.[1] || "";
  assert.match(migration, /md5\(pg_get_functiondef\('public\.get_seo15_stage3_candidate_inventory\(\)'::regprocedure\)\)/i);
  assert.match(migration, /1a31e849bb0a81a5d9a509edc64c473d/i);
  assert.match(migration, /ordered_prices as materialized/i);
  assert.match(migration, /series_stats as materialized/i);
  assert.match(migration, /select ph\.\*,s\.offer_series_count/i);
  assert.doesNotMatch(decreases, /join eligible_series/i);
  assert.match(migration, /revoke all on function public\.get_seo15_stage3_candidate_inventory\(\) from public,anon,authenticated,service_role/i);
  assert.match(migration, /grant execute on function public\.get_seo15_stage3_candidate_inventory\(\) to service_role/i);
  assert.doesNotMatch(migration, /\b(insert|update|delete|truncate)\s+(into\s+|from\s+)?public\./i);
  assert.match(migration, /notify pgrst,'reload schema'/i);
  assert.match(rollback, /select op\.\*,s\.offer_series_count/i);
  assert.match(rollback, /join eligible_series s on s\.id=op\.identity_series_id/i);
});

test("launch gate remains monitoring evidence and does not control stable base-page indexing", async () => {
  const deals = loadDeals();
  const Link = ({ href, children, ...props }) => React.createElement("a", { href: typeof href === "string" ? href : "#", ...props }, children);
  for (const visibleProducts of [12, 11, 5, 0]) {
    const result = {
      ...deals.emptyDealsResult(false),
      summary: {
        visibleProducts,
        qualifyingOffers: visibleProducts * 2,
        freshRetailers: visibleProducts ? 2 : 0,
        productsWithMultipleFreshRetailers: visibleProducts,
        latestOfferCheckedAt: null,
      },
    };
    const page = compileModule(path.join(process.cwd(), "app/deals/page.tsx"), {
      next: {}, "next/link": { __esModule: true, default: Link },
      "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
      "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
      "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => null },
      "../lib/pricing": pricing,
      "../lib/dealsPriceIntelligence": { ...deals, getCachedDeals: async () => result },
    });
    assert.deepEqual((await page.generateMetadata()).robots, { index: true, follow: true });
    assert.deepEqual((await page.generateMetadata({ searchParams: Promise.resolve({ sort: "price" }) })).robots, { index: false, follow: true });
    assert.equal((await page.generateMetadata()).alternates.canonical, "/deals");
  }
});

test("production query is bounded and uses the central offers identity path", async () => {
  const calls = [];
  const builder = new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return name === "range" ? { data: [], error: null } : builder; } });
  const deals = compileModule(dealsPath, {
    "server-only": {}, react: { cache: (fn) => fn }, "./offerFreshness": freshness, "./pricing": pricing,
    "./supabaseAdmin": { supabaseAdmin: { from: (table) => { calls.push(["from", table]); return builder; } } },
  });
  await deals.getDeals();
  assert.ok(calls.some((call) => call[0] === "from" && call[1] === "offers"));
  assert.ok(calls.some((call) => call[0] === "eq" && call[1] === "in_stock" && call[2] === true));
  assert.ok(calls.some((call) => call[0] === "range" && call[1] === 0 && call[2] === 999));
});

test("production query fails closed instead of publishing a truncated maximum result", async () => {
  let pages = 0;
  const fullPage = Array.from({ length: 1000 }, (_, index) => ({ id: index + 1 }));
  const builder = { select: () => builder, eq: () => builder, gt: () => builder, order: () => builder, range: () => { pages += 1; return { data: fullPage, error: null }; } };
  const deals = compileModule(dealsPath, {
    "server-only": {}, react: { cache: (fn) => fn }, "./offerFreshness": freshness, "./pricing": pricing,
    "./supabaseAdmin": { supabaseAdmin: { from: () => builder } },
  });
  const result = await deals.getDeals();
  assert.equal(pages, 10);
  assert.equal(result.error, true);
  assert.equal(result.rows.length, 0);
});

test("page metadata, SSR, schema, sitemap and links use one guarded /deals URL", async () => {
  const deals = loadDeals();
  const raw = [];
  for (let product = 1; product <= 12; product += 1) {
    for (let retailer = 1; retailer <= 3; retailer += 1) raw.push(rawOffer(product * 10 + retailer, product, product * 100, retailer));
  }
  const rows = deals.normalizeDeals(raw, NOW);
  const result = {
    rows,
    summary: { visibleProducts: 12, qualifyingOffers: 36, freshRetailers: 3, productsWithMultipleFreshRetailers: 12, latestOfferCheckedAt: "2026-08-24T11:00:00.000Z" },
    error: false,
  };
  result.summary.freshRetailers = 4;
  const Link = ({ href, children, ...props }) => React.createElement("a", { href: typeof href === "string" ? href : "#", ...props }, children);
  const page = compileModule(path.join(process.cwd(), "app/deals/page.tsx"), {
    next: {}, "next/link": { __esModule: true, default: Link },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => React.createElement("a", { href: "/how-we-compare" }, "Method") },
    "../lib/pricing": pricing,
    "../lib/dealsPriceIntelligence": { ...deals, getCachedDeals: async () => result },
  });
  const metadata = await page.generateMetadata();
  assert.equal(page.dynamic, "force-dynamic");
  assert.equal(metadata.alternates.canonical, "/deals");
  assert.deepEqual(metadata.robots, { index: true, follow: true });
  assert.deepEqual((await page.generateMetadata({ searchParams: Promise.resolve({ sort: "price" }) })).robots, { index: false, follow: true });
  const html = renderToStaticMarkup(React.createElement(page.DealsPageContent, { result }));
  assert.match(html, /Best Supplement Prices Today/);
  assert.match(html, /Lowest compared delivered price/);
  assert.match(html, /same exact variant and pack/);
  assert.match(html, /\/go\/\d+\?source=product_best_offer/);
  assert.doesNotMatch(html, /was price|price drop|save £|lowest ever/i);
  assert.equal(page.isDealsStructuredDataValid(page.buildDealsStructuredData(rows)), true);
  assert.deepEqual(page.buildDealsStructuredData(rows)["@graph"].map((node) => node["@type"]), ["CollectionPage", "ItemList", "BreadcrumbList"]);
  const sitemap = fs.readFileSync(path.join(process.cwd(), "app/sitemap.ts"), "utf8");
  const readiness = fs.readFileSync(path.join(process.cwd(), "app/lib/sitemapReadiness.ts"), "utf8");
  const homeHeader = fs.readFileSync(path.join(process.cwd(), "app/components/HomeHeader.tsx"), "utf8");
  const home = fs.readFileSync(path.join(process.cwd(), "app/page.tsx"), "utf8");
  const whey = fs.readFileSync(path.join(process.cwd(), "app/whey-protein/page.tsx"), "utf8");
  const bars = fs.readFileSync(path.join(process.cwd(), "app/protein-bars/page.tsx"), "utf8");
  assert.equal((sitemap.match(/siteUrl}\/deals/g) || []).length, 1);
  assert.doesNotMatch(readiness, /path: "\/deals"/);
  for (const source of [homeHeader, home, whey, bars]) assert.match(source, /\/deals/);
});

test("query errors abort page rendering instead of returning a false 200/noindex list", async () => {
  const deals = loadDeals();
  const result = deals.emptyDealsResult(true);
  const page = compileModule(path.join(process.cwd(), "app/deals/page.tsx"), {
    next: {}, "next/link": { __esModule: true, default: () => null },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => null },
    "../lib/pricing": pricing,
    "../lib/dealsPriceIntelligence": { ...deals, getCachedDeals: async () => result },
  });
  assert.deepEqual((await page.generateMetadata()).robots, { index: true, follow: true });
  await assert.rejects(page.default(), /Current comparison data is temporarily unavailable for \/deals/);
  assert.throws(() => page.DealsPageContent({ result }), /Current comparison data is temporarily unavailable for \/deals/);
  const errorSource = fs.readFileSync(path.join(process.cwd(), "app/deals/error.tsx"), "utf8");
  assert.match(errorSource, /LifecycleHubError/);
  assert.match(errorSource, /unstable_retry/);
});

test("verified price-drop section stays hidden until enabled and then renders only qualified evidence", () => {
  const deals = loadDeals();
  const drop = deals.normalizeVerifiedPriceDrops([rawDropEvidence()], new Date("2026-10-09T12:00:00.000Z"))[0];
  const Link = ({ href, children, ...props }) => React.createElement("a", { href: typeof href === "string" ? href : "#", ...props }, children);
  const page = compileModule(path.join(process.cwd(), "app/deals/page.tsx"), {
    next: {}, "next/link": { __esModule: true, default: Link },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => null },
    "../lib/pricing": pricing,
    "../lib/dealsPriceIntelligence": { ...deals, getCachedDeals: async () => deals.emptyDealsResult(false) },
  });
  const base = { ...deals.emptyDealsResult(false), verifiedDrops: [drop] };
  const hidden = renderToStaticMarkup(React.createElement(page.DealsPageContent, { result: base }));
  assert.doesNotMatch(hidden, /Historical evidence/);
  const visible = renderToStaticMarkup(React.createElement(page.DealsPageContent, {
    result: { ...base, verifiedDropsEnabled: true },
  }));
  assert.match(visible, /Historical evidence/);
  assert.match(visible, /Verified price drops/);
  assert.match(visible, /£35\.48/);
  assert.match(visible, /£27\.48/);
  assert.match(visible, /£8\.00 lower \(22\.5%\)/);
  assert.match(visible, /\/go\/1337\?source=deals_verified_drop/);
  assert.doesNotMatch(visible, /lowest-ever/i);
});

test("admin candidate monitor is read-only, gated separately and linked from the existing admin", () => {
  const monitor = fs.readFileSync(path.join(process.cwd(), "app/admin/deals-monitor/page.tsx"), "utf8");
  const admin = fs.readFileSync(path.join(process.cwd(), "app/admin/page.tsx"), "utf8");
  const workflow = fs.readFileSync(path.join(process.cwd(), ".github/workflows/seo15-accrual-audit.yml"), "utf8");
  assert.match(admin, /href="\/admin\/deals-monitor"/);
  assert.match(monitor, /requireAdminPage\(\)/);
  assert.match(monitor, /isPriceDropCandidateMonitorEnabled\(\)/);
  assert.match(monitor, /loadPriceDropCandidateInventory\(\)/);
  assert.match(monitor, /Waiting for retailer approval/);
  assert.doesNotMatch(monitor, /<form|action=|update\(|insert\(|delete\(/i);
  assert.match(workflow, /cron: "23 7 \* \* \*"/);
  assert.match(workflow, /vars\.SEO15_CANDIDATE_MONITOR_ENABLED == 'true'/);
  assert.match(workflow, /environment: production-readonly/);
});


function cachedDealsFixture(t, initialRows) {
  const NativeDate = Date;
  let clock = NOW.getTime(), records = initialRows, failure = false, failureFrom = Infinity, reads = 0;
  global.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return clock; }
  };
  t.after(() => { global.Date = NativeDate; });
  const entries = new Map();
  const lifecycle = compileModule(path.join(process.cwd(), "app/lib/lifecycleDataCache.ts"), {
    "next/cache": { unstable_cache: (read, keys) => async (...args) => {
      const key = JSON.stringify([keys, args]);
      if (!entries.has(key)) entries.set(key, JSON.parse(JSON.stringify(await read(...args))));
      return structuredClone(entries.get(key));
    } },
  });
  const builder = { select: () => builder, eq: () => builder, gt: () => builder, order: () => builder,
    range: (start, end) => { reads++; return failure || start >= failureFrom ? { data: null, error: Error("TEST ONLY read failed") } : { data: records.slice(start, end + 1), error: null }; } };
  const deals = compileModule(dealsPath, { "server-only": {}, react: { cache: fn => fn },
    "./lifecycleDataCache": lifecycle, "./offerFreshness": freshness, "./pricing": pricing,
    "./supabaseAdmin": { supabaseAdmin: { from: () => builder, rpc: async () => ({ data: [], error: null }) } } });
  return { deals, entries, read: () => deals.getCachedDeals(), reads: () => reads,
    at: value => { clock = NativeDate.parse(value); }, rows: value => { records = value; }, fail: value => { failure = value; }, failFrom: value => { failureFrom = value; } };
}

function renderCachedDeals(result) {
  const page = compileModule(path.join(process.cwd(), "app/deals/page.tsx"), {
    "next/link": { __esModule: true, default: ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children) },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => null },
    "../lib/pricing": pricing, "../lib/dealsPriceIntelligence": { getCachedDeals: async () => result },
  });
  return { html: renderToStaticMarkup(React.createElement(page.DealsPageContent, { result })), schema: page.buildDealsStructuredData(result.rows) };
}

test("cached comparisons expire at request time with exact variant, price, count and raw summary reselection", async t => {
  const expires = "2026-08-23T12:30:00Z";
  const rows = [rawOffer(1, 1, 101, 1, { price: 10, last_checked_at: expires }), rawOffer(2, 1, 101, 2, { price: 20 }), rawOffer(3, 1, 101, 3, { price: 30 }),
    rawOffer(4, 2, 201, 1, { last_checked_at: expires }), rawOffer(5, 2, 201, 2),
    rawOffer(6, 3, 301, 1, { price: 12, last_checked_at: expires }), rawOffer(7, 3, 301, 2),
    rawOffer(8, 3, 302, 1, { price: 40 }), rawOffer(9, 3, 302, 2, { price: 41 }),
    rawOffer(10, 3, 301, 3), rawOffer(11, 3, 302, 3, { price: 42 })];
  const f = cachedDealsFixture(t, rows);
  const initial = await f.read();
  assert.equal(initial.rows.length, 3); assert.equal(initial.rows.find(r => r.id === "3").variantId, "301");
  assert.equal(initial.summary.qualifyingOffers, 11);
  f.at("2026-08-24T12:30:00Z"); assert.equal((await f.read()).rows[0].bestOffer.id, "1");
  f.at("2026-08-24T12:30:00.001Z");
  const current = await f.read();
  assert.equal(f.reads(), 1); assert.equal(current.rows.length, 2);
  assert.equal(current.rows.find(r => r.id === "1").bestOffer.id, "2");
  assert.equal(current.rows.find(r => r.id === "1").retailerCount, 2);
  assert.equal(current.rows.find(r => r.id === "3").variantId, "302");
  assert.equal(current.summary.qualifyingOffers, 7); assert.equal(current.summary.freshRetailers, 3);
  const rendered = renderCachedDeals(current);
  assert.equal(rendered.schema["@graph"].find(x => x["@type"] === "ItemList").numberOfItems, 2);
  assert.doesNotMatch(rendered.html, /Product 2/);
  assert.equal(rendered.html.includes("/go/1?"), false);
  assert.match(rendered.html, /2 products, 7 qualifying offers and 3 retailers/);
});

test("cached source retains alternative offers from the same retailer and truthful best-offer check times", async t => {
  const f = cachedDealsFixture(t, [rawOffer(1, 1, 101, 1, { price: 10, last_checked_at: "2026-08-23T12:10:00Z" }),
    rawOffer(2, 1, 101, 1, { price: 15, last_checked_at: "2026-08-24T09:00:00Z" }), rawOffer(3, 1, 101, 2)]);
  assert.equal((await f.read()).summary.qualifyingOffers, 3);
  f.at("2026-08-24T12:11:00Z"); const result = await f.read();
  assert.equal(result.rows[0].bestOffer.id, "2"); assert.equal(result.rows[0].retailerCount, 2);
  assert.equal(result.rows[0].lastCheckedAt, "2026-08-24T11:00:00.000Z");
  assert.match(renderCachedDeals(result).html, /Offer checked 2026-08-24T09:00:00Z/);
});

test("GBP28.76 versus GBP19.95 incident obeys bounded snapshot rollover in actual SSR HTML", async t => {
  const first = rawOffer(41, 67, 739, 1, { price: 24.77, shipping_cost: 3.99 });
  const second = rawOffer(1990, 67, 739, 2, { price: 24.99, shipping_cost: 4.99 });
  const f = cachedDealsFixture(t, [first, second]);
  assert.equal((await f.read()).rows[0].bestOffer.deliveredPrice.totalPrice, 28.76);
  f.rows([first, second, rawOffer(4734, 67, 739, 3, { price: 19.95, shipping_cost: 0, last_checked_at: "2026-08-24T12:15:00Z" })]);
  f.at("2026-08-24T12:59:59.999Z");
  const previous = await f.read(); assert.equal(previous.rows[0].retailerCount, 2);
  assert.equal(previous.rows[0].bestOffer.id, "41"); assert.equal(f.reads(), 1);
  assert.match(renderCachedDeals(previous).html, /Comparisons refresh within an hour/);
  f.at("2026-08-24T13:00:00Z"); const current = await f.read(); const rendered = renderCachedDeals(current);
  assert.equal(f.reads(), 2); assert.equal(current.rows[0].bestOffer.id, "4734");
  assert.equal(current.rows[0].bestOffer.deliveredPrice.totalPrice, 19.95);
  assert.equal(current.rows[0].retailerCount, 3); assert.equal(current.summary.qualifyingOffers, 3);
  assert.match(rendered.html, /19\.95/); assert.ok(rendered.html.includes("/go/4734?source=product_best_offer"));
  assert.match(rendered.html, /3 recently checked retailers/);
});

test("rollover rejects stock, unknown delivery and invalid timestamps without caching partial failures", async t => {
  const a = rawOffer(1, 1, 101, 1), b = rawOffer(2, 1, 101, 2);
  const f = cachedDealsFixture(t, [a, b]); await f.read();
  f.rows([{ ...a, in_stock: false }, b, rawOffer(3, 1, 101, 3, { shipping_cost: null }),
    rawOffer(4, 1, 101, 4, { last_checked_at: "unknown" }), rawOffer(5, 1, 101, 5, { last_checked_at: null }),
    rawOffer(6, 1, 101, 6, { last_checked_at: "2026-08-25T00:00:00Z" })]);
  f.at("2026-08-24T13:00:00Z"); const empty = await f.read(); assert.equal(empty.rows.length, 0); assert.equal(empty.error, false);
  assert.equal(empty.summary.qualifyingOffers, 0); assert.match(renderCachedDeals(empty).html, /No comparisons meet/);
  f.at("2026-08-24T14:00:00Z"); f.fail(true);
  await assert.rejects(f.read(), /temporarily unavailable/); const count = f.entries.size;
  f.fail(false); f.rows([a, b]); assert.equal((await f.read()).rows.length, 1); assert.equal(f.entries.size, count + 1);
  // A partial second page must be rejected too; no first-page snapshot survives.
  f.at("2026-08-24T15:00:00Z"); f.rows(Array.from({ length: 1000 }, (_, i) => rawOffer(i + 100, 1, 101, i % 2 + 1)));
  f.failFrom(1000); const beforePartial = f.entries.size;
  await assert.rejects(f.read(), /temporarily unavailable/); assert.equal(f.entries.size, beforePartial);
  f.failFrom(Infinity); f.rows([a, b]); assert.equal((await f.read()).rows.length, 1);
  f.at("2026-08-24T16:00:00Z");
  f.rows([{ ...a, price: 10, shipping_cost: 20 }, { ...b, price: 19, shipping_cost: 0 }]);
  const delivery = await f.read();
  assert.equal(delivery.rows[0].bestOffer.id, "2");
  assert.equal(delivery.rows[0].bestOffer.deliveredPrice.totalPrice, 19);
  f.at("2026-08-24T17:00:00Z");
  // Oversized successful source reads fail closed before Next can silently
  // reject cache storage and turn every healthy visitor into a catalogue read.
  f.rows([rawOffer(1, 1, 101, 1, { product: { ...a.product, name: "x".repeat(2000000) } }), b]);
  await assert.rejects(f.read(), /temporarily unavailable/);
  // The source JSON alone fits, but quoting that body in Next's envelope does
  // not. Rejection must still happen before cache storage, without caching it.
  f.rows([rawOffer(1, 1, 101, 1, { product: { ...a.product, name: '"'.repeat(550000) } }), b]);
  await assert.rejects(f.read(), /temporarily unavailable/);
});
