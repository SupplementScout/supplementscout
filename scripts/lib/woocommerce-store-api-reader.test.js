const assert = require("node:assert/strict");
const test = require("node:test");
const { readWooCommerceStoreCatalogue, readWooCommerceStoreProduct } = require("./woocommerce-store-api-reader");

function response(body, headers = {}, status = 200) {
  return { status, headers: { get: (name) => ({ "content-type": "application/json", "x-wp-total": "2", "x-wp-totalpages": "1", ...headers })[name.toLowerCase()] || null }, text: async () => JSON.stringify(body) };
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

test("blocks an oversized Store API page", async () => {
  await assert.rejects(() => readWooCommerceStoreCatalogue({ storeUrl: "https://gymhigh.co.uk", maximumBytesPerPage: 10, fetchImpl: async () => response([simple, variable]) }), /byte limit/);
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
