const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");
const manifest = require("../config/retailers/six-pack-approved-offer-manifest.json");
const { ZERO_FIELDS, ZERO_ROWS } = require("./lib/retailer-offer-sync/action-contract");
const { bindSeasonalPriceEvidence } = require("./lib/retailer-offer-sync/seasonal-price-evidence");
const { loadReviewedMassOosManifest } = require("./six-pack-offer-refresh");
const {
  executeApprovedPlans,
  executionCounts,
  parseArgs,
  validatePlansReadOnly,
  validateArtifactScope,
} = require("./six-pack-offer-refresh-executor");

test("all four workflow source loops stop permanent failures and bound transient retries without replaying writes", () => {
  const workflow = fs.readFileSync(path.join(__dirname, "..", ".github/workflows/six-pack-offer-refresh.yml"), "utf8");
  const loops = [...workflow.matchAll(/          for attempt in 1 2 3 4 5; do\r?\n[\s\S]*?          done/g)]
    .map((m) => m[0].replace(/\$\{\{[^}]*\}\}/g, "test-only-reviewed-fingerprint"));
  assert.equal(loops.length, 4);
  const cli = fs.readFileSync(path.join(__dirname, "six-pack-offer-refresh.js"), "utf8");
  assert.match(cli, /process\.exitCode = isPermanentSourceError\(error\) \|\| \["TARGET_MISMATCH", "CATALOGUE_POLICY_SCOPE_BLOCKED", "CATALOGUE_SCOPE_NOT_ACTIVATED", "IDEMPOTENCY_RECEIPT_INVALID"\]\.includes\(error\.code\) \? 2 : 1/);
  const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "/bin/bash";
  for (const loop of loops) {
    assert.match(loop, /node scripts\/six-pack-offer-refresh\.js/);
    assert.doesNotMatch(loop, /node scripts\/six-pack-offer-refresh-executor\.js/);
    for (const scenario of [
      { statuses: [2], calls: 1, sleeps: 0, exit: 2 },
      { statuses: [1, 1, 0], calls: 3, sleeps: 2, exit: 0 },
      { statuses: [1, 1, 1, 1, 1], calls: 5, sleeps: 4, exit: 1 },
      { statuses: [0], calls: 1, sleeps: 0, exit: 0 },
    ]) {
      const script = `set -e -o pipefail
calls=0; sleeps=0; reviewed_args=()
statuses=(${scenario.statuses.join(" ")})
node() { local status=\${statuses[$calls]}; calls=$((calls + 1)); return "$status"; }
sleep() { sleeps=$((sleeps + 1)); }
trap 'printf "calls=%s sleeps=%s\\n" "$calls" "$sleeps"' EXIT
${loop}
`;
      const result = spawnSync(bash, ["--noprofile", "--norc", "-c", script], { encoding: "utf8" });
      assert.ifError(result.error);
      assert.equal(result.status, scenario.exit, result.stderr);
      assert.equal(result.stdout.trim(), `calls=${scenario.calls} sleeps=${scenario.sleeps}`);
    }
  }
});

test("current active scope rejects an archived 506-row artifact containing owner-withdrawn bindings", () => {
  const current = require("../config/retailers/six-pack-approved-offer-manifest-owner-withdrawal-v2.json");
  assert.equal(current.rows.length, 504);
  assert.throws(() => validateArtifactScope(artifact(), current), /scope|manifest|artifact/i);
  const activeIds = new Set(current.rows.map(row => row.offer_id)), active = artifact();
  active.plans = active.plans.filter(row => activeIds.has(row.resolved_plan.offer.id));
  const sourceRows = new Set(active.plans.map(row => row.row_number));
  active.source_rows = active.source_rows.filter(row => sourceRows.has(row.row_number));
  assert.equal(validateArtifactScope(active, current).length, 504);
});

