import assert from "node:assert/strict";
import fs from "node:fs";
import { parse } from "csv-parse/sync";

const here = new URL("./", import.meta.url);
const readCsv = (name) => parse(fs.readFileSync(new URL(name, here), "utf8"), {
  columns: true,
  skip_empty_lines: true,
});

const exactVariants = readCsv("all-qualifying-variants.csv");
const allOffers = readCsv("all-qualifying-offers.csv");
const result = JSON.parse(fs.readFileSync(new URL("statistics.json", here), "utf8"));
const directOffers = allOffers.filter((row) => row.channel === "DIRECT");
const identities = new Set(exactVariants.map((row) => row.variant_id));
const byDelivered = (a, b) =>
  Number(a.delivered_pence) - Number(b.delivered_pence) ||
  Number(a.observation_id) - Number(b.observation_id);
const byVariantId = (a, b) => Number(a.variant_id) - Number(b.variant_id);
const close = (a, b) => assert(Math.abs(Number(a) - Number(b)) < 1e-10);
const moneyInPence = (value) => Number.isInteger(Number(value)) && Number(value) >= 0;

for (const row of allOffers) {
  assert(identities.has(row.variant_id));
  assert.equal(row.snapshot_at, result.snapshot_at);
  assert(moneyInPence(row.item_pence) && moneyInPence(row.delivery_pence));
  assert(Number(row.item_pence) > 0);
  assert.equal(Number(row.delivered_pence), Number(row.item_pence) + Number(row.delivery_pence));
  const age = Date.parse(row.snapshot_at) - Date.parse(row.checked_at);
  assert(age >= 0 && age <= 24 * 60 * 60 * 1000);
  assert.equal(row.channel === "MARKETPLACE", row.retailer === "eBay UK");
  assert.equal(
    row.retailer_group,
    ["GYM HIGH", "Whey Okay"].includes(row.retailer) ? "GYM_HIGH_WHEY_OKAY" : row.retailer,
  );
}

function firstBy(rows, key) {
  const unique = new Map();
  for (const row of rows) if (!unique.has(row[key])) unique.set(row[key], row);
  return [...unique.values()];
}

function reproduce(offers, variantsFile, offersFile) {
  const candidates = exactVariants.filter((row) => offers.some((o) => o.variant_id === row.variant_id));
  const chosen = firstBy(candidates.sort(byVariantId), "unit_key");
  const variants = readCsv(variantsFile);
  const publishedOffers = readCsv(offersFile);
  assert.deepEqual(chosen.map((row) => row.variant_id), variants.map((row) => row.variant_id));
  const grouped = [];
  for (const row of variants) {
    const variantOffers = offers.filter((offer) => offer.variant_id === row.variant_id);
    const distinct = firstBy(variantOffers.sort(byDelivered), "retailer_group");
    grouped.push(...distinct);
    const [best] = distinct;
    assert.equal(best.observation_id, row.observation_id);

    const servings = Number(row.declared_servings);
    const namedMg = Number(row.declared_monohydrate_mg_per_serving);
    const price = Number(best.delivered_pence) / 100;
    const packs = Math.ceil(30 / servings);
    assert(Number.isInteger(servings) && servings > 0 && namedMg > 0);
    close(row.declared_pack_monohydrate_g, servings * namedMg / 1000);
    close(row.cost_per_5g_monohydrate_gbp, price / servings * (5000 / namedMg));
    close(row.cost_per_serving_gbp, price / servings);
    close(row.cost_of_30_declared_servings_gbp, 30 * price / servings);
    assert.equal(Number(row.whole_packs_for_30_servings), packs);
    assert.equal(Number(row.whole_pack_item_cash_pence), packs * Number(best.item_pence));
    assert.equal(Number(row.separate_one_pack_delivery_model_pence), packs * Number(best.delivered_pence));
  }
  assert.deepEqual(publishedOffers.map((row) => row.observation_id), grouped.map((row) => row.observation_id));
  return { variants, grouped };
}

