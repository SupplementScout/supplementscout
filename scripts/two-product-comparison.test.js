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
    if (parent === mod && Object.hasOwn(mocks, request)) return mocks[request];
    if (request.endsWith("/indexabilityLifecycle")) {
      return compileModule(path.join(process.cwd(), "app/lib/indexabilityLifecycle.ts"));
    }
    if (request.endsWith("/lifecycleDataCache")) {
      return { createLifecycleDataLoader: (_path, _version, load) => load };
    }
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

const root = process.cwd();
const pricing = compileModule(path.join(root, "app/lib/pricing.ts"));
const offerFreshness = compileModule(path.join(root, "app/lib/offerFreshness.ts"));
const creatineLaunch = compileModule(path.join(root, "app/lib/creatineLaunch.ts"), {
  "./offerFreshness": offerFreshness,
});
const nutritionMetrics = compileModule(path.join(root, "app/lib/nutritionMetrics.ts"));
const categoryComparison = compileModule(path.join(root, "app/lib/categoryComparison.ts"), {
  "./creatineLaunch": creatineLaunch,
  "./offerFreshness": offerFreshness,
  "./pricing": pricing,
});
const productOfferPresentation = compileModule(
  path.join(root, "app/lib/productOfferPresentation.ts"),
  { "./pricing": pricing }
);
const productComparisonMetrics = compileModule(
  path.join(root, "app/lib/productComparisonMetrics.ts"),
  { "./pricing": pricing }
);
const comparisonSelector = compileModule(
  path.join(root, "app/lib/comparisonSelector.ts")
);
const comparisonProductLinks = compileModule(
  path.join(root, "app/lib/comparisonProductLinks.ts")
);
const comparisonPath = path.join(root, "app/lib/twoProductComparison.ts");

const Link = ({ href, children, ...props }) => {
  delete props.prefetch;
  return React.createElement("a", { href, ...props }, children);
};

function loadComparisonPage(comparison, result) {
  return compileModule(path.join(root, "app/compare/page.tsx"), {
    next: {},
    "next/link": { __esModule: true, default: Link },
    "../components/CategoryViewAnalytics": { __esModule: true, default: () => null },
    "../components/ComparisonCompletionAnalytics": { __esModule: true, default: () => null },
    "../components/ComparisonProductVisuals": require("./test-helpers/comparison-product-visuals"),
    "../components/SearchableComparisonSelectors": {
      __esModule: true,
      default: () => React.createElement("div", { "data-testid": "comparison-selectors" }),
    },
    "../components/ComparisonTransparencyLinks": { __esModule: true, default: () => React.createElement("a", { href: "/how-we-compare" }, "Method") },
    "../components/StatusBadge": { __esModule: true, default: ({ children }) => React.createElement("span", null, children) },
    "../components/SupplementScoutIcon": { __esModule: true, default: () => React.createElement("span", { "aria-hidden": "true" }) },
    "../lib/comparisonProductLinks": comparisonProductLinks,
    "../lib/comparisonSelector": comparisonSelector,
    "../lib/offerFreshness": offerFreshness,
    "../lib/productComparisonMetrics": productComparisonMetrics,
    "../lib/productOfferPresentation": productOfferPresentation,
    "../lib/twoProductComparison": { ...comparison, getTwoProductComparison: async () => result },
  });
}

function loadComparison(overrides = {}) {
  return compileModule(comparisonPath, {
    react: { cache: (fn) => fn },
    "./categoryComparison": categoryComparison,
    "./categoryComparisonVariants": {
      resolveCategoryComparisonVariants: async (products) => products,
    },
    "./nutritionMetrics": nutritionMetrics,
    "./homepageComparisonDetails": compileModule(path.join(root, "app/lib/homepageComparisonDetails.ts"), {
      "./nutritionMetrics": nutritionMetrics, "./pricing": pricing,
    }),
    "./pricing": pricing,
    "./reviewedPreWorkoutFacts.server": {
      loadAppliedPreWorkoutFacts: async () => new Map(),
    },
    "./supabase": { supabase: { from: () => ({}) } },
    ...overrides,
  });
}

const NOW = new Date("2026-08-26T12:00:00.000Z");

function offer(id, overrides = {}) {
  return {
    id,
    retailer_product_id: id + 1000,
    price: 20,
    shipping_cost: 3.99,
    in_stock: true,
    last_checked_at: "2026-08-26T11:00:00.000Z",
    url: `https://retailer.example/${id}`,
    retailer: { id: 1, name: "Retailer One", slug: "retailer-one" },
    product_variant: {
      id: id + 2000,
      display_name: "500g",
      flavour_label: null,
      pack_count: 1,
      size_value: 500,
      size_unit: "g",
      product_format: "powder",
      nutrition_override: null,
      is_active: true,
    },
    variant_resolution: "resolved",
    ...overrides,
  };
}

