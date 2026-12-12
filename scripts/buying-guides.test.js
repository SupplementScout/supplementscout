const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const test = require("node:test");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const root = path.resolve(__dirname, "..");

function load(file, overrides = {}) {
  const modules = new Map();
  function compile(filename) {
    filename = path.resolve(filename);
    if (modules.has(filename)) return modules.get(filename).exports;
    const mod = new Module(filename, module);
    modules.set(filename, mod);
    mod.filename = filename; mod.paths = Module._nodeModulePaths(path.dirname(filename));
    mod.require = (name) => {
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (name === "server-only") return {};
      if (name === "next/link") return { __esModule: true, default: ({ children, href, ...props }) => { const attributes = { ...props }; delete attributes.prefetch; return React.createElement("a", { href, ...attributes }, children); } };
      if (name === "next/cache") return { unstable_cache: (read) => read };
      if (name.endsWith("/supabase")) return { supabase: { from: () => { throw new Error("Unexpected live read in test"); } } };
      if (name.endsWith("/supabaseAdmin")) return { supabaseAdmin: {} };
      if (name.endsWith("/reviewedPreWorkoutFacts.server")) return { loadAppliedPreWorkoutFacts: async () => new Map() };
      if (name.startsWith(".")) {
        const candidate = path.resolve(path.dirname(filename), name);
        for (const extension of [".ts", ".tsx"]) if (fs.existsSync(candidate + extension)) return compile(candidate + extension);
      }
      return Module.prototype.require.call(mod, name);
    };
    const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), { fileName: filename, compilerOptions: {
      esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    } }).outputText;
    mod._compile(output, filename);
    return mod.exports;
  }
  return compile(path.join(root, file));
}
const guides = load("app/lib/buyingGuides.ts");
const buyingSnapshot = require("../app/lib/research/protein-buying-examples-2026-12-06.json");
const contentGrowthFiles = ["app/guides/page.tsx", "app/guides/protein-powder-monthly-cost-uk/page.tsx", "app/guides/clear-whey-vs-regular-whey-value/page.tsx"];

test("Sprint 06 retained exact nutrition reverses the pack-price ordering without a live read", () => {
  const [regular, clear] = buyingSnapshot.rows;
  assert.deepEqual(buyingSnapshot.rows.map(r => [r.productId, r.variantId, r.offerId, r.mappingId]), [[178,735,1536,1722],[338,1020,342,371]]);
  assert.ok(buyingSnapshot.rows.every(r => r.checkedAt === "2026-12-06T10:27:25.32+00:00" && r.packCount === 1 && r.nutrition.nutrition_verified && r.nutrition.unit_pricing_verified));
  const pack = r => Math.round(r.itemPrice * 100) + Math.round(r.delivery * 100);
  const protein = r => r.nutrition.serving_count_verified * r.nutrition.protein_per_serving_g;
  assert.ok(pack(clear) < pack(regular));
  assert.ok(pack(clear) / protein(clear) > pack(regular) / protein(regular));
  assert.equal((pack(clear) / protein(clear) * 25 / 100).toFixed(2), "1.72");
  assert.equal((pack(regular) / protein(regular) * 25 / 100).toFixed(2), "1.35");
  assert.equal((pack(regular) / 72 * 30 / 100).toFixed(2), "35.63");
  assert.equal((pack(regular) / protein(regular) * 750 / 100).toFixed(2), "40.49");
  assert.notEqual((pack(regular) / 72 * 30 / 100).toFixed(2), (pack(regular) / protein(regular) * 750 / 100).toFixed(2));
});