function quantile(numbers, fraction) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const index = (sorted.length - 1) * fraction;
  const lower = Math.floor(index);
  return sorted[lower] + (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower);
}

function verifyDistribution(rows, field, expected) {
  const data = rows.map((row) => Number(row[field]));
  assert.equal(data.length, expected.n);
  close(Math.min(...data), expected.min);
  close(quantile(data, 0.5), expected.median);
  close(Math.max(...data), expected.max);
  close(Math.max(...data) - Math.min(...data), expected.range);
  if (data.length >= 8) {
    close(quantile(data, 0.25), expected.q1);
    close(quantile(data, 0.75), expected.q3);
  }
}

const direct = reproduce(directOffers, "eligible-variants.csv", "eligible-offers.csv");
const marketplace = reproduce(allOffers, "marketplace-sensitivity-variants.csv", "marketplace-sensitivity-offers.csv");
const powders = direct.variants.filter((row) => row.format === "powder");
const mixIn = powders.filter((row) => row.usage === "mix-in");
verifyDistribution(powders, "cost_per_5g_monohydrate_gbp", result.powder.per_5g_gbp);
verifyDistribution(mixIn, "cost_per_5g_monohydrate_gbp", result.powder.mix_in_per_5g_gbp);
verifyDistribution(firstBy([...powders].sort(byVariantId), "family_id"), "cost_per_5g_monohydrate_gbp", result.powder.one_per_powder_family);
verifyDistribution(powders, "cost_of_30_declared_servings_gbp", result.powder.thirty_servings_gbp);
verifyDistribution(marketplace.variants.filter((row) => row.format === "powder"), "cost_per_5g_monohydrate_gbp", result.marketplace_sensitivity.powder_per_5g_gbp);

for (const [format, expected] of [["powder", result.counts.powders], ["gummy", result.counts.gummies], ["capsule", result.counts.capsules]]) {
  assert.equal(direct.variants.filter((row) => row.format === format).length, expected);
}
assert.equal(direct.variants.length, result.counts.selected_units);
assert.equal(direct.grouped.length, result.counts.observations);
assert.equal(new Set(direct.grouped.map((row) => row.retailer)).size, result.counts.storefronts);
assert.equal(new Set(direct.grouped.map((row) => row.retailer_group)).size, result.counts.retailer_groups);
assert.equal(new Set(directOffers.map((offer) => offer.variant_id)).size, result.counts.qualified_direct_exact_variants);
assert.equal(marketplace.variants.length, result.marketplace_sensitivity.units);
assert.equal(marketplace.grouped.length, result.marketplace_sensitivity.observations);

const gaps = [];
for (const variant of direct.variants) {
  const offers = direct.grouped.filter((row) => row.variant_id === variant.variant_id).sort(byDelivered);
  if (offers.length < 2) continue;
  const times = offers.map((row) => Date.parse(row.checked_at));
  gaps.push({
    variant: variant.variant_id,
    gap: Number(offers.at(-1).delivered_pence) - Number(offers[0].delivered_pence),
    windowHours: (Math.max(...times) - Math.min(...times)) / 3_600_000,
  });
}
assert.equal(gaps.length, result.gaps.length);
assert.equal(gaps.filter((row) => row.windowHours <= 6).length, result.gaps_within_6h);
for (const gap of gaps) {
  const expected = result.gaps.find((row) => row.variant_id === gap.variant);
  assert.equal(gap.gap, expected.gap_pence);
  close(gap.windowHours, expected.check_window_hours);
}

console.log(JSON.stringify({
  status: "PASS",
  powderUnits: powders.length,
  directUnits: direct.variants.length,
  directObservations: direct.grouped.length,
  directPowderMedianPer5g: result.powder.per_5g_gbp.median,
  sameVariantGaps: gaps,
  marketplaceUnits: marketplace.variants.length,
}, null, 2));
