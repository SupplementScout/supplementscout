import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const location = name => new URL(name, import.meta.url);
const write = process.argv.includes("--write");
const { rows, offers, snapshotAt, offerFreshnessHours } = JSON.parse(readFileSync(location("dataset.json"), "utf8"));
const median = values => {
  const ordered = values.toSorted((a, b) => a - b);
  return (ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2;
};
const bounds = values => [Math.min(...values), Math.max(...values)];
const penceOrder = (a, b) => a.deliveredPence - b.deliveredPence || a.itemPence - b.itemPence || a.retailer.localeCompare(b.retailer);
const perServing = row => row.selectedOffer.deliveredPence / (100 * row.servings);
const byVariant = Map.groupBy(offers, offer => offer.variantId);
const groupOf = retailer => ["gym-high", "whey-okay"].includes(retailer) ? "gym-high/whey-okay" : retailer;
const rowIds = new Set(rows.map(row => row.variantId));

assert.equal(rowIds.size, rows.length);
assert.equal(byVariant.size, rows.length);
for (const offer of offers) {
  assert(rowIds.has(offer.variantId));
  assert.equal(offer.retailerGroup, groupOf(offer.retailer));
  assert(offer.itemPence > 0 && offer.deliveryPence >= 0);
  assert([offer.itemPence, offer.deliveryPence].every(Number.isInteger));
  assert.equal(offer.deliveredPence, offer.itemPence + offer.deliveryPence);
  const ageHours = (Date.parse(snapshotAt) - Date.parse(offer.checkedAt)) / 3_600_000;
  assert(ageHours >= 0 && ageHours <= offerFreshnessHours);
  assert(!/marketplace|ebay|amazon/.test(offer.retailer));
}
for (const row of rows) {
  const url = new URL(row.productUrl);
  assert.equal(url.searchParams.get("variant"), String(row.variantId));
  assert(Number.isInteger(row.servings) && row.servings > 0 && row.servingGrams > 0);
  assert(row.servings * row.servingGrams <= row.packGrams + Math.max(1, row.packGrams * 0.01));
  assert.deepEqual(row.selectedOffer, byVariant.get(row.variantId).toSorted(penceOrder)[0]);
  assert.equal(new URL(row.servingDeclarationUrl).protocol, "https:");
}

const families = [...Map.groupBy(rows, row => row.family)]
  .map(([family, group]) => ({ family, variants: group.length, median: median(group.map(perServing)) }))
  .toSorted((a, b) => a.median - b.median || a.family.localeCompare(b.family));
const listingsPerGroup = [...byVariant].map(([id, listings]) => {
  const grouped = [...Map.groupBy(listings, offer => offer.retailerGroup).values()].map(group => group.toSorted(penceOrder)[0]);
  return { id, listings, grouped };
});
const spread = listingsPerGroup.filter(record => record.grouped.length > 1).map(record => {
  const [low, high] = bounds(record.grouped.map(offer => offer.deliveredPence));
  return { variantId: record.id, priceGapPence: high - low };
}).toSorted((a, b) => b.priceGapPence - a.priceGapPence || a.variantId - b.variantId);
const changedSeller = listingsPerGroup.filter(({ listings }) =>
  listings.toSorted(penceOrder)[0].itemPence > Math.min(...listings.map(o => o.itemPence))
);
const flavours = [...Map.groupBy(rows, row => new URL(row.productUrl).pathname + "|" + row.packGrams)]
  .map(([, group]) => group).filter(group => new Set(group.map(row => row.flavour)).size > 1);
const spreadByFlavour = flavours.map(group => {
  const [low, high] = bounds(group.map(perServing));
  return high - low;
});
const unitCosts = rows.map(perServing);
const delivered = rows.map(row => row.selectedOffer.deliveredPence);
const rankedByUnit = rows.toSorted((a, b) => perServing(a) - perServing(b) || a.variantId - b.variantId);
const countReversals = (left, right) => {
  let reversals = 0, nonTiedPairs = 0;
  for (const [index, row] of rows.entries()) {
    for (const other of rows.slice(index + 1)) {
      const first = Math.sign(left(row) - left(other));
      const second = Math.sign(right(row) - right(other));
      if (first && second) {
        nonTiedPairs++;
        if (first !== second) reversals++;
      }
    }
  }
  return { reversals, nonTiedPairs };
};
const stats = {
  snapshotAt,
  firstCheckAt: offers.map(offer => offer.checkedAt).sort()[0],
  lastCheckAt: offers.map(offer => offer.checkedAt).sort().at(-1),
  variants: rows.length, families: families.length, brands: new Set(rows.map(row => row.brand)).size,
  packSizes: new Set(rows.map(row => row.packGrams)).size,
  directOffers: offers.length,
  groupedDirectOffers: listingsPerGroup.reduce((sum, record) => sum + record.grouped.length, 0),
  retailerGroups: new Set(offers.map(offer => offer.retailerGroup)).size,
  deliveredPricePence: bounds(delivered),
  deliveredMedianPence: median(delivered),
  perServingGbp: bounds(unitCosts),
  medianPerServingGbp: median(unitCosts),
  familyBalancedMedianGbp: median(families.map(family => family.median)),
  itemOnlyMedianGbp: median(rows.map(row => Math.min(...byVariant.get(row.variantId).map(offer => offer.itemPence)) / (100 * row.servings))),
  itemVsDelivered: countReversals(row => row.selectedOffer.itemPence, row => row.selectedOffer.deliveredPence),
  deliveredVsPerServing: countReversals(row => row.selectedOffer.deliveredPence, perServing),
  cheapestSellerChanged: changedSeller.length,
  sameVariantGroups: spread.length,
  sameVariantMedianGapPence: median(spread.map(s => s.priceGapPence)),
  sameVariantGapRangePence: bounds(spread.map(s => s.priceGapPence)),
  flavourGroups: flavours.length,
  flavourGroupsWithVariation: spreadByFlavour.filter(delta => delta > 0).length,
  maxFlavourSpreadGbp: Math.max(...spreadByFlavour),
  lowestBoth: rankedByUnit[0].selectedOffer.deliveredPence === Math.min(...delivered),
  lowestUnitVariant: rankedByUnit[0].variantId,
  highestUnitVariant: rankedByUnit.at(-1).variantId,
  largestGapVariant: spread[0].variantId,
  familiesByMedian: families,
};
assert.equal(stats.variants, 75);
assert.equal(stats.directOffers, 95);
const money = amount => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(amount);
const csv = records => {
  const keys = Object.keys(records[0]);
  const escape = value => '"' + String(value).replaceAll('"', '""') + '"';
  return keys.join(",") + "\n" + records.map(row => keys.map(key => escape(row[key])).join(",")).join("\n") + "\n";
};
const encode = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const familyBars = families.map(({ family, variants, median: midpoint }) =>
  "<tr><th scope=\"row\">" + encode(family) + "</th><td>" + variants + "</td><td><meter aria-label=\"Family median cost per serving in pounds\" min=\"0\" max=\"2\" value=\"" + midpoint + "\">" + money(midpoint) + "</meter> " + money(midpoint) + "</td></tr>"
).join("\n");
const chart = [
  "<!doctype html>", "<html lang=\"en-GB\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
  "<title>Pre-workout price per serving charts | SupplementScout</title>",
  "<style>body{font:1rem/1.55 system-ui,sans-serif;color:#142023;margin:0;background:#f5f8f7}main{margin:auto;max-width:54rem;padding:1rem}table{border-collapse:collapse;background:#fff;width:100%}caption,th,td{padding:.6rem;border-bottom:1px solid #9aaca7;text-align:left}caption{font-weight:700}meter{width:min(12vw,6rem);accent-color:#255c50}a{color:#174f43}a:focus-visible{outline:3px solid #41400e}@media(max-width:420px){meter{display:none}} </style>",
  "<main><h1>Pre-workout price per declared serving</h1>",
  "<p>Historical UK shopping snapshot <time datetime=\"" + snapshotAt + "\">11 December 2026</time>. Bars share a £0 to £2 scale. The table gives the same results in text.</p>",
  "<table><caption>Median delivered cost per serving by product family</caption><thead><tr><th scope=\"col\">Product family</th><th scope=\"col\">Variants</th><th scope=\"col\">Median per serving</th></tr></thead><tbody>",
  familyBars, "</tbody></table><p>Median of the 75 variants " + money(stats.medianPerServingGbp) + ". Median of the nine family medians " + money(stats.familyBalancedMedianGbp) + ".</p>",
  "<p><a href=\"/guides/uk-pre-workout-price-per-serving-study#methodology\">Read the methodology</a> · <a href=\"eligible-variants.csv\">Download the exact variants</a></p></main></html>",
].join("\n") + "\n";
const variantsCsv = rows.map(({ selectedOffer, ...row }) => ({
  ...row, retailer: selectedOffer.retailer, retailerGroup: selectedOffer.retailerGroup,
  itemPence: selectedOffer.itemPence, deliveryPence: selectedOffer.deliveryPence,
  deliveredPence: selectedOffer.deliveredPence, costPerServingGbp: perServing({ ...row, selectedOffer }),
  checkedAt: selectedOffer.checkedAt, snapshotAt,
}));
for (const [name, content] of [
  ["statistics.json", JSON.stringify(stats, null, 2) + "\n"],
  ["eligible-variants.csv", csv(variantsCsv)],
  ["eligible-offers.csv", csv(offers)],
  ["charts.html", chart],
]) {
  if (write) writeFileSync(location(name), content);
  else assert.equal(readFileSync(location(name), "utf8"), content, name);
}
console.log(JSON.stringify(stats));