function artifact() {
  const createdAt = new Date().toISOString();
  const previousCheckedAt = new Date(Date.parse(createdAt) - 86400000).toISOString();
  const sourceHash = "a".repeat(64);
  return {
    environment_marker: "production",
    created_at: createdAt,
    blocked_rows: [],
    source_rows: manifest.rows.map((row, index) => ({
      row_number: String(index + 2),
      normalized_source_row: { source: { external_product_id: row.external_product_id, external_variant_id: row.external_variant_id } },
    })),
    plans: manifest.rows.map((row, index) => ({
      row_number: String(index + 2),
      resolved_plan: {
        meta: { operation_type: "verify_offer_no_change", source_captured_at: createdAt, source_snapshot_sha256: sourceHash },
        product: { action: "existing", id: row.canonical_product_id },
        product_variant: { action: "existing", id: row.canonical_variant_id },
        retailer: { action: "existing", id: "11" },
        retailer_product: { action: "noop", id: row.mapping_id, values: { external_url: row.clean_offer_url } },
        offer: { action: "verify_no_change", id: row.offer_id, values: { price: "10.00", shipping_cost: "4.99", total_price: "14.99", in_stock: true, url: "https://6pack-supplements.co.uk/product/test/", last_checked_at: createdAt } },
        price_history: { action: "noop" },
        approval: { approved: false, approval_type: "none" },
        expected_state: {
          retailer_product: { external_url: row.clean_offer_url },
          offer: { price: "10.00", shipping_cost: "4.99", total_price: "14.99", in_stock: true, url: "https://6pack-supplements.co.uk/product/test/", last_checked_at: previousCheckedAt },
        },
      },
    })),
  };
}

function reviewedArtifact() {
  const value = artifact();
  const reviewed = loadReviewedMassOosManifest(
    "2026-08-11-whey-isolate-stock",
    manifest
  );
  value.run_id = `six-pack-reviewed-mass-oos-${reviewed.sha256}-fixture`;
  for (const reviewedRow of reviewed.manifest.rows) {
    const index = manifest.rows.findIndex((row) => row.offer_id === reviewedRow.offer_id);
    const plan = value.plans[index].resolved_plan;
    plan.meta.operation_type = "standard_import";
    plan.offer.action = "update";
    plan.offer.values.price = reviewedRow.new_price;
    plan.offer.values.shipping_cost = "4.99";
    plan.offer.values.total_price = "46.98";
    plan.offer.values.in_stock = false;
    plan.expected_state.offer.price = reviewedRow.old_price;
    plan.expected_state.offer.shipping_cost = "4.99";
    plan.expected_state.offer.total_price = "46.98";
    plan.expected_state.offer.in_stock = true;
  }
  return { value, reviewed };
}

test("executor accepts only the exact approved existing-offer scope", () => {
  assert.equal(validateArtifactScope(artifact(), manifest).length, manifest.rows.length);
  const changed = artifact();
  changed.plans[0].resolved_plan.product.id = "999";
  assert.throws(() => validateArtifactScope(changed, manifest), /Unsafe or mismatched/);
});

test("executor accepts a unique safe subset from the immutable manifest", () => {
  const subset = artifact();
  subset.plans = subset.plans.slice(0, 25);
  subset.source_rows = subset.source_rows.slice(0, 25);
  assert.equal(validateArtifactScope(subset, manifest).length, 25);

  subset.plans[0].resolved_plan.product.id = "999";
  assert.throws(() => validateArtifactScope(subset, manifest), /Unsafe or mismatched/);
});

