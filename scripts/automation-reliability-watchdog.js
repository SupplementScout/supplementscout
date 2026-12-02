const { MEMBERSHIP, assertArtifactMembership } = require("./lib/ebay-membership");
const { MAXIMUM_CURRENT_OFFER_AGE_HOURS } = require("../app/lib/offerFreshness.ts");
// Public eligibility is shared with the catalogue; historical offers remain counted.
const OFFER_FRESHNESS_SQL = `with scoped as (
 select o.*,coalesce(p.is_active and p.merged_into_product_id is null and v.is_active,false) eligible,
   coalesce(to_jsonb(p)->>'owner_withdrawal_state' in ('OWNER_EXCLUDED','OWNER_DEFERRED'),false) owner_withdrawn
 from public.offers o left join public.products p on p.id=o.product_id
 left join public.product_variants v on v.id=o.product_variant_id
 where o.retailer_id=any($1::bigint[])
), commercial as (
 select *,eligible and not owner_withdrawn and in_stock is true and price>0 and price<'Infinity'::numeric candidate,
   shipping_cost is not null and shipping_cost>=0 and shipping_cost<'Infinity'::numeric delivery_known,
   coalesce(isfinite(last_checked_at) and last_checked_at>=now()-$2::integer*interval '1 hour' and last_checked_at<=now(),false) current_age
 from scoped
)
select retailer_id::text,count(*) filter(where eligible)::integer offer_count,
 count(*)::integer physical_offer_count,count(*) filter(where not eligible)::integer historical_offer_count,
 count(*) filter(where owner_withdrawn)::integer owner_withdrawn_offer_count,
 min(last_checked_at) filter(where eligible) oldest_check,max(last_checked_at) filter(where eligible) newest_check,
 count(*) filter(where eligible and (last_checked_at is null or last_checked_at<=now()-interval '48 hours'))::integer offers_older_than_48h,
 coalesce(array_agg(id::text order by id) filter(where eligible and (last_checked_at is null or last_checked_at<=now()-interval '48 hours')),'{}'::text[]) older_offer_ids,
 now() commercial_observed_at,
 count(*) filter(where candidate)::integer commercial_candidate_count,
 count(*) filter(where candidate and not delivery_known)::integer commercial_delivery_unknown_count,
 count(*) filter(where candidate and delivery_known and current_age)::integer commercial_fresh_count,
 count(*) filter(where candidate and delivery_known and current_age and last_checked_at<=now()-($2::integer-$3::integer)*interval '1 hour')::integer commercial_expiring_count,
 count(*) filter(where candidate and delivery_known and isfinite(last_checked_at) and last_checked_at<now()-$2::integer*interval '1 hour')::integer commercial_expired_count,
 count(*) filter(where candidate and delivery_known and (last_checked_at is null or not isfinite(last_checked_at) or last_checked_at>now()))::integer commercial_unverified_count,
 min(last_checked_at+$2::integer*interval '1 hour') filter(where candidate and delivery_known and current_age) earliest_commercial_expiry,
 coalesce(array_agg(id::text order by id) filter(where candidate and delivery_known and not current_age),'{}'::text[]) commercial_unavailable_offer_ids
from commercial group by retailer_id`;
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { Client } = require("pg");
const {
  normalizeConnectionString,
  withPostgresRoleSession,
} = require("./lib/retailer-offer-sync/production-role-session");
const { canonicalHash, sortedStrings } = require("./lib/ebay-artifact-bound-contract");

const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(
  ROOT,
  "config/automation-reliability-watchdog.json",
);
const VALIDATOR_LOGIN = "supplementscout_production_validator_login";
const VALIDATOR_ROLE = "retailer_catalogue_production_validator";
const WORKFLOW_RUNS_PER_PAGE = 25;
const MAX_WORKFLOW_RUN_PAGES = 4;
const EXPECTED_RETAILER_COUNT = 14;
const DEFAULT_ARTIFACT_PREFIXES = new Map(require("../config/automation-reliability-watchdog.json").retailers.map(profile => [String(profile.id), profile.artifact_name_prefix]));

function activeRetailerProfiles(config) {
  return config.retailers.filter(profile => profile.enabled !== false);
}
const PLATFORM_CHECK_TYPES = Object.freeze(["workflow_liveness"]);
const WORKFLOW_STAGE_NAMES = Object.freeze([
  "capture",
  "apply",
  "db_postflight",
  "idempotency",
]);

function invariant(condition, message) {
  if (!condition) throw new Error(message);
}

function loadConfig(file = CONFIG_PATH) {
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  invariant(config.schema_version === 3, "Unsupported watchdog config");
  invariant(
    config.maximum_success_age_hours === 48,
    "Watchdog success age must remain 48 hours",
  );
  invariant(Number.isInteger(config.commercial_freshness?.warning_horizon_hours)
    && config.commercial_freshness.warning_horizon_hours > 0
    && config.commercial_freshness.warning_horizon_hours < MAXIMUM_CURRENT_OFFER_AGE_HOURS,
  "Watchdog commercial warning horizon is invalid");
  const liveness = config.retailer_schedule_liveness;
  invariant(liveness && Number.isInteger(liveness.cadence_minutes) && liveness.cadence_minutes > 0
    && Number.isInteger(liveness.healthy_max_age_minutes) && liveness.healthy_max_age_minutes >= liveness.cadence_minutes
    && Number.isInteger(liveness.delayed_max_age_minutes) && liveness.delayed_max_age_minutes > liveness.healthy_max_age_minutes,
  "Watchdog retailer liveness thresholds are invalid");
  invariant(
    Array.isArray(config.platform_checks) && config.platform_checks.length > 0,
    "Watchdog platform checks are missing",
  );
  invariant(
    new Set(config.platform_checks.map((check) => check.id)).size === config.platform_checks.length,
    "Watchdog platform check IDs must be unique",
  );
  for (const check of config.platform_checks) {
    invariant(
      check &&
        typeof check === "object" &&
        !Array.isArray(check) &&
        typeof check.id === "string" &&
        /^[a-z][a-z0-9_]*$/.test(check.id) &&
        PLATFORM_CHECK_TYPES.includes(check.type),
      "Watchdog platform check identity is invalid",
    );
    invariant(
      typeof check.workflow === "string" &&
        /^[A-Za-z0-9_.-]+\.ya?ml$/.test(check.workflow) &&
        check.expected_event === "schedule",
      `Watchdog platform workflow binding is invalid for ${check.id}`,
    );
    invariant(
      Number.isInteger(check.cadence_minutes) &&
        check.cadence_minutes > 0 &&
        Number.isInteger(check.healthy_max_age_minutes) &&
        check.healthy_max_age_minutes >= check.cadence_minutes &&
        Number.isInteger(check.delayed_max_age_minutes) &&
        check.delayed_max_age_minutes > check.healthy_max_age_minutes,
      `Watchdog platform liveness thresholds are invalid for ${check.id}`,
    );
    invariant(
      [check.warning_code, check.failure_code].every(
        (code) => typeof code === "string" && /^[A-Z][A-Z0-9_]+$/.test(code),
      ) && check.warning_code !== check.failure_code,
      `Watchdog platform liveness codes are invalid for ${check.id}`,
    );
  }
  invariant(config.retailers.length === EXPECTED_RETAILER_COUNT, `Watchdog must cover ${EXPECTED_RETAILER_COUNT} retailers`);
  invariant(
    new Set(config.retailers.map((row) => String(row.id))).size === EXPECTED_RETAILER_COUNT,
    "Watchdog retailer IDs must be unique",
  );
  const baseline = config.monitored_backlog;
  invariant(baseline?.schema_version === 1, "Watchdog monitored backlog baseline is missing");
  invariant(
    /^[0-9a-f]{64}$/.test(baseline.closeout_snapshot_sha256 || ""),
    "Watchdog monitored backlog snapshot hash is invalid",
  );
  invariant(
    Object.keys(baseline.retailers || {}).length === EXPECTED_RETAILER_COUNT,
    `Watchdog monitored backlog must cover ${EXPECTED_RETAILER_COUNT} retailers`,
  );
  invariant(
    baseline.closeout_counts.review_queue_pending ===
      baseline.closeout_counts.out_of_stock +
        baseline.closeout_counts.commercial +
        baseline.closeout_counts.identity_or_mapping +
        baseline.closeout_counts.source_missing,
    "Watchdog closeout queue counts do not reconcile",
  );
  for (const profile of config.retailers) {
    invariant(profile.job_name === undefined || /^[a-z0-9-]+$/.test(profile.job_name), `Watchdog job binding is invalid for retailer ${profile.id}`);
    invariant(profile.enabled === undefined || typeof profile.enabled === "boolean", `Watchdog enabled flag is invalid for retailer ${profile.id}`);
    invariant(profile.artifact_name_prefix === undefined || (typeof profile.artifact_name_prefix === "string" && /^[a-z0-9-]+-$/.test(profile.artifact_name_prefix)), `Watchdog artifact prefix is invalid for retailer ${profile.id}`);
    invariant(
      profile.stages &&
        typeof profile.stages === "object" &&
        !Array.isArray(profile.stages) &&
        Object.keys(profile.stages).sort().join(",") === [...WORKFLOW_STAGE_NAMES].sort().join(","),
      `Watchdog stage map is invalid for retailer ${profile.id}`,
    );
    for (const stage of WORKFLOW_STAGE_NAMES) {
      const names = profile.stages[stage];
      invariant(
        Array.isArray(names) &&
          names.every((name) => typeof name === "string" && name.trim() === name && name.length > 0) &&
          new Set(names).size === names.length,
        `Watchdog ${stage} steps are invalid for retailer ${profile.id}`,
      );
    }
    const configuredStageSteps = WORKFLOW_STAGE_NAMES.flatMap((stage) => profile.stages[stage]);
    invariant(
      new Set(configuredStageSteps).size === configuredStageSteps.length,
      `Watchdog stage steps overlap for retailer ${profile.id}`,
    );
    invariant(
      profile.workflow === null
        ? configuredStageSteps.length === 0
        : typeof profile.workflow === "string" &&
          profile.workflow.length > 0 &&
          profile.stages.capture.length > 0,
      `Watchdog workflow stage binding is invalid for retailer ${profile.id}`,
    );
    if (profile.review_publication !== undefined) {
      invariant(
        profile.review_publication &&
          typeof profile.review_publication === "object" &&
          !Array.isArray(profile.review_publication) &&
          Object.keys(profile.review_publication).sort().join(",") === "job_name,step_name" &&
          [profile.review_publication.job_name, profile.review_publication.step_name].every(
            (name) => typeof name === "string" && name.trim() === name && name.length > 0,
          ),
        `Watchdog review publication binding is invalid for retailer ${profile.id}`,
      );
    }
    const rule = baseline.retailers[String(profile.id)];
    invariant(
      Number.isInteger(rule?.maximum_offers_older_than_48h) &&
        rule.maximum_offers_older_than_48h >= 0,
      `Watchdog stale ceiling is invalid for retailer ${profile.id}`,
    );
    invariant(
      Number.isInteger(rule.maximum_review_row_count) &&
        rule.maximum_review_row_count >= 0,
      `Watchdog review ceiling is invalid for retailer ${profile.id}`,
    );
    invariant(
      Array.isArray(rule.allowed_failure_codes) &&
        rule.allowed_failure_codes.every(
          (code) => typeof code === "string" && /^[A-Z0-9_]+$/.test(code),
        ) &&
        new Set(rule.allowed_failure_codes).size === rule.allowed_failure_codes.length,
      `Watchdog allowed failure codes are invalid for retailer ${profile.id}`,
    );
    if (rule.allowed_review_offer_ids !== undefined) {
      invariant(
        Array.isArray(rule.allowed_review_offer_ids) &&
          rule.allowed_review_offer_ids.every((offerId) => /^\d+$/.test(String(offerId))) &&
          new Set(rule.allowed_review_offer_ids.map(String)).size === rule.allowed_review_offer_ids.length &&
          rule.allowed_review_offer_ids.length <= rule.maximum_review_row_count,
        `Watchdog allowed review offer IDs are invalid for retailer ${profile.id}`,
      );
    }
    if (rule.allowed_stale_offer_ids !== undefined) {
      invariant(
        Array.isArray(rule.allowed_stale_offer_ids) &&
          rule.allowed_stale_offer_ids.every((id) => /^\d+$/.test(String(id))) &&
          new Set(rule.allowed_stale_offer_ids.map(String)).size === rule.allowed_stale_offer_ids.length &&
          rule.allowed_stale_offer_ids.length <= rule.maximum_offers_older_than_48h,
        `Watchdog allowed stale offer IDs are invalid for retailer ${profile.id}`,
      );
    }
  }
  return config;
}

