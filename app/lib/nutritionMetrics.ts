export type NutritionScalar = number | string | null;

export type ProductNutritionMetrics = {
  net_weight_g: NutritionScalar;
  serving_count_verified: NutritionScalar;
  serving_size_g: NutritionScalar;
  protein_per_serving_g: NutritionScalar;
  creatine_per_serving_g: NutritionScalar;
  product_format: string | null;
  unit_pricing_verified: boolean | null;
  unit_count?: NutritionScalar;
  unit_type?: string | null;
  nutrition_verified: boolean | null;
};

export type VariantNutritionMetrics = {
  size_value?: NutritionScalar;
  size_unit?: string | null;
  pack_count?: NutritionScalar;
  product_format?: string | null;
  nutrition_override?: Record<string, unknown> | null;
} | null;

const NUTRITION_VALUE_KEYS = new Set([
  "protein_per_serving_g",
  "creatine_per_serving_g",
  "serving_size_g",
]);

const UNIT_VALUE_KEYS = new Set([
  "net_weight_g",
  "serving_count_verified",
  "serving_size_g",
]);

const PHYSICAL_PACK_VALUE_KEYS = new Set(["net_weight_g", "net_volume_ml", "unit_count", "unit_type", "product_format"]);

const PACK_WEIGHT_ROUNDING_TOLERANCE_RATE = 0.01;

const PRODUCT_LEVEL_NUTRITION_FIELDS = [
  "net_weight_g", "serving_count_verified", "serving_size_g", "protein_per_serving_g",
] as const;
export type ProductLevelNutritionField = typeof PRODUCT_LEVEL_NUTRITION_FIELDS[number];
type NutritionMetricsWithProvenance = ProductNutritionMetrics & {
  productLevelFields: ProductLevelNutritionField[];
  physicalUnitPricingVerified: boolean;
};

