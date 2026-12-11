import { cache } from "react";
import {
  emptyCategoryComparisonResult,
  evaluateCategoryIndexability,
  normalizeCategoryComparison,
  type CategoryComparisonResult,
  type CategoryComparisonRow,
  type CategoryComparisonSummary,
  type RawCategoryComparisonProduct,
} from "./categoryComparison";
import { resolveCategoryComparisonVariants } from "./categoryComparisonVariants";
import { getEffectiveNutritionMetrics } from "./nutritionMetrics";
import { selectedVariantPack } from "./productPresentation";
import { supabase } from "./supabase";

const PRE_WORKOUT_QUERY_LIMIT = 1000;

export const PRE_WORKOUT_INDEX_GATE = {
  minimumProductsWithMultipleFreshRetailers: 3,
  minimumFreshRetailersAcrossComparisons: 2,
  minimumFreshOffers: 20,
} as const;

const NON_COMPARABLE_PRE_WORKOUT = /\bbundle\b/i;

export type RawPreWorkoutProduct = RawCategoryComparisonProduct;
export type PreWorkoutComparisonRow = CategoryComparisonRow;
export type PreWorkoutComparisonSummary = CategoryComparisonSummary;
export type PreWorkoutComparisonResult = CategoryComparisonResult;

export function isPreWorkoutProduct(product: RawPreWorkoutProduct) {
  return (
    product.is_active === true &&
    product.merged_into_product_id === null &&
    product.merged_at === null &&
    product.category?.trim().toLowerCase() === "pre workout" &&
    !NON_COMPARABLE_PRE_WORKOUT.test(product.name)
  );
}

export function normalizePreWorkoutComparison(
  products: RawPreWorkoutProduct[],
  options: { now?: Date } = {}
): Omit<PreWorkoutComparisonResult, "error"> {
  const result = normalizeCategoryComparison(products, {
    isProductInScope: isPreWorkoutProduct,
    resolveNutritionMetrics: (product, variant) => getEffectiveNutritionMetrics(product, variant, true),
    now: options.now,
  });
  return {
    ...result,
    rows: result.rows.map((row) => {
      const variant = row.bestOffer?.variantResolution === "resolved"
        ? row.bestOffer.nutritionVariant : null;
      const pack = selectedVariantPack(variant);
      if (!variant?.id || variant.is_active !== true || String(variant.product_id) !== row.id || !pack) {
        return { ...row, verifiedServingCount: null, pricePerServing: null, pricePerKg: null };
      }
      const hasCompatibleServings =
        (pack.totalWeightG === null || pack.totalWeightG === row.netWeightG) &&
        (pack.totalVolumeMl === null || pack.totalVolumeMl === row.netVolumeMl) &&
        (!/^servings?$/.test(pack.unit) || pack.size * pack.count === row.verifiedServingCount);
      return {
        ...row,
        productUrl: `${row.productUrl}?variant=${variant.id}`,
        netWeightG: pack.totalWeightG,
        unitCount: null,
        unitType: null,
        verifiedServingCount: hasCompatibleServings ? row.verifiedServingCount : null,
        pricePerServing: hasCompatibleServings ? row.pricePerServing : null,
        pricePerKg: pack.totalWeightG === row.netWeightG ? row.pricePerKg : null,
      };
    }),
  };
}

export function evaluatePreWorkoutIndexability(
  summary: PreWorkoutComparisonSummary,
  structuredDataValid: boolean
) {
  return evaluateCategoryIndexability(
    summary,
    PRE_WORKOUT_INDEX_GATE,
    structuredDataValid
  );
}

async function loadPreWorkoutComparison(): Promise<PreWorkoutComparisonResult> {
  const { data, error } = await supabase
    .from("products")
    .select(
      `
        id,
        slug,
        name,
        brand,
        category,
        image,
        product_format,
        net_weight_g,
        net_volume_ml,
        unit_count,
        unit_type,
        serving_count_verified,
        serving_size_g,
        protein_per_serving_g,
        unit_pricing_verified,
        nutrition_verified,
        is_active,
        merged_into_product_id,
        merged_at,
        offers (
          id,
          retailer_product_id,
          product_variant_id,
          price,
          shipping_cost,
          in_stock,
          last_checked_at,
          url,
          retailer:retailers (
            id,
            name,
            slug
          )
        )
      `
    )
    .eq("is_active", true)
    .is("merged_into_product_id", null)
    .is("merged_at", null)
    .eq("category", "Pre Workout")
    .order("name")
    .range(0, PRE_WORKOUT_QUERY_LIMIT - 1);

  if (error) {
    console.error("Unable to load the Pre Workout comparison.");
    return emptyCategoryComparisonResult();
  }

  const products = await resolveCategoryComparisonVariants((data || []) as RawPreWorkoutProduct[]);
  return {
    ...normalizePreWorkoutComparison(products),
    error: false,
  };
}

export const getPreWorkoutComparison = cache(loadPreWorkoutComparison);
