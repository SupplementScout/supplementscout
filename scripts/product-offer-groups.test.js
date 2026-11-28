const assert = require("node:assert/strict");
const fs = require("fs");
const Module = require("module");
const path = require("path");
const test = require("node:test");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function loadModule() {
  const filename = path.join(process.cwd(), "app", "lib", "productOfferGroups.ts");
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });
  const mod = new Module(filename, module);
  const freshnessFilename = path.join(process.cwd(), "app", "lib", "offerFreshness.ts");
  const freshnessSource = fs.readFileSync(freshnessFilename, "utf8");
  const freshnessOutput = ts.transpileModule(freshnessSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: freshnessFilename,
  }).outputText;
  const freshnessMod = new Module(freshnessFilename, module);
  freshnessMod.filename = freshnessFilename;
  freshnessMod.paths = Module._nodeModulePaths(path.dirname(freshnessFilename));
  freshnessMod._compile(freshnessOutput, freshnessFilename);
  const originalLoad = Module._load;

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent === mod && request === "./offerFreshness") return freshnessMod.exports;
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    mod._compile(outputText, filename);
  } finally {
    Module._load = originalLoad;
  }

  return mod.exports;
}

const {
  buildProductOfferComparisons,
  getResolvedOfferVariantId,
  getSelectedOfferComparison,
  selectProductPageVariant,
  getBestProductOffer,
  getGroupOfferDisplayLabels,
  getOfferDeliveredTotal,
  getOfferVariantLabel,
  groupProductOffers,
  productOfferHref,
  selectGroupOffer,
} = loadModule();

function loadRetailerOfferCard(selectedId, events = []) {
  const filename = path.join(process.cwd(), "app", "components", "RetailerOfferCard.tsx");
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });
  const mod = new Module(filename, module);
  const originalLoad = Module._load;

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent === mod && request === "react" && selectedId) return { ...React, useState: () => [selectedId, () => {}] };
    if (parent === mod && request === "../lib/productOfferGroups") return loadModule();
    if (parent === mod && request === "../lib/pricing") {
      return {
        formatCurrency: (value) => `£${Number(value).toFixed(2)}`,
        getKnownProductPrice: (value) => {
          const number = Number(value);
          return Number.isFinite(number) && number > 0 ? number : null;
        },
      };
    }

    if (parent === mod && request === "../lib/productOfferPresentation") {
      return {
        calculateDeliveredSavings: (best, next) =>
          best !== null && next !== null && next > best
            ? Number((next - best).toFixed(2))
            : null,
      };
    }

    if (parent === mod && request === "../lib/analytics") {
      return { sendAnalyticsEvent: (...args) => events.push(args) };
    }

    if (parent === mod && request === "./StatusBadge") {
      return {
        __esModule: true,
        default: ({ children }) => React.createElement("span", null, children),
      };
    }

    if (parent === mod && request === "./SupplementScoutIcon") {
      return {
        __esModule: true,
        default: () => React.createElement("svg", { "aria-hidden": "true" }),
      };
    }

    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    mod.filename = filename;
    mod.paths = Module._nodeModulePaths(path.dirname(filename));
    mod._compile(outputText, filename);
  } finally {
    Module._load = originalLoad;
  }

  return mod.exports.default;
}