test("Sprint 06 pages render historical prices, exact variant links and accessible metadata without a runtime database", async () => {
  for (const file of contentGrowthFiles) {
    const page = load(file);
    const metadata = await page.generateMetadata();
    const route = "/" + file.replace(/^app\//, "").replace(/\/page.tsx$/, "");
    assert.equal(metadata.alternates.canonical, route);
    assert.deepEqual(metadata.robots, {index:true,follow:true});
    assert.deepEqual((await page.generateMetadata({searchParams:Promise.resolve({utm_source:"qa"})})).robots, {index:false,follow:true});
    const html = renderToStaticMarkup(React.createElement(page.default));
    assert.equal((html.match(/<h1\b/g)||[]).length, 1);
    assert.match(html, /application\/ld\+json/);
    assert.match(html, /affiliate-disclosure/);
    assert.doesNotMatch(html, /href="(?:undefined|#)"|\/go\//);
    if (file !== contentGrowthFiles[0]) {
      assert.match(html, /Historical/);
      assert.match(html, /6 December 2026/);
      assert.match(html, /variant=735/);
      assert.match(html, /<caption/);
      assert.match(html, /scope="row"/);
      assert.match(html, /tabindex="0"/);
    } else {
      const guideHrefs = [...html.matchAll(/href="(\/guides\/[^"?]+)"/g)].map(match => match[1]);
      assert.equal(guideHrefs.length, 22);
      assert.deepEqual(guideHrefs.sort(), fs.readdirSync(path.join(root,"app/guides")).filter(s => fs.existsSync(path.join(root,"app/guides",s,"page.tsx"))).map(slug => `/guides/${slug}`).sort());
    }
  }
});
const flavourFile = "app/guides/protein-flavour-price-differences/page.tsx";
const flavourSnapshot = require("../app/lib/research/protein-flavour-prices-2026-12-07.json");

test("Sprint 07 retained offers preserve exact canonical flavours, packs, source mappings and dated delivery", () => {
  const {rows, retrievedAt} = flavourSnapshot;
  assert.equal(rows.length, 8);
  assert.equal(new Set(rows.map(r => r.offerId)).size, 8);
  assert.equal(new Set(rows.map(r => r.variantId)).size, 7);
  assert.deepEqual(rows.filter(r => r.productId === 178).map(r => r.variantId), [732,1762,734,735]);
  assert.deepEqual([...new Set(rows.filter(r => r.productId === 70).map(r => r.variantId))], [1034,1622,1623]);
  for (const row of rows) {
    assert.equal(row.packCount, 1);
    assert.equal(row.weightG, row.productId === 178 ? 1800 : 684);
    assert.equal(row.slug, row.productId === 178 ? "applied-nutrition-iso-xp-18kg" : "optimum-nutrition-100-plant-protein-684g");
    assert.ok(row.mappingId && row.externalProductId && row.externalVariantId);
    assert.equal(row.retailerGroup, row.retailerId === 3 ? "group:1+3" : "storefront:5");
    assert.equal(row.externalProductId, row.retailerId === 5 ? "193943" : row.productId === 178 ? "1113" : "308");
    if (row.sourceOptions) assert.equal(row.sourceOptions.Flavour, row.flavour);
    else assert.ok(row.sourceUrl.endsWith("/193943/vanilla"));
    assert.ok(Number.isInteger(row.productPence) && row.productPence > 0);
    assert.ok(Number.isInteger(row.shippingPence) && row.shippingPence >= 0);
    assert.equal(row.deliveredPence, row.productPence + row.shippingPence);
    const age = Date.parse(retrievedAt) - Date.parse(row.checkedAt);
    assert.ok(age >= 0 && age <= 86400000);
  }
});

test("Sprint 07 equal within-storefront flavour prices cannot explain the cross-retailer 508p gap", () => {
  const iso = flavourSnapshot.rows.filter(r => r.productId === 178);
  assert.ok(iso.every(r => r.retailerId === 3 && r.productPence === 8153 && r.shippingPence === 399 && r.deliveredPence === 8552));
  assert.equal(Math.max(...iso.map(r => r.deliveredPence)) - Math.min(...iso.map(r => r.deliveredPence)), 0);
  const plant = flavourSnapshot.rows.filter(r => r.productId === 70), sameStore = plant.filter(r => r.retailerId === 3);
  assert.equal(sameStore.length, 3);
  assert.ok(sameStore.every(r => r.productPence === 2699 && r.shippingPence === 399 && r.deliveredPence === 3098));
  const other = plant.find(r => r.retailerId === 5), vanilla = sameStore.find(r => r.flavour === "Vanilla"), chocolate = sameStore.find(r => r.flavour === "Chocolate");
  assert.equal(other.productPence, 2195); assert.equal(other.shippingPence, 395);
  assert.equal(vanilla.deliveredPence - other.deliveredPence, 508);
  assert.equal(chocolate.deliveredPence - other.deliveredPence, 508);
  assert.notEqual(vanilla.checkedAt, other.checkedAt);
  assert.equal(chocolate.deliveredPence - vanilla.deliveredPence, 0);
});

test("Sprint 07 verified release is indexable once in sitemap, with base canonicals and noindex parameters without live data reads", async () => {
  const page = load(flavourFile), metadata = await page.generateMetadata();
  const route = "/guides/protein-flavour-price-differences";
  assert.deepEqual(metadata.robots, {index:true,follow:true});
  for (const params of [{utm_source:"qa"}, {flavour:"vanilla"}, {sort:"price",page:"2"}]) {
    const queryMetadata = await page.generateMetadata({searchParams:Promise.resolve(params)});
    assert.deepEqual(queryMetadata.robots, {index:false,follow:true});
    assert.equal(queryMetadata.alternates.canonical, route);
  }
  assert.equal(metadata.alternates.canonical, route);
  const lifecycle = load("app/lib/indexabilityLifecycle.ts");
  assert.equal(lifecycle.getLifecycleStatus(route), "live_verified");
  assert.equal(lifecycle.isLifecycleSitemapEligible(route), true);
  const html = renderToStaticMarkup(React.createElement(page.default));
  assert.equal((html.match(/<h1\b/g)||[]).length, 1);
  assert.equal((html.match(/<caption\b/g)||[]).length, 2);
  assert.equal((html.match(/role="region"/g)||[]).length, 2);
  assert.equal((html.match(/tabindex="0"/g)||[]).length, 2);
  for (const row of flavourSnapshot.rows) assert.ok(html.includes(`/product/${row.slug}?variant=${row.variantId}`));
  for (const href of ["/guides", "/whey-protein", "/vegan-protein", "/guides/cost-per-25g-protein", "/guides/protein-powder-pack-size-value", "/affiliate-disclosure", "/how-we-compare"]) assert.ok(html.includes(`href="${href}"`));
  for (const phrase of ["Historical", "£85.52", "£5.08", "not simultaneous", "cannot be attributed to flavour alone", "not representative", "not evidence of an actual shopper saving", "do not necessarily represent separately owned businesses"]) assert.ok(html.includes(phrase), phrase);
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.deepEqual(schema['@graph'].map(n => n['@type']), ['WebPage','BreadcrumbList']);
  assert.equal(schema['@graph'][0].url, 'https://www.supplementscout.co.uk'+route);
  assert.doesNotMatch(html, /FAQPage|ratingValue|"@type":"Article"|href="(?:undefined|#)"/);
  const source = fs.readFileSync(path.join(root, flavourFile), "utf8");
  assert.doesNotMatch(source, /use client|fetch\(|supabase|createLifecycleDataLoader|retailer_offer_click/);
  const hub = renderToStaticMarkup(React.createElement(load("app/guides/page.tsx").default));
  assert.equal((hub.match(/href="\/guides\/protein-flavour-price-differences"/g)||[]).length, 1);
  let sitemapReads = 0;
  const sitemap = load("app/sitemap.ts", {"./lib/supabase": {supabase: {from: (table) => {
    assert.equal(table, "products");
    const query = {select: () => query, eq: () => query, is: () => query, not: () => query, order: () => query,
      range: async () => { sitemapReads++; return {data:[],error:null,count:0}; }};
    return query;
  }}}});
  const emitted = await sitemap.default();
  const urls = emitted.map(entry => entry.url);
  assert.equal(urls.filter(url => url === "https://www.supplementscout.co.uk" + route).length, 1);
  assert.equal(urls.filter(url => /\/guides(?:\/|$)/.test(url)).length, 23);
  assert.equal(new Set(urls).size, urls.length);
  assert.equal(sitemapReads, 1, "only the existing empty product-sitemap read is needed");
});

const now = new Date("2026-11-17T12:00:00Z");

const gummyFile = "app/guides/creatine-gummies-vs-powder-cost/page.tsx";
const gummySnapshot = require("../app/lib/research/creatine-gummies-powder-2026-12-09.json");
test("Sprint11 retained observations bind two approved exact gummies and two powders to fresh delivered offers", () => {
  assert.deepEqual(gummySnapshot.rows.map(r => [r.productId,r.variantId,r.weightG,r.servingCount,r.declaredMonohydrateG]), [[506,1798,400,20,3],[1186,3608,450,30,3],[742,799,250,50,5],[793,2919,1000,200,5]]);
  assert.deepEqual(gummySnapshot.rows.slice(0,2).flatMap(r => r.approvedCandidateIds), ["3859","3860","3861","3862","3863","3864"]);
  for (const row of gummySnapshot.rows) {
    assert.equal(row.nutritionStatus,"approved"); assert.equal(row.ingredientForm,"creatine_monohydrate");
    assert.equal(row.packCount,1); assert.ok(row.mappingId && row.offerId && row.retailerId);
    assert.equal(row.deliveredPence,row.productPence+row.shippingPence);
    assert.ok(Number.isInteger(row.shippingPence) && row.shippingPence>=0);
    const age=Date.parse(gummySnapshot.retrievedAt)-Date.parse(row.checkedAt);
    assert.ok(age>=0 && age<=86400000);
  }
  assert.equal(gummySnapshot.sources[0].sha256,"f0ec3fe486c33fc6c56ed393faa54d94c4279f3e0ed6b5a331c4ad15853d6ef0");
  assert.equal(gummySnapshot.sources[0].contextCapturedAt,"2026-08-11T15:47:33.652Z");
  assert.equal(gummySnapshot.sources[1].sha256,"4ae37e5e93055a5ec0cd7557a95ff33ce4c4b70b8f6915921a226ee38000eba8");
  const costs=gummySnapshot.rows.map(r=>r.deliveredPence/(r.servingCount*r.declaredMonohydrateG)*5/100);
  assert.deepEqual(costs.map(n=>n.toFixed(2)),["1.98","1.78","0.28","0.14"]);
  assert.equal((costs[0]/costs[2]).toFixed(1),"7.1");
  assert.notEqual(Number((1.98/0.28).toFixed(3)),Number((costs[0]/costs[2]).toFixed(3)),"ratio must use unrounded costs");
  assert.deepEqual(gummySnapshot.rows.map(r=>Math.ceil(30/r.servingCount)*r.deliveredPence),[4742,3198,1395,2798]);
  assert.deepEqual(gummySnapshot.rows.map(r=>Math.ceil(30/r.servingCount)*r.servingCount-30),[10,0,20,170]);
});

test("Sprint11 guide preserves historical/form/serving limits, exact links and indexability without runtime reads", async () => {
  const page=load(gummyFile), route="/guides/creatine-gummies-vs-powder-cost", metadata=await page.generateMetadata();
  assert.equal(metadata.title,"Creatine Gummies vs Powder: UK Prices and Cost Compared");
  assert.equal(metadata.alternates.canonical,route); assert.deepEqual(metadata.robots,{index:true,follow:true});
  for (const params of [{utm_source:"qa"},{variant:"1798"},{sort:"price",page:"2"}]) {
    const query=await page.generateMetadata({searchParams:Promise.resolve(params)});
    assert.deepEqual(query.robots,{index:false,follow:true}); assert.equal(query.alternates.canonical,route);
  }
  const html=renderToStaticMarkup(React.createElement(page.default));
  assert.equal((html.match(/<h1\b/g)||[]).length,1); assert.equal((html.match(/<caption\b/g)||[]).length,3);
  assert.equal((html.match(/role="region"/g)||[]).length,3); assert.equal((html.match(/tabindex="0"/g)||[]).length,3);
  for (const row of gummySnapshot.rows) assert.ok(html.includes(`/product/${row.slug}?variant=${row.variantId}`));
  for (const phrase of ["Historical observations","9 December 2026","7.1","£1.98","£0.28","£35.57","£47.42","90g","150g","not a daily recommendation","August 2026","not an observed multi-pack basket","not representative","not evidence of actual shopper savings"]) assert.ok(html.includes(phrase),phrase);
  for (const href of ["/creatine","/guides/creatine-pack-size-value","/how-we-compare","/data-freshness","/affiliate-disclosure"]) assert.ok(html.includes(`href="${href}"`));
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.deepEqual(schema['@graph'].map(n=>n['@type']),['WebPage','BreadcrumbList']);
  assert.equal(schema['@graph'][0].url,'https://www.supplementscout.co.uk'+route);
  assert.doesNotMatch(html,/supabase-storage:|source_archive_uri|reviewed_by|FAQPage|AggregateRating|href="(?:undefined|#)"/);
  const source=fs.readFileSync(path.join(root,gummyFile),'utf8');
  assert.doesNotMatch(source,/use client|fetch\(|supabase|createLifecycleDataLoader|getVerifiedCostPer5gCreatine|7\.1/);
  const hub=renderToStaticMarkup(React.createElement(load('app/guides/page.tsx').default));
  assert.equal((hub.match(/href="\/guides\/creatine-gummies-vs-powder-cost"/g)||[]).length,1);
});

test("Sprint11 same-brand result recalculates when the retained observations change", () => {
  const changed={...gummySnapshot,rows:gummySnapshot.rows.map(row=>row.variantId===1798?{...row,productPence:1000,deliveredPence:1399}:row)};
  const page=load(gummyFile,{"../../lib/research/creatine-gummies-powder-2026-12-09.json":changed});
  const html=renderToStaticMarkup(React.createElement(page.default));
  assert.match(html,/4\.2 times the cost/); assert.doesNotMatch(html,/7\.1 times the cost/);
});
const deliveryFile = "app/guides/supplement-prices-including-delivery/page.tsx";
const proteinFile = "app/guides/cost-per-25g-protein/page.tsx";
const researchFile = "app/guides/uk-supplement-price-check-2026-12/page.tsx";

test("dated price research reconciles every retailer observation, spread and denominator", () => {
  const study = require("../app/lib/research/uk-supplement-price-check-2026-12-05.json");
  const groups = study.groups;
  const median = (values) => { const sorted = [...values].sort((a, b) => a - b); const mid = Math.floor(sorted.length / 2); return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2; };
  assert.equal(groups.length, 50);
  assert.equal(new Set(groups.map((group) => group.groupKey)).size, groups.length);
  assert.equal(new Set(groups.map((group) => group.productId)).size, 21);
  assert.equal(new Set(groups.map((group) => group.brand)).size, 10);
  const retailerIds = new Set();
  for (const group of groups) {
    assert.equal(group.groupKey, `${group.productId}:${group.variantId}`);
    assert.ok(group.packCount > 0 && group.sizeValue > 0);
    assert.ok(group.flavourLabel && !/default|standard variant/i.test(group.flavourLabel));
    assert.ok(group.retailerCount >= 2);
    assert.equal(new Set(group.offers.map((offer) => offer.retailerId)).size, group.retailerCount);
    for (const offer of group.offers) {
      retailerIds.add(offer.retailerId);
      assert.notEqual(offer.retailerId, "12", "marketplace seller is not assumed independent");
      assert.ok(Number.isInteger(offer.productPence) && offer.productPence > 0);
      assert.ok(Number.isInteger(offer.shippingPence) && offer.shippingPence >= 0);
      assert.equal(offer.productPence + offer.shippingPence, offer.deliveredPence);
      const age = Date.parse(study.snapshot.eligibilityAt) - Date.parse(offer.checkedAt);
      assert.ok(age >= 0 && age <= 24 * 3_600_000);
      assert.ok(offer.mappingId && offer.externalProductId && offer.externalVariantId);
    }
    assert.equal(group.lowestPence, Math.min(...group.offers.map((offer) => offer.deliveredPence)));
    assert.equal(group.highestPence, Math.max(...group.offers.map((offer) => offer.deliveredPence)));
    assert.equal(group.differencePence, group.highestPence - group.lowestPence);
    assert.equal(group.percentageDifference, group.differencePence / group.lowestPence * 100);
  }
  assert.equal(retailerIds.size, 8);
  assert.equal(groups.reduce((sum, group) => sum + group.offers.length, 0), 110);
  assert.equal(median(groups.map((group) => group.differencePence)), study.summary.medianDifferencePence);
  assert.equal(median(groups.map((group) => group.percentageDifference)), study.summary.medianPercentageDifference);
  assert.equal(groups.filter((group) => group.differencePence >= 500).length, 22);
  assert.equal(groups.filter((group) => group.percentageDifference >= 10).length, 31);
  assert.equal(study.summary.distribution.reduce((sum, bucket) => sum + bucket.count, 0), 50);
});

test("commercial-group sensitivity independently reproduces every retained offer, statistic and denominator", () => {
  const originalPath = path.join(root, "app/lib/research/uk-supplement-price-check-2026-12-05.json");
  const study = JSON.parse(fs.readFileSync(originalPath, "utf8"));
  const derived = require("../app/lib/research/uk-supplement-price-check-2026-12-05-commercial-groups.json");
  const archiveHash = createHash("sha256").update(fs.readFileSync(originalPath)).digest("hex");
  assert.equal(archiveHash, "37d195bfe3eef590803d38b008c40aa8215e9474b3e2d4ab28c544f7876ccf6f", "original archive must remain byte-identical");
  assert.equal(derived.sourceArchiveSHA256, archiveHash);
  assert.equal(derived.sourceSnapshotSHA256, study.sourceSnapshotSHA256);
  const related = (offer) => ["1", "3"].includes(offer.retailerId);
  assert.deepEqual(derived.relationshipCounts, { groups: 50, observations: 110, withRelated: 42, withBoth: 10, onlyRelated: 6 });
  assert.equal(study.groups.filter((g) => g.offers.some(related)).length, 42);
  assert.equal(study.groups.filter((g) => g.offers.some((o) => o.retailerId === "1") && g.offers.some((o) => o.retailerId === "3")).length, 10);
  const excluded = study.groups.filter((g) => g.offers.every(related));
  assert.deepEqual(derived.excludedGroupKeys, excluded.map((g) => g.groupKey));
  assert.equal(excluded.length, 6);
  const expectedRows = [];
  for (const group of study.groups) {
    const combined = group.offers.filter(related).sort((a, b) => a.deliveredPence - b.deliveredPence || Number(a.id) - Number(b.id))[0];
    const retained = [...group.offers.filter((o) => !related(o)), ...(combined ? [combined] : [])];
    if (retained.length < 2) continue;
    const row = derived.groups.find((r) => r.groupKey === group.groupKey);
    assert.ok(row, group.groupKey);
    assert.equal(new Set(row.comparisonGroups.map((o) => o.key)).size, retained.length);
    assert.deepEqual(row.comparisonGroups.map((o) => o.offerId).sort(), retained.map((o) => o.id).sort());
    for (const actual of row.comparisonGroups) {
      const offer = retained.find((o) => o.id === actual.offerId);
      assert.deepEqual(actual, { key: related(offer) ? "related:1+3" : `storefront:${offer.retailerId}`, retainedRetailerId: offer.retailerId, offerId: offer.id, deliveredPence: offer.deliveredPence, checkedAt: offer.checkedAt });
    }
    const prices = retained.map((o) => o.deliveredPence);
    const low = Math.min(...prices), high = Math.max(...prices);
    const lag = (Math.max(...retained.map((o) => Date.parse(o.checkedAt))) - Math.min(...retained.map((o) => Date.parse(o.checkedAt)))) / 3_600_000;
    assert.equal(row.lowestPence, low); assert.equal(row.highestPence, high);
    assert.equal(row.differencePence, high - low);
    assert.equal(row.percentageDifference, (high - low) / low * 100);
    assert.equal(row.checkLagHours, lag);
    expectedRows.push({ ...group, differencePence: high - low, percentageDifference: (high - low) / low * 100, checkLagHours: lag, retained });
  }
  assert.equal(derived.groups.length, expectedRows.length);
  const quantile = (values, q) => { const sorted = [...values].sort((a, b) => a - b), index = (sorted.length - 1) * q; return sorted[Math.floor(index)] + (index % 1) * (sorted[Math.ceil(index)] - sorted[Math.floor(index)]); };
  function verifySummary(rows, summary) {
    const gaps = rows.map((r) => r.differencePence), percentages = rows.map((r) => r.percentageDifference);
    assert.deepEqual(summary, {
      groups: rows.length, products: new Set(rows.map((r) => r.productId)).size, brands: new Set(rows.map((r) => r.brand)).size,
      comparisonGroupObservations: rows.reduce((n, r) => n + r.retained.length, 0),
      medianDifferencePence: quantile(gaps, .5), medianPercentageDifference: quantile(percentages, .5),
      q1Pence: quantile(gaps, .25), q3Pence: quantile(gaps, .75), minimumPence: Math.min(...gaps), maximumPence: Math.max(...gaps),
      atLeast5GBP: gaps.filter((n) => n >= 500).length, atLeast10Percent: percentages.filter((n) => n >= 10).length,
      both5GBPAnd10Percent: rows.filter((r) => r.differencePence >= 500 && r.percentageDifference >= 10).length, zeroDifference: gaps.filter((n) => n === 0).length,
      distribution: [["£0", (n) => n === 0], ["£0.01–£1.99", (n) => n > 0 && n < 200], ["£2–£4.99", (n) => n >= 200 && n < 500], ["£5–£9.99", (n) => n >= 500 && n < 1000], ["£10+", (n) => n >= 1000]].map(([label, predicate]) => ({ label, count: gaps.filter(predicate).length })),
    });
  }
  const onePerProduct = [...new Set(expectedRows.map((r) => r.productId))].map((id) => expectedRows.filter((r) => r.productId === id).sort((a, b) => Number(a.variantId) - Number(b.variantId))[0]);
  verifySummary(expectedRows, derived.summary);
  verifySummary(onePerProduct, derived.sensitivity.oneVariantPerProductLowestVariantId);
  verifySummary(expectedRows.filter((r) => r.checkLagHours <= 6), derived.sensitivity.checkLagAtMost6Hours);
  verifySummary(expectedRows.filter((r) => r.checkLagHours <= 1), derived.sensitivity.checkLagAtMost1Hour);
  assert.deepEqual([...derived.oneVariantPerProductGroupKeys].sort(), onePerProduct.map((r) => r.groupKey).sort());
  assert.equal(derived.summary.groups, 44); assert.equal(derived.summary.products, 19);
  assert.equal(derived.summary.medianDifferencePence, 489); assert.equal(derived.summary.atLeast5GBP, 22);
  assert.equal(derived.sensitivity.oneVariantPerProductLowestVariantId.medianDifferencePence, 373);
  const originalOnePerProduct = [...new Set(study.groups.map((r) => r.productId))].map((id) => study.groups.filter((r) => r.productId === id).sort((a, b) => Number(a.variantId) - Number(b.variantId))[0]);
  assert.equal(originalOnePerProduct.length, 21);
  assert.equal(quantile(originalOnePerProduct.map((r) => r.differencePence), .5), 301);
});

test("research CSV downloads are unchanged sanitized archive projections with scoped static headers", async () => {
  const study = require("../app/lib/research/uk-supplement-price-check-2026-12-05.json");
  const { parse } = require("csv-parse/sync");
  const names = ["uk-supplement-price-check-2026-12-05.csv", "uk-supplement-price-check-2026-12-05-offers.csv"];
  const expectedHashes = ["efd803acb5fa418b44e296c985456ec05322f5bda953ed9fd5912c85a9a2e061", "41a0b0caf0bdd1a413e49bb148501819bbcd263dd3feb4a2f4397683e746ba1e"];
  for (const [i, name] of names.entries()) {
    const original = fs.readFileSync(path.join(root, "docs/research", name));
    const download = fs.readFileSync(path.join(root, "public/research", name));
    assert.deepEqual(download, original);
    assert.equal(createHash("sha256").update(download).digest("hex"), expectedHashes[i]);
    const rows = parse(download, { columns: true, skip_empty_lines: true });
    assert.equal(rows.length, i === 0 ? 50 : 110);
    const observations = study.groups.flatMap((g) => g.offers.map((o) => ({ group: g, offer: o })));
    for (const row of rows) {
      const source = i === 0 ? study.groups.find((g) => g.groupKey === row.groupKey) : observations.find(({ offer }) => offer.id === row.id)?.offer;
      assert.ok(source);
      assert.deepEqual(Object.keys(row).sort(), (i === 0 ? ["groupKey", "productName", "brand", "category", "variantLabel", "flavourLabel", "packCount", "sizeValue", "sizeUnit", "retailerCount", "lowestPence", "highestPence", "differencePence", "percentageDifference", "earliestCheck", "latestCheck", "productUrl"] : ["productId", "variantId", "productName", "flavourLabel", "packCount", "sizeValue", "sizeUnit", "retailerId", "retailer", "id", "mappingId", "externalProductId", "externalVariantId", "productPence", "shippingPence", "deliveredPence", "checkedAt", "sourceUrl"]).sort());
      for (const [key, value] of Object.entries(row)) {
        const expected = i === 1 && !Object.hasOwn(source, key) ? observations.find(({ offer }) => offer.id === row.id).group[key] : source[key];
        assert.equal(value, String(expected), `${row.id || row.groupKey} ${key}`);
        assert.doesNotMatch(value, /^[=+@\t\r]/, "no spreadsheet formula prefix");
        if (key.endsWith("Url")) { const url = new URL(value); assert.equal(url.protocol, "https:"); assert.equal(url.username + url.password + url.hash, ""); for (const param of url.searchParams.keys()) assert.ok(["variant", "sku"].includes(param), param); }
      }
    }
  }
  const config = load("next.config.ts").default;
  const rules = (await config.headers()).filter((r) => r.source.startsWith("/research/"));
  assert.deepEqual(rules.map((r) => r.source), names.map((n) => `/research/${n}`));
  for (const [i, rule] of rules.entries()) {
    const headers = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
    assert.deepEqual(headers, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${names[i]}"`, "X-Robots-Tag": "noindex, follow" });
  }
});

test("research leads with the grouped result, uses approved methodology and preserves secondary archive labels", async () => {
  const page = load(researchFile);
  const html = renderToStaticMarkup(await page.default());
  const approved = "For this comparison, GYM HIGH and Whey Okay were counted as one retailer group. We retained the lowest eligible delivered price for each exact variant and required at least one other retailer group for comparison.";
  const methodology = html.slice(html.indexOf('<section aria-labelledby="methodology"'), html.indexOf('<section aria-labelledby="sample-limits"'));
  assert.ok(methodology.includes(approved));
  assert.equal(html.split(approved).length - 1, 1, "approved method is visible once, without repeated disclosure");
  assert.match(methodology, /Separately named retailers do not necessarily represent separately owned businesses; retailer ownership has not been verified/);
  assert.doesNotMatch(methodology, /<details/);
  const primary = html.slice(html.indexOf('<section aria-labelledby="findings"'), html.indexOf('<section aria-labelledby="storefront-analysis"'));
  assert.match(primary, /44 exact variants/); assert.match(primary, /22 of 44/); assert.match(primary, /£4\.89/); assert.match(primary, /19\.9%/);
  assert.doesNotMatch(primary, /£4\.78|22 of 50/);
  const metadata = await page.generateMetadata();
  assert.match(metadata.title, /44 Exact Variants, £4\.89/);
  assert.match(metadata.description, /44 exact supplement variants, 19 product families and a £4\.89/);
  for (const text of [/Secondary research: the original 50-variant storefront analysis/, /44 \/ 19/, /22 \/ 44 \(50\.0%\)/, /19 \/ £3\.73/, /21 \/ £3\.01/, /£4\.78/, /Northern Ireland, the Highlands or islands/, /unchanged original 50-variant storefront dataset/, /secondary storefront-level data, not a 44-variant grouped CSV/]) assert.match(html, text);
  const comparison = html.slice(html.indexOf('id="analysis-denominators"'), html.indexOf('id="spread-distribution"'));
  assert.match(comparison, /Main: retailer groups.*Secondary: storefronts/s);
  assert.match(comparison, /£4\.89.*£4\.78/s);
  assert.equal((html.match(/href="\/research\/[^\"]+\.csv" download=""/g) || []).length, 2);
  assert.doesNotMatch(html + metadata.title + metadata.description, /commercially connected|commercially related|independent research/i);
  const drafts = fs.readFileSync(path.join(root, "docs/research/Outreach-drafts.en.txt"), "utf8");
  assert.equal(drafts.split(approved).length - 1, 5);
  assert.equal((drafts.match(/SupplementScout Editorial Team/g) || []).length, 5);
  assert.doesNotMatch(drafts, /commercially connected|commercially related|independent research/i);
  const study = require("../app/lib/research/uk-supplement-price-check-2026-12-05.json");
  const grouped = require("../app/lib/research/uk-supplement-price-check-2026-12-05-commercial-groups.json");
  for (const key of study.exampleKeys) assert.equal(grouped.groups.find((r) => r.groupKey === key).differencePence, study.groups.find((r) => r.groupKey === key).differencePence);
});

test("approved research base is indexable and canonical while parameter duplicates remain noindex", async () => {
  const page = load(researchFile), lifecycle = load("app/lib/indexabilityLifecycle.ts");
  const route = "/guides/uk-supplement-price-check-2026-12";
  assert.ok(["launch_approved", "live_verified"].includes(lifecycle.getLifecycleStatus(route)));
  assert.equal(lifecycle.isLifecycleSitemapEligible(route), true);
  for (const params of [{}, { sort: "price" }, { variant: "783" }]) {
    const metadata = await page.generateMetadata({ searchParams: Promise.resolve(params) });
    assert.deepEqual(metadata.robots, { index: Object.keys(params).length === 0, follow: true });
    assert.equal(metadata.alternates.canonical, route);
  }
});

test("research publication adds only two dated contextual source links with unchanged metadata and schema", () => {
  const route = "/guides/uk-supplement-price-check-2026-12";
  for (const [file, result] of [["app/how-we-compare/page.tsx", null], [deliveryFile, { rows: [], error: false }]]) {
    const page = load(file);
    const element = result ? React.createElement(page.DeliveryGuideContent, { result }) : page.default();
    const html = renderToStaticMarkup(element);
    assert.equal(html.split('href="' + route + '"').length - 1, 1);
    assert.match(html, /December 2026 study of delivered-price differences/);
    assert.match(html, /historical sample does not establish current prices|recorded sample, rather than current prices/);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"];
    assert.deepEqual(graph.map((r) => r["@type"]), ["WebPage", "BreadcrumbList"]);
    assert.ok(graph[0].url.endsWith(result ? guides.DELIVERY_GUIDE_PATH : "/how-we-compare"));
  }
  const sitemap = fs.readFileSync(path.join(root, "app/sitemap.ts"), "utf8");
  assert.equal(sitemap.split(route).length - 1, 1);
});

test("research initial HTML contains historical results, complete data and exact buying continuation", async () => {
  const page = load(researchFile);
  const html = renderToStaticMarkup(await page.default());
  assert.match(html, /Historical measurements, not current offers/);
  assert.match(html, /£4\.78/);
  assert.match(html, /22 of 44/);
  assert.match(html, /110 retailer/);
  assert.match(html, /2026-12-05T17:52:08\.824Z/);
  assert.match(html, /\/product\/optimum-nutrition-micronised-creatine-317g\?variant=783/);
  assert.match(html, /\/product\/applied-nutrition-abe-pump-500g\?variant=762/);
  assert.match(html, /\/product\/optimum-nutrition-gold-standard-bcaa-train-sustain-266g\?variant=785/);
  assert.match(html, /too few to support a general conclusion/);
  assert.doesNotMatch(html, /href="\/go\//);
  assert.doesNotMatch(html, /"@type":"(?:Product|Offer|AggregateRating)"/);
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  const source = fs.readFileSync(path.join(root, researchFile), "utf8");
  const reader = fs.readFileSync(path.join(root, "app/lib/ukSupplementPriceResearch.ts"), "utf8");
  assert.doesNotMatch(source + reader, /supabase|\bfetch\s*\(|["']use client["']/);
});

test("research fails closed for an empty or failed archive instead of presenting false findings", async () => {
  const moduleName = "../../lib/ukSupplementPriceResearch";
  const original = load("app/lib/ukSupplementPriceResearch.ts");
  for (const result of [{ error: false, rows: [] }, { error: true, rows: [] }]) {
    const page = load(researchFile, { [moduleName]: { ...original, getUkSupplementPriceResearch: async () => result } });
    await assert.rejects(page.default(), /temporarily unavailable/);
  }
});

test("research does not prefetch live pricing routes and existing guides retain their default navigation", async () => {
  const observed = [];
  const link = { __esModule: true, default: (props) => {
    observed.push({ href: props.href, prefetch: props.prefetch, hasPrefetch: Object.hasOwn(props, "prefetch") });
    const { children, ...attributes } = props; delete attributes.prefetch;
    return React.createElement("a", attributes, children);
  } };
  const page = load(researchFile, { "next/link": link });
  renderToStaticMarkup(await page.default());
  const liveDestinations = observed.filter(({ href }) => /^\/$|^\/search$|^\/(?:product\/|creatine$|pre-workout$|amino-acids$|whey-protein$|deals$|compare$)/.test(href));
  assert.ok(liveDestinations.length >= 10);
  assert.ok(liveDestinations.every(({ prefetch }) => prefetch === false));
  observed.length = 0;
  const { BuyingGuide } = load("app/components/BuyingGuide.tsx", { "next/link": link });
  renderToStaticMarkup(React.createElement(BuyingGuide, { title: "Existing guide", breadcrumb: "Existing", structuredData: {} }, "Existing content"));
  assert.ok(observed.length >= 4);
  assert.ok(observed.every(({ hasPrefetch }) => hasPrefetch === false));
});

function product(target, { nutrition = true, price = 46.99, shipping = 3.99 } = {}) {
  const cnp = target.id === "865";
  const efectiv = target.id === "746";
  return {
    id: target.id, slug: target.slug, name: "Fixture " + target.slug, brand: "Fixture",
    category: target.id === guides.DELIVERY_PRODUCT.id ? "Creatine" : "Whey Protein", image: null,
    product_format: "powder", net_weight_g: target.grams, net_volume_ml: null, unit_count: null, unit_type: null,
    serving_count_verified: cnp ? 35 : 60, serving_size_g: cnp ? 65 : 30,
    protein_per_serving_g: cnp ? 47 : 25, creatine_per_serving_g: null,
    nutrition_verified: true, unit_pricing_verified: true, is_active: true, merged_into_product_id: null, merged_at: null,
    offers: [{
      id: 1, retailer_product_id: 101, price, shipping_cost: shipping, in_stock: true,
      last_checked_at: "2026-11-17T11:00:00Z", url: "https://retailer.example/item",
      retailer: { id: 10, name: "Jon's Supplements", slug: "jon-s-supplements" },
      variant_resolution: "resolved",
      product_variant: {
        id: target.variantId, product_id: target.id, display_name: (target.flavour || "") + " / " + target.grams + "g",
        flavour_label: target.flavour, size_value: target.grams, size_unit: "g", pack_count: 1,
        product_format: "powder", is_active: true,
        nutrition_override: nutrition ? {
          serving_count_verified: cnp ? 35 : efectiv ? 66 : 60, serving_size_g: cnp ? 65 : 30,
          protein_per_serving_g: cnp ? 47 : efectiv ? 27 : 25, nutrition_verified: true, unit_pricing_verified: true,
          source_type: "manufacturer_product_page", source_url: "https://manufacturer.example/label",
          evidence: "Synthetic reviewed-label fixture for exact flavour and pack.",
        } : {},
      },
    }],
  };
}
function deliveryProduct() {
  const row = product(guides.DELIVERY_PRODUCT, { nutrition: false, price: 22.99 });
  row.offers.push({
    ...row.offers[0], id: 2, retailer_product_id: 102, price: 24.99, shipping_cost: 0,
    retailer: { id: 11, name: "6 Pack Supplements", slug: "6-pack-supplements" },
  });
  return row;
}
function html(file, result, time = now) {
  const page = load(file);
  const Component = file === deliveryFile ? page.DeliveryGuideContent : page.ProteinGuideContent;
  return renderToStaticMarkup(React.createElement(Component, { result, now: time }));
}

test("delivery example uses the same reviewed variant, known delivery and exact penny totals", () => {
  const result = guides.deliveryExample([deliveryProduct()], now);
  assert.equal(result.reversed, true);
  assert.deepEqual(result.offers.map((offer) => offer.deliveredPrice.totalPrice), [24.99, 26.98]);
  assert.equal(result.variant.id, "2015");
  assert.equal(result.packLabel, "250g");
});
test("a changed price order is described neutrally, not as the historical reversal", () => {
  const row = deliveryProduct(); row.offers[0].price = 10;
  const result = { rows: [row], error: false };
  assert.equal(guides.deliveryExample(result.rows, now).reversed, false);
  assert.match(html(deliveryFile, result), /do not reverse the item-price order/);
});
test("unknown shipping, stale stock and out-of-stock offers never form a delivery comparison", () => {
  for (const patch of [{ shipping_cost: null }, { in_stock: false }, { last_checked_at: "2026-11-15T00:00:00Z" }, { last_checked_at: null }]) {
    const row = deliveryProduct(); Object.assign(row.offers[0], patch);
    const result = guides.deliveryExample([row], now);
    assert.equal(result.offers.length, 0);
    const rendered = html(deliveryFile, { rows: [row], error: false });
    assert.match(rendered, /No current matched example/);
    assert.doesNotMatch(rendered, /£24\.99|£26\.98/);
  }
});
test("different flavour, size, pack count, parent product and unresolved bindings cannot be combined", () => {
  for (const patch of [{ id: 999 }, { flavour_label: "Other flavour" }, { size_value: 500 }, { pack_count: 2 }, { product_id: 999 }, { is_active: false }]) {
    const row = deliveryProduct(); row.offers[1].product_variant = { ...row.offers[1].product_variant, ...patch };
    assert.equal(guides.deliveryExample([row], now).offers.length, 0);
  }
  const row = deliveryProduct(); row.offers[1].variant_resolution = "unresolved";
  assert.equal(guides.deliveryExample([row], now).offers.length, 0);
});
test("two listings from one retailer do not masquerade as two retailers", () => {
  const row = deliveryProduct(); row.offers[1].retailer = row.offers[0].retailer;
  assert.equal(guides.deliveryExample([row], now).offers.length, 0);
});
test("cached raw examples are rechecked for freshness at every render", () => {
  assert.equal(guides.deliveryExample([deliveryProduct()], now).offers.length, 2);
  const later = new Date("2026-11-18T12:00:00Z");
  assert.equal(guides.deliveryExample([deliveryProduct()], later).offers.length, 0);
  assert.doesNotMatch(html(proteinFile, { rows: [product(guides.PROTEIN_PRODUCTS[0])], error: false }, later), /£50\.98|£0\.85/);
});
test("protein examples use the existing verified denominator and round only the displayed result", () => {
  const row = product(guides.PROTEIN_PRODUCTS[0]);
  const second = product(guides.PROTEIN_PRODUCTS[1], { price: 65.99 });
  second.offers[0].id = 2;
  const rows = [row, second];
  const examples = guides.proteinExamples(rows, now);
  assert.deepEqual(examples.map((example) => example.totalProteinG), [1500, 1782]);
  assert.ok(Math.abs(examples[0].row.costPer25gProtein - 50.98 / 1500 * 25) < 1e-12);
  const rendered = html(proteinFile, { rows, error: false });
  assert.match(rendered, /£0\.85/); assert.match(rendered, /£0\.98/);
  assert.match(rendered, /1,500/); assert.match(rendered, /1,782/);
  assert.match(rendered, /£50\.98.*?1,500.*?25.*?£0\.85/s);
  assert.match(rendered, /different whey isolate products/);
});

test("reviewed protein variants accept an explicitly null unrelated creatine field", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "data/verified/variant-nutrition-reviewed-batch-1-v2.json"), "utf8"));
  for (const [index, target] of guides.PROTEIN_PRODUCTS.entries()) {
    const approved = manifest.changes.find((change) => change.variant_id === target.variantId);
    assert.equal(approved.product_id, target.id);
    const row = product(target, index === 0 ? { price: 81.53 } : { price: 64.99, shipping: 0 });
    row.offers[0].product_variant.nutrition_override = approved.after_nutrition_override;
    assert.equal(approved.after_nutrition_override.creatine_per_serving_g, null);
    const example = guides.proteinExamples([row], now)[0];
    assert.equal(example.nutritionApproved, true);
    const totalProtein = index === 0 ? 1584 : 1782, delivered = index === 0 ? 85.52 : 64.99;
    assert.equal(example.totalProteinG, totalProtein);
    assert.ok(Math.abs(example.row.costPer25gProtein - delivered / totalProtein * 25) < 1e-12);
    assert.match(html(proteinFile, { rows: [row], error: false }), index === 0 ? /£1\.35/ : /£0\.91/);
  }
});
test("product-level verification cannot stand in for exact-flavour nutrition evidence", () => {
  const row = product(guides.PROTEIN_PRODUCTS[0], { nutrition: false });
  const result = guides.proteinExamples([row], now)[0];
  assert.equal(result.nutritionApproved, false);
  assert.equal(result.row.costPer25gProtein, null);
  assert.equal(result.totalProteinG, null);
  const rendered = html(proteinFile, { rows: [row], error: false });
  assert.match(rendered, /Exact-flavour nutrition has not yet been verified/);
  assert.doesNotMatch(rendered, /<dt>Protein per serving|£0\.85/);
});
test("unreviewed, invalid and mismatched nutrition data never produce a protein unit cost", () => {
  for (const patch of [
    { nutrition_verified: false }, { source_url: null }, { evidence: "" },
    { serving_count_verified: 0 }, { serving_size_g: 0 }, { protein_per_serving_g: 100 },
    { protein_per_serving_g: null }, { serving_count_verified: 5 }, { source_type: "retailer_claim" },
    { creatine_per_serving_g: 1000 },
  ]) {
    const row = product(guides.PROTEIN_PRODUCTS[0]);
    Object.assign(row.offers[0].product_variant.nutrition_override, patch);
    assert.equal(guides.proteinExamples([row], now)[0].row.costPer25gProtein, null);
  }
});
test("another flavour cannot inherit the selected flavour's protein facts", () => {
  const row = product(guides.PROTEIN_PRODUCTS[0]);
  row.offers[0].product_variant.flavour_label = "Salted Caramel";
  assert.deepEqual(guides.proteinExamples([row], now), []);
});
test("protein cost stays blank without known delivery even with reviewed nutrition", () => {
  const row = product(guides.PROTEIN_PRODUCTS[0], { shipping: null });
  assert.equal(guides.proteinExamples([row], now)[0].row.costPer25gProtein, null);
  assert.doesNotMatch(html(proteinFile, { rows: [row], error: false }), /£0\.85|<dt>Delivered total/);
});
test("SSR includes full answers, exact variant links, check times and honest empty states", () => {
  const delivery = html(deliveryFile, { rows: [deliveryProduct()], error: false });
  assert.match(delivery, /higher product price can be cheaper after delivery/);
  assert.match(delivery, /\?variant=2015/);
  assert.match(delivery, /dateTime="2026-11-17T11:00:00Z"/);
  assert.match(delivery, /Free-delivery thresholds/);
  assert.match(html(deliveryFile, { rows: [], error: false }), /No current matched example/);
  assert.match(html(proteinFile, { rows: [], error: false }), /No price or protein amount has been estimated/);
  for (const href of ["/how-we-compare", "/deals", "/data-freshness"]) assert.ok(delivery.includes('href="' + href + '"'));
  const protein = html(proteinFile, { rows: [], error: false });
  for (const href of ["/whey-protein", "/whey-isolate", "/compare", "/how-we-compare"]) assert.ok(protein.includes('href="' + href + '"'));
  assert.match(protein, /rounded to the nearest penny/);
});
test("both approved guide bases are indexable with clean canonicals and noindex parameter states", async () => {
  for (const [file, route, title] of [
    [deliveryFile, guides.DELIVERY_GUIDE_PATH, "Supplement Prices Including Delivery: A UK Comparison"],
    [proteinFile, guides.PROTEIN_GUIDE_PATH, "Cost per 25g Protein: Compare UK Whey Prices Fairly"],
  ]) {
    const page = load(file);
    const metadata = await page.generateMetadata();
    assert.equal(metadata.title, title); assert.equal(metadata.alternates.canonical, route);
    assert.deepEqual(metadata.robots, { index: true, follow: true });
    assert.deepEqual((await page.generateMetadata({ searchParams: Promise.resolve({ sort: "price" }) })).robots, { index: false, follow: true });
    const script = html(file, { rows: [], error: false }).match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1];
    const schema = JSON.parse(script);
    assert.deepEqual(schema["@graph"].map((entry) => entry["@type"]), ["WebPage", "BreadcrumbList"]);
    assert.equal(schema["@graph"][0].url, "https://www.supplementscout.co.uk" + route);
    assert.doesNotMatch(script, /Article|FAQPage|ratingValue|datePublished|author/);
  }
});
test("guide failures abort instead of producing a success with missing examples", async () => {
  for (const file of [deliveryFile, proteinFile]) {
    const page = load(file, { "../../lib/buyingGuideData": { getBuyingGuideProducts: async () => ({ rows: [], error: true }) } });
    await assert.rejects(page.default(), /temporarily unavailable/);
  }
});
test("the bounded loader batches product selection and reuses the single strict variant resolver", async () => {
  const calls = [];
  const query = Object.fromEntries(["select", "in", "eq", "is"].map((name) => [name, (...args) => { calls.push([name, ...args]); return query; }]));
  query.limit = async (limit) => { calls.push(["limit", limit]); return { data: [product(guides.PROTEIN_PRODUCTS[0])], count: 1, error: null }; };
  let batches = 0;
  const loader = load("app/lib/buyingGuideData.ts", {
    "./supabase": { supabase: { from: () => query } },
    "./categoryComparisonVariants": { resolveCategoryComparisonVariants: async (rows, options) => { batches++; assert.equal(options.failOnError, true); return rows; } },
  });
  assert.equal((await loader.getBuyingGuideProducts(["one", "two"])).error, false);
  assert.equal(batches, 1); assert.deepEqual(calls.find(([method]) => method === "limit"), ["limit", 3]);
  assert.deepEqual(calls.find(([method]) => method === "in"), ["in", "slug", ["one", "two"]]);
});
test("partial reads, base-query failures and variant-query failures fail closed", async () => {
  for (const response of [{ data: [], count: 1, error: null }, { data: [], count: null, error: null }, { data: null, count: null, error: {} }]) {
    const query = {}; for (const name of ["select", "in", "eq", "is"]) query[name] = () => query;
    query.limit = async () => response;
    const loader = load("app/lib/buyingGuideData.ts", { "./supabase": { supabase: { from: () => query } } });
    assert.deepEqual(await loader.getBuyingGuideProducts(["one"]), { rows: [], error: true });
  }
  const query = {}; for (const name of ["select", "in", "eq", "is"]) query[name] = () => query;
  query.limit = async () => ({ data: [], count: 0, error: null });
  const loader = load("app/lib/buyingGuideData.ts", {
    "./supabase": { supabase: { from: () => query } },
    "./categoryComparisonVariants": { resolveCategoryComparisonVariants: async () => { throw new Error("read failed"); } },
  });
  assert.deepEqual(await loader.getBuyingGuideProducts(["one"]), { rows: [], error: true });
});
test("both approved routes are sitemap eligible exactly once and retain isolated shared caches", () => {
  const registry = load("app/lib/indexabilityLifecycle.ts");
  const sitemap = fs.readFileSync(path.join(root, "app/sitemap.ts"), "utf8");
  for (const route of [guides.DELIVERY_GUIDE_PATH, guides.PROTEIN_GUIDE_PATH]) {
    assert.equal(registry.getLifecycleStatus(route), "live_verified");
    assert.equal(registry.isLifecycleSitemapEligible(route), true);
    assert.equal(sitemap.split(route).length - 1, 1);
  }
  const sources = [deliveryFile, proteinFile].map((file) => fs.readFileSync(path.join(root, file), "utf8"));
  assert.match(sources[0], /"delivery-guide-example-v2"/);
  assert.match(sources[1], /"protein-guide-examples-v3"/);
  assert.ok(sources.every((source) => !source.includes('"use client"') && source.includes("createLifecycleDataLoader")));
  assert.ok(sources.every((source) => !/£(?:22\.99|24\.99|26\.98|50\.98|69\.98)/.test(source)));
});

test("the two distinct products share one loader call and retain their exact variant links", async () => {
  let selectedSlugs, calls = 0;
  const cacheKeys = [];
  const page = load(proteinFile, {
    "../../lib/buyingGuideData": { getBuyingGuideProducts: async (slugs) => { calls++; selectedSlugs = slugs; return { rows: [], error: false }; } },
    "next/cache": { unstable_cache: (read, keys, options) => { cacheKeys.push({ keys, options }); return read; } },
  });
  await page.default();
  assert.equal(calls, 1);
  assert.deepEqual(selectedSlugs, guides.PROTEIN_PRODUCTS.map(target => target.slug));
  assert.notEqual(guides.PROTEIN_PRODUCTS[0].id, guides.PROTEIN_PRODUCTS[1].id);
  assert.notEqual(guides.PROTEIN_PRODUCTS[0].variantId, guides.PROTEIN_PRODUCTS[1].variantId);
  assert.deepEqual(cacheKeys, [{ keys: ["lifecycle-hub-data-v1", guides.PROTEIN_GUIDE_PATH, "protein-guide-examples-v3"], options: { revalidate: 3600, tags: ["lifecycle-hub:" + guides.PROTEIN_GUIDE_PATH] } }]);
});

// TEST ONLY offers at a fixed clock; prices here are not evidence of live availability.
function reviewedProteinRows(prices = [81.53, 64.99], shipping = [3.99, 0]) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "data/verified/variant-nutrition-reviewed-batch-1-v2.json"), "utf8"));
  return guides.PROTEIN_PRODUCTS.map((target, index) => {
    const row = product(target, { price: prices[index], shipping: shipping[index] });
    row.offers[0].product_variant.nutrition_override = structuredClone(manifest.changes.find(c => c.variant_id === target.variantId).after_nutrition_override);
    return row;
  });
}