function parseArgs(argv) {
  invariant(argv.length === 1, "Watchdog requires one --output argument");
  const match = argv[0].match(/^--output=(.+)$/);
  invariant(match, "Watchdog requires --output");
  const output = path.resolve(match[1]);
  const relative = path.relative(path.join(ROOT, "tmp"), output);
  invariant(
    relative && !relative.startsWith("..") && !path.isAbsolute(relative),
    "Watchdog output must stay inside repository tmp",
  );
  return { output };
}

function hoursSince(value, now) {
  if (!value) return null;
  const milliseconds = now.getTime() - Date.parse(value);
  return Number.isFinite(milliseconds)
    ? Math.max(0, milliseconds / 3_600_000)
    : null;
}

function findContractEvidence(value) {
  if (!value || typeof value !== "object") return null;
  if (
    Number.isInteger(value.approved_mapping_count) &&
    Number.isInteger(value.executable_plan_count) &&
    Number.isInteger(value.executed_plan_count) &&
    Number.isInteger(value.review_row_count) &&
    Number.isInteger(value.blocked_row_count)
  ) {
    return {
      approved_mapping_count: value.approved_mapping_count,
      executable_plan_count: value.executable_plan_count,
      executed_plan_count: value.executed_plan_count,
      review_row_count: value.review_row_count,
      blocked_row_count: value.blocked_row_count,
      result: value.result || null,
      mode: value.mode || null,
      execution_offer_ids: Array.isArray(value.execution_offer_ids) ? value.execution_offer_ids.map(String).sort() : null,
      review_offer_ids: Array.isArray(value.review_offer_ids) ? value.review_offer_ids.map(String).sort() : Array.isArray(value.review_rows) ? value.review_rows.map((row) => String(row.offer_id)).sort() : null,
      approved_offer_ids: Array.isArray(value.approved_offer_ids) ? value.approved_offer_ids.map(String).sort() : null,
      approved_scope_hash: value.approved_scope_hash || null,
      scope: value.scope && typeof value.scope === "object" && !Array.isArray(value.scope) ? value.scope : null,
      expected_deltas: value.expected_deltas || null,
      commit_sha: value.commit_sha || null,
      manifest_sha256: value.approved_manifest_sha256 || value.manifest_sha256 || null,
      plan_fingerprint: value.plan_fingerprint || null,
      postflight_hash: value.postflight_hash || null,
      source_fingerprint: value.source_fingerprint || null,
      full_capture_fingerprint: value.full_capture_fingerprint || null,
      executable_source_fingerprint: value.executable_source_fingerprint || null,
      review_scope_fingerprint: value.review_scope_fingerprint || null,
      idempotency_result: value.idempotency_result || null,
      database_writes: Number.isInteger(value.database_writes) ? value.database_writes : null,
      apply_run_id: value.apply_run_id || null,
      apply_artifact_id: value.apply_artifact_id || null,
      apply_artifact_digest: value.apply_artifact_digest || null,
      apply_database_writes: Number.isInteger(value.apply_database_writes) ? value.apply_database_writes : null,
      apply_executed_plan_count: Number.isInteger(value.apply_executed_plan_count) ? value.apply_executed_plan_count : null,
      idempotency_run_id: value.idempotency_run_id || null,
      idempotency_artifact_id: value.idempotency_artifact_id || null,
      idempotency_artifact_digest: value.idempotency_artifact_digest || null,
      idempotency_database_writes: Number.isInteger(value.idempotency_database_writes) ? value.idempotency_database_writes : null,
      idempotency_executed_plan_count: Number.isInteger(value.idempotency_executed_plan_count) ? value.idempotency_executed_plan_count : null,
      idempotency_plan_fingerprint: value.idempotency_plan_fingerprint || null,
      postflight_file_sha256: value.postflight_file_sha256 || null,
      evidence_model: value.evidence_model || null,
      attestation_fingerprint: value.attestation_fingerprint || null,
    };
  }
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const found = findContractEvidence(child);
    if (found) return found;
  }
  return null;
}

function isExecutionContractCandidate(contract) {
  return Boolean(
    contract &&
    (contract.executed_plan_count > 0 || contract.mode === "apply")
  );
}

function findApprovedScopeEvidence(value, profile = {}) {
  if (!value || typeof value !== "object") return null;
  if (value.kind === "retailer-offer-refresh-db-baseline") {
    const payload = { ...value };
    delete payload.evidence_hash;
    const rows = value.snapshot?.rows;
    const offerIds = Array.isArray(rows) ? rows.map((row) => String(row?.offer_id ?? "")) : [];
    const valid =
      value.result === "PASS" &&
      /^[0-9a-f]{64}$/.test(value.evidence_hash || "") &&
      canonicalHash(payload) === value.evidence_hash &&
      String(value.snapshot?.retailer_id || "") === String(profile.id || "") &&
      Number.isInteger(value.snapshot?.row_count) &&
      value.snapshot.row_count === offerIds.length &&
      offerIds.every((id) => /^\d+$/.test(id)) &&
      new Set(offerIds).size === offerIds.length;
    return valid
      ? {
          approved_offer_ids: offerIds.sort(),
          approved_scope_hash: value.evidence_hash,
          approved_scope_count: offerIds.length,
        }
      : null;
  }
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const found = findApprovedScopeEvidence(child, profile);
    if (found) return found;
  }
  return null;
}

function findPostflightScopeEvidence(value) {
  if (!value || typeof value !== "object") return null;
  if (value.kind === "retailer-offer-refresh-db-postflight") {
    return value.result === "PASS" && /^[0-9a-f]{64}$/.test(value.baseline_hash || "")
      ? {
          baseline_hash: value.baseline_hash,
          approved_mapping_count: value.approved_mapping_count,
          executable_plan_count: value.executable_plan_count,
          executed_plan_count: value.executed_plan_count,
          review_row_count: value.review_row_count,
          blocked_row_count: value.blocked_row_count,
        }
      : null;
  }
  for (const child of Array.isArray(value) ? value : Object.values(value)) {
    const found = findPostflightScopeEvidence(child);
    if (found) return found;
  }
  return null;
}

function bindApprovedScopeEvidence(candidate, witnesses, postflights) {
  const matchingWitnesses = witnesses.filter((witness) =>
    witness.approved_scope_count === candidate.approved_mapping_count &&
    postflights.some((postflight) =>
      postflight.baseline_hash === witness.approved_scope_hash &&
      postflight.approved_mapping_count === candidate.approved_mapping_count &&
      postflight.executable_plan_count === candidate.executable_plan_count &&
      postflight.executed_plan_count === candidate.executed_plan_count &&
      postflight.review_row_count === candidate.review_row_count &&
      postflight.blocked_row_count === candidate.blocked_row_count
    )
  );
  const serializedWitnesses = new Set(matchingWitnesses.map((witness) => JSON.stringify(witness)));
  return serializedWitnesses.size === 1
    ? { ...candidate, ...matchingWitnesses[0] }
    : candidate;
}

function correlateEvidence(stages, contract, profile = {}) {
  if (!stages?.apply || !stages?.db_postflight) return { result: "INCOMPLETE_CORE", failures: [] };
  const failures = [];
  if (!stages.apply.run_id || stages.apply.run_id !== stages.db_postflight.run_id || !stages.apply.head_sha || stages.apply.head_sha !== stages.db_postflight.head_sha) failures.push("APPLY_POSTFLIGHT_CORRELATION_MISMATCH");
  if (hasConfiguredStage(profile, "idempotency") && !stages.idempotency) failures.push("IDEMPOTENCY_SUCCESS_MISSING");
  if (stages.idempotency && stages.idempotency.run_id !== stages.apply.run_id && contract?.evidence_model !== "split-run-v1") failures.push("GENERIC_SPLIT_RUN_FORBIDDEN");
  if (stages.idempotency && stages.idempotency.run_id === stages.apply.run_id && stages.idempotency.head_sha !== stages.apply.head_sha) failures.push("IDEMPOTENCY_COMMIT_MISMATCH");
  if (stages.capture && stages.capture.run_id !== stages.apply.run_id) {
    if (String(profile.id) !== "12" || contract?.evidence_model !== "split-run-v1") failures.push("GENERIC_SPLIT_RUN_FORBIDDEN");
    if (!stages.capture.head_sha || stages.capture.head_sha !== stages.apply.head_sha) failures.push("INDEPENDENT_IDEMPOTENCY_COMMIT_MISMATCH");
    for (const field of ["execution_offer_ids", "expected_deltas", "manifest_sha256", "plan_fingerprint", "postflight_hash"]) if (!contract?.[field]) failures.push(`INDEPENDENT_IDEMPOTENCY_${field.toUpperCase()}_MISSING`);
    if (contract?.evidence_model === "split-run-v1") {
      if (String(profile.id) !== "12") failures.push("GENERIC_SPLIT_RUN_FORBIDDEN");
      if (String(contract.apply_run_id || "") !== String(stages.apply.run_id || "")) failures.push("INDEPENDENT_IDEMPOTENCY_APPLY_RUN_MISMATCH");
      if (String(contract.idempotency_run_id || "") !== String(stages.capture.run_id || "")) failures.push("INDEPENDENT_IDEMPOTENCY_RUN_MISMATCH");
      if (contract.idempotency_result !== "PASS") failures.push("INDEPENDENT_IDEMPOTENCY_NOT_PASSED");
      if (contract.idempotency_database_writes !== 0) failures.push("INDEPENDENT_IDEMPOTENCY_DATABASE_WRITES_PRESENT");
      if (contract.idempotency_executed_plan_count !== 0) failures.push("INDEPENDENT_IDEMPOTENCY_EXECUTED_PLANS_PRESENT");
      if (contract.apply_run_id && contract.apply_run_id !== stages.apply.run_id) failures.push("INDEPENDENT_IDEMPOTENCY_APPLY_RUN_MISMATCH");
      if (contract.idempotency_run_id && contract.idempotency_run_id !== stages.capture.run_id) failures.push("INDEPENDENT_IDEMPOTENCY_RUN_MISMATCH");
    }
  }
  const uniqueFailures = [...new Set(failures)];
  return { result: uniqueFailures.length ? "UNRELATED_EVIDENCE" : "CORRELATED", failures: uniqueFailures };
}

function uniqueStrings(value) {
  if (!Array.isArray(value)) return null;
  const strings = value.map(String).sort();
  return new Set(strings).size === strings.length ? strings : null;
}

function uniqueNumericStrings(value) {
  const strings = uniqueStrings(value);
  return strings?.every((item) => /^\d+$/.test(item)) ? strings : null;
}