function offer(overrides = {}) {
  const id = overrides.id || "offer-chocolate";
  const flavour = overrides.flavour || "Chocolate";

  return {
    id,
    retailer_id: Object.prototype.hasOwnProperty.call(overrides, "retailer_id")
      ? overrides.retailer_id
      : "4",
    product_variant_id: overrides.product_variant_id || "712",
    price: Object.prototype.hasOwnProperty.call(overrides, "price")
      ? overrides.price
      : "89.95",
    shipping_cost: Object.prototype.hasOwnProperty.call(overrides, "shipping_cost")
      ? overrides.shipping_cost
      : "4.99",
    total_price: Object.prototype.hasOwnProperty.call(overrides, "total_price")
      ? overrides.total_price
      : "94.94",
    in_stock: overrides.in_stock ?? true,
    url: overrides.url || `https://retailer.test/product?variant=${id}`,
    last_checked_at: overrides.last_checked_at || new Date().toISOString(),
    retailer: Object.prototype.hasOwnProperty.call(overrides, "retailer")
      ? overrides.retailer
      : {
        id: overrides.retailer_id || "4",
        name: overrides.retailer_name || "Discount Supplements",
        slug: "discount-supplements",
        website: "https://retailer.test",
        logo: null,
      },
    product_variant: Object.prototype.hasOwnProperty.call(overrides, "product_variant")
      ? overrides.product_variant
      : {
        id: overrides.product_variant_id || "712",
        product_id: "12",
        is_active: true,
        variant_key: flavour.toLowerCase().replaceAll(" ", "-") + "-2000g",
        display_name: overrides.display_name || `${flavour} / 2kg`,
        flavour_label: flavour,
        size_value: "2000",
        size_unit: "g",
        is_default: false,
      },
    external_options: overrides.external_options || {
      Flavour: flavour,
      Size: "2kg",
    },
  };
}

const productAnalytics = {
  product_id: "12",
  product_name: "Example Whey",
  category: "Whey Protein",
};

test("offer fallback labels distinguish a single bar from its carton without a display name", () => {
  for (const [pack_count, expected] of [[1, "Caramel Choco / 55 g"], [12, "Caramel Choco / 12 x 55 g"],
    [null, "Caramel Choco / 55 g"], [undefined, "Caramel Choco / 55 g"]]) {
    const item = offer({ product_variant: { id: "202", variant_key: "caramel-choco", display_name: null,
      flavour_label: "Caramel Choco", size_value: 55, size_unit: "g", pack_count, product_format: "bar", is_default: false } });
    assert.equal(getOfferVariantLabel(item), expected);
  }
  assert.equal(getOfferVariantLabel(offer({ product_variant: { id: "203", display_name: null,
    flavour_label: "Berry", size_value: 330, size_unit: "ml", pack_count: 12,
    product_format: "liquid", is_default: false } })), "Berry / 330 ml");
});

test("same retailer Chocolate and Vanilla become one shared-price group", () => {
  const groups = groupProductOffers([
    offer(),
    offer({
      id: "offer-vanilla",
      flavour: "Vanilla",
      product_variant_id: "713",
    }),
  ]);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].offers.length, 2);
  assert.equal(groups[0].hasSharedPricing, true);
  assert.deepEqual(groups[0].offers.map(getOfferVariantLabel), [
    "Chocolate / 2kg",
    "Vanilla / 2kg",
  ]);
  assert.equal(groups[0].lowestProductPrice, 89.95);
  assert.equal(groups[0].lowestDeliveredTotal, 94.94);
});

test("different prices remain visible per variant and selection changes CTA offer ID", () => {
  const groups = groupProductOffers([
    offer({ id: "offer-expensive", flavour: "Vanilla", price: "91.95", total_price: "96.94" }),
    offer({ id: "offer-cheap", flavour: "Chocolate", price: "89.95", total_price: "94.94" }),
  ]);
  const group = groups[0];

  assert.equal(group.hasSharedPricing, false);
  assert.equal(selectGroupOffer(group).id, "offer-cheap");
  assert.equal(selectGroupOffer(group, "offer-expensive").price, "91.95");
  assert.equal(
    productOfferHref(selectGroupOffer(group, "offer-expensive").id, "product_offer_list"),
    "/go/offer-expensive?source=product_offer_list"
  );
});

test("default selection ties by full label before offer ID, not product price", () => {
  const group = groupProductOffers([
    offer({ id: "offer-vanilla", flavour: "Vanilla", price: "10.00", shipping_cost: "5.00", total_price: "15.00" }),
    offer({ id: "offer-apple", flavour: "Apple", price: "11.00", shipping_cost: "4.00", total_price: "15.00" }),
  ])[0];

  assert.equal(group.offers[0].id, "offer-apple");
  assert.equal(selectGroupOffer(group).id, "offer-apple");
});

