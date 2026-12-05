import type { Metadata } from "next";
import NextLink from "next/link";
import type { ReactNode } from "react";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { assertLifecycleDataAvailable, getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { createLifecycleDataLoader } from "../../lib/lifecycleDataCache";
import { formatCurrency } from "../../lib/pricing";
import { getUkSupplementPriceResearch, PRICE_RESEARCH_PATH, type PriceResearchResult } from "../../lib/ukSupplementPriceResearch";

const title = "UK Supplement Price Check: How Much Do Prices Differ Between Retailers?";
const description = "Our dated 5 December 2026 price snapshot compares 50 exact supplement variants across eight UK retailer storefronts, including recorded delivery charges and clear sampling limits.";
const getCachedResearch = createLifecycleDataLoader(PRICE_RESEARCH_PATH, "price-research-2026-12-05-v1", getUkSupplementPriceResearch);
export const dynamic = "force-dynamic";
export const revalidate = 3600;

export async function generateMetadata({ searchParams }: { searchParams?: Promise<RouteSearchParams> } = {}): Promise<Metadata> {
  const params = await (searchParams || Promise.resolve({}));
  return { title, description, alternates: { canonical: PRICE_RESEARCH_PATH }, robots: getLifecycleRobots(PRICE_RESEARCH_PATH, params),
    openGraph: { title, description, url: PRICE_RESEARCH_PATH, type: "website" }, twitter: { card: "summary", title, description } };
}

const gbp = (pence: number) => formatCurrency(pence / 100);
const percent = (value: number) => `${value.toFixed(1)}%`;
const checkTime = (value: string) => new Date(value).toISOString().slice(11, 19);

// Historical research does not preload live pricing routes before a reader chooses one.
function Link(props: Parameters<typeof NextLink>[0]) {
  return <NextLink {...props} prefetch={false} />;
}

function ResearchTable({ id, caption, children, wide = true }: { id: string; caption: string; children: ReactNode; wide?: boolean }) {
  return <div role="region" aria-labelledby={id} tabIndex={0} className="mt-5 max-w-full overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white focus-visible:outline-2 focus-visible:outline-offset-4">
    <table className={`w-full border-collapse text-left text-sm leading-6${wide ? " min-w-[38rem]" : ""}`}>
      <caption id={id} className="p-4 text-left font-semibold text-zinc-950">{caption}</caption>
      {children}
    </table>
  </div>;
}

export function PriceResearchContent({ result }: { result: PriceResearchResult }) {
  const { study, rows } = result;
  const summary = study.summary;
  const examples = study.exampleKeys.map((key) => rows.find((row) => row.groupKey === key)!);
  return <BuyingGuide title={title} breadcrumb="UK supplement price check" prefetch={false} structuredData={guideStructuredData(PRICE_RESEARCH_PATH, title, description)}>
    <div>
      <p className="text-sm font-semibold uppercase tracking-wider text-[var(--ss-accent)]">Original price research · 5 December 2026</p>
      <p className="mt-4 text-lg leading-8 text-zinc-800"><strong>The same supplement variant had a median delivered-price gap of {gbp(summary.medianDifferencePence)} between the lowest and highest covered retailer prices in our snapshot.</strong> We compared {summary.groups} exact variants from {summary.products} product families and {summary.brands} brands across eight separately identified UK retailer storefronts. This describes the eligible products in our catalogue, rather than the whole UK market.</p>
      <aside aria-label="Historical price snapshot" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-zinc-900">
        <p className="font-bold">Historical measurements, not current offers</p>
        <p className="mt-2">Records retrieved on <time dateTime={study.snapshot.finishedAt}>5 December 2026 at 17:52:08 UTC</time>, during a read lasting from 17:52:06 to 17:52:08 UTC. Qualifying source checks ran from 10:45:45 to 15:58:02 UTC that day. Prices and stock may have changed since those checks. Use our <Link href="/deals" className="font-semibold underline">current delivered-price comparisons</Link> for a new purchase.</p>
      </aside>
    </div>
    <section aria-labelledby="findings">
      <h2 id="findings" className="text-2xl font-bold text-zinc-950">What we measured</h2>
      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        {[['Exact variants', String(summary.groups)], ['Median delivered gap', gbp(summary.medianDifferencePence)], ['Gap of £5 or more', `${summary.atLeast5GBP} of ${summary.groups}`]].map(([label, value]) => <div key={label} className="rounded-2xl border border-[var(--ss-border)] bg-white p-5"><dt className="text-sm">{label}</dt><dd className="mt-2 text-3xl font-bold text-zinc-950">{value}</dd></div>)}
      </dl>
      <p className="mt-5">There were {summary.retailerObservations} retailer–variant observations. Each retailer contributed its lowest qualifying delivered offer for a matched variant. Most variants had two covered retailers; these are observed ranges within that coverage, not the cheapest and most expensive prices anywhere in the UK.</p>
      <p className="mt-4">For {summary.atLeast5GBP} of {summary.groups} variants ({percent(summary.atLeast5GBP / summary.groups * 100)}), the difference was at least £5. For {summary.atLeast10Percent} of {summary.groups} ({percent(summary.atLeast10Percent / summary.groups * 100)}), the higher delivered price was at least 10% above the lower one. The median percentage gap was {percent(summary.medianPercentageDifference)}. These percentages compare prices; they are not guaranteed consumer savings.</p>
      <ResearchTable id="spread-distribution" caption={`Delivered-price gaps across all ${summary.groups} eligible variants`} wide={false}>
        <thead><tr className="border-y border-[var(--ss-border)]"><th scope="col" className="p-4">Highest minus lowest</th><th scope="col" className="p-4">Exact variants</th><th scope="col" className="p-4">Share of sample</th></tr></thead>
        <tbody>{summary.distribution.map((bucket) => <tr key={bucket.label} className="border-b border-[var(--ss-border)]"><th scope="row" className="p-4 font-medium">{bucket.label}</th><td className="p-4">{bucket.count}</td><td className="p-4">{percent(bucket.count / summary.groups * 100)}</td></tr>)}</tbody>
      </ResearchTable>
      <p className="mt-4">The observed gaps ranged from {gbp(summary.minimumPence)} to {gbp(summary.maximumPence)}. A zero gap means the recorded delivered totals matched for that variant. It does not mean every retailer charged the same price.</p>
    </section>
    <section aria-labelledby="matched-examples">
      <h2 id="matched-examples" className="text-2xl font-bold text-zinc-950">Three exact matches, including delivery</h2>
      <p className="mt-4">These illustrations cover creatine, pre-workout and amino acids. They are selected examples, not category averages or product recommendations. Every comparison keeps the same product identity, flavour, pack size and pack count.</p>
      <p className="mt-3 text-sm">On a narrow screen, scroll each table horizontally. All check times below are UTC on 5 December 2026.</p>
      {examples.map((example) => <div key={example.groupKey} className="mt-8">
        <h3 className="text-xl font-bold text-zinc-950">{example.productName}</h3>
        <p className="mt-2">{example.flavourLabel}; {example.packCount} × {example.sizeValue}{example.sizeUnit}. Exact variant {example.variantId}. Observed delivered gap: <strong>{gbp(example.differencePence)}</strong>, or {percent(example.percentageDifference)} above the lower delivered price.</p>
        <ResearchTable id={`example-${example.variantId}`} caption={`${example.productName} — ${example.flavourLabel}, dated retailer comparison`}>
          <thead><tr className="border-y border-[var(--ss-border)]">{['Retailer', 'Item', 'Delivery', 'Delivered total', 'Checked UTC'].map((label) => <th key={label} scope="col" className="p-4">{label}</th>)}</tr></thead>
          <tbody>{example.offers.map((offer) => <tr key={offer.id} className="border-b border-[var(--ss-border)]"><th scope="row" className="p-4 font-medium">{offer.retailer}</th><td className="p-4">{gbp(offer.productPence)}</td><td className="p-4">{gbp(offer.shippingPence)}</td><td className="p-4 font-bold">{gbp(offer.deliveredPence)}</td><td className="p-4"><time dateTime={offer.checkedAt}>{checkTime(offer.checkedAt)}</time></td></tr>)}</tbody>
        </ResearchTable>
        <p className="mt-3 text-sm"><Link href={`/product/${example.slug}?variant=${example.variantId}`} className="font-semibold underline">Check this exact variant&rsquo;s current availability</Link>. The figures above remain the historical study figures.</p>
      </div>)}
    </section>
    <section aria-labelledby="methodology">
      <h2 id="methodology" className="text-2xl font-bold text-zinc-950">How we made a like-for-like comparison</h2>
      <p className="mt-4">We took a bounded, read-only snapshot of SupplementScout&rsquo;s existing reviewed catalogue and published offer records. No retailer feed was refreshed for the study. An observation qualified only if its product and concrete variant were active, its existing retailer mapping matched that product and variant, it was in stock, its item price was positive, delivery was explicitly recorded, and its check timestamp was no more than 24 hours old at the snapshot time. Future-dated checks did not qualify.</p>
      <p className="mt-4">We grouped by the existing product ID and exact variant ID. Those reviewed records bind the flavour or confirmed unflavoured identity, formulation, size and pack count. We excluded unresolved generic variants, conflicting recorded flavour or pack labels, and source URL pack labels that did not agree with the matched pack. Cream of rice and energy RTD drinks were outside the study scope. A retailer&rsquo;s shared parent product URL was not treated as a duplicate when distinct reviewed source variant IDs identified separate options.</p>
      <p className="mt-4">At least two different direct retailer IDs had to remain in each group. We excluded eBay UK because a marketplace label alone does not establish that its seller is independent of a covered direct retailer. The eight included storefronts were {summary.retailers.map((retailer) => retailer.name).join(', ')}. We did not audit their ultimate corporate ownership.</p>
      <p className="mt-4">When a retailer had more than one qualifying listing for the same exact variant, we kept its lowest delivered total. We then subtracted the lowest retailer total from the highest. Delivery was included using the existing shared price calculation; missing delivery was never replaced with £0.</p>
      <p className="mt-4 rounded-2xl border border-[var(--ss-border)] bg-white p-5 font-semibold text-zinc-950">Percentage gap = (highest delivered total − lowest delivered total) ÷ lowest delivered total × 100.</p>
      <p className="mt-4">For example, £27.71 versus £23.98 is a £3.73 gap, or 15.6% above £23.98. We calculated the monetary median and percentage median separately across the variants. Neither is an average saving per shopper. Read <Link href="/how-we-compare" className="font-semibold underline">how our price comparisons work</Link> and our <Link href="/data-freshness" className="font-semibold underline">data freshness rules</Link>.</p>
    </section>
    <section aria-labelledby="sample-limits">
      <h2 id="sample-limits" className="text-2xl font-bold text-zinc-950">What this snapshot cannot tell us</h2>
      <ul className="mt-4 list-disc space-y-3 pl-6">
        <li><strong>Coverage is selective.</strong> Only eligible multi-retailer matches in our existing catalogue qualified. Brands with more recorded flavours can contribute more observations. The sample was not random, sales-weighted or designed to represent all UK supplements.</li>
        <li><strong>Flavours are related observations.</strong> Repeating the calculation with one variant per product family, selected by the lowest variant ID rather than its price gap, gave {study.sensitivity.oneVariantPerProductLowestVariantId.groups} observations and a {gbp(study.sensitivity.oneVariantPerProductLowestVariantId.medianDifferencePence)} median gap. That sensitivity check is also not a representative market estimate.</li>
        <li><strong>Checks were not simultaneous.</strong> All retained retailer checks for a variant were within six hours of one another. Requiring checks within one hour left only {study.sensitivity.checkLagAtMost1Hour.groups} variants, too few to support a general conclusion. The data does not isolate the cause of a difference.</li>
        <li><strong>Recorded delivery is not every checkout.</strong> The study uses the delivery charge attached to the approved offer. It does not test every postcode, basket threshold, membership, voucher or personalised offer. Confirm the total for your own order.</li>
        <li><strong>A price gap is not a discount or a sale.</strong> We did not measure a price drop over time, actual purchases, commissions, or savings achieved by shoppers. Nor did we test taste, quality, efficacy or safety.</li>
      </ul>
      <p className="mt-4">SupplementScout is a comparison site and some retailer links may earn affiliate commission. The study&rsquo;s selection and calculations did not use commission rates. The full dated comparison table below allows the reported sample and denominators to be checked.</p>
    </section>
    <section aria-labelledby="dated-data">
      <h2 id="dated-data" className="text-2xl font-bold text-zinc-950">The dated comparison table</h2>
      <p className="mt-4">Each entry is one matched variant. Retailer lines show the stored item price plus recorded delivery, the resulting total, the offer ID and its check time. Product and variant IDs identify the exact catalogue match. These archived figures remain dated even after current offers change.</p>
      <details className="mt-5 min-w-0 rounded-2xl border border-[var(--ss-border)] bg-white p-4">
        <summary className="cursor-pointer font-bold text-zinc-950">View all {summary.groups} matched variants and {summary.retailerObservations} retailer observations</summary>
        <ResearchTable id="full-research-data" caption="Complete study sample — 5 December 2026; all times UTC">
          <thead><tr className="border-y border-[var(--ss-border)]">{['Exact variant', 'Pack', 'Retailer observations', 'Gap'].map((label) => <th key={label} scope="col" className="p-4">{label}</th>)}</tr></thead>
          <tbody>{rows.map((row) => <tr key={row.groupKey} className="border-b border-[var(--ss-border)] align-top"><th scope="row" className="p-4 font-medium">{row.productName}<br />{row.flavourLabel}<br /><span className="text-xs font-normal">Product {row.productId}; variant {row.variantId}</span></th><td className="p-4">{row.packCount} × {row.sizeValue}{row.sizeUnit}</td><td className="p-4"><ul className="space-y-3">{row.offers.map((offer) => <li key={offer.id}>{offer.retailer}: {gbp(offer.productPence)} + {gbp(offer.shippingPence)} = <strong>{gbp(offer.deliveredPence)}</strong><br /><span className="text-xs">Offer {offer.id}; <time dateTime={offer.checkedAt}>{checkTime(offer.checkedAt)} UTC</time></span></li>)}</ul></td><td className="p-4">{gbp(row.differencePence)}<br />{percent(row.percentageDifference)}</td></tr>)}</tbody>
        </ResearchTable>
      </details>
    </section>
    <section aria-labelledby="compare-now">
      <h2 id="compare-now" className="text-2xl font-bold text-zinc-950">Use the finding when you next compare prices</h2>
      <p className="mt-4">First match the exact formulation, flavour, size and pack count. Then compare the delivered total and check time. A 465 g pack and a 2.27 kg tub are different purchases; different flavours can have different prices. This study deliberately keeps those choices separate.</p>
      <p className="mt-4">For a current shortlist, use our <Link href="/creatine" className="font-semibold underline">creatine comparison</Link>, <Link href="/pre-workout" className="font-semibold underline">pre-workout comparison</Link>, <Link href="/amino-acids" className="font-semibold underline">amino-acid comparison</Link> or <Link href="/whey-protein" className="font-semibold underline">whey protein comparison</Link>. You can also <Link href="/compare" className="font-semibold underline">compare selected products</Link>.</p>
      <p className="mt-4">For a different buying question, our existing guides explain <Link href="/guides/cost-per-25g-protein" className="font-semibold underline">cost per 25 g of protein</Link>, <Link href="/guides/protein-powder-pack-size-value" className="font-semibold underline">protein pack-size value</Link> and <Link href="/guides/creatine-pack-size-value" className="font-semibold underline">creatine pack-size value</Link>. Those compare purchase units; this research measures retailer differences for the same exact variant.</p>
    </section>
  </BuyingGuide>;
}

export default async function PriceResearchPage() {
  const result = await getCachedResearch();
  assertLifecycleDataAvailable({ error: result.error || result.rows.length === 0 }, PRICE_RESEARCH_PATH);
  return <PriceResearchContent result={result} />;
}
