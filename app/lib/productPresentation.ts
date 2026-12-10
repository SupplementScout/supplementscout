import type { VariantNutritionMetrics } from "./nutritionMetrics";

export type ProductPresentationInput = {
  id: string | number;
  name: string;
  brand: string | null;
  category: string | null;
  product_format: string | null;
  net_weight_g: number | string | null;
  net_volume_ml: number | string | null;
  serving_count_verified: number | string | null;
  unit_count: number | string | null;
  unit_type: string | null;
  units_per_serving?: number | null;
  serving_size_g?: number | string | null;
  serving_size_ml?: number | string | null;
  protein_per_serving_g?: number | string | null;
  creatine_per_serving_g?: number | string | null;
  nutrition_verified?: boolean | null;
};

export type ProductKeyFact = {
  label: string;
  value: string;
};

export type SelectedVariantPresentationMetrics = Pick<
  ProductPresentationInput,
  | "product_format"
  | "net_weight_g"
  | "serving_count_verified"
  | "units_per_serving"
  | "serving_size_g"
  | "protein_per_serving_g"
  | "creatine_per_serving_g"
  | "nutrition_verified"
> & Partial<Pick<ProductPresentationInput, "unit_count" | "unit_type">>;

const GYM_HIGH_WHEY_ID = "510";
const GYM_HIGH_WHEY_NAME = "GYM HIGH Whey Pro Synergy Dynamic 600g";
const GYM_HIGH_WHEY_SUMMARY =
  "GYM HIGH Whey Pro Synergy Dynamic is a 600 g protein powder made with 50% whey isolate and 50% micellar casein. It provides 20 servings and includes added probiotics.";

// Owner-reviewed identity only: never apply the standard powder's buying copy
// to another ABE product, a guessed slug match or a renamed catalogue identity.
export function isStandardAbeProduct(
  product: Pick<ProductPresentationInput, "id" | "name" | "brand" | "category" | "product_format"> & { slug: string | null }
) {
  return String(product.id) === "215" &&
    product.slug === "applied-nutrition-abe-ultimate-pre-workout-315g" &&
    product.name === "Applied Nutrition ABE Ultimate Pre-Workout 315g" &&
    product.brand === "Applied Nutrition" && product.category === "Pre Workout" &&
    (product.product_format === null || product.product_format === "powder");
}

// The canonical Pump record has a legacy null format; exact active 500 g
// powder variants are resolved separately. This guard makes no nutrition claim.
export function isAbePumpProduct(
  product: Pick<ProductPresentationInput, "id" | "name" | "brand" | "category" | "product_format"> & { slug: string | null }
) {
  return String(product.id) === "481" &&
    product.slug === "applied-nutrition-abe-pump-500g" &&
    product.name === "Applied Nutrition ABE Pump 500g" &&
    product.brand === "Applied Nutrition" && product.category === "Pre Workout" &&
    (product.product_format === null || product.product_format === "powder");
}

// The reviewed Clear Whey identity is a powder. Keep this copy off Impact
// Whey, other brands' clear whey and any changed catalogue identity.
export function isMyproteinClearWheyProduct(
  product: Pick<ProductPresentationInput, "id" | "name" | "brand" | "category" | "product_format"> & { slug: string | null }
) {
  return String(product.id) === "1470" &&
    product.slug === "myprotein-clear-whey-protein-isolate" &&
    product.name === "Myprotein Clear Whey Protein Isolate" &&
    product.brand === "Myprotein" && product.category === "Whey Protein" &&
    product.product_format === "powder";
}

function cleanText(value: string | null | undefined) {
  return (value || "").trim();
}

function cleanBrand(value: string | null | undefined) {
  const brand = cleanText(value);

  return brand.toLowerCase() === "unknown" ? "" : brand;
}

function positiveNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number > 0 ? number : null;
}

function formatNumber(value: number) {
  return value.toLocaleString("en-GB", { maximumFractionDigits: 3 });
}

function formatWeight(value: number | string | null) {
  const grams = positiveNumber(value);

  if (grams === null) {
    return null;
  }

  return grams >= 1000
    ? `${formatNumber(grams / 1000)} kg`
    : `${formatNumber(grams)} g`;
}

function formatVolume(value: number | string | null) {
  const millilitres = positiveNumber(value);

  return millilitres === null ? null : `${formatNumber(millilitres)} ml`;
}

