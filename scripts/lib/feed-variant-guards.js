const { canonicalJson, normalizeDecimalString } = require("./canonical-json");

function parseStrictBoolean(value) {
  return ["true", "1", "yes", "y"].includes(
    String(value || "").trim().toLowerCase()
  );
}

function isProductGtinVerified(row) {
  return parseStrictBoolean(row.product_gtin_verified);
}

function getExternalGtin(row) {
  return String(row.gtin || row.external_gtin || "").trim() || null;
}

function getProductLevelGtin(row, mode = "manual") {
  const gtin = getExternalGtin(row);

  if (!gtin) {
    return null;
  }

  if (mode === "feed" && !isProductGtinVerified(row)) {
    return null;
  }

  return gtin;
}

function normalizeComparableText(value = "") {
  return String(value)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeFlavour(value = "") {
  if (value === null || value === undefined) {
    return null;
  }
  return normalizeComparableText(value) || null;
}

function parseMultipack(value = "") {
  const text = String(value).toLowerCase();
  const match = text.match(
    /\b(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(kg|g|mg|mcg|iu|l|ml)\b/
  );

  if (!match) {
    return null;
  }

  return {
    count: Number(match[1]),
    perUnitSize: parseSize(`${match[2]}${match[3]}`),
  };
}

function parseSize(value = "") {
  const text = String(value).toLowerCase();
  const multipack = parseMultipack(text);

  if (multipack) {
    return {
      ...multipack.perUnitSize,
      perUnit: true,
    };
  }

  const match = text.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|mg|mcg|iu|l|ml|servings?|serves?)\b/);

  if (!match) {
    return null;
  }

  const amount = normalizeDecimalString(match[1].replace(",", "."), "size");
  const unit = match[2];

  if (amount === "0" || amount.startsWith("-")) {
    return null;
  }

  if (unit === "kg") {
    return { value: normalizeDecimalString(`${amount}e3`, "size"), unit: "g", dimension: "mass" };
  }

  if (unit === "mg") {
    return { value: normalizeDecimalString(`${amount}e-3`, "size"), unit: "g", dimension: "mass" };
  }

  if (unit === "mcg") {
    return { value: normalizeDecimalString(`${amount}e-6`, "size"), unit: "g", dimension: "mass" };
  }

  if (unit === "iu") {
    return { value: amount, unit: "iu", dimension: "potency" };
  }

  if (unit === "serving" || unit === "servings" || unit === "serve" || unit === "serves") {
    return { value: amount, unit: "servings", dimension: "count" };
  }

  if (unit === "l") {
    return { value: normalizeDecimalString(`${amount}e3`, "size"), unit: "ml", dimension: "volume" };
  }

  return {
    value: amount,
    unit,
    dimension: unit === "ml" ? "volume" : "mass",
  };
}

function parsePackCount(value = "") {
  const text = String(value).toLowerCase();
  const multipack = parseMultipack(text);

  if (multipack) {
    return multipack.count;
  }

  const boxedPieces = text.match(/^\s*box\s*\(\s*([1-9]\d*)\s*pcs?\s*\)\s*$/);
  if (boxedPieces) return Number.isSafeInteger(Number(boxedPieces[1])) ? Number(boxedPieces[1]) : null;

  const packOfMatch = text.match(/\bpack\s+of\s+(\d+)\b/);

  if (packOfMatch) {
    return Number(packOfMatch[1]);
  }

  const countMatch = text.match(/\b(\d+)\s*(bars?|packs?|packets?|sachets?)\b/);

  if (countMatch) {
    return Number(countMatch[1]);
  }

  if (/\b(single|1)\s*(bar|pack|packet|sachet)\b/.test(text)) {
    return 1;
  }

  return null;
}

function parseProductFormat(value = "") {
  const text = String(value).toLowerCase();

  if (/\b(gummy|gummies)\b/.test(text)) {
    return "gummy";
  }

  if (/\b(sachet|sachets)\b/.test(text)) {
    return "sachet";
  }

  if (
    /\b(accessory|accessories|shakers?|water bottles?|water jugs?|flasks?|cooler cups?|training gloves?|sweat belts?)\b/.test(
      text
    )
  ) {
    return "accessory";
  }

  if (/\bsoft\s*gels?\b/.test(text)) {
    return "softgel";
  }

  if (/\b(capsules?|caps?)\b/.test(text)) {
    return "capsule";
  }

  if (/\b(tablets?|tabs?)\b/.test(text)) {
    return "tablet";
  }

  if (/\bmultivitamins?\b/.test(text)) {
    return "tablet";
  }

  if (
    /\b(liquid|ready\s*to\s*drink|ready[-_\s]*to[-_\s]*drink|drink|shot|litre|liter)\b/.test(text) ||
    /\b\d+(?:[.,]\d+)?\s*ml\b/.test(text)
  ) {
    return "liquid";
  }

  if (/\b(bars?|protein bars?)\b/.test(text)) {
    return "bar";
  }

  if (/\bsnacks?\b/.test(text)) {
    return "snack";
  }

  if (/^spreads?$/.test(text.trim())) {
    return "spread";
  }

  if (/^resins?$/.test(text.trim())) {
    return "resin";
  }

  if (/^packs?$/.test(text.trim())) {
    return "pack";
  }

  if (/\b(powder|whey|protein|isolate|casein|mass gainer|pre workout|creatine)\b/.test(text)) {
    return "powder";
  }

  return null;
}

function parseFlavour(value = "") {
  const text = String(value).toLowerCase();
  const flavours = [
    "vanilla matcha",
    "cookies and cream",
    "cookies & cream",
    "salted caramel",
    "chocolate",
    "vanilla",
    "strawberry",
    "banana",
    "caramel",
    "peanut",
    "coconut",
    "mango",
    "raspberry",
    "orange",
    "lemon",
    "lime",
    "cola",
    "unflavoured",
    "berry",
  ];

  return flavours.find((flavour) => text.includes(flavour)) || null;
}

function parseVariantIdentity(rowOrName) {
  let explicitFlavour = null;
  if (typeof rowOrName !== "string") {
    let externalOptions = rowOrName.external_options;
    if (typeof externalOptions === "string" && externalOptions.trim()) {
      try {
        externalOptions = JSON.parse(externalOptions);
      } catch {
        externalOptions = null;
      }
    }
    if (externalOptions && typeof externalOptions === "object" && !Array.isArray(externalOptions)) {
      const option = Object.entries(externalOptions).find(([name]) =>
        ["flavour", "flavor"].includes(String(name).trim().toLowerCase())
      );
      explicitFlavour = normalizeFlavour(option?.[1]);
    }
    explicitFlavour ||= normalizeFlavour(rowOrName.flavour || rowOrName.flavor);
  }
  const text =
    typeof rowOrName === "string"
      ? rowOrName
      : [
          rowOrName.product_name,
          rowOrName.external_name,
          rowOrName.name,
          rowOrName.description,
          rowOrName.variant,
          rowOrName.flavour,
          rowOrName.flavor,
          rowOrName.size,
          rowOrName.size_unit,
          rowOrName.product_format,
          rowOrName.unit_type,
          rowOrName.evidence_name,
          rowOrName.evidence_size,
          rowOrName.evidence_format,
        ]
          .filter(Boolean)
          .join(" ");

  return {
    flavour: explicitFlavour || parseFlavour(text),
    size: parseSize(text),
    packCount: parsePackCount(text),
    productFormat: parseProductFormat(text),
  };
}

function sizeKey(size) {
  if (!size) {
    return null;
  }

  const unitScope = size.perUnit ? "per-unit" : "total";
  return `${size.dimension}:${normalizeDecimalString(size.value, "size")}:${size.unit}:${unitScope}`;
}

function countedUnitIdentity(value = "") {
  const matches = [...String(value).matchAll(/(?<![\w.,])([1-9]\d*)\s*(?:(?:vegetable|vege|vegi)\s+)?(tablets?|tabs?|capsules?|caps?)\b/gi)];
  if (matches.length !== 1 || !Number.isSafeInteger(Number(matches[0][1]))) return null;
  return { count: Number(matches[0][1]), type: /^tab/i.test(matches[0][2]) ? "tablets" : "capsules" };
}