test("same product price with different shipping exposes per-variant delivered totals", () => {
  const group = groupProductOffers([
    offer({ id: "offer-low-shipping", flavour: "Chocolate", shipping_cost: "2.00", total_price: "91.95" }),
    offer({ id: "offer-high-shipping", flavour: "Vanilla", shipping_cost: "5.00", total_price: "94.95" }),
  ])[0];

  assert.equal(group.hasSharedPricing, false);
  assert.equal(group.offers[0].id, "offer-low-shipping");
});

test("three retailers produce three ordered cards and preserve offer and retailer counts", () => {
  const offers = [
    offer(),
    offer({ id: "offer-vanilla", flavour: "Vanilla", product_variant_id: "713" }),
    offer({
      id: "offer-other",
      retailer_id: "5",
      retailer_name: "Other Retailer",
      retailer: { id: "5", name: "Other Retailer", slug: "other", website: null, logo: null },
    }),
    offer({
      id: "offer-third",
      retailer_id: "6",
      retailer_name: "Third Retailer",
      price: "93.95",
      retailer: { id: "6", name: "Third Retailer", slug: "third", website: null, logo: null },
    }),
  ];
  const groups = groupProductOffers(offers);

  assert.equal(offers.length, 4);
  assert.equal(groups.length, 3);
  assert.deepEqual(
    groups.map((group) => group.retailer.name),
    ["Discount Supplements", "Other Retailer", "Third Retailer"]
  );
});

test("default variant never renders the text Default", () => {
  const defaultOffer = offer({
    product_variant: {
      id: "7",
      variant_key: "default",
      display_name: "Default",
      flavour_label: null,
      size_value: null,
      size_unit: null,
      is_default: true,
    },
    external_options: { Flavour: "Legacy flavour", Size: "2.27kg" },
  });

  assert.equal(getOfferVariantLabel(defaultOffer), "Legacy flavour / 2.27kg");
  assert.doesNotMatch(getOfferVariantLabel(defaultOffer), /Default/);
});

test("variant label falls back through flavour/size and external options", () => {
  assert.equal(
    getOfferVariantLabel(offer({
      product_variant: {
        id: "900",
        variant_key: "rainbow-unicorn-2000g",
        display_name: "",
        flavour_label: "Rainbow Unicorn",
        size_value: "2000",
        size_unit: "g",
        is_default: false,
      },
    })),
    "Rainbow Unicorn / 2000 g"
  );
  assert.equal(
    getOfferVariantLabel(offer({ product_variant: null, external_options: { Flavour: "Pineapple Millions", Size: "390g" } })),
    "Pineapple Millions / 390g"
  );
});

test("duplicate display names are disambiguated by different sizes", () => {
  const offers = [
    offer({
      id: "offer-1kg",
      product_variant: { id: "1", variant_key: "chocolate-1000g", display_name: "Chocolate", flavour_label: "Chocolate", size_value: "1000", size_unit: "g", is_default: false },
    }),
    offer({
      id: "offer-2kg",
      product_variant: { id: "2", variant_key: "chocolate-2000g", display_name: "Chocolate", flavour_label: "Chocolate", size_value: "2000", size_unit: "g", is_default: false },
    }),
  ];
  const labels = getGroupOfferDisplayLabels(offers);

  assert.equal(labels.get("offer-1kg"), "Chocolate · 1000 g");
  assert.equal(labels.get("offer-2kg"), "Chocolate · 2000 g");
});

test("identical labels and prices receive stable Option suffixes", () => {
  const offers = [
    offer({ id: "offer-a" }),
    offer({ id: "offer-b" }),
  ];
  const first = getGroupOfferDisplayLabels(offers);
  const second = getGroupOfferDisplayLabels([...offers].reverse());

  assert.equal(first.get("offer-a"), "Chocolate / 2kg · Option 1");
  assert.equal(first.get("offer-b"), "Chocolate / 2kg · Option 2");
  assert.deepEqual([...first], [...second]);
});

