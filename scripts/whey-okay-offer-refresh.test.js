const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  classifyExistingOffers,
  confirmedSeasonalPricesAllowed,
  qualifySeasonalPricePair,
} = require("./lib/retailer-offer-sync/classifier");
const {
  buildExistingOfferUpdatePlan,
} = require("./lib/retailer-offer-sync/existing-offer-plan");
const {
  assertConfirmedPriceRegistrationWindow,
  createSequentialExecutionProgress,
} = require("./lib/retailer-offer-sync/sequential-execution-progress");
const {
  RefreshError,
  approvedManifestCoverage,
  authorizeReviewedMassOos,
  balancedExecutionBatches,
  changeSummary,
  confirmMappedFeedScope,
  deliveredTotalForSourcePrice,
  guardrailsFor,
  hasBlockingControls,
  blockingControlSummary,
  loadImmutablePreflight,
  loadManifest,
  loadReviewedMassOosManifest,
  mappedFeedConfirmation,
  parseArgs,
  registrationRequest,
  runWithDiagnostic,
  seasonalFeedQuotes,
  sealImmutablePreflight,
  sourceCapturedAt,
  sourceHealth,
  safeUpdateDisabled,
  validationRequest,
} = require("./whey-okay-offer-refresh");

test("Whey Okay accepts only an unset or explicitly disabled legacy SAFE_UPDATE setting", () => {
  for (const value of [null, undefined, "", "  ", "0", "false", "FALSE", "off"]) assert.equal(safeUpdateDisabled(value), true);
  for (const value of ["1", "true", "on", "enabled"]) assert.equal(safeUpdateDisabled(value), false);
});

test("Whey Okay binds its protected parent expiry to the first executable price transition", t => {
  const now = Date.parse("2026-12-14T22:00:00Z");
  t.mock.method(Date, "now", () => now);
  const scheduled = { source_key: "21:22", price_valid_until: "2026-12-14T22:05:00Z" };
  const held = { source_key: "31:32", price_valid_until: "2026-12-14T22:01:00Z" };
  const run = {
    spec: { environment: "PRODUCTION", ref: "test-project", identity: "test-database" },
    feed: { rows: [scheduled, held], semantic_fingerprint: "a".repeat(64) },
    capturedAt: "2026-12-14T22:00:00Z",
    manifest: [],
    manifestFingerprint: "b".repeat(64),
    approvedManifestSha256: "c".repeat(64),
    head: "d".repeat(40),
    artifacts: [{
      artifact_fingerprint: "e".repeat(64),
      rows: [{ external_product_id: "21", external_variant_id: "22" }],
    }],
  };
  assert.equal(registrationRequest(run).expires_at, "2026-12-14T22:05:00.000Z");
  scheduled.price_valid_until = "2026-12-14T22:24:00Z";
  assert.equal(registrationRequest(run).expires_at, "2026-12-14T22:14:00.000Z");
  scheduled.price_valid_until = "2026-12-14T22:00:00Z";
  assert.throws(() => registrationRequest(run), { code: "SOURCE_PRICE_WINDOW_EXPIRED" });
});

test("Whey Okay two-capture confirmation rejects a changed price boundary at the same price", () => {
  const records = [{ source_key: "21:22", offer: { id: "456" } }];
  const row = {
    source_key: "21:22",
    price: "9.50",
    in_stock: true,
    url: "https://wheyokay.com/example-21-p.asp",
    shipping_cost: "3.99",
    feed_shipping_cost: "3.99",
  };
  const first = mappedFeedConfirmation(records, [{ ...row, price_valid_until: "2026-12-14T22:05:00Z" }]);
  const second = mappedFeedConfirmation(records, [{ ...row, price_valid_until: "2026-12-14T22:10:00Z" }]);
  assert.throws(() => confirmMappedFeedScope(first, second), { code: "SOURCE_SCOPE_DRIFT" });

  const priceTerms = { regular_price: "19.00", sale_price: "9.50", starts_at: "2026-12-14T12:00:00Z", ends_at: "2026-12-14T22:05:00Z" };
  const withTerms = { ...row, price_valid_until: priceTerms.ends_at, price_terms: priceTerms };
  const sealed = mappedFeedConfirmation(records, [withTerms]);
  assert.equal(confirmMappedFeedScope(sealed, mappedFeedConfirmation(records, [structuredClone(withTerms)])), true);
  for (const change of [{ regular_price: "20.00" }, { starts_at: "2026-12-14T13:00:00Z" }]) {
    const changed = mappedFeedConfirmation(records, [{ ...withTerms, price_terms: { ...priceTerms, ...change } }]);
    assert.throws(() => confirmMappedFeedScope(sealed, changed), { code: "SOURCE_SCOPE_DRIFT" });
  }
});

