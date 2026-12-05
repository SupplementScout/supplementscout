import "server-only";

import study from "./research/uk-supplement-price-check-2026-12-05.json";

export const PRICE_RESEARCH_PATH = "/guides/uk-supplement-price-check-2026-12";
export type PriceResearchGroup = (typeof study.groups)[number];

// A dated, precomputed research archive. Never refresh these figures at request time.
export async function getUkSupplementPriceResearch() {
  return { error: false, study, rows: study.groups };
}

export type PriceResearchResult = Awaited<ReturnType<typeof getUkSupplementPriceResearch>>;
