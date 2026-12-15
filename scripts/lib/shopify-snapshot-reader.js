const { cataloguePolicyDecision } = require("./feed-variant-guards");
const { retryDelayForResponse } = require("./bounded-source-fetch");
const { canonical, sha256 } = require("./stable-json-hash");

class ShopifySourceError extends Error {
  constructor(code, message, diagnostic, cause) {
    super(message, { cause });
    this.name = "ShopifySourceError";
    this.code = code;
    this.diagnostic = diagnostic;
  }
}

function compareIdentity(left, right) {
  const a = String(left ?? "");
  const b = String(right ?? "");
  if (/^\d+$/.test(a) && /^\d+$/.test(b)) return BigInt(a) < BigInt(b) ? -1 : BigInt(a) > BigInt(b) ? 1 : 0;
  return a.localeCompare(b);
}

function semanticShopifySnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.products)) throw new Error("A Shopify product snapshot is required");
  const productIds = new Set();
  const variantIds = new Set();
  const products = snapshot.products.map((product) => {
    const productId = String(product?.id ?? "");
    if (!productId || productIds.has(productId)) throw new Error("Shopify semantic snapshot contains a missing or duplicate product ID");
    productIds.add(productId);
    const rawVariants = product.variants || [];
    const productFields = { ...product };
    delete productFields.updated_at;
    delete productFields.variants;
    if (!Array.isArray(rawVariants)) throw new Error("Shopify semantic snapshot contains malformed variants");
    const variants = rawVariants.map((variant) => {
      const variantId = String(variant?.id ?? "");
      if (!variantId || variantIds.has(variantId)) throw new Error("Shopify semantic snapshot contains a missing or duplicate variant ID");
      variantIds.add(variantId);
      const variantFields = { ...variant };
      delete variantFields.updated_at;
      return variantFields;
    }).sort((left, right) => compareIdentity(left.id, right.id));
    return { ...productFields, variants };
  }).sort((left, right) => compareIdentity(left.id, right.id));
  return { store_origin: snapshot.store_origin || null, products };
}

function shopifySnapshotFingerprints(snapshot) {
  const rawProjection = {
    captured_at: snapshot.captured_at,
    store_origin: snapshot.store_origin,
    pages: snapshot.pages,
    products: snapshot.products,
  };
  return {
    raw_source_fingerprint: sha256(rawProjection),
    semantic_source_fingerprint: sha256(semanticShopifySnapshot(snapshot)),
  };
}

function compareShopifySnapshots(boundSnapshot, freshSnapshot) {
  const bound = shopifySnapshotFingerprints(boundSnapshot);
  const fresh = shopifySnapshotFingerprints(freshSnapshot);
  const semanticMatch = bound.semantic_source_fingerprint === fresh.semantic_source_fingerprint;
  const timestamp_drift = timestampDriftEvidence(boundSnapshot, freshSnapshot);
  const status = !semanticMatch || timestamp_drift.invalid_count > 0
    ? "BLOCKED_MATERIAL_SOURCE_DRIFT"
    : timestamp_drift.product_count > 0 || timestamp_drift.variant_count > 0
      ? "PASS_WITH_TIMESTAMP_ONLY_DRIFT"
      : "PASS";
  const reason_code = !semanticMatch
    ? "SEMANTIC_SOURCE_DRIFT"
    : timestamp_drift.invalid_count > 0
      ? "INVALID_TIMESTAMP_DRIFT"
      : status === "PASS_WITH_TIMESTAMP_ONLY_DRIFT" ? "TIMESTAMP_ONLY_SOURCE_DRIFT" : null;
  return {
    raw_match: bound.raw_source_fingerprint === fresh.raw_source_fingerprint,
    semantic_match: semanticMatch,
    non_semantic_raw_drift: bound.raw_source_fingerprint !== fresh.raw_source_fingerprint && semanticMatch,
    status,
    reason_code,
    timestamp_drift,
    bound,
    fresh,
  };
}

function timestampTransition(left, right) {
  const bound = left == null ? null : String(left);
  const fresh = right == null ? null : String(right);
  if (bound === fresh) return null;
  const valid = bound !== null && fresh !== null && Number.isFinite(Date.parse(bound)) && Number.isFinite(Date.parse(fresh));
  return { bound, fresh, valid };
}