test("Whey Okay shares the seasonal quote rules and requires native delivery evidence", () => {
  const profile = { retailer_id: 3, retailer_slug: "whey-okay" };
  assert.equal(confirmedSeasonalPricesAllowed(profile, "production", []), false);
  assert.equal(confirmedSeasonalPricesAllowed(profile, "production", ["20261215021500_enable_whey_okay_seasonal_price_evidence"]), true);
  assert.equal(confirmedSeasonalPricesAllowed(profile, "staging", ["20261215021500_enable_whey_okay_seasonal_price_evidence"]), false);

  const target = { offer_id: "456", external_product_id: "21", external_variant_id: "22", price: "30.00", shipping_cost: "3.99", in_stock: true };
  const source = { source_key: "21:22", external_product_id: "21", external_variant_id: "22",
    price: "15.00", price_terms: { regular_price: "30.00", sale_price: "15.00" },
    feed_shipping_cost: "3.99", url: "https://wheyokay.com/example-21-p.asp", in_stock: true };
  const quotes = row => seasonalFeedQuotes({ rows: [row] }, [{ target }]);
  const [sale] = quotes(source);
  const [regular] = quotes({ ...source, price: "30.00" });
  const before = { ...target, source_identity_sha256: sale.identity_sha256 };
  assert.equal(qualifySeasonalPricePair(before, sale, sale)?.kind, "discount");
  assert.equal(qualifySeasonalPricePair({ ...before, price: "15.00" }, regular, regular)?.kind, "return-to-regular");
  assert.deepEqual(quotes({ ...source, feed_shipping_cost: "0.00" }), []);
  assert.deepEqual(quotes({ ...source, feed_shipping_cost: null }), []);
  assert.deepEqual(quotes({ ...source, in_stock: false }), []);
});

test("Whey Okay registers only the seasonal witness validated for each child", t => {
  const now = Date.parse("2026-12-15T02:00:00Z");
  t.mock.method(Date, "now", () => now);
  const capturedAt = "2026-12-15T01:58:00Z";
  const sourceHash = "a".repeat(64);
  const witness = { offer_id: "456", kind: "return-to-regular", regular_pence: 3000, discount_pence: 1500 };
  const artifact = (id, fp) => ({
    artifact_fingerprint: fp.repeat(64), source_snapshot_fingerprint: sourceHash, source_captured_at: capturedAt,
    rows: [{ offer_id: id, external_product_id: id, external_variant_id: id, action: "UPDATE_PRICE", changed_fields: { price: true },
      atomic_plan: { expected_state: { offer: { price: "15.00", in_stock: true } }, offer: { values: { price: "30.00", in_stock: true } } } }],
  });
  const artifacts = [artifact("456", "b"), artifact("789", "c")];
  const run = {
    target: "production", spec: { environment: "PRODUCTION", ref: "test", identity: "test" },
    feed: { rows: [], product_count: 526, semantic_fingerprint: sourceHash },
    capturedAt, binding: { versions: [], fingerprint: "d".repeat(64) }, artifacts,
    manifest: [], manifestFingerprint: "e".repeat(64), approvedManifestSha256: "f".repeat(64), head: "1".repeat(40),
    automaticPriceConfirmation: {
      kind: "retailer-two-capture-price-confirmation-v3", first_source_fingerprint: sourceHash,
      second_source_fingerprint: "2".repeat(64), second_captured_at: "2026-12-15T01:59:00Z", policy_fingerprint: "3".repeat(64),
      confirmed_offer_ids: ["456", "789"], seasonal_price_evidence: [witness],
    },
  };
  const validations = run.artifacts.map(child => ({ request: validationRequest(run, child) }));
  const registration = registrationRequest(run, validations);
  assert.deepEqual(registration.children[0].retailer_price_confirmation, validations[0].request.retailer_price_confirmation);
  assert.deepEqual(registration.children[0].retailer_price_confirmation.seasonal_price_evidence, [witness]);
  assert.equal(registration.children[1].retailer_price_confirmation, undefined);
  assert.deepEqual(validations[1].request.retailer_price_confirmation.confirmed_offer_ids, ["789"]);
  assert.equal(validations[1].request.retailer_price_confirmation.seasonal_price_evidence, undefined);
  assert.doesNotThrow(() => assertConfirmedPriceRegistrationWindow(run, registration, validations));
  assert.throws(() => assertConfirmedPriceRegistrationWindow(run, registration, validations.toReversed()), /lost its sealed validation/);
});

test("Whey Okay ignores orphan child rows from expired plans but blocks live controls", () => {
  assert.equal(hasBlockingControls({ children: 14, parents: 0, offer_approvals: 0, import_approvals: 0, runs: 0, active_conflicting_sessions: 0 }), false);
  for (const key of ["parents", "offer_approvals", "import_approvals", "runs", "active_conflicting_sessions"]) {
    assert.equal(hasBlockingControls({ [key]: 1 }), true);
  }
});

test("Whey Okay control diagnostic names only blocking counters", () => {
  assert.deepEqual(
    blockingControlSummary({ parents: 0, runs: 2, children: 99, active_conflicting_sessions: 0 }),
    {
      counts: { import_approvals: 0, offer_approvals: 0, parents: 0, runs: 2, active_conflicting_sessions: 0 },
      blocking_keys: ["runs"],
    },
  );
});
const {
  PROFILES,
  approvedOfferIds,
} = require("./retailer-offer-refresh-postflight");
const config = require("../config/retailers/whey-okay-offer-sync.json");

