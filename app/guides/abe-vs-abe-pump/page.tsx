import type { Metadata } from "next";
import Link from "next/link";
import { BuyingGuide, GuidePriceBreakdown } from "../../components/BuyingGuide";
import ReviewedPreWorkoutFacts from "../../components/ReviewedPreWorkoutFacts";
import { ABE_COMPARISON_PATH, ABE_COMPARISON_TARGETS, abeComparisonExamples, type AbeComparisonResult } from "../../lib/abeComparisonGuide";
import { getAbeComparisonData } from "../../lib/abeComparisonGuideData";
import { guideStructuredData } from "../../lib/buyingGuides";
import { comparisonHref } from "../../lib/comparisonSelector";
import { assertLifecycleDataAvailable, getLifecycleRobots, type RouteSearchParams } from "../../lib/indexabilityLifecycle";
import { createLifecycleDataLoader } from "../../lib/lifecycleDataCache";

const title = "ABE vs ABE Pump: Caffeine, Ingredients and UK Delivered Prices";
const heading = "ABE vs ABE Pump: which should I buy?";
const description = "Compare ABE Baddy Berry 315 g with ABE Pump Tigers Blood 500 g: reviewed caffeine and ingredient facts, each serving basis and current UK delivered prices.";
const getCachedExamples = createLifecycleDataLoader(ABE_COMPARISON_PATH, "abe-comparison-examples-v2", getAbeComparisonData);
export const dynamic = "force-dynamic";
export const revalidate = 3600;
type Props = { searchParams?: Promise<RouteSearchParams> };
export async function generateMetadata({ searchParams }: Props = {}): Promise<Metadata> {
  const params = await (searchParams || Promise.resolve({}));
  return { title, description, alternates: { canonical: ABE_COMPARISON_PATH }, robots: getLifecycleRobots(ABE_COMPARISON_PATH, params),
    openGraph: { title, description, url: ABE_COMPARISON_PATH, type: "website" }, twitter: { card: "summary", title, description } };
}