function timestampDriftEvidence(boundSnapshot, freshSnapshot) {
  const transitions = new Map();
  let productCount = 0;
  let variantCount = 0;
  let invalidCount = 0;
  function record(kind, transition) {
    if (!transition) return;
    if (kind === "product") productCount += 1;
    else variantCount += 1;
    if (!transition.valid) invalidCount += 1;
    const key = `${transition.bound ?? "<missing>"}\u0000${transition.fresh ?? "<missing>"}`;
    const evidence = transitions.get(key) || { bound: transition.bound, fresh: transition.fresh, product_count: 0, variant_count: 0 };
    evidence[`${kind}_count`] += 1;
    transitions.set(key, evidence);
  }
  const freshProducts = new Map(freshSnapshot.products.map(product => [String(product.id), product]));
  for (const boundProduct of boundSnapshot.products) {
    const freshProduct = freshProducts.get(String(boundProduct.id));
    if (!freshProduct) continue;
    record("product", timestampTransition(boundProduct.updated_at, freshProduct.updated_at));
    const freshVariants = new Map((freshProduct.variants || []).map(variant => [String(variant.id), variant]));
    for (const boundVariant of boundProduct.variants || []) {
      const freshVariant = freshVariants.get(String(boundVariant.id));
      if (!freshVariant) continue;
      record("variant", timestampTransition(boundVariant.updated_at, freshVariant.updated_at));
    }
  }
  return {
    product_count: productCount,
    variant_count: variantCount,
    invalid_count: invalidCount,
    transitions: [...transitions.values()],
  };
}

function classifyShopifySourceRowDrift(boundRow, freshRow) {
  if (!boundRow || !freshRow || Array.isArray(boundRow) || Array.isArray(freshRow) || typeof boundRow !== "object" || typeof freshRow !== "object") {
    throw new Error("Shopify source row objects are required");
  }
  if (canonical(boundRow) === canonical(freshRow)) return { status: "PASS", reason_code: null, timestamp_drift: null };
  const bound = { ...boundRow };
  const fresh = { ...freshRow };
  const timestamp_drift = timestampTransition(bound.source_updated_at, fresh.source_updated_at);
  delete bound.source_updated_at;
  delete fresh.source_updated_at;
  if (timestamp_drift?.valid && canonical(bound) === canonical(fresh)) {
    return { status: "PASS_WITH_TIMESTAMP_ONLY_DRIFT", reason_code: "TIMESTAMP_ONLY_SOURCE_DRIFT", timestamp_drift };
  }
  return { status: "BLOCKED_MATERIAL_SOURCE_DRIFT", reason_code: timestamp_drift && !timestamp_drift.valid ? "INVALID_TIMESTAMP_DRIFT" : "SOURCE_ROW_DRIFT", timestamp_drift };
}

function assertSemanticShopifySnapshot(boundSnapshot, freshSnapshot) {
  const comparison = compareShopifySnapshots(boundSnapshot, freshSnapshot);
  if (!comparison.semantic_match) throw new Error("Semantic Shopify source drift");
  return comparison;
}

function assertHttpsStoreUrl(storeUrl) {
  const url = new URL(storeUrl);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("Shopify store URL must be a credential-free HTTPS origin");
  return url;
}

function normalizeMarketCountry(marketCountry) {
  if (marketCountry === null || marketCountry === undefined || String(marketCountry).trim() === "") return null;
  const value = String(marketCountry).trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(value)) throw new Error("Shopify market country must be a two-letter ISO country code");
  return value;
}

function shopifyCataloguePolicy(product) {
  return cataloguePolicyDecision({
    product_name: product.title,
    raw_category: product.product_type,
    description: product.body_html,
  });
}

function strongestShopifyPolicy(parent, variant) {
  if (parent?.state === "EXCLUDE") return parent;
  const own = cataloguePolicyDecision({ evidence_name: variant.title });
  return own?.state === "EXCLUDE" ? own : parent || own;
}

function shopifyAvailability(variant) {
  return typeof variant.available === "boolean" ? variant.available : null;
}