test("the selected exact pair uses its own reviewed records: 72×22 and 66×27, never powder grams", () => {
  assert.deepEqual(guides.PROTEIN_PRODUCTS, [
    { id: "178", slug: "applied-nutrition-iso-xp-18kg", variantId: "735", flavour: "Vanilla", grams: 1800 },
    { id: "746", slug: "efectiv-nutrition-grass-fed-whey-protein-isolate-2kg", variantId: "1196", flavour: "Strawberry Milkshake", grams: 2000 },
  ]);
  const rows = reviewedProteinRows(), examples = guides.proteinExamples(rows, now);
  assert.deepEqual(examples.map(e => [e.row.verifiedServingCount, e.row.proteinPerServingG, e.totalProteinG]), [[72, 22, 1584], [66, 27, 1782]]);
  assert.deepEqual(examples.map(e => e.row.bestOffer.deliveredPrice.totalPrice), [85.52, 64.99]);
  assert.ok(Math.abs(examples[0].row.costPer25gProtein - 85.52 / 1584 * 25) < 1e-12);
  assert.ok(Math.abs(examples[1].row.costPer25gProtein - 64.99 / 1782 * 25) < 1e-12);
  const rendered = html(proteinFile, { rows, error: false });
  for (const amount of [/£1\.35/, /£0\.91/, /£0\.44/, /1,584/, /1,782/]) assert.match(rendered, amount);
  for (const target of guides.PROTEIN_PRODUCTS) assert.ok(rendered.includes(`href="/product/${target.slug}?variant=${target.variantId}"`));
  assert.match(rendered, /efectiv[^<]*<\/strong> currently costs less/i);
  assert.match(rendered, /not a ranking of the whole UK market/);
  assert.match(rendered, /does not establish better quality, taste, effectiveness or suitability/);
});

