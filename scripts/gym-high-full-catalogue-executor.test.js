const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { parseArgs, validateScheduledPlans, expectedOwnerConfirmation, executeEntry,
  seasonalCandidates, confirmSeasonalPrices, validateInputs } = require("./gym-high-full-catalogue-executor");
const { parseArgs: parseRefreshArgs, sameBusinessOffer, scheduledPriceReview, buildRefreshArtifact } = require("./gym-high-refresh-artifact");
const { PROFILES } = require("./lib/automation-review-publication-profiles");
const { UPGRADES } = require("./gym-high-legacy-identity-feed-builder");

const workflow = fs.readFileSync(path.resolve(__dirname, "../.github/workflows/gym-high-full-catalogue-apply.yml"), "utf8");

test("a GYM HIGH price wave needs an independent matching catalogue capture and keeps its stock guards", async () => {
  const approved = require("../config/retailers/gym-high-reviewed-full-catalogue-2026-08-01.json");
  const bindings = approved.families.flatMap(family => family.variants.map(variant => ({
    external_product_id: String(family.external_product_id), external_variant_id: String(variant.external_variant_id),
  })));
  const url = "https://gymhigh.co.uk/product/exact/";
  const plans = bindings.map((mapping, index) => {
    const price = index < 8 ? "12.00" : "10.00";
    const before = { price: "10.00", shipping_cost: "3.99", url, in_stock: true };
    return { row_number: index + 2, resolved_plan: { retailer_product: { action: "noop" },
      offer: { id: String(index + 1), action: index < 8 ? "update" : "verify_no_change", values: { ...before, price } },
      price_history: { action: index < 8 ? "create" : "noop" },
      expected_state: { offer: before, retailer_product: mapping } } };
  });
  const report = { existing_mapping_count: 66, existing_offer_count: 66, mapping_create_count: 0, offer_create_count: 0,
    source_captured_at: "2026-12-13T11:00:00Z", source_identity_fingerprint: approved.source_identity_fingerprint };
  const rows = bindings.map((mapping, index) => ({ ...mapping, price_gbp: plans[index].resolved_plan.offer.values.price,
    in_stock: true, canonical_url: url }));
  for (const key of [...approved.excluded_source_rows, ...approved.exception_source_rows]) {
    const [external_product_id, external_variant_id] = key.split(":");
    rows.push({ external_product_id, external_variant_id });
  }
  const source = { result: "PASS", source_row_count: rows.length, source_identity_fingerprint: approved.source_identity_fingerprint,
    production_writes: 0, captured_at: "2026-12-13T11:04:00Z", rows };
  const now = new Date("2026-12-13T11:05:00Z");
  assert.throws(() => validateScheduledPlans({ plans }, report), { code: "GYM_HIGH_PRICE_CONFIRMATION_REQUIRED" });
  const confirmation = validateScheduledPlans({ plans }, report, source, now);
  assert.deepEqual([...confirmation.keys()], ["1","2","3","4","5","6","7","8"]);
  assert.equal(confirmation.get("1"), "2026-12-13T11:15:00.000Z");
  assert.throws(() => validateScheduledPlans({ plans }, report, source, new Date("2026-12-13T11:15:00Z")), /stale or drifted/);
  const wrongPrice = structuredClone(source);
  wrongPrice.rows[0].price_gbp = "13.00";
  assert.throws(() => validateScheduledPlans({ plans }, report, wrongPrice, now), /independent price changed/);
  const lowStock = structuredClone(plans);
  for (const entry of lowStock.slice(8, 12)) {
    entry.resolved_plan.offer.action = "update";
    entry.resolved_plan.offer.values.in_stock = false;
  }
  assert.throws(() => validateScheduledPlans({ plans: lowStock }, report, source, now), /batch anomaly guardrails/);

  const promotionPlans = structuredClone(plans);
  const promotion = promotionPlans[0];
  promotion.plan_fingerprint = "exact-seasonal-plan";
  promotion.resolved_plan.expected_state.retailer_product.id = "101";
  promotion.resolved_plan.expected_state.offer.price = "15.00";
  promotion.resolved_plan.expected_state.offer.last_checked_at = "2026-12-12T12:00:00Z";
  promotion.resolved_plan.offer.values.price = "30.00";
  const first = { ...structuredClone(source), captured_at: report.source_captured_at,
    seasonal_price_quotes: [{ ...bindings[0], price: "30.00", regular_price: "30.00" }] };
  first.rows[0].price_gbp = "30.00";
  const second = { ...structuredClone(first), captured_at: source.captured_at };
  const observed = new Map(second.rows.map(row => [row.external_product_id + ":" + row.external_variant_id, row]));
  const candidates = seasonalCandidates(promotionPlans, report, first, now);
  assert.equal(candidates.length, 1);
  assert.throws(() => validateScheduledPlans({ plans: promotionPlans }, report, null, now, { candidates }),
    { code: "GYM_HIGH_PRICE_CONFIRMATION_REQUIRED" });
  assert.throws(() => validateScheduledPlans({ plans: promotionPlans }, report, second, now, { candidates }),
    /hard price anomaly/);
  const proofs = await confirmSeasonalPrices(candidates, first, second, observed, (targets, witnesses, captures) => {
    assert.equal(targets[0].retailer_product_id, "101");
    assert.equal(witnesses[0].kind, "return-to-regular");
    assert.equal(witnesses[0].regular_pence, 3000);
    assert.equal(witnesses[0].discount_pence, 1500);
    assert.equal(captures.second_at, second.captured_at);
    return [{ ...witnesses[0], expires_at: "2026-12-13T11:15:00.000Z" }];
  }, now);
  assert.equal(proofs[0].plan_fingerprint, promotion.plan_fingerprint);
  assert.equal(validateScheduledPlans({ plans: promotionPlans }, report, second, now, { candidates, proofs }).size, 8);
  assert.throws(() => validateScheduledPlans({ plans: promotionPlans }, report, second, now, {
    candidates, proofs: [{ ...proofs[0], plan_fingerprint: "different-plan" }],
  }), /seasonal price scope is invalid/);
  second.seasonal_price_quotes[0].regular_price = "33.00";
  assert.deepEqual(await confirmSeasonalPrices(candidates, first, second, observed, () => assert.fail("unexpected history lookup"), now), []);
});

