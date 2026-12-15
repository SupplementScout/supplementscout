const { boundedSourceFetch } = require("./bounded-source-fetch");
const { readBoundedFeedBody } = require("./bounded-feed-body");

class WooCommerceStoreApiError extends Error {
  constructor(code, message, detail = {}) {
    super(message);
    this.name = "WooCommerceStoreApiError";
    this.code = code;
    this.detail = detail;
  }
}

function fail(code, message, detail) {
  throw new WooCommerceStoreApiError(code, message, detail);
}

function productRow(row, origin) {
  const id = String(row?.id || "");
  if (!/^[1-9]\d*$/.test(id) || !["simple", "variable"].includes(row?.type)) fail("SOURCE_SCHEMA_MISMATCH", "Store API product identity is invalid");
  const permalink = new URL(row.permalink);
  if (permalink.protocol !== "https:" || permalink.hostname !== origin.hostname || !permalink.pathname.startsWith("/product/")) fail("SOURCE_IDENTITY_DRIFT", `Product ${id} permalink left the approved origin`);
  if (row.prices?.currency_code !== "GBP" || row.prices?.currency_minor_unit !== 2) fail("SOURCE_SCHEMA_MISMATCH", `Product ${id} does not use GBP minor units`);
  const variations = (row.variations || []).map((variation) => ({
    external_variant_id: String(variation.id || ""),
    attributes: Object.fromEntries((variation.attributes || []).map((attribute) => [String(attribute.name || ""), attribute.value]))
  }));
  if (row.type === "simple" && variations.length) fail("SOURCE_SCHEMA_MISMATCH", `Simple product ${id} declares variations`);
  if (row.type === "variable" && !variations.length) fail("SOURCE_SCHEMA_MISMATCH", `Variable product ${id} has no variations`);
  if (variations.some((variation) => !/^[1-9]\d*$/.test(variation.external_variant_id)) || new Set(variations.map((variation) => variation.external_variant_id)).size !== variations.length) fail("SOURCE_SCHEMA_MISMATCH", `Product ${id} has invalid or duplicate variations`);
  return {
    external_product_id: id,
    name: String(row.name || "").trim(),
    slug: String(row.slug || "").trim(),
    type: row.type,
    permalink: permalink.href,
    sku: String(row.sku || "").trim() || null,
    categories: (row.categories || []).map((category) => String(category.name || "").replace(/&amp;/g, "&").trim()),
    variations
  };
}

async function boundedJson(response, maximumBytes) {
  const sizeError = "Store API response is empty or exceeds the byte limit";
  const bodyError = "Store API response does not have a readable body";
  let bytes;
  try {
    bytes = await readBoundedFeedBody(response, maximumBytes, { sizeError, bodyError });
  } catch (error) {
    if (error.message === sizeError) fail("SOURCE_TOO_LARGE", sizeError);
    if (error.message === bodyError) fail("SOURCE_SCHEMA_MISMATCH", bodyError);
    throw error;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    fail("SOURCE_SCHEMA_MISMATCH", "Store API response is not valid JSON");
  }
}

function fetchWithBodyDeadline(fetchImpl, timeoutMs) {
  return (url, options) => fetchImpl(url, {
    ...options,
    signal: AbortSignal.any([options.signal, AbortSignal.timeout(timeoutMs)]),
  });
}

async function readStoreProductJson(url, fetchImpl) {
  const timeoutMs = 10_000;
  const { response } = await boundedSourceFetch(url, {
    headers: { accept: "application/json", "cache-control": "no-cache" }, redirect: "error",
  }, { fetchImpl: fetchWithBodyDeadline(fetchImpl, timeoutMs), maximumAttempts: 1, timeoutMs });
  if (response.status !== 200 || !response.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    fail("SOURCE_HTTP_ERROR", "The exact Store API product response was unavailable");
  }
  return { response, body: await boundedJson(response, 500000) };
}