function product(id, offers = [offer(id * 10)], overrides = {}) {
  return {
    id,
    slug: `product-${id}`,
    name: `Product ${id}`,
    brand: "Example",
    category: "Protein",
    image: null,
    product_format: "powder",
    net_weight_g: 9999,
    net_volume_ml: null,
    unit_count: null,
    unit_type: null,
    serving_count_verified: null,
    serving_size_g: null,
    protein_per_serving_g: null,
    creatine_per_serving_g: null,
    unit_pricing_verified: false,
    nutrition_verified: false,
    is_active: true,
    merged_into_product_id: null,
    merged_at: null,
    offers,
    ...overrides,
  };
}

const selectorOptions = [
  {
    id: "1",
    brand: "PER4M",
    name: "Advanced Whey Protein",
    exactVariantLabel: "Tiramisu / 1,816g",
    exactPackLabel: "1,816g",
  },
  {
    id: "2",
    brand: "Example Nutrition",
    name: "Clear Protein",
    exactVariantLabel: "Lemon / 500g",
    exactPackLabel: "500g",
  },
  {
    id: "3",
    brand: "Another Brand",
    name: "Daily Creatine",
    exactVariantLabel: "Unflavoured / 300g",
    exactPackLabel: "300g",
  },
];

test("searchable selector filters by brand with trimmed case-insensitive matching", () => {
  assert.deepEqual(
    comparisonSelector.filterComparisonSelectorOptions(selectorOptions, "  per4M  ").map((row) => row.id),
    ["1"]
  );
});

test("searchable selector filters by product name", () => {
  assert.deepEqual(
    comparisonSelector.filterComparisonSelectorOptions(selectorOptions, "clear protein").map((row) => row.id),
    ["2"]
  );
});

test("searchable selector filters by exact variant and pack labels", () => {
  assert.deepEqual(
    comparisonSelector.filterComparisonSelectorOptions(selectorOptions, "tiramisu").map((row) => row.id),
    ["1"]
  );
  assert.deepEqual(
    comparisonSelector.filterComparisonSelectorOptions(selectorOptions, "1,816g").map((row) => row.id),
    ["1"]
  );
});

test("comparison selector combines brand, name, flavour and pack terms without requiring field order", () => {
  for (const query of ["PER4M Tiramisu", "1,816g PER4M whey", "  whey   PER4M  "]) {
    assert.deepEqual(
      comparisonSelector.filterComparisonSelectorOptions(selectorOptions, query).map((row) => row.id),
      ["1"]
    );
  }
  for (const query of ["PER4M Lemon", "PER4M 500g", "PER4M missing"]) {
    assert.deepEqual(comparisonSelector.filterComparisonSelectorOptions(selectorOptions, query), []);
  }
  assert.deepEqual(comparisonSelector.filterComparisonSelectorOptions(selectorOptions, "PER4M whey", "1"), []);
});

test("explicit two-product search keeps both names as queries rather than selecting identities", () => {
  assert.deepEqual(
    comparisonSelector.comparisonSearchQueries("PER4M Whey vs Applied Nutrition Critical Whey"),
    { leftQuery: "PER4M Whey", rightQuery: "Applied Nutrition Critical Whey" }
  );
  assert.deepEqual(comparisonSelector.comparisonSearchQueries(" A & B  VERSUS  C / D "), {
    leftQuery: "A & B", rightQuery: "C / D",
  });
  for (const query of ["whey protein", "A vs B vs C", "vs B", "A versus", "A vs " + "B".repeat(200)]) {
    assert.equal(comparisonSelector.comparisonSearchQueries(query), null);
  }
  const queries = { leftQuery: "A & B", rightQuery: "C / D" };
  assert.equal(comparisonSelector.comparisonHref(null, null, queries), "/compare?left_query=A+%26+B&right_query=C+%2F+D");
  assert.equal(comparisonSelector.comparisonHref("12", null, queries), "/compare?left=12&right_query=C+%2F+D");
  assert.equal(comparisonSelector.comparisonHref("12", "34", queries), "/compare?left=12&right=34");
});

