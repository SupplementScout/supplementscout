const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

// TEST ONLY catalogue. No network or database access, including through cache.
function load(relativePath, overrides = {}) {
  const cache = new Map();
  function compile(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const source = fs.readFileSync(filename, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      fileName: filename,
    });
    const mod = new Module(filename, module);
    cache.set(filename, mod);
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    mod.require = (request) => {
      if (Object.hasOwn(overrides, request)) return overrides[request];
      if (request === "server-only" || request.endsWith(".css")) return {};
      if (request === "next/cache") return { unstable_cache: (fn) => fn };
      if (request === "next/link") return { __esModule: true, default: ({ href, children, ...props }) => {
        delete props.prefetch;
        return React.createElement("a", { ...props, href: typeof href === "string" ? href : `${href.pathname}?${new URLSearchParams(href.query)}` }, children);
      } };
      if (request.startsWith(".")) {
        const base = path.resolve(path.dirname(filename), request);
        const resolved = [base, `${base}.ts`, `${base}.tsx`].find((file) => fs.existsSync(file));
        if (resolved) return compile(resolved);
      }
      return require(request);
    };
    mod._compile(outputText, filename);
    return mod.exports;
  }
  return compile(path.join(process.cwd(), relativePath));
}

const now = new Date();
const checkedAt = new Date(now.getTime() - 60_000).toISOString();
const inaccessible = { from: () => { throw new Error("TEST ONLY: database access forbidden"); } };
const dataOverrides = { "./supabase": { supabase: inaccessible }, "./supabaseAdmin": { supabaseAdmin: inaccessible } };
const deals = load("app/lib/dealsPriceIntelligence.ts", dataOverrides);
const homeData = load("app/lib/homepageData.ts", dataOverrides);
const components = load("app/home-comparisons.tsx");
const presentation = load("app/lib/homepageComparisonDetails.ts");

test("reused checked-time formatter preserves UK winter, summer, DST and missing-date output", () => {
  const { OfferCheckedBadge } = load("app/components/ComparisonProductVisuals.tsx");
  const expected = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London",
  });
  for (const checkedAt of [
    "2026-01-15T12:00:00Z", "2026-07-15T12:00:00Z",
    "2026-03-29T00:59:59Z", "2026-03-29T01:00:00Z",
    "2026-10-25T00:59:59Z", "2026-10-25T01:00:00Z",
    "2028-02-29T23:59:00Z", "2026-01-15T12:00:00Z",
  ]) {
    const html = renderToStaticMarkup(React.createElement(OfferCheckedBadge, { checkedAt }));
    assert.ok(html.includes(`Offer checked ${expected.format(new Date(checkedAt))}`), checkedAt);
  }
  for (const checkedAt of [null, "", "not-a-date"]) {
    assert.equal(renderToStaticMarkup(React.createElement(OfferCheckedBadge, { checkedAt })),
      '<p class="mt-2 text-xs text-zinc-500">Check time unavailable</p>');
  }
});

