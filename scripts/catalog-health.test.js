// Archived eBay apply/sealer/watchdog receipts in this suite are version 1.
const legacyMembershipPath = require.resolve("../config/retailers/ebay-approved-membership.json");
require.cache[legacyMembershipPath] = { id: legacyMembershipPath, filename: legacyMembershipPath, loaded: true, exports: require("./fixtures/ebay-membership-v1.json") };
const assert = require("node:assert/strict");
const fs = require("fs");
const Module = require("module");
const path = require("path");
const test = require("node:test");
const ts = require("typescript");
const vm = require("node:vm");

const originalModuleLoad = Module._load;
const originalTsLoader = require.extensions[".ts"];

function reviewHealthReader(response) {
  let calls = 0;
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const mod = { exports: {} }; cache.set(file, mod.exports);
    const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
      module: mod, exports: mod.exports, require: name => {
        if (name === "server-only") return {};
        if (name === "../../lib/supabaseAdmin") return { supabaseAdmin: {
          from() { throw Error("Catalog Health must not scan queue rows"); },
          async rpc(name, args) {
            calls++; assert.equal(name, "read_automation_review_queue_page_v1");
            assert.equal(args.p_request.page, 1); assert.equal(args.p_request.page_size, 10);
            assert.deepEqual(JSON.parse(JSON.stringify(args.p_request.filters)), {
              status: "ALL", retailer: "", kind: "", group: "", confidence: "", capability: "", query: "",
              scope: "DECISIONS", bucket: "ALL", display: "WORK", history: false,
            });
            return typeof response === "function" ? response() : response;
          },
        } };
        if (name === "./automationReviewQueueData") return load("app/admin/lib/automationReviewQueueData.ts");
        if (name === "./automationReviewQueue") return { REVIEW_QUEUE_PAGE_SIZE: 50, REVIEW_QUEUE_WORK_PAGE_SIZE: 10 };
        if (name === "../../lib/automationReviewCapabilityMatrix") return { AUTOMATION_REVIEW_CAPABILITY_MATRIX: [] };
        throw Error(`Unexpected review health import ${name}`);
      }, Date, Number, Set, Map, Object, Error,
    });
    return mod.exports;
  }
  return { read: load("app/admin/lib/automationReviewHealth.ts").loadAutomationReviewCounts, calls: () => calls };
}

function reviewCounterRow(id, pending, sourceUnavailable = 0, blocked = 0) {
  return { retailer_id: id, retailer: `TEST ONLY ${id}`, pending, source_unavailable: sourceUnavailable, blocked,
    decide: pending - sourceUnavailable, execute: 0, processing: 0, technical: sourceUnavailable + blocked,
    completed: 0, total: pending + blocked };
}

function reviewCounterResponse(retailers) {
  const summary = { total: 0, decide: 0, execute: 0, processing: 0, technical: 0, completed: 0,
    completedToday: 0, submittedToday: 0, ownerRemaining: 0, retailers };
  for (const row of retailers) for (const key of ["total", "decide", "execute", "processing", "technical", "completed"]) summary[key] += row[key];
  summary.ownerRemaining = summary.decide + summary.execute;
  return { error: null, data: { schema_version: 1, revision: "a".repeat(32), revision_changed: false,
    page: 1, page_size: 10, total: summary.total, total_pages: Math.max(1, Math.ceil(summary.total / 10)),
    rows: Array.from({ length: Math.min(10, summary.total) }, (_, i) => ({ id: i + 1, review_status: "EXPIRED", execution_request: null })),
    retailers: retailers.map(row => row.retailer), summary } };
}

test("Catalog Health counters use one bounded canonical read below and above the old 1000-row ceiling", async () => {
  for (const total of [99, 1000, 1001, 5000, 10000, 20000]) {
    const response = reviewCounterResponse([reviewCounterRow("9", total - 2, Math.floor(total / 10), 2)]);
    const reader = reviewHealthReader(response);
    assert.deepEqual(JSON.parse(JSON.stringify(await reader.read())), {
      "9": { pending: total - 2, sourceUnavailable: Math.floor(total / 10), blocked: 2 },
    });
    assert.equal(reader.calls(), 1);
  }
});

test("Catalog Health maps every retailer summary and accepts genuine zero and empty queues", async () => {
  const ids = [1, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  const rows = ids.map((id, i) => reviewCounterRow(i % 2 ? String(id) : id, i, Math.floor(i / 3), i % 2));
  const reader = reviewHealthReader(reviewCounterResponse(rows));
  const expected = Object.fromEntries(rows.map(row => [String(row.retailer_id), {
    pending: row.pending, sourceUnavailable: row.source_unavailable, blocked: row.blocked,
  }]));
  assert.deepEqual(JSON.parse(JSON.stringify(await reader.read())), expected); assert.equal(reader.calls(), 1);
  const empty = reviewHealthReader(reviewCounterResponse([]));
  assert.equal(JSON.stringify(await empty.read()), "{}"); assert.equal(empty.calls(), 1);
});

test("new Catalog Health loader fails closed against the old SQL summary", async () => {
  const response = reviewCounterResponse([reviewCounterRow("9", 12, 3, 1)]);
  for (const key of ["retailer_id", "pending", "source_unavailable", "blocked"]) delete response.data.summary.retailers[0][key];
  assert.equal(await reviewHealthReader(response).read(), null);
});

test("Catalog Health never turns RPC errors, missing data or revision drift into zero", async () => {
  for (const response of [null, { data: null, error: null }, { data: null, error: { message: "denied" } },
    () => { throw Error("network failure"); }]) {
    assert.equal(await reviewHealthReader(response).read(), null);
  }
  const response = reviewCounterResponse([reviewCounterRow("9", 1)]); response.data.revision_changed = true;
  assert.equal(await reviewHealthReader(response).read(), null);
});

test("Catalog Health rejects malformed, missing, partial and inconsistent counter summaries", async () => {
  for (const mutate of [
    r => { r.data.summary = null; },
    r => { r.data.summary.retailers = null; },
    r => { r.data.summary.retailers = []; },
    r => { r.data.summary.retailers.push(r.data.summary.retailers[0]); },
    r => { delete r.data.summary.retailers[0].pending; },
    r => { r.data.summary.retailers[0].pending = -1; },
    r => { r.data.summary.retailers[0].blocked = 0.5; },
    r => { r.data.summary.retailers[0].source_unavailable = NaN; },
    r => { r.data.summary.retailers[0].pending = "12"; },
    r => { r.data.summary.retailers[0].pending = 0; r.data.summary.retailers[0].source_unavailable = 0; },
    r => { r.data.summary.retailers[0].source_unavailable = 13; },
    r => { r.data.summary.retailers[0].blocked = 99; },
    r => { r.data.summary.retailers[0].retailer_id = "bad"; },
    r => { r.data.summary.retailers[0].retailer_id = 0; },
    r => { r.data.summary.retailers[0].retailer_id = Number.MAX_SAFE_INTEGER + 1; },
    r => { r.data.summary.retailers[0].retailer = ""; },
    r => { r.data.summary.retailers[0].total++; },
    r => { r.data.summary.total++; },
    r => { r.data.summary.decide++; },
    r => { delete r.data.summary.ownerRemaining; },
    r => { r.data.summary.completedToday = "0"; },
    r => { r.data.summary.submittedToday = Infinity; },
    r => { r.data.rows.pop(); },
  ]) {
    const response = reviewCounterResponse([reviewCounterRow("9", 12, 3, 1)]); mutate(response);
    assert.equal(await reviewHealthReader(response).read(), null, mutate.toString());
  }
});

require.extensions[".ts"] = function loadTypeScriptModule(mod, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: filename,
  });

  mod._compile(outputText, filename);
};

Module._load = function loadModule(request, parent, isMain) {
  if (request === "server-only") {
    return {};
  }

  if (request.endsWith("/supabaseAdmin") || request.endsWith("\\supabaseAdmin")) {
    return {
      supabaseAdmin: {
        from() {
          throw new Error("Supabase should be mocked in catalog health tests.");
        },
      },
    };
  }

  return originalModuleLoad.call(this, request, parent, isMain);
};

test.after(() => {
  Module._load = originalModuleLoad;

  if (originalTsLoader) {
    require.extensions[".ts"] = originalTsLoader;
  } else {
    delete require.extensions[".ts"];
  }
});

const {
  CATALOG_HEALTH_ROW_GUARD_MESSAGE,
  getCatalogHealthReport,
  getCatalogHealthLoadErrorMessage,
  normalizeCatalogHealthFilters,
} = require(path.join(process.cwd(), "app", "admin", "lib", "catalogHealth.ts"));
const {
  commercialFreshnessResult,
  scheduledCommercialFreshness,
  retailerScheduleLiveness,
  applyOperationalSignals,
  databaseEvidence: watchdogDatabaseEvidence,
  OFFER_FRESHNESS_SQL,
  activeRetailerProfiles,
  applyMonitoredBacklog,
  artifactBelongsToProfile,
  bindApprovedScopeEvidence,
  buildEbaySplitRunAttestation,
  correlateEvidence,
  evaluateRetailer,
  findApprovedScopeEvidence,
  findContractEvidence,
  findPostflightScopeEvidence,
  isExecutionContractCandidate,
  loadConfig: loadWatchdogConfig,
  parseArgs: parseWatchdogArgs,
  run: runWatchdog,
  runStages,
  selectWorkflowAttempts,
  summarizeWatchdogResult,
  watchdogExitCode,
  validateEbayApplyArtifacts,
  validateEbayIdempotencyArtifacts,
  workflowAttempt,
  workflowProfileSelection,
  scheduledJobCron,
  workflowHistoryPage,
  workflowLivenessCheck,
  workflowLivenessResult,
  workflowRunSummary,
} = require("./automation-reliability-watchdog");

const watchdogProfile = {
  id: 9,
  stages: {
    capture: ["capture-fit-house"],
    apply: ["apply-fit-house"],
    db_postflight: ["postflight-fit-house"],
    idempotency: ["idempotency-fit-house"],
  },
};

function watchdogRun(id, { event = "schedule", conclusion = "success", createdAt = `2026-09-01T00:00:${String(id).padStart(2, "0")}Z` } = {}) {
  return { id, event, conclusion, head_sha: `sha-${id}`, html_url: `https://example.test/runs/${id}`, created_at: createdAt, updated_at: createdAt };
}

const workflowLivenessNow = new Date("2026-11-05T12:00:00.000Z");

function workflowLivenessConfig() {
  return loadWatchdogConfig().platform_checks[0];
}

function workflowRunAtAge(ageMinutes, { id = 1, event = "schedule" } = {}) {
  return watchdogRun(id, {
    event,
    createdAt: new Date(workflowLivenessNow.getTime() - ageMinutes * 60 * 1000).toISOString(),
  });
}

function watchdogJob(profile, conclusions, name = "retailer-job", id = 1, jobConclusion = null) {
  const inferredConclusion = Object.values(conclusions).some((value) => !["success", "skipped"].includes(value))
    ? "failure"
    : "success";
  return {
    id,
    name,
    conclusion: jobConclusion || inferredConclusion,
    steps: [
      [profile.stages.capture[0], conclusions.capture],
      [profile.stages.apply[0], conclusions.apply],
      [profile.stages.db_postflight[0], conclusions.db_postflight],
      [profile.stages.idempotency[0], conclusions.idempotency],
    ].filter(([stepName]) => stepName).map(([stepName, conclusion]) => ({ name: stepName, conclusion, completed_at: "2026-09-01T00:10:00Z" })),
  };
}

// Synthetic commercial rows, never reconstructed historical measurements.
function commercialWatchdogFixture(ageHours = 26) {
  const config = loadWatchdogConfig(), profile = config.retailers.find(row => row.id === 8);
  const now = new Date("2026-12-02T12:00:00Z"), completed_at = new Date(now.getTime() - ageHours * 3600000).toISOString();
  const evidence = { completed_at, run_id: "900001", head_sha: "a".repeat(40) };
  const stages = { capture: evidence, apply: evidence, db_postflight: evidence, idempotency: evidence };
  const attempt = { run_id: evidence.run_id, event: "schedule", created_at: completed_at, result: "COMPLETE_SUCCESS", stages };
  const database = { retailer_id: "8", offer_count: 1, offers_older_than_48h: 0, older_offer_ids: [],
    commercial_candidate_count: 1, commercial_delivery_unknown_count: 0, commercial_fresh_count: 0,
    commercial_expiring_count: 0, commercial_expired_count: 1, commercial_unverified_count: 0,
    commercial_unavailable_offer_ids: ["900001"], commercial_observed_at: now.toISOString() };
  const contract = { result: "PASS", approved_mapping_count: 1, executable_plan_count: 1, executed_plan_count: 1,
    review_row_count: 0, blocked_row_count: 0, review_offer_ids: [] };
  config.retailers = [profile]; config.platform_checks = [];
  return { config, profile, now, stages, attempt, database, contract };
}

test("commercial expiry between public24 and legacy48 must fail the actual watchdog run", async () => {
  const f = commercialWatchdogFixture(), output = path.join(process.cwd(), "tmp", `watchdog-commercial-${process.pid}.json`);
  const report = await runWatchdog({ output }, { config: f.config, now: f.now,
    env: { GITHUB_REPOSITORY: "owner/repo", GITHUB_TOKEN: "synthetic" },
    databaseEvidence: async () => new Map([["8", f.database]]),
    runStages: async () => ({ stages: f.stages, applyRunId: "900001", latestAttempt: f.attempt,
      lastCompleteSuccess: f.attempt, latestOrdinaryAttempt: f.attempt, lastCompleteOrdinarySuccess: f.attempt,
      latestListedOrdinaryRun: f.attempt, historyTruncated: false }),
    contractFromArtifacts: async () => f.contract,
  });
  fs.rmSync(output, { force: true });
  assert.equal(report.retailers[0].result, "FAIL");
  assert.ok(report.retailers[0].failures.includes("COMMERCIAL_OFFERS_UNAVAILABLE"));
  assert.equal(report.database_writes, 0);
});

function commercialEvaluation(f) {
  const stages = { ...f.stages, latest_ordinary_attempt: f.attempt, last_complete_ordinary_success: f.attempt,
    latest_listed_ordinary_run: f.attempt, history_truncated: false };
  return applyMonitoredBacklog(evaluateRetailer({ profile: f.profile, stages, contract: f.contract, database: f.database }, f.now, 48), f.config.monitored_backlog.retailers["8"]);
}

test("commercial freshness separates current, warning, expired, unknown delivery and unavailable evidence", async t => {
  const cases = [
    ["healthy fresh", { fresh: 1 }, "PASS", []],
    ["approaching expiry", { fresh: 1, expiring: 1 }, "PASS", ["COMMERCIAL_EXPIRY_APPROACHING"]],
    ["expired before legacy48", { expired: 1 }, "FAIL", []],
    ["unknown checked time", { unverified: 1 }, "FAIL", []],
    ["unknown delivery", { delivery_unknown: 1 }, "FAIL", []],
  ];
  for (const [name, counts, expected, warnings] of cases) await t.test(name, () => {
    const f = commercialWatchdogFixture(2);
    for (const key of ["fresh", "expiring", "expired", "unverified", "delivery_unknown"]) f.database[`commercial_${key}_count`] = counts[key] || 0;
    f.database.commercial_unavailable_offer_ids = counts.expired || counts.unverified ? ["900001"] : [];
    const legacy = commercialEvaluation(f), result = commercialFreshnessResult(legacy, f.config.commercial_freshness, f.now);
    assert.equal(result.result, expected); assert.deepEqual(result.warnings, warnings);
    assert.equal(result.counts.fresh, counts.fresh || 0);
    assert.equal(result.hours_since_confirmed_execution, 2);
    assert.equal(result.scope, "ACTIVE_COMMERCIAL_CANDIDATES_NOT_COMPARISON_COVERAGE");
    const combined = applyOperationalSignals(legacy, f.profile, f.config, f.now);
    assert.equal(combined.legacy_integrity_result, "PASS");
    assert.equal(combined.result, expected);
  });
  for (const mutate of [
    d => { delete d.commercial_fresh_count; }, d => { d.commercial_expiring_count = null; },
    d => { d.commercial_candidate_count = 2; }, d => { d.commercial_expiring_count = 2; },
    d => { d.commercial_unavailable_offer_ids = []; }, d => { d.commercial_unavailable_offer_ids.push("900001"); },
    d => { d.commercial_observed_at = "unknown"; }, d => { d.older_offer_ids = ["900001"]; },
  ]) await t.test(`incomplete aggregate ${mutate}`, () => {
    const f = commercialWatchdogFixture(); mutate(f.database);
    assert.deepEqual(commercialFreshnessResult(commercialEvaluation(f), f.config.commercial_freshness, f.now).failures, ["COMMERCIAL_FRESHNESS_EVIDENCE_MISSING"]);
  });
  const f = commercialWatchdogFixture(), legacy = commercialEvaluation(f); legacy.database = null;
  assert.equal(commercialFreshnessResult(legacy, f.config.commercial_freshness, f.now).result, "FAIL");
  legacy.database = f.database; legacy.stages = {}; legacy.contract = null; legacy.evidence_correlation = "INCOMPLETE_CORE";
  assert.equal(commercialFreshnessResult(legacy, f.config.commercial_freshness, f.now).result, "FAIL");
});

test("legacy and published review cohorts stay visibly unavailable without concealing new expiry", () => {
  const f = commercialWatchdogFixture();
  Object.assign(f.config.monitored_backlog.retailers["8"], { maximum_offers_older_than_48h: 1,
    allowed_stale_offer_ids: ["900001"], allowed_failure_codes: ["DATABASE_OFFERS_OLDER_THAN_48H"] });
  f.database.offers_older_than_48h = 1; f.database.older_offer_ids = ["900001"];
  const monitored = commercialFreshnessResult(commercialEvaluation(f), f.config.commercial_freshness, f.now, f.config.monitored_backlog.retailers["8"]);
  assert.equal(monitored.result, "PASS_WITH_MONITORED_BACKLOG");
  assert.equal(monitored.counts.fresh, 0); assert.equal(monitored.counts.expired, 1);
  assert.equal(monitored.legacy_monitored_unavailable_count, 1); assert.deepEqual(monitored.warnings, []);
  f.database.offer_count = f.database.commercial_candidate_count = f.database.commercial_expired_count = 2;
  f.database.commercial_unavailable_offer_ids.push("900002");
  const growth = commercialFreshnessResult(commercialEvaluation(f), f.config.commercial_freshness, f.now, f.config.monitored_backlog.retailers["8"]);
  assert.equal(growth.result, "FAIL"); assert.equal(growth.unmonitored_unavailable_count, 1);
  delete f.config.monitored_backlog.retailers["8"].allowed_stale_offer_ids;
  f.config.monitored_backlog.retailers["8"].maximum_offers_older_than_48h = 3;
  f.database.offers_older_than_48h = 2; f.database.older_offer_ids = ["900001", "900002"];
  assert.equal(commercialEvaluation(f).result, "PASS_WITH_MONITORED_BACKLOG");
  assert.equal(commercialFreshnessResult(commercialEvaluation(f), f.config.commercial_freshness, f.now, f.config.monitored_backlog.retailers["8"]).result, "FAIL");

  const held = commercialWatchdogFixture();
  Object.assign(held.contract, { executable_plan_count: 0, executed_plan_count: 0, review_row_count: 1, review_offer_ids: ["900001"] });
  Object.assign(held.config.monitored_backlog.retailers["8"], { maximum_review_row_count: 1, allowed_review_offer_ids: ["900001"] });
  held.attempt.review_publication = { run_id: held.attempt.run_id, conclusion: "success" };
  const reviewed = commercialFreshnessResult(commercialEvaluation(held), held.config.commercial_freshness, held.now);
  assert.equal(reviewed.result, "PASS_WITH_MONITORED_BACKLOG"); assert.equal(reviewed.review_backed_unavailable_count, 1);
  assert.equal(reviewed.counts.fresh, 0);
  held.attempt.review_publication.conclusion = "failure";
  assert.equal(commercialFreshnessResult(commercialEvaluation(held), held.config.commercial_freshness, held.now).result, "FAIL");
});