test("comparison query handoff prefills both selectors and retains the other query after selection", () => {
  const selectors = compileModule(path.join(root, "app/components/SearchableComparisonSelectors.tsx"), {
    react: React,
    "next/link": { __esModule: true, default: Link },
    "../lib/comparisonSelector": comparisonSelector,
  });
  const props = { options: selectorOptions, leftId: null, rightId: null, leftQuery: "PER4M whey", rightQuery: "clear protein" };
  const html = renderToStaticMarkup(React.createElement(selectors.default, props));
  assert.match(html, /value="PER4M whey"/);
  assert.match(html, /value="clear protein"/);
  assert.match(html, /href="\/compare\?left=1&amp;right_query=clear\+protein"/);
  assert.match(html, /href="\/compare\?right=2&amp;left_query=PER4M\+whey"/);
  assert.doesNotMatch(html, /Current Product [AB] selection/);
  const partial = renderToStaticMarkup(React.createElement(selectors.default, { ...props, leftId: "1", leftQuery: "" }));
  assert.match(partial, /Current Product A selection/);
  assert.match(partial, /value="clear protein"/);
  assert.match(partial, /href="\/compare\?left=1&amp;right=2"/);
});

test("searchable selector reports no matches and keeps the left/right URL contract", () => {
  assert.deepEqual(
    comparisonSelector.filterComparisonSelectorOptions(selectorOptions, "missing flavour"),
    []
  );
  assert.equal(
    comparisonSelector.comparisonSelectorStatus("missing flavour", 0, 0),
    "No products match your search."
  );
  assert.equal(comparisonSelector.comparisonHref("12", "34"), "/compare?left=12&right=34");
  assert.equal(comparisonSelector.comparisonHref(null, "34"), "/compare?right=34");
});

test("searchable selector keeps the current selection clear and results keyboard reachable", () => {
  const selector = compileModule(
    path.join(root, "app/components/SearchableComparisonSelectors.tsx"),
    {
      react: React,
      "next/link": { __esModule: true, default: Link },
      "../lib/comparisonSelector": comparisonSelector,
    }
  );
  const currentHtml = renderToStaticMarkup(React.createElement(
    selector.SearchableComparisonSelector,
    {
      slot: "left",
      label: "Product A",
      options: selectorOptions,
      leftId: "1",
      rightId: "2",
    }
  ));
  assert.match(currentHtml, /Current Product A selection/);
  assert.match(currentHtml, /PER4M/);
  assert.match(currentHtml, /Tiramisu/);
  assert.match(currentHtml, /Change Product A/);
  assert.match(currentHtml, /href="\/compare\?right=2"/);

  const searchStateReact = {
    ...React,
    useState: (initial) => [typeof initial === "string" ? "creatine" : initial, () => {}],
  };
  const searchingSelector = compileModule(
    path.join(root, "app/components/SearchableComparisonSelectors.tsx"),
    {
      react: searchStateReact,
      "next/link": { __esModule: true, default: Link },
      "../lib/comparisonSelector": comparisonSelector,
    }
  );
  const searchHtml = renderToStaticMarkup(React.createElement(
    searchingSelector.SearchableComparisonSelector,
    {
      slot: "right",
      label: "Product B",
      options: selectorOptions,
      leftId: "1",
      rightId: null,
    }
  ));
  assert.match(searchHtml, /<input[^>]+aria-controls=/);
  assert.match(searchHtml, /href="\/compare\?left=1&amp;right=3"/);
  assert.match(searchHtml, /Select Product B: Another Brand - Daily Creatine/);

  const noMatchReact = {
    ...React,
    useState: (initial) => [typeof initial === "string" ? "not in catalogue" : initial, () => {}],
  };
  const noMatchSelector = compileModule(
    path.join(root, "app/components/SearchableComparisonSelectors.tsx"),
    {
      react: noMatchReact,
      "next/link": { __esModule: true, default: Link },
      "../lib/comparisonSelector": comparisonSelector,
    }
  );
  const noMatchHtml = renderToStaticMarkup(React.createElement(
    noMatchSelector.SearchableComparisonSelector,
    {
      slot: "right",
      label: "Product B",
      options: selectorOptions,
      leftId: "1",
      rightId: null,
    }
  ));
  assert.match(noMatchHtml, /No products match your search/);
});

test("comparison product links preserve exact variants, offers anchors and safe fallback", () => {
  assert.equal(
    comparisonProductLinks.comparisonProductHref("/product/example", "204"),
    "/product/example?variant=204"
  );
  assert.equal(
    comparisonProductLinks.comparisonProductHref("/product/example", "204", "retailer-offers"),
    "/product/example?variant=204#retailer-offers"
  );
  assert.equal(
    comparisonProductLinks.comparisonProductHref("/product/example", null),
    "/product/example"
  );
  assert.equal(
    comparisonProductLinks.comparisonProductHref("/product/example", null, "retailer-offers"),
    "/product/example#retailer-offers"
  );
});

