const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

function compileModule(filename, options = {}) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });
  const mod = new Module(filename, module);
  const originalLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent === mod && Object.hasOwn(options.mocks || {}, request)) {
      return options.mocks[request];
    }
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

const pricingPath = path.join(process.cwd(), "app", "lib", "pricing.ts");
const freshnessPath = path.join(process.cwd(), "app", "lib", "creatineLaunch.ts");
const categoryComparisonPath = path.join(
  process.cwd(),
  "app",
  "lib",
  "categoryComparison.ts"
);
const wheyComparisonPath = path.join(
  process.cwd(),
  "app",
  "lib",
  "wheyComparison.ts"
);
const pagePath = path.join(
  process.cwd(),
  "app",
  "whey-protein",
  "page.tsx"
);
const sitemapPath = path.join(process.cwd(), "app", "sitemap.ts");
const homePath = path.join(process.cwd(), "app", "page.tsx");
const analyticsTrackerPath = path.join(
  process.cwd(),
  "app",
  "components",
  "CategoryViewAnalytics.tsx"
);
const pricing = compileModule(pricingPath);
const offerFreshness = compileModule(path.join(process.cwd(), "app", "lib", "offerFreshness.ts"));
const freshness = compileModule(freshnessPath, {
  mocks: { "./offerFreshness": offerFreshness },
});
const nutritionMetrics = compileModule(path.join(process.cwd(), "app", "lib", "nutritionMetrics.ts"));
const proteinTaxonomy = compileModule(path.join(process.cwd(), "app", "lib", "proteinTaxonomy.ts"));
const proteinEligibility = compileModule(path.join(process.cwd(), "app", "lib", "proteinEligibility.ts"));
const categoryComparison = compileModule(categoryComparisonPath, {
  mocks: {
    "./creatineLaunch": freshness,
    "./offerFreshness": offerFreshness,
    "./pricing": pricing,
  },
});
const categoryDecision = compileModule(
  path.join(process.cwd(), "app", "lib", "categoryDecision.ts")
);
const FIXTURE_NOW = new Date("2026-07-29T12:00:00.000Z");

function rawOffer(overrides = {}) {
  return {
    id: 11,
    retailer_product_id: 101,
    price: 24,
    shipping_cost: 4.99,
    in_stock: true,
    last_checked_at: "2026-07-29T11:00:00.000Z",
    url: "https://retailer.example/products/whey",
    retailer: { id: 1, name: "Retailer One", slug: "retailer-one" },
    ...overrides,
  };
}

function rawProduct(overrides = {}) {
  return {
    id: 1,
    slug: "example-whey-protein-1kg",
    name: "Example Whey Protein 1kg",
    brand: "Example Nutrition",
    category: "Whey Protein",
    image: "https://example.test/whey.png",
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
    offers: [rawOffer()],
    ...overrides,
  };
}

function loadWheyComparison(mockSupabase = {}) {
  return compileModule(wheyComparisonPath, {
    mocks: {
      "./categoryComparison": categoryComparison,
      "./categoryComparisonVariants": { resolveCategoryComparisonVariants: async (products) => products },
      "./nutritionMetrics": nutritionMetrics,
      "./proteinTaxonomy": proteinTaxonomy,
      "./proteinEligibility": proteinEligibility,
      "./supabase": { supabase: mockSupabase },
    },
  });
}

function fixtureResult() {
  const whey = loadWheyComparison();
  return {
    ...whey.normalizeWheyComparison(
      [
        rawProduct(),
        rawProduct({
          id: 2,
          slug: "many-retailers-whey-2kg",
          name: "Many Retailers Whey Protein 2kg",
          offers: [
            rawOffer({ id: 21, price: 29 }),
            rawOffer({
              id: 22,
              price: 28,
              retailer: { id: 2, name: "Retailer Two", slug: "two" },
            }),
          ],
        }),
      ],
      { now: FIXTURE_NOW }
    ),
    error: false,
  };
}

function Link({ href, children, ...props }) {
  return React.createElement(
    "a",
    { href: typeof href === "string" ? href : href.pathname, ...props },
    children
  );
}