test("scheduled commercial freshness keeps stale and unknown offers in the scheduled denominator", () => {
  const config = loadWatchdogConfig(undefined, { PPLABS_REFRESH_ENABLED: "true" });
  const profiles = activeRetailerProfiles(config);
  const time = new Date("2026-12-15T18:52:10.305Z");
  const totals = { candidate: 5, fresh: 2, expiring: 1, expired: 1, unverified: 1, delivery_unknown: 1 };
  const retailers = profiles.map(profile => ({
    retailer_id: String(profile.id),
    commercial_freshness: { observed_at: new Date(time), counts: { ...totals } },
  }));
  const reading = scheduledCommercialFreshness(profiles, retailers);
  assert.equal(reading.status, "COMPLETE");
  assert.equal(reading.observed_at, time.toISOString());
  assert.equal(reading.retailer_ids.length, 14);
  assert.ok(reading.retailer_ids.includes("17"));
  assert.ok(reading.retailer_ids.includes("14"));
  assert.deepEqual(reading.unscheduled_retailer_ids, ["13"]);
  assert.deepEqual(reading.counts, {
    candidate: 70, fresh: 28, expiring: 14, expired: 14, unverified: 14, delivery_unknown: 14,
  });
  assert.equal(reading.fresh_ratio, 0.4);

  const missing = scheduledCommercialFreshness(profiles, retailers.filter(row => row.retailer_id !== "17"));
  assert.equal(missing.status, "INCOMPLETE");
  assert.deepEqual(missing.missing_evidence_retailer_ids, ["17"]);
  assert.equal(missing.counts, null);
  assert.equal(missing.fresh_ratio, null);

  retailers.find(row => row.retailer_id === "17").commercial_freshness.observed_at = new Date(time.getTime() + 1);
  const mixed = scheduledCommercialFreshness(profiles, retailers);
  assert.equal(mixed.status, "INCOMPLETE");
  assert.equal(mixed.observed_at, null);
  assert.equal(mixed.counts, null);
});

test("retailer liveness reports observed creation gaps and never assigns an intended cron occurrence", async t => {
  for (const [hours, expected] of [[1, "HEALTHY"], [24, "HEALTHY"], [24.01, "DELAYED"], [33, "DELAYED"], [33.01, "BROKEN"]]) await t.test(`${hours} hours`, () => {
    const f = commercialWatchdogFixture(hours), e = commercialEvaluation(f);
    const r = retailerScheduleLiveness(f.profile, e.stages, f.config.retailer_schedule_liveness, f.now);
    assert.equal(r.status, expected); assert.ok(Math.abs(r.age_minutes - hours * 60) < 1e-8);
    assert.match(r.observation, /NOT_INTENDED_CRON_OCCURRENCE/);
    assert.equal(r.intended_cron_occurrence, undefined);
  });
  const f = commercialWatchdogFixture(), e = commercialEvaluation(f);
  e.stages.latest_ordinary_attempt = e.stages.latest_listed_ordinary_run = null;
  assert.equal(retailerScheduleLiveness(f.profile, e.stages, f.config.retailer_schedule_liveness, f.now).status, "BROKEN");
  for (const mutate of [
    s => { s.history_truncated = true; }, s => { delete s.latest_listed_ordinary_run; },
    s => { s.latest_listed_ordinary_run = { ...s.latest_listed_ordinary_run, created_at: "2027-01-01T00:00:00Z" }; },
  ]) { const f = commercialWatchdogFixture(), e = commercialEvaluation(f); mutate(e.stages);
    assert.equal(retailerScheduleLiveness(f.profile, e.stages, f.config.retailer_schedule_liveness, f.now).status, "UNKNOWN"); }
  const queued = commercialEvaluation(f).stages;
  queued.latest_listed_ordinary_run = { run_id: "900002", event: "schedule", created_at: "2026-12-02T11:59:00Z", run_status: "queued" };
  const delivered = retailerScheduleLiveness(f.profile, queued, f.config.retailer_schedule_liveness, f.now);
  assert.equal(delivered.status, "HEALTHY"); assert.equal(delivered.last_observed_execution_result, "queued");
  assert.equal(retailerScheduleLiveness({ ...f.profile, job_name: "shared-job" }, queued, f.config.retailer_schedule_liveness, f.now).status, "UNKNOWN");
  assert.equal(retailerScheduleLiveness({ ...f.profile, workflow: null }, queued, f.config.retailer_schedule_liveness, f.now), null);
});

test("manual recovery restores commercial freshness without manufacturing scheduled recovery", () => {
  const f = commercialWatchdogFixture(1), e = commercialEvaluation(f);
  Object.assign(f.database, { commercial_fresh_count: 1, commercial_expired_count: 0, commercial_unavailable_offer_ids: [] });
  e.database = f.database;
  e.stages.latest_ordinary_attempt = e.stages.latest_listed_ordinary_run = null;
  const r = applyOperationalSignals(e, f.profile, f.config, f.now);
  assert.equal(r.legacy_integrity_result, "PASS"); assert.equal(r.commercial_freshness.result, "PASS");
  assert.equal(r.schedule_liveness.status, "BROKEN"); assert.equal(r.result, "FAIL");
  const healthyDelivery = commercialEvaluation(f);
  healthyDelivery.stages.latest_ordinary_attempt = { ...f.attempt, result: "FAILED_OR_INCOMPLETE" };
  const failedExecution = applyOperationalSignals({ ...healthyDelivery, result: "FAIL", failures: ["LATEST_ORDINARY_ATTEMPT_INCOMPLETE"] }, f.profile, f.config, f.now);
  assert.equal(failedExecution.schedule_liveness.status, "HEALTHY");
  assert.equal(failedExecution.legacy_integrity_result, "FAIL");
});

test("the single aggregate reuses public boundaries in a strictly read-only role session", async () => {
  const f = commercialWatchdogFixture(), calls = [];
  class FakeClient {
    async connect() {} async end() {}
    async query(sql, params) { calls.push({ sql, params });
      if (sql.startsWith("select session_user")) return { rows: [{ session_user: "supplementscout_production_validator_login", current_user: "retailer_catalogue_production_validator", transaction_read_only: "on" }] };
      return { rows: sql === OFFER_FRESHNESS_SQL ? [f.database] : [] };
    }
  }
  // Synthetic host and FakeClient: TLS configuration is real, no connection is made.
  await watchdogDatabaseEvidence(f.config, { AUTOMATION_WATCHDOG_VALIDATOR_DATABASE_URL: "postgresql://fixture@db.aaaaaaaaaaaaaaaaaaaa.supabase.co:5432/synthetic" }, { Client: FakeClient });
  const aggregate = calls.filter(call => call.sql === OFFER_FRESHNESS_SQL);
  const policy = require("../app/lib/offerFreshness.ts");
  assert.equal(aggregate.length, 1); assert.deepEqual(aggregate[0].params, [["8"], policy.MAXIMUM_CURRENT_OFFER_AGE_HOURS, 9]);
  assert.equal(calls.length, 5); // Existing read-only transaction/role proof plus one data aggregate.
  assert.equal(calls[0].sql, "begin read only"); assert.ok(calls.some(call => call.sql === "set local role retailer_catalogue_production_validator"));
  assert.ok(calls.every(call => !/\b(insert|update|delete|alter|create|drop|truncate)\b/i.test(call.sql)));
  assert.match(OFFER_FRESHNESS_SQL, /interval '48 hours'/); assert.doesNotMatch(OFFER_FRESHNESS_SQL, /interval '24 hours'/);
  assert.match(OFFER_FRESHNESS_SQL, /last_checked_at>=now\(\)-\$2/); assert.match(OFFER_FRESHNESS_SQL, /last_checked_at<now\(\)-\$2/);
  assert.match(OFFER_FRESHNESS_SQL, /last_checked_at<=now\(\)-\(\$2::integer-\$3::integer\)/);
  for (const age of [23, 23 + 1 / 3600000, 24, 24 + 1 / 3600000]) {
    assert.equal(policy.isOfferFresh(new Date(f.now.getTime() - age * 3600000).toISOString(), f.now), age <= policy.MAXIMUM_CURRENT_OFFER_AGE_HOURS);
  }
});