test("duplicate labels use price and delivered total when those distinguish offers", () => {
  const priceLabels = getGroupOfferDisplayLabels([
    offer({ id: "price-a", price: "89.95", total_price: "94.94" }),
    offer({ id: "price-b", price: "91.95", total_price: "96.94" }),
  ]);
  const shippingLabels = getGroupOfferDisplayLabels([
    offer({ id: "shipping-a", shipping_cost: "2.00", total_price: "91.95" }),
    offer({ id: "shipping-b", shipping_cost: "5.00", total_price: "94.95" }),
  ]);

  assert.equal(priceLabels.get("price-a"), "Chocolate / 2kg · £89.95");
  assert.equal(priceLabels.get("price-b"), "Chocolate / 2kg · £91.95");
  assert.equal(shippingLabels.get("shipping-a"), "Chocolate / 2kg · £91.95 delivered");
  assert.equal(shippingLabels.get("shipping-b"), "Chocolate / 2kg · £94.95 delivered");
});

test("missing variant metadata produces stable Option labels without crashing", () => {
  const offers = [
    offer({ id: "offer-a", product_variant: null, external_options: {} }),
    offer({ id: "offer-b", product_variant: null, external_options: {} }),
  ];
  const labels = getGroupOfferDisplayLabels(offers);

  assert.equal(labels.get("offer-a"), "Option 1");
  assert.equal(labels.get("offer-b"), "Option 2");
  for (const item of offers) {
    assert.equal(
      productOfferHref(selectGroupOffer({ offers, retailerKey: "4" }, String(item.id)).id, "product_offer_list"),
      `/go/${item.id}?source=product_offer_list`
    );
  }
});

test("malformed offers without retailer identity never share an undefined group", () => {
  const groups = groupProductOffers([
    offer({ id: "missing-a", retailer_id: null, retailer: null }),
    offer({ id: "missing-b", retailer_id: null, retailer: null }),
  ]);

  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((group) => group.retailerKey).sort(), [
    "missing-retailer:missing-a",
    "missing-retailer:missing-b",
  ]);
});

test("Best delivered price keeps real-offer ranking and correct variant tracking ID", () => {
  const winner = offer({
    id: "offer-winner",
    flavour: "Vanilla",
    price: "80.00",
    shipping_cost: "0",
    total_price: "80.00",
  });
  const best = getBestProductOffer([
    offer({ id: "offer-loser", price: "79.00", shipping_cost: "5.00", total_price: "84.00" }),
    winner,
  ]);

  assert.equal(best.id, "offer-winner");
  assert.equal(getOfferVariantLabel(best), "Vanilla / 2kg");
  assert.equal(productOfferHref(best.id, "product_best_offer"), "/go/offer-winner?source=product_best_offer");
});

test("single variant has no selector model and keeps its direct offer", () => {
  const group = groupProductOffers([offer()])[0];

  assert.equal(group.offers.length, 1);
  assert.equal(selectGroupOffer(group).id, "offer-chocolate");
});

test("selection falls back to the first current offer when props remove the old selection", () => {
  const oldGroup = groupProductOffers([
    offer({ id: "old-chocolate", flavour: "Chocolate" }),
    offer({ id: "old-vanilla", flavour: "Vanilla" }),
  ])[0];
  const newGroup = groupProductOffers([
    offer({ id: "new-apple", flavour: "Apple" }),
  ])[0];

  assert.equal(selectGroupOffer(oldGroup, "old-vanilla").id, "old-vanilla");
  const selectedAfterUpdate = selectGroupOffer(newGroup, "old-vanilla");
  assert.equal(selectedAfterUpdate.id, "new-apple");
  assert.equal(
    productOfferHref(selectedAfterUpdate.id, "product_offer_list"),
    "/go/new-apple?source=product_offer_list"
  );
});

