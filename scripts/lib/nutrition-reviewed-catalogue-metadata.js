const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const { parseCount } = require("./reviewed-catalogue-v3");

const KIND = "nutrition-reviewed-catalogue-metadata-plan-v1";
const PACK = "verified-product-pack";
const FLAVOUR = "exact-variant-flavour";
const PACK_FIELDS = ["unit_count", "unit_type", "serving_count_verified", "unit_pricing_verified"];
const FLAVOUR_FIELDS = ["flavour_code", "flavour_label"];
const APPROVED_PACKAGE_BYTES = Object.freeze({
  "a01f7f8b18289ea18901da3c315ab0cd4b1f69cf810dc7db5d6bbe87b649c2aa": { operation: PACK, rows: 10 },
  "cb4079b3370d591c4a3838eecbd8dc89c6e4e38189bf5a3f43841a71d42f4ab4": { operation: FLAVOUR, rows: 1 },
});
const SHA256 = /^[0-9a-f]{64}$/;

function requireExact(condition, message) {
  if (!condition) throw new Error(message);
}

function exactKeys(object, keys) {
  return object && isDeepStrictEqual(Object.keys(object).sort(), [...keys].sort());
}

function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function verifyPack(row, selected) {
  const { product, changes, reviewed_source: source } = row;
  const { unit_count: units, unit_type: type, serving_count_verified: servings, unit_pricing_verified: verified } = changes;
  requireExact(exactKeys(changes, PACK_FIELDS) && positiveInteger(units) && positiveInteger(servings) &&
    units % servings === 0 && ["capsule", "tablet", "softgel"].includes(type) && verified === true,
  "Invalid reviewed physical count fields");
  requireExact(product.product_format === type && product.unit_pricing_verified === false &&
    PACK_FIELDS.slice(0, 3).every(field => product[field] === null), "Verified product facts already present or format differs");
  requireExact(selected.size_unit === "servings" && Number(selected.size_value) === servings &&
    Number(selected.pack_count) === 1 && (selected.product_format == null || selected.product_format === type) &&
    row.variants.filter(v => v.is_active && !v.is_default).length === 1,
  "Physical count cannot be shared across different active packs");
  requireExact(source && /^\d+$/.test(source.shopify_variant_id) &&
    SHA256.test(source.manufacturer_evidence_sha256) && SHA256.test(source.merchant_description_sha256),
  "Missing exact reviewed pack evidence");
  for (const binding of row.bindings) {
    const options = binding.external_options || {};
    const counts = [binding.external_name, ...Object.values(options)]
      .map(value => parseCount(value, { canonicalDisplay: true }))
      .filter(count => count && count.count_unit !== "servings");
    for (const [key, value] of Object.entries(options)) {
      if (!["physical_unit_count", "unit_count"].includes(key.trim().toLowerCase())) continue;
      const count = parseCount(String(value) + " " + (options.physical_unit_type ?? options.unit_type ?? options.physical_format ?? type));
      requireExact(count, "Invalid explicit retailer physical count");
      counts.push(count);
    }
    requireExact(counts.length > 0 && counts.every(count =>
      count.count_value === String(units) && count.count_unit === type + "s"), "Conflicting attached retailer count");
  }
}

function verifyFlavour(row, selected) {
  const { flavour_code: code, flavour_label: label } = row.changes;
  requireExact(exactKeys(row.changes, FLAVOUR_FIELDS) && typeof code === "string" &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code) && typeof label === "string" &&
    label.length <= 64 && label.trim().toLowerCase().replace(/ /g, "-") === code &&
    selected.flavour_code === null && selected.flavour_label === null, "Invalid exact variant flavour pair");
  const words = text => String(text ?? "").toLowerCase().match(/[a-z0-9]+/g) || [];
  const labelWords = words(label).join(" ");
  requireExact(row.bindings.every(binding => (" " + words(binding.external_name).join(" ") + " ").includes(" " + labelWords + " ")) &&
    !row.variants.some(v => v.is_active && v.id !== selected.id && v.flavour_code === code),
  "Reviewed flavour disagrees with existing bindings or an active variant");
}

