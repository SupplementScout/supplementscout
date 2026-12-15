const crypto = require("node:crypto");
const { canonicalJson } = require("./canonical-json");
const { REQUIRED_COLUMNS, projectCsvRows } = require("./csv-product-feed-projector");
const { readBoundedFeedBody } = require("./bounded-feed-body");

function invariant(value, message) { if (!value) throw new Error(message); }
function digest(value) { return crypto.createHash("sha256").update(typeof value === "string" || Buffer.isBuffer(value) ? value : canonicalJson(value)).digest("hex"); }
function safeFeedUrl(feedUrl, storeUrl) {
  const feed = new URL(feedUrl), store = new URL(storeUrl);
  invariant(feed.protocol === "https:" && feed.origin === store.origin && !feed.username && !feed.password && !feed.hash, "CSV feed endpoint must use the retailer HTTPS origin");
  return feed;
}

async function readCsvProductFeed({ feedUrl, storeUrl, capturedAt = new Date().toISOString(), fetchImpl = globalThis.fetch, timeoutMs = 30_000, maximumBytes = 5_000_000, maximumAttempts = 3, retryBaseDelayMs = 500, sleepImpl = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  const endpoint = safeFeedUrl(feedUrl, storeUrl);
  invariant(Number.isSafeInteger(maximumAttempts) && maximumAttempts > 0 && maximumAttempts <= 3, "Invalid CSV retry limit");
  let attempts = 0;
  let status = null;
  let lastError;
  for (let attempt = 1; attempt <= maximumAttempts; attempt += 1) {
    attempts = attempt;
    status = null;
    let retryable = true;
    let retryDelay = retryBaseDelayMs * attempt;
    let response;
    try {
      response = await fetchImpl(endpoint, { headers: { accept: "text/csv" }, redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
      status = response.status;
      retryable = status === 408 || status === 429 || status >= 500;
      const retryAfter = status === 429 ? response.headers.get("retry-after") : null;
      if (retryAfter !== null) {
        const wait = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now();
        retryable = Number.isFinite(wait) && wait <= timeoutMs;
        retryDelay = Math.max(retryDelay, wait);
      }
      invariant(response.status === 200, `CSV feed HTTP status ${response.status}`);
      invariant(String(response.headers.get("content-type") || "").toLowerCase().includes("csv"), "CSV feed content type changed");
      const bytes = await readBoundedFeedBody(response, maximumBytes, {
        sizeError: "CSV feed size is outside the approved boundary",
        bodyError: "CSV feed body is unavailable or invalid",
      });
      const projected = projectCsvRows(bytes, { storeUrl, capturedAt });
      const semanticRows = projected.sourceVariants.map(({ external_product_id, external_variant_id, price, in_stock, url }) => ({ external_product_id, external_variant_id, price, in_stock, url }));
      return {
        schema_version: 1,
        captured_at: capturedAt,
        products: projected.products,
        source_variants: projected.sourceVariants,
        issues: [],
        discovered_variant_ids: [],
        raw_source_fingerprint: digest(bytes),
        semantic_source_fingerprint: digest(semanticRows),
        source_diagnostic: { final_http_status: 200, final_content_type: response.headers.get("content-type"), bytes_received: bytes.length, pages_fetched: 1, pagination_completed: true, retry_count: attempt - 1, request_headers: { accept: "text/csv" }, redirect_policy: "error", row_count: projected.sourceVariants.length },
      };
    } catch (error) {
      lastError = error;
      if (response?.body && !response.bodyUsed && !response.body.locked) await response.body.cancel().catch(() => {});
      if (!retryable || attempt === maximumAttempts) break;
      await sleepImpl(retryDelay);
    }
  }
  const error = new Error(`CSV feed read failed after ${attempts} attempt(s): ${String(lastError?.message || "unknown source error").replace(/https?:\/\/\S+/g, "[REDACTED_URL]")}`);
  error.diagnostic = { final_http_status: status, final_content_type: null, retry_count: attempts - 1,
    pagination_completed: false, request_headers: { accept: "text/csv" }, redirect_policy: "error" };
  throw error;
}

module.exports = { REQUIRED_COLUMNS, projectCsvRows, readCsvProductFeed, safeFeedUrl };