test("out-of-stock offers are excluded before retailer rendering", () => {
  const groups = groupProductOffers([
    offer(),
    offer({ id: "offer-disabled", flavour: "Vanilla", in_stock: false }),
  ]);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].offers.map((item) => item.id), ["offer-chocolate"]);
});

test("client card renders one accessible card, two chips and the selected tracking CTA", () => {
  const RetailerOfferCard = loadRetailerOfferCard();
  const group = groupProductOffers([
    offer({ id: "chocolate-id", flavour: "Chocolate" }),
    offer({ id: "vanilla-id", flavour: "Vanilla" }),
  ])[0];
  const html = renderToStaticMarkup(
    React.createElement(RetailerOfferCard, {
      group,
      product: productAnalytics,
      position: 1,
    })
  );

  assert.equal((html.match(/<article/g) || []).length, 1);
  assert.equal((html.match(/<button/g) || []).length, 2);
  const buttons = html.match(/<button[\s\S]*?<\/button>/g) || [];
  assert.equal(buttons.every((button) => !button.includes("£")), true);
  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /Chocolate \/ 2kg/);
  assert.match(html, /Vanilla \/ 2kg/);
  assert.match(html, /href="\/go\/chocolate-id\?source=product_offer_list"/);
});

test("rendered duplicate and missing labels remain visually distinct", () => {
  const RetailerOfferCard = loadRetailerOfferCard();
  const duplicateGroup = groupProductOffers([
    offer({ id: "same-a" }),
    offer({ id: "same-b" }),
  ])[0];
  const missingGroup = groupProductOffers([
    offer({ id: "missing-a", product_variant: null, external_options: {} }),
    offer({ id: "missing-b", product_variant: null, external_options: {} }),
  ])[0];
  const duplicateHtml = renderToStaticMarkup(
    React.createElement(RetailerOfferCard, {
      group: duplicateGroup,
      product: productAnalytics,
      position: 1,
    })
  );
  const missingHtml = renderToStaticMarkup(
    React.createElement(RetailerOfferCard, {
      group: missingGroup,
      product: productAnalytics,
      position: 2,
    })
  );

  assert.match(duplicateHtml, /Chocolate \/ 2kg · Option 1/);
  assert.match(duplicateHtml, /Chocolate \/ 2kg · Option 2/);
  assert.match(missingHtml, /Option 1/);
  assert.match(missingHtml, /Option 2/);
});

test("fourteen long variant labels render without hiding chips", () => {
  const RetailerOfferCard = loadRetailerOfferCard();
  const offers = Array.from({ length: 14 }, (_, index) => offer({
    id: `long-${String(index + 1).padStart(2, "0")}`,
    flavour: `Pineapple Millions Special Edition ${index + 1}`,
    product_variant_id: String(1000 + index),
  }));
  const group = groupProductOffers(offers)[0];
  const html = renderToStaticMarkup(
    React.createElement(RetailerOfferCard, {
      group,
      product: productAnalytics,
      position: 1,
    })
  );

  assert.equal((html.match(/<button/g) || []).length, 14);
  assert.match(html, /Pineapple Millions Special Edition 14/);
  assert.match(html, /flex-wrap/);
  assert.match(html, /break-words/);
});

test("selection helpers update price, delivered total and CTA for each offer", () => {
  const group = groupProductOffers([
    offer({ id: "chocolate-offer", flavour: "Chocolate", price: "89.95", shipping_cost: "4.99" }),
    offer({ id: "vanilla-offer", flavour: "Vanilla", price: "91.95", shipping_cost: "5.99" }),
  ])[0];

  for (const offerId of ["chocolate-offer", "vanilla-offer"]) {
    const selected = selectGroupOffer(group, offerId);
    assert.equal(selected.id, offerId);
    assert.equal(
      productOfferHref(selected.id, "product_offer_list"),
      `/go/${offerId}?source=product_offer_list`
    );
  }
  assert.equal(getOfferDeliveredTotal(selectGroupOffer(group, "chocolate-offer")), 94.94);
  assert.equal(getOfferDeliveredTotal(selectGroupOffer(group, "vanilla-offer")), 97.94);
});