test("public rendering preserves complete HTML, metadata, client props and reads against released main", async () => {
  const { fixture, loadPage } = require("./benchmark-public-render");
  for (const [route, category, params] of [
    ["product/[id]", "Pre Workout", {}],
    ["product/[id]", "Pre Workout", { variant: "20013" }],
    ["compare", "Pre Workout", {}],
    ["compare", "Pre Workout", { left: "10004", right: "10008" }],
    ["creatine", "Creatine", { sort: "price_asc" }],
    ["pre-workout", "Pre Workout", { retailer: "shop-2" }],
  ]) {
    const data = fixture(12, category, 3);
    // Exact-history provenance has its own positive/negative regressions. Keep
    // this unrelated-render parity fixture free of unproven legacy history.
    if (route === "compare") data.history = [];
    const before = loadPage(data, route, { ref: "50611eb151332af5af4fed5e4610eaa009d81acc" });
    const after = loadPage(data, route);
    for (const read of ["initial", "warm"]) {
      const expected = await before.run(params), actual = await after.run(params);
      if (route === "pre-workout") {
        const approvedIncomingLink = '<p class="mt-3 leading-7 text-zinc-700">Choosing within the ABE range? Compare <a class="font-semibold underline" href="/guides/abe-vs-abe-pump">ABE vs ABE Pump</a> for the exact packs, reviewed caffeine facts and delivered purchase costs.</p>';
        assert.equal(actual.html.split(approvedIncomingLink).length - 1, 1, "exactly one approved editorial addition");
        assert.deepEqual(actual.metadata, expected.metadata);
        assert.deepEqual(actual.boundaryProps.map(({ component }) => component), expected.boundaryProps.map(({ component }) => component));
        assert.match(actual.html, /\/product\/[^"\s]+\?variant=\d+/);
        const mappingReads = after.calls.filter(call => call.select[0].includes("retailer_products!retailer_products_product_id_fkey"));
        assert.equal(mappingReads.length, read === "initial" ? 1 : 0, "one bounded mapping read on cache miss");
        if (read === "initial") {
          const ids = mappingReads[0].conditions.find(([, key]) => key === "retailer_products.id")[2];
          assert.deepEqual(ids, data.offers.map(offer => String(offer.retailer_product_id)));
        }
        const catalogueReads = after.calls.filter(call => !mappingReads.includes(call));
        if (read === "initial") {
          assert.ok(catalogueReads[0].bytes - before.calls[0].bytes <= data.offers.length * 35,
            "only the exact variant identifier is added to each offer");
        }
        const readShape = ({ table, select, conditions, page, rows }) => ({ table, select, conditions, page, rows });
        assert.deepEqual(catalogueReads.map(call => ({
          ...readShape(call), select: [call.select[0].replace(/\n\s*product_variant_id,/, ""), ...call.select.slice(1)],
        })), before.calls.map(readShape));
        continue;
      }
      const oldMappings = before.calls.filter(call => call.table === "retailer_products" && !call.select[0].includes("external_options"));
      const newMappings = after.calls.filter(call => call.select[0].includes("retailer_products!retailer_products_product_id_fkey"));
      const expectedReads = before.calls.filter(call => !oldMappings.includes(call));
      const actualReads = after.calls.filter(call => !newMappings.includes(call));
      assert.equal(newMappings.length, oldMappings.length, "one grouped lookup replaces each flat lookup");
      assert.deepEqual(newMappings.map(call => call.conditions.find(([, key]) => key === "retailer_products.id")[2]), oldMappings.map(call => call.conditions.find(([, key]) => key === "id")[2]), "same requested mapping IDs");
      if (route === "product/[id]") {
        assert.deepEqual(actual.metadata, expected.metadata, "PDP identity and SEO metadata are unchanged");
        assert.ok(after.calls.length <= before.calls.length, "exact-variant presentation adds no queries");
      } else {
        if (route === "creatine") {
          expected.html = expected.html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (_script, json) => {
            const schema = JSON.parse(json);
            const list = schema["@graph"].find((entry) => entry["@type"] === "ItemList");
            list.itemListElement = list.itemListElement.map(({ item, ...link }) => {
              assert.equal(item["@type"], "Product");
              assert.equal(item.offers["@type"], "Offer");
              return link;
            });
            return `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>`;
          });
        }
        for (const key of ["html", "metadata", "boundaryProps"]) assert.deepEqual(actual[key], expected[key], `${route}/${read}/${key}`);
        if (route === "compare") {
          assert.deepEqual(actualReads.filter((call) => call.table !== "price_history"), expectedReads.filter((call) => call.table !== "price_history"));
          assert.ok(after.calls.filter((call) => call.table === "price_history").length <= before.calls.filter((call) => call.table === "price_history").length);
        } else assert.deepEqual(actualReads, expectedReads, `${route}/${read}/reads`);
      }
    }
  }
});

test("a warm category render formats current prices without constructing a formatter per value", async () => {
  const { fixture, loadPage } = require("./benchmark-public-render");
  const page = loadPage(fixture(12, "Creatine", 3), "creatine", { profile: true });
  await page.run();
  await page.run();
  assert.ok(page.counters.currencyCalls > 20, "exercise real price and shipping presentation");
  assert.equal(page.counters.numberFormat, 0, "formatter construction must not scale with prices per render");
});

function offer(retailerId, price, overrides = {}) {
  return {
    id: retailerId + 100, product_id: 1, retailer_id: retailerId, retailer_product_id: retailerId,
    price, shipping_cost: 2, in_stock: true, last_checked_at: checkedAt, url: "https://test-only.example/product",
    retailer: { id: retailerId, name: `TEST ONLY Store ${retailerId}`, slug: `test-only-${retailerId}` },
    product: { id: 1, name: "TEST ONLY Supplement", slug: "test-only-supplement", brand: "TEST ONLY", image: null, is_active: true, merged_into_product_id: null },
    retailer_product: {
      id: retailerId, product_id: 1, product_variant_id: 10, external_product_id: "test-product", external_variant_id: "test-variant",
      product_variant: { id: 10, product_id: 1, pack_count: 1, size_value: 500, size_unit: "g", is_active: true },
    },
    ...overrides,
  };
}
function result(raw = [offer(1, 20), offer(2, 25)]) { return deals.buildDealsResult(raw, now); }
function featured(comparisons) { return renderToStaticMarkup(React.createElement(components.HomeFeaturedComparison, { comparisons })); }

function thumbnailImageHarness() {
  let failed = false;
  const Image = load("app/components/ComparisonThumbnailImage.tsx", {
    react: { ...React, useState: () => [failed, (value) => { failed = value; }] },
  }).default;
  const props = { src: "https://test-only.example/exact-2270g.jpg", name: "TEST ONLY Critical Whey 2.27kg" };
  return () => Image(props);
}

test("thumbnail load errors replace only the failed image with an identity-specific message without retrying another source", () => {
  const image = thumbnailImageHarness();
  const initial = image();
  assert.equal(initial.type, "img");
  assert.equal(initial.props.src, "https://test-only.example/exact-2270g.jpg");
  assert.equal(initial.props.alt, "TEST ONLY Critical Whey 2.27kg product image");
  assert.equal(initial.props.loading, "lazy");
  initial.props.onError();
  const failed = image();
  assert.equal(failed.type, "span");
  assert.equal(failed.props.children, "Image unavailable");
  assert.equal(failed.props["aria-label"], "Image unavailable for TEST ONLY Critical Whey 2.27kg");
  assert.equal(failed.props.src, undefined);
});

test("a thumbnail failure completed before hydration is detected while valid and pending images stay visible", () => {
  const image = thumbnailImageHarness();
  image().props.ref(null);
  image().props.ref({ complete: false, naturalWidth: 0 });
  assert.equal(image().type, "img");
  image().props.ref({ complete: true, naturalWidth: 128 });
  assert.equal(image().type, "img");
  image().props.ref({ complete: true, naturalWidth: 0 });
  assert.equal(image().props.children, "Image unavailable");
});

test("thumbnail SSR preserves its exact source and product link, rejects unsafe sources, and remounts error state for a new source", () => {
  const { ComparisonProductThumbnail } = load("app/components/ComparisonProductVisuals.tsx");
  const props = { name: "TEST ONLY Exact Pack", productUrl: "/product/test-only?variant=117", nativeNavigation: true };
  const first = ComparisonProductThumbnail({ ...props, image: "https://test-only.example/exact.jpg" });
  assert.equal(first.props.children.key, "https://test-only.example/exact.jpg");
  const next = ComparisonProductThumbnail({ ...props, image: "https://test-only.example/updated-exact.jpg" });
  assert.notEqual(next.props.children.key, first.props.children.key);
  const html = renderToStaticMarkup(first);
  assert.match(html, /href="\/product\/test-only\?variant=117"/);
  assert.match(html, /src="https:\/\/test-only\.example\/exact\.jpg"/);
  assert.match(html, /alt="TEST ONLY Exact Pack product image"/);
  assert.doesNotMatch(html, /background-image|Image unavailable/);
  for (const image of [null, "not-a-url", "javascript:alert(1)", "data:image/png;base64,AAAA", "file:///tmp/image.png"]) {
    const empty = renderToStaticMarkup(React.createElement(ComparisonProductThumbnail, { ...props, image }));
    assert.match(empty, /No image/);
    assert.doesNotMatch(empty, /<img\b/);
  }
});

test("homepage wordmark keeps a single accessible home link with the full brand name", () => {
  const Header = load("app/components/HomeHeader.tsx").default;
  const html = renderToStaticMarkup(React.createElement(Header));
  assert.equal([...html.matchAll(/<a\b[^>]*>/g)].filter(([tag]) => tag.includes('href="/"') && tag.includes('aria-label="SupplementScout home"')).length, 1);
  assert.match(html.replace(/<[^>]+>/g, ""), /SupplementScout/);
});

test("static categories retain four crawlable links and responsive decorative images without client interaction", () => {
  const Categories = load("app/components/HomeCategories.tsx").default;
  const items = ["/whey-protein", "/creatine", "/pre-workout", "/vitamins"].map((href) => ({ href, label: href }));
  const html = renderToStaticMarkup(React.createElement(Categories, { items }));
  assert.equal((html.match(/<picture>/g) || []).length, 4);
  assert.equal((html.match(/alt=""/g) || []).length, 4);
  assert.equal((html.match(/loading="lazy"/g) || []).length, 4);
  for (const { href } of items) assert.ok(html.includes(`href="${href}"`));
  assert.match(html, /width="480" height="320"/);
  assert.match(html, /srcSet=/);
});

test("homepage image optimization is opt-in and limited to configured public CDN sources", () => {
  const calls = [];
  const { ComparisonProductHeroImage } = load("app/components/ComparisonProductVisuals.tsx", {
    "next/image": { getImageProps: (input) => { calls.push(input); return { props: { ...input, src: `/_next/image?url=${encodeURIComponent(input.src)}` } }; } },
  });
  const config = load("next.config.ts").default;
  for (const image of ["https://cdn.shopify.com/s/files/1/test.webp", "https://files.ekmcdn.com/test.jpg"]) {
    const count = calls.length;
    const html = renderToStaticMarkup(React.createElement(ComparisonProductHeroImage, { image, name: "TEST ONLY Pack", productUrl: "/product/test", optimize: true, eager: true }));
    assert.equal(calls.length, count + 1);
    assert.ok(config.images.remotePatterns.some((pattern) => pattern.hostname === new URL(image).hostname));
    assert.match(html, /src="\/_next\/image/);
    assert.match(html, /alt="TEST ONLY Pack"/);
    assert.match(html, /loading="eager"/);
  }
  for (const image of ["https://test-only.example/product.jpg", "https://cdn.shopify.com/private/file.jpg", "http://cdn.shopify.com/s/files/test.jpg", "http://127.0.0.1/private.jpg"]) {
    const count = calls.length;
    const html = renderToStaticMarkup(React.createElement(ComparisonProductHeroImage, { image, name: "TEST ONLY Pack", productUrl: "/product/test", optimize: true }));
    assert.equal(calls.length, count);
    assert.ok(html.includes(`src="${image}"`));
  }
  const count = calls.length;
  renderToStaticMarkup(React.createElement(ComparisonProductHeroImage, { image: "https://cdn.shopify.com/s/files/test.jpg", name: "TEST ONLY Pack", productUrl: "/product/test" }));
  assert.equal(calls.length, count, "other pages retain their original image handling unless they opt in");
});

function nutritionFixture() {
  return {
    product: { id: "1", category: "Whey Protein", is_active: true, merged_into_product_id: null, net_weight_g: 500, serving_count_verified: 20, serving_size_g: 25, protein_per_serving_g: 20, creatine_per_serving_g: null, product_format: "powder", unit_pricing_verified: true, nutrition_verified: true },
    variant: { id: "10", product_id: "1", pack_count: 1, size_value: 500, size_unit: "g", flavour_label: "Chocolate", nutrition_override: {}, product_format: "powder", is_active: true },
  };
}

test("hero metrics reuse verified exact-pack calculations with delivery included", () => {
  const { product, variant } = nutritionFixture();
  const row = { ...result().rows[0], image: "https://test-only.example/product.webp" };
  const details = presentation.buildHomepageComparisonDetails(row, product, variant);
  assert.deepEqual(details.metrics, [{ value: "£1.10", label: "per serving" }, { value: "£1.38", label: "per 25g protein" }, { value: "20", label: "servings" }]);
  const html = featured({ state: "ready", rows: [row], details: { "10": details } });
  assert.match(html, /Chocolate/);
  assert.match(html, /Unit costs include known delivery/);
  assert.match(html, /\(18\.5%\)/, "saving percentage uses the next retailer's delivered total of 27");
  assert.match(html, /loading="eager"/);
});

test("missing, unverified, mismatched and multipack nutrition cannot invent nutrient prices", () => {
  const { product, variant } = nutritionFixture();
  const row = result().rows[0];
  for (const [p, v] of [[undefined, variant], [product, undefined], [product, { ...variant, id: "99" }], [product, { ...variant, product_id: "99" }], [product, { ...variant, size_value: 1000 }], [product, { ...variant, pack_count: 2 }]]) {
    assert.deepEqual(presentation.buildHomepageComparisonDetails(row, p, v).metrics, []);
  }
  const unverified = presentation.buildHomepageComparisonDetails(row, { ...product, nutrition_verified: false }, variant);
  assert.ok(unverified.metrics.every((metric) => metric.label !== "per 25g protein"));
  const preWorkout = presentation.buildHomepageComparisonDetails(row, { ...product, category: "Pre Workout" }, variant);
  assert.ok(preWorkout.metrics.every((metric) => !metric.label.includes("protein")));
});

test("creatine metrics use verified nutrient mass rather than scoop weight", () => {
  const { product, variant } = nutritionFixture();
  const metrics = presentation.buildHomepageComparisonDetails(result().rows[0], { ...product, category: "Creatine", protein_per_serving_g: null, creatine_per_serving_g: 3 }, variant).metrics;
  assert.deepEqual(metrics.find((metric) => metric.label === "per 5g creatine"), { value: "£1.83", label: "per 5g creatine" });
});

test("quality ordering prefers complete data, keeps deterministic ties and diversifies secondary categories", () => {
  const base = result().rows[0];
  const rows = ["1", "2", "3", "4", "5"].map((id) => ({ ...base, id, variantId: id, image: "https://test-only.example/image.webp" }));
  const details = { "1": { category: "Pre Workout", metrics: [] }, "2": { category: "Pre Workout", metrics: [] }, "3": { category: "Whey Protein", metrics: [{ label: "per 25g protein", value: "£1" }] }, "4": { category: "Creatine", metrics: [] } };
  assert.deepEqual(presentation.orderHomepageComparisons(rows, details).map((row) => row.id), ["3", "1", "4", "2"]);
  assert.deepEqual(presentation.orderHomepageComparisons(rows, {}).map((row) => row.id), ["1", "2", "3", "4"]);
});

test("history requires a proven exact current-check anchor and never mixes identity series", () => {
  const row = result().rows[0];
  const record = { offer_id: row.bestOffer.id, product_id: row.id, identity_series_id: "9007199254740999", price: 20, shipping_cost: 2, total_price: 22, checked_at: row.bestOffer.lastCheckedAt, evidence_status: "proven", currency: "GBP", in_stock: true, anomaly_flags: [] };
  const previousDate = new Date(Date.parse(record.checked_at) - 86400_000).toISOString();
  const previous = { ...record, checked_at: previousDate, price: 23, total_price: 25 };
  const otherSeries = { ...previous, identity_series_id: "2", price: 5, total_price: 7 };
  assert.deepEqual(presentation.buildHomepageHistory(row, [otherSeries, record, previous]), [{ date: previousDate.slice(0, 10), price: 25 }, { date: record.checked_at.slice(0, 10), price: 22 }]);
  assert.deepEqual(presentation.buildHomepageHistory(row, [previous, otherSeries]), []);
  const internal = { ...record, anomaly_flags: ["PUBLICATION_BLOCKED"] };
  assert.deepEqual(presentation.buildHomepageHistory(row, [internal, previous]), []);
  assert.deepEqual(presentation.buildHomepageHistory(row, [record, { ...previous, anomaly_flags: internal.anomaly_flags }]),
    [{ date: record.checked_at.slice(0, 10), price: 22 }]);
  for (const invalid of [{ evidence_status: null }, { anomaly_flags: ["identity_changed"] }, { currency: "USD" }, { in_stock: false }, { offer_id: "2" }, { shipping_cost: null }, { identity_series_id: null }, { total_price: 1 }, { price: 19, total_price: 21 }]) {
    assert.deepEqual(presentation.buildHomepageHistory(row, [{ ...record, ...invalid }]), []);
  }
});

test("optional enrichment uses two bounded reads and a single bounded history read, failing safely", async () => {
  const calls = [];
  const { product, variant } = nutritionFixture();
  const db = { from(table) { const call = { table, operations: [] }; calls.push(call); const builder = new Proxy({}, { get: (_, key) => key === "then" ? (resolve) => resolve({ error: null, data: table === "products" ? [product] : table === "product_variants" ? [variant] : [] }) : (...args) => { call.operations.push([key, ...args]); return builder; } }); return builder; } };
  const readers = load("app/lib/homepageComparisonDetails.server.ts", { "./supabaseAdmin": { supabaseAdmin: db } });
  const row = result().rows[0];
  const details = await readers.getHomepageComparisonDetails(Array(30).fill(row));
  assert.equal(details["10"].metrics.length, 3);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.operations.some(([name, limit]) => name === "limit" && limit === 16)));
  assert.ok(calls.every((call) => call.operations.find(([name]) => name === "in")[2].length === 16));
  assert.deepEqual(await readers.getHomepagePriceHistory(row), []);
  assert.equal(calls[2].table, "price_history");
  assert.ok(calls[2].operations.some(([name, limit]) => name === "limit" && limit === 120));
});

