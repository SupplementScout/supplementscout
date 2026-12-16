const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnPostgresTestDocker } = require("./test-helpers/postgres-test-docker");
const test = require("node:test");
const { canonicalJson } = require("./lib/canonical-json");

const ROOT = path.resolve(__dirname, "..");
const IMAGE = "postgres:17-alpine";
const FORWARD = path.join(ROOT, "supabase/migrations/20261027130000_add_gladiator_nutrition_offer_sync_registration.sql");
const ROLLBACK = path.join(ROOT, "supabase/rollbacks/20261027130000_add_gladiator_nutrition_offer_sync_registration_rollback.sql");
const FUNCTION_SHA = "7b900b07e2948729b47ce0eeb4583de7362ee5d38e70d9a74d6458dc7136dfa8";
const STAGING_MANIFEST = require("../config/retailers/gladiator-nutrition-staging-approved-offer-manifest.json");
const PRODUCTION_MANIFEST = require("../config/retailers/gladiator-nutrition-approved-offer-manifest.json");
const TARGETS = Object.freeze({
  STAGING: Object.freeze({ retailerId: 12, projectRef: "hxnrsyyqffztlvcrtgbf", databaseIdentity: "supplementscout-staging:hxnrsyyqffztlvcrtgbf", manifestSha: "fbee4533e7ea70948a1b229154222200e5275cba6388aea98c0d1d88cf285343", login: "supplementscout_staging_validator_login", role: "retailer_catalogue_staging_validator" }),
  PRODUCTION: Object.freeze({ retailerId: 15, projectRef: "aftboxmrdgyhizicfsfu", databaseIdentity: "supplementscout-production:aftboxmrdgyhizicfsfu", manifestSha: "f07122185a4d601e9e4172378d2fcf6636e5ab1833c33c749f69bccd3fcd8078", login: "supplementscout_production_validator_login", role: "retailer_catalogue_production_validator" }),
});

function run(command, args, options = {}) { return spawnPostgresTestDocker(command, args, { cwd: ROOT, encoding: "utf8", timeout: options.timeout || 180000, input: options.input }); }
function output(result) { return `${result.stdout || ""}\n${result.stderr || ""}`; }
function ok(result, label) { assert.equal(result.error, undefined, `${label}: ${result.error?.message}`); assert.equal(result.status, 0, `${label}: ${output(result)}`); return result; }
function fails(result, label, pattern) { assert.equal(result.error, undefined, `${label}: ${result.error?.message}`); assert.notEqual(result.status, 0, `${label} unexpectedly passed`); assert.match(output(result), pattern); }
function dockerAvailable() { return run("docker", ["version", "--format", "{{.Server.Version}}"], { timeout: 10000 }).status === 0; }
function exec(container, args, options = {}) { return run("docker", ["exec", ...(options.stdin ? ["-i"] : []), container, ...args], options); }
function psql(container, database, sql, user = "postgres") { return exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", user, "-d", database, "-tA", "-c", sql]); }
function psqlText(container, database, sql) { return exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-f", "-"], { stdin: true, input: sql }); }
function psqlTextAs(container, database, sql, user) { return exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", user, "-d", database, "-tA", "-f", "-"], { stdin: true, input: sql }); }
function psqlFile(container, database, file) { return exec(container, ["psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", database, "-f", `/workspace/${path.relative(ROOT, file).replaceAll("\\", "/")}`]); }
function quote(value) { return `'${String(value).replaceAll("'", "''")}'`; }
function sha(value) { return crypto.createHash("sha256").update(typeof value === "string" ? value : canonicalJson(value)).digest("hex"); }
function resultJson(result) { return JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1)); }
function normalizedRows(manifest) { return manifest.rows.map((row) => ({ mapping_id: String(row.mapping_id), offer_id: String(row.offer_id), external_product_id: String(row.external_product_id), external_variant_id: String(row.external_variant_id), canonical_product_id: String(row.canonical_product_id), canonical_variant_id: String(row.canonical_variant_id) })); }
function waitForPostgres(container) {
  let consecutive = 0;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const result = exec(container, ["pg_isready", "-U", "postgres"], { timeout: 5000 });
    consecutive = result.status === 0 ? consecutive + 1 : 0;
    if (consecutive === 3) return;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
  }
  assert.fail("PostgreSQL did not start");
}

