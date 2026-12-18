"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { performance } = require("node:perf_hooks");
const { createTestArtifactDirectory } = require("./test-helpers/test-artifact-directory");
const config = require("../config/automation-reliability-watchdog.json");
const { observe, targets } = require("../ops/schedule-liveness/lib/observe");
const { REPOSITORY, LIMITS, createGithubMetadataClient } = require("../ops/schedule-liveness/lib/github-metadata");
const { createHandler } = require("../ops/schedule-liveness/api/liveness");
const { notify, emptyState, RECIPIENT, LIMITS: NOTIFICATION_LIMITS } = require("../ops/schedule-liveness/lib/notifications");
const { build, FILES, ADMISSION_FILES } = require("../ops/schedule-liveness/build");
const { assessScheduleRecovery, readScheduleEvidence, recoveryChecks } = require("./automation-schedule-recovery-dry-run");
const { createAdmissionStore, reserveScheduleAdmission, recordDispatchOutcome } = require("../ops/schedule-liveness/lib/recovery-admission");
const { createAdmissionHandler, verifyGitHubSignature, AUDIENCE } = require("../ops/schedule-liveness/api/recovery-admission");
const { recoverWatchdog, recoverReviewQueue } = require("../ops/schedule-liveness/lib/watchdog-recovery");
const NOW = new Date("2026-12-02T20:00:00Z"), SHA = "a".repeat(40);
const ENV = { SCHEDULE_GITHUB_APP_ID: "OFFLINE_TEST", SCHEDULE_GITHUB_INSTALLATION_ID: "1" };
const jwtProvider = () => "OFFLINE_SYNTHETIC_JWT";
const scheduled = (id, age = 10, now = NOW) => ({ id, event: "schedule", head_branch: "main", head_sha: SHA, status: "completed",
  conclusion: "success", created_at: new Date(+now - age * 60000).toISOString(), updated_at: now.toISOString() });
const ps = targets(config);
const workflows = [...new Set(ps.map(p => p.workflow).filter(Boolean))];
const sharedName = "fit-house-offer-refresh.yml";
function fixture(options = {}) {
  const calls = [], histories = new Map(), jobs = new Map();
  const now = options.now || NOW;
  const settings = options.settings || config;
  const profiles = targets(settings);
  let nextId = options.firstRunId ?? 100;
  for (const workflow of new Set(profiles.map(p => p.workflow).filter(Boolean))) {
    const group = profiles.filter(p => p.workflow === workflow);
    const rr = workflow === sharedName ? [scheduled(nextId++, 10, now), scheduled(nextId++, 20, now)] : [scheduled(nextId++, 10, now)];
    histories.set(workflow, rr);
    for (const [index, run] of rr.entries()) {
      const jj = group.map((p, i) => {
        const selected = workflow !== sharedName || (index === 0 ? [15,16].includes(p.id) : [9,14].includes(p.id));
        return { id: run.id * 10 + i, name: p.execution_job || p.job_name || "main", status: "completed",
          conclusion: selected ? "success" : "skipped",
          steps: selected ? (p.platform ? [{ name: p.execution_step, conclusion: "success" }]
            : Object.entries(p.stages).flatMap(([, names]) => names.length ? [{ name: names[0], conclusion: "success", completed_at: now.toISOString() }] : [])) : [] };
      });
      for (const name of new Set(group.map(p => p.review_publication?.job_name).filter(Boolean))) {
        const steps = group.filter(p => p.review_publication?.job_name === name).map(p => {
          const business = jj.find(j => p.job_name ? j.name === p.job_name
            : j.steps.some(s => p.stages.capture.includes(s.name)));
          return { name: p.review_publication.step_name, status: "completed",
            conclusion: business?.conclusion === "success" ? "success" : "skipped" };
        });
        jj.push({ id: run.id * 10 + jj.length, name, status: "completed", conclusion: "success",
          steps: [{ name: "Run actions/checkout@v6", status: "completed", conclusion: "success" }, ...steps] });
      }
      jobs.set(String(run.id), jj);
    }
  }
  options.setup?.({ histories, jobs });
  const fetchImpl = async (url, init) => {
    calls.push({ url, method: init.method });
    const override = await options.respond?.(new URL(url), init, calls);
    if (override) return override;
    if (init.method === "POST") {
      assert.equal(url, "https://api.github.com/app/installations/1/access_tokens");
      assert.deepEqual(JSON.parse(init.body), { repositories: ["supplementscout"], permissions: { actions: "read", contents: "read" } });
      return Response.json(options.token || { token: "OFFLINE_SYNTHETIC_ACCESS", expires_at: new Date(+now + 3600000).toISOString(),
        repositories: [{ full_name: REPOSITORY }], permissions: { actions: "read", contents: "read", metadata: "read" } });
    }
    const u = new URL(url);
    if (u.pathname.includes("/contents/")) {
      const source = fs.readFileSync(path.join(__dirname, "../.github/workflows", path.basename(u.pathname)), "utf8");
      assert.equal(u.searchParams.get("ref"), SHA);
      return Response.json({ encoding: "base64", size: Buffer.byteLength(source), content: Buffer.from(source).toString("base64"), sha: "b".repeat(40) });
    }
    const jm = /\/runs\/(\d+)\/jobs$/.exec(u.pathname);
    if (jm) {
      const rows = jobs.get(jm[1]) || [];
      const page = Number(u.searchParams.get("page")), perPage = Number(u.searchParams.get("per_page"));
      return Response.json({ total_count: rows.length, jobs: rows.slice((page - 1) * perPage, page * perPage) });
    }
    const workflow = decodeURIComponent(u.pathname.split("/").at(-2));
    let runs = histories.get(workflow) || [];
    if (u.searchParams.has("created")) runs = runs.filter(r => Date.parse(r.created_at) >= Date.parse(u.searchParams.get("created").slice(2)));
    const count = runs.length, per = Number(u.searchParams.get("per_page")), page = Number(u.searchParams.get("page"));
    return Response.json({ total_count: count, workflow_runs: runs.slice((page - 1) * per, page * per) });
  };
  return { calls, histories, jobs, fetchImpl, read: extra => observe({ env: ENV, jwtProvider, now, clock: () => +now, fetchImpl, settings, ...extra }) };
}
const row = (report, id) => report.observations.find(x => x.retailer_id === String(id));

test("recovery dry run gates ambiguous, recent and already running workflow deliveries", async () => {
  const [check, worker] = recoveryChecks(config);
  const workflow = { id: 501, path: `.github/workflows/${check.workflow}`, state: "active" };
  const latest = {
    ...scheduled(801, 720.5), workflow_id: workflow.id, head_repository: { full_name: REPOSITORY },
  };
  const createPage = runs => ({ total_count: runs.length, workflow_runs: runs });
  const workflowDefinition = (filename, transform = source => source) => {
    const file = `.github/workflows/${filename}`;
    const bytes = Buffer.from(transform(fs.readFileSync(path.join(__dirname, "..", file), "utf8")));
    return { path: file, type: "file", encoding: "base64", size: bytes.length, sha: SHA, content: bytes.toString("base64") };
  };
  const definition = workflowDefinition(check.workflow);
  const cases = [];
  const read = async endpoint => {
    const url = new URL(`https://api.github.com/${endpoint}`);
    if (url.pathname === `/repos/${REPOSITORY}/contents/${workflow.path}`) {
      assert.equal(url.searchParams.get("ref"), "main");
      cases.push("definition");
      return definition;
    }
    assert.equal(url.pathname, `/repos/${REPOSITORY}/actions/workflows/${check.workflow}${url.search ? "/runs" : ""}`);
    if (!url.search) return workflow;
    assert.equal(url.searchParams.get("branch"), "main");
    cases.push(url.searchParams.get("status") || "history");
    return createPage(url.searchParams.has("created") ? [latest] : []);
  };
  const evidence = await readScheduleEvidence(check, read, () => +NOW);
  assert.deepEqual(cases.sort(), ["definition", "history", "in_progress", "pending", "queued", "requested", "waiting"]);
  const candidate = assessScheduleRecovery(check, evidence);
  assert.equal(candidate.decision, "CANDIDATE_REQUIRES_SHARED_DURABLE_ADMISSION");
  assert.equal(candidate.workflow_id, 501);
  assert.deepEqual(candidate.candidate_occurrence, {
    scheduled_at: "2026-12-02T12:11:00.000Z", workflow_blob_sha: SHA, delay_allowance_minutes: 360,
  });
  assert.equal(candidate.dispatch_allowed, false);

  const nextDay = Date.parse("2026-12-03T00:20:00Z");
  const workerEvidence = { ...evidence, startedAt: nextDay, checkedAt: nextDay, historySince: nextDay - 121 * 60000,
    workflow: { ...workflow, id: 502, path: `.github/workflows/${worker.workflow}` },
    definition: workflowDefinition(worker.workflow), history: createPage([]) };
  assert.deepEqual(assessScheduleRecovery(worker, workerEvidence).candidate_occurrence, {
    scheduled_at: "2026-12-02T23:08:00.000Z", workflow_blob_sha: SHA, delay_allowance_minutes: 60,
  });
  const fallback = {
    ...latest, id: 803, workflow_id: workerEvidence.workflow.id, event: "workflow_run",
    created_at: "2026-12-02T23:34:22.000Z",
  };
  const assessWorkerHistory = runs => assessScheduleRecovery(worker, { ...workerEvidence, history: createPage(runs) });
  for (const conclusion of ["success", "failure"]) {
    const result = assessWorkerHistory([{ ...fallback, conclusion }]);
    assert.equal(result.decision, "HOLD_REVIEW_QUEUE_FALLBACK_PRESENT");
    assert.equal(result.fallback_run_id, "803");
    assert.equal(result.fallback_conclusion, conclusion);
    assert.equal(result.dispatch_allowed, false);
  }
  assert.equal(assessWorkerHistory([{ ...fallback, created_at: "2026-12-02T23:07:59.000Z" }]).decision,
    "CANDIDATE_REQUIRES_SHARED_DURABLE_ADMISSION");

  const atAge = minutes => ({ ...latest, created_at: new Date(+NOW - minutes * 60000).toISOString() });
  const scenarios = [
    [{ ...evidence, history: createPage([]) }, "CANDIDATE_REQUIRES_SHARED_DURABLE_ADMISSION"],
    [{ ...evidence, definition: { ...definition, sha: "unbound" } }, "HOLD_UNBOUND_OR_UNCOVERED_OCCURRENCE"],
    [{ ...evidence, definition: workflowDefinition(check.workflow, source => source.replace("*/6", "*/3")) }, "HOLD_UNBOUND_OR_UNCOVERED_OCCURRENCE"],
    [{ ...evidence, definition: workflowDefinition(check.workflow, source => source.replace('"11 */6 * * *"', '"11 */6 * * *"\n      timezone: Europe/London')) }, "HOLD_UNBOUND_OR_UNCOVERED_OCCURRENCE"],
    [{ ...evidence, history: createPage([atAge(700)]) }, "HOLD_GITHUB_DELAY_ALLOWANCE"],
    [{ ...evidence, history: createPage([{ ...atAge(40), conclusion: "failure" }]) }, "HOLD_NATIVE_EXECUTION_FAILED"],
    [{ ...evidence, history: createPage([{ ...atAge(15), id: 802, event: "workflow_run" }, latest]) }, "HOLD_RECENT_ALTERNATE_RUN"],
    [{ ...evidence, active: { ...evidence.active, waiting: createPage([{ ...latest, event: "workflow_dispatch", status: "waiting" }]) } }, "HOLD_EXISTING_ACTIVE_RUN"],
    [{ ...evidence, history: { total_count: 2, workflow_runs: [latest] } }, "HOLD_INCOMPLETE_OR_UNBOUND_RUNS"],
    [{ ...evidence, history: createPage([{ ...latest, head_branch: "unreviewed" }]) }, "HOLD_INCOMPLETE_OR_UNBOUND_RUNS"],
    [{ ...evidence, checkedAt: +NOW + 31000 }, "HOLD_UNBOUND_OR_STALE_EVIDENCE"],
  ];
  for (const [snapshot, expected] of scenarios) {
    const assessment = assessScheduleRecovery(check, snapshot);
    assert.equal(assessment.decision, expected);
    assert.equal(assessment.dispatch_allowed, false);
  }
});