test("homepage preserves the canonical deal order, caps at four and never selects a named brand", () => {
  const base = result();
  const rows = Array.from({ length: 8 }, (_, i) => ({ ...base.rows[0], id: String(i + 1), brand: `TEST ONLY ${i}` }));
  const selected = homeData.selectHomepageComparisons({ ...base, rows }, now);
  assert.equal(selected.state, "ready");
  assert.deepEqual(selected.rows, rows.slice(0, 4));
});

test("unknown delivery, stale prices, unresolved identity and single retailers cannot become hero claims", () => {
  for (const invalid of [
    { shipping_cost: null }, { in_stock: false },
    { last_checked_at: new Date(now.getTime() - 25 * 3600_000).toISOString() },
    { retailer_product: null },
  ]) {
    const selected = homeData.selectHomepageComparisons(result([offer(1, 20), offer(2, 25, invalid)]), now);
    assert.equal(selected.state, "empty");
    assert.equal(selected.rows.length, 0);
  }
});

test("cached offers must stay fresh through the next homepage revalidation", () => {
  const nearlyExpired = new Date(now.getTime() - 23.5 * 3600_000).toISOString();
  const current = result([offer(1, 20), offer(2, 25, { last_checked_at: nearlyExpired })]);
  assert.equal(current.rows.length, 1, "still current for the canonical deals hub");
  assert.equal(homeData.selectHomepageComparisons(current, now).state, "empty");
});