function scopePartitionEvidence(contract, stages = {}) {
  const counts = [
    contract.approved_mapping_count,
    contract.executable_plan_count,
    contract.executed_plan_count,
    contract.review_row_count,
    contract.blocked_row_count,
  ];
  const operationPartitionCount =
    contract.executable_plan_count + contract.review_row_count + contract.blocked_row_count;
  if (counts.some((value) => !Number.isInteger(value) || value < 0)) {
    return {
      result: "FAIL",
      model: "UNRESOLVED",
      approved_mapping_count: contract.approved_mapping_count,
      executable_plan_count: contract.executable_plan_count,
      review_row_count: contract.review_row_count,
    };
  }
  const completeExecution =
    contract.executed_plan_count === contract.executable_plan_count &&
    contract.blocked_row_count === 0;
  if (completeExecution && operationPartitionCount === contract.approved_mapping_count) {
    return {
      result: "PASS",
      model: "FULL_APPROVED_SCOPE_V1",
      approved_mapping_count: contract.approved_mapping_count,
      operation_partition_count: operationPartitionCount,
      executable_plan_count: contract.executable_plan_count,
      review_row_count: contract.review_row_count,
      unselected_no_write_count: 0,
    };
  }

  const approvedIds = uniqueNumericStrings(contract.approved_offer_ids);
  const executionIds = uniqueNumericStrings(contract.execution_offer_ids);
  const reviewIds = uniqueNumericStrings(contract.review_offer_ids);
  const approvedSet = approvedIds ? new Set(approvedIds) : null;
  const sameRunPostflight =
    stages.apply?.conclusion === "success" &&
    stages.db_postflight?.conclusion === "success" &&
    Boolean(stages.apply.run_id) &&
    stages.apply.run_id === stages.db_postflight.run_id &&
    Boolean(stages.apply.head_sha) &&
    stages.apply.head_sha === stages.db_postflight.head_sha;
  const boundedOperation =
    completeExecution &&
    operationPartitionCount < contract.approved_mapping_count &&
    contract.scope?.mappings === contract.approved_mapping_count &&
    contract.scope?.offers === contract.approved_mapping_count &&
    contract.scope?.rows === contract.executable_plan_count &&
    approvedIds?.length === contract.approved_mapping_count &&
    /^[0-9a-f]{64}$/.test(contract.approved_scope_hash || "") &&
    executionIds?.length === contract.executable_plan_count &&
    reviewIds?.length === contract.review_row_count &&
    executionIds?.every((id) => approvedSet.has(id)) &&
    reviewIds?.every((id) => approvedSet.has(id)) &&
    !executionIds?.some((id) => reviewIds.includes(id)) &&
    sameRunPostflight;
  if (boundedOperation) {
    return {
      result: "PASS",
      model: "BOUNDED_OPERATION_SCOPE_V1",
      approved_mapping_count: contract.approved_mapping_count,
      operation_partition_count: operationPartitionCount,
      executable_plan_count: contract.executable_plan_count,
      review_row_count: contract.review_row_count,
      unselected_no_write_count:
        contract.approved_mapping_count - operationPartitionCount,
    };
  }

  return {
    result: "FAIL",
    model: "UNRESOLVED",
    approved_mapping_count: contract.approved_mapping_count,
    executable_plan_count: contract.executable_plan_count,
    review_row_count: contract.review_row_count,
  };
}

function evaluateRetailer({ profile, stages, contract, database }, now, maximumAge) {
  const failures = [];
  let scopePartition = null;
  if (!profile.workflow) failures.push("AUTOMATION_WORKFLOW_MISSING");
  const requiredStages = ["capture", "apply", "db_postflight"];
  if (hasConfiguredStage(profile, "idempotency")) requiredStages.push("idempotency");
  for (const stage of requiredStages) {
    const evidence = stages[stage];
    const age = hoursSince(evidence?.completed_at, now);
    if (!evidence) failures.push(`${stage.toUpperCase()}_SUCCESS_MISSING`);
    else if (age === null || age > maximumAge) {
      failures.push(`${stage.toUpperCase()}_SUCCESS_OLDER_THAN_48H`);
    }
  }
  if (!contract) failures.push("EXECUTION_CONTRACT_EVIDENCE_MISSING");
  else {
    if (!["PASS", "PASS_WITH_REVIEW"].includes(contract.result)) {
      failures.push("EXECUTION_CONTRACT_RESULT_INVALID");
    }
    if (contract.executed_plan_count !== contract.executable_plan_count) {
      failures.push("EXECUTED_PLAN_COUNT_MISMATCH");
    }
    scopePartition = scopePartitionEvidence(contract, stages);
    if (scopePartition.result !== "PASS") {
      failures.push("APPROVED_SCOPE_PARTITION_MISMATCH");
    }
    if (contract.blocked_row_count !== 0) failures.push("BLOCKED_ROWS_PRESENT");
    if (String(profile.id) === "12") {
      for (const field of ["execution_offer_ids", "expected_deltas", "commit_sha", "manifest_sha256", "full_capture_fingerprint", "executable_source_fingerprint", "review_scope_fingerprint", "plan_fingerprint", "postflight_hash"]) if (!contract[field]) failures.push(`EBAY_${field.toUpperCase()}_MISSING`);
      if (contract.idempotency_result !== "PASS") failures.push("EBAY_IDEMPOTENCY_NOT_PASSED");
      if (contract.evidence_model === "split-run-v1") {
        if (contract.apply_database_writes !== contract.executed_plan_count) failures.push("EBAY_APPLY_DATABASE_WRITE_COUNT_MISMATCH");
        if (contract.apply_executed_plan_count !== contract.executed_plan_count) failures.push("EBAY_APPLY_EXECUTED_PLAN_COUNT_MISMATCH");
        if (contract.idempotency_database_writes !== 0 || contract.idempotency_executed_plan_count !== 0) failures.push("EBAY_IDEMPOTENCY_DATABASE_WRITE_COUNT_MISMATCH");
        for (const field of ["apply_run_id", "apply_artifact_id", "apply_artifact_digest", "idempotency_run_id", "idempotency_artifact_id", "idempotency_artifact_digest", "postflight_file_sha256", "attestation_fingerprint"]) if (!contract[field]) failures.push(`EBAY_${field.toUpperCase()}_MISSING`);
      } else if (contract.database_writes !== contract.executed_plan_count) failures.push("EBAY_DATABASE_WRITE_COUNT_MISMATCH");
    }
  }
  const correlation = correlateEvidence(stages, contract, profile);
  failures.push(...correlation.failures);
  if (stages.latest_attempt && !["COMPLETE_SUCCESS", "READ_ONLY_COMPLETE"].includes(stages.latest_attempt.result)) failures.push("LATEST_ATTEMPT_NOT_SUCCESSFUL");
  if (stages.latest_ordinary_attempt && stages.latest_ordinary_attempt.result !== "COMPLETE_SUCCESS") failures.push("LATEST_ORDINARY_ATTEMPT_INCOMPLETE");
  if (stages.latest_listed_ordinary_run && stages.latest_listed_ordinary_run.run_id !== stages.latest_ordinary_attempt?.run_id) failures.push("LATEST_ORDINARY_PROFILE_ATTEMPT_UNRESOLVED");
  if (stages.history_truncated) failures.push("WORKFLOW_HISTORY_TRUNCATED");
  if (!database) failures.push("DATABASE_FRESHNESS_EVIDENCE_MISSING");
  else if (Number(database.offers_older_than_48h) !== 0) {
    const older = (database.older_offer_ids || []).map(String).sort();
    const review = (contract?.review_offer_ids || []).map(String).sort();
    if (!older.length || older.some((id) => !review.includes(id))) failures.push("DATABASE_OFFERS_OLDER_THAN_48H");
  }
  return {
    retailer_id: String(profile.id),
    retailer: profile.name,
    workflow: profile.workflow,
    result: failures.length
      ? "FAIL"
      : contract?.review_row_count > 0
        ? "PASS_WITH_REVIEW"
        : "PASS",
    failures,
    stages,
    contract,
    scope_partition: scopePartition,
    database,
    evidence_correlation: correlation.result,
  };
}

function applyMonitoredBacklog(evaluation, baseline) {
  invariant(baseline && typeof baseline === "object", "Retailer monitored backlog baseline is missing");
  const allowed = new Set(baseline.allowed_failure_codes || []);
  const unexpected = evaluation.failures.filter((code) => !allowed.has(code));
  const growth = [];
  const older = Number(evaluation.database?.offers_older_than_48h || 0);
  const review = Number(evaluation.contract?.review_row_count || 0);
  const observedStaleIds = evaluation.database?.older_offer_ids;
  const observedReviewIds = evaluation.contract?.review_offer_ids;
  const staleEvidenceComplete = Array.isArray(observedStaleIds) &&
    observedStaleIds.length === older &&
    new Set(observedStaleIds.map(String)).size === older;
  const reviewEvidenceComplete = Array.isArray(observedReviewIds) &&
    observedReviewIds.length === review &&
    new Set(observedReviewIds.map(String)).size === review;
  if (older > baseline.maximum_offers_older_than_48h) {
    growth.push("OFFERS_OLDER_THAN_48H_GROWTH");
  }
  if (review > baseline.maximum_review_row_count) {
    growth.push("REVIEW_ROW_COUNT_GROWTH");
  }
  if (older > 0 && baseline.allowed_stale_offer_ids !== undefined) {
    const allowedStaleIds = new Set(baseline.allowed_stale_offer_ids.map(String));
    if (!staleEvidenceComplete) {
      growth.push("STALE_SCOPE_EVIDENCE_MISSING");
    } else if (observedStaleIds.some((id) => !allowedStaleIds.has(String(id)))) {
      growth.push("STALE_SCOPE_DRIFT");
    }
  }
  if (review > 0 && baseline.allowed_review_offer_ids !== undefined) {
    const allowedReviewIds = new Set(baseline.allowed_review_offer_ids.map(String));
    if (!reviewEvidenceComplete) {
      growth.push("REVIEW_SCOPE_EVIDENCE_MISSING");
    } else if (observedReviewIds.some((offerId) => !allowedReviewIds.has(String(offerId)))) {
      growth.push("REVIEW_SCOPE_DRIFT");
    }
  }
  const reviewGrowthOnly = growth.length > 0 && growth.every((code) => code === "REVIEW_ROW_COUNT_GROWTH");
  const reviewIds = reviewEvidenceComplete ? new Set(observedReviewIds.map(String)) : new Set();
  const reviewPublication = evaluation.stages?.latest_ordinary_attempt?.review_publication;
  const durableReviewPublication = reviewPublication?.conclusion === "success";
  const reviewBackedGrowthCodes = new Set([
    "OFFERS_OLDER_THAN_48H_GROWTH",
    "REVIEW_ROW_COUNT_GROWTH",
    "STALE_SCOPE_DRIFT",
    "REVIEW_SCOPE_DRIFT",
  ]);
  const reviewBackedGrowth = growth.length > 0 && unexpected.length === 0 &&
    older > 0 && review > 0 && staleEvidenceComplete && reviewEvidenceComplete &&
    durableReviewPublication &&
    observedStaleIds.every((offerId) => reviewIds.has(String(offerId))) &&
    growth.every((code) => reviewBackedGrowthCodes.has(code));
  if (unexpected.length || (growth.length && !reviewGrowthOnly && !reviewBackedGrowth)) {
    return {
      ...evaluation,
      result: "FAIL",
      failures: [
        ...evaluation.failures,
        ...(growth.length ? ["MONITORED_BACKLOG_GROWTH"] : []),
      ],
      monitored_backlog: {
        result: "OUTSIDE_BASELINE",
        unexpected_failure_codes: unexpected,
        growth,
      },
    };
  }
  if (reviewGrowthOnly || reviewBackedGrowth) {
    return {
      ...evaluation,
      result: "PASS_WITH_REVIEW",
      failures: [],
      warnings: [
        ...evaluation.failures,
        reviewBackedGrowth
          ? "REVIEW_BACKED_BACKLOG_OUTSIDE_BASELINE"
          : "REVIEW_BACKLOG_OUTSIDE_BASELINE",
      ],
      monitored_backlog: {
        result: "OUTSIDE_BASELINE",
        unexpected_failure_codes: [],
        growth,
        maximum_review_row_count: baseline.maximum_review_row_count,
        current_review_row_count: review,
        review_backed_stale_offer_count: reviewBackedGrowth ? older : 0,
      },
    };
  }
  if (evaluation.failures.length) {
    return {
      ...evaluation,
      result: "PASS_WITH_MONITORED_BACKLOG",
      failures: [],
      warnings: evaluation.failures,
      monitored_backlog: {
        result: "WITHIN_BASELINE",
        maximum_offers_older_than_48h: baseline.maximum_offers_older_than_48h,
        current_offers_older_than_48h: older,
        maximum_review_row_count: baseline.maximum_review_row_count,
        current_review_row_count: review,
      },
    };
  }
  return {
    ...evaluation,
    warnings: [],
    monitored_backlog: {
      result: "WITHIN_BASELINE",
      maximum_offers_older_than_48h: baseline.maximum_offers_older_than_48h,
      current_offers_older_than_48h: older,
      maximum_review_row_count: baseline.maximum_review_row_count,
      current_review_row_count: review,
    },
  };
}

