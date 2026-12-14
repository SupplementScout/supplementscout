const { cataloguePolicyDecision } = require("../feed-variant-guards");
const { actionForChanges, deltasForChanges, sumDeltas } = require("./action-contract");
const { fingerprint, sortRows } = require("./artifacts");
const { migrationBinding } = require("../environment-migrations");
const confirmedPriceConfiguration = require("../../../config/retailer-confirmed-price-policy.json");

function confirmedPriceRegistrationAllowed(retailer, versions) {
  const id = String(retailer.retailer_id ?? retailer.id ?? "");
  const profile = confirmedPriceConfiguration.retailers[id];
  const migration = profile?.registration_price_proof_migration;
  return confirmedPriceConfiguration.enabled === true
    && confirmedPriceConfiguration.enabled_retailer_ids.includes(id)
    && profile?.slug === (retailer.retailer_slug ?? retailer.slug)
    && profile?.adapter === "mixed-batch"
    && typeof migration === "string"
    && (versions ?? migrationBinding("PRODUCTION").versions).includes(migration);
}

function confirmedPricePolicyFor(retailer, target = "production", adapter = "mixed-batch") {
  if (confirmedPriceConfiguration.enabled !== true || target !== "production") return null;
  const id = String(retailer.retailer_id ?? retailer.id ?? retailer.retailer?.id ?? "");
  if (!Array.isArray(confirmedPriceConfiguration.enabled_retailer_ids)) throw new Error("CONFIRMED_PRICE_POLICY_INVALID");
  const slug = retailer.retailer_slug ?? retailer.slug ?? retailer.retailer?.slug;
  const staged = confirmedPriceConfiguration.retailers_pending_activation?.[id];
  const profile = adapter === "atomic-offer" || confirmedPriceConfiguration.enabled_retailer_ids.includes(id)
    ? confirmedPriceConfiguration.retailers[id]
    : staged && migrationBinding("PRODUCTION").versions.includes(staged.migration) ? staged : null;
  if (!profile || profile.adapter !== adapter) return null;
  const rules = confirmedPriceConfiguration.rules;
  if (confirmedPriceConfiguration.schema_version !== 1 || profile.slug !== slug
    || rules.kind !== "ordinary-price-only-v1" || rules.currency !== "GBP"
    || !Number.isInteger(rules.maximum_relative_change_basis_points) || rules.maximum_relative_change_basis_points <= 0
    || rules.maximum_relative_change_basis_points > 10000
    || !Number.isSafeInteger(rules.maximum_absolute_change_pence) || rules.maximum_absolute_change_pence <= 0
    || rules.unchanged_stock !== true || rules.unchanged_shipping !== true) {
    throw new Error("CONFIRMED_PRICE_POLICY_INVALID");
  }
  let registrationLimits;
  if (profile.registration_price_policy !== undefined && !confirmedPriceRegistrationAllowed({ id, slug })) {
    if (!/^[a-z][a-z-]+-offer-sync$/.test(profile.registration_price_policy)) throw new Error("CONFIRMED_PRICE_POLICY_INVALID");
    const registration = require(`../../../config/retailers/${profile.registration_price_policy}.json`);
    const relative = registration.policy?.maximum_price_change_ratio * 10000;
    const absolute = money(registration.policy?.maximum_price_change_absolute_gbp);
    if (String(registration.retailer_id) !== id || registration.retailer_slug !== slug
      || !Number.isSafeInteger(relative) || relative <= 0
      || !Number.isSafeInteger(absolute) || absolute <= 0) throw new Error("CONFIRMED_PRICE_POLICY_INVALID");
    registrationLimits = Object.freeze({ maximum_relative_change_basis_points: relative, maximum_absolute_change_pence: absolute });
  }
  // The SQL proof still binds the common rule. Registration limits only narrow
  // qualification and come from the existing trusted retailer policy.
  return { ...rules, policy_fingerprint: fingerprint(rules),
    ...(registrationLimits ? { registration_price_limits: registrationLimits } : {}) };
}

function confirmedSeasonalPricesAllowed(retailer, target, versions) {
  const id = String(retailer.retailer_id ?? retailer.id ?? "");
  const profile = confirmedPriceConfiguration.retailers[id];
  const migration = profile?.seasonal_price_migration;
  return Boolean(typeof migration === "string" && confirmedPricePolicyFor(retailer, target)
    && (versions ?? migrationBinding("PRODUCTION").versions).includes(migration));
}