function pluralizeUnit(unitType: string, count: number) {
  const unit = unitType.toLowerCase().replace(/s$/, "");

  return count === 1 ? unit : `${unit}s`;
}

function formatUnitCount(
  countValue: number | string | null,
  unitTypeValue: string | null
) {
  const count = positiveNumber(countValue);
  const unitType = cleanText(unitTypeValue);

  if (count === null || !Number.isInteger(count) || !unitType) {
    return null;
  }

  return `${formatNumber(count)} ${pluralizeUnit(unitType, count)}`;
}

function formatProductFormat(value: string | null) {
  const format = cleanText(value).replace(/[_-]+/g, " ");

  return format
    ? format.replace(/\b\w/g, (character) => character.toUpperCase())
    : null;
}

function includesTerm(name: string, term: string) {
  return name.includes(term) || name.includes(`${term}s`);
}

function nonSupplementKind(name: string, category: string) {
  if (
    category === "accessories" ||
    /\b(?:shaker|bottle|jug|funnel|strap|belt|glove|wrap|sleeve|back\s*pack|bag|pill box|scoop|towel|grip)s?\b/.test(
      name
    )
  ) {
    return "accessory";
  }

  if (
    category.includes("clothing") ||
    category.includes("apparel") ||
    /\b(?:t-shirt|shirt|hoodie|shorts|leggings|vest|joggers|socks)\b/.test(name)
  ) {
    return "clothing item";
  }

  if (
    category === "protein bars" ||
    category.includes("food") ||
    /\b(?:cream of rice|pancakes?|oats?|peanut butter|syrup|sauce|spread|snack|cookies?|brownies?)\b/.test(
      name
    )
  ) {
    return name.includes("protein bar") ? "protein bar" : "food product";
  }

  return null;
}

function supplementKind(product: ProductPresentationInput) {
  const name = cleanText(product.name).toLowerCase();
  const format = cleanText(product.product_format).toLowerCase();
  const category = cleanText(product.category).toLowerCase();
  const nonSupplement = nonSupplementKind(name, category);

  if (nonSupplement) {
    return nonSupplement;
  }

  if (category === "whey protein" || category === "protein") {
    if (format === "powder" && !name.includes("protein") && !name.includes("powder")) {
      return "protein powder";
    }

    return name.includes("protein") ? "supplement" : "protein supplement";
  }

  if (category === "creatine") {
    if (format === "powder" && !name.includes("creatine") && !name.includes("powder")) {
      return "creatine powder";
    }

    return name.includes("creatine") ? "supplement" : "creatine supplement";
  }

  if (category === "pre workout") {
    if (format === "powder" && !name.includes("pre workout") && !name.includes("powder")) {
      return "pre-workout powder";
    }

    return name.includes("pre workout") ? "supplement" : "pre-workout supplement";
  }

  if (category === "vitamins") {
    if (format === "capsule") {
      return includesTerm(name, "capsule")
        ? "vitamin supplement"
        : "vitamin supplement in capsule form";
    }

    if (format === "tablet") {
      return includesTerm(name, "tablet")
        ? "vitamin supplement"
        : "vitamin supplement in tablet form";
    }

    return /\bvitamins?\b/.test(name) ? "supplement" : "vitamin supplement";
  }

  if (category === "health supplements") {
    if (format === "liquid") {
      return name.includes("liquid") ? "health supplement" : "liquid supplement";
    }

    if (!format) {
      return "health supplement";
    }
  }

  if (format === "capsule") {
    return includesTerm(name, "capsule") ? "supplement" : "capsule supplement";
  }

  if (format === "tablet") {
    return includesTerm(name, "tablet") ? "supplement" : "tablet supplement";
  }

  if (format === "powder") {
    return name.includes("powder") ? "supplement" : "powdered supplement";
  }

  if (format === "liquid") {
    return name.includes("liquid") ? "supplement" : "liquid supplement";
  }

  if (
    category === "amino acids" ||
    category === "mass gainer" ||
    category === "weight management"
  ) {
    const categoryLabel =
      category === "amino acids" ? "amino acid" : category;

    return name.includes(category) ? "supplement" : `${categoryLabel} supplement`;
  }

  return "supplement";
}