function productFamilyKey(value = "", brand = "") {
  const format = parseProductFormat(value);
  if (["tablet", "capsule"].includes(format)) {
    // Count is a variant axis; potency, formulation, release and dosage form
    // remain family identity. Do not use the powder mass-stripping rules here.
    let family = normalizeComparableText(String(value)
      .replace(/(?<![\w.,])[1-9]\d*\s*(?=(?:(?:vegetable|vege|vegi)\s+)?(?:tablets?|tabs?|capsules?|caps?)\b)/gi, "")
      .replace(/\b(\d+(?:[.,]\d+)?)\s*(mg|mcg|µg|μg|iu)\b/gi,
        (_, amount, unit) => `${normalizeDecimalString(amount.replace(",", "."), "strength")}${/[µμ]/.test(unit) ? "mcg" : unit.toLowerCase()}`))
      .replace(/\b(tabs?|tablets?)\b/g, "tablets")
      .replace(/\b(caps?|capsules?)\b/g, "capsules")
      .replace(/\b(vege|vegi)\b(?=\s+capsules\b)/g, "vegetable");
    // Brand is checked independently against the canonical brand. Some legacy
    // titles omit that prefix; strip only the exact supplied brand at the start.
    const prefix = normalizeComparableText(brand);
    if (prefix && family.startsWith(`${prefix} `)) family = family.slice(prefix.length + 1);
    return family;
  }
  // Strip complete measures before punctuation normalization splits 2.27kg into
  // "2 27kg". Exact variant size and pack checks remain separate below.
  const text = normalizeComparableText(String(value)
    .replace(/\b\d+\s*x\s*\d+(?:[.,]\d+)?\s*(kg|g|mg|mcg|iu|l|ml)\b/gi, " ")
    .replace(/\b\d+(?:[.,]\d+)?\s*(kg|g|mg|mcg|iu|l|ml)\b/gi, " "));
  // Compound bar flavours are not product families. Keep these complete phrases
  // scoped to bar names: e.g. cashew in a powder/ingredient name is meaningful.
  let family = /\bbars?\b/.test(text)
    ? text.replace(/\b(caramel cashew|rocky road)\b/g, " ")
    : text;
  const proteinPowder = parseProductFormat(value) === "powder" && /\b(whey|protein|casein)\b/.test(text);
  if (proteinPowder) {
    family = family
      .replace(/\bwhey protein\b/g, "whey")
      .replace(/\b(chocolate hazelnut|double rich chocolate|french vanilla (?:crème|creme|cream))\b/g, " ");
  }
  // Complete-meal wording describes a liquid meal, not its formula line. Keep
  // Lite, version numbers and other qualifiers; never strip matcha on its own.
  const liquidMeal = parseProductFormat(value) === "liquid" &&
    /\b(ready to drink|(?:nutritionally )?complete meals?)\b/.test(text);
  if (liquidMeal) {
    family = family
      .replace(/\b(?:nutritionally )?complete meals?\b/g, " ")
      .replace(/\bvanilla matcha\b/g, " ");
  }
  const key = family
    .replace(/\b(pack\s+of\s+\d+|\d+\s*(bars?|packs?|packets?|sachets?))\b/g, " ")
    .replace(/\b(chocolate|vanilla|strawberry|banana|cookies and cream|cookies cream|salted caramel|caramel|peanut|coconut|mango|berry|raspberry|orange|lemon|lime|cola|unflavoured)\b/g, " ")
    .replace(/\b(single|bars?|packs?|packets?|sachets?|capsules?|caps?|tablets?|tabs?|powder|liquid|ready to drink)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Fold only the complete expanded line after flavour/size removal. Extra
  // formula words must remain distinct; "isolate" is never removed globally.
  return proteinPowder ? key.replace(/\biso xp whey isolate$/, "iso xp") : key;
}

function valuesConflict(left, right) {
  return left !== null && right !== null && left !== right;
}

function explicitProductFormat(value) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }
  return parseProductFormat(value);
}

function productFormatEvidenceText(rowOrName) {
  if (typeof rowOrName === "string") return rowOrName;
  return [
    rowOrName.product_name,
    rowOrName.external_name,
    rowOrName.name,
    rowOrName.description,
    rowOrName.variant,
    rowOrName.flavour,
    rowOrName.flavor,
    rowOrName.size,
    rowOrName.size_unit,
    rowOrName.unit_type,
    rowOrName.evidence_name,
    rowOrName.evidence_size,
    rowOrName.evidence_format,
  ]
    .filter(Boolean)
    .join(" ");
}

function parseClearProductFormatEvidence(value = "") {
  const text = String(value).toLowerCase();

  if (
    /\b(accessory|accessories|shakers?|water bottles?|water jugs?|flasks?|cooler cups?|training gloves?|sweat belts?)\b/.test(
      text
    )
  ) {
    return "accessory";
  }

  if (/\bsoft\s*gels?\b/.test(text)) return "softgel";
  if (/\b(capsules?|caps?)\b/.test(text)) return "capsule";
  if (/\b(tablets?|tabs?)\b/.test(text)) return "tablet";
  if (/\bmultivitamins?\b/.test(text)) return "tablet";
  if (
    /\b(liquid|ready\s*to\s*drink|ready[-_\s]*to[-_\s]*drink|drink|shot|litre|liter)\b/.test(text) ||
    /\b\d+(?:[.,]\d+)?\s*ml\b/.test(text)
  ) {
    return "liquid";
  }
  if (/\b(bars?|protein bars?)\b/.test(text)) return "bar";
  if (/\bsnacks?\b/.test(text)) return "snack";
  if (/\bresins?\b/.test(text)) return "resin";
  if (/\bpowder\b/.test(text)) return "powder";

  return null;
}