test("Review Queue preserves manual controls and gates every automated delivery on its own admission result", () => {
  const { runInNewContext } = require("node:vm");
  const yaml = require("js-yaml");
  const worker = yaml.load(fs.readFileSync(path.join(__dirname, "../.github/workflows/automation-review-queue-worker.yml"), "utf8"));
  const preflight = worker.jobs["watchdog-fallback-preflight"], admission = worker.jobs["schedule-admission"];
  const execution = worker.jobs["execute-next-approved-review"];
  assert.equal(execution.needs, "schedule-admission");
  assert.equal(admission.needs, "watchdog-fallback-preflight");
  assert.equal(admission.uses, "./.github/workflows/schedule-recovery-admission.yml");
  assert.deepEqual(admission.permissions, { contents: "read", "id-token": "write" });
  assert.deepEqual(preflight.permissions, { contents: "read", actions: "read" });
  assert.deepEqual(preflight.steps[2].env, { GITHUB_TOKEN: "${{ github.token }}" });
  assert.equal(preflight.environment, undefined);
  assert.equal(execution.environment, "production-readonly");

  const emptyInputs = Object.fromEntries(Object.keys(worker.on.workflow_dispatch.inputs).map(key => [key, ""]));
  function simulate(event, { enabled = true, batchEnabled = false, batchReceipt = false, values = {}, eligible = true, result = "success", admitted = true,
    ref = "refs/heads/main", attempt = "1", from = REPOSITORY, cancel = false } = {}) {
    const inputs = { ...emptyInputs, ...values };
    const github = { ref, run_attempt: attempt, repository: REPOSITORY, event_name: event,
      event: { inputs, workflow_run: { event: "schedule", run_attempt: 1, head_branch: "main",
        head_repository: { full_name: from }, conclusion: "success" } } };
    const vars = { SCHEDULE_REVIEW_QUEUE_ADMISSION_ENABLED: enabled ? "true" : "",
      SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED: batchEnabled === true ? "true" : batchEnabled || "" };
    const needs = {};
    const permits = job => Boolean(runInNewContext(job.if.trim().slice(3, -2)
      .replace(/\bneeds\.([\w-]+)/g, (_, name) => `needs[${JSON.stringify(name)}]`),
    { github, inputs, vars, needs, cancelled: () => cancel }, { timeout: 500 }));
    const preflights = permits(preflight);
    needs["watchdog-fallback-preflight"] = { result: preflights ? "success" : "skipped", outputs: { eligible: String(preflights && eligible) } };
    const claims = permits(admission);
    needs["schedule-admission"] = { result: claims ? result : "skipped", outputs: {
      admitted: String(claims && admitted), review_queue_batch: String(claims && admitted && batchReceipt),
    } };
    return [preflights, claims, permits(execution)];
  }

  const manual = { execution_request_id: "fc705838-7090-4fdc-be1a-bfb3391fda64" };
  const marked = { ...manual, schedule_recovery_intent: "98568f7a-d668-4002-a4d0-42dfb6b335a9" };
  assert.deepEqual(simulate("workflow_dispatch", { values: manual }), [false, false, true]);
  assert.deepEqual(simulate("workflow_dispatch", { values: { recovery_execution_request_id: manual.execution_request_id,
    recovery_evidence_sha256: "a".repeat(64) } }), [false, false, true]);
  assert.deepEqual(simulate("workflow_dispatch"), [false, false, false]);
  assert.deepEqual(simulate("workflow_dispatch", { values: marked }), [false, true, true]);
  assert.deepEqual(simulate("workflow_dispatch", { values: marked, enabled: false }), [false, false, false]);
  assert.deepEqual(simulate("workflow_dispatch", { values: { ...marked, execution_request_id: "" } }), [false, false, false]);
  const batch = { schedule_recovery_intent: marked.schedule_recovery_intent };
  assert.deepEqual(simulate("workflow_dispatch", { batchEnabled: true, values: batch }), [false, true, false]);
  assert.deepEqual(simulate("workflow_dispatch", { batchEnabled: true, batchReceipt: true, values: batch }), [false, true, true]);
  assert.deepEqual(simulate("workflow_dispatch", { batchEnabled: "admission-only", batchReceipt: true, values: batch }), [false, true, false]);
  assert.deepEqual(simulate("workflow_dispatch", { batchEnabled: true, batchReceipt: true }), [false, false, false]);
  assert.deepEqual(simulate("workflow_dispatch", { batchEnabled: true, batchReceipt: true, values: batch, enabled: false }), [false, false, false]);
  assert.deepEqual(simulate("workflow_dispatch", { batchEnabled: true, batchReceipt: true, values: batch, attempt: "2" }), [false, false, false]);
  assert.deepEqual(simulate("workflow_dispatch", { batchEnabled: true, batchReceipt: true,
    values: { ...batch, zero_business_closeout_execution_request_id: manual.execution_request_id } }), [false, false, false]);
  assert.deepEqual(simulate("workflow_dispatch", { values: { ...marked, recovery_execution_request_id: manual.execution_request_id } }), [false, false, false]);
  assert.deepEqual(simulate("schedule", { enabled: false }), [false, false, true]);
  assert.deepEqual(simulate("schedule"), [false, true, true]);
  assert.deepEqual(simulate("schedule", { admitted: false }), [false, true, false]);
  assert.deepEqual(simulate("schedule", { result: "failure" }), [false, true, false]);
  assert.deepEqual(simulate("schedule", { attempt: "2" }), [false, false, false]);
  assert.deepEqual(simulate("schedule", { ref: "refs/heads/preview" }), [false, false, false]);
  assert.deepEqual(simulate("workflow_run"), [true, true, true]);
  assert.deepEqual(simulate("workflow_run", { eligible: false }), [true, false, false]);
  assert.deepEqual(simulate("workflow_run", { from: "fork/supplementscout" }), [false, false, false]);
  assert.deepEqual(simulate("workflow_run", { enabled: false }), [false, false, true]);
});

test("admission client waits once for an acknowledged dispatch and does not repeat an uncertain reservation", async t => {
  const { main } = require("./automation-schedule-admission-client");
  const directory = createTestArtifactDirectory(t);
  const pending = [409, "RECOVERY_DISPATCH_RECEIPT_PENDING"];
  const scenarios = [
    { replies: [pending, [200, "EXECUTION_RESERVED"]], intent: "confirmed", waits: 1, output: "admitted=true\nreview_queue_batch=false\n" },
    { replies: [pending, [200, "EXECUTION_RESERVED", true]], intent: "batch", waits: 1, output: "admitted=true\nreview_queue_batch=true\n" },
    { replies: [[200, "EXECUTION_RESERVED", true, true]], intent: "admission-only", waits: 0, output: "admitted=true\nreview_queue_batch=false\n" },
    { replies: [[200, "EXECUTION_RESERVED", true]], intent: "exact", requestId: "exact-id", waits: 0, output: "admitted=true\nreview_queue_batch=false\n" },
    { replies: [pending, pending], intent: "pending", waits: 1 },
    { replies: [[503, "ADMISSION_UNAVAILABLE"]], intent: "uncertain", waits: 0 },
    { replies: [pending], intent: "", waits: 0 },
  ];
  for (const [index, { replies, intent, requestId, waits, output }] of scenarios.entries()) {
    const githubOutput = path.join(directory, `admission-${index}.txt`);
    const env = { ACTIONS_ID_TOKEN_REQUEST_URL: "https://fixture.actions.githubusercontent.com/token",
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "offline-request", GITHUB_OUTPUT: githubOutput, RECOVERY_INTENT: intent,
      RECOVERY_REVIEW_REQUEST_ID: requestId };
    let calls = 0;
    const delays = [];
    const run = () => main(env, async (url, options) => {
      if (url instanceof URL) {
        assert.equal(url.searchParams.get("audience"), AUDIENCE);
        assert.equal(options.headers.authorization, "Bearer offline-request");
        return Response.json({ value: "offline.signed.fixture" });
      }
      assert.equal(url, "https://supplementscout-schedule-liveness.vercel.app/api/recovery-admission");
      assert.equal(options.headers.authorization, "Bearer offline.signed.fixture");
      assert.equal(options.headers["x-schedule-recovery-intent"], intent || undefined);
      assert.equal(options.headers["x-schedule-review-request"], requestId);
      const [status, decision, batch, admissionOnly] = replies[calls++];
      return Response.json({ status: decision, review_queue_batch: batch, review_queue_admission_only: admissionOnly }, { status });
    }, async duration => { delays.push(duration); });
    if (output) {
      await run();
      assert.equal(fs.readFileSync(githubOutput, "utf8"), output);
    } else {
      await assert.rejects(run, /Admission service did not confirm a decision/);
      assert.equal(fs.existsSync(githubOutput), false);
    }
    assert.equal(calls, replies.length);
    assert.deepEqual(delays, waits ? [2500] : []);
  }
});