function loadPage(result = fixtureResult()) {
  let calls = 0;
  let decisionAnswers = [];
  const whey = loadWheyComparison();
  const page = compileModule(pagePath, {
    mocks: {
      "next/link": { __esModule: true, default: Link },
      "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
      "../components/CategoryViewAnalytics": {
        __esModule: true,
        default: () => null,
      },
      "../components/CategoryDecisionPanel": {
        __esModule: true,
        default: ({ answers }) => {
          decisionAnswers = answers;
          return React.createElement("section", null, `Quick decision ${answers.length}`);
        },
      },
      "../components/ComparisonTransparencyLinks": {
        __esModule: true,
        default: () => null,
      },
      "../lib/pricing": pricing,
      "../lib/categoryDecision": categoryDecision,
      "../lib/wheyComparison": {
        getWheyComparison: async () => {
          calls += 1;
          return result;
        },
        evaluateWheyIndexability: whey.evaluateWheyIndexability,
        WHEY_INDEX_GATE: whey.WHEY_INDEX_GATE,
      },
    },
  });
  return { page, calls: () => calls, decisionAnswers: () => decisionAnswers };
}

function variantLinkResult(offerOverrides = {}) {
  return {
    ...loadWheyComparison().normalizeWheyComparison([
      rawProduct({
        net_weight_g: 2270,
        offers: [rawOffer({
          product_variant: {
            id: "4567", product_id: "1", is_active: true,
            size_value: 465, size_unit: "g", product_format: "powder",
            nutrition_override: {},
          },
          variant_resolution: "resolved",
          ...offerOverrides,
        })],
      }),
    ], { now: FIXTURE_NOW }),
    error: false,
  };
}

test("whey card and Quick decision preserve the price-bearing variant without changing canonical data", async () => {
  const result = variantLinkResult();
  const before = JSON.stringify(result);
  const loaded = loadPage(result);
  const html = renderToStaticMarkup(React.createElement(loaded.page.WheyProteinPageContent, { result }));
  const links = [...html.matchAll(/href="(\/product\/example-whey-protein-1kg[^"]*)"/g)].map((m) => m[1]);
  assert.equal(links.length, 3, "thumbnail, product name and purchase continuation");
  assert.deepEqual([...new Set(links)], ["/product/example-whey-protein-1kg?variant=4567"]);
  assert.equal(loaded.decisionAnswers()[0].productUrl, "/product/example-whey-protein-1kg?variant=4567");
  assert.match(html, /465 g/);
  assert.equal(JSON.stringify(result), before, "cached source rows remain unchanged");
  assert.equal(loaded.page.buildWheyStructuredData(result.rows)["@graph"][1].itemListElement[0].url,
    "https://www.supplementscout.co.uk/product/example-whey-protein-1kg");
  assert.equal((await loaded.page.generateMetadata()).alternates.canonical, "/whey-protein");
  assert.equal(loaded.calls(), 0, "link rendering adds no data read");
});

test("whey cards qualify mixed provenance without changing the variant or quoted unit cost", () => {
  const result = override => ({
    ...loadWheyComparison().normalizeWheyComparison([rawProduct({
      offers: [rawOffer({
        product_variant: { id: "4000", product_id: "1", is_active: true, size_value: 1000,
          size_unit: "g", product_format: "powder", nutrition_override: override },
        variant_resolution: "resolved",
      })],
    })], { now: FIXTURE_NOW }),
    error: false,
  });
  const render = value => renderToStaticMarkup(React.createElement(
    loadPage(value).page.WheyProteinPageContent, { result: value }
  ));
  const mixed = result({ serving_count_verified: 40 });
  const exact = result({ serving_count_verified: 40, protein_per_serving_g: 20, nutrition_verified: true });
  assert.equal(mixed.rows[0].costPer25gProtein, exact.rows[0].costPer25gProtein);
  assert.match(render(mixed), /verified servings.*protein per serving \(product-level\)/);
  assert.match(render(mixed), /Cost \/ 25 g protein \(includes product-level data\)/);
  assert.match(render(mixed), /\?variant=4000/);
  assert.doesNotMatch(render(exact), /protein per serving \(product-level\)|includes product-level data/);
});

test("whey links never invent a selection for missing, inactive, foreign, malformed or unresolved identities", () => {
  for (const overrides of [
    { product_variant: null },
    { product_variant: { id: "4567", product_id: "999", is_active: true } },
    { product_variant: { id: "4567", product_id: "1", is_active: false } },
    { product_variant: { id: "bad", product_id: "1", is_active: true } },
    { variant_resolution: "legacy" },
    { variant_resolution: "unresolved" },
  ]) {
    const result = variantLinkResult(overrides);
    const loaded = loadPage(result);
    const html = renderToStaticMarkup(React.createElement(loaded.page.WheyProteinPageContent, { result }));
    assert.doesNotMatch(html, /\?variant=/);
    assert.ok(loaded.decisionAnswers().every((answer) => !answer.productUrl.includes("?variant=")));
  }
});

