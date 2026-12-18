/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";
const { createPrivateKey, sign } = require("node:crypto");
const REPOSITORY = "SupplementScout/supplementscout";
const ORIGIN = "https://api.github.com";
const LIMITS = Object.freeze({ requests: 71, bytes: 8 * 1024 * 1024, responseBytes: 1024 * 1024, durationMs: 28000, httpMs: 5000 });
function fail(code) { const error = new Error(code); error.code = code; throw error; }
function appJwt(appId, privateKey, now, signer = sign) {
  if (!/^[A-Za-z0-9_]+$/.test(appId || "")) fail("AUTH_CONFIGURATION_INVALID");
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const issued = Math.floor(now / 1000) - 60;
  const input = encode({ alg: "RS256", typ: "JWT" }) + "." + encode({ iat: issued, exp: issued + 600, iss: appId });
  return input + "." + signer("RSA-SHA256", Buffer.from(input), createPrivateKey(privateKey)).toString("base64url");
}
function createGithubMetadataClient({ workflows, admissionRunId, fetchImpl = fetch, clock = Date.now, limits = {} }) {
  const cap = Object.fromEntries(Object.entries(LIMITS).map(([key, value]) => [key, Math.min(value, limits[key] ?? value)]));
  if (Object.values(cap).some(value => !Number.isInteger(value) || value <= 0)) fail("LIMIT_CONFIGURATION_INVALID");
  const started = clock(), names = new Set(workflows), runs = new Set(), definitions = new Set();
  const state = { requests: 0, bytes: 0, stop: null, retry_after_seconds: null };
  let token;
  function allowRun(run, workflow) {
    if (!names.has(workflow) || !/^\d+$/.test(String(run.id)) || !/^[a-f0-9]{40}$/.test(run.head_sha || "")) fail("METADATA_INVALID");
    runs.add(String(run.id)); definitions.add(workflow + ":" + run.head_sha);
  }
  function allowed(url, method, installationId) {
    if (url.origin !== ORIGIN || url.username || url.password || url.hash) return false;
    if (method === "POST") return /^\d+$/.test(installationId || "") && url.href === ORIGIN + "/app/installations/" + installationId + "/access_tokens";
    if (method !== "GET") return false;
    const prefix = "/repos/" + REPOSITORY + "/";
    if (!url.pathname.startsWith(prefix)) return false;
    const p = url.pathname.slice(prefix.length), q = url.searchParams;
    if (new Set(q.keys()).size !== [...q.keys()].length) return false;
    if (typeof admissionRunId === "string" && /^[1-9]\d{0,18}$/.test(admissionRunId)
      && p === `actions/runs/${admissionRunId}` && !url.search) return true;
    const history = /^actions\/workflows\/([^/]+)\/runs$/.exec(p);
    if (history) return names.has(decodeURIComponent(history[1]))
      && [...q.keys()].every(k => ["event","branch","created","per_page","page","watchdog_snapshot"].includes(k))
      && q.get("event") === "schedule" && q.get("branch") === "main"
      && /^[12]$/.test(q.get("page")) && /^[1-5]$/.test(q.get("per_page"))
      && (!q.has("created") || (/^>=/.test(q.get("created")) && Number.isFinite(Date.parse(q.get("created").slice(2)))))
      && (!q.has("watchdog_snapshot") || /^[A-Za-z0-9_.:-]{1,100}$/.test(q.get("watchdog_snapshot")));
    const jobs = /^actions\/runs\/(\d+)\/jobs$/.exec(p);
    if (jobs) return runs.has(jobs[1]) && [...q.keys()].every(k => ["per_page","page"].includes(k))
      && q.get("per_page") === "100" && /^[12]$/.test(q.get("page"));
    const definition = /^contents\/\.github\/workflows\/([^/]+)$/.exec(p);
    return !!definition && definitions.has(decodeURIComponent(definition[1]) + ":" + q.get("ref"))
      && [...q.keys()].length === 1 && q.has("ref");
  }
  async function request(rawUrl, { method = "GET", bearer = token, body, installationId } = {}) {
    const url = new URL(rawUrl);
    if (!allowed(url, method, installationId)) fail("ENDPOINT_NOT_ALLOWED");
    if (state.stop) fail(state.stop);
    if (state.requests >= cap.requests) fail("REQUEST_BUDGET_EXHAUSTED");
    const remaining = cap.durationMs - (clock() - started);
    if (remaining <= 0) { state.stop = "OBSERVATION_TIMEOUT"; fail(state.stop); }
    state.requests++;
    const controller = new AbortController();
    let timer;
    try {
      return await Promise.race([
        (async () => {
          const response = await fetchImpl(url.href, {
            method, redirect: "error", cache: "no-store", signal: controller.signal,
            headers: { accept: "application/vnd.github+json", authorization: "Bearer " + bearer,
              "x-github-api-version": "2026-03-10", "user-agent": "SupplementScout-Schedule-Liveness/1",
              ...(body ? { "content-type": "application/json" } : {}) },
            ...(body ? { body: JSON.stringify(body) } : {})
          });
          const retry = response.headers.get("retry-after");
          const exhausted = response.headers.get("x-ratelimit-remaining") === "0";
          if (retry || exhausted || response.status === 429) {
            state.stop = "RATE_LIMITED";
            if (retry) {
              const seconds = /^\d+$/.test(retry) ? Number(retry) : Math.ceil((Date.parse(retry) - clock()) / 1000);
              state.retry_after_seconds = Number.isFinite(seconds) ? Math.max(0, seconds) : null;
            }
          }
          if (!response.ok) { state.stop ||= "GITHUB_HTTP_" + response.status; fail(state.stop); }
          if (response.headers.get("content-length") && Number(response.headers.get("content-length")) > cap.responseBytes) { state.stop = "RESPONSE_SIZE_EXCEEDED"; fail(state.stop); }
          if (!response.body) fail("RESPONSE_INCOMPLETE");
          const reader = response.body.getReader(), chunks = [];
          let size = 0;
          try {
            while (true) {
              const { done, value } = await reader.read(); if (done) break;
              size += value.byteLength; state.bytes += value.byteLength;
              if (size > cap.responseBytes || state.bytes > cap.bytes) { state.stop = "RESPONSE_SIZE_EXCEEDED"; fail(state.stop); }
              chunks.push(Buffer.from(value));
            }
          } finally { reader.cancel().catch(() => {}); }
          let parsed;
          try { parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { fail("RESPONSE_INVALID_JSON"); }
          if (method === "GET" && url.pathname.endsWith("/runs")) {
            if (!Array.isArray(parsed.workflow_runs) || !Number.isInteger(parsed.total_count)
              || parsed.total_count < parsed.workflow_runs.length || parsed.workflow_runs.length > Number(url.searchParams.get("per_page"))
              || (!parsed.workflow_runs.length && parsed.total_count > 0)) fail("HISTORY_INCOMPLETE");
          }
          return parsed;
        })(),
        new Promise((_, reject) => { timer = setTimeout(() => {
          state.stop = "HTTP_TIMEOUT"; controller.abort(); const error = new Error(state.stop); error.code = state.stop; reject(error);
        }, Math.min(cap.httpMs, remaining)); })
      ]);
    } catch (error) {
      if (error.code) throw error;
      state.stop = "NETWORK_FAILURE"; fail(state.stop);
    } finally { clearTimeout(timer); controller.abort(); }
  }
  return {
    allowRun,
    async authenticate(env, jwtProvider = appJwt) {
      try {
        const id = env.SCHEDULE_GITHUB_INSTALLATION_ID;
        if (!/^\d+$/.test(id || "")) fail("AUTH_CONFIGURATION_INVALID");
        const jwt = jwtProvider(env.SCHEDULE_GITHUB_APP_ID, env.SCHEDULE_GITHUB_APP_PRIVATE_KEY, clock());
        const result = await request(ORIGIN + "/app/installations/" + id + "/access_tokens", {
          method: "POST", bearer: jwt, installationId: id,
          body: { repositories: ["supplementscout"], permissions: { actions: "read", contents: "read" } }
        });
        const permissions = result.permissions || {};
        if (permissions.actions !== "read" || permissions.contents !== "read"
          || Object.entries(permissions).some(([key, value]) => !["actions","contents","metadata"].includes(key) || value !== "read")
          || result.repositories?.length !== 1 || result.repositories[0].full_name !== REPOSITORY
          || typeof result.token !== "string" || !result.token
          || Date.parse(result.expires_at) <= clock() || Date.parse(result.expires_at) > clock() + 65 * 60 * 1000
          || !Number.isFinite(Date.parse(result.expires_at))) fail("AUTH_SCOPE_INVALID");
        token = result.token;
      } catch (error) {
        if (!error.code) fail("AUTHENTICATION_FAILED"); throw error;
      }
    },
    async fetchJson(url) { if (!token) fail("AUTHENTICATION_REQUIRED"); return request(url); },
    metrics() { return { http_requests: state.requests, response_bytes: state.bytes, elapsed_ms: Math.max(0, clock() - started), maximum_http_requests: cap.requests, retry_after_seconds: state.retry_after_seconds }; }
  };
}
module.exports = { REPOSITORY, LIMITS, appJwt, createGithubMetadataClient };