function assessVariantCompatibility(row, product, canonicalVariant = null) {
  const rowExplicitFormat = explicitProductFormat(row.product_format);
  const productStoredFormat = explicitProductFormat(product.product_format);
  const reviewedFormatIdentity = row.__reviewed_whey_okay_format_identity;
  const reviewedExistingVariantIdentity =
    (row.__reviewed_catalogue_identity?.action === "map_existing_variant"
      ? row.__reviewed_catalogue_identity
      : null) ||
    row.__reviewed_whey_okay_existing_variant_identity ||
    (row.__reviewed_six_pack_family_identity
      ?.canonical_product_variant_id
      ? row.__reviewed_six_pack_family_identity
      : null);
  const reviewedIdentity =
    reviewedFormatIdentity || reviewedExistingVariantIdentity;
  const reviewedPackCount = reviewedIdentity
    ? parsePackCount(row.pack_count ? `pack of ${row.pack_count}` : "")
    : null;
  const reviewedSize = reviewedIdentity ? parseSize(row.size || "") : null;
  if (reviewedSize && reviewedPackCount > 1) reviewedSize.perUnit = true;
  const rowIdentity = reviewedIdentity
    ? {
        flavour: normalizeFlavour(row.flavour || ""),
        size: reviewedSize,
        packCount: reviewedPackCount,
        productFormat: reviewedExistingVariantIdentity
          ? null
          : rowExplicitFormat,
      }
    : parseVariantIdentity(row);
  const parsedProductIdentity = parseVariantIdentity(product.name || "");
  const exactCanonicalVariant =
    canonicalVariant &&
    canonicalVariant.is_active !== false &&
    canonicalVariant.is_default !== true
      ? canonicalVariant
      : null;
  const exactRowSize = exactCanonicalVariant
    ? parseSize(row.size || "") ||
      parseSize(`${row.size || ""}${row.size_unit || ""}`)
    : null;
  const comparisonRowIdentity = exactRowSize
    ? { ...rowIdentity, size: exactRowSize }
    : { ...rowIdentity };
  const explicitRowPackCount = row.pack_count == null || String(row.pack_count).trim() === "" ? null : Number(row.pack_count);
  if (explicitRowPackCount !== null) comparisonRowIdentity.packCount = explicitRowPackCount;
  const reviewedCanonicalSize = reviewedExistingVariantIdentity
    ? parseSize(
        `${reviewedExistingVariantIdentity.size_value || ""}${
          reviewedExistingVariantIdentity.size_unit || ""
        }`
      )
    : null;
  const exactCanonicalSize = exactCanonicalVariant
    ? parseSize(
        `${exactCanonicalVariant.size_value || ""}${
          exactCanonicalVariant.size_unit || ""
        }`
      )
    : null;
  const exactCanonicalPackCount = exactCanonicalVariant?.pack_count
    ? Number(exactCanonicalVariant.pack_count)
    : null;
  const exactCanonicalFormat = exactCanonicalVariant
    ? explicitProductFormat(exactCanonicalVariant.product_format)
    : null;
  if (reviewedCanonicalSize && reviewedPackCount > 1) {
    reviewedCanonicalSize.perUnit = true;
  }
  const productIdentity = {
    ...parsedProductIdentity,
    size:
      reviewedCanonicalSize ||
      exactCanonicalSize ||
      parsedProductIdentity.size,
    packCount: reviewedExistingVariantIdentity
      ? reviewedPackCount
      : exactCanonicalVariant
      ? exactCanonicalPackCount
      : parsedProductIdentity.packCount,
    productFormat: reviewedExistingVariantIdentity
      ? null
      : reviewedIdentity
      ? productStoredFormat ||
        (reviewedIdentity.allow_missing_canonical_product_format
          ? explicitProductFormat(reviewedIdentity.product_format)
          : null)
      : exactCanonicalFormat ||
        productStoredFormat ||
        parsedProductIdentity.productFormat,
  };
  const rowTitleFormat = parseClearProductFormatEvidence(productFormatEvidenceText(row));
  const productTitleFormat = parseClearProductFormatEvidence(product.name || "");
  const rowFallbackFormat = comparisonRowIdentity.productFormat;
  const productFallbackFormat = parseVariantIdentity(product.name || "").productFormat;
  const reasons = [];
  const warnings = [];
  if (explicitRowPackCount !== null && (!Number.isSafeInteger(explicitRowPackCount) || explicitRowPackCount < 1 ||
      valuesConflict(explicitRowPackCount, rowIdentity.packCount))) reasons.push("pack-count conflict");

  if (
    normalizeComparableText(row.brand) &&
    normalizeComparableText(product.brand) &&
    normalizeComparableText(row.brand) !== normalizeComparableText(product.brand)
  ) {
    reasons.push("brand conflict");
  }

  const rowName = row.product_name || row.external_name || row.name || "";
  const rowFamily = productFamilyKey(rowName, row.brand);
  const productFamily = productFamilyKey(product.name || "", product.brand);

  const genericReviewedExisting =
    row.__reviewed_catalogue_identity?.action === "map_existing_variant";
  if (
    genericReviewedExisting &&
    (String(product.id) !== String(row.__reviewed_catalogue_identity.product_id) ||
      String(canonicalVariant?.id) !== String(row.__reviewed_catalogue_identity.product_variant_id))
  ) {
    reasons.push("reviewed target conflict");
  } else if (!rowFamily || !productFamily) {
    reasons.push("ambiguous product family");
  } else if (rowFamily !== productFamily && !genericReviewedExisting) {
    reasons.push("product family conflict");
  }

  const rowUnits = countedUnitIdentity(rowName);
  let targetUnits = countedUnitIdentity(exactCanonicalVariant
    ? canonicalVariant.display_name || String(canonicalVariant.variant_key || "").replace(/[-_]/g, " ")
    : product.name);
  // A serving-labelled variant does not redefine the number of physical units
  // in its approved parent. Inherit that independent axis only for an exact
  // supplied parent/variant binding; never infer units from servings or dosage.
  if (!targetUnits && exactCanonicalVariant &&
      String(row.product_id || "") === String(product.id) &&
      String(row.product_variant_id || "") === String(exactCanonicalVariant.id) &&
      String(exactCanonicalVariant.product_id) === String(product.id) &&
      String(exactCanonicalVariant.size_unit).toLowerCase() === "servings") {
    targetUnits = countedUnitIdentity(product.name);
  }
  if (rowUnits && (!targetUnits || rowUnits.count !== targetUnits.count || rowUnits.type !== targetUnits.type)) {
    reasons.push("unit-count conflict");
  }
  if (rowUnits && valuesConflict(rowExplicitFormat, exactCanonicalFormat)) {
    reasons.push("format conflict");
  }

  if (valuesConflict(sizeKey(comparisonRowIdentity.size), sizeKey(productIdentity.size))) {
    reasons.push("size conflict");
  } else if (!comparisonRowIdentity.size || !productIdentity.size) {
    warnings.push("incomplete size evidence");
  }

  if (valuesConflict(comparisonRowIdentity.packCount, productIdentity.packCount)) {
    reasons.push("pack-count conflict");
  } else if (comparisonRowIdentity.packCount === null || productIdentity.packCount === null) {
    warnings.push("incomplete pack-count evidence");
  }

  const rowFormatInvalid =
    row.product_format !== undefined &&
    row.product_format !== null &&
    String(row.product_format).trim() !== "" &&
    !rowExplicitFormat;
  const productFormatInvalid =
    product.product_format !== undefined &&
    product.product_format !== null &&
    String(product.product_format).trim() !== "" &&
    !productStoredFormat;

  if (rowFormatInvalid || productFormatInvalid) {
    reasons.push("format conflict");
  }
  if (!reviewedIdentity && valuesConflict(rowExplicitFormat, rowTitleFormat)) {
    reasons.push("format conflict");
  }
  if (!reviewedIdentity && valuesConflict(productStoredFormat, productTitleFormat)) {
    reasons.push("format conflict");
  }
  if (valuesConflict(rowExplicitFormat, productStoredFormat)) {
    reasons.push("format conflict");
  }
  if (
    reviewedFormatIdentity &&
    !productStoredFormat &&
    !reviewedFormatIdentity.allow_missing_canonical_product_format
  ) {
    reasons.push("format conflict");
  }

  if (!reasons.includes("format conflict")) {
    const rowFormat =
      rowExplicitFormat ||
      (productStoredFormat ? rowTitleFormat : rowFallbackFormat);
    const productFormat =
      productStoredFormat ||
      (rowExplicitFormat ? productTitleFormat : productFallbackFormat);

    if (valuesConflict(rowFormat, productFormat)) {
      reasons.push("format conflict");
    } else if (!rowFormat || !productFormat) {
      warnings.push("incomplete format evidence");
    }
  } else if (!comparisonRowIdentity.productFormat || !productIdentity.productFormat) {
    warnings.push("incomplete format evidence");
  }

  return {
    compatible: reasons.length === 0,
    ambiguous: !rowFamily || !productFamily,
    reasons,
    warnings,
    rowIdentity: comparisonRowIdentity,
    productIdentity,
  };
}

function rowIdentityKey(row) {
  const externalVariantId = String(row.external_variant_id || "").trim();
  if (externalVariantId) {
    const retailerIdentity = String(row.retailer_id || "").trim() || [
      normalizeComparableText(row.retailer_name || ""),
      normalizeComparableText(row.retailer_website || ""),
    ].join("|");
    return `external-variant|${retailerIdentity}|${externalVariantId}`;
  }

  const identity = parseVariantIdentity(row);
  const units = countedUnitIdentity(row.product_name || row.external_name || row.name || "");

  return [
    productFamilyKey(row.product_name || row.external_name || row.name || ""),
    ...(units ? [`${units.count}-${units.type}`] : []),
    identity.flavour || "unknown-flavour",
    sizeKey(identity.size) || "unknown-size",
    identity.packCount === null ? "unknown-pack" : identity.packCount,
    identity.productFormat || "unknown-format",
    getExternalGtin(row) || "unknown-gtin",
    normalizeComparableText(row.url || ""),
  ].join("|");
}

function rowDedupeSignature(row) {
  const normalized = JSON.parse(JSON.stringify(row));
  if (typeof normalized.external_options === "string" && normalized.external_options.trim()) {
    try {
      normalized.external_options = JSON.parse(normalized.external_options);
    } catch {
      // Invalid JSON is rejected by the importer; preserve it here for drift detection.
    }
  }
  return canonicalJson(normalized);
}

function isAmbiguousFeedRow(row) {
  const identity = parseVariantIdentity(row);
  const family = productFamilyKey(row.product_name || row.external_name || row.name || "");

  return (
    !family ||
    identity.productFormat === null ||
    (identity.size === null && identity.packCount === null)
  );
}

function isSafeCreateRowAmbiguous(row) {
  const identity = parseVariantIdentity(row);
  const family = productFamilyKey(row.product_name || row.external_name || row.name || "");

  return !family || identity.productFormat === null;
}

const SAFE_CREATE_ALLOWED_CATEGORIES = new Set([
  "Vitamins",
  "Health Supplements",
  "Amino Acids",
  "Creatine",
]);

