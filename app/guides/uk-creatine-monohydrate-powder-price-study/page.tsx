import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "./snapshot.json";

const path = "/guides/uk-creatine-monohydrate-powder-price-study";
const title = "UK Creatine Monohydrate Powder Price Study";
const description = "11 December 2026 UK prices for 13 exact creatine powder packs. Median £0.35 per 5 g of declared monohydrate, including delivery. Download the dated data.";
const downloads = "/research/uk-creatine-monohydrate-powder-price-study";
const site = "https://www.supplementscout.co.uk";
const snapshotTime = "11 December 2026, 12:48:22 UTC";

export const dynamic = "force-dynamic";

export async function generateMetadata(
  { searchParams }: { searchParams?: Promise<RouteSearchParams> } = {},
): Promise<Metadata> {
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title, description, url: path, type: "article" },
    twitter: { card: "summary", title, description },
  };
}

const datasets = [
  ["eligible-variants.csv", "17 selected packs and unit costs (CSV)"],
  ["eligible-offers.csv", "21 retained direct-storefront observations (CSV)"],
  ["all-qualifying-variants.csv", "All 25 qualifying variants, including marketplace-only (CSV)"],
  ["all-qualifying-offers.csv", "All 35 qualifying offers, with channel (CSV)"],
  ["marketplace-sensitivity-variants.csv", "20 packs in the marketplace sensitivity (CSV)"],
  ["marketplace-sensitivity-offers.csv", "27 marketplace-included observations (CSV)"],
] as const;

const guide = guideStructuredData(path, title, description);
const url = site + path;
const structuredData = {
  ...guide,
  "@graph": [
    ...guide["@graph"],
    {
      "@type": "Dataset",
      "@id": url + "#dataset",
      url: url + "#data",
      name: title + " dataset",
      description: "Dated exact-variant label declarations and recorded delivered offers from SupplementScout's selected UK catalogue.",
      creator: { "@type": "Organization", name: "SupplementScout", url: site },
      dateCreated: "2026-12-11",
      temporalCoverage: "2026-12-10T16:54:31.182Z/2026-12-11T01:38:01.013Z",
      distribution: datasets.map(([file, name]) => ({
        "@type": "DataDownload",
        name,
        encodingFormat: "text/csv",
        contentUrl: site + downloads + "/" + file,
      })),
    },
  ],
};

type StudyRow = (typeof snapshot.rows)[number];
const powders = snapshot.rows.filter((row) => row.format === "powder").sort((a, b) => a.per5g - b.per5g);
const extras = snapshot.rows.filter((row) => row.format !== "powder");
const deliveryExamples = [799, 4933, 984].map((id) => powders.find((row) => row.id === id)!);
const gbp = (pence: number) => formatCurrency(pence / 100);

function PackLink({ row }: { row: StudyRow }) {
  return <Link href={row.href} prefetch={false} className="underline underline-offset-4">{row.label}</Link>;
}

