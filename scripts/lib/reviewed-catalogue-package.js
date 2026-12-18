const { assertCataloguePolicyAllowsPlan } = require("./feed-variant-guards");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { parse } = require("csv-parse/sync");
const { canonicalJson, normalizeNumbersToDecimalStrings } = require("./canonical-json");
const { TARGETS } = require("./reviewed-catalogue-target");
const {
  CONTRACT_KIND: REVIEWED_V3_KIND,
  assertV3ActionSemantics,
  strictShopifyUrl,
} = require("./reviewed-catalogue-v3");

const HEX32 = /^[0-9a-f]{32}$/;
const HEX64 = /^[0-9a-f]{64}$/;
// Explicit redirect carriers supported by the reviewed package, not a network crawler.
const DESTINATION_KEYS = new Set(["destination", "dest", "url", "redirect", "redirect_url", "redirect_uri", "target"]);
const REVIEWED_ACTIONS = new Set([
  "map_existing_variant",
  "create_variant_on_existing_product",
  "create_product_with_default_variant",
  "create_product_with_variant",
]);
const REVIEWED_ROW_KEYS = ["review_row", "external_product_id", "external_variant_id", "external_sku", "external_gtin", "source_url", "product_id", "product_variant_id", "action", "brand", "category", "product_name", "variant_name", "flavour", "size_value", "size_unit", "pack_count", "product_format", "price", "in_stock", "source_row_fingerprint", "plan_fingerprint"];
const REVIEWED_COUNT_ROW_KEYS = [...REVIEWED_ROW_KEYS, "unit_count", "unit_type"];
const REVIEWED_V2_ROW_KEYS = REVIEWED_ROW_KEYS.filter(key => key !== "source_url").concat("external_url", "affiliate_url");
const REVIEWED_V2_COUNT_ROW_KEYS = [...REVIEWED_V2_ROW_KEYS, "unit_count", "unit_type"];
const REVIEWED_V3_ROW_KEYS = [...REVIEWED_V2_ROW_KEYS, "external_options", "option_roles", "source_structure"];
const REVIEWED_V3_COUNT_ROW_KEYS = [...REVIEWED_V3_ROW_KEYS, "unit_count", "unit_type"];
const TARGET_PROJECTS = Object.freeze(Object.fromEntries(Object.values(TARGETS).map(target => [target.environment, target.projectRef])));

function fail(message) {
  throw new Error(message);
}

function invariant(condition, message) {
  if (!condition) fail(message);
}

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function normalizedManifestSha(bytes) {
  return sha256(Buffer.from(bytes.toString("utf8").replace(/\r\n/g, "\n"), "utf8"));
}

function planFingerprint(plan) {
  const normalized = normalizeNumbersToDecimalStrings(plan);
  normalized.meta.plan_fingerprint = null;
  return crypto.createHash("md5").update(canonicalJson(normalized)).digest("hex");
}

function withinRoot(root, relativePath, prefix) {
  invariant(typeof relativePath === "string" && relativePath.replaceAll("\\", "/").startsWith(prefix), `Reviewed ${prefix} path required`);
  const resolved = path.resolve(root, relativePath);
  const relative = path.relative(root, resolved);
  invariant(relative && !relative.startsWith("..") && !path.isAbsolute(relative), "Reviewed package path escapes the repository");
  return resolved;
}

function exactKeys(value, keys, label) {
  invariant(value && typeof value === "object" && !Array.isArray(value), `${label} must be an object`);
  invariant(JSON.stringify(Object.keys(value).sort()) === JSON.stringify([...keys].sort()), `${label} keys mismatch`);
}

function decimal(value, label) {
  invariant(/^\d+(?:\.\d{1,2})?$/.test(String(value)), `${label} must be a non-negative decimal`);
  return Number(value);
}