const ROOT = path.resolve(__dirname, "..");
const workflow = fs.readFileSync(
  path.join(ROOT, ".github/workflows/whey-okay-offer-refresh.yml"),
  "utf8",
);

test("Whey Okay DB postflight is manifest-scoped and surrounds apply", () => {
  const profile = PROFILES["whey-okay"];
  const offerIds = approvedOfferIds(profile);
  assert.equal(offerIds.length, 589);
  assert.equal(new Set(offerIds).size, 589);
  const baselineIndex = workflow.indexOf("Capture Whey Okay DB baseline read-only");
  const applyIndex = workflow.indexOf("Apply all approved Whey Okay offer refreshes");
  const postflightIndex = workflow.indexOf("Verify Whey Okay DB postflight read-only");
  assert.ok(
    baselineIndex > -1 &&
      applyIndex > baselineIndex &&
      postflightIndex > applyIndex,
  );
  const applyStep = workflow.slice(applyIndex, postflightIndex);
  assert.match(
    applyStep,
    /--preflight-artifact=tmp\/whey-okay-offer-refresh\/production-preflight-immutable\.json/,
  );
  for (const name of [
    "Capture Whey Okay DB baseline read-only",
    "Verify Whey Okay DB postflight read-only",
  ]) {
    const start = workflow.indexOf(name);
    const step = workflow.slice(
      start,
      workflow.indexOf("\n      - name:", start + 1),
    );
    assert.match(step, /WHEY_OKAY_REFRESH_VALIDATOR_DATABASE_URL/);
    assert.doesNotMatch(
      step,
      /APPROVER_DATABASE_URL|EXECUTOR_DATABASE_URL|SUPABASE_SERVICE_ROLE_KEY/,
    );
  }
});

function target(index, overrides = {}) {
  return {
    offer_id: String(index),
    retailer_product_id: String(index + 1000),
    external_product_id: String(index + 2000),
    external_variant_id: String(index + 3000),
    external_sku: `SKU-${index}`,
    price: "10.00",
    shipping_cost: "3.99",
    total_price: null,
    in_stock: true,
    url: `https://wheyokay.com/item-${index + 2000}-p.asp`,
    external_url: `https://wheyokay.com/item-${index + 2000}-p.asp`,
    last_checked_at: "2026-07-24T01:00:00.000Z",
    ...overrides,
  };
}
function source(row, overrides = {}) {
  return {
    external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id,
    external_sku: null,
    product_handle: null,
    price: row.price,
    shipping_cost: row.shipping_cost,
    total_price: row.total_price,
    in_stock: row.in_stock,
    url: row.url,
    ...overrides,
  };
}
function policy(required, overrides = {}) {
  return {
    ...config.guardrails,
    required_matched_offers: required,
    store_url: config.store_url,
    ...overrides,
  };
}
function classify(targets, sources, overrides = {}) {
  return classifyExistingOffers({
    targets,
    sourceVariants: sources,
    policy: policy(targets.length, overrides),
    sourceCapturedAt: "2026-07-24T02:00:00.000Z",
    now: new Date("2026-07-24T02:00:00.000Z"),
    sourceProductCount: 520,
    previousSourceProductCount: 520,
  });
}

test("production manifest contains exactly 589 unique approved mappings", () => {
  const { manifest, sha256 } = loadManifest();
  assert.equal(sha256, config.manifest_sha256);
  assert.equal(manifest.rows.length, 589);
  assert.equal(new Set(manifest.rows.map((row) => row.source_key)).size, 589);
  assert.equal(
    new Set(
      manifest.rows.map(
        (row) =>
          `${row.canonical_target.product_id}:${JSON.stringify(
            row.canonical_target,
          )}`,
      ),
    ).size,
    589,
  );
  for (const id of [11, 150, 191, 249]) {
    assert.equal(
      manifest.rows.some(
        (row) =>
          row.environment_bindings.staging.mapping_id === id ||
          row.environment_bindings.production.mapping_id === id,
      ),
      false,
    );
  }
  assert.equal(manifest.permanent_q3_q4_exception_count, 80);
});

test("staging projection retains the original frozen 586-row manifest", () => {
  const { manifest, sha256 } = loadManifest("staging");
  assert.equal(sha256, config.staging_scope.manifest_sha256);
  assert.equal(manifest.rows.length, 586);
  for (const sourceKey of config.staging_scope.production_only_source_keys) {
    assert.equal(manifest.rows.some((row) => row.source_key === sourceKey), false);
  }
});