function confirmedPriceOnlyRow(row, policy, seasonal = null) {
  if (!policy) return false;
  const { policy_fingerprint, registration_price_limits: registrationLimits, ...rules } = policy;
  if (policy_fingerprint !== fingerprint(confirmedPriceConfiguration.rules)
    || fingerprint(rules) !== policy_fingerprint) return false;
  if (row.reason && !["HARD_PRICE_ANOMALY", "MASS_PRICE", "MASS_CHANGE"].includes(row.reason)) return false;
  if (!(row.action === "UPDATE_PRICE" || row.reason === "HARD_PRICE_ANOMALY")) return false;
  const before = row.target, after = row.source;
  if (!before || !after || before.external_product_id == null || before.external_variant_id == null
    || String(before.external_product_id) === "" || String(before.external_variant_id) === ""
    || String(before.external_product_id) !== String(after.external_product_id)
    || String(before.external_variant_id) !== String(after.external_variant_id)
    || typeof before.in_stock !== "boolean" || before.in_stock !== after.in_stock
    || row.changed_fields?.stock === true || row.changed_fields?.url === true) return false;
  const decimal = value => /^\d+(?:\.\d{1,2})?$/.test(String(value ?? "")) && Number.isSafeInteger(money(value));
  if (![before.price, after.price, before.shipping_cost, after.shipping_cost].every(decimal)
    || money(before.price) <= 0 || money(after.price) <= 0
    || money(before.shipping_cost) !== money(after.shipping_cost)) return false;
  if (registrationLimits && (!Number.isSafeInteger(registrationLimits.maximum_relative_change_basis_points)
    || registrationLimits.maximum_relative_change_basis_points <= 0
    || !Number.isSafeInteger(registrationLimits.maximum_absolute_change_pence)
    || registrationLimits.maximum_absolute_change_pence <= 0)) return false;
  const relative = Math.min(policy.maximum_relative_change_basis_points,
    registrationLimits?.maximum_relative_change_basis_points ?? policy.maximum_relative_change_basis_points);
  const absolute = Math.min(policy.maximum_absolute_change_pence,
    registrationLimits?.maximum_absolute_change_pence ?? policy.maximum_absolute_change_pence);
  const previous = money(before.price), current = money(after.price);
  const difference = Math.abs(current - previous);
  if (difference === 0 || difference >= absolute) return false;
  if (BigInt(difference) * 10000n < BigInt(previous) * BigInt(relative)) return true;
  if (!seasonal || seasonal.offer_id !== String(row.offer_id) || before.in_stock !== true
    || seasonal.external_product_id !== String(before.external_product_id)
    || seasonal.external_variant_id !== String(before.external_variant_id)
    || String(seasonal.retailer_product_id) !== String(row.retailer_product_id)
    || !decimal(seasonal.shipping_cost) || money(seasonal.shipping_cost) !== money(before.shipping_cost)) return false;
  const { evidence_sha256, kind, regular_pence: regular, discount_pence: discount, ...rest } = seasonal;
  if (!Number.isSafeInteger(discount) || !Number.isSafeInteger(regular)
    || discount <= 0 || regular <= discount || BigInt(discount) * 2n < BigInt(regular)
    || evidence_sha256 !== fingerprint({ ...rest, kind, regular_pence: regular, discount_pence: discount })) return false;
  return (kind === "discount" && previous === regular && current === discount)
    || (kind === "return-to-regular" && previous === discount && current === regular);
}

function ordinaryPriceOnlyOfferIds(classification, policy, records = []) {
  return confirmedPriceOnlyOfferIds(classification, policy, records);
}

function confirmedPriceOnlyOfferIds(classification, policy, records = [], seasonalEvidence = []) {
  const rows = [...(classification.rows || []), ...(classification.quarantined_rows || [])];
  const seasonal = new Map(seasonalEvidence.map(proof => [proof.offer_id, proof]));
  if (seasonal.size !== seasonalEvidence.length) throw new Error("CONFIRMED_PRICE_SCOPE_DUPLICATE");
  const eligible = rows.filter(row => confirmedPriceOnlyRow(row, policy, seasonal.get(String(row.offer_id))));
  const selected = new Set(eligible.map(row => String(row.offer_id)));
  if (selected.size !== eligible.length) throw new Error("CONFIRMED_PRICE_SCOPE_DUPLICATE");
  const recordById = new Map(records.map(record => [String(record.offer.id), record]));
  const group = id => {
    const record = recordById.get(String(id));
    return record ? `${record.mapping.product_id}:${record.mapping.product_variant_id}` : null;
  };
  const heldGroups = new Set(rows.filter(row => !selected.has(String(row.offer_id)) && row.action !== "VERIFY_NO_CHANGE")
    .map(row => group(row.offer_id)).filter(Boolean));
  return [...selected].filter(id => !heldGroups.has(group(id))).sort((a, b) => Number(a) - Number(b));
}

function qualifySeasonalPriceQuote(target, first) {
  if (!first
    || target.in_stock !== true || first.currency !== "GBP"
    || first.external_product_id !== String(target.external_product_id)
    || first.external_variant_id !== String(target.external_variant_id)
    || !/^[a-f0-9]{64}$/.test(first.identity_sha256 || "")
    || first.identity_sha256 !== target.source_identity_sha256) return null;
  const parsePence = value => /^\d+(?:\.\d{1,2})?$/.test(String(value ?? "")) && Number.isSafeInteger(money(value))
    ? money(value) : null;
  const before = parsePence(target.price);
  const charged = parsePence(first.price);
  const regular = parsePence(first.regular_price);
  const sale = first.sale_price === null ? null : parsePence(first.sale_price);
  const shipping = parsePence(first.shipping_cost);
  if (!(before > 0 && charged > 0 && regular > 0) || shipping === null
    || shipping !== parsePence(target.shipping_cost) || before === charged) return null;
  const discount = before === regular && charged === sale;
  const returnToRegular = charged === regular && first.sale_price === null;
  if (!discount && !returnToRegular) return null;
  const discounted = discount ? charged : before;
  if (discounted >= regular || BigInt(discounted) * 2n < BigInt(regular)) return null;
  return {
    offer_id: String(target.offer_id),
    kind: discount ? "discount" : "return-to-regular",
    regular_pence: regular,
    discount_pence: discounted,
    quote_sha256: fingerprint(first),
  };
}

