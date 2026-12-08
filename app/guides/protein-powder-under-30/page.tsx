import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide, GuidePriceBreakdown } from "../../components/BuyingGuide";
import { getBuyingGuideProducts } from "../../lib/buyingGuideData";
import { guideStructuredData, type GuideProductsResult } from "../../lib/buyingGuides";
import { PROTEIN_BUDGET_PATH, PROTEIN_BUDGET_PRODUCTS, proteinBudgetExamples } from "../../lib/proteinBudgetGuide";
import { assertLifecycleDataAvailable, getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { createLifecycleDataLoader } from "../../lib/lifecycleDataCache";
import { formatCurrency } from "../../lib/pricing";

const title = "Cheap Protein Powder UK: Options Under £30 Delivered";
const heading = "Cheap protein powder in the UK: compare packs under £30 delivered";
const description = "Compare selected cheap protein powders under £30 delivered. Check exact packs, flavours and cost per kg, then explore current offers by protein type.";
const getCachedBudgetProducts = createLifecycleDataLoader(PROTEIN_BUDGET_PATH, "protein-budget-examples-v1",
  () => getBuyingGuideProducts(PROTEIN_BUDGET_PRODUCTS.map((target) => target.slug)));
export const dynamic = "force-dynamic";
export const revalidate = 3600;
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  const params = await (searchParams || Promise.resolve({}));
  return { title, description, alternates: { canonical: PROTEIN_BUDGET_PATH }, robots: getLifecycleRobots(PROTEIN_BUDGET_PATH, params),
    openGraph: { title, description, url: PROTEIN_BUDGET_PATH, type: "website" }, twitter: { card: "summary", title, description } };
}