test("Critical Cookie bindings follow the reviewed production family variants", () => {
  const { manifest } = loadManifest();
  const expected = [
    ["3667:3667", 468, 2696, "double-chocolate-85g-12-pack", 12, 469, 472, 429],
    ["3670:3670", 469, 2313, "double-chocolate-85g", 1, 470, 473, 477],
    ["3679:3679", 469, 2699, "chocolate-chip-85g", 1, 518, 476, 430],
    ["3682:3682", 468, 2697, "chocolate-chip-85g-12-pack", 12, 521, 477, 478],
    ["3685:3685", 468, 2710, "salted-caramel-85g-12-pack", 12, 475, 478, 446],
    ["3688:3688", 468, 2698, "white-chocolate-raspberry-85g-12-pack", 12, 490, 479, 463],
  ];

  for (const [sourceKey, productId, variantId, variantKey, packCount, mappingId, offerId, stagingVariantId] of expected) {
    const row = manifest.rows.find((item) => item.source_key === sourceKey);
    assert.equal(row.canonical_target.product_id, productId);
    assert.equal(row.canonical_target.variant_key, variantKey);
    assert.equal(row.canonical_target.pack_count, packCount);
    assert.equal(row.environment_bindings.production.mapping_id, mappingId);
    assert.equal(row.environment_bindings.production.offer_id, offerId);
    assert.equal(row.environment_bindings.production.canonical_product_id, productId);
    assert.equal(row.environment_bindings.production.canonical_variant_id, variantId);
    assert.equal(row.environment_bindings.staging.canonical_variant_id, stagingVariantId);
  }
});

test("7Nutrition creatine binding follows the reviewed production merge", () => {
  const { manifest } = loadManifest();
  const row = manifest.rows.find((item) => item.source_key === "509:509");

  assert.equal(row.evidence.gtin, "5903111089412");
  assert.equal(row.canonical_target.product_id, 1040);
  assert.equal(row.canonical_target.variant_key, "unflavoured-350capsule");
  assert.equal(row.environment_bindings.production.mapping_id, 151);
  assert.equal(row.environment_bindings.production.offer_id, 88);
  assert.equal(row.environment_bindings.production.canonical_product_id, 1040);
  assert.equal(row.environment_bindings.production.canonical_variant_id, 2176);
  assert.equal(row.environment_bindings.staging.canonical_product_id, 84);
  assert.equal(row.environment_bindings.staging.canonical_variant_id, 53);
});

test("reviewed Ghost MASS_OOS scope is SHA-bound to six exact production rows", () => {
  const approved = loadManifest();
  const reviewed = loadReviewedMassOosManifest(
    config.reviewed_mass_oos.selector,
    approved.manifest,
  );
  assert.equal(reviewed.manifest.row_count, 6);
  assert.deepEqual(
    reviewed.manifest.rows.map((row) => row.offer_id),
    ["237", "1686", "1687", "1688", "1689", "1690"],
  );
  assert.ok(
    reviewed.manifest.rows.every(
      (row) =>
        row.action === "UPDATE_STOCK" &&
        row.old_stock === true &&
        row.new_stock === false &&
        row.old_price === "39.87" &&
        row.new_price === "39.87",
    ),
  );
});

test("reviewed Ghost authorization permits only the six approved new OOS rows", () => {
  const approved = loadManifest();
  const reviewed = loadReviewedMassOosManifest(
    config.reviewed_mass_oos.selector,
    approved.manifest,
  );
  const records = reviewed.manifest.rows.map((row) => ({
    product: { id: Number(row.canonical_product_id) },
    variant: {
      id: Number(row.canonical_variant_id),
      display_name: row.display_name,
    },
    mapping: { id: Number(row.mapping_id) },
    offer: { id: Number(row.offer_id) },
  }));
  const rows = reviewed.manifest.rows.map((row) => ({
    offer_id: row.offer_id,
    retailer_product_id: row.mapping_id,
    external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id,
    action: "UPDATE_STOCK",
    target: { price: row.old_price, in_stock: true },
    source: { price: row.new_price, in_stock: false },
  }));
  const classification = {
    state: "BLOCKED",
    reason: "MASS_OOS",
    rows,
    guard_evidence: {
      guards: [
        { guard: "MASS_OOS", result: "BLOCK" },
        { guard: "MASS_CHANGE", result: "PASS" },
        { guard: "MASS_PRICE", result: "PASS" },
      ],
    },
  };
  const result = authorizeReviewedMassOos(
    classification,
    records,
    reviewed.manifest.source_semantic_rows,
    reviewed,
  );
  assert.equal(result.classification.state, "DRY_RUN_READY");
  assert.equal(result.classification.action, "REVIEWED_MASS_OOS");
  assert.equal(result.review.row_count, 6);

  const escaped = structuredClone(classification);
  escaped.rows.push({
    ...escaped.rows[0],
    offer_id: "9999",
    retailer_product_id: "9999",
  });
  assert.throws(
    () =>
      authorizeReviewedMassOos(
        escaped,
        records,
        reviewed.manifest.source_semantic_rows,
        reviewed,
      ),
    /canonical record missing|scope drift/,
  );
});

test("all 586 exact manifest identities classify idempotently", () => {
  const targets = Array.from({ length: 586 }, (_, index) => target(index + 1));
  const result = classify(targets, targets.map((row) => source(row)));
  assert.equal(result.state, "DRY_RUN_READY");
  assert.equal(result.rows.length, 586);
  assert.equal(
    result.rows.filter((row) => row.action === "VERIFY_NO_CHANGE").length,
    586,
  );
});

