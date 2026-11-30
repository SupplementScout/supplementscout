import "server-only";
import { getBuyingGuideProducts } from "./buyingGuideData";
import { selectGuideExample } from "./buyingGuides";
import { ABE_COMPARISON_TARGETS, type AbeComparisonResult } from "./abeComparisonGuide";
import { loadAppliedPreWorkoutFacts } from "./reviewedPreWorkoutFacts.server";

export async function getAbeComparisonData(): Promise<AbeComparisonResult> {
  const result = await getBuyingGuideProducts(ABE_COMPARISON_TARGETS.map(target => target.slug));
  if (result.error) return { ...result, appliedFacts: {} };
  const variants = ABE_COMPARISON_TARGETS.flatMap(target => {
    const example = selectGuideExample(result.rows, target);
    return example?.row.bestOffer?.deliveredPrice ? [{
      id: target.variantId, product_id: target.id, nutrition_override: example.variant.nutrition_override,
    }] : [];
  });
  try {
    const facts = await loadAppliedPreWorkoutFacts(variants, { failOnError: true });
    return { ...result, appliedFacts: Object.fromEntries(facts) };
  } catch {
    return { rows: [], appliedFacts: {}, error: true };
  }
}