test("exact pack identity never assumes one pack or falls back to product fields", () => {
  const comparison = loadComparison();
  assert.equal(comparison.exactPackLabel(offer(1)), "500g");
  assert.equal(
    comparison.exactPackLabel(
      offer(2, { product_variant: { ...offer(2).product_variant, pack_count: 2 } })
    ),
    "2 x 500g"
  );
  for (const missing of ["pack_count", "size_value", "size_unit"]) {
    const variant = { ...offer(3).product_variant };
    variant[missing] = null;
    assert.equal(comparison.exactPackLabel(offer(3, { product_variant: variant })), null, missing);
  }
  assert.equal(comparison.exactPackLabel(offer(4, { variant_resolution: "unresolved" })), null);
  assert.equal(comparison.exactPackLabel(offer(5, { product_variant: { ...offer(5).product_variant, is_active: false } })), null);
});

test("normalization ranks only fresh exact packs but retains active unavailable products", () => {
  const comparison = loadComparison();
  const result = comparison.normalizeTwoProductComparison([
    product(1),
    product(2, [offer(20, { shipping_cost: null })]),
    product(3, [offer(30, { variant_resolution: "unresolved" })]),
    product(4, [offer(40, { last_checked_at: "2026-08-25T11:59:59.000Z" })]),
  ], { now: NOW });
  assert.deepEqual(result.rows.map((row) => row.id), ["1", "2", "3", "4"]);
  assert.equal(result.rows[0].exactPackLabel, "500g");
  assert.ok(Math.abs(result.rows[0].bestOffer.deliveredPrice.totalPrice - 23.99) < 0.001);
  assert.equal(result.rows[0].netWeightG, 500);
  assert.equal(result.rows[1].bestOffer.deliveredPrice, null);
  assert.equal(result.rows[1].bestOffer.productPrice, 20);
  assert.equal(result.rows[2].bestOffer, null);
  assert.equal(result.rows[3].bestOffer, null);
  assert.equal(result.rows[3].presentationState, "RECENT");
});

test("one product card never mixes offers from different canonical variants", () => {
  const comparison = loadComparison();
  const wideVariant = { ...offer(1).product_variant, id: 7001, size_value: 500 };
  const smallVariant = { ...offer(1).product_variant, id: 7002, size_value: 250 };
  const result = comparison.normalizeTwoProductComparison([
    product(1, [
      offer(10, { product_variant: wideVariant }),
      offer(11, {
        product_variant: wideVariant,
        retailer: { id: 2, name: "Retailer Two", slug: "retailer-two" },
      }),
      offer(12, { price: 5, product_variant: smallVariant }),
    ]),
  ], { now: NOW });
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].exactPackLabel, "500g");
  assert.equal(result.rows[0].offerCount, 2);
  assert.equal(result.rows[0].retailerCount, 2);
  assert.deepEqual(result.rows[0].offers.map((candidate) => candidate.id), ["10", "11"]);
});

test("selection parsing is strict and all neutral states are explicit", () => {
  const comparison = loadComparison();
  const rows = comparison.normalizeTwoProductComparison([product(1), product(2)], { now: NOW }).rows;
  assert.equal(comparison.normalizeComparisonProductId("01"), null);
  assert.equal(comparison.normalizeComparisonProductId(["1"]), null);
  assert.equal(comparison.selectTwoProducts(rows, null, null).state, "empty");
  assert.equal(comparison.selectTwoProducts(rows, "1", null).state, "partial");
  assert.equal(comparison.selectTwoProducts(rows, "1", "1").state, "duplicate");
  assert.equal(comparison.selectTwoProducts(rows, "1", "999").state, "not_found");
  assert.equal(comparison.selectTwoProducts(rows, "1", "2").state, "ready");
});

test("known delivery produces an objective winner while unknown delivery never does", () => {
  const comparison = loadComparison();
  const knownRows = comparison.normalizeTwoProductComparison([
    product(1, [offer(10, { price: 20, shipping_cost: 3 })]),
    product(2, [offer(20, { price: 25, shipping_cost: 4 })]),
  ], { now: NOW }).rows;
  const knownMetrics = productComparisonMetrics.buildProductComparisonMetrics(
    knownRows[0],
    knownRows[1]
  );
  assert.equal(
    knownMetrics.find((metric) => metric.key === "delivered_total").outcome,
    "left"
  );

  const uncertainRows = comparison.normalizeTwoProductComparison([
    product(1, [offer(10, { price: 20, shipping_cost: 3 })]),
    product(2, [offer(20, { price: 19, shipping_cost: null })]),
  ], { now: NOW }).rows;
  const uncertainMetrics = productComparisonMetrics.buildProductComparisonMetrics(
    uncertainRows[0],
    uncertainRows[1]
  );
  const delivered = uncertainMetrics.find((metric) => metric.key === "delivered_total");
  assert.equal(delivered.label, "Known delivered total");
  assert.equal(delivered.outcome, null);
  assert.equal(delivered.right.display, "Delivery calculated by retailer");
});

