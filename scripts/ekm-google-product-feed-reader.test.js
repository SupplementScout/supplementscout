const assert = require("node:assert/strict");
const test = require("node:test");
const {
  REQUIRED_COLUMNS,
  deriveUkShipping,
  normalizeWheyOkayUrl,
  parseFeedText,
  readEkmGoogleProductFeed,
} = require("./lib/ekm-google-product-feed-reader");

function feedText(rows = [{}]) {
  const values = rows.map((overrides, index) => {
    const variant = String(overrides.variant || index + 2);
    const parent = String(overrides.parent || 1);
    const base = Object.fromEntries(REQUIRED_COLUMNS.map((name) => [name, ""]));
    Object.assign(base, {
      id: `2ab763${variant}`,
      title: `Test ${variant}`,
      link: `https://wheyokay.com/test-${parent}-p.asp?_=&variantid=${variant}`,
      price: "10.00 GBP",
      condition: "new",
      shipping:
        "GB::FREE Delivery Over £60 Orders :0.00,GB::Royal Mail Standard:3.99",
      availability: "in stock",
      item_group_id: `2ab763${variant}`,
      identifier_exists: "no",
      ...overrides,
    });
    delete base.variant;
    delete base.parent;
    return REQUIRED_COLUMNS.map((name) => base[name]).join("\t");
  });
  return `${REQUIRED_COLUMNS.join("\t")}\n${values.join("\n")}\n`;
}
function response(body, { status = 200, headers = {} } = {}) {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain",
      "last-modified": "Fri, 24 Jul 2026 01:01:14 GMT",
      ...headers,
    },
  });
}

test("healthy EKM feed enforces the 48-column contract and exact identity", () => {
  const feed = parseFeedText(feedText(), {
    capturedAt: "2026-07-24T02:00:00.000Z",
    lastModified: "2026-07-24T01:01:14.000Z",
    sourceUrl: "https://wheyokay.com/feed.txt",
    rawSha256: "a".repeat(64),
  });
  assert.equal(feed.column_count, 48);
  assert.equal(feed.row_count, 1);
  assert.equal(feed.product_count, 1);
  assert.equal(feed.rows[0].source_key, "1:2");
  assert.equal(feed.rows[0].url, "https://wheyokay.com/test-1-p.asp");
  assert.equal(feed.rows[0].price, "10.00");
  assert.equal(feed.rows[0].in_stock, true);
  assert.equal(feed.rows[0].price_terms, undefined);
});

test("parent-only EKM rows use the identical parent and variant ID", () => {
  const text = feedText([
    {
      parent: "165",
      variant: "165",
      link: "https://wheyokay.com/test-165-p.asp",
    },
  ]);
  const feed = parseFeedText(text, {
    capturedAt: "2026-07-24T02:00:00.000Z",
    lastModified: "2026-07-24T01:01:14.000Z",
    sourceUrl: "https://wheyokay.com/feed.txt",
    rawSha256: "a".repeat(64),
  });
  assert.equal(feed.rows[0].source_key, "165:165");
});

test("EKM switches the sale price and derived delivery at its exact effective boundaries", () => {
  const text = feedText([{
    price: "65.00 GBP",
    sale_price: "45.00 GBP",
    sale_price_effective_date: "2026-07-24T03:00+0100/2026-07-25T04:30+01:00",
  }]);
  for (const [capturedAt, price, shipping, expires] of [
    ["2026-07-24T01:59:59.999Z", "65.00", "0.00", "2026-07-24T02:00:00Z"],
    ["2026-07-24T02:00:00Z", "45.00", "3.99", "2026-07-25T03:30:00Z"],
    ["2026-07-25T03:30:00Z", "65.00", "0.00", undefined],
  ]) {
    const { rows: [row] } = parseFeedText(text, { capturedAt });
    assert.equal(row.price, price);
    assert.equal(row.feed_shipping_cost, shipping);
    assert.equal(row.price_valid_until, expires);
    assert.deepEqual(row.price_terms, {
      regular_price: "65.00",
      sale_price: "45.00",
      starts_at: "2026-07-24T02:00:00Z",
      ends_at: "2026-07-25T03:30:00Z",
    });
  }
  const active = { capturedAt: "2026-07-24T02:00:00Z" };
  const original = parseFeedText(text, active);
  const changedRegular = parseFeedText(text.replace("65.00 GBP", "66.00 GBP"), active);
  assert.equal(original.rows[0].price, changedRegular.rows[0].price);
  assert.notEqual(original.semantic_fingerprint, changedRegular.semantic_fingerprint);
});