const REVIEWED_SAFE_CREATE_FAMILIES = [
  {
    allowedFormats: ["bar"],
    categories: ["Protein Bars"],
    exactNames: [
      "7Nutrition Seven Protein Bar 77g",
      "Battle Snacks Battle Bites Protein Bar 62g",
      "Warrior Crunch Protein Bar 64g",
      "USN Trust Crunch Protein Bar 60g",
      "Warrior RAW Protein Flapjack 75g",
      "CNP Protein Flapjack Box of 12 x 75g",
      "PER4M Protein Bar 62g",
    ],
  },
  {
    allowedFormats: ["snack"],
    categories: ["Protein Bars"],
    exactNames: [
      "6Pak Nutrition Protein Wafer 40g",
      "Critical Cookie Chocolate Chip",
      "Critical Cookie Double Chocolate",
    ],
  },
  {
    allowCreamWord: true,
    allowedFormats: ["spread"],
    categories: ["Protein Bars"],
    exactNames: [
      "7Nutrition Peanut Butter Crunchy 1kg",
      "7Nutrition Cream Crunch 750g",
      "7Nutrition Keto Cream Crunch 750g",
      "7Nutrition Vege Cream Chocolate Coconut 750g",
      "BioTechUSA Peanut Butter 1kg",
    ],
  },
  {
    categories: ["Whey Protein"],
    pattern: /\befectiv\s+whey\s+protein\b/i,
  },
  {
    categories: ["Whey Protein"],
    pattern: /\bgrass[-\s]*fed\s+whey\s+protein\s+isolate\b|\bwhey\s+(protein\s+)?isolate\b/i,
  },
  {
    categories: ["Whey Protein"],
    pattern: /\bmountain\s+joe'?s\s+shake\s+a\s+whey\b/i,
  },
  {
    categories: ["Whey Protein"],
    pattern: /\begg\s+white\s+protein\b/i,
  },
  {
    categories: ["Pre Workout"],
    pattern: /\bpitbull\s+pump\b|\bmega\s+pump\s+elite\b|\bpump\s+pre[-\s]*workout\b/i,
  },
  {
    categories: ["Pre Workout"],
    pattern: /\bdefib\s+original\b|\bmvpre\s+365\b|\bhypermax'?d\s+out\b|\bpharma\s+grade\s+pre\b/i,
  },
  {
    categories: ["Amino Acids"],
    pattern: /\bessential\s+gains\s+eaa\b/i,
  },
  {
    categories: ["Health Supplements"],
    pattern: /\bgreens\b/i,
  },
  {
    allowCreamWord: true,
    categories: ["Health Supplements"],
    pattern: /\bcream\s+of\s+rice\b/i,
  },
  {
    allowCreamWord: true,
    categories: ["Health Supplements"],
    pattern: /\bcream\s+of\s+oats\b/i,
  },
  {
    categories: ["Health Supplements"],
    pattern: /\bprotein\s+pancakes?\b/i,
  },
  {
    allowedFormats: ["bar"],
    categories: ["Protein Bars"],
    pattern: /\bper4m\s+protein\s+bars\s+box\s+of\s+12\s+x\s+62g\b/i,
  },
  {
    allowCreamWord: true,
    categories: ["Whey Protein"],
    pattern: /\b(?:per4m\s+plant\s+protein\s+2kg|strom\s+sports\s+velosiwhey\s+1\.2kg|strom\s+sports\s+nihpro\s+hydrolysed\s+protein\s+isolate\s+40\s+servings|strom\s+sports\s+velosiwhey\s+iso\s+1kg)\b/i,
  },
  {
    categories: ["Pre Workout"],
    pattern: /\b(?:time\s+4\s+pre\s+workout\s+professional\s+300g|conteh\s+sports\s+conviction\s+elite\s+pre-workout\s+375g|cnp\s+professional\s+full\s+tilt\s+v2\s+stim\s+pre\s+workout\s+570g|conteh\s+sports\s+the\s+pump\s+414g|efectiv\s+nutrition\s+legacy\s+pre-workout\s+380g)\b/i,
  },
  {
    categories: ["Pre Workout"],
    pattern: /\bcellucor\s+c4\s+ripped\s+180g\b/i,
  },
  {
    allowedFormats: ["bar"],
    categories: ["Protein Bars"],
    pattern: /\bcnp\s+prodough\s+protein\s+bars\s+box\s+of\s+12\s+x\s+60g\b/i,
  },
  {
    allowCreamWord: true,
    categories: ["Whey Protein"],
    pattern: /\btime\s+4\s+whey\s+protein\s+professional\s+1\.8kg\b/i,
  },
  {
    allowCreamWord: true,
    categories: ["Whey Protein"],
    pattern: /\btrained\s+by\s+jp\s+performance\s+protein\s+(?:1kg|2kg)\b/i,
  },
  {
    categories: ["Protein Powder"],
    exactNames: ["NXT Nutrition Beef Protein Isolate 540g"],
  },
  {
    categories: ["Pre Workout"],
    exactNames: [
      "Darkstims Pre V4 Pre-Workout 500g",
      "NXT Nutrition TNT Nuclear Pump Stim-Free 500g",
    ],
  },
  {
    categories: ["Electrolytes"],
    exactNames: ["Refined Nutrition Ultra Hydration 300g"],
  },
  {
    categories: ["Amino Acids"],
    exactNames: [
      "Pharma Grade EAA 390g",
      "Warrior EAA Essential Amino Acids 360g",
    ],
  },
  {
    categories: ["Whey Protein"],
    exactNames: ["NXT Nutrition Pure Whey ISO Juice 900g"],
  },
  {
    allowedFormats: ["liquid"],
    categories: ["Weight Management"],
    exactNames: ["Applied Nutrition L-Carnitine 3000 Liquid 480ml"],
  },
];

const SAFE_CREATE_CREAM_EXCLUSION_PATTERN = /\bcream\b/i;

const PROHIBITED_CATALOGUE_TYPE_PATTERNS = [
  ["EXCLUDE_SARM", /\b(?:selective androgen receptor modulators?|sarms?|ostarine|mk[- ]?2866|ligandrol|lgd[- ]?4033|testolone|rad[- ]?140|andarine|s[- ]?4|yk[- ]?11|acp[- ]?105|s[- ]?23)\b/gi],
  ["EXCLUDE_PEPTIDE", /\b(?:(?:pharmacological|research)\s+peptides?|peptydy\s+(?:badawcze|farmakologiczne)|bpc[- ]?157|tb[- ]?500|cjc[- ]?1295|ipamorelin|ghrp[- ]?[246]|hexarelin|sermorelin|tesamorelin|melanotan|retatrutide|semaglutide|tirzepatide|liraglutide|cortagen|selank|semax|ghk[- ]?cu|kpv)\b/gi],
  ["EXCLUDE_ANABOLIC_STEROID", /\b(?:anabolic(?: androgenic)? steroids?|trenbolone|nandrolone|stanozolol|oxandrolone|methandienone|methandrostenolone|methasterone|oxymetholone|boldenone|testosterone (?:enanthate|cypionate|propionate|undecanoate))\b/gi],
  ["EXCLUDE_PROHORMONE", /\b(?:pro[- ]?hormones?|androstenedione|androstenediol|1[- ]?andro(?:sterone)?|4[- ]?andro(?:sterone)?|epiandrosterone|methylstenbolone|halodrol)\b/gi],
  ["EXCLUDE_PHARMACOLOGICAL", /\b(?:cardarine|gw[- ]?501516|ibutamoren|mk[- ]?677|sr[- ]?9009|clenbuterol|ephedrine|sildenafil|tadalafil|dmaa|dmha|dmba|methylhexanamine|methylhexaneamine|octodrine|1[,.]3[- ]dimethyl(?:amyl|butyl)amine|2[- ]amino[- ](?:5[- ]methylhexane|6[- ]methylheptane)|4[- ]methylpentan[- ]2[- ]amine)\b/gi],
  ["EXCLUDE_RESEARCH_CHEMICAL", /\b(?:research chemicals?|laboratory reagents?|(?:pharmaceutical|prescription)[- ](?:drug|substance|medication)s?)\b/gi],
  // A pre-existing owner exclusion on these named catalogue identities.
  ["EXCLUDE_PEPTIDE", /\boptimised\s+research\s+labs\s+(?:vi-ron|de-bol|20-hydrox|deep-sleep\s+rem-08|an-var|pct-ex|zma-ex|t5-xs)\b/gi],
];

const NUTRITIONAL_PEPTIDES = /\b(?:collagen peptides?|(?:hydrolysed|hydrolyzed) collagen|(?:hydrolysed|hydrolyzed) (?:dietary )?(?:whey|casein|[a-z]+ protein)|(?:whey|casein|(?:fava|broad)[- ]bean|lentil|rice|pea|milk) (?:protein )?hydrolysate|(?:fava[- ]bean|lentil|collagen|whey|casein) (?:protein )?peptides?|peptide[- ]bonded (?:amino acids?|(?:l[- ]?)?glutamine)|(?:l[- ]?)?glutamine peptides?|whey protein (?:isolate|concentrate|hydrolysate))\b/i;
const INCIDENTAL_COMPOUND_PREFIX = /\b(?:no|zero|without|free of|free from|does not contain|contains no|do not contain|comparison with|compared with|compared to|alternative to|unlike)\s+(?:added\s+)?$/i;
const INCIDENTAL_COMPOUND_SUFFIX = /^(?:[- ]free\b|[- ]alternative\b)/i;

const EXCLUDED_SAFE_CREATE_PATTERNS = [
  /\bcbd\b/i,
  /\bhemp\b/i,
  /\bpet\b/i,
  /\bdog\b/i,
  /\bcat\b/i,
  /\bpuppy\b/i,
  /\bkitten\b/i,
  /\bmedical\s*tests?\b/i,
  /\btest\s*kits?\b/i,
  /\b(bundle|stack|with\s+free|plus\s+free|bbe|dated|best\s+before)\b/i,
  /\bmassage\b/i,
  /\btopical\b/i,
  SAFE_CREATE_CREAM_EXCLUSION_PATTERN,
  /\blotion\b/i,
  /\bgel\b/i,
];