test("shared profile selection and cached history keep successful siblings separate from capture failure", async () => {
  const config = loadWatchdogConfig(), profiles = [16, 15].map(id => config.retailers.find(p => p.id === id));
  const now = new Date("2026-12-02T06:00:00Z"), run = { ...watchdogRun(900001, { conclusion: "failure", createdAt: "2026-12-02T05:49:26Z" }), head_sha: "a".repeat(40) };
  const jobs = profiles.map((p, index) => watchdogJob(p, index ? { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" } : { capture: "failure", apply: "skipped", db_postflight: "skipped", idempotency: "skipped" }, p.job_name));
  const cache = new Map(), calls = [];
  const fetchJson = async url => { calls.push(url); return url.includes("/jobs?") ? { jobs } : { workflow_runs: [run] }; };
  const results = [];
  for (const p of profiles) {
    const r = await runStages(p, "owner/repo", "synthetic", { workflowHistoryCache: cache, historySnapshotKey: "shared-test", historyFreshnessCutoff: "2026-11-30T06:00:00Z", fetchJson });
    results.push(r);
    const live = retailerScheduleLiveness(p, { latest_ordinary_attempt: r.latestOrdinaryAttempt, latest_listed_ordinary_run: r.latestListedOrdinaryRun, history_truncated: r.historyTruncated }, config.retailer_schedule_liveness, now);
    assert.equal(live.status, "HEALTHY");
  }
  assert.equal(results[0].latestOrdinaryAttempt.result, "FAILED_OR_INCOMPLETE");
  assert.equal(results[1].latestOrdinaryAttempt.result, "COMPLETE_SUCCESS");
  assert.equal(calls.length, 3); // One cached listing, freshness anchor and jobs response.
});

test("retailer daily liveness configuration follows existing disjoint workflow selections", () => {
  const config = loadWatchdogConfig(), yaml = require("js-yaml");
  for (const p of activeRetailerProfiles(config).filter(p => p.workflow)) {
    const source = fs.readFileSync(path.join(process.cwd(), ".github/workflows", p.workflow), "utf8"), workflow = yaml.load(source);
    const crons = p.job_name ? [scheduledJobCron(source, p.job_name)] : workflow.on.schedule.map(row => row.cron);
    assert.equal(crons.length, 1); assert.match(crons[0], /^\d+ \d+ \* \* \*$/);
  }
  assert.equal(config.retailer_schedule_liveness.cadence_minutes, 24 * 60);
  assert.equal(config.commercial_freshness.warning_horizon_hours, 6 + 1 + 2);
});

test("expected shared skips do not reset another profile schedule clock across midnight", async () => {
  const config = loadWatchdogConfig(), p = config.retailers.find(p => p.id === 16), sibling = config.retailers.find(p => p.id === 9);
  const source = fs.readFileSync(path.join(process.cwd(), ".github/workflows/fit-house-offer-refresh.yml"), "utf8");
  const recent = { ...watchdogRun(900002, { createdAt: "2026-12-02T00:01:00Z" }), head_sha: "a".repeat(40) };
  const selected = { ...watchdogRun(900001, { createdAt: "2026-12-01T00:01:00Z" }), head_sha: recent.head_sha };
  const success = { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" };
  const result = await runStages(p, "owner/repo", "synthetic", { workflowHistoryCache: new Map(), historySnapshotKey: "expected-skip-test", historyFreshnessCutoff: "2026-11-30T00:00:00Z", fetchJson: async url => {
    if (url.includes("/contents/")) return { encoding: "base64", size: Buffer.byteLength(source), content: Buffer.from(source).toString("base64"), sha: "synthetic-blob" };
    if (url.includes("/runs/900002/jobs")) return { jobs: [watchdogJob(sibling, success, sibling.job_name), { id: 3, name: p.job_name, conclusion: "skipped", steps: [] }] };
    if (url.includes("/runs/900001/jobs")) return { jobs: [watchdogJob(p, success, p.job_name)] };
    return { workflow_runs: url.includes("per_page=1&") ? [recent] : [recent, selected] };
  } });
  assert.equal(result.latestListedOrdinaryRun.run_id, "900001");
  assert.equal(result.unmatchedRecentRuns[0].profile_selection.selection, "EXPECTED_SKIP");
  const live = retailerScheduleLiveness(p, { latest_ordinary_attempt: result.latestOrdinaryAttempt, latest_listed_ordinary_run: result.latestListedOrdinaryRun, history_truncated: false }, config.retailer_schedule_liveness, new Date("2026-12-02T00:05:00Z"));
  assert.equal(live.status, "DELAYED"); assert.equal(live.last_scheduled_run_id, "900001");
  assert.equal(live.intended_cron_occurrence, undefined);
  const pendingJob = { id: 4, name: p.job_name, status: "queued", conclusion: null, steps: [] };
  const pending = workflowAttempt(p, recent, [pendingJob]);
  assert.equal(pending.profile_selection_confirmed, false);
  assert.equal(retailerScheduleLiveness(p, { latest_ordinary_attempt: pending, latest_listed_ordinary_run: workflowRunSummary(recent), history_truncated: false }, config.retailer_schedule_liveness, new Date("2026-12-02T00:05:00Z")).status, "UNKNOWN");
});

test("public policy loads in the real Node runtime without a test TypeScript loader", () => {
  const { execFileSync } = require("node:child_process");
  const result = execFileSync(process.execPath, ["-e", 'require("./scripts/automation-reliability-watchdog").loadConfig();process.stdout.write(String(require("./app/lib/offerFreshness.ts").MAXIMUM_CURRENT_OFFER_AGE_HOURS));'], { cwd: process.cwd(), encoding: "utf8" });
  assert.equal(result, "24");
});

test("watchdog summary retains existing status consumers and exposes three independent signals", () => {
  const source = fs.readFileSync(path.join(process.cwd(), ".github/workflows/automation-reliability-watchdog.yml"), "utf8");
  const workflow = require("js-yaml").load(source);
  assert.deepEqual(workflow.on.schedule, [{ cron: "11 */6 * * *" }]);
  assert.deepEqual(workflow.permissions, { actions: "read", contents: "read" });
  assert.equal(workflow.jobs.watchdog.environment, "production-readonly");
  const summary = workflow.jobs.watchdog.steps.find(s => s.name === "Publish watchdog summary").run;
  for (const field of ["monitor_status", "commercial_freshness", "scheduled_commercial_freshness", "schedule_liveness", "legacy_integrity_result"]) assert.ok(summary.includes(field));
  assert.deepEqual([watchdogExitCode("SUCCESS"), watchdogExitCode("WAITING_FOR_DECISION"), watchdogExitCode("FAILED_SYSTEM")], [0, 0, 1]);
});

test("watchdog isolates artifacts for jobs sharing one workflow", () => {
  assert.equal(
    artifactBelongsToProfile(
      { id: 9 },
      { name: "fit-house-offer-refresh-35320273158-1" },
    ),
    true,
  );
  assert.equal(
    artifactBelongsToProfile(
      { id: 9 },
      { name: "10reps-offer-refresh-35320273158-1" },
    ),
    false,
  );
  assert.equal(
    artifactBelongsToProfile(
      { id: 14 },
      { name: "10reps-offer-refresh-35320273158-1" },
    ),
    true,
  );
  assert.equal(
    artifactBelongsToProfile(
      { id: 14 },
      { name: "fit-house-offer-refresh-35320273158-1" },
    ),
    false,
  );
  assert.equal(
    artifactBelongsToProfile(
      { id: 7 },
      { name: "simply-supplements-offer-refresh-35330700189-1" },
    ),
    true,
  );
});
const {
  PROFILES: postflightProfiles,
  approvedOfferIds,
} = require("./retailer-offer-refresh-postflight");
const { seal: sealEbayRefreshEvidence } = require("./ebay-refresh-evidence-sealer");
const { canonicalHash } = require("./lib/ebay-artifact-bound-contract");

const now = new Date("2026-07-06T12:00:00.000Z");

function product(overrides = {}) {
  return {
    id: "1",
    slug: "product-one",
    name: "Product One",
    gtin: "123",
    brand: "Brand",
    category: "Creatine",
    image: "https://images.test/one.jpg",
    is_active: true,
    merged_into_product_id: null,
    merged_at: null,
    unit_pricing_verified: true,
    nutrition_verified: true,
    ...overrides,
  };
}

function offer(overrides = {}) {
  return {
    id: "101",
    product_id: "1",
    retailer_id: "10",
    price: 10,
    shipping_cost: 2,
    in_stock: true,
    last_checked_at: "2026-07-05T12:00:00.000Z",
    ...overrides,
  };
}

function dataSource({ products, offers, retailers }) {
  const calls = { productPages: [], offerPages: [], retailerFetches: 0 };

  return {
    calls,
    dataSource: {
      async fetchActiveProductsPage(from, to) {
        calls.productPages.push({ from, to });

        return products.slice(from, to + 1);
      },
      async fetchOffersPage(from, to) {
        calls.offerPages.push({ from, to });

        return offers.slice(from, to + 1);
      },
      async fetchRetailers() {
        calls.retailerFetches += 1;

        return retailers;
      },
    },
  };
}

test("invalid catalog health filters fall back safely", () => {
  assert.deepEqual(
    normalizeCatalogHealthFilters({
      issue: "delete-everything",
      retailer: " 3 ",
      category: " Whey   Protein ",
      staleAge: "forever",
      page: "-99",
    }),
    {
      issue: "zero-offers",
      retailer: "3",
      category: "Whey Protein",
      staleAge: "7d",
      page: 1,
    }
  );
});

test("valid catalog health filters are accepted", () => {
  assert.deepEqual(
    normalizeCatalogHealthFilters({
      issue: "stale-offers",
      retailer: "10",
      category: "Creatine",
      staleAge: "30d",
      page: "3",
    }),
    {
      issue: "stale-offers",
      retailer: "10",
      category: "Creatine",
      staleAge: "30d",
      page: 3,
    }
  );
});

test("catalog health summary counts products and offers", async () => {
  const fixture = dataSource({
    products: [
      product({ id: "1", name: "Zero Offer" }),
      product({ id: "2", name: "One Offer", category: "Pre-Workout" }),
      product({ id: "3", name: "Two Offer", gtin: "", image: null }),
      product({
        id: "4",
        name: "Missing Data",
        brand: "",
        category: "",
        unit_pricing_verified: false,
        nutrition_verified: false,
      }),
    ],
    offers: [
      offer({ id: "201", product_id: "2", last_checked_at: null }),
      offer({ id: "301", product_id: "3", retailer_id: "10" }),
      offer({
        id: "302",
        product_id: "3",
        retailer_id: "11",
        last_checked_at: "2026-06-01T12:00:00.000Z",
      }),
      offer({ id: "401", product_id: "4", in_stock: false }),
    ],
    retailers: [
      { id: "10", name: "Retailer One", slug: "retailer-one" },
      { id: "11", name: "Retailer Two", slug: "retailer-two" },
      { id: "12", name: "No Stock Retailer", slug: "no-stock" },
    ],
  });
  const report = await getCatalogHealthReport({
    filters: normalizeCatalogHealthFilters({}),
    now,
    dataSource: fixture.dataSource,
  });

  assert.equal(report.summary.activeUnmergedProducts, 4);
  assert.equal(report.summary.productsWithZeroInStockOffers, 2);
  assert.equal(report.summary.productsWithOneInStockOffer, 1);
  assert.equal(report.summary.productsWithTwoOrMoreInStockOffers, 1);
  assert.equal(report.summary.productsMissingGtin, 1);
  assert.equal(report.summary.productsMissingImage, 1);
  assert.equal(report.summary.productsMissingBrand, 1);
  assert.equal(report.summary.productsMissingCategory, 1);
  assert.equal(report.summary.productsWithPotentiallyStaleOffers, 2);
  assert.equal(report.summary.retailersWithZeroInStockOffers, 1);
  assert.equal(report.summary.staleOffersOlderThan7Days, 1);
  assert.equal(report.summary.staleOffersOlderThan30Days, 1);
  assert.equal(report.summary.staleOffersNeverChecked, 1);
  assert.equal(report.status, "Critical");
  assert.equal(report.categoryQuality.rows.some((row) => row.flagged), true);
  assert.deepEqual(report.retailerReliability, [
    {
      id: "12",
      name: "No Stock Retailer",
      totalOffers: 0,
      staleOffersOlderThan48Hours: 0,
      staleOffersOlderThan7Days: 0,
      staleOffersOlderThan30Days: 0,
      neverCheckedOffers: 0,
      oldestCheck: null,
      newestCheck: null,
      productsWithoutInStockOffer: 0,
    },
    {
      id: "10",
      name: "Retailer One",
      totalOffers: 3,
      staleOffersOlderThan48Hours: 0,
      staleOffersOlderThan7Days: 0,
      staleOffersOlderThan30Days: 0,
      neverCheckedOffers: 1,
      oldestCheck: "2026-07-05T12:00:00.000Z",
      newestCheck: "2026-07-05T12:00:00.000Z",
      productsWithoutInStockOffer: 1,
    },
    {
      id: "11",
      name: "Retailer Two",
      totalOffers: 1,
      staleOffersOlderThan48Hours: 1,
      staleOffersOlderThan7Days: 1,
      staleOffersOlderThan30Days: 1,
      neverCheckedOffers: 0,
      oldestCheck: "2026-06-01T12:00:00.000Z",
      newestCheck: "2026-06-01T12:00:00.000Z",
      productsWithoutInStockOffer: 0,
    },
  ]);
  assert.deepEqual(fixture.calls.productPages, [{ from: 0, to: 999 }]);
  assert.deepEqual(fixture.calls.offerPages, [{ from: 0, to: 999 }]);
  assert.equal(fixture.calls.retailerFetches, 1);
});

test("catalog health retailer reliability uses an exact 48-hour boundary", async () => {
  const fixture = dataSource({
    products: [product({ id: "1" }), product({ id: "2" })],
    offers: [
      offer({
        id: "101",
        product_id: "1",
        last_checked_at: "2026-07-04T12:00:00.000Z",
      }),
      offer({
        id: "102",
        product_id: "2",
        last_checked_at: "2026-07-04T12:00:01.000Z",
      }),
    ],
    retailers: [{ id: "10", name: "Retailer One", slug: "retailer-one" }],
  });
  const report = await getCatalogHealthReport({
    filters: normalizeCatalogHealthFilters({}),
    now,
    dataSource: fixture.dataSource,
  });

  assert.equal(report.retailerReliability[0].totalOffers, 2);
  assert.equal(report.retailerReliability[0].staleOffersOlderThan48Hours, 1);
});

test("catalog health in-stock counts require positive prices", async () => {
  const fixture = dataSource({
    products: [
      product({ id: "1", name: "Valid Plus Zero" }),
      product({ id: "2", name: "Zero Price Only" }),
      product({ id: "3", name: "Negative Price Only" }),
    ],
    offers: [
      offer({ id: "101", product_id: "1", price: 10 }),
      offer({ id: "102", product_id: "1", price: 0 }),
      offer({ id: "201", product_id: "2", price: 0 }),
      offer({ id: "301", product_id: "3", price: -1 }),
    ],
    retailers: [{ id: "10", name: "Retailer One", slug: "retailer-one" }],
  });
  const report = await getCatalogHealthReport({
    filters: normalizeCatalogHealthFilters({}),
    now,
    dataSource: fixture.dataSource,
  });

  assert.equal(report.summary.productsWithZeroInStockOffers, 2);
  assert.equal(report.summary.productsWithOneInStockOffer, 1);
  assert.equal(report.summary.productsWithTwoOrMoreInStockOffers, 0);
  assert.deepEqual(
    report.oneOfferProducts.rows.map((row) => row.name),
    ["Valid Plus Zero"]
  );
});

test("catalog health delivered price requires known valid shipping", async () => {
  const fixture = dataSource({
    products: [
      product({ id: "1", name: "Unknown Shipping" }),
      product({ id: "2", name: "Known Shipping" }),
      product({ id: "3", name: "Invalid Shipping" }),
      product({ id: "4", name: "Free Shipping" }),
    ],
    offers: [
      offer({ id: "101", product_id: "1", price: 10, shipping_cost: null }),
      offer({ id: "201", product_id: "2", price: 10, shipping_cost: 3.5 }),
      offer({ id: "301", product_id: "3", price: 10, shipping_cost: "nope" }),
      offer({ id: "401", product_id: "4", price: 19.99, shipping_cost: 0 }),
    ],
    retailers: [{ id: "10", name: "Retailer One", slug: "retailer-one" }],
  });
  const report = await getCatalogHealthReport({
    filters: normalizeCatalogHealthFilters({ issue: "one-offer" }),
    now,
    dataSource: fixture.dataSource,
  });
  const rowsByName = new Map(
    report.oneOfferProducts.rows.map((row) => [row.name, row])
  );

  assert.equal(rowsByName.get("Unknown Shipping").totalDeliveredPrice, null);
  assert.equal(rowsByName.get("Known Shipping").totalDeliveredPrice, 13.5);
  assert.equal(rowsByName.get("Invalid Shipping").totalDeliveredPrice, null);
  assert.equal(rowsByName.get("Free Shipping").shipping, 0);
  assert.equal(rowsByName.get("Free Shipping").totalDeliveredPrice, 19.99);
});

test("catalog health invalid retailer and category filters fall back after loading options", async () => {
  const fixture = dataSource({
    products: [product({ id: "1", name: "Visible Product" })],
    offers: [offer({ id: "101", product_id: "1", retailer_id: "10" })],
    retailers: [{ id: "10", name: "Retailer One", slug: "retailer-one" }],
  });
  const report = await getCatalogHealthReport({
    filters: normalizeCatalogHealthFilters({
      retailer: "missing-retailer",
      category: "Missing Category",
    }),
    now,
    dataSource: fixture.dataSource,
  });

  assert.equal(report.filters.retailer, "");
  assert.equal(report.filters.category, "");
  assert.equal(report.oneOfferProducts.totalRows, 1);
});

test("catalog health stale counts keep never-checked separate and include out-of-stock offers", async () => {
  const fixture = dataSource({
    products: [
      product({ id: "1", name: "Eight Days Old" }),
      product({ id: "2", name: "Thirty Five Days Old" }),
      product({ id: "3", name: "Never Checked" }),
      product({ id: "4", name: "Out Of Stock Stale" }),
    ],
    offers: [
      offer({
        id: "101",
        product_id: "1",
        last_checked_at: "2026-06-28T12:00:00.000Z",
      }),
      offer({
        id: "201",
        product_id: "2",
        last_checked_at: "2026-06-01T12:00:00.000Z",
      }),
      offer({ id: "301", product_id: "3", last_checked_at: null }),
      offer({
        id: "401",
        product_id: "4",
        in_stock: false,
        last_checked_at: "2026-06-01T12:00:00.000Z",
      }),
    ],
    retailers: [{ id: "10", name: "Retailer One", slug: "retailer-one" }],
  });
  const report = await getCatalogHealthReport({
    filters: normalizeCatalogHealthFilters({ issue: "stale-offers" }),
    now,
    dataSource: fixture.dataSource,
  });

  assert.equal(report.summary.staleOffersOlderThan7Days, 3);
  assert.equal(report.summary.staleOffersOlderThan30Days, 2);
  assert.equal(report.summary.staleOffersNeverChecked, 1);
  assert(
    report.staleOffers.rows.some(
      (row) => row.product === "Out Of Stock Stale" && row.inStock === false
    )
  );
});

test("catalog health row guard throws instead of returning partial metrics", async () => {
  const oversizedProducts = Array.from({ length: 20001 }, (_, index) =>
    product({ id: String(index + 1), name: `Product ${index + 1}` })
  );
  const fixture = dataSource({
    products: oversizedProducts,
    offers: [],
    retailers: [],
  });

  await assert.rejects(
    () =>
      getCatalogHealthReport({
        filters: normalizeCatalogHealthFilters({}),
        now,
        dataSource: fixture.dataSource,
      }),
    (error) =>
      error instanceof Error &&
      error.message.includes(CATALOG_HEALTH_ROW_GUARD_MESSAGE) &&
      error.message.includes("product")
  );

  assert.equal(fixture.calls.productPages.length, 21);
});

test("catalog health row guard has a visible admin warning and no complete report", () => {
  const message = getCatalogHealthLoadErrorMessage(
    new Error(`${CATALOG_HEALTH_ROW_GUARD_MESSAGE} (product)`)
  );

  assert.match(message, /too large to generate safely/);
  assert.match(message, /database view or RPC/i);
  assert.equal(message.includes("Unable to load catalog health."), false);
});

test("catalog health pagination validates requested page", async () => {
  const products = Array.from({ length: 30 }, (_, index) =>
    product({ id: String(index + 1), name: `Product ${index + 1}` })
  );
  const fixture = dataSource({
    products,
    offers: [],
    retailers: [],
  });
  const report = await getCatalogHealthReport({
    filters: normalizeCatalogHealthFilters({ page: "999" }),
    now,
    dataSource: fixture.dataSource,
  });

  assert.equal(report.zeroOfferProducts.totalRows, 30);
  assert.equal(report.zeroOfferProducts.page, 2);
  assert.equal(report.zeroOfferProducts.totalPages, 2);
  assert.equal(report.zeroOfferProducts.rows.length, 5);
});

test("catalog health page authenticates before loading report", () => {
  const pageSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "catalog-health", "page.tsx"),
    "utf8"
  );
  const authIndex = pageSource.indexOf("await requireAdminPage()");
  const importIndex = pageSource.indexOf('await import("../lib/catalogHealth")');
  const loadIndex = pageSource.indexOf("loadCatalogHealthReport({ filters })");

  assert(authIndex >= 0);
  assert(importIndex > authIndex);
  assert(loadIndex > authIndex);
  assert.equal(pageSource.includes("SUPABASE_SERVICE_ROLE_KEY"), false);
  assert.equal(pageSource.includes("supabaseAdmin"), false);
});

test("catalog health renders per-retailer DB freshness without inventing workflow state", () => {
  const componentsSource = fs.readFileSync(
    path.join(process.cwd(), "app", "admin", "catalog-health", "components.tsx"),
    "utf8"
  );

  assert.match(componentsSource, /Retailer database freshness/);
  assert.match(componentsSource, /Older than 48h/);
  assert.match(componentsSource, /Products without this retailer in stock/);
  assert.match(componentsSource, /monitored separately by the/);
  assert.match(componentsSource, /Automation Reliability Watchdog/);
});

test("catalog health joins the shared review queue without inferring workflow or cron state", () => {
  const page = fs.readFileSync(path.join(process.cwd(), "app", "admin", "catalog-health", "page.tsx"), "utf8");
  const loader = fs.readFileSync(path.join(process.cwd(), "app", "admin", "lib", "automationReviewHealth.ts"), "utf8");
  const components = fs.readFileSync(path.join(process.cwd(), "app", "admin", "catalog-health", "components.tsx"), "utf8");
  assert.match(page, /loadAutomationReviewCounts/);
  assert.match(loader, /loadReviewQueuePage/);
  assert.doesNotMatch(loader, /\.from\(|\.limit\(/);
  assert.match(components, /Pending review/);
  assert.match(components, /Source unavailable/);
  assert.match(components, /\/admin\/automation-review\?status=PENDING/);
  assert.match(components, /are not inferred from timestamps/);
});

test("automation watchdog covers all retailers on a read-only six-hour schedule", () => {
  const config = loadWatchdogConfig();
  const workflow = fs.readFileSync(
    path.join(process.cwd(), ".github/workflows/automation-reliability-watchdog.yml"),
    "utf8"
  );
  assert.equal(config.retailers.length, 15);
  assert.equal(activeRetailerProfiles(config).length, 14);
  assert.equal(config.retailers.find(profile => profile.id === 17).enabled, false);
  assert.equal(config.retailers.find(profile => profile.id === 17).workflow, "fit-house-offer-refresh.yml");
  assert.equal(config.monitored_backlog.retailers["17"], undefined);
  assert.ok(!activeRetailerProfiles(config).some(profile => profile.id === 17));
  assert.equal(config.schema_version, 3);
  assert.equal(config.maximum_success_age_hours, 48);
  assert.deepEqual(config.platform_checks, [{
    id: "review_queue_worker_schedule",
    type: "workflow_liveness",
    workflow: "automation-review-queue-worker.yml",
    expected_event: "schedule",
    cadence_minutes: 30,
    healthy_max_age_minutes: 60,
    delayed_max_age_minutes: 120,
    warning_code: "REVIEW_QUEUE_WORKER_SCHEDULE_DELAYED",
    failure_code: "REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN",
  }]);
  assert.match(workflow, /cron: "11 \*\/6 \* \* \*"/);
  assert.match(workflow, /actions: read/);
  assert.match(workflow, /JONS_SYNC_VALIDATOR_DATABASE_URL/);
  assert.match(workflow, /Monitor status: \$\{r\.monitor_status\}/);
  assert.match(workflow, /Global warnings: \$\{\(r\.global_warnings \|\| \[\]\)/);
  assert.match(workflow, /Platform \$\{x\.id\}: \$\{x\.status\}/);
  assert.doesNotMatch(
    workflow,
    /APPROVER_DATABASE_URL|EXECUTOR_DATABASE_URL|SUPABASE_SERVICE_ROLE_KEY/
  );
  assert.throws(
    () => parseWatchdogArgs(["--output=docs/watchdog.json"]),
    /inside repository tmp/
  );
});

test("review worker liveness classifies a scheduled run aged 30 minutes as healthy", () => {
  const result = workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(30)], workflowLivenessNow);
  assert.equal(result.status, "HEALTHY");
  assert.equal(result.age_minutes, 30);
  assert.equal(result.warning_code, null);
  assert.equal(result.failure_code, null);
});

test("review worker liveness keeps the exact 60-minute boundary healthy", () => {
  assert.equal(
    workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(60)], workflowLivenessNow).status,
    "HEALTHY",
  );
});

test("review worker liveness classifies a scheduled run aged 61 minutes as delayed", () => {
  const result = workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(61)], workflowLivenessNow);
  assert.equal(result.status, "DELAYED");
  assert.equal(result.warning_code, "REVIEW_QUEUE_WORKER_SCHEDULE_DELAYED");
  assert.equal(result.failure_code, null);
});

test("review worker liveness keeps the exact 120-minute boundary delayed", () => {
  assert.equal(
    workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(120)], workflowLivenessNow).status,
    "DELAYED",
  );
});

test("review worker liveness classifies a scheduled run aged 121 minutes as broken", () => {
  const result = workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(121)], workflowLivenessNow);
  assert.equal(result.status, "BROKEN");
  assert.equal(result.warning_code, null);
  assert.equal(result.failure_code, "REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN");
});

test("review worker liveness is broken when no scheduled run exists", () => {
  const result = workflowLivenessResult(workflowLivenessConfig(), [], workflowLivenessNow);
  assert.equal(result.status, "BROKEN");
  assert.equal(result.last_scheduled_run_id, null);
  assert.equal(result.age_minutes, null);
  assert.equal(result.failure_code, "REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN");
});

test("recent workflow_dispatch activity cannot hide a stale scheduled worker run", () => {
  const result = workflowLivenessResult(workflowLivenessConfig(), [
    workflowRunAtAge(5, { id: 2, event: "workflow_dispatch" }),
    workflowRunAtAge(121, { id: 1 }),
  ], workflowLivenessNow);
  assert.equal(result.status, "BROKEN");
  assert.equal(result.last_scheduled_run_id, "1");
  assert.equal(result.age_minutes, 121);
});

test("manual review worker runs never count as scheduler health", () => {
  const result = workflowLivenessResult(workflowLivenessConfig(), [
    workflowRunAtAge(1, { id: 3, event: "workflow_dispatch" }),
  ], workflowLivenessNow);
  assert.equal(result.status, "BROKEN");
  assert.equal(result.last_scheduled_run_id, null);
});

test("review worker liveness uses one bounded scheduled-only GitHub query", async () => {
  const calls = [];
  const result = await workflowLivenessCheck(
    workflowLivenessConfig(),
    "owner/repo",
    "test-token",
    workflowLivenessNow,
    {
      snapshotKey: "watchdog-123",
      fetchJson: async (url) => {
        calls.push(url);
        return { workflow_runs: [workflowRunAtAge(5)] };
      },
    },
  );
  assert.equal(result.status, "HEALTHY");
  assert.equal(calls.length, 1);
  assert.match(calls[0], /automation-review-queue-worker\.yml\/runs\?event=schedule&per_page=1&page=1/);
  assert.match(calls[0], /watchdog_snapshot=watchdog-123/);
});

