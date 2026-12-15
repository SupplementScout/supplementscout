const assert = require("node:assert/strict");
const test = require("node:test");
const { normalizeMarketCountry, projectShopifyCanonicalRecords, projectShopifyVariants, readShopifySeasonalQuotes, readShopifySnapshot } = require("./shopify-snapshot-reader");
const { qualifySeasonalPricePair } = require("./retailer-offer-sync/classifier");
const { boundedSourceFetch, retryDelayForResponse } = require("./bounded-source-fetch");

function response(body, { status = 200, contentType = "application/json; charset=utf-8" } = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    redirected: false,
    url: "https://example.myshopify.com/products.json",
    headers: { get: (name) => name.toLowerCase() === "content-type" ? contentType : name.toLowerCase() === "content-length" ? String(Buffer.byteLength(text)) : null },
    text: async () => text,
  };
}

test("reads all Shopify pages and seals a deterministic manifest", async () => {
  const payloads = [[{ id: 1, variants: [{ id: 11 }] }, { id: 2, variants: [{ id: 22 }] }], [{ id: 3, variants: [{ id: 33 }] }]];
  const fetchImpl = async (url) => response({ products: payloads[Number(url.searchParams.get("page")) - 1] });
  const result = await readShopifySnapshot({ storeUrl: "https://example.myshopify.com", fetchImpl, pageLimit: 2, capturedAt: "2026-07-18T12:00:00.000Z" });
  assert.equal(result.products.length, 3); assert.equal(result.pages.length, 2); assert.match(result.snapshot_sha256, /^[0-9a-f]{64}$/);
  assert.equal(result.snapshot_sha256, result.raw_source_fingerprint); assert.match(result.semantic_source_fingerprint, /^[0-9a-f]{64}$/);
  assert.equal(result.source_diagnostic.pagination_completed, true); assert.equal(result.source_diagnostic.pages_fetched, 2);
  assert.equal(result.source_diagnostic.final_http_status, 200); assert.match(result.source_diagnostic.final_content_type, /application\/json/);
  assert.deepEqual(projectShopifyVariants({ products: [{ id: 1, handle: "p", variants: [{ id: 2, price: "9.99", available: true }] }] }, { shippingCost: "3.99" })[0], { external_product_id: "1", external_variant_id: "2", product_handle: "p", external_sku: null, price: "9.99", shipping_cost: "3.99", in_stock: true, source_updated_at: null });
});

test("projects neutral canonical-matcher records from Shopify product and option evidence", () => {
  const rows = projectShopifyCanonicalRecords({
    store_origin: "https://shop.example",
    products: [{
      id: 10, title: "Example Whey 900g", vendor: "Example", handle: "example-whey",
      options: [{ name: "Flavour", position: 1 }],
      variants: [{ id: 20, title: "Chocolate", option1: "Chocolate", sku: "EX-20", barcode: "05012345678901", price: "24.99", available: true }],
    }],
  });
  assert.deepEqual(rows[0], {
    source_record_id: "10:20", external_product_id: "10", external_variant_id: "20", source_type: "variation",
    product_name: "Example Whey 900g", variant_name: "Chocolate", brand: "Example", external_sku: "EX-20",
    external_gtin: "05012345678901", external_options: { Flavour: "Chocolate" }, price: "24.99", in_stock: true,
    variant_url: "https://shop.example/products/example-whey?variant=20", policy_state: "ELIGIBLE", policy_code: null,
  });
  assert.equal(projectShopifyCanonicalRecords({ products: [{ id: 1, variants: [{ id: 2, title: "Default Title", price: "1" }] }] }, {
    classifyPolicy: () => "PROHIBITED",
  })[0].policy_state, "EXCLUDED");
});

test("optionally requests a single explicit Shopify market country", async () => {
  const urls = [];
  const fetchImpl = async (url, options) => {
    urls.push({ url: new URL(url.href), headers: options.headers });
    return response({ products: [] });
  };
  const result = await readShopifySnapshot({ storeUrl: "https://example.myshopify.com", fetchImpl, marketCountry: "gb", noCache: true, capturedAt: "2026-07-18T12:00:00.000Z" });
  assert.equal(result.market_country, "GB");
  assert.equal(urls.length, 1);
  assert.equal(urls[0].url.searchParams.getAll("country").length, 1);
  assert.equal(urls[0].url.searchParams.get("country"), "GB");
  assert.equal(urls[0].url.searchParams.get("limit"), "250");
  assert.equal(urls[0].url.searchParams.get("page"), "1");
  assert.equal(urls[0].url.searchParams.has("_ss_no_cache"), true);
  assert.equal(urls[0].headers["cache-control"], "no-cache");
  assert.equal(urls[0].headers["user-agent"], "SupplementScout-Retailer-Refresh/1.0");
  assert.equal(normalizeMarketCountry("gb"), "GB");
  assert.throws(() => normalizeMarketCountry("gbr"), /two-letter ISO/);
});