function qualifySeasonalPricePair(target, first, second) {
  if (!first || !second || fingerprint(first) !== fingerprint(second)) return null;
  return qualifySeasonalPriceQuote(target, first);
}

const EXECUTABLE_ACTIONS = Object.freeze([
  "VERIFY_NO_CHANGE",
  "UPDATE_PRICE",
  "UPDATE_STOCK",
  "UPDATE_PRICE_AND_STOCK",
  "UPDATE_URL",
  "UPDATE_PRICE_STOCK_URL",
]);

const money = (value) => Math.round(Number(value) * 100);
const identityValue = (value) => value == null || String(value).trim() === "" ? null : String(value);
function canonicalVariantUrl(baseUrl, productHandle, variantId) { const url = new URL(`/products/${productHandle}`, baseUrl); url.searchParams.set("variant", String(variantId)); return url.href; }
function block(reason, detail = {}) { return { state: "BLOCKED", action: reason === "IDENTITY_DRIFT" ? "BLOCK_IDENTITY_DRIFT" : "BLOCK_SOURCE_ANOMALY", reason, detail }; }

function sourceRecordFailure(source, target, policy) {
  const validation = source.source_validation;
  if (!policy.require_source_identity && validation === undefined) return null;
  if (!validation || validation.status !== "VALID" || !Array.isArray(validation.errors) || validation.errors.length
    || !/^\d+\.\d{2}$/.test(source.price || "") || Number(source.price) <= 0
    || !/^\d+\.\d{2}$/.test(source.shipping_cost || "")
    || !/^\d+\.\d{2}$/.test(source.total_price || "")
    || ![source.price, source.shipping_cost, source.total_price].every(value => Number.isSafeInteger(money(value)))
    || money(source.total_price) !== money(source.price) + money(source.shipping_cost)) return "SOURCE_RECORD_INVALID";
  if (validation.identity_status === "DRIFT") return "SOURCE_IDENTITY_DRIFT";
  if (policy.require_source_identity && (validation.identity_status !== "VERIFIED"
    || !/^[0-9a-f]{64}$/.test(target.source_identity_sha256 || "")
    || validation.expected_identity_sha256 !== target.source_identity_sha256
    || validation.observed_identity_sha256 !== target.source_identity_sha256
    || !source.source_identity || fingerprint(source.source_identity) !== target.source_identity_sha256
    || !Array.isArray(validation.changed_identity_fields) || validation.changed_identity_fields.length
    || identityValue(source.external_gtin) !== identityValue(target.external_gtin))) return "SOURCE_IDENTITY_DRIFT";
  return null;
}

function sourceReviewRow(target, source, reason, capturedAt) {
  const identity = reason === "SOURCE_IDENTITY_DRIFT" || reason === "CANONICAL_IDENTITY_CONFLICT";
  const changed = { price: false, stock: false, url: false, blocked: true };
  return {
    offer_id: String(target.offer_id), retailer_product_id: String(target.retailer_product_id),
    external_product_id: String(target.external_product_id), external_variant_id: String(target.external_variant_id),
    action: identity ? "BLOCK_IDENTITY_DRIFT" : "BLOCK_SOURCE_ANOMALY", reason, changed_fields: changed,
    source_captured_at: capturedAt, source, target,
    source_record_evidence: { ...(target.canonical_identity_conflict ? { canonical_identity: target.canonical_identity_conflict } : {}), validation: source.source_validation || null, external_gtin: source.external_gtin ?? null,
      expected_external_gtin: target.external_gtin ?? null, expected_identity_sha256: target.source_identity_sha256 || null,
      expected_identity: target.source_identity || null, observed_identity: source.source_identity || null,
      expected_offer: { price: target.price, shipping_cost: target.shipping_cost, total_price: target.total_price, in_stock: target.in_stock, url: target.external_url },
      observed_offer: { price: source.price ?? null, shipping_cost: source.shipping_cost ?? null, total_price: source.total_price ?? null, in_stock: source.in_stock ?? null, url: source.url ?? null } },
    expected_deltas: deltasForChanges(changed, { shippingChanged: false, totalChanged: false }),
  };
}

function guardResult(guard, changed, total, threshold, comparison) {
  const ratio = total === 0 ? 0 : changed / total;
  const blocked = comparison === ">=" ? ratio >= threshold : ratio > threshold;
  return { guard, total, changed, ratio, threshold, comparison, result: blocked ? "BLOCK" : "PASS" };
}

