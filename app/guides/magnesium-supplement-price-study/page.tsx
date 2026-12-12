import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../../components/BuyingGuide";
import { guideStructuredData } from "../../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { formatCurrency } from "../../lib/pricing";
import snapshot from "./snapshot.json";

const path = "/guides/magnesium-supplement-price-study";
const dataPath = "/research/magnesium-supplement-price-study";
const site = "https://www.supplementscout.co.uk";
const url = site + path;
const published = "2026-12-12";
const title = "Magnesium Supplement Prices in Two UK Shopping Examples";
const description = "Two dated UK examples show how delivery changed the price gap for one BioTechUSA pack and what Solgar’s 60- and 120-tablet packs cost per tablet.";
const [wheyOkay, sixPack] = snapshot.sameVariant;
const [small, large] = snapshot.packSizes;
const delivered = (offer: typeof small) => offer.itemPence + offer.deliveryPence;
const money = (pence: number) => formatCurrency(pence / 100);
const perTablet = (offer: typeof small) => delivered(offer) / offer.packCount;
const tabletGap = 100 * (1 - perTablet(large) / perTablet(small));
const utcDate = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const heading = "text-2xl font-bold text-zinc-950";
const linkStyle = "underline underline-offset-4";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams?: Promise<RouteSearchParams> } = {}): Promise<Metadata> {
  return {
    title, description, alternates: { canonical: path },
    robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title, description, url: path, type: "article", publishedTime: published },
    twitter: { card: "summary", title, description },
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
      "@type": "Dataset", "@id": url + "#dataset", name: "Four UK magnesium shopping observations",
      url: url + "#data", creator: publisher,
      description: "Item prices and recorded UK delivery for two BioTechUSA offers and two Solgar pack sizes.",
      temporalCoverage: wheyOkay.checkedAt + "/" + large.checkedAt,
      distribution: { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: site + dataPath + "/observations.csv" },
    },
  ],
};

export default function MagnesiumPriceStudy() {
  return (
    <BuyingGuide title={title} breadcrumb="Magnesium price study" prefetch={false} structuredData={structuredData}>
      <p className="text-lg leading-8">
        The same BioTechUSA 60-capsule pack cost <strong>{money(delivered(wheyOkay))} and {money(delivered(sixPack))} delivered</strong> in our two retailer checks.
        At Holland &amp; Barrett, the larger Solgar pack cost <strong>{money(delivered(large) - delivered(small))} more upfront and {tabletGap.toFixed(2)}% less per tablet</strong>.
      </p>
      <p>Published <time dateTime={published}>12 December 2026</time>. These offers were checked on 11 and 12 December. For a purchase today, check the <Link href="/magnesium" prefetch={false} className={linkStyle}>current magnesium comparison</Link>.</p>

      <section aria-labelledby="offers-heading">
        <h2 id="offers-heading" className={heading}>What each order cost</h2>
        <div role="region" aria-labelledby="offers-caption" tabIndex={0} className="mt-4 max-w-full overflow-x-auto rounded-2xl border border-[var(--ss-border)] bg-white focus-visible:outline-2 focus-visible:outline-offset-4">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm leading-6">
            <caption id="offers-caption" className="p-4 text-left font-semibold text-zinc-950">Recorded item prices, delivery and totals for one pack per order</caption>
            <thead className="border-y border-[var(--ss-border)]">
              <tr>{["Product and retailer", "Checked (UTC)", "Item", "Delivery", "Delivered total"].map(label => <th scope="col" key={label} className="p-3">{label}</th>)}</tr>
            </thead>
            <tbody>
              {[...snapshot.sameVariant, ...snapshot.packSizes].map(offer => (
                <tr key={offer.variantId + offer.retailer} className="border-b border-[var(--ss-border)] last:border-0">
                  <th scope="row" className="p-3">
                    <Link href={offer.productPath} prefetch={false} className={linkStyle}>
                      {offer.unit === "capsule" ? "BioTechUSA Chelate" : "Solgar Citrate"} {offer.packCount} {offer.unit}s
                    </Link>
                    <span className="block font-normal">{offer.retailer}</span>
                  </th>
                  <td className="p-3"><time dateTime={offer.checkedAt}>{utcDate.format(new Date(offer.checkedAt))}</time></td>
                  <td className="p-3">{money(offer.itemPence)}</td>
                  <td className="p-3">{money(offer.deliveryPence)}</td>
                  <td className="p-3">{money(delivered(offer))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4">
          The BioTechUSA item prices differed by {money(sixPack.itemPence - wheyOkay.itemPence)}.
          Recorded delivery added {money(sixPack.deliveryPence - wheyOkay.deliveryPence)} to the gap, taking it to {money(delivered(sixPack) - delivered(wheyOkay))}.
          For Solgar, the delivered price worked out at {perTablet(small).toFixed(1)}p per tablet for 60 and {perTablet(large).toFixed(1)}p per tablet for 120.
          The <Link href={dataPath + "/charts.html"} prefetch={false} className={linkStyle}>chart of item and delivery costs</Link> shows all four orders on the same scale.
        </p>
      </section>

      <section id="methodology" aria-labelledby="method-heading">
        <h2 id="method-heading" className={heading}>Method and limits</h2>
        <p className="mt-4">
          At the <time dateTime={snapshot.snapshotAt}>{utcDate.format(new Date(snapshot.snapshotAt))} UTC</time> snapshot, each selected offer was in stock, directly matched to the exact variant, checked within 24 hours and had a recorded delivery charge.
          Both BioTechUSA offers matched the same 60-capsule pack. The <a href={small.identityUrl} className={linkStyle}>Solgar product listing</a> identifies two pack sizes in the same Citrate line.
        </p>
        <p className="mt-4">
          We added one recorded delivery charge to each item price. For Solgar, we divided that total by the number of physical tablets, then calculated one minus the larger pack cost per tablet divided by the smaller pack cost per tablet using unrounded values.
          This calculation covers physical tablets only, with no comparison of servings or elemental magnesium.
        </p>
        <p className="mt-4">
          GYM HIGH and Whey Okay counted as one analytical group. BioTechUSA was the only exact variant in the snapshot with eligible offers from two retailer groups.
          The Solgar example covers one retailer and one pair of pack sizes. The BioTechUSA checks occurred at different times. These four observations support no market-wide price or saving estimate.
          Check today&apos;s stock, price and delivery for your basket and postcode.
        </p>
      </section>

      <section id="data" aria-labelledby="data-heading">
        <h2 id="data-heading" className={heading}>Data and citation</h2>
        <p className="mt-4">
          <Link href={dataPath + "/observations.csv"} prefetch={false} className={linkStyle}>Download the four offer observations (CSV)</Link> with exact product links, pack counts, item prices, delivery and UTC checks.
          When citing the examples, name SupplementScout, link to this page, and specify the 11–12 December 2026 observations and whether the comparison is per order or per tablet.
        </p>
      </section>

      <section aria-labelledby="shopping-heading">
        <h2 id="shopping-heading" className={heading}>Compare current offers</h2>
        <p className="mt-4">
          The product links in the table open the exact variants. Our <Link href="/guides/supplement-prices-including-delivery" prefetch={false} className={linkStyle}>delivery-price guide</Link> explains what to check at checkout.
          SupplementScout may earn commission from qualifying purchases. Read the <Link href="/affiliate-disclosure" prefetch={false} className={linkStyle}>affiliate disclosure</Link>.
        </p>
      </section>
    </BuyingGuide>
  );
}
