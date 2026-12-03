/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";
// Build Output API: explicit small runtime closure, never npm install/build the shopping application.
const fs = require("node:fs");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const { gzipSync } = require("node:zlib");
const ROOT = path.resolve(__dirname, "../..");
const FILES = Object.freeze([
  "ops/schedule-liveness/api/liveness.js", "ops/schedule-liveness/lib/observe.js",
  "ops/schedule-liveness/lib/notifications.js",
  "ops/schedule-liveness/lib/github-metadata.js", "scripts/lib/automation-schedule-liveness.js",
  "config/automation-reliability-watchdog.json"
]);
function build(output = path.join(__dirname, ".vercel/output")) {
  const start = performance.now();
  const target = path.resolve(output), permitted = path.resolve(ROOT);
  if (!target.startsWith(permitted + path.sep)) throw new Error("Build output must stay inside workspace");
  const func = path.join(target, "functions/api/liveness.func");
  // Do not delete directories or touch a linked Vercel project.
  fs.mkdirSync(func, { recursive: true });
  let bytes = 0, gzip = 0;
  for (const file of FILES) {
    const body = fs.readFileSync(path.join(ROOT, file));
    const dest = path.join(func, file); fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, body); bytes += body.length; gzip += gzipSync(body).length;
  }
  // Only the standalone package's locked production dependency tree; never the shopping node_modules.
  const lock = JSON.parse(fs.readFileSync(path.join(__dirname, "package-lock.json"), "utf8"));
  const dependencies = Object.keys(lock.packages).filter(file => file.startsWith("node_modules/"));
  for (const file of dependencies) {
    if (lock.packages[file].dev || lock.packages[file].link || file.includes("..")) throw new Error("Unexpected operational dependency");
    fs.cpSync(path.join(__dirname, file), path.join(func, "ops/schedule-liveness", file), { recursive: true });
  }
  const functionConfig = { runtime: "nodejs22.x", handler: "ops/schedule-liveness/api/liveness.js",
    launcherType: "Nodejs", memory: 2048, maxDuration: 45, environment: {
      SCHEDULE_LIVENESS_ENABLED: "false", SCHEDULE_NOTIFICATIONS_ENABLED: "false", VERCEL_BLOB_RETRIES: "0" } };
  fs.writeFileSync(path.join(func, ".vc-config.json"), JSON.stringify(functionConfig));
  fs.writeFileSync(path.join(target, "config.json"), JSON.stringify({ version: 3, crons: [] }));
  return { files: FILES.length, source_bytes: bytes, separately_gzipped_bytes: gzip,
    external_runtime_dependencies: dependencies.length, direct_runtime_dependencies: Object.keys(lock.packages[""].dependencies),
    build_ms: performance.now() - start, output: target };
}
if (require.main === module) console.log(JSON.stringify(build()));
module.exports = { build, FILES };
