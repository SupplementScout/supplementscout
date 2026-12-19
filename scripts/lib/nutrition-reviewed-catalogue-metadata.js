const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const { parseCount } = require("./reviewed-catalogue-v3");

const KIND = "nutrition-reviewed-catalogue-metadata-plan-v1";
const PACK = "verified-product-pack";
const FLAVOUR = "exact-variant-flavour";
const IMAGE = "exact-missing-product-image";
const WEIGHT = "exact-variant-weight";
const IMAGE_FIELDS = ["image"];
const IMAGE_EVIDENCE_TYPES = new Set(["EXACT_SHOPIFY_VARIANT_IMAGE", "SAME_PACK_FAMILY_GALLERY_IMAGE", "EXACT_PACK_AND_FLAVOUR_GALLERY_IMAGE"]);
const PACK_FIELDS = ["unit_count", "unit_type", "serving_count_verified", "unit_pricing_verified"];
const FLAVOUR_FIELDS = ["flavour_code", "flavour_label"];
const WEIGHT_FIELDS = ["size_value", "display_name"];
const APPROVED_PACKAGE_BYTES = Object.freeze({
  "a01f7f8b18289ea18901da3c315ab0cd4b1f69cf810dc7db5d6bbe87b649c2aa": { operation: PACK, rows: 10 },
  "cb4079b3370d591c4a3838eecbd8dc89c6e4e38189bf5a3f43841a71d42f4ab4": { operation: FLAVOUR, rows: 1 },
  // Serious Mass shared-staging correction and its inverse.
  "4e355ea23e7cfae2f98ad9036ef0c5132f45a8265e5c336d505293eac829335a": { operation: WEIGHT, target: "STAGING", rows: 2, variants: 11 },
  "c92a45d6205e43b62795b6a69a997942df3b565cfdbed98ddc93519238f2a665": { operation: WEIGHT, target: "STAGING", rows: 2, variants: 11 },
});
// Exact approved byte scope from the existing eleven-batch owner review. Each batch still requires separate execution approval.
const REVIEWED_IMAGE_PACKAGES = Object.freeze({
  "09f1153c960784a98d09736dee53295df2b3af3afb40bf2341fbdcf480f55714": 10,
  "3fc4db85549ccea09d87d0bb63d2d4a5b4e82a8d8f64a730f3984f70f5f04571": 10,
  "dcc7150445139e8a049939e9b3999baeb1574b3d182ebf46bf60bad63d6b2c18": 10,
  "b0605aa90e65946b901c97f1c8d0bc469ea1836bce54b329cda836a163be82ee": 10,
  "0812b762200e9836f28d4f21013d72a6ca89d57c65a96093ed65946a0e0a75e6": 10,
  "deed906caf212d3340eec3c248d43e5591a6c768f0de5dad4000c3654ce5dc2e": 10,
  "ea6873dc0e93ec686720dba819c48824db6270173ad9ea350309c92f199d3c8d": 10,
  "46269b11ba7e30f7aaf558cb5fe361ab98894d745f6c78bbd3a9d65e4cb10319": 10,
  "813c61994368ebe41455b05ffb20e963e7eb190ca36d200217a1be2ea34597ab": 10,
  "478869dcaadc5139a88736d7b471afb80c7d0ff36bf7d819b5ac82cdc9ca3823": 10,
  "a5cc9a111fa3d9b46d3ba258cfe04de3e00a401fcaa4faf13c7b037202f0e017": 3,
});
const IMAGE_PERMISSION_SHA256 = "be5bff4add7595900817400a572e396dfa9558a816a5cd28716fa90a0dcebd1c";
const IMAGE_REVIEW_SHA256 = "18fdf23f8ea9b2cb6c4d3b6d2d3071cf1b23d4229e0abe4f7ed10f0e6c92de7e";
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