function validateTypedPlan(plan) {
  requireExact(exactKeys(plan, ["schema_version", "kind", "operation", "target_environment", "run_id", "review_sha256", "fact_review_sha256s", "rows"]) &&
    plan.schema_version === 1 && plan.kind === KIND && [PACK, FLAVOUR].includes(plan.operation) &&
    plan.target_environment === "PRODUCTION" && /^[a-z0-9-]{1,100}$/.test(plan.run_id) &&
    SHA256.test(plan.review_sha256) && Array.isArray(plan.fact_review_sha256s) &&
    plan.fact_review_sha256s.length > 0 && plan.fact_review_sha256s.every(hash => SHA256.test(hash)) &&
    Array.isArray(plan.rows) && plan.rows.length > 0 && plan.rows.length <= 10, "Invalid reviewed metadata plan");
  const seen = new Set();
  for (const row of plan.rows) {
    const pack = plan.operation === PACK;
    requireExact(exactKeys(row, ["sku", "variant_id", "product", "variants", "bindings", "changes", ...(pack ? ["reviewed_source"] : [])]) &&
      /^[A-Z0-9-]{1,40}$/.test(row.sku) && positiveInteger(row.product?.id) && !seen.has(row.product.id) &&
      row.product.is_active === true && row.product.merged_into_product_id === null &&
      positiveInteger(row.variant_id) && Array.isArray(row.variants) && Array.isArray(row.bindings) &&
      row.bindings.length > 0 && row.changes && typeof row.changes === "object", "Invalid or unexpected reviewed identity");
    seen.add(row.product.id);
    const selected = row.variants.find(variant => variant.id === row.variant_id);
    requireExact(selected?.is_active === true && selected.is_default === false &&
      row.variants.every(variant => variant.product_id === row.product.id) &&
      row.bindings.every(binding => binding.product_id === row.product.id && binding.product_variant_id === row.variant_id),
    "Selected variant or attached retailer binding disagrees with the reviewed identity");
    if (pack) verifyPack(row, selected);
    else verifyFlavour(row, selected);
  }
  return plan;
}

function validatePackage(bytes, approvalSha) {
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const policy = APPROVED_PACKAGE_BYTES[sha256];
  requireExact(policy && approvalSha === sha256, "Exact reviewed metadata byte hash and separate execution approval are required");
  const plan = validateTypedPlan(JSON.parse(bytes.toString("utf8")));
  requireExact(plan.operation === policy.operation && plan.rows.length === policy.rows, "Unexpected reviewed execution scope");
  return plan;
}

function expectedState(plan, applied) {
  const states = plan.rows.toSorted((left, right) => left.product.id - right.product.id);
  return {
    products: states.map(row => applied && plan.operation === PACK ? { ...row.product, ...row.changes } : row.product),
    variants: states.flatMap(row => row.variants.map(variant =>
      applied && plan.operation === FLAVOUR && variant.id === row.variant_id ? { ...variant, ...row.changes } : variant))
      .sort((left, right) => left.id - right.id),
    mappings: states.flatMap(row => row.bindings).sort((left, right) => left.id - right.id),
  };
}

async function verifyState(client, plan, { lock = false, applied = false } = {}) {
  const ids = plan.rows.map(row => row.product.id);
  const [products, variants, mappings] = [
    await client.query("select to_jsonb(p) row from public.products p where id=any($1::bigint[]) order by id" + (lock ? " for update" : ""), [ids]),
    await client.query("select to_jsonb(v) row from public.product_variants v where product_id=any($1::bigint[]) order by id" + (lock ? " for update" : ""), [ids]),
    await client.query("select to_jsonb(m) row from public.retailer_products m where product_id=any($1::bigint[]) order by id" + (lock ? " for share" : ""), [ids]),
  ];
  const state = { products: products.rows.map(x => x.row), variants: variants.rows.map(x => x.row), mappings: mappings.rows.map(x => x.row) };
  requireExact(isDeepStrictEqual(state, expectedState(plan, applied)),
    applied ? "Reviewed metadata after-state differs from the exact plan" : "Reviewed metadata before-state or retailer bindings changed");
}

async function applyReviewedRows(client, plan) {
  await verifyState(client, plan, { lock: true });
  const changes = { changed_products: [], changed_variants: [] };
  for (const row of plan.rows) {
    if (plan.operation === PACK) {
      const result = await client.query(
        "update public.products set unit_count=$1,unit_type=$2,serving_count_verified=$3,unit_pricing_verified=$4 where id=$5 returning id",
        [...PACK_FIELDS.map(field => row.changes[field]), row.product.id],
      );
      requireExact(result.rowCount === 1, "Reviewed product did not update exactly once");
      changes.changed_products.push({ product_id: String(row.product.id), fields: PACK_FIELDS });
    } else {
      const result = await client.query(
        "update public.product_variants set flavour_code=$1,flavour_label=$2 where product_id=$3 and id=$4 returning id",
        [...FLAVOUR_FIELDS.map(field => row.changes[field]), row.product.id, row.variant_id],
      );
      requireExact(result.rowCount === 1, "Reviewed variant did not update exactly once");
      changes.changed_variants.push({ product_id: String(row.product.id), product_variant_id: String(row.variant_id), fields: FLAVOUR_FIELDS });
    }
  }
  await verifyState(client, plan, { applied: true });
  return changes;
}

module.exports = { KIND, applyReviewedRows, validatePackage, validateTypedPlan, verifyState };