test("EKM uses UTC for date-only sale days and preserves undated sale pricing", () => {
  const days = feedText([{ sale_price: "8 GBP", sale_price_effective_date: "2026-12-14/2026-12-14" }]);
  const lastMinute = parseFeedText(days, { capturedAt: "2026-12-14T23:59:30Z" }).rows[0];
  assert.equal(lastMinute.price, "8.00");
  assert.equal(lastMinute.price_valid_until, "2026-12-15T00:00:00Z");
  assert.equal(parseFeedText(days, { capturedAt: "2026-12-15T00:00:00Z" }).rows[0].price, "10.00");
  const undated = parseFeedText(feedText([{ sale_price: "8 GBP" }]), { capturedAt: "2026-12-14T20:30:00Z" }).rows[0];
  assert.equal(undated.price, "8.00");
  assert.equal(undated.price_valid_until, undefined);
  assert.deepEqual(undated.price_terms, { regular_price: "10.00", sale_price: "8.00" });
});

test("EKM rejects ambiguous sale windows and invalid regular or sale prices", () => {
  const capturedAt = "2026-07-24T02:00:00Z";
  for (const row of [
    { sale_price: "8 GBP", sale_price_effective_date: "2026-02-30T12:00Z/2026-03-02T14:00Z" },
    { sale_price: "8 GBP", sale_price_effective_date: "2026-07-24T12:00Z/2026-07-24T10:00Z" },
    { sale_price_effective_date: "2026-07-24T10:00Z/2026-07-24T12:00Z" },
  ]) {
    assert.throws(() => parseFeedText(feedText([row]), { capturedAt }), { code: "EKM_MALFORMED_SALE_WINDOW" });
  }
  for (const row of [{ sale_price: "12 GBP" }, { price: "10 EUR", sale_price: "8 GBP" }]) {
    assert.throws(() => parseFeedText(feedText([row]), { capturedAt }), { code: "EKM_MALFORMED_PRICE" });
  }
});

test("malformed schema and duplicate identities fail closed", () => {
  const malformed = feedText().replace("is_bundle", "unexpected");
  assert.throws(
    () =>
      parseFeedText(malformed, {
        capturedAt: "2026-07-24T02:00:00Z",
        lastModified: "2026-07-24T01:01:14Z",
        sourceUrl: "https://wheyokay.com/feed.txt",
        rawSha256: "a",
      }),
    (error) => error.code === "EKM_SCHEMA_MISMATCH",
  );
  assert.throws(
    () =>
      parseFeedText(feedText([{ variant: 2 }, { variant: 2 }]), {
        capturedAt: "2026-07-24T02:00:00Z",
        lastModified: "2026-07-24T01:01:14Z",
        sourceUrl: "https://wheyokay.com/feed.txt",
        rawSha256: "a",
      }),
    (error) => error.code === "EKM_DUPLICATE_IDENTITY",
  );
});

test("URL normalization rejects host drift and variant drift", () => {
  assert.throws(
    () => normalizeWheyOkayUrl("https://example.com/test-1-p.asp?variantid=2", "2"),
    (error) => error.code === "EKM_URL_HOST_BLOCKED",
  );
  assert.throws(
    () =>
      normalizeWheyOkayUrl(
        "https://wheyokay.com/test-1-p.asp?variantid=3",
        "2",
      ),
    (error) => error.code === "EKM_VARIANT_ID_MISMATCH",
  );
});

test("shipping evidence derives the live threshold without mutating policy", () => {
  const routes =
    "GB::FREE Delivery Over £60 Orders :0.00,GB::Royal Mail Standard:3.99";
  assert.equal(deriveUkShipping(routes, "59.99"), "3.99");
  assert.equal(deriveUkShipping(routes, "60.00"), "0.00");
});

