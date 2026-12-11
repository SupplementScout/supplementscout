const fs = require("node:fs");

function scheduledExecutionAllowed(policy, args, env = process.env, readEvent = fs.readFileSync) {
  if (!policy || env[policy.gate] !== "true" || args.target !== "production" || args.mode !== "apply"
    || !args.isolateUnsafe || args.scopeSegment || args.manualConfirmation
    || env.GITHUB_ACTIONS !== "true" || env.GITHUB_EVENT_NAME !== "schedule" || env.GITHUB_REF !== "refs/heads/main"
    || env.GITHUB_REPOSITORY !== "SupplementScout/supplementscout" || env.GITHUB_WORKFLOW_REF !== policy.workflow_ref
    || env.GITHUB_JOB !== policy.job || env.GITHUB_RUN_ATTEMPT !== "1" || !/^[1-9]\d*$/.test(env.GITHUB_RUN_ID || "")
    || !/^[a-f0-9]{40}$/.test(env.GITHUB_SHA || "") || !env.GITHUB_EVENT_PATH) return false;
  return JSON.parse(readEvent(env.GITHUB_EVENT_PATH, "utf8")).schedule === policy.cron;
}

function scheduledRowGroups(segmentNames, manifest, rows) {
  const scopes = new Map();
  if (new Set(segmentNames).size !== segmentNames.length
    || Object.keys(manifest.scope_segments || {}).length !== segmentNames.length)
    throw new Error("Scheduled refresh segment configuration differs from the manifest");
  for (const segment of segmentNames) {
    const ids = manifest.scope_segments[segment];
    if (!Array.isArray(ids) || !ids.length) throw new Error("Scheduled refresh segment is empty");
    for (const offerId of ids.map(String)) {
      if (scopes.has(offerId)) throw new Error("Scheduled refresh segments overlap");
      scopes.set(offerId, segment);
    }
  }
  if (scopes.size !== manifest.rows.length || manifest.rows.some(row => !scopes.has(String(row.offer_id)))
    || rows.some(row => !scopes.has(String(row.offer_id))))
    throw new Error("Scheduled refresh segments do not cover the exact manifest");
  return segmentNames.map(segment => ({ segment, rows: rows.filter(row => scopes.get(String(row.offer_id)) === segment) }));
}

module.exports = { scheduledExecutionAllowed, scheduledRowGroups };