test("lower cost per serving wins, equal displayed values tie, and missing rows stay hidden", () => {
  const comparison = loadComparison();
  const rows = comparison.normalizeTwoProductComparison([product(1), product(2)], { now: NOW }).rows;
  const left = { ...rows[0], pricePerServing: 0.995 };
  const right = { ...rows[1], pricePerServing: 1.25 };
  const metrics = productComparisonMetrics.buildProductComparisonMetrics(left, right);
  const perServing = metrics.find((metric) => metric.key === "price_per_serving");
  assert.equal(perServing.outcome, "left");
  assert.ok(
    productComparisonMetrics.buildQuickComparisonVerdict(metrics).left.includes(
      "Lower cost per serving"
    )
  );

  const tied = productComparisonMetrics.buildProductComparisonMetrics(
    { ...left, pricePerServing: 1.001 },
    { ...right, pricePerServing: 1.004 }
  ).find((metric) => metric.key === "price_per_serving");
  assert.equal(tied.outcome, "tie");
  assert.equal(tied.tieLabel, "Same cost per serving");

  const missing = productComparisonMetrics.buildProductComparisonMetrics(
    { ...rows[0], proteinPerServingG: null, costPer25gProtein: null },
    { ...rows[1], proteinPerServingG: null, costPer25gProtein: null }
  );
  assert.equal(missing.some((metric) => metric.key === "protein_per_serving"), false);
  assert.equal(missing.some((metric) => metric.key === "cost_per_25g_protein"), false);
});

test("category-aware facts are evidence-backed and information-only amounts never win", () => {
  const comparison = loadComparison();
  const rows = comparison.normalizeTwoProductComparison([product(1), product(2)], { now: NOW }).rows;
  const proteinMetrics = productComparisonMetrics.buildProductComparisonMetrics(
    { ...rows[0], category: "Protein", proteinPerServingG: 20 },
    { ...rows[1], category: "Whey Protein", proteinPerServingG: 25 }
  );
  assert.equal(
    proteinMetrics.find((metric) => metric.key === "protein_per_serving").outcome,
    "right"
  );

  const creatineMetrics = productComparisonMetrics.buildProductComparisonMetrics(
    { ...rows[0], category: "Creatine", creatinePerServingG: 5 },
    { ...rows[1], category: "Creatine", creatinePerServingG: 3 }
  );
  const creatine = creatineMetrics.find((metric) => metric.key === "creatine_per_serving");
  assert.equal(creatine.direction, "INFORMATION_ONLY");
  assert.equal(creatine.outcome, null);

  const preWorkoutMetrics = productComparisonMetrics.buildProductComparisonMetrics(
    {
      ...rows[0],
      category: "Pre Workout",
      preWorkoutFacts: {
        productId: "1",
        productVariantId: "2010",
        caffeineFreeConfirmed: false,
        facts: [{
          key: "caffeine",
          informationState: "present_with_amount",
          amountPerServingMg: 250,
          servingSizeValue: 10,
          servingSizeUnit: "g",
          servingBasisText: "One scoop",
          ingredientForm: null,
          ingredientRatio: null,
          sourceKinds: ["product_label"],
        }],
      },
    },
    {
      ...rows[1],
      category: "Pre Workout",
      preWorkoutFacts: {
        productId: "2",
        productVariantId: "2020",
        caffeineFreeConfirmed: true,
        facts: [{
          key: "caffeine",
          informationState: "confirmed_absent",
          amountPerServingMg: null,
          servingSizeValue: null,
          servingSizeUnit: null,
          servingBasisText: null,
          ingredientForm: null,
          ingredientRatio: null,
          sourceKinds: ["product_label"],
        }],
      },
    }
  );
  const caffeine = preWorkoutMetrics.find((metric) => metric.key === "caffeine_per_serving");
  assert.equal(caffeine.direction, "INFORMATION_ONLY");
  assert.equal(caffeine.outcome, null);
  assert.equal(caffeine.right.display, "Confirmed absent");
});

test("cross-category comparison keeps universal metrics and suppresses incompatible facts", () => {
  const comparison = loadComparison();
  const rows = comparison.normalizeTwoProductComparison([product(1), product(2)], { now: NOW }).rows;
  const left = { ...rows[0], category: "Protein", proteinPerServingG: 25 };
  const right = { ...rows[1], category: "Creatine", creatinePerServingG: 5 };
  const metrics = productComparisonMetrics.buildProductComparisonMetrics(left, right);
  assert.equal(productComparisonMetrics.isCrossCategoryComparison(left, right), true);
  assert.ok(metrics.some((metric) => metric.key === "product_price"));
  assert.equal(metrics.some((metric) => metric.key === "protein_per_serving"), false);
  assert.equal(metrics.some((metric) => metric.key === "creatine_per_serving"), false);
});