function safeCreateEvidenceText(row) {
  return [
    row.product_name,
    row.external_name,
    row.name,
    row.category,
    row.raw_category,
    row.merchant_category,
    row.description,
    row.evidence_name,
    row.evidence_size,
    row.evidence_format,
    row.product_format,
    row.size,
    row.size_unit,
    row.servings ? `${row.servings} servings` : null,
  ]
    .filter(Boolean)
    .join(" ");
}

function safeCreateCreamEvidence(row, evidence) {
  const names = [row.product_name, row.external_name, row.name, row.evidence_name]
    .filter(Boolean).join(" ");
  const proteinPowder = ["Whey Protein", "Protein Powder"].includes(String(row.category || "").trim()) &&
    /\b(?:protein|whey|casein)\b/i.test(names) &&
    (explicitProductFormat(row.product_format) || parseProductFormat(names)) === "powder";
  if (!proteinPowder || /\b(?:face|facial|skin|skincare|cosmetic|cosmetics|moisturiser|moisturizer)\b/i.test(evidence)) {
    return evidence;
  }

  // Remove only recognised flavour phrases from the cream check, not other exclusions.
  // Any remaining cream word still represents unresolved product-type evidence.
  return normalizeComparableText(evidence).replace(
    /\b(?:ice|custard|(?:cookies?|strawberr(?:y|ies)|raspberr(?:y|ies)|peach(?:es)?|banana|chocolate)(?: (?:and|n))?) cream\b/g,
    " ",
  );
}

function policyCompound(text) {
  text = text.normalize("NFKC").replace(/[\u2010-\u2015\u2212]/g, "-");
  for (const [code, pattern] of PROHIBITED_CATALOGUE_TYPE_PATTERNS) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      const prefix = text.slice(Math.max(0, match.index - 52), match.index);
      const suffix = text.slice(match.index + match[0].length);
      const medicationAdvice = /^prescription[- ]medications?$/i.test(match[0])
        && /\b(?:take|taking|use|using)\s+(?:any\s+)?$/i.test(prefix);
      if (!medicationAdvice && !INCIDENTAL_COMPOUND_PREFIX.test(prefix) && !INCIDENTAL_COMPOUND_SUFFIX.test(suffix)) return code;
    }
  }
  return null;
}

function cataloguePolicyDecision(row) {
  const names = [row.product_name, row.external_name, row.name, row.evidence_name].filter(Boolean);
  const categories = [row.category, row.raw_category, row.merchant_category].filter(Boolean);
  const identity = [...names, ...categories].join(" ");
  const melatonin = /\bmelatonin(?:a|e)?\b/i;
  const withoutMelatoninFreeClaims = text => text.replace(/\bmelatonin[-\s]+free\b|\bfree\s+(?:of|from)\s+melatonin\b/gi, " ");
  const melatoninExcluded = {
    state: "EXCLUDE", code: "EXCLUDE_MELATONIN", reason: "prohibited catalogue type: melatonin (all doses)",
  };
  if (melatonin.test(withoutMelatoninFreeClaims(identity))) return melatoninExcluded;

  // Keep identity, labelled ingredients and unstructured claims separate. Merchant
  // classifications cannot cancel a finding from either of the first two channels.
  const description = String(row.description || "").replace(/<[^>]*>/g, " ");
  const explicitIngredients = Array.isArray(row.ingredients) ? row.ingredients.join(", ") : String(row.ingredients || "");
  const ingredientPanels = [...description.matchAll(/\b(?:active\s+ingredients?|ingredients(?:\s*&\s*allergens)?)\s*:\s*([^.;]+)(?=[.;]|$)/gi)]
    .map(match => match[1]);
  const positiveClaims = [...description.matchAll(/(?:^|[.!?]\s+)\s*(?:(?:this product|the formula)\s+)?contains\s+(?!no\b)([^.;]+)(?=[.;]|$)/gi)]
    .map(match => match[0]);
  const ingredientEvidence = [explicitIngredients, ...ingredientPanels, ...positiveClaims].join(" ");
  if (melatonin.test(withoutMelatoninFreeClaims(ingredientEvidence))) return melatoninExcluded;

  const namedCode = [...names, ...categories].map(policyCompound).find(Boolean);
  const ingredientCode = policyCompound(ingredientEvidence);
  const code = namedCode || ingredientCode;
  if (code) return { state: "EXCLUDE", code, reason: ["EXCLUDE_SARM", "EXCLUDE_PEPTIDE"].includes(code)
    ? "prohibited catalogue type: SARM or peptide" : "prohibited catalogue type: verified excluded identity or active ingredient" };

  if (/\blimitlesss?\s+nootropic\b/i.test(identity)) return {
    state: "DEFER", code: "DEFER_OWNER_NAMED_PRODUCT", reason: "catalogue policy deferred: Limitless Nootropic requires owner review",
  };

  const supportingEvidence = safeCreateEvidenceText({ ...row, description });
  if (melatonin.test(withoutMelatoninFreeClaims(supportingEvidence)) || policyCompound(supportingEvidence)) return {
    state: "DEFER", code: "DEFER_INGREDIENT_REVIEW", reason: "catalogue policy deferred: unverified ingredient reference",
  };

  const productIdentity = names.join(" ");
  const nutritionEvidence = [productIdentity, ingredientEvidence, description].join(" ");
  const nutritionalProteinName = /\b(?:whey protein|hydroly[sz]ed (?:whey|casein|protein)|(?:whey|casein) (?:protein )?hydrolysate)\b/i.test(productIdentity);
  if (/\bpeptides?\b/i.test([productIdentity, ingredientEvidence].join(" "))
    && !NUTRITIONAL_PEPTIDES.test(nutritionEvidence) && !nutritionalProteinName) return {
    state: "DEFER", code: "DEFER_PEPTIDE_REVIEW", reason: "catalogue policy deferred: unresolved peptide identity",
  };
  return null;
}

function getProhibitedCatalogueTypeReason(row) {
  return cataloguePolicyDecision(row)?.reason || null;
}

function assertCataloguePolicyAllowsRecords(records) {
  const blocked = records.flatMap(record => {
    const decisions = [
      cataloguePolicyDecision({
        ...record.source,
        product_name: record.source?.product_name || record.mapping?.external_name,
        external_name: record.mapping?.external_name,
      }),
      cataloguePolicyDecision({
        product_name: record.product?.name,
        evidence_name: record.variant?.display_name,
        description: record.product?.description || record.source?.description,
        ingredients: record.product?.ingredients ?? record.source?.ingredients,
      }),
    ].filter(Boolean);
    const decision = decisions.find(value => value.state === "EXCLUDE") || decisions[0];
    return decision ? [{ product_id: String(record.product?.id), variant_id: String(record.variant?.id),
      mapping_id: String(record.mapping?.id), offer_id: String(record.offer?.id),
      external_product_id: record.mapping?.external_product_id, ...decision }] : [];
  });
  if (!blocked.length) return;
  const error = new Error("Approved scope conflicts with current owner catalogue policy; controlled scope reconciliation required");
  error.code = "CATALOGUE_POLICY_SCOPE_BLOCKED";
  error.stage = "CATALOGUE_POLICY";
  error.detail = { blocked_records: blocked, automatic_scope_reduction: false };
  throw error;
}

function assertCataloguePolicyAllowsPlan(plan, source) {
  assertCataloguePolicyAllowsRecords([{
    product: { ...plan?.expected_state?.product, ...plan?.product?.values },
    variant: { ...plan?.expected_state?.product_variant, ...plan?.product_variant?.values },
    mapping: { ...plan?.expected_state?.retailer_product, ...plan?.retailer_product?.values },
    offer: plan?.expected_state?.offer,
    source,
  }]);
}

const CATALOGUE_POLICY_REVIEW_FIELDS = /** @type {const} */ ("source_evidence,before_state,proposed_state,current_policy_product:products!current_product_id(name,description),proposed_policy_product:products!proposed_product_id(name,description),current_policy_variant:product_variants!current_variant_id(display_name),proposed_policy_variant:product_variants!proposed_variant_id(display_name)");

