/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";
const { timingSafeEqual } = require("node:crypto");
const { observe } = require("../lib/observe");
const { notify, notificationConfigurationIssue, LIMITS } = require("../lib/notifications");
const { WATCHDOG_WORKFLOW, REVIEW_QUEUE_WORKFLOW, RECOVERY_FLAGS } = require("../lib/github-metadata");
const { recoverWatchdog, recoverReviewQueue, coversWatchdogGap, coversReviewQueueGap } = require("../lib/watchdog-recovery");
function createHandler({ env = process.env, observeImpl = observe, notifyImpl = notify, recoverImpl = recoverWatchdog,
  recoverReviewQueueImpl = recoverReviewQueue, clock = Date.now, log = console.log } = {}) {
  const recovery = [
    { workflow: WATCHDOG_WORKFLOW, run: recoverImpl, field: "watchdog_recovery", unavailable: "WATCHDOG_RECOVERY_EVIDENCE_UNAVAILABLE" },
    { workflow: REVIEW_QUEUE_WORKFLOW, run: recoverReviewQueueImpl, field: "review_queue_recovery", unavailable: "REVIEW_QUEUE_RECOVERY_EVIDENCE_UNAVAILABLE" },
  ];
  return async function handler(req, res) {
    const deadline = clock() + LIMITS.handlerMs;
    res.setHeader("cache-control", "no-store");
    res.setHeader("content-type", "application/json; charset=utf-8");
    function send(status, body) { res.statusCode = status; res.end(JSON.stringify(body)); }
    if (req.method !== "GET" || req.url !== "/api/liveness") return send(404, { status: "NOT_FOUND" });
    const expected = env.CRON_SECRET;
    const supplied = req.headers?.authorization;
    if (!expected || expected.length < 32 || typeof supplied !== "string") return send(401, { status: "UNAUTHORIZED" });
    const a = Buffer.from("Bearer " + expected), b = Buffer.from(supplied);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return send(401, { status: "UNAUTHORIZED" });
    function reject(status, reason, check) {
      const diagnostic = reason ? { status, reason } : { status };
      log(JSON.stringify({ stage: "SCHEDULE_LIVENESS_PREFLIGHT", ...diagnostic, ...(check ? { check } : {}) }));
      return send(503, diagnostic);
    }
    if (env.SCHEDULE_LIVENESS_ENABLED !== "true" || env.VERCEL_ENV !== "production") return reject("DISABLED");
    const unsafe = Object.entries(env).some(([key, value]) => value &&
      /SUPABASE|DATABASE|POSTGRES|^PG(HOST|USER|PASSWORD)|APPROVER|EXECUTOR|EBAY_CLIENT|ADMIN_TOKEN|ADMIN_SESSION|AUTOMATION_REVIEW_GITHUB_TOKEN|SOURCE_URL|FEED_URL/i.test(key));
    if (unsafe) return reject("ENVIRONMENT_ISOLATION_FAILED");
    let notificationEnv = env;
    if (env.SCHEDULE_NOTIFICATIONS_ENABLED === "true") {
      const name = "x-vercel-oidc-token";
      let contextToken;
      try { contextToken = require("@vercel/oidc").getContext().headers?.[name]; } catch {
        return reject("NOTIFICATION_CONFIGURATION_REQUIRED", "RUNTIME_OIDC_INVALID");
      }
      const requestToken = req.headers?.[name];
      const duplicate = Array.isArray(req.rawHeaders) && req.rawHeaders.filter((value, i) =>
        i % 2 === 0 && typeof value === "string" && value.toLowerCase() === name).length > 1;
      if (duplicate || Array.isArray(contextToken) || Array.isArray(requestToken)
        || (contextToken !== undefined && requestToken !== undefined && contextToken !== requestToken))
        return reject("NOTIFICATION_CONFIGURATION_REQUIRED", "RUNTIME_OIDC_AMBIGUOUS");
      // The SDK context is request-local; standalone Node handlers also expose the platform header on req.
      // Never use the async refresh/CLI resolver or an environment fallback for runtime authentication.
      const token = contextToken === undefined ? requestToken : contextToken;
      if (token === undefined) return reject("NOTIFICATION_CONFIGURATION_REQUIRED", "RUNTIME_OIDC_MISSING");
      try {
        if (typeof token !== "string" || token.length > 16 * 1024 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw new Error();
        const { decodeProtectedHeader, decodeJwt } = require("jose");
        const header = decodeProtectedHeader(token), claims = decodeJwt(token);
        if (typeof header.alg !== "string" || !header.alg || header.alg === "none" || !Number.isFinite(claims.exp) || claims.exp * 1000 <= clock()) throw new Error();
      } catch {
        return reject("NOTIFICATION_CONFIGURATION_REQUIRED", "RUNTIME_OIDC_INVALID");
      }
      // Shape/expiry checks do not grant access: Blob validates signature, issuer and isolated-store authorization.
      notificationEnv = { ...env, VERCEL_OIDC_TOKEN: token };
      const issue = notificationConfigurationIssue(notificationEnv);
      if (issue) return reject("NOTIFICATION_CONFIGURATION_REQUIRED", "NOTIFICATION_CONFIGURATION_INVALID", issue);
    }
    try {
      const report = await observeImpl({ env });
      for (const { field } of recovery) delete report[field];
      if (env.SCHEDULE_NOTIFICATIONS_ENABLED === "true") {
        if (env.SCHEDULE_ADMISSION_ENABLED === "true") {
          await Promise.all(recovery.filter(({ workflow }) => env[RECOVERY_FLAGS[workflow]] === "true"
            && report.observations?.some(row => row.workflow === workflow && row.status === "BROKEN"))
            .map(async ({ run, field, unavailable }) => {
              try {
                report[field] = await run({ env: notificationEnv, clock, deadline: deadline - LIMITS.notificationMs });
              } catch {
                report[field] = { status: unavailable };
              }
            }));
        }
        report.notification = await notifyImpl({
          report, env: notificationEnv, clock, deadline,
          coveredWatchdogGap: coversWatchdogGap(report.watchdog_recovery),
          coveredReviewQueueGap: coversReviewQueueGap(report.review_queue_recovery),
        });
      }
      const body = JSON.stringify(report);
      if (Buffer.byteLength(body) > 16 * 1024) return send(503, { status: "REPORT_SIZE_EXCEEDED" });
      log(body); // One bounded report; no raw responses, token or delivered-notification claim.
      res.statusCode = report.notification?.owner_attention_required ? 503 : 200; res.end(body);
    } catch {
      const report = { schema_version: 1, status: "UNKNOWN", owner_attention_required: true,
        reasons: ["MONITORING_FAILURE"], notification: { delivered: false, channel: "NOT_CONFIGURED" } };
      log(JSON.stringify(report)); return send(503, report);
    }
  };
}
module.exports = createHandler();
module.exports.createHandler = createHandler;