test("an unresolved review worker workflow is a broken scheduler check", async () => {
  const missing = new Error("GitHub API 404");
  missing.status = 404;
  const result = await workflowLivenessCheck(
    workflowLivenessConfig(),
    "owner/repo",
    "test-token",
    workflowLivenessNow,
    { fetchJson: async () => { throw missing; } },
  );
  assert.equal(result.status, "BROKEN");
  assert.equal(result.failure_code, "REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN");
  assert.equal(result.observation_error, "GitHub API 404");
});

test("GitHub API infrastructure failure is not misreported as scheduler broken", async () => {
  const output = path.join(process.cwd(), "tmp", `watchdog-liveness-api-${process.pid}.json`);
  const report = await runWatchdog({ output }, {
    config: {
      maximum_success_age_hours: 48,
      platform_checks: [workflowLivenessConfig()],
      monitored_backlog: { closeout_snapshot_sha256: "0".repeat(64), retailers: {} },
      retailers: [],
    },
    env: { GITHUB_REPOSITORY: "owner/repo", GITHUB_TOKEN: "test-token", GITHUB_RUN_ID: "watchdog-api-test" },
    now: workflowLivenessNow,
    databaseEvidence: async () => new Map(),
    workflowLivenessCheck: async () => { throw new Error("GitHub API 503"); },
  });
  fs.rmSync(output, { force: true });
  assert.equal(report.monitor_status, "FAILED_SYSTEM");
  assert.deepEqual(report.global_failures, ["MONITORING_INFRASTRUCTURE_ERROR"]);
  assert.equal(report.global_failures.includes("REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN"), false);
  assert.equal(report.platform_checks[0].status, "MONITORING_INFRASTRUCTURE_ERROR");
  assert.equal(report.database_writes, 0);
});

test("healthy review worker liveness does not change retailer result semantics", () => {
  const healthy = workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(30)], workflowLivenessNow);
  const summary = summarizeWatchdogResult([{ result: "PASS_WITH_REVIEW" }], {
    globalFailures: healthy.failure_code ? [healthy.failure_code] : [],
  });
  assert.equal(summary.result, "PASS_WITH_REVIEW");
  assert.equal(summary.monitorStatus, "WAITING_FOR_DECISION");
  assert.deepEqual(summary.globalFailures, []);
});

test("delayed review worker liveness emits a global warning only", () => {
  const delayed = workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(61)], workflowLivenessNow);
  const summary = summarizeWatchdogResult([{ result: "PASS" }], {
    globalFailures: delayed.failure_code ? [delayed.failure_code] : [],
  });
  assert.equal(delayed.warning_code, "REVIEW_QUEUE_WORKER_SCHEDULE_DELAYED");
  assert.equal(delayed.failure_code, null);
  assert.equal(summary.result, "PASS");
  assert.equal(summary.monitorStatus, "SUCCESS");
});

test("broken review worker liveness produces the global failure and FAILED_SYSTEM", () => {
  const broken = workflowLivenessResult(workflowLivenessConfig(), [workflowRunAtAge(121)], workflowLivenessNow);
  const summary = summarizeWatchdogResult([{ result: "PASS" }], {
    globalFailures: [broken.failure_code],
  });
  assert.deepEqual(summary.globalFailures, ["REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN"]);
  assert.equal(summary.result, "FAIL");
  assert.equal(summary.monitorStatus, "FAILED_SYSTEM");
});

test("review worker liveness adds no request, queue, worker or database write path", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-reliability-watchdog.js"), "utf8");
  assert.doesNotMatch(source, /require\([^\n]*(automation-review-queue-worker|automation-review-publisher|execution-request)/);
  assert.doesNotMatch(source, /workflow_dispatches|\/dispatches|publishAutomationReview|executeAutomationReview/);
});

test("automation watchdog requires fresh capture, apply, DB postflight and exact execution counts", () => {
  const completed = "2026-08-30T03:00:00.000Z";
  const input = {
    profile: { id: 3, name: "Whey Okay", workflow: "whey.yml" },
    stages: {
      capture: { completed_at: completed, run_id: "1", head_sha: "a" },
      apply: { completed_at: completed, run_id: "1", head_sha: "a" },
      db_postflight: { completed_at: completed, run_id: "1", head_sha: "a" },
    },
    contract: {
      result: "PASS_WITH_REVIEW",
      approved_mapping_count: 586,
      executable_plan_count: 576,
      executed_plan_count: 576,
      review_row_count: 10,
      blocked_row_count: 0,
      review_offer_ids: [],
    },
    database: { offer_count: 586, offers_older_than_48h: 0 },
  };
  const now = new Date("2026-08-30T04:00:00.000Z");
  assert.equal(evaluateRetailer(input, now, 48).result, "PASS_WITH_REVIEW");
  const failed = evaluateRetailer(
    {
      ...input,
      stages: { ...input.stages, db_postflight: null },
      contract: { ...input.contract, executed_plan_count: 575 },
      database: { ...input.database, offers_older_than_48h: 1 },
    },
    now,
    48
  );
  assert.equal(failed.result, "FAIL");
  assert.deepEqual(failed.failures, [
    "DB_POSTFLIGHT_SUCCESS_MISSING",
    "EXECUTED_PLAN_COUNT_MISMATCH",
    "APPROVED_SCOPE_PARTITION_MISMATCH",
    "DATABASE_OFFERS_OLDER_THAN_48H",
  ]);
});

test("automation watchdog accepts only an exact bounded operation with same-run postflight", () => {
  const completed = "2026-10-01T08:18:49.000Z";
  const runId = "36835371096";
  const stages = {
    capture: { completed_at: completed, run_id: runId, head_sha: "a", conclusion: "success" },
    apply: { completed_at: completed, run_id: runId, head_sha: "a", conclusion: "success" },
    db_postflight: { completed_at: completed, run_id: runId, head_sha: "a", conclusion: "success" },
    idempotency: { completed_at: completed, run_id: runId, head_sha: "a", conclusion: "success" },
  };
  const executionOfferIds = Array.from({ length: 20 }, (_, index) => String(690 + index));
  const reviewOfferIds = Array.from({ length: 14 }, (_, index) => String(900 + index));
  const approvedOfferIds = Array.from({ length: 286 }, (_, index) => String(689 + index));
  const contract = {
    result: "PASS_WITH_REVIEW",
    approved_mapping_count: 286,
    executable_plan_count: 20,
    executed_plan_count: 20,
    review_row_count: 14,
    blocked_row_count: 0,
    scope: { mappings: 286, offers: 286, children: 1, rows: 20 },
    execution_offer_ids: executionOfferIds,
    review_offer_ids: reviewOfferIds,
    approved_offer_ids: approvedOfferIds,
    approved_scope_hash: "a".repeat(64),
  };
  const input = {
    profile: { id: 9, name: "Fit House", workflow: "fit-house.yml", stages: { capture: [], apply: [], db_postflight: [], idempotency: ["idempotency"] } },
    stages,
    contract,
    database: { offer_count: 286, offers_older_than_48h: 0 },
  };
  const now = new Date("2026-10-01T09:00:00.000Z");
  const accepted = evaluateRetailer(input, now, 48);
  assert.equal(accepted.result, "PASS_WITH_REVIEW");
  assert.deepEqual(accepted.failures, []);
  assert.equal(accepted.scope_partition.model, "BOUNDED_OPERATION_SCOPE_V1");
  assert.equal(accepted.scope_partition.operation_partition_count, 34);
  assert.equal(accepted.scope_partition.unselected_no_write_count, 252);

  const invalidCases = [
    ["missing scope", { contract: { ...contract, scope: null } }],
    ["scope mappings drift", { contract: { ...contract, scope: { ...contract.scope, mappings: 285 } } }],
    ["scope offers drift", { contract: { ...contract, scope: { ...contract.scope, offers: 285 } } }],
    ["scope rows drift", { contract: { ...contract, scope: { ...contract.scope, rows: 19 } } }],
    ["short execution ids", { contract: { ...contract, execution_offer_ids: executionOfferIds.slice(1) } }],
    ["extra execution id", { contract: { ...contract, execution_offer_ids: [...executionOfferIds, "9999"] } }],
    ["duplicate execution id", { contract: { ...contract, execution_offer_ids: [...executionOfferIds.slice(0, 19), executionOfferIds[0]] } }],
    ["missing review id", { contract: { ...contract, review_offer_ids: reviewOfferIds.slice(1) } }],
    ["duplicate review id", { contract: { ...contract, review_offer_ids: [...reviewOfferIds.slice(0, 13), reviewOfferIds[0]] } }],
    ["overlapping ids", { contract: { ...contract, review_offer_ids: [executionOfferIds[0], ...reviewOfferIds.slice(1)] } }],
    ["non-numeric execution id", { contract: { ...contract, execution_offer_ids: ["NOT_AN_APPROVED_OFFER", ...executionOfferIds.slice(1)] } }],
    ["execution id outside approved scope", { contract: { ...contract, execution_offer_ids: ["9999", ...executionOfferIds.slice(1)] } }],
    ["review id outside approved scope", { contract: { ...contract, review_offer_ids: ["9999", ...reviewOfferIds.slice(1)] } }],
    ["missing approved scope ids", { contract: { ...contract, approved_offer_ids: null } }],
    ["short approved scope ids", { contract: { ...contract, approved_offer_ids: approvedOfferIds.slice(1) } }],
    ["missing approved scope hash", { contract: { ...contract, approved_scope_hash: null } }],
    ["partition above approved", { contract: { ...contract, approved_mapping_count: 33, scope: { mappings: 33, offers: 33, rows: 20 } } }],
    ["executed mismatch", { contract: { ...contract, executed_plan_count: 19 } }],
    ["blocked row", { contract: { ...contract, blocked_row_count: 1 } }],
    ["missing postflight", { stages: { ...stages, db_postflight: null } }],
    ["failed postflight", { stages: { ...stages, db_postflight: { ...stages.db_postflight, conclusion: "failure" } } }],
    ["cross-run postflight", { stages: { ...stages, db_postflight: { ...stages.db_postflight, run_id: "other" } } }],
    ["cross-sha postflight", { stages: { ...stages, db_postflight: { ...stages.db_postflight, head_sha: "other" } } }],
  ];
  for (const [label, overrides] of invalidCases) {
    const rejected = evaluateRetailer({
      ...input,
      ...overrides,
      contract: overrides.contract ?? input.contract,
      stages: overrides.stages ?? input.stages,
    }, now, 48);
    assert(rejected.failures.includes("APPROVED_SCOPE_PARTITION_MISMATCH"), label);
    assert.equal(rejected.scope_partition.result, "FAIL", label);
  }

  const discountContract = {
    ...contract,
    result: "PASS",
    approved_mapping_count: 109,
    executable_plan_count: 95,
    executed_plan_count: 95,
    review_row_count: 0,
    scope: { mappings: 109, offers: 109, children: 1, rows: 95 },
    execution_offer_ids: Array.from({ length: 95 }, (_, index) => String(1000 + index)),
    review_offer_ids: [],
    approved_offer_ids: Array.from({ length: 109 }, (_, index) => String(1000 + index)),
  };
  const discount = evaluateRetailer({
    ...input,
    profile: { id: 4, name: "Discount Supplements", workflow: "discount.yml" },
    contract: discountContract,
    database: { offer_count: 109, offers_older_than_48h: 0 },
  }, now, 48);
  assert.equal(discount.result, "PASS");
  assert.equal(discount.scope_partition.model, "BOUNDED_OPERATION_SCOPE_V1");
  assert.equal(discount.scope_partition.unselected_no_write_count, 14);

  const zeroExecutionReview = evaluateRetailer({
    ...input,
    contract: {
      ...contract,
      executable_plan_count: 0,
      executed_plan_count: 0,
      scope: { mappings: 286, offers: 286, children: 0, rows: 0 },
      execution_offer_ids: [],
    },
  }, now, 48);
  assert.equal(zeroExecutionReview.result, "PASS_WITH_REVIEW");
  assert.equal(zeroExecutionReview.scope_partition.model, "BOUNDED_OPERATION_SCOPE_V1");
  assert.equal(zeroExecutionReview.scope_partition.unselected_no_write_count, 272);

  const fullScope = evaluateRetailer({
    ...input,
    contract: {
      ...contract,
      approved_mapping_count: 6,
      executable_plan_count: 4,
      executed_plan_count: 4,
      review_row_count: 2,
      scope: null,
    },
  }, now, 48);
  assert.equal(fullScope.result, "PASS_WITH_REVIEW");
  assert.equal(fullScope.scope_partition.model, "FULL_APPROVED_SCOPE_V1");

  for (const invalidFullContract of [
    { ...fullScope.contract, executed_plan_count: 3 },
    { ...fullScope.contract, blocked_row_count: 1, approved_mapping_count: 7 },
  ]) {
    const rejected = evaluateRetailer({ ...input, contract: invalidFullContract }, now, 48);
    assert.equal(rejected.scope_partition.result, "FAIL");
  }

  const recordedEvidence = JSON.parse(fs.readFileSync(path.join(
    process.cwd(),
    "docs/retailer-automation/evidence/RA-STAB-01-WATCHDOG-CORRELATION-2026-10-01.json",
  ), "utf8")).bounded_scope_contract_follow_up;
  const recordedReplay = evaluateRetailer({
    ...input,
    stages: Object.fromEntries(["capture", "apply", "db_postflight", "idempotency"].map((stage) => [stage, {
      completed_at: completed,
      run_id: recordedEvidence.source_workflow_run_id,
      head_sha: recordedEvidence.source_commit_sha,
      conclusion: "success",
    }])),
    contract: {
      result: "PASS_WITH_REVIEW",
      approved_mapping_count: recordedEvidence.local_read_only_replay.approved_mapping_count,
      executable_plan_count: recordedEvidence.local_read_only_replay.executable_plan_count,
      executed_plan_count: recordedEvidence.local_read_only_replay.executed_plan_count,
      review_row_count: recordedEvidence.local_read_only_replay.review_row_count,
      blocked_row_count: recordedEvidence.local_read_only_replay.blocked_row_count,
      scope: { mappings: 286, offers: 286, rows: 20 },
      approved_offer_ids: recordedEvidence.approved_offer_ids,
      approved_scope_hash: recordedEvidence.approved_scope_hash,
      execution_offer_ids: recordedEvidence.execution_offer_ids,
      review_offer_ids: recordedEvidence.review_offer_ids,
    },
  }, now, 48);
  assert.equal(recordedEvidence.source_artifact_digest, "sha256:84baa9cb27b1b13c64e5ba39d9ba3743fc855ea581969da41c10bf8aaf8f646d");
  assert.equal(recordedReplay.result, "PASS_WITH_REVIEW");
  assert.equal(recordedReplay.scope_partition.model, "BOUNDED_OPERATION_SCOPE_V1");
  assert.equal(recordedReplay.scope_partition.unselected_no_write_count, 252);
});

test("automation watchdog derives approved offer membership only from a hashed baseline and linked postflight", () => {
  const { canonicalHash } = require("./lib/ebay-artifact-bound-contract");
  const baseline = {
    schema_version: 1,
    kind: "retailer-offer-refresh-db-baseline",
    result: "PASS",
    profile: "neutral-retailer",
    snapshot: {
      retailer_id: "99",
      row_count: 3,
      rows: [{ offer_id: "10" }, { offer_id: "11" }, { offer_id: "12" }],
    },
  };
  baseline.evidence_hash = canonicalHash(baseline);
  assert.deepEqual(findApprovedScopeEvidence(baseline, { id: 99 }), {
    approved_offer_ids: ["10", "11", "12"],
    approved_scope_hash: baseline.evidence_hash,
    approved_scope_count: 3,
  });
  assert.equal(findApprovedScopeEvidence({ ...baseline, evidence_hash: "0".repeat(64) }, { id: 99 }), null);
  assert.equal(findApprovedScopeEvidence(baseline, { id: 98 }), null);
  assert.equal(findApprovedScopeEvidence({
    ...baseline,
    snapshot: { ...baseline.snapshot, rows: [{ offer_id: "10" }, { offer_id: "10" }, { offer_id: "12" }] },
  }, { id: 99 }), null);

  const postflight = findPostflightScopeEvidence({
    kind: "retailer-offer-refresh-db-postflight",
    result: "PASS",
    baseline_hash: baseline.evidence_hash,
    approved_mapping_count: 3,
    executable_plan_count: 1,
    executed_plan_count: 1,
    review_row_count: 0,
    blocked_row_count: 0,
  });
  assert.deepEqual(postflight, {
    baseline_hash: baseline.evidence_hash,
    approved_mapping_count: 3,
    executable_plan_count: 1,
    executed_plan_count: 1,
    review_row_count: 0,
    blocked_row_count: 0,
  });
  const candidate = {
    approved_mapping_count: 3,
    executable_plan_count: 1,
    executed_plan_count: 1,
    review_row_count: 0,
    blocked_row_count: 0,
  };
  const witness = findApprovedScopeEvidence(baseline, { id: 99 });
  assert.deepEqual(bindApprovedScopeEvidence(candidate, [witness], [postflight]), {
    ...candidate,
    ...witness,
  });
  assert.deepEqual(bindApprovedScopeEvidence(candidate, [witness], [{ ...postflight, executed_plan_count: 0 }]), candidate);
  assert.equal(isExecutionContractCandidate({ mode: "apply", executed_plan_count: 0 }), true);
  assert.equal(isExecutionContractCandidate({ mode: "dry-run", executed_plan_count: 0 }), false);
  assert.equal(isExecutionContractCandidate({ mode: null, executed_plan_count: 1 }), true);
});

test("automation watchdog returns exit 0 only for review or unchanged monitored backlog", () => {
  const baseline = {
    maximum_offers_older_than_48h: 47,
    maximum_review_row_count: 0,
    allowed_failure_codes: ["DATABASE_OFFERS_OLDER_THAN_48H"],
  };
  const historical = {
    retailer_id: "4",
    retailer: "Discount Supplements",
    result: "FAIL",
    failures: ["DATABASE_OFFERS_OLDER_THAN_48H"],
    database: { offers_older_than_48h: 47 },
    contract: { review_row_count: 0 },
  };
  const monitored = applyMonitoredBacklog(historical, baseline);
  assert.equal(monitored.result, "PASS_WITH_MONITORED_BACKLOG");
  assert.deepEqual(monitored.warnings, ["DATABASE_OFFERS_OLDER_THAN_48H"]);
  assert.equal(watchdogExitCode("SUCCESS"), 0);
  assert.equal(watchdogExitCode("WAITING_FOR_DECISION"), 0);
  assert.equal(watchdogExitCode("FAILED_SYSTEM"), 1);
  assert.deepEqual(historical.failures, ["DATABASE_OFFERS_OLDER_THAN_48H"]);
});