function projectShopifyVariants(snapshot, { shippingCost = null } = {}) {
  const rows = [];
  for (const product of snapshot.products || []) {
    const policy = shopifyCataloguePolicy(product);
    for (const variant of product.variants || []) {
      const decision = strongestShopifyPolicy(policy, variant);
      rows.push({
        external_product_id: String(product.id), external_variant_id: String(variant.id), product_handle: String(product.handle || ""),
        external_sku: variant.sku == null || String(variant.sku).trim() === "" ? null : String(variant.sku),
        price: String(variant.price), shipping_cost: shippingCost,
        in_stock: shopifyAvailability(variant),
        source_updated_at: product.updated_at || null,
        ...(decision ? { catalogue_policy_code: decision.code } : {}),
      });
    }
  }
  return rows;
}

async function readShopifySeasonalQuotes(snapshot, targets, {
  fetchImpl = globalThis.fetch, userAgent = "SupplementScout-Retailer-Refresh/1.0",
} = {}) {
  if (!targets.length || snapshot.market_country !== "GB" || snapshot.source_diagnostic?.pagination_completed !== true
    || !Number.isFinite(Date.parse(snapshot.captured_at))) return [];
  const origin = assertHttpsStoreUrl(snapshot.store_origin);
  const products = new Map(snapshot.products.map(product => [String(product.id), product]));
  const candidates = targets.filter(({ target, source }) =>
    target.external_product_id === source.external_product_id && target.external_variant_id === source.external_variant_id
    && target.in_stock === true && source.in_stock === true && target.shipping_cost === source.shipping_cost
    && target.external_sku && target.external_sku === source.external_sku && !source.catalogue_policy_code);
  if (!candidates.length) return [];

  const rateLimited = Symbol("Shopify Ajax rate limit");
  async function get(path, maximumBytes) {
    const url = new URL(path, origin);
    url.searchParams.set("country", "GB");
    url.searchParams.set("_ss_no_cache", snapshot.captured_at);
    const response = await fetchImpl(url, {
      redirect: "error", headers: { accept: "application/json", "cache-control": "no-cache", "user-agent": userAgent },
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 429) {
      await response.body?.cancel().catch(() => {});
      return rateLimited;
    }
    const contentType = contentTypeOf(response);
    // Shopify Ajax can label its JSON responses as text/javascript.
    const ajaxJson = isJsonContentType(contentType) || /^text\/javascript(?:\s*;|$)/.test(contentType);
    if (response.status !== 200 || !ajaxJson
      || response.redirected || Number(response.headers.get("content-length") || 0) > maximumBytes) {
      await response.body?.cancel();
      return null;
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
      bytes += chunk.byteLength;
      if (bytes > maximumBytes) return null;
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks, bytes).toString("utf8"));
  }

  // Validate the presentment currency for the same origin and market before
  // interpreting minor units from the native Ajax product response.
  let currency;
  try { currency = (await get("/cart.js", 25_000))?.currency; } catch { return []; }
  if (currency !== "GBP") return [];
  const quotes = [];
  const byProduct = Map.groupBy(candidates, ({ target }) => String(target.external_product_id));
  for (const [productId, rows] of byProduct) {
    const product = products.get(productId);
    const handle = product?.handle;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle || "")) continue;
    let native;
    try { native = await get(`/products/${handle}.js`, 500_000); } catch { continue; }
    if (native === rateLimited) return [];
    if (String(native?.id) !== productId || native.handle !== handle
      || native.requires_selling_plan === true || !Array.isArray(native.variants)) continue;
    const byVariant = new Map(native.variants.map(variant => [String(variant.id), variant]));
    if (byVariant.size !== native.variants.length) continue;
    for (const { target, source } of rows) {
      const variantId = String(target.external_variant_id);
      const listing = product.variants.find(variant => String(variant.id) === variantId);
      const quote = byVariant.get(variantId);
      const amount = /^\d+(?:\.\d{1,2})?$/.test(source.price) ? Math.round(100 * Number(source.price)) : NaN;
      const minorUnits = listing?.compare_at_price == null ? null : Math.round(100 * Number(listing.compare_at_price));
      if (!quote || quote.available !== true || quote.requires_selling_plan === true || listing?.available !== true
        || listing.sku !== target.external_sku || quote.sku !== listing.sku || quote.title !== listing.title
        || !Number.isSafeInteger(quote.price) || quote.price <= 0 || quote.price !== amount
        || quote.price !== Math.round(100 * Number(listing.price))
        || (quote.compare_at_price ?? null) !== minorUnits
        || (minorUnits !== null && !(Number.isSafeInteger(minorUnits) && minorUnits >= quote.price))) continue;
      const isSale = minorUnits !== null && minorUnits > quote.price;
      const identity = { productId, variantId, sku: listing.sku, title: listing.title,
        options: [listing.option1, listing.option2, listing.option3], grams: listing.grams ?? null };
      quotes.push({
        external_product_id: productId, external_variant_id: variantId, currency, identity_sha256: sha256(identity),
        price: (quote.price / 100).toFixed(2),
        regular_price: ((isSale ? minorUnits : quote.price) / 100).toFixed(2),
        sale_price: isSale ? (quote.price / 100).toFixed(2) : null, shipping_cost: source.shipping_cost,
      });
    }
  }
  return quotes;
}