function verifyImage(row, plan) {
  const { product, changes, reviewed_source: source } = row;
  requireExact(exactKeys(changes, IMAGE_FIELDS) && (product.image === null ||
    typeof product.image === "string" && product.image.trim() === "") && product.merged_at === null,
  "Reviewed image requires a blank active canonical product image");
  const image = changes.image;
  let url;
  try { url = new URL(image); } catch { throw new Error("Invalid reviewed Shopify image URL"); }
  requireExact(typeof image === "string" && image.startsWith("https://cdn.shopify.com/s/files/") &&
    url.href === image && !url.hash && !/[\\\s\u0000-\u001f\u007f]/.test(image) &&
    !/[\\\u0000-\u001f\u007f]/.test(decodeURIComponent(url.pathname)),
  "Invalid reviewed Shopify image URL");
  requireExact(exactKeys(source, ["mapping_id", "retailer_id", "external_product_id", "external_variant_id", "image_id",
    "method", "source_evidence_sha256", "display_permission_sha256"]) &&
    positiveInteger(source.mapping_id) && positiveInteger(source.retailer_id) &&
    [source.external_product_id, source.external_variant_id, source.image_id].every(value => typeof value === "string" && /^\d+$/.test(value)) &&
    IMAGE_EVIDENCE_TYPES.has(source.method) && source.display_permission_sha256 === IMAGE_PERMISSION_SHA256 &&
    SHA256.test(source.source_evidence_sha256) && plan.review_sha256 === IMAGE_REVIEW_SHA256 &&
    plan.fact_review_sha256s.includes(source.source_evidence_sha256) && plan.fact_review_sha256s.includes(source.display_permission_sha256),
  "Missing sealed image or display permission evidence");
  const binding = row.bindings.find(candidate => candidate.id === source.mapping_id);
  requireExact(binding && binding.retailer_id === source.retailer_id && binding.product_variant_id === row.variant_id &&
    binding.external_product_id === source.external_product_id && binding.external_variant_id === source.external_variant_id &&
    binding.external_sku === row.sku, "Reviewed image source association changed");
}

function verifyWeight(row, seen) {
  const { product, variants, bindings, offers, history, changes } = row;
  requireExact(exactKeys(row, ["product", "variants", "bindings", "offers", "history", "changes"]) &&
    positiveInteger(product?.id) && !seen.has(product.id) &&
    product.is_active === true && product.merged_into_product_id === null &&
    [variants, bindings, offers, history, changes].every(Array.isArray) && changes.length > 0,
  "Invalid reviewed weight scope");
  seen.add(product.id);
  const byVariant = new Map(variants.map(variant => [variant.id, variant]));
  const byChange = new Map(changes.map(change => [change.variant_id, change]));
  const byMapping = new Map(bindings.map(binding => [binding.id, binding]));
  const byOffer = new Map(offers.map(offer => [offer.id, offer]));
  requireExact(byVariant.size === variants.length && byChange.size === changes.length &&
    byMapping.size === bindings.length && byOffer.size === offers.length &&
    new Set(history.map(record => record.id)).size === history.length &&
    variants.every(variant => positiveInteger(variant.id) && variant.product_id === product.id) &&
    bindings.every(binding => positiveInteger(binding.id) && binding.product_id === product.id &&
      byChange.has(binding.product_variant_id)) &&
    offers.every(offer => {
      const binding = byMapping.get(offer.retailer_product_id);
      return positiveInteger(offer.id) && offer.product_id === product.id && binding &&
        binding.product_variant_id === offer.product_variant_id && binding.retailer_id === offer.retailer_id;
    }) &&
    history.every(record => positiveInteger(record.id) && byOffer.has(record.offer_id)),
  "Duplicate or unrelated reviewed weight records");

  for (const change of changes) {
    const variant = byVariant.get(change.variant_id);
    requireExact(exactKeys(change, ["variant_id", ...WEIGHT_FIELDS]) &&
      variant?.is_active === true && variant.is_default === false &&
      variant.size_unit === "g" && variant.pack_count === 1 && variant.product_format === "powder" &&
      positiveInteger(variant.size_value) && positiveInteger(change.size_value) &&
      variant.size_value !== change.size_value && typeof variant.display_name === "string",
    "Invalid exact variant weight correction");
    const label = /^(.+) \/ (\d+(?:[.,]\d+)?)\s*(kg|g)$/i;
    const before = variant.display_name.match(label);
    const after = typeof change.display_name === "string" && change.display_name.match(label);
    const labelWeight = match => Number(match[2].replace(",", ".")) * (match[3].toLowerCase() === "kg" ? 1000 : 1);
    requireExact(before && after && before[1] === after[1] && labelWeight(before) === variant.size_value &&
      labelWeight(after) === change.size_value && variant.flavour_code &&
      !variants.some(peer => peer.id !== variant.id && peer.is_active === true &&
        peer.flavour_code === variant.flavour_code && peer.size_unit === "g" &&
        peer.pack_count === 1 && (byChange.get(peer.id)?.size_value ?? peer.size_value) === change.size_value),
    "Reviewed weight would change the flavour label or duplicate a variant");
  }
}