test("missing approved identity blocks while a new row remains discovery-only", () => {
  const targets = [target(1), target(2)];
  const missing = classify(targets, [source(targets[0])]);
  assert.equal(missing.state, "BLOCKED");
  assert.equal(missing.reason, "IDENTITY_DRIFT");
  const discovery = classify(targets, [
    ...targets.map((row) => source(row)),
    source(target(3)),
  ]);
  assert.equal(discovery.state, "DRY_RUN_READY");
  assert.equal(discovery.rows.length, 2);
});

test("isolated missing source identities remain review-only while safe rows execute", () => {
  const targets = [target(1), target(2), target(3)];
  const result = classifyExistingOffers({
    targets,
    sourceVariants: [source(targets[0]), source(targets[2])],
    policy: policy(targets.length),
    sourceCapturedAt: "2026-07-24T02:00:00.000Z",
    now: new Date("2026-07-24T02:00:00.000Z"),
    sourceProductCount: 520,
    previousSourceProductCount: 520,
    quarantineUnsafeRows: true,
  });

  assert.equal(result.state, "DRY_RUN_READY_WITH_REVIEW");
  assert.deepEqual(result.rows.map((row) => row.offer_id), ["1", "3"]);
  assert.deepEqual(
    result.quarantined_rows.map((row) => ({
      offer_id: row.offer_id,
      reason: row.reason,
    })),
    [{ offer_id: "2", reason: "SOURCE_VARIANT_MISSING" }],
  );
  assert.equal(
    approvedManifestCoverage(result.quarantined_rows, true),
    "PASS_WITH_REVIEW",
  );
  assert.equal(approvedManifestCoverage(result.quarantined_rows, false), "BLOCK");
});

test("two-capture confirmation preserves a stable missing identity as review-only", () => {
  const records = [
    { source_key: "1:1", offer: { id: "1" } },
    { source_key: "2:2", offer: { id: "2" } },
    { source_key: "3:3", offer: { id: "3" } },
  ];
  const firstRows = [
    { source_key: "1:1", price: "10.00", in_stock: false, url: "https://wheyokay.com/one" },
    { source_key: "3:3", price: "12.00", in_stock: true, url: "https://wheyokay.com/three" },
  ];
  const first = mappedFeedConfirmation(records, firstRows);
  const second = mappedFeedConfirmation(records, structuredClone(firstRows));

  assert.equal(first.matched_count, 2);
  assert.equal(first.missing_count, 1);
  assert.deepEqual(first.missing_source_keys, ["2:2"]);
  assert.equal(confirmMappedFeedScope(first, second), true);
});

test("two-capture confirmation fails closed when matched data or missing scope changes", () => {
  const records = [
    { source_key: "1:1", offer: { id: "1" } },
    { source_key: "2:2", offer: { id: "2" } },
  ];
  const first = mappedFeedConfirmation(records, [
    { source_key: "1:1", price: "10.00", in_stock: false, url: "https://wheyokay.com/one" },
  ]);
  const changedCommercialState = mappedFeedConfirmation(records, [
    { source_key: "1:1", price: "11.00", in_stock: false, url: "https://wheyokay.com/one" },
  ]);
  const returnedIdentity = mappedFeedConfirmation(records, [
    { source_key: "1:1", price: "10.00", in_stock: false, url: "https://wheyokay.com/one" },
    { source_key: "2:2", price: "12.00", in_stock: true, url: "https://wheyokay.com/two" },
  ]);

  assert.throws(
    () => confirmMappedFeedScope(first, changedCommercialState),
    (error) => error.code === "SOURCE_SCOPE_DRIFT" && error.stage === "SOURCE_CONFIRMATION",
  );
  assert.throws(
    () => confirmMappedFeedScope(first, returnedIdentity),
    (error) => error.code === "SOURCE_SCOPE_DRIFT" && error.stage === "SOURCE_CONFIRMATION",
  );
});

test("price, stock, return-to-stock and URL changes classify exactly", () => {
  let row = target(1);
  assert.equal(
    classify([row], [source(row, { price: "11.00" })], {
      maximum_changed_record_ratio: 1,
      mass_price_change_block_ratio: 2,
    }).rows[0].action,
    "UPDATE_PRICE",
  );
  assert.equal(
    classify([row], [source(row, { in_stock: false })], {
      mass_oos_block_count: 2,
      maximum_total_oos_ratio: 1,
      maximum_oos_increase_percentage_points: 1,
      maximum_changed_record_ratio: 1,
    }).rows[0].action,
    "UPDATE_STOCK",
  );
  row = target(1, { in_stock: false });
  assert.equal(
    classify([row], [source(row, { in_stock: true })], {
      maximum_changed_record_ratio: 1,
    }).rows[0].action,
    "UPDATE_STOCK",
  );
  row = target(1);
  assert.equal(
    classify(
      [row],
      [source(row, { url: "https://wheyokay.com/new-item-2001-p.asp" })],
      { maximum_changed_record_ratio: 1 },
    )
      .rows[0].action,
    "UPDATE_URL",
  );
});