test("exact homepage margin and public expiry boundaries remain distinct", () => {
  for (const [ageMs, publicCurrent, homepageCurrent] of [
    [23 * 3600000, true, true], [23 * 3600000 + 1, true, false],
    [24 * 3600000, true, false], [24 * 3600000 + 1, false, false],
  ]) {
    const at = new Date(now.getTime() - ageMs).toISOString();
    const data = result([offer(1, 20, { last_checked_at: at }), offer(2, 25, { last_checked_at: at })]);
    assert.equal(data.rows.length > 0, publicCurrent);
    assert.equal(homeData.selectHomepageComparisons(data, now).state === "ready", homepageCurrent);
  }
});

test("an unchanged cached snapshot stops producing price claims after offers expire", () => {
  const cached = result();
  assert.equal(homeData.selectHomepageComparisons(cached, now).state, "ready");
  const later = new Date(now.getTime() + 25 * 3600_000);
  const expired = homeData.selectHomepageComparisons(cached, later);
  assert.equal(expired.state, "empty");
  assert.doesNotMatch(featured(expired), /In stock|Lowest listed|Save /);
});

test("featured card renders exact variant links, known delivery, real totals and next-retailer saving in HTML", () => {
  const html = featured(homeData.selectHomepageComparisons(result(), now));
  assert.match(html, /Featured comparison/);
  assert.match(html, /TEST ONLY Supplement/);
  assert.match(html, /500g/);
  assert.match(html, /\?variant=10/);
  assert.match(html, /£22\.00/);
  assert.match(html, /£20\.00 product \+ £2\.00 delivery/);
  assert.match(html, /Save £5\.00 vs the next listed retailer/);
  assert.match(html, /href="\/go\/101\?source=product_best_offer"/);
  assert.match(html, /rel="sponsored nofollow noopener noreferrer"/);
  assert.match(html, /<time dateTime=/);
  assert.doesNotMatch(html, /best value|RRP|price drop|cost per serving|protein per|<script/i);
});