function availabilityCalibration(rows, policy, missingRows = []) {
  const families = new Map();
  let previouslyAvailable = 0;
  let newUnavailable = 0;
  let restocked = 0;
  let unavailable = 0;
  const scopeSize = rows.length + missingRows.length;
  if (rows.length === 0 || scopeSize !== policy.required_matched_offers
    || (missingRows.length && !(rows.length / scopeSize >= policy.full_snapshot_minimum_source_count_ratio))) {
    return { result: "INCOMPLETE_SCOPE" };
  }
  for (const { target, source, external_product_id: familyId } of rows) {
    if (!familyId || typeof target?.in_stock !== "boolean" || typeof source?.in_stock !== "boolean") {
      return { result: "INCOMPLETE_SCOPE" };
    }
    if (!source.in_stock) unavailable += 1;
    if (!target.in_stock) {
      if (source.in_stock) restocked += 1;
      continue;
    }
    const family = families.get(familyId) || { previously_available: 0, newly_unavailable: 0 };
    previouslyAvailable += 1;
    family.previously_available += 1;
    if (!source.in_stock) {
      newUnavailable += 1;
      family.newly_unavailable += 1;
    }
    families.set(familyId, family);
  }
  // Missing variants stay in review. Count their worst case only for the
  // catalogue brakes and withhold new OOS transitions in their own families.
  let missingPreviouslyAvailable = 0;
  const incompleteFamilies = new Set();
  for (const row of missingRows) {
    if (!row.external_product_id || typeof row.target?.in_stock !== "boolean"
      || row.reason !== "SOURCE_VARIANT_MISSING" || row.source !== null) {
      return { result: "INCOMPLETE_SCOPE" };
    }
    incompleteFamilies.add(row.external_product_id);
    if (!row.target.in_stock) continue;
    missingPreviouslyAvailable += 1;
    const family = families.get(row.external_product_id);
    if (family) family.previously_available += 1;
  }
  previouslyAvailable += missingPreviouslyAvailable;
  const netIncrease = newUnavailable - restocked;
  const maximumNewUnavailable = newUnavailable + missingPreviouslyAvailable;
  const reasons = [];
  const grossThreshold = Math.max(policy.mass_oos_block_count, Math.ceil(previouslyAvailable / 100));
  if (newUnavailable > 0 && maximumNewUnavailable >= grossThreshold) reasons.push("GROSS_OOS");
  if (newUnavailable > 0 && (maximumNewUnavailable - restocked) / scopeSize > policy.maximum_oos_increase_percentage_points) reasons.push("NET_OOS");
  if (newUnavailable > 0 && (unavailable + missingRows.length) / scopeSize > policy.maximum_total_oos_ratio) reasons.push("TOTAL_OOS");
  const concentratedFamilies = [...families].filter(([, family]) => family.newly_unavailable >= 2
    && family.newly_unavailable * 2 >= family.previously_available)
    .map(([external_product_id, family]) => ({ external_product_id, ...family }));
  if (concentratedFamilies.length || [...incompleteFamilies].some(id => families.get(id)?.newly_unavailable > 0)) {
    reasons.push("PRODUCT_FAMILY_OOS");
  }
  return {
    result: reasons.length ? "REVIEW" : "PASS",
    reasons,
    matched: rows.length,
    previously_available: previouslyAvailable,
    newly_unavailable: newUnavailable,
    restocked,
    unavailable,
    net_increase: netIncrease,
    gross_threshold: grossThreshold,
    concentrated_families: concentratedFamilies,
    ...(missingRows.length ? {
      missing_offer_ids: missingRows.map(row => String(row.offer_id)),
      incomplete_families: [...incompleteFamilies],
      worst_case_newly_unavailable: maximumNewUnavailable,
      worst_case_net_increase: maximumNewUnavailable - restocked,
      worst_case_unavailable: unavailable + missingRows.length,
    } : {}),
  };
}

function buildGuardEvidence(rows, policy, guardScope = {}) {
  const scopeName = String(guardScope.name || "RETAILER_OFFER_SYNC").trim();
  if (!scopeName) throw new Error("guard scope name is required");
  const scopeRowIds = rows.map((row) => String(row.offer_id));
  if (new Set(scopeRowIds).size !== rows.length) throw new Error("guard evidence contains duplicate row IDs");
  const actionCounts = Object.fromEntries(EXECUTABLE_ACTIONS.map((action) => [
    action,
    rows.filter((row) => row.action === action).length,
  ]));
  const reconciledTotal = Object.values(actionCounts).reduce((sum, count) => sum + count, 0);
  if (reconciledTotal !== rows.length) throw new Error("guard evidence action counts do not reconcile");
  const noChange = actionCounts.VERIFY_NO_CHANGE;
  const changed = rows.length - noChange;
  if (rows.every((row) => row.action === "VERIFY_NO_CHANGE") && changed !== 0) {
    throw new Error("all-no-change guard scope has a non-zero changed count");
  }
  const priceChanged = rows.filter((row) => row.changed_fields.price).length;
  const newOos = rows.filter((row) => row.target.in_stock && !row.source.in_stock).length;
  const totalOos = rows.filter((row) => !row.source.in_stock).length;
  const previousOos = rows.filter((row) => !row.target.in_stock).length;
  const oosIncrease = totalOos - previousOos;
  const changedGuard = guardResult(
    "MASS_CHANGE",
    changed,
    rows.length,
    policy.maximum_changed_record_ratio,
    ">",
  );
  const priceGuard = guardResult(
    "MASS_PRICE",
    priceChanged,
    rows.length,
    policy.mass_price_change_block_ratio,
    ">=",
  );
  const oosChecks = [
    {
      metric: "new_oos_count",
      total: rows.length,
      changed: newOos,
      ratio: rows.length === 0 ? 0 : newOos / rows.length,
      threshold: policy.mass_oos_block_count,
      comparison: ">= WITH NET OOS INCREASE",
      net_oos_increase: oosIncrease,
      result: newOos >= policy.mass_oos_block_count && oosIncrease > 0 ? "BLOCK" : "PASS",
    },
    {
      metric: "total_oos_ratio",
      total: rows.length,
      changed: totalOos,
      ratio: rows.length === 0 ? 0 : totalOos / rows.length,
      threshold: policy.maximum_total_oos_ratio,
      comparison: ">",
      result: rows.length > 0 && totalOos / rows.length > policy.maximum_total_oos_ratio ? "BLOCK" : "PASS",
    },
    {
      metric: "oos_increase_ratio",
      total: rows.length,
      changed: oosIncrease,
      ratio: rows.length === 0 ? 0 : oosIncrease / rows.length,
      threshold: policy.maximum_oos_increase_percentage_points,
      comparison: ">",
      result: rows.length > 0 && oosIncrease / rows.length > policy.maximum_oos_increase_percentage_points ? "BLOCK" : "PASS",
    },
  ];
  const massOosBlocked = newOos > 0 && oosChecks.some((check) => check.result === "BLOCK");
  return {
    scope_name: scopeName,
    retailer: guardScope.retailer || null,
    scope_row_ids: scopeRowIds,
    total: rows.length,
    no_change: noChange,
    changed,
    changed_ratio: rows.length === 0 ? 0 : changed / rows.length,
    action_counts: actionCounts,
    blocked_rows: 0,
    reconciled_total: reconciledTotal,
    reconciled: true,
    current_oos: totalOos,
    previous_oos: previousOos,
    new_oos: newOos,
    oos_increase: oosIncrease,
    guards: [
      {
        guard: "MASS_OOS",
        total: rows.length,
        changed: newOos,
        ratio: rows.length === 0 ? 0 : newOos / rows.length,
        threshold: {
          new_oos_count: policy.mass_oos_block_count,
          total_oos_ratio: policy.maximum_total_oos_ratio,
          oos_increase_ratio: policy.maximum_oos_increase_percentage_points,
        },
        comparison: "COMPOSITE",
        result: massOosBlocked ? "BLOCK" : "PASS",
        checks: oosChecks,
      },
      changedGuard,
      priceGuard,
    ],
  };
}

