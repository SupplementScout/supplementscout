const assert = require("node:assert/strict");
const test = require("node:test");
const { readWooCommerceStoreCatalogue, readWooCommerceStoreProduct } = require("./woocommerce-store-api-reader");

function response(body, headers = {}, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "x-wp-total": "2", "x-wp-totalpages": "1", ...headers },
  });
}

const simple = { id: 10, name: "Simple", slug: "simple", type: "simple", permalink: "https://gymhigh.co.uk/product/simple/", sku: "", prices: { currency_code: "GBP", currency_minor_unit: 2 }, categories: [], variations: [] };
const variable = { id: 20, name: "Variable", slug: "variable", type: "variable", permalink: "https://gymhigh.co.uk/product/variable/", sku: "", prices: { currency_code: "GBP", currency_minor_unit: 2 }, categories: [{ name: "Protein &amp; Powder" }], variations: [{ id: 21, attributes: [{ name: "Flavour", value: "berry" }] }] };

test("reads a complete bounded WooCommerce Store API catalogue", async () => {
  const result = await readWooCommerceStoreCatalogue({ storeUrl: "https://gymhigh.co.uk", fetchImpl: async () => response([simple, variable]) });
  assert.equal(result.declared_total, 2);
  assert.equal(result.products[1].variations[0].external_variant_id, "21");
  assert.deepEqual(result.products[1].categories, ["Protein & Powder"]);
  assert.deepEqual(result.source_retry, { request_count: 1, retry_count: 0, maximum_attempts_used: 1 });
});

test("reads one exact Store API product and rejects currency or product identity drift", async () => {
  const storeUrl = "https://gymhigh.co.uk";
  const product = await readWooCommerceStoreProduct({ storeUrl, productId: 20, fetchImpl: async (url, options) => {
    assert.equal(url.href, storeUrl + "/wp-json/wc/store/v1/products/20");
    assert.equal(options.redirect, "error");
    return response(variable);
  } });
  assert.equal(product.external_product_id, "20");
  for (const [item, message] of [[simple, /different product/],
    [{ ...variable, prices: { currency_code: "USD", currency_minor_unit: 2 } }, /GBP/]]) {
    await assert.rejects(readWooCommerceStoreProduct({ storeUrl, productId: 20, fetchImpl: async () => response(item) }), message);
  }
});

test("reads one bounded set of exact WooCommerce availability observations", async () => {
  const product = { ...variable, variations: [{ id: 21 }, { id: 22 }, { id: 23 }] };
  const row = { id: 21, parent: 20, type: "variation", permalink: variable.permalink + "?attribute_flavour=vanilla",
    prices: { ...variable.prices, price: "3799", regular_price: "4799", sale_price: "3799" },
    on_sale: true, is_in_stock: true, is_purchasable: true };
  const urls = [];
  const read = (rows, headers = {}) => readWooCommerceStoreProduct({
    storeUrl: "https://gymhigh.co.uk", productId: 20, availabilityVariantIds: [21, 22, 23, 99],
    fetchImpl: async (url, options) => {
      urls.push(url.href);
      assert.equal(options.headers["cache-control"], "no-cache");
      return url.pathname.endsWith("/20") ? response(product)
        : response(rows, { "x-wp-total": String(rows.length), ...headers });
    },
  });
  const unavailable = { ...row, id: 22, is_in_stock: false, prices: { ...row.prices, sale_price: "3699" } };
  const corruptCurrency = { ...row, id: 23, prices: { ...row.prices, currency_code: "USD" } };
  const result = await read([row, unavailable, corruptCurrency]);
  assert.deepEqual(result.availability, {
    21: { price_pence: 3799, in_stock: true, purchasable: true, native_price_terms: { regular_pence: 4799, sale_pence: 3799 } },
    22: { price_pence: 3799, in_stock: false, purchasable: true },
  });
  assert.equal(urls.length, 2);
  assert.equal(urls[1], "https://gymhigh.co.uk/wp-json/wc/store/v1/products?type=variation&parent=20&include=21%2C22%2C23&per_page=3");
  const partial = await read([unavailable]);
  assert.deepEqual(Object.keys(partial.availability), ["22"]);
  assert.deepEqual((await read([row, row])).availability, {});
  assert.deepEqual((await read([row, { ...unavailable, parent: 30 }])).availability, {});
  assert.deepEqual((await read([row], { "x-wp-totalpages": "2" })).availability, {});
});