test("out-of-stock exact variants remain identifiable without a stale current price", () => {
  const comparison = loadComparison();
  const [row] = comparison.normalizeTwoProductComparison([
    product(1, [offer(10, { in_stock: false })]),
  ], { now: NOW }).rows;
  assert.equal(row.presentationState, "OUT_OF_STOCK");
  assert.equal(row.bestOffer, null);
  assert.equal(row.exactVariantLabel, "500g");
});

test("price history summary ignores invalid values and reports the comparable period", () => {
  const comparison = loadComparison();
  const summary = comparison.summarizeComparisonPriceHistory([
    { offer_id: 1, total_price: 24.99, checked_at: "2026-08-01T10:00:00.000Z" },
    { offer_id: 1, total_price: 20.5, checked_at: "2026-08-03T10:00:00.000Z" },
    { offer_id: 1, total_price: null, checked_at: "2026-08-04T10:00:00.000Z" },
    { offer_id: 1, total_price: 19, checked_at: "invalid" },
  ]);
  assert.deepEqual(summary, {
    lowestDeliveredPrice: 20.5,
    firstRecordedAt: "2026-08-01T10:00:00.000Z",
    lastRecordedAt: "2026-08-03T10:00:00.000Z",
    recordCount: 2,
  });
});

test("comparison history requires the same current proven identity anchor and one existing read", async () => {
  const base = loadComparison();
  const [row] = base.normalizeTwoProductComparison([product(1, [offer(10)])], { now: NOW }).rows;
  const current = row.bestOffer;
  assert.ok(current && row.exactVariantId);
  const anchor = { offer_id: current.id, identity_series_id: "7", price: current.productPrice,
    shipping_cost: current.shippingCost, total_price: current.deliveredPrice.totalPrice,
    checked_at: current.lastCheckedAt, evidence_status: "proven", currency: "GBP", in_stock: true, anomaly_flags: [] };
  const previous = { ...anchor, checked_at: "2026-08-25T11:00:00.000Z", price: 22, total_price: 25.99 };
  let records = [anchor, previous, { ...previous, identity_series_id: "8", price: 1, total_price: 4.99 }];
  let reads = 0;
  const query = { select() { return this; }, in() { return this; }, order() { return this; },
    then(resolve, reject) { return Promise.resolve({ data: records, error: null }).then(resolve, reject); } };
  const comparison = loadComparison({ "./supabase": { supabase: { from(table) {
    assert.equal(table, "price_history"); reads++; return query;
  } } } });
  const proven = await comparison.getTwoProductPriceHistory([row]);
  assert.equal(reads, 1);
  assert.equal(proven[row.id].lowestDeliveredPrice, 23.99);
  assert.equal(proven[row.id].recordCount, 2);
  records = [previous];
  assert.equal((await comparison.getTwoProductPriceHistory([row]))[row.id], null);
  records = [{ ...anchor, evidence_status: null, identity_series_id: null }];
  assert.equal((await comparison.getTwoProductPriceHistory([row]))[row.id], null);
});

async function productionHistoryFixture() {
  const checked = new Date().toISOString();
  const rows = [product(1, [offer(10, { last_checked_at: checked }),
    offer(11, { price: 30, last_checked_at: checked,
      retailer: { id: 2, name: "Retailer Two", slug: "retailer-two" },
      product_variant: { ...offer(10).product_variant } })]),
  product(2, [offer(20, { last_checked_at: checked })])];
  const reads = [];
  let records = [];
  const comparison = loadComparison({ "./supabase": { supabase: { from(table) {
    reads.push(table);
    assert.ok(["products", "price_history"].includes(table));
    const query = { select() { return this; }, eq() { return this; }, is() { return this; },
      in(key, ids) { assert.equal(key, "offer_id"); assert.deepEqual(ids, ["10", "20"]); return this; },
      order() { return this; }, range() { return Promise.resolve({ data: rows, count: rows.length, error: null }); },
      then(resolve, reject) { return Promise.resolve({ data: records, error: null }).then(resolve, reject); } };
    return query;
  } } } });
  // This invokes the real loader: normalize -> attach facts -> production compaction.
  const result = await comparison.getTwoProductComparison();
  const selection = comparison.selectTwoProducts(result.rows, "1", "2");
  assert.equal(selection.state, "ready");
  const current = selection.left.bestOffer;
  const anchor = { offer_id: current.id, identity_series_id: "7", price: current.productPrice,
    shipping_cost: current.shippingCost, total_price: current.deliveredPrice.totalPrice,
    checked_at: current.lastCheckedAt, evidence_status: "proven", currency: "GBP", in_stock: true, anomaly_flags: [] };
  const previous = { ...anchor, checked_at: new Date(Date.parse(checked) - 86400000).toISOString(), price: 19, total_price: 22.99 };
  records = [anchor, previous,
    { ...previous, offer_id: "11", identity_series_id: "9", price: 1, total_price: 4.99 },
    { ...previous, identity_series_id: "8", price: 1, total_price: 4.99 }];
  return { comparison, result, selection, reads, anchor, previous, setRecords(value) { records = value; } };
}