test("Shopify seasonal quotes require exact GBP variant data and the ordinary single-purchase terms", async () => {
  const identity = { external_product_id: "10", external_variant_id: "20", external_sku: "V-20" };
  const target = { ...identity, offer_id: "300", price: "30.00", shipping_cost: "3.99", in_stock: true };
  const source = { ...target, price: "15.00" };
  const snapshot = {
    store_origin: "https://example.myshopify.com", market_country: "GB", captured_at: "2026-12-13T09:00:00Z",
    source_diagnostic: { pagination_completed: true },
    products: [{ id: 10, handle: "sample", variants: [
      { id: 20, sku: "V-20", title: "Vanilla", option1: "Vanilla", grams: 500, available: true, price: "15.00", compare_at_price: "30.00" },
    ] }],
  };
  const listing = {
    id: 10, handle: "sample", requires_selling_plan: false,
    variants: [{ id: 20, sku: "V-20", title: "Vanilla", available: true, price: 1500, compare_at_price: 3000 }],
  };
  async function capture({ currency = "GBP", product = listing, catalogue = snapshot, row = source,
    contentType = "application/json", encode = JSON.stringify } = {}) {
    const calls = [];
    const quotes = await readShopifySeasonalQuotes(catalogue, [{ target, source: row }], { fetchImpl: async (url, options) => {
      assert.equal(url.origin, snapshot.store_origin);
      assert.equal(url.searchParams.get("country"), "GB");
      assert.equal(url.searchParams.get("_ss_no_cache"), catalogue.captured_at);
      assert.equal(options.redirect, "error");
      calls.push(url.pathname);
      return new Response(encode(url.pathname === "/cart.js" ? { currency } : product),
        { headers: { "content-type": contentType } });
    } });
    return { calls, quotes };
  }
  const first = await capture();
  assert.deepEqual(first.calls, ["/cart.js", "/products/sample.js"]);
  assert.deepEqual(await capture({ contentType: "text/javascript; charset=utf-8" }), first);
  assert.deepEqual(await capture({
    contentType: "text/javascript; charset=utf-8",
    encode: value => `ShopifyCallback(${JSON.stringify(value)})`,
  }), { calls: ["/cart.js"], quotes: [] });
  assert.deepEqual(await capture({
    contentType: "text/javascript; charset=utf-8",
    encode: value => value.currency ? JSON.stringify(value) : `ShopifyCallback(${JSON.stringify(value)})`,
  }), { calls: ["/cart.js", "/products/sample.js"], quotes: [] });
  const [quote] = first.quotes;
  assert.equal(quote.currency, "GBP");
  assert.equal(quote.regular_price, "30.00");
  assert.equal(quote.sale_price, "15.00");
  assert.match(quote.identity_sha256, /^[0-9a-f]{64}$/);
  assert.equal(qualifySeasonalPricePair({ ...target, source_identity_sha256: quote.identity_sha256 },
    quote, (await capture()).quotes[0]).kind, "discount");
  assert.deepEqual(await capture({ currency: "USD" }), { calls: ["/cart.js"], quotes: [] });
  for (const variation of [{ id: 21 }, { sku: "other" }, { available: false }, { compare_at_price: 3100 },
    { price: 1600 }, { requires_selling_plan: true }]) {
    assert.deepEqual((await capture({ product: { ...listing, variants: [{ ...listing.variants[0], ...variation }] } })).quotes, []);
  }
  for (const row of [{ ...source, shipping_cost: "0.00" }, { ...source, catalogue_policy_code: "EXCLUDED" }]) {
    assert.deepEqual(await capture({ row }), { calls: [], quotes: [] });
  }
  assert.deepEqual(await capture({ catalogue: { ...snapshot, source_diagnostic: { pagination_completed: false } } }),
    { calls: [], quotes: [] });
  const regularCatalogue = structuredClone(snapshot);
  regularCatalogue.products[0].variants[0].price = "30.00";
  regularCatalogue.products[0].variants[0].compare_at_price = null;
  const regularListing = { ...listing, variants: [{ ...listing.variants[0], price: 3000, compare_at_price: null }] };
  const [regular] = (await capture({ catalogue: regularCatalogue, product: regularListing, row: { ...source, price: "30.00" } })).quotes;
  assert.equal(regular.sale_price, null);
  assert.equal(regular.identity_sha256, quote.identity_sha256);
  assert.equal(qualifySeasonalPricePair({ ...target, price: "15.00", source_identity_sha256: regular.identity_sha256 },
    regular, regular).kind, "return-to-regular");
});