test("full approved freshness plan executes every one of the 506 verified rows", async () => {
  const plans = validateArtifactScope(artifact(), manifest);
  const executed = await executeApprovedPlans(plans, async (entry) => ({
    row_number: entry.row_number,
    operation_type: entry.operation_type,
  }));

  assert.deepEqual(executionCounts(plans, executed, manifest.approved_mapping_count), {
    approved_mapping_count: manifest.approved_mapping_count,
    executable_plan_count: manifest.approved_mapping_count,
    verified_plan_count: manifest.approved_mapping_count,
    executed_plan_count: manifest.approved_mapping_count,
    review_row_count: 0,
    blocked_row_count: 0,
    expected_deltas: {
      row_count_deltas: ZERO_ROWS,
      logical_field_deltas: { ...ZERO_FIELDS, last_checked_at_updates: manifest.approved_mapping_count },
    },
  });
});

test("executor validates the complete artifact in one read-only role transaction before writes", async () => {
  const queries = [];
  const plans = artifact().plans.slice(0, 2);
  const client = {
    query: async (sql, params) => {
      queries.push({ sql, params });
      if (sql.startsWith("select session_user")) {
        return { rows: [{ session_user: "validator_login", current_user: "retailer_catalogue_production_validator", transaction_read_only: "on" }] };
      }
      if (sql.startsWith("select public.validate_product_import_plan_read_only")) {
        return { rows: [{ result: { valid: true } }] };
      }
      return { rows: [] };
    },
  };
  const validated = await validatePlansReadOnly(plans, client);
  assert.equal(validated.length, 2);
  assert.equal(queries[0].sql, "begin read only");
  assert.equal(queries.at(-1).sql, "commit");
  assert.equal(
    queries.filter((entry) => entry.sql.startsWith("select public.validate_product_import_plan_read_only")).length,
    2
  );
  assert.deepEqual(
    queries.filter((entry) => entry.sql.startsWith("select public.validate_product_import_plan_read_only")).map((entry) => entry.params[0]),
    plans.map((entry) => entry.resolved_plan)
  );
});

test("executor rechecks a seasonal anchor under the read-only validator before approval", async () => {
  const entry = artifact().plans[0];
  const row = manifest.rows[0];
  const now = Date.now();
  const captures = { first_at: new Date(now - 2000).toISOString(), second_at: new Date(now - 1000).toISOString(),
    first_source_fingerprint: "b".repeat(64), second_source_fingerprint: "c".repeat(64) };
  const witness = { offer_id: row.offer_id, kind: "return-to-regular",
    regular_pence: 2400, discount_pence: 1200, quote_sha256: "d".repeat(64) };
  const target = { retailer_product_id: row.mapping_id, external_product_id: row.external_product_id,
    external_variant_id: row.external_variant_id, last_checked_at: entry.resolved_plan.expected_state.offer.last_checked_at,
    shipping_cost: "4.99" };
  const history = { offer_id: row.offer_id, identity_series_id: "20", current_history_id: "32",
    regular_history_id: "19", regular_checked_at: "2026-12-13T01:02:03.000000Z", current_history_status: "proven" };
  const [proof] = bindSeasonalPriceEvidence([{ retailer_id: "11", ...witness, ...target, ...history }], [witness], captures);
  entry.seasonal_price_evidence = proof;
  const statements = [];
  let hasAnchor = true;
  const client = {
    query: async (sql, params) => {
      statements.push(sql);
      if (sql.startsWith("select session_user")) {
        return { rows: [{ session_user: "validator_login", current_user: "retailer_catalogue_production_validator", transaction_read_only: "on" }] };
      }
      if (sql.startsWith("select public.validate_product_import_plan_read_only")) {
        return { rows: [{ result: { valid: true } }] };
      }
      if (sql.includes("from jsonb_to_recordset")) {
        assert.deepEqual(params.slice(1), [11, proof.captures.first_at, false]);
        assert.deepEqual(JSON.parse(params[0]), [{ ...witness, ...target }]);
        return { rows: hasAnchor ? [history] : [] };
      }
      return { rows: [] };
    },
  };
  await validatePlansReadOnly([entry], client);
  assert.equal(statements.at(-1), "commit");
  hasAnchor = false;
  await assert.rejects(validatePlansReadOnly([entry], client), /Seasonal price history changed or proof expired/);
  assert.equal(statements.at(-1), "rollback");
});