test("current delivered prices can reverse or tie the result without changing the nutrition denominator", () => {
  const reversed = html(proteinFile, { rows: reviewedProteinRows([20, 64.99]), error: false });
  assert.match(reversed, /iso-xp[^<]*<\/strong> currently costs less/i);
  const tied = html(proteinFile, { rows: reviewedProteinRows([63.36, 71.28], [0, 0]), error: false });
  assert.match(tied, /same verified cost per 25 g/);
  assert.doesNotMatch(tied, /currently costs less/);
});

test("the comparison uses unrounded unit costs even when displayed prices both round to one pound", () => {
  const rows = reviewedProteinRows([63.36, 71.27], [0, 0]);
  const examples = guides.proteinExamples(rows, now);
  assert.ok(examples[1].row.costPer25gProtein < examples[0].row.costPer25gProtein);
  const rendered = html(proteinFile, { rows, error: false });
  assert.match(rendered, /efectiv[^<]*<\/strong> currently costs less/i);
  assert.match(rendered, /unrounded difference is less than one penny/);
  assert.doesNotMatch(rendered, /difference is £0\.00/);
});

test("either product loses only its own price calculation when shipping, stock or freshness fails", () => {
  for (const index of [0, 1]) for (const patch of [
    { shipping_cost: null }, { in_stock: false }, { last_checked_at: null },
    { last_checked_at: "invalid" }, { last_checked_at: "2026-11-15T11:00:00Z" },
    { last_checked_at: "2026-11-18T11:00:00Z" },
  ]) {
    const rows = reviewedProteinRows(); Object.assign(rows[index].offers[0], patch);
    const examples = guides.proteinExamples(rows, now);
    assert.equal(examples[index].row.costPer25gProtein, null);
    assert.ok(examples[1 - index].row.costPer25gProtein > 0);
    const rendered = html(proteinFile, { rows, error: false });
    assert.equal((rendered.match(/<dt>Cost per 25 g protein<\/dt>/g) || []).length, 1);
    assert.doesNotMatch(rendered, /currently costs less|same verified cost/);
  }
});