test("scheduled and recovery deliveries compete for one durable execution admission", { timeout: 3000 }, async t => {
  const [watchdog, worker] = recoveryChecks(config);
  const env = { BLOB_STORE_ID: "store_offline", VERCEL_OIDC_TOKEN: "offline_fixture", VERCEL_BLOB_RETRIES: "0" };
  const now = Date.parse("2026-12-03T00:10:00Z");
  class BlobPreconditionFailedError extends Error {}
  function fixture(workflow = worker.workflow) {
    let body = JSON.stringify({ version: 1, workflow, records: [] });
    let revision = 1, etag = '"rev-1"', barrier, uncertain = false;
    const sdk = {
      BlobPreconditionFailedError,
      async get(pathname, options) {
        assert.equal(pathname, `phase-b/admission/${workflow}.json`);
        assert.equal(options.useCache, false);
        assert.equal(options.access, "private");
        const snapshot = body === null ? null : { statusCode: 200, blob: { etag, size: Buffer.byteLength(body) }, stream: new Response(body).body };
        const gate = barrier;
        if (gate && --gate.remaining === 0) { barrier = undefined; gate.release(); }
        if (gate) await gate.promise;
        return snapshot;
      },
      async put(pathname, value, options) {
        assert.equal(pathname, `phase-b/admission/${workflow}.json`);
        assert.equal(options.allowOverwrite, true);
        assert.equal(options.addRandomSuffix, false);
        assert.equal(options.oidcToken, env.VERCEL_OIDC_TOKEN);
        if (options.ifMatch !== etag) throw new BlobPreconditionFailedError();
        body = value;
        etag = `"rev-${++revision}"`;
        if (uncertain) throw new Error("connection closed after write");
        return { etag };
      },
    };
    return {
      reserve: (command, time = now, readRecoveryCompletion) => reserveScheduleAdmission(workflow, command, {
        store: createAdmissionStore(workflow, env, sdk), clock: () => time, readRecoveryCompletion,
      }),
      confirm: (dispatchId, outcome, time = now) => recordDispatchOutcome(workflow, dispatchId, outcome, {
        store: createAdmissionStore(workflow, env, sdk), clock: () => time, deadline: time + 3500,
      }),
      synchronizeReads(count = 2) {
        let release;
        const promise = new Promise(resolve => { release = resolve; });
        barrier = { promise, release, remaining: count };
      },
      uncertainWrite() { uncertain = true; },
      removeLedger() { body = null; },
      records: () => JSON.parse(body).records,
    };
  }
  const scheduledRun = { kind: "schedule", runId: "501", createdAt: now };
  const requestId = "fc705838-7090-4fdc-be1a-bfb3391fda64";
  const dispatch = { kind: "dispatch", occurrence: Date.parse("2026-12-02T23:08:00Z"), requestId };
  for (const scheduledFirst of [true, false]) {
    const f = fixture();
    f.synchronizeReads();
    const attempts = await Promise.all([f.reserve(dispatch), f.reserve(dispatch)]);
    assert.deepEqual(attempts.map(result => result.status).sort(), ["ADMISSION_LOST_RACE", "DISPATCH_RESERVED"]);
    const intent = attempts.find(result => result.record).record;
    const recovery = { kind: "workflow_dispatch", runId: "502", createdAt: now, dispatchId: intent.dispatchId, requestId };
    assert.equal((await f.reserve({ ...recovery, dispatchId: "00000000-0000-0000-0000-000000000000" })).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
    assert.equal((await f.reserve({ ...recovery, requestId: "00000000-0000-0000-0000-000000000000" })).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
    assert.equal((await f.reserve(recovery)).status, "RECOVERY_DISPATCH_RECEIPT_PENDING");
    assert.equal(f.records().length, 1);
    assert.equal(await f.confirm(intent.dispatchId, { status: "ACCEPTED", runId: "502" }), true);
    assert.equal((await f.reserve({ ...recovery, runId: "503" })).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");

    f.synchronizeReads();
    const contenders = scheduledFirst ? [scheduledRun, recovery] : [recovery, scheduledRun];
    const outcomes = await Promise.all(contenders.map(input => f.reserve(input)));
    assert.deepEqual(outcomes.map(result => result.status).sort(), ["ADMISSION_LOST_RACE", "EXECUTION_RESERVED"]);
    assert.equal(f.records().filter(record => record.kind !== "dispatch").length, 1);
    assert.equal((await f.reserve(scheduledRun, now + 60000)).status, "SLOT_ALREADY_ADMITTED");
    assert.equal((await f.reserve(recovery, now + 60000)).status, "SLOT_ALREADY_ADMITTED");
  }

  const workerFallback = fixture();
  const batchIntent = { kind: "dispatch", occurrence: dispatch.occurrence, batchRecovery: true };
  workerFallback.synchronizeReads();
  const senderRace = await Promise.all([workerFallback.reserve(batchIntent), workerFallback.reserve(batchIntent)]);
  assert.deepEqual(senderRace.map(row => row.status).sort(), ["ADMISSION_LOST_RACE", "DISPATCH_RESERVED"]);
  const workerIntent = senderRace.find(row => row.status === "DISPATCH_RESERVED");
  assert.equal(workerIntent.status, "DISPATCH_RESERVED");
  const fallback = { kind: "workflow_run", runId: "503", createdAt: now };
  const workerRecovery = { kind: "workflow_dispatch", runId: "502", createdAt: now,
    dispatchId: workerIntent.record.dispatchId, batchRecovery: true };
  assert.equal((await workerFallback.reserve(workerRecovery)).status, "RECOVERY_DISPATCH_RECEIPT_PENDING");
  assert.equal((await workerFallback.reserve({ ...workerRecovery, batchRecovery: undefined, requestId })).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
  assert.equal(await workerFallback.confirm(workerIntent.record.dispatchId, { status: "ACCEPTED", runId: "502" }), true);
  assert.equal((await workerFallback.reserve({ ...workerRecovery, runId: "599" })).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
  workerFallback.synchronizeReads(3);
  const requested = await Promise.all([scheduledRun, fallback, workerRecovery].map(command => workerFallback.reserve(command)));
  assert.deepEqual(requested.map(result => result.status).sort(), ["ADMISSION_LOST_RACE", "ADMISSION_LOST_RACE", "EXECUTION_RESERVED"]);
  assert.equal(workerFallback.records().filter(record => record.kind !== "dispatch").length, 1);

  const rehearsal = fixture();
  const rehearsalIntent = await rehearsal.reserve({ ...batchIntent, admissionOnly: true });
  assert.equal(rehearsalIntent.record.admissionOnly, true);
  assert.equal(await rehearsal.confirm(rehearsalIntent.record.dispatchId, { status: "ACCEPTED", runId: "502" }), true);
  const rehearsalRun = { ...workerRecovery, dispatchId: rehearsalIntent.record.dispatchId };
  assert.equal((await rehearsal.reserve({ ...rehearsalRun, admissionOnly: true })).status, "INVALID_ADMISSION_REQUEST");
  const admittedRehearsal = await rehearsal.reserve(rehearsalRun);
  assert.equal(admittedRehearsal.status, "EXECUTION_RESERVED");
  assert.equal(admittedRehearsal.record.admissionOnly, true);
  assert.equal((await rehearsal.reserve(scheduledRun)).status, "SLOT_ALREADY_ADMITTED");

  for (const status of ["ACCEPTED", "UNCONFIRMED"]) {
    const unbound = fixture();
    const { record } = await unbound.reserve(dispatch);
    assert.equal(await unbound.confirm(record.dispatchId, { status, runId: null }), true);
    assert.equal((await unbound.reserve({ ...workerRecovery, batchRecovery: undefined, requestId, dispatchId: record.dispatchId })).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
    assert.equal((await unbound.reserve({ ...workerRecovery, dispatchId: record.dispatchId })).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
    assert.equal(unbound.records().length, 1);
  }

  const watch = fixture(watchdog.workflow);
  const watchdogIntent = await watch.reserve({ kind: "dispatch", occurrence: Date.parse("2026-12-02T18:11:00Z") });
  assert.equal(watchdogIntent.status, "DISPATCH_RESERVED");
  watch.synchronizeReads();
  const attempts = await Promise.all([watch.reserve(scheduledRun),
    watch.reserve({ kind: "workflow_dispatch", runId: "504", createdAt: now, dispatchId: watchdogIntent.record.dispatchId })]);
  assert.deepEqual(attempts.map(result => result.status).sort(), ["ADMISSION_LOST_RACE", "EXECUTION_RESERVED"]);

  const unknown = fixture();
  unknown.uncertainWrite();
  assert.equal((await unknown.reserve(scheduledRun)).status, "ADMISSION_STORAGE_UNAVAILABLE");
  assert.equal(unknown.records().length, 1);
  assert.equal((await unknown.reserve(scheduledRun)).status, "SLOT_ALREADY_ADMITTED");

  const rollover = fixture();
  const beforeNext = Date.parse("2026-12-03T00:37:59Z");
  assert.equal((await rollover.reserve({ ...scheduledRun, createdAt: beforeNext }, beforeNext)).status, "EXECUTION_RESERVED");
  assert.equal((await rollover.reserve({ ...scheduledRun, runId: "503", createdAt: beforeNext }, beforeNext + 2000)).status, "EXECUTION_COOLDOWN");
  assert.equal((await rollover.reserve({ ...scheduledRun, createdAt: beforeNext }, beforeNext + 16 * 60000)).status, "RUN_ALREADY_ADMITTED");
  assert.equal((await rollover.reserve({ ...scheduledRun, runId: "504", createdAt: beforeNext }, beforeNext + 16 * 60000)).status, "NATIVE_RUN_OUTSIDE_SLOT");

  const recoveringQueue = fixture();
  const queueStart = Date.parse("2026-12-03T00:37:59Z");
  const queueFinish = Date.parse("2026-12-03T00:49:00Z");
  const queueAdmission = Date.parse("2026-12-03T00:54:00Z");
  const { record: queueDispatch } = await recoveringQueue.reserve(batchIntent, queueStart);
  assert.equal(await recoveringQueue.confirm(queueDispatch.dispatchId, { status: "ACCEPTED", runId: "502" }, queueStart), true);
  assert.equal((await recoveringQueue.reserve({ ...workerRecovery, dispatchId: queueDispatch.dispatchId, createdAt: queueStart }, queueStart)).status,
    "EXECUTION_RESERVED");
  const verifyQueueCompletion = async runId => { assert.equal(runId, "502"); return queueFinish; };
  assert.equal((await recoveringQueue.reserve({ ...scheduledRun, createdAt: queueStart + 1000 }, queueAdmission, verifyQueueCompletion)).status,
    "NATIVE_RUN_OVERLAPPED_RECOVERY");
  assert.equal(recoveringQueue.records().filter(record => record.kind !== "dispatch").length, 1);

  const recoveringWatchdog = fixture(watchdog.workflow);
  const recoveryStarted = Date.parse("2026-12-03T00:10:00Z");
  const newSlot = Date.parse("2026-12-03T00:11:00Z");
  const recoveryFinished = Date.parse("2026-12-03T00:30:00Z");
  const admissionTime = Date.parse("2026-12-03T00:36:00Z");
  const adjacentIntent = await recoveringWatchdog.reserve({ kind: "dispatch", occurrence: Date.parse("2026-12-02T18:11:00Z") }, recoveryStarted);
  assert.equal(adjacentIntent.status, "DISPATCH_RESERVED");
  assert.equal((await recoveringWatchdog.reserve({ kind: "workflow_dispatch", runId: "605", createdAt: recoveryStarted,
    dispatchId: adjacentIntent.record.dispatchId }, recoveryStarted)).status, "EXECUTION_RESERVED");
  const queuedDuringRecovery = { kind: "schedule", runId: "606", createdAt: newSlot };
  const readCompletion = async runId => { assert.equal(runId, "605"); return recoveryFinished; };
  assert.equal((await recoveringWatchdog.reserve(queuedDuringRecovery, admissionTime, readCompletion)).status, "NATIVE_RUN_OVERLAPPED_RECOVERY");
  const nativeAfterRecovery = { kind: "schedule", runId: "607", createdAt: recoveryFinished + 1000 };
  assert.equal((await recoveringWatchdog.reserve(nativeAfterRecovery, admissionTime, async () => null)).status, "RECOVERY_STILL_RUNNING");
  assert.equal((await recoveringWatchdog.reserve(nativeAfterRecovery, admissionTime)).status, "RECOVERY_COMPLETION_UNVERIFIED");
  let elapsed = 0;
  const monotonic = t.mock.method(performance, "now", () => elapsed);
  try {
    const timedOut = await recoveringWatchdog.reserve(nativeAfterRecovery, admissionTime, async runId => {
      elapsed += 3501;
      return readCompletion(runId);
    });
    assert.equal(timedOut.status, "ADMISSION_STORAGE_UNAVAILABLE");
    assert.deepEqual(recoveringWatchdog.records().filter(record => record.kind !== "dispatch").map(record => record.runId), ["605"]);
  } finally {
    monotonic.mock.restore();
  }
  assert.equal((await recoveringWatchdog.reserve(nativeAfterRecovery, admissionTime, readCompletion)).status, "EXECUTION_RESERVED");
  assert.deepEqual(recoveringWatchdog.records().filter(record => record.kind !== "dispatch").map(record => record.runId), ["605", "607"]);

  const absent = fixture();
  absent.removeLedger();
  assert.equal((await absent.reserve(scheduledRun)).status, "RECOVERY_LEDGER_NOT_INITIALIZED");
});

test("Watchdog recovery sends one production-ref dispatch after a durable reservation", async () => {
  const [watchdog, reviewQueue] = recoveryChecks(config);
  function fixture({ errorAfterDispatch = false, ambiguousBlob = false, waiting = false, extraPermission = false,
    raceOutcome = false, failOutcome = false, runDuringTokenMint = null, failFinalRead = false, finalReadMs = 0,
    workflowDuringTokenMint = {}, changeDefinitionDuringTokenMint = false, queue = false, legacyDispatch = false, admissionOnly = false } = {}) {
    const { workflow } = queue ? reviewQueue : watchdog;
    const workflowPath = `.github/workflows/${workflow}`;
    const workflowUrl = `/repos/${REPOSITORY}/actions/workflows/${workflow}`;
    const bytes = Buffer.from(fs.readFileSync(path.join(__dirname, "..", workflowPath), "utf8").replace(/\r\n/g, "\n"));
    const sha = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
    const env = { ...ENV, VERCEL_ENV: "production", VERCEL_OIDC_TOKEN: "offline-runtime-token", SCHEDULE_ADMISSION_ENABLED: "true",
      SCHEDULE_WATCHDOG_RECOVERY_ENABLED: "true", SCHEDULE_WATCHDOG_WORKFLOW_BLOB_SHA: sha,
      SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED: "true", SCHEDULE_REVIEW_QUEUE_WORKFLOW_BLOB_SHA: sha };
    let now = +NOW;
    let alternate, jobs, mintedWriteToken = false;
    let state = { version: 1, workflow, records: [] }, version = 1;
    const requests = [], dispatches = [];
    let outcomeWrites = 0;
    const clock = () => now;
    const store = {
      async read() { return { state: structuredClone(state), etag: String(version) }; },
      async write(next, expected) {
        const intent = next.records.find(item => item.kind === "dispatch" && item.outcome);
        if (intent) {
          outcomeWrites++;
          if (raceOutcome && outcomeWrites === 1) {
            const admission = await reserveScheduleAdmission(workflow, {
              kind: "workflow_dispatch", runId: "72001", createdAt: now, dispatchId: intent.dispatchId,
            }, { store, clock });
            assert.equal(admission.status, "EXECUTION_RESERVED");
          }
          if (failOutcome) throw new Error("outcome write unavailable");
        }
        if (expected !== String(version)) throw Object.assign(new Error(), { code: "STATE_CONFLICT" });
        state = next; version++;
        if (ambiguousBlob) throw new Error("lost Blob response");
        return String(version);
      }
    };
    async function fetchImpl(address, options) {
      const url = new URL(address);
      assert.equal(url.origin, "https://api.github.com");
      assert.equal(options.redirect, "error");
      const authorization = options.headers.authorization;
      requests.push({ path: url.pathname, authorization });
      if (url.pathname === "/app/installations/1/access_tokens") {
        assert.equal(authorization, `Bearer ${jwtProvider()}`);
        const { repositories, permissions } = JSON.parse(options.body);
        assert.deepEqual(repositories, ["supplementscout"]);
        if (permissions.actions === "write") {
          assert.deepEqual(permissions, { actions: "write" });
          mintedWriteToken = true;
          if (runDuringTokenMint) alternate = { ...scheduled(72003, 0), workflow_id: 501, run_attempt: 1,
            head_repository: { full_name: REPOSITORY }, status: runDuringTokenMint,
            conclusion: runDuringTokenMint === "completed" ? "success" : null };
        } else assert.deepEqual(permissions, { actions: "read", contents: "read" });
        return Response.json({ permissions: { ...permissions, metadata: "read",
          ...(extraPermission && permissions.actions === "write" ? { contents: "write" } : {}) },
          token: `${permissions.actions}-token-fixture`, expires_at: new Date(now + 3600000).toISOString(), repositories: [{ full_name: REPOSITORY }] });
      }
      if (url.pathname === `${workflowUrl}/dispatches`) {
        assert.equal(authorization, "Bearer write-token-fixture");
        assert.equal(options.method, "POST");
        const body = JSON.parse(options.body);
        const record = state.records.find(item => item.dispatchId === body.inputs.schedule_recovery_intent);
        assert.equal(record?.kind, "dispatch");
        assert.equal(record.batchRecovery, queue ? true : undefined);
        assert.equal(record.admissionOnly, admissionOnly ? true : undefined);
        assert.deepEqual(body, { ref: "main", inputs: { schedule_recovery_intent: record.dispatchId } });
        dispatches.push(body);
        if (errorAfterDispatch) throw new Error("lost GitHub response");
        if (legacyDispatch) return new Response(null, { status: 204 });
        return Response.json({ workflow_run_id: 72001, html_url: "https://github.com/ignored" });
      }
      assert.equal(authorization, "Bearer read-token-fixture");
      assert.equal(options.method, "GET");
      if (url.pathname === workflowUrl) return Response.json({ id: 501, path: workflowPath, state: "active",
        ...(mintedWriteToken ? workflowDuringTokenMint : {}) });
      if (url.pathname === `/repos/${REPOSITORY}/contents/${workflowPath}`) {
        assert.equal(url.searchParams.get("ref"), "main");
        const content = mintedWriteToken && changeDefinitionDuringTokenMint ? Buffer.concat([bytes, Buffer.from("\n")]) : bytes;
        return Response.json({ type: "file", path: workflowPath, sha, size: content.length, encoding: "base64", content: content.toString("base64") });
      }
      if (url.pathname === `/repos/${REPOSITORY}/actions/runs/72001/attempts/1/jobs`) {
        assert.equal(url.search, "?per_page=100&page=1");
        return Response.json({ total_count: jobs.length, jobs });
      }
      assert.equal(url.pathname, `${workflowUrl}/runs`);
      if (mintedWriteToken && failFinalRead) return Response.json({}, { status: 503 });
      if (mintedWriteToken && url.searchParams.has("created")) now += finalReadMs;
      let runs = waiting && url.searchParams.get("status") === "waiting" ? [{ ...scheduled(801),
        workflow_id: 501, status: "waiting", head_repository: { full_name: REPOSITORY } }] : [];
      if (alternate && (url.searchParams.has("created") || url.searchParams.get("status") === alternate.status)) runs = [alternate];
      return Response.json({ total_count: runs.length, workflow_runs: runs });
    }
    return { requests, dispatches, examine: () => state.records, outcomeWrites: () => outcomeWrites,
      advance: minutes => { now += minutes * 60000; },
      alternate: (overrides = {}) => {
        alternate = { ...scheduled(72001, 0), workflow_id: 501, event: "workflow_dispatch", run_attempt: 1,
          head_repository: { full_name: REPOSITORY }, ...overrides };
      },
      jobs: values => { jobs = values; },
      receive: (runId, dispatchId) => reserveScheduleAdmission(workflow,
        { kind: "workflow_dispatch", runId, createdAt: +NOW, dispatchId, ...(queue ? { batchRecovery: true } : {}) }, { store, clock }),
      recover: optionalEnv => (queue ? recoverReviewQueue : recoverWatchdog)({ env: { ...env, ...optionalEnv }, clock, deadline: now + 18000,
        fetchImpl, jwtProvider, openStore: name => { assert.equal(name, workflow); return store; } }) };
  }

  const concurrent = fixture();
  const pair = await Promise.all([concurrent.recover(), concurrent.recover()]);
  assert.equal(pair.filter(row => row.status === "WATCHDOG_DISPATCH_ACCEPTED").length, 1);
  assert.equal(pair.filter(row => row.status === "WATCHDOG_RECOVERY_PENDING").length, 1);
  assert.deepEqual(pair.find(row => row.status === "WATCHDOG_DISPATCH_ACCEPTED"), {
    status: "WATCHDOG_DISPATCH_ACCEPTED", scheduled_at: "2026-12-02T12:11:00.000Z", run_id: "72001", outcome_recorded: true,
  });
  assert.equal(concurrent.dispatches.length, 1);
  assert.equal(concurrent.examine().length, 1);
  assert.deepEqual(concurrent.examine()[0].outcome, { status: "ACCEPTED", runId: "72001", at: +NOW });
  const intentId = concurrent.examine()[0].dispatchId;
  const successJob = { name: "watchdog", run_id: 72001, head_sha: SHA, status: "completed", conclusion: "success",
    steps: [{ name: "Check retailer automation reliability read-only", conclusion: "success" }] };
  concurrent.alternate({ status: "in_progress", conclusion: null });
  assert.equal((await concurrent.recover()).status, "WATCHDOG_RECOVERY_PENDING");
  concurrent.alternate();
  concurrent.jobs([successJob]);
  assert.equal((await concurrent.recover()).status, "HOLD_RECENT_ALTERNATE_RUN"); // Completed workflow without an execution receipt.
  assert.equal((await concurrent.receive("72002", intentId)).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
  assert.equal((await concurrent.receive("72001", intentId)).status, "EXECUTION_RESERVED");
  concurrent.alternate({ status: "queued", conclusion: null });
  concurrent.advance(30);
  assert.equal((await concurrent.recover()).status, "HOLD_EXISTING_ACTIVE_RUN"); // Bounded acceptance grace expired.
  concurrent.alternate({ conclusion: "failure" });
  assert.equal((await concurrent.recover()).status, "HOLD_RECENT_ALTERNATE_RUN");
  concurrent.alternate({ run_attempt: 2 });
  assert.equal((await concurrent.recover()).status, "HOLD_RECENT_ALTERNATE_RUN");
  concurrent.alternate();
  for (const badJobs of [
    [{ ...successJob, name: "schedule-admission / admit" }],
    [{ ...successJob, run_id: 72002 }],
    [{ ...successJob, head_sha: "b".repeat(40) }],
    [{ ...successJob, steps: [{ ...successJob.steps[0], conclusion: "skipped" }] }],
    [successJob, successJob],
  ]) {
    concurrent.jobs(badJobs);
    assert.equal((await concurrent.recover()).status, "HOLD_RECENT_ALTERNATE_RUN");
  }
  concurrent.jobs([successJob]);
  assert.deepEqual(await concurrent.recover(), {
    status: "WATCHDOG_RECOVERY_VERIFIED", scheduled_at: "2026-12-02T12:11:00.000Z", run_id: "72001",
  });
  concurrent.advance(4 * 60);
  assert.equal((await concurrent.recover()).status, "HOLD_RECENT_ALTERNATE_RUN"); // A later gap has its own occurrence.
  assert.equal(concurrent.dispatches.length, 1);

  const admittedWhileSaving = fixture({ raceOutcome: true });
  const recovered = await admittedWhileSaving.recover();
  assert.equal(recovered.status, "WATCHDOG_DISPATCH_ACCEPTED");
  assert.equal(recovered.outcome_recorded, true);
  assert.equal(admittedWhileSaving.outcomeWrites(), 2);
  assert.equal(admittedWhileSaving.dispatches.length, 1);
  assert.equal(admittedWhileSaving.requests.length, 19);
  const [acceptedIntent, execution] = admittedWhileSaving.examine();
  assert.equal(acceptedIntent.outcome.runId, execution.runId);
  assert.equal(acceptedIntent.dispatchId, execution.dispatchId);

  const unavailableOutcome = fixture({ failOutcome: true });
  assert.equal((await unavailableOutcome.recover()).outcome_recorded, false);
  unavailableOutcome.advance(0.5);
  await unavailableOutcome.recover();
  assert.equal(unavailableOutcome.outcomeWrites(), 1);
  assert.equal(unavailableOutcome.dispatches.length, 1);

  const unknown = fixture({ errorAfterDispatch: true });
  assert.equal((await unknown.recover()).status, "WATCHDOG_DISPATCH_UNCONFIRMED");
  assert.equal((await unknown.recover()).status, "RECOVERY_ALREADY_COVERED");
  assert.equal(unknown.dispatches.length, 1);
  assert.deepEqual(unknown.examine()[0].outcome, { status: "UNCONFIRMED", runId: null, at: +NOW });

  const blob = fixture({ ambiguousBlob: true });
  assert.equal((await blob.recover()).status, "ADMISSION_STORAGE_UNAVAILABLE");
  assert.equal((await blob.recover()).status, "WATCHDOG_RECOVERY_PENDING");
  blob.advance(0.5);
  assert.equal((await blob.recover()).status, "RECOVERY_ALREADY_COVERED");
  assert.deepEqual(blob.dispatches, []);

  const parked = fixture();
  assert.equal((await parked.recover({ SCHEDULE_ADMISSION_ENABLED: "false" })).status, "WATCHDOG_RECOVERY_DISABLED");
  assert.deepEqual(parked.requests, []);
  for (const [f, expected, overrides] of [
    [fixture({ waiting: true }), "HOLD_EXISTING_ACTIVE_RUN"],
    [fixture({ runDuringTokenMint: "queued" }), "HOLD_EXISTING_ACTIVE_RUN"],
    [fixture({ runDuringTokenMint: "in_progress" }), "HOLD_EXISTING_ACTIVE_RUN"],
    [fixture({ runDuringTokenMint: "completed" }), "HOLD_NATIVE_DELIVERY_PRESENT"],
    [fixture({ workflowDuringTokenMint: { state: "disabled_manually" } }), "HOLD_WORKFLOW_INACTIVE_OR_UNKNOWN"],
    [fixture({ workflowDuringTokenMint: { id: 502 } }), "WATCHDOG_RECOVERY_WORKFLOW_DRIFT"],
    [fixture({ changeDefinitionDuringTokenMint: true }), "WATCHDOG_RECOVERY_WORKFLOW_DRIFT"],
    [fixture({ failFinalRead: true }), "WATCHDOG_RECOVERY_METADATA_UNAVAILABLE"],
    [fixture({ finalReadMs: 8000 }), "WATCHDOG_RECOVERY_DEADLINE"],
    [fixture({ extraPermission: true }), "WATCHDOG_RECOVERY_CAPABILITY_UNAVAILABLE"],
    [fixture(), "WATCHDOG_RECOVERY_WORKFLOW_DRIFT", { SCHEDULE_WATCHDOG_WORKFLOW_BLOB_SHA: SHA }],
  ]) {
    assert.equal((await f.recover(overrides)).status, expected);
    assert.deepEqual(f.dispatches, []);
    assert.deepEqual(f.examine(), []);
  }

  const queue = fixture({ queue: true });
  assert.equal((await queue.recover({ SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED: "false" })).status, "REVIEW_QUEUE_RECOVERY_DISABLED");
  assert.deepEqual(queue.requests, []);
  const queueOutcomes = await Promise.all([queue.recover(), queue.recover()]);
  assert.equal(queueOutcomes.filter(outcome => outcome.status === "REVIEW_QUEUE_DISPATCH_ACCEPTED").length, 1);
  assert.equal(queueOutcomes.filter(outcome => outcome.status === "REVIEW_QUEUE_RECOVERY_PENDING").length, 1);
  assert.equal(queue.dispatches.length, 1);
  const queueIntent = queue.examine()[0];
  assert.equal(queueIntent.batchRecovery, true);
  assert.equal(queueIntent.requestId, undefined);
  assert.equal((await queue.receive("72002", queueIntent.dispatchId)).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");
  assert.equal((await queue.receive("72001", queueIntent.dispatchId)).status, "EXECUTION_RESERVED");
  queue.alternate();
  queue.jobs([{ ...successJob, name: "execute-next-approved-review",
    steps: [{ name: "Execute oldest approved queue request", conclusion: "success" }] }]);
  assert.equal((await queue.recover()).status, "REVIEW_QUEUE_RECOVERY_VERIFIED");

  const ambiguousQueue = fixture({ queue: true, legacyDispatch: true });
  assert.equal((await ambiguousQueue.recover()).status, "REVIEW_QUEUE_DISPATCH_UNCONFIRMED");
  assert.equal((await ambiguousQueue.recover()).status, "RECOVERY_ALREADY_COVERED");
  assert.equal(ambiguousQueue.dispatches.length, 1);
  const [unconfirmedIntent] = ambiguousQueue.examine();
  assert.equal((await ambiguousQueue.receive("72001", unconfirmedIntent.dispatchId)).status, "RECOVERY_DISPATCH_INTENT_REQUIRED");

  const rehearsal = fixture({ queue: true, admissionOnly: true });
  assert.equal((await rehearsal.recover({ SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED: "admission-only" })).status,
    "REVIEW_QUEUE_ADMISSION_ONLY_DISPATCH_ACCEPTED");
  assert.equal((await rehearsal.recover()).status, "REVIEW_QUEUE_ADMISSION_ONLY_RESERVED");
  assert.equal(rehearsal.dispatches.length, 1);
});

test("admission endpoint validates the signed GitHub run and isolated runtime before reserving", async () => {
  const { SignJWT, generateKeyPair } = require("../ops/schedule-liveness/node_modules/jose");
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const [check] = recoveryChecks(config);
  const workflowPath = `.github/workflows/${check.workflow}`;
  const claim = {
    repository: REPOSITORY, repository_id: "1281207295", repository_owner_id: "297128645",
    ref: "refs/heads/main", ref_type: "branch", runner_environment: "github-hosted",
    run_attempt: "1", run_id: "1234", sha: SHA, event_name: "schedule",
    workflow_ref: `${REPOSITORY}/${workflowPath}@refs/heads/main`,
    job_workflow_ref: `${REPOSITORY}/.github/workflows/schedule-recovery-admission.yml@${SHA}`,
  };
  const signed = (claims = claim, audience = AUDIENCE) => new SignJWT(claims).setProtectedHeader({ alg: "RS256" })
    .setSubject(`repo:${REPOSITORY}:ref:refs/heads/main`).setIssuer("https://token.actions.githubusercontent.com")
    .setAudience(audience).setIssuedAt(+NOW / 1000).setExpirationTime(+NOW / 1000 + 60).sign(privateKey);
  const env = { VERCEL_ENV: "production", SCHEDULE_ADMISSION_ENABLED: "true" };
  const calls = [];
  let run = { id: 1234, created_at: NOW.toISOString(), head_sha: SHA, event: "schedule", run_attempt: 1,
    head_repository: { id: 1281207295 }, head_branch: "main", path: workflowPath, status: "in_progress" };
  const dependencies = { env, clock: () => +NOW, verify: (token, now) => verifyGitHubSignature(token, now, publicKey),
    async read(_env, workflow, runId) { calls.push(["read", workflow, runId]); return run; },
    store(_workflow, storageEnv) { assert.equal(storageEnv.VERCEL_OIDC_TOKEN, "mock.runtime.oidc"); return {}; },
    async admit(workflow, command) { calls.push(["admit", workflow, command]); return { status: "EXECUTION_RESERVED" }; }, log() {} };
  async function call(handler, token, runtime = "mock.runtime.oidc", headers = {}) {
    const response = { setHeader() {}, end(payload) { this.body = JSON.parse(payload); } };
    await handler({ method: "POST", url: "/api/recovery-admission", headers: {
      authorization: `Bearer ${token}`, "x-vercel-oidc-token": runtime, ...headers,
    } }, response);
    return response;
  }
  const handler = createAdmissionHandler(dependencies);
  const token = await signed();
  assert.equal((await call(createAdmissionHandler({ ...dependencies, env: { ...env, SCHEDULE_ADMISSION_ENABLED: "false" } }), token)).statusCode, 404);
  assert.equal((await call(handler, await signed(claim, "wrong-audience"))).statusCode, 401);
  assert.equal((await call(handler, await signed({ ...claim, repository_id: "4" }))).statusCode, 403);
  assert.equal((await call(handler, await signed({ ...claim, run_attempt: "2" }))).statusCode, 403);
  assert.equal((await call(handler, await signed({ ...claim, job_workflow_ref: "another-workflow" }))).statusCode, 403);
  assert.equal((await call(handler, token, "")).statusCode, 503);
  assert.deepEqual(calls, []);

  const response = await call(handler, token);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { status: "EXECUTION_RESERVED" });
  assert.deepEqual(calls, [["read", check.workflow, "1234"], ["admit", check.workflow, {
    kind: "schedule", runId: "1234", createdAt: +NOW, dispatchId: undefined, requestId: undefined,
  }]]);
  run = { ...run, id: 1235 };
  assert.equal((await call(handler, token)).body.status, "RUN_METADATA_MISMATCH");
  assert.equal(calls.filter(([action]) => action === "admit").length, 1);

  const workerWorkflow = recoveryChecks(config)[1].workflow;
  const workerPath = `.github/workflows/${workerWorkflow}`;
  const dispatchHeaders = { "x-schedule-recovery-intent": "98568f7a-d668-4002-a4d0-42dfb6b335a9" };
  const workerToken = await signed({ ...claim, workflow_ref: `${REPOSITORY}/${workerPath}@refs/heads/main`, event_name: "workflow_dispatch" });
  const disabled = await call(handler, workerToken, undefined, dispatchHeaders);
  assert.equal(disabled.statusCode, 403);
  assert.equal(disabled.body.status, "REVIEW_QUEUE_RECOVERY_DISABLED");
  run = { ...run, id: 1234, event: "workflow_dispatch", path: workerPath };
  const workerHandler = createAdmissionHandler({
    ...dependencies,
    env: { ...env, SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED: "true" },
    async admit(workflow, command) {
      assert.equal(workflow, workerWorkflow);
      assert.equal(command.batchRecovery, command.requestId === undefined ? true : undefined);
      return { status: "EXECUTION_RESERVED", record: { batchRecovery: command.batchRecovery } };
    },
  });
  assert.deepEqual((await call(workerHandler, workerToken, undefined, dispatchHeaders)).body,
    { status: "EXECUTION_RESERVED", review_queue_batch: true });
  assert.deepEqual((await call(workerHandler, workerToken, undefined, {
    ...dispatchHeaders, "x-schedule-review-request": "fc705838-7090-4fdc-be1a-bfb3391fda64",
  })).body, { status: "EXECUTION_RESERVED" });
  for (const [mode, receiptIsRehearsal] of [["true", true], ["admission-only", false]]) {
    const rehearsalHandler = createAdmissionHandler({
      ...dependencies,
      env: { ...env, SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED: mode },
      async admit() {
        return { status: "EXECUTION_RESERVED", record: { batchRecovery: true, ...(receiptIsRehearsal ? { admissionOnly: true } : {}) } };
      },
    });
    assert.deepEqual((await call(rehearsalHandler, workerToken, undefined, dispatchHeaders)).body,
      { status: "EXECUTION_RESERVED", review_queue_admission_only: true });
  }

  run = { ...run, id: 1234, event: "schedule", path: workflowPath };
  const prior = { ...run, id: 1260, event: "workflow_dispatch", status: "completed", updated_at: NOW.toISOString() };
  for (const [previousRun, expected] of [
    [prior, +NOW],
    [{ ...prior, status: "in_progress" }, null],
    [{ ...prior, event: "schedule" }, "RECOVERY_RUN_METADATA_MISMATCH"],
    [{ ...prior, id: 1261 }, "RECOVERY_RUN_METADATA_MISMATCH"],
    [{ ...prior, status: "unknown" }, "RECOVERY_RUN_STATUS_UNKNOWN"],
  ]) {
    const lookedUp = [];
    const overlapHandler = createAdmissionHandler({ ...dependencies,
      async read(_env, workflow, runId) {
        assert.equal(workflow, check.workflow);
        lookedUp.push(runId);
        return runId === "1234" ? run : previousRun;
      },
      async admit(_workflow, _command, { readRecoveryCompletion }) {
        if (typeof expected === "string") await assert.rejects(readRecoveryCompletion("1260"), { message: expected });
        else assert.equal(await readRecoveryCompletion("1260"), expected);
        return { status: "RECOVERY_COMPLETION_CHECKED" };
      },
    });
    assert.equal((await call(overlapHandler, token)).body.status, "RECOVERY_COMPLETION_CHECKED");
    assert.deepEqual(lookedUp, ["1234", "1260"]);
  }
});

test("observer follows the configured activation gate for a scheduled shared job", async () => {
  const profile = config.retailers.find(item => item.activation_gate === "PPLABS_REFRESH_ENABLED");
  const run = scheduled(999, 5);
  const f = fixture({ setup({ histories, jobs }) {
    histories.get(profile.workflow).unshift(run);
    const siblings = ps.filter(item => item.workflow === profile.workflow).map((item, index) => ({
      id: 9990 + index, name: item.job_name, status: "completed", conclusion: "skipped", steps: [],
    }));
    jobs.set(String(run.id), [...siblings,
      { id: 9998, name: profile.job_name, status: "completed", conclusion: "success",
        steps: Object.values(profile.stages).map(([name]) => ({ name, conclusion: "success", completed_at: NOW.toISOString() })) },
      { id: 9999, name: profile.review_publication.job_name, status: "completed", conclusion: "success",
        steps: [{ name: profile.review_publication.step_name, conclusion: "success" }] },
    ]);
  } });
  const disabled = await f.read({ env: { ...ENV, [profile.activation_gate]: "false" } });
  assert.equal(row(disabled, profile.id), undefined);

  const enabled = await f.read({ env: { ...ENV, [profile.activation_gate]: "true" } });
  assert.equal(row(enabled, profile.id)?.last_scheduled_run_id, String(run.id));
  assert.equal(row(enabled, profile.id)?.publication, "success");
  for (const sibling of ps.filter(item => item.workflow === profile.workflow)) {
    assert.deepEqual(row(enabled, sibling.id), row(disabled, sibling.id));
    assert.notEqual(row(enabled, sibling.id)?.last_scheduled_run_id, String(run.id));
  }
});

test("actual observer-to-notification contract: incident, unchanged run, new run ID, recovery and recurrence", async () => {
  let state = emptyState(), revision = 0, etag = '"integration-0"';
  const sent = [], profile = ps.find(p => p.id === 3);
  const env = { VERCEL_ENV: "production", SCHEDULE_LIVENESS_ENABLED: "true", SCHEDULE_NOTIFICATIONS_ENABLED: "true",
    SCHEDULE_SMTP_USER: "offline-fixture@supplementscout.co.uk", SCHEDULE_SMTP_APP_PASSWORD: "a".repeat(20),
    SCHEDULE_SMTP_SENDER_AUTHORIZED: "true", BLOB_STORE_ID: "store_offline", VERCEL_OIDC_TOKEN: "OFFLINE_ONLY_NOT_A_TOKEN",
    VERCEL_BLOB_RETRIES: "0" };
  const store = { read: async () => ({ state: structuredClone(state), etag }), write: async (next, expected) => {
    assert.equal(expected, etag); state = structuredClone(next); etag = '"integration-' + ++revision + '"'; return etag;
  } };
  const deliver = async report => {
    const before = structuredClone(report);
    assert.equal(typeof row(report, 3).last_scheduled_run_id, "string");
    assert.ok(report.metrics.http_requests <= 71);
    const outcome = await notify({ report, env, store, clock: () => Date.parse(report.observed_at), send: async mail => {
      assert.equal(state.pending.outcome, "RESERVED"); assert.equal(mail.to, RECIPIENT); sent.push(mail); return "SMTP_ACCEPTED";
    } });
    assert.deepEqual(report, before); // Pass the actual observer object without normalizing or replacing any field.
    return outcome;
  };
  const observed = async (hours, failed) => {
    const now = new Date(+NOW + hours * 3600000);
    const f = fixture({ now, firstRunId: 47038111738 + hours * 100, setup({ histories, jobs }) {
      if (!failed) return;
      const run = histories.get(profile.workflow)[0];
      const publication = jobs.get(String(run.id)).find(j => j.name === profile.review_publication.job_name);
      publication.conclusion = "failure";
      publication.steps.find(s => s.name === profile.review_publication.step_name).conclusion = "failure";
    } });
    const report = await f.read();
    assert.equal(row(report, 3).last_scheduled_run_id, String(f.histories.get(profile.workflow)[0].id));
    return { f, report, outcome: await deliver(report) };
  };
  const first = await observed(0, true);
  assert.equal(first.outcome.status, "SMTP_ACCEPTED"); assert.equal(sent.length, 1);
  assert.equal(Object.keys(state.active).length, 1);
  const same = await first.f.read({ now: new Date(+NOW + 1000), clock: () => +NOW + 1000 });
  assert.equal(row(same, 3).last_scheduled_run_id, row(first.report, 3).last_scheduled_run_id);
  assert.equal((await deliver(same)).status, "UNCHANGED"); assert.equal(sent.length, 1);
  const differentRun = await observed(1, true);
  assert.notEqual(row(differentRun.report, 3).last_scheduled_run_id, row(first.report, 3).last_scheduled_run_id);
  assert.equal(differentRun.outcome.status, "UNCHANGED"); assert.equal(sent.length, 1);
  const recovery = await observed(2, false);
  assert.equal(recovery.outcome.status, "SMTP_ACCEPTED"); assert.equal(recovery.outcome.events_count, 1);
  assert.equal(sent.length, 2); assert.match(sent[1].text, /^RECOVERED: Whey Okay/m);
  assert.deepEqual(state.active, {});
  assert.equal((await observed(3, false)).outcome.status, "UNCHANGED"); assert.equal(sent.length, 2);
  const recurrence = await observed(4, true);
  assert.equal(recurrence.outcome.status, "SMTP_ACCEPTED"); assert.equal(recurrence.outcome.events_count, 1);
  assert.equal(sent.length, 3); assert.match(sent[2].text, /^NEW: Whey Okay/m);
  assert.equal(Object.keys(state.active).length, 1);
});
test("A I J M Z: full profile fixture is selected per sibling, frozen explicit, compact and notification-ready", async () => {
  const f = fixture(), r = await f.read();
  assert.equal(r.status, "HEALTHY");
  assert.equal(r.observations.length, 16);
  assert.equal(row(r, 13).status, "INTENTIONALLY_NOT_SCHEDULED");
  assert.equal(row(r, 9).last_scheduled_run_id, String(f.histories.get(sharedName)[1].id));
  assert.equal(row(r, 16).last_scheduled_run_id, String(f.histories.get(sharedName)[0].id));
  assert.equal(r.metrics.http_requests, 39);
  assert.equal(f.calls.filter(c => c.url.includes("/contents/")).length, 1);
  assert.equal(f.calls.filter(c => c.url.includes("/jobs?")).length, 13);
  assert.equal(r.notification.candidate, false); assert.equal(r.notification.delivered, false);
  assert.ok(Buffer.byteLength(JSON.stringify(r)) < 16384);
  assert.ok(!JSON.stringify(r).includes("OFFLINE_SYNTHETIC"));
});
for (const [minutes, status] of [[1440,"HEALTHY"],[1440.001,"DELAYED"],[1980,"DELAYED"],[1980.001,"BROKEN"]]) {
  test("B: unchanged retailer threshold at " + minutes, async () => {
    const f = fixture({ setup({ histories }) { histories.get("whey-okay-offer-refresh.yml")[0].created_at = scheduled(1, minutes).created_at; } });
    assert.equal(row(await f.read(), 3).status, status);
  });
}
for (const [workflow, id] of [["whey-okay-offer-refresh.yml","3"],["automation-review-queue-worker.yml","review_queue_worker_schedule"],["automation-reliability-watchdog.yml","watchdog_schedule"]]) {
  test("C K L: confirmed absence for " + workflow, async () => {
    const f = fixture({ setup({ histories }) { histories.set(workflow, []); } });
    const r = await f.read();
    const entry = id === "3" ? row(r, 3) : r.observations.find(x => x.name === id || x.workflow === workflow);
    assert.equal(entry.status, "BROKEN"); assert.equal(entry.last_scheduled_run_id, null);
  });
}
for (const [minutes, status] of [[60,"HEALTHY"],[60.001,"DELAYED"],[120,"DELAYED"],[120.001,"BROKEN"]]) {
  test("K: worker threshold " + minutes, async () => {
    const f = fixture({ setup({ histories }) { histories.get("automation-review-queue-worker.yml")[0].created_at = scheduled(1, minutes).created_at; } });
    assert.equal((await f.read()).observations.find(x => x.workflow === "automation-review-queue-worker.yml").status, status);
  });
}
for (const [minutes,status] of [[360,"HEALTHY"],[360.001,"DELAYED"],[720,"DELAYED"],[720.001,"BROKEN"]]) {
  test("L: self watchdog derives one/two cadence bands " + minutes, async () => {
    const f = fixture({ setup({ histories }) { histories.get("automation-reliability-watchdog.yml")[0].created_at = scheduled(1, minutes).created_at; } });
    assert.equal((await f.read()).observations.find(x => x.workflow === "automation-reliability-watchdog.yml").status,status);
  });
}
test("self cadence config binds unchanged native six-hour cron", () => {
  const wf = fs.readFileSync(path.join(__dirname,"../.github/workflows/automation-reliability-watchdog.yml"),"utf8");
  const hours = Number(wf.match(/cron: "11 \*\/(\d+) \* \* \*"/)[1]);
  assert.equal(config.independent_schedule_liveness.watchdog.cadence_minutes, hours * 60);
});
test("D: malformed history cannot become confirmed absence", async () => {
  const f = fixture({ respond(u) { if (u.pathname.endsWith("/runs")) return Response.json({ workflow_runs: [] }); } });
  const r = await f.read(); assert.ok(r.observations.filter(x => x.workflow).every(x => x.status === "UNKNOWN"));
});
test("D: incomplete job pagination cannot become healthy", async () => {
  const f = fixture({ respond(u) { if (u.pathname.endsWith("/jobs")) return Response.json({ total_count: 201,
    jobs: Array.from({length:100},(_,i)=>({id: Number(u.searchParams.get("page"))*100+i, name:"offline", steps:[]})) }); } });
  const r = await f.read(); assert.equal(row(r,3).status,"UNKNOWN");
  assert.ok(row(r,3).reasons.includes("JOBS_HISTORY_INCOMPLETE"));
});
test("D: freshness anchor recovers a newer run hidden from first listing without duplicate jobs", async () => {
  const f = fixture({ respond(u) {
    if (u.pathname.includes("whey-okay") && u.pathname.endsWith("/runs") && !u.searchParams.has("created"))
      return Response.json({total_count:0,workflow_runs:[]});
  } });
  const r=await f.read(); assert.equal(row(r,3).status,"HEALTHY"); assert.equal(r.metrics.http_requests,39);
});
test("E: ambiguous shared profile is UNKNOWN, not another successful sibling", async () => {
  const f=fixture({setup({jobs,histories}) {
    const id=String(histories.get(sharedName)[0].id);
    jobs.set(id,jobs.get(id).filter(j=>j.name!=="holland-barrett-offer-refresh"));
  }});
  const r=await f.read(); assert.equal(row(r,16).status,"UNKNOWN"); assert.equal(row(r,15).status,"HEALTHY");
});
test("F: a manual run returned against the event filter never resets natural liveness", async () => {
  const f=fixture({setup({histories}) { histories.get("whey-okay-offer-refresh.yml")[0].event="workflow_dispatch"; }});
  assert.equal(row(await f.read(),3).status,"UNKNOWN");
});
test("F: manual recovery is deliberately not queried; old natural delivery stays broken", async () => {
  const f=fixture({setup({histories}) { histories.get("whey-okay-offer-refresh.yml")[0].created_at=scheduled(1,2100).created_at; }});
  assert.equal(row(await f.read(),3).status,"BROKEN");
  assert.ok(f.calls.filter(c=>c.method==="GET"&&c.url.includes("/runs?")).every(c=>new URL(c.url).searchParams.get("event")==="schedule"));
});
test("G: dedicated queued natural delivery remains separate from execution",async()=>{
  const f=fixture({setup({histories,jobs}) {const run=histories.get("whey-okay-offer-refresh.yml")[0];run.status="queued";run.conclusion=null;jobs.set(String(run.id),[]);}});
  const r=row(await f.read(),3);assert.equal(r.status,"HEALTHY");assert.equal(r.execution,"QUEUED_OR_IN_PROGRESS");assert.equal(r.owner_attention_required,true);
});
test("G: queued shared run with no selection metadata remains UNKNOWN",async()=>{
  const f=fixture({setup({histories,jobs}) {const run=histories.get(sharedName)[0];run.status="queued";run.conclusion=null;jobs.set(String(run.id),[]);}});
  const r=await f.read();for(const id of [9,14,15,16])assert.equal(row(r,id).status,"UNKNOWN");
});
test("H I: failed selected H&B proves delivery and cannot hide behind Gladiator",async()=>{
  const f=fixture({setup({histories,jobs}) {const j=jobs.get(String(histories.get(sharedName)[0].id)).find(j=>j.name==="holland-barrett-offer-refresh");j.conclusion="failure";j.steps[0].conclusion="failure";}});
  const r=await f.read();assert.equal(row(r,16).status,"HEALTHY");assert.equal(row(r,16).execution,"FAILED_OR_INCOMPLETE");
  assert.equal(row(r,16).owner_attention_required,true);assert.equal(row(r,15).execution,"COMPLETE_SUCCESS");
});
for(const [status,headers,code] of [[502,{},"GITHUB_HTTP_502"],[429,{"retry-after":"120"},"RATE_LIMITED"],[403,{"x-ratelimit-remaining":"0"},"RATE_LIMITED"]]){
  test("N O: "+status+" stops without retry or healthy fallback",async()=>{
    const f=fixture({respond(u,init){if(init.method==="GET")return new Response("",{status,headers});}});
    const r=await f.read();assert.equal(r.metrics.http_requests,2);assert.equal(row(r,3).status,"UNKNOWN");assert.ok(row(r,3).reasons.includes(code));
    if(status===429)assert.equal(r.metrics.retry_after_seconds,120);
  });
}
test("R: hard71 request budget includes auth and stops request72 before network",async()=>{
  const f=fixture(), c=createGithubMetadataClient({workflows,fetchImpl:f.fetchImpl,clock:()=>+NOW});
  await c.authenticate(ENV,jwtProvider);
  const url="https://api.github.com/repos/"+REPOSITORY+"/actions/workflows/kior-offer-refresh.yml/runs?event=schedule&branch=main&per_page=1&page=1";
  for(let i=0;i<70;i++)await c.fetchJson(url);
  await assert.rejects(c.fetchJson(url),{code:"REQUEST_BUDGET_EXHAUSTED"});assert.equal(f.calls.length,71);
});
test("R: observation request exhaustion is explicit UNKNOWN",async()=>{
  const r=await fixture().read({limits:{requests:2}});assert.equal(r.metrics.http_requests,2);assert.equal(row(r,3).status,"UNKNOWN");
});
test("offline onboarding at 50 and 100 profiles reuses shared run metadata and exposes the dedicated workflow budget", async () => {
  const template = config.retailers.find(profile => profile.id === 15);
  for (const count of [50, 100]) {
    const cohort = Array.from({ length: count }, (_, index) => {
      const id = 90000 + index;
      return {
        ...template, id, name: `Offline retailer ${id}`, workflow: "offline-onboarding-group.yml",
        job_name: `offline-retailer-${id}`,
        review_publication: { ...template.review_publication, step_name: `Publish offline retailer ${id}` },
      };
    });
    const shared = fixture({ settings: { ...config, retailers: cohort } });
    const sharedReport = await shared.read();
    assert.equal(sharedReport.status, "HEALTHY");
    assert.equal(sharedReport.observations.filter(item => item.retailer_id && item.execution === "COMPLETE_SUCCESS").length, count);
    assert.equal(sharedReport.metrics.http_requests, count === 50 ? 10 : 11);
    const run = shared.histories.get("offline-onboarding-group.yml")[0];
    assert.equal(shared.calls.filter(call => call.url.includes(`/runs/${run.id}/jobs?`)).length, count === 50 ? 1 : 2);

    const dedicated = fixture({ settings: { ...config, retailers: cohort.map(profile => ({
      ...profile, job_name: undefined, workflow: `offline-retailer-${profile.id}.yml`,
    })) } });
    const dedicatedReport = await dedicated.read();
    const retailers = dedicatedReport.observations.filter(item => item.retailer_id);
    assert.equal(dedicatedReport.metrics.http_requests, LIMITS.requests);
    assert.equal(retailers.filter(item => item.status === "HEALTHY").length, 23);
    assert.equal(retailers.filter(item => item.status === "UNKNOWN" && item.reasons.includes("REQUEST_BUDGET_EXHAUSTED")).length, count - 23);
  }
});
test("S: unresponsive injected network is bounded and produces UNKNOWN",async()=>{
  const f=fixture({respond(){return new Promise(()=>{});}});
  const r=await f.read({limits:{httpMs:10}});assert.equal(r.metrics.http_requests,1);assert.equal(row(r,3).status,"UNKNOWN");assert.ok(row(r,3).reasons.includes("HTTP_TIMEOUT"));
});
test("bounded response and aggregate byte limits fail closed",async()=>{
  for(const limits of [{responseBytes:400},{bytes:400}]){
    const f=fixture({respond(u,init){if(init.method==="GET")return Response.json({padding:"x".repeat(2000)});}});
    const r=await f.read({limits});assert.equal(row(r,3).status,"UNKNOWN");assert.ok(row(r,3).reasons.includes("RESPONSE_SIZE_EXCEEDED"));
  }
});
test("auth rejects expanded scopes or repository access without metadata reads",async()=>{
  for(const token of [
    {permissions:{actions:"write",contents:"read"}},
    {permissions:{actions:"read",contents:"read"},repositories:[{full_name:REPOSITORY},{full_name:"Other/repo"}]},
    {permissions:{actions:"read",contents:"read",issues:"write"}}
  ]){
    const f=fixture({token:{token:"OFFLINE",expires_at:new Date(+NOW+3600000).toISOString(),repositories:[{full_name:REPOSITORY}],...token}});
    const r=await f.read();assert.equal(r.metrics.http_requests,1);assert.equal(r.status,"UNKNOWN");assert.ok(row(r,3).reasons.includes("AUTH_SCOPE_INVALID"));
  }
});
test("Q T U: only constructed exact GitHub read endpoints are reachable",async()=>{
  const f=fixture(),c=createGithubMetadataClient({workflows,fetchImpl:f.fetchImpl,clock:()=>+NOW});
  await c.authenticate(ENV,jwtProvider);
  for(const url of [
    "https://evil.example/", "http://127.0.0.1:54321/",
    "https://api.github.com/repos/Other/repo/actions/workflows/kior-offer-refresh.yml/runs",
    "https://api.github.com/repos/"+REPOSITORY+"/actions/workflows/kior-offer-refresh.yml/dispatches",
    "https://api.github.com/repos/"+REPOSITORY+"/actions/runs/999/jobs?per_page=100&page=1",
    "https://api.github.com/repos/"+REPOSITORY+"/actions/workflows/kior-offer-refresh.yml/runs?event=schedule&branch=main&per_page=1&page=1&redirect=https://evil.example/",
    "https://api.github.com/repos/"+REPOSITORY+"/contents/.github/workflows/other.yml?ref="+SHA
  ])await assert.rejects(c.fetchJson(url),{code:"ENDPOINT_NOT_ALLOWED"});
  assert.equal(f.calls.length,1);
});
function responseRecorder(){return {headers:{},setHeader(k,v){this.headers[k]=v;},end(s){this.body=JSON.parse(s);}};}
const invokeEnv={CRON_SECRET:"OFFLINE_INVOCATION_SECRET_32_BYTES_ONLY",SCHEDULE_LIVENESS_ENABLED:"true",VERCEL_ENV:"production"};
test("P Q W: unauthorized, disabled, wrong path/query/method/environment invoke no observer",async()=>{
  let calls=0; const observer=async()=>{calls++;return {};};
  for(const [req,env,status] of [
    [{method:"GET",url:"/api/liveness",headers:{}},invokeEnv,401],
    [{method:"GET",url:"/api/liveness",headers:{authorization:"Bearer bad"}},invokeEnv,401],
    [{method:"POST",url:"/api/liveness",headers:{}},invokeEnv,404],
    [{method:"GET",url:"/api/liveness?repo=other",headers:{}},invokeEnv,404],
    [{method:"GET",url:"/api/liveness",headers:{authorization:"Bearer "+invokeEnv.CRON_SECRET}},{...invokeEnv,SCHEDULE_LIVENESS_ENABLED:"false"},503],
    [{method:"GET",url:"/api/liveness",headers:{authorization:"Bearer "+invokeEnv.CRON_SECRET}},{...invokeEnv,VERCEL_ENV:"preview"},503],
    [{method:"GET",url:"/api/liveness",headers:{authorization:"Bearer "+invokeEnv.CRON_SECRET}},{...invokeEnv,SUPABASE_SERVICE_ROLE_KEY:"OFFLINE_FORBIDDEN"},503]
  ]){const res=responseRecorder();await createHandler({env,observeImpl:observer})(req,res);assert.equal(res.statusCode,status);}
  assert.equal(calls,0);
});
test("V Z: one compact redacted report and stable notification key, no healthy alert delivery",async()=>{
  const f=fixture({setup({histories}){histories.get("whey-okay-offer-refresh.yml")[0].created_at=scheduled(1,1500).created_at;}});
  const a=await f.read(),b=await f.read({now:new Date(+NOW+600000)});
  assert.equal(a.notification.deduplication_key,b.notification.deduplication_key);
  assert.equal(a.notification.delivered,false);assert.equal(a.notification.candidate,true);
  const logs=[],res=responseRecorder();
  await createHandler({env:invokeEnv,observeImpl:async()=>a,log:x=>logs.push(x)})({method:"GET",url:"/api/liveness",headers:{authorization:"Bearer "+invokeEnv.CRON_SECRET}},res);
  assert.equal(logs.length,1);assert.equal(res.statusCode,200);assert.ok(!logs[0].includes(invokeEnv.CRON_SECRET));assert.ok(!logs[0].includes("OFFLINE_SYNTHETIC"));
});
test("authenticated preflight logs only a safe failure code before observation", async () => {
  const logs = [], observer = async () => { assert.fail("unexpected GitHub read"); };
  const handler = createHandler({ env: { ...invokeEnv, SCHEDULE_NOTIFICATIONS_ENABLED: "true" },
    observeImpl: observer, log: line => logs.push(JSON.parse(line)) });
  const request = { method: "GET", url: "/api/liveness", headers: {} };
  await handler(request, responseRecorder());
  assert.deepEqual(logs, []);
  const res = responseRecorder();
  await handler({ ...request, headers: { authorization: `Bearer ${invokeEnv.CRON_SECRET}` } }, res);
  assert.equal(res.statusCode, 503);
  assert.deepEqual(logs, [{ stage: "SCHEDULE_LIVENESS_PREFLIGHT", status: "NOTIFICATION_CONFIGURATION_REQUIRED", reason: "RUNTIME_OIDC_MISSING" }]);
  assert.ok(!JSON.stringify(logs).includes(invokeEnv.CRON_SECRET));

  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encode({ alg: "RS256" })}.${encode({ exp: +NOW / 1000 + 60 })}.fixture`;
  const password = "OFFLINE_Bad_Password_Format";
  const withHeader = { ...request, headers: { authorization: `Bearer ${invokeEnv.CRON_SECRET}`, "x-vercel-oidc-token": token } };
  const configRes = responseRecorder();
  await createHandler({ env: { ...invokeEnv, SCHEDULE_NOTIFICATIONS_ENABLED: "true", SCHEDULE_SMTP_SENDER_AUTHORIZED: "true",
    SCHEDULE_SMTP_USER: "offline@supplementscout.co.uk", SCHEDULE_SMTP_APP_PASSWORD: password },
  clock: () => +NOW, observeImpl: observer, log: line => logs.push(JSON.parse(line)) })(withHeader, configRes);
  assert.deepEqual(configRes.body, { status: "NOTIFICATION_CONFIGURATION_REQUIRED", reason: "NOTIFICATION_CONFIGURATION_INVALID" });
  assert.equal(logs.at(-1).check, "SMTP_APP_PASSWORD_FORMAT");
  assert.ok(!JSON.stringify(logs).includes(password));
  assert.ok(!JSON.stringify(logs).includes(token));
});
test("the hourly handler defers only a covered schedule gap and preserves the SMTP budget", async () => {
  const [watchdog, worker] = recoveryChecks(config);
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encode({ alg: "RS256" })}.${encode({ exp: +NOW / 1000 + 60 })}.fixture`;
  const env = { ...invokeEnv, SCHEDULE_NOTIFICATIONS_ENABLED: "true", SCHEDULE_SMTP_SENDER_AUTHORIZED: "true",
    SCHEDULE_SMTP_USER: "offline@supplementscout.co.uk", SCHEDULE_SMTP_APP_PASSWORD: "a".repeat(20),
    BLOB_STORE_ID: "store_fixture", VERCEL_BLOB_RETRIES: "0", SCHEDULE_ADMISSION_ENABLED: "true", SCHEDULE_WATCHDOG_RECOVERY_ENABLED: "true" };
  const request = { method: "GET", url: "/api/liveness", headers: { authorization: `Bearer ${env.CRON_SECRET}`, "x-vercel-oidc-token": token } };
  for (const scenario of [
    { result: { status: "WATCHDOG_DISPATCH_ACCEPTED", outcome_recorded: true, run_id: "72001" }, defer: true },
    { result: { status: "WATCHDOG_RECOVERY_PENDING" }, defer: true, openIncident: true },
    { result: { status: "WATCHDOG_RECOVERY_VERIFIED", run_id: "72001" }, defer: true, retailerIncident: true },
    { result: { status: "WATCHDOG_RECOVERY_VERIFIED", run_id: "72001" }, defer: true, executionFailure: true },
    { result: { status: "WATCHDOG_DISPATCH_ACCEPTED", outcome_recorded: false, run_id: "72001" } },
    { result: { status: "WATCHDOG_DISPATCH_UNCONFIRMED" } },
    { result: { status: "HOLD_RECENT_ALTERNATE_RUN" } },
    { result: { status: "WATCHDOG_RECOVERY_EVIDENCE_UNAVAILABLE" }, throw: true },
    { result: { status: "WATCHDOG_RECOVERY_PENDING" }, disabled: true },
    { queue: true, result: { status: "REVIEW_QUEUE_DISPATCH_ACCEPTED", outcome_recorded: true, run_id: "72001" }, defer: true },
    { queue: true, result: { status: "REVIEW_QUEUE_RECOVERY_PENDING" } },
    { queue: true, result: { status: "REVIEW_QUEUE_RECOVERY_VERIFIED", run_id: "72001" }, defer: true, executionFailure: true },
    { queue: true, result: { status: "REVIEW_QUEUE_DISPATCH_UNCONFIRMED" } },
    { queue: true, rehearsal: true, result: { status: "REVIEW_QUEUE_ADMISSION_ONLY_DISPATCH_ACCEPTED", outcome_recorded: true, run_id: "72001" } },
  ]) {
    const workflow = scenario.queue ? worker.workflow : watchdog.workflow;
    const field = scenario.queue ? "review_queue_recovery" : "watchdog_recovery";
    const warning = scenario.queue ? "REVIEW_QUEUE_WORKER_SCHEDULE_BROKEN" : "WATCHDOG_SCHEDULE_BROKEN";
    const report = await fixture().read();
    if (scenario.disabled) report[field] = scenario.result;
    const watchdogRow = report.observations.find(row => row.workflow === workflow);
    watchdogRow.status = "BROKEN";
    watchdogRow.owner_attention_required = true;
    watchdogRow.reasons = scenario.executionFailure
      ? [warning, "SELECTED_EXECUTION_FAILED_OR_INCOMPLETE"] : [warning];
    if (scenario.retailerIncident) Object.assign(row(report, 3), { status: "BROKEN", owner_attention_required: true, reasons: ["RETAILER_SCHEDULE_LIVENESS_BROKEN"] });
    let state = emptyState(), revision = 1;
    const incidentKey = `${watchdogRow.name}:${workflow}`;
    const openIncident = { signature: "b".repeat(64), status: "BROKEN" };
    if (scenario.openIncident) state.active[incidentKey] = openIncident;
    const sent = [], order = [];
    const store = { read: async () => ({ state: structuredClone(state), etag: String(revision) }), write: async (next, etag) => {
      assert.equal(etag, String(revision));
      state = next; return String(++revision);
    } };
    const recover = async ({ deadline }) => {
      order.push("recovery");
      assert.equal(deadline, +NOW + NOTIFICATION_LIMITS.handlerMs - NOTIFICATION_LIMITS.notificationMs);
      if (scenario.throw) throw Error("offline fixture");
      return scenario.result;
    };
    const handler = createHandler({
      env: { ...env, SCHEDULE_WATCHDOG_RECOVERY_ENABLED: scenario.disabled || scenario.queue ? "false" : "true",
        SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED: scenario.rehearsal ? "admission-only" : scenario.queue ? "true" : "false" },
      clock: () => +NOW, log() {},
      observeImpl: async () => report,
      recoverImpl: scenario.queue ? async () => assert.fail("unexpected Watchdog recovery") : recover,
      recoverReviewQueueImpl: scenario.queue ? recover : async () => assert.fail("unexpected Review Queue recovery"),
      notifyImpl: options => {
        order.push("notification");
        assert.equal(options.deadline, +NOW + NOTIFICATION_LIMITS.handlerMs);
        return notify({ ...options, store, send: async mail => { sent.push(mail); return "SMTP_ACCEPTED"; } });
      },
    });
    const res = responseRecorder();
    await handler(request, res);
    assert.deepEqual(order, scenario.disabled ? ["notification"] : ["recovery", "notification"]);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.observations.find(row => row.workflow === workflow).status, "BROKEN");
    const onlyCoveredGap = scenario.defer && !scenario.retailerIncident && !scenario.executionFailure;
    const deferred = scenario.queue ? "DEFERRED_REVIEW_QUEUE_RECOVERY" : "DEFERRED_WATCHDOG_RECOVERY";
    assert.equal(res.body.notification.status, onlyCoveredGap ? deferred : "SMTP_ACCEPTED");
    assert.equal(sent.length, onlyCoveredGap ? 0 : 1);
    if (scenario.queue) assert.equal(state[`${field}_history`][0].decision.status, scenario.result.status);
    if (scenario.openIncident) assert.deepEqual(state.active[incidentKey], openIncident);
    else if (scenario.defer && !scenario.executionFailure) assert.equal(state.active[incidentKey], undefined);
    if (scenario.retailerIncident) assert.ok(!sent[0].text.includes(workflow));
    if (!scenario.defer || scenario.executionFailure) assert.ok(sent[0].text.includes(workflow));
  }
});
test("X: existing watchdog exports the identical shared functions",()=>{
  const result=spawnSync(process.execPath,["-e",`const a=require('./scripts/automation-reliability-watchdog'),b=require('./scripts/lib/automation-schedule-liveness');for(const k of ['retailerScheduleLiveness','workflowLivenessResult','workflowProfileSelection','scheduledJobCron','workflowRunSummary','workflowAttempt','stageDefinitions'])if(a[k]!==b[k])throw Error(k);`],{cwd:path.join(__dirname,".."),encoding:"utf8"});
  assert.equal(result.status,0,result.stderr);
});
test("W Y: standalone Build Output has exact dependency closure and no registered schedule",t=>{
  const output=createTestArtifactDirectory(t), result=build(output);
  const lock=require("../ops/schedule-liveness/package-lock.json");
  assert.equal(result.external_runtime_dependencies,Object.keys(lock.packages).length-1);
  assert.deepEqual(result.direct_runtime_dependencies,["@vercel/blob","jose","nodemailer"]);
  const cfg=JSON.parse(fs.readFileSync(path.join(output,"config.json"),"utf8"));assert.deepEqual(cfg,{version:3,crons:[]});
  const func=path.join(output,"functions/api/liveness.func");
  const vc=JSON.parse(fs.readFileSync(path.join(func,".vc-config.json"),"utf8"));
  assert.equal(vc.environment.SCHEDULE_LIVENESS_ENABLED,"false");assert.equal(vc.maxDuration,45);
  assert.equal(vc.environment.SCHEDULE_NOTIFICATIONS_ENABLED,"false");assert.equal(vc.environment.VERCEL_BLOB_RETRIES,"0");
  assert.equal(vc.environment.SCHEDULE_ADMISSION_ENABLED,"false");
  assert.equal(vc.environment.SCHEDULE_WATCHDOG_RECOVERY_ENABLED,"false");
  const wf = Buffer.from(fs.readFileSync(path.join(__dirname,"../.github/workflows/automation-reliability-watchdog.yml"),"utf8").replace(/\r\n/g,"\n"));
  assert.equal(vc.environment.SCHEDULE_WATCHDOG_WORKFLOW_BLOB_SHA,createHash("sha1").update(`blob ${wf.length}\0`).update(wf).digest("hex"));
  const worker=Buffer.from(fs.readFileSync(path.join(__dirname,"../.github/workflows/automation-review-queue-worker.yml"),"utf8").replace(/\r\n/g,"\n"));
  assert.equal(vc.environment.SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED,"false");
  assert.equal(vc.environment.SCHEDULE_REVIEW_QUEUE_WORKFLOW_BLOB_SHA,createHash("sha1").update(`blob ${worker.length}\0`).update(worker).digest("hex"));
  function checkClosure(func, files, handler) {
    const allowed=new Set(files),seen=new Set();
    function walk(file){
    if(seen.has(file))return;seen.add(file);assert.ok(allowed.has(file),file);
    if(file.endsWith(".json"))return;
    const source=fs.readFileSync(path.join(func,file),"utf8");
    for(const m of source.matchAll(/require\("([^"]+)"\)/g)){
      if(m[1].startsWith("node:")){assert.equal(m[1],"node:crypto");continue;}
      if(!m[1].startsWith(".")){
        assert.ok(["@vercel/blob","nodemailer","@vercel/oidc","jose"].includes(m[1]));
        assert.ok(lock.packages["node_modules/"+m[1]], "external import must already be locked in the isolated runtime");
        const resolved=require.resolve(m[1],{paths:[path.join(func,"ops/schedule-liveness")]});
        assert.ok(resolved.startsWith(func+path.sep),resolved);continue;
      }
      let dest=path.posix.normalize(path.posix.join(path.posix.dirname(file),m[1]));
      if(!path.posix.extname(dest))dest+=".js";walk(dest);
    }
    }
    walk(handler);assert.equal(seen.size,files.length);
    assert.equal(typeof require(path.join(func,handler)),"function");
  }
  checkClosure(func,FILES,vc.handler);
  const admission=path.join(output,"functions/api/recovery-admission.func");
  const admissionConfig=JSON.parse(fs.readFileSync(path.join(admission,".vc-config.json"),"utf8"));
  assert.equal(admissionConfig.environment.SCHEDULE_ADMISSION_ENABLED,"false");
  assert.equal(admissionConfig.environment.SCHEDULE_REVIEW_QUEUE_RECOVERY_ENABLED,"false");
  checkClosure(admission,ADMISSION_FILES,admissionConfig.handler);
  const rootConfig=require("../vercel.json"), opsConfig=require("../ops/schedule-liveness/vercel.json");
  assert.equal(rootConfig.crons,undefined);assert.equal(rootConfig.schedules,undefined);
  assert.equal(rootConfig.git.deploymentEnabled["feat/independent-schedule-liveness-phase-a-20261202"],false);
  assert.deepEqual(opsConfig.crons,[]);assert.equal(opsConfig.git.deploymentEnabled,false);
  function appFiles(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?appFiles(path.join(dir,e.name)):[path.join(dir,e.name)]);}
  for(const file of appFiles(path.join(__dirname,"../app")).filter(f=>/\.(ts|tsx|js)$/.test(f)))
    assert.doesNotMatch(fs.readFileSync(file,"utf8"),/schedule-liveness|automation-schedule-liveness/);
});
test("synthetic full fixture request/byte/CPU/wall measurements are local, not a production benchmark",async t=>{
  const cpu=process.cpuUsage(),begin=performance.now(),f=fixture(),r=await f.read(),used=process.cpuUsage(cpu);
  const measurement={fixture_requests:r.metrics.http_requests,fixture_response_bytes:r.metrics.response_bytes,
    report_bytes:Buffer.byteLength(JSON.stringify(r)),wall_ms:performance.now()-begin,cpu_ms:(used.user+used.system)/1000};
  assert.ok(measurement.fixture_requests<=LIMITS.requests);
  const output=createTestArtifactDirectory(t);
  fs.writeFileSync(path.join(output,"synthetic-measurement.json"),JSON.stringify(measurement,null,2));
  t.diagnostic(JSON.stringify(measurement));
});

test("minimum complete absence fixture needs25 requests including authentication",async()=>{
  const f=fixture({setup({histories}){for(const key of histories.keys())histories.set(key,[]);}});
  const r=await f.read();assert.equal(r.metrics.http_requests,25);
  assert.ok(r.observations.filter(x=>x.workflow).every(x=>x.status==="BROKEN"));
});
test("shared scan cap leaves unproven older selection UNKNOWN rather than inferring absent cron",async()=>{
  const f=fixture({setup({histories,jobs}){
    const latest=histories.get(sharedName)[0],template=jobs.get(String(latest.id));
    const rr=Array.from({length:5},(_,i)=>({...latest,id:800+i,created_at:scheduled(1,10+i).created_at}));
    histories.set(sharedName,rr);
    for(const r of rr)jobs.set(String(r.id),template.map((j,i)=>({...j,id:r.id*10+i})));
  }});
  const r=await f.read();assert.equal(row(r,9).status,"UNKNOWN");assert.equal(row(r,14).status,"UNKNOWN");
  assert.equal(row(r,15).status,"HEALTHY");assert.equal(row(r,16).status,"HEALTHY");
  assert.ok(r.metrics.http_requests<=71);
});
test("publication failure is separately actionable even with complete business metadata",async()=>{
  const f=fixture({setup({histories,jobs}){
    const run=histories.get("whey-okay-offer-refresh.yml")[0],p=config.retailers.find(p=>p.id===3);
    const publication=jobs.get(String(run.id)).find(j=>j.name===p.review_publication.job_name);
    publication.conclusion="failure";
    publication.steps.find(s=>s.name===p.review_publication.step_name).conclusion="failure";
  }});
  const r=row(await f.read(),3);assert.equal(r.execution,"COMPLETE_SUCCESS");assert.equal(r.publication,"failure");
  assert.ok(r.reasons.includes("REVIEW_PUBLICATION_FAILED"));assert.equal(r.owner_attention_required,true);
});
test("future timestamp and wrong branch/repository cannot become healthy",async()=>{
  for(const change of [{created_at:new Date(+NOW+1).toISOString()},{head_branch:"feature"},{head_repository:{full_name:"Other/repo"}}]){
    const f=fixture({setup({histories}){Object.assign(histories.get("kior-offer-refresh.yml")[0],change);}});
    assert.equal(row(await f.read(),8).status,"UNKNOWN");
  }
});
test("rate exhaustion on successful auth stops further requests without sleeping",async()=>{
  const f=fixture({respond(u,init){
    if(init.method==="POST")return Response.json({token:"OFFLINE",expires_at:new Date(+NOW+3600000).toISOString(),
      permissions:{actions:"read",contents:"read"},repositories:[{full_name:REPOSITORY}]},{headers:{"x-ratelimit-remaining":"0","retry-after":"120"}});
  }});
  const r=await f.read();assert.equal(r.metrics.http_requests,1);assert.equal(r.status,"UNKNOWN");assert.equal(r.metrics.retry_after_seconds,120);
});
test("overall deadline and immutable maximum cannot be raised by test configuration",async()=>{
  const f=fixture();let time=+NOW;
  const c=createGithubMetadataClient({workflows,fetchImpl:f.fetchImpl,clock:()=>time,limits:{requests:1000}});
  await c.authenticate(ENV,jwtProvider);time+=28001;
  await assert.rejects(c.fetchJson("https://api.github.com/repos/"+REPOSITORY+"/actions/workflows/kior-offer-refresh.yml/runs?event=schedule&branch=main&per_page=1&page=1"),{code:"OBSERVATION_TIMEOUT"});
  assert.equal(c.metrics().maximum_http_requests,71);assert.equal(f.calls.length,1);
});
test("authentication failure cannot expose injected exceptions or invalid key material",async()=>{
  const marker="DO_NOT_REPORT_OFFLINE_MARKER";
  const f=fixture(),r=await f.read({jwtProvider(){throw Error(marker);}});
  assert.equal(r.metrics.http_requests,0);assert.equal(r.status,"UNKNOWN");assert.ok(!JSON.stringify(r).includes(marker));
});

test("completed worker/watchdog with only skipped or incomplete jobs is UNKNOWN",async()=>{
  for(const workflow of ["automation-review-queue-worker.yml","automation-reliability-watchdog.yml"]){
    for(const change of [{conclusion:"skipped",steps:[]},{conclusion:null,steps:[]},
      {conclusion:"success",steps:[{ name: "Run actions/checkout@v6", conclusion: "success" }]},{status:"queued"}]){
      const f = fixture({ setup({ histories, jobs }) {
        const runJobs = jobs.get(String(histories.get(workflow)[0].id));
        Object.assign(runJobs[0], change);
        runJobs.push({ id: runJobs[0].id + 1, name: "schedule-admission / admit", status: "completed", conclusion: "success",
          steps: [{ name: "Reserve scheduled execution", conclusion: "success" }] });
      } });
      const r=(await f.read()).observations.find(x=>x.workflow===workflow);
      assert.equal(r.status,"UNKNOWN");assert.equal(r.owner_attention_required,true);
      assert.notEqual(r.execution,"METADATA_SUCCESS_NOT_COMMERCIAL_PROOF");
    }
  }
});
test("failed platform audit proves delivery only and never authorizes retry",async()=>{
  const f=fixture({setup({histories,jobs}){const j=jobs.get(String(histories.get("automation-review-queue-worker.yml")[0].id))[0];j.conclusion="failure";j.steps[0].conclusion="failure";}});
  const r=await f.read(),worker=r.observations.find(x=>x.workflow==="automation-review-queue-worker.yml");
  assert.equal(worker.status,"HEALTHY");assert.equal(worker.execution,"FAILED_OR_INCOMPLETE");assert.equal(worker.owner_attention_required,true);
  assert.equal(r.metrics.http_requests,39);assert.equal(f.calls.filter(c=>c.method==="POST").length,1);
});

function publicationFixture(retailerId, mutate) {
  return fixture({ setup(state) {
    const profile = config.retailers.find(p => p.id === retailerId);
    const run = state.histories.get(profile.workflow).find(r => state.jobs.get(String(r.id))
      .some(j => j.name === profile.review_publication.job_name
        && j.steps.some(s => s.name === profile.review_publication.step_name && s.conclusion === "success")));
    const jobs = state.jobs.get(String(run.id));
    const publication = jobs.find(j => j.name === profile.review_publication.job_name);
    const step = publication.steps.find(s => s.name === profile.review_publication.step_name);
    mutate({ ...state, profile, run, jobs, publication, step });
  } });
}
test("review A: complete business and exact required publication metadata are healthy", async () => {
  const r = await fixture().read();
  for (const p of config.retailers.filter(p => p.enabled !== false && p.review_publication)) {
    assert.equal(row(r,p.id).publication,"success");
    assert.equal(row(r,p.id).owner_attention_required,false);
  }
  assert.equal(r.notification.candidate,false);
});
for (const [name, mutate, status, code] of [
  ["B missing job", x => x.jobs.splice(x.jobs.indexOf(x.publication),1), "UNKNOWN", "REVIEW_PUBLICATION_EVIDENCE_MISSING"],
  ["C missing exact step", x => x.publication.steps.splice(x.publication.steps.indexOf(x.step),1), "UNKNOWN", "REVIEW_PUBLICATION_EVIDENCE_MISSING"],
  ["D unexpected skipped step", x => {x.step.conclusion="skipped";}, "skipped", "REVIEW_PUBLICATION_SKIPPED"],
  ["E cancelled publication", x => {x.step.conclusion="cancelled";x.publication.conclusion="cancelled";}, "cancelled", "REVIEW_PUBLICATION_CANCELLED"],
  ["F failed exact step", x => {x.step.conclusion="failure";x.publication.conclusion="failure";}, "failure", "REVIEW_PUBLICATION_FAILED"],
  ["C incomplete exact step", x => {x.step.conclusion=null;x.step.status="in_progress";}, "UNKNOWN", "REVIEW_PUBLICATION_EVIDENCE_MISSING"]
]) {
  test("review " + name + " cannot conceal required publication evidence", async () => {
    const f=publicationFixture(3,mutate),r=await f.read(),p=row(r,3);
    assert.equal(p.status,"HEALTHY");assert.equal(p.execution,"COMPLETE_SUCCESS");
    assert.equal(p.publication,status);assert.equal(p.owner_attention_required,true);
    assert.ok(p.reasons.includes(code));assert.equal(r.notification.candidate,true);
    assert.equal(r.notification.delivered,false);assert.equal(r.metrics.http_requests,39);
  });
}
for (const [successful,failed] of [[15,16],[16,15]]) {
  test("review G/H: exact sibling "+successful+" succeeds while "+failed+" fails",async()=>{
    const f=publicationFixture(failed,x=>{x.step.conclusion="failure";x.publication.conclusion="failure";});
    const r=await f.read(),good=row(r,successful),bad=row(r,failed);
    assert.equal(good.publication,"success");assert.equal(good.owner_attention_required,false);
    assert.ok(!good.reasons.includes("REVIEW_PUBLICATION_FAILED"));
    assert.equal(bad.publication,"failure");assert.equal(bad.owner_attention_required,true);
    assert.ok(bad.reasons.includes("REVIEW_PUBLICATION_FAILED"));assert.equal(r.metrics.http_requests,39);
  });
}
test("review I: failed common prerequisite is actionable without false profile failure attribution",async()=>{
  const f=publicationFixture(15,x=>{
    x.publication.conclusion="failure";
    x.publication.steps[0].conclusion="failure";
    for(const step of x.publication.steps.slice(1))step.conclusion="skipped";
  });
  const r=await f.read();
  for(const id of [15,16]){
    const p=row(r,id);assert.equal(p.status,"HEALTHY");assert.equal(p.owner_attention_required,true);
    assert.ok(p.reasons.includes("REVIEW_PUBLICATION_INFRASTRUCTURE_FAILED"));
    assert.ok(!p.reasons.includes("REVIEW_PUBLICATION_FAILED"));
  }
});
test("review I: infrastructure failure after exact success remains separate from publication",async()=>{
  const f=publicationFixture(15,x=>{
    x.publication.conclusion="failure";
    x.publication.steps.push({name:"Upload shared queue refresh evidence",conclusion:"failure",status:"completed"});
  });
  for(const p of (await f.read()).observations.filter(p=>["15","16"].includes(p.retailer_id))){
    assert.equal(p.publication,"success");assert.equal(p.owner_attention_required,true);
    assert.ok(p.reasons.includes("REVIEW_PUBLICATION_INFRASTRUCTURE_FAILED"));
    assert.ok(!p.reasons.includes("REVIEW_PUBLICATION_FAILED"));
  }
});
test("review I: unattributed job failure is explicit uncertainty, not invented profile failure",async()=>{
  const f=publicationFixture(15,x=>{x.publication.conclusion="failure";});
  const p=row(await f.read(),15);assert.equal(p.publication,"success");
  assert.ok(p.reasons.includes("REVIEW_PUBLICATION_JOB_OUTCOME_UNKNOWN"));
  assert.ok(!p.reasons.includes("REVIEW_PUBLICATION_FAILED"));assert.equal(p.owner_attention_required,true);
});
test("review J: expected unselected sibling publication skips do not replace the actual selected run",async()=>{
  const f=fixture(),r=await f.read(),p=config.retailers.find(p=>p.id===9);
  const latest=f.histories.get(sharedName)[0];
  const skipped=f.jobs.get(String(latest.id)).find(j=>j.name===p.review_publication.job_name).steps
    .find(s=>s.name===p.review_publication.step_name);
  assert.equal(skipped.conclusion,"skipped");
  assert.equal(row(r,9).last_scheduled_run_id,String(f.histories.get(sharedName)[1].id));
  assert.equal(row(r,9).publication,"success");assert.equal(row(r,9).owner_attention_required,false);
  assert.equal(row(r,5).publication,"NOT_CONFIGURED");assert.equal(row(r,5).owner_attention_required,false);
});
for(const id of [3,12]){
  test("review K: scheduled read-only "+id+" cannot imply completed commercial refresh or publication expectation",async()=>{
    const f=publicationFixture(id,x=>{
      const primary=x.jobs.find(j=>j.steps?.some(s=>x.profile.stages.capture.includes(s.name)));
      for(const step of primary.steps)if(!x.profile.stages.capture.includes(step.name))step.conclusion="skipped";
      x.step.conclusion="skipped";x.publication.conclusion="skipped";
    });
    const r=await f.read(),p=row(r,id);
    assert.equal(p.status,"HEALTHY");assert.equal(p.execution,"READ_ONLY_COMPLETE");
    assert.equal(p.owner_attention_required,true);assert.ok(p.reasons.includes("SCHEDULED_APPLY_METADATA_MISSING"));
    assert.ok(p.reasons.includes("REVIEW_PUBLICATION_EXPECTATION_UNKNOWN"));
    assert.ok(!p.reasons.includes("REVIEW_PUBLICATION_FAILED"));assert.equal(r.metrics.http_requests,39);
  });
}