function projectShopifyCanonicalRecords(snapshot, { classifyPolicy = () => null } = {}) {
  if (!snapshot || !Array.isArray(snapshot.products)) throw new Error("A Shopify product snapshot is required");
  if (typeof classifyPolicy !== "function") throw new Error("Shopify policy classifier must be a function");
  const origin = snapshot.store_origin ? new URL(snapshot.store_origin) : null;
  const rows = [];
  for (const product of snapshot.products) {
    const variants = Array.isArray(product.variants) ? product.variants : [];
    const policy = shopifyCataloguePolicy(product);
    const optionNames = new Map((product.options || []).map((option) => [Number(option.position), String(option.name || `Option ${option.position}`)]));
    for (const variant of variants) {
      const externalOptions = {};
      for (let position = 1; position <= 3; position += 1) {
        const value = variant[`option${position}`];
        if (value != null && String(value).trim() && String(value) !== "Default Title") {
          externalOptions[optionNames.get(position) || `Option ${position}`] = String(value);
        }
      }
      const record = {
        source_record_id: `${product.id}:${variant.id}`,
        external_product_id: String(product.id),
        external_variant_id: String(variant.id),
        source_type: variants.length > 1 || (variant.title && variant.title !== "Default Title") ? "variation" : "simple",
        product_name: String(product.title || ""),
        variant_name: String(variant.title || ""),
        brand: String(product.vendor || ""),
        external_sku: variant.sku == null || String(variant.sku).trim() === "" ? null : String(variant.sku),
        external_gtin: variant.barcode == null || String(variant.barcode).trim() === "" ? null : String(variant.barcode),
        external_options: externalOptions,
        price: String(variant.price),
        in_stock: shopifyAvailability(variant),
        variant_url: origin && product.handle ? new URL(`/products/${encodeURIComponent(product.handle)}?variant=${encodeURIComponent(variant.id)}`, origin).href : null,
      };
      const decision = strongestShopifyPolicy(policy, variant);
      const policyCode = decision?.code || classifyPolicy(record, product, variant) || null;
      rows.push({ ...record, policy_state: decision?.state === "DEFER" ? "DEFERRED" : policyCode ? "EXCLUDED" : "ELIGIBLE", policy_code: policyCode });
    }
  }
  return rows;
}

function sourceError(code, message, diagnostic, cause) {
  return new ShopifySourceError(code, message, { ...diagnostic, completed_at: new Date().toISOString() }, cause);
}

function contentTypeOf(response) {
  return String(response.headers?.get?.("content-type") || "").toLowerCase();
}

function isJsonContentType(value) {
  return /^(?:application|text)\/(?:[a-z0-9.+-]*\+)?json(?:\s*;|$)/i.test(value);
}

function isTransientStatus(status) {
  return [408, 425, 429].includes(status) || status >= 500;
}

