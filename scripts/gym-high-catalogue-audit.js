const crypto = require("node:crypto");
const { readWooCommerceProductPage } = require("./lib/woocommerce-product-page-reader");
const { readWooCommerceStoreCatalogue } = require("./lib/woocommerce-store-api-reader");
const { loadScope, parseArgs, writeJsonAtomic } = require("./gym-high-source-monitor");
const { canonicalJson } = require("./lib/canonical-json");

function fail(message, code = "CATALOGUE_AUDIT_BLOCKED") { const error = new Error(message); error.code = code; throw error; }

function classification(product) {
  if (/gift\s*cards?/i.test(product.name)) return "EXCLUDE_GIFT_CARD";
  if (product.categories.some((category) => /accessories|clothing/i.test(category))) return "REVIEW_ACCESSORY";
  return "REVIEW_SUPPLEMENT";
}

async function mapLimit(values, limit, worker) {
  const results = new Array(values.length);
  let cursor = 0;
  async function next() { while (cursor < values.length) { const index = cursor++; results[index] = await worker(values[index], index); } }
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, next));
  return results;
}

function exactIds(left, right) { return left.length === right.length && [...left].sort().every((value, index) => value === [...right].sort()[index]); }

async function buildCatalogueAudit(scope, dependencies = {}) {
  const readCatalogue = dependencies.readCatalogue || readWooCommerceStoreCatalogue;
  const readPage = dependencies.readPage || readWooCommerceProductPage;
  const catalogue = await readCatalogue({ storeUrl: scope.config.retailer.website, maximumPages: scope.config.source.maximum_pages, maximumProducts: scope.config.source.maximum_products });
  if (catalogue.products.length < scope.config.source.minimum_parent_products) fail("Catalogue collapsed below the approved minimum", "SOURCE_COVERAGE_MISMATCH");
  const reviewPolicy = scope.config.guardrails?.source_identity_review || null;
  const allowedReviewIds = new Set(reviewPolicy?.allowed_external_product_ids || []);
  if (reviewPolicy && (
    reviewPolicy.maximum_rows !== 1
    || allowedReviewIds.size !== 1
    || !allowedReviewIds.has("701")
    || !Number.isInteger(reviewPolicy.expected_remaining_source_row_count)
    || reviewPolicy.expected_remaining_source_row_count < 1
    || !/^[a-f0-9]{64}$/.test(reviewPolicy.expected_remaining_identity_fingerprint || "")
  )) fail("Source identity review policy drift", "SOURCE_CONFIGURATION");
  const captures = await mapLimit(catalogue.products, 4, async (product) => {
    try {
      return { capture: await readPage({ storeUrl: scope.config.retailer.website, productId: product.external_product_id, userAgent: "SupplementScout-GYM-HIGH-Catalogue/1.0" }) };
    } catch (error) {
      if (error.code === "SOURCE_IDENTITY_DRIFT" && allowedReviewIds.has(product.external_product_id)) return { error };
      throw error;
    }
  });
  const rows = [];
  const reviewRows = [];
  const seasonalQuotes = [];
  for (let index = 0; index < catalogue.products.length; index += 1) {
    const product = catalogue.products[index];
    const outcome = captures[index];
    const capture = outcome.capture;
    const identityDrift = outcome.error || capture.external_product_id !== product.external_product_id || capture.product_name !== product.name || new URL(capture.canonical_url).href !== product.permalink;
    if (identityDrift) {
      if (!allowedReviewIds.has(product.external_product_id)) fail(`Product ${product.external_product_id} page identity drift`, "SOURCE_IDENTITY_DRIFT");
      reviewRows.push({
        external_product_id: product.external_product_id,
        external_variant_ids: product.type === "simple" ? [product.external_product_id] : product.variations.map((row) => row.external_variant_id),
        reason: "SOURCE_IDENTITY_DRIFT",
        expected_name: product.name,
        expected_permalink: product.permalink,
        observed_product_id: capture?.external_product_id || null,
        observed_name: capture?.product_name || null,
        observed_canonical_url: capture?.canonical_url || null,
      });
      continue;
    }
    const declared = product.variations.map((row) => row.external_variant_id);
    const observed = capture.variations.map((row) => row.external_variant_id);
    if (product.type === "variable" && !exactIds(declared, observed)) fail(`Product ${product.external_product_id} variation coverage drift`, "SOURCE_COVERAGE_MISMATCH");
    const category = classification(product);
    if (product.type === "simple") {
      if (!capture.product_offer) fail(`Simple product ${product.external_product_id} has no exact live offer`, "SOURCE_SCHEMA_MISMATCH");
      rows.push({ external_product_id: product.external_product_id, external_variant_id: product.external_product_id, name: product.name, type: product.type, attributes: {}, price_gbp: capture.product_offer.price, in_stock: capture.product_offer.in_stock, canonical_url: capture.canonical_url, classification: category });
    } else {
      for (const variation of capture.variations) {
        rows.push({ external_product_id: product.external_product_id, external_variant_id: variation.external_variant_id, name: product.name, type: product.type, attributes: variation.attributes, sku: variation.sku, price_gbp: variation.price, in_stock: variation.in_stock, canonical_url: capture.canonical_url, classification: category });
        if (variation.in_stock === true && variation.active === true && variation.purchasable === true &&
            Number(variation.regular_price) >= Number(variation.price)) {
          seasonalQuotes.push({
            external_product_id: product.external_product_id,
            external_variant_id: variation.external_variant_id,
            price: variation.price,
            regular_price: variation.regular_price,
          });
        }
      }
    }
  }
  const approved = scope.manifest.rows[0];
  for (const row of rows) if (row.external_product_id === approved.external_product_id && row.external_variant_id === approved.external_variant_id) row.classification = "APPROVED_EXISTING_MAPPING";
  const counts = Object.fromEntries([...new Set(rows.map((row) => row.classification))].sort().map((key) => [key, rows.filter((row) => row.classification === key).length]));
  const identityRows = rows
    .map((row) => { const identity = { ...row }; delete identity.price_gbp; delete identity.in_stock; return identity; })
    .sort((left, right) => Number(right.external_product_id) - Number(left.external_product_id));
  const sourceIdentityFingerprint = crypto.createHash("sha256").update(canonicalJson(identityRows)).digest("hex");
  if (reviewRows.length) {
    if (
      reviewRows.length > reviewPolicy.maximum_rows
      || rows.length !== reviewPolicy.expected_remaining_source_row_count
      || sourceIdentityFingerprint !== reviewPolicy.expected_remaining_identity_fingerprint
    ) fail("Source identity review scope drift", "SOURCE_IDENTITY_DRIFT");
  }
  return { schema_version: 1, result: reviewRows.length ? "PASS_WITH_REVIEW" : "PASS", mode: "FULL_CATALOGUE_READ_ONLY_AUDIT", production_writes: 0, catalogue_creates: 0, captured_at: catalogue.captured_at, source_retry: catalogue.source_retry || null, parent_product_count: catalogue.products.length, source_row_count: rows.length, source_review_count: reviewRows.length, source_identity_fingerprint: sourceIdentityFingerprint, classification_counts: counts, review_rows: reviewRows, rows, seasonal_price_quotes: seasonalQuotes };
}

async function main(dependencies = {}) {
  const scope = dependencies.scope || loadScope();
  const args = dependencies.args || parseArgs(process.argv.slice(2));
  const report = await buildCatalogueAudit(scope, dependencies);
  (dependencies.write || writeJsonAtomic)(args.output, report);
  return report;
}

if (require.main === module) main().then((report) => console.log(JSON.stringify({ result: report.result, parent_product_count: report.parent_product_count, source_row_count: report.source_row_count, source_identity_fingerprint: report.source_identity_fingerprint, classification_counts: report.classification_counts, production_writes: report.production_writes }, null, 2))).catch((error) => { console.error(`${error.code || "CATALOGUE_AUDIT_FAILED"}: ${error.message}`); process.exitCode = 1; });

module.exports = { buildCatalogueAudit, classification, exactIds, main, mapLimit };
