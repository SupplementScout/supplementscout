const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const test=require("node:test");

const migration=fs.readFileSync(path.join(__dirname,"../supabase/migrations/20260722140000_renew_and_resume_sequential_sync_plans.sql"),"utf8");
const automation=fs.readFileSync(path.join(__dirname,"jons-offer-refresh.js"),"utf8");

function nextChild(parent,children){
  if(!["APPROVED","PARTIALLY_APPLIED"].includes(parent.status)||parent.expired)throw new Error("parent blocked");
  const applied=children.filter(row=>row.status==="APPLIED").length;
  const child=children[applied];
  if(!child||child.status!=="PLANNED")throw new Error("next ordinal blocked");
  if(children.slice(0,applied).some(row=>row.status!=="APPLIED"))throw new Error("prior child blocked");
  if(children.slice(applied+1).some(row=>row.status!=="PLANNED"))throw new Error("later child blocked");
  return child;
}

test("renewal RPC is exact, single-use, owner-only and business-data free",()=>{
  assert.match(migration,/renew_exact_jons_staging_parent_approval\(p_request jsonb\)/);
  assert.match(migration,/be94ac00-4f61-44f8-8e2e-1aa4ae4dc6ba/g);
  assert.match(migration,/session_user<>'postgres'/);
  assert.match(migration,/EXACT_STAGING_PARENT_APPROVAL_RENEWED/);
  assert.match(migration,/single-use/);
  assert.match(migration,/old_expiry.*new_expiry/s);
  assert.match(migration,/child_plan_fingerprint<>public\.retailer_catalogue_sha256_json\(c\.plan_json-'artifact_fingerprint'\)/);
  assert.match(migration,/recomputed parent hash mismatch/i);
  assert.match(migration,/Current Jon''s mapping manifest changed/);
  assert.doesNotMatch(migration,/grant execute on function public\.renew_exact_jons_staging_parent_approval/i);
  assert.doesNotMatch(migration,/\b(?:insert into|update|delete from) public\.(?:products|product_variants|retailer_products|offers|price_history)\b/i);
});