function summarizeWatchdogResult(retailers, options = {}) {
  const configuredGlobalFailures = options.globalFailures || [];
  invariant(Array.isArray(configuredGlobalFailures), "Watchdog global failures are invalid");
  const globalFailures = [...configuredGlobalFailures];
  if (options.databaseError) globalFailures.push("DATABASE_EVIDENCE_ERROR");
  if (options.monitoringError) globalFailures.push("MONITORING_INFRASTRUCTURE_ERROR");
  if (Number(options.databaseWrites || 0) !== 0) {
    globalFailures.push("UNAUTHORIZED_DATABASE_WRITE");
  }
  const uniqueGlobalFailures = [...new Set(globalFailures)];
  if (uniqueGlobalFailures.length || retailers.some((row) => row.result === "FAIL")) {
    return { result: "FAIL", monitorStatus: "FAILED_SYSTEM", globalFailures: uniqueGlobalFailures };
  }
  if (retailers.some((row) => row.result === "PASS_WITH_REVIEW")) {
    return { result: "PASS_WITH_REVIEW", monitorStatus: "WAITING_FOR_DECISION", globalFailures: uniqueGlobalFailures };
  }
  if (retailers.some((row) => row.result === "PASS_WITH_MONITORED_BACKLOG")) {
    return { result: "PASS_WITH_MONITORED_BACKLOG", monitorStatus: "WAITING_FOR_DECISION", globalFailures: uniqueGlobalFailures };
  }
  return { result: "PASS", monitorStatus: "SUCCESS", globalFailures: uniqueGlobalFailures };
}

function commercialFreshnessResult(evaluation, settings, now = new Date(), baseline = {}) {
  const database = evaluation.database;
  const fields = ["candidate", "delivery_unknown", "fresh", "expiring", "expired", "unverified"];
  const counts = Object.fromEntries(fields.map(key => [key, Number(database?.[`commercial_${key}_count`])]));
  const unavailable = database?.commercial_unavailable_offer_ids;
  const olderIds = uniqueNumericStrings(database?.older_offer_ids);
  const complete = database && fields.every(key => database[`commercial_${key}_count`] != null && Number.isInteger(counts[key]) && counts[key] >= 0)
    && counts.candidate <= Number(database.offer_count)
    && Number.isFinite(Date.parse(database.commercial_observed_at))
    && counts.candidate === counts.delivery_unknown + counts.fresh + counts.expired + counts.unverified
    && counts.expiring <= counts.fresh && Array.isArray(unavailable)
    && unavailable.length === counts.expired + counts.unverified
    && unavailable.every(id => /^\d+$/.test(String(id))) && new Set(unavailable.map(String)).size === unavailable.length
    && olderIds?.length === Number(database.offers_older_than_48h);
  if (!complete) return { result: "FAIL", failures: ["COMMERCIAL_FRESHNESS_EVIDENCE_MISSING"], warnings: [] };
  const ids = unavailable.map(String);
  // A count ceiling cannot prove an unchanged cohort, at any age. Preserve the
  // legacy result separately; exempt only explicitly approved stale identities.
  const allowedStale = new Set((baseline.allowed_stale_offer_ids || []).map(String));
  const legacy = evaluation.monitored_backlog?.result === "WITHIN_BASELINE"
    ? new Set(olderIds.filter(id => allowedStale.has(id))) : new Set();
  const contract = evaluation.contract;
  const reviewIds = uniqueNumericStrings(contract?.review_offer_ids);
  const publication = [evaluation.stages?.latest_ordinary_attempt, evaluation.stages?.last_complete_ordinary_success]
    .find(attempt => attempt && attempt.run_id === evaluation.stages?.apply?.run_id
      && attempt.review_publication?.run_id === attempt.run_id && attempt.review_publication.conclusion === "success");
  const reviewed = evaluation.evidence_correlation === "CORRELATED" && evaluation.scope_partition?.result === "PASS"
    && publication && reviewIds?.length === contract.review_row_count ? new Set(reviewIds) : new Set();
  const reviewBacked = ids.filter(id => reviewed.has(id));
  const legacyBacked = ids.filter(id => !reviewed.has(id) && legacy.has(id));
  const unmonitored = ids.length - reviewBacked.length - legacyBacked.length;
  const warnings = counts.expiring ? ["COMMERCIAL_EXPIRY_APPROACHING"] : [];
  const failures = unmonitored ? ["COMMERCIAL_OFFERS_UNAVAILABLE"] : [];
  if (counts.delivery_unknown && !counts.fresh) failures.push("COMMERCIAL_DELIVERY_EVIDENCE_MISSING");
  const confirmedExecution = evaluation.evidence_correlation === "CORRELATED" && evaluation.scope_partition?.result === "PASS"
    && ["PASS", "PASS_WITH_REVIEW"].includes(contract?.result)
    && contract.executed_plan_count === contract.executable_plan_count ? evaluation.stages?.apply?.completed_at || null : null;
  return {
    result: failures.length ? "FAIL" : ids.length ? "PASS_WITH_MONITORED_BACKLOG" : "PASS",
    failures, warnings,
    // These are active offer candidates with stock/price/delivery/time evidence,
    // not a claim of exact-variant, multi-retailer comparison coverage.
    scope: "ACTIVE_COMMERCIAL_CANDIDATES_NOT_COMPARISON_COVERAGE",
    public_maximum_age_hours: MAXIMUM_CURRENT_OFFER_AGE_HOURS,
    warning_horizon_hours: settings.warning_horizon_hours,
    observed_at: database.commercial_observed_at,
    counts, earliest_public_expiry: database.earliest_commercial_expiry || null,
    review_backed_unavailable_count: reviewBacked.length,
    legacy_monitored_unavailable_count: legacyBacked.length,
    unmonitored_unavailable_count: unmonitored,
    last_confirmed_execution_at: confirmedExecution,
    hours_since_confirmed_execution: hoursSince(confirmedExecution, now),
  };
}

function retailerScheduleLiveness(profile, stages, settings, now) {
  if (!profile.workflow) return null;
  const listed = stages.latest_listed_ordinary_run;
  const attempt = stages.latest_ordinary_attempt;
  const run = profile.job_name ? attempt : listed || attempt;
  const unknown = stages.history_truncated || listed === undefined || (profile.job_name && listed?.run_id !== attempt?.run_id)
    || (profile.job_name && attempt && attempt.profile_selection_confirmed !== true
      && !attempt.stages?.capture?.conclusion)
    || (run && (run.event !== "schedule" || !Number.isFinite(Date.parse(run.created_at)) || Date.parse(run.created_at) > now.getTime()));
  const check = { ...settings, id: `retailer_${profile.id}_schedule`, type: "workflow_liveness", workflow: profile.workflow,
    expected_event: "schedule", warning_code: "RETAILER_SCHEDULE_LIVENESS_DELAYED", failure_code: "RETAILER_SCHEDULE_LIVENESS_BROKEN" };
  const result = workflowLivenessResult(check, !unknown && run ? [{ id: run.run_id, event: run.event,
    created_at: run.created_at, html_url: run.run_url }] : [], now);
  return { ...result,
    ...(unknown ? { status: "UNKNOWN", failure_code: "RETAILER_SCHEDULE_EVIDENCE_UNKNOWN" } : {}),
    observation: "PROFILE_SELECTED_SCHEDULE_CREATION_GAP_NOT_INTENDED_CRON_OCCURRENCE",
    last_observed_execution_result: listed?.run_id === attempt?.run_id ? attempt?.result || null : listed?.run_status || null,
    last_listed_run_status: listed?.run_status || null,
    history_truncated: stages.history_truncated === true,
  };
}

function applyOperationalSignals(evaluation, profile, config, now) {
  const commercial = commercialFreshnessResult(evaluation, config.commercial_freshness, now,
    config.monitored_backlog.retailers[evaluation.retailer_id]);
  const schedule = retailerScheduleLiveness(profile, evaluation.stages, config.retailer_schedule_liveness, now);
  const failures = [...new Set([...evaluation.failures, ...commercial.failures, ...(schedule?.failure_code ? [schedule.failure_code] : [])])];
  return { ...evaluation, legacy_integrity_result: evaluation.result,
    result: failures.length ? "FAIL" : evaluation.result,
    failures, warnings: [...new Set([...(evaluation.warnings || []), ...commercial.warnings, ...(schedule?.warning_code ? [schedule.warning_code] : [])])],
    commercial_freshness: commercial, schedule_liveness: schedule,
  };
}

function watchdogExitCode(result) {
  invariant(
    ["SUCCESS", "WAITING_FOR_DECISION", "FAILED_SYSTEM"].includes(result),
    "Unknown watchdog result",
  );
  return result === "FAILED_SYSTEM" ? 1 : 0;
}