function PackTable({ id, caption, rows }: { id: string; caption: string; rows: StudyRow[] }) {
  const headers = ["Exact pack", "Declared servings", "Monohydrate per serving", "Item + delivery = total", "Cost per 5 g"];
  return (
    <div role="region" aria-labelledby={id} tabIndex={0} className="mt-4 max-w-full overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white focus-visible:outline-2 focus-visible:outline-offset-4">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm leading-6">
        <caption id={id} className="p-4 text-left font-semibold text-zinc-950">{caption}</caption>
        <thead>
          <tr className="border-y border-[var(--ss-border)]">
            {headers.map((header) => <th key={header} scope="col" className="p-3">{header}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-[var(--ss-border)] last:border-b-0">
              <th scope="row" className="p-3 font-medium"><PackLink row={row} /></th>
              <td className="p-3 tabular-nums">{row.servings}</td>
              <td className="p-3 tabular-nums">{row.monohydrateMg / 1000} g</td>
              <td className="p-3 tabular-nums">{gbp(row.itemPence)} + {gbp(row.deliveryPence)} = <strong>{gbp(row.deliveredPence)}</strong></td>
              <td className="p-3 font-semibold tabular-nums">{formatCurrency(row.per5g)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CreatinePowderPriceStudy() {
  return (
    <BuyingGuide title={title} breadcrumb="Creatine monohydrate powder price study" prefetch={false} structuredData={structuredData}>
      <section aria-labelledby="summary">
        <p className="text-sm font-semibold text-[var(--ss-accent)]">Original research by SupplementScout · <time dateTime={snapshot.at}>{snapshotTime}</time></p>
        <h2 id="summary" className="mt-4 text-2xl font-bold text-zinc-950">Executive summary</h2>
        <p className="mt-3 text-lg leading-8"><strong>The lowest delivered bill among these 13 powder packs had the highest cost per 5 g of declared monohydrate.</strong> Per4m Original Sherbet, a dry-scoop powder, cost £13.64 delivered and £0.91 per 5 g. OstroVit Natural 500 g cost £18.98 delivered and £0.19 per 5 g.</p>
        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[var(--ss-border)] bg-white p-4"><dt>Selected powder packs</dt><dd className="text-2xl font-bold text-zinc-950">13</dd></div>
          <div className="rounded-2xl border border-[var(--ss-border)] bg-white p-4"><dt>Median per 5 g declared monohydrate</dt><dd className="text-2xl font-bold text-zinc-950">£0.35</dd></div>
          <div className="rounded-2xl border border-[var(--ss-border)] bg-white p-4"><dt>Range per 5 g</dt><dd className="text-2xl font-bold text-zinc-950">£0.19–£0.91</dd></div>
        </dl>
        <p className="mt-4">The study retained 21 observations for 17 selected pack units. Alongside the 13 powders, two gummies and two capsule packs are reported individually. The units cover 15 recipe families, 13 catalogue products and nine brands. Six named storefronts form five analytical retailer groups. The direct pool contained 22 exact variants before pack selection.</p>
        <p className="mt-3">These are dated observations from the SupplementScout catalogue. <Link href="/creatine" prefetch={false} className="underline">Browse current creatine offers</Link> or <a href="#data" className="underline">download the study data</a>.</p>
      </section>

      <section aria-labelledby="findings">
        <h2 id="findings" className="text-2xl font-bold text-zinc-950">Key findings</h2>
        <h3 className="mt-5 text-xl font-bold text-zinc-950">The lowest pack bill and ingredient cost came from different products</h3>
        <p className="mt-2">Across the 13 powders the middle half cost about 28p to 41p per 5 g. Among the 12 mix-in powders the median was 33p and the range was 19p to 60p. Selecting one pack per powder recipe family left 11 units and a median of 37p.</p>
        <figure className="mt-5 min-w-0 rounded-2xl border border-[var(--ss-border)] bg-white p-4 sm:p-5" aria-labelledby="powder-chart">
          <figcaption id="powder-chart" className="font-semibold text-zinc-950">Delivered cost per 5 g of declared monohydrate</figcaption>
          <p className="mt-1 text-sm">13 selected powder packs, 11 December 2026 snapshot. Scale £0 to £1.00. Original Sherbet is the dry-scoop pack, shown in amber.</p>
          <ul className="mt-3 divide-y divide-[var(--ss-border)] text-sm">
            {powders.map((row) => (
              <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4rem]">
                <span>{row.label}</span>
                <span aria-hidden="true" className="col-span-2 row-start-2 h-3 w-full overflow-hidden rounded bg-zinc-100 sm:col-span-1 sm:row-start-auto">
                  <span style={{ width: row.per5g * 100 + "%" }} className={"block h-full " + (row.usage === "dry-scoop" ? "bg-amber-700" : "bg-emerald-700")} />
                </span>
                <strong className="col-start-2 row-start-1 text-right tabular-nums sm:col-start-auto sm:row-start-auto">{formatCurrency(row.per5g)}</strong>
              </li>
            ))}
          </ul>
        </figure>
        <p className="mt-4">Recorded delivery changed which powder pack had the lowest bill in the sample. Two Applied 250 g choices cost £9.99 before £4.99 delivery. Original Sherbet cost £11.15 before £2.49 delivery. In each of the three multi-group variants the lowest item-price group also had the lowest delivered total.</p>
        <figure className="mt-5 min-w-0 rounded-2xl border border-[var(--ss-border)] bg-white p-4 sm:p-5" aria-labelledby="delivery-chart">
          <figcaption id="delivery-chart" className="font-semibold text-zinc-950">Item price and recorded single-pack delivery</figcaption>
          <p className="mt-1 text-sm">Three exact packs, 11 December 2026 snapshot. Scale £0 to £20. Green represents item price and amber represents delivery.</p>
          <ul className="mt-3 divide-y divide-[var(--ss-border)] text-sm">
            {deliveryExamples.map((row) => (
              <li key={row.id} className="py-2">
                <div className="flex flex-wrap justify-between gap-x-3"><span>{row.label}</span><strong className="tabular-nums">{gbp(row.itemPence)} + {gbp(row.deliveryPence)} = {gbp(row.deliveredPence)}</strong></div>
                <span aria-hidden="true" className="mt-1 flex h-3 overflow-hidden rounded bg-zinc-100">
                  <span style={{ width: row.itemPence / 20 + "%" }} className="bg-emerald-700" />
                  <span style={{ width: row.deliveryPence / 20 + "%" }} className="bg-amber-600" />
                </span>
              </li>
            ))}
          </ul>
        </figure>
        <h3 className="mt-6 text-xl font-bold text-zinc-950">Two larger matched packs lowered unit cost and required more cash</h3>
        <p className="mt-2">Applied Nutrition Unflavoured 1 kg cost 24.9% less per 5 g than its 250 g pack using unrounded values. The delivered bills were £45.00 and £14.98. Optimum Nutrition Unflavoured 634 g cost 16.6% less per 5 g than its 317 g pack. The delivered bills were £40.00 and £23.98. Both pairs compare separate retailers at their own check times.</p>
        <h3 className="mt-6 text-xl font-bold text-zinc-950">Three exact variants had two or more retailer groups</h3>
        <p className="mt-2">For Optimum Nutrition Unflavoured 317 g the delivered totals ranged from £23.98 at Discount Supplements to £32.55 at Precision Performance Labs, a gap of <strong>£8.57</strong>. The three retained checks spanned 6 hours 42 minutes. The two price endpoints were about 2 hours 23 minutes apart.</p>
        <p className="mt-2">A six-hour limit across all retained checks left two variants, Applied Unflavoured 250 g and Cherry &amp; Apple 250 g, with gaps of <strong>£5.06 each</strong>. These figures describe observed price differences. Checkout cost depends on the price, availability and delivery terms at purchase.</p>
      </section>

      <section aria-labelledby="monthly">
        <h2 id="monthly" className="text-2xl font-bold text-zinc-950">The real cost of creatine per month</h2>
        <p className="mt-3">In a model of 30 declared servings, allocating the cost of what was used gave a median of <strong>£8.99</strong> and a range of £3.87 to £14.18 across 13 powder packs. Those servings can contain different amounts of monohydrate. Every sampled powder pack held at least 30 servings and its whole-pack bill was £13.64 to £45.00. The lowest modelled cost, £3.87 for OstroVit Natural 500 g, required £18.98 to buy one pack.</p>
        <p className="mt-3">For Applied Blue Raspberry gummies, using 30 declared servings allocates £35.57. Buying two 20-serving packs required £39.44 item-only. Two separate orders at the recorded single-pack delivery would total £47.42. Actual basket delivery can differ.</p>
      </section>

      <section aria-labelledby="powder-table">
        <h2 id="powder-table" className="text-2xl font-bold text-zinc-950">All 13 selected powder packs</h2>
        <p className="mt-3 text-sm">Scroll the tables horizontally on a narrow screen. Original Sherbet uses the label’s single-scoop basis. Some storefront serving descriptions use two scoops for the same pack.</p>
        <PackTable id="powder-prices" caption="Exact powder packs, ordered by cost per 5 g of declared monohydrate" rows={powders} />
      </section>

      <section aria-labelledby="other-formats">
        <h2 id="other-formats" className="text-2xl font-bold text-zinc-950">Individual gummy and capsule observations</h2>
        <PackTable id="other-format-prices" caption="Two gummy packs and two capsule packs" rows={extras} />
        <p className="mt-4">Both capsule observations came from Fit House at the same recorded check. These four prices describe individual packs. The small samples leave typical format premiums unmeasured. Our <Link href="/guides/creatine-gummies-vs-powder-cost" prefetch={false} className="underline">gummies-versus-powder guide</Link> uses a separate dated four-pack snapshot.</p>
      </section>

      <section aria-labelledby="method">
        <h2 id="method" className="text-2xl font-bold text-zinc-950">Methodology and sources</h2>
        <ol className="mt-3 list-decimal space-y-3 pl-6">
          <li>We screened 95 active products and 230 variants. Eligible units had an active exact identity, an approved serving count and a declared monohydrate quantity on the same serving basis. Multi-active products, incompatible compounds, unresolved identities and conflicting declarations were excluded.</li>
          <li>We required an exact mapped, in-stock offer with a positive item price and known one-pack delivery, checked within the preceding 24 hours. Selected direct checks ran from 10 December 16:54:31 UTC to 11 December 01:38:01 UTC. We took a read-only snapshot after the nutrition updates were verified.</li>
          <li>We grouped by recipe family, format and exact pack size/count and chose the lowest eligible canonical variant ID in each unit. GYM HIGH and Whey Okay counted as one analytical retailer group. We kept the lowest eligible delivered price per exact variant in each group, breaking ties by offer ID, then used the lowest grouped price. Ownership of the named storefronts was unverified.</li>
          <li>Declared pack monohydrate equals declared servings multiplied by the labelled amount per serving. The delivered price divided by declared pack grams, multiplied by five, gives the cost per 5 g. The 30-serving model allocates 30 times the delivered price per serving. Whole-pack cash rounds up the pack count and shows separate item and shipping models.</li>
          <li>The eBay UK marketplace label does not identify individual sellers, so these listings appear only in the separate sensitivity. It has 20 units, including 15 powders, and 27 observations. Its powder median is 32p per 5 g. The main results use qualifying direct stores.</li>
        </ol>
        <p className="mt-4">Public manufacturer or label sources and retailer listings are linked beside each exact observation in the data. One listing mapped to Optimum Nutrition 634 g lacked exact pack confirmation and was excluded. The exact Holland &amp; Barrett 634 g offer qualified independently.</p>
        <p className="mt-3"><Link href="/how-we-compare" prefetch={false} className="underline">How we compare prices</Link> · <Link href="/data-freshness" prefetch={false} className="underline">Offer freshness</Link></p>
      </section>

      <section id="data" aria-labelledby="downloads">
        <h2 id="downloads" className="text-2xl font-bold text-zinc-950">Download the dated data and charts</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          {datasets.map(([file, label]) => <li key={file}><a href={downloads + "/" + file} download className="underline">{label}</a></li>)}
          <li><a href={downloads + "/dataset-guide.md"} download className="underline">Method, definitions and reproduction instructions</a></li>
          <li><a href={downloads + "/reproduce.mjs"} download className="underline">Offline verification script</a> · <a href={downloads + "/statistics.json"} download className="underline">Exact statistics (JSON)</a> · <a href={downloads + "/files.sha256"} download className="underline">Download checksums</a></li>
          <li><a href={downloads + "/charts.html"} className="underline">Standalone charts with dates and captions</a> · <a href={downloads + "/charts.html"} download className="underline">Download chart HTML</a></li>
        </ul>
        <p className="mt-4">Suggested credit: SupplementScout, <cite>UK Creatine Monohydrate Powder Price Study</cite>, 11 December 2026 snapshot, 13 selected powder packs.</p>
      </section>

      <section aria-labelledby="limits">
        <h2 id="limits" className="text-2xl font-bold text-zinc-950">Scope, limitations and buying decisions</h2>
        <p className="mt-3">This selective sample describes the available exact evidence and offers in our catalogue. It does not represent the full UK market or all forms of creatine. Quantities are manufacturer and label declarations. Five grams is a price comparison unit. The study makes no claims about dose, effectiveness, quality or safety.</p>
        <p className="mt-3">Checks were non-simultaneous and shipping reflects recorded single-pack charges. Availability, delivery thresholds, location and basket contents can change checkout prices. Confirm the exact pack and delivered total for your address.</p>
        <p className="mt-3">Some retailer links may earn SupplementScout an affiliate commission. Commission rates played no role in selection or calculation. <Link href="/affiliate-disclosure" prefetch={false} className="underline">Affiliate disclosure</Link> · <Link href="/guides/creatine-pack-size-value" prefetch={false} className="underline">Matched pack-size guide</Link> · <Link href="/guides" prefetch={false} className="underline">All buying guides and research</Link></p>
      </section>
    </BuyingGuide>
  );
}
