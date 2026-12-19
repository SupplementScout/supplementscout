const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const {
  buildApprovedPlan,
  loadApprovedCandidates,
  loadApprovedCandidatesForRun,
  loadVariants,
  validatePlan,
} = require("./lib/nutrition-approved-updates");
const planner = require("./nutrition-approved-plan");
const apply = require("./nutrition-approved-apply");

const root = path.resolve(__dirname, "..");
const runId = "NCR1-approved-test";
const pumpHash = "1182c1aeab46a72ff38709e349d692ab18d45355d87549574d30bb04f3067842";
const pumpArchive = `supabase-storage://nutrition-sources/labels/nut-01/batch-01/applied-nutrition/38/${pumpHash}/38-Applied-Pump-3G-375g.jpg`;

function candidate(overrides = {}) {
  const result = {
    id: "1",
    product_id: "337",
    proposed_field: "serving_size_g",
    proposed_value: 5,
    approved_value: 5,
    proposed_unit: "g",
    confidence: "LOW",
    source_url: "https://manufacturer.example/products/creatine",
    source_file_sha256: "b".repeat(64),
    source_archive_uri: null,
    product_variant_id: null,
    evidence_snippet: "Serving Size: 1 Scoop (5g)",
    source_locator: "ocr:line:1",
    warning_flags: ["OCR_ONLY"],
    status: "approved",
    run_id: runId,
    candidate_fingerprint: "a".repeat(64),
    ...overrides,
  };
  if (Object.prototype.hasOwnProperty.call(overrides, "proposed_value") &&
      !Object.prototype.hasOwnProperty.call(overrides, "approved_value")) {
    result.approved_value = result.proposed_value;
  }
  return result;
}

function structuredCandidate(overrides = {}) {
  return candidate({
    product_id: "38",
    product_variant_id: "726",
    proposed_field: "caffeine_per_serving_mg",
    proposed_value: 200,
    approved_value: 200,
    proposed_unit: "mg",
    information_state: "present_with_amount",
    source_quantity_value: 0.2,
    source_quantity_unit: "g",
    quantity_basis: "per_serving",
    serving_basis_value: 15,
    serving_basis_unit: "g",
    serving_basis_text: "Per 15 g serving",
    ingredient_form: null,
    ingredient_ratio: null,
    source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
    warning_flags: ["TEST_ONLY"],
    ...overrides,
  });
}

function pumpInputs(override = {}) {
  return {
    products: [{ id: "38", name: "Applied Nutrition Pump 3G" }],
    variants: [{ id: "726", product_id: "38", nutrition_override: override }],
  };
}

test("variant loader uses the canonical display_name schema", async () => {
  let selected = null;
  const rows = await loadVariants({
    from(table) {
      assert.equal(table, "product_variants");
      return {
        select(columns) {
          selected = columns;
          return {
            async in(column, ids) {
              assert.equal(column, "id");
              assert.deepEqual(ids, ["726"]);
              return {
                data: [{ id: 726, product_id: 38, display_name: "Fruit Burst / 375 g", nutrition_override: {} }],
                error: null,
              };
            },
          };
        },
      };
    },
  }, ["726"]);
  assert.equal(selected, "id,product_id,display_name,nutrition_override");
  assert.equal(rows[0].display_name, "Fruit Burst / 375 g");
});