function fixtureSql(includeHollandBarrett = false, additionalManifests = []) {
  const manifests = [[12, STAGING_MANIFEST], [15, PRODUCTION_MANIFEST], ...additionalManifests];
  if (includeHollandBarrett) manifests.push([16, require("../config/retailers/holland-barrett-existing-offer-manifest.json")]);
  const products = new Map();
  const variants = new Map();
  const mappings = [];
  const offers = [];
  for (const [retailerId, manifest] of manifests) for (const row of manifest.rows) {
    products.set(String(row.canonical_product_id), row.canonical_product_id);
    variants.set(String(row.canonical_variant_id), { id: row.canonical_variant_id, productId: row.canonical_product_id });
    mappings.push(`(${row.mapping_id},${retailerId},${row.canonical_product_id},${row.canonical_variant_id},${quote(row.external_product_id)},${quote(row.external_variant_id)})`);
    offers.push(`(${row.offer_id},${retailerId},${row.canonical_product_id},${row.canonical_variant_id},${row.mapping_id})`);
  }
  return `
create extension if not exists pgcrypto;
do $roles$ begin
  if to_regrole('anon') is null then create role anon nologin; end if;
  if to_regrole('authenticated') is null then create role authenticated nologin; end if;
  if to_regrole('service_role') is null then create role service_role nologin; end if;
  if to_regrole('retailer_catalogue_staging_validator') is null then create role retailer_catalogue_staging_validator nologin noinherit; end if;
  if to_regrole('retailer_catalogue_production_validator') is null then create role retailer_catalogue_production_validator nologin noinherit; end if;
  if to_regrole('retailer_catalogue_staging_approver') is null then create role retailer_catalogue_staging_approver nologin noinherit; end if;
  if to_regrole('retailer_catalogue_production_approver') is null then create role retailer_catalogue_production_approver nologin noinherit; end if;
  if to_regrole('retailer_catalogue_staging_executor') is null then create role retailer_catalogue_staging_executor nologin noinherit; end if;
  if to_regrole('retailer_catalogue_production_executor') is null then create role retailer_catalogue_production_executor nologin noinherit; end if;
  if to_regrole('supplementscout_staging_validator_login') is null then create role supplementscout_staging_validator_login login noinherit; end if;
  if to_regrole('supplementscout_production_validator_login') is null then create role supplementscout_production_validator_login login noinherit; end if;
end $roles$;
grant retailer_catalogue_staging_validator to supplementscout_staging_validator_login;
grant retailer_catalogue_production_validator to supplementscout_production_validator_login;
create table public.retailers(id bigint primary key,name text,slug text,website text);
create table public.products(id bigint primary key,is_active boolean not null,merged_into_product_id bigint,merged_at timestamptz);
create table public.product_variants(id bigint primary key,product_id bigint not null,is_active boolean not null);
create table public.retailer_products(id bigint primary key,retailer_id bigint not null,product_id bigint not null,product_variant_id bigint not null,external_product_id text,external_variant_id text);
create table public.offers(id bigint primary key,retailer_id bigint not null,product_id bigint not null,product_variant_id bigint not null,retailer_product_id bigint not null,price numeric default 10,shipping_cost numeric default 3.49,total_price numeric default 13.49,in_stock boolean default true,url text default 'https://prf.hn/frozen');
create table public.retailer_catalogue_parent_plans(id uuid primary key,parent_plan_fingerprint text,retailer_id bigint,target_environment text,source_snapshot_fingerprint text,canonical_snapshot_fingerprint text,adapter_fingerprint text,policy_fingerprint text,code_commit text,expected_state_fingerprint text,status text,expected_deltas jsonb,plan_json jsonb,child_manifest jsonb,rollback_manifest jsonb,source_captured_at timestamptz,canonical_snapshot_at timestamptz,created_by text,audit_log jsonb);
create table public.retailer_catalogue_child_plans(id uuid primary key,parent_plan_id uuid,retailer_id bigint,target_environment text,child_plan_fingerprint text,parent_plan_fingerprint text,source_snapshot_fingerprint text,canonical_snapshot_fingerprint text,adapter_fingerprint text,policy_fingerprint text,code_commit text,expected_state_fingerprint text,batch_index integer,batch_count integer,dependency_group text,rollback_group text,record_ids jsonb,status text,expected_deltas jsonb,plan_json jsonb,rollback_manifest jsonb,audit_log jsonb);
insert into public.retailers values(12,'Gladiator Nutrition','gladiator-nutrition','https://gladiatornutrition.co.uk'),(15,'Gladiator Nutrition','gladiator-nutrition','https://gladiatornutrition.co.uk');
insert into public.products values ${[...products.values()].map((id) => `(${id},true,null,null)`).join(",")};
insert into public.product_variants values ${[...variants.values()].map((row) => `(${row.id},${row.productId},true)`).join(",")};
insert into public.retailer_products values ${mappings.join(",")};
insert into public.offers(id,retailer_id,product_id,product_variant_id,retailer_product_id) values ${offers.join(",")};
create function public.atomic_import_has_exact_keys(p_value jsonb,p_keys text[]) returns boolean language sql immutable as $$select jsonb_typeof(p_value)='object' and (select array_agg(key order by key) from jsonb_object_keys(p_value) key)=(select array_agg(key order by key) from unnest(p_keys) key)$$;
create function public.atomic_import_canonical_json(p_value jsonb) returns text language plpgsql immutable strict set search_path=pg_catalog as $canonical$ declare v_result text; begin case jsonb_typeof(p_value) when 'object' then select '{'||coalesce(string_agg(to_jsonb(entry.key)::text||':'||public.atomic_import_canonical_json(entry.value),',' order by entry.key),'')||'}' into v_result from jsonb_each(p_value) entry; when 'array' then select '['||coalesce(string_agg(public.atomic_import_canonical_json(entry.value),',' order by entry.ordinality),'')||']' into v_result from jsonb_array_elements(p_value) with ordinality entry(value,ordinality); else v_result:=p_value::text; end case; return v_result; end $canonical$;
create function public.retailer_catalogue_sha256_json(p_value jsonb) returns text language sql immutable strict set search_path=pg_catalog,public as $$select encode(digest(convert_to(public.atomic_import_canonical_json(p_value),'UTF8'),'sha256'),'hex')$$;
create function public.retailer_catalogue_raise(p_code text,p_summary text) returns void language plpgsql as $$begin raise exception '%',jsonb_build_object('code',p_code,'summary',p_summary)::text using errcode='P0001'; end$$;
create function public.retailer_catalogue_staging_runtime_guard(p_environment text,p_ref text,p_identity text) returns void language plpgsql as $$begin if p_environment<>'STAGING' or p_ref<>'hxnrsyyqffztlvcrtgbf' or p_identity<>'supplementscout-staging:hxnrsyyqffztlvcrtgbf' then perform public.retailer_catalogue_raise('RSBI_ENVIRONMENT_BLOCKED','staging guard'); end if; end$$;
create function public.retailer_catalogue_production_runtime_guard(p_environment text,p_ref text,p_identity text) returns void language plpgsql as $$begin if p_environment<>'PRODUCTION' or p_ref<>'aftboxmrdgyhizicfsfu' or p_identity<>'supplementscout-production:aftboxmrdgyhizicfsfu' then perform public.retailer_catalogue_raise('RSBI_ENVIRONMENT_BLOCKED','production guard'); end if; end$$;
create function public.retailer_offer_sync_validate_manifest(p_manifest jsonb) returns jsonb language sql stable as $$select jsonb_build_object('valid',true)$$;
create function public.retailer_catalogue_assert_migration_ledger(p_versions jsonb,p_fingerprint text) returns text language sql stable as $$select p_fingerprint$$;
`;
}