test("missing image, logos, nutrition and price history have an honest server fallback", () => {
  const html = featured(homeData.selectHomepageComparisons(result(), now));
  assert.match(html, /Image unavailable/);
  assert.doesNotMatch(html, /<img|NaN|undefined|null/);
  assert.equal((html.match(/class="home-offer-row"/g) || []).length, 2);
});

test("product images render native lazy HTML with a reserved fill box and readable fallback alt for both navigation modes", () => {
  const { ComparisonProductHeroImage } = load("app/components/ComparisonProductVisuals.tsx");
  for (const nativeNavigation of [false, true]) {
    const html = renderToStaticMarkup(React.createElement(ComparisonProductHeroImage, {
      image: "https://test-only.example/product.jpg", name: "TEST ONLY Supplement", productUrl: "/product/test-only?variant=10", nativeNavigation,
    }));
    assert.match(html, /src="https:\/\/test-only\.example\/product\.jpg"/);
    assert.match(html, /alt="TEST ONLY Supplement"/);
    assert.match(html, /loading="lazy"/);
    assert.match(html, /decoding="async"/);
    assert.match(html, /position:absolute/);
    assert.match(html, /color:inherit/);
    assert.match(html, /href="\/product\/test-only\?variant=10"/);
  }
});

test("ties do not claim savings and free delivery is distinguished from unknown delivery", () => {
  const html = featured(homeData.selectHomepageComparisons(result([offer(1, 20, { shipping_cost: 0 }), offer(2, 20, { shipping_cost: 0 })]), now));
  assert.match(html, /free delivery/);
  assert.doesNotMatch(html, /Save £/);
});

