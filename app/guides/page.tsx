import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide } from "../components/BuyingGuide";
import { guideStructuredData } from "../lib/buyingGuides";
import { getLifecycleRobots, type RouteSearchParams } from "../lib/indexabilityLifecycle";

const path = "/guides";
const title = "UK Supplement Buying Guides";
const description = "Make sense of supplement pack prices, protein value, delivery and exact product choices. Browse SupplementScout's UK buying guides and original price research.";
export const dynamic = "force-dynamic";
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  return { title, description, alternates: { canonical: path }, robots: getLifecycleRobots(path, await (searchParams || Promise.resolve({}))),
    openGraph: { title, description, url: path, type: "website" }, twitter: { card: "summary", title, description } };
}

const groups = [
  { title: "Protein value and budgeting", links: [
    ["protein-flavour-price-differences", "Do different protein flavours cost more?", "Matched flavour prices and a separate retailer-coverage example."],
    ["protein-powder-monthly-cost-uk", "Plan a monthly protein powder budget", "Separate what you consume from the cash needed for a whole pack."],
    ["clear-whey-vs-regular-whey-value", "Clear whey versus regular whey value", "A dated exact-pack example: lower upfront price, higher protein unit cost."],
    ["cost-per-25g-protein", "Cost per 25 g of actual protein", "Use verified protein quantities rather than powder weight."],
    ["protein-powder-pack-size-value", "Is a bigger protein pack better value?", "Compare matched packs and the extra upfront spend."],
    ["protein-powder-under-30", "Protein powder under £30 delivered", "Build a shortlist within a fixed cash budget."],
  ] },
  { title: "Choose a protein formula", links: [
    ["whey-isolate-vs-concentrate", "Whey isolate versus concentrate", "Separate ingredient type from finished-product value."],
    ["mass-gainer-vs-whey-protein", "Mass gainer versus whey protein", "Understand the purchase before comparing the price."],
    ["mass-gainer-under-40", "Mass gainer under £40 delivered", "Compare selected exact packs within a delivered budget."],
    ["per4m-whey-vs-applied-nutrition-critical-whey", "PER4M Whey versus Applied Nutrition Critical Whey", "Follow the exact Salted Caramel packs and their evidence limits."],
  ] },
  { title: "Creatine and pre-workout buying decisions", links: [
    ["creatine-gummies-vs-powder-cost", "Creatine gummies versus powder: UK cost comparison", "Four exact packs compared by delivered price and declared monohydrate cost."],
    ["creatine-pack-size-value", "Creatine pack-size value", "Compare powder cost across matched sizes, without inferring a dose cost."],
    ["caffeine-free-pre-workout", "Finding a pre-workout without caffeine", "Confirmed caffeine absence is different from missing information."],
    ["pre-workout-under-30", "Pre-workout under £30 delivered", "Keep shipping inside your purchase budget."],
    ["abe-vs-abe-pump", "ABE versus ABE Pump", "Compare reviewed caffeine facts and the exact packs."],
  ] },
  { title: "Delivery and original price research", links: [
    ["protein-bars-single-vs-box-price-study", "Single protein bars versus a box of 12", "A dated PER4M case study comparing delivered prices and cost per bar."],
    ["magnesium-supplement-price-study", "Magnesium supplement prices in two UK shopping examples", "See how recorded delivery and pack size affected four observed prices."],
    ["protein-powder-price-vs-value-study", "Protein powder price versus value in 24 UK shopping observations", "A dated comparison of delivered pack prices and cost per 25 g of declared protein."],
    ["uk-pre-workout-price-per-serving-study", "UK pre-workout price per serving study", "Delivered prices and declared serving costs for 75 exact variants, with an 11 December 2026 snapshot."],
    ["supplement-prices-including-delivery", "Why delivery changes supplement price comparisons", "Check the total purchase rather than the headline item price."],
    ["uk-creatine-monohydrate-powder-price-study", "UK Creatine Monohydrate Powder Price Study", "Compare 13 exact powder packs by delivered cost and declared monohydrate. Snapshot 11 December 2026."],
    ["uk-supplement-price-check-2026-12", "UK price study: 44 exact variants, £4.89 median delivered gap", "Read the 5 December 2026 grouped analysis, method and historical data."],
  ] },
];

export default function GuidesIndex() {
  return <BuyingGuide title={title} breadcrumb="Buying guides" prefetch={false} structuredData={guideStructuredData(path, title, description)}>
    <p className="text-lg leading-8">A low pack price and good unit value answer different buying questions. These guides explain the numbers, the exact product choices and the gaps in the evidence, so you can build a shortlist before opening a retailer offer.</p>
    <p>Some guides show current qualifying offers; dated research and worked examples retain their stated snapshot. Read each page&apos;s price-check date and limitations. Missing nutrition or delivery is never treated as zero.</p>
    {groups.map(group => <section key={group.title} aria-labelledby={group.links[0][0]}><h2 id={group.links[0][0]} className="text-2xl font-bold">{group.title}</h2><ul className="mt-5 grid gap-4 sm:grid-cols-2">{group.links.map(([slug, name, detail]) => <li key={slug} className="rounded-2xl border border-[var(--ss-border)] bg-white p-5"><Link href={`/guides/${slug}`} prefetch={false} className="font-semibold underline underline-offset-4">{name}</Link><p className="mt-3 text-sm leading-6 text-zinc-700">{detail}</p></li>)}</ul></section>)}
    <section aria-labelledby="guides-shopping"><h2 id="guides-shopping" className="text-2xl font-bold">Ready to compare exact products?</h2><p className="mt-4">Browse <Link href="/whey-protein" prefetch={false} className="underline">whey protein</Link>, <Link href="/creatine" prefetch={false} className="underline">creatine</Link>, <Link href="/pre-workout" prefetch={false} className="underline">pre-workout</Link> or <Link href="/mass-gainer" prefetch={false} className="underline">mass gainer</Link>. Product pages carry the current tracked offers; a historical guide price is not a checkout guarantee.</p><p className="mt-4">SupplementScout may earn commission from qualifying purchases. Read our <Link href="/affiliate-disclosure" prefetch={false} className="underline">affiliate disclosure</Link> and <Link href="/how-we-compare" prefetch={false} className="underline">comparison method</Link>.</p></section>
  </BuyingGuide>;
}
