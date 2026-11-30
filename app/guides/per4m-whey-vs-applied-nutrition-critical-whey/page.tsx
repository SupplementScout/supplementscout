import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide, GuidePriceBreakdown } from "../../components/BuyingGuide";
import { getBuyingGuideProducts } from "../../lib/buyingGuideData";
import { guideStructuredData, selectGuideExample, type GuideProductsResult } from "../../lib/buyingGuides";
import { comparisonHref } from "../../lib/comparisonSelector";
import { assertLifecycleDataAvailable, getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { createLifecycleDataLoader } from "../../lib/lifecycleDataCache";
import { formatCurrency } from "../../lib/pricing";

const guidePath = "/guides/per4m-whey-vs-applied-nutrition-critical-whey";
const title = "PER4M Whey vs Applied Nutrition Critical Whey: UK Price Comparison";
const heading = "PER4M Whey vs Applied Nutrition Critical Whey: which should I buy?";
// Reviewed catalogue identities, 30 November 2026. Prices remain live inputs;
// these targets never approve nutrition or stand in for another flavour/size.
const targets = ([
  { id: "995", slug: "per4m-whey-advanced-protein-2010g", variantId: "3582", flavour: "Salted Caramel", grams: 2010,
    brand: "Per4m", expectedName: "Per4m Whey Advanced Protein 2010g", label: "PER4M Whey Advanced Protein" },
  { id: "743", slug: "applied-nutrition-critical-whey-2kg", variantId: "808", flavour: "Salted Caramel", grams: 2000,
    brand: "Applied Nutrition", expectedName: "Applied Nutrition Critical Whey 2kg", label: "Applied Nutrition Critical Whey" },
] as const).map(target => ({ ...target, packLabel: `${target.grams / 1000} kg` }));
const description = `Compare ${targets[0].flavour} packs: PER4M Whey ${targets[0].packLabel} and Critical Whey ${targets[1].packLabel}, with delivered prices, approved unit costs and clear data limits.`;
const getCachedExamples = createLifecycleDataLoader(guidePath, "per4m-critical-whey-guide-examples-v2",
  () => getBuyingGuideProducts(targets.map(t => t.slug)));
export const dynamic = "force-dynamic";
export const revalidate = 3600;
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  const params = await (searchParams || Promise.resolve({}));
  return { title, description, alternates: { canonical: guidePath }, robots: getLifecycleRobots(guidePath, params),
    openGraph: { title, description, url: guidePath, type: "website" }, twitter: { card: "summary", title, description } };
}