function cataloguePolicyReviewDecision(review) {
  const evidence = review.source_evidence;
  const rows = [evidence, evidence?.source, review.before_state, review.proposed_state];
  const decisions = rows.filter(row => row && typeof row === "object").map(row => cataloguePolicyDecision({
    product_name: row.product_name || row.canonical_product_name,
    external_name: row.external_name || row.source_name || row.title,
    evidence_name: row.variant_name || row.canonical_variant_name,
    description: row.description,
    ingredients: row.ingredients,
    raw_category: row.raw_category,
  })).filter(Boolean);
  for (const key of ["current", "proposed"]) {
    const product = review[key + "_policy_product"];
    const variant = review[key + "_policy_variant"];
    if (!product && !variant) continue;
    const decision = cataloguePolicyDecision({
      product_name: product?.name,
      evidence_name: variant?.display_name,
      description: product?.description,
    });
    if (decision) decisions.push(decision);
  }
  return decisions.find(decision => decision.state === "EXCLUDE") || decisions[0] || null;
}

const SCOPE_BINDING_KEYS = ["mapping_id", "offer_id", "external_product_id", "external_variant_id", "canonical_product_id", "canonical_variant_id"];
function catalogueScopeBindings(manifest) {
  return [...manifest.rows, ...(manifest.historical_withdrawn_rows || [])].map(row =>
    Object.fromEntries(SCOPE_BINDING_KEYS.map(key => [key, String(row[key])]))
  ).sort((a, b) => Number(a.mapping_id) - Number(b.mapping_id));
}

// A partition of the existing approved manifest, not another visibility registry.
// Every physical binding is checked before any row can leave classifier input.
function reconcileApprovedCatalogueScope(manifest, records) {
  if (!manifest.historical_withdrawn_rows) {
    assertCataloguePolicyAllowsRecords(records);
    return { records, historical_records: [] };
  }
  const fail = message => { const error = new Error(message); error.code = "CATALOGUE_SCOPE_NOT_ACTIVATED"; throw error; };
  const bindings = catalogueScopeBindings(manifest);
  const hash = require("node:crypto").createHash("sha256").update(canonicalJson(bindings)).digest("hex");
  if (hash !== manifest.physical_scope_fingerprint || bindings.length !== manifest.physical_mapping_count
    || manifest.rows.length !== manifest.approved_mapping_count || records.length !== bindings.length
    || new Set(bindings.map(r => r.mapping_id)).size !== bindings.length
    || new Set(bindings.map(r => r.offer_id)).size !== bindings.length) fail("Physical catalogue scope fingerprint/count mismatch");
  const byMapping = new Map(records.map(r => [String(r.mapping.id), r]));
  if (byMapping.size !== records.length) fail("Duplicate physical mapping");
  const historical = new Map(manifest.historical_withdrawn_rows.map(r => [String(r.mapping_id), r]));
  const active = [], withdrawn = [];
  for (const binding of bindings) {
    const r = byMapping.get(binding.mapping_id);
    if (!r || String(r.mapping.retailer_id) !== String(manifest.retailer.id)
      || String(r.offer.retailer_id) !== String(manifest.retailer.id)
      || String(r.offer.id) !== binding.offer_id || String(r.product.id) !== binding.canonical_product_id
      || String(r.variant.id) !== binding.canonical_variant_id || String(r.variant.product_id) !== String(r.product.id)
      || String(r.mapping.product_id) !== String(r.product.id) || String(r.mapping.product_variant_id) !== String(r.variant.id)
      || String(r.offer.product_id) !== String(r.product.id) || String(r.offer.product_variant_id) !== String(r.variant.id)
      || String(r.offer.retailer_product_id) !== String(r.mapping.id)
      || String(r.mapping.external_product_id) !== binding.external_product_id
      || String(r.mapping.external_variant_id) !== binding.external_variant_id) fail("Physical catalogue binding drift");
    const decision = historical.get(binding.mapping_id);
    if (decision) {
      if (!["OWNER_EXCLUDED", "OWNER_DEFERRED"].includes(decision.withdrawal_state)
        || r.product.owner_withdrawal_state !== decision.withdrawal_state
        || r.product.owner_withdrawal_reason !== decision.decision_reference
        || !Number.isFinite(Date.parse(r.product.owner_withdrawn_at))
        || r.product.is_active !== false || r.variant.is_active !== false
        || r.product.merged_into_product_id != null) fail("Owner withdrawal has not been activated or has drifted");
      withdrawn.push(r);
    } else {
      if (r.product.is_active !== true || r.variant.is_active !== true || r.product.merged_into_product_id != null
        || r.product.owner_withdrawal_state != null) fail("Active approved catalogue state drift");
      const product = { ...r.product };
      delete product.owner_withdrawal_state;
      delete product.owner_withdrawal_reason;
      delete product.owner_withdrawn_at;
      active.push({ ...r, product });
    }
  }
  if (active.length !== manifest.approved_mapping_count || withdrawn.length !== historical.size) fail("Incomplete catalogue partition");
  assertCataloguePolicyAllowsRecords(active);
  return { records: active, historical_records: withdrawn, scope_partition: {
    physical_mapping_count: bindings.length, active_approved_mapping_count: active.length,
    historical_withdrawn_mapping_count: withdrawn.length, physical_scope_fingerprint: hash,
  } };
}

function reviewedSafeCreateFamily(row) {
  const category = String(row.category || "").trim();
  const productName = String(row.product_name || "").trim();
  const text = safeCreateEvidenceText(row);
  const family = REVIEWED_SAFE_CREATE_FAMILIES.find(
    (candidate) =>
      candidate.categories.includes(category) &&
      (candidate.exactNames
        ? candidate.exactNames.includes(productName)
        : candidate.pattern.test(text))
  );

  if (!family) {
    return null;
  }

  return {
    ...family,
    hasClearCountOrSize: Boolean(parseSize(text)),
    hasSupportedFormat: (family.allowedFormats || ["powder"]).includes(
      explicitProductFormat(row.product_format) || parseProductFormat(text)
    ),
  };
}

function getSafeCreateExclusionReasons(row, options = {}) {
  const prohibitedReason = getProhibitedCatalogueTypeReason(row);
  if (prohibitedReason) {
    return [prohibitedReason];
  }

  const category = String(row.category || "").trim();
  const exactExistingCanonicalCategory =
    options.exactExistingProductVariant === true &&
    category.length > 0 &&
    category === String(options.canonicalCategory || "").trim();
  const exactOwnerReviewedCategory =
    row.__reviewed_catalogue_identity?.contract === "reviewed-catalogue-package-v1" &&
    category.length > 0 &&
    category === String(row.__reviewed_catalogue_identity.category || "").trim();
  const reviewedFamily = reviewedSafeCreateFamily(row);

  if (
    !SAFE_CREATE_ALLOWED_CATEGORIES.has(category) &&
    !reviewedFamily &&
    !exactExistingCanonicalCategory &&
    !exactOwnerReviewedCategory
  ) {
    return ["category is not allowed for safe-create"];
  }

  if (reviewedFamily && !reviewedFamily.hasSupportedFormat) {
    return ["unsupported reviewed product format"];
  }

  if (reviewedFamily && !reviewedFamily.hasClearCountOrSize) {
    return ["reviewed safe-create requires clear size or serving count"];
  }

  const text = safeCreateEvidenceText(row);

  for (const pattern of EXCLUDED_SAFE_CREATE_PATTERNS) {
    if (
      pattern === SAFE_CREATE_CREAM_EXCLUSION_PATTERN &&
      reviewedFamily?.allowCreamWord
    ) {
      continue;
    }

    if (pattern.test(pattern === SAFE_CREATE_CREAM_EXCLUSION_PATTERN
      ? safeCreateCreamEvidence(row, text)
      : text)) {
      return ["excluded product type"];
    }
  }

  return [];
}

function createPreflightReport() {
  return {
    approvedRows: [],
    deduplicatedRows: [],
    invalidRows: [],
    unmatchedRows: [],
    ambiguousRows: [],
    collisionGroups: [],
    gtinConflicts: [],
    externalGtinConflicts: [],
    sizeConflicts: [],
    packCountConflicts: [],
    formatConflicts: [],
    productGtinBlocked: [],
    externalGtinStoredOrUpdated: [],
    shippingInferredFromPolicy: [],
    incompleteEvidenceRows: [],
    exclusions: [],
    newRetailersToCreate: [],
    newProductsToCreate: [],
    productVariantsToCreate: [],
    retailerProductsToCreate: [],
    retailerProductsToUpdate: [],
    retailerProductsUnchanged: [],
    blockedRows: [],
    offersToCreate: [],
    offersToUpdate: [],
    offersUnchanged: [],
    priceHistoryRowsToCreate: [],
    priceChanges: [],
    shippingChanges: [],
    stockOnlyChanges: [],
    urlOnlyChanges: [],
  };
}

function addConflictByReason(report, item, reasons) {
  if (reasons.some((reason) => reason.includes("size"))) {
    report.sizeConflicts.push(item);
  }

  if (reasons.some((reason) => reason.includes("pack"))) {
    report.packCountConflicts.push(item);
  }

  if (reasons.some((reason) => reason.includes("format"))) {
    report.formatConflicts.push(item);
  }
}