export function ProteinBudgetGuideContent({ result, now }: { result: GuideProductsResult; now?: Date }) {
  const examples = proteinBudgetExamples(result.rows, now);
  return (
    <BuyingGuide title={heading} breadcrumb="Protein powder under £30" structuredData={guideStructuredData(PROTEIN_BUDGET_PATH, heading, description)}>
      <p className="text-lg leading-8 text-zinc-800">Looking for cheap protein powder in the UK? Compare the full cost of the exact pack, including delivery. Browse current offers by protein type below, or check our small selection against a £30 delivered budget.</p>
      <p>A smaller pack can keep today&apos;s bill down without offering the lowest unit cost. Coverage is limited to the retailers and exact variants we track; the selected budget examples are not a complete ranking of current UK offers.</p>
      <section aria-labelledby="protein-type-offers">
        <h2 id="protein-type-offers" className="text-2xl font-bold text-zinc-950">Choose your protein type, then compare current offers</h2>
        <p className="mt-4">Use lowest delivered total when the amount due today matters most. Use Best verified value to compare published protein-cost figures where available. Some packs in these wider comparisons may cost more than £30. Missing unit values stay unverified; the default order favours retailer coverage.</p>
        <ul className="mt-4 space-y-3">
          <li><strong>Whey, including reviewed whey blends and isolates:</strong><p className="mt-2"><Link href="/whey-protein?sort=delivered_total" prefetch={false} className="font-semibold underline">Lowest delivered total</Link>{" · "}<Link href="/whey-protein?sort=verified_value" prefetch={false} className="font-semibold underline">Best verified value</Link></p></li>
          <li><strong>Explicit whey isolates only:</strong><p className="mt-2"><Link href="/whey-isolate?sort=delivered_total" prefetch={false} className="font-semibold underline">Lowest delivered total</Link>{" · "}<Link href="/whey-isolate?sort=verified_value" prefetch={false} className="font-semibold underline">Best verified value</Link></p></li>
          <li><strong>Plant protein:</strong><p className="mt-2"><Link href="/vegan-protein?sort=delivered_total" prefetch={false} className="font-semibold underline">Lowest delivered total</Link>{" · "}<Link href="/vegan-protein?sort=verified_value" prefetch={false} className="font-semibold underline">Best verified value</Link></p></li>
        </ul>
        <p className="mt-4">These views help you browse current tracked offers. Open the product and check the selected flavour and pack before choosing a retailer. A low-cost whey, clear whey or plant powder is not automatically an equivalent formulation.</p>
      </section>
      <section aria-labelledby="budget-options">
        <h2 id="budget-options" className="text-2xl font-bold text-zinc-950">Protein powder under £30, including delivery</h2>
        <p className="mt-4">Our selected whey examples are BioTech USA 100% Pure Whey 454g and CNP Premium Whey 900g. Optimum Nutrition 100% Plant Protein 684g is the plant option. These are different product types: check the formula and ingredients you want before comparing prices.</p>
        <p className="mt-4">Each available example below is one named flavour and pack, in stock and checked within the past 24 hours. Product price plus recorded delivery must total £30 or less. The first qualifying card has the lowest delivered total in this selected set. Availability and the retailer&apos;s checkout price can change.</p>
        <p className="mt-4">{examples.length ? <>Current qualifying examples in this checked selection are {examples.map((example, index) => <span key={example.row.id}>{index ? "; " : ""}<Link href={example.productUrl} className="font-semibold underline">{example.row.name}, {example.variantLabel}</Link></span>)}.</> : "There is currently no qualifying offer in this selected set; we do not fill the gap with old or incomplete prices."}</p>
        {result.rows.length === 0 || examples.length === 0 ? <p className="mt-5 rounded-2xl border border-[var(--ss-border)] bg-white p-5">No current selected variant meets all checks: active exact pack, in stock, checked within 24 hours, known delivery and a total no higher than £30. <Link href="/whey-protein" className="font-semibold underline">Browse current protein offers</Link> rather than relying on an expired example.</p> : (
          <ul className="mt-5 grid gap-5 lg:grid-cols-3">{examples.map((example, index) => (
            <li key={String(example.variant.id)} className="min-w-0 rounded-2xl border border-[var(--ss-border)] bg-white p-5">
              <h3 className="text-lg font-bold leading-7 text-zinc-950"><Link href={example.productUrl} className="underline">{example.row.name}</Link></h3>
              <p className="mt-2 text-sm">Variant: {example.variantLabel}. Pack: {example.packLabel}.</p>
              <p className="mt-4 font-semibold">{example.offer.retailer.name}</p><GuidePriceBreakdown offer={example.offer} />
              <p className="mt-3 text-sm">{example.row.pricePerKg !== null ? <><strong>Delivered cost per kg of powder: </strong>{formatCurrency(example.row.pricePerKg)} per kg.</> : "Delivered cost per kg of powder is not verified for this exact pack."}</p>
              <p className="mt-4 text-sm"><strong>{index === 0 ? "Lowest cash total in this selection." : "Budget fit confirmed for this pack."}</strong> This is one {example.packLabel} pack; a different size or flavour is a separate purchase.</p>
              <p className="mt-3 text-sm">Fresh tracked retailers for this exact variant: {example.row.retailerCount}. Coverage is limited to the retailers we track.</p>
              <p className="mt-3 text-sm"><strong>Cost per 25 g protein: </strong>{example.nutritionApproved && example.row.costPer25gProtein !== null ? formatCurrency(example.row.costPer25gProtein) : "not yet verified for this exact flavour. The delivered price is usable for the budget, but no protein amount is borrowed from another flavour."}</p>
            </li>
          ))}</ul>
        )}
      </section>
      <section aria-labelledby="cash-versus-value">
        <h2 id="cash-versus-value" className="text-2xl font-bold text-zinc-950">Four prices answer four different questions</h2>
        <p className="mt-4">Product price is the amount for the pack before delivery. Delivered total is that price plus the recorded delivery charge: use it to check today&apos;s budget. Cost per kg compares the delivered price by powder weight. Cost per 25 g of protein compares the delivered price with the verified protein in the pack. These measures can point to different choices.</p>
        <p className="mt-4">Powder weight includes ingredients other than protein. Where exact-flavour nutrition is missing, the protein-cost figure stays unverified. A blank value is a limit in the evidence, not a poor-value rating. Read <Link href="/guides/cost-per-25g-protein" className="font-semibold underline">how cost per 25 g of protein works</Link> before using it to compare products.</p>
      </section>
      <section aria-labelledby="delivery-budget">
        <h2 id="delivery-budget" className="text-2xl font-bold text-zinc-950">Keep delivery inside the £30 limit</h2>
        <p className="mt-4">Unknown delivery is not free delivery. We include a zero charge only when it is recorded as zero, and add known item and delivery prices in pence. A total of exactly £30 qualifies; a total above it does not.</p>
        <p className="mt-4">The example is for one pack on the recorded delivery basis. A free-shipping basket threshold, membership, voucher or extra item may change your order. Confirm the exact flavour, quantity, stock and final checkout total for your address. Read <Link href="/guides/supplement-prices-including-delivery" className="font-semibold underline">how delivery changes a price comparison</Link>.</p>
        <h3 className="mt-4 text-lg font-bold text-zinc-950">Does a cheap price mean a discount?</h3>
        <p className="mt-4">A low tracked price does not establish a reduction against an earlier price or an RRP. A code, membership or minimum basket may change the checkout total. Check the exact pack and the full amount due before treating an offer as a saving.</p>
      </section>
      <section aria-labelledby="budget-next-step">
        <h2 id="budget-next-step" className="text-2xl font-bold text-zinc-950">Open the exact pack before you buy</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-6"><li>Choose the product type, flavour and pack you actually want.</li><li>Check the delivered total against your budget, then compare published unit costs where the evidence supports them.</li><li>Open the exact product link above, confirm the selected variant, and choose a current retailer offer. The product page also shows price history where recorded; a past price is not a current offer.</li><li>Confirm stock, quantity, delivery for your address and the final checkout total.</li></ol>
        <p className="mt-4">Explore <Link href="/whey-protein" className="font-semibold underline">whey protein comparisons</Link>, <Link href="/vegan-protein" className="font-semibold underline">vegan protein comparisons</Link> or <Link href="/help-me-choose" className="font-semibold underline">Help Me Choose</Link> for a broader shortlist. Our <Link href="/how-we-compare" className="font-semibold underline">comparison method</Link> and <Link href="/data-freshness" className="font-semibold underline">freshness rules</Link> explain the checks. Stale, unavailable or incomplete offers are excluded until usable again.</p>
      </section>
    </BuyingGuide>
  );
}
export default async function ProteinBudgetGuide() {
  const result = await getCachedBudgetProducts(); assertLifecycleDataAvailable(result, PROTEIN_BUDGET_PATH);
  return <ProteinBudgetGuideContent result={result} />;
}
