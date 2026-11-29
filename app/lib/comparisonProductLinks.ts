import type { CategoryComparisonRow } from "./categoryComparison";

function databaseId(value: unknown) {
  if (typeof value === "number" && !Number.isSafeInteger(value)) return null;
  if (typeof value !== "number" && typeof value !== "string") return null;
  return /^[1-9][0-9]*$/.test(String(value)) ? String(value) : null;
}

export function confirmedComparisonVariantId(
  row: Pick<CategoryComparisonRow, "id" | "bestOffer">
) {
  const variant = row.bestOffer?.nutritionVariant;
  const productId = databaseId(row.id);
  return row.bestOffer?.variantResolution === "resolved" &&
    variant?.is_active === true && productId !== null &&
    databaseId(variant.product_id) === productId
    ? databaseId(variant.id)
    : null;
}

function normalizedVariantId(exactVariantId: string | null) {
  const value = exactVariantId?.trim() || "";
  return /^[1-9][0-9]*$/.test(value) ? value : null;
}

function withAnchor(href: string, anchor: string | null) {
  if (!anchor) return href;
  const withoutExistingAnchor = href.split("#", 1)[0];
  return `${withoutExistingAnchor}#${encodeURIComponent(anchor)}`;
}

export function comparisonProductHref(
  productUrl: string,
  exactVariantId: string | null,
  anchor: string | null = null
) {
  const variantId = normalizedVariantId(exactVariantId);
  if (!variantId) return withAnchor(productUrl, anchor);

  const withoutExistingAnchor = productUrl.split("#", 1)[0];
  const separator = withoutExistingAnchor.includes("?") ? "&" : "?";
  return withAnchor(
    `${withoutExistingAnchor}${separator}variant=${encodeURIComponent(variantId)}`,
    anchor
  );
}
