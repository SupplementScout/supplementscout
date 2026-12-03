/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";
const { timingSafeEqual } = require("node:crypto");
const { observe } = require("../lib/observe");
const { notify, notificationConfiguration, LIMITS } = require("../lib/notifications");
function createHandler({ env = process.env, observeImpl = observe, notifyImpl = notify, clock = Date.now, log = console.log } = {}) {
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
    if (env.SCHEDULE_LIVENESS_ENABLED !== "true" || env.VERCEL_ENV !== "production") return send(503, { status: "DISABLED" });
    const unsafe = Object.entries(env).some(([key, value]) => value &&
      /SUPABASE|DATABASE|POSTGRES|^PG(HOST|USER|PASSWORD)|APPROVER|EXECUTOR|EBAY_CLIENT|ADMIN_TOKEN|ADMIN_SESSION|AUTOMATION_REVIEW_GITHUB_TOKEN|SOURCE_URL|FEED_URL/i.test(key));
    if (unsafe) return send(503, { status: "ENVIRONMENT_ISOLATION_FAILED" });
    if (notificationConfiguration(env) === "CONFIGURATION_REQUIRED") return send(503, { status: "NOTIFICATION_CONFIGURATION_REQUIRED" });
    try {
      const report = await observeImpl({ env });
      if (env.SCHEDULE_NOTIFICATIONS_ENABLED === "true") report.notification = await notifyImpl({ report, env, clock, deadline });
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