test("Shopify seasonal capture stops on HTTP 429 and discards that capture", async () => {
  const products = ["sample", "other"].map((handle, index) => ({
    id: 10 + index, handle,
    variants: [{ id: 20 + index, sku: handle, title: handle, available: true, price: "15.00", compare_at_price: "30.00" }],
  }));
  const snapshot = {
    store_origin: "https://example.myshopify.com", market_country: "GB", captured_at: "2026-12-14T20:00:00Z",
    source_diagnostic: { pagination_completed: true }, products,
  };
  const targets = products.map(({ id, handle, variants: [variant] }, index) => {
    const target = {
      offer_id: String(300 + index), external_product_id: String(id), external_variant_id: String(variant.id),
      external_sku: handle, price: "30.00", shipping_cost: "3.99", in_stock: true,
    };
    return { target, source: { ...target, price: "15.00" } };
  });
  const productPaths = products.map(product => `/products/${product.handle}.js`);
  for (const limitedPath of productPaths) {
    const calls = [];
    const quotes = await readShopifySeasonalQuotes(snapshot, targets, {
      fetchImpl: async url => {
        calls.push(url.pathname);
        if (url.pathname === "/cart.js") return Response.json({ currency: "GBP" });
        if (url.pathname === limitedPath) {
          return new Response("{}", { status: 429, headers: { "content-type": "application/json", "retry-after": "60" } });
        }
        const product = products[productPaths.indexOf(url.pathname)];
        return Response.json({ ...product, variants: product.variants.map(variant => ({ ...variant, price: 1500, compare_at_price: 3000 })) });
      },
    });
    assert.deepEqual(quotes, [], limitedPath);
    assert.deepEqual(calls, ["/cart.js", ...productPaths.slice(0, productPaths.indexOf(limitedPath) + 1)]);
  }
});

test("can require an empty page for retailers that return short intermediate pages", async () => {
  const payloads = [
    [{ id: 1, variants: [{ id: 11 }] }],
    [{ id: 2, variants: [{ id: 22 }] }, { id: 3, variants: [{ id: 33 }] }],
    [],
  ];
  const pages = [];
  const fetchImpl = async (url) => {
    const page = Number(url.searchParams.get("page"));
    pages.push(page);
    return response({ products: payloads[page - 1] });
  };
  const result = await readShopifySnapshot({
    storeUrl: "https://example.myshopify.com",
    fetchImpl,
    pageLimit: 2,
    paginationCompletion: "empty-page",
    capturedAt: "2026-08-03T12:00:00.000Z",
  });
  assert.deepEqual(pages, [1, 2, 3]);
  assert.equal(result.products.length, 3);
  assert.deepEqual(result.pages.map((page) => page.count), [1, 2, 0]);
  assert.equal(result.source_diagnostic.pagination_completed, true);
  assert.equal(result.source_diagnostic.pagination_completion, "empty-page");
});

test("rejects an unknown pagination completion mode", async () => {
  await assert.rejects(
    readShopifySnapshot({ storeUrl: "https://x.test", paginationCompletion: "guess", fetchImpl: async () => response({ products: [] }) }),
    /pagination completion/,
  );
});