export function Per4mCriticalWheyGuideContent({ result, now }: { result: GuideProductsResult; now?: Date }) {
  const examples = targets.map(target => {
    const product = result.rows.find(p => String(p.id) === target.id && p.slug === target.slug &&
      p.name === target.expectedName && p.brand === target.brand && p.category === "Whey Protein");
    const example = selectGuideExample(product ? [product] : [], target, now);
    return example?.variant.product_format === "powder" ? example : null;
  });
  return <BuyingGuide title={heading} breadcrumb="PER4M Whey vs Critical Whey" structuredData={guideStructuredData(guidePath, heading, description)}>
    <p className="text-lg leading-8 text-zinc-800"><strong>Choose by the delivered cost of the exact pack and your ingredient preferences; neither product is a universal winner.</strong> Compare the cash prices of the exact packs below. Cost per kilogram appears only where approved pack-weight data supports it. Neither price nor powder weight establishes which buys more protein without approved nutrition for both exact variants.</p>
    <section aria-labelledby="pair-packs">
      <h2 id="pair-packs" className="text-2xl font-bold text-zinc-950">Compare the exact {targets[0].flavour} packs</h2>
      <p className="mt-4">{targets.map(target => <span key={target.variantId}>{target.label}: {target.flavour}, one {target.packLabel} pack. </span>)}The pack weights differ. The flavour names match, but these are different products: that does not establish the same recipe, taste, protein content or allergens. This comparison does not substitute another pack size, flavour or newer formulation for either recorded variant.</p>
      {result.rows.length === 0 ? <p className="mt-4">Current examples are unavailable. Check the exact product pages below; no earlier price is used as a replacement.</p> : null}
      <ul className="mt-5 grid gap-5 md:grid-cols-2">{targets.map((target, index) => {
        const example = examples[index], offer = example?.row.bestOffer;
        const proteinApproved = example?.nutritionApproved && example.totalProteinG !== null;
        return <li key={target.variantId} className="min-w-0 rounded-2xl border border-[var(--ss-border)] bg-white p-5">
          <h3 className="text-xl font-bold text-zinc-950">{target.label}</h3>
          <p className="mt-2 font-semibold">{target.flavour} · one {target.packLabel} pack</p>
          {example && offer?.deliveredPrice ? <>
            <p className="mt-3 text-sm">Lowest qualifying delivered offer for this exact variant: {offer.retailer.name}.</p>
            <GuidePriceBreakdown offer={offer} />
            {example.row.pricePerKg !== null ? <p className="mt-3 font-semibold">{formatCurrency(example.row.pricePerKg)} per kg of powder, including delivery.</p> : <p className="mt-3">Price per kg is unavailable without approved pack-weight data.</p>}
            {proteinApproved ? <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {example.row.verifiedServingCount !== null ? <><dt>Verified servings</dt><dd>{example.row.verifiedServingCount}</dd></> : null}
              {example.row.proteinPerServingG !== null ? <><dt>Protein per serving</dt><dd>{example.row.proteinPerServingG} g</dd></> : null}
              {example.row.pricePerServing !== null ? <><dt>Delivered cost per serving</dt><dd>{formatCurrency(example.row.pricePerServing)}</dd></> : null}
              {example.row.costPer25gProtein !== null ? <><dt>Delivered cost per 25 g protein</dt><dd>{formatCurrency(example.row.costPer25gProtein)}</dd></> : null}
            </dl> : <p className="mt-3 text-sm">Approved nutrition is unavailable for this exact variant. Serving counts, protein per serving and protein unit costs are withheld.</p>}
          </> : <p className="mt-4">No current in-stock offer with known delivery passes the checks for this exact pack. Check current availability; a missing offer is not a value score.</p>}
          <p className="mt-4"><Link href={`/product/${target.slug}?variant=${target.variantId}`} className="font-semibold underline">Check this exact {target.label} variant and retailer offers</Link></p>
        </li>;
      })}</ul>
    </section>
    <section aria-labelledby="pair-value">
      <h2 id="pair-value" className="text-2xl font-bold text-zinc-950">Which is cheaper for what I need?</h2>
      <p className="mt-4">For a fixed budget, compare the delivered totals above for the exact recorded packs. That tells you the cash needed to buy each selected pack. A powder-weight value comparison also needs approved price-per-kg figures for both variants; if either is missing, this guide cannot rank the pair by that metric. Price per kg does not measure protein, ingredient quality or effectiveness.</p>
      <p className="mt-4">For protein value, use <Link href="/guides/cost-per-25g-protein" className="underline">cost per 25 g of protein</Link> only where the exact flavour and pack have approved serving and protein data. We do not copy nutrition from the base product, another flavour, a retailer summary or an older label to fill a gap. A missing figure cannot establish a protein-value winner.</p>
      <p className="mt-4">If ingredients, sweetness or texture matter more to you, check the exact current label and your own preferences before buying a large pack. We have not established formulation differences for these two exact variants or tested their taste. No claim about digestion, allergy suitability or health outcomes follows from this price comparison.</p>
    </section>
    <section aria-labelledby="pair-current">
      <h2 id="pair-current" className="text-2xl font-bold text-zinc-950">Continue to current prices and retailer choices</h2>
      <p className="mt-4"><Link href={comparisonHref(targets[0].id, targets[1].id)} className="font-semibold underline">Open PER4M Whey and Critical Whey in the product comparison</Link>. That tool selects a currently available variant for each product and names it on screen; it may differ from these Salted Caramel examples. To keep the exact flavour and size shown here, use the individual product links above, then choose a current retailer offer.</p>
      <p className="mt-4">Only in-stock offers checked within 24 hours with known delivery qualify for the prices here. The timestamp belongs to the offer, not to a taste or label review. Missing shipping is not free. Your address, basket threshold or promotion can change delivery, so confirm the retailer&apos;s checkout total, stock and pack label.</p>
      <p className="mt-4">SupplementScout prepared this editorial comparison from its recorded product variants and checked retailer offers using the existing <Link href="/how-we-compare" className="underline">comparison method</Link> and <Link href="/data-freshness" className="underline">freshness rules</Link>. It is a buying explanation, not a laboratory or taste test. See our <Link href="/affiliate-disclosure" className="underline">affiliate disclosure</Link> for how commercial links work, or browse the wider <Link href="/whey-protein" className="underline">Whey Protein comparison</Link>.</p>
    </section>
  </BuyingGuide>;
}
export default async function Per4mCriticalWheyGuide() {
  const result = await getCachedExamples(); assertLifecycleDataAvailable(result, guidePath);
  return <Per4mCriticalWheyGuideContent result={result} />;
}