test("valid empty and failed comparison reads produce distinct fallback copy without invented prices", () => {
  for (const [state, pattern] of [["empty", /No multi-store comparison/], ["unavailable", /temporarily unavailable/]]) {
    const html = featured({ state, rows: [] });
    assert.match(html, pattern);
    assert.match(html, /href="\/how-we-compare"/);
    assert.doesNotMatch(html, /£|<time|In stock|Lowest listed/);
  }
  assert.deepEqual(homeData.selectHomepageComparisons({ ...result(), error: true }, now), { state: "unavailable", rows: [] });
});

test("secondary comparisons have real variant links and explicitly scoped current-retailer savings", () => {
  const rows = result().rows;
  const html = renderToStaticMarkup(React.createElement(components.HomeCurrentComparisons, { rows }));
  assert.match(html, /href="\/product\/test-only-supplement\?variant=10"/);
  assert.match(html, /£22\.00/);
  assert.match(html, /Compare 2 stores/);
  assert.match(html, /Save £5\.00/);
  assert.match(html, /Compared with the next listed retailer, including delivery/);
  assert.doesNotMatch(html, /<del|<s\b|RRP/);
  assert.equal(renderToStaticMarkup(React.createElement(components.HomeCurrentComparisons, { rows: [] })), "");
});

