import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "./snapshot.json";

const path = "/guides/protein-bars-single-vs-box-price-study";
const dataPath = "/research/protein-bars-single-vs-box-price-study";
const site = "https://www.supplementscout.co.uk";
const url = site + path;
const published = "2026-12-12";
const title = "Single Protein Bars vs a Box of 12: A PER4M Shopping Case Study";
const seoTitle = "Single Protein Bars vs a Box of 12 | UK PER4M Case Study";
const description = "Compare six matched PER4M flavours in a dated UK shopping snapshot. See the delivered single and box prices, cost per bar, recorded delivery and data.";

const example = snapshot.rows[0];
const singlePence = example.single.itemPence + example.single.deliveryPence;
const boxPence = example.box.itemPence + example.box.deliveryPence;
const boxPerBarPence = boxPence / example.boxCount;
const deliveredGap = 1 - boxPerBarPence / singlePence;
const itemGap = 1 - example.box.itemPence / (example.boxCount * example.single.itemPence);
const money = (pence: number) => formatCurrency(pence / 100);
const percent = (ratio: number) => new Intl.NumberFormat("en-GB", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ratio);
const utc = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const linkStyle = "underline underline-offset-4";
const heading = "text-2xl font-bold text-zinc-950";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams?: Promise<RouteSearchParams> } = {}): Promise<Metadata> {
  return {
    title: seoTitle, description, alternates: { canonical: path },
    robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title: seoTitle, description, url: path, type: "article", publishedTime: published },
    twitter: { card: "summary", title: seoTitle, description },
  };
}

const guide = guideStructuredData(path, title, description);
const publisher = { "@type": "Organization", name: "SupplementScout", url: site };
const structuredData = {
  ...guide,
  "@graph": [
    ...guide["@graph"],
    {
      "@type": "Article", "@id": url + "#article", mainEntityOfPage: { "@id": url },
      headline: title, description, author: publisher, publisher, datePublished: published,
    },
    {
      "@type": "Dataset", "@id": url + "#dataset", name: "PER4M single and 12-bar box price observations",
      url: url + "#data", creator: publisher,
      description: "Item prices and recorded UK delivery for six matched PER4M single bars and homogeneous boxes.",
      temporalCoverage: new Date(example.single.checkedAt).toISOString() + "/" + new Date(example.box.checkedAt).toISOString(),
      distribution: { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: site + dataPath + "/matched-pairs.csv" },
    },
  ],
};

