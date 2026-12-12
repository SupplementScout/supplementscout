const assert = require("node:assert/strict");
const fs = require("fs");
const Module = require("module");
const path = require("path");
const test = require("node:test");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function loadProductModule(relativeFile = "app/lib/productPresentation.ts") {
  const filename = path.join(process.cwd(), relativeFile);
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });
  const mod = new Module(filename, module);

  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(outputText, filename);

  return mod.exports;
}

function loadReviewedPreWorkoutFactsComponent() {
  const factsFilename = path.join(process.cwd(), "app", "lib", "reviewedPreWorkoutFacts.ts");
  const componentFilename = path.join(process.cwd(), "app", "components", "ReviewedPreWorkoutFacts.tsx");
  const compile = (filename, jsx) => ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      ...(jsx ? { jsx: ts.JsxEmit.ReactJSX } : {}),
    },
    fileName: filename,
  }).outputText;
  const factsModule = new Module(factsFilename, module);
  factsModule.filename = factsFilename;
  factsModule.paths = Module._nodeModulePaths(path.dirname(factsFilename));
  factsModule._compile(compile(factsFilename, false), factsFilename);

  const componentModule = new Module(componentFilename, module);
  const originalLoad = Module._load;
  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent === componentModule && request === "../lib/reviewedPreWorkoutFacts") {
      return factsModule.exports;
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    componentModule.filename = componentFilename;
    componentModule.paths = Module._nodeModulePaths(path.dirname(componentFilename));
    componentModule._compile(compile(componentFilename, true), componentFilename);
  } finally {
    Module._load = originalLoad;
  }
  return componentModule.exports.default;
}

const {
  buildProductKeyFacts,
  buildProductMetadataDescription,
  buildProductSummary,
  isAbePumpProduct,
  isMyproteinClearWheyProduct,
  isStandardAbeProduct,
  selectedVariantPack,
  selectedVariantPresentation,
} = loadProductModule();

function product(overrides = {}) {
  return {
    id: "999",
    name: "Example Complete Protein",
    brand: "Example Nutrition",
    category: "Protein",
    product_format: "powder",
    net_weight_g: null,
    net_volume_ml: null,
    serving_count_verified: null,
    unit_count: null,
    unit_type: null,
    serving_size_g: null,
    serving_size_ml: null,
    protein_per_serving_g: null,
    creatine_per_serving_g: null,
    nutrition_verified: false,
    ...overrides,
  };
}

test("selected physical dimensions determine the heading and pack facts", () => {
  const cases = [
    ["NOCCO BCAA Drink 330ml", 330, "ml", 12, "liquid", "NOCCO BCAA Drink 12 × 330ml"],
    ["USN Muscle Fuel Anabolic 4kg", 2000, "g", 1, "powder", "USN Muscle Fuel Anabolic 2kg"],
    ["Optimum Nutrition Gold Standard 100% Whey 2.27kg", 450, "g", 1, "powder", "Optimum Nutrition Gold Standard 100% Whey 450g"],
    ["Optimum Nutrition Gold Standard 100% Whey 2.27kg", 480, "g", 1, "powder", "Optimum Nutrition Gold Standard 100% Whey 480g"],
    ["PER4M Protein Bars Box of 12 x 62g", 62, "g", 12, "bar", "PER4M Protein Bars 12 × 62g"],
    ["PER4M Protein Bar 12 x 62g", 62, "g", 1, "bar", "PER4M Protein Bar 62g"],
    ["Example Energy Drink 12 x 500ml", 500, "ml", 1, "liquid", "Example Energy Drink 500ml"],
    ["PER4M Creatine Sherbet Sticks 20 x 6.1g", 6.1, "g", 20, "powder", "PER4M Creatine Sherbet Sticks 20 × 6.1g"],
    ["Naughty Boy Energy Pre-Workout 390g", 30, "servings", 1, "powder", "Naughty Boy Energy Pre-Workout 390g"],
    ["Example Creatine 30 capsules", 60, "capsules", 1, "capsule", "Example Creatine 60 capsules"],
    ["Example Minerals 30 tablets", 60, "tablets", 1, "tablet", "Example Minerals 60 tablets"],
  ];
  for (const [name, size_value, size_unit, pack_count, product_format, expected] of cases) {
    const canonical = product({ name, product_format });
    const variant = { size_value, size_unit, pack_count, product_format };
    const selected = selectedVariantPresentation(canonical, canonical, variant);
    assert.equal(selected.name, expected);
    assert.equal(canonical.name, name);
    if (product_format === "liquid") assert.equal(selected.net_volume_ml, size_value * pack_count);
    if (pack_count > 1) {
      assert.ok(buildProductKeyFacts(selected, variant).some((fact) => fact.label === "Pack size"));
    }
  }
});

test("incomplete pack dimensions never add a size or multiplier", () => {
  const canonical = product({ name: "Example Whey 2.27kg" });
  for (const variant of [
    { size_value: 450, size_unit: "g", pack_count: null },
    { size_value: 450, size_unit: null, pack_count: 1 },
    { size_value: null, size_unit: "g", pack_count: 12 },
    { size_value: 450, size_unit: "g", pack_count: 1.5 },
  ]) {
    assert.equal(selectedVariantPack(variant), null);
    assert.equal(selectedVariantPresentation(canonical, canonical, variant).name, canonical.name);
    assert.equal(buildProductKeyFacts(canonical, variant).some((fact) => fact.label === "Pack size"), false);
  }
});

test("the product route shows the selected pack and compares only that variant", () => {
  const route = fs.readFileSync(path.join(process.cwd(), "app/product/[id]/page.tsx"), "utf8");
  assert.match(route, /<h1[^>]*>\s*\{selectedPresentation\.name\}/);
  assert.match(route, /const retailerOfferGroups = groupProductOffers\(selectedOffers\)/);
  assert.match(route, /getResolvedOfferVariantId\(offer\) === String\(selectedVariant.id\)/);
  assert.match(route, /Offers for other flavours and packs/);
  assert.match(route, /product: \{ \.\.\.product, name: selectedPresentation\.name \}/);
  assert.match(route, /canonical: productUrl/);
  assert.match(route, /Choose a flavour and pack to compare its retailer offers/);
});

test("standard ABE buying context requires the exact owner-reviewed product identity", () => {
  const abe = product({ id: "215", slug: "applied-nutrition-abe-ultimate-pre-workout-315g", name: "Applied Nutrition ABE Ultimate Pre-Workout 315g", brand: "Applied Nutrition", category: "Pre Workout", product_format: "powder" });
  assert.equal(isStandardAbeProduct(abe), true);
  assert.equal(isStandardAbeProduct({ ...abe, id: 215 }), true);
  assert.equal(isStandardAbeProduct({ ...abe, product_format: null }), true, "the exact canonical product currently has a legacy null format; no catalogue write is needed");
  for (const override of [
    { id: "481", slug: "applied-nutrition-abe-pump-500g", name: "Applied Nutrition ABE Pump 500g" },
    { id: "1467", slug: "applied-nutrition-abe-ultimate-pre-workout-shot" },
    { id: "900", name: "Applied Nutrition ABE Energy RTD Drink" },
    { slug: null }, { slug: "copied-abe-slug" }, { id: "999" },
    { name: "Applied Nutrition ABE Ultimate Pre-Workout 330g" },
    { brand: "Another brand" }, { category: "Whey Protein" }, { product_format: "liquid" },
  ]) assert.equal(isStandardAbeProduct({ ...abe, ...override }), false, JSON.stringify(override));
});