function hasOwn(object: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function overrideValue<T>(
  override: Record<string, unknown>,
  key: string,
  fallback: T
) {
  return hasOwn(override, key) ? override[key] as T : fallback;
}

function positiveNumber(value: unknown) {
  if (value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function variantWeightG(variant: VariantNutritionMetrics) {
  if (variant?.size_unit?.trim().toLowerCase() !== "g") return null;
  const weight = positiveNumber(variant.size_value);
  // Bar variants store the mass of one bar, not the total carton contents.
  // Other formats retain their existing size semantics.
  const count = positiveInteger(variant.pack_count);
  return weight !== null && variant.product_format === "bar" && count !== null
    ? positiveNumber(weight * count)
    : weight;
}

function packWeightRoundingTolerance(packWeight: number) {
  return Math.max(1, packWeight * PACK_WEIGHT_ROUNDING_TOLERANCE_RATE);
}

function isMaterialPackMismatch(
  structuralVariantWeight: number | null,
  productWeight: number | null
) {
  if (structuralVariantWeight === null || productWeight === null) return false;

  const roundingTolerance = packWeightRoundingTolerance(
    Math.max(structuralVariantWeight, productWeight)
  );

  return Math.abs(structuralVariantWeight - productWeight) > roundingTolerance;
}

function overridesAny(
  override: Record<string, unknown>,
  keys: Set<string>
) {
  return Array.from(keys).some((key) => hasOwn(override, key));
}

function positiveInteger(value: unknown) {
  const number = positiveNumber(value);
  return number !== null && Number.isInteger(number) ? number : null;
}

export function hasVariantAlignedReviewedNutrition(
  variant: VariantNutritionMetrics,
  override: Record<string, unknown>
) {
  const structuralVariantWeight = variantWeightG(variant);
  const servingCount = positiveInteger(override.serving_count_verified);
  const servingSize = positiveNumber(override.serving_size_g);

  if (
    structuralVariantWeight === null ||
    servingCount === null ||
    servingSize === null ||
    override.nutrition_verified !== true ||
    Math.abs(structuralVariantWeight - servingCount * servingSize) >
      packWeightRoundingTolerance(structuralVariantWeight)
  ) {
    return false;
  }

  let hasReviewedNutrient = false;
  for (const nutrient of [
    "protein_per_serving_g",
    "creatine_per_serving_g",
  ]) {
    if (!hasOwn(override, nutrient)) continue;
    const amount = positiveNumber(override[nutrient]);
    if (amount === null || amount > servingSize) return false;
    hasReviewedNutrient = true;
  }

  return hasReviewedNutrient;
}

function hasCompleteApprovedVariantNutrition(
  product: ProductNutritionMetrics,
  override: Record<string, unknown>,
  structuralVariantWeight: number
) {
  if (
    positiveNumber(override.net_weight_g) !== structuralVariantWeight ||
    positiveInteger(override.serving_count_verified) === null ||
    positiveNumber(override.serving_size_g) === null ||
    typeof override.product_format !== "string" ||
    override.product_format.trim().length === 0 ||
    override.unit_pricing_verified !== true ||
    override.nutrition_verified !== true
  ) {
    return false;
  }

  if (
    override.source_type !== "manufacturer_product_page" ||
    typeof override.source_url !== "string" ||
    !/^https:\/\//.test(override.source_url) ||
    typeof override.evidence !== "string" ||
    override.evidence.trim().length < 20
  ) {
    return false;
  }

  const servingCount = positiveInteger(override.serving_count_verified) as number;
  const servingSize = positiveNumber(override.serving_size_g) as number;
  if (
    Math.abs(structuralVariantWeight - servingCount * servingSize) > servingSize
  ) {
    return false;
  }

  if (
    positiveNumber(product.protein_per_serving_g) !== null &&
    positiveNumber(override.protein_per_serving_g) === null
  ) {
    return false;
  }

  if (
    positiveNumber(product.creatine_per_serving_g) !== null &&
    positiveNumber(override.creatine_per_serving_g) === null
  ) {
    return false;
  }

  return true;
}

export function getEffectiveNutritionMetrics(
  product: ProductNutritionMetrics,
  variant: VariantNutritionMetrics
): ProductNutritionMetrics;
export function getEffectiveNutritionMetrics(
  product: ProductNutritionMetrics,
  variant: VariantNutritionMetrics,
  includeProvenance: true
): NutritionMetricsWithProvenance;
export function getEffectiveNutritionMetrics(
  product: ProductNutritionMetrics,
  variant: VariantNutritionMetrics,
  includeProvenance?: true
): ProductNutritionMetrics | NutritionMetricsWithProvenance {
  const override =
    variant?.nutrition_override &&
    typeof variant.nutrition_override === "object" &&
    !Array.isArray(variant.nutrition_override)
      ? variant.nutrition_override
      : {};
  const structuralVariantWeight = variantWeightG(variant);
  const productWeight = positiveNumber(product.net_weight_g);
  const hasStructuralBarPackWeight = structuralVariantWeight !== null &&
    variant?.product_format === "bar" && (positiveInteger(variant.pack_count) ?? 0) > 1;
  const distinctPackWeight =
    structuralVariantWeight !== null &&
    productWeight !== null &&
    structuralVariantWeight !== productWeight;
  const materialPackMismatch =
    structuralVariantWeight !== null &&
    isMaterialPackMismatch(structuralVariantWeight, productWeight);
  const hasLegacyCompleteOverride =
    materialPackMismatch &&
    hasCompleteApprovedVariantNutrition(
      product,
      override,
      structuralVariantWeight
    );
  const hasVariantAlignedOverride =
    materialPackMismatch &&
    hasVariantAlignedReviewedNutrition(variant, override);
  const failClosedForPackMismatch =
    materialPackMismatch &&
    !hasLegacyCompleteOverride &&
    !hasVariantAlignedOverride;
  const nutritionVerified = overridesAny(override, NUTRITION_VALUE_KEYS)
    ? override.nutrition_verified === true
    : overrideValue(
      override,
      "nutrition_verified",
      product.nutrition_verified
    ) === true;
  const unitPricingVerified = overridesAny(override, UNIT_VALUE_KEYS)
    ? override.unit_pricing_verified === true
    : overrideValue(
      override,
      "unit_pricing_verified",
      product.unit_pricing_verified
    ) === true;

  const effective = {
    net_weight_g: (
      hasVariantAlignedOverride || hasStructuralBarPackWeight
        ? structuralVariantWeight
        : overrideValue(
          override,
          "net_weight_g",
          structuralVariantWeight ?? product.net_weight_g
        )
    ) as NutritionScalar,
    serving_count_verified: overrideValue(
      override,
      "serving_count_verified",
      distinctPackWeight ? null : product.serving_count_verified
    ) as NutritionScalar,
    serving_size_g: overrideValue(
      override,
      "serving_size_g",
      distinctPackWeight ? null : product.serving_size_g
    ) as NutritionScalar,
    protein_per_serving_g: overrideValue(
      override,
      "protein_per_serving_g",
      distinctPackWeight ? null : product.protein_per_serving_g
    ) as NutritionScalar,
    creatine_per_serving_g: overrideValue(
      override,
      "creatine_per_serving_g",
      distinctPackWeight ? null : product.creatine_per_serving_g
    ) as NutritionScalar,
    product_format: overrideValue(
      override,
      "product_format",
      variant?.product_format || product.product_format
    ) as string | null,
    unit_pricing_verified: unitPricingVerified,
    nutrition_verified: nutritionVerified,
  };

  const metrics = failClosedForPackMismatch ? {
    ...effective,
    serving_count_verified: null,
    serving_size_g: null,
    protein_per_serving_g: null,
    creatine_per_serving_g: null,
    nutrition_verified: false,
  } : effective;

  if (!includeProvenance) return metrics;

  const explicitUnitCount = positiveInteger(override.unit_count);
  const matchingPhysicalCount = !hasOwn(override, "unit_count") ||
    (explicitUnitCount !== null && explicitUnitCount === positiveInteger(product.unit_count));
  const matchingPhysicalType = (!hasOwn(override, "unit_type") || override.unit_type === product.unit_type) &&
    (!variant?.product_format || !product.unit_type || variant.product_format === product.unit_type);
  // Serving facts do not replace verification of an otherwise unchanged physical pack.
  const physicalUnitPricingVerified = !materialPackMismatch && matchingPhysicalCount && matchingPhysicalType &&
    (overridesAny(override, PHYSICAL_PACK_VALUE_KEYS)
      ? override.unit_pricing_verified === true
      : overrideValue(override, "unit_pricing_verified", product.unit_pricing_verified) === true);

  return {
    ...metrics,
    physicalUnitPricingVerified,
    productLevelFields: variant ? PRODUCT_LEVEL_NUTRITION_FIELDS.filter((field) =>
      !hasOwn(override, field) && positiveNumber(metrics[field]) !== null &&
      (field !== "net_weight_g" || structuralVariantWeight === null)
    ) : [],
  };
}