test("stale and out-of-stock whey offers cannot supply a variant continuation", () => {
  for (const overrides of [
    { in_stock: false },
    { last_checked_at: "2026-07-27T11:00:00.000Z" },
  ]) {
    const result = variantLinkResult(overrides);
    const loaded = loadPage(result);
    const html = renderToStaticMarkup(React.createElement(loaded.page.WheyProteinPageContent, { result }));
    assert.doesNotMatch(html, /\?variant=/);
    assert.equal(loaded.decisionAnswers().length, 0);
    assert.equal(result.rows[0].bestOffer, null);
  }
});

test("Whey scope includes reviewed dairy whey and excludes broad protein leaks", () => {
  const { isWheyProteinProduct } = loadWheyComparison();

  assert.equal(isWheyProteinProduct(rawProduct()), true);
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Applied Nutrition ISO-XP 1.8kg" })),
    true
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Dymatize ISO 100 2.27kg" })),
    true
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Rule1 R1 Protein 29 Servings" })),
    true
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Critical Plant Protein 1.8kg" })),
    false
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "BEEF-XP Protein Isolate 1.8kg" })),
    false
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Micellar Casein 1kg" })),
    false
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Whey Pro Synergy BCAA Bundle" })),
    false
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Axe DemoDay Powder 930g" })),
    false
  );
});

test("eligibility is enforced while semantic Whey evidence is category-agnostic", () => {
  const { isWheyProteinProduct } = loadWheyComparison();
  assert.equal(isWheyProteinProduct(rawProduct({ is_active: false })), false);
  assert.equal(
    isWheyProteinProduct(rawProduct({ merged_into_product_id: 99 })),
    false
  );
  assert.equal(
    isWheyProteinProduct(
      rawProduct({ merged_at: "2026-07-29T00:00:00.000Z" })
    ),
    false
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ category: "Health Supplements" })),
    true
  );
  assert.equal(
    isWheyProteinProduct(rawProduct({ name: "Generic Protein Powder 1kg", category: "Whey Protein" })),
    false
  );
});

test("normalization keeps only fresh mapped offers and ranks known delivery", () => {
  const { normalizeWheyComparison } = loadWheyComparison();
  const result = normalizeWheyComparison(
    [
      rawProduct({
        offers: [
          rawOffer({ id: 1, price: 25, shipping_cost: null }),
          rawOffer({ id: 2, price: 26, shipping_cost: 0 }),
          rawOffer({
            id: 3,
            price: 1,
            last_checked_at: "2026-07-04T11:59:59.000Z",
          }),
          rawOffer({ id: 4, retailer_product_id: null }),
          rawOffer({ id: 5, url: "not-a-url" }),
          rawOffer({ id: 6, in_stock: false }),
        ],
      }),
    ],
    { now: FIXTURE_NOW }
  );

  assert.equal(result.rows.length, 1);
  assert.equal(result.summary.freshOffers, 2);
  assert.equal(result.rows[0].bestOffer.id, "2");
  assert.equal(result.rows[0].bestOffer.deliveredPrice.totalPrice, 26);
  assert.equal(result.summary.staleOrUnusableOffersExcluded, 3);
});

test("active canonical products remain visible when no offer is current", () => {
  const { normalizeWheyComparison } = loadWheyComparison();
  const recent = rawProduct({
    id: 41,
    name: "Recent unavailable Whey Protein",
    offers: [rawOffer({ last_checked_at: "2026-07-27T12:00:00.000Z" })],
  });
  const unverified = rawProduct({
    id: 42,
    name: "Old unavailable Whey Protein",
    offers: [rawOffer({ last_checked_at: "2026-07-20T12:00:00.000Z" })],
  });
  const live = rawProduct({ id: 43, name: "Live Whey Protein" });
  const result = normalizeWheyComparison([unverified, recent, live], { now: FIXTURE_NOW });

  assert.equal(result.summary.scopedProducts, 3);
  assert.equal(result.summary.visibleProducts, 3);
  assert.deepEqual(result.rows.map((row) => row.id), ["43", "42", "41"]);
  assert.equal(result.rows[0].presentationState, "LIVE");
  assert.equal(result.rows[1].presentationState, "UNVERIFIED");
  assert.equal(result.rows[2].presentationState, "RECENT");
  for (const row of result.rows.slice(1)) {
    assert.equal(row.bestOffer, null);
    assert.equal(row.offerCount, 0);
    assert.equal(row.pricePerKg, null);
    assert.equal(row.pricePerServing, null);
    assert.equal(row.costPer25gProtein, null);
  }
});

