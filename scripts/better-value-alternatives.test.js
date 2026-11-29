const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");

function compileModule(filename, mocks = {}) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });
  const mod = new Module(filename, module);
  const originalLoad = Module._load;

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent === mod && Object.prototype.hasOwnProperty.call(mocks, request)) {
      return mocks[request];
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

const featurePath = path.join(
  process.cwd(),
  "app",
  "lib",
  "betterValueAlternatives.ts"
);
const featureSource = fs.readFileSync(featurePath, "utf8");
const productPageSource = fs.readFileSync(
  path.join(process.cwd(), "app", "product", "[id]", "page.tsx"),
  "utf8"
);
const analyticsSource = fs.readFileSync(
  path.join(process.cwd(), "app", "components", "ProductAnalytics.tsx"),
  "utf8"
);

const { selectBetterValueAlternatives } = compileModule(featurePath, {
  "server-only": {},
  react: { cache: (fn) => fn },
  "./categoryComparison": { normalizeCategoryComparison: () => ({ rows: [] }) },
  "./categoryComparisonVariants": {
    resolveCategoryComparisonVariants: async (products) => products,
  },
  "./nutritionMetrics": { getEffectiveNutritionMetrics: (product) => product },
  "./comparisonProductLinks": compileModule(path.join(process.cwd(), "app/lib/comparisonProductLinks.ts")),
  "./proteinTaxonomy": compileModule(path.join(process.cwd(), "app/lib/proteinTaxonomy.ts")),
  "./supabase": { supabase: {} },
});

function row(id, overrides = {}) {
  return {
    id: String(id),
    name: `Product ${id}`,
    brand: "Example",
    category: "Whey Protein",
    image: null,
    productUrl: `/product/${id}`,
    productFormat: "powder",
    presentationState: "LIVE",
    bestOffer: {
      variantResolution: "resolved",
      deliveredPrice: { productPrice: 20, shippingCost: 0, totalPrice: 20 },
    },
    costPer25gProtein: null,
    pricePerServing: null,
    pricePerKg: null,
    pricePerUnit: null,
    ...overrides,
  };
}

const options = {
  currentProductId: "current",
  category: "Whey Protein",
  productFormat: "powder",
};

test("selects at most three cheaper alternatives on one shared verified basis", () => {
  const result = selectBetterValueAlternatives(
    [
      row("current", { costPer25gProtein: 1 }),
      row("d", { costPer25gProtein: 0.8 }),
      row("b", { costPer25gProtein: 0.6 }),
      row("c", { costPer25gProtein: 0.7 }),
      row("a", { costPer25gProtein: 0.6, name: "Alpha" }),
      row("higher", { costPer25gProtein: 1.1 }),
    ],
    options
  );

  assert.equal(result.basis, "cost_per_25g_protein");
  assert.equal(result.currentValue, 1);
  assert.deepEqual(result.rows.map((candidate) => candidate.id), ["a", "b", "c"]);
  assert.ok(result.rows.every((candidate) => candidate.value < result.currentValue));
});

test("excludes stale, unavailable, unresolved, mismatched and incomparable candidates", () => {
  const result = selectBetterValueAlternatives(
    [
      row("current", { pricePerServing: 2 }),
      row("valid", { pricePerServing: 1.5 }),
      row("stale", { pricePerServing: 1, presentationState: "RECHECK" }),
      row("unavailable", { pricePerServing: 1, presentationState: "UNAVAILABLE" }),
      row("unresolved", {
        pricePerServing: 1,
        bestOffer: { variantResolution: "unresolved", deliveredPrice: { totalPrice: 10 } },
      }),
      row("unknown-delivery", {
        pricePerServing: 1,
        bestOffer: { variantResolution: "resolved", deliveredPrice: null },
      }),
      row("category", { pricePerServing: 1, category: "Creatine" }),
      row("format", { pricePerServing: 1, productFormat: "capsule" }),
      row("incomparable", { pricePerKg: 1 }),
    ],
    options
  );

  assert.equal(result.basis, "price_per_serving");
  assert.deepEqual(result.rows.map((candidate) => candidate.id), ["valid"]);
});

test("falls through to the first basis with a cheaper comparable candidate", () => {
  const result = selectBetterValueAlternatives(
    [
      row("current", {
        costPer25gProtein: 1,
        pricePerServing: 2,
        pricePerKg: 30,
      }),
      row("protein-higher", {
        costPer25gProtein: 1.1,
        pricePerServing: 1.5,
        pricePerKg: 20,
      }),
      row("kg-only", { pricePerKg: 10 }),
    ],
    options
  );

  assert.equal(result.basis, "price_per_serving");
  assert.deepEqual(result.rows.map((candidate) => candidate.id), ["protein-higher"]);
});

test("unit comparisons require the same verified unit type", () => {
  const capsuleOptions = { ...options, productFormat: "capsule" };
  const result = selectBetterValueAlternatives(
    [
      row("current", {
        productFormat: "capsule",
        pricePerUnit: { price: 0.5, unitType: "capsule" },
      }),
      row("tablet", {
        productFormat: "capsule",
        pricePerUnit: { price: 0.2, unitType: "tablet" },
      }),
      row("capsule", {
        productFormat: "capsule",
        pricePerUnit: { price: 0.3, unitType: "capsule" },
      }),
    ],
    capsuleOptions
  );

  assert.equal(result.basis, "price_per_unit");
  assert.deepEqual(result.rows.map((candidate) => candidate.id), ["capsule"]);
});

test("fails closed when the current product lacks a resolved current offer", () => {
  for (const current of [
    row("current", { presentationState: "RECHECK", pricePerKg: 20 }),
    row("current", {
      pricePerKg: 20,
      bestOffer: { variantResolution: "unresolved", deliveredPrice: { totalPrice: 20 } },
    }),
  ]) {
    assert.deepEqual(
      selectBetterValueAlternatives([current, row("candidate", { pricePerKg: 10 })], options),
      { basis: null, currentValue: null, rows: [] }
    );
  }
});

test("loader reuses comparison contracts, paginates completely and has no write path", () => {
  assert.match(featureSource, /normalizeCategoryComparison/);
  assert.match(featureSource, /resolveCategoryComparisonVariants/);
  assert.match(featureSource, /getEffectiveNutritionMetrics/);
  assert.match(featureSource, /\{ count: "exact" \}/);
  assert.match(featureSource, /\.eq\("category", category\)/);
  assert.match(featureSource, /\.eq\("product_format", productFormat\)/);
  assert.match(featureSource, /\.range\(from, from \+ BETTER_VALUE_PAGE_SIZE - 1\)/);
  assert.doesNotMatch(featureSource, /\.(?:insert|update|upsert|delete)\(/);
});

test("product page renders only the bounded section and tracks impressions and clicks", () => {
  assert.match(productPageSource, /betterValueAlternatives\.rows\.length > 0/);
  assert.match(productPageSource, /Better-value alternatives/);
  assert.match(productPageSource, /Compare ingredients and serving directions/);
  assert.match(productPageSource, /BetterValueAlternativesImpression/);
  assert.match(productPageSource, /BetterValueAlternativeLink/);
  assert.match(analyticsSource, /view_better_value_alternatives/);
  assert.match(analyticsSource, /select_better_value_alternative/);
  assert.doesNotMatch(analyticsSource, /preventDefault/);
});

function veganRow(id, value, overrides = {}) {
  return row(id, {
    name: `Example Vegan Protein ${id}`, costPer25gProtein: value,
    bestOffer: { variantResolution: "resolved", deliveredPrice: { totalPrice: 20 }, nutritionVariant: { id: `${id}01`, product_id: String(id), is_active: true, display_name: "Vanilla 500g" } },
    ...overrides,
  });
}
const veganOptions = { ...options, currentProductId: "1" };

test("vegan taxonomy filters animal and unknown candidates before ranking and the three-result limit", () => {
  const current = veganRow("1", 2);
  const candidates = [
    veganRow("2", 0.1, { name: "Applied Nutrition BEEF-XP Protein" }),
    veganRow("3", 0.2, { name: "Example Whey Protein" }),
    veganRow("4", 0.3, { name: "Example Casein Protein" }),
    veganRow("5", 0.4, { name: "Example Egg Protein" }),
    veganRow("6", 0.5, { name: "Example Protein Powder" }),
    veganRow("7", 1.3), veganRow("8", 1.1), veganRow("9", 1.2), veganRow("10", 1.4),
  ];
  const result = selectBetterValueAlternatives([current, ...candidates], veganOptions);
  assert.deepEqual(result.rows.map((candidate) => candidate.id), ["8", "9", "7"]);
  assert.deepEqual(result.rows.map((candidate) => candidate.productUrl), ["/product/8?variant=801", "/product/9?variant=901", "/product/7?variant=701"]);
  assert.equal(result.basis, "cost_per_25g_protein");
  assert.ok(Math.abs(result.rows[0].savingPercent - 45) < 1e-12);
});

test("vegan alternatives require the represented active variant and reject variant-level animal conflicts", () => {
  const current = veganRow("1", 2);
  const invalid = [
    veganRow("2", 0.1, { bestOffer: { variantResolution: "resolved", deliveredPrice: { totalPrice: 10 }, nutritionVariant: { id: "201", product_id: "2", is_active: true, display_name: "Whey Protein Vanilla" } } }),
    veganRow("3", 0.2, { bestOffer: { variantResolution: "resolved", deliveredPrice: { totalPrice: 10 }, nutritionVariant: { id: "301", product_id: "999", is_active: true } } }),
    veganRow("4", 0.3, { bestOffer: { variantResolution: "resolved", deliveredPrice: { totalPrice: 10 }, nutritionVariant: { id: "401", product_id: "4", is_active: false } } }),
    veganRow("5", 0.4, { bestOffer: { variantResolution: "resolved", deliveredPrice: { totalPrice: 10 } } }),
    veganRow("6", 0.5, { bestOffer: { variantResolution: "resolved", deliveredPrice: null } }),
  ];
  assert.deepEqual(selectBetterValueAlternatives([current, ...invalid], veganOptions), { basis: null, currentValue: null, rows: [] });
  const result = selectBetterValueAlternatives([current, ...invalid, veganRow("7", 1.5), veganRow("8", 1.3)], veganOptions);
  assert.deepEqual(result.rows.map((candidate) => candidate.id), ["8", "7"]);
  const conflictingCurrent = { ...current, bestOffer: { ...current.bestOffer, nutritionVariant: { ...current.bestOffer.nutritionVariant, flavour_label: "Milk Protein" } } };
  assert.deepEqual(selectBetterValueAlternatives([conflictingCurrent, veganRow("7", 1.5)], veganOptions).rows, []);
});

test("vegan identity overrides raw Whey Protein category while non-vegan ranking and canonical destinations stay unchanged", () => {
  const nonVegan = veganRow("1", 2, { name: "Example Whey Protein" });
  const beef = veganRow("2", 0.8, { name: "Applied Nutrition BEEF-XP Protein" });
  const unknown = veganRow("3", 1, { name: "Example Protein Powder" });
  const result = selectBetterValueAlternatives([nonVegan, beef, unknown, veganRow("4", 1.5)], veganOptions);
  assert.deepEqual(result.rows.map((candidate) => candidate.id), ["2", "3", "4"]);
  assert.deepEqual(result.rows.map((candidate) => candidate.productUrl), ["/product/2", "/product/3", "/product/4"]);
  assert.deepEqual(selectBetterValueAlternatives([veganRow("1", 2), beef, unknown], veganOptions).rows, []);
});

function runtimeFixture({ large = false, vegan = true } = {}) {
  const mappings = [];
  const checkedAt = new Date().toISOString();
  let nextMapping = 1000;
  function product(id, name, offerSpecs, metrics = {}) {
    return {
      id, name, slug: `test-${id}`, brand: "TEST ONLY", category: "Whey Protein", image: null,
      product_format: "powder", net_weight_g: 500, serving_count_verified: 20,
      serving_size_g: 25, protein_per_serving_g: 19, unit_pricing_verified: true,
      nutrition_verified: true, is_active: true, merged_into_product_id: null, merged_at: null,
      ...metrics,
      offers: offerSpecs.map(({ variantId = `${id}01`, price, delivery, mappingId, override = {} }, index) => {
        const retailerProductId = mappingId || String(nextMapping++);
        mappings.push({ id: retailerProductId, product_id: id, product_variant: {
          id: variantId, product_id: id, is_active: true, display_name: "Vanilla powder",
          size_value: metrics.net_weight_g || 500, size_unit: "g", nutrition_override: override,
        } });
        return { id: `${id}${index}`, retailer_product_id: retailerProductId,
          price, shipping_cost: delivery, in_stock: true, last_checked_at: checkedAt,
          url: `https://test-only.example/${retailerProductId}`,
          retailer: { id: String(index + 1), name: `TEST ONLY ${index}`, slug: `test-${index}` } };
      }),
    };
  }
  const source = product("71", vegan ? "TEST ONLY Vegan Protein 500g" : "TEST ONLY Whey Protein 500g", [
    { variantId: "1624", price: 17.67, delivery: 3.99 },
    { variantId: "1624", price: 17.99, delivery: 4.99 },
    { variantId: "1624", price: 19.99, delivery: 0, mappingId: "999999" },
  ]);
  const alternative = product("897", vegan ? "TEST ONLY Plant Protein 2kg" : "TEST ONLY Whey Protein 2kg", [
    { variantId: "1484", price: 35.99, delivery: 3.99 },
  ], { net_weight_g: 2000, serving_count_verified: 66, serving_size_g: 30, protein_per_serving_g: 21 });
  const products = [source, alternative];
  if (large) for (let i = 0; i < 125; i++) products.push(product(String(90000 + i), "TEST ONLY Whey Protein 500g",
    Array.from({ length: i === 0 ? 35 : 8 }, () => ({ price: 100, delivery: 5 }))));
  // SQL can return older mappings before the newly added cheapest exact offer.
  mappings.sort((a, b) => a.id === "999999" ? 1 : b.id === "999999" ? -1 : a.id.localeCompare(b.id));
  return { products, mappings, source, alternative };
}

function runtimeLoader(fixture, { omitMapping = null } = {}) {
  const reads = [];
  const freshness = compileModule(path.join(process.cwd(), "app/lib/offerFreshness.ts"));
  const category = compileModule(path.join(process.cwd(), "app/lib/categoryComparison.ts"), {
    "./creatineLaunch": { isCreatineOfferFresh: freshness.isOfferFresh },
    "./offerFreshness": freshness,
    "./pricing": compileModule(path.join(process.cwd(), "app/lib/pricing.ts")),
  });
  function client(identity) {
    return { from(table) {
      const read = { identity, table, filters: [] }; reads.push(read);
      const query = {
        select(value) { read.select = value; return query; },
        eq() { return query; }, is() { return query; }, order() { return query; },
        in(key, ids) { read.filters.push([key, ids]); return query; },
        range(from, to) { read.range = [from, to]; return query; },
        then(resolve, reject) {
          if (!identity) return Promise.resolve({ data: fixture.products, count: fixture.products.length, error: null }).then(resolve, reject);
          const rows = fixture.mappings.filter(row => row.id !== omitMapping);
          // Reproduce the service's existing 1000-row cap without raising it.
          const data = table === "retailer_products" ? rows.slice(0, 1000) : fixture.products.slice(0, 1000).map(product => ({
            retailer_products: rows.filter(row => row.product_id === product.id).slice(0, 1000),
          }));
          return Promise.resolve({ data, error: null }).then(resolve, reject);
        },
      };
      return query;
    } };
  }
  const variants = compileModule(path.join(process.cwd(), "app/lib/categoryComparisonVariants.ts"), {
    "server-only": {}, "./supabaseAdmin": { supabaseAdmin: client(true) },
  });
  const feature = compileModule(featurePath, {
    "server-only": {}, react: { cache: fn => fn }, "./categoryComparison": category,
    "./categoryComparisonVariants": variants,
    "./nutritionMetrics": compileModule(path.join(process.cwd(), "app/lib/nutritionMetrics.ts")),
    "./comparisonProductLinks": compileModule(path.join(process.cwd(), "app/lib/comparisonProductLinks.ts")),
    "./proteinTaxonomy": compileModule(path.join(process.cwd(), "app/lib/proteinTaxonomy.ts")),
    "./supabase": { supabase: client(false) },
  });
  return { ...feature, ...variants, reads };
}

test("1031 mappings retain the cheapest exact offer and correct savings with the same two reads", async () => {
  const fixture = runtimeFixture({ large: true });
  assert.equal(fixture.products.length, 127);
  assert.equal(fixture.mappings.length, 1031);
  const loader = runtimeLoader(fixture);
  const result = await loader.getBetterValueAlternatives("71", "Whey Protein", "powder", "1624");
  assert.equal(result.currentValue, 19.99 / 20 / 19 * 25);
  const alternative = result.rows.find(row => row.id === "897");
  assert.ok(alternative);
  assert.equal(alternative.value, 39.98 / 66 / 21 * 25);
  assert.equal(alternative.savingPercent, (result.currentValue - alternative.value) / result.currentValue * 100);
  assert.equal(alternative.savingPercent.toFixed(1), "45.2");
  assert.equal(loader.reads.length, 2);
  assert.deepEqual(loader.reads[0].range, [0, 199]);
  assert.equal(loader.reads[1].filters.find(([key]) => key === "retailer_products.id")[1].length, 1031);
  assert.doesNotMatch(loader.reads[1].select, /\blimit\b/i);
});

test("selected variants use their own price and reviewed nutrition, never the cheaper family variant", async () => {
  const fixture = runtimeFixture();
  const other = { ...fixture.source.offers[2], id: "other", retailer_product_id: "888888", price: 15 };
  fixture.source.offers.push(other);
  fixture.mappings.push({ id: "888888", product_id: "71", product_variant: {
    id: "1008", product_id: "71", is_active: true, size_value: 500, size_unit: "g",
    nutrition_override: { serving_count_verified: 18, protein_per_serving_g: 17, unit_pricing_verified: true, nutrition_verified: true },
  } });
  const loader = runtimeLoader(fixture);
  const forest = await loader.getBetterValueAlternatives("71", "Whey Protein", "powder", "1624");
  const chocolate = await loader.getBetterValueAlternatives("71", "Whey Protein", "powder", "1008");
  assert.equal(forest.currentValue, 19.99 / 20 / 19 * 25);
  assert.equal(chocolate.currentValue, 15 / 18 / 17 * 25);
  assert.notEqual(forest.rows[0].savingPercent, chocolate.rows[0].savingPercent);
});

test("savings use delivered unrounded values and unknown delivery never becomes zero", async () => {
  const fixture = runtimeFixture();
  const result = await runtimeLoader(fixture).getBetterValueAlternatives("71", "Whey Protein", "powder", "1624");
  const alternative = result.rows[0];
  assert.equal(alternative.value, 39.98 / 66 / 21 * 25);
  assert.notEqual(alternative.value, 35.99 / 66 / 21 * 25);
  assert.notEqual(alternative.savingPercent, (1.32 - 0.72) / 1.32 * 100);
  fixture.source.offers.forEach(offer => { offer.shipping_cost = null; });
  assert.deepEqual(await runtimeLoader(fixture).getBetterValueAlternatives("71", "Whey Protein", "powder", "1624"), { basis: null, currentValue: null, rows: [] });
});

test("incomplete mapping responses fail closed rather than manufacture savings from a higher source price", async () => {
  const fixture = runtimeFixture();
  const loader = runtimeLoader(fixture, { omitMapping: "999999" });
  await assert.rejects(loader.resolveCategoryComparisonVariants(fixture.products, { failOnError: true }), /Incomplete exact product variants/);
  const defaultResult = await loader.resolveCategoryComparisonVariants(fixture.products);
  assert.ok(defaultResult.flatMap(product => product.offers).every(offer => offer.variant_resolution === "unresolved"));
});

test("missing nutrition or unresolved selected identity cannot invent a protein saving", async () => {
  const fixture = runtimeFixture();
  fixture.source.nutrition_verified = false;
  const result = await runtimeLoader(fixture).getBetterValueAlternatives("71", "Whey Protein", "powder", "1624");
  assert.notEqual(result.basis, "cost_per_25g_protein");
  const absent = runtimeFixture();
  absent.mappings.filter(row => row.product_id === "71").forEach(row => { row.product_variant = null; });
  assert.deepEqual(await runtimeLoader(absent).getBetterValueAlternatives("71", "Whey Protein", "powder", "1624"), { basis: null, currentValue: null, rows: [] });
});

test("non-vegan products receive the same exact delivered-price correction without changing ranking", async () => {
  const fixture = runtimeFixture({ large: true, vegan: false });
  const result = await runtimeLoader(fixture).getBetterValueAlternatives("71", "Whey Protein", "powder", "1624");
  assert.equal(result.currentValue, 19.99 / 20 / 19 * 25);
  assert.equal(result.rows[0].id, "897");
  assert.equal(result.rows[0].savingPercent.toFixed(1), "45.2");
});