test("a failed shared loader does not suppress independently successful statistics or cache false prices", async () => {
  const db = {
    from(table) {
      let head = false, column;
      const builder = new Proxy({}, { get: (_, key) => {
        if (key === "then") return (resolve) => resolve({ data: table === "offers" ? [{ last_checked_at: checkedAt }] : head ? null : [{ category: "Creatine" }], count: table === "products" ? 42 : 3, error: null });
        return (...args) => { if (key === "select") { column = args[0]; head = args[1]?.head; } void column; return builder; };
      } });
      return builder;
    },
  };
  const data = load("app/lib/homepageData.ts", {
    "./supabase": { supabase: db },
    "./supabaseAdmin": { supabaseAdmin: inaccessible },
    "./dealsPriceIntelligence": { getCachedDeals: async () => { throw new Error("TEST ONLY loader failure"); } },
  });
  const previousError = console.error;
  const errors = [];
  console.error = (message) => errors.push(message);
  try {
    const read = await data.getHomepageData();
    assert.equal(read.productCount, 42);
    assert.equal(read.retailerCount, 3);
    assert.equal(read.latestOfferCheckAt, checkedAt);
    assert.deepEqual(read.categories, ["Creatine"]);
    assert.deepEqual(read.comparisons, { state: "unavailable", rows: [] });
    assert.equal(errors.length, 1);
  } finally { console.error = previousError; }
});