test("executor counts and executes only the 492 approved plans in a reviewed mixed scope", async () => {
  const mixed = artifact();
  mixed.plans = mixed.plans.slice(0, 492);
  mixed.source_rows = mixed.source_rows.slice(0, 492);
  const plans = validateArtifactScope(mixed, manifest);
  const executedOfferIds = [];
  const rows = await executeApprovedPlans(plans, async (entry) => {
    executedOfferIds.push(String(entry.resolved_plan.offer.id));
    return { row_number: entry.row_number, operation_type: entry.operation_type };
  });

  assert.deepEqual(executionCounts(plans, rows, manifest.approved_mapping_count), {
    approved_mapping_count: 506,
    executable_plan_count: 492,
    verified_plan_count: 492,
    executed_plan_count: 492,
    review_row_count: 14,
    blocked_row_count: 0,
    expected_deltas: {
      row_count_deltas: ZERO_ROWS,
      logical_field_deltas: { ...ZERO_FIELDS, last_checked_at_updates: 492 },
    },
  });
  assert.equal(executedOfferIds.length, 492);
  assert.deepEqual(executedOfferIds, mixed.plans.map((entry) => String(entry.resolved_plan.offer.id)));
});

test("6 Pack verified no-change contract permits only a newer last_checked_at", () => {
  const valid = artifact();
  assert.equal(validateArtifactScope(valid, manifest).length, 506);
  const before = valid.plans[0].resolved_plan.expected_state.offer;
  const after = valid.plans[0].resolved_plan.offer.values;
  assert.deepEqual(
    { ...after, last_checked_at: undefined },
    { ...before, last_checked_at: undefined }
  );
  assert.notEqual(after.last_checked_at, before.last_checked_at);

  for (const [field, value] of [
    ["price", "11.00"],
    ["shipping_cost", "0.00"],
    ["total_price", "15.99"],
    ["in_stock", false],
    ["url", "https://6pack-supplements.co.uk/product/changed/"],
  ]) {
    const changed = artifact();
    changed.plans[0].resolved_plan.offer.values[field] = value;
    assert.throws(() => validateArtifactScope(changed, manifest));
  }

  const mappingChange = artifact();
  mappingChange.plans[0].resolved_plan.retailer_product.action = "update";
  assert.throws(
    () => validateArtifactScope(mappingChange, manifest),
    /may update only last_checked_at/
  );

  const historyChange = artifact();
  historyChange.plans[0].resolved_plan.price_history.action = "create";
  assert.throws(() => validateArtifactScope(historyChange, manifest));

  const unchangedTimestamp = artifact();
  unchangedTimestamp.plans[0].resolved_plan.offer.values.last_checked_at =
    unchangedTimestamp.plans[0].resolved_plan.expected_state.offer.last_checked_at;
  assert.throws(
    () => validateArtifactScope(unchangedTimestamp, manifest),
    /may update only last_checked_at/
  );
});

test("standard price update requires atomic history and preserves the mapping", () => {
  const value = artifact();
  const plan = value.plans[0].resolved_plan;
  plan.meta.operation_type = "standard_import";
  plan.offer.action = "update";
  plan.offer.values.price = "11.00";
  plan.offer.values.total_price = "15.99";
  plan.price_history.action = "create";
  const plans = validateArtifactScope(value, manifest);
  assert.equal(plans.length, 506);
  assert.deepEqual(executionCounts(plans, plans, manifest.approved_mapping_count).expected_deltas, {
    row_count_deltas: { ...ZERO_ROWS, price_history: 1 },
    logical_field_deltas: { ...ZERO_FIELDS, last_checked_at_updates: 506, offer_price_updates: 1, offer_total_updates: 1 },
  });

  const missingHistory = artifact();
  missingHistory.plans[0].resolved_plan.meta.operation_type = "standard_import";
  missingHistory.plans[0].resolved_plan.offer.action = "update";
  missingHistory.plans[0].resolved_plan.offer.values.price = "11.00";
  missingHistory.plans[0].resolved_plan.offer.values.total_price = "15.99";
  assert.throws(() => validateArtifactScope(missingHistory, manifest), /update contract mismatch/);
});

