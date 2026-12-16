const { spawnPostgresTestDocker } = require("../test-helpers/postgres-test-docker");
async function restoreNativeReplayFixture(options) {
    const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto'), assert = require('assert/strict');
    const { waitForStablePostgres } = require('../lib/docker-postgres-readiness');
    const ROOT = path.resolve(__dirname, '../..'), native = JSON.parse(fs.readFileSync(options.contextFile, 'utf8'));
    const run = (args, input) => spawnPostgresTestDocker('docker', args, { encoding: 'utf8', input, maxBuffer: 16 * 1024 * 1024, timeout: 180000, windowsHide: true });
    const name = 'ss-hb-qualified-' + crypto.randomBytes(4).toString('hex');
    function sql(value) { const r = run(['exec', '-i', name, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres', '-f', '-'], value); assert.equal(r.status, 0, r.stderr); return r.stdout; }
    const start = run(['run', '--detach', '--rm', '--pull=never', '--network', 'none', '--name', name, '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', '-v', ROOT.replaceAll('\\', '/') + ':/workspace:ro', 'postgres:17-alpine']);
    assert.equal(start.status, 0, start.stderr);
    options.onContainerCreated?.(name);
    waitForStablePostgres(() => run(['exec', name, 'psql', '-X', '-qAt', '-U', 'postgres', '-c', 'select 1']));
    const qi = x => '"' + x.replaceAll('"', '""') + '"';
    sql(native.roles.map(r => `create role ${qi(r.rolname)} ${r.rolcanlogin ? 'login' : 'nologin'} ${r.rolinherit ? 'inherit' : 'noinherit'} ${r.rolbypassrls ? 'bypassrls' : 'nobypassrls'};`).join('\n') + '\n' + native.memberships.map(r => `grant ${qi(r.parent)} to ${qi(r.child)};`).join('\n'));
    sql('drop schema public cascade;');
    let schema = fs.readFileSync(options.schemaFile, 'utf8');
    schema = schema.replace('CREATE SCHEMA extensions;', 'CREATE SCHEMA extensions;\nCREATE EXTENSION pgcrypto WITH SCHEMA extensions;\nCREATE EXTENSION unaccent WITH SCHEMA extensions;\nCREATE EXTENSION pg_trgm WITH SCHEMA extensions;\nCREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions;');
    sql(schema);
    // Only isolated attestation rows differ. Every native SQL function is unchanged.
    sql("insert into public.retailer_catalogue_database_targets(target_environment,project_ref,database_identity,database_system_identifier,database_oid,attested_by) select 'PRODUCTION','aftboxmrdgyhizicfsfu','supplementscout-production:aftboxmrdgyhizicfsfu',system_identifier::text,(select oid from pg_database where datname=current_database()),'ISOLATED_REPLAY_FIXTURE' from pg_control_system();insert into public.verified_offer_refresh_targets(target_environment,project_ref,database_system_identifier,database_oid,attested_by) select 'PRODUCTION','aftboxmrdgyhizicfsfu',system_identifier::text,(select oid from pg_database where datname=current_database()),'ISOLATED_REPLAY_FIXTURE' from pg_control_system();");
    const binding = require('./holland-barrett').historicalMigrationBindings().after;
    sql('create schema supabase_migrations;create table supabase_migrations.schema_migrations(version text primary key,name text);insert into supabase_migrations.schema_migrations values ' + binding.versions.map(x => { const i = x.indexOf('_'); return "('" + x.slice(0, i) + "','" + x.slice(i + 1) + "')"; }).join(',') + ';');
    return { name, network: 'none', productionCredentials: false };
}
// Artifact-bound test transport only. Runs unchanged native SQL in a network-isolated Docker database.
async function runNativeReplay(options) {
    const fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert/strict');
    const ROOT = path.resolve(__dirname, '../..'), container = options.container;
    assert(/^ss-hb-qualified-[0-9a-f]{8}$/.test(container));
    assert.equal(cp.execFileSync('docker', ['inspect', '--format', '{{.HostConfig.NetworkMode}}', container], { encoding: 'utf8' }).trim(), 'none');
    const archive = options.archiveDirectory, before = JSON.parse(fs.readFileSync(path.join(archive, 'pre-run.json'), 'utf8'));
    const rawSource = JSON.parse(fs.readFileSync(path.join(archive, 'run-evidence/production-source-snapshot.json'), 'utf8'));
    const historical = require('../../docs/retailer-automation/evidence/HB-RECOVERY-BLOCK-2026-12-08.json');
    assert.equal(require('crypto').createHash('sha256').update(fs.readFileSync(path.join(archive, 'run-evidence/production-source-snapshot.json'))).digest('hex'), historical.source.snapshot_file_sha256, 'the actual retained source is immutable');
    const out = options.outputDirectory;
    fs.mkdirSync(out, { recursive: true });
    const exec = (sql, user = 'postgres') => { const r = spawnPostgresTestDocker('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-U', user, '-d', 'postgres', '-f', '-'], { encoding: 'utf8', input: sql, maxBuffer: 16 * 1024 * 1024, timeout: 180000, windowsHide: true }); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
    const literal = value => value === null ? 'null' : Array.isArray(value) ? 'ARRAY[' + value.map(literal).join(',') + ']' : typeof value === 'boolean' ? String(value) : typeof value === 'number' ? String(value) : "'" + (typeof value === 'object' ? JSON.stringify(value) : String(value)).replaceAll("'", "''") + "'";
    const proposal = options.confirmedPriceRegistration
        ? require('../../config/retailer-confirmed-price-policy.json').retailers['16'].registration_price_proof_migration
        : null;
    const priceChecks = { widenedOfferIds: [], missingProof: false, mismatchedProof: false, excessiveApproval: false };
    const { fingerprint } = require('../lib/retailer-offer-sync/artifacts');
    function rejectRegistration(request, expected) {
        request.request_fingerprint = fingerprint({ ...request, request_fingerprint: null });
        assert.throws(() => exec("begin;select set_config('app.retailer_catalogue_production_marker','1',true),set_config('app.retailer_catalogue_allow','1',true);set role retailer_catalogue_production_validator;select public.register_holland_barrett_offer_sync_control_plan(" + literal(request) + "::jsonb);commit;", 'supplementscout_production_validator_login'), expected);
        assert.equal(exec('select count(*) from public.retailer_catalogue_parent_plans'), '0');
    }
    function checkPriceRegistration(request) {
        for (const child of request.children) {
            for (const row of child.artifact.rows.filter(row => row.action === 'UPDATE_PRICE')) {
                const before = Math.round(Number(row.atomic_plan.expected_state.offer.price) * 100);
                const after = Math.round(Number(row.atomic_plan.offer.values.price) * 100);
                if (Math.abs(after - before) * 4 >= before) priceChecks.widenedOfferIds.push(String(row.offer_id));
            }
        }
        assert(priceChecks.widenedOfferIds.length > 0, 'the archive exercises prices above the previous cap');
        const missing = structuredClone(request);
        for (const child of missing.children) delete child.retailer_price_confirmation;
        rejectRegistration(missing, /H&B delivery and hard-price guards require owner review/);
        priceChecks.missingProof = true;
        const mismatch = structuredClone(request);
        const proof = mismatch.children.find(child => child.retailer_price_confirmation).retailer_price_confirmation;
        proof.confirmed_offer_ids = ['0'];
        proof.proof_fingerprint = fingerprint({ ...proof, proof_fingerprint: null });
        rejectRegistration(mismatch, /Retailer confirmed price scope or evidence mismatch/);
        priceChecks.mismatchedProof = true;
    }
    function checkPriceApproval(request) {
        const expiry = exec("select audit_log#>>'{0,confirmed_price_expires_at}' from public.retailer_catalogue_child_plans where id=" + literal(request.child_plan_id));
        if (!expiry) return;
        const tooLate = { ...request, expires_at: new Date(Date.parse(expiry) + 100).toISOString() };
        assert.throws(() => exec("begin;select set_config('app.retailer_catalogue_production_marker','1',true),set_config('app.retailer_catalogue_allow','1',true);set role retailer_catalogue_production_approver;select public.approve_retailer_offer_sync_batch(" + literal(tooLate) + "::jsonb);commit;", 'supplementscout_production_approver_login'), /Registered price proof expires before the requested approval/);
        priceChecks.excessiveApproval = true;
    }
    let proposalInstalled = false;
    class LocalClient {
        constructor(options) { this.options = options; this.pending = null; this.buffer = ''; this.number = 0; this.queue = Promise.resolve(); }
        async connect() {
            const user = new URL(this.options.connectionString).username;
            assert(user.startsWith('supplementscout_production_'));
            this.child = cp.spawn('docker', ['exec', '-i', container, 'psql', '-X', '-qAt', '-U', user, '-d', 'postgres'], { windowsHide: true });
            this.child.stdout.setEncoding('utf8');
            this.child.stderr.setEncoding('utf8');
            this.child.stdout.on('data', chunk => {
                this.buffer += chunk;
                let nl;
                while ((nl = this.buffer.indexOf('\n')) >= 0) {
                    const line = this.buffer.slice(0, nl).replace(/\r$/, '');
                    this.buffer = this.buffer.slice(nl + 1);
                    const p = this.pending;
                    if (!p)
                        continue;
                    if (line === p.end) {
                        this.pending = null;
                        if (p.error) {
                            fs.writeFileSync(out + '/last-sql-error.log', p.error);
                            p.reject(new Error(p.error));
                        }
                        else {
                            try {
                                const rows = p.lines.filter(x => x.trim().startsWith('{')).map(x => JSON.parse(x));
                                p.resolve({ rows, rowCount: rows.length });
                            }
                            catch (e) {
                                p.reject(e);
                            }
                        }
                    }
                    else
                        p.lines.push(line);
                }
            });
            this.child.stderr.on('data', chunk => {
                if (this.pending && /ERROR|FATAL|CONTEXT|DETAIL/.test(chunk))
                    this.pending.error = (this.pending.error || '') + chunk;
            });
            this.child.on('exit', code => {
                if (this.pending) {
                    this.pending.reject(new Error('isolated psql exited ' + code));
                    this.pending = null;
                }
            });
            if (this.options.defaultReadOnly)
                await this.query('set default_transaction_read_only=on');
        }
        async query(statement, params = []) {
            if (proposalInstalled && statement.startsWith('select public.register_holland_barrett_offer_sync_control_plan')) checkPriceRegistration(params[0]);
            if (proposalInstalled && !priceChecks.excessiveApproval && statement.startsWith('select public.approve_retailer_offer_sync_batch')) checkPriceApproval(params[0]);
            return this.send(statement, params);
        }
        send(statement, params = []) { const invoke = () => { assert.equal(this.pending, null); const text = statement.trim().replace(/;$/, '').replace(/\$(\d+)\b/g, (_, n) => literal(params[Number(n) - 1])); const select = /^(select|with)\b/i.test(text); const sql = select ? 'select row_to_json(__hb_result) from (' + text + ') __hb_result;' : text + ';'; const end = '__HB_END_' + (++this.number); return new Promise((resolve, reject) => { this.pending = { resolve, reject, end, lines: [], error: null }; this.child.stdin.write(sql + '\n\\echo ' + end + '\n'); }); }; const result = this.queue.then(invoke); this.queue = result.catch(() => { }); return result; }
        async end() {
            if (this.child && !this.child.killed) {
                this.child.stdin.end('\\q\n');
                await new Promise(resolve => this.child.once('exit', resolve));
            }
        }
    }
    const target = path.join(ROOT, 'tmp/holland-barrett-offer-refresh'), redirect = p => typeof p === 'string' && p.startsWith(target) ? p.replace(target, out) : p;
    const fixtureFs = { ...fs,
        existsSync: p => typeof p === 'string' && p.startsWith(path.join(ROOT, '.env')) ? false : fs.existsSync(p),
        readFileSync: (p, ...args) => {
            const file = String(p).replaceAll('\\', '/');
            assert(!file.includes('/.supplementscout/credentials/') && !path.basename(file).startsWith('.env'), 'isolated replay cannot read credentials');
            return fs.readFileSync(p, ...args);
        },
        mkdirSync: (p, o) => fs.mkdirSync(redirect(p), o), writeFileSync: (p, ...args) => fs.writeFileSync(redirect(p), ...args) };
    const env = { NEXT_PUBLIC_SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '', GITHUB_ACTIONS: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main', GITHUB_REPOSITORY: 'SupplementScout/supplementscout', GITHUB_RUN_ID: '48042793993001', GITHUB_RUN_ATTEMPT: '1', GITHUB_ACTOR: 'isolated-replay', GITHUB_SHA: cp.execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim() };
    for (const role of ['validator', 'approver', 'executor'])
        env['RETAILER_REFRESH_' + role.toUpperCase() + '_DATABASE_URL'] = 'postgres://supplementscout_production_' + role + '_login@isolated/postgres';
    const { canonicalTimestamp } = require('../lib/canonical-timestamp');
    const { loadEngine, historicalMigrationBindings } = require('./holland-barrett');
    let binding = historicalMigrationBindings().after;
    const migrationBinding = environment => {
        assert.equal(environment, 'PRODUCTION');
        return binding;
    };
    const progress = require('../lib/retailer-offer-sync/sequential-execution-progress');
    const progressTransport = {
        ...progress,
        // The sealed plan is JSON. Marshal it across the VM boundary so strict
        // receipt checks compare data instead of the prototypes of two realms.
        applyRefreshChild: (client, child, request) =>
            progress.applyRefreshChild(client, JSON.parse(JSON.stringify(child)), request),
    };
    function engine(phase, classifierOverride) {
        const source = structuredClone(rawSource), now = Date.now();
        // Replay clock/transport metadata only; retained source prices, identities,
        // fingerprints and original files are unchanged. No live fetch is claimed.
        source.captured_at = canonicalTimestamp(new Date(now));
        const originalAge = Date.parse(rawSource.captured_at) - Date.parse(rawSource.source_diagnostic.http_last_modified);
        source.source_diagnostic.http_last_modified = canonicalTimestamp(new Date(now - originalAge));
        return loadEngine(source, { ...env, RETAILER_REFRESH_PHASE: phase }, {
            ...(classifierOverride ? { './lib/retailer-offer-sync/classifier': classifierOverride } : {}),
            './lib/environment-migrations': { migrationBinding },
            './lib/retailer-offer-sync/sequential-execution-progress': progressTransport,
            'pg': { Client: LocalClient },
            './lib/secure-postgres': { postgresClientConfig: o => o },
            'node:fs': fixtureFs,
            'node:child_process': { ...cp, execFileSync: (file, args, options) => file === 'git' && args[0] === 'branch' ? 'main\n' : cp.execFileSync(file, args, options) },
        });
    }
    async function postflight() {
        const c = new LocalClient({ connectionString: env.RETAILER_REFRESH_VALIDATOR_DATABASE_URL });
        await c.connect();
        try {
            await c.query('begin read only');
            await c.query("select set_config('app.retailer_catalogue_production_marker','1',true),set_config('app.retailer_catalogue_allow','1',true)");
            await c.query('set role retailer_catalogue_production_validator');
            return await require('../retailer-offer-refresh-postflight').capture(c, require('../retailer-offer-refresh-postflight').PROFILES['holland-barrett']);
        }
        finally {
            await c.query('rollback');
            await c.end();
        }
    }
    let seed = "set session_replication_role='replica';";
    for (const table of ['retailers', 'products', 'product_variants', 'retailer_products', 'offers'])
        seed += 'insert into public.' + table + ' select * from jsonb_populate_recordset(null::public.' + table + ',' + literal(JSON.stringify(before.data[table])) + '::jsonb);';
    seed += "set session_replication_role='origin';";
    exec(seed);
    if (options.afterSeed) await options.afterSeed(exec);
    const pf = require('../retailer-offer-refresh-postflight');
    // Negative control: the old shared qualification must reproduce the actual
    // native registration rejection. No SQL business/security function is mocked.
    const originalSnapshot = await postflight();
    const legacyConfiguration = structuredClone(require('../../config/retailer-confirmed-price-policy.json'));
    delete legacyConfiguration.retailers['16'].registration_price_policy;
    const legacyClassifier = require('./confirmed-price-policy').compile('scripts/lib/retailer-offer-sync/classifier.js', { '../../../config/retailer-confirmed-price-policy.json': legacyConfiguration });
    const legacy = engine('negative-control', legacyClassifier);
    const legacyDiagnostic = legacy.diagnosticTemplate(['--target=production', '--mode=apply', '--isolate-unsafe=true'], { ...env, RETAILER_REFRESH_PHASE: 'negative-control' });
    await assert.rejects(() => legacy.executeRefresh({ target: 'production', mode: 'apply', isolateUnsafe: true }, legacyDiagnostic), /H&B delivery and hard-price guards require owner review/);
    const rejectedSnapshot = await postflight();
    assert.deepEqual({ ...rejectedSnapshot, captured_at: originalSnapshot.captured_at }, originalSnapshot);
    assert.equal(exec('select count(*) from public.retailer_catalogue_parent_plans'), '0', 'rejected registration leaves no partial control writes');
    const lineage = "select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p where p.oid in ('public.register_holland_barrett_offer_sync_control_plan(jsonb)'::regprocedure,'public.retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)'::regprocedure)";
    const beforeFunctions = proposal ? JSON.parse(exec(lineage)) : null;
    let proposedClassifier;
    if (proposal) {
        exec(fs.readFileSync(path.join(ROOT, 'supabase/migrations', proposal + '.sql'), 'utf8'));
        const separator = proposal.indexOf('_');
        exec('insert into supabase_migrations.schema_migrations values (' + literal(proposal.slice(0, separator)) + ',' + literal(proposal.slice(separator + 1)) + ')');
        const versions = [...binding.versions, proposal];
        const { migrationLedgerFingerprint } = require('../lib/retailer-snapshot/staging-execution-contract');
        binding = { versions, fingerprint: migrationLedgerFingerprint(versions, 'PRODUCTION') };
        proposedClassifier = require('./confirmed-price-policy').compile('scripts/lib/retailer-offer-sync/classifier.js', { '../environment-migrations': { migrationBinding } });
        proposalInstalled = true;
    }
    const preflight = await engine('preflight', proposedClassifier).runWithDiagnostic(['--target=production', '--mode=dry-run', '--isolate-unsafe=true'], { outDir: out, env: { ...env, RETAILER_REFRESH_PHASE: 'preflight' } });
    const baseline = { schema_version: 1, kind: 'retailer-offer-refresh-db-baseline', result: 'PASS', profile: 'holland-barrett', snapshot: await postflight() };
    baseline.evidence_hash = pf.baselineHash(baseline);
    fs.writeFileSync(out + '/production-db-baseline.json', JSON.stringify(baseline, null, 2));
    const publication = require('../shared-retailer-automation-review-source');
    publication.bindSource(out, { ...env, GITHUB_OUTPUT: out + '/github-output.txt' }, 'holland-barrett');
    const applied = await engine('apply', proposedClassifier).runWithDiagnostic(['--target=production', '--mode=apply', '--isolate-unsafe=true'], { outDir: out, env: { ...env, RETAILER_REFRESH_PHASE: 'apply' } });
    const result = applied.result, after = await postflight(), verified = pf.verifyPostflight(baseline, after, result);
    fs.writeFileSync(out + '/postflight.json', JSON.stringify(verified, null, 2));
    const idem = await engine('idempotency', proposedClassifier).runWithDiagnostic(['--target=production', '--mode=dry-run', '--isolate-unsafe=true'], { outDir: out, env: { ...env, RETAILER_REFRESH_PHASE: 'idempotency' } });
    assert.equal(idem.result.classification.UPDATE_PRICE || 0, 0);
    assert.equal(idem.result.classification.UPDATE_STOCK || 0, 0);
    assert.equal(idem.result.classification.UPDATE_PRICE_AND_STOCK || 0, 0);
    const approved = JSON.parse(exec('select row_to_json(a) from public.retailer_offer_sync_batch_approvals a order by id limit 1'));
    const replayRequest = { schema_version: 1, approval_id: approved.id, execution_fingerprint: approved.execution_fingerprint, expected_migration_versions: approved.expected_migration_versions, expected_migration_fingerprint: approved.expected_migration_fingerprint, migration_fingerprint_algorithm: approved.migration_fingerprint_algorithm, migration_fingerprint_version: approved.migration_fingerprint_version, production_project_ref: approved.project_ref, production_database_identity: approved.database_identity, requested_at: new Date().toISOString(), explicit_allow: true };
    const replay = JSON.parse(exec("begin;select set_config('app.retailer_catalogue_production_marker','1',true),set_config('app.retailer_catalogue_allow','1',true);set role retailer_catalogue_production_executor;select public.execute_retailer_offer_sync_batch(" + literal(replayRequest) + "::jsonb);commit;", 'supplementscout_production_executor_login').split('\n').find(x => x.startsWith('{')));
    assert.equal(replay.noop, true);
    assert.equal(replay.business_writes, 0);
    assert.equal(replay.code, 'RSBI_REPLAY_BLOCKED');
    const finalSnapshot = await postflight();
    assert.deepEqual({ ...finalSnapshot, captured_at: after.captured_at }, after, 'replay performs no additional writes');
    // Read-only PostgREST transport over the same isolated database. The real
    // source validator, reconciliation builder and publication RPC remain intact.
    class LocalReadQuery {
        constructor(table) { assert(/^[a-z_]+$/.test(table)); this.table = table; this.filters = []; this.columns = '*'; }
        select(columns, settings = {}) { this.columns = columns; this.settings = settings; return this; }
        eq(key, value) { this.filters.push(key + '=' + literal(value)); return this; }
        in(key, values) { this.filters.push(values.length ? key + ' in (' + values.map(literal).join(',') + ')' : 'false'); return this; }
        order(key) { this.sort = key; return this; }
        then(resolve, reject) {
            try {
                const where = this.filters.length ? ' where ' + this.filters.join(' and ') : '';
                const count = Number(exec('select count(*) from public.' + this.table + where));
                const sql = 'select row_to_json(q) from (select ' + this.columns + ' from public.' + this.table + where + (this.sort ? ' order by ' + this.sort : '') + ') q';
                const data = this.settings.head ? null : exec(sql).split('\n').filter(Boolean).map(JSON.parse);
                return Promise.resolve({ data, count, error: null }).then(resolve, reject);
            } catch (error) { return Promise.reject(error).then(resolve, reject); }
        }
    }
    const profile = publication.profileFor('holland-barrett');
    const source = publication.loadAndValidateSource(out, 'holland-barrett', profile.sealedFiles);
    source.contract = JSON.parse(fs.readFileSync(out + '/automation-review-source-contract.json', 'utf8'));
    const baselineForQueue = await publication.fetchPublicationBaseline({ from: table => new LocalReadQuery(table) }, source);
    const queueOptions = { profile: 'holland-barrett', sourceRunId: env.GITHUB_RUN_ID, sourceCommitSha: env.GITHUB_SHA, sourceArtifactId: '123456789', sourceArtifactDigest: 'a'.repeat(64), sourceContractSha256: require('crypto').createHash('sha256').update(fs.readFileSync(out + '/automation-review-source-contract.json')).digest('hex'), output: out + '/queue-reconciliation.json' };
    const queueRows = publication.buildManifestRows(source, baselineForQueue, queueOptions);
    const queued = publication.buildOutput(source, baselineForQueue, queueRows, queueOptions, env);
    fs.writeFileSync(queueOptions.output, JSON.stringify(queued, null, 2));
    // PostgREST supplies this already-authenticated role claim in production.
    // Here only that external transport context is supplied locally.
    const published = JSON.parse(exec("select set_config('request.jwt.claim.role','service_role',false);set role service_role;select public.publish_automation_review_queue_changes(" + literal(queued.request) + "::jsonb);").split('\n').find(line => line.startsWith('{')));
    assert.equal(published.status, 'APPLIED');
    assert.equal(published.catalogue_writes, 0);
    fs.writeFileSync(out + '/queue-publication.json', JSON.stringify(published, null, 2));
    const summary = { result: 'PASS', negativeControl: 'REGISTRATION_BLOCKED_ZERO_WRITES', preflight: preflight.result.result, refreshed: result.executed_plan_count, quarantined: result.review_row_count, registration: result.registration.status, parentApproval: applied.diagnostic.parent_approval_result, approval: applied.diagnostic.approver_result, apply: applied.diagnostic.executor_result, postflight: verified.result, idempotency: 'PASS', replay: 'PASS_NOOP', queueBinding: 'PASS', queuePublication: published.status, queueCreated: published.created_count, code: env.GITHUB_SHA, productionWrites: 0 };
    if (proposal) {
        for (const key of ['missingProof', 'mismatchedProof', 'excessiveApproval']) assert.equal(priceChecks[key], true, key);
        exec(fs.readFileSync(path.join(ROOT, 'supabase/rollbacks', proposal + '_rollback.sql'), 'utf8'));
        assert.deepEqual(JSON.parse(exec(lineage)), beforeFunctions, 'rollback restores both native bodies and grants');
        summary.confirmedPriceRegistration = { ...priceChecks, rollback: 'PASS' };
    }
    fs.writeFileSync(out + '/native-replay-summary.json', JSON.stringify(summary, null, 2) + '\n');
    return { summary, result, preflight, after, sourceDirectory: out, publication, env, exec, literal, LocalClient };
}
module.exports = { restoreNativeReplayFixture, runNativeReplay };