function aggregateBlock(reason, detail, rows, guardEvidence, availability) {
  const expectedDeltas = sumDeltas(rows);
  return {
    ...block(reason, detail),
    rows,
    expected_deltas: expectedDeltas,
    guard_evidence: guardEvidence,
    availability_calibration: availability,
  };
}

function classifyExistingOffers({ targets, sourceVariants, policy, sourceCapturedAt, now = new Date(), sourceProductCount, previousSourceProductCount, guardScope, reviewedPriceAnomalyOfferIds = [], quarantineUnsafeRows = false, enforceProportionalStock = false }) {
  const captured = new Date(sourceCapturedAt);
  const age = now.getTime() - captured.getTime();
  if (!Number.isFinite(captured.getTime()) || age > policy.source_freshness_hours * 3600000 || age < -policy.future_clock_skew_minutes * 60000) return block("SOURCE_FRESHNESS");
  if (previousSourceProductCount && sourceProductCount / previousSourceProductCount < policy.full_snapshot_minimum_source_count_ratio) return block("SOURCE_COLLAPSE");
  const byVariant = new Map();
  for (const row of sourceVariants) { const key = String(row.external_variant_id); if (!byVariant.has(key)) byVariant.set(key, []); byVariant.get(key).push(row); }
  if (targets.length !== policy.required_matched_offers) return block("TARGET_MANIFEST_COVERAGE", { expected: policy.required_matched_offers, actual: targets.length });
  const rows = [];
  const quarantinedRows = [];
  const reviewedPriceIds = new Set(reviewedPriceAnomalyOfferIds.map(String));
  const usedReviewedPriceIds = new Set();
  for (const target of sortRows(targets)) {
    const candidates = byVariant.get(String(target.external_variant_id)) || [];
    if (candidates.length === 0 && quarantineUnsafeRows) {
      quarantinedRows.push({
        offer_id: String(target.offer_id),
        retailer_product_id: String(target.retailer_product_id),
        external_product_id: String(target.external_product_id),
        external_variant_id: String(target.external_variant_id),
        action: "BLOCK_SOURCE_ANOMALY",
        reason: "SOURCE_VARIANT_MISSING",
        changed_fields: { price: false, stock: false, url: false, blocked: true },
        source_captured_at: sourceCapturedAt,
        source: null,
        target,
        expected_deltas: deltasForChanges({ price: false, stock: false, url: false, blocked: true }, { shippingChanged: false, totalChanged: false }),
      });
      continue;
    }
    if (candidates.length !== 1) return block("IDENTITY_DRIFT", { offer_id: target.offer_id, matches: candidates.length });
    const source = candidates[0];
    if (String(source.external_product_id) !== String(target.external_product_id)) return block("IDENTITY_DRIFT", { offer_id: target.offer_id });
    if (!policy.ignore_source_sku && identityValue(source.external_sku) !== identityValue(target.external_sku)) return block("IDENTITY_DRIFT", { offer_id: target.offer_id, field: "external_sku" });
    const catalogueDecision = cataloguePolicyDecision({
      product_name: source.product_name || source.title,
      external_name: source.external_name || target.external_name,
      evidence_name: target.product_name || target.canonical_product_name,
      description: source.description,
      ingredients: source.ingredients,
      raw_category: source.raw_category,
    });
    const policyCode = catalogueDecision?.code || source.catalogue_policy_code;
    if (policyCode) {
      if (quarantineUnsafeRows && policyCode === "DEFER_INGREDIENT_REVIEW"
        && (!source.catalogue_policy_code || source.catalogue_policy_code === policyCode)) {
        const review = sourceReviewRow(target, source, "CATALOGUE_POLICY_DEFERRED", sourceCapturedAt);
        review.source_record_evidence.catalogue_policy_code = policyCode;
        quarantinedRows.push(review);
        continue;
      }
      return block("CATALOGUE_POLICY_SCOPE_BLOCKED", { offer_id: target.offer_id, policy_code: policyCode });
    }
    const unknownStock = typeof source.in_stock !== "boolean";
    const invalidSource = unknownStock ? "SOURCE_RECORD_INVALID" : sourceRecordFailure(source, target, policy);
    if (invalidSource) {
      if (!quarantineUnsafeRows) {
        const failure = block(invalidSource, { offer_id: target.offer_id });
        if (unknownStock) failure.availability_calibration = { result: "INCOMPLETE_SCOPE" };
        return failure;
      }
      quarantinedRows.push(sourceReviewRow(target, source, invalidSource, sourceCapturedAt));
      continue;
    }
    if (target.canonical_identity_conflict) {
      if (!quarantineUnsafeRows) return block("CANONICAL_IDENTITY_CONFLICT", { offer_id: target.offer_id });
      quarantinedRows.push(sourceReviewRow(target, source, "CANONICAL_IDENTITY_CONFLICT", sourceCapturedAt));
      continue;
    }
    let sourceUrl;
    try {
      sourceUrl = policy.preserve_existing_urls
        ? new URL(target.url).href
        : policy.source_url_mode === "provided"
          ? new URL(source.url).href
          : canonicalVariantUrl(policy.store_url, source.product_handle, source.external_variant_id);
      if (policy.preserve_existing_urls) {
        const directHost = new URL(target.external_url).hostname.toLowerCase().replace(/^www\./, "");
        const storeHost = new URL(policy.store_url).hostname.toLowerCase().replace(/^www\./, "");
        const offerHost = new URL(target.url).hostname.toLowerCase().replace(/^www\./, "");
        const allowedOfferHosts = new Set((policy.allowed_existing_offer_hosts || []).map((value) => String(value).toLowerCase().replace(/^www\./, "")));
        if (directHost !== storeHost || !allowedOfferHosts.has(offerHost)) return block("INVALID_URL_DOMAIN");
      }
    } catch { return block("INVALID_URL"); }
    const allowedHosts = new Set((policy.allowed_url_hosts || [new URL(policy.store_url).hostname]).map((value) => String(value).toLowerCase().replace(/^www\./, "")));
    if (!policy.preserve_existing_urls && !allowedHosts.has(new URL(sourceUrl).hostname.toLowerCase().replace(/^www\./, ""))) return block("INVALID_URL_DOMAIN");
    const numericSourcePrice = Number(source.price);
    if (!Number.isFinite(numericSourcePrice) || numericSourcePrice <= 0) {
      if (!quarantineUnsafeRows) return block("INVALID_PRICE", { offer_id: target.offer_id });
      quarantinedRows.push({
        offer_id: String(target.offer_id),
        retailer_product_id: String(target.retailer_product_id),
        external_product_id: String(target.external_product_id),
        external_variant_id: String(target.external_variant_id),
        action: "BLOCK_SOURCE_ANOMALY",
        reason: "INVALID_PRICE",
        changed_fields: { price: true, stock: false, url: false, blocked: true },
        source_captured_at: sourceCapturedAt,
        source: {
          external_product_id: String(source.external_product_id), external_variant_id: String(source.external_variant_id), external_sku: identityValue(source.external_sku),
          product_handle: source.product_handle, price: String(source.price), shipping_cost: source.shipping_cost, in_stock: Boolean(source.in_stock),
        },
        target,
        expected_deltas: deltasForChanges({ price: true, stock: false, url: false, blocked: true }, { shippingChanged: false, totalChanged: false }),
      });
      continue;
    }
    const price = money(source.price) !== money(target.price);
    const stock = Boolean(source.in_stock) !== Boolean(target.in_stock);
    const url = policy.preserve_existing_urls ? false : sourceUrl !== target.url || sourceUrl !== target.external_url;
    const shipping = source.shipping_cost !== target.shipping_cost;
    const totalChanged = source.total_price === undefined
      ? price
      : identityValue(source.total_price) !== identityValue(target.total_price);
    if (shipping && (!price || policy.require_unchanged_shipping)) {
      if (!quarantineUnsafeRows || !policy.quarantine_shipping_policy_drift) return block("SHIPPING_POLICY_DRIFT", { offer_id: target.offer_id });
      quarantinedRows.push(sourceReviewRow(target, source, "SHIPPING_POLICY_DRIFT", sourceCapturedAt));
      continue;
    }
    const absolute = Math.abs(money(source.price) - money(target.price)) / 100;
    const ratio = Math.abs(money(source.price) - money(target.price)) / Math.max(1, money(target.price));
    if (price && (ratio >= policy.per_row_price_hard_block_ratio || absolute >= Number(policy.per_row_price_hard_block_absolute_gbp))) {
      if (!reviewedPriceIds.has(String(target.offer_id))) {
        if (!quarantineUnsafeRows) return block("HARD_PRICE_ANOMALY", { offer_id: target.offer_id });
        if (policy.require_source_identity) {
          quarantinedRows.push(sourceReviewRow(target, source, "HARD_PRICE_ANOMALY", sourceCapturedAt));
          continue;
        }
        quarantinedRows.push({
          offer_id: String(target.offer_id),
          retailer_product_id: String(target.retailer_product_id),
          external_product_id: String(target.external_product_id),
          external_variant_id: String(target.external_variant_id),
          action: "BLOCK_SOURCE_ANOMALY",
          reason: "HARD_PRICE_ANOMALY",
          changed_fields: { price, stock, url, blocked: true },
          source_captured_at: sourceCapturedAt,
          source: {
            external_product_id: String(source.external_product_id), external_variant_id: String(source.external_variant_id), external_sku: identityValue(source.external_sku),
            product_handle: source.product_handle, price: String(source.price), shipping_cost: source.shipping_cost, in_stock: Boolean(source.in_stock),
          },
          target,
          expected_deltas: deltasForChanges({ price, stock, url, blocked: true }, { shippingChanged: source.shipping_cost !== target.shipping_cost, totalChanged }),
        });
        continue;
      }
      usedReviewedPriceIds.add(String(target.offer_id));
    }
    const changed_fields = { price, stock, url, blocked: false };
    const semanticSource = {
      external_product_id: String(source.external_product_id), external_variant_id: String(source.external_variant_id), external_sku: identityValue(source.external_sku),
      product_handle: source.product_handle, price: String(source.price), shipping_cost: source.shipping_cost, in_stock: Boolean(source.in_stock),
    };
    rows.push({ offer_id: String(target.offer_id), retailer_product_id: String(target.retailer_product_id), external_product_id: String(target.external_product_id), external_variant_id: String(target.external_variant_id), action: actionForChanges(changed_fields), changed_fields, source_captured_at: sourceCapturedAt, source: semanticSource, target, expected_deltas: deltasForChanges(changed_fields, { shippingChanged: source.shipping_cost !== target.shipping_cost, totalChanged }) });
  }
  if (usedReviewedPriceIds.size !== reviewedPriceIds.size) return block("REVIEWED_PRICE_SCOPE_MISMATCH", { requested_offer_ids: [...reviewedPriceIds], observed_offer_ids: [...usedReviewedPriceIds] });
  const guardEvidence = buildGuardEvidence(rows, policy, guardScope);
  const proportionalEnabled = enforceProportionalStock && policy.proportional_stock_availability === "confirmed-catalogue-stock-v1";
  const availability = availabilityCalibration(rows.map(row => ({
    external_product_id: row.external_product_id,
    target: row.target,
    source: byVariant.get(row.external_variant_id)[0],
  })), policy, proportionalEnabled ? quarantinedRows : []);
  const massOos = guardEvidence.guards.find((guard) => guard.guard === "MASS_OOS");
  const massChange = guardEvidence.guards.find((guard) => guard.guard === "MASS_CHANGE");
  const massPrice = guardEvidence.guards.find((guard) => guard.guard === "MASS_PRICE");
  const proportionalStockReview = proportionalEnabled && availability.result === "REVIEW";
  if (massOos.result === "BLOCK" || proportionalStockReview) return { ...aggregateBlock("MASS_OOS", { new_oos: guardEvidence.new_oos, total_oos: guardEvidence.current_oos, previous_oos: guardEvidence.previous_oos, oos_increase: guardEvidence.oos_increase }, rows, guardEvidence, availability), quarantined_rows: quarantinedRows };
  if (massChange.result === "BLOCK") return { ...aggregateBlock("MASS_CHANGE", { changed: guardEvidence.changed }, rows, guardEvidence, availability), quarantined_rows: quarantinedRows };
  if (massPrice.result === "BLOCK") return { ...aggregateBlock("MASS_PRICE", { price_changed: massPrice.changed }, rows, guardEvidence, availability), quarantined_rows: quarantinedRows };
  const result = { state: quarantinedRows.length ? "DRY_RUN_READY_WITH_REVIEW" : "DRY_RUN_READY", rows, quarantined_rows: quarantinedRows, expected_deltas: sumDeltas(rows), guard_evidence: guardEvidence, availability_calibration: availability };
  return {
    ...result,
    action_manifest_fingerprint: fingerprint({
      state: result.state,
      rows: result.rows,
      expected_deltas: result.expected_deltas,
    }),
  };
}