test("source collapse, MASS_OOS, MASS_PRICE and MASS_CHANGE fail closed", () => {
  const rows = Array.from({ length: 10 }, (_, index) => target(index + 1));
  const collapsed = classifyExistingOffers({
    targets: rows,
    sourceVariants: rows.map((row) => source(row)),
    policy: policy(10),
    sourceCapturedAt: "2026-07-24T02:00:00Z",
    now: new Date("2026-07-24T02:00:00Z"),
    sourceProductCount: 100,
    previousSourceProductCount: 520,
  });
  assert.equal(collapsed.reason, "SOURCE_COLLAPSE");
  assert.equal(
    classify(
      rows,
      rows.map((row) => source(row, { in_stock: false })),
    ).reason,
    "MASS_OOS",
  );
  assert.equal(
    classify(
      rows,
      rows.map((row, index) =>
        source(row, { price: index < 2 ? "11.00" : "10.00" }),
      ),
      { maximum_changed_record_ratio: 1 },
    ).reason,
    "MASS_PRICE",
  );
  assert.equal(
    classify(
      rows,
      rows.map((row, index) =>
        source(row, { in_stock: index < 3 ? false : true }),
      ),
      {
        mass_oos_block_count: 10,
        maximum_total_oos_ratio: 1,
        maximum_oos_increase_percentage_points: 1,
      },
    ).reason,
    "MASS_CHANGE",
  );
});

test("a genuine price update preserves shipping and calculates delivered total", () => {
  const state = {
    product: {
      id: 1,
      name: "Test",
      is_active: true,
      merged_into_product_id: null,
      product_format: "powder",
    },
    variant: {
      id: 2,
      product_id: 1,
      variant_key: "default",
      display_name: "Default",
      flavour_code: null,
      flavour_label: null,
      size_value: null,
      size_unit: null,
      pack_count: null,
      product_format: "powder",
      is_active: true,
      is_default: true,
    },
    retailer: {
      id: 3,
      name: "Whey Okay",
      slug: "whey-okay",
      website: "https://wheyokay.com",
    },
    mapping: {
      id: 4,
      retailer_id: 3,
      product_id: 1,
      product_variant_id: 2,
      external_product_id: "100",
      external_variant_id: "101",
      external_sku: null,
      external_options: null,
      external_name: "Test",
      external_slug: "test",
      external_gtin: null,
      external_url: "https://wheyokay.com/test-100-p.asp",
      match_method: "EXACT",
      match_confidence: "1",
      updated_at: "2026-07-24T01:00:00.000Z",
    },
    offer: {
      id: 5,
      product_id: 1,
      retailer_id: 3,
      product_variant_id: 2,
      retailer_product_id: 4,
      price: "10.00",
      shipping_cost: "3.99",
      total_price: null,
      in_stock: true,
      url: "https://wheyokay.com/test-100-p.asp",
      last_checked_at: "2026-07-24T01:00:00.000Z",
    },
  };
  const built = buildExistingOfferUpdatePlan({
    ...state,
    source: {
      external_product_id: "100",
      external_variant_id: "101",
      price: "11.00",
      shipping_cost: "3.99",
      total_price: deliveredTotalForSourcePrice("11.00", {
        price: state.offer.price,
        shipping_cost: state.offer.shipping_cost,
        total_price: state.offer.total_price,
      }),
      in_stock: true,
      url: state.offer.url,
    },
    sourceCapturedAt: "2026-07-24T02:00:00Z",
    sourceSnapshotFingerprint: "a".repeat(64),
  });
  assert.equal(built.plan.offer.values.shipping_cost, "3.99");
  assert.equal(built.plan.offer.values.total_price, "14.99");
  assert.equal(built.plan.price_history.action, "create");
});

test("delivered total remains untouched when the source price does not change", () => {
  assert.equal(
    deliveredTotalForSourcePrice("10.00", {
      price: "10.00",
      shipping_cost: "3.99",
      total_price: null,
    }),
    null,
  );
});

test("URL updates bind both mapping and offer to the approved source URL", () => {
  const row = target(1);
  const result = classify(
    [row],
    [source(row, { url: "https://wheyokay.com/new-item-2001-p.asp" })],
    { maximum_changed_record_ratio: 1 },
  );
  assert.equal(result.rows[0].changed_fields.url, true);
});

test("source health separates healthy, degraded and collapsed feeds", () => {
  assert.equal(
    sourceHealth({ product_count: 520, row_count: 1678 }).result,
    "PASS",
  );
  assert.equal(
    sourceHealth({ product_count: 460, row_count: 1500 }).code,
    "SOURCE_DEGRADED",
  );
  assert.equal(
    sourceHealth({ product_count: 100, row_count: 200 }).code,
    "GENUINE_SOURCE_COLLAPSE",
  );
});

test("execution batches distribute current and new OOS rows without weakening guards", () => {
  const rows = Array.from({ length: 586 }, (_, index) => {
    const previousInStock = index >= 59;
    const nextInStock = index >= 62;
    return {
      offer_id: String(index + 1),
      atomic_plan: {
        expected_state: { offer: { in_stock: previousInStock } },
        offer: { values: { in_stock: nextInStock } },
      },
    };
  });
  const batches = balancedExecutionBatches(rows, 50);
  assert.equal(batches.length, 12);
  assert.equal(
    batches.reduce((count, batch) => count + batch.length, 0),
    586,
  );
  assert.equal(
    new Set(batches.flat().map((row) => row.offer_id)).size,
    586,
  );
  for (const batch of batches) {
    assert.ok(batch.length <= 50);
    assert.ok(
      batch.filter((row) => !row.atomic_plan.offer.values.in_stock).length /
        batch.length <
        0.2,
    );
    assert.ok(
      batch.filter(
        (row) =>
          row.atomic_plan.expected_state.offer.in_stock &&
          !row.atomic_plan.offer.values.in_stock,
      ).length <= 1,
    );
  }
});