test("best retailer card shows its delivered-price badge and comparable saving", () => {
  const RetailerOfferCard = loadRetailerOfferCard();
  const groups = groupProductOffers([
    offer({
      id: "best-offer",
      price: "89.95",
      shipping_cost: "4.99",
    }),
    offer({
      id: "next-retailer-offer",
      retailer_id: "5",
      retailer_name: "Other Retailer",
      price: "94.95",
      shipping_cost: "4.99",
      retailer: {
        id: "5",
        name: "Other Retailer",
        slug: "other",
        website: null,
        logo: null,
      },
    }),
  ]);
  const html = renderToStaticMarkup(
    React.createElement(RetailerOfferCard, {
      group: groups[0],
      product: productAnalytics,
      position: 1,
      comparisons: buildProductOfferComparisons(groups.flatMap((group) => group.offers)),
    })
  );

  assert.equal(groups[0].retailer.name, "Discount Supplements");
  assert.equal(groups[1].retailer.name, "Other Retailer");
  assert.match(html, /Lowest delivered price/);
  assert.match(html, /Save £5\.00/);
});

test("saving is hidden when comparison delivery or selected delivery is unknown", () => {
  const RetailerOfferCard = loadRetailerOfferCard();
  const knownGroup = groupProductOffers([offer({ id: "known-offer" })])[0];
  const unknownGroup = groupProductOffers([
    offer({ id: "unknown-offer", shipping_cost: null, total_price: null }),
  ])[0];
  const knownHtml = renderToStaticMarkup(
    React.createElement(RetailerOfferCard, {
      group: knownGroup,
      product: productAnalytics,
      position: 1,
      isBestDeliveredPrice: true,
      nextComparableDeliveredTotal: null,
    })
  );
  const unknownHtml = renderToStaticMarkup(
    React.createElement(RetailerOfferCard, {
      group: unknownGroup,
      product: productAnalytics,
      position: 1,
      isBestDeliveredPrice: true,
      nextComparableDeliveredTotal: 99.94,
    })
  );

  assert.doesNotMatch(knownHtml, /Save £/);
  assert.doesNotMatch(unknownHtml, /Best delivered price|Save £/);
});

test("selected variant drives displayed price, checked date, analytics and CTA link", () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), "app", "components", "RetailerOfferCard.tsx"),
    "utf8"
  );

  assert.match(source, /formatProductPrice\(selectedOffer\.price\)/);
  assert.match(source, /formatShipping\(selectedOffer\.shipping_cost\)/);
  assert.match(source, /selectedOffer\.last_checked_at/);
  assert.match(source, /productOfferHref\(selectedOffer\.id, "product_offer_list"\)/);
  assert.match(source, /variant_id: String\(selectedOffer\.product_variant_id\)/);
  assert.match(source, /retailer_name: selectedOffer\.retailer\?\.name/);
});

test("product page loads availability evidence but keeps current offer ranking in-stock and fresh", () => {
  const page = fs.readFileSync(
    path.join(process.cwd(), "app", "product", "[id]", "page.tsx"),
    "utf8"
  );

  assert.doesNotMatch(page, /\.eq\("in_stock", true\)/);
  assert.match(page, /offer\.in_stock === true && isOfferFresh\(offer\.last_checked_at\)/);
  assert.match(page, /const \{ data: offers \} = await supabase/);
  assert.match(page, /await supabaseAdmin[\s\S]*\.from\("retailer_products"\)/);
  assert.match(page, /getBestProductOffer\(selectedOffers\)/);
  assert.match(page, /BestOfferPricePresentation|buildBestOfferPricePresentation/);
  assert.match(page, /Variant: \{selectedVariantLabel\}/);
  assert.match(page, /`Price checked \$\{cheapestOfferCheckedAt\}`/);
  assert.match(page, /Go to/);
  assert.match(page, /productOfferHref\(cheapestOffer\.id, "product_best_offer"\)/);
  assert.match(page, /source_page: "product_best_offer"/);
  assert.equal((page.match(/<RetailerOfferLink\b/g) || []).length, 1);
});