function partitionExecutableRows(classification, { approvedOfferIds } = {}) {
  if (!classification || !Array.isArray(classification.rows) || !Array.isArray(classification.quarantined_rows)) {
    throw new Error("CLASSIFICATION_PARTITION_INVALID");
  }
  const reviewOfferIds = new Set();
  for (const row of classification.quarantined_rows) {
    const offerId = String(row?.offer_id || "");
    if (!offerId || reviewOfferIds.has(offerId)) throw new Error("CLASSIFICATION_REVIEW_SCOPE_INVALID");
    reviewOfferIds.add(offerId);
  }
  const executableRows = classification.rows.filter((row) => !reviewOfferIds.has(String(row.offer_id)));
  if (new Set(executableRows.map((row) => String(row.offer_id))).size !== executableRows.length) {
    throw new Error("CLASSIFICATION_EXECUTION_SCOPE_INVALID");
  }
  if (approvedOfferIds) {
    const approved = new Set(approvedOfferIds.map(String));
    const actual = [...executableRows.map(row => String(row.offer_id)), ...reviewOfferIds];
    if (approved.size !== approvedOfferIds.length || actual.length !== approved.size || actual.some(id => !approved.has(id))) {
      throw new Error("CLASSIFICATION_APPROVED_SCOPE_INCOMPLETE");
    }
  }
  return {
    executable_rows: executableRows,
    review_rows: classification.quarantined_rows,
    review_offer_ids: [...reviewOfferIds],
  };
}