test("executor independently accepts only the exact selected two-row MASS_OOS artifact", () => {
  const { value, reviewed } = reviewedArtifact();
  assert.throws(() => validateArtifactScope(value, manifest), /independent execution guardrails/);
  assert.equal(validateArtifactScope(value, manifest, reviewed).length, manifest.rows.length);

  const extra = reviewedArtifact();
  extra.value.plans[0].resolved_plan.meta.operation_type = "standard_import";
  extra.value.plans[0].resolved_plan.offer.action = "update";
  extra.value.plans[0].resolved_plan.offer.values.in_stock = false;
  assert.throws(
    () => validateArtifactScope(extra.value, manifest, extra.reviewed),
    /changed row scope drift/
  );

  const wrongSelector = reviewedArtifact();
  wrongSelector.value.run_id = "six-pack-refresh-unreviewed";
  assert.throws(
    () => validateArtifactScope(wrongSelector.value, manifest, wrongSelector.reviewed),
    /selector or manifest binding mismatch/
  );
});

test("executor CLI preserves the exact reviewed selector and rejects unknown selectors", () => {
  const selected = parseArgs([
    "--artifact=tmp/preflight.json",
    "--output=tmp/execution.json",
    "--reviewed-mass-oos=2026-08-11-whey-isolate-stock",
  ]);
  assert.equal(selected.reviewedMassOosSelector, "2026-08-11-whey-isolate-stock");
  assert.equal(selected["reviewed-mass-oos"], "2026-08-11-whey-isolate-stock");
  assert.throws(
    () => parseArgs([
      "--artifact=tmp/preflight.json",
      "--output=tmp/execution.json",
      "--reviewed-mass-oos=unknown",
    ]),
    /Unknown reviewed MASS_OOS selector/
  );
});

test("scheduled workflow always preflights, applies through split roles and verifies idempotency", () => {
  const workflow = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "six-pack-offer-refresh.yml"), "utf8");
  assert.match(workflow, /cron: "17 3 \* \* \*"/);
  assert.match(workflow, /^  workflow_dispatch:/m);
  assert.match(workflow, /operation:[\s\S]*?default: dry-run[\s\S]*?type: choice[\s\S]*?options:[\s\S]*?- dry-run/);
  assert.doesNotMatch(workflow, /^  push:/m);
  assert.doesNotMatch(workflow, /github\.event_name == 'push'|\bpush\|schedule\b/);
  const applyStep = workflow.match(/- name: Apply exact approved manifest[\s\S]*?(?=\n\s{6}- name:)/)?.[0] || "";
  assert.match(applyStep, /if: \$\{\{ github\.event_name == 'schedule' \|\| inputs\.operation == 'apply' \|\| inputs\.operation == 'reviewed-mass-oos-apply' \}\}/);
  assert.doesNotMatch(applyStep, /apply-reviewed/);
  assert.doesNotMatch(applyStep, /inputs\.operation == 'dry-run'|github\.event_name == 'workflow_dispatch'/);
  assert.match(workflow, /Fresh live-source dry-run/);
  assert.match(workflow, /SIX_PACK_SYNC_APPROVER_DATABASE_URL:[\s\S]*JONS_SYNC_APPROVER_DATABASE_URL/);
  assert.match(workflow, /SIX_PACK_SYNC_EXECUTOR_DATABASE_URL:[\s\S]*JONS_SYNC_EXECUTOR_DATABASE_URL/);
  assert.match(applyStep, /SIX_PACK_SYNC_VALIDATOR_DATABASE_URL:[\s\S]*JONS_SYNC_VALIDATOR_DATABASE_URL/);
  assert.match(workflow, /--require-no-change=true/);
  assert.equal((workflow.match(/--isolate-unsafe=true/g) || []).length, 4);
  assert.match(workflow, /name: Upload refresh evidence[\s\S]*?if: always\(\)[\s\S]*?tmp\/six-pack-offer-refresh\/\*\.json/);
  const testsStep = workflow.match(/- name: Test 6 Pack refresh contracts[\s\S]*?(?=\n\s{6}- name:)/)?.[0] || "";
  assert.doesNotMatch(testsStep, /SUPABASE_SERVICE_ROLE_KEY|DATABASE_URL/);
  const { jobs } = require("js-yaml").load(workflow);
  const readers = Object.values(jobs).flatMap(job => job.steps.filter(step => step.run?.includes("node scripts/six-pack-offer-refresh.js")));
  assert.equal(readers.length, 4);
  for (const step of readers) {
    assert.equal(step.env.SIX_PACK_SYNC_VALIDATOR_DATABASE_URL, "${{ secrets.JONS_SYNC_VALIDATOR_DATABASE_URL }}");
    for (const name of ["SUPABASE_SERVICE_ROLE_KEY", "SIX_PACK_SYNC_APPROVER_DATABASE_URL", "SIX_PACK_SYNC_EXECUTOR_DATABASE_URL"]) {
      assert.equal(step.env[name], undefined, `${step.name}: ${name}`);
    }
  }
});