test("production-compacted comparison renders the current best retailer's confirmed history series", async () => {
  const fixture = await productionHistoryFixture();
  const { comparison, result, selection, reads } = fixture;
  const history = await comparison.getTwoProductPriceHistory([selection.left, selection.right]);
  assert.equal(history["1"]?.lowestDeliveredPrice, 22.99);
  assert.equal(history["1"]?.recordCount, 2);
  assert.equal(history["2"], null);
  assert.deepEqual(reads, ["products", "price_history"]);
  assert.equal(selection.left.referenceVariant, null);
  assert.deepEqual(selection.left.bestOffer.nutritionVariant, { id: 2010 });
  assert.deepEqual(selection.left.offers.map(item => item.nutritionVariant), [{ id: 2010 }, { id: 2010 }]);
  const page = loadComparisonPage(comparison, result);
  const html = renderToStaticMarkup(await page.default({ searchParams: Promise.resolve({ left: "1", right: "2" }) }));
  assert.match(html.replace(/<[^>]+>/g, ""), /£22\.99 · 2 records/);
  assert.match(html, /current best retailer/);
  assert.match(html, /not a historical minimum across all retailers/);
  assert.doesNotMatch(html, /£4\.99 ·/);
  assert.deepEqual(reads, ["products", "price_history", "price_history"], "one unchanged history read per render");
});

test("production-compacted history still rejects missing, conflicting and unproven identities", async () => {
  const f = await productionHistoryFixture();
  const rows = [f.selection.left, f.selection.right];
  for (const nutritionVariant of [null, { id: 999 }]) {
    const changed = { ...rows[0], bestOffer: { ...rows[0].bestOffer, nutritionVariant } };
    assert.equal((await f.comparison.getTwoProductPriceHistory([changed, rows[1]]))["1"], null);
  }
  const unresolved = { ...rows[0], bestOffer: { ...rows[0].bestOffer, variantResolution: "unresolved" } };
  assert.equal((await f.comparison.getTwoProductPriceHistory([unresolved, rows[1]]))["1"], null);
  for (const records of [[f.previous], [{ ...f.anchor, evidence_status: "unproven" }, f.previous],
    [{ ...f.anchor, identity_series_id: null }], [{ ...f.anchor, price: 21, total_price: 24.99 }, f.previous]]) {
    f.setRecords(records);
    assert.equal((await f.comparison.getTwoProductPriceHistory(rows))["1"], null);
  }
});

