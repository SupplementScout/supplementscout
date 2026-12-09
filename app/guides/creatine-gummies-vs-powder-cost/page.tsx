import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency, getDeliveredPrice, getVerifiedPricePerServing } from "../../lib/pricing";
import snapshot from "../../lib/research/creatine-gummies-powder-2026-12-09.json";

const path = "/guides/creatine-gummies-vs-powder-cost";
const title = "Creatine Gummies vs Powder: UK Prices and Cost Compared";
const heading = "Creatine gummies vs powder: which offers better value in the UK?";
const description = "Compare exact creatine gummy and powder packs by declared monohydrate per serving, UK prices including delivery and cost per 5g.";
export const dynamic = "force-dynamic";
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  return { title, description, alternates: { canonical: path }, robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title, description, url: path, type: "website" }, twitter: { card: "summary", title, description } };
}

// Fixed reviewed observations: named monohydrate mass is never passed into the legacy pure-creatine helper.
const rows = snapshot.rows.map(row => {
  const delivered = getDeliveredPrice({ price: row.productPence / 100, shipping_cost: row.shippingPence / 100 })!;
  const perServing = getVerifiedPricePerServing(delivered, row.servingCount)!;
  return { ...row, delivered, perServing, totalMonohydrateG: row.servingCount * row.declaredMonohydrateG,
    per5gMonohydrate: perServing / row.declaredMonohydrateG * 5 };
});
const productPath = (row: typeof rows[number]) => `/product/${row.slug}?variant=${row.variantId}`;
const checked = (value: string) => new Date(value).toISOString().slice(0, 19).replace("T", " ");