export function AbeComparisonGuideContent({ result, now }: { result: AbeComparisonResult; now?: Date }) {
  const examples = abeComparisonExamples(result, now);
  const [abe, pump] = examples;
  const caffeineDifference = abe?.caffeine?.informationState === "present_with_amount" && pump?.caffeine?.informationState === "confirmed_absent";
  return <BuyingGuide title={heading} breadcrumb="ABE vs ABE Pump" structuredData={guideStructuredData(ABE_COMPARISON_PATH, heading, description)}>
    <p className="text-lg leading-8 text-zinc-800"><strong>{caffeineDifference
      ? "The main buying difference for these exact packs is caffeine: ABE has a disclosed amount per serving, while ABE Pump has confirmed caffeine absence."
      : "Check the caffeine facts for each exact pack before choosing between ABE and ABE Pump; the complete verified caffeine comparison is currently unavailable."}</strong> Neither is universally better. Compare the serving basis and delivered purchase cost alongside that caffeine preference.</p>
    <section aria-labelledby="abe-exact-packs">
      <h2 id="abe-exact-packs" className="text-2xl font-bold text-zinc-950">Compare the exact packs and their own servings</h2>
      <p className="mt-4">This comparison follows ABE Baddy Berry 315 g and ABE Pump Tigers Blood 500 g, one pack each. It does not apply the 315 g formula or serving size to a newer 375 g ABE pack, or substitute another flavour. The ingredient amounts below belong to different serving sizes; they are not equivalent doses or evidence of a performance winner.</p>
      {result.rows.length === 0 ? <p className="mt-4">Current examples are unavailable. No older price or other variant replaces them.</p> : null}
      <ul className="mt-5 grid gap-5 md:grid-cols-2">{ABE_COMPARISON_TARGETS.map((target, index) => {
        const example = examples[index];
        const facts = example?.facts ? { ...example.facts, facts: example.facts.facts
          .filter(fact => fact.sourceKinds.length > 0 && (fact.key !== "caffeine" || fact === example.caffeine) &&
            (fact.amountPerServingMg === null || (fact.servingSizeValue !== null && fact.servingSizeValue > 0 && fact.servingSizeUnit !== null)))
          // Keep each ingredient's own numeric basis, without free-text pack counts.
          .map(fact => ({ ...fact, servingBasisText: fact.amountPerServingMg !== null
            ? `${fact.servingSizeValue!.toLocaleString("en-GB")} ${fact.servingSizeUnit} serving` : null })) } : null;
        return <li key={target.variantId} className="min-w-0 rounded-2xl border border-[var(--ss-border)] bg-white p-5">
          <h3 className="text-xl font-bold text-zinc-950">{target.label}</h3>
          <p className="mt-2 font-semibold">{target.flavour} · one {target.grams} g pack</p>
          {facts?.facts.length ? <ReviewedPreWorkoutFacts variantName={`${target.flavour} / ${target.grams} g`} facts={facts} />
            : <p className="mt-4">Verified ingredient facts are currently unavailable for this exact variant.</p>}
          {!example?.caffeine ? <p className="mt-3 text-sm">Caffeine is not verified for this exact variant. Missing information is not zero.</p> : null}
          {example?.offer?.deliveredPrice ? <>
            <p className="mt-4 text-sm">Lowest qualifying delivered offer for this exact variant: {example.offer.retailer.name}.</p>
            <GuidePriceBreakdown offer={example.offer} />
          </> : <p className="mt-4">No current in-stock offer with known delivery passes the checks for this exact pack. No stale price or other variant is substituted.</p>}
          <p className="mt-3 text-sm">A verified serving count and delivered cost per serving are unavailable for this exact variant. We do not calculate servings from pack weight or scoop text.</p>
          <p className="mt-4"><Link href={`/product/${target.slug}?variant=${target.variantId}`} className="font-semibold underline">Check this exact {target.label} variant and retailer offers</Link></p>
        </li>;
      })}</ul>
    </section>
    <section aria-labelledby="abe-buying-decision">
      <h2 id="abe-buying-decision" className="text-2xl font-bold text-zinc-950">How should I choose between ABE and ABE Pump?</h2>
      <p className="mt-4">Start with whether you want caffeine in the product, using each exact variant&apos;s reviewed caffeine status and its own serving basis above. If either status is unverified, this guide cannot complete the caffeine comparison. Confirmed caffeine absence does not establish the absence of every stimulant, medical suitability or suitability for combining supplements. Check the full current label and directions for the pack you buy.</p>
      <p className="mt-4">Then compare the cash needed for each pack using the delivered totals above. A lower purchase price does not establish a lower cost per serving: that comparison needs verified serving counts for both packs. A larger tub does not establish more servings either.</p>
      <p className="mt-4">Use the reviewed beta-alanine, citrulline malate and creatine monohydrate records to understand what is declared for each product&apos;s own serving. Citrulline malate is a compound: its declared mass is not pure citrulline. Creatine monohydrate mass is also the named form, without an inferred conversion. These records do not verify the whole formula or promise more strength, a better pump or greater effectiveness.</p>
    </section>
    <section aria-labelledby="abe-current-offers">
      <h2 id="abe-current-offers" className="text-2xl font-bold text-zinc-950">Continue to current prices and the exact variant</h2>
      <p className="mt-4"><Link href={comparisonHref(ABE_COMPARISON_TARGETS[0].id, ABE_COMPARISON_TARGETS[1].id)} className="font-semibold underline">Open ABE and ABE Pump in the product comparison</Link>. That tool selects a currently available variant for each product and names it on screen; it may select a different flavour or pack from this guide. Use the individual product links above to keep Baddy Berry 315 g or Tigers Blood 500 g, then choose a current retailer offer.</p>
      <p className="mt-4">Only in-stock offers checked within 24 hours with known delivery qualify. The displayed check time belongs to the offer, not a label review. Unknown delivery is not free; your address, basket and promotions can change the retailer&apos;s final checkout total. Confirm stock and the exact label before buying.</p>
      <p className="mt-4">SupplementScout prepared this editorial buying comparison from its exact product records, approved facts and checked retailer offers. Read <Link href="/how-we-compare" className="underline">how we compare</Link>, <Link href="/data-freshness" className="underline">our freshness rules</Link> and <Link href="/affiliate-disclosure" className="underline">our affiliate disclosure</Link>. For a wider shortlist, browse <Link href="/pre-workout" className="underline">Pre Workout</Link> or <Link href="/guides/caffeine-free-pre-workout" className="underline">the caffeine-free guide</Link>, which compares Pump with a different product.</p>
    </section>
  </BuyingGuide>;
}
export default async function AbeComparisonGuide() {
  const result = await getCachedExamples(); assertLifecycleDataAvailable(result, ABE_COMPARISON_PATH);
  return <AbeComparisonGuideContent result={result} />;
}
