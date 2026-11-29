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
    if (request.endsWith("/categoryControls")) return compileModule(path.join(process.cwd(), "app/lib/categoryControls.ts"));
    if (request.endsWith("/comparisonProductLinks")) return compileModule(path.join(process.cwd(), "app/lib/comparisonProductLinks.ts"));
    if (request.endsWith("/CategoryComparisonControls")) return () => null;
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
const offerFreshness = compileModule(path.join(process.cwd(), "app/lib/offerFreshness.ts"));
const creatineLaunch = compileModule(path.join(process.cwd(), "app/lib/creatineLaunch.ts"), { "./offerFreshness": offerFreshness });
const nutritionMetrics = compileModule(path.join(process.cwd(), "app/lib/nutritionMetrics.ts"));
const categoryComparison = compileModule(path.join(process.cwd(), "app/lib/categoryComparison.ts"), { "./creatineLaunch": creatineLaunch, "./offerFreshness": offerFreshness, "./pricing": pricing });
const categoryDecision = compileModule(path.join(process.cwd(), "app/lib/categoryDecision.ts"));
const comparisonPath = path.join(process.cwd(), "app/lib/massGainerComparison.ts");

function loadComparison(rows = []) {
  const builder = { select: () => builder, eq: () => builder, is: () => builder, gt: () => builder, order: () => builder, range: () => ({ data: rows, error: null }) };
  return compileModule(comparisonPath, {
    react: { cache: (fn) => fn },
    "./categoryComparison": categoryComparison,
    "./categoryComparisonVariants": { resolveCategoryComparisonVariants: async (products) => products },
    "./nutritionMetrics": nutritionMetrics,
    "./offerFreshness": offerFreshness,
    "./supabase": { supabase: { from: () => builder } },
  });
}

const FIXTURE_NOW = new Date("2026-08-11T12:00:00.000Z");
function rawOffer(id, retailerId, overrides = {}) {
  return { id, retailer_product_id: id + 100, price: 30, shipping_cost: 3.99, in_stock: true, last_checked_at: "2026-08-11T11:00:00.000Z", url: `https://retailer.example/${id}`, retailer: { id: retailerId, name: `Retailer ${retailerId}`, slug: `retailer-${retailerId}` }, ...overrides };
}
function rawProduct(id, name, offers = [rawOffer(id * 10, 1)], overrides = {}) {
  return { id, slug: `product-${id}`, name, brand: "Example Nutrition", category: "Mass Gainer", image: null, product_format: "powder", net_weight_g: 2400, net_volume_ml: null, unit_count: null, unit_type: null, serving_count_verified: null, serving_size_g: null, protein_per_serving_g: null, unit_pricing_verified: true, nutrition_verified: false, is_active: true, merged_into_product_id: null, merged_at: null, offers, ...overrides };
}

function loadPage(result) {
  const comparison = loadComparison();
  const Link = ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children);
  return compileModule(path.join(process.cwd(), "app/mass-gainer/page.tsx"), {
    next: {}, "next/link": { __esModule: true, default: Link },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/CategoryDecisionPanel": { __esModule: true, default: ({ answers }) =>
      React.createElement("section", { "data-quick-decision": true },
        answers.map(answer => React.createElement("a", { key: answer.id, href: answer.productUrl }, answer.name))) },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => null },
    "../lib/pricing": pricing, "../lib/categoryDecision": categoryDecision,
    "../lib/massGainerComparison": { ...comparison, getMassGainerComparison: async () => result },
  });
}

function servingProduct({ id = 132, variantId = 1037, weight = 2400, servings = 16,
  size = 150, price = 33.57, shipping = 3.99, variant = {}, offer = {}, product = {} } = {}) {
  return rawProduct(id, `Mass Gainer ${weight}g`, [rawOffer(id * 10, 1, {
    price, shipping_cost: shipping, variant_resolution: "resolved",
    product_variant: { id: variantId, product_id: id, is_active: true,
      size_value: weight, size_unit: "g", pack_count: 1, product_format: "powder", ...variant },
    ...offer,
  })], { net_weight_g: weight, serving_count_verified: servings, serving_size_g: size, ...product });
}

function renderProducts(products) {
  const result = { ...loadComparison().normalizeMassGainerComparison(products, { now: FIXTURE_NOW }), error: false };
  const page = loadPage(result);
  return { result, page, html: renderToStaticMarkup(React.createElement(page.MassGainerPageContent, { result })) };
}