test("renewal retains exact source, manifest, retailer, action and child bindings",()=>{
  for(const value of [
    "752a8bf3c12dbd8aafa66b4bac8b0df6cb08056161538abe1c3bb83dd391d2cc",
    "45f2b02b4e89186930fcad503379d3f6f35dc3539d71d3962efa4190e72dce3e",
    "99f3403bbbeebfd3c0cb686839606bb09ede3910b85f4cc77c1dbf1ba29e13de",
  ])assert.match(migration,new RegExp(value));
  assert.match(migration,/\{"UPDATE_STOCK":3,"VERIFY_NO_CHANGE":503\}/);
  assert.match(migration,/row#>>'\{atomic_plan,product,action\}'<>'existing'/);
  assert.match(migration,/row#>>'\{atomic_plan,product_variant,action\}'<>'existing'/);
  assert.match(migration,/row#>>'\{atomic_plan,retailer_product,action\}' not in \('noop','update'\)/);
  assert.match(migration,/row#>>'\{atomic_plan,offer,action\}' not in \('update','verify_no_change'\)/);
  assert.match(migration,/jsonb_array_length\(v_parent\.child_manifest\)<>11/);
  assert.equal((migration.match(/"batch_index":\d+/g)||[]).length,11);
});

test("sequential model accepts all eleven children only in exact order",()=>{
  const parent={status:"APPROVED",expired:false};
  const children=Array.from({length:11},(_,batch_index)=>({batch_index,status:"PLANNED"}));
  for(let index=0;index<11;index++){
    const child=nextChild(parent,children);
    assert.equal(child.batch_index,index);
    child.status="APPLIED";
    parent.status=index===10?"COMPLETED":"PARTIALLY_APPLIED";
  }
  assert.equal(parent.status,"COMPLETED");
  assert.throws(()=>nextChild(parent,children),/parent blocked/);
});

test("sequential model blocks skipped, later-active, expired, failed and replay states",()=>{
  assert.throws(()=>nextChild({status:"PARTIALLY_APPLIED",expired:true},[{status:"APPLIED"},{status:"PLANNED"}]),/parent blocked/);
  assert.throws(()=>nextChild({status:"FAILED",expired:false},[{status:"APPLIED"},{status:"PLANNED"}]),/parent blocked/);
  assert.throws(()=>nextChild({status:"PARTIALLY_APPLIED",expired:false},[{status:"APPLIED"},{status:"PLANNED"},{status:"APPROVED"}]),/later child blocked/);
  assert.throws(()=>nextChild({status:"PARTIALLY_APPLIED",expired:false},[{status:"PLANNED"},{status:"APPLIED"},{status:"PLANNED"}]),/next ordinal blocked/);
});

test("SQL patch preserves exact hashes, dependency ordering, replay and expiry guards",()=>{
  assert.match(migration,/v_parent\.status not in \(''PLANNED'',''APPROVED'',''PARTIALLY_APPLIED''\)/);
  assert.match(migration,/v_parent\.approval_expires_at<=now\(\)/);
  assert.match(migration,/v_child\.batch_index<>\(select count\(\*\).*status='APPLIED'\)/s);
  assert.match(migration,/c\.batch_index<v_child\.batch_index and c\.status<>'APPLIED'/);
  assert.match(migration,/c\.batch_index>v_child\.batch_index and c\.status<>'PLANNED'/);
  assert.match(migration,/Another active child approval exists/);
  assert.match(migration,/retailer_catalogue_assert_migration_ledger_for_child/);
  assert.doesNotMatch(migration,/create\s+(?:role|user)/i);
  assert.doesNotMatch(migration,/^\s*grant\s/im);
  assert.doesNotMatch(migration,/MASS_OOS|MASS_PRICE|MASS_CHANGE|SOURCE_DEGRADED/);
});

test("automation reuses one registered expiry across every sequential child",()=>{
  const sequence=automation.slice(automation.indexOf("async function approveAndExecute"),automation.indexOf("async function main"));
  assert.match(sequence,/expiresAt=registration\.expires_at/);
  assert.match(sequence,/registered approval expiry is invalid/);
  assert.doesNotMatch(sequence,/for\([^)]*\)\{[^}]*expiresAt=new Date/s);
});

const { applyRefreshChild, summariseCommittedRefresh } = require("./lib/retailer-offer-sync/sequential-execution-progress");
const { SHARED_RUNNER_CONFIGS, mixedRefreshContract } = require("./lib/retailer-offer-sync/mixed-refresh-profiles");
const { baselineHash, verifyPostflight } = require("./retailer-offer-refresh-postflight");

function refreshEvidence(profile) {
  const retailerId = mixedRefreshContract(profile)?.retailerId ?? "5";
  const now = "2026-12-10T12:00:00.000Z";
  const before = { offer_id: "42", mapping_id: "7", retailer_id: retailerId, mapping_product_id: "100", mapping_variant_id: "101", external_product_id: "shop-parent", external_variant_id: "shop-variant", external_sku: null, external_gtin: null, external_options: {}, offer_product_id: "100", offer_variant_id: "101", price: "10", shipping_cost: "2", total_price: "12",
    in_stock: true, url: "https://shop.example/a", external_url: "https://shop.example/a", last_checked_at: "2026-12-10T11:00:00.000Z" };
  const after = { ...before, in_stock: false, last_checked_at: now };
  const deltas = { row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 },
    logical_field_deltas: { offer_stock_updates: 1 } };
  const child = { child_plan_id: "child-1", artifact: { retailer_id: retailerId, expected_deltas: deltas, rows: [{
    offer_id: before.offer_id, retailer_product_id: before.mapping_id, atomic_plan: {
      retailer: { id: retailerId }, product: { action: "existing" }, product_variant: { action: "existing" },
      retailer_product: { action: "noop", id: before.mapping_id, values: { external_url: after.external_url } },
      offer: { action: "update", id: before.offer_id, values: after }, price_history: { action: "noop" },
    },
  }] } };
  const request = { execution_fingerprint: "a".repeat(64), expected_migration_fingerprint: "b".repeat(64) };
  const receipt = { status: "APPLIED", child_plan_id: child.child_plan_id, run_id: "run-1", recovery_manifest_id: "restore-1",
    execution_fingerprint: request.execution_fingerprint, actual_migration_fingerprint: request.expected_migration_fingerprint,
    expected_deltas: structuredClone(deltas), row_approvals_created: 1, row_approvals_consumed: 1, business_writes: 1, price_history_delta: 0 };
  const baseline = { profile, kind: "retailer-offer-refresh-db-baseline", result: "PASS",
    snapshot: { price_history_count: 20, row_count: 1, rows: [before] } };
  baseline.evidence_hash = baselineHash(baseline);
  const snapshot = { price_history_count: 20, row_count: 1, rows: [after] };
  const report = { result: "PASS", approved_mapping_count: 1, blocked_row_count: 0, executed_plan_count: 1,
    executable_plan_count: 1, review_row_count: 0, expected_deltas: deltas, executions: [receipt] };
  const client = { query: async () => ({ rows: [{ result: receipt }] }) };
  return { child, request, receipt, client, deltas, baseline, snapshot, report };
}

test("mixed refresh uses the committed receipt while unrelated writes change global diagnostic counts", async t => {
  for (const [profile, products, variants] of [["jons-supplements", 0, 0], ["jons-supplements", 2, 2], ["simply-supplements", 0, 28]]) {
    await t.test(profile + " concurrent canonical changes " + products + "/" + variants, async () => {
      const f = refreshEvidence(profile);
      const result = await applyRefreshChild(f.client, f.child, f.request);
      f.report.global_diagnostic = { product_delta: products, variant_delta: variants };
      f.report.transaction_scoped_verification = summariseCommittedRefresh([f.child], [{ result }], f.deltas);
      const proof = verifyPostflight(f.baseline, f.snapshot, f.report);
      assert.deepEqual(proof.snapshot, f.snapshot);
      assert.equal(proof.price_history_delta, 0);
    });
  }
});

test("refresh rejects forbidden scope, rollback, replay, missing and inconsistent receipts", async () => {
  for (const mutate of [
    f => { f.child.artifact.rows[0].atomic_plan.product_variant.action = "create_variant"; },
    f => { f.child.artifact.rows[0].atomic_plan.retailer.id = "17"; },
    f => { f.child.artifact.rows[0].atomic_plan.offer.id = "700"; },
    f => { f.child.artifact.expected_deltas.row_count_deltas.products = 1; },
    f => { f.receipt.business_writes = 0; f.receipt.noop = true; f.receipt.code = "RSBI_REPLAY_BLOCKED"; },
    f => { f.receipt.price_history_delta = 1; },
    f => { f.receipt.row_approvals_consumed = 0; },
    f => { f.receipt.actual_migration_fingerprint = "other-ledger"; },
    f => { f.receipt.execution_fingerprint = "other-child-plan"; },
    f => { f.receipt.expected_deltas.logical_field_deltas.offer_stock_updates = 0; },
    f => { f.client.query = async () => { throw new Error("ambiguous commit timeout"); }; },
    f => { f.client.query = async () => ({ rows: [] }); },
    f => { f.client.query = async () => { throw new Error("serialization failure"); }; },
  ]) {
    const f = refreshEvidence("simply-supplements");
    mutate(f);
    await assert.rejects(applyRefreshChild(f.client, f.child, f.request));
  }
  const f = refreshEvidence("simply-supplements");
  await assert.rejects(async () => summariseCommittedRefresh([f.child, f.child], [{ result: f.receipt }, { result: f.receipt }], f.deltas), /Duplicate/);
  await assert.rejects(async () => summariseCommittedRefresh([f.child], [], f.deltas), /Missing/);
});

test("all mixed writers and postflight aliases require guarded child receipts", async t => {
  const profiles = [...Object.keys(SHARED_RUNNER_CONFIGS), "jons-supplements", "whey-okay", "10-reps", "dolphin-fitness"];
  for (const profile of profiles) {
    await t.test(profile, async () => {
      const f = refreshEvidence(profile);
      delete f.report.executions;
      assert.throws(() => verifyPostflight(f.baseline, f.snapshot, f.report), /Missing transaction/);
      f.report.transaction_scoped_verification = { kind: "invalid", offers: [] };
      assert.throws(() => verifyPostflight(f.baseline, f.snapshot, f.report), /Missing transaction/);
      const receipt = await applyRefreshChild(f.client, f.child, f.request);
      f.report.transaction_scoped_verification = summariseCommittedRefresh([f.child], [{ result: receipt }], f.deltas);
      assert.throws(() => verifyPostflight(f.baseline, f.snapshot, f.report), /Missing guarded child/);
      f.report.executions = [receipt];
      assert.doesNotThrow(() => verifyPostflight(f.baseline, f.snapshot, f.report));
      const retailerId = mixedRefreshContract(profile).retailerId;
      f.report.transaction_scoped_verification.retailer_id = String(Number(retailerId) + 1);
      assert.throws(() => verifyPostflight(f.baseline, f.snapshot, f.report), /retailer differs/);
      f.report.transaction_scoped_verification.retailer_id = retailerId;
      const fingerprint = receipt.execution_fingerprint;
      delete receipt.execution_fingerprint;
      assert.throws(() => verifyPostflight(f.baseline, f.snapshot, f.report), /Invalid or duplicate committed child/);
      receipt.execution_fingerprint = fingerprint;
      receipt.business_writes = 2;
      assert.throws(() => verifyPostflight(f.baseline, f.snapshot, f.report), /child receipt deltas/);
    });
  }
});

test("Whey Okay postflight separates daily confirmations from commercial price history", async () => {
  const f = refreshEvidence("whey-okay");
  Object.assign(f.baseline.snapshot, { business_price_history_count: 20, daily_confirmation_count: 0 });
  f.baseline.evidence_hash = baselineHash(f.baseline);
  Object.assign(f.snapshot, { price_history_count: 21, business_price_history_count: 20, daily_confirmation_count: 1 });
  const result = await applyRefreshChild(f.client, f.child, f.request);
  f.report.transaction_scoped_verification = summariseCommittedRefresh([f.child], [{ result }], f.deltas);
  const proof = verifyPostflight(f.baseline, f.snapshot, f.report);
  assert.equal(proof.price_history_delta, 0);
  assert.equal(proof.daily_confirmation_delta, 1);
  assert.equal(proof.raw_price_history_delta, 1);
  assert.throws(() => verifyPostflight(f.baseline, { ...f.snapshot, price_history_count: 22, business_price_history_count: 21 }, f.report), /Price history delta differs from plan/);
});

test("mixed no-op and Six Pack legacy execution retain independent postflight", () => {
  const skipped = refreshEvidence("fit-house");
  Object.assign(skipped.report, { execution_offer_ids: [], executable_plan_count: 0, executed_plan_count: 0 });
  delete skipped.report.executions;
  delete skipped.report.expected_deltas;
  assert.doesNotThrow(() => verifyPostflight(skipped.baseline, skipped.baseline.snapshot, skipped.report));
  skipped.report.executions = [skipped.receipt];
  assert.throws(() => verifyPostflight(skipped.baseline, skipped.baseline.snapshot, skipped.report), /contradict a zero-execution report/);
  const legacy = refreshEvidence("six-pack-supplements");
  delete legacy.report.executions;
  assert.equal(mixedRefreshContract("six-pack-supplements"), null);
  assert.doesNotThrow(() => verifyPostflight(legacy.baseline, legacy.snapshot, legacy.report));
});

test("independent postflight demands exact after-state and fails closed on missing evidence or readback timeout", async () => {
  const f = refreshEvidence("jons-supplements");
  assert.throws(() => verifyPostflight(f.baseline, f.snapshot, f.report), /Missing transaction/);
  f.report.transaction_scoped_verification = summariseCommittedRefresh([f.child], [{ result: f.receipt }], f.deltas);
  const changed = structuredClone(f.snapshot);
  changed.rows[0].last_checked_at = "2026-12-10T12:01:00.000Z";
  assert.throws(() => verifyPostflight(f.baseline, changed, f.report), /Unexpected freshness/);
  changed.rows[0].price = "11";
  assert.throws(() => verifyPostflight(f.baseline, changed, f.report), /Unexpected price/);
  const { run, VALIDATOR_ROLE, VALIDATOR_LOGIN } = require("./retailer-offer-refresh-postflight");
  const queries = [];
  class TimedOutReadback {
    async connect() {}
    async end() {}
    async query(sql) {
      queries.push(sql);
      if (sql.startsWith("select session_user,")) return { rows: [{ current_user: VALIDATOR_ROLE, session_user: VALIDATOR_LOGIN, transaction_read_only: "on" }] };
      if (sql === "begin read only" || sql.startsWith("set local role") || sql === "rollback") return { rows: [] };
      throw new Error("readback timeout after commit");
    }
  }
  await assert.rejects(run({ profile: "jons-supplements", mode: "postflight" }, { Client: TimedOutReadback,
    env: { JONS_SYNC_VALIDATOR_DATABASE_URL: "postgres://db.abcdefghijklmnopqrst.supabase.co/unused" } }), /readback timeout/);
  assert.equal(queries.filter(q => q.startsWith("begin")).length, 1);
  assert.equal(queries.at(-1), "rollback");
  assert.ok(queries.every(q => !/execute_retailer_offer_sync_batch/.test(q)));
});