test("automation watchdog reports review growth as review while real growth and new reasons fail", () => {
  const baseline = {
    maximum_offers_older_than_48h: 47,
    maximum_review_row_count: 1,
    allowed_failure_codes: ["DATABASE_OFFERS_OLDER_THAN_48H"],
  };
  const base = {
    result: "FAIL",
    failures: ["DATABASE_OFFERS_OLDER_THAN_48H"],
    database: { offers_older_than_48h: 47 },
    contract: { review_row_count: 1 },
  };
  const growth = applyMonitoredBacklog(
    { ...base, database: { offers_older_than_48h: 48 } },
    baseline,
  );
  assert.equal(growth.result, "FAIL");
  assert(growth.failures.includes("MONITORED_BACKLOG_GROWTH"));
  const unknown = applyMonitoredBacklog(
    { ...base, failures: [...base.failures, "NEW_REASON_CODE"] },
    baseline,
  );
  assert.equal(unknown.result, "FAIL");
  assert.deepEqual(unknown.monitored_backlog.unexpected_failure_codes, ["NEW_REASON_CODE"]);

  const reviewGrowth = applyMonitoredBacklog(
    { ...base, contract: { review_row_count: 2, review_offer_ids: ["1", "2"] } },
    baseline,
  );
  assert.equal(reviewGrowth.result, "PASS_WITH_REVIEW");
  assert.deepEqual(reviewGrowth.failures, []);
  assert.deepEqual(reviewGrowth.warnings, ["DATABASE_OFFERS_OLDER_THAN_48H", "REVIEW_BACKLOG_OUTSIDE_BASELINE"]);
  assert.deepEqual(reviewGrowth.monitored_backlog.growth, ["REVIEW_ROW_COUNT_GROWTH"]);

  const exactReviewBaseline = {
    maximum_offers_older_than_48h: 0,
    maximum_review_row_count: 1,
    allowed_review_offer_ids: ["2060"],
    allowed_failure_codes: [],
  };
  const exactReview = { result: "PASS_WITH_REVIEW", failures: [], database: { offers_older_than_48h: 0 }, contract: { review_row_count: 1, review_offer_ids: ["2060"] } };
  assert.equal(applyMonitoredBacklog(exactReview, exactReviewBaseline).result, "PASS_WITH_REVIEW");
  assert.deepEqual(
    applyMonitoredBacklog({ ...exactReview, contract: { review_row_count: 1, review_offer_ids: ["2061"] } }, exactReviewBaseline).monitored_backlog.growth,
    ["REVIEW_SCOPE_DRIFT"]
  );
  assert.deepEqual(
    applyMonitoredBacklog({ ...exactReview, contract: { review_row_count: 1, review_offer_ids: null } }, exactReviewBaseline).monitored_backlog.growth,
    ["REVIEW_SCOPE_EVIDENCE_MISSING"]
  );

  const reviewBackedGrowth = applyMonitoredBacklog({
    ...base,
    database: { offers_older_than_48h: 2, older_offer_ids: ["10", "11"] },
    contract: { review_row_count: 3, review_offer_ids: ["10", "11", "12"] },
    stages: { latest_ordinary_attempt: { review_publication: { conclusion: "success" } } },
  }, {
    ...baseline,
    maximum_offers_older_than_48h: 1,
    allowed_stale_offer_ids: ["10"],
    allowed_review_offer_ids: ["10"],
  });
  assert.equal(reviewBackedGrowth.result, "PASS_WITH_REVIEW");
  assert.deepEqual(reviewBackedGrowth.failures, []);
  assert(reviewBackedGrowth.warnings.includes("REVIEW_BACKED_BACKLOG_OUTSIDE_BASELINE"));
  assert.equal(reviewBackedGrowth.monitored_backlog.review_backed_stale_offer_count, 2);

  const uncoveredStaleGrowth = applyMonitoredBacklog({
    ...base,
    database: { offers_older_than_48h: 2, older_offer_ids: ["10", "13"] },
    contract: { review_row_count: 2, review_offer_ids: ["10", "11"] },
  }, {
    ...baseline,
    maximum_offers_older_than_48h: 1,
    allowed_stale_offer_ids: ["10"],
    allowed_review_offer_ids: ["10"],
  });
  assert.equal(uncoveredStaleGrowth.result, "FAIL");
  assert(uncoveredStaleGrowth.failures.includes("MONITORED_BACKLOG_GROWTH"));
});

test("watchdog summary gives owner review precedence over unchanged monitored debt", () => {
  assert.deepEqual(summarizeWatchdogResult([
    { result: "PASS_WITH_MONITORED_BACKLOG" },
    { result: "PASS_WITH_REVIEW" },
  ]), { result: "PASS_WITH_REVIEW", monitorStatus: "WAITING_FOR_DECISION", globalFailures: [] });
  assert.deepEqual(summarizeWatchdogResult([
    { result: "PASS_WITH_REVIEW" },
    { result: "FAIL" },
  ]), { result: "FAIL", monitorStatus: "FAILED_SYSTEM", globalFailures: [] });
  assert.equal(summarizeWatchdogResult([{ result: "PASS" }]).monitorStatus, "SUCCESS");
});

test("watchdog treats complete durably published review-backed stale scopes as waiting", () => {
  for (const [staleCount, reviewCount] of [[5, 5], [14, 14], [68, 79]]) {
    const staleIds = Array.from({ length: staleCount }, (_, index) => String(index + 1));
    const reviewIds = Array.from({ length: reviewCount }, (_, index) => String(index + 1));
    const evaluated = applyMonitoredBacklog({
      result: "FAIL",
      failures: [],
      database: { offers_older_than_48h: staleCount, older_offer_ids: staleIds },
      contract: { review_row_count: reviewCount, review_offer_ids: reviewIds },
      stages: { latest_ordinary_attempt: { review_publication: { conclusion: "success" } } },
    }, {
      maximum_offers_older_than_48h: 0,
      maximum_review_row_count: 0,
      allowed_stale_offer_ids: [],
      allowed_review_offer_ids: [],
      allowed_failure_codes: [],
    });
    assert.equal(evaluated.result, "PASS_WITH_REVIEW");
    assert.equal(evaluated.monitored_backlog.review_backed_stale_offer_count, staleCount);
  }

  const withoutDurablePublication = applyMonitoredBacklog({
    result: "FAIL",
    failures: [],
    database: { offers_older_than_48h: 1, older_offer_ids: ["1"] },
    contract: { review_row_count: 1, review_offer_ids: ["1"] },
    stages: { latest_ordinary_attempt: { review_publication: null } },
  }, {
    maximum_offers_older_than_48h: 0,
    maximum_review_row_count: 0,
    allowed_stale_offer_ids: [],
    allowed_review_offer_ids: [],
    allowed_failure_codes: [],
  });
  assert.equal(withoutDurablePublication.result, "FAIL");
});

test("approved monitored reviews reject substituted, missing or duplicated stale evidence", () => {
  const rules=JSON.parse(fs.readFileSync(path.join(__dirname,"../config/automation-reliability-watchdog.json"),"utf8")).monitored_backlog.retailers;
  const approvalBytes=fs.readFileSync(path.join(__dirname,"../docs/rollouts/shared-automation-owner-approval-2026-09-09.json"),"utf8");
  const approval=JSON.parse(approvalBytes);
  const approvalHash=require("node:crypto").createHash("sha256").update(approvalBytes).digest("hex");
  for(const [id,count] of [["7",27],["10",1],["11",11]]){
    const rule=rules[id];
    assert.equal(rule.owner_approval_sha256,approvalHash);
    assert.deepEqual(rule.allowed_review_offer_ids,approval.approved_actions.monitored_backlog[id].map(String));
    assert.equal(rule.allowed_review_offer_ids.length,count);
    assert.deepEqual(rule.allowed_stale_offer_ids,rule.allowed_review_offer_ids);
    const base={result:"PASS_WITH_REVIEW",failures:[],contract:{review_row_count:count,review_offer_ids:rule.allowed_review_offer_ids},database:{offers_older_than_48h:count,older_offer_ids:rule.allowed_stale_offer_ids}};
    assert.equal(applyMonitoredBacklog(base,rule).result,"PASS_WITH_REVIEW");
    const drift={...base,database:{...base.database,older_offer_ids:["99999",...rule.allowed_stale_offer_ids.slice(1)]}};
    assert.deepEqual(applyMonitoredBacklog(drift,rule).monitored_backlog.growth,["STALE_SCOPE_DRIFT"]);
    const missing={...base,database:{offers_older_than_48h:count}};
    assert.deepEqual(applyMonitoredBacklog(missing,rule).monitored_backlog.growth,["STALE_SCOPE_EVIDENCE_MISSING"]);
    const badCorrelation={...base,failures:["APPLY_POSTFLIGHT_CORRELATION_MISMATCH"]};
    assert.equal(applyMonitoredBacklog(badCorrelation,rule).result,"FAIL");
    if(count>1){
      const duplicate={...base,database:{...base.database,older_offer_ids:Array(count).fill(rule.allowed_stale_offer_ids[0])}};
      assert.deepEqual(applyMonitoredBacklog(duplicate,rule).monitored_backlog.growth,["STALE_SCOPE_EVIDENCE_MISSING"]);
    }
  }
});

test("RA-STAB-01 owner decision makes only the exact Fit House and 10 Reps review scopes monitored", () => {
  const rules = JSON.parse(fs.readFileSync(path.join(__dirname, "../config/automation-reliability-watchdog.json"), "utf8")).monitored_backlog.retailers;
  const decisionText = fs.readFileSync(path.join(__dirname, "../docs/retailer-automation/evidence/RA-STAB-01-BACKLOG-OWNER-DECISION-PACK-2026-10-02.json"), "utf8").replace(/\r\n/g, "\n");
  const decision = JSON.parse(decisionText);
  const decisionHash = require("node:crypto").createHash("sha256").update(decisionText).digest("hex");
  const expected = {
    "9": decision.fit_house_decision.rows.map((row) => String(row.offer_id)),
    "14": decision.ten_reps_decision.groups.flatMap((group) => group.rows.map((row) => String(row.offer_id))),
  };
  for (const retailerId of ["9", "14"]) {
    const rule = rules[retailerId];
    const offerIds = expected[retailerId];
    assert.equal(rule.owner_approval_sha256, decisionHash);
    assert.equal(rule.maximum_review_row_count, offerIds.length);
    assert.equal(rule.maximum_offers_older_than_48h, offerIds.length);
    assert.deepEqual(rule.allowed_review_offer_ids, offerIds);
    assert.deepEqual(rule.allowed_stale_offer_ids, offerIds);
    const exact = applyMonitoredBacklog({
      result: "PASS_WITH_REVIEW",
      failures: [],
      contract: { review_row_count: offerIds.length, review_offer_ids: offerIds },
      database: { offers_older_than_48h: offerIds.length, older_offer_ids: offerIds },
    }, rule);
    assert.equal(exact.result, "PASS_WITH_REVIEW");
    assert.equal(exact.monitored_backlog.result, "WITHIN_BASELINE");
    const substituted = applyMonitoredBacklog({
      ...exact,
      contract: { review_row_count: offerIds.length, review_offer_ids: ["99999", ...offerIds.slice(1)] },
    }, rule);
    assert.deepEqual(substituted.monitored_backlog.growth, ["REVIEW_SCOPE_DRIFT"]);
    assert.equal(substituted.result, "FAIL");
  }
});

test("automation watchdog never suppresses infrastructure, writes or postflight mismatch", () => {
  const baseline = {
    maximum_offers_older_than_48h: 0,
    maximum_review_row_count: 0,
    allowed_failure_codes: [],
  };
  const postflightMismatch = applyMonitoredBacklog(
    {
      result: "FAIL",
      failures: ["APPLY_POSTFLIGHT_CORRELATION_MISMATCH"],
      database: { offers_older_than_48h: 0 },
      contract: { review_row_count: 0 },
    },
    baseline,
  );
  assert.equal(postflightMismatch.result, "FAIL");
  assert.equal(
    summarizeWatchdogResult([], { databaseError: "permission denied" }).result,
    "FAIL",
  );
  assert.equal(
    summarizeWatchdogResult([], { monitoringError: "GitHub API 503" }).result,
    "FAIL",
  );
  const unauthorized = summarizeWatchdogResult([], { databaseWrites: 1 });
  assert.equal(unauthorized.result, "FAIL");
  assert.deepEqual(unauthorized.globalFailures, ["UNAUTHORIZED_DATABASE_WRITE"]);
  assert.throws(() => watchdogExitCode("UNKNOWN"), /Unknown watchdog result/);
});

test("automation watchdog finds only complete per-row execution evidence", () => {
  assert.deepEqual(
    findContractEvidence({ nested: { approved_mapping_count: 6, executable_plan_count: 4, executed_plan_count: 4, blocked_row_count: 0, review_row_count: 2 } }),
    {
      approved_mapping_count: 6,
      executable_plan_count: 4,
      executed_plan_count: 4,
      review_row_count: 2,
      blocked_row_count: 0,
      result: null,
      mode: null,
      execution_offer_ids: null,
      review_offer_ids: null,
      approved_offer_ids: null,
      approved_scope_hash: null,
      scope: null,
      expected_deltas: null,
      commit_sha: null,
      manifest_sha256: null,
      plan_fingerprint: null,
      postflight_hash: null,
      source_fingerprint: null,
      full_capture_fingerprint: null,
      executable_source_fingerprint: null,
      review_scope_fingerprint: null,
      idempotency_result: null,
      database_writes: null,
      apply_run_id: null,
      apply_artifact_id: null,
      apply_artifact_digest: null,
      apply_database_writes: null,
      apply_executed_plan_count: null,
      idempotency_run_id: null,
      idempotency_artifact_id: null,
      idempotency_artifact_digest: null,
      idempotency_database_writes: null,
      idempotency_executed_plan_count: null,
      idempotency_plan_fingerprint: null,
      postflight_file_sha256: null,
      evidence_model: null,
      attestation_fingerprint: null,
    }
  );
  assert.equal(
    findContractEvidence({ executable_plan_count: 4, executed_plan_count: 4, blocked_row_count: 0, review_row_count: 0 }),
    null
  );
});

test("watchdog rejects unrelated independent idempotency evidence", () => {
  const core = { apply: { run_id: "10", head_sha: "a" }, db_postflight: { run_id: "10", head_sha: "a" } };
  assert.equal(correlateEvidence({ ...core, capture: { run_id: "10", head_sha: "a" } }, {}).result, "CORRELATED");
  const unrelated = correlateEvidence({ ...core, capture: { run_id: "11", head_sha: "b" } }, {});
  assert.equal(unrelated.result, "UNRELATED_EVIDENCE");
  assert(unrelated.failures.includes("INDEPENDENT_IDEMPOTENCY_COMMIT_MISMATCH"));
  const complete = { execution_offer_ids: ["1"], expected_deltas: {}, manifest_sha256: "m", plan_fingerprint: "p", postflight_hash: "h" };
  const genericSplit = correlateEvidence({ ...core, capture: { run_id: "11", head_sha: "a" } }, complete, { id: 9 });
  assert.equal(genericSplit.result, "UNRELATED_EVIDENCE");
  assert(genericSplit.failures.includes("GENERIC_SPLIT_RUN_FORBIDDEN"));
});

