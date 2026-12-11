import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "./snapshot.json";

const path = "/guides/protein-powder-price-vs-value-study";
const title = "Protein powder price versus value in 24 UK shopping observations";
const seoTitle = "Protein powder price vs value: UK study of 24 variants";
const description = "A dated UK study of 24 exact protein powder variants compares delivered pack prices and cost per 25 g of declared protein, with delivery and pack-size examples.";
const site = "https://www.supplementscout.co.uk";
const url = site + path;
const published = "2026-12-11";
const downloads = "/research/protein-powder-price-vs-value-study";
const heading = "text-2xl font-bold text-zinc-950";
const underline = "underline underline-offset-4";
const labels = [
  "Myprotein Impact Whey Isolate · Snickers Original",
  "NXT Beef Protein Isolate · Pear Drops",
  "Applied Nutrition Essential Protein · Strawberry Milkshake",
  "PER4M Plant Protein · Raspberry White Chocolate",
  "CNP Professional Whey · Banana · 900 g",
  "CNP Professional Whey · Banana · 2 kg",
];
const rows = snapshot.rows.map((row, index) => ({ ...row, label: labels[index] }));
const [cheapestPack, , , cheapestProtein, small, large] = rows;
const pounds = (pence: number) => formatCurrency(pence / 100);
const wholeNumber = (value: number) => value.toLocaleString("en-GB");

export const dynamic = "force-dynamic";

export async function generateMetadata(
  { searchParams }: { searchParams?: Promise<RouteSearchParams> } = {},
): Promise<Metadata> {
  return {
    title: seoTitle,
    description,
    alternates: { canonical: path },
    robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title: seoTitle, description, url: path, type: "article", publishedTime: published },
    twitter: { card: "summary", title: seoTitle, description },
  };
}

const schema = guideStructuredData(path, title, description);
const publisher = { "@type": "Organization", name: "SupplementScout", url: site };
const structuredData = {
  ...schema,
  "@graph": [
    ...schema["@graph"],
    {
      "@type": "Article", "@id": url + "#article", mainEntityOfPage: { "@id": url },
      headline: title, description, datePublished: published, author: publisher, publisher,
    },
    {
      "@type": "Dataset", "@id": url + "#dataset", url: url + "#data",
      name: title + " dataset", description: "Historical delivered offer prices and reviewed exact-variant protein declarations.",
      creator: publisher, dateCreated: published,
      temporalCoverage: `${snapshot.first}/${snapshot.last}`,
      distribution: [
        { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: site + downloads + "/eligible-variants.csv" },
        { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: site + downloads + "/dataset.json" },
      ],
    },
  ],
};