function validateTypedPlan(plan) {
  requireExact(exactKeys(plan, ["schema_version", "kind", "operation", "target_environment", "run_id", "review_sha256", "fact_review_sha256s", "rows"]) &&
    plan.schema_version === 1 && plan.kind === KIND && [PACK, FLAVOUR, IMAGE, WEIGHT].includes(plan.operation) &&
    (plan.target_environment === "PRODUCTION" || (plan.operation === WEIGHT && plan.target_environment === "STAGING")) &&
    /^[a-z0-9-]{1,100}$/.test(plan.run_id) &&
    SHA256.test(plan.review_sha256) && Array.isArray(plan.fact_review_sha256s) &&
    plan.fact_review_sha256s.length > 0 && plan.fact_review_sha256s.every(hash => SHA256.test(hash)) &&
    Array.isArray(plan.rows) && plan.rows.length > 0 && plan.rows.length <= 10, "Invalid reviewed metadata plan");
  const seen = new Set();
  for (const row of plan.rows) {
    if (plan.operation === WEIGHT) {
      verifyWeight(row, seen);
      continue;
    }
    const pack = plan.operation === PACK;
    const image = plan.operation === IMAGE;
    requireExact(exactKeys(row, ["sku", "variant_id", "product", "variants", "bindings", "changes", ...(pack || image ? ["reviewed_source"] : [])]) &&
      /^[A-Z0-9-]{1,40}$/.test(row.sku) && positiveInteger(row.product?.id) && !seen.has(row.product.id) &&
      row.product.is_active === true && row.product.merged_into_product_id === null &&
      positiveInteger(row.variant_id) && Array.isArray(row.variants) && Array.isArray(row.bindings) &&
      row.bindings.length > 0 && row.changes && typeof row.changes === "object", "Invalid or unexpected reviewed identity");
    seen.add(row.product.id);
    const selected = row.variants.find(variant => variant.id === row.variant_id);
    requireExact(selected?.is_active === true && (image || selected.is_default === false) &&
      row.variants.every(variant => variant.product_id === row.product.id) &&
      row.bindings.every(binding => binding.product_id === row.product.id && (image
        ? row.variants.some(variant => variant.id === binding.product_variant_id)
        : binding.product_variant_id === row.variant_id)),
    "Selected variant or attached retailer binding disagrees with the reviewed identity");
    if (image) verifyImage(row, plan);
    else if (pack) verifyPack(row, selected);
    else verifyFlavour(row, selected);
  }
  return plan;
}

function validatePackage(bytes, approvalSha) {
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const imageRows = REVIEWED_IMAGE_PACKAGES[sha256];
  const policy = APPROVED_PACKAGE_BYTES[sha256] ?? (imageRows && { operation: IMAGE, rows: imageRows });
  requireExact(policy && approvalSha === sha256, "Exact reviewed metadata byte hash and separate execution approval are required");
  const plan = validateTypedPlan(JSON.parse(bytes.toString("utf8")));
  requireExact(plan.operation === policy.operation && plan.rows.length === policy.rows &&
    (plan.operation !== WEIGHT || (plan.target_environment === policy.target &&
      plan.rows.reduce((sum, row) => sum + row.changes.length, 0) === policy.variants)),
  "Unexpected reviewed execution scope");
  return plan;
}