// Exercise the actual async page and its existing offer/fact renderers. These
// fixtures are synthetic regression inputs, never production price evidence.
async function renderProductPage({ productOverrides = {}, variantId = "1672", variantOverrides = {}, extraVariants = [], extraOffers = [], enrichmentOverrides = {}, offerOverrides = {}, empty = false, failure = false, facts = true, reviewedFacts, history = [] } = {}) {
  const base = product({ id: "215", slug: "applied-nutrition-abe-ultimate-pre-workout-315g", name: "Applied Nutrition ABE Ultimate Pre-Workout 315g", brand: "Applied Nutrition", category: "Pre Workout", product_format: "powder", net_weight_g: 315, is_active: true, merged_into_product_id: null, image: null, unit_pricing_verified: false, ...productOverrides });
  const variant = { id: "1672", product_id: "215", display_name: "Baddy Berry / 315g", flavour_label: "Baddy Berry", size_value: 315, size_unit: "g", pack_count: 1, product_format: "powder", is_default: false, is_active: true, nutrition_override: {}, ...variantOverrides };
  const offer = { id: "11", retailer_product_id: "101", product_variant_id: "1672", retailer_id: "10", price: 17, shipping_cost: 4, in_stock: true, last_checked_at: new Date().toISOString(), url: "https://retailer.example/abe", retailer: { id: "10", name: "Fixture retailer", slug: "fixture", logo: null, website: "https://retailer.example" }, ...offerOverrides };
  const reads = [];
  const variants = [variant, ...extraVariants];
  const pageOffers = [offer, ...extraOffers];
  const client = { from(table) {
    reads.push(table);
    const filters = {};
    const query = { select() { return this; }, eq(key, value) { filters[key] = value; return this; }, in() { return this; }, lte() { return this; }, limit() { return this; }, order() { return this; }, maybeSingle() { return Promise.resolve({ data: base, error: null }); }, then(resolve, reject) {
      const data = table === "offers" ? (empty || failure ? [] : pageOffers) : table === "product_variants" ? variants.filter(v => filters.id === undefined || String(v.id) === String(filters.id)) : table === "price_history" ? history : table === "retailer_products" ? pageOffers.map(o => ({ id: o.retailer_product_id, product_variant: { ...variants.find(v => String(v.id) === String(o.product_variant_id)), ...enrichmentOverrides } })) : [];
      return Promise.resolve({ data: failure && table !== "products" ? null : data, error: failure ? { message: "Fixture source failure" } : null }).then(resolve, reject);
    } }; return query;
  } };
  const modules = new Map();
  function compile(filename) {
    if (modules.has(filename)) return modules.get(filename).exports;
    const mod = new Module(filename, module); modules.set(filename, mod);
    mod.filename = filename; mod.paths = Module._nodeModulePaths(path.dirname(filename));
    mod.require = name => {
      if (name === "server-only") return {};
      if (name.endsWith("/supabase")) return { supabase: client };
      if (name.endsWith("/supabaseAdmin")) return { supabaseAdmin: client };
      if (name.endsWith("/betterValueAlternatives")) return { getBetterValueAlternatives: async () => ({ basis: null, rows: [] }) };
      if (name.endsWith("/reviewedPreWorkoutFacts.server")) return { loadAppliedPreWorkoutFacts: async () => reviewedFacts ?? (facts ? new Map([["1672", { productId: "215", productVariantId: "1672", caffeineFreeConfirmed: false, facts: [{ key: "caffeine", informationState: "present_with_amount", amountPerServingMg: 200, servingSizeValue: 10.5, servingSizeUnit: "g", servingBasisText: "Fixture exact-variant serving of 10.5 g", ingredientForm: null, ingredientRatio: null, sourceKinds: ["manufacturer_source"] }] }]]) : new Map()) };
      if (name.endsWith("/SaveToMySupplementsButton")) return { __esModule: true, default: () => null };
      if (name === "next/navigation") return { notFound() { throw new Error("404"); }, permanentRedirect() { throw new Error("redirect"); } };
      if (name === "next/image") return { __esModule: true, default: () => null };
      if (name === "next/link") return { __esModule: true, default: ({ href, children, prefetch, ...props }) => React.createElement("a", { ...props, href: typeof href === "string" ? href : href.pathname + "?" + new URLSearchParams(href.query) }, children) };
      if (name.startsWith(".")) {
        const candidate = path.resolve(path.dirname(filename), name);
        for (const ext of [".ts", ".tsx"]) if (fs.existsSync(candidate + ext)) return compile(candidate + ext);
      }
      return Module.prototype.require.call(mod, name);
    };
    mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { fileName: filename, compilerOptions: { esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
    return mod.exports;
  }
  const page = compile(path.join(process.cwd(), "app/product/[id]/page.tsx"));
  const props = { params: Promise.resolve({ id: base.slug }), searchParams: Promise.resolve(variantId == null ? {} : { variant: variantId }) };
  const metadata = await page.generateMetadata(props);
  return { html: renderToStaticMarkup(await page.default(props)), metadata, reads };
}

test("ABE buying copy preserves exact variant, dynamic delivered prices, tracked links and metadata", async () => {
  const a = await renderProductPage();
  assert.match(a.html, /Compare UK retailer offers for the standard ABE/);
  assert.match(a.html, /Standard ABE or ABE Pump\?/);
  assert.match(a.html, /Baddy Berry \/ 315g/);
  assert.match(a.html, /200 mg[\s\S]*10\.5 g/);
  assert.match(a.html, /£21\.00/);
  assert.match(a.html, /\/go\/11\?source=product_best_offer/);
  assert.match(a.html, /href="\/compare\?left=215&amp;right=481"/);
  assert.match(a.html, /href="\/product\/applied-nutrition-abe-pump-500g"/);
  assert.equal(a.metadata.title, "Applied Nutrition ABE Ultimate Pre-Workout 315g");
  assert.equal(a.metadata.alternates.canonical, "https://www.supplementscout.co.uk/product/applied-nutrition-abe-ultimate-pre-workout-315g");
  assert.equal(a.metadata.robots, undefined);
  assert.doesNotMatch(a.html, /£[\d.]+ per serving|30 verified servings/);
  const b = await renderProductPage({ offerOverrides: { price: 23, shipping_cost: 5 } });
  assert.match(b.html, /£28\.00/);
  assert.equal(b.metadata.description, a.metadata.description);
  assert.deepEqual(b.reads, a.reads, "copy adds no query or per-retailer query");
});

test("ABE content does not turn missing delivery, stale offers or failed sources into a current price", async () => {
  const unknown = await renderProductPage({ offerOverrides: { shipping_cost: null }, facts: false });
  assert.match(unknown.html, /[Dd]elivery[^<]*unknown|[Uu]nknown delivery/);
  assert.match(unknown.html, /No reviewed ingredient facts are available for this exact/);
  assert.doesNotMatch(unknown.html, /200 mg|£21\.00/);
  for (const state of [{ empty: true }, { failure: true }, { offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } }, { offerOverrides: { in_stock: false } }]) {
    const { html } = await renderProductPage(state);
    assert.match(html, /Price unavailable/);
    assert.doesNotMatch(html, /href="\/go\/11|£21\.00|"@type":"Product"/);
  }
});

test("ABE context cannot leak onto Pump or unrelated cards", async () => {
  for (const overrides of [
    { id: "481", slug: "applied-nutrition-abe-pump-500g", name: "Applied Nutrition ABE Pump 500g" },
    { id: "12", slug: "per4m-whey-protein-2kg", name: "Per4m Whey Protein 2kg", brand: "Per4m", category: "Whey Protein" },
    { id: "999", slug: "another-product", name: "Another product" },
  ]) {
    const { html } = await renderProductPage({ productOverrides: overrides, variantId: undefined, facts: false });
    assert.doesNotMatch(html, /Standard ABE or ABE Pump\?|Compare UK retailer offers for the standard ABE/);
    if (overrides.id !== "481") assert.doesNotMatch(html, /Compare ABE and ABE Pump/);
  }
});

const pumpIdentity = { id: "481", slug: "applied-nutrition-abe-pump-500g", name: "Applied Nutrition ABE Pump 500g", brand: "Applied Nutrition", category: "Pre Workout", product_format: null };
const pumpDescription = "Compare Applied Nutrition ABE Pump 500g prices in the UK. Check flavours, retailer offers, known delivery costs and reviewed caffeine facts where available.";
const PUMP_TEST_NOW = new Date("2026-11-19T08:00:00Z");
function renderPump(options = {}) {
  return renderProductPage({
    ...options, facts: false, variantId: options.variantId ?? "763",
    productOverrides: { ...pumpIdentity, net_weight_g: null, ...options.productOverrides },
    variantOverrides: { id: "763", product_id: "481", display_name: "Tigers Blood / 500g", flavour_label: "Tigers Blood", size_value: 500, ...options.variantOverrides },
    offerOverrides: { product_variant_id: "763", last_checked_at: PUMP_TEST_NOW.toISOString(), ...options.offerOverrides },
  });
}

test("Pump metadata requires the exact catalogue identity and never rewrites its neutral schema summary", () => {
  const p = product(pumpIdentity);
  assert.equal(isAbePumpProduct(p), true);
  assert.equal(isAbePumpProduct({ ...p, id: 481, product_format: "powder" }), true);
  assert.equal(buildProductMetadataDescription(p), pumpDescription);
  assert.ok(pumpDescription.length <= 160);
  assert.equal(buildProductSummary(p), "Applied Nutrition ABE Pump 500g is a pre-workout supplement.");
  for (const changed of [{ id: "215" }, { id: "1467" }, { id: "999" }, { slug: null }, { slug: "another-abe-pump" }, { name: "Applied Nutrition ABE Pump 375g" }, { brand: "Another brand" }, { category: "Whey Protein" }, { product_format: "liquid" }]) {
    const other = { ...p, ...changed };
    assert.equal(isAbePumpProduct(other), false, JSON.stringify(changed));
    assert.equal(buildProductMetadataDescription(other), buildProductSummary(other));
  }
});

test("Pump SSR adds one contextual paragraph after offers and keeps exact metadata, links, variant and schema", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: PUMP_TEST_NOW.getTime() });
  const a = await renderPump();
  assert.equal((a.html.match(/<h1\b/g) || []).length, 1);
  assert.match(a.html, /ABE Pump is a separate product from the/);
  assert.match(a.html, /href="\/product\/applied-nutrition-abe-ultimate-pre-workout-315g"/);
  assert.match(a.html, /href="\/compare\?left=215&amp;right=481"/);
  assert.ok(a.html.indexOf("Retailer offers") < a.html.indexOf("ABE Pump is a separate product"));
  assert.match(a.html, /Tigers Blood \/ 500g/);
  assert.match(a.html, /href="\/go\/11\?source=product_best_offer"/);
  assert.match(a.html, /href="\/go\/11\?source=product_offer_list"/);
  assert.equal(a.metadata.title, pumpIdentity.name);
  assert.equal(a.metadata.description, pumpDescription);
  assert.equal(a.metadata.openGraph.description, pumpDescription);
  assert.equal(a.metadata.twitter.description, pumpDescription);
  assert.equal(a.metadata.alternates.canonical, "https://www.supplementscout.co.uk/product/" + pumpIdentity.slug);
  assert.equal(a.metadata.robots, undefined);
  assert.doesNotMatch(a.html, /Standard ABE or ABE Pump\?|Compare UK retailer offers for the standard ABE|complete stimulant.free|all flavours.*caffeine.free|200 mg/i);
  const script = JSON.parse(a.html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  const productSchema = script["@graph"].find(x => x["@type"] === "Product");
  assert.ok(productSchema);
  assert.doesNotMatch(productSchema.description, /separate product|Compare ABE|reviewed caffeine/);
  const b = await renderPump({ offerOverrides: { price: 23, shipping_cost: 5 } });
  assert.match(a.html, /£21\.00/);assert.match(b.html, /£28\.00/);
  assert.deepEqual(a.metadata, b.metadata);
  assert.deepEqual(a.reads, b.reads);
  const standard = await renderProductPage();
  assert.deepEqual(a.reads, standard.reads, "Pump editorial needs no additional data call");
  assert.doesNotMatch(standard.html, /ABE Pump is a separate product from the/);
});

test("Pump caffeine absence needs its own approved and applied candidate and cannot cross variant or product", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: PUMP_TEST_NOW.getTime() });
  const { resolveAppliedPreWorkoutFacts } = loadProductModule("app/lib/reviewedPreWorkoutFacts.ts");
  const candidate = { product_id: "481", product_variant_id: "763", proposed_field: "caffeine_per_serving_mg", proposed_value: null, proposed_unit: null, approved_value: null, source_quantity_value: null, source_quantity_unit: null, quantity_basis: null, serving_basis_value: null, serving_basis_unit: null, serving_basis_text: null, ingredient_form: null, ingredient_ratio: null, status: "approved", information_state: "confirmed_absent", source_type: "manufacturer_source", source_url: "https://example.test/pump-label", warning_flags: [] };
  const applied = { caffeine: { information_state: "confirmed_absent" } };
  const proved = resolveAppliedPreWorkoutFacts("481", "763", applied, [candidate]);
  assert.equal(proved.caffeineFreeConfirmed, true);
  const good = await renderPump({ reviewedFacts: new Map([["763", proved]]) });
  assert.match(good.html, /data-product-variant-id="763"/);
  assert.match(good.html, /Confirmed absent/);
  for (const [productId, variantId, override, rows] of [["481", "763", {}, [candidate]], ["481", "763", applied, []], ["481", "763", applied, [{ ...candidate, status: "pending" }]], ["481", "760", applied, [candidate]], ["215", "763", applied, [candidate]]]) {
    const missing = resolveAppliedPreWorkoutFacts(productId, variantId, override, rows);
    assert.equal(missing.caffeineFreeConfirmed, false);
  }
  const other = await renderPump({ variantId: "760", variantOverrides: { id: "760", display_name: "Blue Razz / 500g", flavour_label: "Blue Razz" }, offerOverrides: { product_variant_id: "760" }, reviewedFacts: new Map([["763", proved]]) });
  assert.doesNotMatch(other.html, /Confirmed absent/);
  assert.match(other.html, /No reviewed ingredient facts are available for this exact/);
  assert.match(other.html, /missing information does not mean caffeine-free/);
});

test("Pump keeps missing shipping, stale/OOS/failed offers and generic variants safe", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: PUMP_TEST_NOW.getTime() });
  const unknown = await renderPump({ offerOverrides: { shipping_cost: null } });
  assert.doesNotMatch(unknown.html, /£21\.00/);
  assert.match(unknown.html, /[Dd]elivery[^<]*unknown|[Uu]nknown delivery/);
  for (const state of [{ empty: true }, { failure: true }, { offerOverrides: { in_stock: false } }, { offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } }]) {
    const { html } = await renderPump(state);
    assert.match(html, /Price unavailable/);
    assert.doesNotMatch(html, /£21\.00|href="\/go\/11|"@type":"Product"/);
    assert.match(html, /ABE Pump is a separate product/);
  }
  const generic = await renderPump({ empty: true, variantId: "475", variantOverrides: { id: "475", display_name: "Default", flavour_label: null, size_value: null, size_unit: null, product_format: null, is_default: true }, offerOverrides: { product_variant_id: "475" } });
  assert.doesNotMatch(generic.html, /Confirmed absent|"@type":"Product"/);
  const unresolved = await renderPump({ offerOverrides: { product_variant_id: null } });
  assert.doesNotMatch(unresolved.html, /"@type":"Product"/);
});

test("Pump copy and description stay off other ABE identities, PER4M and unreviewed formats", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: PUMP_TEST_NOW.getTime() });
  for (const productOverrides of [{ id: "215", slug: "applied-nutrition-abe-ultimate-pre-workout-315g", name: "Applied Nutrition ABE Ultimate Pre-Workout 315g" }, { id: "1467", slug: "applied-nutrition-abe-pre-workout-shot", name: "Applied Nutrition ABE Shot" }, { id: "900", name: "Applied Nutrition ABE RTD" }, { id: "12", slug: "per4m-whey-protein-2kg", name: "Per4m Whey Protein 2kg", brand: "Per4m", category: "Whey Protein" }, { id: "999", brand: "Another brand" }, { product_format: "liquid" }, { slug: "unreviewed-pump" }]) {
    const { html, metadata } = await renderPump({ productOverrides });
    assert.doesNotMatch(html, /ABE Pump is a separate product from the/);
    assert.notEqual(metadata.description, pumpDescription);
  }
});

const clearWheyIdentity = { id: "1470", slug: "myprotein-clear-whey-protein-isolate", name: "Myprotein Clear Whey Protein Isolate", brand: "Myprotein", category: "Whey Protein", product_format: "powder" };
const clearWheyMetadataDescription = "Compare Myprotein Clear Whey Protein Isolate prices in the UK. Check available flavours, exact pack sizes, retailer offers and known delivery costs.";
function renderClearWhey(options = {}) {
  const { productOverrides, variantOverrides, offerOverrides, ...rest } = options;
  return renderProductPage({
    variantId: null, facts: false,
    productOverrides: { ...clearWheyIdentity, net_weight_g: null, ...productOverrides },
    variantOverrides: { id: "4649", product_id: "1470", display_name: "Peach Tea / 244 g", flavour_label: "Peach Tea", size_value: 244, ...variantOverrides },
    offerOverrides: { product_variant_id: "4649", ...offerOverrides },
    ...rest,
  });
}
function clearWheySummary(html) {
  return html.match(/<h2[^>]*>Product summary<\/h2>([\s\S]*?)<\/section>/)?.[1] || "";
}