test("an incomplete independently confirmed GYM HIGH price receipt rolls back before commit", async () => {
  const entry = {
    row_number: 7, retailer_id: "1", plan_kind: "feed",
    plan_fingerprint: "plan", source_row_fingerprint: "source",
    resolved_plan: { offer: { id: "7" }, expected_state: { retailer_product: { id: "17" } } },
  };
  const approval = {
    status: "approved", approval_id: "approval", artifact_sha256: "artifact", run_id: "run",
    plan_fingerprint: entry.plan_fingerprint, source_row_fingerprint: entry.source_row_fingerprint,
  };
  const receipt = {
    approval_status: "consumed", offer_id: "7", retailer_product_id: "17", price_history_id: "27",
    plan_fingerprint: entry.plan_fingerprint, source_row_fingerprint: entry.source_row_fingerprint,
  };
  const expiresAt = "2026-12-13T11:15:00.000Z";
  const transactionEnds = [];
  const approver = {
    async query(sql, parameters) {
      if (sql === "select current_user") return { rows: [{ current_user: "retailer_catalogue_production_approver" }] };
      if (sql.startsWith("select public.approve_product_import_plan")) {
        assert.equal(parameters[4], expiresAt);
        return { rows: [{ result: approval }] };
      }
    },
  };
  const executor = {
    async query(sql) {
      if (sql === "select current_user") return { rows: [{ current_user: "retailer_catalogue_production_executor" }] };
      if (sql.startsWith("select public.apply_approved_product_import_plan")) return { rows: [{ result: receipt }] };
      if (["commit", "rollback"].includes(sql)) transactionEnds.push(sql);
    },
  };
  const clients = { approver, executor };
  assert.equal((await executeEntry(entry, "artifact", "run", clients, expiresAt)).price_history_id, "27");
  receipt.price_history_id = null;
  await assert.rejects(executeEntry(entry, "artifact", "run", clients, expiresAt), /price receipt is incomplete/);
  receipt.price_history_id = "27";
  receipt.retailer_product_id = "18";
  await assert.rejects(executeEntry(entry, "artifact", "run", clients, expiresAt), /price receipt is incomplete/);
  assert.deepEqual(transactionEnds, ["commit", "rollback", "rollback"]);
});

