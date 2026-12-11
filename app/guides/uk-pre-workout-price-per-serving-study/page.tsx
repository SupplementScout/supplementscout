import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "./snapshot.json";

const path = "/guides/uk-pre-workout-price-per-serving-study";
const downloads = "/research/uk-pre-workout-price-per-serving-study";
const title = "What does pre-workout cost per serving? A UK study of 75 exact variants";
const seoTitle = "UK pre-workout price per serving study of 75 variants";
const description = "A UK shopping study of 75 exact pre-workout variants finds a median of £0.89 per declared serving, including recorded delivery. See the method, data and charts.";
const site = "https://www.supplementscout.co.uk";
const url = site + path;
const published = "2026-12-11";
const stats = snapshot.statistics;
const pounds = (pence: number) => formatCurrency(pence / 100);
const heading = "text-2xl font-bold text-zinc-950";
const underline = "underline underline-offset-4";
const utc = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", day: "numeric", month: "long", year: "numeric",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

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

const pageSchema = guideStructuredData(path, title, description);
const publisher = { "@type": "Organization", name: "SupplementScout", url: site };
const structuredData = {
  ...pageSchema,
  "@graph": [
    ...pageSchema["@graph"],
    {
      "@type": "Article", "@id": url + "#article", mainEntityOfPage: { "@id": url },
      headline: title, description, author: publisher, publisher, datePublished: published,
    },
    {
      "@type": "Dataset", "@id": url + "#dataset", url: url + "#data", name: "UK pre-workout price-per-serving observations",
      description: "Historical item prices, delivery charges and declared serving counts for exact pre-workout variants.",
      creator: publisher, temporalCoverage: stats.firstCheckAt + "/" + stats.lastCheckAt,
      distribution: [
        { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: site + downloads + "/eligible-variants.csv" },
        { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: site + downloads + "/eligible-offers.csv" },
        { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: site + downloads + "/dataset.json" },
      ],
    },
  ],
};

