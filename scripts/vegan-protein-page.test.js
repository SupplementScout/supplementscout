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
const proteinTaxonomy = compileModule(path.join(process.cwd(), "app/lib/proteinTaxonomy.ts"));
const proteinEligibility = compileModule(path.join(process.cwd(), "app/lib/proteinEligibility.ts"));
const proteinSubtypes = compileModule(
  path.join(process.cwd(), "app/lib/proteinSubtypes.ts"),
  { "./proteinTaxonomy": proteinTaxonomy }
);
const categoryComparison = compileModule(path.join(process.cwd(), "app/lib/categoryComparison.ts"), {
  "./creatineLaunch": creatineLaunch,
  "./offerFreshness": offerFreshness,
  "./pricing": pricing,
});
const categoryDecision = compileModule(path.join(process.cwd(), "app/lib/categoryDecision.ts"));
const comparisonProductLinks = compileModule(path.join(process.cwd(), "app/lib/comparisonProductLinks.ts"));
const comparisonPath = path.join(process.cwd(), "app/lib/veganProteinComparison.ts");
const pagePath = path.join(process.cwd(), "app/vegan-protein/page.tsx");
const FIXTURE_NOW = new Date("2026-08-04T12:00:00.000Z");

function rawOffer(id, retailerId, overrides = {}) {
  return {
    id,
    retailer_product_id: id + 100,
    price: 25,
    shipping_cost: 3.99,
    in_stock: true,
    last_checked_at: "2026-08-04T11:00:00.000Z",
    url: `https://retailer.example/${id}`,
    retailer: { id: retailerId, name: `Retailer ${retailerId}`, slug: `retailer-${retailerId}` },
    retailer_product: { external_name: "Example Vegan Protein 1kg" },
    ...overrides,
  };
}

function rawProduct(id, name = "Example Vegan Protein 1kg", offers = [rawOffer(id * 10, 1)], overrides = {}) {
  return {
    id,
    slug: `product-${id}`,
    name,
    brand: "Example Nutrition",
    category: "Protein",
    image: null,
    product_format: "powder",
    net_weight_g: 1000,
    net_volume_ml: null,
    unit_count: null,
    unit_type: null,
    serving_count_verified: 40,
    serving_size_g: 25,
    protein_per_serving_g: 20,
    unit_pricing_verified: true,
    nutrition_verified: true,
    is_active: true,
    merged_into_product_id: null,
    merged_at: null,
    offers,
    ...overrides,
  };
}

function loadComparison(mockSupabase = {}) {
  return compileModule(comparisonPath, {
    react: { cache: (fn) => fn },
    "./categoryComparison": categoryComparison,
    "./categoryComparisonVariants": { resolveCategoryComparisonVariants: async (products) => products },
    "./nutritionMetrics": nutritionMetrics,
    "./offerFreshness": offerFreshness,
    "./proteinTaxonomy": proteinTaxonomy,
    "./proteinEligibility": proteinEligibility,
    "./proteinSubtypes": proteinSubtypes,
    "./supabase": { supabase: mockSupabase },
  });
}

function fixtureResult() {
  const comparison = loadComparison();
  return {
    ...comparison.normalizeVeganProteinComparison([
      rawProduct(1),
      rawProduct(2, "Example Plant-Based Protein 900g", [rawOffer(21, 1), rawOffer(22, 2)]),
    ], { now: FIXTURE_NOW }),
    error: false,
  };
}

function Link({ href, children, ...props }) {
  return React.createElement("a", { href: typeof href === "string" ? href : href.pathname, ...props }, children);
}

function loadPage(result = fixtureResult()) {
  const comparison = loadComparison();
  return compileModule(pagePath, {
    "next/link": { __esModule: true, default: Link },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/CategoryDecisionPanel": { __esModule: true, default: ({ answers }) => React.createElement("section", null, "Quick decision", ...answers.map((answer) => React.createElement("a", { key: answer.id, href: answer.productUrl }, answer.name))) },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => null },
    "../lib/pricing": pricing,
    "../lib/comparisonProductLinks": comparisonProductLinks,
    "../lib/categoryDecision": categoryDecision,
    "../lib/veganProteinComparison": {
      getVeganProteinComparison: async () => result,
      evaluateVeganProteinIndexability: comparison.evaluateVeganProteinIndexability,
      VEGAN_PROTEIN_INDEX_GATE: comparison.VEGAN_PROTEIN_INDEX_GATE,
    },
  });
}