test("Clear Whey copy requires every exact catalogue identity field, including powder format", () => {
  assert.equal(isMyproteinClearWheyProduct(clearWheyIdentity), true);
  assert.equal(isMyproteinClearWheyProduct({ ...clearWheyIdentity, id: 1470 }), true);
  for (const override of [{ id: "1471" }, { slug: null }, { slug: "myprotein-impact-whey-protein" }, { name: "Myprotein Impact Whey Isolate" }, { brand: "Another brand" }, { category: "Vegan Protein" }, { product_format: "liquid" }, { product_format: null }]) {
    assert.equal(isMyproteinClearWheyProduct({ ...clearWheyIdentity, ...override }), false, JSON.stringify(override));
  }
});

test("Clear Whey server summary reports two exact packs as one retailer, without assuming 500g or nutrition", async () => {
  const orange = { id: "4633", product_id: "1470", display_name: "Orange Mango / 261 g", flavour_label: "Orange Mango", size_value: 261, size_unit: "g", pack_count: 1, product_format: "powder", nutrition_override: {}, is_active: true, is_default: false };
  const extra = { id: "12", retailer_product_id: "102", product_variant_id: "4633", retailer_id: "10", price: 19, shipping_cost: 4, in_stock: true, last_checked_at: new Date().toISOString(), retailer: { id: "10", name: "Fixture retailer", slug: "fixture" }, url: "https://retailer.example/orange" };
  const result = await renderClearWhey({ extraVariants: [orange], extraOffers: [extra] });
  const summary = clearWheySummary(result.html);
  assert.match(summary, /whey isolate protein powder/);
  assert.match(summary, /Peach Tea \/ 244 g; Orange Mango \/ 261 g/);
  assert.match(summary, /1 tracked UK retailer\. This is a single-retailer listing/);
  assert.match(summary, /Nutrition has not been verified for this exact flavour and pack/);
  assert.match(summary, /href="\/whey-isolate"/);
  assert.match(result.html, /href="\/go\/11\?source=product_best_offer"/);
  assert.match(result.html, /href="\/go\/11\?source=product_offer_list"/);
  const selectedOrange = await renderClearWhey({ variantId: "4633", extraVariants: [orange], extraOffers: [extra] });
  assert.match(selectedOrange.html, /href="\/go\/12\?source=product_best_offer"/);
  assert.doesNotMatch(clearWheySummary(selectedOrange.html), /Peach Tea \/ 244 g/);
  assert.doesNotMatch(result.html, /500\s?g|£[\d.]+ per 25g|"@type":"Product"/);
  assert.equal((result.html.match(/<h1\b/g) || []).length, 1);
});

test("Clear Whey copy reuses dynamic totals and preserves metadata while exact Product schema stays variant-bound", async () => {
  const a = await renderClearWhey({ variantId: "4649" });
  const b = await renderClearWhey({ variantId: "4649", offerOverrides: { price: 31, shipping_cost: 6 } });
  assert.match(a.html, /£21\.00/);
  assert.match(b.html, /£37\.00/);
  assert.deepEqual(b.metadata, a.metadata);
  assert.equal(a.metadata.title, clearWheyIdentity.name);
  assert.equal(a.metadata.description, clearWheyMetadataDescription);
  assert.equal(a.metadata.openGraph.description, clearWheyMetadataDescription);
  assert.equal(a.metadata.twitter.description, clearWheyMetadataDescription);
  assert.equal(a.metadata.alternates.canonical, "https://www.supplementscout.co.uk/product/myprotein-clear-whey-protein-isolate");
  assert.equal(a.metadata.robots, undefined);
  assert.match(a.html, /"@type":"Product"/);
  assert.match(a.html, /is a whey isolate protein powder/);
  assert.deepEqual(b.reads, a.reads, "copy adds no data call or per-retailer read");
});

test("Clear Whey approved metadata description requires the complete exact identity and leaves summary unchanged", () => {
  const p = product(clearWheyIdentity);
  assert.equal(buildProductMetadataDescription(p), clearWheyMetadataDescription);
  assert.equal(buildProductSummary(p), "Myprotein Clear Whey Protein Isolate is a supplement.");
  for (const override of [{ id: "999" }, { slug: undefined }, { slug: null }, { slug: "another-slug" }, { name: "Myprotein Impact Whey Isolate" }, { brand: "Another brand" }, { category: "Vegan Protein" }, { product_format: null }, { product_format: "liquid" }]) {
    const other = { ...p, ...override };
    assert.equal(buildProductMetadataDescription(other), buildProductSummary(other), JSON.stringify(override));
  }
});

test("generateMetadata preserves ABE, PER4M and other products across description, Open Graph and Twitter", async () => {
  for (const identity of [
    { id: "215", slug: "applied-nutrition-abe-ultimate-pre-workout-315g", name: "Applied Nutrition ABE Ultimate Pre-Workout 315g", brand: "Applied Nutrition", category: "Pre Workout" },
    { id: "12", slug: "per4m-whey-protein-2kg", name: "Per4m Whey Protein 2kg", brand: "Per4m" },
    { id: "1469", slug: "myprotein-impact-whey-isolate-powder", name: "Myprotein Impact Whey Isolate Powder" },
    { id: "338", slug: "applied-nutrition-clear-whey-protein-875g", name: "Applied Nutrition Clear Whey Protein 875g", brand: "Applied Nutrition" },
    { id: "999", slug: "unrelated-product", name: "Unrelated Product", brand: "Example Nutrition" },
  ]) {
    const expected = buildProductSummary(product({ ...clearWheyIdentity, ...identity }));
    const { metadata, html } = await renderClearWhey({ productOverrides: identity });
    assert.equal(metadata.description, expected, identity.slug);
    assert.equal(metadata.openGraph.description, expected);
    assert.equal(metadata.twitter.description, expected);
    assert.equal(metadata.title, identity.name);
    assert.equal(metadata.alternates.canonical, `https://www.supplementscout.co.uk/product/${identity.slug}`);
    assert.doesNotMatch(html, /Compare Myprotein Clear Whey Protein Isolate prices in the UK/);
  }
  const { html } = await renderClearWhey({ variantId: "4649" });
  assert.match(clearWheySummary(html), /is a whey isolate protein powder/);
  assert.doesNotMatch(html, /Compare Myprotein Clear Whey Protein Isolate prices in the UK/);
});

test("Clear Whey current coverage excludes stale, OOS, missing-price and failed-source offers", async () => {
  for (const options of [{ empty: true }, { failure: true }, { offerOverrides: { in_stock: false } }, { offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } }, { offerOverrides: { price: null } }]) {
    const result = await renderClearWhey(options), summary = clearWheySummary(result.html);
    assert.match(summary, /No current, identified flavour-and-pack offer is available/);
    assert.doesNotMatch(summary, /Currently listed|1 tracked|Peach Tea \/ 244 g/);
    assert.doesNotMatch(result.html, /£21\.00|"@type":"Product"/);
    assert.match(summary, /whey isolate protein powder/);
  }
  const unknown = await renderClearWhey({ offerOverrides: { shipping_cost: null } });
  assert.match(clearWheySummary(unknown.html), /When delivery is unknown/);
  assert.match(unknown.html, /Product price/);
  assert.doesNotMatch(unknown.html, /£21\.00|£[\d.]+ per 25g/);
});

test("Clear Whey summary never guesses a label from an unresolved, wrong or incomplete mapped pack", async () => {
  for (const enrichmentOverrides of [{ id: "999" }, { size_value: null }, { size_unit: null }, { pack_count: null }, { product_format: "liquid" }, { is_default: true }]) {
    const { html } = await renderClearWhey({ enrichmentOverrides });
    assert.match(clearWheySummary(html), /No current, identified flavour-and-pack offer is available/);
    assert.doesNotMatch(clearWheySummary(html), /Currently listed|1 tracked/);
  }
});

test("Clear Whey selection does not borrow another pack and multiple retailers do not become a single-store claim", async () => {
  const secondStore = { id: "12", retailer_product_id: "102", product_variant_id: "4649", retailer_id: "20", price: 22, shipping_cost: 4, in_stock: true, last_checked_at: new Date().toISOString(), retailer: { id: "20", name: "Second fixture retailer", slug: "second" }, url: "https://retailer.example/second" };
  const result = await renderClearWhey({ variantId: "4649", extraOffers: [secondStore] });
  assert.match(clearWheySummary(result.html), /2 tracked UK retailers/);
  assert.doesNotMatch(clearWheySummary(result.html), /single-retailer|Orange Mango|261 g|500 g/);
});

test("Clear Whey description cannot leak to other Myprotein products, brands, ABE or PER4M", async () => {
  for (const productOverrides of [
    { id: "100", slug: "myprotein-impact-whey-protein", name: "Myprotein Impact Whey Protein" },
    { id: "101", slug: "myprotein-impact-whey-isolate", name: "Myprotein Impact Whey Isolate" },
    { id: "338", slug: "applied-nutrition-clear-whey-protein-875g", name: "Applied Nutrition Clear Whey Protein 875g", brand: "Applied Nutrition" },
    { id: "215", slug: "applied-nutrition-abe-ultimate-pre-workout-315g", name: "Applied Nutrition ABE Ultimate Pre-Workout 315g", brand: "Applied Nutrition", category: "Pre Workout" },
    { id: "12", slug: "per4m-whey-protein-2kg", name: "Per4m Whey Protein 2kg", brand: "Per4m" },
    { product_format: null },
  ]) {
    const { html } = await renderClearWhey({ productOverrides });
    assert.doesNotMatch(clearWheySummary(html), /Currently listed for this selection|This is a single-retailer listing|Flavours can have different pack weights/);
  }
});

test("buildProductSummary uses only neutral identity and verified facts", () => {
  assert.equal(
    buildProductSummary(
      product({
        name: "Example Formula",
        category: "Whey Protein",
        net_weight_g: 600,
        serving_count_verified: 20,
      })
    ),
    "Example Formula is a protein powder from Example Nutrition. This 600 g product contains 20 verified servings."
  );
});

test("carton key facts expose per-bar packaging and total mass without changing single/unknown packs", () => {
  const base = product({ product_format: "bar", net_weight_g: 660 });
  const variant = { size_value: 55, size_unit: "g", pack_count: 12, product_format: "bar" };
  const facts = buildProductKeyFacts(base, variant);
  assert.deepEqual(facts.find(f=>f.label === "Net weight"), { label: "Net weight", value: "660 g" });
  assert.deepEqual(facts.find(f=>f.label === "Pack size"), { label: "Pack size", value: "12 × 55 g (660 g total)" });
  for (const pack_count of [1, null, undefined, 0, -1, 1.5]) {
    const single = buildProductKeyFacts(product({ product_format: "bar", net_weight_g: 55 }), { ...variant, pack_count });
    assert.equal(single.find(f=>f.label === "Net weight").value, "55 g");
    assert.equal(single.some(f=>f.label === "Pack size"), false);
  }
  assert.equal(buildProductKeyFacts(base, { ...variant, size_unit: "ml" }).some(f=>f.label === "Pack size"), false);
  const page = fs.readFileSync("app/product/[id]/page.tsx", "utf8");
  assert.match(page, /buildProductKeyFacts\(selectedPresentation, selectedVariant\)/);
  assert.equal((page.match(/size_unit,\s*pack_count,/g) || []).length, 3);
});

test("summary falls back to category when format is unavailable", () => {
  assert.equal(
    buildProductSummary(
      product({ name: "Example Formula", product_format: null })
    ),
    "Example Formula is a protein supplement from Example Nutrition."
  );
});

test("summary remains complete without weight or servings", () => {
  assert.equal(
    buildProductSummary(product()),
    "Example Complete Protein is a supplement from Example Nutrition."
  );
});

test("summary handles missing brand and category without nullish text", () => {
  const summary = buildProductSummary(
    product({ brand: null, category: null, product_format: null })
  );

  assert.equal(summary, "Example Complete Protein is a supplement.");
  assert.doesNotMatch(summary, /null|undefined/i);
});

test("summary ignores legacy servings, description claims, and values in name", () => {
  const summary = buildProductSummary(
    product({
      name: "Example Powder 5kg 100 Servings",
      servings: 100,
      description: "Cure anxiety\\n✓ detox",
    })
  );

  assert.equal(
    summary,
    "Example Powder 5kg 100 Servings is a protein supplement from Example Nutrition."
  );
  assert.doesNotMatch(summary, /cure|anxiety|detox|✓|\\n/i);
});