test("verified value metrics use delivered price and disappear without verification", () => {
  const { normalizeWheyComparison } = loadWheyComparison();
  const result = normalizeWheyComparison(
    [
      rawProduct(),
      rawProduct({
        id: 2,
        name: "Unverified Whey Protein 1kg",
        unit_pricing_verified: false,
        nutrition_verified: false,
      }),
    ],
    { now: FIXTURE_NOW }
  );
  const verified = result.rows.find((row) => row.id === "1");
  const unverified = result.rows.find((row) => row.id === "2");

  assert.ok(Math.abs(verified.pricePerKg - 28.99) < 1e-10);
  assert.ok(Math.abs(verified.pricePerServing - 28.99 / 40) < 1e-10);
  assert.ok(
    Math.abs(verified.costPer25gProtein - (28.99 / 800) * 25) < 1e-10
  );
  assert.equal(unverified.pricePerKg, null);
  assert.equal(unverified.costPer25gProtein, null);
});

test("comparison metrics fail closed for an unresolved or unapproved pack mismatch", () => {
  const { normalizeWheyComparison } = loadWheyComparison();
  const [row] = normalizeWheyComparison(
    [
      rawProduct({
        net_weight_g: 2270,
        offers: [
          rawOffer({
            product_variant: {
              size_value: 2000,
              size_unit: "g",
              product_format: "powder",
              nutrition_override: {},
            },
            variant_resolution: "resolved",
          }),
        ],
      }),
    ],
    { now: FIXTURE_NOW }
  ).rows;

  assert.equal(row.netWeightG, 2000);
  assert.ok(row.pricePerKg > 0);
  assert.equal(row.verifiedServingCount, null);
  assert.equal(row.pricePerServing, null);
  assert.equal(row.costPer25gProtein, null);
  assert.equal(row.nutritionVerified, false);

  const [unresolved] = normalizeWheyComparison(
    [
      rawProduct({
        offers: [rawOffer({ variant_resolution: "unresolved" })],
      }),
    ],
    { now: FIXTURE_NOW }
  ).rows;
  assert.equal(unresolved.pricePerServing, null);
  assert.equal(unresolved.costPer25gProtein, null);
  assert.equal(unresolved.nutritionVerified, false);
});

test("coverage-first ranking prefers products with more distinct retailers", () => {
  const result = fixtureResult();
  assert.equal(result.rows[0].name, "Many Retailers Whey Protein 2kg");
  assert.equal(result.rows[0].retailerCount, 2);
});

test("the indexability gate closes safely when comparison coverage falls", () => {
  const whey = loadWheyComparison();
  const result = fixtureResult();
  const blocked = whey.evaluateWheyIndexability(result.summary, true);
  assert.equal(blocked.indexable, false);
  assert.ok(blocked.blockers.includes("insufficient_multi_retailer_products"));

  const ready = whey.evaluateWheyIndexability(
    {
      ...result.summary,
      freshOffers: 100,
      productsWithMultipleFreshRetailers: 12,
      freshRetailersAcrossComparisons: 5,
    },
    true
  );
  assert.deepEqual(ready, { indexable: true, blockers: [] });
});

test("the production query is bounded, semantic and safely paginated", async () => {
  const calls = [];
  let page = 0;
  const query = {};
  for (const method of ["select", "eq", "is", "or", "gt", "order"]) {
    query[method] = (...args) => {
      calls.push([method, ...args]);
      return query;
    };
  }
  query.range = (...args) => {
    calls.push(["range", ...args]);
    const data = page++ === 0
      ? Array.from({ length: 1000 }, (_, index) => rawProduct({ id: index + 1, slug: `whey-${index + 1}` }))
      : [];
    return Promise.resolve({ data, error: null });
  };

  const whey = loadWheyComparison({ from: () => query });
  const result = await whey.getWheyComparison();
  assert.equal(result.error, false);
  assert.ok(calls.some((call) => call[0] === "or" && String(call[1]).includes("name.ilike.%whey%")));
  assert.equal(calls.some((call) => call[0] === "eq" && call[1] === "category"), false);
  assert.ok(
    calls.some(
      (call) => call[0] === "range" && call[1] === 0 && call[2] === 999
    )
  );
  assert.ok(calls.some((call) => call[0] === "range" && call[1] === 1000 && call[2] === 1999));
});

