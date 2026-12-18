const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnPostgresTestDocker } = require("./test-helpers/postgres-test-docker");
const test = require("node:test");
const {
  applyArtifactPlan,
  approveArtifactPlan,
  buildAtomicImportPlan,
  normalizeCanonicalRetailerFeedRows,
  runImportRows,
  setSupabaseForTests,
  writeDryRunArtifact,
} = require("./import-products");
const { canonicalJson } = require("./lib/canonical-json");
const { createStateClient } = require("./lib/reviewed-catalogue-state");

const root = path.resolve(__dirname, "..");
const baseline = path.join(root, "supabase/migrations/20260712211120_baseline_current_public_schema.sql");
const stage2 = path.join(root, "supabase/migrations/20260713130000_product_variants_stage2.sql");
const stage2Setup = path.join(root, "supabase/test/product_variants_stage2_migration_test.sql");
const atomicMigration = path.join(root, "supabase/migrations/20260713180000_atomic_product_import_rpc.sql");
const approvalMigration = path.join(root, "supabase/migrations/20260713190000_approved_import_plan_ledger.sql");
const legacyUpgradeMigration = path.join(root, "supabase/migrations/20260713200000_legacy_mapping_upgrade_rpc.sql");
const standaloneLegacyUpgradeMigration = path.join(root, "supabase/migrations/20260716000000_support_standalone_legacy_mapping_upgrade.sql");
const legacyNullTotalMigration = path.join(root, "supabase/migrations/20260716002000_allow_legacy_mapping_upgrade_null_total_noop.sql");
const formatNormalizationMigration = path.join(root, "supabase/migrations/20260715234500_align_approval_product_format_normalization.sql");
const optionedLegacyUpgradeMigration = path.join(root, "supabase/migrations/20260716003000_support_optioned_legacy_mapping_upgrade.sql");
const optionedParentSizeMigration = path.join(root, "supabase/migrations/20260716004000_support_optioned_parent_size_evidence.sql");
const optionedNullTotalMigration = path.join(root, "supabase/migrations/20260716005000_allow_optioned_legacy_identity_update_null_total.sql");
const fitHouseNoSkuMigration = path.join(root, "supabase/migrations/20260726160000_support_reviewed_fit_house_no_sku_legacy_upgrade.sql");
const gymHighNoSkuMigration = path.join(root, "supabase/migrations/20260801170000_support_reviewed_gym_high_no_sku_legacy_upgrade.sql");
const verifiedNoChangeMigration = path.join(root, "supabase/migrations/20260718150000_add_verified_no_change_offer_refresh.sql");
const existingProductVariantImportMigration = path.join(root, "supabase/migrations/20260719193000_support_existing_product_variant_import.sql");
const reviewedParentVariantImportMigration = path.join(root, "supabase/migrations/20260721100000_support_reviewed_parent_explicit_variant_safe_create.sql");
const reviewedTbjpParentVariantMigration = path.join(root, "supabase/migrations/20260721113000_allow_reviewed_tbjp_parent_variants.sql");
const reviewedPreworkoutParentVariantMigration = path.join(root, "supabase/migrations/20260721125000_allow_reviewed_jons_preworkout_parent_variants.sql");
const integrationTest = path.join(root, "supabase/test/atomic_product_import_rpc_integration_test.sql");
const controlLedgerMigration = path.join(root, "supabase/migrations/20260717120000_create_retailer_catalogue_control_ledger.sql");
const childExecutorMigration = path.join(root, "supabase/migrations/20260717130000_add_local_retailer_catalogue_child_executor.sql");
const childExecutorTest = path.join(root, "supabase/test/retailer_catalogue_child_executor_integration_test.sql");
const forbiddenRefs = ["aftboxmrdgyhizicfsfu", "dlsbwshkzdsvzubjftbv"];
const image = "postgres:17-alpine";

assert.equal(process.argv.length, 2, "integration runner accepts no connection arguments");

function run(command, args, timeout = 120_000) {
  return spawnPostgresTestDocker(command, args, { cwd: root, encoding: "utf8", timeout });
}

function output(result) {
  return `${result.stdout || ""}\n${result.stderr || ""}`;
}

function requireSuccess(result, label) {
  assert.equal(result.error, undefined, `${label}: ${result.error?.message}`);
  assert.equal(result.status, 0, `${label} failed:\n${output(result)}`);
}

function dockerAvailable() {
  const result = run("docker", ["version", "--format", "{{.Server.Version}}"], 10_000);
  return result.status === 0 && result.stdout.trim().length > 0;
}

function exec(container, args, timeout = 120_000) {
  return run("docker", ["exec", "-e", "PGPASSWORD=atomic-local-only", container, ...args], timeout);
}

function containerPath(file) {
  return `/workspace/${path.relative(root, file).replaceAll("\\", "/")}`;
}

function psqlFile(container, database, file, variables = []) {
  assert.match(database, /^supplementscout_stage2_test_atomic_import_[a-z0-9_]+$/);
  assert.ok(forbiddenRefs.every((ref) => !database.includes(ref)));
  const args = ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1"];
  for (const variable of variables) args.push("-v", variable);
  args.push("-U", "postgres", "-d", database, "-f", containerPath(file));
  return exec(container, args);
}

function sqlLiteral(value) {
  return `'${String(value ?? "").replaceAll("'", "''")}'`;
}

function psqlJson(container, database, sql) {
  const args = ["psql", "-X", "--no-psqlrc", "-q", "-v", "ON_ERROR_STOP=1"];
  args.push("-U", "postgres", "-d", database, "-tA", "-c", sql);
  const result = exec(container, args);
  requireSuccess(result, "execute Node/PostgreSQL RPC bridge");
  return JSON.parse(result.stdout.trim());
}

function postgresRpcClient(container, database) {
  return {
    async rpc(name, args) {
      try {
        if (name === "approve_product_import_plan") {
          return { data: psqlJson(container, database,
            `select public.approve_product_import_plan(${sqlLiteral(JSON.stringify(args.p_plan))}::jsonb,${sqlLiteral(args.p_artifact_sha256)},${sqlLiteral(args.p_run_id)},${sqlLiteral(args.p_source)})::text::jsonb;`
          ), error: null };
        }
        if (name === "apply_approved_product_import_plan") {
          return { data: psqlJson(container, database,
            `select public.apply_approved_product_import_plan(${sqlLiteral(args.p_approval_id)}::uuid,${sqlLiteral(args.p_artifact_sha256)},${sqlLiteral(args.p_plan_fingerprint)},${sqlLiteral(args.p_source_row_fingerprint)},nullif(${sqlLiteral(args.p_retailer_id)},'')::bigint,${sqlLiteral(args.p_plan_kind)},${sqlLiteral(args.p_run_id)})::text::jsonb;`
          ), error: null };
        }
        return { data: null, error: new Error(`Unknown RPC ${name}`) };
      } catch (error) {
        return { data: null, error };
      }
    },
  };
}

function writeNodePlanArtifact(directory, name, row, item) {
  item.importPlan = buildAtomicImportPlan(item);
  const result = {
    skipped: 0,
    blockedRows: [],
    report: { approvedRows: [item], blockedRows: [] },
  };
  return writeDryRunArtifact([row], result, {
    artifactPath: path.join(directory, `${name}.json`),
    runId: `node-postgres-${name}`,
    sourceContent: JSON.stringify(row),
    sourceFileName: `${name}.json`,
    environmentMarker: "disposable-postgresql",
  });
}

function refreshPlanFingerprint(plan) {
  plan.meta.plan_fingerprint = null;
  plan.meta.plan_fingerprint = crypto.createHash("md5").update(canonicalJson(plan)).digest("hex");
  return plan;
}

function waitForPostgres(container) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const logs = run("docker", ["logs", container], 5_000);
    if (/PostgreSQL init process complete; ready for start up\./i.test(output(logs))) {
      const result = exec(container, [
        "psql", "-X", "--no-psqlrc", "-U", "postgres", "-d", "postgres", "-tAc", "select 1",
      ], 5_000);
      if (result.status === 0 && result.stdout.trim() === "1") return;
    }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  assert.fail("disposable PostgreSQL did not become ready");
}