function positiveMinorUnits(value) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const amount = Number(value);
  return Number.isSafeInteger(amount) ? amount : null;
}

function nativePriceTerms(row, charged) {
  const regular = positiveMinorUnits(row.prices.regular_price);
  if (regular === null) return null;
  const sale = positiveMinorUnits(row.prices.sale_price);
  if (row.on_sale === true && sale === charged && charged < regular) {
    return { regular_pence: regular, sale_pence: sale };
  }
  // WooCommerce can echo the regular price in sale_price when there is no sale.
  if (row.on_sale === false && charged === regular && (sale === regular || row.prices.sale_price === "")) {
    return { regular_pence: regular, sale_pence: null };
  }
  return null;
}

function exactAvailability(row, product) {
  if (typeof row?.permalink !== "string" || !URL.canParse(row.permalink)) return null;
  const url = new URL(row?.permalink);
  const approved = new URL(product.permalink);
  const pricePence = positiveMinorUnits(row.prices?.price);
  if (url.origin !== approved.origin || url.pathname !== approved.pathname || url.username || url.password || url.hash
    || row.prices?.currency_code !== "GBP" || row.prices?.currency_minor_unit !== 2
    || pricePence === null
    || typeof row.is_in_stock !== "boolean" || typeof row.is_purchasable !== "boolean") return null;
  const priceTerms = nativePriceTerms(row, pricePence);
  return {
    price_pence: pricePence, in_stock: row.is_in_stock, purchasable: row.is_purchasable,
    ...(priceTerms ? { native_price_terms: priceTerms } : {}),
  };
}

async function readVariantAvailability(origin, product, ids, fetchImpl) {
  const url = new URL("/wp-json/wc/store/v1/products", origin);
  url.searchParams.set("type", "variation");
  url.searchParams.set("parent", product.external_product_id);
  url.searchParams.set("include", [...ids].join(","));
  url.searchParams.set("per_page", String(ids.size));
  const { response, body } = await readStoreProductJson(url, fetchImpl);
  const total = response.headers.get("x-wp-total");
  const pages = response.headers.get("x-wp-totalpages");
  if (!Array.isArray(body) || total !== String(body.length) || !["0", "1"].includes(pages)
    || (body.length && pages !== "1")) fail("SOURCE_COVERAGE_MISMATCH", "Exact Store API availability was incomplete");
  const seen = new Set();
  const availability = {};
  for (const row of body) {
    const id = String(row?.id);
    if (!ids.has(id) || seen.has(id) || row.type !== "variation" || String(row.parent) !== product.external_product_id) {
      fail("SOURCE_IDENTITY_DRIFT", "Store API returned an unbound or duplicate variation");
    }
    seen.add(id);
    const observed = exactAvailability(row, product);
    if (observed) availability[id] = observed;
  }
  return availability;
}

async function readWooCommerceStoreProduct({ storeUrl, productId, availabilityVariantIds = [], fetchImpl = globalThis.fetch }) {
  const origin = new URL(storeUrl);
  const id = String(productId);
  if (origin.protocol !== "https:" || origin.pathname !== "/" || origin.search || origin.hash
    || origin.username || origin.password || !/^[1-9]\d*$/.test(id)) {
    fail("SOURCE_CONFIGURATION", "Store API requires a credential-free HTTPS origin and an exact product ID");
  }
  const url = new URL(`/wp-json/wc/store/v1/products/${id}`, origin);
  const { body } = await readStoreProductJson(url, fetchImpl);
  const product = productRow(body, origin);
  if (product.external_product_id !== id) fail("SOURCE_IDENTITY_DRIFT", "Store API returned a different product");
  if (!availabilityVariantIds.length) return product;
  const requested = new Set(availabilityVariantIds.map(String));
  product.availability = {};
  if (product.type === "simple") {
    const observed = exactAvailability(body, product);
    if (requested.has(id) && observed) product.availability[id] = observed;
    return product;
  }
  const ids = new Set(product.variations.map(row => row.external_variant_id).filter(variantId => requested.has(variantId)));
  if (!ids.size || ids.size > 100) return product;
  try {
    product.availability = await readVariantAvailability(origin, product, ids, fetchImpl);
  } catch {
    // Variant availability is optional for the existing price confirmation.
  }
  return product;
}