test("reviewed MASS_OOS selector is manual-only and apply needs the exact apply operation", () => {
  const workflow = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "six-pack-offer-refresh.yml"), "utf8");
  assert.match(workflow, /reviewed-mass-oos-dry-run\|reviewed-mass-oos-apply\)[\s\S]*reviewed_args\+=\(--reviewed-mass-oos=2026-08-11-whey-isolate-stock\)/);
  assert.match(workflow, /if \[ "\$OPERATION" = "reviewed-mass-oos-apply" \]; then[\s\S]*reviewed_args\+=\(--reviewed-mass-oos=2026-08-11-whey-isolate-stock\)/);
  assert.match(workflow, /inputs\.operation == 'reviewed-mass-oos-apply'/);
  assert.doesNotMatch(workflow, /github\.event_name == 'push'[^\n]*reviewed-mass-oos-dry-run/);
  assert.doesNotMatch(workflow, /github\.event_name == 'schedule'[^\n]*reviewed-mass-oos-dry-run/);
});

test("executor reuses role connections and executes all approved plans", () => {
  const source = fs.readFileSync(path.join(__dirname, "six-pack-offer-refresh-executor.js"), "utf8");
  assert.match(source, /clients\.approver = await openRoleClient\("approver"\)/);
  assert.match(source, /clients\.executor = await openRoleClient\("executor"\)/);
  assert.ok(source.indexOf('await validatePlansReadOnly(plans, clients.validator)') < source.indexOf('clients.approver = await openRoleClient("approver")'));
  assert.doesNotMatch(source, /skipped_verified_no_change_count|executablePlans/);
  assert.match(source, /const rows = reviewedOwner[\s\S]*executeApprovedPlansWithCheckpoint\(plans[\s\S]*executeApprovedPlans\(plans/);
  assert.match(source, /if \(rows\.length !== plans\.length\) fail\("Verified and executed plan counts differ"\)/);
  assert.match(source, /Promise\.allSettled\(Object\.values\(clients\)\.map\(\(client\) => client\.end\(\)\)\)/);
  assert.doesNotMatch(source, /async function roleCall/);
  const runSource = source.slice(source.indexOf("async function run(options)"));
  assert.ok(runSource.indexOf("await assertOwnerExecutionContext(reviewedOwner.batch)") < runSource.indexOf('openRoleClient("approver")'));
});