async function readShopifySnapshot({
  storeUrl,
  fetchImpl = globalThis.fetch,
  pageLimit = 250,
  maximumPages = 100,
  maximumPageBytes = 10_000_000,
  timeoutMs = 15_000,
  capturedAt = new Date().toISOString(),
  marketCountry = null,
  noCache = false,
  maximumAttempts = 3,
  retryBaseDelayMs = 250,
  sleepImpl = (delay) => new Promise((resolve) => setTimeout(resolve, delay)),
  userAgent = "SupplementScout-Retailer-Refresh/1.0",
  paginationCompletion = "short-page",
}) {
  if (typeof fetchImpl !== "function") throw new Error("A fetch implementation is required");
  if (!Number.isInteger(pageLimit) || pageLimit < 1 || pageLimit > 250) throw new Error("Shopify page limit must be 1..250");
  if (!Number.isInteger(maximumAttempts) || maximumAttempts < 1 || maximumAttempts > 5) throw new Error("Shopify maximum attempts must be 1..5");
  if (!["short-page", "empty-page"].includes(paginationCompletion)) throw new Error("Shopify pagination completion must be short-page or empty-page");
  const origin = assertHttpsStoreUrl(storeUrl);
  const country = normalizeMarketCountry(marketCountry);
  const products = [];
  const pages = [];
  const diagnostic = {
    source_url: new URL("/products.json", origin).href,
    source_type: "SHOPIFY_PRODUCTS_JSON",
    request_headers: {
      accept: "application/json",
      cache_control: noCache ? "no-cache" : null,
      pragma: noCache ? "no-cache" : null,
      user_agent: userAgent,
    },
    redirect_policy: "error",
    pages: [],
    pages_fetched: 0,
    bytes_received: 0,
    pagination_completed: false,
    pagination_completion: paginationCompletion,
    retry_count: 0,
    final_http_status: null,
    final_content_type: null,
  };
  for (let page = 1; page <= maximumPages; page += 1) {
    const url = new URL("/products.json", origin);
    url.searchParams.set("limit", String(pageLimit));
    url.searchParams.set("page", String(page));
    if (country) url.searchParams.set("country", country);
    if (noCache) url.searchParams.set("_ss_no_cache", `${Date.now()}-${page}`);
    let payload;
    let pageDiagnostic;
    for (let attempt = 1; attempt <= maximumAttempts; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("Shopify snapshot request timed out")), timeoutMs);
      const started = Date.now();
      let response;
      try {
        response = await fetchImpl(url, {
          headers: noCache
            ? { accept: "application/json", "cache-control": "no-cache", pragma: "no-cache", "user-agent": userAgent }
            : { accept: "application/json", "user-agent": userAgent },
          redirect: "error",
          signal: controller.signal,
        });
      } catch (error) {
        clearTimeout(timer);
        pageDiagnostic = {
          page,
          attempt,
          url: url.href,
          duration_ms: Date.now() - started,
          status: null,
          content_type: null,
          bytes_received: 0,
          result: "NETWORK_ERROR",
          error: error.message,
        };
        diagnostic.pages.push(pageDiagnostic);
        if (attempt < maximumAttempts) {
          diagnostic.retry_count += 1;
          await sleepImpl(retryBaseDelayMs * attempt);
          continue;
        }
        throw sourceError("SOURCE_UNAVAILABLE", "Shopify source request failed after bounded retries", diagnostic, error);
      } finally {
        clearTimeout(timer);
      }
      const contentType = contentTypeOf(response);
      const declaredLength = Number(response.headers?.get?.("content-length") || 0);
      diagnostic.final_http_status = Number(response.status);
      diagnostic.final_content_type = contentType || null;
      pageDiagnostic = {
        page,
        attempt,
        url: url.href,
        response_url: response.url || url.href,
        redirected: Boolean(response.redirected),
        duration_ms: Date.now() - started,
        status: Number(response.status),
        content_type: contentType || null,
        declared_bytes: declaredLength || null,
        bytes_received: 0,
        result: null,
      };
      if (!response.ok) {
        pageDiagnostic.result = "HTTP_ERROR";
        diagnostic.pages.push(pageDiagnostic);
        await response.body?.cancel().catch(() => {});
        const retryDelayMs = isTransientStatus(Number(response.status)) && attempt < maximumAttempts
          ? retryDelayForResponse(response, retryBaseDelayMs * attempt, timeoutMs)
          : null;
        if (retryDelayMs !== null) {
          diagnostic.retry_count += 1;
          await sleepImpl(retryDelayMs);
          continue;
        }
        const code = isTransientStatus(Number(response.status)) ? "SOURCE_UNAVAILABLE" : "SOURCE_INVALID_RESPONSE";
        throw sourceError(code, `Shopify snapshot request failed (${response.status})`, diagnostic);
      }
      if (!isJsonContentType(contentType)) {
        pageDiagnostic.result = "INVALID_CONTENT_TYPE";
        diagnostic.pages.push(pageDiagnostic);
        throw sourceError("SOURCE_INVALID_RESPONSE", `Shopify source returned non-JSON content type (${contentType || "missing"})`, diagnostic);
      }
      if (declaredLength > maximumPageBytes) {
        pageDiagnostic.result = "BYTE_LIMIT";
        diagnostic.pages.push(pageDiagnostic);
        throw sourceError("SOURCE_INVALID_RESPONSE", "Shopify products payload exceeds the byte limit", diagnostic);
      }
      let body;
      try {
        body = await response.text();
      } catch (error) {
        pageDiagnostic.result = "BODY_READ_ERROR";
        diagnostic.pages.push(pageDiagnostic);
        throw sourceError("SOURCE_INVALID_RESPONSE", "Unable to read Shopify products response", diagnostic, error);
      }
      const receivedBytes = Buffer.byteLength(body, "utf8");
      pageDiagnostic.bytes_received = receivedBytes;
      diagnostic.bytes_received += receivedBytes;
      if (receivedBytes > maximumPageBytes) {
        pageDiagnostic.result = "BYTE_LIMIT";
        diagnostic.pages.push(pageDiagnostic);
        throw sourceError("SOURCE_INVALID_RESPONSE", "Shopify products payload exceeds the byte limit", diagnostic);
      }
      if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(body)) {
        pageDiagnostic.result = "HTML_RESPONSE";
        diagnostic.pages.push(pageDiagnostic);
        throw sourceError("SOURCE_INVALID_RESPONSE", "Shopify source returned an HTML or challenge response", diagnostic);
      }
      try {
        payload = JSON.parse(body);
      } catch (error) {
        pageDiagnostic.result = "MALFORMED_JSON";
        diagnostic.pages.push(pageDiagnostic);
        throw sourceError("SOURCE_INVALID_RESPONSE", "Malformed or truncated Shopify products JSON", diagnostic, error);
      }
      if (!payload || !Array.isArray(payload.products)) {
        pageDiagnostic.result = "INVALID_SCHEMA";
        diagnostic.pages.push(pageDiagnostic);
        throw sourceError("SOURCE_INVALID_RESPONSE", "Malformed Shopify products payload", diagnostic);
      }
      pageDiagnostic.result = "PASS";
      pageDiagnostic.product_count = payload.products.length;
      diagnostic.pages.push(pageDiagnostic);
      break;
    }
    pages.push({ page, count: payload.products.length, bytes: pageDiagnostic.bytes_received, sha256: sha256(payload.products) });
    diagnostic.pages_fetched = pages.length;
    products.push(...payload.products);
    const paginationComplete = paginationCompletion === "empty-page"
      ? payload.products.length === 0
      : payload.products.length < pageLimit;
    if (paginationComplete) {
      const variantIds = new Set();
      for (const product of products) for (const variant of product.variants || []) {
        const id = String(variant.id ?? "");
        if (!id || variantIds.has(id)) throw new Error("Shopify snapshot contains a missing or duplicate variant ID");
        variantIds.add(id);
      }
      diagnostic.pages_fetched = pages.length;
      diagnostic.pagination_completed = true;
      const projection = {
        captured_at: capturedAt,
        store_origin: origin.origin,
        market_country: country,
        no_cache: Boolean(noCache),
        pages,
        products,
        source_diagnostic: diagnostic,
      };
      const fingerprints = shopifySnapshotFingerprints(projection);
      return { ...projection, snapshot_sha256: fingerprints.raw_source_fingerprint, ...fingerprints };
    }
  }
  diagnostic.pages_fetched = pages.length;
  throw sourceError("SOURCE_INCOMPLETE", "Shopify pagination exceeded the configured maximum", diagnostic);
}

module.exports = { ShopifySourceError, assertSemanticShopifySnapshot, canonical, classifyShopifySourceRowDrift, compareShopifySnapshots, normalizeMarketCountry, projectShopifyCanonicalRecords, projectShopifyVariants, readShopifySeasonalQuotes, readShopifySnapshot, semanticShopifySnapshot, sha256, shopifySnapshotFingerprints };