test("two stale offers retain the method without any stale price or invented ranking", () => {
  const rows = reviewedProteinRows();
  for (const row of rows) row.offers[0].last_checked_at = "2026-11-15T11:00:00Z";
  const rendered = html(proteinFile, { rows, error: false });
  assert.match(rendered, /delivered pack price ÷ total verified protein/);
  assert.doesNotMatch(rendered, /£85\.52|£64\.99|£1\.35|£0\.91|currently costs less|same verified cost/);
  assert.equal((rendered.match(/No fresh in-stock offer with known delivery/g) || []).length, 2);
});

test("changed product, slug, variant, flavour, pack or unresolved mapping cannot become a selected example", () => {
  for (const index of [0, 1]) {
    for (const patch of [{ id: "999" }, { slug: "wrong-product" }, { is_active: false }, { merged_at: "2026-11-01" }, { merged_into_product_id: "999" }]) {
      const rows = reviewedProteinRows(); Object.assign(rows[index], patch);
      assert.equal(guides.proteinExamples(rows, now).length, 1);
    }
    for (const patch of [{ id: "999" }, { product_id: "999" }, { flavour_label: "Other" }, { size_value: 500 }, { size_unit: "kg" }, { pack_count: 2 }, { is_active: false }]) {
      const rows = reviewedProteinRows(); Object.assign(rows[index].offers[0].product_variant, patch);
      assert.equal(guides.proteinExamples(rows, now).length, 1);
    }
    const rows = reviewedProteinRows(); rows[index].offers[0].variant_resolution = "unresolved";
    assert.equal(guides.proteinExamples(rows, now).length, 1);
    assert.doesNotMatch(html(proteinFile, { rows, error: false }), /currently costs less|same verified cost/);
  }
});

