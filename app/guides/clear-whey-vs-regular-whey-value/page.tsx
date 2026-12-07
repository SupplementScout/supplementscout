import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "../../lib/research/protein-buying-examples-2026-12-06.json";

const path = "/guides/clear-whey-vs-regular-whey-value";
const title = "Clear Whey vs Regular Whey: Which Is Better Value in the UK?";
const description = "A dated UK clear whey and regular whey comparison: exact flavours, delivered pack prices and approved protein quantities. See why the cheaper pack can cost more per 25 g.";
export const dynamic = "force-dynamic";
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  return { title, description, alternates: { canonical: path }, robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title, description, url: path, type: "website" }, twitter: { card: "summary", title, description } };
}

export default function ClearWheyValueGuide() {
  const [regular, clear] = snapshot.rows;
  return <BuyingGuide title={title} breadcrumb="Clear whey value" prefetch={false} structuredData={guideStructuredData(path, title, description)}>
    <p className="text-lg leading-8"><strong>Clear whey can cost less to buy as a pack while costing more for the same amount of protein.</strong> In our two selected UK offers checked on 6 December 2026, Clear Whey Cherry &amp; Apple cost £51.17 delivered versus £85.52 for ISO-XP Vanilla. Their approved protein quantities reverse that order: £1.72 versus £1.35 per 25 g of actual protein. This pair does not establish a price rule for every clear or regular whey.</p>
    <p className="rounded-2xl border border-[var(--ss-border)] bg-white p-5 text-sm leading-7">Historical comparison: both Whey Okay offers were checked at <time dateTime={regular.checkedAt}>10:27:25 UTC on 6 December 2026</time>. The article retains those prices, rather than presenting them as current offers. The packs and flavours differ and are named throughout.</p>
    <section aria-labelledby="clear-formats">
      <h2 id="clear-formats" className="text-2xl font-bold">Clear is a drink format, not a synonym for concentrate</h2>
      <p className="mt-4">Applied Nutrition describes its <a href={clear.nutrition.source_url} className="underline">Clear Whey Protein</a> as a water-mixed clear drink and identifies hydrolysed whey protein in its ingredient information. Its <a href={regular.nutrition.source_url} className="underline">ISO-XP</a> is a conventional whey isolate powder with directions to mix with water or milk. Both examples use whey-derived milk protein. A clear drink is not evidence of milk-free or lactose-free status.</p>
      <p className="mt-4">Here, “regular” means the conventional shake format represented by ISO-XP, not a claim that all regular whey is concentrate. This is a format-and-purchase comparison between two isolates, rather than the separate <Link href="/guides/whey-isolate-vs-concentrate" prefetch={false} className="underline">isolate versus concentrate decision</Link>. We have not taste-tested either product or established that one is easier to digest, more effective or healthier.</p>
    </section>
    <section aria-labelledby="clear-exact-pair">
      <h2 id="clear-exact-pair" className="text-2xl font-bold">Two exact packs, one transparent price basis</h2>
      <p className="mt-4">Each price buys one pack. The serving and protein figures come from the approved record for that exact variant, not its parent product name or another flavour. Delivery is the recorded one-pack charge; your postcode, basket and promotions may change checkout.</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white" role="region" aria-label="Dated clear and regular whey comparison" tabIndex={0}>
        <table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">Historical Whey Okay observations, 6 December 2026</caption><thead><tr><th scope="col" className="p-3">Basis</th><th scope="col" className="p-3">Clear Whey, Cherry &amp; Apple</th><th scope="col" className="p-3">ISO-XP, Vanilla</th></tr></thead>
          <tbody>{[
            ["One-pack powder weight", "875 g", "1,800 g"],
            ["Item price", formatCurrency(clear.itemPrice), formatCurrency(regular.itemPrice)],
            ["Recorded delivery", formatCurrency(clear.delivery), formatCurrency(regular.delivery)],
            ["Delivered total", "£51.17", "£85.52"],
            ["Verified labelled servings", "35", "72"],
            ["Powder per serving", "25 g", "25 g"],
            ["Protein per serving", "21.27 g", "22 g"],
            ["Total declared protein in pack", "744.45 g", "1,584 g"],
            ["Cost per labelled serving", "£1.46", "£1.19"],
            ["Cost per 25 g actual protein", "£1.72", "£1.35"],
          ].map(([label, a, b]) => <tr key={label}><th scope="row" className="border-t p-3 font-medium">{label}</th><td className="border-t p-3">{a}</td><td className="border-t p-3">{b}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4">Clear Whey: £51.17 ÷ (35 × 21.27 g) × 25 = £1.72 per 25 g protein. ISO-XP: £85.52 ÷ (72 × 22 g) × 25 = £1.35. Calculations use the unrounded quantities and round money only for display. A 25 g scoop is not 25 g protein in either pack.</p>
      <p className="mt-4">For the retained pair, clear whey needs £34.35 less upfront, but costs approximately 27.3% more per 25 g protein using unrounded unit costs. That percentage describes these two products, flavours, sizes and prices. It is not a measured “clear whey premium” across the UK market, and the lower outlay is not an actual saving achieved by a shopper.</p>
    </section>
    <section aria-labelledby="clear-buying-decision">
      <h2 id="clear-buying-decision" className="text-2xl font-bold">Which price matters for your purchase?</h2>
      <p className="mt-4">If you have a fixed cash limit, start with the complete delivered pack price. If you want to compare the cost of protein, use verified total protein rather than tub weight or scoop count. In this pair, the larger ISO-XP pack requires more cash but has the lower protein unit cost. A smaller clear pack may still fit your budget or preferred drink format.</p>
      <p className="mt-4">Check ingredients, allergens, the exact current label and the preparation directions before buying. The numeric comparison does not score texture, flavour or suitability. Different clear whey brands, regular concentrates, blends and pack sizes need their own evidence; no figures here are copied to them.</p>
      <p className="mt-4">Use the <Link href="/guides/protein-powder-monthly-cost-uk" prefetch={false} className="underline">monthly protein budget guide</Link> to separate consumed cost from upfront spending. The <Link href="/guides/cost-per-25g-protein" prefetch={false} className="underline">protein cost method</Link> explains the unit calculation in more detail.</p>
    </section>
    <section aria-labelledby="clear-sources">
      <h2 id="clear-sources" className="text-2xl font-bold">Sources, limitations and current shopping links</h2>
      <p className="mt-4">SupplementScout retrieved the two exact catalogue variants and their recorded offers on 6 December 2026. The previously approved manufacturer nutrition records are <a href={clear.nutrition.source_url} className="underline">Clear Whey Cherry &amp; Apple, 875 g</a> and <a href={regular.nutrition.source_url} className="underline">ISO-XP Vanilla, 1.8 kg</a>. The retained record for Clear Whey includes its shared manufacturer panel and exact selected pack. The live manufacturer page can select a different flavour or change its label; that does not retrospectively change this worked example.</p>
      <p className="mt-4">This is a small selected comparison at one tracked storefront, not a survey of UK retailers, a claim about separately owned businesses or a current cheapest-retailer ranking. The two offers carry the same recorded check timestamp. Price checks elsewhere in the catalogue are not simultaneous; no market-wide price conclusion follows from this pair.</p>
      <p className="mt-4">Open <Link href={`/product/${clear.slug}?variant=${clear.variantId}`} prefetch={false} className="underline">the exact Clear Whey Cherry &amp; Apple variant</Link> or <Link href={`/product/${regular.slug}?variant=${regular.variantId}`} prefetch={false} className="underline">ISO-XP Vanilla</Link> for current retailer options. Browse <Link href="/whey-protein" prefetch={false} className="underline">whey protein</Link> or <Link href="/whey-isolate" prefetch={false} className="underline">whey isolate</Link> for a wider shortlist.</p>
      <p className="mt-4">SupplementScout may earn commission on qualifying purchases; see the existing <Link href="/affiliate-disclosure" prefetch={false} className="underline">affiliate disclosure</Link>, <Link href="/how-we-compare" prefetch={false} className="underline">method</Link> and <Link href="/data-freshness" prefetch={false} className="underline">freshness rules</Link>. No personal product test or clinical assessment is claimed. Return to <Link href="/guides" prefetch={false} className="underline">all buying guides</Link>.</p>
    </section>
  </BuyingGuide>;
}