function expectedState(plan, applied) {
  const states = plan.rows.toSorted((left, right) => left.product.id - right.product.id);
  const weight = plan.operation === WEIGHT;
  const corrections = new Map(weight ? states.flatMap(row => row.changes.map(change =>
    [change.variant_id, { size_value: change.size_value, display_name: change.display_name }])) : []);
  return {
    products: states.map(row => applied && (plan.operation === PACK || plan.operation === IMAGE) ? { ...row.product, ...row.changes } : row.product),
    variants: states.flatMap(row => row.variants.map(variant =>
      applied && plan.operation === FLAVOUR && variant.id === row.variant_id
        ? { ...variant, ...row.changes }
        : applied && corrections.has(variant.id) ? { ...variant, ...corrections.get(variant.id) } : variant))
      .sort((left, right) => left.id - right.id),
    mappings: states.flatMap(row => row.bindings).sort((left, right) => left.id - right.id),
    ...(weight ? {
      offers: states.flatMap(row => row.offers).sort((left, right) => left.id - right.id),
      history: states.flatMap(row => row.history).sort((left, right) => left.id - right.id),
    } : {}),
  };
}

async function verifyState(client, plan, { lock = false, applied = false } = {}) {
  const ids = plan.rows.map(row => row.product.id);
  const weight = plan.operation === WEIGHT;
  const variantIds = weight ? plan.rows.flatMap(row => row.changes.map(change => change.variant_id)) : [];
  const [products, variants, mappings] = [
    await client.query("select to_jsonb(p) row from public.products p where id=any($1::bigint[]) order by id" + (lock ? " for update" : ""), [ids]),
    await client.query("select to_jsonb(v) row from public.product_variants v where product_id=any($1::bigint[]) order by id" + (lock ? " for update" : ""), [ids]),
    await client.query("select to_jsonb(m) row from public.retailer_products m where " +
      (weight ? "product_variant_id" : "product_id") + "=any($1::bigint[]) order by id" + (lock ? " for share" : ""), [weight ? variantIds : ids]),
  ];
  const state = { products: products.rows.map(x => x.row), variants: variants.rows.map(x => x.row), mappings: mappings.rows.map(x => x.row) };
  if (weight) {
    const offers = await client.query("select to_jsonb(o) row from public.offers o where product_variant_id=any($1::bigint[]) order by id" +
      (lock ? " for update" : ""), [variantIds]);
    state.offers = offers.rows.map(x => x.row);
    const history = await client.query("select to_jsonb(h) row from public.price_history h where offer_id=any($1::bigint[]) order by id" +
      (lock ? " for share" : ""), [state.offers.map(offer => offer.id)]);
    state.history = history.rows.map(x => x.row);
  }
  requireExact(isDeepStrictEqual(state, expectedState(plan, applied)),
    applied ? "Reviewed metadata after-state differs from the exact plan" : "Reviewed metadata before-state or retailer bindings changed");
}

async function applyReviewedRows(client, plan) {
  await verifyState(client, plan, { lock: true });
  const changes = { changed_products: [], changed_variants: [] };
  for (const row of plan.rows) {
    if (plan.operation === WEIGHT) {
      for (const change of row.changes) {
        const result = await client.query("update public.product_variants set size_value=$1,display_name=$2 where product_id=$3 and id=$4 returning id",
          [change.size_value, change.display_name, row.product.id, change.variant_id]);
        requireExact(result.rowCount === 1, "Reviewed variant weight did not update exactly once");
        changes.changed_variants.push({ product_id: String(row.product.id), product_variant_id: String(change.variant_id), fields: WEIGHT_FIELDS });
      }
    } else if (plan.operation === IMAGE) {
      const result = await client.query(
        "update public.products set image=$1 where id=$2 and image is not distinct from $3::text returning id",
        [row.changes.image, row.product.id, row.product.image],
      );
      requireExact(result.rowCount === 1, "Reviewed product image did not update exactly once");
      changes.changed_products.push({ product_id: String(row.product.id), fields: IMAGE_FIELDS });
    } else if (plan.operation === PACK) {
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