test("owner-approved GYM HIGH control binding points to the live exact 400g variant", () => {
  const approval = require("../config/retailers/gym-high-reviewed-full-catalogue-2026-08-01.json");
  const family = approval.families.find((row) => String(row.external_product_id) === "4623");
  assert.equal(family.product_id, "529");
  assert.equal(family.variants[0].external_variant_id, "4623");
  assert.equal(family.variants[0].product_variant_id, "2973");
});

test("owner-approved GYM HIGH L-Arginine control keeps the live exact 500g binding", () => {
  const approval = require("../config/retailers/gym-high-reviewed-full-catalogue-2026-08-01.json");
  const family = approval.families.find((row) => String(row.external_product_id) === "3333");
  assert.equal(family.product_id, "516");
  assert.equal(family.variants[0].external_variant_id, "3333");
  assert.equal(family.variants[0].product_variant_id, "2972");
});

test("owner-approved GYM HIGH Shred Mode control keeps the live exact 60-serving binding", () => {
  const approval = require("../config/retailers/gym-high-reviewed-full-catalogue-2026-08-01.json");
  const family = approval.families.find((row) => String(row.external_product_id) === "2796");
  assert.equal(family.product_id, "508");
  assert.equal(family.variants[0].external_variant_id, "2796");
  assert.equal(family.variants[0].product_variant_id, "2975");
});

test("all nine owner-reviewed exact-pack mappings use their live production variants", () => {
  const expected = new Map([
    ["632", "2965"], ["702", "2966"], ["635", "2967"],
    ["638", "2968"], ["700", "2969"], ["707", "2970"],
    ["701", "2971"], ["3333", "2972"], ["4623", "2973"],
  ]);
  const approval = require("../config/retailers/gym-high-reviewed-full-catalogue-2026-08-01.json");
  for (const [externalId, variantId] of expected) {
    const family = approval.families.find((row) => String(row.external_product_id) === externalId);
    assert.equal(String(family.variants[0].product_variant_id), variantId);
    assert.equal(UPGRADES.find((row) => row.externalVariantId === externalId).variantId, variantId);
  }
});

test("full-catalogue executor confines evidence output to tmp", () => {
  assert.equal(parseArgs(["--mode=validate", "--report=tmp/report.json", "--artifact=tmp/artifact.json", "--output=tmp/gym-high/out.json"]).mode, "validate");
  assert.throws(() => parseArgs(["--mode=apply", "--report=a", "--artifact=b", "--output=outside.json"]), /inside repository tmp/);
});

test("workflow is manual, exact, and separates production roles", () => {
  assert.match(workflow, /^  workflow_dispatch:/m);
  assert.doesNotMatch(workflow, /^  push:/m);
  assert.match(workflow, /^  schedule:/m);
  assert.match(workflow, /cron: "13 4 \* \* \*"/);
  assert.match(workflow, /inputs\.approval_fingerprint == 'b5886eda9300b9cfb5319f868ad5b87e7e6b01b0b77d3d7c4ac270681c101919'/);
  assert.match(workflow, /OWNER_APPROVED_GYM_HIGH_SHIPPING_POLICY_2026_08_21_EXACT_66/);
  assert.match(workflow, /OWNER_APPROVED_GYM_HIGH_REFRESH_65_WITH_REVIEW_701_2026_09_10/);
  assert.match(workflow, /GYM_HIGH_APPROVER_DATABASE_URL:[\s\S]*JONS_SYNC_APPROVER_DATABASE_URL/);
  assert.match(workflow, /GYM_HIGH_EXECUTOR_DATABASE_URL:[\s\S]*JONS_SYNC_EXECUTOR_DATABASE_URL/);
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /actions: read/);
  assert.match(workflow, /status=success&per_page=1/);
  assert.match(workflow, /unzip -p[\s\S]*report\.json/);
  assert.match(workflow, /options: \[validate, apply, postflight\]/);
  assert.match(workflow, /gym-high-catalogue-audit\.js --output=tmp\/gym-high-source-monitor\/post-apply-catalogue-report\.json/);
  assert.match(workflow, /post-apply-catalogue-report\.json --output=tmp\/gym-high-reviewed-catalogue\/post-apply\.csv/);
  assert.match(workflow, /ids\(r\.execution_offer_ids\)!==ids\(pre\.execution_offer_ids\)/);
  assert.match(workflow, /mapping_create_count!==0/);
  assert.match(workflow, /offer_create_count!==0/);
  assert.match(workflow, /gym-high-refresh-artifact\.js/);
  assert.match(workflow, /refresh-report\.json --artifact=tmp\/gym-high-reviewed-catalogue\/refresh-artifact\.json/);
  assert.match(workflow, /expected_state\.offer\.last_checked_at/);
});