export default function ProteinBarPriceStudy() {
  return (
    <BuyingGuide title={title} breadcrumb="Protein bars single vs box study" prefetch={false} structuredData={structuredData}>
      <p className="text-lg leading-8">
        In our UK shopping snapshot, one PER4M bar cost <strong>{money(singlePence)} delivered</strong>.
        The box of {example.boxCount} cost <strong>{money(boxPence)} delivered, or {money(boxPerBarPence)} per bar</strong>.
        The box cost {money(boxPence - singlePence)} more upfront. All six matched flavours had those same prices.
      </p>
      <p>Published <time dateTime={published}>12 December 2026</time>. These were two purchases from different retailers. Prices and delivery can change.</p>

      <section aria-labelledby="purchase-cost">
        <h2 id="purchase-cost" className={heading}>What each order cost</h2>
        <div role="region" aria-labelledby="cost-caption" tabIndex={0} className="mt-4 max-w-full overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white focus-visible:outline-2 focus-visible:outline-offset-4">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm leading-6">
            <caption id="cost-caption" className="p-4 text-left font-semibold text-zinc-950">Caramel Biscuit, {example.barWeightG} g per bar</caption>
            <thead className="border-y border-[var(--ss-border)]">
              <tr>{["Purchase", "Item", "Delivery", "Delivered total", "Delivered per bar"].map(label => <th key={label} scope="col" className="p-3">{label}</th>)}</tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--ss-border)]">
                <th scope="row" className="p-3">
                  <Link href={example.single.path} prefetch={false} className={linkStyle}>Single bar</Link>
                  <span className="block font-normal">{example.single.retailer}</span>
                </th>
                <td className="p-3">{money(example.single.itemPence)}</td><td className="p-3">{money(example.single.deliveryPence)}</td>
                <td className="p-3">{money(singlePence)}</td><td className="p-3">{money(singlePence)}</td>
              </tr>
              <tr>
                <th scope="row" className="p-3">
                  <Link href={example.box.path} prefetch={false} className={linkStyle}>Box of {example.boxCount}</Link>
                  <span className="block font-normal">{example.box.retailer}</span>
                </th>
                <td className="p-3">{money(example.box.itemPence)}</td><td className="p-3">{money(example.box.deliveryPence)}</td>
                <td className="p-3">{money(boxPence)}</td><td className="p-3">{money(boxPerBarPence)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-4">
          The observed box cost <strong>{percent(itemGap)} less per bar using item prices</strong> and <strong>{percent(deliveredGap)} less per bar with recorded delivery</strong>.
          On the box order, one delivery charge was spread across {example.boxCount} bars. See the <Link href={dataPath + "/charts.html"} prefetch={false} className={linkStyle}>chart of item and delivery costs per bar</Link>.
        </p>
      </section>

      <section id="methodology" aria-labelledby="method-heading">
        <h2 id="method-heading" className={heading}>Method and limits</h2>
        <p className="mt-4">
          We matched the same flavour, formulation and {example.barWeightG} g individual bar across a single and a box of {example.boxCount} identical bars.
          PER4M lists both pack choices against each flavour. The six matched flavours below repeat one observed price comparison within one product family.
        </p>
        <ul className="mt-4 grid list-disc gap-x-8 pl-5 sm:grid-cols-2">
          {snapshot.rows.map(row => <li key={row.flavour}>
            <a href={row.manufacturerUrl} className={linkStyle}>{row.flavour}</a>
          </li>)}
        </ul>
        <p className="mt-4">
          The single offers were checked <time dateTime={example.single.checkedAt}>{utc.format(new Date(example.single.checkedAt))} UTC</time>.
          The box offers were checked <time dateTime={example.box.checkedAt}>{utc.format(new Date(example.box.checkedAt))} UTC</time>.
          We verified that the twelve in-stock direct offers still qualified at the <time dateTime={snapshot.observedAt}>{utc.format(new Date(snapshot.observedAt))} UTC</time> snapshot.
        </p>
        <p className="mt-4">
          We added recorded delivery to each item price and divided by the number of physical bars in that order. The unit-price difference is one minus the box cost per bar divided by the single cost per bar, using unrounded amounts.
          The comparison combines pack size, retailer prices and delivery. It cannot establish what twelve singles would cost in one basket or isolate the effect of pack size. The sample covers one PER4M family.
        </p>
      </section>

      <section id="data" aria-labelledby="data-heading">
        <h2 id="data-heading" className={heading}>Data and citation</h2>
        <p className="mt-4">
          <Link href={dataPath + "/matched-pairs.csv"} prefetch={false} className={linkStyle}>Download the six matched pairs (CSV)</Link> with item prices, delivery, exact variant IDs, checks and manufacturer links.
          When citing this study, name SupplementScout, the 12 December 2026 snapshot and the one-family sample. Link to this page and specify whether the figure includes delivery.
        </p>
      </section>

      <section aria-labelledby="shopping-heading">
        <h2 id="shopping-heading" className={heading}>Compare current delivered prices</h2>
        <p className="mt-4">
          Check the <Link href="/protein-bars" prefetch={false} className={linkStyle}>current Protein Bars comparison</Link> and the exact single or box above.
          The <Link href="/guides/supplement-prices-including-delivery" prefetch={false} className={linkStyle}>delivery-price guide</Link> explains what to check at checkout.
          SupplementScout may earn commission from qualifying purchases. Read the <Link href="/affiliate-disclosure" prefetch={false} className={linkStyle}>affiliate disclosure</Link>.
        </p>
      </section>
    </BuyingGuide>
  );
}
