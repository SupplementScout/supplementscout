import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "../../lib/research/protein-flavour-prices-2026-12-07.json";

const path = "/guides/protein-flavour-price-differences";
const title = "Do Protein Powder Flavours Have Different UK Prices?";
const description = "Compare exact flavours within the same protein powder family and pack size. Dated UK examples separate a flavour price from differences in retailer coverage.";
export const dynamic = "force-dynamic";
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  return { title, description, alternates: { canonical: path }, robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title, description, url: path, type: "website" }, twitter: { card: "summary", title, description } };
}

export default function ProteinFlavourPriceGuide() {
  const iso = snapshot.rows.filter(row => row.productId === 178);
  const plant = snapshot.rows.filter(row => row.productId === 70);
  const vanilla = plant.find(row => row.retailerId === 5)!;
  const chocolate = plant.find(row => row.flavour === "Chocolate")!;
  const gap = chocolate.deliveredPence - vanilla.deliveredPence;
  const money = (pence: number) => formatCurrency(pence / 100);
  return <BuyingGuide title={title} breadcrumb="Protein flavour prices" prefetch={false} structuredData={guideStructuredData(path, title, description)}>
    <p className="text-lg leading-8"><strong>A different flavour does not automatically mean a different price.</strong> In our selected 7 December 2026 records, four ISO-XP flavours in the same 1.8 kg pack each cost {money(iso[0].deliveredPence)} delivered at Whey Okay. That result covers one product family at one storefront. It does not establish a rule for protein powder across the UK.</p>
    <p>Compare flavours as separate exact variants, then keep the retailer, formula family, pack size and pack count constant. A lower quote from another retailer answers a different question: where that particular flavour can be bought for less in the recorded offers.</p>
    <p className="rounded-2xl border border-[var(--ss-border)] bg-white p-5 text-sm leading-7">Historical observations retrieved on <time dateTime={snapshot.retrievedAt}>7 December 2026 at 14:12:51 UTC</time>. The offer-check times appear below; they are not simultaneous. These fixed examples do not refresh with current prices. Open each exact product variant to check today&apos;s tracked offers.</p>

    <section aria-labelledby="flavour-matched">
      <h2 id="flavour-matched" className="text-2xl font-bold">Four matched whey flavours: the same recorded total</h2>
      <p className="mt-4">These are Banana, Cafe Latte, Strawberry and Vanilla variants of Applied Nutrition ISO-XP, each one 1.8 kg pack. They share the same ISO-XP formula family; we did not substitute a clear whey product, another blend or the 450 g pack. This is a purchase-price comparison, not a claim that every flavour has identical ingredients or nutrition.</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white" role="region" aria-label="Matched ISO-XP flavour prices" tabIndex={0}>
        <table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">Whey Okay: one ISO-XP 1.8 kg pack per row, checked 7 December 2026 at 11:37:18 UTC</caption>
          <thead><tr>{["Exact flavour", "Item price", "Recorded delivery", "Delivered total"].map(label => <th key={label} scope="col" className="border-t p-3 align-top">{label}</th>)}</tr></thead>
          <tbody>{iso.map(row => <tr key={row.offerId}><th scope="row" className="border-t p-3 font-medium"><Link href={`/product/${row.slug}?variant=${row.variantId}`} prefetch={false} className="underline">{row.flavour}, 1.8 kg</Link></th><td className="border-t p-3">{money(row.productPence)}</td><td className="border-t p-3">{money(row.shippingPence)}</td><td className="border-t p-3">{money(row.deliveredPence)}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4">Each recorded item price was £81.53, with £3.99 delivery: £85.52 in total. The highest minus the lowest delivered price in this matched set is £0.00. We found no price premium for one of these four flavours in these observations.</p>
      <p className="mt-4">This does not prove that every ISO-XP flavour was available, that another retailer charged the same amount, or that the prices will stay equal. Chocolate and other pack sizes are outside this selected matched set; an omitted row is not evidence that a product has disappeared from the market.</p>
    </section>

    <section aria-labelledby="flavour-coverage">
      <h2 id="flavour-coverage" className="text-2xl font-bold">A lower flavour quote can reflect retailer coverage</h2>
      <p className="mt-4">A separate example uses Optimum Nutrition 100% Plant Protein, one 684 g pack. Within Whey Okay, Berry, Chocolate and Vanilla all had the same £30.98 delivered total. Our selected records also contained a £25.90 Vanilla quote at Dolphin Fitness. These plant-protein rows form their own family; they are not compared with ISO-XP for protein value.</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white" role="region" aria-label="Plant protein flavour and retailer coverage" tabIndex={0}>
        <table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">One Optimum Nutrition 684 g pack: flavour, storefront and original check time</caption>
          <thead><tr>{["Exact flavour", "Storefront", "Item price", "Recorded delivery", "Delivered total", "Checked (UTC)"].map(label => <th key={label} scope="col" className="border-t p-3 align-top">{label}</th>)}</tr></thead>
          <tbody>{plant.map(row => <tr key={row.offerId}><th scope="row" className="border-t p-3 font-medium"><Link href={`/product/${row.slug}?variant=${row.variantId}`} prefetch={false} className="underline">{row.flavour}, 684 g</Link></th><td className="border-t p-3">{row.retailer}</td><td className="border-t p-3">{money(row.productPence)}</td><td className="border-t p-3">{money(row.shippingPence)}</td><td className="border-t p-3">{money(row.deliveredPence)}</td><td className="border-t p-3"><time dateTime={row.checkedAt}>{new Date(row.checkedAt).toISOString().slice(0, 19).replace("T", " ")}</time></td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4">Comparing Chocolate at Whey Okay with Vanilla at Dolphin Fitness gives a recorded gap of {money(gap)}: £30.98 − £25.90. Both the flavour and retailer change, and the checks occurred on different days. That gap cannot be attributed to flavour alone. Comparing Vanilla with Vanilla gives the same retailer gap; comparing the three flavours within Whey Okay gives no gap.</p>
      <p className="mt-4">The Dolphin Fitness observation is dated 6 December 2026 at 14:35:31 UTC; the Whey Okay rows are dated 7 December at 11:37:18 UTC. They were within the existing 24-hour freshness window when retrieved. We do not have equivalent qualifying Dolphin Fitness rows for every flavour in this selected set. Missing coverage is not a zero price, an out-of-stock finding or proof that a retailer never sells that flavour.</p>
    </section>

    <section aria-labelledby="flavour-checklist">
      <h2 id="flavour-checklist" className="text-2xl font-bold">How to compare the flavour you actually want</h2>
      <ol className="mt-4 list-decimal space-y-3 pl-6">
        <li>Open the exact flavour variant, then confirm the formula family, pack weight and number of packs. Keep reformulations and different product ranges separate.</li>
        <li>Compare the delivered totals at the same retailer first. That controls the storefront when you ask whether one flavour costs more.</li>
        <li>Then compare that same flavour across retailers. A family&apos;s lowest advertised price may belong to a flavour or pack you do not want.</li>
        <li>Read the check time and confirm the retailer&apos;s checkout total for your address. Delivery thresholds, baskets, membership and promotions can change what you pay; none is assumed in these examples.</li>
      </ol>
      <p className="mt-4">Equal pack prices do not prove equal cost per gram of actual protein. That calculation needs each flavour&apos;s own verified protein quantity. We do not transfer one flavour&apos;s nutrition to another, rate taste or infer ingredient costs from a price difference. Use the <Link href="/guides/cost-per-25g-protein" prefetch={false} className="underline">actual-protein unit-cost guide</Link> for that separate method, or the <Link href="/guides/protein-powder-pack-size-value" prefetch={false} className="underline">matched pack-size guide</Link> when weight changes.</p>
    </section>

    <section aria-labelledby="flavour-sources">
      <h2 id="flavour-sources" className="text-2xl font-bold">Sources, grouping and limits</h2>
      <p className="mt-4">SupplementScout retained eight offer observations for seven exact variants in two selected product families. Each quote was matched to its named flavour and single-pack size using our existing product records. Prices, delivery charges and check times come from the recorded retailer offers. The source pages below were checked for product identity; prices subsequently displayed on those pages are not substituted into the snapshot.</p>
      <p className="mt-4">For grouping purposes, GYM HIGH and Whey Okay count as one retailer group. This selection contains Whey Okay and Dolphin Fitness storefronts; separately named retailers do not necessarily represent separately owned businesses. Marketplace listings are excluded. Within-family comparisons keep pack size and count constant; the two different families are not pooled into a price ranking.</p>
      <p className="mt-4">Source pages: <a href="https://appliednutrition.uk/products/iso-xp" className="underline">Applied Nutrition ISO-XP product identity</a>, <a href={iso[0].sourceUrl} className="underline">Whey Okay ISO-XP listing</a>, <a href={chocolate.sourceUrl} className="underline">Whey Okay 684 g plant-protein listing</a> and <a href={vanilla.sourceUrl} className="underline">Dolphin Fitness Vanilla listing</a>. The snapshot preserves the named historical observations even if these pages change. This small selection is not representative of UK prices and cannot establish why a retailer set a price. A recorded gap is not evidence of an actual shopper saving.</p>
      <p className="mt-4">Continue to current <Link href="/whey-protein" prefetch={false} className="underline">whey protein comparisons</Link>, <Link href="/vegan-protein" prefetch={false} className="underline">plant-protein comparisons</Link> or the <Link href="/guides" prefetch={false} className="underline">buying guides library</Link>. SupplementScout may earn commission from qualifying purchases. Read our <Link href="/affiliate-disclosure" prefetch={false} className="underline">affiliate disclosure</Link>, <Link href="/how-we-compare" prefetch={false} className="underline">comparison method</Link> and <Link href="/guides/supplement-prices-including-delivery" prefetch={false} className="underline">delivery-price guide</Link>.</p>
    </section>
  </BuyingGuide>;
}