test("refresh artifact helper is tmp-confined and recognizes only exact business no-change", () => {
  const parsed = parseRefreshArgs([
    "--report=tmp/report.json", "--artifact=tmp/artifact.json",
    "--output=tmp/refresh.json", "--output-report=tmp/refresh-report.json",
  ]);
  assert.match(parsed.output, /tmp[\\/]refresh\.json$/);
  assert.throws(() => parseRefreshArgs(["--report=a", "--artifact=b", "--output=c", "--output-report=d"]), /inside repository tmp/);
  const offer = { price: "10.00", shipping_cost: null, total_price: null, in_stock: true, url: "https://gymhigh.co.uk/product/test/" };
  assert.equal(sameBusinessOffer(offer, { ...offer, last_checked_at: "2026-08-04T05:00:00Z" }), true);
  assert.equal(sameBusinessOffer(offer, { ...offer, price: "11.00" }), false);
});

function scheduledPlan(overrides = {}) {
  const before = { price: "10.00", shipping_cost: "3.99", in_stock: true, url: "https://gymhigh.co.uk/product/test/" };
  return {
    row_number: "2",
    resolved_plan: {
      expected_state: { retailer_product: { id: "1" }, offer: before },
      retailer_product: { action: "update" },
      offer: { action: "update", values: { ...before, last_checked_at: "2026-08-02T04:13:00.000Z", ...overrides } },
    },
  };
}

test("an exact hard price anomaly can be held without affecting other GYM HIGH offers", () => {
  const entry = scheduledPlan({ price: "32.10" });
  const plan = entry.resolved_plan;
  plan.offer.id = "1";
  Object.assign(plan.expected_state.offer, { id: "1", price: "12.10" });
  Object.assign(plan.expected_state.retailer_product, { id: "111", external_product_id: "31", external_variant_id: "32" });
  plan.retailer_product.action = "noop";
  plan.price_history = { action: "create" };
  entry.source_row_fingerprint = "a".repeat(64);
  const capturedAt = "2026-12-13T04:13:00Z";
  const review = scheduledPriceReview(entry, capturedAt);
  assert.equal(review.reason, "HARD_PRICE_ANOMALY");
  assert.deepEqual(review.external_variant_ids, ["32"]);
  assert.equal(review.source_record_evidence.observed_offer.price, "32.10");
  assert.equal(scheduledPriceReview(scheduledPlan({ price: "32.10" }), capturedAt), null);
  for (const override of [{ price: "32.09" }, { in_stock: false }, { shipping_cost: "0" }, { url: "https://gymhigh.co.uk/product/other/" }]) {
    const modified = structuredClone(entry);
    Object.assign(modified.resolved_plan.offer.values, override);
    assert.equal(scheduledPriceReview(modified, capturedAt), null);
  }

  const expected = { existing_mapping_count: 66, existing_offer_count: 66, mapping_create_count: 0, offer_create_count: 0 };
  const otherPlans = Array.from({ length: 65 }, () => scheduledPlan());
  assert.throws(() => validateScheduledPlans({ plans: [entry, ...otherPlans] }, expected), /hard price anomaly/);
  assert.doesNotThrow(() => validateScheduledPlans({ plans: otherPlans }, expected));
  for (const changed of otherPlans.slice(0, 4)) changed.resolved_plan.offer.values.in_stock = false;
  assert.throws(() => validateScheduledPlans({ plans: otherPlans }, expected), /batch anomaly guardrails/);

  const profile = PROFILES["gym-high"];
  const executionIds = Array.from({ length: 65 }, (_, index) => String(index + 2));
  const baselineByOffer = new Map(executionIds.map(id => [id, {}]));
  baselineByOffer.set("1", { ...plan.expected_state.offer, ...plan.expected_state.retailer_product, mapping_id: "111" });
  const report = { source_captured_at: capturedAt, executable_row_count: 65, execution_offer_ids: executionIds, review_rows: [review] };
  const context = { report, baselineByOffer, invariant: (condition, message) => assert.ok(condition, message), sortedIds: ids => [...ids].sort() };
  const partition = profile.validate(profile, context);
  assert.equal(partition.executionIds.length, 65);
  const card = profile.reviewCard({}, partition.changedRows[0]);
  assert.equal(card.operationType, "MANUAL_REVIEW");
  assert.equal(card.proposedState.automatic_action, false);
  review.source_record_evidence.observed_offer.shipping_cost = "0";
  assert.throws(() => profile.validate(profile, context), /price review evidence is invalid/);
});

