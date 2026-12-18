"use strict";

const { appendFileSync } = require("node:fs");

const ENDPOINT = "https://supplementscout-schedule-liveness.vercel.app/api/recovery-admission";
const AUDIENCE = "urn:supplementscout:schedule-recovery-admission";
const SKIP = new Set(["SLOT_ALREADY_ADMITTED", "EXECUTION_COOLDOWN", "RUN_ALREADY_ADMITTED", "NATIVE_RUN_OUTSIDE_SLOT",
  "ADMISSION_LOST_RACE", "RECOVERY_STILL_RUNNING", "NATIVE_RUN_OVERLAPPED_RECOVERY"]);

async function main(env = process.env, fetchImpl = fetch) {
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

  const response = await fetchImpl(ENDPOINT, { method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000),
    headers: { authorization: `Bearer ${value}`,
      ...(env.RECOVERY_INTENT ? { "x-schedule-recovery-intent": env.RECOVERY_INTENT } : {}),
      ...(env.RECOVERY_REVIEW_REQUEST_ID ? { "x-schedule-review-request": env.RECOVERY_REVIEW_REQUEST_ID } : {}),
    } });
  const { status } = await response.json();
  const admitted = response.status === 200 && status === "EXECUTION_RESERVED";
  if (!admitted && !(response.status === 409 && SKIP.has(status))) throw new Error("Admission service did not confirm a decision");
  appendFileSync(env.GITHUB_OUTPUT, `admitted=${admitted}\n`);
  console.log(`Schedule execution admission ${status}`);
}

if (require.main === module) main().catch(() => { console.error("Schedule execution admission unavailable"); process.exitCode = 1; });
