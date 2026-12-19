"use strict";

const { appendFileSync } = require("node:fs");
const { setTimeout: delay } = require("node:timers/promises");

const ENDPOINT = "https://supplementscout-schedule-liveness.vercel.app/api/recovery-admission";
const AUDIENCE = "urn:supplementscout:schedule-recovery-admission";
const SKIP = new Set(["SLOT_ALREADY_ADMITTED", "EXECUTION_COOLDOWN", "RUN_ALREADY_ADMITTED", "NATIVE_RUN_OUTSIDE_SLOT",
  "ADMISSION_LOST_RACE", "RECOVERY_STILL_RUNNING", "NATIVE_RUN_OVERLAPPED_RECOVERY"]);

async function main(env = process.env, fetchImpl = fetch, wait = delay) {
  const issuer = new URL(env.ACTIONS_ID_TOKEN_REQUEST_URL);
  if (issuer.protocol !== "https:" || !issuer.hostname.endsWith(".actions.githubusercontent.com") || issuer.port
    || issuer.username || issuer.password || !env.ACTIONS_ID_TOKEN_REQUEST_TOKEN || !env.GITHUB_OUTPUT) {
    throw new Error("GitHub Actions OIDC unavailable");
  }
  issuer.searchParams.set("audience", AUDIENCE);
  const tokenResponse = await fetchImpl(issuer, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!tokenResponse.ok) throw new Error("GitHub Actions OIDC request rejected");
  const { value } = await tokenResponse.json();
  if (typeof value !== "string" || value.length > 8000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("GitHub Actions OIDC response invalid");
  }

  const headers = {
    authorization: `Bearer ${value}`,
    ...(env.RECOVERY_INTENT ? { "x-schedule-recovery-intent": env.RECOVERY_INTENT } : {}),
    ...(env.RECOVERY_REVIEW_REQUEST_ID ? { "x-schedule-review-request": env.RECOVERY_REVIEW_REQUEST_ID } : {}),
  };
  async function requestAdmission() {
    const response = await fetchImpl(ENDPOINT, { method: "POST", redirect: "error", cache: "no-store",
      headers, signal: AbortSignal.timeout(20000) });
    const { status, review_queue_batch: batch, review_queue_admission_only: admissionOnly } = await response.json();
    return { httpStatus: response.status, status, batch, admissionOnly };
  }
  let decision = await requestAdmission();
  if (env.RECOVERY_INTENT && decision.httpStatus === 409 && decision.status === "RECOVERY_DISPATCH_RECEIPT_PENDING") {
    // This response confirms the first call did not reserve execution.
    await wait(2500);
    decision = await requestAdmission();
  }
  const { httpStatus, status, batch, admissionOnly } = decision;
  const admitted = httpStatus === 200 && status === "EXECUTION_RESERVED";
  if (!admitted && !(httpStatus === 409 && SKIP.has(status))) throw new Error("Admission service did not confirm a decision");
  const reviewBatch = admitted && batch === true && admissionOnly !== true && Boolean(env.RECOVERY_INTENT) && !env.RECOVERY_REVIEW_REQUEST_ID;
  appendFileSync(env.GITHUB_OUTPUT, `admitted=${admitted}\nreview_queue_batch=${reviewBatch}\n`);
  console.log(`Schedule execution admission ${status}${admitted && admissionOnly === true ? " (admission-only)" : ""}`);
}

if (require.main === module) main().catch(() => { console.error("Schedule execution admission unavailable"); process.exitCode = 1; });
module.exports = { main };
