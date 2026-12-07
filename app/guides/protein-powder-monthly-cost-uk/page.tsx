import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "../../lib/research/protein-buying-examples-2026-12-06.json";

const path = "/guides/protein-powder-monthly-cost-uk";
const title = "How Much Does Protein Powder Cost Per Month in the UK?";
const description = "Plan a protein powder budget with a dated UK delivered-price example. Separate the cash paid for a pack from monthly use, scoop cost and actual protein cost.";
export const dynamic = "force-dynamic";
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  return { title, description, alternates: { canonical: path }, robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title, description, url: path, type: "website" }, twitter: { card: "summary", title, description } };
}

export default function MonthlyProteinBudgetGuide() {
  const example = snapshot.rows[0];
  const delivered = example.itemPrice + example.delivery;
  const servings = example.nutrition.serving_count_verified;
  const protein = example.nutrition.protein_per_serving_g;
  const totalProtein = servings * protein;
  return <BuyingGuide title={title} breadcrumb="Monthly protein powder budget" prefetch={false} structuredData={guideStructuredData(path, title, description)}>
    <p className="text-lg leading-8"><strong>Your monthly protein powder cost depends on the amount you use and its delivered unit price.</strong> In our 6 December 2026 example, one labelled serving a day for a 30-day month uses {formatCurrency(delivered / servings * 30)} of an ISO-XP pack. Buying that pack still requires {formatCurrency(delivered)} upfront. Neither figure is a UK market average or a recommended intake.</p>
    <p className="rounded-2xl border border-[var(--ss-border)] bg-white p-5 text-sm leading-7">Historical worked example: Whey Okay price checked <time dateTime={example.checkedAt}>6 December 2026 at 10:27:25 UTC</time>. The figures are fixed to that observation, rather than refreshed offers. Check the linked product for current availability and checkout terms.</p>
    <section aria-labelledby="monthly-pack">
      <h2 id="monthly-pack" className="text-2xl font-bold">Start with the cash needed for one exact pack</h2>
      <p className="mt-4">Our example is <Link prefetch={false} href={`/product/${example.slug}?variant=${example.variantId}`} className="underline">Applied Nutrition ISO-XP Vanilla, one 1.8 kg pack</Link>. Its recorded item price was {formatCurrency(example.itemPrice)} plus {formatCurrency(example.delivery)} delivery: {formatCurrency(delivered)} in total. This is one selected tracked offer, not the cheapest protein powder across the UK.</p>
      <p className="mt-4">The exact variant&apos;s approved manufacturer record gives 72 servings of 25 g powder, with 22 g protein per serving. That is 1,584 g of declared protein across the pack. A 25 g scoop of powder therefore supplies 22 g protein in this example; those two weights are different.</p>
      <p className="mt-4">Use the pack price to decide whether you can afford the purchase now. Use the portion of the pack consumed to budget across months. Starting with no powder, both 30 and 60 labelled servings fit within this one 72-serving pack.</p>
    </section>
    <section aria-labelledby="monthly-scenarios">
      <h2 id="monthly-scenarios" className="text-2xl font-bold">Three ways to model a 30-day month</h2>
      <p className="mt-4">These are arithmetic scenarios for a purchase budget, not advice to add a particular amount to your diet. They assume the same recorded one-pack price and no waste. A calendar month can contain 28 to 31 days; replace 30 with the period you want to plan.</p>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white" role="region" aria-label="Monthly protein powder budget examples" tabIndex={0}>
        <table className="w-full text-left text-sm"><caption className="p-4 text-left font-semibold">ISO-XP Vanilla 1.8 kg, historical delivered pack price £85.52</caption>
          <thead><tr>{["30-day scenario", "Powder used", "Protein in that powder", "Cost of amount used", "Initial cash purchase"].map(label => <th key={label} scope="col" className="border-t p-3 align-top">{label}</th>)}</tr></thead>
          <tbody>{[
            { name: "One labelled serving each day", powder: "750 g", protein: "660 g", cost: delivered / servings * 30 },
            { name: "Two labelled servings each day", powder: "1,500 g", protein: "1,320 g", cost: delivered / servings * 60 },
            { name: "25 g actual protein each day", powder: "852.27 g (approximately)", protein: "750 g", cost: delivered / totalProtein * 750 },
          ].map(row => <tr key={row.name}><th scope="row" className="border-t p-3 font-medium">{row.name}</th><td className="border-t p-3">{row.powder}</td><td className="border-t p-3">{row.protein}</td><td className="border-t p-3">{formatCurrency(row.cost)}</td><td className="border-t p-3">{formatCurrency(delivered)} for one pack</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-4">The first row uses 30 of 72 labelled servings: £85.52 ÷ 72 × 30 = £35.63, leaving 42 servings. At two a day, 60 servings cost £71.27 and leave 12. A fresh pack lasts 72 days at one labelled serving a day or 36 days at two; it need not be bought every calendar month.</p>
      <p className="mt-4">The third row holds protein weight constant: £85.52 ÷ (72 × 22 g) × 750 g = £40.49. It uses roughly 34.09 labelled servings. That explains why budgeting for one 25 g scoop a day is cheaper here than budgeting for 25 g of actual protein a day.</p>
    </section>
    <section aria-labelledby="monthly-method">
      <h2 id="monthly-method" className="text-2xl font-bold">How to budget for your own pack</h2>
      <ol className="mt-4 list-decimal space-y-3 pl-6"><li>Choose the exact flavour, formula, size and pack count. Add known delivery to the item price.</li><li>Find the verified serving count and protein per serving for that variant. Do not borrow another flavour&apos;s label or infer nutrition from the product name.</li><li>For labelled servings, divide delivered price by verified servings and multiply by the number you plan to use.</li><li>For equal protein weight, divide delivered price by total verified protein and multiply by the protein weight in your comparison scenario.</li><li>Count the whole packs you need to buy after allowing for what you already have. Recheck the actual basket and delivery charge for those packs.</li></ol>
      <p className="mt-4">A second month can have a lower cash payment because powder remains from the first purchase. That does not make the consumed powder free. Keep the cost of use and the timing of purchases as separate budget lines.</p>
      <p className="mt-4">Calculations use unrounded amounts; displayed money is rounded at the end. Do not multiply the rounded £1.35 per 25 g back into a monthly total. For the unit method and a separate product example, read <Link href="/guides/cost-per-25g-protein" prefetch={false} className="underline">cost per 25 g of actual protein</Link>.</p>
    </section>
    <section aria-labelledby="monthly-limits">
      <h2 id="monthly-limits" className="text-2xl font-bold">What can change the amount you pay?</h2>
      <p className="mt-4">Stock, prices, your postcode, delivery thresholds, vouchers and membership terms can change the checkout total. This recorded £3.99 shipping charge belongs to one pack. Multiplying the delivered price does not verify shipping for a basket of several packs. The scenarios exclude milk, other food, accessories and wasted powder.</p>
      <p className="mt-4">A smaller pack may fit today&apos;s cash budget even if a larger one has a lower unit cost. Use <Link href="/guides/protein-powder-pack-size-value" prefetch={false} className="underline">the matched pack-size guide</Link> for that question. Compare <Link href="/whey-protein" prefetch={false} className="underline">current whey protein offers</Link> when you are ready to buy. No amount or price here establishes taste, quality, effectiveness or dietary suitability.</p>
    </section>
    <section aria-labelledby="monthly-sources">
      <h2 id="monthly-sources" className="text-2xl font-bold">Sources, date and commercial disclosure</h2>
      <p className="mt-4">SupplementScout prepared these calculations from its exact variant record and recorded offer, retrieved on 6 December 2026. The nutrition basis is the previously approved <a href={example.nutrition.source_url} className="underline">Applied Nutrition ISO-XP manufacturer source</a>. Source pages and labels may subsequently change; the numbers above describe the retained record, not a new label approval.</p>
      <p className="mt-4">SupplementScout may earn commission from qualifying retailer purchases. These editorial links lead to product and comparison pages; read our <Link href="/affiliate-disclosure" prefetch={false} className="underline">affiliate disclosure</Link> and <Link href="/how-we-compare" prefetch={false} className="underline">comparison method</Link>. This is a budgeting example, not evidence of actual shopper savings. Explore <Link href="/guides" prefetch={false} className="underline">all buying guides</Link> or the <Link href="/guides/clear-whey-vs-regular-whey-value" prefetch={false} className="underline">dated clear whey value comparison</Link>.</p>
    </section>
  </BuyingGuide>;
}