test("price history is server-rendered, factual and free of deal ratings", () => {
  const page = fs.readFileSync(
    path.join(process.cwd(), "app", "product", "[id]", "page.tsx"),
    "utf8"
  );
  const chart = fs.readFileSync(
    path.join(process.cwd(), "app", "components", "PriceHistoryChart.tsx"),
    "utf8"
  );

  assert.doesNotMatch(chart, /^"use client"/);
  assert.doesNotMatch(chart, /recharts|ResponsiveContainer|LineChart/);
  assert.match(chart, /Current delivered price/);
  assert.match(chart, /Lowest recorded/);
  assert.match(chart, /Recorded trend/);
  assert.match(chart, /History period/);
  assert.match(chart, /<svg/);
  assert.doesNotMatch(page, /Good price|Price rating|High price|Average price/);
});

function integrityOffer(id, variantId, retailerId, price, overrides = {}) {
  const row = offer({ id, product_variant_id: variantId, retailer_id: retailerId,
    price, shipping_cost: 0, total_price: price, ...overrides });
  if (String(variantId) === "4566" && row.product_variant) Object.assign(row.product_variant, {
    size_value: 450, display_name: "Chocolate / 450g", variant_key: "chocolate-450g",
  });
  return row;
}

function integrityCard(offers, selectedId) {
  const groups = groupProductOffers(offers);
  const group = groups.find((entry) => entry.offers.some((offer) => String(offer.id) === String(selectedId))) || groups[0];
  return renderToStaticMarkup(React.createElement(loadRetailerOfferCard(selectedId), {
    group, product: productAnalytics, position: 1, comparisons: buildProductOfferComparisons(offers),
  }));
}

test("450g at £32 and a different variant at £94.94 never produce Save £62.94", () => {
  const small = integrityOffer("1", "4566", "4", 32);
  const large = integrityOffer("2", "712", "5", 94.94);
  assert.doesNotMatch(integrityCard([small, large], "1"), /Save £/);
});

test("same confirmed variant across identified retailers retains a £3 saving", () => {
  const offers = [integrityOffer("1", "4566", "4", 32), integrityOffer("2", 4566, 5, 35)];
  assert.match(integrityCard(offers, "1"), /Save £3\.00/);
  assert.match(integrityCard(offers, "1"), /Lowest delivered price/);
});

test("same weight and different flavours do not make variants comparable", () => {
  assert.doesNotMatch(integrityCard([
    integrityOffer("1", "712", "4", 32, { flavour: "Chocolate" }),
    integrityOffer("2", "713", "5", 35, { flavour: "Vanilla" }),
  ], "1"), /Save £/);
});

test("contradictory canonical attributes fail closed for flavour, formulation and pack count", () => {
  for (const patch of [{ flavour_label: "Vanilla" }, { pack_count: 2 }, { product_format: "liquid" },
    { variant_key: "other-formula" }, { size_value: 450 }]) {
    const first = integrityOffer("1", "712", "4", 32);
    const second = integrityOffer("2", "712", "5", 35);
    second.product_variant = { ...second.product_variant, ...patch };
    assert.doesNotMatch(integrityCard([first, second], "1"), /Save £/);
  }
});