test("reader validates Last-Modified freshness and emits success diagnostics", async () => {
  const feed = await readEkmGoogleProductFeed({
    url: "https://wheyokay.com/feed.txt",
    capturedAt: "2026-07-24T02:00:00.000Z",
    fetchImpl: async () => response(feedText()),
    maximumAttempts: 1,
  });
  assert.equal(feed.diagnostic.result, "PASS");
  assert.equal(feed.diagnostic.http_status, 200);
  assert.equal(feed.diagnostic.row_count, 1);
  await assert.rejects(
    readEkmGoogleProductFeed({
      url: "https://wheyokay.com/feed.txt",
      capturedAt: "2026-07-26T02:00:00.000Z",
      fetchImpl: async () => response(feedText()),
      maximumAttempts: 1,
    }),
    (error) =>
      error.code === "EKM_FEED_STALE" &&
      error.diagnostic.result === "FAIL",
  );
});

test("reader retries transient failures and validates same-host redirects", async () => {
  let calls = 0;
  const feed = await readEkmGoogleProductFeed({
    url: "https://wheyokay.com/feed.txt",
    capturedAt: "2026-07-24T02:00:00.000Z",
    retryBaseDelayMs: 1,
    fetchImpl: async (url) => {
      calls += 1;
      if (calls === 1) return response("", { status: 503 });
      if (String(url).endsWith("/feed.txt")) {
        return response("", {
          status: 302,
          headers: { location: "/fresh-feed.txt" },
        });
      }
      return response(feedText());
    },
  });
  assert.equal(feed.diagnostic.retries, 1);
  assert.equal(feed.diagnostic.redirects.length, 1);
  assert.equal(calls, 3);
});

test("EKM retries only a rate-limit window that fits the source timeout", async () => {
  let calls = 0;
  const waits = [];
  const options = {
    url: "https://wheyokay.com/feed.txt",
    capturedAt: "2026-07-24T02:00:00.000Z",
    sleepImpl: async milliseconds => { waits.push(milliseconds); },
  };
  const feed = await readEkmGoogleProductFeed({
    ...options,
    fetchImpl: async () => ++calls === 1
      ? response("", { status: 429, headers: { "retry-after": "2" } })
      : response(feedText()),
  });
  assert.equal(feed.diagnostic.retries, 1);
  assert.deepEqual(waits, [2000]);

  for (const headers of [{}, { "retry-after": "120" }]) {
    calls = 0;
    await assert.rejects(readEkmGoogleProductFeed({
      ...options,
      fetchImpl: async () => { calls += 1; return response("", { status: 429, headers }); },
    }), error => error.code === "EKM_SOURCE_UNAVAILABLE"
      && error.diagnostic.http_status === 429 && error.diagnostic.retries === 0);
    assert.equal(calls, 1);
  }
  assert.deepEqual(waits, [2000]);
});

test("EKM reader keeps its request deadline active until the body has arrived", async () => {
  let observedAbort = false;
  await assert.rejects(readEkmGoogleProductFeed({
    url: "https://wheyokay.com/feed.txt",
    capturedAt: "2026-07-24T02:00:00.000Z",
    maximumAttempts: 1,
    timeoutMs: 30,
    fetchImpl: async (_url, { signal }) => response(new ReadableStream({
      start(controller) {
        const watchdog = setTimeout(() => controller.error(new Error("Stream did not time out")), 300);
        signal.addEventListener("abort", () => {
          clearTimeout(watchdog);
          observedAbort = true;
          controller.error(signal.reason);
        }, { once: true });
      },
    })),
  }), error => error.code === "EKM_SOURCE_UNAVAILABLE" && error.diagnostic.attempts === 1);
  assert.equal(observedAbort, true);
});

test("EKM reader cancels an oversized feed from its declared length", async () => {
  let cancelled = false;
  const body = new ReadableStream({ cancel() { cancelled = true; } });
  await assert.rejects(readEkmGoogleProductFeed({
    url: "https://wheyokay.com/feed.txt",
    capturedAt: "2026-07-24T02:00:00.000Z",
    maximumBytes: 4,
    fetchImpl: async () => response(body, { headers: { "content-length": "8" } }),
  }), error => error.code === "EKM_FEED_SIZE_INVALID" && error.diagnostic.attempts === 1);
  assert.equal(cancelled, true);
});