function buildVerifiedFactSentence(product: ProductPresentationInput) {
  const weight = formatWeight(product.net_weight_g);
  const volume = formatVolume(product.net_volume_ml);
  const size = weight || volume;
  const servings = positiveNumber(product.serving_count_verified);
  const unitCount = formatUnitCount(product.unit_count, product.unit_type);
  const contents: string[] = [];

  if (servings !== null && Number.isInteger(servings)) {
    contents.push(`${formatNumber(servings)} verified servings`);
  }

  if (unitCount && !(servings !== null && unitCount.startsWith(`${servings} `))) {
    contents.push(unitCount);
  }

  if (size && contents.length > 0) {
    return `This ${size} product contains ${contents.join(" and ")}.`;
  }

  if (size) {
    return `Its verified net ${weight ? "weight" : "volume"} is ${size}.`;
  }

  if (contents.length > 0) {
    return `It contains ${contents.join(" and ")}.`;
  }

  return null;
}

export function buildProductSummary(
  product: ProductPresentationInput,
  options: {
    allowCuratedSummary?: boolean;
    buyingContext?: {
      slug: string | null;
      verifiedPricePerServing: number | null;
      verifiedCostPer5gCreatine: number | null;
    };
  } = {}
) {
  if (String(product.id) === "342" &&
      product.name === "Optimum Nutrition Opti-Men 90 Tablets" &&
      product.brand === "Optimum Nutrition" && product.category === "Health Supplements") {
    return "Compare the 90-tablet pack using the product price and recorded delivery charge together. A lower item price can have a higher delivered total. Check the pack and current total at the retailer before ordering.";
  }
  if (String(product.id) === "17" &&
      product.name === "Optimum Nutrition Gold Standard Pre-Workout 330g" &&
      product.brand === "Optimum Nutrition" && product.category === "Pre Workout") {
    return "Choose the flavour of the 330g powder before comparing offers. Compare the same flavour and pack, including recorded delivery, and check when each price was checked. Other Gold Standard pre-workout packs or formulations should not be treated as equivalent.";
  }
  if (
    options.allowCuratedSummary !== false &&
    String(product.id) === GYM_HIGH_WHEY_ID &&
    product.name === GYM_HIGH_WHEY_NAME
  ) {
    return GYM_HIGH_WHEY_SUMMARY;
  }

  // Body-only experiment: metadata callers retain the existing summary.
  // Use the page's selected-pack metrics and existing pricing gates; these
  // identity pins neither verify nutrition nor depend on an offer being fresh.
  const buying = options.buyingContext;
  if (buying && product.product_format === "powder") {
    if (String(product.id) === "745" && buying.slug === "cnp-loaded-eaa-300g" &&
        product.name === "CNP Loaded EAA 300g" && product.brand === "CNP" &&
        product.category === "Amino Acids" && Number(product.net_weight_g) === 300) {
      return "Compare delivered totals for the same flavour of the 300 g pack across retailers. Prices for other flavours represent different purchase choices. Serving counts and amino acid amounts need separate verification for the chosen flavour.";
    }
    if (String(product.id) === "407" && buying.slug === "cnp-creatine-monohydrate-250g" &&
        product.name === "CNP Creatine Monohydrate 250g" && product.brand === "CNP" &&
        product.category === "Creatine" && Number(product.net_weight_g) === 250) {
      return buying.verifiedCostPer5gCreatine !== null
        ? "For this 250 g tub, the verified cost per 5 g of creatine compares equal creatine amounts across offers. The 5 g comparison unit is not a serving recommendation. Check the full delivered tub price as well when setting your purchase budget."
        : "For this 250 g tub, cost per 5 g needs verified creatine and serving data for the selected variant plus a current delivered total. That comparison value is unavailable for this selection; tub weight alone does not establish a creatine amount per serving.";
    }
    if (String(product.id) === "132" && buying.slug === "applied-nutrition-critical-mass-lean-mass-gainz-24kg" &&
        product.name === "Applied Nutrition Critical Mass Lean Mass Gainz 2.4kg" &&
        product.brand === "Applied Nutrition" && product.category === "Mass Gainer" &&
        Number(product.net_weight_g) === 2400) {
      return buying.verifiedPricePerServing !== null
        ? "For this 2.4 kg tub, the delivered purchase total answers how much to pay now; verified cost per serving answers how much each stated serving costs. Compare serving sizes alongside serving costs, because different serving sizes represent different quantities of powder."
        : "For this 2.4 kg tub, compare the full delivered purchase total when a current offer is available. Verified serving value is unavailable for this selection. The pack weight alone does not establish a serving count or protein content for the chosen flavour.";
    }
  }

  const name = cleanText(product.name) || "This product";
  const brand = cleanBrand(product.brand);
  const kind = supplementKind(product);
  const nameIncludesBrand =
    brand.length > 0 && name.toLowerCase().includes(brand.toLowerCase());
  const brandAttribution = brand && !nameIncludesBrand ? ` from ${brand}` : "";
  const article = /^[aeiou]/i.test(kind) ? "an" : "a";
  const firstSentence = `${name} is ${article} ${kind}${brandAttribution}.`;
  const verifiedFacts = buildVerifiedFactSentence(product);

  return verifiedFacts ? `${firstSentence} ${verifiedFacts}` : firstSentence;
}