export default function CreatineGummiesPowderGuide() {
  const appliedGummies = rows.find(row => row.variantId === 1798)!;
  const appliedPowder = rows.find(row => row.variantId === 799)!;
  const ehp = rows.find(row => row.variantId === 3608)!;
  const conteh = rows.find(row => row.variantId === 2919)!;
  const sameBrandRatio = appliedGummies.per5gMonohydrate / appliedPowder.per5gMonohydrate;
  return <BuyingGuide title={heading} breadcrumb="Creatine gummies versus powder" prefetch={false} structuredData={guideStructuredData(path, title, description)}>
    <p className="text-lg leading-8"><strong>The two powders cost less per 5g of declared creatine monohydrate in this four-pack comparison.</strong> Applied Nutrition Blue Raspberry gummies cost {formatCurrency(appliedGummies.per5gMonohydrate)} per 5g, versus {formatCurrency(appliedPowder.per5gMonohydrate)} for its Unflavoured 250g powder: about {sameBrandRatio.toFixed(1)} times the cost. This is a dated finding for these exact packs and offers, not a rule for every gummy or powder sold in the UK.</p>
    <p>A lower pack price does not always buy more declared ingredient. The money needed to buy a whole pack, the cost of a labelled serving and the cost of the same ingredient quantity answer different questions. Here the common basis is the manufacturer-declared mass of <strong>creatine monohydrate</strong>, without conversion into pure creatine.</p>
    <p className="rounded-2xl border border-[var(--ss-border)] bg-white p-5 text-sm leading-7"><strong>Historical observations:</strong> retrieved <time dateTime={snapshot.retrievedAt}>9 December 2026 at 08:17:04 UTC</time>. Individual offer checks are dated below and were not simultaneous. These fixed examples do not refresh with current prices. Five grams is a comparison unit, not a daily recommendation or an instruction to exceed a pack&apos;s directions.</p>

    <section aria-labelledby="gummy-comparison">
      <h2 id="gummy-comparison" className="text-2xl font-bold">Creatine gummies vs powder at a glance</h2>
      <p className="mt-4">Each row is one exact single pack. The gummy servings declare 3g of monohydrate; the powder servings declare 5g. Compare the last column for the same mass, rather than treating those servings as equivalent.</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white" role="region" aria-label="Exact pack and declared monohydrate cost comparison" tabIndex={0}>
        <table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">Four exact packs: recorded UK delivered prices and declared monohydrate costs</caption>
          <thead><tr>{["Exact product and pack", "Delivered pack", "Declared servings", "Monohydrate per serving", "Total declared monohydrate", "Cost per serving", "Cost per 5g monohydrate"].map(label => <th key={label} scope="col" className="border-t p-3 align-top">{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.variantId}><th scope="row" className="border-t p-3 font-medium"><Link href={productPath(row)} prefetch={false} className="underline">{row.name}, {row.flavour}, {row.weightG}g</Link></th><td className="border-t p-3">{formatCurrency(row.delivered.totalPrice)}</td><td className="border-t p-3">{row.servingCount}</td><td className="border-t p-3">{row.declaredMonohydrateG}g</td><td className="border-t p-3">{row.totalMonohydrateG}g</td><td className="border-t p-3">{formatCurrency(row.perServing)}</td><td className="border-t p-3 font-semibold">{formatCurrency(row.per5gMonohydrate)}</td></tr>)}</tbody>
        </table>
      </div>
    </section>

    <section aria-labelledby="gummy-findings">
      <h2 id="gummy-findings" className="text-2xl font-bold">What the recorded prices reveal</h2>
      <ul className="mt-4 list-disc space-y-3 pl-6">
        <li><strong>The same-brand difference is about {sameBrandRatio.toFixed(1)}× per 5g.</strong> Applied&apos;s gummies declare {appliedGummies.totalMonohydrateG}g of monohydrate per pack; its powder declares {appliedPowder.totalMonohydrateG}g. Both the pack price and ingredient quantity change. This is a selected format-and-pack comparison, not an isolated causal estimate of the cost of making gummies.</li>
        <li><strong>The cheaper gummy pack has the higher unit cost.</strong> Applied needed {formatCurrency(appliedGummies.delivered.totalPrice)} upfront versus {formatCurrency(ehp.delivered.totalPrice)} for EHP. EHP&apos;s {ehp.servingCount} declared servings bring its cost per 5g to {formatCurrency(ehp.per5gMonohydrate)}, below Applied&apos;s {formatCurrency(appliedGummies.per5gMonohydrate)}.</li>
        <li><strong>Lowest upfront spend and lowest unit cost are different choices.</strong> The 250g Applied powder needed {formatCurrency(appliedPowder.delivered.totalPrice)}. Conteh&apos;s 1kg pack needed {formatCurrency(conteh.delivered.totalPrice)}, but its {conteh.servingCount} declared servings gave the lowest recorded cost here: {formatCurrency(conteh.per5gMonohydrate)} per 5g.</li>
      </ul>
    </section>

    <section aria-labelledby="gummy-declarations">
      <h2 id="gummy-declarations" className="text-2xl font-bold">How much is declared per serving?</h2>
      <p className="mt-4">The exact Blue Raspberry front declares 3g of creatine monohydrate and 20 servings. Its per-serving basis comes from that image together with the retained official product-page context from August 2026. The exact UK Berry Bliss front directly declares 3g of monohydrate per serve and 30 servings. The retained powder sources declare 5g of monohydrate per serving.</p>
      <p className="mt-4">Flavour and recipe matter. EHP&apos;s UK page includes a different reference table for Cali Cola; that table is not used for Berry Bliss. Applied&apos;s Cola Blast back panel is not treated as a Blue Raspberry label. These sources establish the limited declarations used here, not a batch-specific complete formula or independently measured contents.</p>
      <p className="mt-4">Check the current pack for the number of gummies in its recommended serving. We do not infer a per-gummy amount by assuming identical distribution, derive serving weight from pack weight, or convert a compound mass into a pure-creatine equivalent. Follow the directions on the product you buy.</p>
    </section>

    <section aria-labelledby="gummy-delivery">
      <h2 id="gummy-delivery" className="text-2xl font-bold">Compare UK prices including delivery</h2>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white" role="region" aria-label="Recorded item prices delivery and check times" tabIndex={0}>
        <table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">Source offers: single-pack item price, recorded delivery and original UTC check time</caption>
          <thead><tr>{["Exact pack", "Retailer", "Item", "Delivery", "Delivered", "Checked (UTC)"].map(label => <th key={label} scope="col" className="border-t p-3 align-top">{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.offerId}><th scope="row" className="border-t p-3 font-medium"><Link href={productPath(row)} prefetch={false} className="underline">{row.flavour}, {row.weightG}g {row.format}</Link></th><td className="border-t p-3">{row.retailer}</td><td className="border-t p-3">{formatCurrency(row.delivered.productPrice)}</td><td className="border-t p-3">{formatCurrency(row.delivered.shippingCost)}</td><td className="border-t p-3">{formatCurrency(row.delivered.totalPrice)}</td><td className="border-t p-3"><time dateTime={row.checkedAt}>{checked(row.checkedAt)}</time></td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4">Each offer was in stock, checked within 24 hours and matched to the exact active variant when retrieved. The eBay UK example is a marketplace listing. Your address, basket, promotion or checkout can change delivery and the amount payable. Unknown delivery is not treated as free; no subscription, voucher or free-delivery threshold is assumed.</p>
    </section>

    <section aria-labelledby="gummy-month">
      <h2 id="gummy-month" className="text-2xl font-bold">What could 30 declared servings cost?</h2>
      <p className="mt-4">One labelled serving per day is an accounting illustration, not personal dosing advice. The gummy example contains 90g of declared monohydrate over 30 servings; the powder example contains 150g. These are different quantities, so this table is not an equal-quantity comparison.</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white" role="region" aria-label="Thirty declared servings consumption and whole-pack cash model" tabIndex={0}>
        <table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">Thirty labelled servings: allocated consumption cost versus whole-pack purchase outlay</caption>
          <thead><tr>{["Exact pack", "Cost of 30 servings used", "Whole packs", "Cash: separate single-pack orders", "Servings left"].map(label => <th key={label} scope="col" className="border-t p-3 align-top">{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => { const packs = Math.ceil(30 / row.servingCount); return <tr key={row.variantId}><th scope="row" className="border-t p-3 font-medium">{row.name}, {row.flavour}, {row.weightG}g</th><td className="border-t p-3">{formatCurrency(row.perServing * 30)}</td><td className="border-t p-3">{packs}</td><td className="border-t p-3">{formatCurrency(packs * row.delivered.totalPrice)}</td><td className="border-t p-3">{packs * row.servingCount - 30}</td></tr>; })}</tbody>
        </table>
      </div>
      <p className="mt-4">The cash model assumes the same recorded price and delivery for each separate single-pack order. It is not an observed multi-pack basket or forecast. Ordering two bags together may change delivery or discounts. The consumption column allocates part of a pack&apos;s cost; that fraction is not a pack you can buy at the shown price.</p>
    </section>

    <section aria-labelledby="gummy-choice">
      <h2 id="gummy-choice" className="text-2xl font-bold">Which format offers better value for your purchase?</h2>
      <p className="mt-4">These gummies offer a chewable format without preparing a powder drink. The unflavoured powders require measuring and mixing according to their directions. For these four offers, powder bought more declared monohydrate per pound. Whether a chewable format is worth its extra cost is a purchase preference. Price alone does not establish better effectiveness, safety, taste or suitability.</p>
      <p className="mt-4">Keep the exact flavour and pack selected when checking current offers: <Link href={productPath(appliedGummies)} prefetch={false} className="underline">Applied Blue Raspberry gummies 400g</Link>, <Link href={productPath(ehp)} prefetch={false} className="underline">EHP Berry Bliss gummies 450g</Link>, <Link href={productPath(appliedPowder)} prefetch={false} className="underline">Applied Unflavoured powder 250g</Link> and <Link href={productPath(conteh)} prefetch={false} className="underline">Conteh powder 1kg</Link>. The dated comparison is not a promise about today&apos;s stock or checkout price.</p>
      <p className="mt-4">For a wider shortlist, browse <Link href="/creatine" prefetch={false} className="underline">creatine offers</Link>. For the separate question of value by whole-product weight, see the <Link href="/guides/creatine-pack-size-value" prefetch={false} className="underline">creatine pack-size guide</Link>. The £/kg of a gummy product does not answer how much its declared ingredient costs.</p>
    </section>

    <section aria-labelledby="gummy-method">
      <h2 id="gummy-method" className="text-2xl font-bold">Sources, calculation method and limits</h2>
      <p className="mt-4">SupplementScout prepared this original buying comparison from existing exact product records, reviewed manufacturer declarations and recorded retailer offers. All 16 named active gummy variants in eight catalogue families were checked during selection; two had eligible mapped offers. We selected those two and two existing unflavoured monohydrate powders with usable approved evidence. No products were added to enlarge the sample, and commission rate did not determine selection.</p>
      <p className="mt-4">Delivered price is item price plus recorded shipping. Cost per declared serving uses the reviewed serving count. Total declared monohydrate is that count multiplied by the named-form amount per serving. Cost per 5g is delivered price divided by total declared monohydrate, multiplied by five. Calculations and the same-brand ratio use unrounded values; money is rounded only for display. We do not treat the full gummy pack weight as ingredient weight.</p>
      <ul className="mt-4 list-disc space-y-3 pl-6">
        <li><a href={snapshot.sources[0].url} className="underline">Official Applied Blue Raspberry pack image</a>, plus the retained <a href={snapshot.sources[0].contextUrl} className="underline">Applied product-page context</a> captured on 11 August 2026 for the per-serving basis.</li>
        <li><a href={snapshot.sources[1].url} className="underline">Official UK EHP Berry Bliss pack image</a>; no Cali Cola, Cosmic Blast or US-formula substitution.</li>
        <li><a href={snapshot.sources[2].url} className="underline">Applied monohydrate powder source</a>, with the retained reviewed 50-serving, 5000mg-per-serving panel.</li>
        <li><a href={snapshot.sources[3].url} className="underline">Conteh exact 1kg source</a>, with the retained reviewed 200-serving, 5g-monohydrate table.</li>
      </ul>
      <p className="mt-4">The exact gummy images were retained on 8 December 2026 and their six facts were approved and applied that evening. These are manufacturer declarations, not SupplementScout laboratory tests. Full batch identifiers and recipe revisions are not established. Flavour, market and label must still match the pack sold. Source pages may change after capture.</p>
      <p className="mt-4">This small, selective sample is not representative of the UK market and does not establish the cheapest creatine in the UK. Separately named retailers do not necessarily represent separately owned businesses; no independently owned retailer count is claimed. A recorded price difference is not evidence of actual shopper savings or a difference in product effectiveness.</p>
      <p className="mt-4">Read <Link href="/how-we-compare" prefetch={false} className="underline">how we compare</Link>, our <Link href="/data-freshness" prefetch={false} className="underline">freshness rules</Link> and the <Link href="/guides" prefetch={false} className="underline">buying guides library</Link>. SupplementScout may earn commission from qualifying purchases; see the <Link href="/affiliate-disclosure" prefetch={false} className="underline">affiliate disclosure</Link>.</p>
    </section>
  </BuyingGuide>;
}