test("shared sequential progress preserves six completed children when the seventh times out", () => {
  const diagnostic = {
    approver_result: "NOT_RUN",
    executor_result: "NOT_RUN",
    approvals_created: 0,
    approvals_consumed: 0,
    database_writes_completed: 0,
    business_writes_completed: 0,
  };
  const children = Array.from({ length: 12 }, (_, index) => ({
    child_plan_id: `child-${index}`,
    artifact: {
      artifact_fingerprint: String(index).padStart(64, "0"),
      rows: Array.from({ length: index < 3 ? 49 : 48 }, () => ({})),
    },
  }));
  const progress = createSequentialExecutionProgress(diagnostic, children);
  for (let index = 0; index < 6; index += 1) {
    progress.start(index);
    progress.approved({ status: "APPROVED", approval_id: `approval-${index}` });
    progress.applied({ status: "APPLIED" });
  }
  progress.start(6);
  progress.approved({ status: "APPROVED", approval_id: "approval-6" });
  const timeout = Object.assign(new Error("canceling statement due to statement timeout"), { code: "57014" });
  assert.equal(progress.failed(timeout), timeout);
  assert.equal(timeout.stage, "EXECUTOR");
  assert.equal(diagnostic.database_writes_completed, 6);
  assert.equal(diagnostic.business_writes_completed, 291);
  assert.equal(diagnostic.approvals_created, 7);
  assert.equal(diagnostic.approvals_consumed, 6);
  assert.equal(diagnostic.executor_result, "FAIL");
  assert.deepEqual(timeout.detail.sequential_execution, {
    status: "FAIL",
    total_child_count: 12,
    total_row_count: 579,
    approved_child_count: 7,
    completed_child_count: 6,
    completed_row_count: 291,
    current_child: {
      batch_index: 6,
      child_plan_id: "child-6",
      child_plan_fingerprint: String(6).padStart(64, "0"),
      row_count: 48,
      stage: "EXECUTOR",
      approval_id: "approval-6",
    },
    completed_child_ids: Array.from({ length: 6 }, (_, index) => `child-${index}`),
  });
});

test("change summary reads sealed execution rows with their atomic plans", () => {
  assert.deepEqual(
    changeSummary([
      {
        action: "UPDATE_STOCK",
        external_product_id: "100",
        external_variant_id: "101",
        retailer_product_id: "4",
        offer_id: "5",
        changed_fields: {
          price: false,
          stock: true,
          url: false,
          blocked: false,
        },
        atomic_plan: {
          expected_state: { offer: { in_stock: true } },
          offer: { values: { in_stock: false } },
        },
      },
    ]),
    [
      {
        source_key: "100:101",
        mapping_id: "4",
        offer_id: "5",
        action: "UPDATE_STOCK",
        changed_fields: {
          price: false,
          stock: true,
          url: false,
          blocked: false,
        },
        before: { in_stock: true },
        after: { in_stock: false },
      },
    ],
  );
});

test("validator guard evidence retains full-manifest safety limits", () => {
  const rows = [
    {
      action: "UPDATE_STOCK",
      changed_fields: { price: false },
      atomic_plan: {
        expected_state: { offer: { in_stock: true } },
        offer: { values: { in_stock: false } },
      },
    },
  ];
  const result = guardrailsFor(rows, 520, "a".repeat(64));
  assert.equal(result.new_oos_count, 1);
  assert.equal(result.limits.maximum_changed_record_ratio, "0.2");
  assert.equal(result.limits.mass_price_change_ratio, "0.1");
});