test("approved serving answer is SSR before cards and preserves the existing purchase features", () => {
  const { html } = renderProducts([servingProduct()]);
  const body = "Delivered cost per serving is the full delivered pack price divided by the verified number of servings. Read it alongside the stated grams per serving: different portions do not mean equal calories, protein or training outcomes. Compare the exact flavour and pack; where serving information is missing, we do not estimate it.";
  assert.ok(html.includes(body));
  assert.ok(html.indexOf("How much does a mass gainer serving cost?") < html.indexOf("<article"));
  assert.match(html, /Current Mass Gainer comparison/);
  assert.match(html, /mass-gainer-under-40/);
  assert.match(html, /mass-gainer-vs-whey-protein/);
});

test("two distinct confirmed packs keep existing delivered serving arithmetic and exact destinations", () => {
  const { html, result } = renderProducts([
    servingProduct(),
    servingProduct({ id: 124, variantId: 1754, weight: 6000, servings: 25, size: 240, price: 46.97, shipping: 0 }),
  ]);
  const quick = html.match(/<section data-quick-decision="true">([\s\S]*?)<\/section>/)?.[1];
  assert.ok(quick);
  assert.ok([...quick.matchAll(/href="([^"]+)"/g)].every(m => /\?variant=(1037|1754)$/.test(m[1])));
  const cards = [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map(m => m[1]);
  for (const [id, variant, count, size, delivered, perServing] of [
    [132, 1037, 16, 150, "37.56", "2.35"], [124, 1754, 25, 240, "46.97", "1.88"],
  ]) {
    const card = cards.find(card => card.includes(`/product/product-${id}?variant=${variant}`));
    assert.ok(card, `exact card ${id}`);
    assert.match(card, new RegExp(`Verified servings</dt><dd[^>]*>${count}</dd>`));
    assert.match(card, new RegExp(`Declared serving size</dt><dd[^>]*>${size} g</dd>`));
    assert.ok(card.includes(`£${delivered}`));
    assert.ok(card.includes(`£${perServing}`));
    const hrefs = [...card.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    assert.ok(hrefs.every(href => href === `/product/product-${id}?variant=${variant}`));
    const row = result.rows.find(row => row.id === String(id));
    assert.equal(row.pricePerServing, row.bestOffer.deliveredPrice.totalPrice / count);
    assert.equal(row.productUrl, `/product/product-${id}`, "shared canonical row stays unchanged");
  }
});

test("card destination and serving facts follow the winning offer rather than the first variant", () => {
  const product = servingProduct();
  product.offers.unshift(rawOffer(999, 2, { price: 80, variant_resolution: "resolved",
    product_variant: { id: 888, product_id: 132, is_active: true, size_value: 6000, size_unit: "g" } }));
  const { html, result } = renderProducts([product]);
  assert.equal(result.rows[0].bestOffer.nutritionVariant.id, 1037);
  assert.match(html, /href="\/product\/product-132\?variant=1037"/);
  assert.doesNotMatch(html, /variant=888/);
  assert.match(html, /Verified servings<\/dt><dd[^>]*>16<\/dd>/);
});

test("unknown delivery stays unknown and suppresses delivered serving facts and metrics", () => {
  const { html, result } = renderProducts([servingProduct({ shipping: null })]);
  assert.equal(result.rows[0].pricePerServing, null);
  assert.match(html, /Product price; delivery not known/);
  assert.doesNotMatch(html, /<dt>(?:Verified servings|Declared serving size|Delivered price \/ serving|Cost \/ 25 g protein)<\/dt>/);
  assert.doesNotMatch(html, /Includes known delivery/);
});

test("missing count or portion grams never creates an estimated value", () => {
  const missingCount = renderProducts([servingProduct({ servings: null })]);
  assert.doesNotMatch(missingCount.html, /<dt>(?:Verified servings|Declared serving size|Delivered price \/ serving)<\/dt>/);
  const missingSize = renderProducts([servingProduct({ size: null })]);
  assert.match(missingSize.html, /Verified servings<\/dt><dd[^>]*>16<\/dd>/);
  assert.doesNotMatch(missingSize.html, /<dt>Declared serving size<\/dt>/);
  assert.match(missingSize.html, /£2.35/);
});

test("unresolved, inactive, foreign and invalid variant identities cannot expose verified metrics or guessed links", () => {
  for (const options of [
    { offer: { variant_resolution: "unresolved" } },
    { offer: { variant_resolution: undefined } },
    { offer: { product_variant: null } },
    { variant: { is_active: false } },
    { variant: { product_id: 999 } },
    { variant: { id: "invalid" } },
  ]) {
    const { html } = renderProducts([servingProduct(options)]);
    assert.doesNotMatch(html, /href="[^"]*\?variant=/);
    assert.doesNotMatch(html, /<dt>(?:Verified servings|Declared serving size|Delivered price \/ serving|Delivered price \/ kg|Cost \/ 25 g protein)<\/dt>/);
  }
});

test("a different exact pack cannot inherit the canonical serving denominator", () => {
  const { html, result } = renderProducts([servingProduct({ variant: { size_value: 6000 } })]);
  assert.equal(result.rows[0].verifiedServingCount, null);
  assert.equal(result.rows[0].servingSizeG, null);
  assert.doesNotMatch(html, /<dt>(?:Verified servings|Declared serving size|Delivered price \/ serving)<\/dt>/);
  assert.match(html, /\?variant=1037/);
});

test("empty, stale and load-error states keep old prices and serving claims hidden", async () => {
  for (const products of [[], [servingProduct({ offer: { last_checked_at: "2026-08-10T11:59:59Z" } })]]) {
    const { html } = renderProducts(products);
    assert.doesNotMatch(html, /<dt>(?:Verified servings|Declared serving size|Delivered price \/ serving)<\/dt>/);
    assert.doesNotMatch(html, /How much does a mass gainer serving cost\?/);
    assert.doesNotMatch(html, /£37.56/);
  }
  const empty = loadComparison().normalizeMassGainerComparison([], { now: FIXTURE_NOW });
  const result = { ...empty, error: true }, page = loadPage(result);
  const html = renderToStaticMarkup(React.createElement(page.MassGainerPageContent, { result }));
  assert.match(html, /temporarily unavailable/);
  assert.doesNotMatch(html, /How much does a mass gainer serving cost\?/);
  await assert.rejects(() => page.default(), /mass-gainer/i);
});

test("variant continuation does not change canonical metadata or structured data URLs", async () => {
  const { page, result } = renderProducts([servingProduct()]);
  const metadata = await page.generateMetadata();
  assert.equal(metadata.title, "Compare Mass Gainer Prices UK");
  assert.equal(metadata.alternates.canonical, "/mass-gainer");
  const schema = page.buildMassGainerStructuredData(result.rows);
  assert.equal(schema["@graph"][1].itemListElement[0].url, "https://www.supplementscout.co.uk/product/product-132");
  assert.doesNotMatch(JSON.stringify(schema), /\?variant=/);
});

test("Mass Gainer scope requires exact reviewed category and powder format", () => {
  const { isMassGainerProduct } = loadComparison();
  assert.equal(isMassGainerProduct(rawProduct(1, "Mass Gainer One")), true);
  assert.equal(isMassGainerProduct(rawProduct(2, "Mass Gainer Two", [], { category: "Health Supplements" })), false);
  assert.equal(isMassGainerProduct(rawProduct(3, "Mass Gainer Drink", [], { product_format: "liquid" })), false);
  assert.equal(isMassGainerProduct(rawProduct(4, "Mass Gainer Bar", [], { product_format: "bar" })), false);
  assert.equal(isMassGainerProduct(rawProduct(5, "Mass Gainer Old", [], { is_active: false })), false);
});

test("normalization uses the strict 24-hour window and retailer overlap", () => {
  const { normalizeMassGainerComparison } = loadComparison();
  const products = [
    rawProduct(1, "Mass Gainer One", [rawOffer(10, 1), rawOffer(11, 2)]),
    rawProduct(2, "Mass Gainer Two", [rawOffer(20, 1), rawOffer(21, 2, { last_checked_at: "2026-08-10T11:59:59.000Z" })]),
  ];
  const result = normalizeMassGainerComparison(products, { now: FIXTURE_NOW });
  assert.equal(result.summary.visibleProducts, 2);
  assert.equal(result.summary.freshOffers, 3);
  assert.equal(result.summary.productsWithMultipleFreshRetailers, 1);
});

test("indexability retains the unchanged 3-product, 2-retailer and 20-offer gate", () => {
  const { evaluateMassGainerIndexability, MASS_GAINER_INDEX_GATE } = loadComparison();
  assert.deepEqual(MASS_GAINER_INDEX_GATE, { minimumProductsWithMultipleFreshRetailers: 3, minimumFreshRetailersAcrossComparisons: 2, minimumFreshOffers: 20 });
  const summary = { scopedProducts: 9, visibleProducts: 8, freshOffers: 50, freshRetailers: 3, productsWithOneFreshRetailer: 5, productsWithMultipleFreshRetailers: 3, freshRetailersAcrossComparisons: 3, staleOrUnusableOffersExcluded: 0, latestOfferCheckedAt: "2026-08-11T11:00:00Z" };
  assert.equal(evaluateMassGainerIndexability(summary, true).indexable, true);
  assert.equal(evaluateMassGainerIndexability({ ...summary, productsWithMultipleFreshRetailers: 2 }, true).indexable, false);
});

test("production query stays bounded to exact active Mass Gainer powders", async () => {
  const calls = [];
  const builder = new Proxy({}, { get: (_, name) => (...args) => { calls.push([name, ...args]); return name === "range" ? { data: [], error: null } : builder; } });
  const comparison = compileModule(comparisonPath, { react: { cache: (fn) => fn }, "./categoryComparison": categoryComparison, "./categoryComparisonVariants": { resolveCategoryComparisonVariants: async (products) => products }, "./nutritionMetrics": nutritionMetrics, "./offerFreshness": offerFreshness, "./supabase": { supabase: { from: (table) => { calls.push(["from", table]); return builder; } } } });
  await comparison.getMassGainerComparison();
  assert.ok(calls.some((row) => row[0] === "eq" && row[1] === "category" && row[2] === "Mass Gainer"));
  assert.ok(calls.some((row) => row[0] === "eq" && row[1] === "product_format" && row[2] === "powder"));
  assert.ok(calls.some((row) => row[0] === "range" && row[1] === 0 && row[2] === 999));
});

test("page metadata, SSR, structured data and discovery links use one canonical", async () => {
  const comparison = loadComparison();
  const normalized = comparison.normalizeMassGainerComparison([rawProduct(1, "Mass Gainer One", [rawOffer(10, 1), rawOffer(11, 2)])], { now: FIXTURE_NOW });
  const result = { ...normalized, error: false };
  const Link = ({ href, children, ...props }) => React.createElement("a", { href: typeof href === "string" ? href : "#", ...props }, children);
  const page = compileModule(path.join(process.cwd(), "app/mass-gainer/page.tsx"), {
    next: {}, "next/link": { __esModule: true, default: Link },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/CategoryDecisionPanel": { __esModule: true, default: ({ answers }) => answers.length ? React.createElement("section", null, `Quick decision ${answers.length}`) : null },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => React.createElement("a", { href: "/how-we-compare" }, "Method") },
    "../lib/pricing": pricing,
    "../lib/categoryDecision": categoryDecision,
    "../lib/massGainerComparison": { ...comparison, getMassGainerComparison: async () => result },
  });
  const metadata = await page.generateMetadata();
  assert.equal(metadata.alternates.canonical, "/mass-gainer");
  const html = renderToStaticMarkup(React.createElement(page.MassGainerPageContent, { result }));
  assert.match(html, /Compare Mass Gainer Prices UK/);
  assert.match(html, /coverage-first price comparison, not a ranking/);
  assert.match(html, /checked within 24 hours/);
  const schema = page.buildMassGainerStructuredData(result.rows);
  assert.deepEqual(schema["@graph"].map((node) => node["@type"]), ["CollectionPage", "ItemList", "BreadcrumbList"]);
  const sitemap = fs.readFileSync(path.join(process.cwd(), "app/sitemap.ts"), "utf8");
  const home = fs.readFileSync(path.join(process.cwd(), "app/page.tsx"), "utf8");
  const whey = fs.readFileSync(path.join(process.cwd(), "app/whey-protein/page.tsx"), "utf8");
  assert.equal(sitemap.split('${siteUrl}/mass-gainer`').length - 1, 1);
  assert.match(home, /Mass gainer", href: "\/mass-gainer"/);
  assert.match(whey, /href="\/mass-gainer"/);
});