test("removing the first source row preserves the sealed plan and source fingerprint for the next offer", t => {
  const approval = require("../config/retailers/gym-high-reviewed-full-catalogue-2026-08-01.json");
  const scope = approval.families.flatMap(family => family.variants.map(variant => ({ family, variant })))
    .map(({ family, variant }, index) => ({ family, variant, offer_id: String(index + 1), mapping_id: String(index + 100),
      external_product_id: String(family.external_product_id), external_variant_id: String(variant.external_variant_id) }));
  const executable = scope.filter(row => row.variant.product_variant_id).slice(0, 2);
  assert.equal(executable.length, 2);
  const url = "https://gymhigh.co.uk/product/exact/";
  const records = executable.map(({ family, variant, ...identity }, index) => {
    const rowNumber = String(index + 2);
    const changed = index === 0;
    const product = { id: String(family.product_id), name: family.expected_name, is_active: true };
    const productVariant = { id: String(variant.product_variant_id), product_id: product.id, is_active: true };
    const retailer = { id: "1", name: "GYM HIGH", slug: "gym-high", website: "https://gymhigh.co.uk" };
    const mapping = { id: identity.mapping_id, product_id: product.id, product_variant_id: productVariant.id, retailer_id: "1",
      external_product_id: identity.external_product_id, external_variant_id: identity.external_variant_id, external_url: url };
    const offer = { id: identity.offer_id, product_id: product.id, product_variant_id: productVariant.id,
      retailer_id: "1", retailer_product_id: mapping.id, price: "12.10", shipping_cost: "3.99", total_price: "16.09",
      in_stock: true, url, last_checked_at: "2026-12-10T00:00:00Z" };
    const after = changed ? { ...offer, price: "32.10", total_price: "36.09" } : offer;
    const source = { ...identity, product_id: product.id, product_variant_id: productVariant.id, product_name: product.name,
      retailer_name: retailer.name, retailer_website: retailer.website, shipping_known: "true", shipping_cost: "3.99",
      price: after.price, is_for_sale: "true" };
    const plan = { product: { action: "existing", id: product.id }, product_variant: { action: "existing", id: productVariant.id },
      retailer: { action: "existing", id: "1" }, retailer_product: { action: "noop" },
      offer: { action: changed ? "update" : "noop", id: offer.id, values: after }, price_history: { action: changed ? "create" : "noop" },
      expected_state: { product, product_variant: productVariant, retailer, retailer_product: mapping, offer } };
    return { source: { row_number: rowNumber, normalized_source_row: source }, entry: { row_number: rowNumber, retailer_id: "1",
      plan_kind: "feed", operation_type: "standard_import", source_row_fingerprint: "a".repeat(64), resolved_plan: plan } };
  });
  const reviewRows = scope.filter(row => !executable.includes(row)).map(row => ({
    offer_id: row.offer_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id,
    external_variant_ids: [row.external_variant_id], reason: "SOURCE_IDENTITY_DRIFT",
  }));
  const report = { kind: "gym-high-reviewed-full-catalogue-feed", result: "PASS_WITH_REVIEW", database_writes: 0,
    target_project_ref: "aftboxmrdgyhizicfsfu", approval_fingerprint: approval.approval_fingerprint,
    source_identity_fingerprint: approval.source_identity_fingerprint,
    source_captured_at: new Date(Date.now() - 60_000).toISOString().replace(/\.\d{3}Z$/, ".123Z"),
    approved_row_count: 66, executable_row_count: 2, row_artifact_count: 2, review_row_count: 64, review_rows: reviewRows,
    approved_scope_rows: scope, existing_mapping_count: 66, mapping_create_count: 0, existing_offer_count: 66, offer_create_count: 0,
    csv_sha256: "b".repeat(64) };
  const loaded = { artifact: { environment_marker: "local", source_file_sha256: report.csv_sha256, blocked_rows: [],
    source_rows: records.map(row => row.source), plans: records.map(row => row.entry) } };
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "gym-price-partition-"));
  t.after(() => {
    for (const file of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, file));
    fs.rmdirSync(directory);
  });
  const output = path.join(directory, "refresh-artifact.json"), outputReport = path.join(directory, "refresh-report.json");
  const result = buildRefreshArtifact({ output, "output-report": outputReport, scheduled: true }, { report, loaded });
  assert.equal(result.review_row_count, 65);
  assert.deepEqual(result.execution_offer_ids, [executable[1].offer_id]);
  const sealed = validateInputs({ artifact: output, report: outputReport });
  assert.equal(sealed.plans[0].row_number, "2");
  assert.equal(sealed.plans[0].resolved_plan.offer.id, executable[1].offer_id);
  assert.equal(sealed.plans[0].operation_type, "verify_offer_no_change");
});