test("incomplete delivery, stale/OOS and unresolved competitor identities cannot establish savings", () => {
  const best = integrityOffer("1", "712", "4", 32);
  for (const override of [
    { shipping_cost: null }, { in_stock: false }, { last_checked_at: "2000-01-01T00:00:00Z" },
    { product_variant: null }, { retailer: null }, { retailer_id: null },
    { retailer: { id: "999" } },
  ]) assert.doesNotMatch(integrityCard([best, integrityOffer("2", "712", "5", 35, override)], "1"), /Save £/);
  const unconfirmed = integrityOffer("3", "712", "4", 32, { product_variant: null });
  assert.equal(getResolvedOfferVariantId(unconfirmed), null);
  assert.equal(getSelectedOfferComparison(unconfirmed, buildProductOfferComparisons([unconfirmed])), null);
});

test("equal prices and another offer of the same retailer do not create a saving", () => {
  for (const competitor of [integrityOffer("2", "712", "5", 32), integrityOffer("2", "712", "4", 35)]) {
    assert.doesNotMatch(integrityCard([integrityOffer("1", "712", "4", 32), competitor], "1"), /Save £/);
  }
});

test("malformed and mismatched canonical identities are rejected; numeric/string IDs agree", () => {
  const valid = integrityOffer("1", 712, "4", 32);
  assert.equal(getResolvedOfferVariantId(valid), "712");
  for (const id of [null, undefined, "", "0712", " 712", -1, 1.5, {}, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(getResolvedOfferVariantId({ ...valid, product_variant_id: id }), null);
  }
  for (const patch of [{ id: "713" }, { is_active: false }, { product_id: null }]) {
    assert.equal(getResolvedOfferVariantId({ ...valid, product_variant: { ...valid.product_variant, ...patch } }), null);
  }
});

test("changing the selected chip refreshes badge/savings/price/CTA even when amounts tie", () => {
  const a = integrityOffer("11", "712", "4", 32);
  const b = integrityOffer("12", "713", "4", 32, { flavour: "Vanilla" });
  const offers = [a, b, integrityOffer("13", "712", "5", 35), integrityOffer("14", "713", "5", 30)];
  assert.match(integrityCard(offers, "11"), /Save £3\.00/);
  const changed = integrityCard(offers, "12");
  assert.doesNotMatch(changed, /Save £|Lowest delivered price/);
  assert.match(changed, /\/go\/12\?source=product_offer_list/);
  assert.match(changed, /Selected:.*Vanilla/);
  const contexts = buildProductOfferComparisons(offers);
  assert.equal(getSelectedOfferComparison({ ...a, product_variant_id: "713" }, contexts), null);
  assert.equal(getSelectedOfferComparison(a, contexts, new Date(Date.now() + 2 * 86400_000)), null);
  const events = [];
  const tree = loadRetailerOfferCard("12", events)({
    group: groupProductOffers(offers).find((group) => group.offers.some((offer) => offer.id === "12")),
    product: productAnalytics, position: 1, comparisons: contexts,
  });
  function selectedLink(node) {
    if (!node || typeof node !== "object") return null;
    if (node.type === "a" && node.props.href === "/go/12?source=product_offer_list") return node;
    for (const child of React.Children.toArray(node.props?.children)) {
      const match = selectedLink(child); if (match) return match;
    }
    return null;
  }
  const link = selectedLink(tree); assert.ok(link);
  link.props.onClick(); // Local mock only: no network, navigation or real analytics.
  assert.equal(events[0][0], "retailer_offer_click");
  assert.equal(events[0][1].variant_id, "713");
});

test("default selection uses canonical default/sole IDs, never the cheapest other variant", () => {
  const small = integrityOffer("1", "4566", "4", 32);
  const large = integrityOffer("2", "712", "5", 94.94);
  assert.equal(selectProductPageVariant("12", [small, large], [], null), null);
  assert.equal(selectProductPageVariant("12", [small], [], null).id, "4566");
  const canonical = { ...large.product_variant, is_default: true };
  assert.equal(selectProductPageVariant("12", [small, large], [canonical], null).id, "712");
  assert.equal(selectProductPageVariant("12", [small, large], [], "999"), null);
  assert.equal(selectProductPageVariant("12", [small, large], [], "4566").id, "4566");
});