function truncateMetadataDescription(value: string, maxLength = 160) {
  const normalized = value.trim().replace(/\s+/g, " ");

  if (normalized.length <= maxLength) {
    return normalized;
  }

  const candidate = normalized.slice(0, maxLength);
  const lastSpace = candidate.lastIndexOf(" ");
  const truncated = (lastSpace > 0 ? candidate.slice(0, lastSpace) : normalized.slice(0, maxLength))
    .replace(/[\s,;:.-]+$/, "");

  return `${truncated}…`;
}

export function buildProductMetadataDescription(
  product: ProductPresentationInput & { slug?: string | null }
) {
  if (String(product.id) === "342" &&
      product.name === "Optimum Nutrition Opti-Men 90 Tablets" &&
      product.brand === "Optimum Nutrition" && product.category === "Health Supplements") {
    return "Compare Optimum Nutrition Opti-Men 90 Tablets prices in the UK. Check current retailer offers, recorded delivery costs and the total before you buy.";
  }
  if (String(product.id) === "17" &&
      product.name === "Optimum Nutrition Gold Standard Pre-Workout 330g" &&
      product.brand === "Optimum Nutrition" && product.category === "Pre Workout") {
    return "Compare Optimum Nutrition Gold Standard Pre-Workout 330g prices in the UK. Choose a flavour and check retailer offers, recorded delivery costs and totals.";
  }
  if (isAbePumpProduct({ ...product, slug: product.slug ?? null })) {
    return "Compare Applied Nutrition ABE Pump 500g prices in the UK. Check flavours, retailer offers, known delivery costs and reviewed caffeine facts where available.";
  }
  if (isMyproteinClearWheyProduct({ ...product, slug: product.slug ?? null })) {
    return "Compare Myprotein Clear Whey Protein Isolate prices in the UK. Check available flavours, exact pack sizes, retailer offers and known delivery costs.";
  }
  return truncateMetadataDescription(buildProductSummary(product));
}

// Only canonical dimensions can describe the selected saleable pack.
export function selectedVariantPack(variant?: VariantNutritionMetrics) {
  const size = positiveNumber(variant?.size_value);
  const count = positiveNumber(variant?.pack_count);
  const unit = cleanText(variant?.size_unit).toLowerCase();
  if (size === null || count === null || !Number.isInteger(count)) return null;
  if (variant?.product_format === "bar" && unit !== "g" && unit !== "kg") return null;

  const label = unit === "g" ? formatWeight(size) :
    unit === "kg" ? formatWeight(size * 1000) :
    unit === "ml" ? formatVolume(size) :
    unit === "l" ? formatVolume(size * 1000) :
    /^(servings?|capsules?|tablets?|sachets?)$/.test(unit) ? formatUnitCount(size, unit) : null;
  if (!label) return null;

  const totalVolumeMl = unit === "ml" ? size * count : unit === "l" ? size * count * 1000 : null;
  const totalWeightG = unit === "g" ? size * count : unit === "kg" ? size * count * 1000 : null;
  return { size, count, unit, label: count === 1 ? label : [count, label].join(" × "), totalVolumeMl, totalWeightG };
}

// Strip a trailing pack expression before inserting the verified dimensions.
const TRAILING_PACK = /(?:^|\s+)(?:(?:box|case|pack)\s+of\s+)?(?:\d+\s*[x×]\s*)?\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l|servings?|capsules?|tablets?|sachets?)$/i;
const PHYSICAL_SUFFIX = /\d\s*(?:kg|g|ml|l)$/i;