test("reviewed scope requires explicit plant protein and rejects food or animal conflicts", () => {
  const { isVeganProteinProduct } = loadComparison();
  for (const name of ["Example Vegan Protein 1kg", "Plant-Based Protein 900g", "Pea Protein Powder 1kg", "Rice Protein 500g", "Hemp Protein 750g"]) {
    assert.equal(isVeganProteinProduct(rawProduct(1, name)), true, name);
  }
  for (const name of ["Vegan Protein Bar 55g", "Plant Protein Cookie", "Vegan Meal Protein 1kg", "Vegan Whey Protein 1kg", "Plant Collagen Protein 500g"]) {
    assert.equal(isVeganProteinProduct(rawProduct(1, name)), false, name);
  }
  assert.equal(isVeganProteinProduct(rawProduct(1, "Vegan Protein 1kg", [rawOffer(1, 1, { retailer_product: { external_name: "Vegan Whey Protein" } })])), false);
  assert.equal(isVeganProteinProduct(rawProduct(1, "Vegan Protein Drink", [], { product_format: "liquid" })), false);
});

test("normalization keeps fresh mapped offers and counts distinct retailer overlap", () => {
  const { isVeganProteinOfferFresh, normalizeVeganProteinComparison } = loadComparison();
  assert.equal(isVeganProteinOfferFresh("2026-08-03T12:00:00.000Z", FIXTURE_NOW), true);
  assert.equal(isVeganProteinOfferFresh("2026-08-03T11:59:59.999Z", FIXTURE_NOW), false);
  const result = normalizeVeganProteinComparison([
    rawProduct(1, undefined, [rawOffer(10, 1), rawOffer(11, 2), rawOffer(12, 2)]),
    rawProduct(2, undefined, [rawOffer(20, 1), rawOffer(21, 2, { last_checked_at: "2026-08-03T11:59:59Z" })]),
  ], { now: FIXTURE_NOW });
  assert.equal(result.summary.visibleProducts, 2);
  assert.equal(result.summary.freshOffers, 4);
  assert.equal(result.summary.productsWithMultipleFreshRetailers, 1);
});

test("indexability uses the unchanged shared quality gate", () => {
  const comparison = loadComparison();
  assert.deepEqual(comparison.VEGAN_PROTEIN_INDEX_GATE, {
    minimumProductsWithMultipleFreshRetailers: 3,
    minimumFreshRetailersAcrossComparisons: 2,
    minimumFreshOffers: 20,
  });
  const summary = { ...fixtureResult().summary, freshOffers: 20, productsWithMultipleFreshRetailers: 3, freshRetailersAcrossComparisons: 2 };
  assert.deepEqual(comparison.evaluateVeganProteinIndexability(summary, true), { indexable: true, blockers: [] });
  assert.equal(comparison.evaluateVeganProteinIndexability({ ...summary, productsWithMultipleFreshRetailers: 2 }, true).indexable, false);
});

test("production query is bounded to explicit plant identity candidates", async () => {
  const calls = [];
  let page = 0;
  const query = {};
  for (const method of ["select", "eq", "is", "or", "gt", "order"]) query[method] = (...args) => { calls.push([method, ...args]); return query; };
  query.range = (...args) => {
    calls.push(["range", ...args]);
    const data = page++ === 0
      ? Array.from({ length: 1000 }, (_, index) => rawProduct(index + 1))
      : [];
    return Promise.resolve({ data, error: null });
  };
  await loadComparison({ from: () => query }).getVeganProteinComparison();
  assert.ok(calls.some((call) => call[0] === "or" && String(call[1]).includes("name.ilike.%vegan%")));
  assert.ok(calls.some((call) => call[0] === "range" && call[1] === 0 && call[2] === 999));
  assert.ok(calls.some((call) => call[0] === "range" && call[1] === 1000 && call[2] === 1999));
});