test("missing, unreviewed, malformed and other-pack provenance cannot be priced as the selected nutrition", () => {
  for (const index of [0, 1]) {
    for (const patch of [{ nutrition_verified: false }, { serving_count_verified: null }, { source_type: "retailer_claim" }, { source_url: "http://manufacturer.example/old" }, { source_url: null }, { evidence: "old" }, { serving_count_verified: 5 }, { protein_per_serving_g: null }, { protein_per_serving_g: 1000 }]) {
      const rows = reviewedProteinRows(); Object.assign(rows[index].offers[0].product_variant.nutrition_override, patch);
      assert.equal(guides.proteinExamples(rows, now)[index].row.costPer25gProtein, null, JSON.stringify({ index, patch }));
      assert.doesNotMatch(html(proteinFile, { rows, error: false }), /currently costs less|same verified cost/);
    }
    const rows = reviewedProteinRows(); rows[index].offers[0].product_variant.nutrition_override = structuredClone(rows[1 - index].offers[0].product_variant.nutrition_override);
    assert.equal(guides.proteinExamples(rows, now)[index].row.costPer25gProtein, null);
    rows[index].offers[0].product_variant.nutrition_override = {};
    assert.equal(guides.proteinExamples(rows, now)[index].row.costPer25gProtein, null);
  }
});