async function githubJson(url, token) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "cache-control": "no-cache",
      "x-github-api-version": "2022-11-28",
      "user-agent": "SupplementScout-Automation-Reliability-Watchdog/1.0",
    },
  });
  if (!response.ok) {
    const error = new Error(`GitHub API ${response.status} for ${url}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function workflowLivenessResult(check, workflowRuns, now = new Date()) {
  invariant(Array.isArray(workflowRuns), "Workflow liveness response is invalid");
  invariant(now instanceof Date && Number.isFinite(now.getTime()), "Workflow liveness time is invalid");
  const scheduledRuns = workflowRuns
    .filter((run) => run?.event === check.expected_event)
    .map((run) => {
      const createdAt = Date.parse(run.created_at || "");
      invariant(Number.isFinite(createdAt), "Scheduled workflow run creation time is invalid");
      invariant(run.id !== undefined && run.id !== null, "Scheduled workflow run ID is missing");
      return { run, createdAt };
    })
    .sort((left, right) => right.createdAt - left.createdAt || Number(right.run.id) - Number(left.run.id));
  const latest = scheduledRuns[0] || null;
  const ageMinutes = latest
    ? Math.max(0, (now.getTime() - latest.createdAt) / (60 * 1000))
    : null;
  let status = "BROKEN";
  if (ageMinutes !== null && ageMinutes <= check.healthy_max_age_minutes) status = "HEALTHY";
  else if (ageMinutes !== null && ageMinutes <= check.delayed_max_age_minutes) status = "DELAYED";
  return {
    id: check.id,
    type: check.type,
    workflow: check.workflow,
    expected_event: check.expected_event,
    cadence_minutes: check.cadence_minutes,
    healthy_max_age_minutes: check.healthy_max_age_minutes,
    delayed_max_age_minutes: check.delayed_max_age_minutes,
    status,
    last_scheduled_run_id: latest ? String(latest.run.id) : null,
    last_scheduled_run_url: latest?.run.html_url || null,
    last_scheduled_run_created_at: latest?.run.created_at || null,
    age_minutes: ageMinutes,
    warning_code: status === "DELAYED" ? check.warning_code : null,
    failure_code: status === "BROKEN" ? check.failure_code : null,
  };
}

async function workflowLivenessCheck(check, repository, token, now, options = {}) {
  const fetchJson = options.fetchJson || githubJson;
  const snapshotKey = options.snapshotKey || now.toISOString();
  invariant(typeof snapshotKey === "string" && /^[A-Za-z0-9_.:-]{1,100}$/.test(snapshotKey), "Workflow liveness snapshot key is invalid");
  const base = `https://api.github.com/repos/${repository}`;
  const encodedWorkflow = encodeURIComponent(check.workflow);
  const encodedEvent = encodeURIComponent(check.expected_event);
  const encodedSnapshot = encodeURIComponent(snapshotKey);
  try {
    const listing = await fetchJson(
      `${base}/actions/workflows/${encodedWorkflow}/runs?event=${encodedEvent}&per_page=1&page=1&watchdog_snapshot=${encodedSnapshot}`,
      token,
    );
    return workflowLivenessResult(check, listing.workflow_runs, now);
  } catch (error) {
    if (error?.status === 404) {
      return {
        ...workflowLivenessResult(check, [], now),
        observation_error: error.message,
      };
    }
    throw error;
  }
}

function sha256(value) {
  return require("node:crypto").createHash("sha256").update(value).digest("hex");
}

function parseJsonFilesFromArtifact(zipPath) {
  const names = spawnSync("unzip", ["-Z1", zipPath], { encoding: "utf8" });
  invariant(names.status === 0, "Unable to list watchdog artifact ZIP");
  const files = [];
  for (const name of names.stdout.split(/\r?\n/).filter(Boolean)) {
    if (!name.endsWith(".json")) continue;
    const extracted = spawnSync("unzip", ["-p", zipPath, name], {
      encoding: "utf8",
      maxBuffer: 30 * 1024 * 1024,
    });
    if (extracted.status !== 0) continue;
    try {
      files.push({
        name,
        sha256: sha256(extracted.stdout),
        json: JSON.parse(extracted.stdout),
      });
    } catch {}
  }
  return files;
}

async function artifactsForRun(repository, runId, token, directory) {
  const base = `https://api.github.com/repos/${repository}`;
  const listing = await githubJson(
    `${base}/actions/runs/${runId}/artifacts?per_page=100`,
    token,
  );
  const results = [];
  for (const artifact of listing.artifacts || []) {
    if (artifact.expired) continue;
    const response = await fetch(artifact.archive_download_url, {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
        "x-github-api-version": "2022-11-28",
        "user-agent": "SupplementScout-Automation-Reliability-Watchdog/1.0",
      },
    });
    invariant(response.ok, `GitHub artifact download ${response.status}`);
    const zipPath = path.join(directory, `${artifact.id}.zip`);
    fs.writeFileSync(zipPath, Buffer.from(await response.arrayBuffer()));
    results.push({ artifact, files: parseJsonFilesFromArtifact(zipPath) });
  }
  return results;
}

function jsonFile(files, name) {
  return files.find((file) => file.name === name || path.basename(file.name) === name) || null;
}

function validateEbayApplyArtifacts({ run, artifact, files }) {
  const applyFile = jsonFile(files, "production-apply.json");
  const postflightFile = jsonFile(files, "production-db-postflight.json");
  const verificationFile = jsonFile(files, "approved-artifact-verification.json");
  invariant(applyFile && postflightFile, "eBay apply artifact missing apply or postflight evidence");
  const apply = applyFile.json;
  const postflight = postflightFile.json;
  const verification = verificationFile?.json || null;
  invariant(run.event === "workflow_dispatch" || run.event === "schedule", "eBay apply run event invalid");
  if (run.event === "workflow_dispatch") {
    invariant(verification, "eBay manual apply artifact missing approved verification evidence");
    invariant(apply.commit_sha === verification.commit_sha, "eBay apply commit evidence mismatch");
  } else {
    invariant(!verification, "eBay scheduled apply must not contain manual approval verification evidence");
    invariant(!apply.approved_dry_run_id && !apply.approved_artifact_id && !apply.approved_commit_sha && !apply.approved_manifest_sha256 && !apply.approved_report_sha256, "eBay scheduled apply contains manual approval provenance");
  }
  invariant(run.head_sha === apply.commit_sha, "eBay apply commit evidence mismatch");
  invariant(run.conclusion === "cancelled" || run.conclusion === "success", "eBay apply run must be success or cancelled after postflight");
  invariant(["PASS", "PASS_WITH_REVIEW"].includes(apply.result) && apply.mode === "execute-apply", "eBay apply evidence did not pass");
  assertArtifactMembership(apply);
  assertArtifactMembership(postflight);
  const executableCount = apply.executable_plan_count;
  const reviewCount = apply.review_row_count;
  invariant(apply.approved_mapping_count === MEMBERSHIP.count && Number.isInteger(executableCount) && executableCount > 0 && apply.executed_plan_count === executableCount && Number.isInteger(reviewCount) && reviewCount >= 0 && executableCount + reviewCount === MEMBERSHIP.count && apply.blocked_row_count === 0, "eBay apply scope drift");
  const executionIds = sortedStrings(apply.execution_offer_ids || []);
  const reviewIds = sortedStrings((apply.review_rows || []).map((row) => row.offer_id));
  invariant(executionIds.length === executableCount && new Set(executionIds).size === executableCount && reviewIds.length === reviewCount && new Set(reviewIds).size === reviewCount && executionIds.every((id) => !reviewIds.includes(id)), "eBay apply scope drift");
  invariant(apply.classification?.VERIFY_NO_CHANGE === executableCount && Object.keys(apply.classification || {}).length === 1, "eBay apply executed a non-freshness action");
  const logical = apply.expected_deltas?.logical_field_deltas || {};
  const rows = apply.expected_deltas?.row_count_deltas || {};
  invariant(logical.last_checked_at_updates === executableCount && ["offer_price_updates","offer_stock_updates","offer_shipping_updates","offer_total_updates","offer_url_updates","mapping_url_updates"].every((field) => logical[field] === 0), "eBay apply expected logical deltas drift");
  invariant(["products","product_variants","retailer_products","offers","price_history"].every((field) => rows[field] === 0), "eBay apply expected row-count deltas drift");
  invariant(postflight.result === "PASS" && postflight.approved_mapping_count === MEMBERSHIP.count && postflight.executable_plan_count === executableCount && postflight.freshness_change_count === executableCount && postflight.executed_plan_count === executableCount && postflight.review_row_count === reviewCount && postflight.blocked_row_count === 0, "eBay postflight scope drift");
  invariant(["price_change_count","stock_change_count","shipping_change_count","total_change_count","offer_url_change_count","mapping_url_change_count","price_history_delta"].every((field) => postflight[field] === 0), "eBay postflight delta drift");
  invariant(/^sha256:[0-9a-f]{64}$/.test(artifact.digest || ""), "eBay apply artifact digest missing");
  invariant(/^[0-9a-f]{64}$/.test(postflight.postflight_hash || ""), "eBay postflight hash missing");
  return { apply, postflight, verification, postflightFileSha256: postflightFile.sha256 };
}

function validateEbayIdempotencyArtifacts({ run, artifact, files, applyEvidence }) {
  const reportFile = jsonFile(files, "production-dry-run.json");
  const contractFile = jsonFile(files, "production-dry-run-contract.json");
  invariant(reportFile && contractFile, "eBay independent idempotency artifact missing dry-run report or contract");
  invariant(!jsonFile(files, "production-apply.json") && !jsonFile(files, "production-db-postflight.json"), "eBay independent idempotency artifact contains apply/postflight evidence");
  const report = reportFile.json;
  const contract = contractFile.json;
  assertArtifactMembership(report);
  assertArtifactMembership(contract);
  const apply = applyEvidence.apply;
  const executableCount = apply.executable_plan_count;
  const reviewCount = apply.review_row_count;
  invariant(run.conclusion === "success" && run.head_sha === apply.commit_sha, "eBay independent idempotency run status or commit mismatch");
  invariant(["PASS", "PASS_WITH_REVIEW"].includes(report.result) && report.mode === "dry-run" && report.executed_plan_count === 0, "eBay independent idempotency run was not read-only");
  invariant(report.approved_mapping_count === MEMBERSHIP.count && report.executable_plan_count === executableCount && report.review_row_count === reviewCount && report.blocked_row_count === 0, "eBay independent idempotency scope drift");
  invariant(contract.approved_mapping_count === MEMBERSHIP.count && contract.executable_plan_count === executableCount && contract.review_row_count === reviewCount && contract.blocked_row_count === 0, "eBay independent idempotency contract scope drift");
  const applyIds = sortedStrings(apply.execution_offer_ids);
  const idempotencyIds = sortedStrings(report.execution_offer_ids);
  const applyReviews = sortedStrings(apply.review_rows.map((row) => row.offer_id));
  const idempotencyReviews = sortedStrings(report.review_rows.map((row) => row.offer_id));
  invariant(JSON.stringify(applyIds) === JSON.stringify(idempotencyIds), "eBay independent idempotency executable offer IDs drift");
  invariant(JSON.stringify(applyReviews) === JSON.stringify(idempotencyReviews), "eBay independent idempotency review offer IDs drift");
  invariant(report.executable_source_fingerprint === apply.executable_source_fingerprint, "eBay independent idempotency executable source fingerprint drift");
  invariant(report.review_scope_fingerprint === apply.approved_review_scope_fingerprint || report.review_scope_fingerprint === apply.review_scope_fingerprint, "eBay independent idempotency review scope fingerprint drift");
  invariant(JSON.stringify(report.expected_deltas) === JSON.stringify(apply.expected_deltas), "eBay independent idempotency expected deltas drift");
  invariant(report.classification?.VERIFY_NO_CHANGE === executableCount, "eBay independent idempotency executable classification drift");
  invariant(/^sha256:[0-9a-f]{64}$/.test(artifact.digest || ""), "eBay independent idempotency artifact digest missing");
  return { report, contract, reportFileSha256: reportFile.sha256, contractFileSha256: contractFile.sha256 };
}