test("approved planner creates before/after product-only changes", () => {
  const plan = buildApprovedPlan([candidate()], [{ id: "337", name: "Creatine", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.deepEqual(plan.product_updates[0].changes.serving_size_g.before, null);
  assert.equal(plan.product_updates[0].changes.serving_size_g.after, 5);
  assert.equal(validatePlan(plan), plan);
  assert.equal(plan.database_writes, 0);
});

test("approved protein or creatine derives nutrition verification from reviewed evidence", () => {
  const protein = candidate({
    proposed_field: "protein_per_serving_g",
    proposed_value: 20,
    proposed_unit: "g",
  });
  const plan = buildApprovedPlan(
    [protein],
    [{ id: "337", name: "Whey", protein_per_serving_g: null, nutrition_verified: false }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(plan.product_updates[0].changes.protein_per_serving_g.after, 20);
  const verification = plan.product_updates[0].changes.nutrition_verified;
  assert.equal(verification.before, false);
  assert.equal(verification.after, true);
  assert.equal(verification.no_change, false);
  assert.equal(verification.derived_from_reviewed_nutrition, true);
  assert.equal(verification.evidence[0].candidate_id, "1");
  assert.equal(verification.evidence[0].source_field, "protein_per_serving_g");
  assert.equal(verification.evidence[0].source_value, 20);
  assert.equal(validatePlan(plan), plan);
});

test("serving facts alone never derive nutrition verification", () => {
  const plan = buildApprovedPlan(
    [candidate()],
    [{ id: "337", name: "Creatine", serving_size_g: null, nutrition_verified: false }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal("nutrition_verified" in plan.product_updates[0].changes, false);
});

test("bounded product 38 variant 726 test candidate preserves exact identity and archived evidence", () => {
  const testOnlyCandidate = candidate({
    product_id: "38",
    product_variant_id: "726",
    proposed_value: 1,
    approved_value: 1,
    source_url: "https://appliednutrition.uk/products/pump-3g-375g",
    source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
    evidence_snippet: "TEST ONLY: transport-path value; not approved catalogue nutrition",
  });
  const plan = buildApprovedPlan(
    [testOnlyCandidate],
    [{ id: "38", name: "Applied Nutrition Pump 3G" }],
    runId,
    "2026-09-11T12:00:00.000Z",
    [{ id: "726", product_id: "38", name: "Default / 375g", nutrition_override: {} }],
  );
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.equal(plan.product_updates.length, 0);
  assert.equal(plan.variant_updates[0].product_variant_id, "726");
  const evidence = plan.variant_updates[0].changes.serving_size_g.evidence[0];
  assert.equal(evidence.product_id, "38");
  assert.equal(evidence.product_variant_id, "726");
  assert.equal(evidence.source_file_sha256, pumpHash);
  assert.equal(evidence.source_archive_uri, pumpArchive);
  assert.equal(validatePlan(plan), plan);
});

test("variant planner preserves a liquid serving as ml without creating a gram serving", () => {
  const liquid = candidate({
    product_id: "973",
    product_variant_id: "3185",
    proposed_field: "serving_size_ml",
    proposed_value: 40,
    approved_value: 40,
    proposed_unit: "ml",
    source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
    evidence_snippet: "Serving size: 40 ml",
  });
  const plan = buildApprovedPlan(
    [liquid],
    [{ id: "973", name: "Kilo Labs Thiquid" }],
    runId,
    "2026-10-15T12:00:00.000Z",
    [{ id: "3185", product_id: "973", display_name: "25 servings", nutrition_override: {} }],
  );

  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.equal(plan.product_updates.length, 0);
  const servingChange = plan.variant_updates[0].changes.serving_size_ml;
  assert.equal(servingChange.before, null);
  assert.equal(servingChange.after, 40);
  assert.equal(servingChange.no_change, false);
  assert.equal(servingChange.evidence.length, 1);
  assert.equal(servingChange.evidence[0].source_field, "serving_size_ml");
  assert.equal(servingChange.evidence[0].product_variant_id, "3185");
  assert.equal(servingChange.evidence[0].source_file_sha256, pumpHash);
  assert.equal(servingChange.evidence[0].source_archive_uri, pumpArchive);
  assert.equal(plan.variant_updates[0].after_nutrition_override.serving_size_ml, 40);
  assert.equal("serving_size_g" in plan.variant_updates[0].after_nutrition_override, false);
  assert.equal(validatePlan(plan), plan);
});

test("variant planner rejects a product mismatch and missing durable evidence", () => {
  const base = candidate({
    product_id: "38", product_variant_id: "726", source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
  });
  const mismatch = buildApprovedPlan([base], [{ id: "38", name: "Pump" }], runId,
    "2026-09-11T12:00:00.000Z", [{ id: "726", product_id: "39", nutrition_override: {} }]);
  assert.ok(mismatch.blockers.some((item) => item.code === "VARIANT_PRODUCT_MISMATCH"));
  const missing = buildApprovedPlan([{ ...base, source_archive_uri: null }], [{ id: "38", name: "Pump" }], runId,
    "2026-09-11T12:00:00.000Z", [{ id: "726", product_id: "38", nutrition_override: {} }]);
  assert.ok(missing.blockers.some((item) => item.code === "INVALID_VARIANT_SOURCE_ARCHIVE"));
});

test("structured planner preserves amount, original unit, serving and citrulline form atomically", () => {
  const input = pumpInputs();
  const caffeine = structuredCandidate();
  const plan = buildApprovedPlan([caffeine], input.products, runId,
    "2026-09-11T18:00:00.000Z", input.variants);
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.deepEqual(plan.variant_updates[0].changes.caffeine.after, {
    information_state: "present_with_amount",
    amount_per_serving_mg: 200,
    source_quantity_value: 0.2,
    source_quantity_unit: "g",
    quantity_basis: "per_serving",
    serving_basis_text: "Per 15 g serving",
    serving_basis_value: 15,
    serving_basis_unit: "g",
  });
  assert.equal(validatePlan(plan), plan);

  const citrulline = structuredCandidate({
    proposed_field: "citrulline_per_serving_mg", proposed_value: 6000, approved_value: 6000,
    source_quantity_value: 6, ingredient_form: "citrulline_malate", ingredient_ratio: "2:1",
  });
  const citrullinePlan = buildApprovedPlan([citrulline], input.products, runId,
    "2026-09-11T18:00:00.000Z", input.variants);
  assert.deepEqual(citrullinePlan.variant_updates[0].changes.citrulline.after, {
    information_state: "present_with_amount",
    amount_per_serving_mg: 6000,
    source_quantity_value: 6,
    source_quantity_unit: "g",
    quantity_basis: "per_serving",
    serving_basis_text: "Per 15 g serving",
    serving_basis_value: 15,
    serving_basis_unit: "g",
    ingredient_form: "citrulline_malate",
    ingredient_ratio: "2:1",
  });
});

function citrullineComponents() {
  return [
    structuredCandidate({
      id: "11",
      candidate_fingerprint: "1".repeat(64),
      proposed_field: "citrulline_component_per_serving_mg",
      proposed_value: 2500,
      approved_value: 2500,
      source_quantity_value: 2.5,
      source_quantity_unit: "g",
      serving_basis_value: 17,
      serving_basis_text: "1 slightly heaped scoop (approximately 17 g)",
      ingredient_form: "citrulline_malate",
    }),
    structuredCandidate({
      id: "12",
      candidate_fingerprint: "2".repeat(64),
      proposed_field: "citrulline_component_per_serving_mg",
      proposed_value: 500,
      approved_value: 500,
      source_quantity_value: 500,
      source_quantity_unit: "mg",
      serving_basis_value: 17,
      serving_basis_text: "1 slightly heaped scoop (approximately 17 g)",
      ingredient_form: "l_citrulline",
    }),
  ];
}

function creatineComponents() {
  return [
    structuredCandidate({
      id: "21", candidate_fingerprint: "3".repeat(64),
      proposed_field: "creatine_component_per_serving_mg",
      proposed_value: 750, approved_value: 750,
      source_quantity_value: 750, source_quantity_unit: "mg",
      serving_basis_value: 6, serving_basis_text: "1 scoop (6 g)",
      ingredient_form: "creatine_monohydrate",
    }),
    structuredCandidate({
      id: "22", candidate_fingerprint: "4".repeat(64),
      proposed_field: "creatine_component_per_serving_mg",
      proposed_value: 350, approved_value: 350,
      source_quantity_value: 350, source_quantity_unit: "mg",
      serving_basis_value: 6, serving_basis_text: "1 scoop (6 g)",
      ingredient_form: "creatine_malate",
    }),
  ];
}

test("planner groups two declared citrulline components without summing and preserves other facts", () => {
  const existing = {
    serving_size_g: 17,
    caffeine: { information_state: "present_with_amount", amount_per_serving_mg: 200 },
  };
  const input = pumpInputs(existing);
  const components = citrullineComponents();
  const plan = buildApprovedPlan(components, input.products, runId,
    "2026-09-13T12:00:00.000Z", input.variants);
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.deepEqual(plan.variant_updates[0].after_nutrition_override.caffeine, existing.caffeine);
  assert.deepEqual(plan.variant_updates[0].changes.citrulline_components.after, [
    {
      information_state: "present_with_amount",
      amount_per_serving_mg: 2500,
      source_quantity_value: 2.5,
      source_quantity_unit: "g",
      quantity_basis: "per_serving",
      serving_basis_text: "1 slightly heaped scoop (approximately 17 g)",
      serving_basis_value: 17,
      serving_basis_unit: "g",
      ingredient_form: "citrulline_malate",
    },
    {
      information_state: "present_with_amount",
      amount_per_serving_mg: 500,
      source_quantity_value: 500,
      source_quantity_unit: "mg",
      quantity_basis: "per_serving",
      serving_basis_text: "1 slightly heaped scoop (approximately 17 g)",
      serving_basis_value: 17,
      serving_basis_unit: "g",
      ingredient_form: "l_citrulline",
    },
  ]);
  assert.equal(plan.variant_updates[0].changes.citrulline_components.after.some(
    (component) => component.amount_per_serving_mg === 3000
  ), false);
  assert.equal(validatePlan(plan), plan);
  assert.doesNotThrow(() => apply.verifyCandidates(plan, components));
  assert.throws(() => apply.verifyCandidates(plan, [
    { ...components[0], source_file_sha256: "c".repeat(64) },
    components[1],
  ]), /changed after plan generation/);
  assert.throws(() => apply.verifyCandidates(plan, [
    components[0],
    { ...components[1], status: "pending" },
  ]), /changed after plan generation/);
});

test("planner blocks incomplete, duplicate, mixed-context and singular-plus-component citrulline", () => {
  const input = pumpInputs({ serving_size_g: 17 });
  const components = citrullineComponents();
  const cases = [
    [[components[0]], "CITRULLINE_COMPONENT_SET_REQUIRES_MULTIPLE_COMPONENTS"],
    [[components[0], { ...components[1], ingredient_form: "citrulline_malate" }], "DUPLICATE_CITRULLINE_COMPONENT"],
    [[components[0], { ...components[1], serving_basis_text: "1 scoop (18 g)", serving_basis_value: 18 }], "CITRULLINE_COMPONENT_CONTEXT_MISMATCH"],
    [[components[0], { ...components[1], source_file_sha256: "c".repeat(64) }], "CITRULLINE_COMPONENT_CONTEXT_MISMATCH"],
  ];
  for (const [rows, code] of cases) {
    const plan = buildApprovedPlan(rows, input.products, runId,
      "2026-09-13T12:00:00.000Z", input.variants);
    assert.equal(plan.status, "BLOCKED");
    assert.ok(plan.blockers.some((blocker) => blocker.code === code));
  }

  const singular = pumpInputs({
    serving_size_g: 17,
    citrulline: { information_state: "present_with_amount", amount_per_serving_mg: 3000 },
  });
  const coexistence = buildApprovedPlan(components, singular.products, runId,
    "2026-09-13T12:00:00.000Z", singular.variants);
  assert.equal(coexistence.status, "BLOCKED");
  assert.ok(coexistence.blockers.some((blocker) =>
    blocker.code === "CITRULLINE_SINGLE_AND_COMPONENTS_REQUIRE_REVIEWED_TRANSITION"));
});

test("planner preserves separate creatine compound masses and blocks singular coexistence", () => {
  const input = pumpInputs({ serving_size_g: 6, caffeine: { information_state: "confirmed_absent" } });
  const components = creatineComponents();
  const plan = buildApprovedPlan(components, input.products, runId,
    "2026-09-20T15:00:00.000Z", input.variants);
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.deepEqual(plan.variant_updates[0].changes.creatine_components.after.map((item) => [
    item.ingredient_form, item.amount_per_serving_mg, item.amount_subject,
  ]), [
    ["creatine_malate", 350, "declared_ingredient_form"],
    ["creatine_monohydrate", 750, "declared_ingredient_form"],
  ]);
  assert.equal(plan.variant_updates[0].after_nutrition_override.caffeine.information_state, "confirmed_absent");
  assert.equal(validatePlan(plan), plan);
  assert.doesNotThrow(() => apply.verifyCandidates(plan, components));

  const singular = pumpInputs({ creatine: { information_state: "present_with_amount", amount_per_serving_mg: 922.5 } });
  const blocked = buildApprovedPlan(components, singular.products, runId,
    "2026-09-20T15:00:00.000Z", singular.variants);
  assert.ok(blocked.blockers.some((item) => item.code === "CREATINE_SINGLE_AND_COMPONENTS_REQUIRE_REVIEWED_TRANSITION"));
});

test("planner accepts citrulline nitrate as a declared component without a ratio", () => {
  const input = pumpInputs({ serving_size_g: 27.5 });
  const components = citrullineComponents().map((row, index) => ({
    ...row,
    serving_basis_value: 27.5,
    serving_basis_text: "2 scoops (27.5 g)",
    ...(index === 1 ? { ingredient_form: "citrulline_nitrate", ingredient_ratio: null } : {}),
  }));
  const plan = buildApprovedPlan(components, input.products, runId,
    "2026-09-20T15:00:00.000Z", input.variants);
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.ok(plan.variant_updates[0].changes.citrulline_components.after.some(
    (item) => item.ingredient_form === "citrulline_nitrate"));
});

test("structured creatine plan preserves declared-form mass without changing legacy creatine semantics", () => {
  const input = pumpInputs();
  const creatine = structuredCandidate({
    proposed_field: "creatine_declared_form_per_serving_mg",
    proposed_value: 3000,
    approved_value: 3000,
    source_quantity_value: 3,
    ingredient_form: "creatine_monohydrate",
    evidence_snippet: "TEST ONLY: Creatine Monohydrate | 3 g",
  });
  const plan = buildApprovedPlan([creatine], input.products, runId,
    "2026-09-11T19:00:00.000Z", input.variants);
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.deepEqual(plan.variant_updates[0].changes.creatine.after, {
    information_state: "present_with_amount",
    amount_per_serving_mg: 3000,
    source_quantity_value: 3,
    source_quantity_unit: "g",
    quantity_basis: "per_serving",
    serving_basis_text: "Per 15 g serving",
    amount_subject: "declared_ingredient_form",
    serving_basis_value: 15,
    serving_basis_unit: "g",
    ingredient_form: "creatine_monohydrate",
  });
  assert.equal("creatine_per_serving_g" in plan.variant_updates[0].after_nutrition_override, false);
  assert.equal(validatePlan(plan), plan);

  const changedForm = structuredCandidate({
    proposed_field: "creatine_declared_form_per_serving_mg",
    proposed_value: 3000,
    approved_value: 3000,
    source_quantity_value: 3,
    ingredient_form: "creatine_form_not_disclosed",
  });
  assert.notDeepEqual(
    buildApprovedPlan([changedForm], input.products, runId,
      "2026-09-11T19:00:00.000Z", input.variants).variant_updates[0].changes.creatine.after,
    plan.variant_updates[0].changes.creatine.after,
  );
});

test("all ingredient information states remain distinct from candidate review", () => {
  for (const state of [
    "present_amount_not_disclosed", "confirmed_absent", "no_information", "conflicting_information",
  ]) {
    const input = pumpInputs();
    const row = structuredCandidate({
      proposed_field: "beta_alanine_per_serving_mg",
      proposed_value: null, approved_value: null, proposed_unit: null,
      information_state: state, source_quantity_value: null, source_quantity_unit: null,
      quantity_basis: null, serving_basis_value: null, serving_basis_unit: null, serving_basis_text: null,
    });
    const plan = buildApprovedPlan([row], input.products, runId,
      "2026-09-11T18:00:00.000Z", input.variants);
    assert.equal(row.status, "approved");
    assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
    assert.equal(plan.variant_updates[0].changes.beta_alanine.after.information_state, state);
    assert.equal(validatePlan(plan), plan);
    assert.doesNotThrow(() => apply.verifyCandidates(plan, [row]));
  }
});

test("unknown and conflicting information cannot overwrite an approved fact", () => {
  for (const state of ["no_information", "conflicting_information"]) {
    const input = pumpInputs({ caffeine: { information_state: "confirmed_absent" } });
    const row = structuredCandidate({
      proposed_value: null, approved_value: null, proposed_unit: null, information_state: state,
      source_quantity_value: null, source_quantity_unit: null, quantity_basis: null,
      serving_basis_value: null, serving_basis_unit: null, serving_basis_text: null,
    });
    const plan = buildApprovedPlan([row], input.products, runId,
      "2026-09-11T18:00:00.000Z", input.variants);
    assert.equal(plan.status, "BLOCKED");
    assert.ok(plan.blockers.some((item) => item.code === "INDETERMINATE_STATE_WOULD_OVERWRITE_APPROVED_FACT"));
  }
});

test("unknown and conflicting creatine cannot overwrite a determinate exact-variant fact", () => {
  for (const state of ["no_information", "conflicting_information"]) {
    const input = pumpInputs({
      creatine: {
        information_state: "present_with_amount",
        amount_per_serving_mg: 3000,
        amount_subject: "declared_ingredient_form",
        ingredient_form: "creatine_monohydrate",
      },
    });
    const row = structuredCandidate({
      proposed_field: "creatine_declared_form_per_serving_mg",
      proposed_value: null,
      approved_value: null,
      proposed_unit: null,
      information_state: state,
      source_quantity_value: null,
      source_quantity_unit: null,
      quantity_basis: null,
      serving_basis_value: null,
      serving_basis_unit: null,
      serving_basis_text: null,
      ingredient_form: null,
    });
    const plan = buildApprovedPlan([row], input.products, runId,
      "2026-09-11T19:00:00.000Z", input.variants);
    assert.equal(plan.status, "BLOCKED");
    assert.ok(plan.blockers.some((item) => item.code === "INDETERMINATE_STATE_WOULD_OVERWRITE_APPROVED_FACT"));
  }
});

test("structured planner rejects corrected conversions and unsupported product scope", () => {
  const input = pumpInputs();
  const corrected = buildApprovedPlan([structuredCandidate({ approved_value: 201 })], input.products, runId,
    "2026-09-11T18:00:00.000Z", input.variants);
  assert.ok(corrected.blockers.some((item) => item.code === "UNSUPPORTED_OR_INVALID_FACT"));
  const productScoped = buildApprovedPlan([structuredCandidate({ product_variant_id: null, source_archive_uri: null })], input.products, runId,
    "2026-09-11T18:00:00.000Z", input.variants);
  assert.ok(productScoped.blockers.some((item) => item.code === "PREWORKOUT_FACT_REQUIRES_EXACT_VARIANT"));
});

test("apply verification invalidates changed source hash, stale approval and variant override", () => {
  const reviewed = candidate({
    product_id: "38", product_variant_id: "726", source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
  });
  const plan = buildApprovedPlan([reviewed], [{ id: "38", name: "Pump" }], runId,
    "2026-09-11T12:00:00.000Z", [{ id: "726", product_id: "38", nutrition_override: {} }]);
  assert.throws(() => apply.verifyCandidates(plan, [{ ...reviewed, source_file_sha256: "c".repeat(64) }]), /changed after plan generation/);
  assert.throws(() => apply.verifyCandidates(plan, [{ ...reviewed, status: "pending" }]), /changed after plan generation/);
  assert.throws(() => apply.verifyVariants(plan, [{ id: "726", product_id: "38", nutrition_override: { serving_size_g: 2 } }]), /changed after plan generation/);
});

test("planner uses the explicit owner-approved value instead of the extracted proposal", () => {
  const plan = buildApprovedPlan(
    [candidate({ proposed_field: "serving_count_verified", proposed_value: 28, approved_value: 14, proposed_unit: "count" })],
    [{ id: "337", name: "Whey 400g", net_weight_g: 400, serving_size_g: 28, serving_count_verified: null }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  const change = plan.product_updates[0].changes.serving_count_verified;
  assert.equal(change.after, 14);
  assert.equal(change.evidence[0].proposed_value, 28);
  assert.equal(change.evidence[0].source_value, 14);
  assert.equal(change.evidence[0].owner_corrected, true);
});

test("planner blocks impossible package arithmetic", () => {
  const plan = buildApprovedPlan(
    [candidate({ proposed_field: "serving_count_verified", proposed_value: 28, approved_value: 28, proposed_unit: "count" })],
    [{ id: "337", name: "Whey 400g", net_weight_g: 400, serving_size_g: 28, serving_count_verified: null }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(plan.status, "BLOCKED");
  assert.ok(plan.blockers.some((blocker) => blocker.code === "PACKAGE_SERVING_MISMATCH"));
});

test("planner blocks reviewed creatine above the gram serving size", () => {
  const plan = buildApprovedPlan(
    [candidate({ proposed_field: "creatine_per_serving_g", proposed_value: 6, proposed_unit: "g" })],
    [{
      id: "337", name: "Creatine 250g", net_weight_g: 250,
      serving_size_g: 5, creatine_per_serving_g: null, nutrition_verified: false,
    }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(plan.status, "BLOCKED");
  assert.ok(plan.blockers.some((blocker) =>
    blocker.code === "NUTRIENT_EXCEEDS_SERVING_SIZE" &&
    blocker.field === "creatine_per_serving_g"));
});

test("planner blocks even a one-serving overstatement beyond rounding tolerance", () => {
  const plan = buildApprovedPlan(
    [candidate({ proposed_field: "serving_count_verified", proposed_value: 15, approved_value: 15, proposed_unit: "count" })],
    [{ id: "337", name: "Whey 400g", net_weight_g: 400, serving_size_g: 28, serving_count_verified: null }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(plan.status, "BLOCKED");
  assert.ok(plan.blockers.some((blocker) => blocker.code === "PACKAGE_SERVING_MISMATCH"));
});

test("planner accepts only whole verified serving counts", () => {
  const plan = buildApprovedPlan(
    [candidate({ proposed_field: "serving_count_verified", proposed_value: 14.5, approved_value: 14.5, proposed_unit: "count" })],
    [{ id: "337", name: "Whey 400g", net_weight_g: 400, serving_size_g: 28, serving_count_verified: null }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(plan.status, "BLOCKED");
  assert.ok(plan.blockers.some((blocker) => blocker.code === "SERVING_COUNT_MUST_BE_INTEGER"));
});

test("planner blocks overwriting an existing pack size", () => {
  const plan = buildApprovedPlan(
    [candidate({ proposed_field: "net_weight_g", proposed_value: 850, approved_value: 850 })],
    [{ id: "337", name: "Whey 1kg", net_weight_g: 1000 }],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(plan.status, "BLOCKED");
  assert.ok(plan.blockers.some((blocker) => blocker.code === "PACK_SIZE_CHANGE_REQUIRES_VARIANT_TRANSITION"));
});

test("planner blocks unmapped, unsafe and conflicting approved candidates", () => {
  const cases = [
    [candidate({ product_id: null }), "NEEDS_PRODUCT_MAPPING"],
    [candidate({ warning_flags: ["OCR_HTML_CONFLICT"] }), "UNSAFE_WARNING_FLAG"],
    [[candidate(), candidate({ id: "2", proposed_value: 10, candidate_fingerprint: "b".repeat(64) })], "CONFLICTING_APPROVED_VALUES"],
  ];
  for (const [value, code] of cases) {
    const candidates = Array.isArray(value) ? value : [value];
    const plan = buildApprovedPlan(candidates, [{ id: "337", name: "Creatine", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
    assert.equal(plan.status, "BLOCKED");
    assert.ok(plan.blockers.some((blocker) => blocker.code === code));
    assert.throws(() => validatePlan(plan), /invalid or blocked/);
  }
});

test("planner accepts an owner-resolved source conflict only when approved values converge", () => {
  const candidates = [
    candidate({ id: "1", proposed_value: 3, approved_value: 3, warning_flags: ["CROSS_SOURCE_CONFLICT"] }),
    candidate({ id: "2", proposed_value: 5, approved_value: 3, warning_flags: ["CROSS_SOURCE_CONFLICT"], candidate_fingerprint: "b".repeat(64) }),
  ];
  const plan = buildApprovedPlan(candidates, [{ id: "337", name: "Creatine 150g", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
  assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.equal(plan.product_updates[0].changes.serving_size_g.after, 3);
  assert.equal(plan.product_updates[0].changes.serving_size_g.evidence.some((row) => row.owner_corrected), true);
});

test("planner accepts exact resolved-source markers after individual same-value approval", () => {
  const markers = [
    "EXACT_VERSION_SOURCE_RESOLVES_CONFLICT",
    "AUTHORITATIVE_SOURCE_RESOLVES_CONFLICT",
    "FAMILY_SHARED_CURRENT_PANEL_RESOLVES_CONFLICT",
  ];
  for (const marker of markers) {
    const plan = buildApprovedPlan(
      [candidate({ warning_flags: [marker] })],
      [{ id: "337", name: "Creatine", serving_size_g: null }],
      runId,
      "2026-08-02T12:00:00.000Z",
    );
    assert.equal(plan.status, "READY_FOR_EXPLICIT_APPLY", marker);
    assert.equal(plan.blockers.length, 0, marker);
  }
});

test("planner blocks unresolved and mixed unsafe warning flags after same-value approval", () => {
  const cases = [
    ["CROSS_SOURCE_CONFLICT"],
    ["OCR_HTML_CONFLICT"],
    ["PACKAGE_SERVING_MISMATCH"],
    ["AMBIGUOUS"],
    ["UNCLEAR"],
    ["EXCEEDS"],
    ["EXACT_VERSION_SOURCE_RESOLVES_CONFLICT", "PACKAGE_SERVING_MISMATCH"],
    ["AUTHORITATIVE_SOURCE_RESOLVES_CONFLICT", "AMBIGUOUS"],
  ];
  for (const warningFlags of cases) {
    const plan = buildApprovedPlan(
      [candidate({ warning_flags: warningFlags })],
      [{ id: "337", name: "Creatine", serving_size_g: null }],
      runId,
      "2026-08-02T12:00:00.000Z",
    );
    assert.equal(plan.status, "BLOCKED", warningFlags.join(" + "));
    assert.ok(
      plan.blockers.some((blocker) => blocker.code === "UNSAFE_WARNING_FLAG"),
      warningFlags.join(" + "),
    );
  }
});

test("owner correction never resolves mismatch or non-convergent conflict flags", () => {
  const cases = [
    [candidate({ proposed_value: 5, approved_value: 3, warning_flags: ["PACKAGE_SERVING_MISMATCH"] })],
    [
      candidate({ id: "1", proposed_value: 3, approved_value: 3, warning_flags: ["CROSS_SOURCE_CONFLICT"] }),
      candidate({ id: "2", proposed_value: 5, approved_value: 4, warning_flags: ["CROSS_SOURCE_CONFLICT"], candidate_fingerprint: "b".repeat(64) }),
    ],
  ];
  for (const candidates of cases) {
    const plan = buildApprovedPlan(candidates, [{ id: "337", name: "Creatine", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
    assert.equal(plan.status, "BLOCKED");
  }
});

test("planner reads approved candidates and writes a dry plan only under tmp", async () => {
  const directory = fs.mkdtempSync(path.join(root, "tmp", "approved-plan-test-"));
  test.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const result = await planner.runCli([`--run-id=${runId}`, "--candidate-ids=1"], {
    cwd: root,
    generatedAt: "2026-08-02T12:00:00.000Z",
    loadCandidates: async () => [candidate()],
    loadProducts: async () => [{ id: "337", name: "Creatine", serving_size_g: null }],
  });
  assert.equal(result.mode, "DRY_RUN_NO_DATABASE_WRITE");
  assert.equal(result.status, "READY_FOR_EXPLICIT_APPLY");
  assert.ok(result.plan.startsWith("tmp/nutrition-approved-plan/"));
  fs.rmSync(path.resolve(root, result.plan), { force: true });
});

function candidateReadSupabase(results) {
  const selects = [];
  return {
    selects,
    from(table) {
      assert.equal(table, "nutrition_candidates");
      return {
        select(columns) {
          selects.push(columns);
          const result = results[selects.length - 1];
          return {
            eq() { return this; },
            in() { return this; },
            order() { return Promise.resolve(result); },
          };
        },
      };
    },
  };
}

test("approved product planner reads legacy rows only for the exact missing-column error", async () => {
  const legacy = candidate();
  delete legacy.product_variant_id;
  delete legacy.source_archive_uri;
  const supabase = candidateReadSupabase([
    { data: null, error: { code: "42703", message: "column nutrition_candidates.product_variant_id does not exist" } },
    { data: [legacy], error: null },
  ]);
  const rows = await loadApprovedCandidates(supabase, runId, ["1"]);
  assert.equal(supabase.selects.length, 2);
  assert.equal(rows[0].product_variant_id, null);
  assert.equal(rows[0].source_archive_uri, null);

  const denied = candidateReadSupabase([
    { data: null, error: { code: "42501", message: "permission denied" } },
  ]);
  await assert.rejects(
    loadApprovedCandidatesForRun(denied, runId),
    (error) => error?.code === "42501" && error?.message === "permission denied",
  );
  assert.equal(denied.selects.length, 1);
});

test("planner preserves NUT-02A variant rows while the NUT-02B migration is pending", async () => {
  const variant = candidate({
    product_id: "38", product_variant_id: "726", source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
  });
  const supabase = candidateReadSupabase([
    { data: null, error: { code: "42703", message: "column nutrition_candidates.information_state does not exist" } },
    { data: [variant], error: null },
  ]);
  const rows = await loadApprovedCandidates(supabase, runId, ["1"]);
  assert.equal(supabase.selects.length, 2);
  assert.equal(rows[0].product_variant_id, "726");
  assert.equal(rows[0].source_archive_uri, pumpArchive);
  assert.equal(rows[0].information_state, null);
});

test("planner requires an exact reviewed candidate subset", async () => {
  assert.throws(() => planner.parseArgs([`--run-id=${runId}`]), /Choose exactly one/);
  assert.throws(() => planner.parseArgs([`--run-id=${runId}`, "--candidate-ids=1,1"]), /unique/);
  assert.throws(() => planner.parseArgs([
    `--run-id=${runId}`, "--candidate-ids=1", "--safe-approved-for-run=true",
  ]), /Choose exactly one/);
  assert.deepEqual(planner.parseArgs([`--run-id=${runId}`, "--candidate-ids=2,1"]), {
    runId,
    candidateIds: ["2", "1"],
  });
  assert.deepEqual(planner.parseArgs([`--run-id=${runId}`, "--safe-approved-for-run=true"]), {
    runId,
    safeApprovedForRun: true,
  });
  await assert.rejects(
    planner.runCli([`--run-id=${runId}`, "--candidate-ids=1,2"], {
      loadCandidates: async () => [candidate()],
      loadProducts: async () => [{ id: "337", name: "Creatine", serving_size_g: null }],
    }),
    /absent, unapproved, or outside/,
  );
});

test("safe run planner excludes an entire blocked product and reports it", () => {
  const safe = candidate({ id: "1", product_id: "337" });
  const unsafe = candidate({
    id: "2", product_id: "338", warning_flags: ["PACKAGE_SERVING_MISMATCH"],
    candidate_fingerprint: "b".repeat(64),
  });
  const result = planner.buildSafeApprovedPlan(
    [safe, unsafe],
    [
      { id: "337", name: "Safe", serving_size_g: null },
      { id: "338", name: "Unsafe", serving_size_g: null },
    ],
    runId,
    "2026-08-02T12:00:00.000Z",
  );
  assert.equal(result.plan.status, "READY_FOR_EXPLICIT_APPLY");
  assert.deepEqual(result.plan.source_candidate_ids, ["1"]);
  assert.deepEqual(result.excludedCandidates, [
    { candidate_id: "2", reason: "UNSAFE_WARNING_FLAG" },
  ]);
});

test("apply requires explicit confirmation and rechecks approval before product-only update", async () => {
  assert.throws(() => apply.parseArgs(["--plan=tmp/a.json"]), /confirm-reviewed-product-update/);
  assert.throws(() => apply.parseArgs(["--plan=tmp/a.json", "--confirm-reviewed-product-update=true", "--apply-all"]), /Unknown option/);
  const directory = fs.mkdtempSync(path.join(root, "tmp", "approved-apply-test-"));
  test.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const plan = buildApprovedPlan([candidate()], [{ id: "337", name: "Creatine", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
  const planPath = path.join(directory, "plan.json");
  fs.writeFileSync(planPath, JSON.stringify(plan));
  const updates = [];
  const result = await apply.runCli([
    `--plan=${path.relative(root, planPath)}`,
    "--confirm-reviewed-product-update=true",
  ], {
    cwd: root,
    appliedAt: "2026-08-02T13:00:00.000Z",
    applyTransaction: async (appliedPlan) => {
      updates.push(appliedPlan.product_updates[0]);
      return { changed_products: [{ product_id: "337", fields: ["serving_size_g"] }], changed_variants: [] };
    },
  });
  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0].changes), ["serving_size_g"]);
  assert.equal(result.changed_products[0].product_id, "337");
  assert.ok(result.audit.startsWith("tmp/"));
});

test("apply verification refuses pending candidates and stale product values", () => {
  const plan = buildApprovedPlan([candidate()], [{ id: "337", name: "Creatine", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
  assert.throws(() => apply.verifyCandidates(plan, [candidate({ status: "pending" })]), /changed after plan generation/);
  assert.throws(() => apply.verifyProducts(plan, [{ id: "337", serving_size_g: 10 }]), /changed after plan generation/);
});

test("v1 plans are invalidated so old plans cannot bypass pack guards", () => {
  const plan = buildApprovedPlan([candidate()], [{ id: "337", name: "Creatine", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
  assert.throws(() => validatePlan({ ...plan, schema_version: 1 }), /invalid or blocked/);
});

test("production apply uses one transaction and only updates whitelisted products fields", async () => {
  const plan = buildApprovedPlan([candidate()], [{ id: "337", name: "Creatine", serving_size_g: null }], runId, "2026-08-02T12:00:00.000Z");
  const queries = [];
  const client = {
    async query(sql, values) {
      const compact = String(sql).replace(/\s+/g, " ").trim();
      queries.push({ sql: compact, values });
      if (compact.startsWith("select current_user")) return { rows: [{ current_user: "postgres", safe_update: null }] };
      if (compact.includes("retailer_catalogue_actual_database_target")) return { rows: [{ target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" } }] };
      if (compact.includes("from public.nutrition_candidates")) return { rows: [candidate()] };
      if (compact.includes("from public.products")) return { rows: [{ id: "337", serving_size_g: null }] };
      if (compact.startsWith("update public.products")) return { rowCount: 1, rows: [{ id: "337" }] };
      return { rows: [] };
    },
  };
  const changed = await apply.applyTransaction(plan, {
    client,
    environment: {
      SUPPLEMENTSCOUT_PRODUCTION_PROJECT_REF: "aftboxmrdgyhizicfsfu",
      SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "redacted",
    },
  });
  assert.deepEqual(changed, {
    changed_products: [{ product_id: "337", fields: ["serving_size_g"] }],
    changed_variants: [],
  });
  assert.ok(queries.some((query) => query.sql === "commit"));
  const update = queries.find((query) => query.sql.startsWith("update public.products"));
  assert.match(update.sql, /^update public\.products set "serving_size_g"=\$1 where id=\$2 returning id$/);
  assert.doesNotMatch(queries.map((query) => query.sql).join("\n"), /update public\.(?:offers|retailer_products|nutrition_candidates)/);
});

test("controlled apply writes only the exact variant nutrition override", async () => {
  const reviewed = candidate({
    product_id: "38", product_variant_id: "726", source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
  });
  const plan = buildApprovedPlan([reviewed], [{ id: "38", name: "Pump" }], runId,
    "2026-09-11T12:00:00.000Z", [{ id: "726", product_id: "38", nutrition_override: {} }]);
  const queries = [];
  const client = {
    async query(sql, values) {
      const compact = String(sql).replace(/\s+/g, " ").trim();
      queries.push({ sql: compact, values });
      if (compact.startsWith("select current_user")) return { rows: [{ current_user: "postgres", safe_update: null }] };
      if (compact.includes("retailer_catalogue_actual_database_target")) return { rows: [{ target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" } }] };
      if (compact.includes("from information_schema.columns")) return { rows: [{ column_name: "product_variant_id" }, { column_name: "source_archive_uri" }] };
      if (compact.includes("from public.nutrition_candidates")) return { rows: [reviewed] };
      if (compact.includes("from public.products")) return { rows: [{ id: "38" }] };
      if (compact.startsWith("select id,product_id,nutrition_override")) return { rows: [{ id: "726", product_id: "38", nutrition_override: {} }] };
      if (compact.startsWith("update public.product_variants")) return { rowCount: 1, rows: [{ id: "726" }] };
      return { rows: [] };
    },
  };
  const result = await apply.applyTransaction(plan, {
    client,
    environment: {
      SUPPLEMENTSCOUT_PRODUCTION_PROJECT_REF: "aftboxmrdgyhizicfsfu",
      SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "redacted",
    },
  });
  assert.deepEqual(result.changed_products, []);
  assert.deepEqual(result.changed_variants, [{ product_id: "38", product_variant_id: "726", fields: ["serving_size_g"] }]);
  assert.equal(queries.filter((query) => query.sql.startsWith("update public.product_variants")).length, 1);
  assert.equal(queries.some((query) => query.sql.startsWith("update public.products")), false);
});

test("controlled apply blocks variant operations before the provenance migration", async () => {
  const reviewed = candidate({
    product_id: "38", product_variant_id: "726", source_file_sha256: pumpHash,
    source_archive_uri: pumpArchive,
  });
  const plan = buildApprovedPlan([reviewed], [{ id: "38", name: "Pump" }], runId,
    "2026-09-11T12:00:00.000Z", [{ id: "726", product_id: "38", nutrition_override: {} }]);
  const queries = [];
  const client = {
    async query(sql) {
      const compact = String(sql).replace(/\s+/g, " ").trim();
      queries.push(compact);
      if (compact.startsWith("select current_user")) return { rows: [{ current_user: "postgres", safe_update: null }] };
      if (compact.includes("retailer_catalogue_actual_database_target")) return { rows: [{ target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" } }] };
      if (compact.includes("from information_schema.columns")) return { rows: [] };
      return { rows: [] };
    },
  };
  await assert.rejects(apply.applyTransaction(plan, {
    client,
    environment: {
      SUPPLEMENTSCOUT_PRODUCTION_PROJECT_REF: "aftboxmrdgyhizicfsfu",
      SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "redacted",
    },
  }), /migration is required/);
  assert.ok(queries.includes("rollback"));
  assert.equal(queries.some((query) => query.startsWith("update public.")), false);
});

test("controlled apply blocks NUT-02B facts before its schema and writes the exact variant after it", async () => {
  const input = pumpInputs();
  const reviewed = structuredCandidate();
  const plan = buildApprovedPlan([reviewed], input.products, runId,
    "2026-09-11T18:00:00.000Z", input.variants);
  const environment = {
    SUPPLEMENTSCOUT_PRODUCTION_PROJECT_REF: "aftboxmrdgyhizicfsfu",
    SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "redacted",
  };
  const baseClient = (schemaColumns) => ({
    queries: [],
    async query(sql, values) {
      const compact = String(sql).replace(/\s+/g, " ").trim();
      this.queries.push({ sql: compact, values });
      if (compact.startsWith("select current_user")) return { rows: [{ current_user: "postgres", safe_update: null }] };
      if (compact.includes("retailer_catalogue_actual_database_target")) return { rows: [{ target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" } }] };
      if (compact.includes("from information_schema.columns")) return { rows: schemaColumns.map((column_name) => ({ column_name })) };
      if (compact.includes("from public.nutrition_candidates")) return { rows: [reviewed] };
      if (compact.includes("from public.products")) return { rows: [{ id: "38" }] };
      if (compact.startsWith("select id,product_id,nutrition_override")) return { rows: [{ id: "726", product_id: "38", nutrition_override: {} }] };
      if (compact.startsWith("update public.product_variants")) return { rowCount: 1, rows: [{ id: "726" }] };
      return { rows: [] };
    },
  });
  const before = baseClient(["product_variant_id", "source_archive_uri"]);
  await assert.rejects(apply.applyTransaction(plan, { client: before, environment }), /NUT-02B candidate schema migration is required/);
  assert.equal(before.queries.some((query) => query.sql.startsWith("update public.product_variants")), false);
  assert.ok(before.queries.some((query) => query.sql === "rollback"));

  const after = baseClient([
    "product_variant_id", "source_archive_uri", "information_state", "source_quantity_value",
    "source_quantity_unit", "quantity_basis", "serving_basis_value", "serving_basis_unit",
    "serving_basis_text", "ingredient_form", "ingredient_ratio",
  ]);
  const result = await apply.applyTransaction(plan, { client: after, environment });
  assert.deepEqual(result.changed_variants, [{ product_id: "38", product_variant_id: "726", fields: ["caffeine"] }]);
  const write = after.queries.find((query) => query.sql.startsWith("update public.product_variants"));
  assert.equal(JSON.parse(write.values[0]).caffeine.amount_per_serving_mg, 200);
  assert.equal(write.values[1], "726");
  assert.equal(write.values[2], "38");
});

test("controlled apply blocks structured creatine before NUT-03B and preserves declared-form mass after it", async () => {
  const input = pumpInputs();
  const reviewed = structuredCandidate({
    proposed_field: "creatine_declared_form_per_serving_mg",
    proposed_value: 3000,
    approved_value: 3000,
    source_quantity_value: 3,
    ingredient_form: "creatine_monohydrate",
  });
  const plan = buildApprovedPlan([reviewed], input.products, runId,
    "2026-09-11T19:00:00.000Z", input.variants);
  const environment = {
    SUPPLEMENTSCOUT_PRODUCTION_PROJECT_REF: "aftboxmrdgyhizicfsfu",
    SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "redacted",
  };
  const clientFor = (matchingConstraints) => ({
    queries: [],
    async query(sql, values) {
      const compact = String(sql).replace(/\s+/g, " ").trim();
      this.queries.push({ sql: compact, values });
      if (compact.startsWith("select current_user")) return { rows: [{ current_user: "postgres", safe_update: null }] };
      if (compact.includes("retailer_catalogue_actual_database_target")) return { rows: [{ target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" } }] };
      if (compact.includes("from information_schema.columns")) return { rows: [
        "product_variant_id", "source_archive_uri", "information_state", "source_quantity_value",
        "source_quantity_unit", "quantity_basis", "serving_basis_value", "serving_basis_unit",
        "serving_basis_text", "ingredient_form", "ingredient_ratio",
      ].map((column_name) => ({ column_name })) };
      if (compact.includes("from pg_constraint")) return { rows: [{ matching_constraints: matchingConstraints }] };
      if (compact.includes("from public.nutrition_candidates")) return { rows: [reviewed] };
      if (compact.includes("from public.products")) return { rows: [{ id: "38" }] };
      if (compact.startsWith("select id,product_id,nutrition_override")) return { rows: [{ id: "726", product_id: "38", nutrition_override: {} }] };
      if (compact.startsWith("update public.product_variants")) return { rowCount: 1, rows: [{ id: "726" }] };
      return { rows: [] };
    },
  });

  const before = clientFor(0);
  await assert.rejects(
    apply.applyTransaction(plan, { client: before, environment }),
    /NUT-03B structured creatine migration is required/,
  );
  assert.equal(before.queries.some((query) => query.sql.startsWith("update public.product_variants")), false);
  assert.ok(before.queries.some((query) => query.sql === "rollback"));

  const after = clientFor(3);
  const result = await apply.applyTransaction(plan, { client: after, environment });
  assert.deepEqual(result.changed_variants, [{ product_id: "38", product_variant_id: "726", fields: ["creatine"] }]);
  const write = after.queries.find((query) => query.sql.startsWith("update public.product_variants"));
  const fact = JSON.parse(write.values[0]).creatine;
  assert.equal(fact.amount_per_serving_mg, 3000);
  assert.equal(fact.amount_subject, "declared_ingredient_form");
  assert.equal(fact.ingredient_form, "creatine_monohydrate");
  assert.equal("creatine_per_serving_g" in JSON.parse(write.values[0]), false);
});

test("controlled apply blocks citrulline components before their migration and preserves each mass after it", async () => {
  const existing = { serving_size_g: 17, beta_alanine: { information_state: "no_information" } };
  const input = pumpInputs(existing);
  const reviewed = citrullineComponents();
  const plan = buildApprovedPlan(reviewed, input.products, runId,
    "2026-09-13T12:00:00.000Z", input.variants);
  const environment = {
    SUPPLEMENTSCOUT_PRODUCTION_PROJECT_REF: "aftboxmrdgyhizicfsfu",
    SUPPLEMENTSCOUT_PRODUCTION_OWNER_DATABASE_URL: "redacted",
  };
  const clientFor = (matchingConstraints) => ({
    queries: [],
    async query(sql, values) {
      const compact = String(sql).replace(/\s+/g, " ").trim();
      this.queries.push({ sql: compact, values });
      if (compact.startsWith("select current_user")) return { rows: [{ current_user: "postgres", safe_update: null }] };
      if (compact.includes("retailer_catalogue_actual_database_target")) return { rows: [{ target: { target_environment: "PRODUCTION", project_ref: "aftboxmrdgyhizicfsfu", database_identity: "supplementscout-production:aftboxmrdgyhizicfsfu" } }] };
      if (compact.includes("from information_schema.columns")) return { rows: [
        "product_variant_id", "source_archive_uri", "information_state", "source_quantity_value",
        "source_quantity_unit", "quantity_basis", "serving_basis_value", "serving_basis_unit",
        "serving_basis_text", "ingredient_form", "ingredient_ratio",
      ].map((column_name) => ({ column_name })) };
      if (compact.includes("from pg_constraint")) return { rows: [{ matching_constraints: matchingConstraints }] };
      if (compact.includes("from public.nutrition_candidates")) return { rows: reviewed };
      if (compact.includes("from public.products")) return { rows: [{ id: "38" }] };
      if (compact.startsWith("select id,product_id,nutrition_override")) return { rows: [{ id: "726", product_id: "38", nutrition_override: existing }] };
      if (compact.startsWith("update public.product_variants")) return { rowCount: 1, rows: [{ id: "726" }] };
      return { rows: [] };
    },
  });

  const before = clientFor(0);
  await assert.rejects(
    apply.applyTransaction(plan, { client: before, environment }),
    /Multi-component citrulline migration is required/,
  );
  assert.equal(before.queries.some((query) => query.sql.startsWith("update public.product_variants")), false);
  assert.ok(before.queries.some((query) => query.sql === "rollback"));

  const after = clientFor(3);
  const result = await apply.applyTransaction(plan, { client: after, environment });
  assert.deepEqual(result.changed_variants, [{
    product_id: "38", product_variant_id: "726", fields: ["citrulline_components"],
  }]);
  const write = after.queries.find((query) => query.sql.startsWith("update public.product_variants"));
  const written = JSON.parse(write.values[0]);
  assert.deepEqual(written.beta_alanine, existing.beta_alanine);
  assert.deepEqual(written.citrulline_components.map((component) => [
    component.ingredient_form, component.amount_per_serving_mg,
  ]), [["citrulline_malate", 2500], ["l_citrulline", 500]]);
});
// Reviewed catalogue fields use this executor without entering the nutrition candidate contract.
const reviewedMetadata = require("./lib/nutrition-reviewed-catalogue-metadata");

function reviewedMetadataFixture(flavour = false) {
  const product = { id: 101, is_active: true, merged_into_product_id: null, name: "Reviewed product",
    product_format: flavour ? "powder" : "softgel", unit_count: null, unit_type: null,
    serving_count_verified: null, unit_pricing_verified: false, nutrition_verified: false };
  const variant = { id: 202, product_id: 101, is_active: true, is_default: false,
    size_value: flavour ? 375 : 90, size_unit: flavour ? "g" : "servings", pack_count: 1,
    flavour_code: null, flavour_label: null, variant_key: "existing-exact-variant" };
  const row = { sku: "EXACT1", variant_id: variant.id, product,
    variants: [{ id: 201, product_id: 101, is_active: true, is_default: true }, variant],
    bindings: [{ id: 303, product_id: 101, product_variant_id: 202,
      external_name: flavour ? "Reviewed 375g Chocolate" : "Reviewed 90 Softgels", external_options: {} }],
    changes: flavour ? { flavour_code: "chocolate", flavour_label: "Chocolate" } :
      { unit_count: 90, unit_type: "softgel", serving_count_verified: 90, unit_pricing_verified: true } };
  if (!flavour) row.reviewed_source = {
    shopify_variant_id: "123", manufacturer_evidence_sha256: "a".repeat(64), merchant_description_sha256: "b".repeat(64),
  };
  return { schema_version: 1, kind: reviewedMetadata.KIND,
    operation: flavour ? "exact-variant-flavour" : "verified-product-pack", target_environment: "PRODUCTION",
    run_id: "synthetic-reviewed-metadata", review_sha256: "c".repeat(64), fact_review_sha256s: ["d".repeat(64)], rows: [row] };
}

test("reviewed catalogue metadata rejects unapproved or resealed bytes before connecting", async () => {
  const plan = reviewedMetadataFixture();
  const bytes = Buffer.from(JSON.stringify(plan));
  const freshHash = require("node:crypto").createHash("sha256").update(bytes).digest("hex");
  assert.throws(() => reviewedMetadata.validatePackage(bytes, freshHash), /Exact reviewed metadata byte hash/);
  assert.throws(() => reviewedMetadata.validatePackage(Buffer.from("tampered"), freshHash), /Exact reviewed metadata byte hash/);
  await assert.rejects(apply.applyTransaction(plan, { reviewedMetadataBytes: bytes, metadataApproval: freshHash }), /Exact reviewed metadata byte hash/);
});

test("reviewed catalogue metadata retains exact types, native identity and independently verified count eligibility", () => {
  assert.equal(reviewedMetadata.validateTypedPlan(reviewedMetadataFixture()).rows[0].changes.unit_type, "softgel");
  for (const mutate of [
    p => { p.target_environment = "STAGING"; },
    p => { p.rows.push(structuredClone(p.rows[0])); },
    p => { p.rows[0].product.id = 999; },
    p => { p.rows[0].variant_id = 999; },
    p => { p.rows[0].changes.unit_type = "capsule"; },
    p => { p.rows[0].changes.unit_count = 120; },
    p => { p.rows[0].changes.serving_count_verified = 0; },
    p => { p.rows[0].changes.unit_pricing_verified = false; },
    p => { p.rows[0].changes.nutrition_verified = true; },
    p => { p.rows[0].bindings[0].external_options = { physical_unit_count: "60", physical_format: "softgel" }; },
    p => { p.rows[0].bindings[0].product_variant_id = 201; },
    p => { p.rows[0].variants.push({ ...p.rows[0].variants[1], id: 203, size_value: 30 }); },
  ]) {
    const plan = reviewedMetadataFixture();
    mutate(plan);
    assert.throws(() => reviewedMetadata.validateTypedPlan(plan));
  }
  const flavour = reviewedMetadataFixture(true);
  assert.equal(reviewedMetadata.validateTypedPlan(flavour).rows[0].changes.flavour_code, "chocolate");
  flavour.rows[0].changes.flavour_label = "Vanilla";
  assert.throws(() => reviewedMetadata.validateTypedPlan(flavour), /Invalid exact variant flavour pair/);
});

test("reviewed catalogue metadata updates fixed fields and reads back all exact rows and bindings", async () => {
  for (const flavour of [false, true]) {
    const plan = reviewedMetadata.validateTypedPlan(reviewedMetadataFixture(flavour));
    const reviewed = plan.rows[0];
    const products = [structuredClone(reviewed.product)], variants = structuredClone(reviewed.variants), mappings = structuredClone(reviewed.bindings);
    const calls = [];
    const client = {
      async query(sql, values) {
        calls.push(sql);
        if (sql.startsWith("update public.")) {
          Object.assign(flavour ? variants[1] : products[0], reviewed.changes);
          assert.deepEqual(values, flavour ? ["chocolate", "Chocolate", 101, 202] : [90, "softgel", 90, true, 101]);
          return { rowCount: 1 };
        }
        const selected = sql.includes("public.products") ? products : sql.includes("public.product_variants") ? variants : mappings;
        return { rows: selected.map(row => ({ row })) };
      },
    };
    await reviewedMetadata.applyReviewedRows(client, plan);
    assert.equal(calls.filter(sql => sql.startsWith("update ")).length, 1);
    assert.equal(calls.filter(sql => sql.endsWith("for update")).length, 2);
    assert.equal(calls.filter(sql => sql.endsWith("for share")).length, 1);
    assert.equal(products[0].nutrition_verified, false);
    assert.equal(variants[1].variant_key, "existing-exact-variant");
    await reviewedMetadata.verifyState(client, plan, { applied: true });
    await assert.rejects(reviewedMetadata.applyReviewedRows(client, plan), /before-state/);
    mappings.push({ ...mappings[0], id: 304 });
    await assert.rejects(reviewedMetadata.verifyState(client, plan, { applied: true }), /after-state/);
  }
});

test("reviewed canonical image recovery rejects non-image writes and verifies exact source identity", async () => {
  const plan = reviewedMetadataFixture();
  const sourceHash = "e".repeat(64);
  const permissionHash = "be5bff4add7595900817400a572e396dfa9558a816a5cd28716fa90a0dcebd1c";
  plan.operation = "exact-missing-product-image";
  plan.review_sha256 = "18fdf23f8ea9b2cb6c4d3b6d2d3071cf1b23d4229e0abe4f7ed10f0e6c92de7e";
  plan.fact_review_sha256s = [sourceHash, permissionHash];
  const row = plan.rows[0];
  Object.assign(row.product, { image: null, merged_at: null });
  Object.assign(row.bindings[0], { retailer_id: 17, external_product_id: "7003", external_variant_id: "7004", external_sku: row.sku });
  row.reviewed_source = { mapping_id: 303, retailer_id: 17, external_product_id: "7003", external_variant_id: "7004",
    image_id: "7005", method: "EXACT_SHOPIFY_VARIANT_IMAGE", source_evidence_sha256: sourceHash, display_permission_sha256: permissionHash };
  row.changes = { image: "https://cdn.shopify.com/s/files/1/1234/exact-pack.png?v=42" };
  assert.equal(reviewedMetadata.validateTypedPlan(plan), plan);
  for (const mutate of [
    copy => { copy.target_environment = "STAGING"; },
    copy => { copy.rows[0].product.id++; },
    copy => { copy.rows[0].product.image = row.changes.image; },
    copy => { copy.rows[0].bindings[0].external_variant_id = "7006"; },
    copy => { copy.rows[0].reviewed_source.source_evidence_sha256 = "f".repeat(64); },
    copy => { copy.rows[0].changes.name = "Unauthorised"; },
    copy => { copy.rows[0].changes.image = "https://cdn.shopify.com.evil.test/s/files/1/image.png"; },
    copy => { copy.rows[0].changes.image = "https://cdn.shopify.com/s/files/1/a%5Cb.png"; },
  ]) {
    const changed = structuredClone(plan);
    mutate(changed);
    assert.throws(() => reviewedMetadata.validateTypedPlan(changed));
  }
  const dbProduct = structuredClone(row.product);
  const statements = [];
  const client = { async query(sql, values) {
    statements.push(sql);
    if (sql.startsWith("select to_jsonb(p)")) return { rows: [{ row: structuredClone(dbProduct) }] };
    if (sql.startsWith("select to_jsonb(v)")) return { rows: row.variants.map(row => ({ row })) };
    if (sql.startsWith("select to_jsonb(m)")) return { rows: row.bindings.map(row => ({ row })) };
    assert.equal(sql, "update public.products set image=$1 where id=$2 and image is not distinct from $3::text returning id");
    assert.deepEqual(values, [row.changes.image, row.product.id, null]);
    dbProduct.image = values[0];
    return { rowCount: 1 };
  } };
  dbProduct.name = "Changed exact pack";
  await assert.rejects(reviewedMetadata.applyReviewedRows(client, plan), /before-state/);
  assert.equal(statements.some(sql => sql.startsWith("update")), false);
  dbProduct.name = row.product.name;
  const applied = await reviewedMetadata.applyReviewedRows(client, plan);
  assert.deepEqual(applied, { changed_products: [{ product_id: "101", fields: ["image"] }], changed_variants: [] });
  await reviewedMetadata.verifyState(client, plan, { applied: true });
  await assert.rejects(reviewedMetadata.applyReviewedRows(client, plan), /before-state/);
  assert.equal(statements.filter(sql => sql.startsWith("update")).length, 1);
});

function reviewedWeightFixture() {
  const product = { id: 157, is_active: true, merged_into_product_id: null, name: "Serious Mass 2.7kg" };
  const variants = ["Banana", "Vanilla"].map((flavour, index) => ({
    id: 776 + index, product_id: 157, variant_key: `${flavour.toLowerCase()}-2700g`,
    display_name: `${flavour} / 2.7kg`, flavour_code: flavour.toLowerCase(), pack_count: 1,
    size_value: 2700, size_unit: "g", product_format: "powder", is_default: false, is_active: true,
  }));
  const bindings = variants.map((variant, index) => ({
    id: 123 + index, product_id: 157, product_variant_id: variant.id, retailer_id: 5,
  }));
  const offers = bindings.map((binding, index) => ({
    id: 321 + index, product_id: 157, product_variant_id: binding.product_variant_id,
    retailer_product_id: binding.id, retailer_id: binding.retailer_id, price: 54, shipping_cost: 4,
  }));
  return {
    schema_version: 1, kind: reviewedMetadata.KIND, operation: "exact-variant-weight",
    target_environment: "STAGING", run_id: "serious-mass-staging-test",
    review_sha256: "a".repeat(64), fact_review_sha256s: ["b".repeat(64)],
    rows: [{ product, variants, bindings, offers,
      history: offers.map(offer => ({ id: 1000 + offer.id, offer_id: offer.id, price: 53 })),
      changes: variants.map(variant => ({
        variant_id: variant.id, size_value: 2730, display_name: variant.display_name.replace("2.7kg", "2730 g"),
      })),
    }],
  };
}

test("reviewed weight rejects unrelated variants, duplicate identities, changed flavours and broken offer history bindings", () => {
  assert.equal(reviewedMetadata.validateTypedPlan(reviewedWeightFixture()).rows[0].changes.length, 2);
  for (const mutate of [
    p => { p.rows[0].changes[0].variant_id = 44; },
    p => { p.rows[0].changes[0].display_name = "Chocolate / 2730 g"; },
    p => { p.rows[0].changes[0].display_name = "Banana / 2700 g"; },
    p => { p.rows[0].changes[0].variant_key = "another-key"; },
    p => { p.rows[0].variants[0].size_unit = "servings"; },
    p => { p.rows[0].offers[0].retailer_id = 6; },
    p => { p.rows[0].history[0].offer_id = 123; },
    p => { p.rows[0].variants.push({ ...p.rows[0].variants[0], id: 900, size_value: 2730 }); },
  ]) {
    const plan = reviewedWeightFixture();
    mutate(plan);
    assert.throws(() => reviewedMetadata.validateTypedPlan(plan));
  }
});

test("reviewed weight changes only the measured fields and fails closed on commercial drift or replay", async () => {
  const plan = reviewedMetadata.validateTypedPlan(reviewedWeightFixture());
  const row = plan.rows[0];
  const actual = structuredClone(row);
  const writes = [];
  const client = {
    async query(sql, values) {
      if (sql.startsWith("update public.product_variants")) {
        const [size_value, display_name, product, variant] = values;
        assert.equal(product, row.product.id);
        Object.assign(actual.variants.find(v => v.id === variant), { size_value, display_name });
        writes.push(variant);
        return { rowCount: 1 };
      }
      const state = sql.startsWith("select to_jsonb(p)") ? [actual.product] :
        sql.startsWith("select to_jsonb(v)") ? actual.variants :
        sql.startsWith("select to_jsonb(m)") ? actual.bindings :
        sql.startsWith("select to_jsonb(o)") ? actual.offers : actual.history;
      return { rows: state.map(value => ({ row: structuredClone(value) })) };
    },
  };
  actual.history[0].price += 1;
  await assert.rejects(reviewedMetadata.applyReviewedRows(client, plan), /before-state/);
  assert.deepEqual(writes, []);
  actual.history[0].price = row.history[0].price;
  const receipt = await reviewedMetadata.applyReviewedRows(client, plan);
  assert.deepEqual(writes, [776, 777]);
  assert.equal(receipt.changed_variants.length, 2);
  assert.deepEqual(actual.bindings, row.bindings);
  assert.deepEqual(actual.offers, row.offers);
  assert.deepEqual(actual.history, row.history);
  assert.deepEqual(actual.variants.map(v => v.variant_key), row.variants.map(v => v.variant_key));
  await reviewedMetadata.verifyState(client, plan, { applied: true });
  await assert.rejects(reviewedMetadata.applyReviewedRows(client, plan), /before-state/);
  assert.deepEqual(writes, [776, 777]);
});