test("the lowest current known delivered price wins within a variant and OOS cannot undercut it", () => {
  const rows = reviewedProteinRows(), offer = rows[0].offers[0];
  rows[0].offers.push({ ...offer, id: 2, retailer: { id: 11, name: "Fixture alternate", slug: "fixture-alternate" }, price: 80, shipping_cost: 1 });
  rows[0].offers.push({ ...offer, id: 3, price: 1, shipping_cost: 0, in_stock: false });
  rows[0].offers.push({ ...offer, id: 4, price: 2, shipping_cost: null });
  const example = guides.proteinExamples(rows, now)[0];
  assert.equal(example.row.bestOffer.id, "2");
  assert.equal(example.row.bestOffer.deliveredPrice.totalPrice, 81);
  assert.ok(Math.abs(example.row.costPer25gProtein - 81 / 1584 * 25) < 1e-12);
});

module.exports = { load, product, deliveryProduct, guides, now, html, deliveryFile, proteinFile };

test("Sprint 12 renders the approved dated powder study and serves its exact sealed public evidence", async () => {
  const slug = "uk-creatine-monohydrate-powder-price-study";
  const route = "/guides/" + slug;
  const file = "app" + route + "/page.tsx";
  const disk = path.join(root, "public/research", slug);
  const download = "/research/" + slug + "/";
  const stats = require(path.join(disk, "statistics.json"));
  const snapshot = require(path.join(root, "app" + route, "snapshot.json"));
  const { parse } = require("csv-parse/sync");
  const rows = parse(fs.readFileSync(path.join(disk, "eligible-variants.csv")), { columns: true });
  const offers = parse(fs.readFileSync(path.join(disk, "eligible-offers.csv")), { columns: true });
  assert.equal(snapshot.at, "2026-12-11T12:48:22.440Z");
  assert.equal(stats.counts.powders, 13);
  assert.equal(stats.counts.mix_in_powders, 12);
  assert.equal(rows.length, 17);
  assert.equal(offers.length, 21);
  assert.equal(offers.some((offer) => offer.observation_id === "6071"), false);
  assert.ok(offers.some((offer) => offer.variant_id === "4614" && offer.observation_id === "4612"));
  assert.deepEqual(stats.gaps.map((group) => group.gap_pence), [857, 506, 506]);
  for (const row of snapshot.rows) {
    const approved = rows.find((r) => Number(r.variant_id) === row.id);
    const exact = new URL(approved.product_url);
    assert.equal(exact.pathname + exact.search, row.href);
    assert.equal(Number(approved.declared_servings), row.servings);
    assert.equal(Number(approved.declared_monohydrate_mg_per_serving), row.monohydrateMg);
    assert.equal(Number(approved.delivered_pence), row.deliveredPence);
    assert.equal(Number(approved.cost_per_5g_monohydrate_gbp), row.per5g);
  }

  const sealed = fs.readFileSync(path.join(disk, "files.sha256"), "utf8").trim().split(/\r?\n/);
  assert.equal(sealed.length, 10);
  for (const entry of sealed) {
    const [hash, name] = entry.split("  ");
    const bytes = fs.readFileSync(path.join(disk, name));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), hash, name);
    assert.doesNotMatch(bytes.toString(), /supabase-storage:\/\/|source_archive_uri|service_role|bg_ref=|sca_ref=|camref:|campid=/i);
  }

  const page = load(file);
  const base = await page.generateMetadata();
  assert.equal(base.alternates.canonical, route);
  assert.deepEqual(base.robots, { index: true, follow: true });
  for (const searchParams of [{ utm_source: "test" }, { variant: "4933" }, { page: "2" }]) {
    const params = await page.generateMetadata({ searchParams: Promise.resolve(searchParams) });
    assert.equal(params.alternates.canonical, route);
    assert.deepEqual(params.robots, { index: false, follow: true });
  }
  const html = renderToStaticMarkup(React.createElement(page.default));
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.equal((html.match(/<figure\b/g) || []).length, 2);
  assert.equal((html.match(/role="region"[^>]*tabindex="0"/gi) || []).length, 2);
  for (const value of ["£0.35", "£0.19–£0.91", "£13.64", "£18.98", "£8.57", "£5.06", "£8.99", "6 hours 42 minutes"]) {
    assert.ok(html.includes(value), value);
  }
  for (const row of snapshot.rows) assert.ok(html.includes('href="' + row.href + '"'), row.id);
  for (const entry of sealed) assert.ok(html.includes('href="' + download + entry.split("  ")[1] + '"'), entry);
  assert.match(html, /"@type":"Dataset"/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, file), "utf8"), /use client|getVerifiedCostPer5gCreatine|supabase|fetch\(/);
});

test("dated protein price study reconciles its public evidence and lifecycle", async () => {
  const slug = "protein-powder-price-vs-value-study";
  const route = "/guides/" + slug;
  const disk = path.join(root, "public/research", slug);
  const download = "/research/" + slug + "/";
  const read = name => JSON.parse(fs.readFileSync(path.join(disk, name), "utf8"));
  const stats = read("statistics.json");
  const data = read("dataset.json");
  const clean = read("screening.json");
  const snapshot = require(path.join(root, "app" + route, "snapshot.json"));
  const { parse } = require("csv-parse/sync");
  const csv = parse(fs.readFileSync(path.join(disk, "eligible-variants.csv")), { columns: true });
  assert.equal(csv.length, 24);
  assert.equal(data.length, 24);
  assert.equal(clean.filter(row => !row.eligible).length, 48);
  assert.equal(stats.brands, 6);
  assert.equal(stats.families, 7);
  assert.equal(stats.sameVariantGroupPairs, 0);
  assert.equal(stats.manufacturerServingCountOnly, 18);
  assert.deepEqual(stats.reasons, { DIRECT_CHECK_OLDER_THAN_24H: 10, FRESH_MARKETPLACE_ONLY: 10, MISSING_DECLARED_SERVINGS: 28 });
  for (const row of data) {
    const match = csv.find(v => Number(v.variantId) === row.variantId);
    assert.equal(Number(match.deliveredPence), row.itemPence + row.deliveryPence);
    assert.equal(row.servings * row.declaredProteinPerServingG, row.declaredProteinPerPackG);
    assert.equal(Number(match.costPer25Gbp), row.deliveredPence * 25 / (100 * row.declaredProteinPerPackG));
  }
  for (const example of snapshot.rows) {
    const row = data.find(v => v.variantId === example.id);
    const exact = new URL(row.productUrl);
    assert.equal(example.href, exact.pathname + exact.search);
    assert.equal(example.per25, row.costPer25Gbp);
  }
  for (const entry of fs.readFileSync(path.join(disk, "files.sha256"), "utf8").trim().split(/\r?\n/)) {
    const [digest, name] = entry.split("  ");
    const bytes = fs.readFileSync(path.join(disk, name));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), digest, name);
    assert.doesNotMatch(bytes.toString(), /supabase-storage:\/\/|reviewed_by|retailerProductId|source_archive_uri|candidate_fingerprint|service_role|C:\\Projects/i);
  }
  const page = load("app" + route + "/page.tsx");
  const metadata = await page.generateMetadata();
  assert.deepEqual(metadata.robots, { index: true, follow: true });
  assert.equal(metadata.alternates.canonical, route);
  assert.equal((await page.generateMetadata({ searchParams: Promise.resolve({ from: "test" }) })).robots.index, false);
  const markup = renderToStaticMarkup(React.createElement(page.default));
  for (const value of ["£28.69", "£2.23", "£0.81", "£45.17", "23.77%", "63.4%", "£1.35", "17:03:15", "01:38:01"]) assert.ok(markup.includes(value), value);
  assert.match(markup, /"@type":"Article"/);
  assert.match(markup, /"@type":"Dataset"/);
  assert.match(markup, /id="methodology"/);
  assert.ok(markup.includes(download + "eligible-variants.csv"));
  assert.ok(markup.includes(download + "charts.html"));
  assert.doesNotMatch(fs.readFileSync(path.join(root, "app" + route + "/page.tsx"), "utf8"), /\bsupabase\b|\bfetch\(/);
});


test("pre-workout shopping study reconciles the public extracts, claims and lifecycle", async () => {
  const slug = "uk-pre-workout-price-per-serving-study";
  const route = "/guides/" + slug;
  const disk = path.join(root, "public", "research", slug);
  const read = name => JSON.parse(fs.readFileSync(path.join(disk, name), "utf8"));
  const data = read("dataset.json");
  const stats = read("statistics.json");
  const snapshot = require(path.join(root, "app" + route, "snapshot.json"));
  const { parse } = require("csv-parse/sync");
  assert.equal(data.rows.length, 75);
  assert.equal(data.offers.length, 95);
  assert.equal(parse(fs.readFileSync(path.join(disk, "eligible-variants.csv"))).length, 76);
  assert.equal(parse(fs.readFileSync(path.join(disk, "eligible-offers.csv"))).length, 96);
  assert.deepEqual(snapshot.statistics, stats);
  assert.equal(stats.sameVariantMedianGapPence, 532);
  assert.equal(stats.cheapestSellerChanged, 4);
  assert.equal(stats.flavourGroupsWithVariation, 2);
  for (const example of snapshot.examples) {
    const row = data.rows.find(value => value.variantId === example.variantId);
    assert(example.href.endsWith("?variant=" + row.variantId));
    assert.equal(example.costPerServing, row.selectedOffer.deliveredPence / (100 * row.servings));
  }
  execFileSync(process.execPath, [path.join(disk, "reproduce.mjs")], { stdio: "pipe" });
  for (const line of fs.readFileSync(path.join(disk, "files.sha256"), "utf8").trim().split(/\r?\n/)) {
    const [hash, name] = line.split("  ");
    const bytes = fs.readFileSync(path.join(disk, name));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), hash);
    assert.doesNotMatch(bytes.toString(), /supabase-storage:\/\/|reviewed_by|candidate_fingerprint|service_role|C:\\Projects/i);
  }
  const file = "app" + route + "/page.tsx";
  const page = load(file);
  const metadata = await page.generateMetadata();
  assert.deepEqual(metadata.robots, { index: true, follow: true });
  assert.equal(metadata.alternates.canonical, route);
  assert.equal((await page.generateMetadata({ searchParams: Promise.resolve({ preview: "x" }) })).robots.index, false);
  const markup = renderToStaticMarkup(React.createElement(page.default));
  for (const value of ["£0.50", "£1.68", "£0.89", "£0.99", "£5.32", "20:11:06", "19:34:05"]) assert.ok(markup.includes(value), value);
  assert.match(markup, /"@type":"Article"/);
  assert.match(markup, /"@type":"Dataset"/);
  assert.match(markup, /id="methodology"/);
  assert.match(markup, /tabindex="0"/);
  assert.ok(markup.includes("/research/" + slug + "/charts.html"));
  assert.ok(markup.includes("/research/" + slug + "/eligible-variants.csv"));
  assert.doesNotMatch(fs.readFileSync(path.join(root, file), "utf8"), /\bsupabase\b|\bfetch\(/);
});