function reviewPublicationProposedStateScenarios(container) {
  const database = "supplementscout_stage2_test_atomic_import_publication";
  const fixture = path.join(root, "supabase/test/automation_review_proposed_state_fixture.sql");
  const scenarios = path.join(root, "supabase/test/automation_review_proposed_state_scenarios.sql");
  const proposal = path.join(root, "supabase/proposals/20261116210000_align_review_refresh_proposed_state.sql");
  const rollback = path.join(root, "supabase/rollbacks/20261116210000_align_review_refresh_proposed_state_rollback.sql");
  const exactFunction = (file, name) => {
    const source = fs.readFileSync(file, "utf8");
    const definition = source.match(new RegExp(`create or replace function public\\.${name}\\b[\\s\\S]*?as (\\$[a-z_]*\\$)[\\s\\S]*?\\1;`, "i"))?.[0];
    assert.ok(definition, `Missing real helper ${name}`);
    return definition;
  };
  requireSuccess(exec(container, ["createdb", "-U", "postgres", database]), "create isolated publication database");
  try {
    requireSuccess(psqlFile(container, database, fixture), "create isolated publication dependencies");
    for (const [file, name] of [
      [atomicMigration, "atomic_import_has_exact_keys"],
      [atomicMigration, "atomic_import_canonical_json"],
      [path.join(root, "supabase/migrations/20260717140000_add_staging_retailer_catalogue_executor.sql"), "retailer_catalogue_sha256_json"],
    ]) requireSuccess(exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c", exactFunction(file, name)]), `load production helper ${name}`);
    for (const filename of [
      "20260728110000_create_product_match_review_queue.sql",
      "20260830140000_extend_product_match_review_queue_for_automation.sql",
      "20260830151000_extend_automation_review_execution_evidence.sql",
      "20260831110000_create_automation_review_queue_publication_rpc.sql",
      "20261105100000_refresh_pending_review_execution_binding.sql",
    ]) requireSuccess(psqlFile(container, database, path.join(root, "supabase/migrations", filename)), `load real publication migration ${filename}`);
    requireSuccess(psqlFile(container, database, scenarios, ["expect_flat_rejection=1"]), "reproduce retained flat-proposal rejection before correction");
    requireSuccess(psqlFile(container, database, proposal), "apply isolated proposed-state contract correction");
    const result = psqlFile(container, database, scenarios);
    requireSuccess(result, "exercise flat/nested refresh, mutation rejection, owner immutability and atomic rollback");
    assert.match(output(result), /SHARED_PUBLICATION_PROPOSED_STATE_PASS: partition=38 commercial=16 noncommercial=22 negative_cases=36/);
    requireSuccess(psqlFile(container, database, rollback), "restore preceding publication contract");
    requireSuccess(psqlFile(container, database, scenarios, ["expect_flat_rejection=1"]), "verify rollback restores preceding behavior");
    requireSuccess(psqlFile(container, database, proposal), "restore current publisher before expiry scenarios");
    requireSuccess(psqlFile(container, database, path.join(root, "supabase/migrations/20260830173000_create_automation_review_execution_requests.sql")), "load existing execution checkpoint and immutable request contract");
    const beforeUpgrade = psqlFile(container, database, path.join(root, "supabase/test/automation_review_publication_expiry_scenarios.sql"), ["expect_pre_upgrade=1"]);
    requireSuccess(beforeUpgrade, "reject coupled expiry against the preceding deployed RPC before writes");
    assert.match(output(beforeUpgrade), /SHARED_PUBLICATION_PRE_UPGRADE_REJECTED_WITHOUT_WRITES/);
    requireSuccess(psqlFile(container, database, path.join(root, "supabase/proposals/20261204180000_expire_unstarted_review_execution_at_publication.sql")), "apply isolated publication expiry proposal");
    const expiry = psqlFile(container, database, path.join(root, "supabase/test/automation_review_publication_expiry_scenarios.sql"));
    requireSuccess(expiry, "exercise atomic expiry, fresh owner decision, stale execution rejection and rollback");
    assert.match(output(expiry), /SHARED_PUBLICATION_EXPIRY_PASS: negative_cases=17 atomic=true fresh_pending=true idempotent=true catalogue_writes=0/);
    const evidenceStem = "20261213231000_refresh_unchanged_pending_review_evidence";
    const evidenceScenarios = path.join(root, "supabase/test/automation_review_pending_evidence_refresh_scenarios.sql");
    const evidenceBefore = psqlFile(container, database, evidenceScenarios, ["expect_pre_upgrade=1"]);
    requireSuccess(evidenceBefore, "reject pending fingerprint replacement before the publisher upgrade");
    assert.match(output(evidenceBefore), /PENDING_REFRESH_PRE_UPGRADE_REJECTED_WITHOUT_WRITES/);
    requireSuccess(psqlFile(container, database, path.join(root, "supabase/migrations", evidenceStem + ".sql")), "install isolated pending evidence migration");
    const refreshedEvidence = psqlFile(container, database, evidenceScenarios);
    requireSuccess(refreshedEvidence, "check pending refresh, exact approval, request bindings and atomicity");
    assert.match(output(refreshedEvidence), /PENDING_REFRESH_POSTGRES_PASS: negative_cases=8 refreshes=2 old_approval_rejected=true replay_writes=0/);
    requireSuccess(psqlFile(container, database, path.join(root, "supabase/rollbacks", evidenceStem + "_rollback.sql")), "restore prior publisher exactly");
    requireSuccess(psqlFile(container, database, evidenceScenarios, ["expect_pre_upgrade=1"]), "prove older request boundary after rollback");
    requireSuccess(psqlFile(container, database, path.join(root, "supabase/rollbacks/20261204180000_expire_unstarted_review_execution_at_publication_rollback.sql")), "restore preceding publisher without changing history");
    console.log("SHARED_PUBLICATION_POSTGRES_CASE PASS partition=38 commercial=16 noncommercial=22 shapes=flat,nested negative_cases=36 owner_immutable=true rollback=true");
  } finally {
    requireSuccess(exec(container, ["dropdb", "-U", "postgres", "--force", "--if-exists", database]), "drop isolated publication database");
  }
}

function reviewedCatalogueUrlScenarios(container, database) {
  const migration = "supabase/migrations/20261110170000_align_reviewed_catalogue_affiliate_url_contract.sql";
  const query = statement => psqlJson(container, database, statement);
  const execute = statement => requireSuccess(exec(container, [
    "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c", statement,
  ]), "execute reviewed catalogue setup SQL");
  const fail = (statement, expected) => {
    const result = exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c", statement]);
    assert.notEqual(result.status, 0, "unsafe reviewed plan unexpectedly accepted");
    assert.match(output(result), expected);
  };
  execute(`do $$begin
    create role retailer_catalogue_production_validator nologin;
    create role retailer_catalogue_production_approver nologin;
    create role retailer_catalogue_production_executor nologin;
  end$$;`);
  for (const name of [
    "20260907100000_add_reviewed_catalogue_package_v1.sql",
    "20260907210000_allow_reviewed_catalogue_count_identity.sql",
    "20260908120000_allow_reviewed_count_sibling_variants.sql",
    "20260908123000_fix_reviewed_count_sibling_normalization.sql",
  ]) requireSuccess(psqlFile(container, database, path.join(root, "supabase/migrations", name)), `install deployed reviewed validator: ${name}`);
  // Install the actual existing origin function, not a URL parser test double.
  const originSql = fs.readFileSync(path.join(root, "supabase/migrations/20261017120000_add_retailer_identity_bootstrap.sql"), "utf8")
    .match(/create function public\.retailer_identity_website_origin\(p_value text\)[\s\S]*?\$function\$;/)[0];
  execute(originSql);
  const definition = () => query("select to_jsonb(pg_get_functiondef('public.validate_reviewed_catalogue_import_plan(jsonb)'::regprocedure))");
  assert.equal(crypto.createHash("sha256").update(definition()).digest("hex"), "9459d0032dcd1c9eaafe59e5a5cac2b128cd722e8e977388a497cad0ff1df2c4", "fixture must reproduce the deployed V2 validator exactly");
  const bindingState = () => query(`select jsonb_agg(jsonb_build_object('oid',oid::text,'definition',pg_get_functiondef(oid),'acl',proacl::text,'owner',proowner::text,'security_definer',prosecdef) order by oid)
    from pg_proc where oid in ('public.approve_reviewed_catalogue_import_plan(jsonb,text,text,text,text,timestamptz)'::regprocedure,
      'public.atomic_import_reviewed_catalogue_plan_allowed(jsonb)'::regprocedure,
      'public.apply_approved_product_import_plan(uuid,text,text,text,bigint,text,text)'::regprocedure)`);
  const bindingsBefore = bindingState();
  const validatorAcl = () => query("select to_jsonb(proacl::text) from pg_proc where oid='public.validate_reviewed_catalogue_import_plan(jsonb)'::regprocedure");
  const aclBefore = validatorAcl();
  execute(`insert into retailers(id,name,slug,website) values(981001,'URL Merchant One','url-merchant-one','https://merchant-one.test'),(981002,'URL Merchant Two','url-merchant-two','https://merchant-two.test');
    insert into products(id,name,slug,brand,category,product_format,is_active) values(981001,'URL Contract Creatine 250g','url-contract-creatine-250g','Fixture','Creatine','powder',true),(981002,'Other Product','url-contract-other','Fixture','Creatine','powder',true);
    insert into product_variants(id,product_id,variant_key,display_name,size_value,size_unit,pack_count,product_format,is_active,is_default)
      values(981001,981001,'berry-250g','Berry 250g',250,'g',1,'powder',true,false),(981002,981002,'plain-250g','Plain 250g',250,'g',1,'powder',true,false),(981003,981001,'berry-500g','Berry 500g',500,'g',1,'powder',true,false);`);
  execute("update product_variants set flavour_code='berry',flavour_label='Berry' where id in (981001,981003)");
  const plan = (tag, retailer = 981001, affiliate = `https://affiliate.test/click/${tag}`, product = 981001, variant = 981001) => {
    const value = query(`select public.atomic_test_existing_plan(${sqlLiteral(`url-${tag}`)},${sqlLiteral(`url-${tag}`)},${product},${variant})`);
    value.retailer.id = String(retailer);
    value.expected_state.retailer = query(`select jsonb_build_object('id',id::text,'name',name,'slug',slug,'website',website) from retailers where id=${retailer}`);
    value.retailer_product.values.external_url = `${value.expected_state.retailer.website}/product/${tag}`;
    value.retailer_product.values.external_gtin = null;
    value.offer.values.url = affiliate ?? value.retailer_product.values.external_url;
    return refreshPlanFingerprint(value);
  };
  const approvalSql = (value, tag) => `select public.approve_reviewed_catalogue_import_plan(${sqlLiteral(JSON.stringify(value))}::jsonb,${sqlLiteral(crypto.createHash("sha256").update(tag).digest("hex"))},${sqlLiteral(`url-${tag}`)},repeat('d',64),'url-contract')`;
  const approve = (value, tag) => query(`set role retailer_catalogue_production_approver; ${approvalSql(value, tag)}; reset role`);
  fail(approvalSql(plan("before-split"), "before-split"), /invalid reviewed catalogue source identity/);
  assert.equal(approve(plan("before-equal", 981001, null), "before-equal").status, "approved");
  requireSuccess(psqlFile(container, database, path.join(root, migration)), "apply URL correction");
  const afterFirstApply = definition();
  requireSuccess(psqlFile(container, database, path.join(root, migration)), "reapply URL correction idempotently");
  assert.equal(definition(), afterFirstApply);
  assert.deepEqual(bindingState(), bindingsBefore, "approval, exact plan binding and executor must remain unchanged");
  assert.deepEqual(validatorAcl(), aclBefore, "migration must not alter validator privileges");

  for (const [tag, affiliate] of [
    ["awin", "https://www.awin1.com/pclick.php?p=123&a=456&m=789"],
    ["ebay", "https://www.ebay.co.uk/itm/123?mkevt=1&campid=456"],
    ["tracked", "https://merchant-one.test/product/tracked?sca_ref=example"],
    ["partnerize", "https://prf.hn/click/camref:example/destination:https%3A%2F%2Fmerchant-one.test%2Fproduct%2Fpartnerize"],
    ["equal", null],
  ]) assert.equal(approve(plan(tag, 981001, affiliate), tag).status, "approved");
  for (const [tag, url] of [["http", "http://affiliate.test/click"], ["empty", ""], ["hostless", "https://"], ["credentials", "https://user:password@affiliate.test/click"], ["whitespace", "https://affiliate.test/a b"], ["slash", "https://affiliate.test\\evil/click"], ["port", "https://affiliate.test:65536/click"]]) {
    fail(approvalSql(plan(tag, 981001, url), tag), /source identity|URL destination/);
  }
  const missing = plan("missing"); missing.offer.values.url = null; refreshPlanFingerprint(missing);
  fail(approvalSql(missing, "missing"), /source identity/);
  const wrongHost = plan("wrong-host"); wrongHost.retailer_product.values.external_url = "https://other-merchant.test/product"; refreshPlanFingerprint(wrongHost);
  fail(approvalSql(wrongHost, "wrong-host"), /direct URL host mismatch/);
  const incompatible = plan("incompatible"); incompatible.expected_state.product_variant.size_value = "500"; refreshPlanFingerprint(incompatible);
  fail(approvalSql(incompatible, "incompatible"), /stale or inactive reviewed catalogue variant/);

  const exact = plan("exact", 981001, `https://prf.hn/click/camref:example/destination:${encodeURIComponent("https://merchant-one.test/product/exact")}`);
  const approved = approve(exact, "exact");
  const changed = structuredClone(exact); changed.offer.values.url += "?changed=1";
  assert.equal(query(`select to_jsonb(public.atomic_import_reviewed_catalogue_plan_allowed(${sqlLiteral(JSON.stringify(changed))}::jsonb))`), false, "URL tampering must break exact approval binding");
  fail(approvalSql(changed, "bad-fingerprint"), /live approval|metadata/);
  const sourceChanged = structuredClone(exact); sourceChanged.meta.source_row_fingerprint = "f".repeat(64); refreshPlanFingerprint(sourceChanged);
  assert.equal(query(`select to_jsonb(public.atomic_import_reviewed_catalogue_plan_allowed(${sqlLiteral(JSON.stringify(sourceChanged))}::jsonb))`), false);
  execute(`grant execute on function public.apply_approved_product_import_plan(uuid,text,text,text,bigint,text,text) to retailer_catalogue_production_executor;`);
  const applySql = (value, approval) => `select public.apply_approved_product_import_plan(${sqlLiteral(approval.approval_id)}::uuid,${sqlLiteral(approval.artifact_sha256)},${sqlLiteral(value.meta.plan_fingerprint)},${sqlLiteral(value.meta.source_row_fingerprint)},${value.retailer.id},'feed',${sqlLiteral(approval.run_id)})`;
  query(`set role retailer_catalogue_production_executor; ${applySql(exact, approved)}; reset role`);
  assert.deepEqual(query(`select jsonb_build_array(rp.external_url,o.url,(select count(*) from price_history where offer_id=o.id)) from retailer_products rp join offers o on o.retailer_product_id=rp.id where rp.external_variant_id='url-exact'`), [exact.retailer_product.values.external_url, exact.offer.values.url, 1]);
  fail(applySql(exact, approved), /already consumed/);
  fail(approvalSql(exact, "duplicate-identity"), /source mapping already exists/);
  const second = plan("second-retailer", 981002); const secondApproval = approve(second, "second-retailer");
  query(applySql(second, secondApproval));
  assert.equal(query("select count(*) from retailer_products where product_id=981001 and product_variant_id=981001"), 2, "same canonical variant can be sold by two retailers without a GTIN override");
  execute("update retailer_products set external_gtin='5056555202128' where external_variant_id='url-exact'");
  const overlap = plan("same-target-gtin", 981002); overlap.retailer_product.values.external_gtin = "5056555202128"; refreshPlanFingerprint(overlap);
  fail(approvalSql(overlap, "same-target-gtin"), /GTIN conflicts with another source row/);
  for (const [tag, product, variant] of [["cross-variant-gtin", 981001, 981003], ["cross-product-gtin", 981002, 981002]]) {
    const conflict = plan(tag, 981002, "https://affiliate.test/conflict", product, variant);
    conflict.retailer_product.values.external_gtin = "5056555202128"; refreshPlanFingerprint(conflict);
    fail(approvalSql(conflict, tag), /GTIN conflicts with another source row/);
  }

  // Reproduce the production failure before installing the forward-only fix.
  const gtinSql = fs.readFileSync(path.join(root, "supabase/migrations/20260813170000_add_guarded_gtin_promotion.sql"), "utf8")
    .match(/create or replace function public\.gtin_promotion_is_valid_gtin\(p_value text\)[\s\S]*?\$valid_gtin\$;/)[0];
  execute(gtinSql);
  const counts = () => query(`select jsonb_build_array(
    (select count(*) from products),(select count(*) from product_variants),
    (select count(*) from retailer_products),(select count(*) from offers),
    (select count(*) from price_history),(select count(*) from approved_import_plans))`);
  const beforeMigration = counts();
  const beforeBindings = bindingState();
  requireSuccess(psqlFile(container, database, path.join(root,
    "supabase/migrations/20261112130000_align_reviewed_catalogue_gtin_identity.sql")), "install shared GTIN/preflight correction");
  assert.deepEqual(counts(), beforeMigration, "migration cannot change catalogue or approvals");
  assert.deepEqual(bindingState(), beforeBindings, "approval, fingerprint binding and atomic executor remain identical");
  assert.deepEqual(validatorAcl(), aclBefore, "existing approval validator ACL remains identical");
  assert.equal(query("select to_jsonb(has_function_privilege('retailer_catalogue_production_validator','public.validate_reviewed_catalogue_import_identity(jsonb)','execute'))"), false);
  assert.equal(query("select to_jsonb(has_function_privilege('service_role','public.validate_reviewed_catalogue_import_plan_read_only(jsonb)','execute'))"), false);
  const readOnlySql = value => `begin read only; set local role retailer_catalogue_production_validator;
    select public.validate_reviewed_catalogue_import_plan_read_only(${sqlLiteral(JSON.stringify(value))}::jsonb); rollback`;
  const rejectsBoth = (value, tag, pattern) => {
    const before = counts();
    fail(readOnlySql(value), pattern);
    fail(approvalSql(value, tag), pattern);
    assert.deepEqual(counts(), before, `${tag}: rejected approval and all business writes roll back`);
  };
  fail(`select public.validate_reviewed_catalogue_import_plan_read_only(${sqlLiteral(JSON.stringify(overlap))}::jsonb)`, /read-only transaction/);
  fail(`select public.validate_reviewed_catalogue_import_plan(${sqlLiteral(JSON.stringify(overlap))}::jsonb)`, /live approval/);
  execute("insert into retailers(id,name,slug,website) values(981003,'Third Merchant','third-merchant','https://merchant-three.test')");
  const shared = plan("shared-gtin", 981003);
  shared.retailer_product.values.external_url = "https://merchant-three.test/product/shared-gtin";
  shared.retailer_product.values.external_gtin = "5056555202128";
  refreshPlanFingerprint(shared);
  execute("update retailer_products set updated_at='2020-01-01T00:00:00Z' where external_variant_id='url-exact'");
  assert.deepEqual(query(readOnlySql(shared)), { plan_kind: "feed", retailer_id: 981003 });
  const sharedApproval = approve(shared, "shared-gtin");
  query(applySql(shared, sharedApproval));
  assert.equal(query("select count(*) from retailer_products where external_gtin='5056555202128' and product_variant_id=981001"), 2,
    "two independent retailers may offer the same canonical variant with the same GTIN");
  fail(applySql(shared, sharedApproval), /already consumed/);
  rejectsBoth(shared, "shared-already-imported", /source mapping already exists/);
  for (const [tag, product, variant] of [["different-variant", 981001, 981003], ["different-product", 981002, 981002]]) {
    const conflict = plan(tag, 981002, "https://affiliate.test/conflict", product, variant);
    conflict.retailer_product.values.external_gtin = "5056555202128";
    refreshPlanFingerprint(conflict);
    rejectsBoth(conflict, tag, /GTIN conflicts with another source row/);
  }
  const sameRetailer = plan("same-retailer-gtin");
  sameRetailer.retailer_product.values.external_gtin = "5056555202128";
  refreshPlanFingerprint(sameRetailer);
  rejectsBoth(sameRetailer, "same-retailer-gtin", /GTIN conflicts with another source row/);
  const skuCollision = plan("sku-collision", 981002);
  skuCollision.retailer_product.values.external_sku = second.retailer_product.values.external_sku;
  refreshPlanFingerprint(skuCollision);
  rejectsBoth(skuCollision, "sku-collision", /source mapping already exists/);
  const badGtin = plan("bad-gtin", 981002);
  badGtin.retailer_product.values.external_gtin = "5056555202129";
  refreshPlanFingerprint(badGtin);
  rejectsBoth(badGtin, "bad-gtin", /invalid reviewed catalogue external GTIN/);
  const paddedConflict = plan("padded-conflict", 981002, "https://affiliate.test/padded", 981002, 981002);
  paddedConflict.retailer_product.values.external_gtin = "05056555202128";
  refreshPlanFingerprint(paddedConflict);
  rejectsBoth(paddedConflict, "padded-conflict", /GTIN conflicts with another source row/);
  execute("update product_variants set gtin='5056555202142' where id=981001");
  const canonicalConflict = plan("canonical-gtin-conflict", 981002);
  canonicalConflict.retailer_product.values.external_gtin = "5056555202128";
  refreshPlanFingerprint(canonicalConflict);
  rejectsBoth(canonicalConflict, "canonical-gtin-conflict", /GTIN conflicts with another source row/);
  execute("update product_variants set gtin=null where id=981001");
  for (const [field, value] of [["size_value", "500"], ["pack_count", "2"], ["flavour", "Orange"], ["product_format", "capsule"]]) {
    const incompatibleUnit = plan(`wrong-${field}`, 981002);
    incompatibleUnit.retailer_product.values.external_gtin = "5056555202128";
    incompatibleUnit.product_variant.evidence[field] = value;
    refreshPlanFingerprint(incompatibleUnit);
    rejectsBoth(incompatibleUnit, `wrong-${field}`, /sellable unit/);
  }
  // Stale/legacy mappings cannot be ignored to obtain a successful GTIN match.
  // The current schema also retains its NOT NULL canonical variant constraint.
  execute(`insert into retailers(id,name,slug,website) values(981004,'Historical Merchant','historical-merchant','https://historical.test');
    insert into retailer_products(retailer_id,product_id,product_variant_id,external_product_id,external_variant_id,external_sku,external_name,external_slug,external_url,external_gtin,match_method,match_confidence,updated_at)
    values(981004,981001,981003,'historical-product','historical-variant','historical-sku','Historical 500g','historical-500g','https://historical.test/product','5056555202128','gtin',100,'2020-01-01T00:00:00Z');`);
  const missingBinding = plan("legacy-missing-binding", 981002);
  missingBinding.retailer_product.values.external_gtin = "5056555202128";
  refreshPlanFingerprint(missingBinding);
  rejectsBoth(missingBinding, "legacy-missing-binding", /GTIN conflicts with another source row/);
}

function reviewedNewProductIdentityScenarios(container, database) {
  const query = statement => psqlJson(container, database, statement);
  const execute = statement => requireSuccess(exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c", statement]), "new parent fixture SQL");
  const fail = (statement, pattern) => {
    const result = exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c", statement]);
    assert.notEqual(result.status, 0, "unsafe new-parent statement succeeded");
    assert.match(output(result), pattern);
  };
  const counts = () => query("select jsonb_build_array((select count(*) from products),(select count(*) from product_variants),(select count(*) from retailer_products),(select count(*) from offers),(select count(*) from price_history),(select count(*) from approved_import_plans))");
  const note = name => console.log(`REVIEWED_NEW_PARENT_CASE PASS ${name}`);
  const literal = value => `${sqlLiteral(JSON.stringify(value))}::jsonb`;
  const newPlan = (tag, count = 60) => {
    const p = query(`select public.atomic_test_safe_plan(${sqlLiteral(`new-parent-${tag}`)},${sqlLiteral(`new-parent-${tag}`)})`);
    p.product.action = "create_or_reuse_reviewed";
    Object.assign(p.product.values, { name: `Contract Magnesium Citrate ${tag} Tablets`, brand: "Contract Brand", category: "Health Supplements", product_format: "tablet", unit_count: String(count), unit_type: "tablets" });
    p.product_variant = { action: "create_reviewed_variant", values: {
      variant_key: `unflavoured-${count}-tablets`, display_name: `Unflavoured / ${count} tablets`, flavour_code: "unflavoured", flavour_label: "Unflavoured", size_value: null, size_unit: null, pack_count: "1", product_format: "tablet",
    }, evidence: { flavour: "unflavoured", size_value: null, size_unit: null, pack_count: "1", product_format: "tablet", unit_count: String(count), unit_type: "tablets", external_options: { Size: `${count} tablets` }, approved_mapping_id: null } };
    p.retailer.id = "981001";
    p.expected_state.retailer = query("select jsonb_build_object('id',id::text,'name',name,'slug',slug,'website',website) from retailers where id=981001");
    Object.assign(p.retailer_product.values, { external_name: p.product.values.name, external_url: `https://merchant-one.test/product/new-parent-${tag}`, external_gtin: null, external_options: { Size: `${count} tablets` }, product_variant_id: null });
    p.offer.values.url = `https://affiliate.test/new-parent-${tag}`;
    p.approval.approval_type = "reviewed_parent_variant_safe_create";
    p.approval.canonical_name = p.product.values.name;
    p.approval.has_variant_evidence = true;
    return refreshPlanFingerprint(p);
  };
  const readOnly = p => `begin read only; set local role retailer_catalogue_production_validator; select public.validate_reviewed_catalogue_import_plan_read_only(${literal(p)}); rollback`;
  const approvalSql = (p, tag, expiry = "now()+interval '15 minutes'") => `select public.approve_reviewed_catalogue_import_plan(${literal(p)},repeat('a',64),${sqlLiteral(`new-parent-${tag.replace(/[^A-Za-z0-9._-]/g, "-")}`)},repeat('b',64),'new-parent-contract',${expiry})`;
  const approve = (p, tag) => query(`set role retailer_catalogue_production_approver; ${approvalSql(p, tag)}; reset role`);
  const applySql = (p, a) => `select public.apply_approved_product_import_plan(${sqlLiteral(a.approval_id)}::uuid,${sqlLiteral(a.artifact_sha256)},${sqlLiteral(p.meta.plan_fingerprint)},${sqlLiteral(p.meta.source_row_fingerprint)},${p.retailer.id},'feed',${sqlLiteral(a.run_id)})`;
  const apply = (p, a) => query(`set role retailer_catalogue_production_executor; ${applySql(p, a)}; reset role`);
  const rejectBoth = (p, tag, pattern) => {
    refreshPlanFingerprint(p);
    const before = counts();
    fail(readOnly(p), pattern); fail(approvalSql(p, tag), pattern);
    assert.deepEqual(counts(), before, "failed preflight/approval must not persist any business or approval write");
    note(tag);
  };
  // Reproduce the exact released execution lineage; this is a test fixture,
  // never a production definition installer or alternate execution path.
  execute("create function public.atomic_import_reviewed_catalogue_v3_plan_allowed(p_plan jsonb) returns boolean language sql stable as $$select false$$");
  const sourceBoundPredicate = fs.readFileSync(path.join(root, "supabase/migrations/20260722133000_align_retailer_sync_plan_metadata.sql"), "utf8")
    .match(/create function public\.atomic_import_is_source_bound_offer_sync_plan\(p_plan jsonb\)[\s\S]*?\$function\$;/)[0];
  execute(sourceBoundPredicate);
  requireSuccess(psqlFile(container, database, path.join(root, "supabase/test/reviewed_catalogue_v3_live_apply_dispatch_fixture.sql")), "reuse existing standard_import dispatch and variant executor fixtures");
  requireSuccess(psqlFile(container, database, path.join(root, "supabase/test/reviewed_new_product_identity_live_apply_fixture.sql")), "load exact released parent executor fixture");
  const signature = "public.atomic_import_apply_pre_source_metadata_plan_core(jsonb)";
  assert.equal(crypto.createHash("sha256").update(query(`select to_jsonb(pg_get_functiondef('${signature}'::regprocedure))`)).digest("hex"), "ffa595f3b12b62a0d78eaa57a8b92384d85047471dc0bc4bb0b1b76536dedc6a");
  const collision = newPlan("collision-repro"); collision.product.values.slug = "url-contract-creatine-250g"; refreshPlanFingerprint(collision);
  assert.deepEqual(query(readOnly(collision)), { plan_kind: "feed", retailer_id: 981001 }, "reproduce accepted unrelated slug collision before fix");
  const oldCollisionApproval = approve(collision, "approved-before-fix");
  const wrongForm = newPlan("wrong-form"); wrongForm.product_variant.values.product_format = "capsule"; refreshPlanFingerprint(wrongForm);
  assert.deepEqual(query(readOnly(wrongForm)), { plan_kind: "feed", retailer_id: 981001 }, "reproduce independently missing parent/variant format check");
  const wrongReviewedName = newPlan("wrong-reviewed-name"); wrongReviewedName.approval.canonical_name = "Another Reviewed Formula"; refreshPlanFingerprint(wrongReviewedName);
  assert.deepEqual(query(readOnly(wrongReviewedName)), { plan_kind: "feed", retailer_id: 981001 }, "reproduce missing reviewed canonical-name binding");
  const metadata = () => query(`select jsonb_agg(jsonb_build_object('oid',oid::text,'owner',proowner::text,'acl',proacl::text,'definer',prosecdef,'config',proconfig) order by oid) from pg_proc where oid in ('${signature}'::regprocedure,'public.validate_reviewed_catalogue_import_identity(jsonb)'::regprocedure)`);
  const metadataBefore = metadata(), countsBefore = counts();
  requireSuccess(psqlFile(container, database, path.join(root, "supabase/migrations/20261114213000_enforce_reviewed_new_product_identity.sql")), "install shared new-product identity correction");
  assert.deepEqual(counts(), countsBefore); assert.deepEqual(metadata(), metadataBefore); note("schema-only migration preserves business data and original ACL/OID");
  rejectBoth(collision, "unrelated slug collision", /new product identity collision/);
  fail(applySql(collision, oldCollisionApproval), /new product identity collision/); assert.deepEqual(counts(), countsBefore); note("pre-existing approval cannot bypass corrected executor");
  rejectBoth(wrongForm, "tablet versus capsule format", /format mismatch/);
  rejectBoth(wrongReviewedName, "reviewed canonical-name binding", /reviewed canonical name mismatch/);
  const wrongUnits = newPlan("wrong-unit-format"); wrongUnits.product.values.product_format = "capsule"; wrongUnits.product_variant.values.product_format = "capsule";
  rejectBoth(wrongUnits, "count type versus dosage format", /format mismatch/);
  for (const [tag, values] of [
    ["same-name-different-brand", { brand: "Different Brand" }],
    ["same-brand-different-formula", { name: "Contract Magnesium Oxide Tablets" }],
    ["same-brand-different-strength", { name: "Contract Magnesium Citrate 200mg Tablets" }],
    ["same-parent-exact", {}], ["inactive-parent", { is_active: false, merged_into_product_id: 981001 }],
    ["merged-parent", { is_active: false, merged_into_product_id: 981001 }],
  ]) {
    const p = newPlan(tag); const name = values.name || p.product.values.name;
    execute(`insert into products(id,name,slug,brand,category,product_format,is_active,merged_into_product_id,merged_at) values(983001,${sqlLiteral(name)},${sqlLiteral(p.product.values.slug)},${sqlLiteral(values.brand || "Contract Brand")},'Health Supplements','tablet',${values.is_active === false ? "false" : "true"},${values.merged_into_product_id || "null"},${values.merged_into_product_id ? "now()" : "null"})`);
    rejectBoth(p, tag, /new product identity collision/);
    execute("delete from products where id=983001");
  }
  const duplicateName = newPlan("normalized-name");
  execute(`insert into products(id,name,slug,brand,category,product_format,is_active) values(983001,${sqlLiteral(duplicateName.product.values.name.toUpperCase())},'different-normalized-name-slug','Other Brand','Health Supplements','tablet',true)`);
  rejectBoth(duplicateName, "normalized name collision with different slug and brand", /new product identity collision/); execute("delete from products where id=983001");
  const badGtin = newPlan("bad-gtin"); badGtin.retailer_product.values.external_gtin = "0033984017109";
  rejectBoth(badGtin, "wrong source GTIN checksum", /invalid reviewed catalogue external GTIN/);
  const gtinCollision = newPlan("gtin-collision"); gtinCollision.retailer_product.values.external_gtin = "5056555202128";
  rejectBoth(gtinCollision, "existing GTIN collision", /GTIN conflicts/);
  const unique = newPlan("unique");
  assert.deepEqual(query(readOnly(unique)), { plan_kind: "feed", retailer_id: 981001 });
  const approval = approve(unique, "unique");
  const tampered = structuredClone(unique); tampered.product.values.brand = "Tampered"; refreshPlanFingerprint(tampered);
  assert.equal(query(`select to_jsonb(public.atomic_import_reviewed_catalogue_plan_allowed(${literal(tampered)}))`), false); note("sealed plan tampering breaks exact approval binding");
  fail(applySql(unique, { ...approval, artifact_sha256: "f".repeat(64) }), /metadata mismatch/); note("approval token artifact integrity");
  fail(approvalSql(newPlan("expired"), "expired", "now()-interval '1 minute'"), /identity or expiry/); note("expired approval rejected");
  const beforeUnique = counts(), first = apply(unique, approval), afterUnique = counts();
  assert.deepEqual(afterUnique.slice(0, 5), beforeUnique.slice(0, 5).map(n => Number(n) + 1));
  assert.equal(first.product_action, "create");
  assert.equal(query(`select count(*) from price_history where offer_id=${first.offer_id}`), 1); note("unique parent and first count variant create atomically");
  const softgel = newPlan("softgel");
  Object.assign(softgel.product.values, { name: "Contract Softgel Capsules", product_format: "softgel", unit_type: "capsules" });
  softgel.approval.canonical_name = softgel.product.values.name;
  Object.assign(softgel.product_variant.values, { product_format: "softgel", variant_key: "unflavoured-60-capsules", display_name: "Unflavoured / 60 capsules" });
  Object.assign(softgel.product_variant.evidence, { product_format: "softgel", unit_type: "capsules", external_options: { Size: "60 capsules" } });
  softgel.retailer_product.values.external_options = { Size: "60 capsules" };
  refreshPlanFingerprint(softgel);
  apply(softgel, approve(softgel, "softgel")); note("existing softgel capsule format remains supported");
  const afterSoftgel = counts();
  fail(applySql(unique, approval), /already consumed/); assert.deepEqual(counts(), afterSoftgel); note("single-use approval replay rejected without writes");
  const second = newPlan("second", 120);
  second.product = { action: "existing", id: String(first.product_id) };
  second.expected_state.product = query(`select jsonb_build_object('id',id::text,'name',name,'is_active',is_active,'merged_into_product_id',merged_into_product_id::text,'product_format',product_format) from products where id=${first.product_id}`);
  second.product_variant.action = "create_variant";
  second.approval = { approved: false, approval_type: "none" };
  refreshPlanFingerprint(second);
  assert.deepEqual(query(readOnly(second)), { plan_kind: "feed", retailer_id: 981001 });
  const secondApproval = approve(second, "second"), beforeSecond = counts(), secondResult = apply(second, secondApproval), afterSecond = counts();
  assert.equal(String(secondResult.product_id), String(first.product_id));
  assert.deepEqual(afterSecond.slice(0, 5), beforeSecond.slice(0, 5).map((n, i) => Number(n) + (i === 0 ? 0 : 1))); note("second count variant uses fresh actual parent ID and creates no product");
  const duplicateVariant = structuredClone(second); duplicateVariant.retailer_product.values.external_variant_id = "new-parent-duplicate-variant"; duplicateVariant.retailer_product.values.external_sku = "new-parent-duplicate-variant"; duplicateVariant.retailer_product.values.external_url += "-duplicate";
  rejectBoth(duplicateVariant, "duplicate variant under explicit parent", /variant already exists/);
  const duplicateProduct = newPlan("duplicate-product"); duplicateProduct.product.values.name = unique.product.values.name; duplicateProduct.approval.canonical_name = unique.product.values.name;
  rejectBoth(duplicateProduct, "duplicate canonical product", /new product identity collision/);
  const race = newPlan("approval-race"), raceApproval = approve(race, "approval-race");
  execute(`insert into products(id,name,slug,brand,category,product_format,is_active) values(983002,'Unrelated Intervening Product',${sqlLiteral(race.product.values.slug)},'Other','Health Supplements','tablet',true)`);
  const raceCounts = counts(); fail(applySql(race, raceApproval), /new product identity collision/); assert.deepEqual(counts(), raceCounts); note("genuine conflict after approval rolls back apply");
  execute("delete from products where id=983002");
  const post = newPlan("post-create-conflict"), postApproval = approve(post, "post-create-conflict");
  execute(`create function public.test_new_parent_conflict() returns trigger language plpgsql as $$begin update products set brand='Changed During Insert' where id=new.id; return new; end$$;
    create trigger test_new_parent_conflict after insert on products for each row when (new.slug='new-parent-post-create-conflict') execute function public.test_new_parent_conflict()`);
  const beforePost = counts(); fail(applySql(post, postApproval), /created product identity mismatch/); assert.deepEqual(counts(), beforePost); note("post-create exact identity conflict rolls back parent and all descendants");
  execute("drop trigger test_new_parent_conflict on products; drop function public.test_new_parent_conflict()");
  const privateSignature = "public.validate_reviewed_catalogue_import_identity(jsonb,bigint)";
  for (const role of ["anon", "authenticated", "service_role", "retailer_catalogue_production_validator", "retailer_catalogue_production_approver", "retailer_catalogue_production_executor"]) {
    assert.equal(query(`select to_jsonb(has_function_privilege('${role}','${privateSignature}','execute'))`), false);
  }
  note("post-create overload is private to owner and cannot bypass approval roles");
  fail(`set role retailer_catalogue_production_validator; select public.validate_reviewed_catalogue_import_identity(${literal(unique)},${first.product_id})`, /permission denied/);
  execute(`update approved_import_plans set created_at=now()-interval '2 minutes',expires_at=now()-interval '1 minute' where id=${sqlLiteral(raceApproval.approval_id)}::uuid`);
  fail(applySql(race, raceApproval), /expired/); note("expired issued token cannot execute");
  // Reassess the exact Solgar relationship with generated local IDs only.
  const solgar = newPlan("solgar-local", 60);
  Object.assign(solgar.product.values, { name: "Solgar Magnesium Citrate Tablets", slug: "solgar-magnesium-citrate-tablets", brand: "Solgar" });
  solgar.approval.canonical_name = solgar.product.values.name;
  solgar.retailer_product.values.external_name = "Solgar Magnesium Citrate 60 Tablets";
  solgar.retailer_product.values.external_product_id = "005646";
  solgar.retailer_product.values.external_gtin = "0033984017108";
  solgar.retailer_product.values.external_sku = "005646";
  solgar.retailer_product.values.external_variant_id = "005646";
  solgar.offer.values.price = "11.7"; solgar.offer.values.shipping_cost = "3.49"; solgar.offer.values.total_price = "15.19";
  refreshPlanFingerprint(solgar);
  const solgarFirst = apply(solgar, approve(solgar, "solgar-60"));
  const solgarSecond = structuredClone(second);
  solgarSecond.product.id = String(solgarFirst.product_id);
  solgarSecond.expected_state.product = query(`select jsonb_build_object('id',id::text,'name',name,'is_active',is_active,'merged_into_product_id',merged_into_product_id::text,'product_format',product_format) from products where id=${solgarFirst.product_id}`);
  Object.assign(solgarSecond.retailer_product.values, { external_product_id: "001409", external_variant_id: "001409", external_sku: "001409", external_gtin: "0033984017115", external_name: "Solgar Magnesium Citrate 120 Tablets", external_url: "https://merchant-one.test/product/solgar-120" });
  solgarSecond.offer.values.url = "https://affiliate.test/solgar-120";
  solgarSecond.offer.values.price = "17.98"; solgarSecond.offer.values.shipping_cost = "3.49"; solgarSecond.offer.values.total_price = "21.47";
  refreshPlanFingerprint(solgarSecond);
  const solgarSibling = apply(solgarSecond, approve(solgarSecond, "solgar-120"));
  assert.equal(String(solgarSibling.product_id), String(solgarFirst.product_id));
  assert.notEqual(String(solgarSibling.product_variant_id), String(solgarFirst.product_variant_id));
  assert.equal(query("select count(*) from products where slug='solgar-magnesium-citrate-tablets'"), 1);
  note("Solgar 005646 and 001409 share exactly one generated local parent with two distinct variants");
}

test("atomic import execution and approval ledger expose only guarded service-role RPCs", () => {
  const sql = require("node:fs").readFileSync(atomicMigration, "utf8");
  const approvalSql = require("node:fs").readFileSync(approvalMigration, "utf8");
  const legacySql = require("node:fs").readFileSync(legacyUpgradeMigration, "utf8");
  const legacyNullTotalSql = require("node:fs").readFileSync(legacyNullTotalMigration, "utf8");
  const formatSql = require("node:fs").readFileSync(formatNormalizationMigration, "utf8");
  const optionedLegacySql = require("node:fs").readFileSync(optionedLegacyUpgradeMigration, "utf8");
  const optionedParentSizeSql = require("node:fs").readFileSync(optionedParentSizeMigration, "utf8");
  const optionedNullTotalSql = require("node:fs").readFileSync(optionedNullTotalMigration, "utf8");
  const verifiedNoChangeSql = require("node:fs").readFileSync(verifiedNoChangeMigration, "utf8");
  const existingProductVariantImportSql = require("node:fs").readFileSync(existingProductVariantImportMigration, "utf8");
  const reviewedParentVariantImportSql = require("node:fs").readFileSync(reviewedParentVariantImportMigration, "utf8");
  const reviewedTbjpParentVariantSql = require("node:fs").readFileSync(reviewedTbjpParentVariantMigration, "utf8");
  const mixedBatchSql = require("node:fs").readFileSync(path.join(root, "supabase/migrations/20260718160000_add_retailer_offer_mixed_batch_executor.sql"), "utf8");
  assert.match(sql, /^begin;/i);
  assert.match(sql, /security definer/i);
  assert.match(sql, /alter function public\.apply_product_import_plan\(jsonb\) owner to postgres/i);
  assert.match(sql, /set search_path = pg_catalog, public, pg_temp/i);
  assert.match(sql, /atomic_import_has_exact_keys/i);
  assert.match(sql, /plan_fingerprint/i);
  assert.match(sql, /pg_advisory_xact_lock/i);
  assert.match(sql, /stale product import plan/i);
  assert.doesNotMatch(sql, /import_test_failpoint/i);
  assert.doesNotMatch(sql, /grant execute[^;]+service_role/i);
  assert.doesNotMatch(sql, /grant execute[^;]+to\s+(anon|authenticated|public)\s*;/i);
  assert.match(approvalSql, /create table if not exists public\.approved_import_plans/i);
  assert.match(approvalSql, /enable row level security/i);
  assert.match(approvalSql, /force row level security/i);
  assert.match(approvalSql, /revoke all on function public\.apply_product_import_plan\(jsonb\) from service_role/i);
  assert.match(approvalSql, /grant execute on function public\.approve_product_import_plan[^;]+service_role/i);
  assert.match(approvalSql, /grant execute on function public\.apply_approved_product_import_plan[^;]+service_role/i);
  assert.match(approvalSql, /artifact_sha256/i);
  assert.match(approvalSql, /validate_product_import_plan_read_only/i);
  assert.doesNotMatch(approvalSql, /perform public\.apply_product_import_plan/i);
  assert.doesNotMatch(approvalSql, /grant option/i);
  assert.match(legacySql, /^begin;/i);
  assert.match(legacySql, /atomic_import_is_legacy_mapping_upgrade/i);
  assert.match(legacySql, /meta,operation_type.*legacy_mapping_upgrade/is);
  assert.match(legacySql, /exactly one retailer\/product mapping|count\(\*\).*retailer_products/is);
  assert.match(legacySql, /revoke all on function public\.atomic_import_is_legacy_mapping_upgrade/i);
  assert.doesNotMatch(legacySql, /grant execute[^;]+service_role/i);
  assert.doesNotMatch(legacySql, /\bexecute\s+format|import_test_failpoint/i);
  assert.match(legacyNullTotalSql, /^begin;/i);
  assert.match(legacyNullTotalSql, /legacy_mapping_upgrade/i);
  assert.match(legacyNullTotalSql, /expected_state,offer,total_price/i);
  assert.match(legacyNullTotalSql, /alter function public\.validate_product_import_plan_read_only\(jsonb\) owner to postgres/i);
  assert.doesNotMatch(legacyNullTotalSql, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(legacyNullTotalSql, /\bupdate\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(legacyNullTotalSql, /\bdelete\s+from\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.match(formatSql, /^begin;/i);
  assert.match(formatSql, /atomic_import_normalize_product_format/i);
  assert.match(formatSql, /ready_to_drink[\s\S]+liquid/i);
  assert.match(formatSql, /ready-to-drink[\s\S]+liquid/i);
  assert.match(formatSql, /ready to drink[\s\S]+liquid/i);
  assert.match(formatSql, /public\.atomic_import_normalize_product_format\(v_evidence->>'product_format'\)/i);
  assert.match(formatSql, /public\.atomic_import_normalize_product_format\(v_variant\.product_format\)/i);
  assert.match(formatSql, /format comparison target not found/i);
  assert.match(formatSql, /alter function public\.validate_product_import_plan_read_only\(jsonb\) owner to postgres/i);
  assert.match(formatSql, /alter function public\.apply_product_import_plan\(jsonb\) owner to postgres/i);
  assert.doesNotMatch(formatSql, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(formatSql, /\bupdate\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(formatSql, /\bdelete\s+from\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.match(optionedLegacySql, /^begin;/i);
  assert.match(optionedLegacySql, /optioned case/i);
  assert.match(optionedLegacySql, /v_expected_variant_id is distinct from v_variant_id/i);
  assert.match(optionedLegacySql, /product_variant_id = nullif\(p_plan#>>'\{retailer_product,values,product_variant_id\}'/i);
  assert.match(optionedLegacySql, /mapping variant guard target not found/i);
  assert.match(optionedLegacySql, /offer variant guard target not found/i);
  assert.match(optionedLegacySql, /v_offer_action = 'identity_update'/i);
  assert.match(optionedLegacySql, /v_offer_action in \('update','noop','identity_update'\)/i);
  assert.match(optionedLegacySql, /update public\.offers set\s+product_variant_id = v_variant_id/i);
  assert.match(optionedLegacySql, /alter function public\.atomic_import_is_legacy_mapping_upgrade\(jsonb\) owner to postgres/i);
  assert.match(optionedLegacySql, /alter function public\.apply_product_import_plan\(jsonb\) owner to postgres/i);
  assert.doesNotMatch(optionedLegacySql, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(optionedLegacySql, /\bupdate\s+public\.(products|product_variants|price_history|approved_import_plans)/i);
  assert.doesNotMatch(optionedLegacySql, /\bdelete\s+from\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.match(optionedParentSizeSql, /^begin;/i);
  assert.match(optionedParentSizeSql, /flavour_only_parent_size/i);
  assert.match(optionedParentSizeSql, /legacy_parent_size_all_variants_same/i);
  assert.match(optionedParentSizeSql, /atomic_import_is_legacy_mapping_upgrade\(jsonb\)/i);
  assert.doesNotMatch(optionedParentSizeSql, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(optionedParentSizeSql, /\bupdate\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(optionedParentSizeSql, /\bdelete\s+from\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.match(optionedNullTotalSql, /^begin;/i);
  assert.match(optionedNullTotalSql, /identity_update/i);
  assert.match(optionedNullTotalSql, /public\.atomic_import_is_legacy_mapping_upgrade\(p_plan\)/i);
  assert.match(optionedNullTotalSql, /validate_product_import_plan_read_only\(jsonb\)/i);
  assert.doesNotMatch(optionedNullTotalSql, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(optionedNullTotalSql, /\bupdate\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.doesNotMatch(optionedNullTotalSql, /\bdelete\s+from\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.match(verifiedNoChangeSql, /^begin;/i);
  assert.match(verifiedNoChangeSql, /verify_offer_no_change/i);
  assert.match(verifiedNoChangeSql, /verified_offer_refresh_actual_target/i);
  assert.match(verifiedNoChangeSql, /update public\.offers set last_checked_at/i);
  assert.doesNotMatch(verifiedNoChangeSql, /update public\.offers set[^;]*(price|in_stock|url|product_id|retailer_id|product_variant_id|retailer_product_id)\s*=/i);
  assert.doesNotMatch(verifiedNoChangeSql, /insert\s+into\s+public\.(products|product_variants|retailer_products|offers|price_history)/i);
  assert.match(mixedBatchSql, /^begin;/i);
  assert.match(mixedBatchSql, /apply_approved_product_import_plan/i);
  assert.match(mixedBatchSql, /jsonb_array_length\(p_manifest->'rows'\)/i);
  assert.match(mixedBatchSql, /order by \(value->>'offer_id'\)::bigint/i);
  assert.match(mixedBatchSql, /RSBI_REPLAY_BLOCKED/i);
  assert.doesNotMatch(mixedBatchSql, /\b(insert into|update)\s+public\.(products|product_variants)\b/i);
  assert.match(existingProductVariantImportSql, /^begin;/i);
  assert.match(existingProductVariantImportSql, /product_variant,action}' <> 'create_variant'/i);
  assert.match(existingProductVariantImportSql, /atomic_import_validate_standard_plan_core/i);
  assert.match(existingProductVariantImportSql, /validate_verified_offer_no_change_plan/i);
  assert.match(existingProductVariantImportSql, /insert into public\.product_variants/i);
  assert.match(existingProductVariantImportSql, /insert into public\.retailer_products/i);
  assert.match(existingProductVariantImportSql, /insert into public\.offers/i);
  assert.match(existingProductVariantImportSql, /insert into public\.price_history/i);
  assert.match(existingProductVariantImportSql, /pg_advisory_xact_lock[\s\S]+external_variant_id/i);
  assert.match(existingProductVariantImportSql, /pg_advisory_xact_lock[\s\S]+external_sku/i);
  assert.match(existingProductVariantImportSql, /pg_advisory_xact_lock[\s\S]+external_url/i);
  assert.doesNotMatch(existingProductVariantImportSql, /rename to/i);
  assert.doesNotMatch(existingProductVariantImportSql, /grant execute[^;]+to\s+(anon|authenticated|public)\s*;/i);
  assert.match(reviewedParentVariantImportSql, /^begin;/i);
  assert.match(reviewedParentVariantImportSql, /create_or_reuse_reviewed/i);
  assert.match(reviewedParentVariantImportSql, /create_reviewed_variant/i);
  assert.match(reviewedParentVariantImportSql, /reviewed_parent_variant_safe_create/i);
  assert.match(reviewedParentVariantImportSql, /atomic_import_reviewed_parent_variant_allowed/i);
  assert.match(reviewedParentVariantImportSql, /CNP Premium Whey 900g/i);
  assert.match(reviewedParentVariantImportSql, /CNP Premium Whey 2kg/i);
  assert.match(reviewedParentVariantImportSql, /CNP Whey Isolate 1\.8kg/i);
  assert.match(reviewedParentVariantImportSql, /Strom StimuMAX OG Pre Workout 360g/i);
  assert.match(reviewedParentVariantImportSql, /Strom VascuMAX PRO 470g/i);
  assert.match(reviewedParentVariantImportSql, /insert into public\.products/i);
  assert.match(reviewedParentVariantImportSql, /insert into public\.product_variants/i);
  assert.match(reviewedParentVariantImportSql, /insert into public\.retailer_products/i);
  assert.match(reviewedParentVariantImportSql, /insert into public\.offers/i);
  assert.match(reviewedParentVariantImportSql, /insert into public\.price_history/i);
  assert.doesNotMatch(reviewedParentVariantImportSql, /create role|create user|grant execute[^;]+to\s+(anon|authenticated|public)\s*;/i);
  assert.doesNotMatch(reviewedParentVariantImportSql, /\bdelete\s+from\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  assert.match(reviewedTbjpParentVariantSql, /Trained By JP ISO PRO 1\.8kg/i);
  assert.match(reviewedTbjpParentVariantSql, /Trained By JP Performance Isolate Tri Blend 2kg/i);
  assert.match(reviewedTbjpParentVariantSql, /Trained By JP DNFM PRE 40 Servings/i);
  assert.doesNotMatch(reviewedTbjpParentVariantSql, /\b(create role|create user|grant|revoke)\b/i);
  assert.doesNotMatch(reviewedTbjpParentVariantSql, /\b(insert|update|delete)\s+into?\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
  const reviewedPreworkoutParentVariantSql = fs.readFileSync(reviewedPreworkoutParentVariantMigration, "utf8");
  assert.match(reviewedPreworkoutParentVariantSql, /ABE All Black Everything Pre-Workout 375g/i);
  assert.match(reviewedPreworkoutParentVariantSql, /PER4M Energy Pre Workout 390g/i);
  assert.match(reviewedPreworkoutParentVariantSql, /HR Labs DEFIB V3 Pre-Workout 420g/i);
  assert.match(reviewedPreworkoutParentVariantSql, /Gas Mark 10 No Games Pre Workout 30 Servings/i);
  assert.match(reviewedPreworkoutParentVariantSql, /Innovapharm MVPRE 3\.0 Pre Workout 437g/i);
  assert.doesNotMatch(reviewedPreworkoutParentVariantSql, /DEFIB Original/i);
  assert.doesNotMatch(reviewedPreworkoutParentVariantSql, /MVPRE Pre-Workout 3\.0 40\/20 servings/i);
  assert.doesNotMatch(reviewedPreworkoutParentVariantSql, /\b(create role|create user|grant|revoke)\b/i);
  assert.doesNotMatch(reviewedPreworkoutParentVariantSql, /\b(insert|update|delete)\s+into?\s+public\.(products|product_variants|retailer_products|offers|price_history|approved_import_plans)/i);
});

test("real atomic import RPC scenarios on disposable PostgreSQL", { skip: !dockerAvailable() && "Docker daemon unavailable" }, async () => {
  const container = `supplementscout-atomic-${crypto.randomBytes(6).toString("hex")}`;
  const database = "supplementscout_stage2_test_atomic_import_main";
  const mount = `${root}:/workspace:ro`;
  let primaryError = null;
  const cleanupErrors = [];

  try {
    requireSuccess(run("docker", [
      "run", "--detach", "--rm", "--name", container, "--network", "none",
      "-e", "POSTGRES_PASSWORD=atomic-local-only", "-v", mount, image,
    ], 180_000), "start disposable PostgreSQL");
    waitForPostgres(container);
    requireSuccess(exec(container, ["createdb", "-U", "postgres", database]), "create disposable database");
    requireSuccess(exec(container, [
      "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
      "-c", `do $roles$ begin
        if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
        if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
        if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
      end $roles$;`,
    ]), "create local Supabase roles");
    requireSuccess(psqlFile(container, database, baseline), "apply baseline");
    requireSuccess(psqlFile(container, database, stage2Setup, [
      "stage2_test_database_confirmed=1",
      "stage2_test_host=127.0.0.1",
      `stage2_expected_database=${database}`,
      "stage2_scenario=success",
    ]), "seed Stage 2 fixture");
  } catch (error) {
    primaryError = error;
  }

  try {
    if (primaryError) throw primaryError;
    requireSuccess(psqlFile(container, database, stage2), "apply Stage 2");
    requireSuccess(psqlFile(container, database, atomicMigration), "apply atomic import migration");
    requireSuccess(psqlFile(container, database, approvalMigration), "apply approved import plan ledger migration");
    requireSuccess(psqlFile(container, database, legacyUpgradeMigration), "apply legacy mapping upgrade migration");
    requireSuccess(psqlFile(container, database, standaloneLegacyUpgradeMigration), "apply standalone legacy mapping upgrade migration");
    requireSuccess(psqlFile(container, database, legacyNullTotalMigration), "apply legacy mapping null total migration");
    requireSuccess(psqlFile(container, database, formatNormalizationMigration), "apply approval format normalization migration");
    requireSuccess(psqlFile(container, database, optionedLegacyUpgradeMigration), "apply optioned legacy mapping upgrade migration");
    requireSuccess(psqlFile(container, database, optionedParentSizeMigration), "apply optioned parent-size evidence migration");
    requireSuccess(psqlFile(container, database, optionedNullTotalMigration), "apply optioned identity-update null-total migration");
    requireSuccess(psqlFile(container, database, atomicMigration), "reapply atomic import migration idempotently");
    requireSuccess(psqlFile(container, database, approvalMigration), "reapply approval ledger migration idempotently");
    requireSuccess(psqlFile(container, database, legacyUpgradeMigration), "reapply legacy mapping upgrade migration idempotently");
    requireSuccess(psqlFile(container, database, standaloneLegacyUpgradeMigration), "reapply standalone legacy mapping upgrade migration idempotently");
    requireSuccess(psqlFile(container, database, legacyNullTotalMigration), "reapply legacy mapping null total migration idempotently");
    requireSuccess(psqlFile(container, database, formatNormalizationMigration), "reapply approval format normalization migration idempotently");
    requireSuccess(psqlFile(container, database, optionedLegacyUpgradeMigration), "reapply optioned legacy mapping upgrade migration idempotently");
    requireSuccess(psqlFile(container, database, optionedParentSizeMigration), "reapply optioned parent-size evidence migration idempotently");
    requireSuccess(psqlFile(container, database, optionedNullTotalMigration), "reapply optioned identity-update null-total migration idempotently");
    requireSuccess(psqlFile(container, database, fitHouseNoSkuMigration), "apply reviewed Fit House no-SKU migration");
    requireSuccess(psqlFile(container, database, gymHighNoSkuMigration), "apply reviewed GYM HIGH no-SKU migration");
    requireSuccess(psqlFile(container, database, gymHighNoSkuMigration), "reapply reviewed GYM HIGH no-SKU migration idempotently");
    requireSuccess(psqlFile(container, database, verifiedNoChangeMigration), "apply verified no-change offer refresh migration");
    requireSuccess(psqlFile(container, database, existingProductVariantImportMigration), "apply existing-product variant import migration");
    requireSuccess(psqlFile(container, database, existingProductVariantImportMigration), "reapply existing-product variant import migration idempotently");
    requireSuccess(psqlFile(container, database, reviewedParentVariantImportMigration), "apply reviewed parent explicit-variant migration");
    requireSuccess(psqlFile(container, database, reviewedTbjpParentVariantMigration), "apply reviewed TBJP parent explicit-variant allowlist migration");
    requireSuccess(psqlFile(container, database, reviewedPreworkoutParentVariantMigration), "apply reviewed Jon's pre-workout parent explicit-variant allowlist migration");
    requireSuccess(psqlFile(container, database, integrationTest, [
      "atomic_import_test_database_confirmed=1",
      "atomic_import_test_host=127.0.0.1",
      `atomic_import_expected_database=${database}`,
    ]), "run 60 atomic import and approval-ledger SQL scenarios");
    requireSuccess(psqlFile(container, database, controlLedgerMigration), "apply retailer catalogue control ledger");
    requireSuccess(psqlFile(container, database, childExecutorMigration), "apply local child executor");
    requireSuccess(psqlFile(container, database, childExecutorTest, [
      "phase3_test_database_confirmed=1",
      `phase3_expected_database=${database}`,
    ]), "run Phase 3 child executor scenarios");

    const formatContracts = [
      ["ready_to_drink", "liquid", "true"],
      ["ready-to-drink", "liquid", "true"],
      ["ready to drink", "liquid", "true"],
      ["liquid", "liquid", "true"],
      ["powder", "powder", "true"],
      ["capsule", "capsules", "true"],
      ["tablet", "tablets", "true"],
      ["gummy", "gummies", "true"],
      ["liquid", "powder", "false"],
      ["liquid", "capsules", "false"],
      ["ready_to_drink", "powder", "false"],
      ["bar", "liquid", "false"],
    ];
    for (const [left, right, expected] of formatContracts) {
      const result = exec(container, [
        "psql", "-X", "--no-psqlrc", "-U", "postgres", "-d", database, "-tAc",
        `select (public.atomic_import_normalize_product_format(${sqlLiteral(left)}) = public.atomic_import_normalize_product_format(${sqlLiteral(right)}))::text`,
      ]);
      requireSuccess(result, `format normalization contract ${left} vs ${right}`);
      assert.equal(result.stdout.trim(), expected, `${left} vs ${right}`);
    }

    const fixtureInsert = exec(container, [
      "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
      "insert into public.products(id,name,slug,brand,category,product_format,is_active) values(920001,'Micro Dose Product','micro-dose-product','Integration Brand','Health Supplements','capsule',true); insert into public.product_variants(id,product_id,variant_key,display_name,size_value,size_unit,pack_count,product_format,is_active,is_default) values(920001,920001,'micro-0-1mcg','0.1 mcg',0.0000001,'g',1,'capsule',true,false); insert into public.products(id,name,slug,brand,category,product_format,is_active) values(930001,'RTD Product','rtd-product','Integration Brand','Health Supplements','liquid',true); insert into public.product_variants(id,product_id,variant_key,display_name,flavour_code,flavour_label,size_value,size_unit,pack_count,product_format,is_active,is_default) values(930001,930001,'chocolate-330ml','Chocolate / 330ml','chocolate','Chocolate',330,'ml',1,'ready_to_drink',true,false),(930002,930001,'chocolate-330ml-liquid','Chocolate / 330ml Liquid','chocolate','Chocolate',330,'ml',1,'liquid',true,false),(930003,930001,'chocolate-330ml-powder','Chocolate / 330ml Powder','chocolate','Chocolate',330,'ml',1,'powder',true,false),(930004,930001,'chocolate-330ml-capsules','Chocolate / 330ml Capsules','chocolate','Chocolate',330,'ml',1,'capsules',true,false),(930005,930001,'chocolate-330ml-bar','Chocolate / 330ml Bar','chocolate','Chocolate',330,'ml',1,'bar',true,false); insert into public.products(id,name,slug,brand,category,product_format,is_active) values(970001,'Variant Create Product','variant-create-product','Integration Brand','Protein Powder','powder',true); insert into public.product_variants(id,product_id,variant_key,display_name,product_format,is_active,is_default) values(970001,970001,'default','Default','powder',true,true); update public.offers set total_price=999 where retailer_product_id=(select id from public.retailer_products where external_variant_id='manual-default');",
    ]);
    requireSuccess(fixtureInsert, "create Node decimal integration fixture");
    const legacyFixtureInsert = exec(container, [
      "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
      "update public.retailers set name='Discount Supplements',slug='discount-supplements',website='https://www.discount-supplements.co.uk' where id=4; insert into public.products(id,name,slug,brand,category,product_format,is_active) values(407,'CNP Creatine Monohydrate 250g','cnp-creatine-monohydrate-250g','CNP','Creatine',null,true); insert into public.product_variants(id,product_id,variant_key,display_name,size_value,size_unit,pack_count,product_format,is_active,is_default) values(386,407,'default','Default',null,null,null,null,true,true); insert into public.retailer_products(id,retailer_id,product_id,product_variant_id,external_name,external_slug,external_gtin,external_url,external_product_id,external_variant_id,external_sku,external_options,match_method,match_confidence,updated_at) values(948,4,407,386,'CNP Creatine Monohydrate 250g','cnp-creatine-monohydrate-250g',null,'https://www.discount-supplements.co.uk/products/cnp-pro-creatine-250g?variant=54879874810234',null,null,null,null,'slug',90,'2026-07-12T12:37:52.563+00:00'); insert into public.offers(id,product_id,retailer_id,retailer_product_id,product_variant_id,price,shipping_cost,total_price,in_stock,url,last_checked_at) values(762,407,4,948,386,12.99,4.99,17.98,true,'https://www.discount-supplements.co.uk/products/cnp-pro-creatine-250g?variant=54879874810234','2026-07-12T12:37:52.674+00:00');",
    ]);
    requireSuccess(legacyFixtureInsert, "create exact legacy mapping 948 fixture");
    const standaloneLegacyFixtureInsert = exec(container, [
      "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
      "update public.retailers set name='Whey Okay',slug='whey-okay',website='https://wheyokay.com' where id=3; insert into public.products(id,name,slug,brand,category,product_format,is_active) values(940001,'BioTech USA Magnesium Chelate 60 Caps','biotech-usa-magnesium-chelate-60-caps','BioTech USA','Vitamins & Minerals','capsule',true); insert into public.product_variants(id,product_id,variant_key,display_name,size_value,size_unit,pack_count,product_format,is_active,is_default) values(940001,940001,'default','Default',null,null,null,null,true,true); insert into public.retailer_products(id,retailer_id,product_id,product_variant_id,external_name,external_slug,external_gtin,external_url,external_product_id,external_variant_id,external_sku,external_options,match_method,match_confidence,updated_at) values(940001,3,940001,940001,'BioTech USA Magnesium Chelate 60 Caps','biotech-usa-magnesium-chelate-60-caps',null,'https://wheyokay.com/biotech-usa-magnesium-chelate-60-caps-668-p.asp',null,null,null,null,'slug',90,'2026-07-15T10:00:00.000+00:00'); insert into public.offers(id,product_id,retailer_id,retailer_product_id,product_variant_id,price,shipping_cost,total_price,in_stock,url,last_checked_at) values(940001,940001,3,940001,940001,9.99,3.99,null,true,'https://wheyokay.com/biotech-usa-magnesium-chelate-60-caps-668-p.asp','2026-07-15T10:00:01.000+00:00');",
    ]);
    requireSuccess(standaloneLegacyFixtureInsert, "create standalone Whey Okay legacy mapping fixture");
    const optionedLegacyFixtureInsert = exec(container, [
      "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
      "insert into public.products(id,name,slug,brand,category,product_format,is_active) values(950001,'Time 4 Mass 6000g','time-4-mass-6000g','Time 4 Nutrition','Mass Gainer','powder',true); insert into public.product_variants(id,product_id,variant_key,display_name,flavour_code,flavour_label,size_value,size_unit,pack_count,product_format,is_active,is_default) values(950001,950001,'default','Default',null,null,null,null,null,null,true,true),(950002,950001,'banana-6000g','Banana / 6000g','banana','Banana',6000,'g',1,'powder',true,false),(950003,950001,'chocolate-6000g','Chocolate / 6000g','chocolate','Chocolate',6000,'g',1,'powder',true,false); insert into public.retailer_products(id,retailer_id,product_id,product_variant_id,external_name,external_slug,external_gtin,external_url,external_product_id,external_variant_id,external_sku,external_options,match_method,match_confidence,updated_at) values(950001,3,950001,950001,'Time 4 Mass 6000g','time-4-mass-6000g',null,'https://wheyokay.com/time-4-mass-6000g-banana-686-p.asp?variant=687',null,null,null,null,'slug',90,'2026-07-15T11:00:00.000+00:00'); insert into public.offers(id,product_id,retailer_id,retailer_product_id,product_variant_id,price,shipping_cost,total_price,in_stock,url,last_checked_at) values(950001,950001,3,950001,950001,39.99,4.99,null,true,'https://wheyokay.com/time-4-mass-6000g-banana-686-p.asp?variant=687','2026-07-15T11:00:01.000+00:00');",
    ]);
    requireSuccess(optionedLegacyFixtureInsert, "create optioned Whey Okay legacy mapping fixture");
    const state = psqlJson(container, database, `select jsonb_build_object(
      'retailer',(select jsonb_build_object('id',id,'name',name,'slug',slug,'website',website) from public.retailers where id=1),
      'mass_product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=900001),
      'mass_variant',(select jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where id=900002),
      'micro_product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=920001),
      'micro_variant',(select jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where id=920001),
      'rtd_product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=930001),
      'rtd_variant',(select jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where id=930001),
      'rtd_variants',(select jsonb_agg(jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) order by id) from public.product_variants where product_id=930001),
      'variant_create_product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=970001),
      'manual_product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=2010),
      'manual_variant',(select jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where id=2010)
      ,'drift_mapping',(select to_jsonb(rp)-'created_at' from public.retailer_products rp where external_variant_id='manual-default')
      ,'drift_offer',(select jsonb_build_object('id',o.id,'product_id',o.product_id,'retailer_id',o.retailer_id,'product_variant_id',o.product_variant_id,'retailer_product_id',o.retailer_product_id,'price',o.price,'shipping_cost',o.shipping_cost,'total_price',o.total_price,'in_stock',o.in_stock,'url',o.url,'last_checked_at',o.last_checked_at) from public.offers o join public.retailer_products rp on rp.id=o.retailer_product_id where rp.external_variant_id='manual-default')
    );`);
    const artifactDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "supplementscout-node-pg-"));
    try {
      setSupabaseForTests(postgresRpcClient(container, database));
      const cases = [
        {
          name: "discount-1kg",
          mode: "feed",
          product: state.mass_product,
          variant: state.mass_variant,
          row: {
            retailer_name: state.retailer.name, retailer_website: state.retailer.website,
            product_name: state.mass_product.name, slug: "node-discount-1kg",
            brand: state.mass_product.brand, category: state.mass_product.category,
            external_product_id: "node-discount-product", external_variant_id: "node-discount-1kg",
            external_sku: "node-discount-sku", external_options: '{"Size":"1kg","Flavour":"Vanilla"}',
            flavour: "Vanilla", size: "1kg", product_format: "powder",
            price: "29.99", shipping_cost: "1.25",
            in_stock: "true", external_url: "https://local.test/node-discount-1kg",
            affiliate_url: "https://affiliate.local/node-discount-1kg",
          },
        },
        {
          name: "rtd-liquid-evidence",
          mode: "feed",
          product: state.rtd_product,
          variant: state.rtd_variant,
          row: {
            retailer_name: state.retailer.name, retailer_website: state.retailer.website,
            product_name: state.rtd_product.name, slug: "node-rtd-product",
            brand: state.rtd_product.brand, category: state.rtd_product.category,
            external_product_id: "node-rtd-product", external_variant_id: "node-rtd-chocolate-330ml",
            external_sku: "node-rtd-sku", external_options: '{"Flavor":"Chocolate"}',
            flavour: "Chocolate", size: "330ml", product_format: "liquid",
            price: "2.50", shipping_cost: "3.99",
            in_stock: "true", external_url: "https://local.test/node-rtd-chocolate-330ml",
            affiliate_url: "https://affiliate.local/node-rtd-chocolate-330ml",
          },
        },
        {
          name: "micro-0-1mcg",
          mode: "feed",
          product: state.micro_product,
          variant: state.micro_variant,
          row: {
            retailer_name: state.retailer.name, retailer_website: state.retailer.website,
            product_name: state.micro_product.name, slug: "node-micro-dose",
            brand: state.micro_product.brand, category: state.micro_product.category,
            external_product_id: "node-micro-product", external_variant_id: "node-micro-0-1mcg",
            external_sku: "node-micro-sku", external_options: '{"Size":"0.1 mcg"}',
            size: "0.1 mcg", product_format: "capsule",
            price: "0.000001", shipping_cost: "0.0000001",
            in_stock: "true", external_url: "https://local.test/node-micro-dose",
            affiliate_url: "https://affiliate.local/node-micro-dose",
          },
        },
        {
          name: "create-new-existing-product-variant",
          mode: "feed",
          product: state.variant_create_product,
          variant: {
            planned_create: true,
            product_id: state.variant_create_product.id,
            variant_key: "berry-500g",
            display_name: "Berry / 500g",
            flavour_code: "berry",
            flavour_label: "Berry",
            size_value: "500",
            size_unit: "g",
            pack_count: "1",
            product_format: "powder",
            is_active: true,
            is_default: false,
          },
          row: {
            retailer_name: state.retailer.name, retailer_website: state.retailer.website,
            product_name: state.variant_create_product.name, slug: "node-create-variant-product",
            brand: state.variant_create_product.brand, category: state.variant_create_product.category,
            external_product_id: "node-create-variant-product", external_variant_id: "node-create-variant-berry-500g",
            external_sku: "node-create-variant-sku", external_options: '{"Size":"500g","Flavour":"Berry"}',
            variant_name: "Berry / 500g", flavour: "Berry", size: "500g", product_format: "powder",
            price: "24.99", shipping_cost: "3.99",
            in_stock: "true", external_url: "https://local.test/node-create-variant-berry-500g",
            affiliate_url: "https://affiliate.local/node-create-variant-berry-500g",
          },
        },
        {
          name: "manual-existing",
          mode: "manual",
          product: state.manual_product,
          variant: state.manual_variant,
          row: {
            retailer_name: state.retailer.name, retailer_website: state.retailer.website,
            product_name: state.manual_product.name, slug: "node-manual-existing",
            brand: state.manual_product.brand, category: state.manual_product.category,
            external_product_id: "node-manual-product", external_variant_id: "node-manual-existing",
            external_sku: "node-manual-sku", external_options: null,
            price: "19.95", shipping_cost: "2.05", in_stock: "true",
            external_url: "https://local.test/node-manual-existing",
            affiliate_url: "https://affiliate.local/node-manual-existing",
          },
        },
        {
          name: "total-price-only-drift",
          mode: "manual",
          product: state.manual_product,
          variant: state.manual_variant,
          mapping: state.drift_mapping,
          offer: state.drift_offer,
          offerPlan: { action: "update", createsPriceHistory: true },
          row: {
            retailer_name: state.retailer.name, retailer_website: state.retailer.website,
            product_name: state.drift_mapping.external_name, slug: state.drift_mapping.external_slug,
            brand: state.manual_product.brand, category: state.manual_product.category,
            external_product_id: state.drift_mapping.external_product_id,
            external_variant_id: state.drift_mapping.external_variant_id,
            external_sku: state.drift_mapping.external_sku,
            external_gtin: state.drift_mapping.external_gtin,
            external_options: state.drift_mapping.external_options,
            price: String(state.drift_offer.price), shipping_cost: String(state.drift_offer.shipping_cost),
            in_stock: String(state.drift_offer.in_stock), external_url: state.drift_mapping.external_url,
            affiliate_url: state.drift_offer.url,
          },
        },
      ];
      for (const scenario of cases) {
        const item = {
          row: scenario.row, rowNumber: 2, retailer: state.retailer,
          product: scenario.product, productVariant: scenario.variant,
          mapping: scenario.mapping || null, existingOffer: scenario.offer || null,
          offerPlan: scenario.offerPlan || { action: "create", createsPriceHistory: true }, mode: scenario.mode,
        };
        const artifact = writeNodePlanArtifact(artifactDirectory, scenario.name, scenario.row, item);
        assert.equal(artifact.artifact.plans[0].operation_type, "standard_import");
        assert.equal(
          artifact.artifact.plans[0].operation_type,
          artifact.artifact.plans[0].resolved_plan.meta.operation_type
        );
        const fingerprint = artifact.artifact.plans[0].plan_fingerprint;
        if (scenario.name === "rtd-liquid-evidence") {
          const rtdPlan = artifact.artifact.plans[0].resolved_plan;
          const rtdVariantById = new Map(state.rtd_variants.map((variant) => [Number(variant.id), variant]));
          const validatorCases = [
            ["artifact ready_to_drink vs DB ready_to_drink", "ready_to_drink", 930001, true],
            ["artifact ready-to-drink vs DB ready_to_drink", "ready-to-drink", 930001, true],
            ["artifact ready to drink vs DB ready_to_drink", "ready to drink", 930001, true],
            ["artifact liquid vs DB ready_to_drink", "liquid", 930001, true],
            ["artifact ready_to_drink vs DB liquid", "ready_to_drink", 930002, true],
            ["artifact liquid vs DB powder", "liquid", 930003, false],
            ["artifact liquid vs DB capsules", "liquid", 930004, false],
            ["artifact ready_to_drink vs DB powder", "ready_to_drink", 930003, false],
            ["artifact bar vs DB ready_to_drink", "bar", 930001, false],
            ["artifact bar vs DB liquid", "bar", 930002, false],
            ["missing artifact format vs DB ready_to_drink", null, 930001, false],
          ];
          for (const [label, evidenceFormat, variantId, shouldPass] of validatorCases) {
            const plan = structuredClone(rtdPlan);
            const expectedVariant = rtdVariantById.get(variantId);
            assert.ok(expectedVariant, `missing RTD fixture variant ${variantId}`);
            plan.product_variant.id = String(variantId);
            plan.expected_state.product_variant = {
              ...expectedVariant,
              id: String(expectedVariant.id),
              product_id: String(expectedVariant.product_id),
              size_value: String(expectedVariant.size_value),
              pack_count: String(expectedVariant.pack_count),
            };
            plan.retailer_product.values.product_variant_id = String(variantId);
            if (evidenceFormat === null) {
              delete plan.product_variant.evidence.product_format;
            } else {
              plan.product_variant.evidence.product_format = evidenceFormat;
            }
            refreshPlanFingerprint(plan);
            const validated = exec(container, [
              "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
              "-c", `select public.validate_product_import_plan_read_only(${sqlLiteral(JSON.stringify(plan))}::jsonb);`,
            ]);
            if (shouldPass) {
              requireSuccess(validated, `RTD validator alias case: ${label}`);
            } else {
              assert.notEqual(validated.status, 0, `RTD validator accepted conflicting format: ${label}`);
            }
          }
        }
        const approved = await approveArtifactPlan({ artifactPath: artifact.artifactPath, planFingerprint: fingerprint });
        const applied = await applyArtifactPlan({
          artifactPath: artifact.artifactPath, planFingerprint: fingerprint,
          approvalId: approved.approvalId, pilotApply: true,
        });
        assert.equal(applied.successful, 1);
        if (scenario.name === "create-new-existing-product-variant") {
          const createVariantCheck = psqlJson(container, database, `select jsonb_build_object(
            'product_count',(select count(*) from public.products where id=970001),
            'variant_count',(select count(*) from public.product_variants where product_id=970001),
            'created_variant',(select jsonb_build_object('product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where product_id=970001 and variant_key='berry-500g'),
            'mapping_count',(select count(*) from public.retailer_products where external_variant_id='node-create-variant-berry-500g'),
            'offer_count',(select count(*) from public.offers o join public.retailer_products rp on rp.id=o.retailer_product_id where rp.external_variant_id='node-create-variant-berry-500g'),
            'history_count',(select count(*) from public.price_history ph join public.offers o on o.id=ph.offer_id join public.retailer_products rp on rp.id=o.retailer_product_id where rp.external_variant_id='node-create-variant-berry-500g')
          );`);
          assert.equal(createVariantCheck.product_count, 1);
          assert.equal(createVariantCheck.variant_count, 2);
          assert.deepEqual(createVariantCheck.created_variant, {
            product_id: 970001,
            variant_key: "berry-500g",
            display_name: "Berry / 500g",
            flavour_code: "berry",
            flavour_label: "Berry",
            size_value: 500,
            size_unit: "g",
            pack_count: 1,
            product_format: "powder",
            is_active: true,
            is_default: false,
          });
          assert.equal(createVariantCheck.mapping_count, 1);
          assert.equal(createVariantCheck.offer_count, 1);
          assert.equal(createVariantCheck.history_count, 1);
        }
      }

      const exactImage = "https://cdn.shopify.com/s/files/1/1234/native-pack.png?v=42";
      const sourceProductId = "10000000000009";
      const sourceVariantId = "20000000000009";
      const retailer = state.retailer;
      const externalUrl = new URL("/products/native-image-pack?variant=" + sourceVariantId, retailer.website).href;
      const row = {
        retailer_name: retailer.name, retailer_website: retailer.website,
        external_product_id: sourceProductId, external_variant_id: sourceVariantId, external_sku: "NATIVE-IMAGE-TEST",
        product_name: "Native Shopify Creatine 500g", brand: "Native Shopify", category: "Creatine",
        slug: "native-shopify-creatine-500g", external_url: externalUrl, affiliate_url: externalUrl,
        product_format: "powder",
        variant_name: "Default Title", external_options: "{}", price: "24.99", shipping_known: "true", shipping_cost: "2.49",
        in_stock: "true", is_for_sale: "true", image: "", merchant_image_url: exactImage,
        shopify_image_capture_sha256: "a".repeat(64), source_updated_at: new Date().toISOString(),
      };
      const reviewedRow = {
        review_row: 1, action: "create_product_with_default_variant",
        external_product_id: sourceProductId, external_variant_id: sourceVariantId,
        product_id: null, product_variant_id: null, product_name: row.product_name, variant_name: row.variant_name,
        flavour: null, size_value: null, size_unit: null, pack_count: null, product_format: "powder",
        brand: row.brand, category: row.category, external_url: externalUrl, affiliate_url: externalUrl,
      };
      const imageRows = normalizeCanonicalRetailerFeedRows([row], {
        safeCreate: true,
        reviewedCatalogueProfile: { manifest: { kind: "reviewed-catalogue-package-v2", retailer,
          target_environment: "STAGING", target_project_ref: "hxnrsyyqffztlvcrtgbf" }, profile: { row_count: 1, rows: [reviewedRow] } },
        reviewedShopifySource: { sha256: row.shopify_image_capture_sha256, snapshot: {
          store_origin: new URL(retailer.website).origin, products: [{ id: sourceProductId, handle: "native-image-pack",
            variants: [{ id: sourceVariantId, sku: row.external_sku }],
            images: [{ product_id: sourceProductId, variant_ids: [sourceVariantId], src: exactImage }] }],
        } },
      });
      setSupabaseForTests(createStateClient({ retailer, products: [], product_variants: [], retailer_products: [], offers: [], price_history: [] }));
      const imageDryRun = await runImportRows(imageRows, { mode: "feed", dryRun: true, safeCreate: true, rowsAlreadyNormalized: true });
      assert.equal(imageDryRun.report.approvedRows.length, 1, JSON.stringify(imageDryRun.blockedRows));
      assert.equal(imageDryRun.report.approvedRows[0].importPlan.product.values.image, exactImage);
      const imageArtifact = writeDryRunArtifact(imageRows, imageDryRun, { artifactPath: path.join(artifactDirectory, "native-image.json") });
      const imageApply = { artifactPath: imageArtifact.artifactPath, planFingerprint: imageArtifact.artifact.plans[0].plan_fingerprint };
      setSupabaseForTests(postgresRpcClient(container, database));
      const imageApproval = await approveArtifactPlan(imageApply);
      await applyArtifactPlan({ ...imageApply, approvalId: imageApproval.approvalId, pilotApply: true });
      assert.equal(psqlJson(container, database, "select to_jsonb(image) from public.products where slug='native-shopify-creatine-500g'"), exactImage);

      const countedRow = {
        ...row,
        external_product_id: "10000000000010", external_variant_id: "20000000000010", external_sku: "COUNTED-CAPSULE-TEST",
        product_name: "Native Shopify Test 200 Capsules", slug: "native-shopify-test-200-capsules",
        external_url: new URL("/products/test-capsules?variant=20000000000010", retailer.website).href,
        product_format: "capsule", pack_count: "1", image: "https://local.test/capsules.png",
        merchant_image_url: "", shopify_image_capture_sha256: "",
      };
      countedRow.affiliate_url = countedRow.external_url;
      const countedReview = {
        ...reviewedRow, external_product_id: countedRow.external_product_id, external_variant_id: countedRow.external_variant_id,
        product_name: countedRow.product_name, external_url: countedRow.external_url, affiliate_url: countedRow.affiliate_url,
        pack_count: 1, product_format: "capsule", unit_count: 200, unit_type: "capsules",
      };
      const countedRows = normalizeCanonicalRetailerFeedRows([countedRow], {
        safeCreate: true,
        reviewedCatalogueProfile: { manifest: { kind: "reviewed-catalogue-package-v2", retailer,
          target_environment: "STAGING", target_project_ref: "hxnrsyyqffztlvcrtgbf" },
        profile: { row_count: 1, rows: [countedReview] } },
      });
      setSupabaseForTests(createStateClient({ retailer, products: [], product_variants: [], retailer_products: [], offers: [], price_history: [] }));
      const countedDryRun = await runImportRows(countedRows, { mode: "feed", dryRun: true, safeCreate: true, rowsAlreadyNormalized: true });
      assert.equal(countedDryRun.report.approvedRows.length, 1, JSON.stringify(countedDryRun.blockedRows));
      const countedArtifact = writeDryRunArtifact(countedRows, countedDryRun, { artifactPath: path.join(artifactDirectory, "counted-default.json") });
      const countedApply = { artifactPath: countedArtifact.artifactPath, planFingerprint: countedArtifact.artifact.plans[0].plan_fingerprint };
      setSupabaseForTests(postgresRpcClient(container, database));
      const countedApproval = await approveArtifactPlan(countedApply);
      await applyArtifactPlan({ ...countedApply, approvalId: countedApproval.approvalId, pilotApply: true });
      assert.deepEqual(psqlJson(container, database, `select jsonb_build_object(
        'unit_count',p.unit_count,'unit_type',p.unit_type,'variant_key',v.variant_key,'variant_size',v.size_value)
        from public.products p join public.product_variants v on v.product_id=p.id
        where p.slug='native-shopify-test-200-capsules'`), {
        unit_count: 200, unit_type: "capsules", variant_key: "default", variant_size: null,
      });
      await assert.rejects(
        () => applyArtifactPlan({ ...countedApply, approvalId: countedApproval.approvalId, pilotApply: true }),
        /approved import plan already consumed/i,
      );

      const legacyState = psqlJson(container, database, `select jsonb_build_object(
        'retailer',(select jsonb_build_object('id',id,'name',name,'slug',slug,'website',website) from public.retailers where id=4),
        'product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=407),
        'variant',(select jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where id=386),
        'mapping',(select jsonb_build_object('id',id,'retailer_id',retailer_id,'product_id',product_id,'product_variant_id',product_variant_id,'updated_at',updated_at,'external_product_id',external_product_id,'external_variant_id',external_variant_id,'external_sku',external_sku,'external_options',external_options,'external_name',external_name,'external_slug',external_slug,'external_gtin',external_gtin,'external_url',external_url,'match_method',match_method,'match_confidence',match_confidence) from public.retailer_products where id=948),
        'offer',(select jsonb_build_object('id',id,'product_id',product_id,'retailer_id',retailer_id,'product_variant_id',product_variant_id,'retailer_product_id',retailer_product_id,'price',price,'shipping_cost',shipping_cost,'total_price',total_price,'in_stock',in_stock,'url',url,'last_checked_at',last_checked_at) from public.offers where id=762)
      );`);
      const legacyUrl = legacyState.mapping.external_url;
      const legacyRow = {
        retailer_name: "Discount Supplements", retailer_website: "https://www.discount-supplements.co.uk",
        product_name: "CNP Creatine Monohydrate 250g", slug: "cnp-creatine-monohydrate-250g",
        brand: "CNP", category: "Creatine", external_product_id: "6788065329348",
        external_variant_id: "54879874810234", external_sku: "CNP-0508",
        external_options: JSON.stringify({ Size: "250g", Flavour: "Unflavoured" }),
        external_gtin: "", variant_name: "250g / Unflavoured", size: "250 g",
        flavour: "Unflavoured", product_format: "powder", pack_count: "1",
        price: "12.99", shipping_cost: "4.99", in_stock: "true",
        external_url: legacyUrl, affiliate_url: legacyUrl,
        legacy_mapping_upgrade: "true", retailer_product_id: "948",
        expected_retailer_product_updated_at: legacyState.mapping.updated_at,
      };
      const legacyAfter = {
        external_product_id: "6788065329348", external_variant_id: "54879874810234",
        external_sku: "CNP-0508", external_options: { Size: "250g", Flavour: "Unflavoured" },
        external_gtin: null,
      };
      const legacyItem = {
        row: legacyRow, rowNumber: 2, retailer: legacyState.retailer,
        product: legacyState.product, productVariant: legacyState.variant,
        mapping: legacyState.mapping, existingOffer: legacyState.offer,
        offerPlan: { action: "unchanged", createsPriceHistory: false }, mode: "feed",
        legacyMappingUpgrade: {
          operationType: "legacy_mapping_upgrade",
          controls: { mappingId: "948", expectedUpdatedAt: legacyState.mapping.updated_at },
          after: legacyAfter, alreadyCompleted: false, exactUrl: legacyUrl,
          approvedEvidence: {
            product_name: legacyRow.product_name, brand: legacyRow.brand, size: "250 g",
            flavour: legacyRow.flavour, product_format: legacyRow.product_format,
            pack_count: legacyRow.pack_count, ...legacyAfter, external_url: legacyUrl,
          },
        },
      };
      const legacyArtifact = writeNodePlanArtifact(
        artifactDirectory, "legacy-mapping-948", legacyRow, legacyItem
      );
      const legacyFingerprint = legacyArtifact.artifact.plans[0].plan_fingerprint;
      const legacyPlan = legacyArtifact.artifact.plans[0].resolved_plan;
      assert.equal(legacyArtifact.artifact.plans[0].operation_type, "legacy_mapping_upgrade");
      assert.equal(legacyPlan.meta.operation_type, "legacy_mapping_upgrade");
      const helperCases = [
        ["missing operation type", (plan) => { delete plan.meta.operation_type; }, "f"],
        ["null operation type", (plan) => { plan.meta.operation_type = null; }, "f"],
        ["standard import", (plan) => { plan.meta.operation_type = "standard_import"; }, "f"],
        ["valid legacy mapping upgrade", () => {}, "t"],
        ["missing plan kind", (plan) => { delete plan.meta.plan_kind; }, "f"],
        ["null plan kind", (plan) => { plan.meta.plan_kind = null; }, "f"],
        ["disallowed plan kind", (plan) => { plan.meta.plan_kind = "manual"; }, "f"],
      ];
      for (const [label, mutate, expected] of helperCases) {
        const plan = structuredClone(legacyPlan);
        mutate(plan);
        const helperResult = exec(container, [
          "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
          "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(plan))}::jsonb);`,
        ]);
        requireSuccess(helperResult, `legacy helper case: ${label}`);
        assert.equal(helperResult.stdout.trim(), expected, label);
      }
      const tamperedPlans = [
        ["missing operation type", (plan) => { delete plan.meta.operation_type; }],
        ["null operation type", (plan) => { plan.meta.operation_type = null; }],
        ["boolean operation type", (plan) => { plan.meta.operation_type = true; }],
        ["number operation type", (plan) => { plan.meta.operation_type = 1; }],
        ["unknown operation type", (plan) => { plan.meta.operation_type = "unknown_import"; }],
        ["legacy shape marked standard", (plan) => { plan.meta.operation_type = "standard_import"; }],
        ["legacy operation type on manual plan", (plan) => { plan.meta.plan_kind = "manual"; }],
        ["stale mapping timestamp", (plan) => { plan.expected_state.retailer_product.updated_at = "2026-07-12T12:37:51+00:00"; }],
        ["mapping URL", (plan) => { plan.retailer_product.values.external_url += "-changed"; }],
        ["mapping confidence", (plan) => { plan.retailer_product.values.match_confidence = "91"; }],
        ["mapping variant", (plan) => { plan.retailer_product.values.product_variant_id = "999"; }],
        ["offer price", (plan) => { plan.offer.values.price = "13.99"; plan.offer.values.total_price = "18.98"; }],
        ["offer stock", (plan) => { plan.offer.values.in_stock = false; }],
        ["offer action", (plan) => { plan.offer.action = "update"; }],
        ["price history", (plan) => { plan.price_history.action = "create"; }],
      ];
      for (const [label, mutate] of tamperedPlans) {
        const plan = structuredClone(legacyPlan);
        mutate(plan);
        refreshPlanFingerprint(plan);
        const rejected = exec(container, [
          "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
          "-c", `select public.validate_product_import_plan_read_only(${sqlLiteral(JSON.stringify(plan))}::jsonb);`,
        ]);
        assert.notEqual(rejected.status, 0, `legacy RPC accepted hidden change: ${label}`);
      }
      const legacyApproved = await approveArtifactPlan({
        artifactPath: legacyArtifact.artifactPath,
        planFingerprint: legacyFingerprint,
      });
      const legacyApplied = await applyArtifactPlan({
        artifactPath: legacyArtifact.artifactPath,
        planFingerprint: legacyFingerprint,
        approvalId: legacyApproved.approvalId,
        pilotApply: true,
      });
      assert.equal(legacyApplied.successful, 1);
      const legacyCheck = psqlJson(container, database, `select jsonb_build_object(
        'mapping',(select jsonb_build_object('product_id',product_id,'retailer_id',retailer_id,'product_variant_id',product_variant_id,'external_product_id',external_product_id,'external_variant_id',external_variant_id,'external_sku',external_sku,'external_options',external_options,'external_gtin',external_gtin,'external_url',external_url) from public.retailer_products where id=948),
        'offer',(select jsonb_build_object('product_id',product_id,'retailer_id',retailer_id,'retailer_product_id',retailer_product_id,'product_variant_id',product_variant_id,'price',price,'shipping_cost',shipping_cost,'total_price',total_price,'in_stock',in_stock,'url',url,'last_checked_at',last_checked_at) from public.offers where id=762),
        'history_count',(select count(*) from public.price_history where offer_id=762),
        'mapping_count',(select count(*) from public.retailer_products where retailer_id=4 and product_id=407),
        'offer_count',(select count(*) from public.offers where retailer_id=4 and product_id=407)
      );`);
      assert.deepEqual(legacyCheck.mapping, {
        product_id: 407, retailer_id: 4, product_variant_id: 386,
        external_product_id: "6788065329348", external_variant_id: "54879874810234",
        external_sku: "CNP-0508", external_options: { Size: "250g", Flavour: "Unflavoured" },
        external_gtin: null, external_url: legacyUrl,
      });
      assert.deepEqual(legacyCheck.offer, {
        product_id: 407, retailer_id: 4, retailer_product_id: 948, product_variant_id: 386,
        price: 12.99, shipping_cost: 4.99, total_price: 17.98, in_stock: true,
        url: legacyUrl, last_checked_at: legacyState.offer.last_checked_at,
      });
      assert.equal(legacyCheck.history_count, 0);
      assert.equal(legacyCheck.mapping_count, 1);
      assert.equal(legacyCheck.offer_count, 1);

      const optionedState = psqlJson(container, database, `select jsonb_build_object(
        'retailer',(select jsonb_build_object('id',id,'name',name,'slug',slug,'website',website) from public.retailers where id=3),
        'product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=950001),
        'target_variant',(select jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where id=950002),
        'mapping',(select jsonb_build_object('id',id,'retailer_id',retailer_id,'product_id',product_id,'product_variant_id',product_variant_id,'updated_at',updated_at,'external_product_id',external_product_id,'external_variant_id',external_variant_id,'external_sku',external_sku,'external_options',external_options,'external_name',external_name,'external_slug',external_slug,'external_gtin',external_gtin,'external_url',external_url,'match_method',match_confidence) from public.retailer_products where id=950001),
        'offer',(select jsonb_build_object('id',id,'product_id',product_id,'retailer_id',retailer_id,'product_variant_id',product_variant_id,'retailer_product_id',retailer_product_id,'price',price,'shipping_cost',shipping_cost,'total_price',total_price,'in_stock',in_stock,'url',url,'last_checked_at',last_checked_at) from public.offers where id=950001)
      );`);
      optionedState.mapping.match_method = "slug";
      optionedState.mapping.match_confidence = 90;
      const optionedUrl = optionedState.mapping.external_url;
      const optionedRow = {
        retailer_name: "Whey Okay", retailer_website: "https://wheyokay.com",
        product_name: "Time 4 Mass 6000g", slug: "time-4-mass-6000g",
        brand: "Time 4 Nutrition", category: "Mass Gainer",
        product_id: "950001", product_variant_id: "950002",
        external_product_id: "686", external_variant_id: "687",
        external_sku: "T4M-BAN-6000",
        external_options: '{"Size":"6000g","Flavour":"Banana"}',
        external_gtin: "", variant_name: "Banana / 6000g",
        size: "6000g", size_unit: "g", flavour: "Banana",
        product_format: "powder", pack_count: "1", price: "39.99",
        shipping_cost: "4.99", in_stock: "true",
        external_url: optionedUrl, affiliate_url: optionedUrl,
        legacy_mapping_upgrade: "true", legacy_mapping_optioned: "true",
        legacy_duplicate_source_listing: "false",
        legacy_identity_drift: "false",
        retailer_product_id: "950001",
        expected_retailer_product_updated_at: optionedState.mapping.updated_at,
      };
      const optionedAfter = {
        external_product_id: "686", external_variant_id: "687",
        external_sku: "T4M-BAN-6000",
        external_options: { Size: "6000g", Flavour: "Banana" },
        external_gtin: null,
      };
      const optionedItem = {
        row: optionedRow, rowNumber: 2, retailer: optionedState.retailer,
        product: optionedState.product, productVariant: optionedState.target_variant,
        mapping: optionedState.mapping, existingOffer: optionedState.offer,
        offerPlan: { action: "unchanged", createsPriceHistory: false }, mode: "feed",
        legacyMappingUpgrade: {
          operationType: "legacy_mapping_upgrade",
          controls: {
            mappingId: "950001",
            expectedUpdatedAt: optionedState.mapping.updated_at,
            standalone: false,
            optioned: true,
          },
          after: optionedAfter, alreadyCompleted: false, exactUrl: optionedUrl,
          approvedEvidence: {
            product_name: optionedRow.product_name, brand: optionedRow.brand,
            size: optionedRow.size, flavour: optionedRow.flavour,
            product_format: optionedRow.product_format, pack_count: optionedRow.pack_count,
            ...optionedAfter, external_url: optionedUrl,
            legacy_mapping_optioned: true,
          },
        },
      };
      const optionedArtifact = writeNodePlanArtifact(
        artifactDirectory, "legacy-optioned-whey-okay-950001", optionedRow, optionedItem
      );
      const optionedPlan = optionedArtifact.artifact.plans[0].resolved_plan;
      const parentSizeOptionedRow = {
        ...optionedRow,
        external_options: '{"Flavour":"Banana"}',
        legacy_option_tuple_mode: "flavour_only_parent_size",
        legacy_parent_size_value: "6000",
        legacy_parent_size_unit: "g",
        legacy_parent_size_source: "parent_product_title",
        legacy_parent_size_all_variants_same: "true",
      };
      const parentSizeOptionedAfter = {
        ...optionedAfter,
        external_options: { Flavour: "Banana" },
      };
      const parentSizeOptionedItem = {
        ...optionedItem,
        row: parentSizeOptionedRow,
        legacyMappingUpgrade: {
          ...optionedItem.legacyMappingUpgrade,
          controls: {
            ...optionedItem.legacyMappingUpgrade.controls,
            optionTupleMode: "flavour_only_parent_size",
            parentSizeValue: "6000",
            parentSizeUnit: "g",
            parentSizeSource: "parent_product_title",
            parentSizeAllVariantsSame: true,
          },
          after: parentSizeOptionedAfter,
          approvedEvidence: {
            ...optionedItem.legacyMappingUpgrade.approvedEvidence,
            ...parentSizeOptionedAfter,
            legacy_option_tuple_mode: "flavour_only_parent_size",
            legacy_parent_size_value: "6000",
            legacy_parent_size_unit: "g",
            legacy_parent_size_source: "parent_product_title",
            legacy_parent_size_all_variants_same: true,
          },
        },
      };
      const parentSizeOptionedArtifact = writeNodePlanArtifact(
        artifactDirectory, "legacy-optioned-parent-size-whey-okay-950001", parentSizeOptionedRow, parentSizeOptionedItem
      );
      const parentSizeOptionedFingerprint = parentSizeOptionedArtifact.artifact.plans[0].plan_fingerprint;
      const parentSizeOptionedPlan = parentSizeOptionedArtifact.artifact.plans[0].resolved_plan;
      assert.equal(optionedPlan.meta.operation_type, "legacy_mapping_upgrade");
      assert.equal(optionedPlan.product_variant.id, "950002");
      assert.equal(optionedPlan.expected_state.retailer_product.product_variant_id, "950001");
      assert.equal(optionedPlan.retailer_product.values.product_variant_id, "950002");
      assert.equal(optionedPlan.offer.action, "identity_update");
      assert.equal(optionedPlan.expected_state.offer.product_variant_id, "950001");
      assert.equal(optionedPlan.offer.values.product_variant_id, "950002");
      assert.equal(optionedPlan.price_history.action, "noop");
      const optionedHelper = exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
        "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(optionedPlan))}::jsonb);`,
      ]);
      requireSuccess(optionedHelper, "optioned legacy helper accepts exact default to non-default plan");
      assert.equal(optionedHelper.stdout.trim(), "t");
      const optionedTamperedPlans = [
        ["same product and variant IDs", (plan) => { plan.retailer_product.values.external_variant_id = "686"; }],
        ["missing size", (plan) => { delete plan.retailer_product.values.external_options.Size; delete plan.product_variant.evidence.external_options.Size; }],
        ["flavour mismatch", (plan) => { plan.product_variant.evidence.flavour = "chocolate"; }],
        ["size mismatch", (plan) => { plan.product_variant.evidence.size_value = "5000"; }],
        ["format mismatch", (plan) => { plan.product_variant.evidence.product_format = "capsules"; }],
        ["wrong target product", (plan) => { plan.product_variant.id = "950003"; plan.retailer_product.values.product_variant_id = "950003"; }],
        ["offer update", (plan) => { plan.offer.action = "update"; }],
        ["offer price drift", (plan) => { plan.offer.values.price = "40.99"; }],
        ["history create", (plan) => { plan.price_history.action = "create"; }],
      ];
      for (const [label, mutate] of optionedTamperedPlans) {
        const plan = structuredClone(optionedPlan);
        mutate(plan);
        refreshPlanFingerprint(plan);
        const rejected = exec(container, [
          "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
          "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(plan))}::jsonb);`,
        ]);
        requireSuccess(rejected, `optioned helper rejection: ${label}`);
        assert.equal(rejected.stdout.trim(), "f", `optioned helper accepted ${label}`);
      }
      assert.equal(parentSizeOptionedPlan.meta.operation_type, "legacy_mapping_upgrade");
      assert.equal(parentSizeOptionedPlan.product_variant.id, "950002");
      assert.equal(parentSizeOptionedPlan.expected_state.retailer_product.product_variant_id, "950001");
      assert.equal(parentSizeOptionedPlan.retailer_product.values.product_variant_id, "950002");
      assert.deepEqual(parentSizeOptionedPlan.retailer_product.values.external_options, { Flavour: "Banana" });
      assert.deepEqual(parentSizeOptionedPlan.product_variant.evidence.external_options, { Flavour: "Banana" });
      assert.equal(parentSizeOptionedPlan.product_variant.evidence.legacy_option_tuple_mode, "flavour_only_parent_size");
      assert.equal(parentSizeOptionedPlan.product_variant.evidence.legacy_parent_size_value, "6000");
      assert.equal(parentSizeOptionedPlan.product_variant.evidence.legacy_parent_size_unit, "g");
      assert.equal(parentSizeOptionedPlan.product_variant.evidence.legacy_parent_size_source, "parent_product_title");
      assert.equal(parentSizeOptionedPlan.product_variant.evidence.legacy_parent_size_all_variants_same, true);
      assert.equal(parentSizeOptionedPlan.offer.action, "identity_update");
      assert.equal(parentSizeOptionedPlan.expected_state.offer.product_variant_id, "950001");
      assert.equal(parentSizeOptionedPlan.offer.values.product_variant_id, "950002");
      assert.equal(parentSizeOptionedPlan.price_history.action, "noop");
      const parentSizeOptionedHelper = exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
        "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(parentSizeOptionedPlan))}::jsonb);`,
      ]);
      requireSuccess(parentSizeOptionedHelper, "optioned parent-size helper accepts flavour-only source option plan");
      assert.equal(parentSizeOptionedHelper.stdout.trim(), "t");
      const parentSizeTamperedPlans = [
        ["parent size mismatch", (plan) => { plan.product_variant.evidence.legacy_parent_size_value = "5000"; }],
        ["missing parent proof source", (plan) => { delete plan.product_variant.evidence.legacy_parent_size_source; }],
        ["mixed parent sizes", (plan) => { plan.product_variant.evidence.legacy_parent_size_all_variants_same = false; }],
        ["hidden source Size option", (plan) => { plan.retailer_product.values.external_options.Size = "6000g"; plan.product_variant.evidence.external_options.Size = "6000g"; }],
        ["missing flavour option", (plan) => { delete plan.retailer_product.values.external_options.Flavour; delete plan.product_variant.evidence.external_options.Flavour; }],
        ["flavour mismatch", (plan) => { plan.product_variant.evidence.flavour = "chocolate"; }],
        ["size mismatch", (plan) => { plan.product_variant.evidence.size_value = "5000"; }],
        ["identity update writes historical null total", (plan) => { plan.offer.values.total_price = "44.98"; }],
        ["identity update price drift", (plan) => { plan.offer.values.price = "40.99"; }],
        ["identity update shipping drift", (plan) => { plan.offer.values.shipping_cost = "5.99"; }],
        ["identity update stock drift", (plan) => { plan.offer.values.in_stock = false; }],
        ["identity update URL drift", (plan) => { plan.offer.values.url = "https://wheyokay.com/changed"; }],
        ["identity update creates history", (plan) => { plan.price_history.action = "create"; }],
      ];
      for (const [label, mutate] of parentSizeTamperedPlans) {
        const plan = structuredClone(parentSizeOptionedPlan);
        mutate(plan);
        refreshPlanFingerprint(plan);
        const rejected = exec(container, [
          "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
          "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(plan))}::jsonb);`,
        ]);
        requireSuccess(rejected, `optioned parent-size helper rejection: ${label}`);
        assert.equal(rejected.stdout.trim(), "f", `optioned parent-size helper accepted ${label}`);
      }
      const optionedApproved = await approveArtifactPlan({
        artifactPath: parentSizeOptionedArtifact.artifactPath,
        planFingerprint: parentSizeOptionedFingerprint,
      });
      const optionedApplied = await applyArtifactPlan({
        artifactPath: parentSizeOptionedArtifact.artifactPath,
        planFingerprint: parentSizeOptionedFingerprint,
        approvalId: optionedApproved.approvalId,
        pilotApply: true,
      });
      assert.equal(optionedApplied.successful, 1);
      await assert.rejects(
        () => applyArtifactPlan({
          artifactPath: parentSizeOptionedArtifact.artifactPath,
          planFingerprint: parentSizeOptionedFingerprint,
          approvalId: optionedApproved.approvalId,
          pilotApply: true,
        }),
        /approved import plan already consumed/i
      );
      const optionedCheck = psqlJson(container, database, `select jsonb_build_object(
        'mapping',(select jsonb_build_object('product_id',product_id,'retailer_id',retailer_id,'product_variant_id',product_variant_id,'external_product_id',external_product_id,'external_variant_id',external_variant_id,'external_sku',external_sku,'external_options',external_options,'external_gtin',external_gtin,'external_url',external_url) from public.retailer_products where id=950001),
        'offer',(select jsonb_build_object('product_id',product_id,'retailer_id',retailer_id,'retailer_product_id',retailer_product_id,'product_variant_id',product_variant_id,'price',price,'shipping_cost',shipping_cost,'total_price',total_price,'in_stock',in_stock,'url',url,'last_checked_at',last_checked_at) from public.offers where id=950001),
        'history_count',(select count(*) from public.price_history where offer_id=950001),
        'mapping_count',(select count(*) from public.retailer_products where retailer_id=3 and product_id=950001),
        'offer_count',(select count(*) from public.offers where retailer_id=3 and product_id=950001)
      );`);
      assert.deepEqual(optionedCheck.mapping, {
        product_id: 950001, retailer_id: 3, product_variant_id: 950002,
        external_product_id: "686", external_variant_id: "687",
        external_sku: "T4M-BAN-6000",
        external_options: { Flavour: "Banana" },
        external_gtin: null, external_url: optionedUrl,
      });
      assert.deepEqual(optionedCheck.offer, {
        product_id: 950001, retailer_id: 3, retailer_product_id: 950001,
        product_variant_id: 950002, price: 39.99, shipping_cost: 4.99,
        total_price: null, in_stock: true, url: optionedUrl,
        last_checked_at: optionedState.offer.last_checked_at,
      });
      assert.equal(optionedCheck.history_count, 0);
      assert.equal(optionedCheck.mapping_count, 1);
      assert.equal(optionedCheck.offer_count, 1);

      const standaloneState = psqlJson(container, database, `select jsonb_build_object(
        'retailer',(select jsonb_build_object('id',id,'name',name,'slug',slug,'website',website) from public.retailers where id=3),
        'product',(select jsonb_build_object('id',id,'name',name,'slug',slug,'brand',brand,'category',category,'is_active',is_active,'merged_into_product_id',merged_into_product_id,'product_format',product_format) from public.products where id=940001),
        'variant',(select jsonb_build_object('id',id,'product_id',product_id,'variant_key',variant_key,'display_name',display_name,'flavour_code',flavour_code,'flavour_label',flavour_label,'size_value',size_value,'size_unit',size_unit,'pack_count',pack_count,'product_format',product_format,'is_active',is_active,'is_default',is_default) from public.product_variants where id=940001),
        'mapping',(select jsonb_build_object('id',id,'retailer_id',retailer_id,'product_id',product_id,'product_variant_id',product_variant_id,'updated_at',updated_at,'external_product_id',external_product_id,'external_variant_id',external_variant_id,'external_sku',external_sku,'external_options',external_options,'external_name',external_name,'external_slug',external_slug,'external_gtin',external_gtin,'external_url',external_url,'match_method',match_confidence) from public.retailer_products where id=940001),
        'offer',(select jsonb_build_object('id',id,'product_id',product_id,'retailer_id',retailer_id,'product_variant_id',product_variant_id,'retailer_product_id',retailer_product_id,'price',price,'shipping_cost',shipping_cost,'total_price',total_price,'in_stock',in_stock,'url',url,'last_checked_at',last_checked_at) from public.offers where id=940001)
      );`);
      standaloneState.mapping.match_method = "slug";
      standaloneState.mapping.match_confidence = 90;
      const standaloneUrl = standaloneState.mapping.external_url;
      const standaloneRow = {
        retailer_name: "Whey Okay", retailer_website: "https://wheyokay.com",
        product_name: "BioTech USA Magnesium Chelate 60 Caps",
        slug: "biotech-usa-magnesium-chelate-60-caps",
        brand: "BioTech USA", category: "Vitamins & Minerals",
        external_product_id: "668", external_variant_id: "668",
        external_sku: "BIO-MAG-60", external_options: null,
        external_gtin: "", variant_name: "", size: "", flavour: "",
        product_format: "capsule", pack_count: "", price: "9.99",
        shipping_cost: "3.99", in_stock: "true",
        external_url: standaloneUrl, affiliate_url: standaloneUrl,
        legacy_mapping_upgrade: "true", legacy_mapping_standalone: "true",
        legacy_standalone_sellable_count: "1",
        legacy_standalone_has_options: "false",
        legacy_duplicate_source_listing: "false",
        legacy_identity_drift: "false",
        retailer_product_id: "940001",
        expected_retailer_product_updated_at: standaloneState.mapping.updated_at,
      };
      const standaloneAfter = {
        external_product_id: "668", external_variant_id: "668",
        external_sku: "BIO-MAG-60", external_options: null,
        external_gtin: null,
      };
      const standaloneItem = {
        row: standaloneRow, rowNumber: 2, retailer: standaloneState.retailer,
        product: standaloneState.product, productVariant: standaloneState.variant,
        mapping: standaloneState.mapping, existingOffer: standaloneState.offer,
        offerPlan: { action: "unchanged", createsPriceHistory: false }, mode: "feed",
        legacyMappingUpgrade: {
          operationType: "legacy_mapping_upgrade",
          controls: {
            mappingId: "940001",
            expectedUpdatedAt: standaloneState.mapping.updated_at,
            standalone: true,
          },
          after: standaloneAfter, alreadyCompleted: false, exactUrl: standaloneUrl,
          approvedEvidence: {
            product_name: standaloneRow.product_name, brand: standaloneRow.brand,
            size: "", flavour: "", product_format: standaloneRow.product_format,
            pack_count: "", ...standaloneAfter, external_url: standaloneUrl,
            legacy_mapping_standalone: true, legacy_standalone_sellable_count: "1",
          },
        },
      };
      const standaloneArtifact = writeNodePlanArtifact(
        artifactDirectory, "legacy-standalone-whey-okay-940001", standaloneRow, standaloneItem
      );
      const standaloneFingerprint = standaloneArtifact.artifact.plans[0].plan_fingerprint;
      const standalonePlan = standaloneArtifact.artifact.plans[0].resolved_plan;
      assert.equal(standalonePlan.meta.operation_type, "legacy_mapping_upgrade");
      assert.equal(standalonePlan.retailer_product.values.external_options, null);
      assert.equal(standalonePlan.offer.action, "noop");
      assert.equal(standalonePlan.offer.values.total_price, null);
      assert.equal(standalonePlan.price_history.action, "noop");
      assert.equal(standalonePlan.product_variant.evidence.external_options, null);
      assert.equal(standalonePlan.product_variant.evidence.flavour, null);
      assert.equal(standalonePlan.product_variant.evidence.size_value, null);
      const standaloneHelper = exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
        "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(standalonePlan))}::jsonb);`,
      ]);
      requireSuccess(standaloneHelper, "standalone legacy helper accepts exact standalone plan");
      assert.equal(standaloneHelper.stdout.trim(), "t");
      const standaloneTamperedPlans = [
        ["two source variants / product and variant IDs differ", (plan) => {
          plan.retailer_product.values.external_variant_id = "669";
        }],
        ["flavour evidence", (plan) => {
          plan.product_variant.evidence.flavour = "vanilla";
        }],
        ["size evidence", (plan) => {
          plan.product_variant.evidence.size_value = "60";
          plan.product_variant.evidence.size_unit = "capsule";
        }],
        ["source options", (plan) => {
          plan.retailer_product.values.external_options = { Flavour: "Default" };
          plan.product_variant.evidence.external_options = { Flavour: "Default" };
        }],
        ["plan writes historical null total_price", (plan) => {
          plan.offer.values.total_price = "13.98";
        }],
        ["offer price", (plan) => {
          plan.offer.values.price = "10.99";
        }],
        ["offer stock", (plan) => {
          plan.offer.values.in_stock = false;
        }],
        ["offer url", (plan) => {
          plan.offer.values.url = `${plan.offer.values.url}?changed=true`;
        }],
        ["price history", (plan) => {
          plan.price_history.action = "create";
        }],
      ];
      for (const [label, mutate] of standaloneTamperedPlans) {
        const plan = structuredClone(standalonePlan);
        mutate(plan);
        refreshPlanFingerprint(plan);
        const rejected = exec(container, [
          "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
          "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(plan))}::jsonb);`,
        ]);
        requireSuccess(rejected, `standalone helper rejection: ${label}`);
        assert.equal(rejected.stdout.trim(), "f", `standalone helper accepted ${label}`);
      }
      requireSuccess(exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
        "insert into public.product_variants(id,product_id,variant_key,display_name,is_active,is_default) values(940002,940001,'capsule-non-default','Capsule Non Default',true,false);",
      ]), "create non-default canonical variant blocker");
      const nonDefaultRejected = exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
        "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(standalonePlan))}::jsonb);`,
      ]);
      requireSuccess(nonDefaultRejected, "standalone helper rejects active non-default canonical variant");
      assert.equal(nonDefaultRejected.stdout.trim(), "f");
      requireSuccess(exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
        "delete from public.product_variants where id=940002;",
      ]), "remove non-default canonical variant blocker");
      const duplicateOfferConstraint = exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
        "insert into public.offers(id,product_id,retailer_id,retailer_product_id,product_variant_id,price,shipping_cost,total_price,in_stock,url,last_checked_at) values(940002,940001,3,940001,940001,9.99,3.99,13.98,true,'https://wheyokay.com/duplicate-offer','2026-07-15T10:00:02.000+00:00');",
      ]);
      assert.notEqual(duplicateOfferConstraint.status, 0, "schema accepted duplicate offer for one retailer_product_id");
      assert.match(output(duplicateOfferConstraint), /offers_retailer_product_unique/);

      requireSuccess(exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
        "insert into public.retailer_products(id,retailer_id,product_id,product_variant_id,external_name,external_slug,external_gtin,external_url,external_product_id,external_variant_id,external_sku,external_options,match_method,match_confidence,updated_at) values(940002,3,940001,940001,'BioTech USA Magnesium Chelate 60 Caps','biotech-usa-magnesium-chelate-60-caps',null,'https://wheyokay.com/biotech-usa-magnesium-chelate-60-caps-duplicate-940002-p.asp',null,null,null,null,'slug',90,'2026-07-15T10:00:03.000+00:00');",
      ]), "create duplicate standalone retailer/product mapping blocker");
      const duplicateMappingRejected = exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database,
        "-tAc", `select public.atomic_import_is_legacy_mapping_upgrade(${sqlLiteral(JSON.stringify(standalonePlan))}::jsonb);`,
      ]);
      requireSuccess(duplicateMappingRejected, "standalone helper rejects duplicate retailer/product mapping");
      assert.equal(duplicateMappingRejected.stdout.trim(), "f");
      requireSuccess(exec(container, [
        "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-c",
        "delete from public.retailer_products where id=940002;",
      ]), "remove duplicate standalone retailer/product mapping blocker");

      const standaloneApproved = await approveArtifactPlan({
        artifactPath: standaloneArtifact.artifactPath,
        planFingerprint: standaloneFingerprint,
      });
      const standaloneApplied = await applyArtifactPlan({
        artifactPath: standaloneArtifact.artifactPath,
        planFingerprint: standaloneFingerprint,
        approvalId: standaloneApproved.approvalId,
        pilotApply: true,
      });
      assert.equal(standaloneApplied.successful, 1);
      const standaloneCheck = psqlJson(container, database, `select jsonb_build_object(
        'mapping',(select jsonb_build_object('product_id',product_id,'retailer_id',retailer_id,'product_variant_id',product_variant_id,'external_product_id',external_product_id,'external_variant_id',external_variant_id,'external_sku',external_sku,'external_options',external_options,'external_gtin',external_gtin,'external_url',external_url) from public.retailer_products where id=940001),
        'offer',(select jsonb_build_object('product_id',product_id,'retailer_id',retailer_id,'retailer_product_id',retailer_product_id,'product_variant_id',product_variant_id,'price',price,'shipping_cost',shipping_cost,'total_price',total_price,'in_stock',in_stock,'url',url,'last_checked_at',last_checked_at) from public.offers where id=940001),
        'history_count',(select count(*) from public.price_history where offer_id=940001),
        'mapping_count',(select count(*) from public.retailer_products where retailer_id=3 and product_id=940001),
        'offer_count',(select count(*) from public.offers where retailer_id=3 and product_id=940001)
      );`);
      assert.deepEqual(standaloneCheck.mapping, {
        product_id: 940001, retailer_id: 3, product_variant_id: 940001,
        external_product_id: "668", external_variant_id: "668",
        external_sku: "BIO-MAG-60", external_options: null,
        external_gtin: null, external_url: standaloneUrl,
      });
      assert.deepEqual(standaloneCheck.offer, {
        product_id: 940001, retailer_id: 3, retailer_product_id: 940001,
        product_variant_id: 940001, price: 9.99, shipping_cost: 3.99,
        total_price: null, in_stock: true, url: standaloneUrl,
        last_checked_at: standaloneState.offer.last_checked_at,
      });
      assert.equal(standaloneCheck.history_count, 0);
      assert.equal(standaloneCheck.mapping_count, 1);
      assert.equal(standaloneCheck.offer_count, 1);
    } finally {
      fs.rmSync(artifactDirectory, { recursive: true, force: true });
    }
    const nodeCounts = exec(container, [
      "psql", "-X", "--no-psqlrc", "-U", "postgres", "-d", database, "-tAc",
      "select (select count(*) from retailer_products rp join offers o on o.retailer_product_id=rp.id where rp.external_variant_id in ('node-discount-1kg','node-micro-0-1mcg','node-manual-existing') and exists(select 1 from price_history ph where ph.offer_id=o.id)) || ':' || (select total_price::text from offers o join retailer_products rp on rp.id=o.retailer_product_id where rp.external_variant_id='manual-default')",
    ]);
    requireSuccess(nodeCounts, "verify Node artifact PostgreSQL writes");
    assert.equal(nodeCounts.stdout.trim(), "3:13");

    const approval = exec(container, [
      "psql", "-X", "--no-psqlrc", "-U", "postgres", "-d", database, "-tAc",
      "select (public.approve_product_import_plan(public.atomic_test_existing_plan('atomic-concurrent','atomic-concurrent',2010,2010),repeat('c',64),'atomic-concurrent-run','concurrency-test')->>'approval_id')",
    ]);
    requireSuccess(approval, "approve concurrent import plan");
    const approvalId = approval.stdout.trim();
    assert.match(approvalId, /^[0-9a-f-]{36}$/i);
    const sql = `select public.atomic_test_consume('${approvalId}'::uuid);`;
    const concurrent = exec(container, ["sh", "-c", `set +e
      psql -X --no-psqlrc -v ON_ERROR_STOP=1 -U postgres -d ${database} -c \"${sql}\" >/tmp/atomic-a.log 2>&1 & a=$!
      psql -X --no-psqlrc -v ON_ERROR_STOP=1 -U postgres -d ${database} -c \"${sql}\" >/tmp/atomic-b.log 2>&1 & b=$!
      wait $a; sa=$?
      wait $b; sb=$?
      cat /tmp/atomic-a.log /tmp/atomic-b.log
      if [ "$sa" -eq 0 ] && [ "$sb" -ne 0 ]; then exit 0; fi
      if [ "$sb" -eq 0 ] && [ "$sa" -ne 0 ]; then exit 0; fi
      exit 1`], 30_000);
    requireSuccess(concurrent, "run concurrent external-variant conflict");
    assert.match(output(concurrent), /approved import plan already consumed/i);
    const counts = exec(container, [
      "psql", "-X", "--no-psqlrc", "-U", "postgres", "-d", database, "-tAc",
      "select (select count(*) from products where id=2010) || ':' || (select count(*) from retailer_products where external_variant_id='atomic-concurrent') || ':' || (select count(*) from offers o join retailer_products rp on rp.id=o.retailer_product_id where rp.external_variant_id='atomic-concurrent') || ':' || (select count(*) from price_history ph join offers o on o.id=ph.offer_id join retailer_products rp on rp.id=o.retailer_product_id where rp.external_variant_id='atomic-concurrent')",
    ]);
    requireSuccess(counts, "check concurrent identity");
    assert.equal(counts.stdout.trim(), "1:1:1:1", "concurrent import was not serialized");
    reviewPublicationProposedStateScenarios(container);
    reviewedCatalogueUrlScenarios(container, database);
    reviewedNewProductIdentityScenarios(container, database);
  } catch (error) {
    primaryError = primaryError || error;
  } finally {
    try {
      requireSuccess(exec(container, ["dropdb", "-U", "postgres", "--force", "--if-exists", database]), "drop disposable database");
    } catch (error) {
      cleanupErrors.push(error);
    }
    try {
      requireSuccess(run("docker", ["rm", "--force", container], 30_000), "remove disposable container");
    } catch (error) {
      cleanupErrors.push(error);
    }
  }

  if (primaryError && cleanupErrors.length) throw new AggregateError([primaryError, ...cleanupErrors], "integration and cleanup failed", { cause: primaryError });
  if (primaryError) throw primaryError;
  if (cleanupErrors.length) throw new AggregateError(cleanupErrors, "integration cleanup failed");
});
