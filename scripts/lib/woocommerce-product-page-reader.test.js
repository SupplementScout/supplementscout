const assert = require("node:assert/strict");
const test = require("node:test");
const {
  WooCommerceSourceError,
  isPermanentSourceError,
  extractProductOffer,
  extractProductName,
  extractVariationPayload,
  parseWooCommerceProductPage,
  readWooCommerceProductPage,
  sourceFailureDisposition,
} = require("./woocommerce-product-page-reader");

test("reader supplies HTTP document provenance only after consuming a complete successful body", async () => {
  const html = "<html><body>Complete document</body></html>";
  let calls = 0;
  const parsed = await readWooCommerceProductPage({ storeUrl: "https://shop.example.test", productId: "21",
    maximumAttempts: 1, fetchImpl: async () => ({ status: 200, url: "https://shop.example.test/product/example/",
      headers: { get: () => "text/html; charset=utf-8" }, text: async () => html }),
    parseProductPage: (body, options) => { calls += 1; assert.equal(body, html); return options; },
  });
  assert.deepEqual(parsed.sourceDocument, {
    request_url: "https://shop.example.test/?p=21", response_url: parsed.canonicalUrl,
    http_status: 200, content_type: "text/html; charset=utf-8", body_complete: true,
    html_sha256: require("node:crypto").createHash("sha256").update(html).digest("hex"), html_bytes: Buffer.byteLength(html),
  });
  await assert.rejects(readWooCommerceProductPage({ storeUrl: "https://shop.example.test", productId: "21",
    maximumAttempts: 1, fetchImpl: async () => ({ status: 200, url: "https://shop.example.test/product/example/",
      headers: { get: () => "text/html" }, text: async () => { throw Object.assign(new Error("truncated body"), { code: "ECONNRESET" }); } }),
    parseProductPage: () => { calls += 1; },
  }), (error) => error.code === "SOURCE_UNAVAILABLE" && sourceFailureDisposition(error, "21").scope === "RETAILER");
  assert.equal(calls, 1);
});

test("only an exact terminal product 404 is product-scoped", () => {
  const sourceError = (status, overrides = {}) => new WooCommerceSourceError(
    "SOURCE_HTTP_ERROR",
    `HTTP ${status}`,
    {
      product_id: "4110",
      http_status: status,
      timeout: false,
      network_code: null,
      ...overrides,
    }
  );
  assert.deepEqual(sourceFailureDisposition(sourceError(404), "4110"), {
    scope: "PRODUCT",
    reason: "SOURCE_PRODUCT_NOT_FOUND",
  });
  for (const error of [
    sourceError(403),
    sourceError(429),
    sourceError(503),
    sourceError(404, { product_id: "9999" }),
    sourceError(404, { timeout: true }),
    sourceError(404, { network_code: "ECONNRESET" }),
    new Error("uncontrolled"),
  ]) {
    assert.deepEqual(sourceFailureDisposition(error, "4110"), {
      scope: "RETAILER",
      reason: "SOURCE_READ_FAILED",
    });
  }
});

test("extracts the current product heading for identity-drift checks", () => {
  assert.equal(
    extractProductName('<h1 class="product_title entry-title">Melatonin 4mg &amp; Zinc</h1>'),
    "Melatonin 4mg & Zinc"
  );
});

const productJsonLd = (offer = {}) => `<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "Product",
  name: "Example Product",
  sku: "ABC",
  offers: {
    "@type": "Offer",
    price: "19.99",
    priceCurrency: "GBP",
    availability: "https://schema.org/InStock",
    url: "https://shop.example.test/product/example/",
    ...offer,
  },
})}</script>`;

test("parses a simple product offer from JSON-LD", () => {
  assert.deepEqual(extractProductOffer(productJsonLd(), {
    canonicalUrl: "https://shop.example.test/product/example/",
  }), {
    name: "Example Product",
    sku: "ABC",
    price: "19.99",
    in_stock: true,
    url: "https://shop.example.test/product/example/",
  });
});