function expectedDeltas() { return { row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 }, logical_field_deltas: { offer_price_updates: 0, offer_shipping_updates: 0, offer_total_updates: 0, offer_stock_updates: 0, offer_url_updates: 0, mapping_url_updates: 0, mapping_updated_at_updates: 0, last_checked_at_updates: 0 } }; }
function request(environment, overrides = {}) {
  const target = TARGETS[environment];
  const manifestSource = environment === "STAGING" ? STAGING_MANIFEST : PRODUCTION_MANIFEST;
  const manifest = normalizedRows(manifestSource);
  const capturedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 30 * 60000).toISOString();
  const source = (environment === "STAGING" ? "1" : "2").repeat(64);
  const parentId = environment === "STAGING" ? "00000000-0000-4000-8000-000000000012" : "00000000-0000-4000-8000-000000000015";
  const childId = environment === "STAGING" ? "10000000-0000-4000-8000-000000000012" : "10000000-0000-4000-8000-000000000015";
  const artifact = { expected_migration_versions: ["20261027120000_consolidate_reviewed_catalogue_v3_owned_runtime"], expected_migration_fingerprint: "3".repeat(64), retailer_id: String(target.retailerId), retailer_slug: "gladiator-nutrition", target_environment: environment, target_project_ref: target.projectRef, target_database_identity: target.databaseIdentity, source_snapshot_fingerprint: source, source_captured_at: capturedAt, code_commit: "4".repeat(40), artifact_fingerprint: "5".repeat(64), expected_state_fingerprint: "6".repeat(64), adapter_fingerprint: "7".repeat(64), policy_fingerprint: "8".repeat(64), rows: [{ retailer_product_id: manifest[0].mapping_id, offer_id: manifest[0].offer_id, external_product_id: manifest[0].external_product_id, external_variant_id: manifest[0].external_variant_id }], expected_deltas: expectedDeltas() };
  const children = [{ child_plan_id: childId, artifact }];
  const manifestFingerprint = sha({ approved_manifest_sha256: target.manifestSha.toUpperCase(), environment, rows: manifest });
  const workflow = { repository: "SupplementScout/supplementscout", run_id: "integration", run_attempt: "1", actor: "integration" };
  const parent = { schema_version: 1, kind: "retailer-existing-offer-sync-parent", parent_plan_id: parentId, target_environment: environment, target_project_ref: target.projectRef, target_database_identity: target.databaseIdentity, retailer_id: String(target.retailerId), source_country: "GB", source_snapshot_fingerprint: source, source_captured_at: capturedAt, manifest_fingerprint: manifestFingerprint, approved_manifest_sha256: target.manifestSha.toUpperCase(), child_plan_ids: [childId], child_fingerprints: [artifact.artifact_fingerprint], code_commit: artifact.code_commit, expires_at: expiresAt, workflow };
  const value = { schema_version: 1, kind: "retailer-existing-offer-sync-control-plan-registration", target_environment: environment, target_project_ref: target.projectRef, target_database_identity: target.databaseIdentity, retailer_id: String(target.retailerId), retailer_slug: "gladiator-nutrition", source_platform: "SHOPIFY", source_domain: "gladiatornutrition.co.uk", source_country: "GB", source_snapshot_fingerprint: source, source_captured_at: capturedAt, approved_manifest_sha256: target.manifestSha.toUpperCase(), manifest, manifest_fingerprint: manifestFingerprint, parent_plan_id: parentId, parent_plan_fingerprint: sha(parent), children, code_commit: artifact.code_commit, expires_at: expiresAt, workflow, request_fingerprint: null };
  Object.assign(value, overrides);
  value.request_fingerprint = sha(value);
  return value;
}

function call(container, database, environment, value, login = TARGETS[environment].login, role = TARGETS[environment].role) {
  return psqlTextAs(container, database, `set role ${role}; select public.register_gladiator_nutrition_offer_sync_control_plan(${quote(JSON.stringify(value))}::jsonb)::text;`, login);
}