function changedFieldReport(before, after, fields) {
  const changes = {};
  for (const field of fields) {
    const previous = before?.[field] ?? null;
    const next = after?.[field] ?? null;
    if (canonicalJson(previous) !== canonicalJson(next)) {
      changes[field] = { before: previous, after: next };
    }
  }
  return changes;
}

function analyzeFeedRows(resolvedRows, options = {}) {
  const safeCreate = Boolean(options.safeCreate);
  const planBuilder = options.planBuilder;
  const report = createPreflightReport();
  const approvedCandidates = [];
  const dedupeKeys = new Map();
  const conflictingDedupeRowNumbers = new Set();
  const plannedRetailerSlugs = new Set();
  const plannedProductSlugs = new Set();
  const block = (entry) => {
    report.blockedRows.push(entry);
    return entry;
  };

  for (const item of resolvedRows) {
    const { row, rowNumber, retailer, product, mapping, validationErrors = [] } = item;
    const productName = String(row.product_name || "").trim();
    const externalGtin = getExternalGtin(row);
    const productLevelGtin = getProductLevelGtin(row, "feed");

    const dedupeKey = rowIdentityKey(row);
    const dedupeSignature = rowDedupeSignature(row);
    const duplicate = dedupeKeys.get(dedupeKey);
    if (duplicate) {
      if (duplicate.signature !== dedupeSignature) {
        const conflicts = [{
          rowNumber,
          productName,
          reason: "duplicate variant identity has conflicting source row data",
          duplicateOfRowNumber: duplicate.rowNumber,
        }, {
          rowNumber: duplicate.rowNumber,
          productName: duplicate.productName,
          reason: "duplicate variant identity has conflicting source row data",
          duplicateOfRowNumber: rowNumber,
        }].filter((conflict) => !conflictingDedupeRowNumbers.has(conflict.rowNumber));
        for (const conflict of conflicts) {
          conflictingDedupeRowNumbers.add(conflict.rowNumber);
          report.invalidRows.push(conflict);
          report.blockedRows.push(conflict);
        }
      } else {
        report.deduplicatedRows.push({
          rowNumber,
          productName,
          duplicateOfRowNumber: duplicate.rowNumber,
        });
      }
      continue;
    }

    dedupeKeys.set(dedupeKey, {
      rowNumber,
      productName,
      signature: dedupeSignature,
    });

    if (item.variantResolutionError) {
      const blocked = {
        rowNumber,
        productName,
        reason: item.variantResolutionError,
      };
      report.ambiguousRows.push(blocked);
      report.blockedRows.push(blocked);
      continue;
    }

    if (validationErrors.length > 0) {
      report.invalidRows.push({ rowNumber, productName, reasons: validationErrors });
      report.blockedRows.push({ rowNumber, productName, reasons: validationErrors });
      continue;
    }

    if (
      safeCreate &&
      !item.productVariant?.planned_create &&
      !row.__reviewed_whey_okay_q1_q2_package_identity &&
      !row.__reviewed_six_pack_family_identity &&
      !row.__reviewed_predators_new_product_identity?.safe_create_category_reviewed
    ) {
      const exactExistingProductVariant = Boolean(
        product?.id &&
        product.is_active === true &&
        product.merged_into_product_id == null &&
        item.productVariant?.id &&
        item.productVariant.is_active === true &&
        !item.productVariant.planned_create &&
        String(item.productVariant.product_id) === String(product.id) &&
        String(row.product_id || "").trim() === String(product.id) &&
        String(row.product_variant_id || "").trim() ===
          String(item.productVariant.id)
      );
      const canonicalCategory = String(product?.category || "").trim();
      const rowCategory = String(row.category || "").trim();

      if (
        exactExistingProductVariant &&
        (!canonicalCategory || rowCategory !== canonicalCategory)
      ) {
        report.exclusions.push(block({
          rowNumber,
          productName,
          reasons: ["category conflicts with existing canonical product"],
        }));
        continue;
      }

      const exclusionReasons = getSafeCreateExclusionReasons(row, {
        exactExistingProductVariant,
        canonicalCategory,
      });

      if (exclusionReasons.length > 0) {
        report.exclusions.push(block({ rowNumber, productName, reasons: exclusionReasons }));
        continue;
      }
    }

    if (!retailer || !product) {
      if (!safeCreate) {
        report.unmatchedRows.push(block({ rowNumber, productName, reason: "unmatched retailer or product" }));
        continue;
      }

      if ((!retailer && !item.plannedRetailer) || (!product && !item.plannedProduct)) {
        report.unmatchedRows.push(block({
          rowNumber,
          productName,
          reasons: [
            !retailer && !item.plannedRetailer ? "missing retailer" : null,
            !product && !item.plannedProduct ? "missing product" : null,
          ].filter(Boolean),
        }));
        continue;
      }
    }

    const unresolvedIdentityIsAmbiguous = item.plannedProduct
      ? isSafeCreateRowAmbiguous(row)
      : !item.productVariant && isAmbiguousFeedRow(row);
    if (unresolvedIdentityIsAmbiguous) {
      report.ambiguousRows.push(block({
        rowNumber,
        productName,
        reason: "ambiguous variant identity",
      }));
      continue;
    }

    const compatibility = item.plannedProduct
      ? { compatible: true, ambiguous: false, warnings: [] }
      : assessVariantCompatibility(row, product, item.productVariant);

    if (!compatibility.compatible || compatibility.ambiguous) {
      const conflict = {
        rowNumber,
        productName,
        productId: product.id,
        reasons: compatibility.reasons.length
          ? compatibility.reasons
          : ["ambiguous variant identity"],
      };

      report.ambiguousRows.push(conflict);
      block(conflict);
      addConflictByReason(report, conflict, conflict.reasons);
      continue;
    }

    if (compatibility.warnings.length > 0) {
      report.incompleteEvidenceRows.push({
        rowNumber,
        productName,
        productId: product.id,
        warnings: compatibility.warnings,
      });
    }

    if (productLevelGtin) {
      if (product?.gtin && product.gtin !== productLevelGtin) {
        report.gtinConflicts.push(block({
          rowNumber,
          productName,
          productId: product.id,
          existingGtin: product.gtin,
          candidateGtin: productLevelGtin,
        }));
        continue;
      }
    }

    if (externalGtin) {
      if (mapping?.external_gtin && mapping.external_gtin !== externalGtin) {
        report.externalGtinConflicts.push(block({
          rowNumber,
          productName,
          productId: product.id,
          retailerId: retailer.id,
          existingExternalGtin: mapping.external_gtin,
          candidateExternalGtin: externalGtin,
        }));
        continue;
      }

    }

    approvedCandidates.push({
      ...item,
      productLevelGtin,
      externalGtin,
      variantKey: rowIdentityKey(row),
      collisionKey: `${retailer?.id || item.plannedRetailer?.slug}:${product?.id || item.plannedProduct?.slug}`,
    });
  }

  const groups = new Map();

  for (const item of approvedCandidates) {
    const group = groups.get(item.collisionKey) || [];
    group.push(item);
    groups.set(item.collisionKey, group);
  }

  const collisionRowNumbers = new Set();

  for (const [collisionKey, group] of groups) {
    const variantKeys = new Set(group.map((item) => item.variantKey));

    if (variantKeys.size <= 1) {
      continue;
    }

    const externalVariantIds = group.map((item) =>
      String(item.row.external_variant_id || "").trim()
    );
    const canonicalVariantIds = group.map((item) => item.productVariant?.id || null);
    const plannedVariantKeys = group.map((item) =>
      item.productVariant?.planned_create
        ? `${item.productVariant.product_id}:${item.productVariant.variant_key}`
        : null
    );
    const hasDistinctResolvedVariants =
      externalVariantIds.every(Boolean) &&
      canonicalVariantIds
        .map((id, index) => id || plannedVariantKeys[index])
        .every(Boolean) &&
      new Set(externalVariantIds).size === group.length &&
      new Set(canonicalVariantIds.map((id, index) => id || plannedVariantKeys[index])).size === group.length;

    if (hasDistinctResolvedVariants) {
      continue;
    }

    group.forEach((item) => collisionRowNumbers.add(item.rowNumber));
    group.forEach((item) => block({
      rowNumber: item.rowNumber,
      productName: String(item.row.product_name || "").trim(),
      reason: "multiple unresolved feed variants share one retailer-product identity",
    }));
    report.collisionGroups.push({
      collisionKey,
      retailerId: group[0].retailer?.id || null,
      productId: group[0].product?.id || null,
      rows: group.map((item) => ({
        rowNumber: item.rowNumber,
        productName: String(item.row.product_name || "").trim(),
      })),
      reason:
        "multiple unresolved feed variants share one retailer-product identity",
    });
  }

  report.approvedRows = approvedCandidates.filter(
    (item) =>
      !collisionRowNumbers.has(item.rowNumber) &&
      !conflictingDedupeRowNumbers.has(item.rowNumber)
  );

  if (options.prepareApprovedRows) {
    options.prepareApprovedRows(report.approvedRows);
  }

  if (planBuilder) {
    for (const item of report.approvedRows) {
      item.importPlan = planBuilder(item);
    }
  }

  for (const item of report.approvedRows) {
    const productName = String(item.row.product_name || "").trim();
    const retailerProductFields = [
      "external_product_id", "external_variant_id", "external_sku",
      "external_options", "external_gtin", "external_url", "product_variant_id",
    ];
    const retailerProductAfter = item.importPlan?.retailer_product.values || {};
    const retailerProductReportItem = {
      rowNumber: item.rowNumber,
      productName,
      changes: changedFieldReport(
        item.mapping,
        retailerProductAfter,
        retailerProductFields
      ),
    };

    if (item.plannedRetailer && !plannedRetailerSlugs.has(item.plannedRetailer.slug)) {
      plannedRetailerSlugs.add(item.plannedRetailer.slug);
      report.newRetailersToCreate.push({
        rowNumber: item.rowNumber,
        name: item.plannedRetailer.name,
        slug: item.plannedRetailer.slug,
      });
    }

    if (item.plannedProduct && !plannedProductSlugs.has(item.plannedProduct.slug)) {
      plannedProductSlugs.add(item.plannedProduct.slug);
      report.newProductsToCreate.push({
        rowNumber: item.rowNumber,
        productName,
        slug: item.plannedProduct.slug,
      });
    }

    if (["create_variant", "create_reviewed_variant"].includes(item.importPlan?.product_variant.action)) {
      report.productVariantsToCreate.push({
        rowNumber: item.rowNumber,
        productName,
        productId: item.product?.id || null,
        productSlug: item.plannedProduct?.slug || null,
        values: item.importPlan.product_variant.values,
      });
    }

    if (item.importPlan?.retailer_product.action === "create") {
      report.retailerProductsToCreate.push(retailerProductReportItem);
    } else if (item.importPlan?.retailer_product.action === "update") {
      report.retailerProductsToUpdate.push(retailerProductReportItem);
    } else {
      report.retailerProductsUnchanged.push(retailerProductReportItem);
    }

    const offerAfter = {
      ...(item.importPlan?.offer.values || {}),
      product_variant_id: item.productVariant?.id || null,
      retailer_product_id: item.mapping?.id || null,
    };
    const offerReportItem = {
      rowNumber: item.rowNumber,
      productName,
      changes: changedFieldReport(item.existingOffer, offerAfter, [
        "price", "shipping_cost", "total_price", "in_stock", "url",
        "product_variant_id", "retailer_product_id",
      ]),
    };
    const offerPlan = item.offerPlan || {
      action: "create",
      priceChanged: false,
      shippingChanged: false,
      stockChanged: false,
      urlChanged: false,
      createsPriceHistory: true,
    };

    if (offerPlan.action === "create") {
      report.offersToCreate.push(offerReportItem);
    } else if (offerPlan.action === "update") {
      report.offersToUpdate.push(offerReportItem);
    } else {
      report.offersUnchanged.push(offerReportItem);
    }

    if (offerPlan.createsPriceHistory) {
      report.priceHistoryRowsToCreate.push(offerReportItem);
    }

    if (offerPlan.priceChanged) {
      report.priceChanges.push(offerReportItem);
    }

    if (offerPlan.shippingChanged) {
      report.shippingChanges.push(offerReportItem);
    }

    if (
      offerPlan.stockChanged &&
      !offerPlan.priceChanged &&
      !offerPlan.shippingChanged &&
      !offerPlan.urlChanged
    ) {
      report.stockOnlyChanges.push(offerReportItem);
    }

    if (
      offerPlan.urlChanged &&
      !offerPlan.priceChanged &&
      !offerPlan.shippingChanged &&
      !offerPlan.stockChanged
    ) {
      report.urlOnlyChanges.push(offerReportItem);
    }

    if (!item.productLevelGtin && item.externalGtin) {
      report.productGtinBlocked.push({
        rowNumber: item.rowNumber,
        productName,
        gtin: item.externalGtin,
      });
    }

    if (item.externalGtin) {
      report.externalGtinStoredOrUpdated.push({
        rowNumber: item.rowNumber,
        productName,
        gtin: item.externalGtin,
      });
    }

    if (item.shippingInferredFromPolicy) {
      report.shippingInferredFromPolicy.push({
        rowNumber: item.rowNumber,
        productName,
        shippingCost: item.row.shipping_cost,
        reason: "shipping inferred from retailer policy",
      });
    }
  }

  const resolvedByRow = new Map(
    resolvedRows.map((item) => [item.rowNumber, item.row])
  );
  report.blockedRows = report.blockedRows.map((entry) => {
    const row = resolvedByRow.get(entry.rowNumber) || {};
    return {
      ...entry,
      block_reason:
        entry.block_reason || entry.reason || (entry.reasons || []).join("; "),
      context: {
        rowNumber: entry.rowNumber,
        productName: entry.productName || String(row.product_name || "").trim(),
        slug: String(row.slug || "").trim() || null,
        external_product_id: String(row.external_product_id || "").trim() || null,
        external_variant_id: String(row.external_variant_id || "").trim() || null,
        external_url: String(row.external_url || row.url || "").trim() || null,
      },
    };
  });

  return report;
}