test("Protein Bars case study reconciles all six pairs and public evidence without live reads", async () => {
  const slug = "protein-bars-single-vs-box-price-study";
  const route = "/guides/" + slug;
  const file = "app" + route + "/page.tsx";
  const data = require(path.join(root, "app" + route, "snapshot.json"));
  const disk = path.join(root, "public", "research", slug);
  const csv = fs.readFileSync(path.join(disk, "matched-pairs.csv"), "utf8");
  const chart = fs.readFileSync(path.join(disk, "charts.html"), "utf8");
  const entries = require("csv-parse/sync").parse(csv, { columns: true });
  assert.equal(data.family, "PER4M Protein Bars");
  assert.equal(data.rows.length, 6);
  assert.equal(new Set(data.rows.map(row => row.flavour)).size, 6);
  assert.equal(entries.length, 6);
  for (const [i, row] of data.rows.entries()) {
    const record = entries[i];
    assert.equal(row.barWeightG, 62);
    assert.equal(row.boxCount, 12);
    assert.equal(record.flavour, row.flavour);
    assert.equal(Number(record.box_bar_count), row.boxCount);
    assert.equal(Number(record.bar_weight_g), row.barWeightG);
    assert.equal(record.manufacturer_flavour_page, row.manufacturerUrl);
    assert.match(row.manufacturerUrl, /^https:\/\/per4mbetter\.com\/products\//);
    for (const [kind, offer] of [["single", row.single], ["box", row.box]]) {
      const age = Date.parse(data.observedAt) - Date.parse(offer.checkedAt);
      assert.ok(age >= 0 && age < 24 * 60 * 60 * 1000);
      assert.ok(offer.path.endsWith("?variant=" + offer.variantId));
      assert.deepEqual([record[kind + "_variant_id"], record[kind + "_retailer"], record[kind + "_observed_at"]], [offer.variantId, offer.retailer, offer.checkedAt]);
      assert.equal(Math.round(Number(record[kind + "_item_gbp"]) * 100), offer.itemPence);
      assert.equal(Math.round(Number(record[kind + "_delivery_gbp"]) * 100), offer.deliveryPence);
    }
    assert.notEqual(row.single.retailer, row.box.retailer);
    const single = row.single.itemPence + row.single.deliveryPence;
    const box = row.box.itemPence + row.box.deliveryPence;
    assert.deepEqual([single, box, box - single], [799, 2894, 2095]);
    assert.equal(((1 - box / (12 * single)) * 100).toFixed(1), "69.8");
    assert.equal(((1 - row.box.itemPence / (12 * row.single.itemPence)) * 100).toFixed(1), "30.7");
  }
  const page = load(file);
  const metadata = await page.generateMetadata();
  assert.equal(metadata.alternates.canonical, route);
  assert.deepEqual(metadata.robots, { index: true, follow: true });
  assert.deepEqual((await page.generateMetadata({ searchParams: Promise.resolve({ preview: "1" }) })).robots, { index: false, follow: true });
  const markup = renderToStaticMarkup(React.createElement(page.default));
  for (const text of ["£7.99", "£28.94", "£2.41", "£20.95", "69.8%", "30.7%", "19:34:05", "21:31:08", "09:42:57"]) assert.ok(markup.includes(text), text);
  for (const link of ["/protein-bars", data.rows[0].single.path, data.rows[0].box.path, "/affiliate-disclosure", "/research/" + slug + "/matched-pairs.csv", "/research/" + slug + "/charts.html"]) assert.ok(markup.includes(link), link);
  assert.match(markup, /id="methodology"/);
  assert.match(markup, /tabindex="0"/);
  assert.match(markup, /"@type":"Article"/);
  assert.match(markup, /"@type":"Dataset"/);
  assert.match(chart, /<figcaption>Delivered cost per bar/);
  assert.match(chart, /£7\.99 per bar[\s\S]*£2\.41 per bar/);
  for (const output of [markup, csv, chart]) assert.doesNotMatch(output, /supabase-storage:|candidate_fingerprint|reviewed_by|service_role|C:[/\\]Projects/i);
  assert.doesNotMatch(fs.readFileSync(path.join(root, file), "utf8"), /use client|\bsupabase\b|\bfetch\s*\(/);
  const hub = renderToStaticMarkup(React.createElement(load("app/guides/page.tsx").default));
  assert.equal(hub.split('href="' + route + '"').length - 1, 1);
});

test("Magnesium study reconciles two historical shopping examples with four public observations", async () => {
  const slug = "magnesium-supplement-price-study";
  const route = "/guides/" + slug;
  const publicPath = "/research/" + slug;
  const file = "app" + route + "/page.tsx";
  const snapshot = require(path.join(root, "app" + route, "snapshot.json"));
  const base = path.join(root, "public", "research", slug);
  const csv = fs.readFileSync(path.join(base, "observations.csv"), "utf8");
  const chart = fs.readFileSync(path.join(base, "charts.html"), "utf8");
  const rows = require("csv-parse/sync").parse(csv, { columns: true });
  const offers = [...snapshot.sameVariant, ...snapshot.packSizes];
  assert.deepEqual(offers.map(row => row.variantId), ["85", "85", "4584", "4585"]);
  assert.deepEqual(offers.map(row => row.packCount), [60, 60, 60, 120]);
  assert.deepEqual(offers.map(row => row.unit), ["capsule", "capsule", "tablet", "tablet"]);
  assert.deepEqual(snapshot.sameVariant.map(row => row.group), ["GYM HIGH / Whey Okay", "6 Pack Supplements"]);
  assert.equal(snapshot.packSizes[0].retailer, snapshot.packSizes[1].retailer);
  assert.equal(rows.length, 4);
  const epoch = Date.parse(snapshot.snapshotAt);
  for (const [i, offer] of offers.entries()) {
    const row = rows[i];
    const age = epoch - Date.parse(offer.checkedAt);
    assert.ok(age >= 0 && age < 86400000);
    assert.ok(offer.productPath.endsWith("?variant=" + offer.variantId));
    assert.deepEqual([row.public_variant_id, row.retailer, row.retailer_group, row.observed_at_utc,
      Number(row.physical_pack_count), row.physical_unit, row.identity_source_url],
    [offer.variantId, offer.retailer, offer.group, offer.checkedAt, offer.packCount, offer.unit, offer.identityUrl]);
    assert.deepEqual([Number(row.item_gbp), Number(row.delivery_gbp), Number(row.delivered_gbp)],
    [offer.itemPence / 100, offer.deliveryPence / 100, (offer.itemPence + offer.deliveryPence) / 100]);
    assert.equal(row.delivered_per_physical_unit_gbp, ((offer.itemPence + offer.deliveryPence) / 100 / offer.packCount).toFixed(8));
    assert.equal(row.product_url, "https://www.supplementscout.co.uk" + offer.productPath);
  }
  assert.deepEqual(offers.map(offer => offer.itemPence + offer.deliveryPence), [1286, 1498, 1597, 2267]);
  assert.equal(((1 - (2267 / 120) / (1597 / 60)) * 100).toFixed(2), "29.02");
  assert.equal((1597 / 60).toFixed(1), "26.6");
  assert.equal((2267 / 120).toFixed(1), "18.9");

  const page = load(file);
  const metadata = await page.generateMetadata();
  assert.equal(metadata.alternates.canonical, route);
  assert.deepEqual(metadata.robots, { index: true, follow: true });
  assert.deepEqual((await page.generateMetadata({ searchParams: Promise.resolve({ anything: "1" }) })).robots, { index: false, follow: true });
  const markup = renderToStaticMarkup(React.createElement(page.default));
  for (const value of ["\u00a312.86", "\u00a314.98", "\u00a32.12", "\u00a31.00", "\u00a315.97", "\u00a322.67", "\u00a36.70", "29.02%", "26.6p", "18.9p", "18:14:41", "19:34:05", "01:36:07"]) assert.ok(markup.includes(value), value);
  for (const link of ["/magnesium", "/affiliate-disclosure", "/guides/supplement-prices-including-delivery", publicPath + "/observations.csv", publicPath + "/charts.html", ...offers.map(offer => offer.productPath)]) assert.ok(markup.includes(link), link);
  assert.match(markup, /id="methodology"/);
  assert.match(markup, /tabindex="0"/);
  assert.match(markup, /scope="row"/);
  assert.match(markup, /"@type":"Article"/);
  assert.match(markup, /"@type":"Dataset"/);
  assert.match(chart, /<figcaption>Upfront cost of buying one pack/);
  for (const value of ["&pound;12.86", "&pound;14.98", "&pound;15.97", "&pound;22.67"]) assert.ok(chart.includes(value), value);
  for (const source of [markup, csv, chart]) assert.doesNotMatch(source, /supabase-storage:|candidate_fingerprint|reviewed_by|service_role|C:[/\\]Projects/i);
  assert.doesNotMatch(fs.readFileSync(path.join(root, file), "utf8"), /use client|\bsupabase\b|\bfetch\s*\(/);
  const hub = renderToStaticMarkup(React.createElement(load("app/guides/page.tsx").default));
  assert.equal(hub.split('href="' + route + '"').length - 1, 1);
});