test("shared publication matcher requires the receipt verification step, independently of composite success", () => {
  const profile = loadWatchdogConfig().retailers.find(row => row.id === 7);
  const run = watchdogRun(45);
  const refresh = watchdogJob(profile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" });
  for (const conclusion of [undefined, "skipped", "failure", "success"]) {
    const steps = [{ name: "Reconcile and publish fresh Simply Supplements Review Queue source", conclusion: "success" }];
    if (conclusion) steps.push({ name: profile.review_publication.step_name, conclusion });
    const attempt = workflowAttempt(profile, run, [refresh, { name: profile.review_publication.job_name, conclusion: "success", steps }]);
    assert.equal(attempt.review_publication.conclusion === "success", conclusion === "success");
  }
});

test("watchdog selects attempts without stitching newer failure into older success", () => {
  const older = workflowAttempt(watchdogProfile, watchdogRun(10), [watchdogJob(watchdogProfile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" })]);
  const newer = workflowAttempt(watchdogProfile, watchdogRun(11, { conclusion: "failure" }), [watchdogJob(watchdogProfile, { capture: "failure", apply: "skipped", db_postflight: "skipped", idempotency: "skipped" })]);
  const selected = selectWorkflowAttempts([older, newer]);
  assert.equal(selected.latestAttempt.run_id, "11");
  assert.equal(selected.latestAttempt.result, "FAILED_OR_INCOMPLETE");
  assert.equal(selected.lastCompleteSuccess.run_id, "10");
  assert.deepEqual(new Set(Object.values(selected.lastCompleteSuccess.stages).map((stage) => stage.run_id)), new Set(["10"]));
});

test("watchdog resolves exactly one executed alternative for a shared stage", () => {
  const profile = {
    id: 12,
    stages: {
      capture: ["fresh read-only preflight", "prepare exact refresh"],
      apply: ["apply exact refresh"],
      db_postflight: ["verify postflight"],
      idempotency: ["seal evidence"],
    },
  };
  const run = watchdogRun(12);
  const job = {
    id: 12,
    name: "refresh",
    conclusion: "success",
    steps: [
      { name: "fresh read-only preflight", conclusion: "skipped" },
      { name: "prepare exact refresh", conclusion: "success" },
      { name: "apply exact refresh", conclusion: "success" },
      { name: "verify postflight", conclusion: "success" },
      { name: "seal evidence", conclusion: "success" },
    ],
  };
  const attempt = workflowAttempt(profile, run, [job]);
  assert.equal(attempt.result, "COMPLETE_SUCCESS");
  assert.equal(attempt.stages.capture.step_name, "prepare exact refresh");
  assert.equal(attempt.stages.capture.conclusion, "success");

  const readOnly = structuredClone(job);
  readOnly.steps = readOnly.steps.map((step) => ({
    ...step,
    conclusion: step.name === "fresh read-only preflight" ? "success" : "skipped",
  }));
  assert.equal(workflowAttempt(profile, run, [readOnly]).result, "READ_ONLY_COMPLETE");
  assert.equal(workflowAttempt(profile, run, [readOnly]).stages.capture.step_name, "fresh read-only preflight");

  const ambiguous = structuredClone(job);
  ambiguous.steps[0].conclusion = "success";
  assert.throws(
    () => workflowAttempt(profile, run, [ambiguous]),
    /Multiple executed steps match capture for retailer profile 12/,
  );
});

test("watchdog binds durable review publication to the same ordinary workflow run", () => {
  const profile = {
    ...watchdogProfile,
    review_publication: {
      job_name: "refresh-review-queue",
      step_name: "Publish fresh cards to Automation Review Queue",
    },
  };
  const publicationJob = {
    id: 901,
    name: "refresh-review-queue",
    conclusion: "success",
    steps: [{ name: profile.review_publication.step_name, conclusion: "success" }],
  };
  const attempt = workflowAttempt(profile, watchdogRun(90), [
    watchdogJob(profile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" }),
    publicationJob,
  ]);
  assert.deepEqual(attempt.review_publication, {
    run_id: "90",
    job_id: "901",
    job_name: "refresh-review-queue",
    job_conclusion: "success",
    step_name: "Publish fresh cards to Automation Review Queue",
    conclusion: "success",
  });

  publicationJob.steps[0].conclusion = "failure";
  assert.equal(workflowAttempt(profile, watchdogRun(91, { conclusion: "failure" }), [
    watchdogJob(profile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" }),
    publicationJob,
  ]).review_publication.conclusion, "failure");
});

test("watchdog keeps manual dry-runs visible without replacing last complete success", () => {
  const complete = workflowAttempt(watchdogProfile, watchdogRun(20), [watchdogJob(watchdogProfile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" })]);
  const dryRun = workflowAttempt(watchdogProfile, watchdogRun(21, { event: "workflow_dispatch" }), [watchdogJob(watchdogProfile, { capture: "success", apply: "skipped", db_postflight: "skipped", idempotency: "skipped" })]);
  const selected = selectWorkflowAttempts([dryRun, complete]);
  assert.equal(selected.latestAttempt.run_id, "21");
  assert.equal(selected.latestAttempt.result, "READ_ONLY_COMPLETE");
  assert.equal(selected.lastCompleteSuccess.run_id, "20");
  assert.equal(selected.latestOrdinaryAttempt.run_id, "20");
  assert.equal(selected.lastCompleteOrdinarySuccess.run_id, "20");
});

test("watchdog isolates exact retailer job in a shared workflow", () => {
  const tenRepsProfile = { id: 14, stages: { capture: ["capture-10-reps"], apply: ["apply-10-reps"], db_postflight: ["postflight-10-reps"], idempotency: ["idempotency-10-reps"] } };
  const jobs = [
    watchdogJob(watchdogProfile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" }, "fit-house", 9),
    watchdogJob(tenRepsProfile, { capture: "success", apply: "failure", db_postflight: "skipped", idempotency: "skipped" }, "10-reps", 14),
  ];
  const failedSharedRun = watchdogRun(30, { conclusion: "failure" });
  const fitHouse = workflowAttempt(watchdogProfile, failedSharedRun, jobs);
  const tenReps = workflowAttempt(tenRepsProfile, failedSharedRun, jobs);
  assert.equal(fitHouse.job_name, "fit-house");
  assert.equal(fitHouse.run_conclusion, "failure");
  assert.equal(fitHouse.job_conclusion, "success");
  assert.equal(fitHouse.result, "COMPLETE_SUCCESS");
  assert.equal(tenReps.job_name, "10-reps");
  assert.equal(tenReps.result, "FAILED_OR_INCOMPLETE");
});

test("watchdog classifies every non-success terminal conclusion as incomplete", () => {
  for (const conclusion of ["failure", "cancelled", "timed_out", "action_required", "stale"]) {
    const attempt = workflowAttempt(watchdogProfile, watchdogRun(40, { conclusion }), [watchdogJob(watchdogProfile, { capture: "success", apply: conclusion, db_postflight: "skipped", idempotency: "skipped" })]);
    assert.equal(attempt.result, "FAILED_OR_INCOMPLETE", conclusion);
  }
  const idempotencyFailure = workflowAttempt(watchdogProfile, watchdogRun(41, { conclusion: "failure" }), [watchdogJob(watchdogProfile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "failure" })]);
  assert.equal(idempotencyFailure.result, "FAILED_OR_INCOMPLETE");
  const failedAfterStages = workflowAttempt(watchdogProfile, watchdogRun(42, { conclusion: "failure" }), [watchdogJob(watchdogProfile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" }, "fit-house", 9, "failure")]);
  assert.equal(failedAfterStages.result, "FAILED_OR_INCOMPLETE");
  const impureDryRun = workflowAttempt(watchdogProfile, watchdogRun(43, { event: "workflow_dispatch" }), [watchdogJob(watchdogProfile, { capture: "success", apply: "skipped", db_postflight: "success", idempotency: "skipped" })]);
  assert.equal(impureDryRun.result, "FAILED_OR_INCOMPLETE");
});

test("watchdog attempt selection is deterministic for unordered input", () => {
  const attempts = [50, 52, 51].map((id) => workflowAttempt(watchdogProfile, watchdogRun(id, { createdAt: "2026-09-01T00:00:00Z" }), [watchdogJob(watchdogProfile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" })]));
  assert.equal(selectWorkflowAttempts(attempts).latestAttempt.run_id, "52");
  assert.equal(selectWorkflowAttempts(attempts.reverse()).latestAttempt.run_id, "52");
});

test("watchdog exposes listed-run freshness and rejects an unresolved latest schedule", () => {
  const summary = workflowRunSummary(watchdogRun(60, { createdAt: "2026-09-01T00:01:00Z" }));
  assert.deepEqual(summary, {
    run_id: "60",
    run_url: "https://example.test/runs/60",
    event: "schedule",
    head_sha: "sha-60",
    run_conclusion: "success",
    created_at: "2026-09-01T00:01:00Z",
    updated_at: "2026-09-01T00:01:00Z",
  });
  const completed = workflowAttempt(watchdogProfile, watchdogRun(59, { createdAt: "2026-09-01T00:00:59Z" }), [watchdogJob(watchdogProfile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" })]);
  const stages = {
    ...completed.stages,
    latest_attempt: completed,
    latest_ordinary_attempt: completed,
    latest_listed_ordinary_run: summary,
  };
  const contract = { result: "PASS", approved_mapping_count: 1, executable_plan_count: 1, executed_plan_count: 1, review_row_count: 0, blocked_row_count: 0 };
  const evaluation = evaluateRetailer({ profile: watchdogProfile, stages, contract, database: { offer_count: 1, offers_older_than_48h: 0, older_offer_ids: [] } }, new Date("2026-09-01T01:00:00Z"), 48);
  assert(evaluation.failures.includes("LATEST_ORDINARY_PROFILE_ATTEMPT_UNRESOLVED"));
});

test("watchdog GitHub reads explicitly bypass stale response caches", () => {
  const source = fs.readFileSync(path.join(process.cwd(), "scripts", "automation-reliability-watchdog.js"), "utf8");
  assert.match(source, /cache:\s*"no-store"/);
  assert.match(source, /"cache-control":\s*"no-cache"/);
});

test("watchdog reuses one immutable workflow history read across shared retailer profiles", async () => {
  const cache = new Map();
  const calls = [];
  const sharedRun = watchdogRun(70, { createdAt: "2026-09-01T00:00:00Z" });
  const fetchJson = async (url) => {
    calls.push(url);
    if (url.includes("created=")) {
      return { workflow_runs: [sharedRun] };
    }
    if (url.includes("/actions/workflows/")) {
      return { workflow_runs: [sharedRun, watchdogRun(69, { createdAt: "2026-08-31T00:00:00Z" })] };
    }
    return { jobs: [{ id: url.endsWith("/70/jobs?per_page=100") ? 70 : 69, name: "shared-job", steps: [] }] };
  };
  const input = { repository: "owner/repo", workflow: "shared.yml", token: "test-token", page: 1, snapshotKey: "run-123", freshnessCutoff: "2026-08-30T00:00:00.000Z", cache, fetchJson };
  const first = await workflowHistoryPage(input);
  const second = await workflowHistoryPage(input);
  assert.strictEqual(second, first);
  assert.equal(first.entries.length, 2);
  assert.equal(first.listedRunCount, 2);
  assert.deepEqual(first.recoveredRunIds, []);
  assert.equal(calls.length, 4);
  assert.equal(calls.filter((url) => url.includes("/actions/workflows/")).length, 2);
  assert(calls.every((url) => url.includes("watchdog_snapshot=run-123")));
});

test("watchdog recovers a fresh completed run omitted by the standard history page", async () => {
  const oldRun = watchdogRun(80, { createdAt: "2026-09-01T00:00:00Z" });
  const freshRun = watchdogRun(81, { createdAt: "2026-09-02T00:00:00Z" });
  const profile = { ...watchdogProfile, workflow: "shared.yml" };
  const fetchJson = async (url) => {
    if (url.includes("created=")) return { workflow_runs: [freshRun] };
    if (url.includes("/actions/workflows/")) return { workflow_runs: [oldRun] };
    if (url.includes("/actions/runs/81/jobs")) {
      return { jobs: [watchdogJob(profile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" }, "fresh-job", 81)] };
    }
    if (url.includes("/actions/runs/80/jobs")) {
      return { jobs: [watchdogJob(profile, { capture: "success", apply: "failure", db_postflight: "skipped", idempotency: "skipped" }, "old-job", 80, "failure")] };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };
  const result = await runStages(profile, "owner/repo", "test-token", {
    historySnapshotKey: "run-incident",
    historyFreshnessCutoff: "2026-09-01T12:00:00.000Z",
    fetchJson,
  });
  assert.equal(result.latestAttempt.run_id, "81");
  assert.equal(result.latestAttempt.result, "COMPLETE_SUCCESS");
  assert.equal(result.lastCompleteSuccess.run_id, "81");
  assert.equal(result.latestListedRun.run_id, "81");
  assert.deepEqual(result.historyRecoveredRunIds, ["81"]);
  assert.equal(result.scannedRunCount, 2);
  assert.equal(result.historyTruncated, false);
});

test("watchdog rejects a freshness anchor older than the requested cutoff", async () => {
  const oldRun = watchdogRun(82, { createdAt: "2026-09-01T00:00:00Z" });
  const fetchJson = async (url) => {
    if (url.includes("created=")) return { workflow_runs: [oldRun] };
    if (url.includes("/actions/workflows/")) return { workflow_runs: [oldRun] };
    throw new Error(`Unexpected URL: ${url}`);
  };
  await assert.rejects(
    runStages({ ...watchdogProfile, workflow: "shared.yml" }, "owner/repo", "test-token", {
      historySnapshotKey: "run-invalid-anchor",
      historyFreshnessCutoff: "2026-09-01T12:00:00.000Z",
      fetchJson,
    }),
    /freshness anchor returned a run older than the requested cutoff/,
  );
});

test("watchdog proves expected scheduled skips against the workflow at the run SHA", async () => {
  const source = fs.readFileSync(path.join(process.cwd(), ".github/workflows/fit-house-offer-refresh.yml"), "utf8");
  const profile = loadWatchdogConfig().retailers.find(row => row.id === 9);
  const run = { ...watchdogRun(80), head_sha: "a".repeat(40) };
  const skipped = { id: 1, name: profile.job_name, conclusion: "skipped", steps: [] };
  const other = { id: 2, name: "gladiator-nutrition-offer-refresh", conclusion: "success", steps: [{ name: "Set up job", conclusion: "success" }] };
  const calls = [];
  const options = { repository: "owner/repo", token: "test", cache: new Map(), fetchJson: async url => {
    calls.push(url);
    assert.ok(url.endsWith(`?ref=${run.head_sha}`));
    return { encoding: "base64", size: Buffer.byteLength(source), content: Buffer.from(source).toString("base64"), sha: "blob-sha" };
  } };
  assert.equal(scheduledJobCron(source, profile.job_name), "47 2 * * *");
  assert.equal(scheduledJobCron(source, other.name), "17 8 * * *");
  const result = await workflowProfileSelection(profile, run, [skipped, other], options);
  assert.equal(result.selection, "EXPECTED_SKIP");
  assert.equal(result.head_sha, run.head_sha);
  assert.equal(result.workflow_blob_sha, "blob-sha");
  assert.equal(result.workflow_definition_sha256.length, 64);
  assert.equal((await workflowProfileSelection(profile, run, [skipped, other], options)).selection, "EXPECTED_SKIP");
  assert.equal(calls.length, 1);
  // A same-schedule peer means the skipped profile should have run.
  const sameSchedule = { ...other, name: "ten-reps-offer-refresh" };
  assert.equal((await workflowProfileSelection(profile, run, [skipped, sameSchedule], options)).selection, "INCOMPLETE");
  for (const jobs of [[skipped], [other], [skipped, skipped, other]]) {
    assert.equal((await workflowProfileSelection(profile, run, jobs, options)).selection, "INCOMPLETE");
  }
  const manual = await workflowProfileSelection(profile, { ...run, event: "workflow_dispatch" }, [skipped, other], options);
  assert.equal(manual.selection, "NOT_SELECTED");
  assert.equal(manual.expectation, "UNKNOWN");
  assert.equal(scheduledJobCron(source.replace("github.event_name == 'workflow_dispatch'", "github.event_name == 'schedule'"), profile.job_name), null);
  assert.equal(scheduledJobCron(source.replace("inputs.retailer == 'all'", "always()"), profile.job_name), null);
});

test("watchdog keeps missing stages and failed selected jobs incomplete, never adopting another executor", () => {
  const profile = { ...watchdogProfile, job_name: "target" };
  const run = watchdogRun(11);
  const impostor = watchdogJob(profile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" }, "other");
  assert.equal(workflowAttempt(profile, run, [impostor]), null);
  const failed = workflowAttempt(profile, run, [impostor, { id: 2, name: "target", conclusion: "failure", steps: [] }]);
  assert.equal(failed.result, "FAILED_OR_INCOMPLETE");
  assert.equal(failed.job_name, "target");
  assert.equal(failed.stages.apply, null);
  assert.equal(workflowAttempt(profile, { ...run, status: "queued", conclusion: null }, [{ id: 2, name: "target", status: "queued", conclusion: null, steps: [] }]).result, "FAILED_OR_INCOMPLETE");
  assert.equal(workflowAttempt(profile, run, [{ id: 2, name: "target", conclusion: "skipped", steps: [] }]), null);
});

test("watchdog ignores only a proved other-schedule skip and retains the actual ordinary attempt", async () => {
  const profile = loadWatchdogConfig().retailers.find(row => row.id === 9);
  const oldRun = { ...watchdogRun(10), head_sha: "a".repeat(40) };
  const laterRun = { ...watchdogRun(11), head_sha: "a".repeat(40) };
  const source = fs.readFileSync(path.join(process.cwd(), ".github/workflows/fit-house-offer-refresh.yml"), "utf8");
  const fetchJson = async url => {
    if (url.includes("/contents/")) return { encoding: "base64", size: Buffer.byteLength(source), content: Buffer.from(source).toString("base64"), sha: "blob" };
    if (url.includes("created=")) return { workflow_runs: [laterRun] };
    if (url.includes("/actions/workflows/")) return { workflow_runs: [laterRun, oldRun] };
    if (url.includes("/11/jobs")) return { jobs: [
      { id: 1, name: profile.job_name, conclusion: "skipped", steps: [] },
      { id: 2, name: "gladiator-nutrition-offer-refresh", conclusion: "success", steps: [{ name: "Set up job" }] },
    ] };
    return { jobs: [watchdogJob(profile, { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" }, profile.job_name)] };
  };
  const result = await runStages(profile, "owner/repo", "test", { fetchJson, historyFreshnessCutoff: "2026-08-31T00:00:00Z" });
  assert.equal(result.latestListedRun.run_id, "11");
  assert.equal(result.latestListedOrdinaryRun.run_id, "10");
  assert.equal(result.latestOrdinaryAttempt.run_id, "10");
  assert.equal(result.unmatchedRecentRuns[0].profile_selection.selection, "EXPECTED_SKIP");
});

test("watchdog uses bounded schedule filtering without replacing a scheduled failure with manual READ ONLY", async () => {
  const profile = { ...watchdogProfile, workflow: "shared.yml" };
  const manual = { ...watchdogRun(12), event: "workflow_dispatch" };
  const failed = { ...watchdogRun(11), conclusion: "failure" };
  const success = watchdogRun(10);
  const oldManualSuccess = { ...watchdogRun(9), event: "workflow_dispatch" };
  const calls = [];
  const fetchJson = async url => {
    calls.push(url);
    if (url.includes("/actions/workflows/")) {
      const schedule = url.includes("event=schedule");
      return { workflow_runs: url.includes("created=") ? [schedule ? failed : manual] : schedule ? [failed, success] : [manual, oldManualSuccess] };
    }
    const id = Number(url.match(/runs\/(\d+)\/jobs/)[1]);
    return { jobs: [watchdogJob(profile, id === 12
      ? { capture: "success", apply: "skipped", db_postflight: "skipped", idempotency: "skipped" }
      : id === 11 ? { capture: "failure", apply: "skipped", db_postflight: "skipped", idempotency: "skipped" }
        : { capture: "success", apply: "success", db_postflight: "success", idempotency: "success" })] };
  };
  // No ordinary success in the initial mixed listing: the schedule query must
  // recover the latest ordinary failure even when manual activity crowds it out.
  const result = await runStages(profile, "owner/repo", "test", { fetchJson, historyFreshnessCutoff: "2026-08-31T00:00:00Z" });
  assert.equal(result.latestAttempt.run_id, "12");
  assert.equal(result.latestAttempt.result, "READ_ONLY_COMPLETE");
  assert.equal(result.latestOrdinaryAttempt.run_id, "11");
  assert.equal(result.latestOrdinaryAttempt.result, "FAILED_OR_INCOMPLETE");
  assert.equal(result.lastCompleteOrdinarySuccess.run_id, "10");
  assert.equal(result.historyTruncated, false);
  assert.ok(calls.some(url => url.includes("event=schedule")));
  assert.ok(calls.every(url => !url.includes("status=completed")));
  assert.ok(calls.filter(url => url.includes("/actions/workflows/") && !url.includes("created=")).length <= 4);
});

test("watchdog retains exhausted history and missing contracts as failures within the original page budget", async () => {
  const profile = { ...watchdogProfile, workflow: "shared.yml" };
  const calls = [];
  const fetchJson = async url => {
    calls.push(url);
    if (url.includes("created=")) return { workflow_runs: [] };
    if (url.includes("/actions/workflows/")) {
      const page = Number(new URL(url).searchParams.get("page"));
      return { workflow_runs: Array.from({ length: 25 }, (_, i) => ({ ...watchdogRun(page * 25 + i), created_at: "2026-09-01T00:00:00Z", updated_at: "2026-09-01T00:00:00Z" })) };
    }
    return { jobs: [watchdogJob(profile, { capture: "failure", apply: "skipped", db_postflight: "skipped", idempotency: "skipped" })] };
  };
  const result = await runStages(profile, "owner/repo", "test", { fetchJson, historyFreshnessCutoff: "2026-08-31T00:00:00Z" });
  assert.equal(result.scannedRunCount, 100);
  assert.equal(result.historyTruncated, true);
  assert.equal(result.lastCompleteSuccess, null);
  assert.equal(calls.filter(url => url.includes("/actions/workflows/") && !url.includes("created=")).length, 4);
  const evaluation = evaluateRetailer({ profile, stages: { ...result.stages, latest_attempt: result.latestAttempt, latest_ordinary_attempt: result.latestOrdinaryAttempt, history_truncated: result.historyTruncated }, contract: null, database: { offers_older_than_48h: 0 } }, new Date("2026-09-01T01:00:00Z"), 48);
  assert.equal(evaluation.result, "FAIL");
  assert.ok(evaluation.failures.includes("WORKFLOW_HISTORY_TRUNCATED"));
  assert.ok(evaluation.failures.includes("EXECUTION_CONTRACT_EVIDENCE_MISSING"));
  assert.ok(evaluation.failures.includes("LATEST_ORDINARY_ATTEMPT_INCOMPLETE"));
});

test("watchdog configuration binds exact stage alternatives for every retailer", () => {
  const profiles = new Map(loadWatchdogConfig().retailers.map((profile) => [String(profile.id), profile.stages]));
  assert.deepEqual(profiles.get("1").idempotency, ["Verify complete live postcondition"]);
  assert.deepEqual(profiles.get("1").db_postflight, ["Verify guarded catalogue DB postflight read-only"]);
  assert.deepEqual(profiles.get("13").idempotency, []);
  assert.deepEqual(profiles.get("9").idempotency, ["Verify idempotency with a fresh source capture"]);
  assert.deepEqual(profiles.get("11").idempotency, ["Verify idempotency against a fresh source capture"]);
  assert.deepEqual(profiles.get("12").capture, ["Fresh read-only preflight", "Prepare exact approved existing-offer refresh"]);
  assert.deepEqual(profiles.get("12").idempotency, ["Seal same-run eBay apply, postflight and idempotency evidence"]);
  assert.deepEqual(profiles.get("14").idempotency, ["Verify 10 Reps idempotency with a fresh source capture"]);
  assert.deepEqual(profiles.get("15"), {
    capture: ["Dry-run exact approved Gladiator Nutrition offers"],
    apply: ["Apply safe Gladiator Nutrition offer refresh rows"],
    db_postflight: ["Verify Gladiator Nutrition DB postflight read-only"],
    idempotency: ["Verify Gladiator Nutrition idempotency with a fresh source capture"],
  });
  assert.equal([...profiles.values()].filter((stages) => stages.idempotency.length > 0).length, 14);
});

test("PPLabs observation uses the activation gate and a separate 12-hour liveness policy", () => {
  const frozen = loadWatchdogConfig(undefined, {});
  assert.equal(activeRetailerProfiles(frozen).length, 14);
  const activated = loadWatchdogConfig(undefined, {PPLABS_REFRESH_ENABLED:"true"});
  const profile = activeRetailerProfiles(activated).find(entry=>entry.id===17);
  assert.equal(activeRetailerProfiles(activated).length, 15);
  assert.deepEqual(profile.activation_backlog.allowed_stale_offer_ids,["4881","5061","5062","6120","6121","6122"]);
  assert.equal(profile.activation_backlog.maximum_review_row_count,0);
  assert.deepEqual(profile.schedule_liveness,{cadence_minutes:720,healthy_max_age_minutes:720,delayed_max_age_minutes:1080});
  assert.equal(activated.retailer_schedule_liveness.cadence_minutes,1440);
  const source = fs.readFileSync(path.join(process.cwd(),".github/workflows/fit-house-offer-refresh.yml"),"utf8");
  assert.equal(scheduledJobCron(source,profile.job_name),"17 9,21 * * *");
  const selected={run_id:"12",event:"schedule",profile_selection_confirmed:true,created_at:"2026-12-11T09:17:00Z"};
  const stages={latest_listed_ordinary_run:selected,latest_ordinary_attempt:selected};
  for(const [time,result] of [["21:17:00","HEALTHY"],["21:18:00","DELAYED"]]) {
    assert.equal(retailerScheduleLiveness(profile,stages,profile.schedule_liveness,new Date(`2026-12-11T${time}Z`)).status,result);
  }
  assert.equal(retailerScheduleLiveness(profile,stages,profile.schedule_liveness,new Date("2026-12-12T03:18:00Z")).status,"BROKEN");
});

test("Gladiator watchdog binds the live scheduled job and publication without changing its debt policy", () => {
  const config = loadWatchdogConfig();
  const profile = config.retailers.find((row) => row.id === 15);
  const backlog = config.monitored_backlog.retailers["15"];
  assert.equal(profile.workflow, "fit-house-offer-refresh.yml");
  assert.deepEqual(profile.review_publication, {
    job_name: "refresh-review-queue",
    step_name: "Reconcile and publish fresh Gladiator Nutrition Review Queue source",
  });
  assert.equal(backlog.maximum_offers_older_than_48h, 0);
  assert.equal(backlog.maximum_review_row_count, 0);
  assert.deepEqual(backlog.allowed_review_offer_ids, undefined);
  assert.deepEqual(backlog.allowed_stale_offer_ids, undefined);
});

test("shared workflow watchdog stages match real step names and retailer artifacts cannot cross profiles", () => {
  const config = loadWatchdogConfig(undefined, { PPLABS_REFRESH_ENABLED: "true" });
  const file = "fit-house-offer-refresh.yml";
  const source = fs.readFileSync(path.join(process.cwd(), ".github/workflows", file), "utf8");
  const workflow = require("js-yaml").load(source);
  const profiles = config.retailers.filter(profile => profile.workflow === file);
  for (const id of [9, 14, 15, 16, 17]) assert.ok(profiles.some(profile => profile.id === id), String(id));
  for (const profile of profiles) {
    const job = workflow.jobs[profile.job_name];
    assert.ok(job, profile.job_name);
    const cron = scheduledJobCron(source, profile.job_name);
    assert.ok(workflow.on.schedule.some(entry => entry.cron === cron), profile.job_name);
    const names = job.steps.map(step => (step.name || "").replaceAll("${{ env.RETAILER_DISPLAY_NAME }}", profile.name));
    for (const name of Object.values(profile.stages).flat()) assert.ok(names.includes(name), name);
    const publicationJob = workflow.jobs[profile.review_publication.job_name];
    assert.ok(publicationJob.needs.includes(profile.job_name));
    const publication = publicationJob.steps.find(step => step.name === profile.review_publication.step_name);
    assert.equal(publication.uses, "./.github/actions/publish-automation-review-queue");
    assert.equal(postflightProfiles[publication.with.profile].retailerId, String(profile.id));
    assert.equal(publication.with["artifact-id"], "${{ needs." + profile.job_name + ".outputs.artifact_id }}");
    for (const owner of profiles) {
      const name = owner.artifact_name_prefix + "123-1";
      assert.equal(artifactBelongsToProfile(profile, { name }), owner === profile);
    }
  }
  const hb = config.retailers.find(row => row.id === 16);
  assert.equal(hb.enabled, true);
  assert.ok(activeRetailerProfiles(config).some(row => row.id === 16));
  const rule = config.monitored_backlog.retailers["16"];
  assert.deepEqual(rule.allowed_review_offer_ids, ["4661", "4678"]);
  assert.deepEqual(rule.allowed_stale_offer_ids, ["4661", "4678"]);
  assert.deepEqual(rule.allowed_failure_codes, []);
});

test("Watchdog rejects shared retailer bindings that can select sibling jobs or artifacts", t => {
  const source = require("../config/automation-reliability-watchdog.json");
  const existing = source.retailers.find(row => row.id === 15);
  const fixture = { ...existing, id: 90001, enabled: false,
    job_name: "offline-onboarding-refresh", artifact_name_prefix: "offline-onboarding-refresh-",
    activation_gate: "OFFLINE_ONBOARDING_REFRESH_ENABLED",
    activation_backlog: { maximum_offers_older_than_48h: 0, maximum_review_row_count: 0, allowed_failure_codes: [] } };
  const name = path.join(require("node:os").tmpdir(), `watchdog-onboarding-${require("node:crypto").randomUUID()}.json`);
  const write = profile => fs.writeFileSync(name, JSON.stringify({ ...source, retailers: [...source.retailers, profile] }));
  t.after(() => fs.rmSync(name, { force: true }));
  write(fixture);
  assert.equal(loadWatchdogConfig(name, {}).retailers.find(row => row.id === fixture.id).enabled, false);
  assert.equal(loadWatchdogConfig(name, { OFFLINE_ONBOARDING_REFRESH_ENABLED: "true" })
    .retailers.find(row => row.id === fixture.id).enabled, true);
  for (const job_name of [undefined, existing.job_name]) {
    write({ ...fixture, job_name });
    assert.throws(() => loadWatchdogConfig(name, {}), /requires distinct retailer job names/);
  }
  for (const artifact_name_prefix of [undefined, existing.artifact_name_prefix, existing.artifact_name_prefix + "fixture-"]) {
    write({ ...fixture, artifact_name_prefix });
    assert.throws(() => loadWatchdogConfig(name, {}), /requires non-overlapping retailer artifact prefixes/);
  }
});

test("inactive retailer registration makes no workflow/artifact request and remains explicit in the watchdog report", async () => {
  const output = path.join(process.cwd(), "tmp", `watchdog-inactive-${process.pid}.json`);
  const source = loadWatchdogConfig();
  const report = await runWatchdog({ output }, {
    config: { ...source, platform_checks: [], retailers: source.retailers.filter(row => row.id === 16).map(row => ({ ...row, enabled: false })) },
    env: { GITHUB_REPOSITORY: "owner/repo", GITHUB_TOKEN: "test-token" },
    databaseEvidence: async () => new Map(),
    runStages: async () => { throw new Error("Inactive profile must never request workflow history"); },
  });
  fs.rmSync(output, { force: true });
  assert.equal(report.retailer_count, 0);
  assert.equal(report.registered_retailer_count, 1);
  assert.deepEqual(report.inactive_retailer_ids, ["16"]);
  assert.deepEqual(report.retailers, []);
  assert.deepEqual(report.scheduled_commercial_freshness.retailer_ids, []);
  assert.equal(report.scheduled_commercial_freshness.status, "INCOMPLETE");
  assert.equal(report.database_writes, 0);
});

test("same-run eBay evidence sealer requires exact apply, postflight and idempotency correlation", () => {
  const executionOfferIds = Array.from({ length: 197 }, (_, index) => String(index + 1));
  const reviewRows = Array.from({ length: 40 }, (_, index) => ({ offer_id: String(index + 198) }));
  const classifications = Object.fromEntries(executionOfferIds.map((id) => [id, "VERIFY_NO_CHANGE"]));
  const expectedDeltas = { logical_field_deltas: { offer_price_updates: 0, offer_stock_updates: 0, offer_shipping_updates: 0, offer_total_updates: 0, offer_url_updates: 0, mapping_url_updates: 0, last_checked_at_updates: 197 }, row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 } };
  const semanticSourceRows = [...executionOfferIds, ...reviewRows.map((row) => row.offer_id)].map((offer_id) => ({ offer_id, mapping_id: `m-${offer_id}`, price: "10.00" }));
  const semanticExecutablePlans = executionOfferIds.map((offer_id) => ({ offer_id, operation_type: "VERIFY_NO_CHANGE", offer: { values: { price: "10" } }, before_state: { offer: { last_checked_at: "2026-08-29T00:00:00.000Z" } } }));
  const fullCaptureFingerprint = canonicalHash(semanticSourceRows);
  const executableSourceFingerprint = canonicalHash(semanticSourceRows.slice(0, 197));
  const reviewScopeFingerprint = canonicalHash(semanticSourceRows.slice(197));
  const planFingerprint = canonicalHash({ executable_offer_ids: executionOfferIds, executable: semanticExecutablePlans, expected_deltas: expectedDeltas });
  const apply = { result: "PASS_WITH_REVIEW", approved_mapping_count: 237, executable_plan_count: 197, executed_plan_count: 197, review_row_count: 40, blocked_row_count: 0, classification: { VERIFY_NO_CHANGE: 197 }, execution_offer_ids: executionOfferIds, review_rows: reviewRows, expected_deltas: expectedDeltas, commit_sha: "a".repeat(40), manifest_sha256: "b".repeat(64), source_fingerprint: fullCaptureFingerprint, full_capture_fingerprint: fullCaptureFingerprint, executable_source_fingerprint: executableSourceFingerprint, review_scope_fingerprint: reviewScopeFingerprint, plan_fingerprint: planFingerprint, source_row_fingerprints: semanticSourceRows.map((row) => ({ offer_id: row.offer_id, semantic_fingerprint: canonicalHash(row) })), plan_row_fingerprints: semanticExecutablePlans.map((row) => ({ offer_id: row.offer_id, semantic_fingerprint: canonicalHash(row), scope: "EXECUTABLE" })) };
  const postflight = { result: "PASS", approved_mapping_count: 237, executable_plan_count: 197, executed_plan_count: 197, review_row_count: 40, blocked_row_count: 0, freshness_change_count: 197, price_change_count: 0, stock_change_count: 0, shipping_change_count: 0, total_change_count: 0, offer_url_change_count: 0, mapping_url_change_count: 0, price_history_delta: 0, postflight_hash: "e".repeat(64), completed_at: "2026-08-30T18:00:00.000Z" };
  const postApplyPlans = structuredClone(semanticExecutablePlans);
  for (const row of postApplyPlans) row.before_state.offer.last_checked_at = "2026-08-30T18:00:00.000Z";
  const idempotency = { result: "PASS_WITH_REVIEW", approved_mapping_count: 237, executable_plan_count: 197, executed_plan_count: 0, review_row_count: 40, blocked_row_count: 0, classification: { VERIFY_NO_CHANGE: 197, UPDATE_PRICE: 7 }, classifications, execution_offer_ids: executionOfferIds, review_rows: reviewRows, commit_sha: "a".repeat(40), source_fingerprint: fullCaptureFingerprint, full_capture_fingerprint: fullCaptureFingerprint, executable_source_fingerprint: executableSourceFingerprint, review_scope_fingerprint: reviewScopeFingerprint, plan_fingerprint: canonicalHash({ executable_offer_ids: executionOfferIds, executable: postApplyPlans, expected_deltas: expectedDeltas }), semantic_source_rows: semanticSourceRows, semantic_plan_rows: { executable: postApplyPlans, review: reviewRows, blocked: [] } };
  const baseline = { result: "PASS", profile: "ebay-uk", snapshot: { row_count: 237, rows: [...executionOfferIds, ...reviewRows.map((row) => row.offer_id)].map((offer_id) => ({ offer_id, last_checked_at: "2026-08-29T00:00:00.000Z" })) } };
  const env = { GITHUB_SHA: "a".repeat(40), GITHUB_RUN_ID: "1", GITHUB_SERVER_URL: "https://github.com", GITHUB_REPOSITORY: "SupplementScout/supplementscout" };
  const sealed = sealEbayRefreshEvidence({ apply, baseline, postflight, idempotency, env });
  assert.equal(sealed.result, "PASS"); assert.equal(sealed.idempotency_result, "PASS"); assert.equal(sealed.database_writes, 197); assert.equal(sealed.price_history_delta, 0); assert.equal(sealed.idempotency_executable_source_fingerprint, executableSourceFingerprint);
  const demoted = structuredClone(idempotency);
  const demotedId = executionOfferIds[0];
  demoted.execution_offer_ids = demoted.execution_offer_ids.filter((id) => id !== demotedId);
  demoted.semantic_plan_rows.executable = demoted.semantic_plan_rows.executable.filter((row) => row.offer_id !== demotedId);
  demoted.classifications[demotedId] = "UPDATE_STOCK";
  demoted.review_rows.push({ offer_id: demotedId, review_type: "COMMERCIAL_CHANGE", action: "UPDATE_STOCK" });
  demoted.executable_plan_count -= 1;
  demoted.review_row_count += 1;
  const isolated = sealEbayRefreshEvidence({ apply, baseline, postflight, idempotency: demoted, env });
  assert.deepEqual(isolated.idempotency_demoted_offer_ids, [demotedId]);
  assert.throws(() => sealEbayRefreshEvidence({ apply, baseline, postflight: { ...postflight, price_history_delta: 1 }, idempotency, env }), /postflight delta drift/);
  assert.throws(() => sealEbayRefreshEvidence({ apply, baseline, postflight, idempotency: { ...idempotency, execution_offer_ids: executionOfferIds.slice(1) }, env }), /approved executable scope/);
  const priceDrift = structuredClone(idempotency); priceDrift.semantic_plan_rows.executable[0].offer.values.price = "11";
  assert.throws(() => sealEbayRefreshEvidence({ apply, baseline, postflight, idempotency: priceDrift, env }), /drift outside freshness/);
});

function ebaySplitRunFixture(overrides = {}) {
  const reviewIds = ["2554","2582","2583","2584","2585","2586","2587","2624","2625","2626","2627","2630","2636","2637","2638","2642","2643","2646","2647","2648","2649","2650","2651","2653","2654","2655","2656","2686","2688","2695","2715","2727","2728","2735","2750","2758","2759","2760","2761","2770"];
  const executionOfferIds = Array.from({ length: 237 }, (_, index) => String(2539 + index)).filter((id) => !reviewIds.includes(id));
  const reviewRows = reviewIds.map((offer_id) => ({ offer_id, review_type: offer_id === "2686" ? "SOURCE_FAILURE" : "IDENTITY_CONFLICT" }));
  const expectedDeltas = { logical_field_deltas: { offer_price_updates: 0, offer_stock_updates: 0, offer_shipping_updates: 0, offer_total_updates: 0, offer_url_updates: 0, mapping_url_updates: 0, last_checked_at_updates: 197 }, row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 } };
  const sourceRows = [...executionOfferIds, ...reviewIds].map((offer_id) => ({ offer_id, mapping_id: `m-${offer_id}`, retailer_id: "12", product_id: `p-${offer_id}`, product_variant_id: `v-${offer_id}`, external_url: `https://www.ebay.co.uk/itm/${offer_id}`, price: "10.00", shipping: "0.00", total: "10.00", decision: reviewIds.includes(offer_id) ? "REVIEW" : "ACCEPT" }));
  const executableSourceFingerprint = canonicalHash(sourceRows.filter((row) => executionOfferIds.includes(row.offer_id)));
  const fullCaptureFingerprint = canonicalHash(sourceRows);
  const reviewScopeFingerprint = canonicalHash(sourceRows.filter((row) => reviewIds.includes(row.offer_id)));
  const applyPlanFingerprint = "4dea4728c98fdf74e61fb058b02258c227ed4d5045cf826463cf959d9df86314";
  const idempotencyPlanFingerprint = "f7d081e3cdcc316b5d558ae502ac5ba5d07bd439e3634e3e67557c0710ec77fa";
  const commit = "8389a5f765e4da422f3a1ce22cc4496dadceeb2e";
  const apply = { result: "PASS_WITH_REVIEW", mode: "execute-apply", approved_mapping_count: 237, executable_plan_count: 197, executed_plan_count: 197, review_row_count: 40, blocked_row_count: 0, classification: { VERIFY_NO_CHANGE: 197 }, execution_offer_ids: executionOfferIds, review_rows: reviewRows, expected_deltas: expectedDeltas, commit_sha: commit, manifest_sha256: "e".repeat(64), approved_manifest_sha256: "16d8ed6bbced25790030a5d8e929562e510749fe9baaf34c8b484f7228ac9eb7", source_fingerprint: fullCaptureFingerprint, full_capture_fingerprint: fullCaptureFingerprint, executable_source_fingerprint: executableSourceFingerprint, review_scope_fingerprint: reviewScopeFingerprint, approved_full_capture_fingerprint: "31d602ec4deadfc7d2644c97831499fb72dc680149687c02896f1fab5810650d", approved_review_scope_fingerprint: reviewScopeFingerprint, plan_fingerprint: applyPlanFingerprint };
  const postflight = { result: "PASS", approved_mapping_count: 237, executable_plan_count: 197, executed_plan_count: 197, review_row_count: 40, blocked_row_count: 0, freshness_change_count: 197, price_change_count: 0, stock_change_count: 0, shipping_change_count: 0, total_change_count: 0, offer_url_change_count: 0, mapping_url_change_count: 0, price_history_delta: 0, postflight_hash: "0281412744d3034b9437cc79e9bb1ecac61019a569a58d2aa6d8adef8a62c40f", completed_at: "2026-08-31T09:08:36.575Z" };
  const verification = { result: "PASS", run_id: "33373500248", artifact_id: "9751118948", commit_sha: commit, database_writes: 0 };
  const idempotency = { result: "PASS_WITH_REVIEW", mode: "dry-run", approved_mapping_count: 237, executable_plan_count: 197, executed_plan_count: 0, review_row_count: 40, blocked_row_count: 0, classification: { VERIFY_NO_CHANGE: 197, UPDATE_PRICE: 7 }, classifications: Object.fromEntries(executionOfferIds.map((id) => [id, "VERIFY_NO_CHANGE"])), execution_offer_ids: executionOfferIds, review_rows: reviewRows, blocked_rows: [], expected_deltas: expectedDeltas, commit_sha: commit, source_fingerprint: fullCaptureFingerprint, full_capture_fingerprint: fullCaptureFingerprint, executable_source_fingerprint: executableSourceFingerprint, review_scope_fingerprint: reviewScopeFingerprint, plan_fingerprint: idempotencyPlanFingerprint, semantic_source_rows: sourceRows, semantic_plan_binding: { executable_offer_ids: executionOfferIds, executable: executionOfferIds.map((offer_id) => ({ offer_id, operation_type: "VERIFY_NO_CHANGE", before_state: { offer: { last_checked_at: "2026-08-31T09:08:36.000Z" } } })), expected_deltas: expectedDeltas } };
  const contract = { ...idempotency, schema_version: 2, kind: "ebay-offer-refresh-executable-scope-contract-v2" };
  const applyRun = { id: 33374870684, conclusion: "cancelled", event: "workflow_dispatch", head_sha: commit };
  const idempotencyRun = { id: 33378021842, conclusion: "success", event: "workflow_dispatch", head_sha: commit };
  const applyArtifact = { id: 9752044455, digest: "sha256:74ab4426108c6d2bc57614c6db9c87bae938f6f8aac44e11541b2de6fa2c57d9" };
  const idempotencyArtifact = { id: 9752753449, digest: "sha256:b4ff2faa5d5a72145cf51b30ae778345e1516160d44cb47cba8d89400c92708f" };
  const applyFiles = [{ name: "production-apply.json", sha256: "apply", json: apply }, { name: "production-db-postflight.json", sha256: "35920e013b10518bdd6ee6fa899c3704464508cbf1f0dbf814f4349fc5b8d3e8", json: postflight }, { name: "approved-artifact-verification.json", sha256: "verification", json: verification }];
  const idempotencyFiles = [{ name: "production-dry-run.json", sha256: "dryrun", json: idempotency }, { name: "production-dry-run-contract.json", sha256: "contract", json: contract }];
  return { executionOfferIds, reviewIds, expectedDeltas, apply, postflight, verification, idempotency, contract, applyRun, idempotencyRun, applyArtifact, idempotencyArtifact, applyFiles, idempotencyFiles, ...overrides };
}

test("watchdog accepts split-run eBay evidence from apply 33374870684 and independent idempotency 33378021842", () => {
  const fixture = ebaySplitRunFixture();
  const applyEvidence = validateEbayApplyArtifacts({ run: fixture.applyRun, artifact: fixture.applyArtifact, files: fixture.applyFiles });
  const idempotencyEvidence = validateEbayIdempotencyArtifacts({ run: fixture.idempotencyRun, artifact: fixture.idempotencyArtifact, files: fixture.idempotencyFiles, applyEvidence });
  const attestation = buildEbaySplitRunAttestation({ applyRun: fixture.applyRun, applyArtifact: fixture.applyArtifact, applyEvidence, idempotencyRun: fixture.idempotencyRun, idempotencyArtifact: fixture.idempotencyArtifact, idempotencyEvidence });
  const contract = findContractEvidence(attestation);
  assert.equal(contract.evidence_model, "split-run-v1");
  assert.equal(contract.apply_database_writes, 197);
  assert.equal(contract.idempotency_database_writes, 0);
  assert.equal(contract.idempotency_executed_plan_count, 0);
  assert.equal(contract.plan_fingerprint, "4dea4728c98fdf74e61fb058b02258c227ed4d5045cf826463cf959d9df86314");
  assert.equal(contract.idempotency_plan_fingerprint, "f7d081e3cdcc316b5d558ae502ac5ba5d07bd439e3634e3e67557c0710ec77fa");
  assert.match(contract.attestation_fingerprint, /^[0-9a-f]{64}$/);
  const completed = "2026-08-31T09:40:00.000Z";
  const evaluated = evaluateRetailer({ profile: { id: 12, name: "eBay UK", workflow: "ebay.yml" }, stages: { capture: { completed_at: completed, run_id: "33378021842", head_sha: fixture.apply.commit_sha }, apply: { completed_at: completed, run_id: "33374870684", head_sha: fixture.apply.commit_sha }, db_postflight: { completed_at: completed, run_id: "33374870684", head_sha: fixture.apply.commit_sha } }, contract, database: { offer_count: 237, offers_older_than_48h: 40, older_offer_ids: fixture.reviewIds } }, new Date("2026-08-31T10:00:00.000Z"), 48);
  assert.equal(evaluated.result, "PASS_WITH_REVIEW");
  assert.equal(evaluated.evidence_correlation, "CORRELATED");

  const current = ebaySplitRunFixture();
  const currentExecutionIds = [...current.executionOfferIds, ...current.reviewIds.slice(0, 20)];
  const currentReviewRows = current.apply.review_rows.slice(20);
  const currentExpectedDeltas = structuredClone(current.expectedDeltas);
  currentExpectedDeltas.logical_field_deltas.last_checked_at_updates = 217;
  Object.assign(current.apply, { executable_plan_count: 217, executed_plan_count: 217, review_row_count: 20, classification: { VERIFY_NO_CHANGE: 217 }, execution_offer_ids: currentExecutionIds, review_rows: currentReviewRows, expected_deltas: currentExpectedDeltas, executable_source_fingerprint: "9".repeat(64), review_scope_fingerprint: "8".repeat(64), approved_review_scope_fingerprint: "8".repeat(64) });
  Object.assign(current.postflight, { executable_plan_count: 217, executed_plan_count: 217, review_row_count: 20, freshness_change_count: 217 });
  Object.assign(current.idempotency, { executable_plan_count: 217, review_row_count: 20, classification: { VERIFY_NO_CHANGE: 217 }, execution_offer_ids: currentExecutionIds, review_rows: currentReviewRows, expected_deltas: currentExpectedDeltas, executable_source_fingerprint: "9".repeat(64), review_scope_fingerprint: "8".repeat(64) });
  Object.assign(current.contract, { executable_plan_count: 217, review_row_count: 20, execution_offer_ids: currentExecutionIds, review_rows: currentReviewRows, expected_deltas: currentExpectedDeltas, executable_source_fingerprint: "9".repeat(64), review_scope_fingerprint: "8".repeat(64) });
  const currentApplyEvidence = validateEbayApplyArtifacts({ run: current.applyRun, artifact: current.applyArtifact, files: current.applyFiles });
  const currentIdempotencyEvidence = validateEbayIdempotencyArtifacts({ run: current.idempotencyRun, artifact: current.idempotencyArtifact, files: current.idempotencyFiles, applyEvidence: currentApplyEvidence });
  const currentAttestation = buildEbaySplitRunAttestation({ applyRun: current.applyRun, applyArtifact: current.applyArtifact, applyEvidence: currentApplyEvidence, idempotencyRun: current.idempotencyRun, idempotencyArtifact: current.idempotencyArtifact, idempotencyEvidence: currentIdempotencyEvidence });
  assert.equal(currentAttestation.executable_plan_count, 217);
  assert.equal(currentAttestation.review_row_count, 20);

  const scheduled = ebaySplitRunFixture();
  scheduled.applyRun.event = "schedule";
  scheduled.applyFiles = scheduled.applyFiles.filter((file) => file.name !== "approved-artifact-verification.json");
  scheduled.apply.approved_manifest_sha256 = null;
  const scheduledEvidence = validateEbayApplyArtifacts({ run: scheduled.applyRun, artifact: scheduled.applyArtifact, files: scheduled.applyFiles });
  assert.equal(scheduledEvidence.verification, null);
});

test("watchdog split-run eBay evidence remains fail-closed for drift and unsafe idempotency", () => {
  const cases = [
    ["missing apply artifact", (fixture) => { fixture.applyFiles = fixture.applyFiles.filter((file) => file.name !== "production-apply.json"); }, /missing apply/],
    ["bad artifact digest", (fixture) => { fixture.applyArtifact.digest = "sha256:not-a-digest"; }, /digest/],
    ["missing postflight hash", (fixture) => { fixture.postflight.postflight_hash = null; }, /postflight hash missing/],
    ["postflight failure", (fixture) => { fixture.postflight.result = "FAIL"; }, /postflight scope drift/],
    ["job interrupted before postflight", (fixture) => { fixture.applyFiles = fixture.applyFiles.filter((file) => file.name !== "production-db-postflight.json"); }, /missing apply or postflight/],
    ["manual run without approval verification", (fixture) => { fixture.applyFiles = fixture.applyFiles.filter((file) => file.name !== "approved-artifact-verification.json"); }, /manual apply artifact missing/],
    ["scheduled run with manual provenance", (fixture) => { fixture.applyRun.event = "schedule"; fixture.applyFiles = fixture.applyFiles.filter((file) => file.name !== "approved-artifact-verification.json"); }, /manual approval provenance/],
    ["independent run contains apply", (fixture) => { fixture.idempotencyFiles.push({ name: "production-apply.json", sha256: "x", json: fixture.apply }); }, /contains apply/],
    ["independent run with database writes", (fixture) => { fixture.idempotency.executed_plan_count = 1; fixture.contract.executed_plan_count = 1; }, /not read-only/],
    ["missing executed offer ID", (fixture) => { fixture.idempotency.execution_offer_ids = fixture.idempotency.execution_offer_ids.slice(1); }, /offer IDs drift/],
    ["additional offer ID", (fixture) => { fixture.idempotency.execution_offer_ids = [...fixture.idempotency.execution_offer_ids, "9999"]; }, /offer IDs drift/],
    ["price drift", (fixture) => { fixture.idempotency.executable_source_fingerprint = "1".repeat(64); }, /executable source fingerprint drift/],
    ["stock drift", (fixture) => { fixture.idempotency.executable_source_fingerprint = "2".repeat(64); }, /executable source fingerprint drift/],
    ["url drift", (fixture) => { fixture.idempotency.executable_source_fingerprint = "3".repeat(64); }, /executable source fingerprint drift/],
    ["mapping drift", (fixture) => { fixture.idempotency.executable_source_fingerprint = "4".repeat(64); }, /executable source fingerprint drift/],
    ["identity drift", (fixture) => { fixture.idempotency.executable_source_fingerprint = "5".repeat(64); }, /executable source fingerprint drift/],
    ["review row in executable scope", (fixture) => { fixture.idempotency.execution_offer_ids[0] = "2686"; }, /scope drift|offer IDs drift/],
    ["blocked row", (fixture) => { fixture.idempotency.blocked_row_count = 1; fixture.contract.blocked_row_count = 1; }, /scope drift/],
    ["different retailer scope", (fixture) => { fixture.idempotency.approved_mapping_count = 236; }, /scope drift/],
    ["incompatible commit", (fixture) => { fixture.idempotencyRun.head_sha = "b".repeat(40); }, /status or commit mismatch/],
  ];
  for (const [name, mutate, pattern] of cases) {
    const fixture = ebaySplitRunFixture();
    mutate(fixture);
    assert.throws(() => {
      const applyEvidence = validateEbayApplyArtifacts({ run: fixture.applyRun, artifact: fixture.applyArtifact, files: fixture.applyFiles });
      validateEbayIdempotencyArtifacts({ run: fixture.idempotencyRun, artifact: fixture.idempotencyArtifact, files: fixture.idempotencyFiles, applyEvidence });
    }, pattern, name);
  }
});

test("watchdog split-run keeps future freshness timestamp plan fingerprint drift distinct from semantic drift", () => {
  const fixture = ebaySplitRunFixture();
  const applyEvidence = validateEbayApplyArtifacts({ run: fixture.applyRun, artifact: fixture.applyArtifact, files: fixture.applyFiles });
  const idempotencyEvidence = validateEbayIdempotencyArtifacts({ run: fixture.idempotencyRun, artifact: fixture.idempotencyArtifact, files: fixture.idempotencyFiles, applyEvidence });
  const attestation = buildEbaySplitRunAttestation({ applyRun: fixture.applyRun, applyArtifact: fixture.applyArtifact, applyEvidence, idempotencyRun: fixture.idempotencyRun, idempotencyArtifact: fixture.idempotencyArtifact, idempotencyEvidence });
  assert.notEqual(attestation.plan_fingerprint, attestation.idempotency_plan_fingerprint);
  assert.equal(attestation.executable_source_fingerprint, fixture.apply.executable_source_fingerprint);
  assert.throws(() => {
    const drift = ebaySplitRunFixture();
    drift.idempotency.expected_deltas = { ...drift.idempotency.expected_deltas, logical_field_deltas: { ...drift.idempotency.expected_deltas.logical_field_deltas, offer_price_updates: 1 } };
    const driftApplyEvidence = validateEbayApplyArtifacts({ run: drift.applyRun, artifact: drift.applyArtifact, files: drift.applyFiles });
    validateEbayIdempotencyArtifacts({ run: drift.idempotencyRun, artifact: drift.idempotencyArtifact, files: drift.idempotencyFiles, applyEvidence: driftApplyEvidence });
  }, /expected deltas drift/);
});

test("watchdog isolates database-old offers only when every row is explicit review", () => {
  const completed = "2026-08-30T03:00:00.000Z";
  const input = { profile: { id: 12, name: "eBay UK", workflow: "ebay.yml" }, stages: { capture: { completed_at: completed, run_id: "1", head_sha: "a" }, apply: { completed_at: completed, run_id: "1", head_sha: "a" }, db_postflight: { completed_at: completed, run_id: "1", head_sha: "a" } }, contract: { result: "PASS_WITH_REVIEW", approved_mapping_count: 2, executable_plan_count: 1, executed_plan_count: 1, review_row_count: 1, blocked_row_count: 0, review_offer_ids: ["2"], execution_offer_ids: ["1"], expected_deltas: {}, commit_sha: "a", manifest_sha256: "m", source_fingerprint: "s", full_capture_fingerprint: "f", executable_source_fingerprint: "e", review_scope_fingerprint: "r", plan_fingerprint: "p", postflight_hash: "h", idempotency_result: "PASS", database_writes: 1 }, database: { offer_count: 2, offers_older_than_48h: 1, older_offer_ids: ["2"] } };
  assert.equal(evaluateRetailer(input, new Date("2026-08-30T04:00:00.000Z"), 48).result, "PASS_WITH_REVIEW");
  assert(evaluateRetailer({ ...input, database: { ...input.database, older_offer_ids: ["1"] } }, new Date("2026-08-30T04:00:00.000Z"), 48).failures.includes("DATABASE_OFFERS_OLDER_THAN_48H"));
  assert.deepEqual(loadWatchdogConfig().retailers.find((row) => row.id === 12).stages.db_postflight, ["Verify eBay UK DB postflight read-only"]);
});

test("shared DB postflight covers exact retailer scopes", () => {
  const expected = {
    "10-reps": [950, 950],
    "discount-supplements": [109, 109],
    "dolphin-fitness": [1, 1],
    "ebay-uk": [237, 237],
    "fit-house": [284, 284],
    "gladiator-nutrition": [603, 603],
    "gym-high": [66, null],
    "holland-barrett": [219, 219],
    "jons-supplements": [506, null],
    "kior-health": [11, 11],
    "precision-performance-labs": [1339, 1339],
    "simply-supplements": [120, null],
    "six-pack-supplements": [504, 504],
    "whey-okay": [589, 589],
  };

  assert.deepEqual(Object.keys(postflightProfiles).sort(), Object.keys(expected));
  for (const [name, [approvedCount, scopedCount]] of Object.entries(expected)) {
    const profile = postflightProfiles[name];
    assert.equal(profile.approvedMappingCount, approvedCount);
    assert.equal(approvedOfferIds(profile)?.length ?? null, scopedCount);
  }
});

test("adopted retailer workflows place read-only DB evidence around apply", () => {
  const workflows = [
    ["gym-high-full-catalogue-apply.yml", "Capture guarded catalogue DB baseline read-only", "Validate and optionally apply exact catalogue", "Verify guarded catalogue DB postflight read-only"],
    ["creatine-offer-refresh.yml", "Capture Discount Supplements DB baseline read-only", "Apply safe authorised Discount refresh", "Verify Discount Supplements DB postflight read-only"],
    ["dolphin-vegan-protein-offer-refresh.yml", "Capture Dolphin Fitness DB baseline read-only", "Apply the one approved existing Dolphin offer refresh", "Verify Dolphin Fitness DB postflight read-only"],
    ["ebay-offer-refresh.yml", "Capture eBay UK DB baseline read-only", "Apply exact approved existing-offer refresh", "Verify eBay UK DB postflight read-only"],
    ["fit-house-offer-refresh.yml", "Capture Fit House DB baseline read-only", "Apply all approved Fit House offer refresh", "Verify Fit House DB postflight read-only"],
    ["jons-offer-refresh.yml", "Capture Jon's Supplements DB baseline read-only", "Apply all approved Jon's offer refresh", "Verify Jon's Supplements DB postflight read-only"],
    ["kior-offer-refresh.yml", "Capture KIOR Health DB baseline read-only", "Apply the exact approved KIOR offer refresh", "Verify KIOR Health DB postflight read-only"],
    ["six-pack-offer-refresh.yml", "Capture 6 Pack DB baseline read-only", "Apply exact approved manifest", "Verify 6 Pack DB postflight read-only"],
  ];

  for (const [file, baseline, apply, postflight] of workflows) {
    const source = fs.readFileSync(
      path.join(process.cwd(), ".github", "workflows", file),
      "utf8"
    );
    assert(source.indexOf(baseline) < source.indexOf(apply));
    assert(source.indexOf(apply) < source.indexOf(postflight));
    assert.match(source, /retailer-offer-refresh-postflight\.js/);
  }

  const jonsSource = fs.readFileSync(
    path.join(process.cwd(), "scripts", "jons-offer-refresh.js"),
    "utf8"
  );
  assert.match(jonsSource, /approvedMappingCount=reviewed\?executablePlanCount\+reviewRows\.length:506/);
  assert.match(jonsSource, /approved_mapping_count:approvedMappingCount,executable_plan_count:executablePlanCount,executed_plan_count:0,review_row_count:reviewRows\.length,blocked_row_count:0/);
  assert.match(jonsSource, /executed_plan_count:appliedRows/);
});