function formatPreflightReport(report) {
  return [
    "Import safety report",
    `  approved rows: ${report.approvedRows.length}`,
    `  deduplicated identical rows: ${report.deduplicatedRows.length}`,
    `  invalid rows: ${report.invalidRows.length}`,
    `  unmatched rows: ${report.unmatchedRows.length}`,
    `  exclusions: ${report.exclusions.length}`,
    `  ambiguous rows: ${report.ambiguousRows.length}`,
    `  collision groups: ${report.collisionGroups.length}`,
    `  GTIN conflicts: ${report.gtinConflicts.length}`,
    `  external GTIN conflicts: ${report.externalGtinConflicts.length}`,
    `  size conflicts: ${report.sizeConflicts.length}`,
    `  pack-count conflicts: ${report.packCountConflicts.length}`,
    `  format conflicts: ${report.formatConflicts.length}`,
    `  product GTIN blocked: ${report.productGtinBlocked.length}`,
    `  external GTIN stored or updated: ${report.externalGtinStoredOrUpdated.length}`,
    `  shipping inferred from retailer policy: ${report.shippingInferredFromPolicy.length}`,
    `  new retailers would be created: ${report.newRetailersToCreate.length}`,
    `  new products would be created: ${report.newProductsToCreate.length}`,
    `  product_variants would be created: ${report.productVariantsToCreate.length}`,
    `  retailer_products would be created: ${report.retailerProductsToCreate.length}`,
    `  retailer_products would be updated: ${report.retailerProductsToUpdate.length}`,
    `  retailer_products unchanged: ${report.retailerProductsUnchanged.length}`,
    `  blocked rows: ${report.blockedRows.length}`,
    `  offers would be created: ${report.offersToCreate.length}`,
    `  offers would be updated: ${report.offersToUpdate.length}`,
    `  offers unchanged: ${report.offersUnchanged.length}`,
    `  price_history rows would be created: ${report.priceHistoryRowsToCreate.length}`,
    `  price changes: ${report.priceChanges.length}`,
    `  shipping changes: ${report.shippingChanges.length}`,
    `  stock-only changes: ${report.stockOnlyChanges.length}`,
    `  URL-only changes: ${report.urlOnlyChanges.length}`,
  ].join("\n");
}

module.exports = {
  cataloguePolicyDecision,
  assertCataloguePolicyAllowsRecords,
  assertCataloguePolicyAllowsPlan,
  cataloguePolicyReviewDecision,
  CATALOGUE_POLICY_REVIEW_FIELDS,
  catalogueScopeBindings,
  reconcileApprovedCatalogueScope,
  analyzeFeedRows,
  assessVariantCompatibility,
  formatPreflightReport,
  getExternalGtin,
  getProductLevelGtin,
  getProhibitedCatalogueTypeReason,
  getSafeCreateExclusionReasons,
  isAmbiguousFeedRow,
  isSafeCreateRowAmbiguous,
  isProductGtinVerified,
  normalizeComparableText,
  normalizeFlavour,
  parseFlavour,
  parsePackCount,
  parseProductFormat,
  parseSize,
  parseStrictBoolean,
  parseVariantIdentity,
  productFamilyKey,
  rowIdentityKey,
  sizeKey,
};