test("category and format mappings use natural supplement language", () => {
  const cases = [
    [
      { name: "Example Formula", category: "Whey Protein", product_format: "powder" },
      "Example Formula is a protein powder from Example Nutrition.",
    ],
    [
      { name: "Example Formula", category: "Creatine", product_format: "powder" },
      "Example Formula is a creatine powder from Example Nutrition.",
    ],
    [
      { name: "Example Formula", category: "Pre Workout", product_format: "powder" },
      "Example Formula is a pre-workout powder from Example Nutrition.",
    ],
    [
      { name: "Daily Formula", category: "Vitamins", product_format: "capsule" },
      "Daily Formula is a vitamin supplement in capsule form from Example Nutrition.",
    ],
    [
      { name: "Daily Formula", category: "Vitamins", product_format: "tablet" },
      "Daily Formula is a vitamin supplement in tablet form from Example Nutrition.",
    ],
    [
      { name: "Example Formula", category: "Health Supplements", product_format: "liquid" },
      "Example Formula is a liquid supplement from Example Nutrition.",
    ],
    [
      { name: "Steel Shaker", category: "Accessories", product_format: null },
      "Steel Shaker is an accessory from Example Nutrition.",
    ],
    [
      { name: "Training T-Shirt", category: "Clothing", product_format: null },
      "Training T-Shirt is a clothing item from Example Nutrition.",
    ],
    [
      { name: "Training Back Pack", category: "Health Supplements", product_format: null },
      "Training Back Pack is an accessory from Example Nutrition.",
    ],
    [
      { name: "Cream of Rice", category: "Health Supplements", product_format: "powder" },
      "Cream of Rice is a food product from Example Nutrition.",
    ],
    [
      { name: "Daily Formula", category: "Health Supplements", product_format: null },
      "Daily Formula is a health supplement from Example Nutrition.",
    ],
  ];

  for (const [overrides, expected] of cases) {
    assert.equal(buildProductSummary(product(overrides)), expected);
  }
});

test("placeholder Unknown brand is omitted", () => {
  assert.equal(
    buildProductSummary(product({ name: "Example Formula", brand: "Unknown" })),
    "Example Formula is a protein powder."
  );
  assert.equal(
    buildProductKeyFacts(product({ brand: "Unknown", product_format: null })).some(
      (fact) => fact.label === "Brand"
    ),
    false
  );
});

test("summaries avoid legacy awkward category phrases", () => {
  for (const overrides of [
    { name: "Daily Formula", category: "Vitamins", product_format: null },
    { name: "Workout Formula", category: "Pre Workout", product_format: null },
  ]) {
    const summary = buildProductSummary(product(overrides));

    assert.doesNotMatch(summary, /Vitamins product|Pre Workout product/);
  }
});

test("buildProductKeyFacts formats all supported verified values", () => {
  assert.deepEqual(
    buildProductKeyFacts(
      product({
        product_format: "powder",
        net_weight_g: 1800,
        net_volume_ml: 500,
        serving_count_verified: 20,
        serving_size_g: 30,
        unit_count: 180,
        unit_type: "tablet",
        protein_per_serving_g: 24,
        creatine_per_serving_g: 5,
        nutrition_verified: true,
      })
    ),
    [
      { label: "Brand", value: "Example Nutrition" },
      { label: "Category", value: "Protein" },
      { label: "Product format", value: "Powder" },
      { label: "Net weight", value: "1.8 kg" },
      { label: "Net volume", value: "500 ml" },
      { label: "Verified servings", value: "20 servings" },
      { label: "Serving size", value: "30 g" },
      { label: "Unit count", value: "180 tablets" },
      { label: "Protein per serving", value: "24 g protein per serving" },
      { label: "Creatine per serving", value: "5 g creatine per serving" },
    ]
  );
});

test("partial Key facts omit unavailable rows", () => {
  assert.deepEqual(buildProductKeyFacts(product({ product_format: null })), [
    { label: "Brand", value: "Example Nutrition" },
    { label: "Category", value: "Protein" },
  ]);
});

test("nutrition facts require nutrition_verified", () => {
  const unverified = buildProductKeyFacts(
    product({
      protein_per_serving_g: 24,
      creatine_per_serving_g: 5,
      nutrition_verified: false,
    })
  );
  const verified = buildProductKeyFacts(
    product({
      protein_per_serving_g: 24,
      creatine_per_serving_g: 5,
      nutrition_verified: true,
    })
  );

  assert.equal(unverified.some((fact) => fact.label.includes("per serving")), false);
  assert.equal(verified.some((fact) => fact.value === "24 g protein per serving"), true);
  assert.equal(verified.some((fact) => fact.value === "5 g creatine per serving"), true);
});

test("selected variant presentation is the only source for variant-sensitive facts", () => {
  const baseProduct = product({
    product_format: "powder",
    net_weight_g: 500,
    net_volume_ml: 750,
    serving_count_verified: 88,
    serving_size_g: 5.68,
    serving_size_ml: 10,
    unit_count: 88,
    unit_type: "scoop",
    protein_per_serving_g: 20,
    creatine_per_serving_g: 3,
    nutrition_verified: true,
  });
  const selected = selectedVariantPresentation(baseProduct, {
    product_format: "powder",
    net_weight_g: 600,
    serving_count_verified: 100,
    serving_size_g: 6,
    protein_per_serving_g: 27,
    creatine_per_serving_g: 5,
    nutrition_verified: true,
  });
  const facts = buildProductKeyFacts(selected);

  assert.equal(facts.some((fact) => fact.value === "100 servings"), true);
  assert.equal(facts.some((fact) => fact.value === "27 g protein per serving"), true);
  assert.equal(facts.some((fact) => fact.value === "5 g creatine per serving"), true);
  assert.equal(facts.some((fact) => /88 servings|20 g protein/.test(fact.value)), false);
  assert.equal(facts.some((fact) => fact.label === "Net volume"), false);
  assert.equal(facts.some((fact) => fact.label === "Unit count"), false);
  assert.match(
    buildProductSummary(selected, { allowCuratedSummary: false }),
    /600 g product contains 100 verified servings/
  );
});

test("selected variant presentation stays fail-closed when protein proof is missing", () => {
  const selected = selectedVariantPresentation(
    product({ protein_per_serving_g: 24, nutrition_verified: true }),
    {
      product_format: "powder",
      net_weight_g: 500,
      serving_count_verified: 20,
      serving_size_g: 25,
      protein_per_serving_g: null,
      creatine_per_serving_g: null,
      nutrition_verified: true,
    }
  );

  assert.equal(
    buildProductKeyFacts(selected).some((fact) => fact.label === "Protein per serving"),
    false
  );
});

test("PDP derives facts and scoped offers from the requested selected variant", () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), "app", "product", "[id]", "page.tsx"),
    "utf8"
  );

  assert.match(source, /selectedOffers[\s\S]+getResolvedOfferVariantId\(offer\) === String\(selectedVariant\.id\)/);
  assert.match(source, /const selectedVariant = requestedVariantValue === undefined && packMismatch/);
  assert.match(source, /getEffectiveNutritionMetrics\(\s*product,\s*selectedVariant,\s*true\s*\)/);
  assert.match(source, /selectedVariantPresentation\(product, \{ \.\.\.effectiveMetrics, serving_count_verified: servingCount \}, selectedVariant\)/);
  assert.match(source, /buildProductKeyFacts\(selectedPresentation, selectedVariant\)/);
  assert.match(source, /"Protein per serving"/);
  assert.doesNotMatch(source, /buildProductKeyFacts\(product\)/);
});

test("Key facts never contain null or undefined", () => {
  const facts = buildProductKeyFacts(
    product({
      brand: null,
      category: undefined,
      product_format: null,
      unit_count: 180,
      unit_type: null,
    })
  );

  assert.equal(JSON.stringify(facts).includes("null"), false);
  assert.equal(JSON.stringify(facts).includes("undefined"), false);
});

test("exact GYM HIGH id and name activate the confirmed summary", () => {
  const expected =
    "GYM HIGH Whey Pro Synergy Dynamic is a 600 g protein powder made with 50% whey isolate and 50% micellar casein. It provides 20 servings and includes added probiotics.";

  assert.equal(
    buildProductSummary(
      product({ id: "510", name: "GYM HIGH Whey Pro Synergy Dynamic 600g" })
    ),
    expected
  );
  assert.notEqual(
    buildProductSummary(
      product({ id: "510", name: "GYM HIGH Whey Pro Synergy Dynamic 1kg" })
    ),
    expected
  );
  assert.notEqual(
    buildProductSummary(
      product({ id: "511", name: "GYM HIGH Whey Pro Synergy Dynamic 600g" })
    ),
    expected
  );
});

test("raw retailer description cannot enter summary or metadata", () => {
  const input = product({
    description: "Treat anxiety\\n✔ Fat burning detox claims",
  });
  const summary = buildProductSummary(input);
  const metadata = buildProductMetadataDescription(input);

  assert.doesNotMatch(summary, /treat|anxiety|fat burning|detox|✔|\\n/i);
  assert.doesNotMatch(metadata, /treat|anxiety|fat burning|detox|✔|\\n/i);
});

test("metadata descriptions stay within limit without cutting a word", () => {
  const metadata = buildProductMetadataDescription(
    product({ name: `${"Complete Protein Information ".repeat(10)}Ending` })
  );

  assert.ok(metadata.length <= 160);
  assert.match(metadata, /…$/);
  assert.doesNotMatch(metadata, /informat…$/i);

  const gymMetadata = buildProductMetadataDescription(
    product({ id: "510", name: "GYM HIGH Whey Pro Synergy Dynamic 600g" })
  );
  assert.ok(gymMetadata.length <= 160);
});

test("product page does not render or select the raw description for metadata", () => {
  const pageSource = fs.readFileSync(
    path.join(process.cwd(), "app", "product", "[id]", "page.tsx"),
    "utf8"
  );

  assert.doesNotMatch(pageSource, /product\.description/);
  assert.doesNotMatch(
    pageSource,
    /name, slug, brand, category, description, image/
  );
});

