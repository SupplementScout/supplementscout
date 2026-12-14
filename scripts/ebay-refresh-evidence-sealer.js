const { MEMBERSHIP, bindMembership, assertArtifactMembership, assertMembershipRows } = require("./lib/ebay-membership");
const fs = require("node:fs");
const path = require("node:path");
const { canonicalHash, sortedStrings, validateAppliedCommercialDeltas } = require("./lib/ebay-artifact-bound-contract");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "tmp", "ebay-offer-refresh");
function invariant(condition, message) { if (!condition) throw new Error(message); }
function read(name) { return JSON.parse(fs.readFileSync(path.join(OUT, name), "utf8")); }

function seal({ apply, baseline, postflight, idempotency, env = process.env }) {
  for (const value of [apply, postflight, idempotency]) assertArtifactMembership(value);
  if (baseline?.membership_version != null) {
    assertArtifactMembership(baseline);
    assertMembershipRows(baseline.snapshot.rows, "database", MEMBERSHIP, { reviewOfferIds: apply.review_rows.map(row => String(row.offer_id)) });
  }
  invariant(/^[0-9a-f]{40}$/.test(env.GITHUB_SHA || ""), "Correlated eBay evidence requires the workflow commit SHA");
  invariant(["PASS", "PASS_WITH_REVIEW"].includes(apply.result) && apply.approved_mapping_count === MEMBERSHIP.count && apply.executable_plan_count > 0 && apply.executed_plan_count === apply.executable_plan_count && apply.review_row_count + apply.executable_plan_count === MEMBERSHIP.count && apply.blocked_row_count === 0, "eBay apply contract drift");
  const commercialPlans = validateAppliedCommercialDeltas(apply, postflight, { event: env.GITHUB_EVENT_NAME, attempt: env.GITHUB_RUN_ATTEMPT });
  const priceCount = apply.classification.UPDATE_PRICE || 0;
  const restockCount = apply.classification.UPDATE_STOCK || 0;
  invariant(apply.commit_sha === env.GITHUB_SHA && /^[0-9a-f]{64}$/.test(apply.manifest_sha256 || "") && ["full_capture_fingerprint","executable_source_fingerprint","review_scope_fingerprint","plan_fingerprint"].every((field) => /^[0-9a-f]{64}$/.test(apply[field] || "")), "eBay apply correlation binding missing");
  if (env.GITHUB_EVENT_NAME === "workflow_dispatch") invariant(/^[1-9][0-9]*$/.test(apply.approved_dry_run_id || "") && /^[1-9][0-9]*$/.test(apply.approved_artifact_id || "") && apply.approved_commit_sha === env.GITHUB_SHA && /^[0-9a-f]{64}$/.test(apply.approved_manifest_sha256 || "") && /^[0-9a-f]{64}$/.test(apply.approved_report_sha256 || ""), "eBay approved dry-run correlation binding missing");
  invariant(postflight.result === "PASS" && postflight.approved_mapping_count === MEMBERSHIP.count && postflight.executable_plan_count === apply.executable_plan_count && postflight.executed_plan_count === apply.executed_plan_count && postflight.review_row_count === apply.review_row_count && postflight.blocked_row_count === 0, "eBay DB postflight scope drift");
  invariant(["PASS", "PASS_WITH_REVIEW"].includes(idempotency.result) && idempotency.approved_mapping_count === MEMBERSHIP.count && idempotency.executed_plan_count === 0 && idempotency.blocked_row_count === 0, "eBay idempotency contract drift");
  const approvedIds = sortedStrings(apply.execution_offer_ids), idempotencyIds = new Set(idempotency.execution_offer_ids.map(String));
  const idempotencyReviewIds = new Set((idempotency.review_rows || []).map((row) => String(row.offer_id)));
  const demotedIds = approvedIds.filter((offerId) => !idempotencyIds.has(offerId));
  invariant(approvedIds.every((offerId) => idempotencyIds.has(offerId) ? idempotency.classifications?.[offerId] === "VERIFY_NO_CHANGE" : idempotencyReviewIds.has(offerId)), "eBay idempotency approved executable scope contains drift without review isolation");
  const retainedIds = approvedIds.filter((offerId) => idempotencyIds.has(offerId));
  invariant([...commercialPlans.keys()].every(id => approvedIds.includes(id) && idempotencyIds.has(id)), "eBay confirmed commercial change is missing fresh idempotency evidence");
  const availability = new Map((idempotency.source || []).map(row => [String(row.offer_id), row.shipping_availability_status]));
  const sourceMap = new Map(idempotency.semantic_source_rows.map((row) => [String(row.offer_id), row]));
  const expectedSourceFingerprints = new Map((apply.source_row_fingerprints || []).map((row) => [String(row.offer_id), row.semantic_fingerprint]));
  invariant(expectedSourceFingerprints.size === MEMBERSHIP.count && retainedIds.every((id) => sourceMap.has(id) && canonicalHash(sourceMap.get(id)) === expectedSourceFingerprints.get(id)), "eBay idempotency retained executable source drift");
  const planMap = new Map(idempotency.semantic_plan_rows.executable.map((row) => [String(row.offer_id), row]));
  const baselineMap = new Map((baseline?.snapshot?.rows || []).map((row) => [String(row.offer_id), row]));
  const expectedPlanFingerprints = new Map((apply.plan_row_fingerprints || []).map((row) => [String(row.offer_id), row.semantic_fingerprint]));
  invariant(baseline?.result === "PASS" && baseline?.profile === "ebay-uk" && baseline?.snapshot?.row_count === MEMBERSHIP.count && baselineMap.size === MEMBERSHIP.count, "eBay idempotency baseline evidence missing");
  invariant(expectedPlanFingerprints.size === approvedIds.length && approvedIds.every((id) => expectedPlanFingerprints.has(id)), "eBay apply plan-row fingerprints missing");
  const restoredPlans = retainedIds.map((id) => {
    const freshPlan = planMap.get(id), before = baselineMap.get(id);
    invariant(freshPlan?.before_state?.offer && before?.last_checked_at, `eBay idempotency plan or baseline missing for offer ${id}`);
    const commercialPlan = commercialPlans.get(id);
    if (commercialPlan) {
      const observed = freshPlan.before_state.offer, planned = commercialPlan.offer.values;
      const restock = commercialPlan.operation_type === "UPDATE_STOCK";
      invariant((!restock || availability.get(id) === "IN_STOCK")
        && canonicalHash(commercialPlan) === expectedPlanFingerprints.get(id)
        && ["price", "shipping_cost", "total_price"].every(field => Number(observed[field]) === Number(planned[field])
          && Number(before[field]) === Number(commercialPlan.before_state.offer[field]))
        && ["in_stock", "url"].every(field => observed[field] === planned[field] && before[field] === commercialPlan.before_state.offer[field]),
      `eBay confirmed commercial change differs from the immutable before or after state for offer ${id}`);
      return commercialPlan;
    }
    const restored = JSON.parse(JSON.stringify(freshPlan));
    restored.before_state.offer.last_checked_at = before.last_checked_at;
    invariant(canonicalHash(restored) === expectedPlanFingerprints.get(id), `eBay idempotency plan drift outside freshness for offer ${id}`);
    return restored;
  });
  if (!demotedIds.length) invariant(canonicalHash({ executable_offer_ids: approvedIds, executable: restoredPlans, expected_deltas: apply.expected_deltas }) === apply.plan_fingerprint, "eBay idempotency approved plan fingerprint drift outside freshness");
  invariant(idempotency.commit_sha === env.GITHUB_SHA, "eBay idempotency commit binding missing");
  return {
    schema_version: 2,
    kind: "ebay-offer-refresh-correlated-evidence-v2",
    result: "PASS",
    retailer_id: "12",
    retailer: "eBay UK",
    run_id: String(env.GITHUB_RUN_ID),
    run_url: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`,
    commit_sha: env.GITHUB_SHA,
    manifest_sha256: apply.manifest_sha256,
    source_fingerprint: apply.source_fingerprint,
    full_capture_fingerprint: apply.full_capture_fingerprint,
    executable_source_fingerprint: apply.executable_source_fingerprint,
    review_scope_fingerprint: apply.review_scope_fingerprint,
    approved_full_capture_fingerprint: apply.approved_full_capture_fingerprint,
    approved_review_scope_fingerprint: apply.approved_review_scope_fingerprint,
    plan_fingerprint: apply.plan_fingerprint,
    approved_dry_run_id: apply.approved_dry_run_id,
    approved_artifact_id: apply.approved_artifact_id,
    approved_commit_sha: apply.approved_commit_sha,
    approved_manifest_sha256: apply.approved_manifest_sha256,
    approved_report_sha256: apply.approved_report_sha256,
    idempotency_full_capture_fingerprint: idempotency.full_capture_fingerprint,
    idempotency_executable_source_fingerprint: idempotency.executable_source_fingerprint,
    idempotency_review_scope_fingerprint: idempotency.review_scope_fingerprint,
    idempotency_plan_fingerprint: idempotency.plan_fingerprint,
    idempotency_demoted_offer_ids: demotedIds,
    idempotency_promoted_offer_ids: sortedStrings(idempotency.execution_offer_ids.filter((id) => !approvedIds.includes(String(id)))),
    postflight_hash: postflight.postflight_hash,
    ...bindMembership(),
    approved_mapping_count: MEMBERSHIP.count,
    executable_plan_count: apply.executable_plan_count,
    executed_plan_count: apply.executed_plan_count,
    review_row_count: apply.review_row_count,
    blocked_row_count: 0,
    execution_offer_ids: apply.execution_offer_ids.map(String),
    review_rows: apply.review_rows,
    expected_deltas: apply.expected_deltas,
    actual_deltas: { freshness: apply.executed_plan_count, price: priceCount, stock: restockCount, shipping: 0, total: priceCount, offer_url: 0, mapping_url: 0, price_history: priceCount },
    price_history_delta: priceCount,
    database_writes: apply.executed_plan_count,
    idempotency_result: "PASS",
    completed_at: postflight.completed_at,
  };
}

function main() {
  const evidence = seal({ apply: read("production-apply.json"), baseline: read("production-db-baseline.json"), postflight: read("production-db-postflight.json"), idempotency: read("production-dry-run.json") });
  fs.writeFileSync(path.join(OUT, "production-correlated-evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(JSON.stringify(evidence));
}
if (require.main === module) { try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { seal };