test("live-verified metadata is canonical and stable across live coverage", async () => {
  const readyResult = fixtureResult();
  readyResult.summary = {
    ...readyResult.summary,
    freshOffers: 100,
    productsWithMultipleFreshRetailers: 12,
    freshRetailersAcrossComparisons: 5,
  };
  const readyPage = loadPage(readyResult);
  const readyMetadata = await readyPage.page.generateMetadata();
  assert.equal(readyMetadata.title, "Compare Whey Protein Prices UK");
  assert.equal(
    readyMetadata.description,
    "Compare UK whey protein prices including known delivery. Check exact packs and flavours, with cost per kg and per 25g protein where verified.",
  );
  const unchangedDescription = "Compare current Whey Protein prices from UK supplement retailers, including known delivery, retailer coverage and verified value metrics.";
  assert.equal(readyMetadata.openGraph.title, "Compare Whey Protein Prices UK | SupplementScout");
  assert.equal(readyMetadata.openGraph.description, unchangedDescription);
  assert.equal(readyMetadata.twitter.title, readyMetadata.openGraph.title);
  assert.equal(readyMetadata.twitter.description, unchangedDescription);
  assert.equal(readyPage.page.buildWheyStructuredData(readyResult.rows)["@graph"][0].description, unchangedDescription);
  assert.equal(readyMetadata.alternates.canonical, "/whey-protein");
  assert.deepEqual(readyMetadata.robots, { index: true, follow: true });

  const failedPage = loadPage({ ...readyResult, error: true });
  const failedMetadata = await failedPage.page.generateMetadata();
  assert.deepEqual(failedMetadata.robots, { index: true, follow: true });
});

test("structured data describes the collection and breadcrumbs without fake Product entities", () => {
  const { page } = loadPage();
  const data = page.buildWheyStructuredData(fixtureResult().rows);
  const types = data["@graph"].map((item) => item["@type"]);
  const itemList = data["@graph"].find(
    (item) => item["@type"] === "ItemList"
  );

  assert.deepEqual(types, [
    "CollectionPage",
    "ItemList",
    "BreadcrumbList",
  ]);
  assert.equal(itemList.numberOfItems, fixtureResult().rows.length);
  assert.equal(
    itemList.itemListElement.every(
      (item) => item["@type"] === "ListItem" && item.url
    ),
    true
  );
  assert.equal(JSON.stringify(data).includes('"@type":"Product"'), false);
});

test("server-rendered page includes quick decisions and explains ranking, delivery and verification limits", () => {
  const { page } = loadPage();
  const html = renderToStaticMarkup(
    React.createElement(page.WheyProteinPageContent, {
      result: fixtureResult(),
    })
  );

  assert.match(html, /Compare Whey Protein Prices UK/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /Compare current whey protein powder prices from UK retailers/);
  assert.match(html, /Open a product to check the exact flavour, pack size and retailer offers/);
  assert.match(html, /Delivered pack price is the cash cost including known delivery/);
  assert.match(html, /Price per kilogram compares cost by powder weight; cost per 25 g of protein compares verified protein content/);
  assert.match(html, /Each unit metric needs its own verified data/);
  assert.match(html, /Quick decision 2/);
  assert.match(html, /href="\/product\/example-whey-protein-1kg"/);
  assert.match(html, /Includes known delivery/);
  assert.match(html, /coverage-first comparison/i);
  assert.match(html, /not a claim that the first product is nutritionally superior/i);
  assert.match(html, /Plant, beef, collagen, egg and casein-only products are excluded/);
  assert.match(html, /application\/ld\+json/);
  assert.doesNotMatch(html, /Critical Plant Protein|BEEF-XP/);
  assert.match(html, /Search whey/);
});