test("product page constrains mobile offer cards and long content without horizontal overflow", () => {
  const pageSource = fs.readFileSync(
    path.join(process.cwd(), "app", "product", "[id]", "page.tsx"),
    "utf8"
  );
  const retailerOfferCardSource = fs.readFileSync(
    path.join(process.cwd(), "app", "components", "RetailerOfferCard.tsx"),
    "utf8"
  );

  assert.match(pageSource, /grid-cols-\[minmax\(0,1fr\)\]/);
  assert.match(pageSource, /overflow-x-clip/);
  assert.match(
    pageSource,
    /<RetailerOfferCard[\s\S]*key=\{group\.retailerKey\}[\s\S]*group=\{group\}[\s\S]*product=\{productAnalytics\}[\s\S]*position=\{index \+ 1\}/
  );
  assert.match(pageSource, /break-words[^\"]*\[overflow-wrap:anywhere\]/);
  assert.doesNotMatch(pageSource, /className="flex items-center gap-4"/);
  assert.match(pageSource, /className="contents lg:block"/);
  assert.match(pageSource, /data-product-purchase[\s\S]*order-1[\s\S]*lg:order-none/);
  assert.match(pageSource, /data-product-image[\s\S]*order-2[\s\S]*h-\[220px\]/);
  assert.match(pageSource, /data-product-details[\s\S]*order-3[\s\S]*lg:order-none/);
  assert.match(
    pageSource,
    /data-product-image[\s\S]*<Image[\s\S]*fill[\s\S]*sizes="\(max-width: 1023px\) 100vw, 50vw"[\s\S]*object-contain/
  );
  assert.match(retailerOfferCardSource, /<article className="w-full min-w-0 max-w-full/);
  assert.match(retailerOfferCardSource, /flex min-w-0 flex-col gap-4 sm:flex-row/);
  assert.match(retailerOfferCardSource, /w-full min-w-0 max-w-full shrink-0 items-center justify-center rounded-xl/);
  assert.match(retailerOfferCardSource, /break-words[^\"]*\[overflow-wrap:anywhere\]/);
});

test("reviewed pre-workout facts render exact states, forms and public source kinds", () => {
  const Component = loadReviewedPreWorkoutFactsComponent();
  const html = renderToStaticMarkup(React.createElement(Component, {
    variantName: "Electric Red / 425g",
    facts: {
      productId: "411",
      productVariantId: "1047",
      caffeineFreeConfirmed: true,
      facts: [
        { key: "serving_size_g", informationState: null, amountPerServingMg: null, servingSizeValue: 17, servingSizeUnit: "g", servingBasisText: "Serving Size:17g (2 scoops)", ingredientForm: null, ingredientRatio: null, sourceKinds: ["product_label"] },
        { key: "caffeine", informationState: "confirmed_absent", amountPerServingMg: null, servingSizeValue: null, servingSizeUnit: null, servingBasisText: null, ingredientForm: null, ingredientRatio: null, sourceKinds: ["brand_owner_statement"] },
        { key: "citrulline", informationState: "present_with_amount", amountPerServingMg: 5000, servingSizeValue: 15, servingSizeUnit: "g", servingBasisText: "Serving Size: 2 Scoops (15 g)", ingredientForm: "citrulline_malate", ingredientRatio: "2:1", sourceKinds: ["product_label"] },
        { key: "creatine", informationState: "present_with_amount", amountPerServingMg: 3000, servingSizeValue: 15, servingSizeUnit: "g", servingBasisText: "Serving Size: 2 Scoops (15 g)", ingredientForm: "creatine_monohydrate", ingredientRatio: null, sourceKinds: ["product_label"] },
        { key: "beta_alanine", informationState: "conflicting_information", amountPerServingMg: null, servingSizeValue: null, servingSizeUnit: null, servingBasisText: null, ingredientForm: null, ingredientRatio: null, sourceKinds: ["manufacturer_source"] },
      ],
    },
  }));

  assert.match(html, /Serving Size:17g \(2 scoops\)/);
  assert.match(html, /Confirmed absent/);
  assert.match(html, /Brand owner statement/);
  assert.match(html, /Citrulline malate 2:1 \(declared malate mass\)/);
  assert.match(html, /Creatine monohydrate \(declared form mass\)/);
  assert.match(html, /Not resolved; sources conflict/);
  assert.match(html, /does not verify the entire formulation/);
  assert.doesNotMatch(html, /supabase-storage|source_archive_uri|approved_by/);
});

test("reviewed pre-workout facts render liquid servings as ml", () => {
  const Component = loadReviewedPreWorkoutFactsComponent();
  const html = renderToStaticMarkup(React.createElement(Component, {
    variantName: "Liquid / 25 servings",
    facts: {
      productId: "973",
      productVariantId: "3185",
      caffeineFreeConfirmed: true,
      facts: [{ key: "serving_size_ml", informationState: null, amountPerServingMg: null, servingSizeValue: 40, servingSizeUnit: "ml", servingBasisText: null, ingredientForm: null, ingredientRatio: null, sourceKinds: ["product_label"] }],
    },
  }));

  assert.match(html, /40 ml per serving/);
  assert.doesNotMatch(html, /40 g per serving/);
});

test("reviewed citrulline blend components render separately without implying a pure total", () => {
  const Component = loadReviewedPreWorkoutFactsComponent();
  const html = renderToStaticMarkup(React.createElement(Component, {
    variantName: "TEST ONLY blend",
    facts: {
      productId: "1283",
      productVariantId: "3763",
      caffeineFreeConfirmed: false,
      facts: [
        { key: "citrulline_component", informationState: "present_with_amount", amountPerServingMg: 2500, servingSizeValue: 17, servingSizeUnit: "g", servingBasisText: "Approx. 2 scoops (17 g)", ingredientForm: "citrulline_malate", ingredientRatio: "2:1", sourceKinds: ["manufacturer_source"] },
        { key: "citrulline_component", informationState: "present_with_amount", amountPerServingMg: 500, servingSizeValue: 17, servingSizeUnit: "g", servingBasisText: "Approx. 2 scoops (17 g)", ingredientForm: "l_citrulline", ingredientRatio: null, sourceKinds: ["manufacturer_source"] },
      ],
    },
  }));

  assert.equal((html.match(/Citrulline blend component/g) || []).length, 2);
  assert.match(html, /2,500 mg of Citrulline malate 2:1 \(declared malate mass\)/);
  assert.match(html, /500 mg of L-citrulline \(free form\)/);
  assert.match(html, /Approx\. 2 scoops \(17 g\)/);
  assert.doesNotMatch(html, /3,000 mg|pure L-citrulline|supabase-storage|source_archive_uri/);
});

test("product page validates and scopes the exact requested pre-workout variant", () => {
  const pageSource = fs.readFileSync(
    path.join(process.cwd(), "app", "product", "[id]", "page.tsx"),
    "utf8"
  );
  assert.match(pageSource, /\^\[1-9\]\[0-9\]\*\$/);
  assert.match(pageSource, /selectProductPageVariant\(product\.id, allProductOffers, productVariants/);
  assert.match(pageSource, /getResolvedOfferVariantId\(offer\) === String\(selectedVariant\.id\)/);
  assert.match(pageSource, /href=\{`\/product\/\$\{product\.slug \|\| product\.id\}\?variant=/);
  assert.match(pageSource, /No reviewed ingredient facts are available for this exact/);
});

function onIntegrityFixture(overrides = {}) {
  return {
    productOverrides: { id: "7", slug: "optimum-nutrition-gold-standard-whey-2-27kg",
      name: "Optimum Nutrition Gold Standard 100% Whey 2.27kg", brand: "Optimum Nutrition",
      category: "Whey Protein", net_weight_g: 2270, serving_count_verified: 71,
      serving_size_g: 32, protein_per_serving_g: 24, nutrition_verified: true, unit_pricing_verified: true },
    variantId: null, facts: false,
    variantOverrides: { id: "4566", product_id: "7", display_name: "Delicious Strawberry / 450g",
      flavour_label: "Delicious Strawberry", size_value: 450, is_default: false },
    offerOverrides: { product_variant_id: "4566", price: 32, shipping_cost: 0 },
    extraVariants: [{ id: "712", product_id: "7", display_name: "Chocolate / 2kg", flavour_label: "Chocolate",
      size_value: 2000, size_unit: "g", pack_count: 1, product_format: "powder", is_active: true, is_default: false, nutrition_override: {} }],
    extraOffers: [{ id: "12", retailer_product_id: "102", product_variant_id: "712", retailer_id: "20",
      price: 89.95, shipping_cost: 4.99, in_stock: true, last_checked_at: new Date().toISOString(),
      retailer: { id: "20", name: "Second fixture retailer", slug: "second" }, url: "https://retailer.example/2kg" }],
    ...overrides,
  };
}

function purchasePanel(html) {
  return html.split('data-product-purchase="true"')[1]?.split('data-product-details="true"')[0] || "";
}

test("NOCCO case SSR keeps the base canonical and shows the delivered price per item", async () => {
  const result = await renderProductPage({
    facts: false,
    productOverrides: { id: "272", slug: "nocco-bcaa-drink-330ml", name: "NOCCO BCAA Drink 330ml",
      brand: "NOCCO", product_format: "liquid", net_weight_g: null, net_volume_ml: 330 },
    variantOverrides: { product_id: "272", size_value: 330, size_unit: "ml", pack_count: 12,
      product_format: "liquid", display_name: "Caribbean", flavour_label: "Caribbean" },
    offerOverrides: { price: 26.32, shipping_cost: 2.49 },
  });
  assert.match(result.html, /<h1[^>]*>NOCCO BCAA Drink 12 × 330ml<\/h1>/);
  assert.match(result.html, /£2\.40 per item/);
  assert.match(result.html, /"name":"NOCCO BCAA Drink 12 × 330ml"/);
  assert.equal(result.metadata.alternates.canonical, "https://www.supplementscout.co.uk/product/nocco-bcaa-drink-330ml");
  assert.deepEqual(result.reads, ["products", "products", "offers", "product_variants", "retailer_products", "price_history"]);
});

test("Optimum SSR keeps other sized offers in their own disclosure", async () => {
  const result = await renderProductPage(onIntegrityFixture({ variantId: "4566" }));
  assert.match(result.html, /<h1[^>]*>Optimum Nutrition Gold Standard 100% Whey 450g<\/h1>/);
  const [selected, alternatives] = result.html.split("Offers for other flavours and packs");
  assert.match(selected, /\/go\/11\?source=product_offer_list/);
  assert.doesNotMatch(selected, /\/go\/12\?source=product_offer_list/);
  assert.doesNotMatch(alternatives, /\/go\/12\?source=product_offer_list/);
  assert.match(alternatives, /href="\/product\/optimum-nutrition-gold-standard-whey-2-27kg\?variant=712"/);
  assert.equal(result.metadata.alternates.canonical, "https://www.supplementscout.co.uk/product/optimum-nutrition-gold-standard-whey-2-27kg");
});

function deliveredRankingFixture() {
  return {
    facts: false,
    productOverrides: { name: "Fixture powder 500g", brand: "Fixture", category: "Protein",
      net_weight_g: 500, serving_count_verified: 20, serving_size_g: 25,
      protein_per_serving_g: 25, creatine_per_serving_g: 5,
      nutrition_verified: true, unit_pricing_verified: true },
    variantOverrides: { display_name: "Vanilla / 500g", flavour_label: "Vanilla", size_value: 500, is_default: true },
    // The actual offers query orders by product price, not delivered total.
    offerOverrides: { price: 30, shipping_cost: 10 },
    extraOffers: [{ id: "12", retailer_product_id: "102", product_variant_id: "1672", retailer_id: "20",
      price: 32, shipping_cost: 0, in_stock: true, last_checked_at: new Date().toISOString(),
      retailer: { id: "20", name: "Retailer B", slug: "retailer-b" }, url: "https://retailer.example/b" }],
  };
}

test("rendered PDP unit metrics and hero reuse the same cheapest delivered exact offer", async () => {
  const result = await renderProductPage(deliveredRankingFixture());
  const panel = purchasePanel(result.html);
  assert.match(panel, /£32\.00/);
  assert.match(panel, /\/go\/12\?source=product_best_offer/);
  assert.doesNotMatch(panel, /\/go\/11\?source=product_best_offer/);
  const text = result.html.replace(/<[^>]+>/g, "");
  for (const value of ["£1.60 per serving", "£64.00 per kg", "£1.60 per 25 g protein", "£1.60 per 5 g creatine"]) {
    assert.ok(text.includes(value), value);
  }
  assert.doesNotMatch(text, /£2\.00 per serving|£80\.00 per kg|£2\.00 per 25 g protein|£2\.00 per 5 g creatine/);
  assert.deepEqual(result.reads, ["products", "products", "offers", "product_variants", "retailer_products", "price_history"]);
});

test("PDP separates verified physical packs from exact and inherited magnesium servings", async () => {
  const fixture = {
    facts: false,
    productOverrides: {
      name: "Magnesium bisglycinate", category: "Vitamins", product_format: "capsule",
      net_weight_g: null, unit_count: 120, unit_type: "capsule", unit_pricing_verified: true,
      serving_count_verified: null, serving_size_g: null, protein_per_serving_g: null,
      creatine_per_serving_g: null, nutrition_verified: false,
    },
    variantOverrides: {
      display_name: "120 capsules", product_format: null, flavour_label: null, is_default: true,
      size_value: null, size_unit: null, pack_count: null,
    },
    offerOverrides: { price: 12.99, shipping_cost: 1.99 },
  };
  const text = ({ html }) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const before = await renderProductPage(fixture);
  assert.match(text(before), /12\.5p per capsule/);
  assert.doesNotMatch(text(before), /Verified price per serving/);
  const exact = { ...fixture, variantOverrides: {
    ...fixture.variantOverrides, nutrition_override: { serving_count_verified: 60 },
  } };
  const after = await renderProductPage(exact);
  assert.match(text(after), /120 capsules/);
  assert.match(text(after), /Verified servings 60 servings/);
  assert.match(text(after), /\u00a30\.25 per serving Verified price per serving/);
  assert.match(text(after), /12\.5p per capsule Verified price per capsule/);
  assert.doesNotMatch(text(after), /Based on product-level serving data/);
  assert.deepEqual(after.reads, before.reads);

  const inherited = await renderProductPage({
    ...fixture, productOverrides: { ...fixture.productOverrides, serving_count_verified: 60 },
    variantOverrides: { ...fixture.variantOverrides, is_default: false, size_value: 60,
      size_unit: "servings", pack_count: 1, product_format: "capsule" },
    offerOverrides: { price: 12.99, shipping_cost: 3.99 },
  });
  assert.match(text(inherited), /Servings \(product-level\) 60 servings/);
  assert.match(text(inherited), /\u00a30\.28 per serving Based on product-level serving data/);
  assert.doesNotMatch(text(inherited), /Verified price per serving|Verified price per capsule/);

  for (const offerOverrides of [{ shipping_cost: null }, { in_stock: false },
    { last_checked_at: "2000-01-01T00:00:00Z" }]) {
    const result = await renderProductPage({ ...exact, offerOverrides: { ...exact.offerOverrides, ...offerOverrides } });
    assert.match(text(result), /Verified servings 60 servings/);
    assert.doesNotMatch(text(result), /Verified price per serving|Verified price per capsule/);
  }
});

test("PDP preserves counted-unit pack guards when a variant has a serving override", async () => {
  const fixture = {
    facts: false,
    productOverrides: {
      name: "Magnesium citrate", category: "Vitamins", product_format: "tablet",
      net_weight_g: null, unit_count: 60, unit_type: "tablet", unit_pricing_verified: true,
      serving_count_verified: null, serving_size_g: null, protein_per_serving_g: null,
      creatine_per_serving_g: null, nutrition_verified: false,
    },
    variantOverrides: {
      display_name: "Unflavoured / 60 tablets", product_format: "tablet", flavour_label: null,
      size_value: 60, size_unit: "tablets", pack_count: 1, nutrition_override: { serving_count_verified: 30 },
    },
    offerOverrides: { price: 12.48, shipping_cost: 3.49 },
  };
  const text = ({ html }) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const verified = await renderProductPage(fixture);
  assert.match(text(verified), /26\.6p per tablet Verified price per tablet/);
  assert.match(text(verified), /\u00a30\.53 per serving/);

  const v = fixture.variantOverrides;
  const p = fixture.productOverrides;
  for (const example of [
    { variantOverrides: { ...v, size_value: 120 } },
    { variantOverrides: { ...v, size_unit: null, size_value: null } },
    { variantOverrides: { ...v, pack_count: 2 } },
    { variantOverrides: { ...v, product_format: "capsule" } },
    { variantOverrides: { ...v, nutrition_override: { ...v.nutrition_override, unit_count: 120, unit_pricing_verified: true } } },
    { variantOverrides: { ...v, nutrition_override: { ...v.nutrition_override, unit_type: "capsule", unit_pricing_verified: true } } },
    { variantOverrides: { ...v, nutrition_override: { ...v.nutrition_override, unit_pricing_verified: false } } },
    { productOverrides: { ...p, unit_pricing_verified: false }, variantOverrides: {
      ...v, display_name: "Unflavoured / 120 tablets", size_value: null, size_unit: null, nutrition_override: {},
    } },
    { productOverrides: { ...p, unit_type: "gummy" } },
  ]) {
    assert.doesNotMatch(text(await renderProductPage({ ...fixture, ...example })), /Verified price per (?:tablet|capsule|softgel|gummy)/);
  }

  const softgel = await renderProductPage({
    ...fixture, productOverrides: { ...p, product_format: "softgel", unit_type: "softgel" },
    variantOverrides: { ...v, product_format: "softgel", is_default: true, size_value: null, size_unit: null, pack_count: null },
  });
  assert.match(text(softgel), /26\.6p per softgel Verified price per softgel/);
});

test("selected protein powder displays exact and inherited serving data without changing unit costs", async () => {
  const input = deliveredRankingFixture();
  const plainText = ({ html }) => html.replace(/<[^>]+>/g, " ");
  const inherited = await renderProductPage(input);
  assert.match(inherited.html, /Servings \(product-level\)/);
  assert.doesNotMatch(inherited.html, /20 verified servings/);
  assert.match(inherited.html, /Includes product-level nutrition data/);
  assert.match(plainText(inherited), /£1\.60 per 25 g protein/);

  const exactOverride = { net_weight_g: 500, serving_count_verified: 20, serving_size_g: 25,
    protein_per_serving_g: 25, nutrition_verified: true };
  const exact = await renderProductPage({
    ...input, variantOverrides: { ...input.variantOverrides, nutrition_override: exactOverride },
  });
  assert.match(exact.html, /20 verified servings/);
  assert.match(exact.html, /Verified cost per 25 g protein/);
  assert.doesNotMatch(exact.html, /Includes product-level nutrition data/);
  assert.match(plainText(exact), /£1\.60 per 25 g protein/);
  assert.deepEqual(exact.reads, inherited.reads);

  const mixed = await renderProductPage({
    ...input, variantOverrides: { ...input.variantOverrides, nutrition_override: { serving_count_verified: 20 } },
  });
  assert.match(mixed.html, /Verified price per serving/);
  assert.match(mixed.html, /Includes product-level nutrition data/);
  assert.doesNotMatch(mixed.html, /Servings \(product-level\)/);

  for (const missing of ["serving_count_verified", "protein_per_serving_g"]) {
    const partial = await renderProductPage({
      ...input, variantOverrides: { ...input.variantOverrides, nutrition_override: { ...exactOverride, [missing]: null } },
    });
    assert.doesNotMatch(partial.html, /per 25 g protein|product-level nutrition data/);
    if (missing === "serving_count_verified") assert.doesNotMatch(partial.html, /20 verified servings/);
  }
});

test("Protein Bars PDP labels inherited inputs while preserving exact packs and unit prices", async () => {
  const single = {
    facts: false,
    productOverrides: { name: "Fixture protein bar", brand: "Fixture", category: "Protein Bars",
      product_format: "bar", net_weight_g: 62, serving_count_verified: 1, serving_size_g: 62,
      protein_per_serving_g: 20, nutrition_verified: true },
    variantOverrides: { display_name: "Caramel / 62g", flavour_label: "Caramel", product_format: "bar",
      size_value: 62, nutrition_override: { protein_per_serving_g: 20, serving_size_g: 62, nutrition_verified: true } },
    offerOverrides: { price: 3, shipping_cost: 4.99 },
  };
  const exactNutrition = { ...single.variantOverrides.nutrition_override, serving_count_verified: 1 };
  const exact = await renderProductPage({ ...single, variantOverrides: { ...single.variantOverrides, nutrition_override: exactNutrition } });
  assert.match(exact.html, /Verified cost per 25 g protein/);
  assert.match(exact.html, /£9\.99 per 25 g protein/);
  assert.doesNotMatch(exact.html, /product-level nutrition data|Servings \(product-level\)/);

  const mixed = await renderProductPage(single);
  assert.match(mixed.html, /Servings \(product-level\)/);
  assert.match(mixed.html, /Based on product-level serving data/);
  assert.match(mixed.html, /Includes product-level nutrition data/);
  assert.match(mixed.html, /£9\.99 per 25 g protein/);
  assert.doesNotMatch(mixed.html, /Verified cost per 25 g protein|Protein per serving uses product-level data/);
  assert.deepEqual(mixed.reads, exact.reads);

  const inherited = await renderProductPage({ ...single,
    variantOverrides: { ...single.variantOverrides, product_format: "snack", nutrition_override: { serving_count_verified: 1 } },
  });
  assert.match(inherited.html, /Protein per serving uses product-level data/);
  assert.match(inherited.html, /Includes product-level nutrition data/);
  assert.doesNotMatch(inherited.html, /Verified cost per 25 g protein|Servings \(product-level\)/);

  const box = await renderProductPage({ ...single,
    productOverrides: { ...single.productOverrides, net_weight_g: 744, serving_count_verified: 12 },
    variantOverrides: { ...single.variantOverrides, pack_count: 12 },
    offerOverrides: { price: 24.95, shipping_cost: 3.99 },
  });
  assert.match(box.html, /12 × 62 g \(744 g total\)/);
  assert.match(box.html.replace(/<[^>]+>/g, ""), /£2\.41 per bar/);
  assert.match(box.html, /£3\.01 per 25 g protein/);
  assert.match(box.html, /Includes product-level nutrition data/);
  assert.doesNotMatch(box.html, /Verified cost per 25 g protein/);

  for (const missing of ["serving_count_verified", "protein_per_serving_g"]) {
    const partial = await renderProductPage({ ...single, variantOverrides: {
      ...single.variantOverrides, nutrition_override: { ...exactNutrition, [missing]: null },
    } });
    assert.doesNotMatch(partial.html, /per 25 g protein/);
  }
  for (const state of [{ empty: true }, { offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } },
    { variantOverrides: { ...single.variantOverrides, size_value: 75, nutrition_override: {} } }]) {
    const { html } = await renderProductPage({ ...single, ...state });
    assert.doesNotMatch(html, /per 25 g protein/);
  }
});

test("rendered PDP metrics preserve unknown delivery, verified nutrition and a sole variant", async () => {
  const input = deliveredRankingFixture();
  input.variantId = null; // The sole confirmed default remains usable.
  input.offerOverrides.shipping_cost = null;
  const known = await renderProductPage(input);
  assert.match(purchasePanel(known.html), /£32\.00/);
  assert.match(known.html.replace(/<[^>]+>/g, ""), /£64\.00 per kg/);
  input.extraOffers[0].shipping_cost = null;
  const unknown = await renderProductPage(input);
  assert.doesNotMatch(unknown.html.replace(/<[^>]+>/g, ""), /£[0-9.]+ per (?:serving|kg|25 g protein|5 g creatine)/);
  input.extraOffers[0].shipping_cost = 0;
  input.productOverrides.nutrition_verified = false;
  const unverified = await renderProductPage(input);
  assert.match(purchasePanel(unverified.html), /£32\.00/);
  assert.doesNotMatch(unverified.html, /Verified cost per 25 g protein|Verified cost per 5 g creatine/);
});

test("rendered delivery completeness covers displayed offers and isolates the other pack", async () => {
  const input = deliveredRankingFixture();
  input.offerOverrides = { price: 35, shipping_cost: 0 };
  input.extraVariants = [{ id: "999", product_id: "215", display_name: "Chocolate / 1kg", flavour_label: "Chocolate",
    size_value: 1000, size_unit: "g", pack_count: 1, product_format: "powder", is_active: true }];
  input.extraOffers.push({ id: "13", retailer_product_id: "103", product_variant_id: "999", retailer_id: "30",
    price: 50, shipping_cost: null, in_stock: true, last_checked_at: new Date().toISOString(),
    retailer: { id: "30", name: "Retailer C", slug: "retailer-c" }, url: "https://retailer.example/c" });
  const result = await renderProductPage(input);
  assert.match(purchasePanel(result.html), /£32\.00/);
  assert.match(purchasePanel(result.html), /Lowest delivered price/);
  assert.match(result.html, /Save £3\.00/);
  assert.match(result.html, /Chocolate \/ 1kg/);
  assert.match(result.html, /Every displayed offer has a known delivered total/);
  assert.doesNotMatch(result.html, /Offers with unknown delivery are marked|\/go\/13\?source=product_offer_list/);
  assert.match(result.html, /href="[^"]*\?variant=999"/);
  input.extraOffers[1].shipping_cost = 0;
  assert.match((await renderProductPage(input)).html, /Every displayed offer has a known delivered total/);
});

test("ON canonical 2.27kg never silently substitutes 450g or advertises the £62.94 difference", async () => {
  const result = await renderProductPage(onIntegrityFixture());
  assert.match(result.html, /<h1[^>]*>Optimum Nutrition Gold Standard 100% Whey 2\.27kg<\/h1>/);
  assert.match(purchasePanel(result.html), /Choose a variant|Price unavailable/);
  assert.doesNotMatch(purchasePanel(result.html), /£32\.00|product_best_offer/);
  assert.doesNotMatch(result.html, /Save £62\.94/);
  assert.match(result.html, /\?variant=4566/);
  assert.match(result.html, /\?variant=712/);
});

test("an unselected product with fresh priced variants offers a crawlable next step instead of an outage", async () => {
  const result = await renderProductPage(onIntegrityFixture());
  const panel = purchasePanel(result.html);
  assert.match(panel, /Prices by variant/);
  assert.match(panel, /href="#product-variants"[^>]*>Choose flavour and pack<\/a>/);
  assert.match(result.html, /<section id="product-variants" tabindex="-1"/);
  assert.doesNotMatch(panel, /Price unavailable|No offer available|availability is being rechecked|product_best_offer/);
  assert.doesNotMatch(panel, /£32\.00|£94\.94/);
  assert.match(result.html, /href="\/product\/optimum-nutrition-gold-standard-whey-2-27kg\?variant=4566"/);
  assert.equal(result.metadata.alternates.canonical, "https://www.supplementscout.co.uk/product/optimum-nutrition-gold-standard-whey-2-27kg");
  assert.deepEqual(result.reads, ["products", "products", "offers", "retailer_products"]);
  const unknownDelivery = onIntegrityFixture();
  unknownDelivery.offerOverrides.shipping_cost = null;
  unknownDelivery.extraOffers[0].shipping_cost = null;
  const unknown = await renderProductPage(unknownDelivery);
  assert.match(purchasePanel(unknown.html), /href="#product-variants"/);
  assert.doesNotMatch(purchasePanel(unknown.html), /£32\.00|£94\.94|free delivery|product_best_offer/);
});

test("variant recovery preserves invalid-selection warnings and leaves unavailable offers honest", async () => {
  const invalid = await renderProductPage(onIntegrityFixture({ variantId: "999" }));
  assert.match(purchasePanel(invalid.html), /requested variant could not be confirmed/);
  assert.match(purchasePanel(invalid.html), /href="#product-variants"/);
  assert.doesNotMatch(purchasePanel(invalid.html), /product_best_offer|£32\.00/);
  for (const state of [
    { empty: true },
    { offerOverrides: { product_variant_id: "4566", last_checked_at: "2000-01-01T00:00:00Z" }, extraOffers: [] },
    { offerOverrides: { product_variant_id: "4566", in_stock: false }, extraOffers: [] },
    { offerOverrides: { product_variant_id: "4566", price: 0 }, extraOffers: [] },
    { variantOverrides: { product_id: "999" }, extraVariants: [], extraOffers: [] },
    { variantOverrides: { is_active: false }, extraVariants: [], extraOffers: [] },
  ]) {
    const result = await renderProductPage(onIntegrityFixture(state));
    assert.doesNotMatch(purchasePanel(result.html), /href="#product-variants"|Prices by variant|product_best_offer/);
    assert.match(purchasePanel(result.html), /Price unavailable/);
  }
  const selected = await renderProductPage(onIntegrityFixture({ variantId: "4566" }));
  assert.match(purchasePanel(selected.html), /\/go\/11\?source=product_best_offer/);
  assert.doesNotMatch(selected.html, /href="#product-variants"|id="product-variants"|Prices by variant/);
});

test("explicit 450g selection binds price, CTA, metrics and summary without inheriting the 2.27kg facts", async () => {
  const result = await renderProductPage(onIntegrityFixture({ variantId: "4566" }));
  assert.match(purchasePanel(result.html), /Delicious Strawberry \/ 450g/);
  assert.match(purchasePanel(result.html), /£32\.00/);
  assert.match(purchasePanel(result.html), /\/go\/11\?source=product_best_offer/);
  assert.match(purchasePanel(result.html).replace(/<[^>]+>/g, ""), /1 in-stock offer from 1 retailer/);
  assert.doesNotMatch(result.html.match(/<h2[^>]*>Product summary<\/h2>([\s\S]*?)<\/section>/)[1], /2\.27kg/);
  assert.doesNotMatch(purchasePanel(result.html), /71 servings|24 g protein/);
  assert.doesNotMatch(result.html, /"@type":"Product"/);
  assert.match(result.html, /History for the selected variant: Delicious Strawberry \/ 450g/);
});

test("missing, foreign, inactive or malformed requested variant never falls back to a cheaper pack", async () => {
  for (const variantId of ["999", "0", "-1", "4566x", "", " 4566"]) {
    const result = await renderProductPage(onIntegrityFixture({ variantId }));
    assert.match(purchasePanel(result.html), /requested variant could not be confirmed/);
    assert.doesNotMatch(purchasePanel(result.html), /product_best_offer|£32\.00|£94\.94/);
  }
  for (const patch of [{ is_active: false }, { product_id: "999" }]) {
    const input = onIntegrityFixture({ variantId: "4566" });
    input.variantOverrides = { ...input.variantOverrides, ...patch };
    const result = await renderProductPage(input);
    assert.doesNotMatch(purchasePanel(result.html), /product_best_offer|£32\.00/);
  }
});

test("a stale exact selected offer is not replaced by another fresh variant", async () => {
  const result = await renderProductPage(onIntegrityFixture({ variantId: "4566",
    offerOverrides: { product_variant_id: "4566", price: 32, shipping_cost: 0, last_checked_at: "2000-01-01T00:00:00Z" } }));
  assert.match(purchasePanel(result.html), /Price unavailable/);
  assert.doesNotMatch(purchasePanel(result.html), /£32\.00|£94\.94|product_best_offer/);
});

test("single-variant default retains its current price and cannot silently change a verified canonical pack", async () => {
  const one = onIntegrityFixture({ extraVariants: [], extraOffers: [] });
  one.productOverrides.net_weight_g = 450;
  assert.match(purchasePanel((await renderProductPage(one)).html), /£32\.00/);
  one.productOverrides.net_weight_g = 2270;
  assert.doesNotMatch(purchasePanel((await renderProductPage(one)).html), /£32\.00|product_best_offer/);
  one.productOverrides.unit_pricing_verified = false;
  assert.doesNotMatch(purchasePanel((await renderProductPage(one)).html), /£32\.00|product_best_offer/);
});

test("PDP history reuses the proven current-anchor contract and excludes other variant series and legacy records", async () => {
  const checked = new Date().toISOString();
  const record = { offer_id: "11", identity_series_id: "450", price: 32, shipping_cost: 0,
    total_price: 32, checked_at: checked, evidence_status: "proven", currency: "GBP", in_stock: true, anomaly_flags: [] };
  const previous = { ...record, price: 35, total_price: 35, checked_at: new Date(Date.parse(checked) - 86400000).toISOString() };
  const input = onIntegrityFixture({ variantId: "4566", offerOverrides: { product_variant_id: "4566", price: 32, shipping_cost: 0, last_checked_at: checked },
    history: [record, previous, { ...previous, identity_series_id: "2000", price: 94.94, total_price: 94.94 },
      { ...previous, identity_series_id: "2270", price: 98, total_price: 98 }] });
  const proven = await renderProductPage(input);
  assert.match(proven.html, /£3\.00 lower/);
  assert.doesNotMatch(proven.html, /£62\.94 lower|£66\.00 lower/);
  input.history = [previous];
  assert.match((await renderProductPage(input)).html, /More records needed/);
  input.history = [{ ...record, identity_series_id: null, evidence_status: null }];
  assert.match((await renderProductPage(input)).html, /More records needed/);
});

// Synthetic offers exercise the existing gates, never current commercial evidence.
const usefulnessProducts = [
  { id: "745", slug: "cnp-loaded-eaa-300g", name: "CNP Loaded EAA 300g", brand: "CNP", category: "Amino Acids", net_weight_g: 300 },
  { id: "407", slug: "cnp-creatine-monohydrate-250g", name: "CNP Creatine Monohydrate 250g", brand: "CNP", category: "Creatine", net_weight_g: 250 },
  { id: "132", slug: "applied-nutrition-critical-mass-lean-mass-gainz-24kg", name: "Applied Nutrition Critical Mass Lean Mass Gainz 2.4kg", brand: "Applied Nutrition", category: "Mass Gainer", net_weight_g: 2400 },
];

for (const identity of usefulnessProducts) {
  test(`usefulness copy for ${identity.id} requires exact identity and leaves metadata callers unchanged`, () => {
    const p = product(identity);
    const buyingContext = { slug: identity.slug, verifiedPricePerServing: null, verifiedCostPer5gCreatine: null };
    const original = buildProductSummary(p);
    const body = buildProductSummary(p, { buyingContext });
    assert.notEqual(body, original);
    assert.equal(buildProductMetadataDescription(p), original);
    assert.equal(buildProductSummary({ ...p, id: Number(p.id) }, { buyingContext }), body);
    for (const change of [
      { id: "999" }, { name: `${p.name} renamed` }, { brand: "Another brand" },
      { category: "Another category" }, { product_format: "liquid" }, { product_format: null },
      { net_weight_g: null }, { net_weight_g: p.net_weight_g * 2 },
    ]) {
      const changed = { ...p, ...change };
      assert.equal(buildProductSummary(changed, { buyingContext }), buildProductSummary(changed), JSON.stringify(change));
    }
    for (const slug of [null, "copied-slug", ...usefulnessProducts.filter(p => p.id !== identity.id).map(p => p.slug)]) {
      assert.equal(buildProductSummary(p, { buyingContext: { ...buyingContext, slug } }), original);
    }
  });

  test(`usefulness copy for ${identity.id} is SSR with unchanged metadata, links, prices and schema eligibility`, async () => {
    const input = {
      productOverrides: identity,
      variantOverrides: { product_id: identity.id, size_value: identity.net_weight_g, display_name: `Fixture flavour / ${identity.net_weight_g}g` },
      facts: false,
    };
    const result = await renderProductPage(input);
    const summary = result.html.match(/<h2[^>]*>Product summary<\/h2>([\s\S]*?)<\/section>/)[1].replace(/<[^>]+>/g, "");
    assert.match(summary, /delivered/);
    assert.doesNotMatch(summary, /verified servings|mg|£|health|muscle growth|cheapest|save/i);
    assert.equal(result.metadata.description, buildProductMetadataDescription(product(identity)));
    assert.equal(result.metadata.alternates.canonical, `https://www.supplementscout.co.uk/product/${identity.slug}`);
    assert.match(purchasePanel(result.html), /£21\.00/);
    assert.match(purchasePanel(result.html), /\/go\/11\?source=product_best_offer/);
    assert.match(result.html, /"@type":"Product"/);
    const schema = JSON.parse(result.html.match(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema["@graph"].find(n => n["@type"] === "Product").description, summary.trim());
    const changedPrice = await renderProductPage({ ...input, offerOverrides: { price: 23, shipping_cost: 7 } });
    assert.match(purchasePanel(changedPrice.html), /£30\.00/);
    assert.deepEqual(changedPrice.metadata, result.metadata);
    assert.deepEqual(changedPrice.reads, result.reads);
    const otherPack = await renderProductPage({ ...input, variantOverrides: { ...input.variantOverrides, size_value: identity.net_weight_g * 2 } });
    assert.doesNotMatch(otherPack.html, /Prices for other flavours represent|That comparison value is unavailable|Verified serving value is unavailable/);
    assert.match(otherPack.html, /Selected flavour and pack:/);
    for (const patch of [{ pack_count: 2 }, { pack_count: null }, { size_unit: "kg" }, { product_format: "liquid" }]) {
      const unconfirmedPack = await renderProductPage({ ...input, variantOverrides: { ...input.variantOverrides, ...patch } });
      assert.doesNotMatch(unconfirmedPack.html, /Prices for other flavours represent|That comparison value is unavailable|Verified serving value is unavailable/);
    }
  });
}

test("creatine usefulness explains the existing 5 g gate without inventing facts or a dose recommendation", async () => {
  const identity = usefulnessProducts[1];
  const input = {
    productOverrides: { ...identity, serving_count_verified: 50, serving_size_g: 5, creatine_per_serving_g: 5, nutrition_verified: true, unit_pricing_verified: true },
    variantOverrides: { product_id: identity.id, size_value: 250, display_name: "Unflavoured / 250g" },
    facts: false,
  };
  const current = await renderProductPage(input);
  assert.match(current.html, /compares equal creatine amounts/);
  assert.match(current.html, /not a serving recommendation/);
  for (const patch of [
    { offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } },
    { offerOverrides: { shipping_cost: null } },
    { offerOverrides: { in_stock: false } },
    { productOverrides: { ...input.productOverrides, nutrition_verified: false } },
    { productOverrides: { ...input.productOverrides, serving_count_verified: null, unit_pricing_verified: false } },
    { variantOverrides: { ...input.variantOverrides, nutrition_override: { creatine_per_serving_g: null, nutrition_verified: false } } },
  ]) {
    const result = await renderProductPage({ ...input, ...patch });
    assert.match(result.html, /That comparison value is unavailable/);
    assert.doesNotMatch(result.html, /compares equal creatine amounts/);
  }
  const verifiedCount = await renderProductPage({ ...input, productOverrides: { ...input.productOverrides, unit_pricing_verified: false } });
  assert.match(verifiedCount.html, /compares equal creatine amounts/, "the existing verified-serving-count path does not require weight-based unit pricing");
  const stale = await renderProductPage({ ...input, offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } });
  assert.match(stale.html, /Creatine per serving/);
  assert.match(stale.html, /5 g creatine per serving/);
  assert.doesNotMatch(purchasePanel(stale.html), /£21\.00|product_best_offer/);
});

test("mass-gainer usefulness separates the current serving value from independently retained serving facts", async () => {
  const identity = usefulnessProducts[2];
  const input = {
    productOverrides: { ...identity, serving_count_verified: 16, serving_size_g: 150, unit_pricing_verified: true },
    variantOverrides: { product_id: identity.id, size_value: 2400, display_name: "Chocolate / 2400g" },
    facts: false,
  };
  const current = await renderProductPage(input);
  assert.match(current.html, /Compare serving sizes alongside serving costs/);
  for (const patch of [
    { offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } },
    { offerOverrides: { shipping_cost: null } },
    { variantOverrides: { ...input.variantOverrides, nutrition_override: { serving_count_verified: null } } },
  ]) {
    const result = await renderProductPage({ ...input, ...patch });
    assert.match(result.html, /Verified serving value is unavailable/);
    assert.doesNotMatch(result.html, /Compare serving sizes alongside serving costs/);
  }
  const stale = await renderProductPage({ ...input, offerOverrides: { last_checked_at: "2000-01-01T00:00:00Z" } });
  assert.match(stale.html, /16 servings/);
  assert.match(stale.html, /Serving size/);
  assert.doesNotMatch(purchasePanel(stale.html), /£21\.00|product_best_offer/);
});

test("all three experiment controls retain their existing summaries and metadata", async () => {
  const controls = [
    { id: "37", slug: "applied-nutrition-bcaa-amino-hydrate-450g", name: "Applied Nutrition BCAA Amino Hydrate 450g", brand: "Applied Nutrition", category: "Amino Acids", net_weight_g: 450 },
    { id: "790", slug: "per4m-creatine-sherbet-310g", name: "Per4m Creatine Sherbet 310g", brand: "Per4m", category: "Creatine", net_weight_g: 310 },
    { id: "403", slug: "gym-high-mass-gainer-2100g", name: "GYM HIGH Mass Gainer 2100g", brand: "GYM HIGH", category: "Mass Gainer", net_weight_g: 2100 },
  ];
  for (const identity of controls) {
    const p = product(identity);
    assert.equal(buildProductSummary(p, { buyingContext: { slug: identity.slug, verifiedPricePerServing: 1, verifiedCostPer5gCreatine: 1 } }), buildProductSummary(p));
    const result = await renderProductPage({ productOverrides: identity, variantOverrides: { product_id: identity.id, size_value: identity.net_weight_g }, facts: false });
    assert.match(result.html, new RegExp(buildProductSummary(p).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.equal(result.metadata.description, buildProductMetadataDescription(p));
    assert.doesNotMatch(result.html, /Prices for other flavours represent|That comparison value is unavailable|Verified serving value is unavailable/);
  }
});

const sprint10Identities = [
  {
    id: "342", slug: "optimum-nutrition-opti-men-90-tablets",
    name: "Optimum Nutrition Opti-Men 90 Tablets", category: "Health Supplements",
    product_format: null, variantId: "341",
    description: "Compare Optimum Nutrition Opti-Men 90 Tablets prices in the UK. Check current retailer offers, recorded delivery costs and the total before you buy.",
    summary: "Compare the 90-tablet pack using the product price and recorded delivery charge together. A lower item price can have a higher delivered total. Check the pack and current total at the retailer before ordering.",
  },
  {
    id: "17", slug: "optimum-nutrition-gold-standard-pre-workout-330g",
    name: "Optimum Nutrition Gold Standard Pre-Workout 330g", category: "Pre Workout",
    product_format: "powder", variantId: "715",
    description: "Compare Optimum Nutrition Gold Standard Pre-Workout 330g prices in the UK. Choose a flavour and check retailer offers, recorded delivery costs and totals.",
    summary: "Choose the flavour of the 330g powder before comparing offers. Compare the same flavour and pack, including recorded delivery, and check when each price was checked. Other Gold Standard pre-workout packs or formulations should not be treated as equivalent.",
  },
];

for (const identity of sprint10Identities) {
  test(`Sprint10 ${identity.id} copy requires its exact approved identity`, () => {
    const p = product({ ...identity, brand: "Optimum Nutrition" });
    assert.equal(buildProductSummary(p), identity.summary);
    assert.equal(buildProductMetadataDescription(p), identity.description);
    assert.equal(buildProductSummary({ ...p, id: Number(p.id) }), identity.summary);
    assert.equal(buildProductMetadataDescription({ ...p, id: Number(p.id) }), identity.description);
    for (const change of [{ id: "999" }, { name: `${p.name} Other Pack` }, { brand: "Another brand" }, { category: "Another category" }]) {
      const other = { ...p, ...change };
      assert.notEqual(buildProductSummary(other), identity.summary, JSON.stringify(change));
      assert.notEqual(buildProductMetadataDescription(other), identity.description, JSON.stringify(change));
    }
    assert.doesNotMatch(identity.description + identity.summary, /£|cheapest|caffeine|dosage|per tablet|per serving|independent/i);
  });

  test(`Sprint10 ${identity.id} SSR preserves title, canonical, exact offers, links and existing read paths`, async () => {
    const optiMen = identity.id === "342";
    const options = {
      productOverrides: { ...identity, brand: "Optimum Nutrition", net_weight_g: null, serving_count_verified: null },
      variantId: identity.variantId, facts: false,
      variantOverrides: { id: identity.variantId, product_id: identity.id, display_name: optiMen ? "Default" : "Fruit Punch / 330g", flavour_label: optiMen ? null : "Fruit Punch", size_value: optiMen ? null : 330, product_format: identity.product_format },
      offerOverrides: { product_variant_id: identity.variantId },
    };
    const result = await renderProductPage(options);
    assert.equal(result.metadata.title, identity.name);
    assert.equal(result.metadata.description, identity.description);
    assert.equal(result.metadata.openGraph.description, identity.description);
    assert.equal(result.metadata.twitter.description, identity.description);
    assert.equal(result.metadata.alternates.canonical, `https://www.supplementscout.co.uk/product/${identity.slug}`);
    assert.equal(result.metadata.robots, undefined);
    assert.match(result.html, new RegExp(`<h1[^>]*>${identity.name}</h1>`));
    assert(result.html.includes(identity.summary));
    assert.match(result.html, /£21\.00/);
    assert.match(result.html, /\/go\/11\?source=product_best_offer/);
    const graphs = [...result.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
    assert(graphs.some(graph => graph["@graph"]?.some(node => node["@type"] === "Product" && node.description === identity.summary)));
    const changed = await renderProductPage({ ...options, offerOverrides: { ...options.offerOverrides, price: 20, shipping_cost: 2 } });
    assert.match(changed.html, /£22\.00/);
    assert.deepEqual(changed.reads, result.reads);
    assert.equal(changed.metadata.description, identity.description);
    if (!optiMen) {
      const landing = await renderProductPage({ ...options, variantId: null, extraVariants: [{ id: "1", product_id: "17", display_name: "Default", is_active: true, is_default: true, size_value: null, size_unit: null, product_format: null }] });
      assert.match(landing.html, /Availability being rechecked/);
      assert.match(landing.html, /Choose a variant/);
      assert.match(landing.html, /href="\/product\/optimum-nutrition-gold-standard-pre-workout-330g\?variant=715"/);
      assert(landing.html.includes(identity.summary));
      assert.doesNotMatch(landing.html, /\/go\/11\?source=product_best_offer/);
      assert.match(landing.html, /\/go\/11\?source=product_offer_list/);
    }
  });
}

test("equal physical packs keep other flavours out of the primary comparison", async () => {
  const chocolate = { display_name: "Chocolate / 2kg", flavour_label: "Chocolate", size_value: 2000 };
  const vanilla = { id: "1673", product_id: "215", ...chocolate, display_name: "Vanilla / 2kg",
    flavour_label: "Vanilla", size_unit: "g", pack_count: 1, product_format: "powder", is_active: true };
  const options = { facts: false, productOverrides: { net_weight_g: 2000, name: "Fixture Whey 2kg" },
    variantOverrides: chocolate, extraVariants: [vanilla],
    extraOffers: [{ id: "12", retailer_product_id: "102", product_variant_id: "1673", retailer_id: "11",
      price: 8, shipping_cost: 2, in_stock: true, last_checked_at: new Date().toISOString(),
      url: "https://retailer.example/vanilla", retailer: { id: "11", name: "Vanilla retailer" } }] };
  const { html, metadata } = await renderProductPage(options);
  assert.match(html, /1 fresh in-stock offer for the selected variant/);
  assert.match(html, /\/go\/11\?source=product_best_offer/);
  assert.doesNotMatch(html, /\/go\/12\?|Vanilla retailer|£10\.00/);
  assert.match(html, /Offers for other flavours and packs[\s\S]*variant=1673[^>]*>Vanilla \/ 2kg/);
  assert.match(html, /"@type":"Product"[\s\S]*"lowPrice":17/);
  assert.equal(metadata.alternates.canonical, "https://www.supplementscout.co.uk/product/applied-nutrition-abe-ultimate-pre-workout-315g");

  const larger = { ...vanilla, display_name: "Vanilla / 4kg", size_value: 4000 };
  const noSelectedPrice = { ...options, extraVariants: [larger], offerOverrides: { in_stock: false } };
  for (const variantId of ["1672", null]) {
    const result = await renderProductPage({ ...noSelectedPrice, variantId,
      variantOverrides: { ...chocolate, is_default: true } });
    assert.match(result.html, /No current available offers for the selected variant/);
    assert.match(result.html, /Offers for other flavours and packs[\s\S]*Vanilla \/ 4kg/);
    assert.doesNotMatch(result.html, /\/go\/12\?|£10\.00|"@type":"Product"|per serving<\/p>|per kg<\/p>|Every displayed offer/);
  }

  const incomplete = await renderProductPage({ ...options,
    variantOverrides: { ...chocolate, pack_count: null }, extraVariants: [{ ...vanilla, pack_count: null }] });
  assert.match(incomplete.html, /1 fresh in-stock offer for the selected variant/);
  assert.doesNotMatch(incomplete.html, /\/go\/12\?|Pack size|per kg<\/p>/);
});

test("selected pack facts and unit prices use total saleable quantity", async () => {
  const cases = [
    ["NOCCO 12 x 330ml", "liquid", 330, "ml", 12, /3,960 ml/, /£5\.30\/litre/],
    ["NOCCO 330ml", "liquid", 330, "ml", 1, /330 ml/, /£63\.64\/litre/],
    ["UFIT 10 x 330ml", "liquid", 330, "ml", 10, /3,300 ml/, /£6\.36\/litre/],
    ["PER4M 12 x 62g", "bar", 62, "g", 12, /744 g/, /£1\.75 per bar/],
    ["PER4M 62g", "bar", 62, "g", 1, /62 g/, null],
    ["PER4M Sticks 20 x 6.1g", "powder", 6.1, "g", 20, /122 g/, /£172\.13 per kg/],
    ["USN 2kg", "powder", 2000, "g", 1, /2 kg/, /£10\.50 per kg/],
    ["USN 4kg", "powder", 4000, "g", 1, /4 kg/, /£5\.25 per kg/],
    ["Optimum 450g", "powder", 450, "g", 1, /450 g/, /£46\.67 per kg/],
    ["Optimum 480g", "powder", 480, "g", 1, /480 g/, /£43\.75 per kg/],
    ["Optimum 2.27kg", "powder", 2270, "g", 1, /2\.27 kg/, /£9\.25 per kg/],
    ["Fixture 90 capsules", "capsule", 90, "capsules", 1, /90 capsules/, /per capsule/],
    ["Fixture 60 tablets", "tablet", 60, "tablets", 1, /60 tablets/, /per tablet/],
    ["Fixture 30 servings", "powder", 30, "servings", 1, /30 servings/, /£0\.70 per serving/],
  ];
  for (const [name, format, size, unit, count, quantity, metric] of cases) {
    const unitType = /^(capsule|tablet)$/.test(format) ? format : null;
    const { html } = await renderProductPage({ facts: false,
      productOverrides: { name, brand: "Fixture", category: "Health Supplements", product_format: format,
        net_weight_g: null, net_volume_ml: null, serving_count_verified: unit === "servings" ? size : null,
        unit_pricing_verified: true, unit_count: unitType ? size : null, unit_type: unitType },
      variantOverrides: { display_name: name, product_format: format, size_value: size, size_unit: unit, pack_count: count } });
    assert.match(html, quantity, name);
    if (metric) assert.match(html, metric, name);
    if (count > 1 && unit === "g") assert.doesNotMatch(html, new RegExp("Net weight</dt><dd[^>]*>" + String(size).replace(".", "\\.") + " g<"), name);
  }
  const changedServings = await renderProductPage({ facts: false,
    productOverrides: { name: "Fixture 30 servings", serving_count_verified: 30 },
    variantOverrides: { display_name: "15 servings", size_value: 15, size_unit: "servings" } });
  assert.match(changedServings.html, /15 servings/);
  assert.doesNotMatch(changedServings.html, /\u00a30\.70 per serving|Verified servings<\/dt>/);
});