test("treats Schema.org limited availability as in stock and preserves other availability states", () => {
  const cases = [
    ["https://schema.org/LimitedAvailability", true],
    ["http://schema.org/LimitedAvailability", true],
    ["https://schema.org/OutOfStock", false],
    ["https://schema.org/BackOrder", false],
    ["https://schema.org/PreOrder", false],
    ["https://shop.example.test/LimitedAvailability", false],
  ];
  for (const [availability, expected] of cases) {
    const product = parseWooCommerceProductPage(productJsonLd({ availability }), {
      productId: "10",
      canonicalUrl: "https://shop.example.test/product/example/",
    });
    assert.equal(product.product_offer.in_stock, expected, availability);
    assert.equal(product.product_offer.price, "19.99", availability);
  }
});

test("parses HTML-encoded WooCommerce variation payloads", () => {
  const payload = JSON.stringify([{
    variation_id: 21,
    attributes: { attribute_flavour: "Cherry" },
    display_price: 18.5,
    display_regular_price: 20,
    is_in_stock: true,
    is_purchasable: true,
    variation_is_active: true,
    sku: "",
    image: { full_src: "https://shop.example.test/cherry.jpg" },
  }]).replaceAll('"', "&quot;");
  const html = `<form data-product_id="20" data-product_variations="${payload}">`;
  assert.deepEqual(extractVariationPayload(html), [{
    external_variant_id: "21",
    attributes: { attribute_flavour: "Cherry" },
    price: "18.50",
    regular_price: "20.00",
    in_stock: true,
    purchasable: true,
    active: true,
    sku: null,
    image_url: "https://shop.example.test/cherry.jpg",
  }]);
});

test("binds parsed page state to the expected product identity", () => {
  const html = `<body class="single-product postid-10"><form data-product_id="99">${productJsonLd()}</form></body>`;
  const parsed = parseWooCommerceProductPage(html, {
    productId: "10",
    canonicalUrl: "https://shop.example.test/product/example/",
    capturedAt: "2026-07-27T12:00:00.000Z",
  });
  assert.equal(parsed.external_product_id, "10");
  assert.equal(parsed.product_offer.price, "19.99");
  assert.throws(
    () => parseWooCommerceProductPage(html, { productId: "11" }),
    /Expected product 11, received 10/
  );
});

test("live reader enforces same-host product redirects and bounded HTML", async () => {
  const html = `<form data-product_id="10">${productJsonLd()}</form>`;
  const response = (url = "https://shop.example.test/product/example/") => ({
    status: 200,
    url,
    headers: { get: (name) => name === "content-type" ? "text/html; charset=UTF-8" : null },
    body: null,
    text: async () => html,
  });
  const parsed = await readWooCommerceProductPage({
    storeUrl: "https://shop.example.test",
    productId: "10",
    fetchImpl: async () => response(),
    maximumAttempts: 1,
  });
  assert.equal(parsed.canonical_url, "https://shop.example.test/product/example/");
  await assert.rejects(
    readWooCommerceProductPage({
      storeUrl: "https://shop.example.test",
      productId: "10",
      fetchImpl: async () => response("https://evil.example/product/example/"),
      maximumAttempts: 1,
    }),
    /redirected outside/
  );
});

test("custom page parsers run only after the shared response and identity-origin guards", async () => {
  let calls = 0;
  const parseProductPage = () => { calls += 1; return {}; };
  const attempt = (overrides) => readWooCommerceProductPage({
    storeUrl: "https://shop.example.test", productId: "10", maximumAttempts: 1, parseProductPage,
    fetchImpl: async () => ({ status: 200, url: "https://shop.example.test/product/example/",
      headers: { get: (name) => name === "content-type" ? "text/html" : null }, text: async () => "<body></body>",
      ...overrides }),
  });
  for (const response of [
    { status: 403 }, { status: 429 }, { url: "https://evil.example/product/example/" },
    { url: "https://shop.example.test/cart/" }, { text: async () => "x".repeat(2_000_001) },
    { headers: { get: () => "application/json" } },
  ]) await assert.rejects(attempt(response), { name: "WooCommerceSourceError" });
  assert.equal(calls, 0);
  await attempt({});
  assert.equal(calls, 1);
});