// Exercise the additional frozen registration boundary in the same disposable
// harness. Manifest/executor contracts have their own real SQL integration suite;
// the small dependency fixture here isolates registration and rollback guards.
function hollandBarrettRegistrationScenario(container) {
  const database = "hb_registration";
  const forward = path.join(ROOT, "supabase/proposals/20261117212000_register_holland_barrett_existing_offer_sync.sql");
  const rollback = path.join(ROOT, "supabase/rollbacks/20261117212000_register_holland_barrett_existing_offer_sync_rollback.sql");
  const profileForward = path.join(ROOT, "supabase/proposals/20261116211000_register_shared_parent_approval_profiles.sql");
  const profileRollback = path.join(ROOT, "supabase/rollbacks/20261116211000_register_shared_parent_approval_profiles_rollback.sql");
  const functionName = "public.register_holland_barrett_offer_sync_control_plan(jsonb)";
  const manifestSha = "6c0ca5ee3bba035671ef587de2b9d08ae0a96402f1364e88e413b71f73cea3b8";
  const manifest = normalizedRows(require("../config/retailers/holland-barrett-existing-offer-manifest.json"));
  const q = sql => ok(psql(container, database, sql), "H&B fixture query").stdout.trim();
  const sql = statement => ok(psqlText(container, database, statement), "H&B fixture setup");
  ok(exec(container, ["createdb", "-U", "postgres", database]), "create H&B registration fixture");
  sql(fixtureSql(true));
  sql(`insert into retailers values(16,'Holland & Barrett','holland-barrett','https://www.hollandandbarrett.com');
    alter table retailer_catalogue_parent_plans add column approval_id uuid;
    alter table retailer_catalogue_parent_plans add column approved_by text;
    alter table retailer_catalogue_parent_plans add column approved_at timestamptz;
    alter table retailer_catalogue_parent_plans add column approval_expires_at timestamptz;
    create function public.retailer_catalogue_actual_database_target() returns jsonb language sql as $$select '{"target_environment":"PRODUCTION","project_ref":"aftboxmrdgyhizicfsfu","database_identity":"supplementscout-production:aftboxmrdgyhizicfsfu"}'::jsonb$$;`);
  const precedingParent = fs.readFileSync(profileRollback, "utf8").replaceAll("\r\n", "\n")
    .match(/CREATE OR REPLACE FUNCTION public\.prepare_sequential_retailer_offer_sync_parent_approval[\s\S]*?\$function\$\n;/)?.[0];
  assert.ok(precedingParent);
  sql(precedingParent + `
    alter function public.prepare_sequential_retailer_offer_sync_parent_approval(jsonb) owner to postgres;
    revoke all on function public.prepare_sequential_retailer_offer_sync_parent_approval(jsonb) from public,anon,authenticated,service_role;
    grant execute on function public.prepare_sequential_retailer_offer_sync_parent_approval(jsonb) to retailer_catalogue_production_approver;`);
  const business = () => q("select jsonb_build_object('products',(select jsonb_agg(to_jsonb(p) order by id) from products p),'variants',(select jsonb_agg(to_jsonb(v) order by id) from product_variants v),'mappings',(select jsonb_agg(to_jsonb(m) order by id) from retailer_products m),'offers',(select jsonb_agg(to_jsonb(o) order by id) from offers o))::text");
  const control = () => q("select jsonb_build_object('parents',(select jsonb_agg(to_jsonb(p) order by id) from retailer_catalogue_parent_plans p),'children',(select jsonb_agg(to_jsonb(c) order by id) from retailer_catalogue_child_plans c))::text");
  const beforeBusiness = business(), beforeControl = control();
  fails(psqlFile(container, database, forward), "registration before parent readiness", /HB_PARENT_PROFILE_REQUIRED/);
  assert.equal(q(`select to_regprocedure('${functionName}') is null`), "t");
  ok(psqlFile(container, database, profileForward), "install existing parent entry-point profile proposal");
  ok(psqlFile(container, database, forward), "install frozen H&B registration proposal");
  assert.equal(business(), beforeBusiness);
  assert.equal(control(), beforeControl);
  for (const role of ["anon", "authenticated", "service_role", "retailer_catalogue_production_approver", "retailer_catalogue_production_executor", "retailer_catalogue_staging_validator"]) {
    assert.equal(q(`select has_function_privilege('${role}','${functionName}','EXECUTE')`), "f");
  }
  const seal = value => {
    const parent = { schema_version: 1, kind: "retailer-existing-offer-sync-parent", parent_plan_id: value.parent_plan_id, target_environment: value.target_environment, target_project_ref: value.target_project_ref, target_database_identity: value.target_database_identity, retailer_id: value.retailer_id, source_country: "GB", source_snapshot_fingerprint: value.source_snapshot_fingerprint, source_captured_at: value.source_captured_at, manifest_fingerprint: value.manifest_fingerprint, approved_manifest_sha256: value.approved_manifest_sha256, child_plan_ids: value.children.map(c => c.child_plan_id), child_fingerprints: value.children.map(c => c.artifact.artifact_fingerprint), code_commit: value.code_commit, expires_at: value.expires_at, workflow: value.workflow };
    value.parent_plan_fingerprint = sha(parent);
    value.request_fingerprint = null;
    value.request_fingerprint = sha(value);
    return value;
  };
  const fresh = () => {
    const value = request("PRODUCTION");
    Object.assign(value, { retailer_id: "16", retailer_slug: "holland-barrett", source_platform: "PARTNERIZE_PRODUCT_FEED", source_domain: "hollandandbarrett.com", approved_manifest_sha256: manifestSha.toUpperCase(), manifest, parent_plan_id: crypto.randomUUID() });
    value.manifest_fingerprint = sha({ approved_manifest_sha256: value.approved_manifest_sha256, environment: "PRODUCTION", rows: manifest });
    const rows = manifest.filter(row => !["009072", "079395"].includes(row.external_variant_id)).map(row => ({ retailer_product_id: row.mapping_id, offer_id: row.offer_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id, action: "VERIFY_NO_CHANGE", atomic_plan: { product: { action: "existing" }, product_variant: { action: "existing" }, retailer: { action: "existing", id: "16" }, retailer_product: { action: "noop", id: row.mapping_id }, offer: { action: "verify_no_change", id: row.offer_id, values: { price: "10", shipping_cost: "3.49", total_price: "13.49", in_stock: true, url: "https://prf.hn/frozen" } }, approval: { approved: false } } }));
    const template = value.children[0].artifact;
    value.children = [];
    for (let index = 0; index < rows.length; index += 20) {
      const artifact = { ...structuredClone(template), retailer_id: "16", retailer_slug: "holland-barrett", rows: rows.slice(index, index + 20) };
      artifact.artifact_fingerprint = sha(artifact);
      value.children.push({ child_plan_id: crypto.randomUUID(), artifact });
    }
    return seal(value);
  };
  const invoke = (value, login = TARGETS.PRODUCTION.login, role = TARGETS.PRODUCTION.role) => psqlTextAs(container, database, `set role ${role}; select public.register_holland_barrett_offer_sync_control_plan(${quote(JSON.stringify(value))}::jsonb)::text;`, login);
  let rejected = 0;
  const reject = (label, change, pattern = /RSBI_/) => {
    const value = fresh(); change(value); seal(value);
    fails(invoke(value), label, pattern);
    assert.equal(control(), beforeControl, label + " must leave no parent or child");
    assert.equal(business(), beforeBusiness, label + " must leave all business fields intact");
    rejected += 1;
  };
  reject("wrong retailer", v => { v.retailer_id = "15"; });
  reject("wrong manifest authorization", v => { v.approved_manifest_sha256 = "0".repeat(64); });
  reject("manifest omission", v => { v.manifest = v.manifest.slice(1); });
  reject("manifest identity drift", v => { v.manifest = structuredClone(v.manifest); v.manifest[0].external_variant_id = "000000"; });
  reject("staging target", v => { v.target_environment = "STAGING"; });
  reject("wrong project", v => { v.target_project_ref = TARGETS.STAGING.projectRef; });
  reject("wrong source kind", v => { v.source_platform = "SHOPIFY"; });
  reject("wrong merchant domain", v => { v.source_domain = "feeds.performancehorizon.com"; });
  reject("stale source", v => { v.source_captured_at = new Date(Date.now() - 25 * 3600000).toISOString(); });
  reject("missing source timestamp", v => { v.source_captured_at = null; });
  reject("missing expiry", v => { v.expires_at = null; });
  reject("wrong workflow", v => { v.workflow.repository = "another/repository"; });
  reject("empty children", v => { v.children = []; });
  reject("too many children", v => { v.children = Array(51).fill(v.children[0]); });
  reject("overlapping children", v => { v.children.push(structuredClone(v.children[0])); });
  reject("unmapped child", v => { v.children[0].artifact.rows[0].offer_id = "999999"; });
  reject("child binding drift", v => { v.children[0].artifact.source_snapshot_fingerprint = "0".repeat(64); });
  reject("shipping change", v => { v.children[0].artifact.rows[0].atomic_plan.offer.values.shipping_cost = "0"; });
  reject("affiliate URL change", v => { v.children[0].artifact.rows[0].atomic_plan.offer.values.url = "https://example.com"; });
  reject("catalogue mutation", v => { v.children[0].artifact.rows[0].atomic_plan.product.action = "create"; });
  reject("mapping mutation", v => { v.children[0].artifact.rows[0].atomic_plan.retailer_product.action = "update"; });
  reject("unknown stock", v => { v.children[0].artifact.rows[0].atomic_plan.offer.values.in_stock = null; });
  reject("hard price threshold", v => { Object.assign(v.children[0].artifact.rows[0].atomic_plan.offer.values, { price: "12.5", total_price: "15.99" }); });
  reject("unknown money", v => { v.children[0].artifact.rows[0].atomic_plan.offer.values.price = null; });
  fails(invoke(fresh(), "postgres"), "wrong login with validator role", /RSBI_ENVIRONMENT_BLOCKED/);
  sql("alter function public.prepare_sequential_retailer_offer_sync_parent_approval(jsonb) set search_path=public;");
  reject("parent approval lineage changed", () => {}, /RSBI_ENVIRONMENT_BLOCKED/);
  sql("alter function public.prepare_sequential_retailer_offer_sync_parent_approval(jsonb) set search_path=pg_catalog,public,pg_temp;");

  const value = fresh();
  // Accept an ordinary bounded price/stock change as well as unchanged siblings.
  const changed = value.children[0].artifact.rows[0];
  changed.action = "UPDATE_PRICE_AND_STOCK";
  changed.atomic_plan.offer.action = "update";
  Object.assign(changed.atomic_plan.offer.values, { price: "10.1", total_price: "13.59", in_stock: false });
  seal(value);
  const registered = resultJson(ok(invoke(value), "register H&B safe siblings"));
  assert.equal(registered.mapping_count, 219);
  assert.equal(registered.child_count, 11);
  assert.equal(registered.business_writes, 0);
  assert.equal(registered.control_writes, 12);
  assert.equal(q("select sum(jsonb_array_length(plan_json->'rows')) from retailer_catalogue_child_plans"), "217");
  const registeredControl = control();
  fails(invoke(value), "registration replay", /RSBI_REPLAY_BLOCKED/);
  fails(invoke(fresh()), "second active parent", /RSBI_REPLAY_BLOCKED/);
  assert.equal(control(), registeredControl);
  fails(psqlFile(container, database, forward), "installation replay", /HB_REGISTRATION_ALREADY_EXISTS/);
  sql("alter function public.register_holland_barrett_offer_sync_control_plan(jsonb) security invoker;");
  fails(psqlFile(container, database, rollback), "rollback drift guard", /HB_REGISTRATION_PROPOSAL_LINEAGE_MISMATCH/);
  sql("alter function public.register_holland_barrett_offer_sync_control_plan(jsonb) security definer;");
  ok(psqlFile(container, database, rollback), "rollback exact H&B boundary");
  assert.equal(q(`select to_regprocedure('${functionName}') is null`), "t");
  assert.equal(control(), registeredControl, "rollback preserves every control plan");
  assert.equal(business(), beforeBusiness);
  console.log(`HB_REGISTRATION_POSTGRES_CASE PASS scope=219 isolated_rows=217 children=11 negative_cases=${rejected} replay=true parent_readiness=true rollback=true business_writes=0`);
}