export function selectedVariantPresentation(
  product: ProductPresentationInput,
  metrics: SelectedVariantPresentationMetrics,
  variant: (NonNullable<VariantNutritionMetrics> & { is_default?: boolean | null }) | null = null
): ProductPresentationInput {
  const pack = selectedVariantPack(variant);
  const name = product.name.trim();
  const family = name.replace(TRAILING_PACK, "").trim();
  const suffix = name.slice(family.length).trim().toLowerCase().replace(/\s/g, "");
  const sameWeight = pack?.count === 1 && (pack.unit === "g" || pack.unit === "kg") &&
    suffix === String(pack.size) + pack.unit;
  // A selected number of servings can coexist with a verified family weight.
  const displayName = pack && family && !sameWeight && !(/^servings?$/.test(pack.unit) && PHYSICAL_SUFFIX.test(name))
    ? family + " " + pack.label.replace(/(\d)\s+(kg|g|ml|l)\b/g, "$1$2")
    : name;
  return {
    ...product,
    name: displayName,
    product_format: metrics.product_format,
    net_weight_g: pack?.totalWeightG ?? (variant && variant.is_default !== true && !pack ? null : metrics.net_weight_g),
    net_volume_ml: pack?.totalVolumeMl ?? null,
    serving_count_verified: metrics.serving_count_verified,
    unit_count: metrics.unit_count ?? null,
    unit_type: metrics.unit_type ?? null,
    units_per_serving: metrics.units_per_serving ?? null,
    serving_size_g: metrics.serving_size_g,
    serving_size_ml: null,
    protein_per_serving_g: metrics.protein_per_serving_g,
    creatine_per_serving_g: metrics.creatine_per_serving_g,
    nutrition_verified: metrics.nutrition_verified,
  };
}

export function buildProductKeyFacts(
  product: ProductPresentationInput,
  variant?: VariantNutritionMetrics
) {
  const facts: ProductKeyFact[] = [];
  const brand = cleanBrand(product.brand);
  const category = cleanText(product.category);
  const format = formatProductFormat(product.product_format);
  const weight = formatWeight(product.net_weight_g);
  const volume = formatVolume(product.net_volume_ml);
  const servings = positiveNumber(product.serving_count_verified);
  const servingSizeG = positiveNumber(product.serving_size_g);
  const servingSizeMl = positiveNumber(product.serving_size_ml);
  const unitCount = formatUnitCount(product.unit_count, product.unit_type);

  if (brand) facts.push({ label: "Brand", value: brand });
  if (category) facts.push({ label: "Category", value: category });
  if (format) facts.push({ label: "Product format", value: format });
  if (weight) facts.push({ label: "Net weight", value: weight });
  const pack = selectedVariantPack(variant);
  if (pack && pack.count > 1) {
    const barWeight = variant?.product_format === "bar" && pack.unit === "g"
      ? formatWeight(pack.count * pack.size)
      : null;
    facts.push({ label: "Pack size", value: barWeight ? pack.label + " (" + barWeight + " total)" : pack.label });
  }
  if (volume) facts.push({ label: "Net volume", value: volume });
  if (servings !== null && Number.isInteger(servings)) {
    facts.push({
      label: "Verified servings",
      value: `${formatNumber(servings)} servings`,
    });
  }
  if (servingSizeG !== null) {
    facts.push({ label: "Serving size", value: `${formatNumber(servingSizeG)} g` });
  } else if (servingSizeMl !== null) {
    facts.push({ label: "Serving size", value: `${formatNumber(servingSizeMl)} ml` });
  }
  if (unitCount) {
    facts.push({ label: "Unit count", value: unitCount });
    const unitsPerServing = formatUnitCount(product.units_per_serving ?? null, product.unit_type);
    if (unitsPerServing) facts.push({ label: "Units per serving", value: unitsPerServing });
  }

  if (product.nutrition_verified === true) {
    const protein = positiveNumber(product.protein_per_serving_g);
    const creatine = positiveNumber(product.creatine_per_serving_g);

    if (protein !== null) {
      facts.push({
        label: "Protein per serving",
        value: `${formatNumber(protein)} g protein per serving`,
      });
    }
    if (creatine !== null) {
      facts.push({
        label: "Creatine per serving",
        value: `${formatNumber(creatine)} g creatine per serving`,
      });
    }
  }

  return facts;
}