function buildEbaySplitRunAttestation({ applyRun, applyArtifact, applyEvidence, idempotencyRun, idempotencyArtifact, idempotencyEvidence }) {
  const apply = applyEvidence.apply;
  const postflight = applyEvidence.postflight;
  const idempotency = idempotencyEvidence.report;
  const executionOfferIds = sortedStrings(apply.execution_offer_ids);
  const reviewOfferIds = sortedStrings(apply.review_rows.map((row) => row.offer_id));
  const attestation = {
    schema_version: 1,
    kind: "ebay-split-run-correlation-attestation",
    evidence_model: "split-run-v1",
    result: "PASS",
    retailer_id: "12",
    retailer: "eBay UK",
    apply_run_id: String(applyRun.id),
    apply_artifact_id: String(applyArtifact.id),
    apply_artifact_digest: applyArtifact.digest,
    apply_commit_sha: apply.commit_sha,
    apply_database_writes: apply.executed_plan_count,
    apply_executed_plan_count: apply.executed_plan_count,
    idempotency_run_id: String(idempotencyRun.id),
    idempotency_artifact_id: String(idempotencyArtifact.id),
    idempotency_artifact_digest: idempotencyArtifact.digest,
    idempotency_database_writes: 0,
    idempotency_executed_plan_count: idempotency.executed_plan_count,
    idempotency_result: "PASS",
    commit_sha: apply.commit_sha,
    manifest_sha256: apply.approved_manifest_sha256 || apply.manifest_sha256,
    source_fingerprint: apply.source_fingerprint,
    full_capture_fingerprint: apply.approved_full_capture_fingerprint || apply.full_capture_fingerprint,
    executable_source_fingerprint: apply.executable_source_fingerprint,
    review_scope_fingerprint: apply.approved_review_scope_fingerprint || apply.review_scope_fingerprint,
    plan_fingerprint: apply.plan_fingerprint,
    idempotency_plan_fingerprint: idempotency.plan_fingerprint,
    postflight_hash: postflight.postflight_hash,
    postflight_file_sha256: applyEvidence.postflightFileSha256,
    approved_mapping_count: apply.approved_mapping_count,
    executable_plan_count: apply.executable_plan_count,
    executed_plan_count: apply.executed_plan_count,
    review_row_count: apply.review_row_count,
    blocked_row_count: apply.blocked_row_count,
    execution_offer_ids: executionOfferIds,
    review_offer_ids: reviewOfferIds,
    expected_deltas: apply.expected_deltas,
    actual_deltas: {
      freshness: postflight.freshness_change_count,
      price: postflight.price_change_count,
      stock: postflight.stock_change_count,
      shipping: postflight.shipping_change_count,
      total: postflight.total_change_count,
      offer_url: postflight.offer_url_change_count,
      mapping_url: postflight.mapping_url_change_count,
      price_history: postflight.price_history_delta,
    },
    price_history_delta: postflight.price_history_delta,
    database_writes: apply.executed_plan_count,
    split_run_reason: "APPLY_AND_POSTFLIGHT_SUCCEEDED_ORIGINAL_JOB_CANCELLED_DURING_IDEMPOTENCY",
  };
  attestation.attestation_fingerprint = canonicalHash(attestation);
  return attestation;
}

async function buildEbaySplitRunEvidence(repository, stages, token, directory) {
  if (!stages?.apply?.run_id || !stages?.capture?.run_id || stages.capture.run_id === stages.apply.run_id) return null;
  const base = `https://api.github.com/repos/${repository}`;
  const [applyRun, idempotencyRun] = await Promise.all([
    githubJson(`${base}/actions/runs/${stages.apply.run_id}`, token),
    githubJson(`${base}/actions/runs/${stages.capture.run_id}`, token),
  ]);
  const [applyArtifacts, idempotencyArtifacts] = await Promise.all([
    artifactsForRun(repository, stages.apply.run_id, token, directory),
    artifactsForRun(repository, stages.capture.run_id, token, directory),
  ]);
  for (const applyArtifact of applyArtifacts) {
    let applyEvidence = null;
    try { applyEvidence = validateEbayApplyArtifacts({ run: applyRun, artifact: applyArtifact.artifact, files: applyArtifact.files }); } catch {}
    if (!applyEvidence) continue;
    for (const idempotencyArtifact of idempotencyArtifacts) {
      try {
        const idempotencyEvidence = validateEbayIdempotencyArtifacts({ run: idempotencyRun, artifact: idempotencyArtifact.artifact, files: idempotencyArtifact.files, applyEvidence });
        return buildEbaySplitRunAttestation({ applyRun, applyArtifact: applyArtifact.artifact, applyEvidence, idempotencyRun, idempotencyArtifact: idempotencyArtifact.artifact, idempotencyEvidence });
      } catch {}
    }
  }
  return null;
}

function configuredStage(profile, stage) {
  const names = profile?.stages?.[stage];
  invariant(
    Array.isArray(names),
    `Watchdog ${stage} stage is not configured for retailer ${profile?.id ?? "unknown"}`,
  );
  return names;
}

function hasConfiguredStage(profile, stage) {
  return Array.isArray(profile?.stages?.[stage]) && profile.stages[stage].length > 0;
}

function stageDefinitions(profile) {
  return WORKFLOW_STAGE_NAMES
    .map((stage) => [stage, configuredStage(profile, stage)])
    .filter(([, names]) => names.length > 0);
}

function resolveWorkflowStage(profile, stage, acceptedNames, run, job) {
  const accepted = new Set(acceptedNames);
  const matches = (job.steps || []).filter((step) => accepted.has(step.name));
  const executed = matches.filter((step) => step.conclusion !== "skipped");
  invariant(
    executed.length <= 1,
    `Multiple executed steps match ${stage} for retailer profile ${profile.id}`,
  );
  const step = executed[0] || matches[0] || null;
  return step ? {
    run_id: String(run.id),
    run_url: run.html_url,
    job_id: job.id === undefined || job.id === null ? null : String(job.id),
    job_name: job.name || null,
    step_name: step.name,
    completed_at: step.completed_at || run.updated_at,
    head_sha: run.head_sha || null,
    conclusion: step.conclusion || null,
  } : null;
}

function workflowAttempt(profile, run, jobs) {
  const definitions = stageDefinitions(profile);
  if (!definitions.length) return null;
  const captureNames = new Set(configuredStage(profile, "capture"));
  const matchingJobs = (jobs || []).filter((job) => {
    if (profile.job_name) return job.name === profile.job_name;
    const names = new Set((job.steps || []).map((step) => step.name));
    return [...captureNames].some((name) => names.has(name));
  });
  invariant(matchingJobs.length <= 1, `Multiple jobs match retailer profile ${profile.id}`);
  if (!matchingJobs.length) return null;
  const job = matchingJobs[0];
  if (job.conclusion === "skipped" && !(job.steps || []).length) return null;
  const jobConclusion = job.conclusion || run.conclusion || null;
  const stages = {};
  for (const [stage, acceptedNames] of definitions) {
    stages[stage] = resolveWorkflowStage(
      profile,
      stage,
      acceptedNames,
      run,
      job,
    );
  }
  const applyConclusion = stages.apply?.conclusion;
  const captureConclusion = stages.capture?.conclusion;
  const operation = applyConclusion && applyConclusion !== "skipped"
    ? "APPLY_ATTEMPT"
    : captureConclusion === "success"
      ? "READ_ONLY"
      : "INCOMPLETE";
  const complete = jobConclusion === "success" &&
    definitions.every(([stage]) => stages[stage]?.conclusion === "success");
  const readOnlyComplete = jobConclusion === "success" &&
    operation === "READ_ONLY" &&
    definitions
      .filter(([stage]) => stage !== "capture")
      .every(([stage]) => stages[stage]?.conclusion === "skipped");
  const result = complete
    ? "COMPLETE_SUCCESS"
    : readOnlyComplete
      ? "READ_ONLY_COMPLETE"
      : "FAILED_OR_INCOMPLETE";
  let reviewPublication = null;
  if (profile.review_publication) {
    const publicationJobs = (jobs || []).filter(
      (candidate) => candidate.name === profile.review_publication.job_name,
    );
    invariant(
      publicationJobs.length <= 1,
      `Multiple review publication jobs match retailer profile ${profile.id}`,
    );
    const publicationJob = publicationJobs[0] || null;
    const publicationSteps = (publicationJob?.steps || []).filter(
      (step) => step.name === profile.review_publication.step_name,
    );
    invariant(
      publicationSteps.length <= 1,
      `Multiple review publication steps match retailer profile ${profile.id}`,
    );
    const publicationStep = publicationSteps[0] || null;
    if (publicationJob || publicationStep) {
      reviewPublication = {
        run_id: String(run.id),
        job_id: publicationJob?.id == null ? null : String(publicationJob.id),
        job_name: publicationJob?.name || null,
        job_conclusion: publicationJob?.conclusion || null,
        step_name: publicationStep?.name || null,
        conclusion: publicationStep?.conclusion || null,
      };
    }
  }
  return {
    run_id: String(run.id),
    run_url: run.html_url,
    event: run.event || null,
    head_sha: run.head_sha || null,
    run_conclusion: run.conclusion || null,
    job_conclusion: jobConclusion,
    created_at: run.created_at || null,
    updated_at: run.updated_at || null,
    job_id: job.id === undefined || job.id === null ? null : String(job.id),
    job_name: job.name || null,
    ...(profile.job_name ? { profile_selection_confirmed: (job.steps || []).some(step =>
      (step.conclusion && step.conclusion !== "skipped") || step.status === "in_progress") } : {}),
    operation,
    result,
    stages,
    review_publication: reviewPublication,
  };
}

function workflowRunSummary(run) {
  return {
    run_id: String(run.id),
    run_url: run.html_url,
    event: run.event || null,
    head_sha: run.head_sha || null,
    run_conclusion: run.conclusion || null,
    ...(run.status ? { run_status: run.status } : {}),
    created_at: run.created_at || null,
    updated_at: run.updated_at || null,
  };
}

function successfulStages(attempt) {
  if (!attempt) return { capture: null, apply: null, db_postflight: null, idempotency: null };
  return Object.fromEntries(["capture", "apply", "db_postflight", "idempotency"].map((stage) => [stage, attempt.stages[stage]?.conclusion === "success" ? attempt.stages[stage] : null]));
}

function selectWorkflowAttempts(attempts) {
  const compareRunIds = (left, right) => {
    if (/^\d+$/.test(left) && /^\d+$/.test(right)) {
      const leftId = BigInt(left);
      const rightId = BigInt(right);
      return rightId > leftId ? 1 : rightId < leftId ? -1 : 0;
    }
    return right.localeCompare(left);
  };
  const ordered = [...attempts].sort((left, right) => {
    const leftTime = Date.parse(left.created_at || left.updated_at || "") || 0;
    const rightTime = Date.parse(right.created_at || right.updated_at || "") || 0;
    if (rightTime !== leftTime) return rightTime - leftTime;
    return compareRunIds(left.run_id, right.run_id);
  });
  return {
    latestAttempt: ordered[0] || null,
    lastCompleteSuccess: ordered.find((attempt) => attempt.result === "COMPLETE_SUCCESS") || null,
    latestOrdinaryAttempt: ordered.find((attempt) => attempt.event === "schedule") || null,
    lastCompleteOrdinarySuccess: ordered.find((attempt) => attempt.event === "schedule" && attempt.result === "COMPLETE_SUCCESS") || null,
  };
}

function ebaySplitStages(attempts) {
  const applyAttempt = attempts.find((attempt) =>
    attempt.run_conclusion === "success" &&
    attempt.stages.apply?.conclusion === "success" &&
    attempt.stages.db_postflight?.conclusion === "success"
  );
  if (!applyAttempt) return null;
  const idempotencyAttempt = attempts.find((attempt) =>
    attempt.run_id !== applyAttempt.run_id &&
    attempt.head_sha === applyAttempt.head_sha &&
    attempt.result === "READ_ONLY_COMPLETE" &&
    attempt.stages.capture?.conclusion === "success"
  );
  if (!idempotencyAttempt) return null;
  return {
    capture: idempotencyAttempt.stages.capture,
    apply: applyAttempt.stages.apply,
    db_postflight: applyAttempt.stages.db_postflight,
    idempotency: idempotencyAttempt.stages.capture,
  };
}