export default function PreWorkoutPriceStudy() {
  return (
    <BuyingGuide title={title} breadcrumb="Pre-workout price study" prefetch={false} structuredData={structuredData}>
      <p className="text-lg leading-8">
        In our UK shopping snapshot, pre-workout cost <strong>{formatCurrency(stats.perServingGbp[0])}–{formatCurrency(stats.perServingGbp[1])} per declared serving</strong> including recorded delivery.
        The median across {stats.variants} exact flavours and packs was <strong>{formatCurrency(stats.medianPerServingGbp)}</strong>.
        The cheapest delivered pack in this sample also had the lowest cost per serving.
      </p>
      <p>Published <time dateTime={published}>11 December 2026</time>. The prices below are historical. Check the exact pack and delivery charge at checkout.</p>

      <section aria-labelledby="example-heading">
        <h2 id="example-heading" className={heading}>What the pack price buys in declared servings</h2>
        <p className="mt-4">
          Delivered pack prices ranged from {pounds(stats.deliveredPricePence[0])} to {pounds(stats.deliveredPricePence[1])}, with a median of {pounds(stats.deliveredMedianPence)}.
          Warrior Rage Blazin Berry was among the cheapest on both measures. PEScience Sour Peach Candy had the highest price per serving, while its pack cost less than the most expensive pack in the sample.
        </p>
        <div role="region" aria-labelledby="example-caption" tabIndex={0} className="mt-4 max-w-full overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white focus-visible:outline-2 focus-visible:outline-offset-4">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm leading-6">
            <caption id="example-caption" className="p-4 text-left font-semibold text-zinc-950">Four exact packs from the snapshot</caption>
            <thead className="border-y border-[var(--ss-border)]">
              <tr>{["Exact flavour and pack", "Declared servings", "Item + delivery = total", "Cost per serving"].map(label => <th key={label} scope="col" className="p-3">{label}</th>)}</tr>
            </thead>
            <tbody>
              {snapshot.examples.map(row => <tr key={row.variantId} className="border-b border-[var(--ss-border)] last:border-b-0">
                <th scope="row" className="p-3 font-medium"><Link href={row.href} prefetch={false} className={underline}>{row.product} · {row.flavour}</Link><span className="block font-normal">{row.packGrams} g</span></th>
                <td className="p-3 tabular-nums">{row.servings} × {row.servingGrams} g</td>
                <td className="p-3 tabular-nums">{pounds(row.itemPence)} + {pounds(row.deliveryPence)} = <strong>{pounds(row.deliveredPence)}</strong></td>
                <td className="p-3 font-semibold tabular-nums">{formatCurrency(row.costPerServing)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <p className="mt-4">
          For current prices, use the <Link href="/pre-workout" prefetch={false} className={underline}>pre-workout comparison</Link> or see <Link href="/guides/pre-workout-under-30" prefetch={false} className={underline}>selected options under £30 delivered</Link>.
        </p>
      </section>
      <section aria-labelledby="delivery-heading">
        <h2 id="delivery-heading" className={heading}>Delivery changed the cheapest seller in four cases</h2>
        <p className="mt-4">
          Across {stats.sameVariantGroups} exact variants listed by at least two retailer groups, the median gap between the lowest and highest eligible delivered totals was <strong>{pounds(stats.sameVariantMedianGapPence)}</strong>. The gaps ranged from {pounds(stats.sameVariantGapRangePence[0])} to {pounds(stats.sameVariantGapRangePence[1])}. These are observed gaps. Stock, your address and checkout terms can change what you pay.
        </p>
        <p className="mt-4">
          Taking the lowest eligible item price for each variant before adding delivery gives a median of {formatCurrency(stats.itemOnlyMedianGbp)} per serving. Including delivery changed the winning seller in {stats.cheapestSellerChanged} of {stats.variants} cases. A seller counted as changed when its winning delivered offer had a higher item price than the cheapest item-price offer.
        </p>
      </section>
      <section aria-labelledby="family-heading">
        <h2 id="family-heading" className={heading}>How repeated flavours affect the result</h2>
        <p className="mt-4">
          Giving each of the {stats.families} families equal weight raised the median to <strong>{formatCurrency(stats.familyBalancedMedianGbp)}</strong>. We took the median cost within each family, then the median of those family figures. Two of {stats.flavourGroups} product-and-pack groups with multiple flavours had different costs per serving. The widest flavour gap in those groups was {formatCurrency(stats.maxFlavourSpreadGbp)} per serving.
        </p>
      </section>
      <section id="methodology" aria-labelledby="method-heading">
        <h2 id="method-heading" className={heading}>Methodology</h2>
        <p className="mt-4">
          The snapshot was fixed at <time dateTime={stats.snapshotAt}>{utc.format(new Date(stats.snapshotAt))} UTC</time>. Included offer checks ran from <time dateTime={stats.firstCheckAt}>{utc.format(new Date(stats.firstCheckAt))} UTC</time> to <time dateTime={stats.lastCheckAt}>{utc.format(new Date(stats.lastCheckAt))} UTC</time>. The checks took place at different times.
        </p>
        <ol className="mt-4 list-decimal space-y-3 pl-6">
          <li>Include a current, in-stock, exact flavour and pack with a positive item price and a recorded single-pack delivery charge. The offer must have been checked within 24 hours of the snapshot. Exclude marketplace, stale, unavailable, ambiguous and unknown-delivery offers.</li>
          <li>Require an approved serving declaration applied to that exact variant and a compatible serving-weight declaration. Product-level serving counts do not qualify for this study.</li>
          <li>Count GYM HIGH and Whey Okay as one analytical retailer group where applicable. Retain the lowest eligible delivered offer per variant and group. Compare groups only within the same exact variant.</li>
          <li>Add item price and recorded delivery, then divide by the declared serving count. Retain full precision until display. The sample contains {stats.directOffers} offers, {stats.retailerGroups} analytical groups, {stats.brands} brands and {stats.packSizes} physical pack sizes.</li>
        </ol>
        <p className="mt-4">
          This is a convenience sample of tracked offers, with repeated flavours and pack sizes. A declared serving describes the label’s portion. Formulations, ingredient amounts and serving weights can differ. The study does not assess effectiveness, safety, quality or nutritional equivalence. It is not a UK-wide price estimate.
        </p>
        <p className="mt-4">
          Recorded single-pack shipping can differ from live checkout because of address, basket size, vouchers and stock. Read <Link href="/how-we-compare" prefetch={false} className={underline}>how we compare and disclose affiliate relationships</Link>. For evidence about caffeine, see our separate <Link href="/guides/caffeine-free-pre-workout" prefetch={false} className={underline}>caffeine-free pre-workout guide</Link>.
        </p>
      </section>
      <section id="data" aria-labelledby="data-heading">
        <h2 id="data-heading" className={heading}>Data, charts and citation</h2>
        <ul className="mt-4 list-disc space-y-2 pl-6">
          {[
            ["eligible-variants.csv", "Exact variants and winning offers (CSV)"],
            ["eligible-offers.csv", "All eligible direct observations (CSV)"],
            ["dataset.json", "Full dataset (JSON)"],
            ["statistics.json", "Statistics and sensitivity analysis (JSON)"],
            ["charts.html", "Family median chart and accessible table"],
            ["reproduce.mjs", "Reproduction script"],
            ["dataset-guide.md", "Data and citation guide"],
          ].map(([file, label]) => <li key={file}><a href={downloads + "/" + file} className={underline}>{label}</a></li>)}
        </ul>
        <p className="mt-4">When citing a figure, name SupplementScout, the snapshot date and the exact variant or statistic. Link to the methodology and use the recorded offers rather than treating them as current prices.</p>
      </section>
    </BuyingGuide>
  );
}