async function readWooCommerceStoreCatalogue({ storeUrl, fetchImpl = globalThis.fetch, maximumPages = 5, maximumProducts = 100, maximumBytesPerPage = 2_000_000, timeoutMs = 20_000, maximumAttempts = 3, retryBaseDelayMs = 250, sleepImpl }) {
  const origin = new URL(storeUrl);
  if (origin.protocol !== "https:" || origin.pathname !== "/" || origin.search || origin.hash || origin.username || origin.password) fail("SOURCE_CONFIGURATION", "storeUrl must be a credential-free HTTPS origin");
  const products = [];
  let expectedTotal = null;
  let totalPages = 1;
  const sourceRetry = { request_count: 0, retry_count: 0, maximum_attempts_used: 0 };
  const timedFetch = fetchWithBodyDeadline(fetchImpl, timeoutMs);
  for (let page = 1; page <= totalPages; page += 1) {
    if (page > maximumPages) fail("SOURCE_TOO_LARGE", "Store API catalogue exceeds the page limit");
    const url = new URL("/wp-json/wc/store/v1/products", origin);
    url.searchParams.set("per_page", "100");
    url.searchParams.set("page", String(page));
    const fetched = await boundedSourceFetch(url, { headers: { accept: "application/json", "user-agent": "SupplementScout-GYM-HIGH-Catalogue/1.0" }, redirect: "error" }, { fetchImpl: timedFetch, maximumAttempts, retryBaseDelayMs, sleepImpl, timeoutMs });
    const response = fetched.response;
    sourceRetry.request_count += 1;
    sourceRetry.retry_count += fetched.retry_count;
    sourceRetry.maximum_attempts_used = Math.max(sourceRetry.maximum_attempts_used, fetched.attempts);
    if (response.status !== 200 || !String(response.headers.get("content-type") || "").toLowerCase().startsWith("application/json")) fail("SOURCE_HTTP_ERROR", `Store API page ${page} was unavailable`);
    const declaredTotal = Number(response.headers.get("x-wp-total"));
    const declaredPages = Number(response.headers.get("x-wp-totalpages"));
    if (!Number.isInteger(declaredTotal) || !Number.isInteger(declaredPages) || declaredTotal < 1 || declaredPages < 1) fail("SOURCE_SCHEMA_MISMATCH", "Store API pagination headers are invalid");
    if (expectedTotal == null) { expectedTotal = declaredTotal; totalPages = declaredPages; }
    if (expectedTotal !== declaredTotal || totalPages !== declaredPages) fail("SOURCE_CHANGED_DURING_CAPTURE", "Store API pagination changed during capture");
    const body = await boundedJson(response, maximumBytesPerPage);
    if (!Array.isArray(body)) fail("SOURCE_SCHEMA_MISMATCH", "Store API response must be an array");
    products.push(...body.map((row) => productRow(row, origin)));
    if (products.length > maximumProducts) fail("SOURCE_TOO_LARGE", "Store API catalogue exceeds the product limit");
  }
  if (products.length !== expectedTotal || new Set(products.map((row) => row.external_product_id)).size !== products.length) fail("SOURCE_COVERAGE_MISMATCH", "Store API catalogue count or identity is inconsistent");
  return { captured_at: new Date().toISOString(), declared_total: expectedTotal, products, source_retry: sourceRetry };
}

module.exports = { WooCommerceStoreApiError, boundedJson, productRow, readWooCommerceStoreCatalogue, readWooCommerceStoreProduct };