test("scheduled guard allows existing no-change rows and blocks creates or price anomalies", () => {
  const complete = { existing_mapping_count: 66, mapping_create_count: 0, existing_offer_count: 66, offer_create_count: 0 };
  const plans = Array.from({ length: 66 }, (_, index) => ({ ...scheduledPlan(), row_number: String(index + 2) }));
  assert.doesNotThrow(() => validateScheduledPlans({ plans }, complete));
  const create = structuredClone(plans); create[0].resolved_plan.offer.action = "create";
  assert.throws(() => validateScheduledPlans({ plans: create }, complete), /contains a create/);
  const anomaly = structuredClone(plans); anomaly[0].resolved_plan.offer.values.price = "30.00";
  assert.throws(() => validateScheduledPlans({ plans: anomaly }, complete), /hard price anomaly/);
  const badShipping = structuredClone(plans); badShipping[0].resolved_plan.offer.values.shipping_cost = "0";
  assert.throws(() => validateScheduledPlans({ plans: badShipping }, complete), /shipping policy/);
  const unknownFreeShipping = structuredClone(plans);
  unknownFreeShipping[0].resolved_plan.offer.values.price = "50.00";
  unknownFreeShipping[0].resolved_plan.offer.values.shipping_cost = null;
  assert.throws(() => validateScheduledPlans({ plans: unknownFreeShipping }, complete), /shipping policy/);
  const thresholdCrossing = structuredClone(plans);
  thresholdCrossing[0].resolved_plan.expected_state.offer.price = "49.99";
  thresholdCrossing[0].resolved_plan.expected_state.offer.shipping_cost = "3.99";
  thresholdCrossing[0].resolved_plan.offer.values.price = "50.00";
  thresholdCrossing[0].resolved_plan.offer.values.shipping_cost = "0";
  assert.doesNotThrow(() => validateScheduledPlans({ plans: thresholdCrossing }, complete));
  const reviewedSubset = { ...complete, review_row_count: 1 };
  assert.doesNotThrow(() => validateScheduledPlans({ plans: plans.slice(0, 65) }, reviewedSubset));
});

test("manual apply binds owner confirmation to the exact executable and review scope", () => {
  assert.equal(expectedOwnerConfirmation({ review_rows: [] }), "OWNER_APPROVED_GYM_HIGH_SHIPPING_POLICY_2026_08_21_EXACT_66");
  assert.equal(expectedOwnerConfirmation({ review_rows: [{ external_product_id: "701" }] }), "OWNER_APPROVED_GYM_HIGH_REFRESH_65_WITH_REVIEW_701_2026_09_10");
  assert.throws(() => expectedOwnerConfirmation({ review_rows: [{ external_product_id: "702" }] }), /unapproved review scope/);
});
