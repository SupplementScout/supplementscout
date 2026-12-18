const { test } = require("node:test");
const assert = require("node:assert/strict");
const { notify, emptyState, PROFILES, LIMITS, RECIPIENT, STATE_PATH, createBlobState, createSmtpSender,
  notificationConfiguration, message } = require("../ops/schedule-liveness/lib/notifications");
const { createHandler } = require("../ops/schedule-liveness/api/liveness");
const { createRequire } = require("node:module");
const path = require("node:path");
const { AsyncLocalStorage } = require("node:async_hooks");
const NOW = Date.parse("2026-12-03T10:23:00Z");
const ENV = { VERCEL_ENV: "production", SCHEDULE_LIVENESS_ENABLED: "true", SCHEDULE_NOTIFICATIONS_ENABLED: "true",
  SCHEDULE_SMTP_USER: "offline-fixture@supplementscout.co.uk", SCHEDULE_SMTP_APP_PASSWORD: "a".repeat(20),
  SCHEDULE_SMTP_SENDER_AUTHORIZED: "true", BLOB_STORE_ID: "store_offline", VERCEL_OIDC_TOKEN: "OFFLINE_ONLY_NOT_A_TOKEN",
  VERCEL_BLOB_RETRIES: "0" };
// Unsigned offline fixtures: never issued by a provider or accepted outside MockAgent.
function runtimeToken(id, claims = {}) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  return encode({ alg: "RS256", typ: "JWT" }) + "." + encode({ exp: 4102444800, jti: id, ...claims }) + ".b2ZmbGluZQ";
}
function runtimeEnv(overrides = {}) {
  const env = { ...ENV, CRON_SECRET: "OFFLINE_INVOCATION_SECRET_32_BYTES_ONLY", ...overrides };
  delete env.VERCEL_OIDC_TOKEN; return env;
}
async function withRuntimeContext(work) {
  const key = Symbol.for("@vercel/request-context"), previous = globalThis[key], contexts = new AsyncLocalStorage();
  globalThis[key] = { get: () => contexts.getStore() || {} };
  try { return await work(contexts); } finally { if (previous === undefined) delete globalThis[key]; else globalThis[key] = previous; }
}
function report(time = NOW) {
  return { observed_at: new Date(time).toISOString(), scope: "GITHUB_METADATA_ONLY", observations: [...PROFILES.values()].map(p => ({
    retailer_id: p.platform ? null : String(p.id), name: p.name, workflow: p.workflow, status: "HEALTHY", reasons: [],
    owner_attention_required: false, execution: p.platform ? "METADATA_SUCCESS_NOT_COMMERCIAL_PROOF" : "COMPLETE_SUCCESS",
    publication: p.review_publication ? "success" : "NOT_CONFIGURED", last_scheduled_run_id: "47038111738",
    last_scheduled_run_created_at: new Date(time - 60000).toISOString()
  })) };
}
function incident(time = NOW, status = "DELAYED") {
  const r = report(time); Object.assign(r.observations[0], { status, reasons: ["SCHEDULE_" + status], owner_attention_required: true }); return r;
}
function memory() {
  let state = emptyState(), etag = '"revision-0"', revision = 0;
  const sent = [], writes = [];
  return {
    get state() { return structuredClone(state); }, get etag() { return etag; }, sent, writes,
    store: { read: async () => ({ state: structuredClone(state), etag }),
      write: async (next, expected) => {
        if (expected !== etag) throw Object.assign(new Error("OFFLINE_CONFLICT"), { code: "STATE_CONFLICT" });
        state = structuredClone(next); etag = '"revision-' + ++revision + '"'; writes.push(state); return etag;
      } },
    async send(mail) { sent.push(mail); return "SMTP_ACCEPTED"; }
  };
}
function run(io, r = incident(), overrides = {}) {
  return notify({ report: r, env: ENV, clock: () => Date.parse(r.observed_at), store: io.store, send: io.send, ...overrides });
}
test("the Blob OIDC chain patches external and bundled Zod with compatible real CLI config schemas", () => {
  const opsRequire = createRequire(path.join(__dirname, "../ops/schedule-liveness/package.json"));
  const blobRequire = createRequire(opsRequire.resolve("@vercel/blob"));
  const oidcRequire = createRequire(blobRequire.resolve("@vercel/oidc"));
  const configRequire = createRequire(oidcRequire.resolve("@vercel/cli-config"));
  const version = configRequire("zod/package.json").version;
  assert.ok(require("semver").gte(version, "4.6.6"), "GHSA-mrhx-c7xc-m3w5 requires Zod >=4.6.6");
  const config = oidcRequire("@vercel/cli-config");
  for (const name of ["getGlobalPathConfig", "tryReadAuthConfig", "writeAuthConfig", "getLikelyEffectiveCredStorage"])
    assert.equal(typeof config[name], "function", "OIDC requires CLI config export " + name);
  const oversized = config.globalConfigSchema.array().max(1).safeParse(Array(128).fill(null));
  assert.equal(oversized.success, false);
  assert.equal(oversized.error.issues.length, 1, "bundled Zod must reject oversized collections before accumulating element errors");
  const global = { currentTeam: "offline-team", credStorage: "file", telemetry: { enabled: false },
    guidance: { enabled: true }, updates: { auto: false }, extra: "preserved" };
  assert.deepEqual(config.parseGlobalConfig(global), global);
  assert.throws(() => config.parseGlobalConfig({ credStorage: "invalid" }), /credStorage/);
  assert.throws(() => config.parseGlobalConfig({ telemetry: { enabled: "false" } }));
  const auth = { token: "OFFLINE_ONLY_NOT_A_TOKEN", expiresAt: 123, tokenSource: "env", extra: true };
  assert.deepEqual(config.parseAuthConfig(auth), auth);
  assert.deepEqual(config.parseAuthFileConfig(auth), { token: auth.token, expiresAt: 123, extra: true });
  assert.throws(() => config.parseAuthConfig({ token: 123 }));
  const z = configRequire("zod");
  assert.deepEqual(z.encode(config.globalConfigSchema, global), global);
  const oldToken = process.env.VERCEL_OIDC_TOKEN;
  try {
    process.env.VERCEL_OIDC_TOKEN = "OFFLINE_ONLY_NOT_A_TOKEN";
    assert.equal(blobRequire("@vercel/oidc").getVercelOidcTokenSync(), "OFFLINE_ONLY_NOT_A_TOKEN");
  } finally {
    if (oldToken === undefined) delete process.env.VERCEL_OIDC_TOKEN; else process.env.VERCEL_OIDC_TOKEN = oldToken;
  }
});
test("new incident uses durable reservation BEFORE one consolidated SMTP attempt", async () => {
  const io = memory();
  const r = await run(io, incident(), { send: async mail => {
    assert.equal(io.state.pending.outcome, "RESERVED"); assert.equal(io.writes.length, 1);
    assert.equal(mail.to, RECIPIENT); io.sent.push(mail); return "SMTP_ACCEPTED";
  } });
  assert.equal(r.status, "SMTP_ACCEPTED"); assert.equal(r.smtp_accepted, true); assert.equal(r.delivered, false);
  assert.equal(r.inbox_delivery_confirmed, false); assert.equal(io.state.pending, null);
  assert.deepEqual([r.state_reads, r.state_writes, r.smtp_attempts], [1, 2, 1]);
});
test("unchanged warning, advancing age and different run ID never resend", async () => {
  const io = memory(); await run(io);
  for (const age of [1, 2, 3]) {
    const r = incident(NOW + age * 3600000); r.observations[0].last_scheduled_run_id = String(47038111738 + age);
    r.observations[0].age_minutes = 1500 + age * 60;
    assert.equal((await run(io, r)).status, "UNCHANGED");
  }
  assert.equal(io.sent.length, 1);
});
test("multiple incident changes consolidate; meaningful severity change sends once", async () => {
  const io = memory(); await run(io);
  const r = incident(NOW + 3600000, "BROKEN"); Object.assign(r.observations[1], { status: "UNKNOWN", reasons: ["GITHUB_HTTP_403"], owner_attention_required: true });
  const outcome = await run(io, r); assert.equal(outcome.events_count, 2); assert.equal(io.sent.length, 2);
  assert.match(io.sent[1].text, /CHANGED:/); assert.match(io.sent[1].text, /NEW:/);
});
test("verified recovery sends once and describes metadata, never commercial freshness", async () => {
  const io = memory(); await run(io); const r = await run(io, report(NOW + 3600000));
  assert.equal(r.status, "SMTP_ACCEPTED"); assert.equal(Object.keys(io.state.active).length, 0);
  assert.match(io.sent[1].text, /RECOVERED:/); assert.match(io.sent[1].text, /freshness.*not verified/);
  assert.equal((await run(io, report(NOW + 7200000))).status, "UNCHANGED"); assert.equal(io.sent.length, 2);
});
test("recovery accepts only canonical positive decimal string IDs without coercion", async () => {
  for (const id of ["1", "47038111738", "9007199254740993"]) {
    const io = memory(); await run(io); const r = report(NOW + 3600000); r.observations[0].last_scheduled_run_id = id;
    assert.equal((await run(io, r)).status, "SMTP_ACCEPTED", id);
    assert.deepEqual(io.state.active, {}); assert.equal(io.sent.length, 2);
  }
  const invalidIds = [undefined, null, "", "0", "00", "01", "-1", "+1", "1.5", "1e3", "0x10", "NaN", "Infinity",
    " 1", "1 ", "1\n", "1\r\n", "1\t", "1\u2028", "1\0", "４７０３８１１１７３８", 0, -1, 1.5, 47038111738, NaN, Infinity,
    true, false, [], ["47038111738"], { toString() { throw new Error("ID coercion is forbidden"); } }];
  for (const [index, id] of invalidIds.entries()) {
    const io = memory(); await run(io); const r = report(NOW + 3600000);
    if (id === undefined) delete r.observations[0].last_scheduled_run_id; else r.observations[0].last_scheduled_run_id = id;
    assert.equal((await run(io, r)).status, "UNCHANGED", "invalid ID case " + index);
    assert.equal(Object.keys(io.state.active).length, 1); assert.equal(io.sent.length, 1);
  }
});
test("healthy hourly reports never send", async () => {
  const io = memory(); await run(io, report()); await run(io, report(NOW + 3600000)); assert.equal(io.sent.length, 0);
});
test("Watchdog recovery decision history shares the notification CAS and retains only recent transitions", async () => {
  const io = memory();
  const env = { ...ENV, SCHEDULE_ADMISSION_ENABLED: "true", SCHEDULE_WATCHDOG_RECOVERY_ENABLED: "true" };
  const hold = { status: "HOLD_EXISTING_ACTIVE_RUN" };
  const accepted = { status: "WATCHDOG_DISPATCH_ACCEPTED", scheduled_at: "2026-12-03T06:11:00.000Z",
    run_id: "72001", outcome_recorded: true };
  function check(index, decision, makeReport = report) {
    const observation = makeReport(NOW + index * 3600000);
    observation.watchdog_recovery = decision;
    return observation;
  }
  const disabled = await run(io, check(0, hold));
  assert.equal(disabled.state_writes, 1);
  assert.equal(io.state.watchdog_recovery_history, undefined);
  for (const [index, decision] of [[1, hold], [2, hold], [3, { ...accepted, ignored: "OFFLINE_FIXTURE_PRIVATE_DATA" }]]) {
    const result = await run(io, check(index, decision), { env });
    assert.deepEqual([result.state_reads, result.state_writes, result.smtp_attempts], [1, 1, 0]);
  }
  assert.deepEqual(io.state.watchdog_recovery_history, [
    { observed_at: check(1, hold).observed_at, decision: { ...hold, scheduled_at: null, run_id: null, outcome_recorded: null } },
    { observed_at: check(3, accepted).observed_at, decision: accepted },
  ]);
  const stale = await run(io, check(2, hold), { env, clock: () => NOW + 3 * 3600000 });
  assert.equal(stale.status, "STALE_OBSERVATION");
  assert.equal(stale.state_writes, 0);
  for (let index = 4; index <= 29; index++) {
    const result = await run(io, check(index, index % 2 === 0 ? hold : accepted), { env });
    assert.equal(result.state_writes, 1);
  }
  const history = io.state.watchdog_recovery_history;
  assert.equal(history.length, 24);
  assert.equal(history[0].observed_at, check(6, hold).observed_at);
  assert.equal(history.at(-1).observed_at, check(29, accepted).observed_at);
  const mail = await run(io, check(30, hold, incident), { env });
  assert.deepEqual([mail.state_writes, mail.smtp_attempts], [2, 1]);
  assert.deepEqual(io.writes.at(-2).watchdog_recovery_history, io.state.watchdog_recovery_history);
  assert.equal(io.state.watchdog_recovery_history.at(-1).observed_at, check(30, hold).observed_at);
  const unconfirmed = await run(io, check(31, accepted, time => incident(time, "BROKEN")), {
    env, send: async () => "SMTP_OUTCOME_UNKNOWN",
  });
  assert.equal(unconfirmed.status, "SMTP_OUTCOME_UNKNOWN");
  const pending = await run(io, check(32, hold), { env });
  assert.equal(pending.status, "DELIVERY_UNRESOLVED");
  assert.deepEqual([pending.state_writes, pending.smtp_attempts], [0, 0]);
  assert.equal(io.state.watchdog_recovery_history.at(-1).observed_at, check(31, accepted).observed_at);
});
test("UNKNOWN changes are actionable and never clear an existing incident", async () => {
  const io = memory(); await run(io);
  const r = incident(NOW + 3600000, "UNKNOWN"); r.observations[0].execution = null;
  const out = await run(io, r); assert.equal(out.status, "SMTP_ACCEPTED"); assert.equal(Object.keys(io.state.active).length, 1);
  assert.doesNotMatch(io.sent[1].text, /^RECOVERED:/m);
});
test("incomplete, queued or missing publication evidence cannot verify recovery", async () => {
  for (const modify of [row => { row.execution = "QUEUED_OR_IN_PROGRESS"; }, row => { row.last_scheduled_run_id = null; },
    row => { row.execution = "FAILED_OR_INCOMPLETE"; }, row => { row.execution = null; },
    row => { row.last_scheduled_run_created_at = null; }, row => { row.last_scheduled_run_created_at = "invalid"; },
    row => { row.last_scheduled_run_created_at = new Date(NOW + 3600001).toISOString(); }, row => { row.status = "UNKNOWN"; },
    row => { row.reasons = ["REVIEW_PUBLICATION_EVIDENCE_MISSING"]; }]) {
    const io = memory(); await run(io); const r = report(NOW + 3600000); modify(r.observations[0]); await run(io, r);
    assert.equal(Object.keys(io.state.active).length, 1); assert.equal(io.sent.length, 1);
  }
});
test("missing required publication cannot recover a publication-gated profile", async () => {
  const index = [...PROFILES.values()].findIndex(p => p.review_publication); assert.ok(index >= 0);
  for (const publication of [undefined, "UNKNOWN", "NOT_CONFIGURED", "failure", "cancelled", "skipped"]) {
    const io = memory(), initial = report();
    Object.assign(initial.observations[index], { status: "BROKEN", owner_attention_required: true, reasons: ["REVIEW_PUBLICATION_FAILED"], publication: "failure" });
    await run(io, initial); const recovery = report(NOW + 3600000);
    if (publication === undefined) delete recovery.observations[index].publication; else recovery.observations[index].publication = publication;
    assert.equal((await run(io, recovery)).status, "UNCHANGED");
    assert.equal(Object.keys(io.state.active).length, 1); assert.equal(io.sent.length, 1);
  }
});
test("owner attention prevents recovery even with a valid string ID and otherwise complete evidence", async () => {
  const io = memory(); await run(io); const r = report(NOW + 3600000); r.observations[0].owner_attention_required = true;
  await run(io, r); assert.equal(Object.keys(io.state.active).length, 1);
  assert.doesNotMatch(io.sent.map(mail => mail.text).join("\n"), /^RECOVERED:/m);
});
test("same-hour meaningful change is deferred, remains unacknowledged and sends next hour", async () => {
  const io = memory(); await run(io); assert.equal((await run(io, incident(NOW + 1000, "BROKEN"))).status, "DEFERRED_SAME_HOUR");
  assert.equal(io.sent.length, 1); assert.equal((await run(io, incident(NOW + 3600000, "BROKEN"))).status, "SMTP_ACCEPTED");
});
test("concurrent invocations cannot both reserve or send", async () => {
  const io = memory(), outcomes = await Promise.all([run(io), run(io)]);
  assert.equal(io.sent.length, 1); assert.ok(outcomes.some(x => x.status === "STATE_CONFLICT" || x.status === "DELIVERY_UNRESOLVED"));
});
test("stale read/body/ETag pair fails CAS before SMTP, without an unconditional overwrite", async () => {
  const io = memory(), stale = await io.store.read(); await run(io);
  const out = await run(io, incident(NOW + 3600000, "BROKEN"), { store: { ...io.store, read: async () => stale } });
  assert.equal(out.status, "STATE_CONFLICT"); assert.equal(out.smtp_attempts, 0); assert.equal(io.sent.length, 1);
});
test("late observation cannot overwrite a newer snapshot or generate recovery", async () => {
  const io = memory(); await run(io, incident(NOW + 3600000));
  assert.equal((await run(io, report(), { clock: () => NOW + 7200000 })).status, "STALE_OBSERVATION"); assert.equal(io.sent.length, 1);
});
for (const outcome of ["SMTP_REJECTED", "SMTP_TIMEOUT", "SMTP_OUTCOME_UNKNOWN", "SMTP_NOT_ATTEMPTED"]) test(outcome + " is explicit, durable and never automatically retried", async () => {
  const io = memory(); const out = await run(io, incident(), { send: async () => outcome });
  assert.equal(out.status, outcome); assert.equal(out.owner_attention_required, true); assert.equal(io.state.pending.outcome, outcome);
  const again = await run(io, incident(NOW + 3600000)); assert.equal(again.status, "DELIVERY_UNRESOLVED"); assert.equal(again.smtp_attempts, 0);
});
test("SMTP acceptance followed by failed completion persist retains reservation and never resends", async () => {
  const io = memory(); let calls = 0;
  const store = { ...io.store, write: async (...args) => { if (++calls === 2) throw new Error("OFFLINE_AFTER_SMTP"); return io.store.write(...args); } };
  const out = await run(io, incident(), { store }); assert.equal(out.status, "SMTP_ACCEPTED_STATE_UNCONFIRMED");
  assert.equal(out.smtp_accepted, true); assert.equal(io.state.pending.outcome, "RESERVED");
  assert.equal((await run(io, incident(NOW + 3600000))).status, "DELIVERY_UNRESOLVED"); assert.equal(io.sent.length, 1);
});
test("uncertain reservation write never starts SMTP even if server committed", async () => {
  const io = memory(); const store = { ...io.store, write: async (...args) => { await io.store.write(...args); throw new Error("OFFLINE_LOST_RESPONSE"); } };
  const out = await run(io, incident(), { store }); assert.equal(out.status, "STATE_UNAVAILABLE"); assert.equal(io.sent.length, 0);
  assert.equal((await run(io, incident(NOW + 3600000))).status, "DELIVERY_UNRESOLVED");
});
test("missing credentials, sender authorization or retry guard fail before any I/O", async () => {
  for (const key of ["SCHEDULE_SMTP_USER", "SCHEDULE_SMTP_APP_PASSWORD", "SCHEDULE_SMTP_SENDER_AUTHORIZED", "BLOB_STORE_ID", "VERCEL_OIDC_TOKEN", "VERCEL_BLOB_RETRIES"]) {
    const env = { ...ENV }; delete env[key]; const io = memory(); const out = await run(io, incident(), { env });
    assert.equal(out.status, "CONFIGURATION_REQUIRED", key); assert.equal(out.state_reads, 0); assert.equal(io.sent.length, 0);
  }
  assert.equal(notificationConfiguration({ ...ENV, SCHEDULE_SMTP_USER: "injected\r\nBcc: attacker@example.org" }), "CONFIGURATION_REQUIRED");
});
test("disabled configuration invokes no storage or mail", async () => {
  const io = memory(); const out = await run(io, incident(), { env: { ...ENV, SCHEDULE_NOTIFICATIONS_ENABLED: "false" } });
  assert.equal(out.status, "DISABLED"); assert.equal(out.state_reads, 0); assert.equal(io.sent.length, 0);
});
test("missing state object never silently reinitializes or forgets unresolved delivery history", async () => {
  const io = memory(); const out = await run(io, incident(), { store: { ...io.store,
    read: async () => ({ state: emptyState(), etag: null }) } });
  assert.equal(out.status, "INITIAL_STATE_REQUIRED"); assert.equal(out.state_writes, 0); assert.equal(io.sent.length, 0);
});
test("partial or oversized evidence/state fails closed, never clears incidents", async () => {
  const io = memory(), r = report(); r.observations.pop(); assert.equal((await run(io, r)).status, "STATE_UNAVAILABLE");
  const state = { ...emptyState(), extra: "x".repeat(LIMITS.stateBytes) };
  assert.equal((await run(io, incident(), { store: { ...io.store, read: async () => ({ state, etag: '"old"' }) } })).status, "STATE_UNAVAILABLE");
  assert.equal(io.sent.length, 0);
});
test("private Blob uses cache bypass, matched body ETag, atomic initial create and bounded reads", async () => {
  const calls = []; const sdk = { get: async (path, opts) => { calls.push(["get", path, opts]); return null; },
    put: async (path, body, opts) => { calls.push(["put", path, body, opts]); return { etag: '"next"' }; } };
  const store = createBlobState(ENV, sdk), signal = AbortSignal.timeout(1000); const first = await store.read(signal);
  await store.write(first.state, first.etag, signal); await store.write(first.state, '"current"', signal);
  assert.equal(calls[0][1], STATE_PATH); assert.equal(calls[0][2].access, "private"); assert.equal(calls[0][2].useCache, false);
  assert.equal(calls[1][3].allowOverwrite, false); assert.equal(calls[1][3].ifMatch, undefined);
  assert.equal(calls[2][3].allowOverwrite, true); assert.equal(calls[2][3].ifMatch, '"current"');
  for (const item of calls) assert.equal(item.at(-1).abortSignal, signal);
  const oversized = createBlobState(ENV, { get: async () => ({ statusCode: 200, blob: { etag: '"x"', size: 1 },
    stream: new ReadableStream({ start(c) { c.enqueue(Buffer.alloc(LIMITS.stateBytes + 1)); c.close(); } }) }) });
  await assert.rejects(oversized.read(signal));
});
test("locked Blob SDK wire contract: private cache bypass, ifMatch header, 412 and zero retries (network disabled)", async () => {
  const { MockAgent, setGlobalDispatcher, getGlobalDispatcher } = require("../ops/schedule-liveness/node_modules/undici");
  const original = getGlobalDispatcher(), previousRetries = process.env.VERCEL_BLOB_RETRIES;
  const agent = new MockAgent(); agent.disableNetConnect(); setGlobalDispatcher(agent); process.env.VERCEL_BLOB_RETRIES = "0";
  let puts = 0; const body = JSON.stringify(emptyState());
  agent.get("https://offline.private.blob.vercel-storage.com").intercept({
    path: "/" + STATE_PATH + "?cache=0", method: "GET"
  }).reply(200, body, { headers: { etag: '"wire-v1"', "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) } });
  agent.get("https://vercel.com").intercept({ path: () => true, method: "PUT" }).reply(opts => {
    puts++; const headers = JSON.stringify(opts.headers); assert.match(headers, /x-if-match/); assert.match(headers, /wire-v1/);
    return { statusCode: 412, data: JSON.stringify({ error: { code: "precondition_failed" } }) };
  });
  try {
    const store = createBlobState(ENV), read = await store.read(AbortSignal.timeout(2000));
    assert.equal(read.etag, '"wire-v1"'); assert.deepEqual(read.state, emptyState());
    await assert.rejects(store.write(read.state, read.etag, AbortSignal.timeout(2000)), { code: "STATE_CONFLICT" });
    assert.equal(puts, 1); agent.assertNoPendingInterceptors();
  } finally {
    setGlobalDispatcher(original); await agent.close();
    if (previousRetries === undefined) delete process.env.VERCEL_BLOB_RETRIES; else process.env.VERCEL_BLOB_RETRIES = previousRetries;
  }
});
test("Purelymail is fixed TLS465, no logging/remote content, and rejects recipient overrides", async () => {
  let options, delivered, calls = 0; const sender = createSmtpSender(ENV, { createTransport: opts => { options = opts; return {
    sendMail: async mail => { calls++; delivered = mail; return { accepted: [RECIPIENT], rejected: [], response: "250 accepted" }; }, close() {} }; } });
  const mail = message([{ key: [...PROFILES.keys()][0], kind: "NEW", status: "BROKEN", execution: "COMPLETE_SUCCESS", reasons: [] }], "a".repeat(64), ENV.SCHEDULE_SMTP_USER);
  const signal = AbortSignal.timeout(1000); assert.equal(await sender(mail, signal), "SMTP_ACCEPTED");
  assert.deepEqual([options.host, options.port, options.secure, options.pool, options.debug, options.logger], ["smtp.purelymail.com", 465, true, false, false, false]);
  assert.equal(options.tls.rejectUnauthorized, true); assert.equal(options.tls.minVersion, "TLSv1.2"); assert.equal(delivered.signal, signal);
  for (const unsafe of [{ to: "attacker@example.org" }, { bcc: RECIPIENT }, { subject: "external" }, { attachments: [] }])
    assert.equal(await sender({ ...mail, ...unsafe }, signal), "SMTP_REJECTED");
  assert.equal(calls, 1);
});
test("SMTP rejection, timeout, unknown acceptance and unexpected accepted recipient stay distinct", async () => {
  const mail = message([], "a".repeat(64), ENV.SCHEDULE_SMTP_USER);
  for (const [value, expected] of [[{ responseCode: 550, command: "DATA" }, "SMTP_REJECTED"],
    [{ code: "ETIMEDOUT" }, "SMTP_TIMEOUT"], [{ responseCode: 451, command: "QUIT" }, "SMTP_OUTCOME_UNKNOWN"]]) {
    const sender = createSmtpSender(ENV, { createTransport: () => ({ sendMail: async () => { throw value; }, close() {} }) });
    assert.equal(await sender(mail, AbortSignal.timeout(1000)), expected);
  }
  const sender = createSmtpSender(ENV, { createTransport: () => ({ sendMail: async () => ({ accepted: ["attacker@example.org"], response: "250 accepted" }), close() {} }) });
  assert.equal(await sender(mail, AbortSignal.timeout(1000)), "SMTP_OUTCOME_UNKNOWN");
});
test("SMTP abort is passed into maintained library; pre-aborted send never opens transport", async () => {
  let opened = 0; const mail = message([], "a".repeat(64), ENV.SCHEDULE_SMTP_USER);
  const sender = createSmtpSender(ENV, { createTransport: () => { opened++; return {
    sendMail: async item => { assert.equal(item.signal.aborted, false); throw { code: "ABORT_ERR" }; }, close() {} }; } });
  assert.equal(await sender(mail, AbortSignal.abort()), "SMTP_NOT_ATTEMPTED"); assert.equal(opened, 0);
  assert.equal(await sender(mail, AbortSignal.timeout(1000)), "SMTP_TIMEOUT"); assert.equal(opened, 1);
});
test("runtime SDK context and standalone request header work without an OIDC environment variable", async () => {
  await withRuntimeContext(async contexts => {
    const env = Object.freeze(runtimeEnv()), token = runtimeToken("context"), logs = [], received = [];
    const handler = createHandler({ env, clock: () => NOW, log: x => logs.push(x),
      observeImpl: async () => report(), notifyImpl: async ({ env: scoped }) => {
        received.push(scoped.VERCEL_OIDC_TOKEN); assert.notEqual(scoped, env); return { status: "UNCHANGED" };
      } });
    for (const source of ["context", "request", "matching"]) {
      const req = { method: "GET", url: "/api/liveness", headers: { authorization: "Bearer " + env.CRON_SECRET,
        ...(source !== "context" ? { "x-vercel-oidc-token": token } : {}) } };
      const res = { setHeader() {}, end(body) { this.body = body; } };
      await contexts.run({ headers: source === "request" ? {} : { "x-vercel-oidc-token": token } }, () => handler(req, res));
      assert.equal(res.statusCode, 200, source); assert.ok(!res.body.includes(token));
    }
    assert.deepEqual(received, [token, token, token]); assert.equal(env.VERCEL_OIDC_TOKEN, undefined);
    assert.ok(!logs.join().includes(token));
  });
});
test("missing malformed ambiguous or expired runtime OIDC fails before observation storage or mail", async () => {
  await withRuntimeContext(async contexts => {
    const env = runtimeEnv(), a = runtimeToken("a"), b = runtimeToken("b"); let observed = 0, notified = 0;
    const handler = createHandler({ env, clock: () => NOW, observeImpl: async () => { observed++; return report(); },
      notifyImpl: async () => { notified++; }, log: () => {} });
    const cases = [
      [{}, {}, "RUNTIME_OIDC_MISSING"],
      [{ "x-vercel-oidc-token": "not-a-jwt" }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": "a.a.a" }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": Buffer.from('{"alg":"none"}').toString("base64url") + a.slice(a.indexOf(".")) }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": Buffer.from('{"alg":""}').toString("base64url") + a.slice(a.indexOf(".")) }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": " " + a }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": "x".repeat(16385) }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": runtimeToken("expired", { exp: 1 }) }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": runtimeToken("bad-exp", { exp: "4102444800" }) }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": [a, a] }, {}, "RUNTIME_OIDC_AMBIGUOUS"],
      [{ "x-vercel-oidc-token": a + ", " + b }, {}, "RUNTIME_OIDC_INVALID"],
      [{ "x-vercel-oidc-token": a }, { "x-vercel-oidc-token": b }, "RUNTIME_OIDC_AMBIGUOUS"],
      [{ "x-vercel-oidc-token": a }, {}, "RUNTIME_OIDC_AMBIGUOUS", ["x-vercel-oidc-token", a, "X-Vercel-Oidc-Token", a]]
    ];
    for (const [headers, contextHeaders, reason, rawHeaders] of cases) {
      const req = { method: "GET", url: "/api/liveness", headers: { authorization: "Bearer " + env.CRON_SECRET, ...headers }, rawHeaders };
      const res = { setHeader() {}, end(body) { this.body = body; } };
      await contexts.run({ headers: contextHeaders }, () => handler(req, res));
      assert.equal(res.statusCode, 503); assert.deepEqual(JSON.parse(res.body), { status: "NOTIFICATION_CONFIGURATION_REQUIRED", reason });
      assert.ok(!res.body.includes(a)); assert.ok(!res.body.includes(b));
    }
    assert.equal(observed, 0); assert.equal(notified, 0);
  });
});
test("method path authorization production switches and isolation checks precede runtime OIDC resolution", async () => {
  const key = Symbol.for("@vercel/request-context"), previous = globalThis[key]; let resolutions = 0, calls = 0;
  globalThis[key] = { get: () => { resolutions++; throw Error("OFFLINE_MUST_NOT_RESOLVE"); } };
  try {
    for (const scenario of [ { method: "POST" }, { url: "/api/liveness?extra=1" }, { unauthorized: true },
      { env: { VERCEL_ENV: "preview" } }, { env: { SCHEDULE_LIVENESS_ENABLED: "false" } }, { env: { DATABASE_URL: "OFFLINE_ONLY" } } ]) {
      const env = runtimeEnv(scenario.env), req = { method: scenario.method || "GET", url: scenario.url || "/api/liveness",
        headers: scenario.unauthorized ? {} : { authorization: "Bearer " + env.CRON_SECRET } };
      const res = { setHeader() {}, end() {} };
      await createHandler({ env, observeImpl: async () => { calls++; }, notifyImpl: async () => { calls++; } })(req, res);
      assert.ok([401, 404, 503].includes(res.statusCode));
    }
    assert.equal(resolutions, 0); assert.equal(calls, 0);
    const env = runtimeEnv(), res = { setHeader() {}, end(body) { this.body = body; } };
    await createHandler({ env, observeImpl: async () => { calls++; }, notifyImpl: async () => { calls++; } })({
      method: "GET", url: "/api/liveness", headers: { authorization: "Bearer " + env.CRON_SECRET }
    }, res);
    assert.equal(resolutions, 1); assert.equal(calls, 0);
    assert.equal(JSON.parse(res.body).reason, "RUNTIME_OIDC_INVALID"); assert.ok(!res.body.includes("OFFLINE_MUST_NOT_RESOLVE"));
  } finally { if (previous === undefined) delete globalThis[key]; else globalThis[key] = previous; }
});
test("request-scoped OIDC never falls back to stale environment credentials or leaks between calls", async () => {
  await withRuntimeContext(async contexts => {
    const stale = runtimeToken("stale-env"), env = Object.freeze({ ...runtimeEnv(), VERCEL_OIDC_TOKEN: stale }), tokens = [];
    const handler = createHandler({ env, clock: () => NOW, observeImpl: async () => report(), log: () => {},
      notifyImpl: async ({ env: scoped }) => { await Promise.resolve(); tokens.push(scoped.VERCEL_OIDC_TOKEN); return { status: "UNCHANGED" }; } });
    async function invoke(token) {
      const res = { setHeader() {}, end(body) { this.body = body; } };
      await contexts.run({ headers: token ? { "x-vercel-oidc-token": token } : {} }, () => handler({ method: "GET", url: "/api/liveness",
        headers: { authorization: "Bearer " + env.CRON_SECRET } }, res));
      return res;
    }
    const a = runtimeToken("request-a"), b = runtimeToken("request-b");
    assert.equal((await invoke(a)).statusCode, 200); assert.equal((await invoke(b)).statusCode, 200);
    assert.equal((await invoke()).statusCode, 503); assert.deepEqual(tokens, [a, b]);
    const parallel = await Promise.all([invoke(a), invoke(b)]); assert.ok(parallel.every(x => x.statusCode === 200));
    assert.deepEqual(tokens.slice(2).sort(), [a, b].sort()); assert.equal(env.VERCEL_OIDC_TOKEN, stale);
  });
});
test("the real private Blob SDK uses each runtime request token for GET and conditional PUT without refresh", async () => {
  const { MockAgent, setGlobalDispatcher, getGlobalDispatcher } = require("../ops/schedule-liveness/node_modules/undici");
  const original = getGlobalDispatcher(), previousRetries = process.env.VERCEL_BLOB_RETRIES;
  const agent = new MockAgent(); agent.disableNetConnect(); setGlobalDispatcher(agent); process.env.VERCEL_BLOB_RETRIES = "0";
  try {
    await withRuntimeContext(async contexts => {
      const env = runtimeEnv(), tokens = [runtimeToken("wire-a"), runtimeToken("wire-b")], logs = [];
      for (const token of tokens) {
        agent.get("https://offline.private.blob.vercel-storage.com").intercept({
          path: "/" + STATE_PATH + "?cache=0", method: "GET", headers: { authorization: "Bearer " + token }
        }).reply(200, JSON.stringify(emptyState()), { headers: { etag: '"wire-request"', "content-type": "application/json" } });
        agent.get("https://vercel.com").intercept({ path: () => true, method: "PUT",
          headers: { authorization: "Bearer " + token, "x-if-match": '"wire-request"' }
        }).reply(412, JSON.stringify({ error: { code: "precondition_failed" } }));
      }
      const handler = createHandler({ env, clock: () => NOW, observeImpl: async () => incident(), log: value => logs.push(value) });
      for (const token of tokens) {
        const res = { setHeader() {}, end(body) { this.body = body; } };
        await contexts.run({ headers: { "x-vercel-oidc-token": token } }, () => handler({ method: "GET", url: "/api/liveness",
          headers: { authorization: "Bearer " + env.CRON_SECRET } }, res));
        assert.equal(res.statusCode, 200);
        const notification = JSON.parse(res.body).notification;
        assert.equal(notification.status, "STATE_CONFLICT"); assert.equal(notification.smtp_attempts, 0);
        assert.equal(notification.state_reads, 1); assert.equal(notification.state_writes, 1);
      }
      const denied = runtimeToken("provider-denied");
      agent.get("https://offline.private.blob.vercel-storage.com").intercept({
        path: "/" + STATE_PATH + "?cache=0", method: "GET", headers: { authorization: "Bearer " + denied }
      }).reply(403, "denied");
      const res = { setHeader() {}, end(body) { this.body = body; } };
      await contexts.run({ headers: { "x-vercel-oidc-token": denied } }, () => handler({ method: "GET", url: "/api/liveness",
        headers: { authorization: "Bearer " + env.CRON_SECRET } }, res));
      assert.equal(res.statusCode, 503);
      assert.equal(JSON.parse(res.body).notification.state_writes, 0);
      assert.equal(JSON.parse(res.body).notification.smtp_attempts, 0);
      for (const token of [...tokens, denied]) assert.ok(!logs.join().includes(token));
      agent.assertNoPendingInterceptors();
    });
  } finally {
    setGlobalDispatcher(original); await agent.close();
    if (previousRetries === undefined) delete process.env.VERCEL_BLOB_RETRIES; else process.env.VERCEL_BLOB_RETRIES = previousRetries;
  }
});
test("handler rejects missing notification credentials before GitHub and logs no thrown secret", async () => {
  const secret = "OFFLINE_PRIVATE_EXCEPTION_ONLY"; let observations = 0; const logs = [];
  const env = { ...ENV, CRON_SECRET: "OFFLINE_INVOCATION_SECRET_32_BYTES_ONLY", SCHEDULE_SMTP_APP_PASSWORD: "" };
  const req = { method: "GET", url: "/api/liveness", headers: { authorization: "Bearer " + env.CRON_SECRET,
    "x-vercel-oidc-token": runtimeToken("notification-config") } };
  const res = { setHeader() {}, end(body) { this.body = body; } };
  await createHandler({ env, observeImpl: async () => { observations++; } })(req, res);
  assert.equal(res.statusCode, 503); assert.equal(observations, 0);
  assert.deepEqual(JSON.parse(res.body), { status: "NOTIFICATION_CONFIGURATION_REQUIRED", reason: "NOTIFICATION_CONFIGURATION_INVALID" });
  await createHandler({ env: { ...ENV, CRON_SECRET: env.CRON_SECRET }, clock: () => NOW,
    observeImpl: async () => report(), notifyImpl: async () => { throw new Error(secret); }, log: x => logs.push(x) })(req, res);
  assert.equal(res.statusCode, 503); assert.ok(!logs.join().includes(secret)); assert.ok(!res.body.includes(ENV.SCHEDULE_SMTP_APP_PASSWORD));
});
test("notification deadline, operation counts, state and message sizes are bounded", async () => {
  const io = memory(); assert.equal((await run(io, incident(), { deadline: NOW + 1 })).status, "STATE_UNAVAILABLE"); assert.equal(io.sent.length, 0);
  const out = await run(io); assert.ok(out.state_reads <= LIMITS.maximumReads); assert.ok(out.state_writes <= LIMITS.maximumWrites);
  assert.ok(out.smtp_attempts <= LIMITS.maximumSends); assert.ok(Buffer.byteLength(JSON.stringify(io.state)) <= LIMITS.stateBytes);
  assert.ok(Buffer.byteLength(io.sent[0].text) <= LIMITS.messageBytes);
  assert.ok(28000 + LIMITS.notificationMs < LIMITS.handlerMs && LIMITS.handlerMs < 45000);
});
