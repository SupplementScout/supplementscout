import PriceHistoryChart from "../../components/PriceHistoryChart";
import RetailerOfferCard from "../../components/RetailerOfferCard";
import ComparisonTransparencyLinks from "../../components/ComparisonTransparencyLinks";
import SaveToMySupplementsButton from "../../components/SaveToMySupplementsButton";
import ReviewedPreWorkoutFacts from "../../components/ReviewedPreWorkoutFacts";
import StatusBadge from "../../components/StatusBadge";
import SupplementScoutIcon from "../../components/SupplementScoutIcon";
import {
  BetterValueAlternativeLink,
  BetterValueAlternativesImpression,
  ProductViewAnalytics,
  RetailerOfferLink,
  type ProductAnalyticsContext,
} from "../../components/ProductAnalytics";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import {
  formatCurrency,
  formatUnitPrice,
  getDeliveredPrice,
  getKnownProductPrice,
  hasCompleteDeliveredPriceComparison,
  getVerifiedCostPer5gCreatine,
  getVerifiedCostPer25gProtein,
  getVerifiedPricePerCount,
  getVerifiedPricePerKg,
  getVerifiedPricePerLitre,
  getVerifiedPricePerServing,
  getVerifiedPricePerUnit,
} from "../../lib/pricing";
import {
  buildProductKeyFacts,
  buildProductMetadataDescription,
  buildProductSummary,
  isAbePumpProduct,
  isMyproteinClearWheyProduct,
  isStandardAbeProduct,
  selectedVariantPack,
  selectedVariantPresentation,
} from "../../lib/productPresentation";
import {
  buildProductStructuredData,
  productCanonicalUrl,
  serializeJsonLd,
} from "../../lib/productStructuredData";
import {
  buildBestOfferPricePresentation,
  formatOfferCheckedDate,
} from "../../lib/productOfferPresentation";
import { getEffectiveNutritionMetrics } from "../../lib/nutritionMetrics";
import { loadAppliedPreWorkoutFacts } from "../../lib/reviewedPreWorkoutFacts.server";
import { comparisonLinkForProduct } from "../../lib/categoryRoutes";
import {
  getBestProductOffer,
  buildProductOfferComparisons,
  getResolvedOfferVariantId,
  selectProductPageVariant,
  getOfferVariantLabel,
  groupProductOffers,
  productOfferHref,
  type ProductOffer,
  type ProductOfferGroup,
  type ProductOfferRetailer,
  type ProductOfferVariant,
} from "../../lib/productOfferGroups";
import { buildOfferPriceHistory, type HomepageHistoryRecord } from "../../lib/homepageComparisonDetails";
import { supabase } from "../../lib/supabase";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import {
  classifyOfferCollection,
  OFFER_PRESENTATION_LABELS,
  isOfferFresh,
} from "../../lib/offerFreshness";
import {
  BETTER_VALUE_BASIS_LABELS,
  getBetterValueAlternatives,
} from "../../lib/betterValueAlternatives";
import { selectMySupplementPack } from "../../lib/mySupplementsPack";

type ProductRouteProduct = {
  id: string;
  name: string;
  slug: string | null;
  gtin: string | null;
  brand: string | null;
  category: string | null;
  image: string | null;
  price: number | null;
  is_active: boolean | null;
  merged_into_product_id: number | string | null;
  net_weight_g: number | string | null;
  net_volume_ml: number | string | null;
  product_format: string | null;
  unit_count: number | string | null;
  unit_type: string | null;
  serving_size_g: number | string | null;
  serving_size_ml: number | string | null;
  protein_per_serving_g: number | string | null;
  creatine_per_serving_g: number | string | null;
  serving_count_verified: number | string | null;
  nutrition_verified: boolean | null;
  unit_pricing_verified: boolean | null;
};

type ProductOfferQueryRow = Omit<
  ProductOffer,
  "retailer" | "product_variant" | "external_options"
> & {
  retailer_product_id: number | string;
  retailer: ProductOfferRetailer | ProductOfferRetailer[] | null;
};

type ProductOfferEnrichmentRow = {
  id: number | string;
  external_options: Record<string, unknown> | null;
  product_variant: ProductOfferVariant | ProductOfferVariant[] | null;
};

type ProductPageVariant = ProductOfferVariant & {
  product_id: number | string;
};

function relationOne<T>(value: T | T[] | null | undefined) {
  return Array.isArray(value) ? value[0] || null : value || null;
}

function isProductIdValue(value: string) {
  return /^[1-9][0-9]*$/.test(value);
}

async function getProductByRouteParam(id: string, select: string) {
  const query = supabase.from("products").select(select);
  const result = isProductIdValue(id)
    ? await query.eq("id", id).maybeSingle()
    : await query.eq("slug", id).maybeSingle();
  const product = result.data as (ProductRouteProduct & { id?: number | string }) | null;

  return {
    ...result,
    data: product ? { ...product, id: String(product.id) } : null,
  };
}

