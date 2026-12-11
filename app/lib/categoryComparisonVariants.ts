import "server-only";

import { supabaseAdmin } from "./supabaseAdmin";
import type {
  ComparisonNutritionVariant,
  RawCategoryComparisonProduct,
  RawComparisonOffer,
} from "./categoryComparison";

type RetailerProductVariantRow = {
  id: number | string;
  product_variant: ComparisonNutritionVariant | ComparisonNutritionVariant[];
};

type ProductVariantRows = {
  retailer_products: RetailerProductVariantRow[] | null;
};

export async function resolveCategoryComparisonVariants<
  T extends RawCategoryComparisonProduct,
>(products: T[], options: { failOnError?: boolean } = {}): Promise<T[]> {
  const retailerProductIds = [
    ...new Set(
      products.flatMap((product) =>
        (product.offers || [])
          .map((offer) => offer.retailer_product_id)
          .filter((id): id is number | string => id !== null)
          .map(String)
      )
    ),
  ];

  if (retailerProductIds.length === 0) return products;

  const { data, error } = await supabaseAdmin
    .from("products")
    .select(`
      retailer_products!retailer_products_product_id_fkey (
        id,
        product_variant:product_variants!retailer_products_variant_product_fkey (
          id,
          product_id,
          display_name,
          flavour_label,
          pack_count,
          size_value,
          size_unit,
          product_format,
          nutrition_override,
          is_active
        )
      )
    `)
    .in("id", [...new Set(products.map((product) => String(product.id)))])
    .in("retailer_products.id", retailerProductIds);

  if (error && options.failOnError) {
    throw new Error("Unable to resolve exact product variants for comparison.");
  }

  const variantByRetailerProductId = new Map(
    ((data || []) as unknown as ProductVariantRows[])
      .flatMap((product) => product.retailer_products || [])
      .map((row) => [
        String(row.id),
        Array.isArray(row.product_variant)
          ? row.product_variant[0] || null
          : row.product_variant || null,
      ])
  );

  // Grouping keeps the REST row cap per product rather than across all mappings.
  // An incomplete response must never turn a missing cheaper offer into savings.
  const incomplete = retailerProductIds.some((id) => !variantByRetailerProductId.has(id));
  if (incomplete && options.failOnError) {
    throw new Error("Incomplete exact product variants for comparison.");
  }

  return products.map((product) => ({
    ...product,
    offers: (product.offers || []).map((offer): RawComparisonOffer => {
      const variant = error || incomplete
        ? null
        : variantByRetailerProductId.get(String(offer.retailer_product_id)) ||
          null;
      const resolved = variant && (
        offer.product_variant_id === undefined || String(offer.product_variant_id) === String(variant.id)
      ) ? variant : null;
      return {
        ...offer,
        product_variant: resolved,
        variant_resolution: resolved ? "resolved" : "unresolved",
      };
    }),
  }));
}