test("rejects non-200, HTML, malformed or truncated JSON and pagination overflow with source codes", async () => {
  await assert.rejects(readShopifySnapshot({ storeUrl: "http://bad.test", fetchImpl() {} }), /HTTPS/);
  await assert.rejects(readShopifySnapshot({ storeUrl: "https://x.test", maximumAttempts: 1, fetchImpl: async () => response({}, { status: 503 }) }), (error) => error.code === "SOURCE_UNAVAILABLE" && /503/.test(error.message));
  await assert.rejects(readShopifySnapshot({ storeUrl: "https://x.test", fetchImpl: async () => response("<html>challenge</html>", { contentType: "text/html" }) }), (error) => error.code === "SOURCE_INVALID_RESPONSE" && /non-JSON/.test(error.message));
  await assert.rejects(readShopifySnapshot({ storeUrl: "https://x.test", fetchImpl: async () => response('{"products":[', { contentType: "application/json" }) }), (error) => error.code === "SOURCE_INVALID_RESPONSE" && /truncated/.test(error.message));
  await assert.rejects(readShopifySnapshot({ storeUrl: "https://x.test", fetchImpl: async () => response({ nope: [] }) }), (error) => error.code === "SOURCE_INVALID_RESPONSE" && /Malformed/.test(error.message));
  await assert.rejects(readShopifySnapshot({ storeUrl: "https://x.test", maximumPageBytes: 2, fetchImpl: async () => response({ products: [] }) }), /byte limit/);
  await assert.rejects(readShopifySnapshot({ storeUrl: "https://x.test", pageLimit: 2, fetchImpl: async () => response({ products: [{ id: 1, variants: [{ id: 1 }] }, { id: 2, variants: [{ id: 2 }] }] }), maximumPages: 1 }), (error) => error.code === "SOURCE_INCOMPLETE" && /maximum/.test(error.message));
});

test("bounded retry recovers from one transient source failure and records it", async () => {
  let calls = 0;
  const result = await readShopifySnapshot({
    storeUrl: "https://x.test",
    retryBaseDelayMs: 0,
    sleepImpl: async () => {},
    fetchImpl: async () => ++calls === 1 ? response({}, { status: 503 }) : response({ products: [{ id: 1, variants: [{ id: 2 }] }] }),
  });
  assert.equal(calls, 2);
  assert.equal(result.products.length, 1);
  assert.equal(result.source_diagnostic.retry_count, 1);
  assert.deepEqual(result.source_diagnostic.pages.map((page) => page.result), ["HTTP_ERROR", "PASS"]);
});

test("Shopify and the shared transport honor Retry-After within the existing retry window", async () => {
  const url = "https://x.test/products.json";
  for (const read of [
    options => readShopifySnapshot({ storeUrl: "https://x.test", ...options }),
    options => boundedSourceFetch(url, {}, options),
  ]) {
    const calls = [];
    const result = await read({
      timeoutMs: 20_000,
      fetchImpl: async () => {
        calls.push("request");
        return calls.length === 1
          ? new Response("{}", { status: 429, headers: { "retry-after": "2" } })
          : new Response('{"products":[]}', { headers: { "content-type": "application/json" } });
      },
      sleepImpl: async ms => calls.push(ms),
    });
    assert.deepEqual(calls, ["request", 2_000, "request"]);
    assert.equal(result.retry_count ?? result.source_diagnostic.retry_count, 1);
  }
  const now = Date.parse("2026-12-15T07:25:30.000Z");
  const deadlines = [
    "Tue, 15 Dec 2026 07:25:35 GMT",
    "Tuesday, 15-Dec-26 07:25:35 GMT",
    "Tue Dec 15 07:25:35 2026",
  ];
  for (const deadline of deadlines) {
    assert.equal(retryDelayForResponse(new Response(null, { status: 503, headers: { "retry-after": deadline } }), 250, 20_000, now), 5_000);
  }
  assert.equal(retryDelayForResponse(new Response(null, { status: 503 }), 250, 20_000, now), 250);
});

test("an unavailable, invalid or over-budget Shopify retry window ends the request at HTTP 429", async () => {
  for (const header of [undefined, "-1", "invalid", "60"]) {
    const headers = header === undefined ? {} : { "retry-after": header };
    let calls = 0;
    const options = {
      timeoutMs: 20_000, maximumAttempts: 3,
      fetchImpl: async () => { calls += 1; return new Response(null, { status: 429, headers }); },
      sleepImpl: async () => assert.fail("cannot retry before the source permits it"),
    };
    await assert.rejects(
      readShopifySnapshot({ storeUrl: "https://x.test", ...options }),
      error => error.code === "SOURCE_UNAVAILABLE" && error.diagnostic.final_http_status === 429 && error.diagnostic.retry_count === 0,
    );
    assert.equal(calls, 1);
    const result = await boundedSourceFetch("https://x.test/products.json", {}, options);
    assert.equal(result.response.status, 429);
    assert.equal(result.retry_count, 0);
    assert.equal(calls, 2);
  }
});