test("live-verified metadata is stable and uses one canonical", async () => {
  const ready = fixtureResult();
  ready.summary = { ...ready.summary, freshOffers: 20, productsWithMultipleFreshRetailers: 3, freshRetailersAcrossComparisons: 2 };
  const metadata = await loadPage(ready).generateMetadata();
  assert.equal(metadata.alternates.canonical, "/vegan-protein");
  assert.deepEqual(metadata.robots, { index: true, follow: true });
  assert.deepEqual((await loadPage({ ...ready, error: true }).generateMetadata()).robots, { index: true, follow: true });
});

test("server HTML and structured data explain the reviewed boundary", () => {
  const page = loadPage();
  const result = fixtureResult();
  const html = renderToStaticMarkup(React.createElement(page.VeganProteinPageContent, { result }));
  assert.match(html, /Compare Vegan Protein Prices UK/);
  assert.match(html, /Reviewed inclusion boundary/);
  assert.match(html, /Bars, bites, cookies, snacks/);
  assert.match(html, /checked within 24 hours/);
  assert.match(html, /not a ranking of taste, formulation/i);
  const schema = page.buildVeganProteinStructuredData(result.rows);
  assert.deepEqual(schema["@graph"].map((item) => item["@type"]), ["CollectionPage", "ItemList", "BreadcrumbList"]);
  assert.equal(JSON.stringify(schema).includes('"@type":"Product"'), false);
});