async function workflowHistoryPage({ repository, workflow, token, page, event = null, snapshotKey, freshnessCutoff, cache, fetchJson = githubJson }) {
  invariant(event === null || event === "schedule", "Workflow history event filter is invalid");
  invariant(typeof snapshotKey === "string" && /^[A-Za-z0-9_.:-]{1,100}$/.test(snapshotKey), "Workflow history snapshot key is invalid");
  invariant(
    typeof freshnessCutoff === "string" && Number.isFinite(Date.parse(freshnessCutoff)),
    "Workflow history freshness cutoff is invalid",
  );
  const historyCache = cache || new Map();
  const cacheKey = `${snapshotKey}:${freshnessCutoff}:${workflow}:${event || "all"}:${page}`;
  if (!historyCache.has(cacheKey)) {
    historyCache.set(cacheKey, (async () => {
      const base = `https://api.github.com/repos/${repository}`;
      const encodedWorkflow = encodeURIComponent(workflow);
      const encodedSnapshot = encodeURIComponent(snapshotKey);
      const eventQuery = event ? `event=${event}&` : "";
      const listing = await fetchJson(`${base}/actions/workflows/${encodedWorkflow}/runs?${eventQuery}per_page=${WORKFLOW_RUNS_PER_PAGE}&page=${page}&watchdog_snapshot=${encodedSnapshot}`, token);
      invariant(Array.isArray(listing.workflow_runs), "Workflow history response is invalid");
      const listedRuns = listing.workflow_runs;
      let anchorRuns = [];
      if (page === 1) {
        const encodedCreated = encodeURIComponent(`>=${freshnessCutoff}`);
        const anchor = await fetchJson(`${base}/actions/workflows/${encodedWorkflow}/runs?${eventQuery}created=${encodedCreated}&per_page=1&page=1&watchdog_snapshot=${encodedSnapshot}`, token);
        invariant(Array.isArray(anchor.workflow_runs), "Workflow history freshness anchor response is invalid");
        invariant(anchor.workflow_runs.length <= 1, "Workflow history freshness anchor returned too many runs");
        anchorRuns = anchor.workflow_runs;
        for (const run of anchorRuns) {
          invariant(run.id !== undefined && run.id !== null, "Workflow history freshness anchor run ID is missing");
          const createdAt = Date.parse(run.created_at || "");
          invariant(
            Number.isFinite(createdAt) && createdAt >= Date.parse(freshnessCutoff),
            "Workflow history freshness anchor returned a run older than the requested cutoff",
          );
        }
      }
      const listedIds = new Set(listedRuns.map((run) => String(run.id)));
      const recoveredRunIds = anchorRuns
        .filter((run) => !listedIds.has(String(run.id)))
        .map((run) => String(run.id));
      const uniqueRuns = new Map();
      for (const run of [...anchorRuns, ...listedRuns]) {
        if (!uniqueRuns.has(String(run.id))) uniqueRuns.set(String(run.id), run);
      }
      const runs = [...uniqueRuns.values()].sort((left, right) => {
        const timeDifference = Date.parse(right.created_at || 0) - Date.parse(left.created_at || 0);
        if (timeDifference !== 0) return timeDifference;
        return Number(right.id || 0) - Number(left.id || 0);
      });
      const entries = [];
      for (const run of runs) {
        invariant(event === null || run.event === event, "Workflow history returned an unrelated event");
        const jobsKey = `jobs:${repository}:${snapshotKey}:${run.id}`;
        if (!historyCache.has(jobsKey)) historyCache.set(jobsKey, fetchJson(`${base}/actions/runs/${run.id}/jobs?per_page=100&watchdog_snapshot=${encodedSnapshot}`, token));
        const jobs = await historyCache.get(jobsKey);
        entries.push({ run, jobs: jobs.jobs || [] });
      }
      return {
        entries,
        listedRunCount: listedRuns.length,
        recoveredRunIds,
      };
    })());
  }
  return historyCache.get(cacheKey);
}