test("homepage retains server copy, one H1 and every canonical catalogue path when comparisons are empty", async () => {
  const page = load("app/page.tsx", {
    "./lib/homepageData": { getHomepageData: async () => ({ categories: [], productCount: 42, retailerCount: 3, latestOfferCheckAt: checkedAt, comparisons: { state: "empty", rows: [] } }) },
  });
  const html = renderToStaticMarkup(await page.default());
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html.replace(/<[^>]*>/g, " "), /Find the right\s+supplement/);
  assert.match(html, /UK supplement price comparison/);
  assert.match(html, /action="\/search"/);
  assert.match(html, /name="q"/);
  assert.match(html, /aria-label="Search supplements, brands or categories"/);
  for (const href of ["/creatine", "/whey-protein", "/pre-workout", "/vitamins", "/compare", "/deals", "/help-me-choose", "/brands/per4m", "/data-freshness", "/privacy"]) assert.ok(html.includes(`href="${href}"`), href);
  assert.deepEqual(page.metadata.alternates, { canonical: "/" });
  assert.equal(page.dynamic, "force-dynamic", "ISR must not serve expired commercial claims before background regeneration");
});

test("protein decision copy and canonical links survive empty and unavailable comparisons in server HTML", async () => {
  for (const state of ["empty", "unavailable"]) {
    let reads = 0;
    const page = load("app/page.tsx", {
      "./lib/homepageData": { getHomepageData: async () => {
        reads++;
        return { categories: [], productCount: null, retailerCount: null, latestOfferCheckAt: null, comparisons: { state, rows: [] } };
      } },
    });
    const html = renderToStaticMarkup(await page.default());
    const section = html.match(/<section\b[^>]*aria-labelledby="protein-comparison-heading"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(section, "decision copy must be present before client hydration, even when catalogue data fails");
    assert.equal(reads, 1, "the existing homepage loader remains the only data entry point");
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.match(section, /<h2 id="protein-comparison-heading"[^>]*>Compare protein powder prices across UK retailers<\/h2>/);
    const links = [...section.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
    assert.deepEqual(links.map((link) => link[1]), ["/whey-protein", "/whey-isolate", "/vegan-protein", "/guides/protein-powder-under-30", "/guides/cost-per-25g-protein"]);
    for (const [, href] of links) assert.ok(fs.existsSync(path.join(process.cwd(), "app", href, "page.tsx")), href);
    const text = section.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    assert.match(text, /same flavour, pack size and pack count/);
    assert.match(text, /known delivery costs/);
    assert.match(text, /cheapest pack is not necessarily the cheapest protein/);
    assert.match(text, /exact variant has verified pack size, servings and protein per serving, plus known delivery/);
    assert.doesNotMatch(section, /<script|<img|<button|<form|\?variant=|lowest price|every UK retailer/i);
    assert.ok(html.indexOf('id="search"') < html.indexOf('id="protein-comparison-heading"'));
    assert.ok(html.indexOf('class="home-category-directory"') < html.indexOf('id="protein-comparison-heading"'));
    assert.deepEqual(page.metadata, { alternates: { canonical: "/" } });
    assert.equal(page.revalidate, 3600);
    assert.equal(page.dynamic, "force-dynamic");
  }
});


test("homepage retains its safety margin and recovers current comparisons from the same cached source", async t => {
  const NativeDate = Date; let clock = NativeDate.parse("2026-08-24T12:00:00Z");
  global.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [clock])); } static now() { return clock; } };
  t.after(() => { global.Date = NativeDate; });
  const { fixture, loadPage } = require("./benchmark-public-render");
  const data = fixture(3);
  data.offers = [offer(1, 20, { last_checked_at: "2026-08-23T12:30:00Z" }),
    offer(2, 25, { last_checked_at: "2026-08-24T11:00:00Z" }), offer(3, 30, { last_checked_at: "2026-08-24T11:00:00Z" })];
  data.products = [{ ...data.offers[0].product, category: "Pre Workout", merged_at: null }];
  data.variants = [data.offers[0].retailer_product.product_variant];
  data.retailerProducts = data.offers.map(row => row.retailer_product);
  data.history = []; data.candidates = [];
  const runner = loadPage(data, "");
  const guarded = await runner.run();
  assert.equal(guarded.html.includes("data-home-comparison"), false);
  clock = NativeDate.parse("2026-08-24T12:31:00Z");
  const current = await runner.run();
  assert.ok(current.html.includes("data-home-comparison"));
  assert.ok(current.html.includes("/go/102?"));
  assert.ok(current.html.includes("5.00"));
  assert.equal(runner.calls.filter(call => call.table === "offers").length, 0);
});