function networkFailure(name, code, secret = "hidden-input-must-not-leak") {
  const underlying = new Error(secret);
  underlying.name = name;
  underlying.code = code;
  return name === "TypeError"
    ? new TypeError("fetch failed", { cause: underlying })
    : underlying;
}

test("permanent source contract failures stop at the first read and retain actual diagnostics", async () => {
  for (const code of ["SOURCE_SCHEMA_MISMATCH", "SOURCE_IDENTITY_DRIFT", "DUPLICATE_SOURCE_IDENTITY",
    "SOURCE_REDIRECT_ERROR", "SOURCE_CONTENT_TYPE", "SOURCE_TOO_LARGE", "SOURCE_CONFIGURATION"]) {
    let reads = 0, sleeps = 0;
    const failure = new WooCommerceSourceError(code, "controlled contract failure");
    assert.equal(isPermanentSourceError(failure), true);
    await assert.rejects(readWooCommerceProductPage({ storeUrl: "https://shop.example.test", productId: "10",
      maximumAttempts: 5, fetchImpl: async () => { reads += 1; return { status: 200,
        url: "https://shop.example.test/product/example/", headers: { get: () => "text/html" },
        text: async () => "<html></html>" }; },
      parseProductPage: () => { throw failure; }, sleepImpl: async () => { sleeps += 1; },
    }), (error) => error.code === code && error.detail.last_attempt === 1 && error.cause === failure);
    assert.equal(reads, 1);
    assert.equal(sleeps, 0);
  }
  assert.equal(isPermanentSourceError(Object.assign(new Error("untrusted"), { code: "SOURCE_SCHEMA_MISMATCH" })), false);
  assert.equal(isPermanentSourceError(new WooCommerceSourceError("SOURCE_UNAVAILABLE", "unknown transport")), false);
});

test("transient source read can recover before the existing limit without changing parser guards", async () => {
  let calls = 0;
  const parsed = await readWooCommerceProductPage({ storeUrl: "https://shop.example.test", productId: "10",
    maximumAttempts: 3, sleepImpl: async () => {}, fetchImpl: async () => {
      if (++calls < 3) throw networkFailure("Error", "ECONNRESET");
      return { status: 200, url: "https://shop.example.test/product/example/", headers: { get: () => "text/html" },
        text: async () => `<form data-product_id="10">${productJsonLd()}</form>` };
    },
  });
  assert.equal(calls, 3);
  assert.equal(parsed.external_product_id, "10");
});

test("a permanent parser failure after a transient read stops with the actual second attempt", async () => {
  let calls = 0, sleeps = 0;
  await assert.rejects(readWooCommerceProductPage({ storeUrl: "https://shop.example.test", productId: "10",
    maximumAttempts: 5, sleepImpl: async () => { sleeps += 1; }, fetchImpl: async () => {
      if (++calls === 1) throw networkFailure("Error", "ECONNRESET");
      return { status: 200, url: "https://shop.example.test/product/example/", headers: { get: () => "text/html" },
        text: async () => "<form data-product_id=\"10\"></form>" };
    },
  }), (error) => error.code === "SOURCE_SCHEMA_MISMATCH" && error.detail.last_attempt === 2
    && error.detail.network_code === null && error.detail.timeout === false);
  assert.equal(calls, 2);
  assert.equal(sleeps, 1);
});