function validateManifest(manifest, profileId) {
  const isV2 = manifest?.schema_version === 2 && manifest?.kind === "reviewed-catalogue-package-v2";
  const isV3 = manifest?.schema_version === 3 && manifest?.kind === REVIEWED_V3_KIND;
  exactKeys(manifest, isV3
    ? ["schema_version", "kind", "source_platform", "status", "authorized_by", "authorized_at", "target_environment", "target_project_ref", "retailer", "policy", "profiles"]
    : isV2
      ? ["schema_version", "kind", "status", "authorized_by", "authorized_at", "target_environment", "target_project_ref", "retailer", "policy", "profiles"]
    : ["schema_version", "kind", "status", "authorized_by", "authorized_at", "retailer", "policy", "profiles"], "reviewed manifest");
  invariant(isV3 || isV2 || manifest.schema_version === 1 && manifest.kind === "reviewed-catalogue-package-v1", "Reviewed manifest identity mismatch");
  if (isV3) invariant(manifest.source_platform === "shopify", "Reviewed V3 source platform invalid");
  if (isV2 || isV3) {
    invariant(Object.hasOwn(TARGET_PROJECTS, manifest.target_environment), "Reviewed manifest target environment invalid");
    invariant(manifest.target_project_ref === TARGET_PROJECTS[manifest.target_environment], "Reviewed manifest target project mismatch");
  }
  invariant(manifest.status === "OWNER_APPROVED", "Reviewed manifest is not owner approved");
  invariant(typeof manifest.authorized_by === "string" && manifest.authorized_by.trim(), "Reviewed manifest authorizer missing");
  invariant(!Number.isNaN(Date.parse(manifest.authorized_at)), "Reviewed manifest authorization time invalid");
  exactKeys(manifest.retailer, ["id", "name", "slug", "website", "expected_action", "shipping_known", "shipping_cost"], "reviewed retailer");
  invariant(Number.isSafeInteger(manifest.retailer.id) && manifest.retailer.id > 0, "Reviewed retailer ID invalid");
  invariant(manifest.retailer.expected_action === "existing", "Reviewed retailer must already exist");
  invariant(manifest.retailer.shipping_known === true, "Reviewed shipping must be known");
  decimal(manifest.retailer.shipping_cost, "Reviewed shipping cost");
  exactKeys(manifest.policy, ["reviewed_rows_only", "allow_product_creation", "allow_variant_creation", "allow_canonical_product_updates", "allow_canonical_variant_updates", "allow_canonical_gtin_updates", "allow_category_changes", "sku_is_not_gtin", "one_plan_at_a_time", "fresh_single_use_approval_per_plan", "strict_production_readback_after_each_apply"], "reviewed policy");
  for (const key of ["reviewed_rows_only", "sku_is_not_gtin", "one_plan_at_a_time", "fresh_single_use_approval_per_plan", "strict_production_readback_after_each_apply"]) invariant(manifest.policy[key] === true, `Reviewed policy ${key} must be true`);
  for (const key of ["allow_canonical_product_updates", "allow_canonical_variant_updates", "allow_canonical_gtin_updates", "allow_category_changes"]) invariant(manifest.policy[key] === false, `Reviewed policy ${key} must be false`);
  invariant(Array.isArray(manifest.profiles) && manifest.profiles.length > 0, "Reviewed profiles missing");
  const profile = manifest.profiles.find(candidate => candidate.id === profileId);
  invariant(profile && manifest.profiles.filter(candidate => candidate.id === profileId).length === 1, "Exact reviewed profile missing");
  exactKeys(profile, ["id", "status", "csv_path", "csv_sha256", "artifact_path", "artifact_sha256", "row_count", "blocked_row_count", "conflict_count", "expected_actions", "rows"], "reviewed profile");
  invariant(profile.status === "DRY_RUN_PASS", "Reviewed profile dry-run is not approved");
  invariant(HEX64.test(profile.csv_sha256) && HEX64.test(profile.artifact_sha256), "Reviewed profile digest invalid");
  invariant(Number.isSafeInteger(profile.row_count) && profile.row_count > 0, "Reviewed row count invalid");
  invariant(profile.blocked_row_count === 0 && profile.conflict_count === 0, "Reviewed profile contains blockers or conflicts");
  invariant(Array.isArray(profile.rows) && profile.rows.length === profile.row_count, "Reviewed profile row count mismatch");
  exactKeys(profile.expected_actions, ["retailers_create", "products_create", "product_variants_create", "retailer_products_create", "offers_create", "price_history_create"], "reviewed expected actions");
  invariant(profile.expected_actions.retailers_create === 0, "Reviewed package cannot create a retailer");
  invariant(profile.expected_actions.retailer_products_create === profile.row_count && profile.expected_actions.offers_create === profile.row_count && profile.expected_actions.price_history_create === profile.row_count, "Reviewed mapping/offer/history counts mismatch");
  invariant(profile.expected_actions.products_create === 0 || manifest.policy.allow_product_creation, "Reviewed product creation is not allowed");
  invariant(profile.expected_actions.product_variants_create === 0 || manifest.policy.allow_variant_creation, "Reviewed variant creation is not allowed");
  const sourceIds = new Set();
  const fingerprints = new Set();
  for (const row of profile.rows) {
    const hasCountIdentity = Object.hasOwn(row, "unit_count") || Object.hasOwn(row, "unit_type");
    const rowKeys = hasCountIdentity
      ? (isV3 ? REVIEWED_V3_COUNT_ROW_KEYS : isV2 ? REVIEWED_V2_COUNT_ROW_KEYS : REVIEWED_COUNT_ROW_KEYS)
      : (isV3 ? REVIEWED_V3_ROW_KEYS : isV2 ? REVIEWED_V2_ROW_KEYS : REVIEWED_ROW_KEYS);
    exactKeys(row, isV3 && Object.hasOwn(row, "canonical_identity_evidence") ? [...rowKeys, "canonical_identity_evidence"] : rowKeys, "reviewed row");
    invariant(Number.isSafeInteger(row.review_row) && row.review_row > 0, "Reviewed row number invalid");
    invariant(typeof row.external_product_id === "string" && row.external_product_id && typeof row.external_variant_id === "string" && row.external_variant_id, "Reviewed source identity missing");
    invariant(REVIEWED_ACTIONS.has(row.action), "Reviewed action invalid");
    invariant(HEX64.test(row.source_row_fingerprint) && HEX32.test(row.plan_fingerprint), "Reviewed row fingerprint invalid");
    invariant(row.external_gtin === null || row.external_gtin !== row.external_sku, "Reviewed SKU cannot be used as GTIN");
    if (hasCountIdentity) {
      invariant((row.unit_count === null) === (row.unit_type === null), "Reviewed unit count and type must both be present or null");
      if (row.unit_count !== null) {
        invariant(Number.isSafeInteger(row.unit_count) && row.unit_count > 0, "Reviewed unit count invalid");
        invariant(/^[a-z][a-z -]*$/.test(row.unit_type), "Reviewed unit type invalid");
        invariant(row.size_value === null && row.size_unit === null, "Reviewed count identity cannot also be a size identity");
      }
    }
    if (isV2 || isV3) {
      invariant(/^https:\/\//.test(row.external_url) && /^https:\/\//.test(row.affiliate_url), "Reviewed V2 URLs invalid");
      const urls = [row.external_url, row.affiliate_url];
      let direct;
      for (const [index, value] of urls.entries()) {
        invariant(/^https:\/\/[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?(?::[0-9]{1,5})?(?:[/?#]|$)/.test(value)
          && !/[\s\\\u0000-\u001f\u007f]/.test(value), "Reviewed V2 URLs invalid");
        let decoded;
        try { decoded = decodeURI(value); } catch { fail("Reviewed URL encoding invalid"); }
        invariant(!/[\\\u0000-\u001f\u007f]/.test(decoded), "Reviewed URL encoding invalid");
        const parsed = new URL(value);
        invariant(parsed.protocol === "https:" && !parsed.username && !parsed.password && parsed.port !== "0", "Reviewed V2 URLs invalid");
        if (index === 0) { direct = parsed; continue; }

        // Decode each carrier once. Do not recursively unwrap or choose among targets.
        const decodedPath = decodeURIComponent(parsed.pathname);
        const markers = [...decodedPath.matchAll(/(?:^|\/)([^/:]+):/g)]
          .filter(match => DESTINATION_KEYS.has(match[1].toLowerCase()));
        invariant(markers.length <= 1, "Reviewed affiliate destination ambiguous");
        const prefix = markers.length ? decodedPath.slice(0, markers[0].index) : decodedPath;
        invariant(!/%(?:25|3a|2f)/i.test(prefix) && !/(?:^|\/)[^/]*%[0-9a-f]{2}[^/]*:/i.test(prefix), "Reviewed affiliate destination encoding ambiguous");
        const embedded = markers.map(match => decodedPath.slice(match.index + match[0].length));
        for (const [key, destination] of parsed.searchParams) {
          invariant(!key.includes("%"), "Reviewed affiliate destination encoding ambiguous");
          if (DESTINATION_KEYS.has(key.toLowerCase())) embedded.push(destination);
        }
        invariant(embedded.length <= 1, "Reviewed affiliate destination ambiguous");
        if (index === 1) {
          if (embedded.length) urls.push(embedded[0]);
        } else {
          invariant(embedded.length === 0, "Reviewed affiliate destination nesting invalid");
          invariant(parsed.origin === direct.origin && parsed.href === direct.href, "Reviewed affiliate destination mismatch");
        }
      }
      const retailerHost = new URL(manifest.retailer.website).hostname.replace(/^www\./, "");
      const directHost = direct.hostname.replace(/^www\./, "");
      invariant(directHost === retailerHost, "Reviewed direct URL host mismatch");
    } else {
      invariant(/^https:\/\//.test(row.source_url), "Reviewed source URL invalid");
    }
    if (isV3) {
      invariant(strictShopifyUrl(row.external_url, manifest.retailer.website, row.external_variant_id), "Reviewed V3 direct Shopify URL identity mismatch");
      assertV3ActionSemantics(row, { retailer_id: manifest.retailer.id, authorized_at: manifest.authorized_at });
    }
    invariant(!sourceIds.has(row.external_variant_id) && !fingerprints.has(row.plan_fingerprint), "Reviewed row identity is duplicated");
    sourceIds.add(row.external_variant_id);
    fingerprints.add(row.plan_fingerprint);
  }
  return profile;
}

function actionCounts(plans) {
  return {
    retailers_create: plans.filter(entry => entry.resolved_plan.retailer.action === "create").length,
    products_create: plans.filter(entry => ["create", "create_or_reuse_reviewed"].includes(entry.resolved_plan.product.action)).length,
    product_variants_create: plans.filter(entry => ["create", "create_default", "create_variant", "create_reviewed_variant"].includes(entry.resolved_plan.product_variant.action)).length,
    retailer_products_create: plans.filter(entry => entry.resolved_plan.retailer_product.action === "create").length,
    offers_create: plans.filter(entry => entry.resolved_plan.offer.action === "create").length,
    price_history_create: plans.filter(entry => entry.resolved_plan.price_history.action === "create").length,
  };
}

function usesProductCountForDefaultVariant(manifestKind, reviewed) {
  return manifestKind === "reviewed-catalogue-package-v2" &&
    reviewed?.action === "create_product_with_default_variant" &&
    ["tablet", "capsule"].includes(reviewed.product_format) &&
    reviewed.unit_type === reviewed.product_format + "s" &&
    reviewed.unit_count > 0 &&
    String(reviewed.pack_count) === "1";
}

function validatePlan(entry, reviewed, retailer, manifestKind = "reviewed-catalogue-package-v1", authorizedAt = null) {
  const plan = entry.resolved_plan;
  invariant(planFingerprint(plan) === entry.plan_fingerprint && entry.plan_fingerprint === reviewed.plan_fingerprint, "Reviewed plan fingerprint mismatch");
  invariant(entry.source_row_fingerprint === reviewed.source_row_fingerprint, "Reviewed source fingerprint mismatch");
  invariant(plan.meta.plan_kind === "feed" && plan.meta.operation_type === "standard_import", "Reviewed plan type invalid");
  invariant(plan.retailer.action === "existing" && String(plan.retailer.id) === String(retailer.id), "Reviewed retailer binding mismatch");
  invariant(plan.retailer_product.action === "create" && plan.offer.action === "create" && plan.price_history.action === "create", "Reviewed commercial actions mismatch");
  const mapping = plan.retailer_product.values;
  const offer = plan.offer.values;
  invariant(String(mapping.external_product_id) === reviewed.external_product_id && String(mapping.external_variant_id) === reviewed.external_variant_id, "Reviewed source identity mismatch");
  invariant((mapping.external_sku ?? null) === reviewed.external_sku && (mapping.external_gtin ?? null) === reviewed.external_gtin, "Reviewed SKU/GTIN mismatch");
  invariant(mapping.external_gtin == null || mapping.external_gtin !== mapping.external_sku, "Reviewed SKU cannot be promoted to GTIN");
  if (["reviewed-catalogue-package-v2", REVIEWED_V3_KIND].includes(manifestKind)) {
    invariant(mapping.external_url === reviewed.external_url, "Reviewed direct URL mismatch");
    invariant(offer.url === reviewed.affiliate_url, "Reviewed affiliate URL mismatch");
  } else {
    invariant(mapping.external_url === reviewed.source_url && offer.url === reviewed.source_url, "Reviewed source URL mismatch");
  }
  if (manifestKind === REVIEWED_V3_KIND) {
    invariant(canonicalJson(mapping.external_options || {}) === canonicalJson(reviewed.external_options), "Reviewed V3 raw external options mismatch");
    if (reviewed.canonical_identity_evidence != null) {
      invariant(
        canonicalJson(plan.product_variant.evidence?.canonical_identity_evidence) ===
          canonicalJson(normalizeNumbersToDecimalStrings(reviewed.canonical_identity_evidence)),
        "Reviewed V3 canonical evidence plan binding mismatch",
      );
    }
    assertV3ActionSemantics(reviewed, { retailer_id: retailer.id, authorized_at: authorizedAt });
  }
  invariant(String(plan.product.id ?? "") === String(reviewed.product_id ?? ""), "Reviewed product binding mismatch");
  invariant(String(plan.product_variant.id ?? "") === String(reviewed.product_variant_id ?? ""), "Reviewed variant binding mismatch");
  const validActions = reviewed.action === "map_existing_variant"
    ? plan.product.action === "existing" && plan.product_variant.action === "existing"
    : reviewed.action === "create_variant_on_existing_product"
      ? plan.product.action === "existing" && plan.product_variant.action === "create_variant"
      : reviewed.action === "create_product_with_variant"
        ? plan.product.action === "create_or_reuse_reviewed" && plan.product_variant.action === "create_reviewed_variant"
        : plan.product.action === "create" && plan.product_variant.action === "create_default";
  invariant(validActions, "Reviewed catalogue action mismatch");
  invariant(offer.shipping_cost != null && Number(offer.shipping_cost) === Number(retailer.shipping_cost), "Reviewed shipping mismatch");
  invariant(Number(offer.total_price) === Number((Number(offer.price) + Number(retailer.shipping_cost)).toFixed(2)), "Reviewed delivered price mismatch");
  invariant(Number(offer.price) === Number(reviewed.price) && Boolean(offer.in_stock) === reviewed.in_stock, "Reviewed price or stock mismatch");
  if (reviewed.action.startsWith("create_product")) {
    const approvalType = reviewed.action === "create_product_with_default_variant"
      ? "safe_create"
      : "reviewed_parent_variant_safe_create";
    invariant(plan.approval.approved === true && plan.approval.approval_type === approvalType, "Reviewed product-create identity approval invalid");
    if (manifestKind === "reviewed-catalogue-package-v2") {
      for (const field of ["name", "brand", "category", "product_format"]) {
        const expected = field === "name" ? reviewed.product_name : reviewed[field];
        invariant(plan.product.values?.[field] === expected, `Reviewed V2 new product ${field} mismatch`);
      }
      invariant(plan.approval.canonical_name === reviewed.product_name, "Reviewed V2 new product canonical approval name mismatch");
    }
  } else {
    invariant(plan.approval.approved === false && plan.approval.approval_type === "none", "Reviewed dry-run approval state invalid");
  }
  if (reviewed.unit_count != null) {
    if (plan.product.action !== "existing") {
      invariant(plan.product.values?.unit_count === String(reviewed.unit_count) && plan.product.values?.unit_type === reviewed.unit_type, "Reviewed product count identity mismatch");
    }
    invariant(plan.product_variant.values?.size_value == null && plan.product_variant.values?.size_unit == null, "Reviewed count variant cannot contain a size identity");
    const evidence = plan.product_variant.evidence ?? {};
    const productCountOnly = usesProductCountForDefaultVariant(manifestKind, reviewed) &&
      evidence.flavour === null && evidence.size_value === null && evidence.size_unit === null &&
      evidence.pack_count === "1" && evidence.product_format === reviewed.product_format &&
      !Object.hasOwn(evidence, "unit_count") && !Object.hasOwn(evidence, "unit_type");
    invariant(productCountOnly ||
      evidence.unit_count === String(reviewed.unit_count) && evidence.unit_type === reviewed.unit_type,
    "Reviewed variant count evidence mismatch");
  }
  invariant(plan.expected_state.retailer && String(plan.expected_state.retailer.id) === String(retailer.id), "Reviewed retailer before-state missing");
  if (plan.product.action === "existing") invariant(plan.expected_state.product && plan.expected_state.product.is_active === true && plan.expected_state.product.merged_into_product_id == null, "Reviewed existing product is inactive or merged");
  if (plan.product_variant.action === "existing") invariant(plan.expected_state.product_variant && plan.expected_state.product_variant.is_active === true && String(plan.expected_state.product_variant.product_id) === String(reviewed.product_id), "Reviewed existing variant is invalid");
  invariant(plan.expected_state.retailer_product === null && plan.expected_state.offer === null, "Reviewed source mapping already exists");
}

function loadReviewedPackageScope(options, readFile = fs.readFileSync) {
  const root = path.resolve(options.root || path.resolve(__dirname, "../.."));
  invariant(HEX64.test(String(options.manifestSha256 || "").toLowerCase()), "Exact reviewed manifest SHA-256 required");
  const manifestPath = withinRoot(root, options.manifestPath, "config/retailers/");
  const manifestBytes = readFile(manifestPath);
  invariant(normalizedManifestSha(manifestBytes) === options.manifestSha256.toLowerCase(), "Reviewed manifest SHA-256 mismatch");
  const manifest = JSON.parse(manifestBytes);
  const profile = validateManifest(manifest, options.profileId);
  const csvPath = withinRoot(root, profile.csv_path, "tmp/retailer-feeds/");
  const artifactPath = withinRoot(root, profile.artifact_path, "tmp/retailer-feeds/");
  const csvBytes = readFile(csvPath);
  const artifactBytes = readFile(artifactPath);
  invariant(sha256(csvBytes) === profile.csv_sha256, "Reviewed CSV SHA-256 mismatch");
  invariant(sha256(artifactBytes) === profile.artifact_sha256, "Reviewed artifact SHA-256 mismatch");
  const csvRows = parse(csvBytes, { columns: true, skip_empty_lines: true });
  const artifact = normalizeNumbersToDecimalStrings(JSON.parse(artifactBytes));
  invariant(csvRows.length === profile.row_count && artifact.plans.length === profile.row_count && artifact.source_rows.length === profile.row_count, "Reviewed package plan/source/CSV count mismatch");
  invariant(artifact.blocked_rows.length === 0 && artifact.summary.blocked_row_count === "0" && artifact.summary.plan_count === String(profile.row_count), "Reviewed artifact blockers or plan count mismatch");
  invariant(artifact.source_file_sha256 === profile.csv_sha256, "Reviewed artifact CSV binding mismatch");
  invariant(canonicalJson(actionCounts(artifact.plans)) === canonicalJson(profile.expected_actions), "Reviewed artifact action counts mismatch");
  const byFingerprint = new Map(artifact.plans.map(entry => [entry.plan_fingerprint, entry]));
  invariant(byFingerprint.size === profile.row_count, "Reviewed artifact contains duplicate fingerprints");
  for (const reviewed of profile.rows) {
    const entry = byFingerprint.get(reviewed.plan_fingerprint);
    invariant(entry, "Reviewed artifact plan missing");
    const source = artifact.source_rows.find(candidate => candidate.plan_fingerprint === reviewed.plan_fingerprint);
    invariant(source && source.status === "planned" && source.source_row_fingerprint === reviewed.source_row_fingerprint, "Reviewed artifact source row mismatch");
    assertCataloguePolicyAllowsPlan(entry.resolved_plan, source.normalized_source_row);
    validatePlan(entry, reviewed, manifest.retailer, manifest.kind, manifest.authorized_at);
  }
  return { root, manifestPath, manifest, profile, csvPath, artifactPath, artifact, csvRows, byFingerprint };
}

function loadReviewedPackage(options, readFile = fs.readFileSync) {
  const loaded = loadReviewedPackageScope(options, readFile);
  invariant(HEX32.test(options.planFingerprint || ""), "Exact reviewed plan fingerprint required");
  const reviewed = loaded.profile.rows.find(row => row.plan_fingerprint === options.planFingerprint);
  invariant(reviewed, "Selected plan is outside the reviewed manifest");
  return { ...loaded, reviewed, entry: loaded.byFingerprint.get(options.planFingerprint) };
}

function loadReviewedSourceProfile(options, sourceBytes, readFile = fs.readFileSync) {
  const root = path.resolve(options.root || path.resolve(__dirname, "../.."));
  invariant(HEX64.test(String(options.manifestSha256 || "").toLowerCase()), "Exact reviewed manifest SHA-256 required");
  const manifestPath = withinRoot(root, options.manifestPath, "config/retailers/");
  const manifestBytes = readFile(manifestPath);
  invariant(normalizedManifestSha(manifestBytes) === options.manifestSha256.toLowerCase(), "Reviewed manifest SHA-256 mismatch");
  const manifest = JSON.parse(manifestBytes);
  const profile = validateManifest(manifest, options.profileId);
  invariant(sha256(sourceBytes) === profile.csv_sha256, "Reviewed CSV SHA-256 mismatch");
  if (manifest.kind !== REVIEWED_V3_KIND) return { manifest, profile, manifestPath };
  const artifactPath = withinRoot(root, profile.artifact_path, "tmp/retailer-feeds/");
  const artifactBytes = readFile(artifactPath);
  invariant(sha256(artifactBytes) === profile.artifact_sha256, "Reviewed artifact SHA-256 mismatch");
  const artifact = normalizeNumbersToDecimalStrings(JSON.parse(artifactBytes));
  invariant(typeof artifact.run_id === "string" && artifact.run_id, "Reviewed V3 artifact run ID missing");
  return { manifest, profile, manifestPath, artifactPath, artifact };
}

module.exports = { actionCounts, loadReviewedPackage, loadReviewedPackageScope, loadReviewedSourceProfile, normalizedManifestSha, planFingerprint, sha256, usesProductCountForDefaultVariant, validateManifest, validatePlan };