test("CLI is closed and diagnostic artifacts exist on success and failure", async () => {
  assert.deepEqual(parseArgs(["--target=production", "--mode=dry-run"]), {
    target: "production",
    mode: "dry-run",
    isolateUnsafe: false,
  });
  assert.throws(
    () => parseArgs(["--target=production", "--mode=apply", "--isolate-unsafe=true"]),
    /preflight-artifact/,
  );
  const applyArgs = parseArgs([
    "--target=production",
    "--mode=apply",
    "--isolate-unsafe=true",
    "--preflight-artifact=tmp/whey-preflight.json",
  ]);
  assert.equal(applyArgs.isolateUnsafe, true);
  assert.equal(applyArgs.preflightArtifact, path.resolve("tmp/whey-preflight.json"));
  assert.throws(
    () => parseArgs([
      "--target=production",
      "--mode=apply",
      "--preflight-artifact=../outside.json",
    ]),
    /inside repository tmp/,
  );
  assert.throws(() => parseArgs(["--target=other", "--mode=apply"]));
  assert.deepEqual(
    parseArgs([
      "--target=production",
      "--mode=dry-run",
      `--reviewed-mass-oos=${config.reviewed_mass_oos.selector}`,
    ]),
    {
      target: "production",
      mode: "dry-run",
      "reviewed-mass-oos": config.reviewed_mass_oos.selector,
      isolateUnsafe: false,
    },
  );
  assert.throws(() =>
    parseArgs([
      "--target=staging",
      "--mode=dry-run",
      `--reviewed-mass-oos=${config.reviewed_mass_oos.selector}`,
    ]),
  );
  assert.throws(() =>
    parseArgs([
      "--target=production",
      "--mode=dry-run",
      "--reviewed-mass-oos=other",
    ]),
  );
  const successDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "whey-refresh-success-"),
  );
  const completed = await runWithDiagnostic(
    ["--target=production", "--mode=dry-run"],
    {
      outDir: successDir,
      operation: async (_args, diagnostic) => {
        diagnostic.mappings_matched = 586;
        diagnostic.validator_result = "PASS";
        return { result: "PASS" };
      },
    },
  );
  assert.equal(JSON.parse(fs.readFileSync(completed.diagnostic_path)).result, "PASS");
  const failureDir = fs.mkdtempSync(
    path.join(os.tmpdir(), "whey-refresh-failure-"),
  );
  await assert.rejects(
    runWithDiagnostic(["--target=production", "--mode=dry-run"], {
      outDir: failureDir,
      operation: async () => {
        throw new RefreshError(
          "SOURCE_INCOMPLETE",
          "missing row",
          "SOURCE_GUARD",
        );
      },
    }),
    /missing row/,
  );
  const failure = JSON.parse(
    fs.readFileSync(
      path.join(failureDir, "production-dry-run-diagnostic.json"),
    ),
  );
  assert.equal(failure.result, "FAIL");
  assert.equal(failure.database_writes_completed, 0);
  assert.equal(failure.approvals_created, 0);
  assert.equal(failure.recovery_calls, 0);
});

test("apply consumes one hash-bound current Whey Okay preflight", () => {
  const artifactCore = {
    schema_version: 1,
    kind: "retailer-existing-offer-mixed-batch-execution",
    source_snapshot_fingerprint: "a".repeat(64),
    source_captured_at: "2026-09-03T10:00:00.000Z",
    rows: [{
      offer_id: "5",
      atomic_plan: {
        meta: {
          source_snapshot_sha256: "a".repeat(64),
          source_captured_at: "2026-09-03T10:00:00.000Z",
        },
      },
    }],
  };
  const run = {
    target: "production",
    capturedAt: "2026-09-03T10:00:00.000Z",
    feed: { semantic_fingerprint: "a".repeat(64) },
    artifacts: [{
      ...artifactCore,
      artifact_fingerprint: require("./jons-offer-refresh").canonicalHash(artifactCore),
    }],
    approvedManifestSha256: config.manifest_sha256,
    manifestFingerprint: "b".repeat(64),
    reviewedMassOos: null,
    isolateUnsafe: true,
    head: "c".repeat(40),
    classification: { guard_evidence: { changed_ratio: 3 / 589 } },
  };
  const sealed = sealImmutablePreflight(run);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "whey-immutable-preflight-"));
  const file = path.join(directory, "preflight.json");
  fs.writeFileSync(file, JSON.stringify(sealed));
  const loaded = loadImmutablePreflight(file, {
    target: "production",
    mode: "apply",
    isolateUnsafe: true,
  }, {
    currentHead: "c".repeat(40),
    now: new Date("2026-09-03T10:05:00.000Z"),
  });
  assert.equal(loaded.sealed.payload_sha256, sealed.payload_sha256);
  assert.equal(loaded.run.artifacts[0].artifact_fingerprint, run.artifacts[0].artifact_fingerprint);
  assert.equal(loaded.run.classification.guard_evidence.changed_ratio, 3 / 589);

  const changedRatio = structuredClone(sealed);
  changedRatio.run.classification.guard_evidence.changed_ratio = 4 / 589;
  fs.writeFileSync(file, JSON.stringify(changedRatio));
  assert.throws(() => loadImmutablePreflight(file, {
    target: "production", mode: "apply", isolateUnsafe: true,
  }, {
    currentHead: "c".repeat(40), now: new Date("2026-09-03T10:05:00.000Z"),
  }), /payload hash mismatch/);

  const tampered = structuredClone(sealed);
  tampered.run.artifacts[0].rows[0].offer_id = "6";
  fs.writeFileSync(file, JSON.stringify(tampered));
  assert.throws(() => loadImmutablePreflight(file, {
    target: "production",
    mode: "apply",
    isolateUnsafe: true,
  }, {
    currentHead: "c".repeat(40),
    now: new Date("2026-09-03T10:05:00.000Z"),
  }), /payload hash mismatch/);
});

test("Whey Okay run uses the canonical timestamp representation required by child plans", () => {
  assert.equal(
    sourceCapturedAt(new Date("2026-09-03T11:57:58.590Z")),
    "2026-09-03T11:57:58.59Z",
  );
});
