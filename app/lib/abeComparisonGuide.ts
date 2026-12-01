import { selectGuideExample, type GuideProductsResult } from "./buyingGuides";
import type { AppliedPreWorkoutFacts } from "./reviewedPreWorkoutFacts";

export const ABE_COMPARISON_PATH = "/guides/abe-vs-abe-pump";
// Reviewed exact commercial identities, 30 November 2026. Other packs and
// flavours require their own evidence; these pins never repair a mapping.
export const ABE_COMPARISON_TARGETS = [
  { id: "215", slug: "applied-nutrition-abe-ultimate-pre-workout-315g", variantId: "1672", flavour: "Baddy Berry", grams: 315,
    expectedName: "Applied Nutrition ABE Ultimate Pre-Workout 315g", label: "Applied Nutrition ABE Ultimate Pre-Workout" },
  { id: "481", slug: "applied-nutrition-abe-pump-500g", variantId: "763", flavour: "Tigers Blood", grams: 500,
    expectedName: "Applied Nutrition ABE Pump 500g", label: "Applied Nutrition ABE Pump" },
] as const;
export type AbeComparisonResult = GuideProductsResult & { appliedFacts: Record<string, AppliedPreWorkoutFacts> };

export function abeComparisonExamples(result: AbeComparisonResult, now = new Date()) {
  return ABE_COMPARISON_TARGETS.map(target => {
    const product = result.rows.find(p => String(p.id) === target.id && p.slug === target.slug);
    if (product?.name !== target.expectedName || product.brand !== "Applied Nutrition" || product.category !== "Pre Workout") return null;
    const example = selectGuideExample(result.rows, target, now);
    if (!example || example.variant.product_format !== "powder") return null;
    const applied = result.appliedFacts[target.variantId];
    const facts = applied?.productId === target.id && applied.productVariantId === target.variantId ? applied : null;
    const caffeine = facts?.facts.find(fact => fact.key === "caffeine");
    const verifiedCaffeine = caffeine?.sourceKinds.length &&
      (caffeine.informationState === "confirmed_absent" ||
        (caffeine.informationState === "present_with_amount" && caffeine.amountPerServingMg !== null &&
          caffeine.amountPerServingMg > 0 && caffeine.servingSizeValue !== null && caffeine.servingSizeValue > 0 && caffeine.servingSizeUnit !== null));
    return { ...example, offer: example.row.bestOffer, facts, caffeine: verifiedCaffeine ? caffeine : null };
  });
}