// Use the same isolated registrar harness. These are control-plan fixtures;
// production offer values, business approvals and execution are never used.
function pplabsRegistrationScenario(container) {
  const { unwrapTransaction } = require("./apply-selected-migrations");
  const database = "pplabs_registration";
  const migration = "20261211120000_register_pplabs_existing_offer_scope";
  const migrationFile = path.join(ROOT, `supabase/migrations/${migration}.sql`);
  const rollbackFile = path.join(ROOT, `supabase/rollbacks/${migration}_rollback.sql`);
  const migrationSql = fs.readFileSync(migrationFile, "utf8");
  const original = fs.readFileSync(rollbackFile, "utf8").match(/CREATE OR REPLACE FUNCTION [\s\S]*?\$function\$;/g);
  const wheys = Array.from({ length: 586 }, (_, i) => ({
    mapping_id: String(30000 + i), offer_id: String(30000 + i), external_product_id: String(30000 + i),
    external_variant_id: String(40000 + i), canonical_product_id: "21000", canonical_variant_id: "21000",
  }));
  const manifest = require("../config/retailers/precision-performance-labs-offer-manifest.json");
  const rows = normalizedRows(manifest);
  const manifestSha = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "config/retailers/precision-performance-labs-offer-manifest.json"))).digest("hex");
  const production = TARGETS.PRODUCTION;
  const registrar = "public.register_retailer_offer_sync_control_plan(jsonb)";
  const approver = "public.prepare_sequential_retailer_offer_sync_parent_approval(jsonb)";
  const registry = "public.retailer_offer_sync_parent_profiles()";
  const runSql = statement => ok(psqlText(container, database, statement), "isolated PPLabs SQL");
  const query = statement => ok(psql(container, database, statement), "independent PPLabs readback").stdout.trim();
  const definitions = () => query(`select jsonb_agg(jsonb_build_array(p.oid,md5(p.prosrc),p.proowner,p.proacl::text) order by p.oid) from pg_proc p where p.oid in ('${registrar}'::regprocedure,'${registry}'::regprocedure,'${approver}'::regprocedure)`);
  const profiles = () => query(`select jsonb_agg(to_jsonb(p) order by p.retailer_id) from ${registry} p where p.retailer_id<>17`);
  const business = () => query("select md5((select jsonb_agg(to_jsonb(p) order by id) from products p)::text || (select jsonb_agg(to_jsonb(v) order by id) from product_variants v)::text || (select jsonb_agg(to_jsonb(m) order by id) from retailer_products m)::text || (select jsonb_agg(to_jsonb(o) order by id) from offers o)::text || (select jsonb_agg(to_jsonb(r) order by id) from retailers r)::text || (select count(*) from price_history)::text)");
  const control = () => query("select jsonb_build_array((select count(*) from retailer_catalogue_parent_plans),(select count(*) from retailer_catalogue_child_plans))::text");

  ok(exec(container, ["createdb", "-U", "postgres", database]), "create isolated PPLabs fixture");
  runSql(fixtureSql(false, [[17, manifest], [3, { rows: wheys }]]));
  const parentSource = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261116211000_register_shared_parent_approval_profiles.sql"), "utf8")
    .replaceAll("\r\n", "\n").match(/CREATE OR REPLACE FUNCTION public\.prepare_sequential_retailer_offer_sync_parent_approval[\s\S]*?\$function\$\n;/)[0];
  const productionIdentity = JSON.stringify({ target_environment: "PRODUCTION", project_ref: production.projectRef, database_identity: production.databaseIdentity });
  const stagingIdentity = JSON.stringify({ target_environment: "STAGING", project_ref: TARGETS.STAGING.projectRef, database_identity: TARGETS.STAGING.databaseIdentity });
  const identitySql = target => `create or replace function public.retailer_catalogue_actual_database_target() returns jsonb language sql as $$select ${quote(target)}::jsonb$$;`;
  runSql(`
    insert into retailers values (17,'Precision Performance Labs','precision-performance-labs','https://www.precisionperformancelabs.co.uk'),
      (3,'Whey Okay','whey-okay','https://wheyokay.com');
    update offers set shipping_cost=2.49,total_price=price+2.49 where retailer_id=17;
    create table public.price_history(id bigint);
    ${identitySql(productionIdentity)}
    ${original.join("\n")}
    ${parentSource}
    revoke all on function ${registrar}, ${registry}, ${approver} from public,anon,authenticated,service_role;
    grant execute on function ${registrar} to retailer_catalogue_production_validator;
    grant execute on function ${approver} to retailer_catalogue_production_approver;
  `);
  const originalDefinitions = definitions(), originalProfiles = profiles(), beforeBusiness = business(), beforeControl = control();
  runSql(identitySql(stagingIdentity));
  fails(psqlFile(container, database, migrationFile), "staging migration exclusion at the SQL boundary", /PPLABS_REGISTRATION_TARGET_MISMATCH/);
  assert.equal(definitions(), originalDefinitions);
  runSql(identitySql(productionIdentity));
  const inner = unwrapTransaction(migrationSql, migration);
  runSql(`begin; ${inner}
    do $$begin if (select count(*) from ${registry} where retailer_id=17)<>1 then raise exception 'missing scope'; end if; end$$;
    rollback;`);
  assert.equal(definitions(), originalDefinitions, "guarded rehearsal rolled back every definition");
  ok(psqlFile(container, database, migrationFile), "apply exact migration to disposable production fixture");
  assert.equal(profiles(), originalProfiles);
  assert.equal(query(`select required_manifest_sha256 from ${registry} where retailer_id=17`), manifestSha);
  assert.equal(control(), beforeControl, "profile installation creates zero parent or child plans");
  assert.equal(business(), beforeBusiness, "profile installation changes zero business data");
  const preparedDefinitions = definitions();
  for (const role of ["anon", "authenticated", "service_role", "retailer_catalogue_production_approver", "retailer_catalogue_production_executor", "retailer_catalogue_staging_validator"]) {
    assert.equal(query(`select has_function_privilege('${role}','${registrar}','execute')`), "f");
  }

  function seal(value) {
    const { parent_plan_id, target_environment, target_project_ref, target_database_identity, retailer_id,
      source_country, source_snapshot_fingerprint, source_captured_at, approved_manifest_sha256,
      code_commit, expires_at, workflow } = value;
    value.manifest_fingerprint = sha({ approved_manifest_sha256, environment: target_environment, rows: value.manifest });
    value.parent_plan_fingerprint = sha({
      schema_version: 1, kind: "retailer-existing-offer-sync-parent", parent_plan_id, target_environment,
      target_project_ref, target_database_identity, retailer_id, source_country, source_snapshot_fingerprint,
      source_captured_at, manifest_fingerprint: value.manifest_fingerprint, approved_manifest_sha256,
      child_plan_ids: value.children.map(child => child.child_plan_id),
      child_fingerprints: value.children.map(child => child.artifact.artifact_fingerprint), code_commit, expires_at, workflow,
    });
    value.request_fingerprint = null;
    value.request_fingerprint = sha(value);
    return value;
  }
  function plan(scope, whey = false) {
    const target = request("PRODUCTION");
    const retailerId = whey ? "3" : "17";
    const slug = whey ? "whey-okay" : "precision-performance-labs";
    const approvedSha = whey ? "52565db2747d905fa2db68162ebd56b1b4e5b8a3d007bb10c144f2213e216905" : manifestSha;
    Object.assign(target, { retailer_id: retailerId, retailer_slug: slug, source_platform: whey ? "EKM_GOOGLE_PRODUCT_FEED" : "SHOPIFY",
      source_domain: whey ? "wheyokay.com" : "precisionperformancelabs.co.uk", approved_manifest_sha256: approvedSha.toUpperCase(),
      manifest: structuredClone(whey ? wheys : rows), parent_plan_id: crypto.randomUUID(), expires_at: new Date(Date.now()+44*60_000).toISOString() });
    const template = target.children[0].artifact;
    target.children = [];
    for (let i = 0; i < scope.length; i += 20) {
      const childRows = scope.slice(i,i+20).map(row => ({
        retailer_product_id: row.mapping_id, offer_id: row.offer_id, external_product_id: row.external_product_id, external_variant_id: row.external_variant_id,
        action: "VERIFY_NO_CHANGE",
        atomic_plan: { product: { action:"existing" }, product_variant: { action:"existing" }, retailer:{ action:"existing", id:retailerId },
          retailer_product: { action:"noop", id:row.mapping_id }, approval:{ approved:false },
          offer: { action:"verify_no_change", id:row.offer_id, values: { price:"10", shipping_cost:"2.49", total_price:"12.49", in_stock:true, url:"https://prf.hn/frozen" } } },
      }));
      const artifact = { ...template, retailer_id: retailerId, retailer_slug: slug, rows: childRows };
      artifact.artifact_fingerprint = sha(artifact);
      target.children.push({ child_plan_id: crypto.randomUUID(), artifact });
    }
    return seal(target);
  }
  function invoke(value) {
    return psqlTextAs(container, database, `set role ${production.role}; select public.register_retailer_offer_sync_control_plan(${quote(JSON.stringify(value))}::jsonb)::text;`, production.login);
  }
  const split = key => rows.filter(row => manifest.scope_segments[key].includes(row.offer_id));
  const a = split("A"), b = split("B");
  assert.deepEqual([a.length,b.length],[671,668]);
  function reject(label, edit, code) {
    const value = plan(a.slice(0,2));
    edit(value);
    fails(invoke(seal(value)), label, code);
    assert.equal(control(), beforeControl);
  }
  reject("wrong retailer", v => { v.retailer_id = "15"; }, /RSBI_ENVIRONMENT_BLOCKED/);
  reject("wrong manifest digest", v => { v.approved_manifest_sha256 = "0".repeat(64); }, /RSBI_ENVIRONMENT_BLOCKED/);
  reject("changed manifest rows despite valid digest field", v => { v.manifest[0].offer_id = "5061"; }, /RSBI_SOURCE_HASH_MISMATCH/);
  reject("unexpected child row", v => { v.children[0].artifact.rows[0].offer_id = "6120"; }, /RSBI_EXPECTED_STATE_MISMATCH/);
  reject("mixed segments", v => { v.children[0].artifact.rows = plan([a[0],b[0]]).children[0].artifact.rows; }, /parent cannot mix/);
  reject("duplicate child rows", v => { v.children[0].artifact.rows = plan([a[0],a[0]]).children[0].artifact.rows; }, /RSBI_DUPLICATE_IDENTITY/);
  reject("wrong shipping", v => { v.children[0].artifact.rows[0].atomic_plan.offer.values.shipping_cost = "3.49"; }, /RSBI_GUARDRAIL_EXCEEDED/);
  reject("changed outbound URL", v => { v.children[0].artifact.rows[0].atomic_plan.offer.values.url = "https://wrong.invalid"; }, /RSBI_GUARDRAIL_EXCEEDED/);
  reject("too many children", v => { v.children = Array(51).fill(v.children[0]); }, /RSBI_GUARDRAIL_EXCEEDED/);
  reject("oversized child", v => { v.children[0].artifact.rows = Array(21).fill(v.children[0].artifact.rows[0]); }, /RSBI_GUARDRAIL_EXCEEDED/);
  const first = plan(a);
  const firstReceipt = resultJson(ok(invoke(first), "exact PPLabs segment A"));
  assert.deepEqual([firstReceipt.mapping_count,firstReceipt.child_count,firstReceipt.business_writes],[1339,34,0]);
  const registered = control();
  fails(invoke(first), "exact registration replay", /RSBI_REPLAY_BLOCKED/);
  fails(invoke(plan(a)), "duplicate active registration", /RSBI_REPLAY_BLOCKED/);
  assert.equal(control(), registered);
  fails(psqlFile(container, database, rollbackFile), "rollback refuses active PPLabs plans", /PPLABS_REGISTRATION_ACTIVE_PARENT/);
  runSql("update retailer_catalogue_parent_plans set status='APPLIED' where retailer_id=17;");
  const secondReceipt = resultJson(ok(invoke(plan(b)), "exact PPLabs segment B"));
  assert.deepEqual([secondReceipt.child_count,secondReceipt.business_writes],[34,0]);
  assert.equal(query("select jsonb_agg(plan_rows order by parent_plan_id) from (select parent_plan_id,count(*) plan_rows from retailer_catalogue_child_plans where retailer_id=17 group by parent_plan_id) as exact"), "[34, 34]");
  const whey = resultJson(ok(invoke(plan(wheys,true)), "existing Whey Okay registration"));
  assert.deepEqual([whey.mapping_count,whey.business_writes],[586,0]);
  assert.equal(business(), beforeBusiness);
  assert.equal(definitions(), preparedDefinitions);
  runSql("update retailer_catalogue_parent_plans set status='APPLIED' where retailer_id=17;");
  const beforeRestore = control();
  ok(psqlFile(container, database, rollbackFile), "restore exact registrar and closed registry");
  assert.equal(definitions(), originalDefinitions);
  assert.equal(control(), beforeRestore, "only the isolated routine definitions were restored");
  assert.equal(business(), beforeBusiness);
  console.log("PPLABS_REGISTRATION_POSTGRES_CASE PASS segments=671+668 children=34+34 negative_checks=10 replay=true rollback=true staging_rejected=true business_writes=0");
}

