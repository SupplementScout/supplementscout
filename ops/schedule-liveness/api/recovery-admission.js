/* eslint-disable @typescript-eslint/no-require-imports */
"use strict";

const { createRemoteJWKSet, jwtVerify } = require("jose");
const { REPOSITORY, REVIEW_QUEUE_WORKFLOW, recoveryMode, RECOVERY_ACTIVE_STATUSES, createGithubMetadataClient } = require("../lib/github-metadata");
const { RECOVERY_WORKFLOWS, supportsExecutionEvent, createAdmissionStore, reserveScheduleAdmission } = require("../lib/recovery-admission");

const REPOSITORY_ID = "1281207295";
const OWNER_ID = "297128645";
const REF = "refs/heads/main";
const ISSUER = "https://token.actions.githubusercontent.com";
const AUDIENCE = "urn:supplementscout:schedule-recovery-admission";
const SCOPED_SUBJECTS = new Set([
  `repo:${REPOSITORY}:ref:${REF}`,
  `repo:SupplementScout@${OWNER_ID}/supplementscout@${REPOSITORY_ID}:ref:${REF}`,
]);
const JWKS = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`), { timeoutDuration: 3000 });

async function verifyGitHubSignature(token, now, keys = JWKS) {
  const verified = await jwtVerify(token, keys, { issuer: ISSUER, audience: AUDIENCE, algorithms: ["RS256"],
    currentDate: new Date(now), maxTokenAge: "5m", requiredClaims: ["exp", "iat", "sub"] });
  return verified.payload;
}

async function readRun(env, workflow, runId, clock) {
  const client = createGithubMetadataClient({ workflows: [workflow], admissionRunId: runId, clock,
    limits: { requests: 2, bytes: 64 * 1024, responseBytes: 32 * 1024, durationMs: 6000, httpMs: 3000 } });
  await client.authenticate(env);
  return client.fetchJson(`https://api.github.com/repos/${REPOSITORY}/actions/runs/${runId}`);
}

function matchesWorkflowRun(run, workflow, runId, event) {
  return String(run?.id) === runId && run.event === event && run.run_attempt === 1
    && String(run.head_repository?.id) === REPOSITORY_ID && run.head_branch === "main"
    && run.path === `.github/workflows/${workflow}`;
}

function createAdmissionHandler({ env = process.env, verify = verifyGitHubSignature, read = readRun,
  store = createAdmissionStore, admit = reserveScheduleAdmission, clock = Date.now, log = console.log } = {}) {
  return async function handle(request, response) {
    response.setHeader("cache-control", "no-store");
    response.setHeader("content-type", "application/json; charset=utf-8");
    function send(code, status, batchMode) {
      response.statusCode = code;
      response.end(JSON.stringify({ status,
        ...(batchMode === "live" ? { review_queue_batch: true } : {}),
        ...(batchMode === "admission-only" ? { review_queue_admission_only: true } : {}),
      }));
    }
    if (request.method !== "POST" || request.url !== "/api/recovery-admission"
      || env.VERCEL_ENV !== "production" || env.SCHEDULE_ADMISSION_ENABLED !== "true") return send(404, "NOT_FOUND");

    const authorization = request.headers?.authorization;
    if (typeof authorization !== "string" || authorization.length > 8192
      || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authorization)) return send(401, "UNAUTHORIZED");
    let claims;
    try { claims = await verify(authorization.slice(7), clock()); }
    catch { return send(401, "UNAUTHORIZED"); }

    const workflow = RECOVERY_WORKFLOWS.find(name => claims.workflow_ref === `${REPOSITORY}/.github/workflows/${name}@${REF}`);
    const admissionWorkflow = `${REPOSITORY}/.github/workflows/schedule-recovery-admission.yml@`;
    const dispatchId = request.headers?.["x-schedule-recovery-intent"];
    const requestId = request.headers?.["x-schedule-review-request"];
    const kind = claims.event_name;
    if (!workflow || !supportsExecutionEvent(workflow, kind) || !SCOPED_SUBJECTS.has(claims.sub)
      || ![admissionWorkflow + REF, admissionWorkflow + claims.sha].includes(claims.job_workflow_ref)
      || claims.repository !== REPOSITORY || claims.repository_id !== REPOSITORY_ID || claims.repository_owner_id !== OWNER_ID
      || claims.ref !== REF || claims.ref_type !== "branch" || claims.runner_environment !== "github-hosted"
      || claims.run_attempt !== "1" || typeof claims.run_id !== "string" || !/^[1-9]\d{0,18}$/.test(claims.run_id)
      || typeof claims.sha !== "string" || !/^[a-f0-9]{40}$/.test(claims.sha)
      || (kind === "workflow_dispatch" ? typeof dispatchId !== "string" : dispatchId !== undefined)) return send(403, "UNAUTHORIZED_WORKFLOW");

    const batchRecovery = workflow === REVIEW_QUEUE_WORKFLOW && kind === "workflow_dispatch" && requestId === undefined;
    const mode = batchRecovery ? recoveryMode(env, workflow) : null;
    if (batchRecovery && !mode) return send(403, "REVIEW_QUEUE_RECOVERY_DISABLED");

    const oidcToken = request.headers?.["x-vercel-oidc-token"];
    if (typeof oidcToken !== "string" || oidcToken.length > 16384
      || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(oidcToken)) return send(503, "RUNTIME_OIDC_REQUIRED");

    try {
      const run = await read(env, workflow, claims.run_id, clock);
      if (!matchesWorkflowRun(run, workflow, claims.run_id, kind) || run.head_sha !== claims.sha
        || run.status !== "in_progress") return send(409, "RUN_METADATA_MISMATCH");

      const result = await admit(workflow, { kind, runId: claims.run_id, createdAt: Date.parse(run.created_at), dispatchId, requestId,
        ...(batchRecovery ? { batchRecovery: true } : {}) }, {
        store: store(workflow, { ...env, VERCEL_OIDC_TOKEN: oidcToken }), clock,
        async readRecoveryCompletion(runId) {
          const recovery = await read(env, workflow, runId, clock);
          if (!matchesWorkflowRun(recovery, workflow, runId, "workflow_dispatch")) throw new Error("RECOVERY_RUN_METADATA_MISMATCH");
          if (RECOVERY_ACTIVE_STATUSES.includes(recovery.status)) return null;
          if (recovery.status !== "completed") throw new Error("RECOVERY_RUN_STATUS_UNKNOWN");
          return Date.parse(recovery.updated_at);
        },
      });
      log(JSON.stringify({ workflow, event: kind, run_id: claims.run_id, admission: result.status }));
      const admitted = result.status === "EXECUTION_RESERVED";
      const batchMode = admitted && batchRecovery && result.record?.batchRecovery === true
        ? (result.record.admissionOnly === true ? "admission-only" : mode) : null;
      return send(admitted ? 200 : 409, result.status, batchMode);
    } catch { return send(503, "ADMISSION_UNAVAILABLE"); }
  };
}

module.exports = createAdmissionHandler();
module.exports.createAdmissionHandler = createAdmissionHandler;
module.exports.verifyGitHubSignature = verifyGitHubSignature;
module.exports.AUDIENCE = AUDIENCE;