test("the public comparison caches the complete catalogue within the production size limit", async (t) => {
  const { fixture, loadPage } = require("./benchmark-public-render");
  t.mock.timers.enable({ apis: ["Date"], now: NOW });
  const productCount = 1557;
  const data = fixture(productCount, "Creatine", 3);
  data.history = [];
  const page = loadPage(data, "compare");

  const cold = await page.run();
  assert.ok(page.calls.filter(({ table }) => table === "products").length > 1, "fixture exercises catalogue pagination");
  const selector = cold.boundaryProps.find(({ component }) => component.endsWith("SearchableComparisonSelectors.tsx:default"));
  const availableIds = data.products
    .filter(({ offers }) => offers.some(offer => offer.in_stock && offer.last_checked_at === NOW.toISOString()))
    .map(({ id }) => String(id));
  assert.deepEqual(new Set(selector.props.options.map(({ id }) => id)), new Set(availableIds));
  const entries = await page.cacheSizes();
  assert.equal(entries.length, 1, "all products fit in the existing shared catalogue entry");
  assert.ok(entries[0].bytes < 2 * 1024 * 1024, `serialized cache entry is ${entries[0].bytes} bytes`);

  const warm = await page.run();
  assert.equal(page.calls.length, 0, "the warm base route makes no data reads");
  for (const key of ["html", "metadata", "boundaryProps"]) assert.deepEqual(warm[key], cold[key]);

  const pair = await page.run({ left: "10004", right: "10008" });
  assert.ok(page.calls.every(({ table }) => table === "price_history"), "the warm pair reuses the catalogue");
  assert.equal(pair.metadata.robots.index, false);
  assert.match(pair.html, /\/product\/[^"\s]+\?variant=\d+/);
  assert.deepEqual(await page.cacheSizes(), entries);
});

test("search and product pages expose secondary compare entry points without bypassing tracked offers", () => {
  const searchCard = fs.readFileSync(path.join(root, "app/components/ProductResultCard.tsx"), "utf8");
  const productPage = fs.readFileSync(path.join(root, "app/product/[id]/page.tsx"), "utf8");
  const comparePage = fs.readFileSync(path.join(root, "app/compare/page.tsx"), "utf8");
  for (const source of [searchCard, productPage]) {
    assert.match(source, /pathname:\s*"\/compare"/);
    assert.match(source, /query:\s*\{\s*left:/);
    assert.match(source, />\s*Compare\s*</);
  }
  assert.match(comparePage, /comparisonProductHref/);
  assert.doesNotMatch(comparePage, /href=\{row\.bestOffer\.url\}/);
  assert.match(comparePage, /overflow-x-clip/);
  assert.match(comparePage, /grid-cols-2/);
});

test("complete catalogue query is paginated and exact variant resolution is strict", async () => {
  const calls = [];
  const rows = [product(1, [offer(10, { last_checked_at: new Date().toISOString() })])];
  const builder = new Proxy({}, {
    get: (_target, name) => (...args) => {
      calls.push([name, ...args]);
      return name === "range" ? { data: rows, error: null, count: 1 } : builder;
    },
  });
  let resolverOptions;
  const comparison = loadComparison({
    "./categoryComparisonVariants": {
      resolveCategoryComparisonVariants: async (products, options) => {
        resolverOptions = options;
        return products;
      },
    },
    "./supabase": {
      supabase: { from: (table) => { calls.push(["from", table]); return builder; } },
    },
  });
  const result = await comparison.getTwoProductComparison();
  assert.equal(result.error, false);
  assert.deepEqual(resolverOptions, { failOnError: true });
  assert.ok(calls.some((call) => call[0] === "range" && call[1] === 0 && call[2] === 199));
  assert.ok(calls.some((call) => call[0] === "select" && call[2]?.count === "exact"));
});

test("live-verified base is indexable while parameters stay noindex and no winner is claimed", async () => {
  const comparison = loadComparison();
  const normalized = comparison.normalizeTwoProductComparison([product(1), product(2)], { now: NOW });
  const result = { ...normalized, error: false };
  const page = loadComparisonPage(comparison, result);
  const baseMetadata = await page.generateMetadata();
  assert.deepEqual(baseMetadata.robots, { index: true, follow: true });
  assert.equal(baseMetadata.alternates.canonical, "/compare");
  const parameterMetadata = await page.generateMetadata({ searchParams: Promise.resolve({ left: "1", right: "2" }) });
  assert.deepEqual(parameterMetadata.robots, { index: false, follow: true });
  const html = renderToStaticMarkup(React.createElement(page.TwoProductComparisonPageContent, {
    result,
    params: { left: "1", right: "2" },
  }));
  assert.match(html, /Compare two supplements side by side/);
  assert.match(html, /Selected variant: 500g/);
  assert.match(html, /Total delivered price/);
  assert.match(html, /not an overall score or a quality recommendation/i);
  assert.equal(
    (html.match(/href="\/product\/product-1\?variant=2010"/g) || []).length,
    2,
    "product image and name preserve the exact variant"
  );
  assert.match(html, /href="\/product\/product-1\?variant=2010#retailer-offers"/);
  assert.equal((html.match(/No clear measurable advantage/g) || []).length, 2);
  assert.doesNotMatch(html, /Choose Product [AB] if your priority is/);
  assert.doesNotMatch(html, /is the winner|best product|recommended product/i);
  assert.deepEqual(page.buildTwoProductComparisonStructuredData()["@graph"].map((node) => node["@type"]), ["WebPage", "BreadcrumbList"]);
});

test("comparison links fall back without a variant and verdict reasons retain Choose Product copy", () => {
  const comparison = loadComparison();
  const normalized = comparison.normalizeTwoProductComparison([
    product(1, [offer(10, { price: 15, shipping_cost: 3 })]),
    product(2, [offer(20, { price: 25, shipping_cost: 4 })]),
  ], { now: NOW });
  normalized.rows[0] = { ...normalized.rows[0], exactVariantId: null };
  const result = { ...normalized, error: false };
  const page = loadComparisonPage(comparison, result);
  const html = renderToStaticMarkup(React.createElement(page.TwoProductComparisonPageContent, {
    result,
    params: { left: "1", right: "2" },
  }));

  assert.equal(
    (html.match(/href="\/product\/product-1"/g) || []).length,
    2,
    "product image and name use the product URL fallback"
  );
  assert.match(html, /href="\/product\/product-1#retailer-offers"/);
  assert.match(html, /Choose Product A if your priority is/);
  assert.match(html, /No clear measurable advantage/);
});