test("route has one sitemap URL and intentional internal links", () => {
  const sitemap = fs.readFileSync(path.join(process.cwd(), "app/sitemap.ts"), "utf8");
  const home = fs.readFileSync(path.join(process.cwd(), "app/page.tsx"), "utf8");
  const categoryRoutes = fs.readFileSync(
    path.join(process.cwd(), "app/lib/categoryRoutes.ts"),
    "utf8"
  );
  assert.equal((sitemap.match(/`\$\{siteUrl\}\/vegan-protein`/g) || []).length, 1);
  assert.match(home, /COMPARISON_CATEGORY_LINKS/);
  assert.match(categoryRoutes, /Vegan Protein", href: "\/vegan-protein"/);
  for (const route of ["whey-protein", "whey-isolate"]) {
    const source = fs.readFileSync(path.join(process.cwd(), "app", route, "page.tsx"), "utf8");
    assert.match(source, /href="\/vegan-protein"/, route);
  }
});

test("page uses consent-aware category analytics", () => {
  const source = fs.readFileSync(pagePath, "utf8");
  assert.match(source, /category="Vegan Protein"/);
  assert.match(source, /sourcePage="vegan_protein_comparison"/);
});

function exactProduct(id, variantId, overrides = {}, offerOverrides = {}) {
  return rawProduct(id, "Example Vegan Protein 500g", [rawOffer(`${id}0`, 1, {
    price: 19.99, shipping_cost: 0, variant_resolution: "resolved",
    product_variant: { id: variantId, product_id: String(id), is_active: true, size_value: 500, size_unit: "g", display_name: "Forest Fruit 500g" },
    ...offerOverrides,
  })], {
    net_weight_g: 500, serving_count_verified: 20, serving_size_g: 25, protein_per_serving_g: 19,
    ...overrides,
  });
}

function renderProducts(products) {
  const result = { ...loadComparison().normalizeVeganProteinComparison(products, { now: FIXTURE_NOW }), error: false };
  return { result, html: renderToStaticMarkup(React.createElement(loadPage(result).VeganProteinPageContent, { result })) };
}

test("all vegan card and Quick decision links retain the represented variant and verified denominators", () => {
  const { result, html } = renderProducts([exactProduct("10", "1624")]);
  const hrefs = [...html.matchAll(/href="(\/product\/product-10[^"]*)"/g)].map((match) => match[1]);
  assert.equal(hrefs.length, 4, "image, name, CTA and Quick decision are crawlable links");
  assert.deepEqual([...new Set(hrefs)], ["/product/product-10?variant=1624"]);
  assert.match(html, /Verified servings<\/dt><dd[^>]*>20<\/dd>/);
  assert.match(html, /Protein per serving<\/dt><dd[^>]*>19 g<\/dd>/);
  assert.match(html, /Delivered price \/ serving<\/dt><dd[^>]*>99\.9p<\/dd>/);
  assert.match(html, /Cost \/ 25 g protein<\/dt><dd[^>]*>\u00a31\.32<\/dd>/);
  assert.equal(result.rows[0].pricePerServing, 19.99 / 20);
  assert.match(html, /Verified vegan protein value/);
  assert.match(html, /Missing nutrition or delivery data is never estimated/);
});

test("variant binding preserves bigint strings and rejects invalid, inactive, cross-product and unsafe numeric IDs", () => {
  const { confirmedComparisonVariantId, comparisonProductHref } = comparisonProductLinks;
  const valid = { id: "9007199254740993", bestOffer: { variantResolution: "resolved", nutritionVariant: { id: "9007199254740995", product_id: "9007199254740993", is_active: true } } };
  assert.equal(confirmedComparisonVariantId(valid), "9007199254740995");
  assert.equal(comparisonProductHref("/product/large", confirmedComparisonVariantId(valid)), "/product/large?variant=9007199254740995");
  for (const change of [{ id: "0" }, { id: "-2" }, { id: "1.5" }, { id: " 2" }, { id: "NaN" }, { id: 9007199254740992 }, { product_id: "other" }, { is_active: false }, { id: undefined }]) {
    assert.equal(confirmedComparisonVariantId({ ...valid, bestOffer: { ...valid.bestOffer, nutritionVariant: { ...valid.bestOffer.nutritionVariant, ...change } } }), null);
  }
  for (const variantResolution of ["legacy", "unresolved"]) {
    assert.equal(confirmedComparisonVariantId({ ...valid, bestOffer: { ...valid.bestOffer, variantResolution } }), null);
  }
});

test("invalid or unavailable variant never exposes a price, verified metrics or an invented selection", () => {
  for (const offer of [
    { product_variant: null },
    { product_variant: { id: "1624", product_id: "999", is_active: true } },
    { product_variant: { id: "1624", product_id: "10", is_active: false } },
    { product_variant: { id: "invalid", product_id: "10", is_active: true } },
    { variant_resolution: "unresolved" },
    { in_stock: false },
    { last_checked_at: "2026-08-01T11:00:00Z" },
  ]) {
    const { html } = renderProducts([exactProduct("10", "1624", {}, offer)]);
    assert.doesNotMatch(html, /\?variant=|Verified servings|Protein per serving|Cost \/ 25 g protein|\u00a319\.99/);
  }
});

test("missing nutrition and different flavour or pack overrides never borrow unverified values", () => {
  const missing = renderProducts([exactProduct("10", "1624", { serving_count_verified: null, nutrition_verified: false })]);
  assert.doesNotMatch(missing.html, /Verified servings|Protein per serving|Cost \/ 25 g protein/);
  const differentPack = renderProducts([exactProduct("10", "1624", {}, { product_variant: { id: "1624", product_id: "10", is_active: true, size_value: 1000, size_unit: "g" } })]);
  assert.doesNotMatch(differentPack.html, /Verified servings|Protein per serving|Cost \/ 25 g protein/);
  const differentFlavour = renderProducts([exactProduct("10", "1624", {}, { product_variant: { id: "1624", product_id: "10", is_active: true, size_value: 500, size_unit: "g", nutrition_override: { serving_count_verified: 18, protein_per_serving_g: 17, unit_pricing_verified: true, nutrition_verified: true } } })]);
  assert.match(differentFlavour.html, /Verified servings<\/dt><dd[^>]*>18<\/dd>/);
  assert.match(differentFlavour.html, /Protein per serving<\/dt><dd[^>]*>17 g<\/dd>/);
  assert.equal(differentFlavour.result.rows[0].costPer25gProtein, 19.99 / (18 * 17) * 25);
});

test("unknown delivery keeps verified facts but never displays delivered-value calculations", () => {
  const { result, html } = renderProducts([exactProduct("10", "1624", {}, { shipping_cost: null })]);
  assert.match(html, /Product price; delivery not known/);
  assert.match(html, /Verified servings/);
  assert.match(html, /Protein per serving/);
  assert.doesNotMatch(html, /Delivered price \/|Cost \/ 25 g protein/);
  assert.equal(result.rows[0].pricePerServing, null);
  assert.equal(result.rows[0].costPer25gProtein, null);
});

test("empty and error states retain their existing safe messages without the new value explanation", () => {
  for (const error of [false, true]) {
    const result = { ...fixtureResult(), rows: [], error };
    const html = renderToStaticMarkup(React.createElement(loadPage(result).VeganProteinPageContent, { result }));
    assert.match(html, error ? /data is temporarily unavailable/ : /No recently checked Vegan Protein offers/);
    assert.doesNotMatch(html, /Verified vegan protein value|\?variant=/);
  }
});

test("vegan journey preserves actual loader reads, limits, metadata, schema and client boundaries", async () => {
  const { fixture, loadPage: loadActualPage } = require("./benchmark-public-render");
  const data = fixture(15, "Whey Protein", 2);
  for (const product of data.products) Object.assign(product, { name: `Example Vegan Protein ${product.id}`, product_format: "powder", net_weight_g: 500, serving_count_verified: 20, serving_size_g: 25, protein_per_serving_g: 19, unit_pricing_verified: true, nutrition_verified: true });
  for (const variant of data.variants) Object.assign(variant, { size_value: 500, size_unit: "g", product_format: "powder", display_name: "Vanilla 500g", flavour_label: "Vanilla", nutrition_override: {} });
  const baseline = "9a5afd888aa22ce59149d26ae17f6b1b7c6bfb94";
  for (const [route, params] of [["vegan-protein", {}], ["product/[id]", { variant: String(data.variants.find((variant) => variant.product_id === data.products[4].id).id) }]]) {
    const before = loadActualPage(data, route, { ref: baseline });
    const after = loadActualPage(data, route);
    for (const state of ["cold", "warm"]) {
      const expected = await before.run(params), actual = await after.run(params);
      const oldMappings = before.calls.filter(call => call.table === "retailer_products" && !call.select[0].includes("external_options"));
      const newMappings = after.calls.filter(call => call.select[0].includes("retailer_products!retailer_products_product_id_fkey"));
      assert.equal(after.calls.length, before.calls.length, `${route}/${state}: no extra reads`);
      assert.equal(newMappings.length, oldMappings.length, `${route}/${state}: one grouped lookup replaces each flat lookup`);
      assert.deepEqual(after.calls.filter(call => !newMappings.includes(call)), before.calls.filter(call => !oldMappings.includes(call)), `${route}/${state}: catalogue queries, projections and limits unchanged`);
      assert.deepEqual(newMappings.map(call => call.conditions.find(([, key]) => key === "retailer_products.id")[2]), oldMappings.map(call => call.conditions.find(([, key]) => key === "id")[2]), "same requested mapping IDs");
      assert.deepEqual(actual.metadata, expected.metadata, `${route}/${state}: unchanged SEO`);
      assert.deepEqual(actual.boundaryProps.map(({ component }) => component), expected.boundaryProps.map(({ component }) => component), `${route}/${state}: no additional client components`);
      if (route === "vegan-protein") {
        assert.match(actual.html, /Verified vegan protein value/);
        assert.deepEqual(actual.html.match(/<script type="application\/ld\+json">.*?<\/script>/g), expected.html.match(/<script type="application\/ld\+json">.*?<\/script>/g));
        assert.doesNotMatch(expected.html, /\?variant=/);
        assert.match(actual.html, /\?variant=/);
      }
    }
  }
});
