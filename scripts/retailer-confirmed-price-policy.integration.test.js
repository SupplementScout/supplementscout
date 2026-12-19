const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnPostgresTestDocker } = require("./test-helpers/postgres-test-docker");
const test = require("node:test");
const { waitForStablePostgres } = require("./lib/docker-postgres-readiness");
const { priceWaveFixture, ROOT } = require("./test-fixtures/confirmed-price-policy");
const { sealArtifact } = require("./lib/retailer-offer-sync/artifacts");
const FORWARD = "supabase/proposals/20261205120000_add_common_confirmed_price_policy.sql";
const ROLLBACK = "supabase/rollbacks/20261205120000_add_common_confirmed_price_policy_rollback.sql";
const BASELINE = "scripts/test-fixtures/confirmed-price-validator-baseline.sql";
const PRIVATE = "public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb)";
const quote = value => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";
const run = (args, input) => spawnPostgresTestDocker("docker", args, { cwd: ROOT, encoding: "utf8", input, timeout: 120000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });

function fixtureSetup() {
  const atomic = fs.readFileSync(path.join(ROOT, "supabase/migrations/20260713180000_atomic_product_import_rpc.sql"), "utf8");
  const helpers = atomic.slice(atomic.indexOf("create or replace function public.atomic_import_has_exact_keys"), atomic.indexOf("create or replace function public.atomic_import_normalize_size"));
  return `create role anon nologin;create role authenticated nologin;create role service_role nologin;
    create role retailer_catalogue_production_validator nologin noinherit;
    create role retailer_catalogue_production_approver nologin noinherit;
    create role retailer_catalogue_production_executor nologin noinherit;
    ${helpers}
    create function public.retailer_catalogue_sha256_json(value jsonb) returns text language sql immutable strict
      as $$select encode(sha256(convert_to(public.atomic_import_canonical_json(value),'UTF8')),'hex')$$;
    create function public.retailer_catalogue_raise(code text,message text) returns void language plpgsql
      as $$begin raise exception '%: %',code,message;end$$;
    create function public.retailer_catalogue_actual_database_target() returns jsonb language sql stable
      as $$select '{"target_environment":"PRODUCTION","project_ref":"aftboxmrdgyhizicfsfu","database_identity":"supplementscout-production:aftboxmrdgyhizicfsfu"}'::jsonb$$;
    -- Transport/attestation and the unrelated atomic validator are doubles.
    -- The captured real policy validator, canonical hashing, proof checks and
    -- dispatcher are the components tested here. This is not a production E2E claim.
    create function public.retailer_catalogue_production_runtime_guard(environment text,ref text,identity text)
      returns void language plpgsql as $$begin
      if environment is distinct from 'PRODUCTION' or ref is distinct from 'aftboxmrdgyhizicfsfu'
        or identity is distinct from 'supplementscout-production:aftboxmrdgyhizicfsfu' then raise exception 'TEST_TARGET_MISMATCH';end if;end$$;
    create function public.retailer_catalogue_assert_migration_ledger(versions jsonb,fingerprint text)
      returns text language sql stable as $$select fingerprint$$;
    create function public.validate_product_import_plan_read_only(plan jsonb) returns jsonb language sql stable
      as $$select '{"valid":true,"test_double":"atomic validator covered by existing integration suite"}'::jsonb$$;
    create function public.retailer_offer_sync_validate_before_reviewed_mixed(request jsonb) returns jsonb language plpgsql stable
      as $$begin return public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(request);end$$;
    create table public.price_policy_test_sentinel(id integer primary key,value text);
    create table public.retailer_catalogue_parent_plans(id uuid primary key,status text);
    create table public.automation_review_execution_requests(id uuid primary key,status text);
    insert into public.price_policy_test_sentinel values(1,'UNCHANGED');`;
}

function reseal(request, hash) {
  request.artifact.action_manifest_fingerprint = hash({ state: "DRY_RUN_READY", rows: request.artifact.rows, expected_deltas: request.artifact.expected_deltas });
  delete request.artifact.artifact_fingerprint;
  request.artifact = sealArtifact(request.artifact);
  for (const field of ["action_manifest_fingerprint", "artifact_fingerprint", "source_snapshot_fingerprint", "policy_fingerprint"]) request[field] = request.artifact[field];
  request.batch_fingerprint = hash({ artifact_fingerprint: request.artifact.artifact_fingerprint, action_manifest_fingerprint: request.artifact.action_manifest_fingerprint,
    policy_fingerprint: request.artifact.policy_fingerprint, source_snapshot_fingerprint: request.artifact.source_snapshot_fingerprint, row_count: request.artifact.rows.length, rows: request.artifact.rows });
  if (request.retailer_price_confirmation) {
    request.retailer_price_confirmation.proof_fingerprint = null;
    request.retailer_price_confirmation.proof_fingerprint = hash(request.retailer_price_confirmation);
  }
  request.package_fingerprint = null; request.package_fingerprint = hash(request);
  return request;
}

test("owner-approved price policy selection stays sealed and production-only", () => {
  const { migrationBinding, PENDING_MIGRATIONS } = require("./lib/environment-migrations");
  const identifier = path.basename(FORWARD, ".sql");
  const pending = PENDING_MIGRATIONS.PRODUCTION.filter(row => row.filename === path.basename(FORWARD));
  assert.equal(pending.length + Number(migrationBinding("PRODUCTION").versions.includes(identifier)), 1);
  assert(!migrationBinding("STAGING").versions.includes(identifier));
  assert.equal(migrationBinding("STAGING").versions.length, 125);
  const sql = fs.readFileSync(path.join(ROOT, FORWARD), "utf8");
  assert.equal(fs.readFileSync(path.join(ROOT, "supabase/migrations", path.basename(FORWARD)), "utf8").replaceAll("\r\n", "\n"), sql.replaceAll("\r\n", "\n"));
  assert.doesNotMatch(sql, /\b(?:insert\s+into|update|delete\s+from)\s+public\./i);
  assert(sql.includes("p_confirmed_price_proof jsonb"));
  assert(!sql.includes("app.ordinary_price_confirmation"));
  const policy = require("../config/retailer-confirmed-price-policy.json");
  const { fingerprint } = require("./lib/retailer-offer-sync/artifacts");
  assert(sql.includes(fingerprint(policy.rules)), "SQL must be resealed if the canonical policy changes");
  const adapters = Object.fromEntries(Object.entries(policy.retailers).filter(([, row]) => row.adapter === "mixed-batch").map(([id, row]) => [id, row.slug]));
  assert(sql.includes(JSON.stringify(adapters)), "SQL cohort must equal the prepared adapter cohort");
  assert(sql.includes(`*100>=${policy.rules.maximum_absolute_change_pence}`));
  assert(sql.includes(`*10000>=(v_before->>'price')::numeric*${policy.rules.maximum_relative_change_basis_points}`));
});

