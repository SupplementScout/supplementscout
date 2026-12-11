import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const rows = load("dataset.json");
const audit = load("screening.json");
const quartile = (values, share) => {
  const sorted = values.toSorted((a, b) => a - b);
  const position = (sorted.length - 1) * share;
  const low = Math.floor(position);
  return sorted[low] + (sorted[Math.ceil(position)] - sorted[low]) * (position - low);
};
const median = values => quartile(values, 0.5);
const distribution = values => Object.fromEntries(
  [["min", 0], ["q1", 0.25], ["median", 0.5], ["q3", 0.75], ["max", 1]]
    .map(([name, share]) => [name, quartile(values, share)])
);
const variants = new Set(rows.map(row => row.variantId));
assert.equal(variants.size, rows.length);
assert.equal(rows.length, audit.filter(row => row.eligible).length);
for (const row of rows) {
  assert.equal(row.channel, "direct");
  assert.equal(row.stock, "in_stock");
  const hours = (Date.parse(row.snapshotAt) - Date.parse(row.offerCheckedAt)) / 3_600_000;
  assert(hours >= 0 && hours <= 24);
  assert.equal(row.deliveredPence, row.itemPence + row.deliveryPence);
  assert.equal(row.servings * row.declaredProteinPerServingG, row.declaredProteinPerPackG);
  assert.equal(row.costPer25Gbp, row.deliveredPence * 25 / (100 * row.declaredProteinPerPackG));
}
const order = selector => rows.toSorted((a, b) => selector(a) - selector(b) || a.variantId - b.variantId);
const familyGroups = Map.groupBy(rows, row => row.family);
const familyMedians = [...familyGroups].map(([family, group]) => ({
  family, observations: group.length, median: median(group.map(row => row.costPer25Gbp)),
}));
const [smaller, larger] = [1316, 1309].map(id => rows.find(row => row.variantId === id));
assert(smaller.flavour === larger.flavour && smaller.family === larger.family);
assert.equal(smaller.declaredProteinPerServingG, larger.declaredProteinPerServingG);
assert.equal(smaller.servingGrams, larger.servingGrams);
const byItem = order(row => row.itemPence);
const byDelivery = order(row => row.deliveredPence);
const byUnitCost = order(row => row.costPer25Gbp);
const retailCounts = rows.filter(row => row.servingCountSource === "exact retailer declaration");
const manufacturerCounts = rows.filter(row => !retailCounts.includes(row));
const reversal = byItem.flatMap((a, index) => byItem.slice(index + 1).filter(b =>
  a.itemPence < b.itemPence && a.deliveredPence > b.deliveredPence).map(b => [a.variantId, b.variantId]));
const excludes = audit.filter(row => !row.eligible).reduce((counts, row) => {
  for (const reason of row.reasons) counts[reason] = (counts[reason] ?? 0) + 1;
  return counts;
}, {});
const unique = key => [...new Set(rows.map(row => row[key]))];
const stats = {
  snapshot: rows[0].snapshotAt,
  earliestChecked: rows.map(row => row.offerCheckedAt).sort()[0],
  latestChecked: rows.map(row => row.offerCheckedAt).sort().at(-1),
  screened: audit.length, included: rows.length, excluded: audit.length - rows.length,
  reasons: excludes,
  families: familyGroups.size, brands: unique("brand").length,
  proteinTypes: unique("proteinType").length, packSizes: unique("packGrams").length,
  retailerGroups: unique("retailerGroup"), sameVariantGroupPairs: audit.filter(row => row.otherQualifiedGroups > 0).length,
  itemGbp: distribution(rows.map(row => row.itemPence / 100)),
  deliveredGbp: distribution(rows.map(row => row.deliveredPence / 100)),
  costPer25Gbp: distribution(rows.map(row => row.costPer25Gbp)),
  declaredProteinPerPackG: distribution(rows.map(row => row.declaredProteinPerPackG)),
  equalFamilyWeightMedian: median(familyMedians.map(row => row.median)),
  familyMedians,
  oneLowestVariantIdPerFamilyMedian: median([...familyGroups.values()].map(group =>
    group.toSorted((a, b) => a.variantId - b.variantId)[0].costPer25Gbp)),
  manufacturerServingCountOnly: manufacturerCounts.length,
  manufacturerServingCountMedian: median(manufacturerCounts.map(row => row.costPer25Gbp)),
  paidDelivery: rows.filter(row => row.deliveryPence > 0).length,
  itemOnlyCostPer25Median: median(rows.map(row => row.itemPence * 25 / (100 * row.declaredProteinPerPackG))),
  packPriceRankReversalsWhenAddingDelivery: reversal,
  cheapestItem: byItem[0].variantId, cheapestDelivered: byDelivery[0].variantId,
  cheapestUnitCost: byUnitCost[0].variantId,
  deliveredRankOfCheapestUnitCost: 1 + rows.filter(row => row.deliveredPence < byUnitCost[0].deliveredPence).length,
  unitCostRankOfCheapestDelivered: 1 + rows.filter(row => row.costPer25Gbp < byDelivery[0].costPer25Gbp).length,
  bananaPackPair: { smaller: smaller.variantId, larger: larger.variantId,
    lowerUnitCostPercent: 100 * (1 - larger.costPer25Gbp / smaller.costPer25Gbp) },
};
const output = new URL("statistics.json", import.meta.url);
if (process.argv.includes("--write")) writeFileSync(output, JSON.stringify(stats, null, 2) + "\n");
else assert.deepEqual(stats, load("statistics.json"));
console.log(JSON.stringify(stats, null, 2));