test("a simple product's Store API response supplies stock without an additional request", async () => {
  let requests = 0;
  const result = await readWooCommerceStoreProduct({
    storeUrl: "https://gymhigh.co.uk", productId: 10, availabilityVariantIds: [10],
    fetchImpl: async () => {
      requests++;
      return response({ ...simple, prices: { ...simple.prices, price: "999", regular_price: "999", sale_price: "999" }, on_sale: false,
        is_in_stock: true, is_purchasable: false });
    },
  });
  assert.equal(requests, 1);
  assert.deepEqual(result.availability[10], {
    price_pence: 999, in_stock: true, purchasable: false, native_price_terms: { regular_pence: 999, sale_pence: null },
  });
});

test("incomplete or contradictory WooCommerce price terms retain only exact payable price and stock", async () => {
  const prices = { ...simple.prices, price: "999", regular_price: "1998", sale_price: "999" };
  for (const [onSale, fields] of [
    [undefined, {}],
    ["true", {}],
    [false, {}],
    [true, { sale_price: undefined }],
    [true, { regular_price: "999" }],
    [true, { regular_price: "9007199254740993" }],
    [true, { regular_price: 1998 }],
    [false, { regular_price: "999", sale_price: "799" }],
  ]) {
    const result = await readWooCommerceStoreProduct({
      storeUrl: "https://gymhigh.co.uk", productId: 10, availabilityVariantIds: [10],
      fetchImpl: async () => response({
        ...simple, prices: { ...prices, ...fields }, on_sale: onSale, is_in_stock: true, is_purchasable: true,
      }),
    });
    assert.deepEqual(result.availability[10], { price_pence: 999, in_stock: true, purchasable: true });
  }
});

test("Store API retries one transient response with bounded evidence", async () => {
  let calls = 0;
  const result = await readWooCommerceStoreCatalogue({
    storeUrl: "https://gymhigh.co.uk",
    maximumAttempts: 2,
    retryBaseDelayMs: 0,
    fetchImpl: async () => {
      calls += 1;
      return calls === 1 ? response({}, {}, 503) : response([simple, variable]);
    },
  });

  assert.equal(calls, 2);
  assert.deepEqual(result.source_retry, { request_count: 1, retry_count: 1, maximum_attempts_used: 2 });
});

test("cancels an oversized Store API page without buffering the rest", async () => {
  let chunks = 0;
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) {
      controller.enqueue(Buffer.from("abcd"));
      if (++chunks === 5) controller.close();
    },
    cancel() {
      cancelled = true;
    },
  }, { highWaterMark: 0 });
  await assert.rejects(readWooCommerceStoreCatalogue({
    storeUrl: "https://gymhigh.co.uk",
    maximumBytesPerPage: 6,
    fetchImpl: async () => new Response(body, {
      headers: { "content-type": "application/json", "x-wp-total": "2", "x-wp-totalpages": "1" },
    }),
  }), { code: "SOURCE_TOO_LARGE" });
  assert.equal(chunks, 2);
  assert.equal(cancelled, true);
});

test("keeps the Store API timeout active while reading the body", async () => {
  let transferred = false;
  await assert.rejects(readWooCommerceStoreCatalogue({
    storeUrl: "https://gymhigh.co.uk",
    timeoutMs: 20,
    maximumAttempts: 1,
    fetchImpl: async (_url, { signal }) => new Response(new ReadableStream({
      start(controller) {
        const timer = setTimeout(() => {
          transferred = true;
          controller.enqueue(Buffer.from(JSON.stringify([simple, variable])));
          controller.close();
        }, 120);
        signal.addEventListener("abort", () => {
          clearTimeout(timer);
          controller.error(signal.reason);
        }, { once: true });
      },
    }), { headers: { "content-type": "application/json", "x-wp-total": "2", "x-wp-totalpages": "1" } }),
  }), { name: "TimeoutError" });
  assert.equal(transferred, false);
});

test("fails closed on count, identity, currency and host drift", async () => {
  const cases = [
    { rows: [simple], headers: {}, reason: /count/ },
    { rows: [simple, { ...variable, permalink: "https://evil.example/product/variable/" }], headers: {}, reason: /origin/ },
    { rows: [simple, { ...variable, prices: { currency_code: "USD", currency_minor_unit: 2 } }], headers: {}, reason: /GBP/ },
    { rows: [simple, { ...variable, variations: [] }], headers: {}, reason: /no variations/ }
  ];
  for (const item of cases) await assert.rejects(() => readWooCommerceStoreCatalogue({ storeUrl: "https://gymhigh.co.uk", fetchImpl: async () => response(item.rows, item.headers) }), item.reason);
});