function isolateAggregateRiskRows(classification, {
  confirmedPriceOfferIds = [], confirmedPricePolicy = null, confirmedProportionalStock = false, seasonalPriceEvidence = [],
} = {}) {
  const reason = classification?.reason;
  if (!["MASS_OOS", "MASS_CHANGE", "MASS_PRICE"].includes(reason) || !Array.isArray(classification.rows)) {
    throw new Error("AGGREGATE_RISK_ISOLATION_INVALID");
  }
  const blockedReasons = new Set([reason]);
  for (const guard of classification.guard_evidence?.guards || []) {
    if (["MASS_OOS", "MASS_CHANGE", "MASS_PRICE"].includes(guard?.guard) && guard.result === "BLOCK") blockedReasons.add(guard.guard);
  }
  const confirmed = new Set(confirmedPriceOfferIds.map(String));
  const seasonal = new Map(seasonalPriceEvidence.map(proof => [proof.offer_id, proof]));
  if (confirmed.size !== confirmedPriceOfferIds.length || [...confirmed].some(id => {
    const row = classification.rows.find(item => String(item.offer_id) === id);
    return !row || !confirmedPriceOnlyRow(row, confirmedPricePolicy, seasonal.get(id));
  })) throw new Error("CONFIRMED_PRICE_SCOPE_INVALID");
  const availability = classification.availability_calibration;
  const boundedMissingIds = new Set(availability?.missing_offer_ids || []);
  const missingRows = classification.quarantined_rows || [];
  const proportional = confirmedProportionalStock === true
    && Array.isArray(availability?.reasons)
    && ["PASS", "REVIEW"].includes(availability.result)
    && availability.matched === classification.rows.length
    && availability.newly_unavailable === classification.guard_evidence?.new_oos
    && availability.reasons.every(value => value === "PRODUCT_FAMILY_OOS")
    && (!boundedMissingIds.size || (boundedMissingIds.size === missingRows.length
      && missingRows.every(row => row.reason === "SOURCE_VARIANT_MISSING" && row.source === null
        && boundedMissingIds.has(String(row.offer_id)))));
  const affectedFamilies = new Set(proportional
    ? [...availability.concentrated_families.map(family => family.external_product_id), ...(availability.incomplete_families || [])]
    : []);
  const proportionalStockIds = [];
  const changeGuard = classification.guard_evidence?.guards.find(guard => guard.guard === "MASS_CHANGE");
  if (confirmed.size > 0 && blockedReasons.has("MASS_CHANGE") && Number.isFinite(changeGuard?.threshold)) {
    // Confirmed prices execute in dedicated batches. Check the remaining scope
    // against the same change limit before releasing any of its other changes.
    const remaining = classification.rows.filter(row => !confirmed.has(String(row.offer_id)));
    const changed = remaining.filter(row => row.action !== "VERIFY_NO_CHANGE").length;
    if (guardResult("MASS_CHANGE", changed, remaining.length, changeGuard.threshold, ">").result === "PASS") {
      blockedReasons.delete("MASS_CHANGE");
    }
  }
  const riskReason = (row) => {
    if (blockedReasons.has("MASS_OOS") && Boolean(row.target?.in_stock) && !Boolean(row.source?.in_stock)) {
      if (!proportional || affectedFamilies.has(row.external_product_id) || row.action !== "UPDATE_STOCK") {
        return "MASS_OOS";
      }
      // The original price/change brakes still govern the independent stock row.
      if (!blockedReasons.has("MASS_CHANGE")) proportionalStockIds.push(String(row.offer_id));
    }
    if (confirmed.has(String(row.offer_id))) return null;
    if (blockedReasons.has("MASS_PRICE") && Boolean(row.changed_fields?.price)) return "MASS_PRICE";
    if (blockedReasons.has("MASS_CHANGE") && row.action !== "VERIFY_NO_CHANGE") return "MASS_CHANGE";
    return null;
  };
  const held = classification.rows.map((row) => ({ row, reason: riskReason(row) })).filter((item) => item.reason);
  // An earlier identity guard may already have quarantined the triggering rows.
  if (held.length === 0 && confirmed.size === 0 && proportionalStockIds.length === 0
    && !(classification.quarantined_rows || []).some((row) => riskReason(row))) throw new Error("AGGREGATE_RISK_ISOLATION_EMPTY");
  const heldIds = new Set(held.map(({ row }) => String(row.offer_id)));
  const quarantinedRows = [...(classification.quarantined_rows || []), ...held.map((item) => ({ ...item.row, reason: item.reason }))];
  if (new Set(quarantinedRows.map((row) => String(row.offer_id))).size !== quarantinedRows.length) {
    throw new Error("AGGREGATE_RISK_ISOLATION_OVERLAP");
  }
  return {
    ...classification,
    state: quarantinedRows.length ? "DRY_RUN_READY_WITH_REVIEW" : "DRY_RUN_READY",
    reason: null,
    rows: classification.rows.filter((row) => !heldIds.has(String(row.offer_id))),
    quarantined_rows: quarantinedRows,
    ...(proportionalStockIds.length ? { proportional_stock_offer_ids: proportionalStockIds } : {}),
  };
}

module.exports = { availabilityCalibration, buildGuardEvidence, canonicalVariantUrl, classifyExistingOffers, confirmedPriceOnlyOfferIds, confirmedPricePolicyFor, confirmedPriceRegistrationAllowed, confirmedSeasonalPricesAllowed, ordinaryPriceOnlyOfferIds, isolateAggregateRiskRows, partitionExecutableRows, qualifySeasonalPricePair, qualifySeasonalPriceQuote };