test("Gladiator registration binds disposable STAGING 12 and PRODUCTION 15 and rejects cross-environment identities", { skip: !dockerAvailable() && "Docker daemon unavailable" }, () => {
  const container = `supplementscout-gladiator-binding-${crypto.randomBytes(5).toString("hex")}`;
  let primaryError;
  try {
    ok(run("docker", ["run", "--detach", "--rm", "--name", container, "--network", "none", "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "-v", `${ROOT}:/workspace:ro`, IMAGE]), "start PostgreSQL");
    waitForPostgres(container);
    const database = "gladiator_binding";
    ok(exec(container, ["createdb", "-U", "postgres", database]), "create database");
    ok(psqlText(container, database, fixtureSql()), "install disposable fixture");
    const businessBefore = ok(psql(container, database, "select jsonb_build_array((select count(*) from products),(select count(*) from product_variants),(select count(*) from retailer_products),(select count(*) from offers))::text"), "business before").stdout.trim();
    ok(psqlFile(container, database, FORWARD), "install Gladiator registration");

    const staging = request("STAGING");
    const production = request("PRODUCTION");
    assert.equal(resultJson(ok(call(container, database, "STAGING", staging), "valid staging binding")).mapping_count, 46);
    assert.equal(resultJson(ok(call(container, database, "PRODUCTION", production), "valid production binding")).mapping_count, 603);

    const stagingAs15 = request("STAGING", { retailer_id: "15" });
    fails(call(container, database, "STAGING", stagingAs15), "STAGING retailer 15", /RSBI_ENVIRONMENT_BLOCKED/);
    const productionAs12 = request("PRODUCTION", { retailer_id: "12" });
    fails(call(container, database, "PRODUCTION", productionAs12), "PRODUCTION retailer 12", /RSBI_ENVIRONMENT_BLOCKED/);
    fails(call(container, database, "PRODUCTION", production, TARGETS.STAGING.login, TARGETS.STAGING.role), "staging identity on production", /RSBI_ENVIRONMENT_BLOCKED/);
    fails(call(container, database, "STAGING", staging, TARGETS.PRODUCTION.login, TARGETS.PRODUCTION.role), "production identity on staging", /RSBI_ENVIRONMENT_BLOCKED/);

    const control = JSON.parse(ok(psql(container, database, "select jsonb_build_object('parents',(select jsonb_agg(jsonb_build_object('environment',target_environment,'retailer_id',retailer_id) order by target_environment) from retailer_catalogue_parent_plans),'children',(select count(*) from retailer_catalogue_child_plans),'function_sha',encode(digest(pg_get_functiondef('public.register_gladiator_nutrition_offer_sync_control_plan(jsonb)'::regprocedure),'sha256'),'hex'))::text"), "control state").stdout.trim());
    assert.deepEqual(control.parents, [{ environment: "PRODUCTION", retailer_id: 15 }, { environment: "STAGING", retailer_id: 12 }]);
    assert.equal(control.children, 2);
    assert.equal(control.function_sha, FUNCTION_SHA);
    const businessAfter = ok(psql(container, database, "select jsonb_build_array((select count(*) from products),(select count(*) from product_variants),(select count(*) from retailer_products),(select count(*) from offers))::text"), "business after").stdout.trim();
    assert.equal(businessAfter, businessBefore);
    ok(psqlFile(container, database, ROLLBACK), "rollback exact environment-safe registration");
    assert.equal(ok(psql(container, database, "select to_regprocedure('public.register_gladiator_nutrition_offer_sync_control_plan(jsonb)') is null"), "rollback readback").stdout.trim(), "t");
    hollandBarrettRegistrationScenario(container);
    pplabsRegistrationScenario(container);
  } catch (error) { primaryError = error; throw error; } finally {
    const cleanup = run("docker", ["rm", "-f", container], { timeout: 30000 });
    if (!primaryError && cleanup.status !== 0) assert.fail(output(cleanup));
  }
});