for (const scenario of [
  { label: "timeout", name: "AbortError", code: "ABORT_ERR", timeout: true },
  { label: "DNS", name: "TypeError", code: "ENOTFOUND", timeout: false },
  { label: "TLS", name: "TypeError", code: "CERT_HAS_EXPIRED", timeout: false },
  { label: "connection reset", name: "Error", code: "ECONNRESET", timeout: false },
]) {
  test(`live reader reports safe ${scenario.label} diagnostics after the last retry`, async () => {
    const failures = [
      networkFailure(scenario.name, scenario.code, "first-secret"),
      networkFailure(scenario.name, scenario.code, "last-secret"),
    ];
    let calls = 0;
    await assert.rejects(
      readWooCommerceProductPage({
        storeUrl: "https://shop.example.test",
        productId: "4110",
        fetchImpl: async () => {
          const failure = failures[calls];
          calls += 1;
          throw failure;
        },
        maximumAttempts: 2,
        sleepImpl: async () => {},
      }),
      (error) => {
        assert.equal(error.code, "SOURCE_UNAVAILABLE");
        assert.equal(error.cause, failures[1]);
        assert.equal(error.detail.error_type, scenario.name);
        assert.equal(error.detail.network_code, scenario.code);
        assert.equal(error.detail.timeout, scenario.timeout);
        assert.equal(error.detail.last_attempt, 2);
        assert.equal(error.detail.product_id, "4110");
        assert.equal(error.detail.request_url, "https://shop.example.test/?p=4110");
        assert.equal(error.detail.http_status, null);
        assert.doesNotMatch(error.message, /first-secret|last-secret/);
        return true;
      }
    );
    assert.equal(calls, 2);
  });
}

test("live WooCommerce reader honors a short Retry-After and defers an unusable HTTP 429 window", async () => {
  for (const retryAfter of [null, "60", "2"]) {
    const calls = [];
    const offer = readWooCommerceProductPage({
      storeUrl: "https://shop.example.test", productId: "10", timeoutMs: 20_000, maximumAttempts: 2,
      respectRetryAfter: true,
      sleepImpl: async ms => calls.push(ms),
      fetchImpl: async () => {
        calls.push("request");
        if (calls.length === 1) {
          return new Response(null, { status: 429, headers: retryAfter ? { "retry-after": retryAfter } : {} });
        }
        return { status: 200, url: "https://shop.example.test/product/example/",
          headers: { get: () => "text/html" }, text: async () => `<form data-product_id="10">${productJsonLd()}</form>` };
      },
    });
    if (retryAfter === "2") {
      assert.equal((await offer).external_product_id, "10");
      assert.deepEqual(calls, ["request", 2_000, "request"]);
    } else {
      await assert.rejects(offer, error => error.code === "SOURCE_HTTP_ERROR"
        && error.detail.http_status === 429 && error.detail.last_attempt === 1);
      assert.deepEqual(calls, ["request"]);
    }
  }
});

for (const status of [404, 429, 500, 502, 503, 504]) {
  test(`live reader preserves HTTP ${status} after bounded retries`, async () => {
    let calls = 0;
    await assert.rejects(
      readWooCommerceProductPage({
        storeUrl: "https://shop.example.test",
        productId: "4110",
        fetchImpl: async () => {
          calls += 1;
          return {
            status,
            url: "https://shop.example.test/?p=4110",
            headers: { get: () => null },
          };
        },
        maximumAttempts: 2,
        sleepImpl: async () => {},
      }),
      (error) => {
        assert.equal(error.code, "SOURCE_HTTP_ERROR");
        assert.equal(error.cause.code, "SOURCE_HTTP_ERROR");
        assert.equal(error.detail.error_type, "WooCommerceSourceError");
        assert.equal(error.detail.network_code, null);
        assert.equal(error.detail.timeout, false);
        assert.equal(error.detail.last_attempt, 2);
        assert.equal(error.detail.product_id, "4110");
        assert.equal(error.detail.http_status, status);
        assert.match(error.message, new RegExp(`http_status=${status}`));
        return true;
      }
    );
    assert.equal(calls, 2);
  });
}

test("fails closed on duplicate variation IDs and malformed offer currency", () => {
  const row = {
    variation_id: 21,
    attributes: {},
    display_price: 10,
    display_regular_price: 10,
    is_in_stock: true,
    is_purchasable: true,
    variation_is_active: true,
  };
  const payload = JSON.stringify([row, row]).replaceAll('"', "&quot;");
  assert.throws(() => extractVariationPayload(`<form data-product_variations="${payload}">`), /Duplicate live variation ID/);
  assert.throws(() => extractProductOffer(productJsonLd({ priceCurrency: "USD" })), /invalid GBP offer/);
});