function knownDeliveredPrice(offer: {
  price: number | string | null;
  shipping_cost: number | string | null;
}) {
  return getDeliveredPrice({
    price: offer.price,
    shipping_cost: offer.shipping_cost,
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  const { data: product } = await getProductByRouteParam(
    id,
    "id, name, slug, brand, category, image, product_format, net_weight_g, net_volume_ml, serving_count_verified, unit_count, unit_type, is_active, merged_into_product_id"
  );

  if (!product) {
    return {
      title: "Product Not Found",
      description: "This product could not be found on SupplementScout.",
    };
  }

  if (product.is_active === false) {
    if (product.merged_into_product_id !== null) {
      permanentRedirect(`/product/${String(product.merged_into_product_id)}`);
    }
    notFound();
  }
  const description = buildProductMetadataDescription(product);
  const productUrl = productCanonicalUrl(product);

  return {
    title: product.name,
    description,
    alternates: {
      canonical: productUrl,
    },
    openGraph: {
      title: `${product.name} | SupplementScout`,
      description,
      url: productUrl,
      type: "website",
      images: product.image
        ? [
          {
            url: product.image,
            alt: product.name,
          },
        ]
        : [],
    },
    twitter: {
      card: product.image ? "summary_large_image" : "summary",
      title: `${product.name} | SupplementScout`,
      description,
      images: product.image ? [product.image] : [],
    },
  };
}
export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ variant?: string | string[] }>;
}) {
  const { id } = await params;
  const routeSearchParams = await (
    searchParams || Promise.resolve<{ variant?: string | string[] }>({})
  );
  const requestedVariantValue = Array.isArray(routeSearchParams.variant)
    ? routeSearchParams.variant[0]
    : routeSearchParams.variant;
  const requestedVariantId = requestedVariantValue && /^[1-9][0-9]*$/.test(requestedVariantValue)
    ? requestedVariantValue
    : null;

  const { data: product, error } = await getProductByRouteParam(id, "*");
  if (error || !product) {
    notFound();
  }
  if (product.is_active === false && product.merged_into_product_id !== null) {
    permanentRedirect(`/product/${String(product.merged_into_product_id)}`);
  }
  if (product.is_active === false) {
    notFound();
  }
  const { data: offers } = await supabase
    .from("offers")
    .select(`
    *,
    retailer:retailers (
      id,
      name,
      slug,
      website,
      logo
    )
  `)
    .eq("product_id", product.id)
    .order("price", { ascending: true });

  const isPreWorkoutProduct =
    product.category?.trim().toLowerCase() === "pre workout";
  const { data: productVariantData, error: productVariantError } = isPreWorkoutProduct
    ? await supabaseAdmin
        .from("product_variants")
        .select("id,product_id,variant_key,display_name,flavour_label,size_value,size_unit,pack_count,product_format,nutrition_override,is_default,is_active")
        .eq("product_id", product.id)
        .eq("is_active", true)
        .order("display_name")
    : requestedVariantId
      ? await supabaseAdmin
          .from("product_variants")
          .select("id,product_id,variant_key,display_name,flavour_label,size_value,size_unit,pack_count,product_format,nutrition_override,is_default,is_active")
          .eq("product_id", product.id)
          .eq("id", requestedVariantId)
          .eq("is_active", true)
      : { data: [], error: null };
  const productVariants = productVariantError
    ? []
    : (productVariantData || []) as unknown as ProductPageVariant[];
  const appliedFactsByVariant = await loadAppliedPreWorkoutFacts(
    productVariants.map((variant) => ({
      id: variant.id,
      product_id: variant.product_id,
      nutrition_override: variant.nutrition_override,
    }))
  );

  const offerRows = (offers || []) as unknown as ProductOfferQueryRow[];
  const retailerProductIds = offerRows.map((offer) => offer.retailer_product_id);
  const { data: retailerProducts } = retailerProductIds.length > 0
    ? await supabaseAdmin
      .from("retailer_products")
      .select(`
        id,
        external_options,
        product_variant:product_variants!retailer_products_variant_product_fkey (
          id,
          product_id,
          is_active,
          variant_key,
          display_name,
          flavour_label,
          size_value,
          size_unit,
          pack_count,
          product_format,
          nutrition_override,
          is_default
        )
      `)
      .in("id", retailerProductIds)
    : { data: [] };
  const enrichmentByRetailerProductId = new Map(
    ((retailerProducts || []) as unknown as ProductOfferEnrichmentRow[]).map(
      (retailerProduct) => [String(retailerProduct.id), retailerProduct]
    )
  );

  const allProductOffers = offerRows.map(
    (offer): ProductOffer => {
      const retailerProduct = enrichmentByRetailerProductId.get(
        String(offer.retailer_product_id)
      );

      return {
        id: offer.id,
        retailer_id: offer.retailer_id,
        product_variant_id: offer.product_variant_id,
        price: offer.price,
        shipping_cost: offer.shipping_cost,
        total_price: offer.total_price,
        in_stock: offer.in_stock,
        url: offer.url,
        last_checked_at: offer.last_checked_at,
        retailer: relationOne(offer.retailer),
        product_variant: relationOne(retailerProduct?.product_variant),
        external_options: retailerProduct?.external_options || null,
      };
    }
  );
  const myproteinClearWhey = isMyproteinClearWheyProduct(product);
  const candidateVariant = selectProductPageVariant(product.id, allProductOffers, productVariants,
    requestedVariantValue === undefined ? null : requestedVariantId || "invalid");
  const reviewedFamilyVariant = requestedVariantValue === undefined && myproteinClearWhey
    ? getBestProductOffer(allProductOffers.filter((offer) => getResolvedOfferVariantId(offer) !== null))?.product_variant || null
    : null;
  const resolvedVariant = candidateVariant || reviewedFamilyVariant;
  const candidateMetrics = getEffectiveNutritionMetrics(product, resolvedVariant);
  const candidateWeight = selectedVariantPack(resolvedVariant)?.totalWeightG ?? candidateMetrics.net_weight_g;
  const packMismatch = resolvedVariant !== null && !myproteinClearWhey &&
    Number(product.net_weight_g) > 0 && Number(candidateWeight) > 0 &&
    Number(product.net_weight_g) !== Number(candidateWeight);
  // Canonical IDs, not name/weight matching, select variants. A verified
  // canonical pack must never silently become a different pack.
  const selectedVariant = requestedVariantValue === undefined && packMismatch ? null : resolvedVariant;
  const productOffers = allProductOffers.filter((offer) =>
    offer.in_stock === true && isOfferFresh(offer.last_checked_at) &&
    getResolvedOfferVariantId(offer) !== null && String(offer.product_variant?.product_id) === String(product.id)
  );
  const selectedOffers = selectedVariant ? productOffers.filter((offer) =>
    getResolvedOfferVariantId(offer) === String(selectedVariant.id)
  ) : [];
  const selectedEvidence = selectedVariant ? allProductOffers.filter((offer) =>
    getResolvedOfferVariantId(offer) === String(selectedVariant.id)
  ) : [];
  const selectedRetailerCount = new Set(selectedOffers.map((offer) => offer.retailer?.id).filter(Boolean).map(String)).size;
  const offerPresentation = classifyOfferCollection(selectedEvidence);
  const latestVerificationDate = formatOfferCheckedDate(offerPresentation.checkedAt);
  const observedRetailerCount = new Set(selectedEvidence.map((offer) => offer.retailer?.id).filter(Boolean).map(String)).size;
  const variantChoices = [...new Map([...productVariants, ...allProductOffers.flatMap((offer) =>
    getResolvedOfferVariantId(offer) && offer.product_variant ? [offer.product_variant] : []
  )].filter((variant) => variant.is_active === true && String(variant.product_id) === String(product.id))
    .map((variant) => [String(variant.id), variant])).values()];
  const selectionUnavailable = selectedVariant === null;
  const variantSelectionRequired = selectionUnavailable && variantChoices.length > 0 &&
    productOffers.some((offer) => getKnownProductPrice(offer.price) !== null);
  const comparisons = buildProductOfferComparisons(selectedOffers);
  let chartData: { date: string; price: number }[] = [];

  const retailerOfferGroups = groupProductOffers(selectedOffers);
  const alternativeOffers = productOffers.filter((offer) =>
    getResolvedOfferVariantId(offer) !== (selectedVariant && String(selectedVariant.id))
  );
  const alternativeVariantIds = new Set(alternativeOffers.map(getResolvedOfferVariantId));
  const legacyDefaultPack = selectedVariant?.is_default === true &&
    selectedVariant.size_value == null && selectedVariant.size_unit == null && selectedVariant.pack_count == null;
  const unresolvedDefaultOfferGroups = requestedVariantValue === undefined && (selectionUnavailable || legacyDefaultPack)
    ? groupProductOffers(alternativeOffers) : [];
  const cheapestOffer = getBestProductOffer(selectedOffers);
  const deliveryComparisonComplete = hasCompleteDeliveredPriceComparison(
    selectedOffers
  );
  const cheapestDeliveredPrice = cheapestOffer
    ? knownDeliveredPrice(cheapestOffer)
    : null;
  const cheapestTotal = cheapestDeliveredPrice?.totalPrice ?? null;
  const bestOfferPrice = cheapestOffer
    ? buildBestOfferPricePresentation(cheapestOffer, {
        deliveryComparisonComplete,
      })
    : null;
  const cheapestOfferCheckedAt = cheapestOffer
    ? formatOfferCheckedDate(cheapestOffer.last_checked_at)
    : null;
  if (cheapestOffer && cheapestDeliveredPrice && selectedVariant) {
    const { data: history } = await supabaseAdmin.from("price_history")
      .select("offer_id,identity_series_id,price,shipping_cost,total_price,checked_at,evidence_status,currency,in_stock,anomaly_flags")
      .eq("offer_id", cheapestOffer.id).eq("evidence_status", "proven")
      .lte("checked_at", cheapestOffer.last_checked_at!).order("checked_at", { ascending: false }).limit(120);
    chartData = buildOfferPriceHistory({ id: String(cheapestOffer.id),
      lastCheckedAt: cheapestOffer.last_checked_at!, productPrice: cheapestDeliveredPrice.productPrice,
      shippingCost: cheapestDeliveredPrice.shippingCost }, (history || []) as HomepageHistoryRecord[]);
  }

  const cheapestVariantLabel = cheapestOffer
    ? getOfferVariantLabel(cheapestOffer)
    : null;
  const effectiveMetrics = getEffectiveNutritionMetrics(
    product,
    selectedVariant,
    true
  );
  const isProteinBar = product.category === "Protein Bars";
  const showsProductLevelFields = isProteinBar || (
    effectiveMetrics.product_format === "powder" && /\b(?:protein|whey|casein)\b/i.test(product.category ?? "")
  );
  const productLevelFields = showsProductLevelFields ? effectiveMetrics.productLevelFields : [];
  const saleablePack = selectedVariantPack(selectedVariant);
  const hasPackDimensions = saleablePack !== null || legacyDefaultPack;
  const totalWeight = saleablePack?.totalWeightG ?? effectiveMetrics.net_weight_g;
  const servingCount = hasPackDimensions &&
    (saleablePack?.totalWeightG == null || Number(effectiveMetrics.net_weight_g) === totalWeight) &&
    (saleablePack?.totalVolumeMl == null || Number(product.net_volume_ml) === saleablePack.totalVolumeMl) &&
    (!saleablePack || !/^servings?$/.test(saleablePack.unit) ||
      Number(effectiveMetrics.serving_count_verified) === saleablePack.size * saleablePack.count)
    ? effectiveMetrics.serving_count_verified : null;
  const servingCountFromProduct = servingCount !== null &&
    effectiveMetrics.productLevelFields.includes("serving_count_verified") &&
    (showsProductLevelFields || product.category === "Pre Workout" ||
      /^(capsule|tablet|softgel)$/.test(effectiveMetrics.product_format ?? ""));
  const proteinCostUsesProductData = productLevelFields.includes("protein_per_serving_g") ||
    (servingCount === null
      ? productLevelFields.includes("serving_size_g") ||
        (saleablePack?.totalWeightG == null && productLevelFields.includes("net_weight_g"))
      : servingCountFromProduct);
  const showsProductNutrition = servingCountFromProduct ||
    (effectiveMetrics.nutrition_verified === true && productLevelFields.includes("protein_per_serving_g")) ||
    productLevelFields.includes("serving_size_g");
  const verifiedPricePerServing = getVerifiedPricePerServing(cheapestDeliveredPrice, servingCount);
  const packUnit = selectedVariant?.product_format === "bar" ? "bar" :
    product.unit_pricing_verified === true && Number(product.unit_count) === saleablePack?.count &&
      /^(can|bottle|sachet)$/.test(product.unit_type ?? "") ? product.unit_type : "item";
  const pricePerPackItem = saleablePack && saleablePack.count > 1 && !/^servings?$/.test(saleablePack.unit)
    ? getVerifiedPricePerCount(cheapestDeliveredPrice, saleablePack.count)
    : null;
  const verifiedPricePerUnit = pricePerPackItem !== null && packUnit
    ? { price: pricePerPackItem, unitType: packUnit }
    : getVerifiedPricePerUnit(
      cheapestDeliveredPrice,
      product.unit_count,
      product.unit_type,
      effectiveMetrics.physicalUnitPricingVerified && (legacyDefaultPack ||
        (saleablePack?.count === 1 && Number(product.unit_count) === saleablePack.size &&
          saleablePack.unit.replace(/s$/, "") === product.unit_type))
    );
  const verifiedPricePerKg = getVerifiedPricePerKg(
    cheapestDeliveredPrice,
    hasPackDimensions ? totalWeight : null,
    effectiveMetrics.product_format,
    effectiveMetrics.unit_pricing_verified
  );
  const verifiedPricePerLitre = getVerifiedPricePerLitre(
    cheapestDeliveredPrice,
    saleablePack?.totalVolumeMl ?? (legacyDefaultPack ? product.net_volume_ml : null),
    effectiveMetrics.product_format,
    effectiveMetrics.unit_pricing_verified
  );
  const verifiedCostPer25gProtein = getVerifiedCostPer25gProtein(
    cheapestDeliveredPrice,
    servingCount,
    effectiveMetrics.protein_per_serving_g,
    effectiveMetrics.unit_pricing_verified,
    effectiveMetrics.nutrition_verified,
    hasPackDimensions ? totalWeight : null,
    effectiveMetrics.serving_size_g,
    effectiveMetrics.product_format
  );
  const verifiedCostPer5gCreatine = getVerifiedCostPer5gCreatine(
    cheapestDeliveredPrice,
    servingCount,
    effectiveMetrics.creatine_per_serving_g,
    effectiveMetrics.unit_pricing_verified,
    effectiveMetrics.nutrition_verified,
    hasPackDimensions ? totalWeight : null,
    effectiveMetrics.serving_size_g,
    effectiveMetrics.product_format
  );
  const selectedPresentation = selectedVariant
    ? {
        ...selectedVariantPresentation(product, { ...effectiveMetrics, serving_count_verified: servingCount }, selectedVariant),
        servingCountFromProduct,
      }
    : product;
  const productSummary = myproteinClearWhey
    ? "Myprotein Clear Whey Protein Isolate is a whey isolate protein powder. Flavours can have different pack weights: compare the exact flavour and pack, rather than treating different sizes as the same variant."
    : packMismatch && selectedVariant
      ? `Selected flavour and pack: ${selectedVariant.display_name || cheapestVariantLabel || "see the selected offer"}. The main price and verified facts apply only to this selection.`
      : buildProductSummary(selectedPresentation, {
        allowCuratedSummary: selectedVariant === null,
        buyingContext: selectedVariant === null ||
          (selectedVariant.is_default === true && selectedVariant.size_value == null &&
            selectedVariant.size_unit == null && selectedVariant.pack_count == null) ||
          (selectedVariant.product_format === "powder" && Number(selectedVariant.pack_count) === 1 &&
            selectedVariant.size_unit === "g" && Number(selectedVariant.size_value) === Number(product.net_weight_g)) ? {
          slug: product.slug,
          verifiedPricePerServing,
          verifiedCostPer5gCreatine,
        } : undefined,
      });
  const clearWheyVariantLabels = new Map<string, string>();
  const clearWheyRetailerIds = new Set<string>();
  if (myproteinClearWhey) {
    for (const offer of requestedVariantValue === undefined ? productOffers : selectedOffers) {
      const variant = offer.product_variant;
      const label = getOfferVariantLabel(offer);
      if (!variant || variant.is_default === true || String(variant.id) !== String(offer.product_variant_id) ||
          variant.product_format !== "powder" || Number(variant.pack_count) !== 1 ||
          !(Number(variant.size_value) > 0) || !/^(g|kg)$/.test(variant.size_unit || "") ||
          !label || getKnownProductPrice(offer.price) === null || !offer.retailer?.id) continue;
      clearWheyVariantLabels.set(String(variant.id), label);
      clearWheyRetailerIds.add(String(offer.retailer.id));
    }
  }
  const standardAbe = isStandardAbeProduct(product);
  const abePump = isAbePumpProduct(product);
  const comparisonLink = comparisonLinkForProduct(product);
  const structuredData = buildProductStructuredData({
    categoryComparison: comparisonLink
      ? { name: comparisonLink.label, url: comparisonLink.href }
      : null,
    description: productSummary,
    offers: packMismatch || (requestedVariantValue === undefined && alternativeVariantIds.size > 0)
      ? [] : selectedOffers,
    product: { ...product, name: selectedPresentation.name },
  });
  const keyFacts = buildProductKeyFacts(selectedPresentation, selectedVariant);
  const productAnalytics: ProductAnalyticsContext = {
    product_id: String(product.id),
    product_name: product.name,
    ...(product.category ? { category: product.category } : {}),
  };
  const renderRetailerGroups = (groups: ProductOfferGroup[]) => groups.map((group, index) => (
    <RetailerOfferCard
      key={group.retailerKey}
      group={group}
      product={productAnalytics}
      position={index + 1}
      comparisons={Object.fromEntries(group.offers.flatMap((offer) =>
        comparisons[String(offer.id)] ? [[String(offer.id), comparisons[String(offer.id)]]] : []
      ))}
    />
  ));
  const selectedVariantId = selectedVariant ? String(selectedVariant.id) : null;
  const selectedVariantLabel = cheapestVariantLabel || (selectedVariant?.display_name?.toLowerCase() !== "default" ? selectedVariant?.display_name : "Standard variant");
  const selectedAppliedFacts = selectedVariantId
    ? appliedFactsByVariant.get(selectedVariantId) || null
    : null;
  const mySupplementsPack = selectedVariantId
    ? selectMySupplementPack({
      unitCount: product.unit_count,
      unitType: product.unit_type,
      netWeightG: effectiveMetrics.net_weight_g,
      servingCount: effectiveMetrics.serving_count_verified,
      unitPricingVerified: effectiveMetrics.unit_pricing_verified,
      variantLabel: selectedVariantLabel || null,
    })
    : null;
  const heroFacts = keyFacts
    .filter((fact) =>
      [
        "Net weight",
        "Net volume",
        "Pack size",
        "Verified servings",
        "Servings (product-level)",
        "Unit count",
        "Protein per serving",
        "Creatine per serving",
      ].includes(
        fact.label
      )
    )
    .slice(0, 3);
  const showPreWorkoutFacts = isPreWorkoutProduct && selectedVariant !== null;
  const betterValueAlternatives = await getBetterValueAlternatives(String(product.id), product.category, product.product_format, selectedVariant ? String(selectedVariant.id) : "unresolved");
  const betterValueBasis = betterValueAlternatives.basis;
  const betterValueBasisLabel = betterValueBasis
    ? BETTER_VALUE_BASIS_LABELS[betterValueBasis]
    : null;

  return (
    <main className="min-h-screen w-full min-w-0 max-w-full overflow-x-clip bg-[var(--ss-page)]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(structuredData),
        }}
      />
      <ProductViewAnalytics
        product={productAnalytics}
        variantId={selectedVariantId || undefined}
      />
      <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-5 sm:px-6 sm:py-8 lg:py-12">
        <nav aria-label="Breadcrumb">
          <ol className="flex min-w-0 items-center gap-2 text-sm text-[#4B5563]">
            <li className="shrink-0">
              <Link href="/" className="font-medium hover:text-[#111827]">
                SupplementScout
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            {comparisonLink && (
              <>
                <li className="min-w-0 truncate">
                  <Link
                    href={comparisonLink.href}
                    className="font-medium hover:text-[#111827]"
                  >
                    {comparisonLink.label}
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
              </>
            )}
            <li
              aria-current="page"
              className="min-w-0 truncate font-medium text-[#111827]"
            >
              {selectedPresentation.name}
            </li>
          </ol>
        </nav>

        <div className="mt-5 grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-5 lg:mt-8 lg:grid-cols-2 lg:gap-10">
          <div
            data-product-image
            className="ss-card relative order-2 flex h-[220px] min-w-0 items-center justify-center overflow-hidden p-4 sm:h-[280px] sm:p-6 lg:order-none lg:aspect-square lg:h-auto lg:p-0"
          >
            {product.image ? (
              <Image
                src={product.image}
                alt={selectedPresentation.name}
                fill
                unoptimized
                preload
                sizes="(max-width: 1023px) 100vw, 50vw"
                className="object-contain p-6 sm:p-8 lg:p-12"
              />
            ) : (
              <span className="text-[#6B7280]">Product image unavailable</span>
            )}
          </div>

          <div className="contents lg:block">
            <div
              data-product-purchase
              className="order-1 w-full min-w-0 max-w-full lg:order-none"
            >
              {product.brand && (
                <p className="min-w-0 max-w-full break-words text-xs font-semibold uppercase tracking-widest text-[#6B7280] [overflow-wrap:anywhere] sm:text-sm">
                  {product.brand === "Applied Nutrition" ? (
                    <Link
                      href="/brands/applied-nutrition"
                      className="underline underline-offset-4 hover:text-[#111827]"
                    >
                      {product.brand}
                    </Link>
                  ) : product.brand === "Per4m" ? (
                    <Link
                      href="/brands/per4m"
                      className="underline underline-offset-4 hover:text-[#111827]"
                    >
                      {product.brand}
                    </Link>
                  ) : product.brand === "BioTech USA" ? (
                    <Link
                      href="/brands/biotech-usa"
                      className="underline underline-offset-4 hover:text-[#111827]"
                    >
                      {product.brand}
                    </Link>
                  ) : (
                    product.brand
                  )}
                </p>
              )}

              <h1 className="mt-2 min-w-0 max-w-full break-words text-[34px] font-extrabold leading-[1.08] text-[#111827] [overflow-wrap:anywhere] sm:mt-3 sm:text-5xl lg:text-5xl">
                {selectedPresentation.name}
              </h1>

              {standardAbe && (
                <p className="mt-3 max-w-prose text-sm leading-6 text-zinc-600 sm:text-base">
                  Compare UK retailer offers for the standard ABE pre-workout powder.
                  ABE Pump, shots and ready-to-drink cans are separate products.
                </p>
              )}

              {selectedVariant && selectedVariantLabel && (
                <p className="mt-2 min-w-0 max-w-full break-words text-sm font-medium text-[#4B5563] [overflow-wrap:anywhere] sm:mt-3 sm:text-base">
                  Variant: {selectedVariantLabel}
                </p>
              )}
              {selectionUnavailable && (
                <p className="mt-3 text-sm leading-6 text-zinc-600">
                  {requestedVariantValue !== undefined ? "The requested variant could not be confirmed. No other variant has been substituted. " : "Choose an exact flavour and pack to see its current price. "}
                  Available variants are listed below.
                </p>
              )}
              {selectedVariant && packMismatch && (
                <p className="mt-3 text-sm leading-6 text-zinc-600">The main price and facts apply to the selected flavour and pack.</p>
              )}

              {heroFacts.length > 0 && (
                <dl className="mt-4 flex flex-wrap gap-2 text-sm text-zinc-700">
                  {heroFacts.map((fact) => (
                    <div key={fact.label} className="ss-badge ss-badge--neutral">
                      <dt className="sr-only">{fact.label}</dt>
                      <dd className="flex items-center gap-1.5 font-semibold">
                        <SupplementScoutIcon name="package" size={16} />
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {showsProductNutrition && (
                <p className="mt-2 text-sm text-zinc-600">
                  {isProteinBar && effectiveMetrics.nutrition_verified === true && productLevelFields.includes("protein_per_serving_g")
                    ? "Protein per serving uses product-level data and may vary by flavour."
                    : "Some nutrition facts use product-level data and may vary by flavour."}
                </p>
              )}

              <div className="ss-card mt-5 w-full min-w-0 max-w-full p-5 sm:mt-7 sm:p-6 lg:mt-8 lg:p-8">
                <div className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                  <div className="min-w-0 max-w-full">
                    <StatusBadge tone={bestOfferPrice ? "comparison" : "evidence"} icon={bestOfferPrice ? "receipt" : "clock"}>
                      {bestOfferPrice?.label || (selectionUnavailable ? "Choose a variant" : OFFER_PRESENTATION_LABELS[offerPresentation.state])}
                    </StatusBadge>
                    <div className="mt-3 break-words text-[48px] font-extrabold leading-none tracking-[-0.04em] text-[var(--ss-ink)] [overflow-wrap:anywhere] sm:text-6xl lg:text-5xl">
                      {bestOfferPrice?.primaryPrice || (variantSelectionRequired ? "Prices by variant" : "Price unavailable")}
                    </div>
                    {bestOfferPrice && (
                      <p className="mt-3 break-words text-sm font-semibold text-[#111827] [overflow-wrap:anywhere]">
                        {bestOfferPrice.breakdown}
                      </p>
                    )}

                    {cheapestOffer && (
                      <div className="mt-4 min-w-0 max-w-full space-y-2 border-t border-zinc-200 pt-4 text-sm text-[#4B5563]">
                        <p className="break-words font-semibold text-[#111827] [overflow-wrap:anywhere]">
                          {cheapestOffer.retailer?.name || "Unknown retailer"}
                        </p>
                        <p className="flex items-start gap-2">
                          <SupplementScoutIcon name="clock" size={16} className="mt-0.5 shrink-0 text-[var(--ss-accent)]" />
                          {cheapestOfferCheckedAt
                            ? `Price checked ${cheapestOfferCheckedAt}`
                            : "Price check date unavailable"}
                        </p>
                        <p className="flex items-start gap-2">
                          <SupplementScoutIcon name="store" size={16} className="mt-0.5 shrink-0 text-[var(--ss-accent)]" />
                          {selectedOffers.length} in-stock offer{selectedOffers.length === 1 ? "" : "s"} from{" "}
                          {selectedRetailerCount} retailer{selectedRetailerCount === 1 ? "" : "s"}
                        </p>
                        <p>You’ll continue to the retailer’s external store.</p>
                      </div>
                    )}
                    {!cheapestOffer && (
                      <div className="mt-4 space-y-1 border-t border-zinc-200 pt-4 text-sm text-[#4B5563]">
                        <p className="font-semibold text-[#111827]">
                          {variantSelectionRequired
                            ? "Select an exact flavour and pack below to see its price and retailer link."
                            : offerPresentation.state === "RECENT"
                              ? "Previously in stock; availability is being rechecked."
                              : offerPresentation.state === "OUT_OF_STOCK"
                                ? "A current retailer check confirmed this product is out of stock."
                                : "Retailer availability is being rechecked."}
                        </p>
                        {latestVerificationDate && (
                          <p>Latest verification: {latestVerificationDate}</p>
                        )}
                        {observedRetailerCount > 0 && (
                          <p>
                            Evidence from {observedRetailerCount} retailer{observedRetailerCount === 1 ? "" : "s"}; no old price is shown as current.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid w-full min-w-0 gap-2 lg:w-auto lg:min-w-48">
                    {cheapestOffer ? (
                      <RetailerOfferLink
                        href={productOfferHref(cheapestOffer.id, "product_best_offer")}
                        event={{
                          ...productAnalytics,
                          variant_id: String(cheapestOffer.product_variant_id),
                          retailer_id: cheapestOffer.retailer?.id ? String(cheapestOffer.retailer.id) : undefined,
                          retailer_name: cheapestOffer.retailer?.name || undefined,
                          offer_price: getKnownProductPrice(cheapestOffer.price) ?? undefined,
                          position: 1,
                          source_page: "product_best_offer",
                          is_affiliate: false,
                        }}
                        className="flex min-h-12 w-full min-w-0 max-w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-[var(--ss-ink)] px-6 py-3 text-center font-semibold text-white hover:bg-[var(--ss-accent-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--ss-accent)] focus:ring-offset-2 lg:px-8"
                      >
                        Go to{" "}
                        {cheapestOffer.retailer?.name || "retailer"}
                        <SupplementScoutIcon name="external-link" size={18} />
                      </RetailerOfferLink>
                    ) : variantSelectionRequired ? (
                      <a
                        href="#product-variants"
                        className="flex min-h-12 w-full min-w-0 max-w-full items-center justify-center rounded-2xl bg-[var(--ss-ink)] px-6 py-3 text-center font-semibold text-white hover:bg-[var(--ss-accent-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--ss-accent)] focus:ring-offset-2 lg:px-8"
                      >
                        Choose flavour and pack
                      </a>
                    ) : (
                      <button
                        disabled
                        className="min-h-12 w-full cursor-not-allowed rounded-2xl bg-zinc-300 px-8 py-3 font-semibold text-[#4B5563]"
                      >
                        No offer available
                      </button>
                    )}
                    <Link
                      href={{ pathname: "/compare", query: { left: String(product.id) } }}
                      aria-label={`Compare ${product.name} with another product`}
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--ss-border-strong)] px-5 py-2.5 text-center text-sm font-semibold text-[var(--ss-ink)] hover:bg-[var(--ss-surface-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ss-accent)] focus:ring-offset-2"
                    >
                      Compare
                      <SupplementScoutIcon name="calculator" size={16} />
                    </Link>
                  </div>

                </div>
              </div>
              {selectedVariantId && mySupplementsPack && (
                <SaveToMySupplementsButton
                  product={{
                    productId: String(product.id),
                    slug: product.slug,
                    variantId: selectedVariantId,
                    name: product.name,
                    brand: product.brand,
                    category: product.category,
                    pack: mySupplementsPack.packLabel,
                    packAmount: mySupplementsPack.packAmount,
                    packUnit: mySupplementsPack.packUnit,
                  }}
                />
              )}
            </div>

            <div
              data-product-details
              className="order-3 w-full min-w-0 max-w-full lg:order-none"
            >
                {(variantChoices.length > 1 || (selectionUnavailable && variantChoices.length > 0)) && (
                  <section
                    id={variantSelectionRequired ? "product-variants" : undefined}
                    tabIndex={variantSelectionRequired ? -1 : undefined}
                    className="mt-5 w-full min-w-0 max-w-full rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:mt-7 sm:p-6 lg:mt-8 lg:rounded-3xl lg:p-8"
                  >
                    <h2 className="text-xl font-bold text-gray-900">
                      Choose a variant
                    </h2>
                    <p className="mt-2 text-sm text-zinc-600">Choose a flavour and pack to compare its retailer offers.</p>
                    <div className="mt-4 flex flex-wrap gap-2" aria-label="Product variants">
                      {variantChoices.map((variant) => {
                        const variantId = String(variant.id);
                        const isSelected = variantId === selectedVariantId;
                        return (
                          <Link
                            key={variantId}
                            prefetch={false}
                            href={`/product/${product.slug || product.id}?variant=${encodeURIComponent(variantId)}`}
                            aria-current={isSelected ? "true" : undefined}
                            className={`inline-flex min-h-11 max-w-full items-center rounded-xl border px-4 py-2 text-sm font-semibold ${
                              isSelected
                                ? "border-zinc-950 bg-zinc-950 text-white"
                                : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-500"
                            }`}
                          >
                            <span className="break-words [overflow-wrap:anywhere]">
                              {variant.display_name || variant.flavour_label || `Variant ${variantId}`}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </section>
                )}


              <section
                id="retailer-offers"
                aria-labelledby="retailer-offers-heading"
                className="ss-card w-full min-w-0 max-w-full p-5 sm:p-6 lg:mt-8 lg:p-8"
              >
                <div className="flex items-center gap-3">
                  <span className="ss-icon-tile h-11 w-11"><SupplementScoutIcon name="store" size={20} /></span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--ss-accent)]">
                      Compare retailers
                    </p>
                    <h2 id="retailer-offers-heading" className="mt-1 text-2xl font-bold text-gray-900">
                      Retailer offers
                    </h2>
                  </div>
                </div>

                {selectedOffers.length > 0 && (
                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    {selectedOffers.length} fresh in-stock offer{selectedOffers.length === 1 ? "" : "s"} for the selected variant.{" "}
                    {deliveryComparisonComplete
                      ? "Every displayed offer has a known delivered total."
                      : "Offers with unknown delivery are marked and are not treated as confirmed cheapest delivered."}
                  </p>
                )}
                {(retailerOfferGroups.some(
                  (group) => String(group.retailer?.id) === "12"
                ) || alternativeOffers.some(
                  (offer) => String(offer.retailer?.id) === "12"
                )) && (
                  <p className="mt-2 text-sm text-gray-600">
                    <Link href="/retailers/ebay-uk" className="font-semibold underline underline-offset-4">
                      Compare tracked eBay UK offers with other retailers
                    </Link>
                  </p>
                )}
                <div className="mt-5 space-y-3">
                  {retailerOfferGroups.length > 0 ? renderRetailerGroups(retailerOfferGroups) : (
                    <p className="text-sm font-medium text-gray-700">
                      {selectedVariant ? "No current available offers for the selected variant" : OFFER_PRESENTATION_LABELS[offerPresentation.state]}
                      {latestVerificationDate ? `; latest verification ${latestVerificationDate}` : ""}.
                    </p>
                  )}
                </div>
                {alternativeVariantIds.size > 0 && (
                  <details className="mt-5 border-t border-zinc-200 pt-4">
                    <summary className="cursor-pointer font-semibold text-zinc-900">Offers for other flavours and packs</summary>
                    {unresolvedDefaultOfferGroups.length > 0 ? (
                      <div className="mt-4 space-y-3">{renderRetailerGroups(unresolvedDefaultOfferGroups)}</div>
                    ) : (
                      <ul className="mt-3 space-y-2 text-sm">
                        {variantChoices.filter((variant) => alternativeVariantIds.has(String(variant.id))).map((variant) => (
                          <li key={variant.id}>
                            <Link className="font-semibold underline" prefetch={false}
                              href={`/product/${product.slug || product.id}?variant=${encodeURIComponent(String(variant.id))}`}>
                              {variant.display_name || variant.flavour_label || "View variant"}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </details>
                )}
              </section>

              <section
                aria-labelledby="comparison-trust-heading"
                className="mt-5 rounded-3xl border border-[var(--ss-border)] bg-[var(--ss-surface-muted)] p-5 sm:mt-7 sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="ss-icon-tile h-10 w-10 bg-white"><SupplementScoutIcon name="shield" size={20} /></span>
                  <h2 id="comparison-trust-heading" className="text-lg font-bold text-[var(--ss-ink)]">
                    What these prices mean
                  </h2>
                </div>
                <ul className="mt-4 grid gap-3 text-sm leading-6 text-zinc-700 sm:grid-cols-3">
                  <li className="rounded-2xl border border-white bg-white/75 p-4"><SupplementScoutIcon name="clock" size={18} className="mb-2 text-[var(--ss-accent)]" /><strong className="block text-zinc-950">Recently checked</strong>Only fresh in-stock offers are ranked as current.</li>
                  <li className="rounded-2xl border border-white bg-white/75 p-4"><SupplementScoutIcon name="truck" size={18} className="mb-2 text-[var(--ss-accent)]" /><strong className="block text-zinc-950">Delivery stays explicit</strong>Unknown delivery is never assumed to be free.</li>
                  <li className="rounded-2xl border border-white bg-white/75 p-4"><SupplementScoutIcon name="calculator" size={18} className="mb-2 text-[var(--ss-accent)]" /><strong className="block text-zinc-950">Verified unit costs</strong>Per-serving and per-unit values appear only with supporting data.</li>
                </ul>
                <div className="mt-4 flex flex-wrap gap-4 text-sm">
                  <ComparisonTransparencyLinks />
                </div>
              </section>

            <section className="mt-5 w-full min-w-0 max-w-full rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:mt-7 sm:p-6 lg:mt-8 lg:rounded-3xl lg:p-8">
              <h2 className="text-2xl font-bold text-gray-900">Product summary</h2>
              <p className="mt-4 min-w-0 max-w-full break-words leading-8 text-gray-700 [overflow-wrap:anywhere]">{productSummary}</p>
              {abePump && (
                <p className="mt-4 min-w-0 text-sm leading-7 text-zinc-700 sm:text-base">
                  ABE Pump is a separate product from the{" "}
                  <Link href="/product/applied-nutrition-abe-ultimate-pre-workout-315g" className="font-semibold underline underline-offset-4">standard ABE pre-workout</Link>.
                  {" "}Check the selected flavour and pack against the offers above, including known delivery and check dates.
                  {" "}Caffeine facts apply only to the selected variant; missing information does not mean caffeine-free.
                  {" "}<Link href={{ pathname: "/compare", query: { left: "215", right: "481" } }} className="font-semibold underline underline-offset-4">Compare ABE and ABE Pump</Link>.
                </p>
              )}
              {myproteinClearWhey && (
                <div className="mt-4 min-w-0 space-y-4 text-sm leading-7 text-zinc-700 sm:text-base">
                  {clearWheyVariantLabels.size > 0 ? (
                    <p>
                      Currently listed for this selection: {Array.from(clearWheyVariantLabels.values()).join("; ")}.
                      {" "}Matching offers come from {clearWheyRetailerIds.size} tracked UK retailer{clearWheyRetailerIds.size === 1 ? ". This is a single-retailer listing." : "s."}
                    </p>
                  ) : (
                    <p>No current, identified flavour-and-pack offer is available for this selection. Check the retailer for current availability.</p>
                  )}
                  <p>
                    The offers above show item prices, delivery and check dates. When delivery is unknown,
                    the item price is not a delivered total. Confirm the exact pack and final total at the retailer.
                  </p>
                  <p>
                    {effectiveMetrics.nutrition_verified !== true
                      ? "Nutrition has not been verified for this exact flavour and pack. Cost per 25g of protein is unavailable."
                      : "Cost per 25g of protein requires verified nutrition, pack size and servings for the exact variant, plus a known delivered price."}
                  </p>
                  <Link href="/whey-isolate" className="inline-flex min-h-11 max-w-full items-center font-semibold underline underline-offset-4">
                    Compare whey isolate prices
                  </Link>
                </div>
              )}
              {standardAbe && (
                <div className="mt-4 min-w-0 space-y-4 text-sm leading-7 text-zinc-700 sm:text-base">
                  <p>
                    Check the pack and flavour beside each retailer offer. The retailer
                    list above shows current tracked offers, known delivery charges and
                    check dates. Available flavours and retailers can change; confirm
                    your selection and the final total at the retailer.
                  </p>
                  <h3 className="text-lg font-semibold text-zinc-950">Standard ABE or ABE Pump?</h3>
                  <p>
                    ABE Pump 500g is a different powder, not another flavour of this
                    standard ABE product. Check each product&apos;s reviewed caffeine
                    information for the selected variant. Facts for one flavour or
                    product do not establish the facts for another, and a missing
                    caffeine figure does not mean caffeine-free.
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-3 font-semibold">
                    <Link href="/product/applied-nutrition-abe-pump-500g" className="max-w-full underline underline-offset-4">
                      View ABE Pump 500g
                    </Link>
                    <Link href={{ pathname: "/compare", query: { left: "215", right: "481" } }} className="max-w-full underline underline-offset-4">
                      Compare ABE and ABE Pump
                    </Link>
                  </div>
                </div>
              )}
            </section>

            {keyFacts.length > 0 && (
              <section className="mt-5 w-full min-w-0 max-w-full rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:mt-7 sm:p-6 lg:mt-8 lg:rounded-3xl lg:p-8">
                <h2 className="text-2xl font-bold text-gray-900">Key facts</h2>
                <dl className="mt-5 divide-y divide-zinc-200">
                  {keyFacts.map((fact) => (
                    <div
                      key={fact.label}
                      className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                    >
                      <dt className="text-sm font-medium text-gray-600">{fact.label}</dt>
                      <dd className="min-w-0 max-w-full break-words text-sm font-semibold text-gray-900 [overflow-wrap:anywhere] sm:text-right">
                        {fact.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {showPreWorkoutFacts && (
              <>
                {selectedAppliedFacts && selectedAppliedFacts.facts.length > 0 ? (
                  <ReviewedPreWorkoutFacts
                    facts={selectedAppliedFacts}
                    variantName={selectedVariantLabel || `Variant ${selectedVariantId}`}
                  />
                ) : (
                  <section className="mt-5 w-full min-w-0 max-w-full rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:mt-7 sm:p-6 lg:mt-8 lg:rounded-3xl lg:p-8">
                    <h2 className="text-xl font-bold text-gray-900">
                      Pre-workout ingredients
                    </h2>
                    <p className="mt-3 text-sm leading-6 text-gray-600">
                      No reviewed ingredient facts are available for this exact
                      variant. We do not infer them from its name or another flavour.
                    </p>
                  </section>
                )}
              </>
            )}

            {(verifiedPricePerServing !== null ||
              verifiedPricePerUnit !== null ||
              verifiedPricePerKg !== null ||
              verifiedPricePerLitre !== null ||
              verifiedCostPer25gProtein !== null ||
              verifiedCostPer5gCreatine !== null) && (
              <div className="mt-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:mt-7 sm:p-5 lg:mt-8">
                {verifiedPricePerServing !== null && (
                  <>
                    <div className="text-xl font-extrabold leading-tight text-[#111827] sm:text-2xl">
                  £{verifiedPricePerServing.toFixed(2)} per serving
                    </div>
                    <p className="mt-1 text-sm text-[#6B7280]">
                      {servingCountFromProduct ? "Based on product-level serving data" : "Verified price per serving"}
                    </p>
                  </>
                )}
                {verifiedPricePerUnit !== null && (
                  <div className={verifiedPricePerServing !== null ? "mt-3 border-t border-zinc-200 pt-3" : ""}>
                    <div className="text-xl font-extrabold leading-tight text-[#111827] sm:text-2xl">
                      {formatUnitPrice(verifiedPricePerUnit.price)} per{" "}
                      {verifiedPricePerUnit.unitType}
                    </div>
                    <p className="mt-1 text-sm text-[#6B7280]">
                      Verified price per {verifiedPricePerUnit.unitType}
                    </p>
                  </div>
                )}
                {verifiedPricePerKg !== null && (
                  <div className={verifiedPricePerServing !== null || verifiedPricePerUnit !== null ? "mt-3 border-t border-zinc-200 pt-3" : ""}>
                    <div className="text-xl font-extrabold leading-tight text-[#111827] sm:text-2xl">
                      {formatCurrency(verifiedPricePerKg)} per kg
                    </div>
                    <p className="mt-1 text-sm text-[#6B7280]">
                      Verified price per kilogram
                    </p>
                  </div>
                )}
                {verifiedPricePerLitre !== null && (
                  <div
                    className={
                      verifiedPricePerServing !== null ||
                      verifiedPricePerUnit !== null ||
                      verifiedPricePerKg !== null
                        ? "mt-3 border-t border-zinc-200 pt-3"
                        : ""
                    }
                  >
                    <div className="text-xl font-extrabold leading-tight text-[#111827] sm:text-2xl">
                      {formatCurrency(verifiedPricePerLitre)}/litre
                    </div>
                    <p className="mt-1 text-sm text-[#6B7280]">
                      Verified price per litre
                    </p>
                  </div>
                )}
                {verifiedCostPer25gProtein !== null && (
                  <div
                    className={
                      verifiedPricePerServing !== null ||
                      verifiedPricePerUnit !== null ||
                      verifiedPricePerKg !== null ||
                      verifiedPricePerLitre !== null
                        ? "mt-3 border-t border-zinc-200 pt-3"
                        : ""
                    }
                  >
                    <div className="text-xl font-extrabold leading-tight text-[#111827] sm:text-2xl">
                      {formatCurrency(verifiedCostPer25gProtein)} per 25 g protein
                    </div>
                    <p className="mt-1 text-sm text-[#6B7280]">
                      {proteinCostUsesProductData ? "Includes product-level nutrition data" : "Verified cost per 25 g protein"}
                    </p>
                  </div>
                )}
                {verifiedCostPer5gCreatine !== null && (
                  <div
                    className={
                      verifiedPricePerServing !== null ||
                      verifiedPricePerUnit !== null ||
                      verifiedPricePerKg !== null ||
                      verifiedPricePerLitre !== null ||
                      verifiedCostPer25gProtein !== null
                        ? "mt-3 border-t border-zinc-200 pt-3"
                        : ""
                    }
                  >
                    <div className="text-xl font-extrabold leading-tight text-[#111827] sm:text-2xl">
                      {formatCurrency(verifiedCostPer5gCreatine)} per 5 g creatine
                    </div>
                    <p className="mt-1 text-sm text-[#6B7280]">
                      Verified cost per 5 g creatine
                    </p>
                  </div>
                )}
              </div>
            )}
            {betterValueBasis &&
              betterValueBasisLabel &&
              betterValueAlternatives.rows.length > 0 && (
                <section
                  aria-labelledby="better-value-alternatives-heading"
                  className="mt-8 w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-emerald-200 bg-white p-5 sm:rounded-3xl sm:p-8"
                >
                  <BetterValueAlternativesImpression
                    event={{
                      current_product_id: String(product.id),
                      ...(product.category ? { category: product.category } : {}),
                      value_basis: betterValueBasis,
                      alternative_count: betterValueAlternatives.rows.length,
                      source_page: "product",
                    }}
                  />
                  <h2
                    id="better-value-alternatives-heading"
                    className="text-2xl font-bold text-gray-900"
                  >
                    Better-value alternatives
                  </h2>
                  <p className="mt-2 text-sm text-gray-600">
                    Lower verified delivered cost {betterValueBasisLabel} among
                    current offers for the same category and product format.
                    Compare ingredients and serving directions before choosing.
                  </p>
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {betterValueAlternatives.rows.map((alternative, index) => (
                      <article
                        key={alternative.id}
                        className="flex min-w-0 flex-col rounded-2xl border border-zinc-200 bg-zinc-50 p-4"
                      >
                        {alternative.image && (
                          <Image
                            src={alternative.image}
                            alt={alternative.name}
                            width={160}
                            height={96}
                            unoptimized
                            sizes="160px"
                            className="mb-3 h-24 w-full object-contain"
                          />
                        )}
                        {alternative.brand && (
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            {alternative.brand}
                          </p>
                        )}
                        <h3 className="mt-1 break-words text-base font-bold text-gray-900 [overflow-wrap:anywhere]">
                          {alternative.name}
                        </h3>
                        <p className="mt-3 text-sm font-semibold text-emerald-800">
                          {formatCurrency(alternative.value)} {betterValueBasisLabel}
                        </p>
                        <p className="mt-1 text-xs text-gray-600">
                          {alternative.savingPercent.toFixed(1)}% lower than this
                          product on the same verified basis
                        </p>
                        <BetterValueAlternativeLink
                          href={alternative.productUrl}
                          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#111827] px-4 py-2 text-sm font-semibold text-white hover:bg-black"
                          event={{
                            current_product_id: String(product.id),
                            alternative_product_id: alternative.id,
                            ...(product.category ? { category: product.category } : {}),
                            value_basis: betterValueBasis,
                            position: index + 1,
                            source_page: "product",
                          }}
                        >
                          View alternative
                        </BetterValueAlternativeLink>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            <section className="ss-card mt-8 w-full min-w-0 max-w-full overflow-hidden p-5 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="ss-icon-tile h-11 w-11"><SupplementScoutIcon name="chart" size={20} /></span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--ss-accent)]">Recorded prices</p>
                  <h2 className="mt-1 text-2xl font-bold text-gray-900">Price history</h2>
                </div>
              </div>

              <div className="mt-6">
                {selectedVariant && selectedVariantLabel && (
                  <p className="mb-4 text-sm text-zinc-600">History for the selected variant: {selectedVariantLabel}.</p>
                )}
                <PriceHistoryChart data={chartData} currentPrice={cheapestTotal} />
              </div>
            </section>
          </div>
          </div>
        </div>
      </div>
    </main>
  );
}