// Recognize only the existing disjoint schedule/dispatch condition. Unknown
// expressions remain unresolved; never evaluate repository text as JavaScript.
function scheduledJobCron(source, jobName) {
  const lines = source.split(/\r?\n/);
  const starts = lines.flatMap((line, index) => line === `  ${jobName}:` ? [index] : []);
  if (starts.length !== 1) return null;
  const start = starts[0] + 1;
  const end = lines.findIndex((line, index) => index >= start && /^  [a-z0-9-]+:/.test(line));
  const conditions = lines.slice(start, end < 0 ? undefined : end).filter(line => /^    if: /.test(line));
  if (conditions.length !== 1) return null;
  const match = conditions[0].match(/^    if: \$\{\{ (.*?)\(\(github\.event_name == 'schedule' && github\.event\.schedule == '([^']+)'\) \|\| \(github\.event_name == 'workflow_dispatch' && (.*)\)\) \}\}$/);
  if (!match) return null;
  const prefix = match[1].replace(/(?:inputs|vars)\.[a-zA-Z_]+ (?:==|!=) '[^']*'|github\.ref == 'refs\/heads\/main'|always\(\)/g, "");
  if (!/^[\s&]+$/.test(prefix)) return null;
  const manual = match[3].replace(/inputs\.[a-zA-Z_]+ (?:==|!=) '[^']*'/g, "");
  if (!/^[\s&|()]+$/.test(manual)) return null;
  let depth = 0;
  for (const char of manual) {
    if (char === "(") depth++;
    if (char === ")" && --depth < 0) return null;
  }
  return depth === 0 ? match[2] : null;
}

async function workflowProfileSelection(profile, run, jobs, { repository, token, cache, fetchJson }) {
  const candidates = jobs.filter(job => job.name === profile.job_name);
  const job = candidates.length === 1 ? candidates[0] : null;
  const unknown = { selection: "INCOMPLETE", expectation: "UNKNOWN", job_name: profile.job_name || null };
  if (!job || job.conclusion !== "skipped" || (job.steps || []).length) return unknown;
  if (run.event !== "schedule") return { ...unknown, selection: "NOT_SELECTED" };
  if (!/^[a-f0-9]{40}$/.test(run.head_sha || "")) return unknown;
  const key = `workflow-definition:${repository}:${profile.workflow}:${run.head_sha}`;
  if (!cache.has(key)) cache.set(key, fetchJson(`https://api.github.com/repos/${repository}/contents/.github/workflows/${encodeURIComponent(profile.workflow)}?ref=${run.head_sha}`, token));
  const file = await cache.get(key);
  invariant(file.encoding === "base64" && file.size <= 256 * 1024 && typeof file.content === "string", "Workflow definition evidence is invalid");
  const source = Buffer.from(file.content, "base64").toString("utf8");
  const targetCron = scheduledJobCron(source, job.name);
  if (!targetCron) return unknown;
  const selected = jobs.filter(row => row.conclusion !== "skipped" && (row.steps || []).length)
    .map(row => ({ job_id: String(row.id), job_name: row.name, cron: scheduledJobCron(source, row.name) }))
    .filter(row => row.cron !== null);
  const crons = new Set(selected.map(row => row.cron));
  if (crons.size !== 1 || crons.has(targetCron)) return { ...unknown, expected_cron: targetCron, selected_jobs: selected };
  return { selection: "EXPECTED_SKIP", expectation: "NOT_SELECTED", job_name: job.name, job_id: String(job.id), expected_cron: targetCron, selected_jobs: selected, head_sha: run.head_sha, workflow_blob_sha: file.sha, workflow_definition_sha256: canonicalHash(source) };
}

async function runStages(profile, repository, token, options = {}) {
  const emptyStages = { capture: null, apply: null, db_postflight: null, idempotency: null };
  if (!profile.workflow) return { stages: emptyStages, applyRunId: null, latestAttempt: null, lastCompleteSuccess: null, latestOrdinaryAttempt: null, lastCompleteOrdinarySuccess: null, latestListedRun: null, latestListedOrdinaryRun: null, unmatchedRecentRuns: [], scannedRunCount: 0, historyTruncated: false, historyRecoveredRunIds: [] };
  const workflowHistoryCache = options.workflowHistoryCache || new Map();
  const historySnapshotKey = options.historySnapshotKey || `standalone-${Date.now()}`;
  const historyFreshnessCutoff = options.historyFreshnessCutoff || new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const fetchJson = options.fetchJson || githubJson;
  const attempts = [];
  const seen = new Set();
  const unmatchedRecentRuns = [];
  const historyRecoveredRunIds = [];
  const listedRuns = [];
  const ordinaryRuns = [];
  let scannedRunCount = 0;
  let historyTruncated = false;
  let event = null;
  let page = 1;
  for (let request = 1; request <= MAX_WORKFLOW_RUN_PAGES; request++) {
    const historyPage = await workflowHistoryPage({ repository, workflow: profile.workflow, token, page, event, snapshotKey: historySnapshotKey, freshnessCutoff: historyFreshnessCutoff, cache: workflowHistoryCache, fetchJson });
    const { entries } = historyPage;
    historyRecoveredRunIds.push(...historyPage.recoveredRunIds);
    for (const { run, jobs } of entries) {
      if (seen.has(String(run.id))) continue;
      seen.add(String(run.id));
      scannedRunCount += 1;
      listedRuns.push(workflowRunSummary(run));
      const attempt = workflowAttempt(profile, run, jobs);
      const selection = !attempt && profile.job_name
        ? await workflowProfileSelection(profile, run, jobs, { repository, token, cache: workflowHistoryCache, fetchJson }) : null;
      if (run.event === "schedule" && selection?.selection !== "EXPECTED_SKIP") ordinaryRuns.push(workflowRunSummary(run));
      if (attempt) attempts.push(attempt);
      else if (unmatchedRecentRuns.length < 10) {
        unmatchedRecentRuns.push({
          ...workflowRunSummary(run),
          job_count: jobs.length,
          job_names: jobs.map((job) => job.name || null),
          ...(selection ? { profile_selection: selection } : {}),
        });
      }
    }
    const selected = selectWorkflowAttempts(attempts);
    if (selected.latestAttempt && selected.lastCompleteSuccess && selected.latestOrdinaryAttempt && selected.lastCompleteOrdinarySuccess
      && (event === "schedule" || selected.latestAttempt.event === "schedule")) break;
    // Spend the existing four-page budget on ordinary history once the latest
    // actual attempt/success are known, rather than walking manual-run noise.
    if (!event && selected.latestAttempt && selected.lastCompleteSuccess) {
      event = "schedule";
      page = 1;
    } else {
      if (historyPage.listedRunCount < WORKFLOW_RUNS_PER_PAGE) break;
      page++;
    }
    if (request === MAX_WORKFLOW_RUN_PAGES) historyTruncated = true;
  }
  const selected = selectWorkflowAttempts(attempts);
  const latestListedRun = selectWorkflowAttempts(listedRuns).latestAttempt;
  const latestListedOrdinaryRun = selectWorkflowAttempts(ordinaryRuns).latestAttempt;
  let stages = successfulStages(selected.lastCompleteSuccess);
  let correlationModel = "SAME_RUN";
  if (String(profile.id) === "12" && !selected.lastCompleteSuccess) {
    const split = ebaySplitStages(attempts);
    if (split) { stages = split; correlationModel = "EBAY_SPLIT_RUN_V1_CANDIDATE"; }
  }
  return { stages, applyRunId: stages.apply?.run_id || null, ...selected, latestListedRun, latestListedOrdinaryRun, unmatchedRecentRuns, scannedRunCount, historyTruncated, historyRecoveredRunIds: sortedStrings(historyRecoveredRunIds), correlationModel };
}

async function contractFromArtifacts(repository, runId, token, options = {}) {
  if (!runId) return null;
  const base = `https://api.github.com/repos/${repository}`;
  const listing = await githubJson(
    `${base}/actions/runs/${runId}/artifacts?per_page=100`,
    token,
  );
  const directory = fs.mkdtempSync(
    path.join(os.tmpdir(), "supplementscout-watchdog-"),
  );
  try {
    if (String(options.profile?.id) === "12") {
      const split = await buildEbaySplitRunEvidence(repository, options.stages, token, directory);
      if (split) return findContractEvidence(split);
    }
    const candidates = [];
    const reviewScopeCandidates = [];
    for (const artifact of listing.artifacts || []) {
      if (artifact.expired) continue;
      if (!artifactBelongsToProfile(options.profile, artifact)) continue;
      const response = await fetch(artifact.archive_download_url, {
        headers: {
          accept: "application/vnd.github+json",
          authorization: `Bearer ${token}`,
          "x-github-api-version": "2022-11-28",
          "user-agent": "SupplementScout-Automation-Reliability-Watchdog/1.0",
        },
      });
      invariant(response.ok, `GitHub artifact download ${response.status}`);
      const zipPath = path.join(directory, `${artifact.id}.zip`);
      fs.writeFileSync(zipPath, Buffer.from(await response.arrayBuffer()));
      const names = spawnSync("unzip", ["-Z1", zipPath], {
        encoding: "utf8",
      });
      invariant(names.status === 0, "Unable to list watchdog artifact ZIP");
      const artifactCandidates = [];
      const artifactReviewScopeCandidates = [];
      const artifactScopeWitnesses = [];
      const artifactPostflights = [];
      for (const name of names.stdout.split(/\r?\n/).filter(Boolean)) {
        if (!name.endsWith(".json")) continue;
        const extracted = spawnSync("unzip", ["-p", zipPath, name], {
          encoding: "utf8",
          maxBuffer: 20 * 1024 * 1024,
        });
        if (extracted.status !== 0) continue;
        try {
          const parsed = JSON.parse(extracted.stdout);
          const found = findContractEvidence(parsed);
          const scopeWitness = findApprovedScopeEvidence(parsed, options.profile);
          const postflight = findPostflightScopeEvidence(parsed);
          if (isExecutionContractCandidate(found)) artifactCandidates.push(found);
          else if (found?.review_offer_ids) artifactReviewScopeCandidates.push(found);
          if (scopeWitness) artifactScopeWitnesses.push(scopeWitness);
          if (postflight) artifactPostflights.push(postflight);
        } catch {}
      }
      for (const candidate of artifactCandidates) {
        candidates.push(bindApprovedScopeEvidence(
          candidate,
          artifactScopeWitnesses,
          artifactPostflights,
        ));
      }
      reviewScopeCandidates.push(...artifactReviewScopeCandidates);
    }
    const selected = candidates.sort((left, right) => {
      const score = (value) => ["execution_offer_ids","expected_deltas","commit_sha","manifest_sha256","source_fingerprint","plan_fingerprint","postflight_hash","idempotency_result","database_writes"].filter((field) => value[field] !== null && value[field] !== undefined).length;
      return score(right) - score(left);
    })[0] || null;
    if (!selected || selected.review_offer_ids) return selected;
    const matchingReviewScopes = reviewScopeCandidates.filter((candidate) =>
      candidate.manifest_sha256 === selected.manifest_sha256 &&
      candidate.approved_mapping_count === selected.approved_mapping_count &&
      candidate.executable_plan_count === selected.executable_plan_count &&
      candidate.review_row_count === selected.review_row_count &&
      candidate.blocked_row_count === selected.blocked_row_count
    );
    if (!matchingReviewScopes.length) return selected;
    const serializedScopes = new Set(matchingReviewScopes.map((candidate) => JSON.stringify(sortedStrings(candidate.review_offer_ids))));
    invariant(serializedScopes.size === 1, "Artifact review offer scopes disagree");
    return { ...selected, review_offer_ids: sortedStrings(matchingReviewScopes[0].review_offer_ids) };
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function artifactBelongsToProfile(profile, artifact) {
  const prefix = profile?.artifact_name_prefix || DEFAULT_ARTIFACT_PREFIXES.get(String(profile?.id));
  return !prefix || String(artifact?.name || "").startsWith(prefix);
}

async function databaseEvidence(config, env, dependencies = {}) {
  const session = await withPostgresRoleSession(
    {
      connectionString: normalizeConnectionString(
        env.AUTOMATION_WATCHDOG_VALIDATOR_DATABASE_URL,
        "validator",
      ),
      applicationName: "automation-reliability-watchdog",
      ClientClass: dependencies.Client || Client,
      defaultReadOnly: true,
      readOnly: true,
      role: VALIDATOR_ROLE,
      expectedSessionUser: VALIDATOR_LOGIN,
      kind: "validator",
    },
    async (client) => {
      const ids = activeRetailerProfiles(config).map((row) => String(row.id));
      const result = await client.query(
        OFFER_FRESHNESS_SQL,
        [ids, MAXIMUM_CURRENT_OFFER_AGE_HOURS, config.commercial_freshness.warning_horizon_hours],
      );
      return result.rows;
    },
  );
  return new Map(session.result.map((row) => [String(row.retailer_id), row]));
}

async function run(options, dependencies = {}) {
  const config = dependencies.config || loadConfig();
  const env = dependencies.env || process.env;
  const repository = env.GITHUB_REPOSITORY;
  const token = env.GITHUB_TOKEN;
  invariant(/^[-\w.]+\/[-\w.]+$/.test(repository || ""), "GITHUB_REPOSITORY is invalid");
  invariant(token, "GITHUB_TOKEN is required");
  const now = dependencies.now || new Date();
  let database = new Map();
  let databaseError = null;
  try {
    database = await (dependencies.databaseEvidence || databaseEvidence)(
      config,
      env,
      dependencies,
    );
  } catch (error) {
    databaseError = error.message;
  }
  const retailers = [];
  let monitoringInfrastructureError = null;
  const workflowHistoryCache = new Map();
  const historySnapshotKey = env.GITHUB_RUN_ID || now.toISOString();
  const platformChecks = [];
  const platformWarnings = [];
  const platformFailures = [];
  for (const check of config.platform_checks) {
    try {
      const result = await (
        dependencies.workflowLivenessCheck || workflowLivenessCheck
      )(check, repository, token, now, { snapshotKey: historySnapshotKey });
      platformChecks.push(result);
      if (result.warning_code) platformWarnings.push(result.warning_code);
      if (result.failure_code) platformFailures.push(result.failure_code);
    } catch (error) {
      monitoringInfrastructureError ||= error.message;
      platformChecks.push({
        id: check.id,
        type: check.type,
        workflow: check.workflow,
        expected_event: check.expected_event,
        status: "MONITORING_INFRASTRUCTURE_ERROR",
        last_scheduled_run_id: null,
        last_scheduled_run_url: null,
        last_scheduled_run_created_at: null,
        age_minutes: null,
        warning_code: null,
        failure_code: null,
        monitoring_error: error.message,
      });
    }
  }
  const historyFreshnessCutoff = new Date(
    now.getTime() - config.maximum_success_age_hours * 60 * 60 * 1000,
  ).toISOString();
  for (const profile of activeRetailerProfiles(config)) {
    let stages = { capture: null, apply: null, db_postflight: null };
    let contract = null;
    let monitoringError = null;
    try {
      const stageResult = await (dependencies.runStages || runStages)(
        profile,
        repository,
        token,
        { workflowHistoryCache, historySnapshotKey, historyFreshnessCutoff },
      );
      stages = {
        ...stageResult.stages,
        latest_attempt: stageResult.latestAttempt,
        last_complete_success: stageResult.lastCompleteSuccess,
        latest_ordinary_attempt: stageResult.latestOrdinaryAttempt,
        last_complete_ordinary_success: stageResult.lastCompleteOrdinarySuccess,
        latest_listed_workflow_run: stageResult.latestListedRun,
        latest_listed_ordinary_run: stageResult.latestListedOrdinaryRun,
        unmatched_recent_runs: stageResult.unmatchedRecentRuns,
        scanned_run_count: stageResult.scannedRunCount,
        history_truncated: stageResult.historyTruncated,
        history_anchor_recovered_run_ids: stageResult.historyRecoveredRunIds,
        correlation_model: stageResult.correlationModel,
      };
      contract = await (
        dependencies.contractFromArtifacts || contractFromArtifacts
      )(repository, stageResult.applyRunId, token, { profile, stages });
    } catch (error) {
      monitoringError = error.message;
      monitoringInfrastructureError ||= error.message;
    }
    const evaluated = evaluateRetailer(
      {
        profile,
        stages,
        contract,
        database: database.get(String(profile.id)) || null,
      },
      now,
      config.maximum_success_age_hours,
    );
    if (monitoringError) {
      evaluated.failures.unshift("MONITORING_EVIDENCE_ERROR");
      evaluated.monitoring_error = monitoringError;
      evaluated.result = "FAIL";
    }
    retailers.push(
      applyOperationalSignals(applyMonitoredBacklog(
        evaluated,
        config.monitored_backlog.retailers[String(profile.id)],
      ), profile, config, now),
    );
  }
  const databaseWrites = 0;
  const summary = summarizeWatchdogResult(retailers, {
    databaseError,
    monitoringError: monitoringInfrastructureError,
    databaseWrites,
    globalFailures: platformFailures,
  });
  const report = {
    schema_version: 2,
    kind: "automation-reliability-watchdog",
    result: summary.result,
    monitor_status: summary.monitorStatus,
    closeout_snapshot_sha256:
      config.monitored_backlog.closeout_snapshot_sha256,
    maximum_success_age_hours: config.maximum_success_age_hours,
    generated_at: now.toISOString(),
    retailer_count: retailers.length,
    registered_retailer_count: config.retailers.length,
    inactive_retailer_ids: config.retailers.filter(profile => profile.enabled === false).map(profile => String(profile.id)),
    failed_retailer_count: retailers.filter((row) => row.result === "FAIL").length,
    monitored_retailer_count: retailers.filter(
      (row) => row.result === "PASS_WITH_MONITORED_BACKLOG",
    ).length,
    review_retailer_count: retailers.filter(
      (row) => row.result === "PASS_WITH_REVIEW",
    ).length,
    database_error: databaseError,
    global_failures: summary.globalFailures,
    global_warnings: [...new Set([...platformWarnings, ...retailers.flatMap(row => [
      ...(row.commercial_freshness?.warnings || []), ...(row.schedule_liveness?.warning_code ? [row.schedule_liveness.warning_code] : []),
    ])])],
    platform_checks: platformChecks,
    retailers,
    database_writes: databaseWrites,
  };
  fs.mkdirSync(path.dirname(options.output), { recursive: true });
  fs.writeFileSync(options.output, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

async function main(argv = process.argv.slice(2)) {
  const report = await run(parseArgs(argv));
  console.log(JSON.stringify({
    result: report.result,
    monitor_status: report.monitor_status,
    retailer_count: report.retailer_count,
    failed_retailer_count: report.failed_retailer_count,
    database_writes: report.database_writes,
  }));
  process.exitCode = watchdogExitCode(report.monitor_status) || undefined;
  return report;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  commercialFreshnessResult,
  retailerScheduleLiveness,
  applyOperationalSignals,
  activeRetailerProfiles,
  OFFER_FRESHNESS_SQL,
  CONFIG_PATH,
  VALIDATOR_LOGIN,
  VALIDATOR_ROLE,
  applyMonitoredBacklog,
  artifactBelongsToProfile,
  bindApprovedScopeEvidence,
  buildEbaySplitRunAttestation,
  buildEbaySplitRunEvidence,
  contractFromArtifacts,
  databaseEvidence,
  evaluateRetailer,
  correlateEvidence,
  findApprovedScopeEvidence,
  findContractEvidence,
  findPostflightScopeEvidence,
  isExecutionContractCandidate,
  validateEbayApplyArtifacts,
  validateEbayIdempotencyArtifacts,
  hoursSince,
  loadConfig,
  main,
  parseArgs,
  run,
  runStages,
  selectWorkflowAttempts,
  scopePartitionEvidence,
  stageDefinitions,
  summarizeWatchdogResult,
  workflowAttempt,
  workflowProfileSelection,
  scheduledJobCron,
  workflowRunSummary,
  workflowHistoryPage,
  workflowLivenessCheck,
  workflowLivenessResult,
  watchdogExitCode,
};