test("PostgreSQL validates exact confirmed price-only scope and rejects every widened or forged authority", { timeout: 180000 }, async t => {
  if (run(["version", "--format", "{{.Server.Version}}"] ).status !== 0) return t.skip("Docker is required for this isolated integration test");
  const container = `ss-price-policy-${crypto.randomBytes(5).toString("hex")}`;
  t.after(() => run(["rm", "--force", container]));
  const start = run(["run", "--detach", "--rm", "--pull=never", "--network", "none", "--name", container,
    "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "-v", `${ROOT.replaceAll("\\", "/")}:/workspace:ro`, process.env.PRICE_POLICY_TEST_POSTGRES_IMAGE || "postgres:17-alpine"]);
  assert.equal(start.status, 0, start.stderr);
  const sql = statement => run(["exec", "-i", container, "psql", "-X", "--no-psqlrc", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres", "-tA", "-f", "-"], statement);
  const exec = statement => {const result = sql(statement); assert.equal(result.status, 0, result.stderr); return result.stdout.trim();};
  waitForStablePostgres(() => sql("select 1"));
  exec(fixtureSetup());
  const load = relative => exec(fs.readFileSync(path.join(ROOT, relative), "utf8").replaceAll("\r\n", "\n"));
  load(BASELINE);
  const lineageSql = "select jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'body',p.prosrc,'owner',pg_get_userbyid(p.proowner),'acl',p.proacl,'definer',p.prosecdef,'volatility',p.provolatile,'config',p.proconfig) order by p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('require_retailer_price_confirmation','retailer_offer_sync_validate_batch_read_only_internal','retailer_offer_sync_validate_batch_read_only_unreviewed_interna','retailer_offer_sync_validate_manifest')";
  const originalLineage = JSON.parse(exec(lineageSql));
  const { verifySelectedMigrationPreflight } = require("./lib/selected-migration-preflight");
  const selected = { filename: path.basename(FORWARD), sha256: require("./lib/environment-migrations").sha256File(path.join(ROOT, FORWARD)), preflight_required: true };
  const preflightClient = { async query(statement) {
    return { rows: [JSON.parse(exec(`select row_to_json(result) from (${statement.trim().replace(/;$/, "")}) result`))] };
  } };
  assert.equal((await verifySelectedMigrationPreflight(preflightClient, [selected], path.join(ROOT, "supabase/migrations")))[0].result, "PASS");
  const fixture = priceWaveFixture({ ordinary: 380, proposed: "44.99" });
  const built = await fixture.engine.buildRun("production", fixture.state, null, null, true);
  const artifact = built.artifacts.find(row => row.rows.some(row => row.action === "UPDATE_PRICE"));
  const request = fixture.engine.fixtureValidationRequest(built, artifact);
  const invoke = (value, entry = "public.retailer_offer_sync_validate_batch_read_only_internal") => sql(`set role retailer_catalogue_production_validator;begin read only;select ${entry}(${quote(value)});rollback;`);
  assert.notEqual(invoke(request).status, 0, "the old database must reject the new proof before any write");
  for (const table of ["retailer_catalogue_parent_plans", "automation_review_execution_requests"]) {
    exec(`insert into public.${table} values('10000000-0000-0000-0000-000000000001','${table.includes('parent') ? 'PLANNED' : 'QUEUED'}')`);
    await assert.rejects(verifySelectedMigrationPreflight(preflightClient, [selected], path.join(ROOT, "supabase/migrations")), /OWNER_WITHDRAWAL_PENDING_CONTROL/);
    const blocked = sql(fs.readFileSync(path.join(ROOT, FORWARD), "utf8"));
    assert.notEqual(blocked.status, 0, "active control must block migration");
    assert.match(blocked.stderr, /CONFIRMED_PRICE_POLICY_ACTIVE_CONTROL/);
    assert.deepEqual(JSON.parse(exec(lineageSql)), originalLineage);
    exec(`delete from public.${table}`);
  }
  load(FORWARD);
  const accepted = invoke(request);
  assert.equal(accepted.status, 0, accepted.stderr);
  const result = JSON.parse(accepted.stdout.split("\n").find(row => row.trim().startsWith("{")));
  assert.equal(result.valid, true); assert.equal(result.business_writes, 0); assert.equal(result.control_writes, 0);
  assert.equal(result.rows.length, artifact.rows.length);
  const penceFixture = priceWaveFixture({ ordinary: 1, proposed: "8.00", mutate(records) {
    records[0].offer.price = "6.40"; records[0].offer.total_price = "6.40";
  } });
  const penceRun = await penceFixture.engine.buildRun("production", penceFixture.state, null, null, true);
  const penceArtifact = penceRun.artifacts.find(item => item.rows.some(row => row.offer_id === "900001"));
  const penceRequest = penceFixture.engine.fixtureValidationRequest(penceRun, penceArtifact);
  const exactBoundary = invoke(penceRequest);
  assert.equal(exactBoundary.status, 0, exactBoundary.stderr);
  const priorFloatMetrics = structuredClone(penceRequest);
  priorFloatMetrics.guardrails.price_anomaly_count = 0;
  reseal(priorFloatMetrics, fixture.engine.canonicalHash);
  const rejectedMetrics = invoke(priorFloatMetrics);
  assert.notEqual(rejectedMetrics.status, 0);
  assert.match(rejectedMetrics.stderr, /RSBI_EXPECTED_STATE_MISMATCH/);
  const negative = (name, mutate, { refresh = true } = {}) => {
    const changed = structuredClone(request); mutate(changed);
    if (refresh) reseal(changed, fixture.engine.canonicalHash);
    const actual = invoke(changed);
    assert.notEqual(actual.status, 0, name);
    assert.match(actual.stderr, /RSBI_|permission denied|invalid input syntax/, name);
  };
  const priceRow = value => value.artifact.rows.find(row => row.action === "UPDATE_PRICE");
  for (const [name, change] of [
    ["50 percent equality", value => { priceRow(value).atomic_plan.offer.values.price = "45"; }],
    ["GBP20 equality", value => {const row = priceRow(value); row.atomic_plan.expected_state.offer.price = "149"; row.atomic_plan.offer.values.price = "129";}],
    ["zero price", value => {priceRow(value).atomic_plan.offer.values.price = "0";}],
    ["malformed price", value => {priceRow(value).atomic_plan.offer.values.price = "NaN";}],
    ["changed stock with forged unchanged flags", value => {priceRow(value).atomic_plan.offer.values.in_stock = false;}],
    ["changed shipping", value => {priceRow(value).atomic_plan.offer.values.shipping_cost = "7.99";}],
    ["changed product identity", value => {priceRow(value).atomic_plan.product.action = "create";}],
    ["changed variant identity", value => {priceRow(value).atomic_plan.product_variant.action = "create";}],
    ["changed mapping", value => {priceRow(value).atomic_plan.retailer_product.action = "update";}],
    ["changed URL", value => {priceRow(value).atomic_plan.offer.values.url = "https://wrong.test/";}],
    ["combined price and stock operation", value => {priceRow(value).action = "UPDATE_PRICE_AND_STOCK";}],
    ["price hidden in a no-change row", value => {const row=priceRow(value);row.action="VERIFY_NO_CHANGE";row.changed_fields.price=false;}],
    ["unconfirmed scope", value => {value.retailer_price_confirmation.confirmed_offer_ids.pop();}],
    ["duplicate confirmation id", value => {value.retailer_price_confirmation.confirmed_offer_ids.push(value.retailer_price_confirmation.confirmed_offer_ids[0]);}],
    ["wrong policy", value => {value.retailer_price_confirmation.policy_fingerprint = "f".repeat(64);}],
    ["wrong mapped fingerprint", value => {value.retailer_price_confirmation.second_mapped_fingerprint = "f".repeat(64);}],
    ["expired proof", value => {value.retailer_price_confirmation.second_captured_at = "2026-01-01T00:00:00Z";}],
    ["reused first capture", value => {value.retailer_price_confirmation.second_captured_at = value.artifact.source_captured_at;}],
    ["unknown extra proof field", value => {value.retailer_price_confirmation.extra_authority = true;}],
    ["NULL retailer binding", value => {value.retailer_price_confirmation.retailer_id = null;}],
    ["frozen retailer", value => {value.artifact.retailer_id = "13";value.artifact.retailer_slug = "predators-gear";value.retailer_price_confirmation.retailer_id = "13";value.retailer_price_confirmation.retailer_slug = "predators-gear";}],
    ["unprepared adapter", value => {value.artifact.retailer_id = "12";value.artifact.retailer_slug = "ebay-uk";value.retailer_price_confirmation.retailer_id = "12";value.retailer_price_confirmation.retailer_slug = "ebay-uk";}],
    ["wrong environment", value => {value.artifact.target_environment = "STAGING";}],
  ]) negative(name, change);
  negative("bad proof seal", value => {value.retailer_price_confirmation.proof_fingerprint = "f".repeat(64);}, {refresh:false});
  negative("bad package seal", value => {value.package_fingerprint = "f".repeat(64);}, {refresh:false});
  const withoutProof = structuredClone(request); delete withoutProof.retailer_price_confirmation; reseal(withoutProof, fixture.engine.canonicalHash);
  assert.notEqual(invoke(withoutProof).status, 0, "unconfirmed wave still blocks");
  assert.notEqual(sql(`set role retailer_catalogue_production_validator;select ${PRIVATE.slice(0, PRIVATE.indexOf('('))}(${quote(request)},${quote(request.retailer_price_confirmation)});`).status, 0, "private overload is inaccessible to callers");
  const sameSession = sql(`set role retailer_catalogue_production_validator;begin read only;select public.retailer_offer_sync_validate_batch_read_only_internal(${quote(request)});select public.retailer_offer_sync_validate_batch_read_only_internal(${quote(withoutProof)});rollback;`);
  assert.notEqual(sameSession.status, 0, "one confirmation never grants subsequent requests authority");
  const pplabsForward = "supabase/migrations/20261213150000_enable_pplabs_confirmed_price_policy.sql";
  const pplabsRollback = "supabase/rollbacks/20261213150000_enable_pplabs_confirmed_price_policy_rollback.sql";
  const pplabsReceipt = require("../docs/retailer-automation/evidence/PPLABS-CONFIRMED-PRICE-PRODUCTION-280-CLOSEOUT-2026-12-14.json");
  const pplabsPending = pplabsReceipt.repository_updates
    .find(({ field }) => field === "PENDING_MIGRATIONS.PRODUCTION").from[0];
  const verifyPplabsPreflight = () => verifySelectedMigrationPreflight(preflightClient, [pplabsPending], path.join(ROOT, "supabase/migrations"));
  assert.deepEqual(await verifyPplabsPreflight(), [{ filename: pplabsPending.filename, result: "PASS", blockers: [] }]);
  const prePplabs = JSON.parse(exec(lineageSql));
  const pplabs = structuredClone(penceRequest);
  pplabs.artifact.retailer_id = "17";
  pplabs.artifact.retailer_slug = "precision-performance-labs";
  pplabs.retailer_price_confirmation.retailer_id = "17";
  pplabs.retailer_price_confirmation.retailer_slug = "precision-performance-labs";
  const pplabsPrice = pplabs.artifact.rows.find(row => row.action === "UPDATE_PRICE");
  pplabsPrice.atomic_plan.offer.values.price = "7.99";
  pplabsPrice.atomic_plan.offer.values.total_price = "7.99";
  pplabs.guardrails.price_anomaly_count = 0;
  reseal(pplabs, fixture.engine.canonicalHash);
  assert.notEqual(invoke(pplabs).status, 0, "the installed cohort does not accept PPLabs");
  exec("insert into public.retailer_catalogue_parent_plans values('10000000-0000-0000-0000-000000000002','PLANNED')");
  await assert.rejects(verifyPplabsPreflight(), error => error.code === "OWNER_WITHDRAWAL_PENDING_CONTROL"
    && error.blockers.length === 1 && error.blockers[0].kind === "CATALOGUE_PARENT" && error.blockers[0].status === "PLANNED");
  assert.match(sql(fs.readFileSync(path.join(ROOT, pplabsForward), "utf8")).stderr, /PPLABS_CONFIRMED_PRICE_ACTIVE_CONTROL/);
  assert.deepEqual(JSON.parse(exec(lineageSql)), prePplabs);
  exec("delete from public.retailer_catalogue_parent_plans");
  load(pplabsForward);
  const qualifiedPplabs = invoke(pplabs);
  assert.equal(qualifiedPplabs.status, 0, qualifiedPplabs.stderr);
  assert.equal(JSON.parse(qualifiedPplabs.stdout.split("\n").find(row => row.trim().startsWith("{"))).business_writes, 0);
  assert.equal(invoke(request).status, 0, "existing profiles keep ordinary price authority");
  const wrongScope = structuredClone(pplabs);
  wrongScope.retailer_price_confirmation.retailer_slug = "gladiator-nutrition";
  reseal(wrongScope, fixture.engine.canonicalHash);
  assert.notEqual(invoke(wrongScope).status, 0);
  load(pplabsRollback);
  assert.deepEqual(JSON.parse(exec(lineageSql)), prePplabs, "PPLabs rollback restores the existing function and privileges");
  assert.notEqual(invoke(pplabs).status, 0);
  assert.equal(exec("select value from public.price_policy_test_sentinel where id=1"), "UNCHANGED");
  assert.equal(exec(`select proacl::text from pg_proc where oid='${PRIVATE}'::regprocedure`), "{postgres=X/postgres}");
  load(ROLLBACK);
  assert.deepEqual(JSON.parse(exec(lineageSql)), originalLineage, "rollback restores exact function bodies, ownership, privileges and settings");
  assert.equal(exec(`select to_regprocedure('${PRIVATE}') is null`), "t");
  assert.notEqual(invoke(request).status, 0, "rollback restores the old rejection");
  assert.equal(exec("select value from public.price_policy_test_sentinel where id=1"), "UNCHANGED");
});


test("PostgreSQL anchors both seasonal price directions to the exact offer and durable series", { timeout: 180000 }, async t => {
  if (run(["version", "--format", "{{.Server.Version}}"]).status !== 0) return t.skip("Docker is required for this isolated integration test");
  const container = `ss-seasonal-price-${crypto.randomBytes(5).toString("hex")}`;
  t.after(() => run(["rm", "--force", container]));
  const start = run(["run", "--detach", "--rm", "--pull=never", "--network", "none", "--name", container,
    "-e", "POSTGRES_HOST_AUTH_METHOD=trust", process.env.PRICE_POLICY_TEST_POSTGRES_IMAGE || "postgres:17-alpine"]);
  assert.equal(start.status, 0, start.stderr);
  const sql = statement => run(["exec", "-i", container, "psql", "-XqAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-f", "-"], statement);
  const exec = statement => {
    const result = sql(statement);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  waitForStablePostgres(() => sql("select 1"));
  exec(fixtureSetup());
  const load = relative => exec(fs.readFileSync(path.join(ROOT, relative), "utf8").replaceAll("\r\n", "\n"));
  load(BASELINE);
  load(FORWARD);
  load("supabase/migrations/20261213150000_enable_pplabs_confirmed_price_policy.sql");
  exec(`
    create table public.retailer_products(id bigint primary key, retailer_id int, product_id bigint,
      product_variant_id bigint, external_product_id text, external_variant_id text);
    create table public.offers(id bigint primary key, retailer_id int, retailer_product_id bigint, product_id bigint,
      product_variant_id bigint, in_stock boolean, last_checked_at timestamptz, price numeric, shipping_cost numeric, total_price numeric, url text);
    create table public.price_history(id bigint primary key, offer_id bigint, identity_series_id bigint, checked_at timestamptz,
      price numeric, shipping_cost numeric, total_price numeric, evidence_status text, currency text, in_stock boolean,
      anomaly_flags text[], source_importer text, source_run_id text, observation_kind text);
    grant select on public.offers, public.retailer_products, public.price_history to retailer_catalogue_production_validator;
    insert into public.retailer_products values (2, 7, 3, 4, 'p', 'v');
    insert into public.offers values (1, 7, 2, 3, 4, true, '2026-12-12T10:00:00Z', 15, 3, 18, null);
    insert into public.price_history values
      (11, 1, 100, '2026-11-12T10:00:00Z', 30, 3, 33, 'proven', 'GBP', true, '{}', 'hb', 'regular-capture', 'daily_confirmation'),
      (12, 1, 100, '2026-12-12T10:00:00Z', 15, 3, 18, 'proven', 'GBP', true, '{}', 'hb', 'sale-capture', 'delivered_price_changed');
  `);
  const { qualifySeasonalPricePair } = require("./lib/retailer-offer-sync/classifier");
  const { bindSeasonalPriceEvidence, readSeasonalPriceAnchors, readSeasonalPriceEvidence } = require("./lib/retailer-offer-sync/seasonal-price-evidence");
  const identity = "a".repeat(64);
  const target = { offer_id: "1", retailer_product_id: "2", external_product_id: "p", external_variant_id: "v",
    source_identity_sha256: identity, price: "15.00", shipping_cost: "3.00", in_stock: true, last_checked_at: "2026-12-12T10:00:00Z" };
  const regular = { external_product_id: "p", external_variant_id: "v", identity_sha256: identity, currency: "GBP",
    price: "30.00", regular_price: "30.00", sale_price: null, shipping_cost: "3.00" };
  const captures = { first_at: "2026-12-13T10:00:00Z", second_at: "2026-12-13T10:01:00Z",
    first_source_fingerprint: "b".repeat(64), second_source_fingerprint: "b".repeat(64) };
  const client = { async query(statement, [requested, retailerId, firstAt, older]) {
    if (retailerId === undefined) {
      const result = exec(`set role retailer_catalogue_production_validator; begin read only;
        select public.validate_retailer_offer_sync_batch_read_only(${quote(JSON.parse(requested))}); rollback;`);
      return { rows: [{ result: JSON.parse(result) }] };
    }
    const result = exec(`set role retailer_catalogue_production_validator; begin read only;
      prepare eligible(jsonb, integer, timestamptz, boolean) as
        select coalesce(jsonb_agg(to_jsonb(e)), '[]') from (${statement}) e;
      execute eligible(${quote(JSON.parse(requested))}, ${retailerId}, '${firstAt}', ${older}); rollback;`);
    return { rows: JSON.parse(result) };
  } };
  const read = (candidate = target, firstQuote = regular, evidence = captures, retailerId = 7,
    clock = "2026-12-13T10:02:00Z", allowReceipts = false) =>
    readSeasonalPriceEvidence(client, retailerId, [candidate], [qualifySeasonalPricePair(candidate, firstQuote, firstQuote)], evidence, clock, allowReceipts);
  const [returnEvidence] = await read();
  assert.equal(returnEvidence.kind, "return-to-regular");
  assert.equal(returnEvidence.current_history_id, "12");
  assert.equal(returnEvidence.regular_history_id, "11");
  assert.equal(returnEvidence.identity_series_id, "100");
  assert.equal(returnEvidence.expires_at, "2026-12-13T10:15:00.000Z");
  const { evidence_sha256, ...observation } = returnEvidence;
  assert.equal(evidence_sha256, require("./lib/retailer-offer-sync/artifacts").fingerprint(observation));
  exec("update public.price_history set anomaly_flags = '{PUBLICATION_BLOCKED}'");
  const witness = qualifySeasonalPricePair(target, regular, regular);
  const anchors = await readSeasonalPriceAnchors(client, 7, [target], [witness], captures.first_at);
  assert.deepEqual(bindSeasonalPriceEvidence(anchors, [witness], captures, "2026-12-13T10:02:00Z"), [returnEvidence]);
  assert.deepEqual(bindSeasonalPriceEvidence(anchors, [{ ...witness, quote_sha256: "e".repeat(64) }], captures,
    "2026-12-13T10:02:00Z"), []);
  exec("update public.price_history set anomaly_flags = '{PUBLICATION_BLOCKED,RAPID_REVERSAL}' where id = 11");
  assert.deepEqual(await read(), []);
  exec("update public.price_history set anomaly_flags = '{}'");
  assert.deepEqual(await read(target, regular, { ...captures, second_at: captures.first_at }), []);
  assert.deepEqual(await read(target, regular, { ...captures, second_at: "2026-12-13T10:02:00.001Z" }), []);
  assert.deepEqual(await read(target, regular, { ...captures, second_source_fingerprint: "missing" }), []);
  assert.deepEqual(await read(target, regular, captures, 7, "2026-12-13T10:15:00Z"), []);
  assert.deepEqual(await read(target, regular, captures, 18), []);
  assert.deepEqual(await read({ ...target, retailer_product_id: "20" }), []);
  assert.deepEqual(await read({ ...target, last_checked_at: "2026-12-12T10:00:00.001Z" }), []);
  const previousRegular = exec("select to_jsonb(h) from public.price_history h where id = 11");
  for (const change of ["identity_series_id = 200", "evidence_status = 'quarantined'", "currency = 'USD'",
    "shipping_cost = 0, total_price = 30", "source_run_id = 'sale-capture'", "checked_at = '2026-08-01'", "in_stock = false"]) {
    exec(`update public.price_history set ${change} where id = 11;`);
    assert.deepEqual(await read(), [], change);
    exec(`delete from public.price_history where id = 11;
      insert into public.price_history select * from jsonb_populate_record(null::public.price_history, ${quote(JSON.parse(previousRegular))});`);
  }
  exec("update public.retailer_products set external_variant_id = 'rebound' where id = 2;");
  assert.deepEqual(await read(), []);
  exec(`update public.retailer_products set external_variant_id = 'v' where id = 2;
    insert into public.price_history values
      (13, 1, 200, '2026-12-12T10:00:00Z', 15, 3, 18, 'proven', 'GBP', true, '{}', 'hb', 'other-series', 'daily_confirmation');`);
  assert.deepEqual(await read(), []);
  exec(`delete from public.price_history where id = 13;
    update public.offers set last_checked_at = '2026-11-12T10:00:00Z', price = 30, total_price = 33 where id = 1;`);
  const [discountEvidence] = await read({ ...target, price: "30.00", last_checked_at: "2026-11-12T10:00:00Z" },
    { ...regular, price: "15.00", sale_price: "15.00" });
  assert.equal(discountEvidence.kind, "discount");
  assert.equal(discountEvidence.current_history_id, "11");
  assert.equal(discountEvidence.regular_history_id, "11");

  exec(`update public.offers set last_checked_at = '2026-12-12T10:00:00Z', price = 15, shipping_cost = 0, total_price = 15 where id = 1;
    update public.price_history set shipping_cost = 0, total_price = price;
    update public.price_history set evidence_status = 'quarantined', anomaly_flags = '{LARGE_PERCENT_CHANGE}' where id = 12;`);
  const noDeliveryTarget = { ...target, shipping_cost: "0.00" };
  const noDeliveryQuote = { ...regular, shipping_cost: "0.00" };
  const [exactHalfPriceReturn] = await read(noDeliveryTarget, noDeliveryQuote);
  assert.equal(exactHalfPriceReturn.current_history_status, "quarantined");
  assert.equal(exactHalfPriceReturn.regular_history_id, "11");
  assert.equal(exec("select evidence_status from public.price_history where id = 12"), "quarantined");
  for (const otherFlag of ["RAPID_REVERSAL", "IDENTITY_SERIES_RESET", "LARGE_ABSOLUTE_CHANGE", "RETURNED_FROM_OOS"]) {
    exec(`update public.price_history set anomaly_flags = '{LARGE_PERCENT_CHANGE,${otherFlag}}' where id = 12;`);
    assert.deepEqual(await read(noDeliveryTarget, noDeliveryQuote), [], otherFlag);
  }
  exec(`update public.price_history set anomaly_flags = '{LARGE_PERCENT_CHANGE}' where id = 12;
    insert into public.price_history values
      (13, 1, 100, '2026-12-01T10:00:00Z', 25, 0, 25, 'proven', 'GBP', true, '{}', 'hb', 'intervening', 'daily_confirmation');`);
  assert.deepEqual(await read(noDeliveryTarget, noDeliveryQuote), []);

  const proposed = "supabase/migrations/20261214023000_validate_mixed_seasonal_price_evidence.sql";
  const rollback = "supabase/rollbacks/20261214023000_validate_mixed_seasonal_price_evidence_rollback.sql";
  const loadSeasonalValidator = file => exec(fs.readFileSync(path.join(ROOT,file),"utf8")
    .split("-- SEASONAL_REGISTRATION_AUTHORITY")[0] + "COMMIT;");
  const lineage = "select prosrc from pg_proc where oid='public.require_retailer_price_confirmation(jsonb,text,text)'::regprocedure";
  const beforeProposal = exec(lineage);
  const fixture = priceWaveFixture({ ordinary: 1, proposed: "33.00" });
  const prepared = await fixture.engine.buildRun("production", fixture.state, null, null, true);
  const priceArtifact = prepared.artifacts.find(artifact => artifact.rows.some(row => row.action === "UPDATE_PRICE"));
  const ordinaryRequest = fixture.engine.fixtureValidationRequest(prepared, priceArtifact);
  const seasonalRequest = structuredClone(ordinaryRequest);
  const changed = seasonalRequest.artifact.rows.find(row => row.action === "UPDATE_PRICE");
  const before = changed.atomic_plan.expected_state.offer, after = changed.atomic_plan.offer.values;
  const delivery = Number(before.shipping_cost);
  Object.assign(before, { price: "15.00", total_price: (15 + delivery).toFixed(2), last_checked_at: "2026-12-04T12:00:00.000Z" });
  Object.assign(after, { price: "30.00", total_price: (30 + delivery).toFixed(2) });
  seasonalRequest.guardrails.price_anomaly_count = 1;
  const decimalLiteral = value => "'" + String(value).replaceAll("'", "''") + "'";
  const ids = { offer_id: String(changed.offer_id), retailer_product_id: String(changed.retailer_product_id),
    external_product_id: String(changed.external_product_id), external_variant_id: String(changed.external_variant_id) };
  const seasonTarget = { ...target, ...ids, last_checked_at: before.last_checked_at, shipping_cost: before.shipping_cost };
  const seasonQuote = { ...regular, external_product_id: ids.external_product_id,
    external_variant_id: ids.external_variant_id, shipping_cost: before.shipping_cost };
  const proof = seasonalRequest.retailer_price_confirmation;
  const seasonCaptures = { first_at: changed.atomic_plan.meta.source_captured_at, second_at: proof.second_captured_at,
    first_source_fingerprint: proof.first_source_fingerprint, second_source_fingerprint: proof.second_source_fingerprint };
  const installedRetailer = seasonalRequest.artifact.retailer_id;
  exec(`create table public.price_observation_producers(retailer_id bigint,retailer_slug text,
    source_importer text,enabled boolean,technically_capable boolean);
    create table public.price_identity_series(id bigint primary key,offer_id bigint,retailer_id bigint,retailer_product_id bigint,
      product_id bigint,product_variant_id bigint,external_product_id text,external_variant_id text,currency text,
      size_value numeric,size_unit text,pack_count int,product_format text,flavour text);
    create table public.products(id bigint primary key,is_active boolean,merged_into_product_id bigint,owner_withdrawal_state text,product_format text);
    create table public.product_variants(id bigint primary key,product_id bigint,is_active boolean,size_value numeric,size_unit text,
      pack_count int,product_format text,flavour_code text,flavour_label text);
    insert into public.price_observation_producers values (${installedRetailer},'gladiator-nutrition','retailer_offer_mixed_batch',true,true);
    insert into public.products values (${before.product_id},true,null,null,'powder');
    insert into public.product_variants values (${before.product_variant_id},${before.product_id},true,500,'g',1,'powder',null,'Vanilla');
    insert into public.price_identity_series values (200,${ids.offer_id},${installedRetailer},${ids.retailer_product_id},
      ${before.product_id},${before.product_variant_id},${decimalLiteral(ids.external_product_id)},${decimalLiteral(ids.external_variant_id)},
      'GBP',500,'g',1,'powder','Vanilla');
    insert into public.retailer_products values (${ids.retailer_product_id},${installedRetailer},${before.product_id},${before.product_variant_id},
      ${decimalLiteral(ids.external_product_id)},${decimalLiteral(ids.external_variant_id)});
    insert into public.offers values (${ids.offer_id},${installedRetailer},${ids.retailer_product_id},${before.product_id},${before.product_variant_id},true,
      ${decimalLiteral(before.last_checked_at)},15,${delivery},${before.total_price},${decimalLiteral(before.url)});
    insert into public.price_history values
      (20,${ids.offer_id},200,${decimalLiteral(before.last_checked_at)}::timestamptz-interval '1 day',30,${delivery},${after.total_price},
       'proven','GBP',true,'{}','retailer_offer_mixed_batch','verified-regular','daily_confirmation'),
      (21,${ids.offer_id},200,${decimalLiteral(before.last_checked_at)},15,${delivery},${before.total_price},
       'proven','GBP',true,'{}','retailer_offer_mixed_batch','verified-promotion','delivered_price_changed');`);
  proof.seasonal_price_evidence = await read(seasonTarget, seasonQuote, seasonCaptures, installedRetailer, new Date());
  assert.equal(proof.seasonal_price_evidence.length, 1);
  const hash = fixture.engine.canonicalHash;
  reseal(seasonalRequest, hash);
  const invoke = request => sql(`set role retailer_catalogue_production_validator;begin read only;
    select public.retailer_offer_sync_validate_batch_read_only_internal(${quote(request)});rollback;`);
  assert.notEqual(invoke(seasonalRequest).status, 0, "installed proof keeps the common price limit");
  loadSeasonalValidator(proposed);
  const accepted = invoke(seasonalRequest);
  assert.equal(accepted.status, 0, accepted.stderr);
  const result = JSON.parse(accepted.stdout.split("\n").find(row => row.trim().startsWith("{")));
  assert.equal(result.business_writes, 0);
  assert.equal(result.control_writes, 0);
  assert.equal(invoke(ordinaryRequest).status, 0);
  // H&B's producer marks these observations as publication-blocked.
  exec("update public.price_history set anomaly_flags = '{PUBLICATION_BLOCKED}' where id in (20, 21)");
  const blockedPublication = invoke(seasonalRequest);
  assert.equal(blockedPublication.status, 0, blockedPublication.stderr);
  assert.equal(exec("select count(*) from public.price_history where id in (20, 21) and anomaly_flags = '{PUBLICATION_BLOCKED}'"), "2");
  exec("update public.price_history set anomaly_flags = '{PUBLICATION_BLOCKED,RAPID_REVERSAL}' where id = 20");
  assert.notEqual(invoke(seasonalRequest).status, 0, "publication block cannot mask a disqualifying price anomaly");
  exec("update public.price_history set anomaly_flags = '{}' where id in (20, 21)");
  for (const alteration of [
    { regular_history_id:"999" }, { regular_pence:3100 }, { retailer_product_id:"0" },
    { expires_at:"2026-01-01T00:00:00Z" }, { expires_at:new Date(Date.now()+30*60_000).toISOString() },
  ]) {
    const changed = structuredClone(seasonalRequest);
    const item = { ...changed.retailer_price_confirmation.seasonal_price_evidence[0], ...alteration };
    delete item.evidence_sha256;
    changed.retailer_price_confirmation.seasonal_price_evidence=[{ ...item,evidence_sha256:hash(item) }];
    assert.notEqual(invoke(reseal(changed,hash)).status, 0, JSON.stringify(alteration));
  }

  const receiptMigration = "supabase/migrations/20261214190000_enable_receipt_backed_seasonal_anchors.sql";
  const receiptRollback = "supabase/rollbacks/20261214190000_enable_receipt_backed_seasonal_anchors_rollback.sql";
  const wrapper = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261006170000_add_automation_review_owner_decision_validation.sql"), "utf8");
  exec(wrapper.slice(wrapper.indexOf("create or replace function public.validate_retailer_offer_sync_batch_read_only(p_request jsonb)")).replace(/commit;\s*$/i,""));
  const parentId = "e13f7709-d777-4401-b09b-ab263431cf19";
  const childId = "6cf66bbb-617a-402f-bdac-fb69ae88afd4";
  const runId = "7854ff27-aaa1-49c0-8e55-733518e80e94";
  const approvalId = "3f529d8b-3000-47d8-bf99-2f48bc260339";
  const receiptId = "a6d0637c-dffe-442a-8d65-4a337b919d6a";
  const priorTime = "2026-12-04T09:00:00.000Z";
  exec(`
    alter table public.retailer_catalogue_parent_plans add column retailer_id bigint,
      add column target_environment text, add column source_captured_at timestamptz;
    create table public.retailer_catalogue_child_plans(id uuid primary key,parent_plan_id uuid,retailer_id bigint,status text);
    create table public.retailer_catalogue_apply_runs(id uuid primary key,child_plan_id uuid,parent_plan_id uuid,
      retailer_id bigint,target_environment text,run_type text,status text);
    create table public.retailer_offer_sync_batch_approvals(id uuid primary key,child_plan_id uuid,consumed_at timestamptz,
      execution_fingerprint text,artifact_fingerprint text,approved_manifest jsonb);
    create table public.retailer_catalogue_production_recovery_manifests(id uuid primary key,child_plan_id uuid,
      status text,recovered_at timestamptz,ownership jsonb,apply_run_id uuid,package_id uuid,execution_fingerprint text,
      mixed_batch_artifact_fingerprint text,mixed_batch_applied_state jsonb,mixed_batch_before_state jsonb);
    create function public.retailer_offer_sync_row_state(p_offer_id bigint) returns jsonb language sql stable
      as $$select jsonb_build_object('offer_id',o.id::text,'retailer_product_id',o.retailer_product_id::text,
        'price',o.price,'shipping_cost',o.shipping_cost,'total_price',o.total_price,'in_stock',o.in_stock,
        'offer_url',o.url,'last_checked_at',o.last_checked_at) from public.offers o where o.id=p_offer_id$$;
    insert into public.retailer_catalogue_parent_plans values ('${parentId}','COMPLETED',${installedRetailer},'PRODUCTION','${before.last_checked_at}');
    insert into public.retailer_catalogue_child_plans values ('${childId}','${parentId}',${installedRetailer},'APPLIED');
    insert into public.retailer_catalogue_apply_runs values ('${runId}','${childId}','${parentId}',${installedRetailer},'PRODUCTION','APPLY','SUCCEEDED');
    insert into public.retailer_offer_sync_batch_approvals values ('${approvalId}','${childId}',now(),'execution','artifact',
      jsonb_build_object('source_captured_at','${before.last_checked_at}'));
    insert into public.retailer_catalogue_production_recovery_manifests
      select '${receiptId}','${childId}','READY',null,'{"kind":"MIXED_EXISTING_OFFER_UPDATE"}','${runId}','${approvalId}','execution','artifact',
        jsonb_build_array(state),jsonb_build_array(state||jsonb_build_object('last_checked_at','${priorTime}'))
      from public.retailer_offer_sync_row_state(${ids.offer_id}) state;
    update public.price_history set checked_at='${priorTime}' where id=21;
  `);
  assert.deepEqual(await read(seasonTarget, seasonQuote, seasonCaptures, installedRetailer, new Date()), []);
  const receiptLineage = exec(lineage);
  exec("alter default privileges in schema public grant execute on functions to anon,authenticated,service_role");
  load(receiptMigration);
  assert.equal(exec(`select bool_or(has_function_privilege(actor,'public.retailer_offer_sync_seasonal_receipts(bigint,jsonb)','EXECUTE'))
    from unnest(array['anon','authenticated','service_role','retailer_catalogue_production_validator']) roles(actor)`), "f");
  const probe = () => read(seasonTarget, seasonQuote, seasonCaptures, installedRetailer, new Date(), true);
  proof.seasonal_price_evidence = await probe();
  assert.equal(proof.seasonal_price_evidence[0]?.receipt_id, receiptId);
  assert.equal(proof.seasonal_price_evidence[0].regular_history_id, "20");
  const receiptRequest = reseal(seasonalRequest, hash);
  const acceptedReceipt = invoke(receiptRequest);
  assert.equal(acceptedReceipt.status, 0, acceptedReceipt.stderr);
  const direct = sql("set role retailer_catalogue_production_validator; select * from public.retailer_offer_sync_seasonal_receipts(15,'[]');");
  assert.match(direct.stderr, /permission denied/);
  for (const [breakReceipt, restoreReceipt] of [
    ["update public.retailer_catalogue_production_recovery_manifests set status='RECOVERED'", "update public.retailer_catalogue_production_recovery_manifests set status='READY'"],
    ["update public.retailer_offer_sync_batch_approvals set consumed_at=null", "update public.retailer_offer_sync_batch_approvals set consumed_at=now()"],
    ["update public.retailer_products set external_variant_id='changed'", `update public.retailer_products set external_variant_id=${decimalLiteral(ids.external_variant_id)} where id=${ids.retailer_product_id}`],
    ["update public.price_history set checked_at=checked_at+interval '1 hour' where id=21", `update public.price_history set checked_at='${priorTime}' where id=21`],
  ]) {
    exec(breakReceipt);
    assert.deepEqual(await probe(), [], breakReceipt);
    assert.notEqual(invoke(receiptRequest).status, 0, breakReceipt);
    exec(restoreReceipt);
  }
  load(receiptRollback);
  assert.equal(exec(lineage), receiptLineage);
  assert.notEqual(invoke(receiptRequest).status, 0);
  exec(`update public.price_history set checked_at='${before.last_checked_at}' where id=21`);
  proof.seasonal_price_evidence = await read(seasonTarget, seasonQuote, seasonCaptures, installedRetailer, new Date());
  reseal(seasonalRequest,hash);
  assert.equal(invoke(seasonalRequest).status,0);

  exec("update public.price_observation_producers set enabled=false");
  assert.notEqual(invoke(seasonalRequest).status, 0, "disabled observation producer");
  exec("update public.price_observation_producers set enabled=true; update public.product_variants set pack_count=2");
  assert.notEqual(invoke(seasonalRequest).status, 0, "product repackaged after the archived price");
  exec("update public.product_variants set pack_count=1; update public.price_history set identity_series_id=201 where id=20");
  assert.notEqual(invoke(seasonalRequest).status, 0, "price history from another identity");
  assert.equal(exec(`select price from public.offers where id=${ids.offer_id}`), "15");
  loadSeasonalValidator(rollback);
  assert.equal(exec(lineage),beforeProposal);
  assert.notEqual(invoke(seasonalRequest).status, 0, "rollback restores the common threshold");
});

test("H&B85 policy preserves trusted scope, exact ledger transition and reversible shared validation", {timeout:180000}, async t=>{
  if(run(["version","--format","{{.Server.Version}}"] ).status!==0)return t.skip("Docker is required for this isolated integration test");
  const container="ss-hb-policy-"+crypto.randomBytes(5).toString("hex");
  t.after(()=>run(["rm","--force",container]));
  const start=run(["run","--detach","--rm","--pull=never","--network","none","--name",container,"-e","POSTGRES_HOST_AUTH_METHOD=trust","-v",ROOT.replaceAll("\\","/")+":/workspace:ro",process.env.PRICE_POLICY_TEST_POSTGRES_IMAGE||"postgres:17-alpine"]);
  assert.equal(start.status,0,start.stderr);
  const sql=statement=>run(["exec","-i",container,"psql","-X","--no-psqlrc","-v","ON_ERROR_STOP=1","-U","postgres","-d","postgres","-tA","-f","-"],statement);
  const exec=statement=>{const r=sql(statement);assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
  waitForStablePostgres(()=>sql("select 1"));
  const load=file=>exec(fs.readFileSync(path.join(ROOT,file),"utf8").replaceAll("\r\n","\n"));
  exec(fixtureSetup());load(BASELINE);load(FORWARD);
  const hb=require("./test-fixtures/holland-barrett");
  const {migrationLedgerDocument}=require("./lib/retailer-snapshot/staging-execution-contract");
  const {canonicalHash}=require("./fit-house-offer-refresh");
  const {before,after}=hb.historicalMigrationBindings();
  const {versions:current,fingerprint:oldFp}=before;
  const {versions:next,fingerprint:newFp}=after;
  const identifier=next.at(-1);
  const oldLedger=migrationLedgerDocument(current,"PRODUCTION"),newLedger=migrationLedgerDocument(next,"PRODUCTION");
  exec("create table public.hb_policy_test_ledger(value jsonb);insert into public.hb_policy_test_ledger values("+quote(oldLedger)+");create function public.retailer_catalogue_actual_migration_ledger() returns jsonb language sql stable as $$select value from public.hb_policy_test_ledger$$;");
  const initial=fs.readFileSync(path.join(ROOT,"supabase/migrations/20260719100000_add_production_retailer_sync_enablement.sql"),"utf8").replaceAll("\r\n","\n");
  exec("drop function public.retailer_catalogue_assert_migration_ledger(jsonb,text);"); // Replace the transport double only, inside this disposable database.
  exec(initial.slice(initial.indexOf("create or replace function public.retailer_catalogue_assert_migration_ledger("),initial.indexOf("create or replace function public.retailer_catalogue_business_counts(")));
  exec("revoke all on function public.retailer_catalogue_assert_migration_ledger(jsonb,text) from public,anon,authenticated,service_role,retailer_catalogue_production_validator,retailer_catalogue_production_approver,retailer_catalogue_production_executor;");
  exec("create function public.retailer_catalogue_raise(code text,message text,detail jsonb) returns void language sql as $$select public.retailer_catalogue_raise(code,message)$$;");
  // Existing nested parent/child approval mechanics have their own integration
  // suite. Here the captured real outer approval and ledger guards are exercised.
  exec(`alter table public.retailer_catalogue_parent_plans add column parent_plan_fingerprint text,add column target_environment text,add column audit_log jsonb,add column child_manifest jsonb,add column approval_id uuid,add column approval_expires_at timestamptz;
    create table public.retailer_catalogue_child_plans(id uuid primary key,parent_plan_id uuid,parent_plan_fingerprint text,child_plan_fingerprint text,retailer_id bigint,target_environment text,source_snapshot_fingerprint text,adapter_fingerprint text,policy_fingerprint text,code_commit text,expected_state_fingerprint text,expected_deltas jsonb,plan_json jsonb,status text,batch_index integer,batch_count integer,record_ids jsonb);
    create table public.retailer_offer_sync_batch_approvals(id uuid default gen_random_uuid(),child_plan_id uuid,artifact_fingerprint text,execution_fingerprint text,target_environment text,project_ref text,database_identity text,expected_migration_versions jsonb,expected_migration_fingerprint text,migration_fingerprint_algorithm text,migration_fingerprint_version text,approved_manifest jsonb,expected_deltas jsonb,approved_by text,expires_at timestamptz,consumed_at timestamptz,result jsonb);
    create table public.retailer_catalogue_production_fixture_approvals(id uuid default gen_random_uuid(),package_id uuid,package_fingerprint text,fixture_id text,fixture_fingerprint text,fixture_build_commit text,project_ref text,database_identity text,migration_ledger_fingerprint text,expected_migration_identifiers jsonb,source_snapshot_fingerprint text,canonical_snapshot_fingerprint text,adapter_fingerprint text,policy_fingerprint text,code_commit text,canonical_decisions jsonb,approved_by text,expires_at timestamptz);
    create function public.approve_retailer_catalogue_parent_plan(uuid,text,text,timestamptz) returns jsonb language sql as $$select jsonb_build_object('approval_id','10000000-0000-0000-0000-000000000002')$$;
    create function public.approve_retailer_catalogue_child_plan(uuid,uuid,text,text,timestamptz) returns jsonb language sql as $$select jsonb_build_object('approval_id','10000000-0000-0000-0000-000000000003')$$;
    `);
  exec(initial.slice(initial.indexOf("create or replace function public.retailer_catalogue_production_package_fingerprint("),initial.indexOf("create or replace function public.retailer_catalogue_production_request_fingerprint(")));
  load("scripts/test-fixtures/retailer-ledger-approval-before-hb.sql");
  exec("create table public.retailers(id bigint primary key,slug text,website text);insert into public.retailers values(16,'holland-barrett','https://www.hollandandbarrett.com'),(15,'gladiator-nutrition','https://gladiatornutrition.co.uk');create table public.offers(id bigint primary key,retailer_id bigint);");
  exec("create function public.retailer_offer_sync_parent_profiles() returns table(retailer_id bigint,retailer_slug text,required_manifest_sha256 text) language sql immutable as $$values(16::bigint,'holland-barrett'::text,'6c0ca5ee3bba035671ef587de2b9d08ae0a96402f1364e88e413b71f73cea3b8'::text)$$;");
  const manifest=require("../config/retailers/holland-barrett-existing-offer-manifest.json");
  exec("insert into public.offers values"+manifest.rows.map(x=>"("+x.offer_id+",16)").join(",")+";");
  const source=hb.snapshot();source.products.length=4258;source.source_variants.length=4258;
  const built=await hb.build(t, source);
  const request=built.engine.fixtureValidationRequest(built.run,built.run.artifacts[0]);
  // These synthetic packages model old code even after the repository closes ledger276.
  function bindLedger(value,{versions,fingerprint}){value.artifact.expected_migration_versions=versions;value.artifact.expected_migration_fingerprint=fingerprint;value.expected_migration_versions=versions;value.expected_migration_fingerprint=fingerprint;return reseal(value,built.engine.canonicalHash);}
  bindLedger(request,before);
  const invoke=value=>sql("set role retailer_catalogue_production_validator;begin read only;select public.retailer_offer_sync_validate_batch_read_only_internal("+quote(value)+");rollback;");
  const oldProfile=structuredClone(require("../config/retailers/holland-barrett-offer-sync.json"));
  oldProfile.source_baseline.minimum_count_ratio=.9;oldProfile.guardrails.full_snapshot_minimum_source_count_ratio=.9;
  const oldEngine=hb.loadEngine(t, hb.snapshot(),{}, {
    "./lib/retailer-offer-sync/mixed-refresh-profiles": { sharedRunnerProfile: () => oldProfile },
  });
  const oldRun=await oldEngine.buildRun("production",built.state,null,null,true);
  const oldRequest=bindLedger(oldEngine.fixtureValidationRequest(oldRun,oldRun.artifacts[0]),before);
  const oldValidation=invoke(oldRequest);
  assert.equal(oldValidation.status,0,"old H&B90 code/contract works before migration: "+oldValidation.stderr);
  assert.notEqual(invoke(request).status,0,"the pre-migration SQL rejects85percent");
  const hbForward="supabase/proposals/"+identifier+".sql",hbRollback="supabase/rollbacks/"+identifier+"_rollback.sql";
  const signatures="('public.retailer_catalogue_assert_migration_ledger(jsonb,text)'::regprocedure,'public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb)'::regprocedure,'public.retailer_catalogue_assert_migration_ledger_for_child(jsonb,text,uuid)'::regprocedure,'public.retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)'::regprocedure,'public.retailer_catalogue_production_approve_fixture_internal(jsonb)'::regprocedure)";
  const lineage="select jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,'body',p.prosrc,'owner',p.proowner,'acl',p.proacl,'definer',p.prosecdef,'volatility',p.provolatile,'config',p.proconfig) order by p.oid::regprocedure::text) from pg_proc p where p.oid in "+signatures;
  const original=JSON.parse(exec(lineage));
  exec("insert into public.retailer_catalogue_parent_plans(id,status) values('10000000-0000-0000-0000-000000000001','PLANNED');");
  const blocked=sql(fs.readFileSync(path.join(ROOT,hbForward),"utf8"));assert.notEqual(blocked.status,0);assert.match(blocked.stderr,/HB_SOURCE_POLICY_ACTIVE_CONTROL/);
  assert.deepEqual(JSON.parse(exec(lineage)),original,"blocked migration changes no function");
  exec("delete from public.retailer_catalogue_parent_plans;");
  load(hbForward);
  assert.equal(invoke(request).status,0,"approved H&B85 works with the old275 ledger during rollout");
  exec("update public.hb_policy_test_ledger set value="+quote(newLedger));
  assert.equal(invoke(request).status,0,"old sealed275 request works against the exact reviewed276 contract");
  assert.equal(invoke(oldRequest).status,0,"old H&B90 code/contract remains valid with new SQL and ledger276");
  const childLedger=(versions,fp)=>sql("select public.retailer_catalogue_assert_migration_ledger_for_child("+quote(versions)+",'"+fp+"','10000000-0000-0000-0000-000000000004')");
  assert.equal(childLedger(current,oldFp).stdout.trim(),newFp,"the child guard delegates the same exact compatibility pair and reports actual276");
  assert.notEqual(childLedger(current,'f'.repeat(64)).status,0,"child guard cannot bypass a forged binding");
  const parentId="10000000-0000-0000-0000-000000000004",childId="10000000-0000-0000-0000-000000000005";
  const parentFp="a".repeat(64),artifact=request.artifact;
  exec("insert into public.retailer_catalogue_parent_plans(id,status,parent_plan_fingerprint) values('"+parentId+"','PLANNED','"+parentFp+"');insert into public.retailer_catalogue_child_plans select '"+childId+"','"+parentId+"','"+parentFp+"',value->>'artifact_fingerprint',(value->>'retailer_id')::bigint,value->>'target_environment',value->>'source_snapshot_fingerprint',value->>'adapter_fingerprint',value->>'policy_fingerprint',value->>'code_commit',value->>'expected_state_fingerprint',value->'expected_deltas',value,'PLANNED',0,1,'[]'::jsonb from (select "+quote(artifact)+" value) source;");
  const execution=canonicalHash({child_plan_id:childId,artifact_fingerprint:artifact.artifact_fingerprint,target_environment:"PRODUCTION",project_ref:artifact.target_project_ref,database_identity:artifact.target_database_identity,expected_migration_versions:current,expected_migration_fingerprint:oldFp,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1"});
  const approval={schema_version:1,child_plan_id:childId,parent_plan_fingerprint:parentFp,child_plan_fingerprint:artifact.artifact_fingerprint,artifact,execution_fingerprint:execution,expected_migration_versions:current,expected_migration_fingerprint:oldFp,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",approved_by:"isolated-authorized-operator",expires_at:new Date(Date.now()+600000).toISOString(),production_project_ref:artifact.target_project_ref,production_database_identity:artifact.target_database_identity};
  const approved=JSON.parse(exec("select public.retailer_offer_sync_approve_batch_unreviewed_internal("+quote(approval)+")"));
  assert.equal(approved.actual_migration_fingerprint,newFp);
  assert.equal(exec("select expected_migration_fingerprint from public.retailer_offer_sync_batch_approvals"),oldFp,"approval retains the sealed producer binding used by execute/replay");
  exec("update public.retailer_offer_sync_batch_approvals set consumed_at=now(),result='{}'::jsonb");
  const executeRequest={schema_version:1,approval_id:approved.approval_id,execution_fingerprint:execution,expected_migration_versions:current,expected_migration_fingerprint:oldFp,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",production_project_ref:artifact.target_project_ref,production_database_identity:artifact.target_database_identity,requested_at:new Date().toISOString(),explicit_allow:true};
  const replay=JSON.parse(exec("select public.retailer_offer_sync_execute_batch_unreviewed_internal("+quote(executeRequest)+")"));
  assert.equal(replay.code,"RSBI_REPLAY_BLOCKED");assert.equal(replay.business_writes,0,"real unchanged executor accepts the old binding and prevents replay writes");
  const forgedExecution={...executeRequest,expected_migration_fingerprint:newFp};assert.notEqual(sql("select public.retailer_offer_sync_execute_batch_unreviewed_internal("+quote(forgedExecution)+")").status,0,"client cannot replace an immutable binding even with the actual database fingerprint");
  exec("delete from public.retailer_offer_sync_batch_approvals;delete from public.retailer_catalogue_child_plans;delete from public.retailer_catalogue_parent_plans;");
  const fixtureApproval={schema_version:1,package_id:parentId,package_fingerprint:null,target_environment:"PRODUCTION",production_project_ref:artifact.target_project_ref,production_database_identity:artifact.target_database_identity,fixture_id:"jons-production-canary-real-10-v1-20260717",fixture_fingerprint:"2c62a82c169ee20fab8a86c125423aa50b2d9613283907c408726d4ed89981f5",fixture_build_commit:"a".repeat(40),source_snapshot_fingerprint:artifact.source_snapshot_fingerprint,canonical_snapshot_fingerprint:"a".repeat(64),adapter_fingerprint:artifact.adapter_fingerprint,policy_fingerprint:artifact.policy_fingerprint,code_commit:artifact.code_commit,expected_migration_identifiers:current,expected_migration_ledger_fingerprint:oldFp,canonical_decisions:{50844992602450:"APPROVE_SIMPLE_CANONICAL",53951719768402:"APPROVE_SIMPLE_CANONICAL",51935656018258:{product_id:"91",variant_id:"39"}},approved_by:"isolated-authorized-operator",expires_at:new Date(Date.now()+600000).toISOString()};
  const packageCore={...fixtureApproval};for(const k of ['canonical_decisions','approved_by','expires_at'])delete packageCore[k];fixtureApproval.package_fingerprint=canonicalHash(packageCore);
  const fixtureApproved=JSON.parse(exec("select public.retailer_catalogue_production_approve_fixture_internal("+quote(fixtureApproval)+")"));assert.equal(fixtureApproved.actual_migration_ledger_fingerprint,newFp);
  assert.equal(exec("select migration_ledger_fingerprint from public.retailer_catalogue_production_fixture_approvals"),oldFp,"fixture approval preserves its immutable expected contract too");
  const penceSource=structuredClone(source),penceState={records:hb.records(),counts:built.state.counts};
  penceState.records[0].offer.price="6.40";penceState.records[0].offer.total_price="9.89";
  penceSource.source_variants[0].price="7.99";penceSource.source_variants[0].total_price="11.48";
  const penceEngine=hb.loadEngine(t, penceSource),penceRun=await penceEngine.buildRun("production",penceState,null,null,true);
  const penceArtifact=penceRun.artifacts.find(x=>x.rows.some(row=>row.action==="UPDATE_PRICE"));
  const penceRequest=bindLedger(penceEngine.fixtureValidationRequest(penceRun,penceArtifact),after);
  assert.equal(penceRequest.retailer_price_confirmation.kind,"retailer-two-capture-price-confirmation-v3");
  const confirmedPence=invoke(penceRequest);
  assert.equal(confirmedPence.status,0,"confirmed-price H&B85: "+confirmedPence.stderr);
  const wrongPence=structuredClone(penceRequest);wrongPence.guardrails.price_anomaly_count=1;reseal(wrongPence,canonicalHash);
  const wrongMetrics=invoke(wrongPence);assert.notEqual(wrongMetrics.status,0);assert.match(wrongMetrics.stderr,/RSBI_EXPECTED_STATE_MISMATCH/);
  const ledgerCall=(versions,fp)=>sql("select public.retailer_catalogue_assert_migration_ledger("+quote(versions)+",'"+fp+"')");
  assert.equal(ledgerCall(current,oldFp).status,0);assert.equal(ledgerCall(next,newFp).status,0);
  for(const [versions,fp] of [[current,"f".repeat(64)],[current.slice(1),oldFp],[next,oldFp],[current,newFp]])assert.notEqual(ledgerCall(versions,fp).status,0,"only the exact reviewed pair is compatible");
  const future=[...next,"20261209090000_unreviewed_test_change"];
  exec("update public.hb_policy_test_ledger set value="+quote(migrationLedgerDocument(future,"PRODUCTION")));
  assert.notEqual(ledgerCall(current,oldFp).status,0,"future ledgers do not inherit compatibility");
  exec("update public.hb_policy_test_ledger set value="+quote(newLedger));
  function negative(name,mutate){const r=structuredClone(request);mutate(r);reseal(r,canonicalHash);const rejected=invoke(r);assert.notEqual(rejected.status,0,name);assert.match(rejected.stderr,/RSBI_|invalid input/,name);}
  negative("below85",r=>{r.guardrails.source_product_count=4022;});
  negative("a caller cannot lower the approved minimum",r=>{r.guardrails.limits.minimum_source_count_ratio="0.84";});
  negative("a caller cannot replace the approved4732 baseline",r=>{r.guardrails.previous_source_product_count=4000;});
  negative("unknown source count cannot bypass completeness",r=>{r.guardrails.source_product_count=null;});
  negative("unknown source minimum cannot bypass completeness",r=>{r.guardrails.limits.minimum_source_count_ratio=null;});
  const atBoundary=structuredClone(request);atBoundary.guardrails.source_product_count=4023;reseal(atBoundary,canonicalHash);assert.equal(invoke(atBoundary).status,0);
  negative("unapproved policy",r=>{r.artifact.policy_fingerprint="f".repeat(64);r.guardrails.policy_fingerprint="f".repeat(64);});
  negative("wrong slug",r=>{r.artifact.retailer_slug="gladiator-nutrition";});
  negative("another retailer cannot borrow the H&B policy",r=>{r.artifact.retailer_id="15";r.artifact.retailer_slug="gladiator-nutrition";});
  negative("unknown retailer",r=>{r.artifact.retailer_id="999";});
  negative("forged price metric",r=>{r.guardrails.price_anomaly_count=1;});
  negative("source allowance cannot relax stock limits",r=>{r.guardrails.limits.maximum_total_oos_ratio="1";});
  negative("source allowance cannot relax changed-row limits",r=>{r.guardrails.limits.maximum_changed_record_ratio="1";});
  negative("source allowance cannot relax mass-price limits",r=>{r.guardrails.limits.mass_price_change_ratio="2";});
  const offerId=request.artifact.rows[0].offer_id;
  exec("update public.offers set retailer_id=15 where id="+offerId);
  assert.notEqual(invoke(request).status,0,"client labels cannot override database offer ownership");
  exec("update public.offers set retailer_id=16 where id="+offerId);
  exec("update public.retailers set website='https://untrusted.test' where id=16");
  assert.notEqual(invoke(request).status,0,"trusted retailer identity must match");
  exec("update public.retailers set website='https://www.hollandandbarrett.com' where id=16");
  const gla=priceWaveFixture({ordinary:0}),gRun=await gla.engine.buildRun("production",gla.state,null,null,true);
  const other=bindLedger(gla.engine.fixtureValidationRequest(gRun,gRun.artifacts[0]),after);
  assert.equal(invoke(other).status,0,"old unaffected profile/contract retains behavior");
  other.guardrails.limits.minimum_source_count_ratio="0.85";reseal(other,canonicalHash);assert.notEqual(invoke(other).status,0,"other profiles retain90percent");
  const nextRequest=structuredClone(request);nextRequest.artifact.expected_migration_versions=next;nextRequest.artifact.expected_migration_fingerprint=newFp;nextRequest.expected_migration_versions=next;nextRequest.expected_migration_fingerprint=newFp;reseal(nextRequest,canonicalHash);assert.equal(invoke(nextRequest).status,0,"new276 contract works on276");
  assert.equal(exec("select value from public.price_policy_test_sentinel where id=1"),"UNCHANGED");
  load(hbRollback);assert.deepEqual(JSON.parse(exec(lineage)),original,"rollback preserves bodies, ACL, owner and security settings exactly");
  exec("update public.hb_policy_test_ledger set value="+quote(oldLedger));
  assert.notEqual(invoke(request).status,0,"rollback restores rejection of85percent");
});

test("H&B retained-source native276 replay covers registration approval execution postflight and idempotency", { timeout: 600000 }, async t => {
  const fixture = process.env.HB_NATIVE_REPLAY_FIXTURE;
  const archive = process.env.HB_NATIVE_REPLAY_ARCHIVE;
  if (!fixture || !archive) return t.skip("Retained native-schema276 and failed-run source archives are required for this artifact-bound replay");
  const { restoreNativeReplayFixture, runNativeReplay } = require("./test-fixtures/holland-barrett-native-replay");
  const held = require("../docs/retailer-automation/evidence/HB-RECOVERY-BLOCK-2026-12-08.json").classification.violations;
  const proposedProducer = fs.readFileSync(path.join(ROOT, "supabase/migrations/20261213203000_enable_holland_barrett_price_observations.sql"), "utf8");
  const disableProducer = fs.readFileSync(path.join(ROOT, "supabase/rollbacks/20261213203000_enable_holland_barrett_price_observations_rollback.sql"), "utf8");
  const recorderMetadata = `
    select jsonb_build_object('oid', p.oid, 'owner', p.proowner, 'definer', p.prosecdef,
      'acl', p.proacl, 'settings', p.proconfig,
      'body_sha256', encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex'))
    from pg_proc p where p.oid = to_regprocedure('public.record_identity_proven_price_observation(bigint,text,text,text,bigint)')`;
  for (const enableObservations of [false, true]) {
    await t.test(enableObservations ? "approved refresh records exact variant evidence" : "released baseline", async scenario => {
      const outputDirectory = path.join(ROOT, "tmp", "hb-native-replay-" + crypto.randomBytes(5).toString("hex"));
      const local = await restoreNativeReplayFixture({
        schemaFile: path.join(fixture, "native-schema.sql"),
        contextFile: path.join(fixture, "native-context.json"),
        onContainerCreated: name => scenario.after(() => run(["rm", "--force", name])),
      });
      let recorderBefore;
      const replay = await runNativeReplay({ container: local.name, archiveDirectory: archive, outputDirectory,
        afterSeed: enableObservations ? exec => {
          recorderBefore = JSON.parse(exec(recorderMetadata));
          exec(proposedProducer);
          const recorderAfter = JSON.parse(exec(recorderMetadata));
          assert.deepEqual(recorderAfter, { ...recorderBefore, body_sha256: "8a7cbf3b4b01b1ee0d210f76519749b944ae0a0c80298f3ad4069845b68b705b" });
        } : undefined });
      assert.equal(replay.summary.result, "PASS");
      assert(replay.summary.refreshed > 0);
      assert.equal(replay.summary.refreshed + replay.summary.quarantined, 219);
      for (const row of held) {
        assert(!replay.preflight.result.execution_offer_ids.includes(row.offer_id));
        assert(replay.preflight.result.review_rows.some(review => review.offer_id === row.offer_id && review.reason === "HARD_PRICE_ANOMALY"));
      }
      if (enableObservations) {
        const countProven = `select count(*) from public.price_history h join public.price_identity_series s
          on h.identity_series_id=s.id where s.retailer_id=16 and h.evidence_status='proven'`;
        const internalProven = countProven + " and h.anomaly_flags = array['PUBLICATION_BLOCKED']::text[]";
        const availableToCharts = countProven + " and h.anomaly_flags = '{}'::text[]";
        assert.equal(Number(replay.exec(countProven)), 75);
        assert.equal(Number(replay.exec(internalProven)), 75);
        assert.equal(Number(replay.exec(availableToCharts)), 0);
        assert.equal(replay.exec("select public_use from public.price_observation_producers where retailer_id=16"), "blocked");
        replay.exec(disableProducer);
        assert.equal(replay.exec("select enabled from public.price_observation_producers where retailer_id=16"), "f");
        assert.deepEqual(JSON.parse(replay.exec(recorderMetadata)), recorderBefore);
        assert.equal(Number(replay.exec(internalProven)), 75);
        assert.equal(Number(replay.exec(availableToCharts)), 0);
        scenario.diagnostic("75 proven H&B observations retained after exact recorder rollback, zero eligible for public charts");
      }
      scenario.diagnostic(JSON.stringify({ outputDirectory, ...replay.summary }));
    });
  }
});

async function replayHbRegistration(t, confirmedPriceRegistration) {
  const fixture = process.env.HB_NATIVE_REPLAY_FIXTURE;
  const archive = process.env.HB_NATIVE_REPLAY_ARCHIVE;
  if (!fixture || !archive) return t.skip("Retained native-schema276 and failed-run source archives are required for this artifact-bound replay");
  const { restoreNativeReplayFixture, runNativeReplay } = require("./test-fixtures/holland-barrett-native-replay");
  const outputDirectory = path.join(ROOT, "tmp", "hb-native-replay-" + crypto.randomBytes(5).toString("hex"));
  const local = await restoreNativeReplayFixture({
    schemaFile: path.join(fixture, "native-schema.sql"),
    contextFile: path.join(fixture, "native-context.json"),
    onContainerCreated: name => t.after(() => run(["rm", "--force", name])),
  });
  const nativeSql = statement => {
    const result = run(["exec","-i",local.name,"psql","-XqAt","-v","ON_ERROR_STOP=1","-U","postgres","-d","postgres","-f","-"],statement);
    assert.equal(result.status,0,result.stderr);
    return result.stdout.trim();
  };
  const seasonalLineage = `select jsonb_agg(jsonb_build_object('signature',p.oid::regprocedure::text,
    'sha256',encode(sha256(convert_to(p.prosrc,'UTF8')),'hex'),'owner',pg_get_userbyid(p.proowner),'acl',p.proacl,'config',p.proconfig)
    order by p.oid::regprocedure::text) from pg_proc p where p.oid in (
    'public.require_retailer_price_confirmation(jsonb,text,text)'::regprocedure,
    'public.register_fit_house_offer_sync_control_plan(jsonb)'::regprocedure,
    'public.register_jons_offer_sync_control_plan(jsonb)'::regprocedure,
    'public.retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)'::regprocedure)`;
  const beforeSeasonal = JSON.parse(nativeSql(seasonalLineage));
  nativeSql(fs.readFileSync(path.join(ROOT,"supabase/migrations/20261214023000_validate_mixed_seasonal_price_evidence.sql"),"utf8"));
  const seasonalReadback = JSON.parse(nativeSql(seasonalLineage));
  assert.deepEqual(seasonalReadback.map(({ sha256, ...definition })=>definition),
    beforeSeasonal.map(({ sha256, ...definition })=>definition));
  assert(seasonalReadback.every((definition,index)=>definition.sha256!==beforeSeasonal[index].sha256));
  nativeSql(fs.readFileSync(path.join(ROOT,"supabase/rollbacks/20261214023000_validate_mixed_seasonal_price_evidence_rollback.sql"),"utf8"));
  assert.deepEqual(JSON.parse(nativeSql(seasonalLineage)),beforeSeasonal,"native rollback restores all bodies and permissions");
  const replay = await runNativeReplay({ container: local.name, archiveDirectory: archive, outputDirectory, confirmedPriceRegistration });
  assert.equal(replay.summary.result, "PASS");
  assert(replay.summary.refreshed > 0);
  assert.equal(replay.summary.refreshed + replay.summary.quarantined, 219);
  const held = require("../docs/retailer-automation/evidence/HB-RECOVERY-BLOCK-2026-12-08.json").classification.violations;
  for (const row of held) {
    const widened = replay.summary.confirmedPriceRegistration?.widenedOfferIds.includes(row.offer_id) ?? false;
    assert.equal(replay.preflight.result.execution_offer_ids.includes(row.offer_id), widened);
    assert.equal(replay.preflight.result.review_rows.some(review => review.offer_id === row.offer_id && review.reason === "HARD_PRICE_ANOMALY"), !widened);
  }
  if (confirmedPriceRegistration) assert(replay.summary.confirmedPriceRegistration.widenedOfferIds.every(id => held.some(row => row.offer_id === id)));
  t.diagnostic(JSON.stringify({ outputDirectory, ...replay.summary }));
}

test("H&B retained-source native276 replay covers confirmed-price registration (proposed)", { timeout: 300000 },
  t => replayHbRegistration(t, true));