type Row = (typeof rows)[number];
function ObservedPrices({ id, caption, selected }: { id: string; caption: string; selected: Row[] }) {
  return (
    <div role="region" aria-labelledby={id} tabIndex={0} className="mt-4 max-w-full overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white focus-visible:outline-2 focus-visible:outline-offset-4">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm leading-6">
        <caption id={id} className="p-4 text-left font-semibold text-zinc-950">{caption}</caption>
        <thead>
          <tr className="border-y border-[var(--ss-border)]">
            {["Exact pack", "Servings × protein", "Item + delivery = total", "Cost per 25 g"].map(label =>
              <th key={label} scope="col" className="p-3">{label}</th>
            )}
          </tr>
        </thead>
        <tbody>
          {selected.map(row =>
            <tr key={row.id} className="border-b border-[var(--ss-border)] last:border-b-0">
              <th scope="row" className="p-3 font-medium">
                <Link href={row.href} prefetch={false} className={underline}>{row.label}</Link>
                <span className="block font-normal">{wholeNumber(row.packGrams)} g</span>
              </th>
              <td className="p-3 tabular-nums">{row.servings} × {row.protein} g</td>
              <td className="p-3 tabular-nums">{pounds(row.itemPence)} + {pounds(row.deliveryPence)} = <strong>{pounds(row.deliveredPence)}</strong></td>
              <td className="p-3 font-semibold tabular-nums">{formatCurrency(row.per25)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function ProteinPowderPriceStudy() {
  return (
    <BuyingGuide title={title} breadcrumb="Protein powder price study" prefetch={false} structuredData={structuredData}>
      <p className="text-lg leading-8">
        The cheapest delivered pack in our 11 December 2026 snapshot cost <strong>{pounds(cheapestPack.deliveredPence)}</strong>.
        It was also the most expensive for the amount of protein it contained, at <strong>{formatCurrency(cheapestPack.per25)} per 25 g</strong>.
        The lowest cost per 25 g was <strong>{formatCurrency(cheapestProtein.per25)}</strong>, from a pack that cost {pounds(cheapestProtein.deliveredPence)} delivered.
      </p>
      <p>Published <time dateTime={published}>11 December 2026</time>. These are dated UK shopping observations. Check the exact product and retailer for current stock and checkout prices.</p>

      <section aria-labelledby="checkout-price">
        <h2 id="checkout-price" className={heading}>The checkout total and the protein cost answer different questions</h2>
        <ObservedPrices id="selected-packs" caption="Four recorded offers from the 24-variant sample" selected={rows.slice(0, 4)} />
        <p className="mt-4">Myprotein declared {cheapestPack.servings} servings at {cheapestPack.protein} g of protein each. {pounds(cheapestPack.deliveredPence)} × 25 ÷ ({cheapestPack.servings} × {cheapestPack.protein} g) gives {formatCurrency(cheapestPack.per25)} per 25 g. PER4M cost {pounds(cheapestProtein.deliveredPence - cheapestPack.deliveredPence)} more upfront and {snapshot.highestToLowestPercent.toFixed(1)}% less per 25 g using the unrounded figures. It ranked 13th by delivered pack price and first by protein unit cost.</p>
        <p className="mt-4">For shopping today, <Link href="/whey-protein" prefetch={false} className={underline}>compare current whey prices</Link> or <Link href="/guides/protein-powder-under-30" prefetch={false} className={underline}>check options under £30 delivered</Link>. <Link href="/guides/cost-per-25g-protein" prefetch={false} className={underline}>Our unit-cost guide</Link> explains the calculation.</p>
      </section>

      <section aria-labelledby="matched-sizes">
        <h2 id="matched-sizes" className={heading}>One flavour, two pack sizes</h2>
        <p className="mt-4">Precision Performance Labs had two CNP Professional Whey Banana packs. The <a href="https://cnpprofessional.co.uk/cdn/shop/files/CNP-Professional_NutritionPanels_Whey.png?v=1784549964" className={underline}>manufacturer&apos;s Banana panel</a> gives 20 g protein per 30 g serving for the matching formulation. The <a href="https://www.t-nutrition.com/products/cnp-whey" className={underline}>900 g declaration</a> and <a href="https://cnpprofessional.co.uk/collections/protein/products/whey?variant=62038208610691" className={underline}>2 kg declaration</a> give separate serving counts.</p>
        <ObservedPrices id="banana-packs" caption="CNP Banana packs with the same recorded £2.49 delivery charge" selected={rows.slice(4)} />
        <p className="mt-4">The 2 kg pack cost <strong>{snapshot.largerReduction.toFixed(2)}% less per 25 g</strong> and <strong>{pounds(large.deliveredPence - small.deliveredPence)} more upfront</strong>. That result applies to the two recorded offers. For other sizes, <Link href="/guides/protein-powder-pack-size-value" prefetch={false} className={underline}>check the exact pack and delivered unit cost</Link>.</p>
      </section>

      <section aria-labelledby="delivery">
        <h2 id="delivery" className={heading}>What delivery changed</h2>
        <p className="mt-4">{snapshot.paidDelivery} of {snapshot.count} packs had a delivery charge. The median unit cost was {formatCurrency(snapshot.itemOnlyMedian)} before delivery and {formatCurrency(snapshot.median)} with delivery. The Myprotein pack moved from {formatCurrency(cheapestPack.itemPence * 25 / (100 * cheapestPack.servings * cheapestPack.protein))} to {formatCurrency(cheapestPack.per25)} per 25 g. Adding delivery did not reverse the order of any pair of differently priced packs in this sample. Addresses, baskets and membership can change checkout terms.</p>
        <p className="mt-4"><a href={downloads + "/charts.html"} className="font-semibold underline">See the pack-price and protein-cost charts</a>.</p>
      </section>

      <section id="methodology" aria-labelledby="study-method">
        <h2 id="study-method" className={heading}>How we selected and calculated the figures</h2>
        <p className="mt-4">The fixed snapshot was assembled at <time dateTime="2026-12-11T17:03:15.475915Z">17:03:15 UTC on 11 December 2026</time>. Included offers were checked from <time dateTime={snapshot.first}>21:13:35 UTC on 10 December</time> to <time dateTime={snapshot.last}>01:38:01 UTC on 11 December</time>. The checks occurred at different times.</p>
        <p className="mt-4">We required an active exact flavour and pack, an in-stock direct offer checked within 24 hours of the snapshot, a positive price, known delivery and traceable exact-variant nutrition. Of {snapshot.screened} variants, {snapshot.excluded.MISSING_DECLARED_SERVINGS} lacked a declared serving count, {snapshot.excluded.FRESH_MARKETPLACE_ONLY} had fresh marketplace offers only and {snapshot.excluded.DIRECT_CHECK_OLDER_THAN_24H} had older direct checks. A recorded zero delivery charge counts as free delivery. Missing delivery does not qualify.</p>
        <p className="mt-4">We retained the lowest eligible delivered offer per exact variant within each retailer group, then the lowest eligible group offer for that variant. For this analysis, GYM HIGH and Whey Okay count as one analytical group when present. None of the included variants had comparable fresh offers across two groups.</p>
        <p className="mt-4"><strong>Cost per 25 g = delivered pack price × 25 ÷ (declared servings × declared grams of protein per serving).</strong> We use recorded pence and keep full precision until display. We use exact manufacturer protein declarations. Six serving counts come from reviewed, explicit retailer statements bound to the exact pack, with manufacturer evidence for the pack or serving basis. The calculation neither estimates servings from pack weight nor uses a product-level nutrition fallback.</p>
      </section>

      <section aria-labelledby="sample-limits">
        <h2 id="sample-limits" className={heading}>How the sample affects the result</h2>
        <p className="mt-4">{snapshot.count} exact variants cover {snapshot.families} product families, {snapshot.brands} identified brands, {snapshot.types} protein types, {snapshot.sizes} pack sizes and {snapshot.retailerGroups} analytical retailer groups. The middle unit cost was <strong>{formatCurrency(snapshot.median)}</strong>, with a range of {formatCurrency(snapshot.min)} to {formatCurrency(snapshot.max)}.</p>
        <p className="mt-4">The median of the {snapshot.families} individual family medians was <strong>{formatCurrency(snapshot.familyMedian)}</strong>, giving each family equal weight. Choosing one observation per family by lowest catalogue variant ID, without looking at price, gave {formatCurrency(snapshot.representativeMedian)}. Leaving out the six retailer-declared serving counts gave {formatCurrency(snapshot.manufacturerMedian)} across {snapshot.manufacturerCount} variants with manufacturer-declared servings.</p>
        <p className="mt-4">This selected catalogue sample cannot establish a UK market median, price differences between competing retailers for the same variant, or the number of independent formulations. Cost per 25 g is a comparison unit. Label declarations are not laboratory measurements. These observations do not assess nutritional quality, bioavailability, safety or effectiveness.</p>
      </section>

      <section id="data" aria-labelledby="study-data">
        <h2 id="study-data" className={heading}>Supporting data and citation</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li><a href={downloads + "/eligible-variants.csv"} download className={underline}>All 24 exact-variant observations (CSV)</a></li>
          <li><a href={downloads + "/dataset-guide.md"} className={underline}>Data dictionary and reproduction instructions</a></li>
          <li><a href={downloads + "/statistics.json"} className={underline}>Statistics and sensitivity results (JSON)</a></li>
          <li><a href={downloads + "/charts.html"} className={underline}>Static price and unit-cost charts</a></li>
        </ul>
        <p className="mt-4">Suggested citation: SupplementScout, <cite>{title}</cite>, snapshot 11 December 2026, 17:03:15 UTC. Reference the original check window and link to the specific table or dataset when citing a price.</p>
        <p className="mt-4">SupplementScout may earn a commission from qualifying purchases. Commission rates were not used to select or order these observations. Read our <Link href="/affiliate-disclosure" prefetch={false} className={underline}>affiliate disclosure</Link> and <Link href="/how-we-compare" prefetch={false} className={underline}>price comparison method</Link>.</p>
      </section>
    </BuyingGuide>
  );
}
