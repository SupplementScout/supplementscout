"use strict";

const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { assessScheduleRecovery, readScheduleEvidence, recoveryChecks } = require("../ops/schedule-liveness/lib/recovery-policy");
const config = require("../config/automation-reliability-watchdog.json");
const runFile = promisify(execFile);

async function readGitHub(endpoint) {
  const { stdout } = await runFile("gh", ["api", endpoint, "--method", "GET",
    "-H", "X-GitHub-Api-Version: 2026-03-10"], { timeout: 12000, maxBuffer: 2 * 1024 * 1024, windowsHide: true });
  return JSON.parse(stdout);
}

async function main() {
  const assessments = await Promise.all(recoveryChecks(config).map(async check => {
    try {
      return assessScheduleRecovery(check, await readScheduleEvidence(check, readGitHub));
    } catch {
      return { workflow: check.workflow, decision: "HOLD_METADATA_UNAVAILABLE", dispatch_allowed: false };
    }
  }));
  console.log(JSON.stringify({ mode: "dry-run", assessed_at: new Date().toISOString(), assessments }, null, 2));
  if (assessments.some(row => /^HOLD_(?:INCOMPLETE|UNBOUND|METADATA)/.test(row.decision))) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { assessScheduleRecovery, readScheduleEvidence, recoveryChecks };