test("buying guidance survives empty coverage without invented prices and source errors still abort", async () => {
  const empty = { ...categoryComparison.emptyCategoryComparisonResult(), error: false };
  const { page } = loadPage(empty);
  const html = renderToStaticMarkup(React.createElement(page.WheyProteinPageContent, { result: empty }));
  assert.match(html, /No recently checked Whey Protein offers/);
  assert.match(html, /Missing figures stay blank rather than being estimated/);
  assert.doesNotMatch(html, /£28\.99|£33\.99|Includes known delivery/);
  const failed = loadPage({ ...empty, error: true });
  await assert.rejects(failed.page.default(), /temporarily unavailable/);
});

test("owner-approved SEO-17 v2 is exact SSR content below offers and methodology, before FAQs", () => {
  const expected = [
    "Is it worth switching your whey protein?",
    "Editorial judgement · SupplementScout editorial",
    "Editorial approval: 28 November 2026",
    "If you already enjoy your whey protein, decide what would make switching worthwhile. Are you looking for better value, a different flavour, less sweetness or a texture that suits your usual shake?",
    "Before buying an alternative, consider three things:",
    "Value: Compare the delivered price and, where verified, the cost per 25 g of protein.",
    "Personal preference: If taste or texture is your main reason for switching, consider trying a sample or a smaller pack before committing to a larger purchase.",
    "Product details: Check the exact flavour and formulation. A familiar flavour name or similar packaging does not guarantee the same experience.",
    "Compare your usual whey with one alternative. Ask yourself what you expect to gain from switching and whether the available information supports that expectation.",
    "If the benefit is unclear, keeping a product you already enjoy is a perfectly reasonable choice.",
  ].join(" ");

  for (const result of [fixtureResult(), { ...categoryComparison.emptyCategoryComparisonResult(), error: false }]) {
    const { page } = loadPage(result);
    const html = renderToStaticMarkup(React.createElement(page.WheyProteinPageContent, { result }));
    const blocks = [...html.matchAll(/<section\b[^>]*aria-labelledby="whey-switching-heading"[^>]*>[\s\S]*?<\/section>/g)];
    assert.equal(blocks.length, 1);
    const block = blocks[0][0];
    const text = block.replace(/<\/(?:h2|p|li)>/g, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    assert.equal(text, expected);
    assert.match(block, /<h2\b[^>]*id="whey-switching-heading"[^>]*>Is it worth switching your whey protein\?<\/h2>/);
    assert.equal((block.match(/<li>/g) || []).length, 3);
    assert.deepEqual([...block.matchAll(/<strong>(.*?)<\/strong>/g)].map((m) => m[1]), ["Value:", "Personal preference:", "Product details:"]);
    assert.equal((block.match(/<a\b/g) || []).length, 1);
    assert.match(block, /<a href="\/compare"[^>]*>Compare your usual whey with one alternative<\/a>/);
    assert.ok(html.indexOf("When value metrics are shown") < blocks[0].index);
    assert.ok(html.indexOf("whether bigger protein packs save money after delivery") < blocks[0].index);
    assert.ok(blocks[0].index < html.indexOf("Whey Protein comparison questions"));
    if (result.rows.length) assert.ok(html.lastIndexOf('href="/product/', blocks[0].index) >= 0);
    assert.doesNotMatch(block, /<script|<button|<img|<details/);
  }
});

test("Whey has one sitemap URL and prominent internal links", () => {
  const sitemap = fs.readFileSync(sitemapPath, "utf8");
  const home = fs.readFileSync(homePath, "utf8");
  const creatine = fs.readFileSync(
    path.join(process.cwd(), "app", "creatine", "page.tsx"),
    "utf8"
  );
  const hydration = fs.readFileSync(
    path.join(process.cwd(), "app", "hydration", "page.tsx"),
    "utf8"
  );

  assert.equal(
    (sitemap.match(/`\$\{siteUrl\}\/whey-protein`/g) || []).length,
    1
  );
  assert.match(home, /Whey protein", href: "\/whey-protein"/);
  assert.match(creatine, /href="\/whey-protein"/);
  assert.match(hydration, /href="\/whey-protein"/);
});

test("comparison view analytics uses the consent-aware category event", () => {
  const source = fs.readFileSync(analyticsTrackerPath, "utf8");
  assert.match(source, /sendAnalyticsEvent\("view_category"/);
  assert.match(source, /ANALYTICS_READY_EVENT/);
  assert.match(source, /sent\.current/);
});

test("the default route loads comparison data once", async () => {
  const loaded = loadPage();
  const element = await loaded.page.default();
  assert.equal(loaded.calls(), 1);
  assert.equal(element.type, loaded.page.WheyProteinPageContent);
});
