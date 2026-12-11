const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { canonicalJson } = require('../canonical-json');
const { canonicalizeTimestamps, timestampEpochNanoseconds } = require('../canonical-timestamp');
const { sealArtifact } = require('./artifacts');
const { deltasForChanges, sumDeltas } = require('./action-contract');

function requireScope(value, message) {
  if (!value) { const error = new Error(`Exact confirmation scope: ${message}`); error.code = 'EXACT_CONFIRMATION_SCOPE_BLOCKED'; error.stage = 'EXACT_CONFIRMATION_SCOPE'; throw error; }
}
function sortedIds(values) {
  requireScope(Array.isArray(values) && values.every(id => typeof id === 'string' && /^[1-9]\d*$/.test(id)), 'invalid offer IDs');
  requireScope(new Set(values).size === values.length, 'duplicate offer IDs');
  return [...values].sort((a, b) => Number(a) - Number(b));
}
function idsHash(ids) { return crypto.createHash('sha256').update(JSON.stringify(sortedIds(ids))).digest('hex'); }
function stateFingerprint(targets) {
  const sorted = [...targets].sort((a, b) => Number(a.offer_id) - Number(b.offer_id));
  return crypto.createHash('sha256').update(canonicalJson(canonicalizeTimestamps(sorted))).digest('hex');
}
function loadExactConfirmationScope(root, config) {
  const policy = config.exact_confirmation_scope;
  requireScope(policy && /^config\/retailers\/[a-z0-9-]+\.json$/.test(policy.path), 'missing approval evidence');
  requireScope(fs.existsSync(path.join(root, policy.path)), 'missing approval evidence file');
  const text = fs.readFileSync(path.join(root, policy.path), 'utf8').replace(/\r\n/g, '\n');
  requireScope(crypto.createHash('sha256').update(text).digest('hex') === policy.sha256, 'approval evidence SHA mismatch');
  const evidence = JSON.parse(text);
  requireScope(evidence.schema_version === 1 && evidence.kind === 'owner-approved-exact-confirmation-subset'
    && evidence.authority === policy.authority && typeof policy.authority === 'string'
    && String(evidence.retailer_id) === String(config.retailer_id) && evidence.retailer_slug === config.retailer_slug
    && evidence.segment === policy.segment
    && evidence.approved_manifest_sha256 === config.manifest_sha256
    && evidence.active_count === config.approved_mapping_count, 'approval identity mismatch');
  const ids = sortedIds(evidence.execution_offer_ids), reviews = sortedIds(evidence.review_offer_ids);
  requireScope(ids.length === evidence.execution_count && reviews.length === evidence.review_count
    && ids.length + reviews.length === evidence.active_count && !ids.some(id => reviews.includes(id))
    && idsHash(ids) === evidence.execution_ids_sha256, 'approval partition/hash mismatch');
  requireScope(evidence.source_evidence.run_id && evidence.source_evidence.artifact_id
    && /^[a-f0-9]{64}$/.test(evidence.source_evidence.zip_sha256), 'missing artifact provenance');
  return evidence;
}

// Checks the freshly built native plan; it neither selects rows nor grants an approval.
function enforceExactConfirmationScope(run, evidence, validations, config, now = Date.now()) {
  requireScope(evidence && run.target === 'production' && !run.reviewed && run.isolateUnsafe === true, 'unsupported execution context');
  requireScope(run.spec.ref === evidence.target_project_ref && run.spec.identity === evidence.target_database_identity
    && String(config.retailer_id) === String(evidence.retailer_id) && config.retailer_slug === evidence.retailer_slug
    && config.manifest_sha256 === evidence.approved_manifest_sha256, 'target/catalogue mismatch');
  requireScope(run.binding.fingerprint === evidence.expected_migration_fingerprint
    && run.binding.versions.length === evidence.expected_migration_count, 'migration binding drift');
  requireScope(Number.isFinite(Date.parse(run.capturedAt)) && Date.parse(run.capturedAt) <= now
    && now - Date.parse(run.capturedAt) <= config.guardrails.source_freshness_hours * 3600000
    && run.snapshot.source_diagnostic?.pagination_completed === true, 'stale/incomplete source');
  const proof = run.exactConfirmationState;
  requireScope(proof?.active === evidence.active_state_sha256 && proof?.historical === evidence.historical_state_sha256
    && proof?.mapped_source === evidence.mapped_source_fingerprint, 'source/DB state drift');
  const rows = run.artifacts.flatMap(artifact => artifact.rows);
  requireScope(['DRY_RUN_READY', 'DRY_RUN_READY_WITH_REVIEW'].includes(run.classification.state), 'classifier blocked');
  const actual = sortedIds(rows.map(row => String(row.offer_id)));
  requireScope(idsHash(actual) === evidence.execution_ids_sha256
    && JSON.stringify(actual) === JSON.stringify(sortedIds(evidence.execution_offer_ids)), 'execution IDs drift');
  requireScope(JSON.stringify(sortedIds(run.classification.rows.map(row => String(row.offer_id)))) === JSON.stringify(actual)
    && run.classification.rows.every(row => row.action === 'VERIFY_NO_CHANGE'), 'additional/changed executable classifier rows');
  const reviews = sortedIds((run.classification.quarantined_rows || []).map(row => String(row.offer_id)));
  requireScope(JSON.stringify(reviews) === JSON.stringify(sortedIds(evidence.review_offer_ids)), 'excluded review IDs drift');
  const delta = { row_count_deltas: { products: 0, product_variants: 0, retailer_products: 0, offers: 0, price_history: 0 },
    logical_field_deltas: { offer_price_updates: 0, offer_shipping_updates: 0, offer_total_updates: 0, offer_stock_updates: 0,
      offer_url_updates: 0, mapping_url_updates: 0, mapping_updated_at_updates: 0, last_checked_at_updates: 1 } };
  for (const row of rows) {
    const plan = row.atomic_plan;
    requireScope(row.action === 'VERIFY_NO_CHANGE' && Object.values(row.changed_fields).every(value => value === false)
      && canonicalJson(row.expected_deltas) === canonicalJson(delta)
      && plan?.offer.action === 'verify_no_change' && String(plan.offer.id) === String(row.offer_id)
      && plan.product.action === 'existing' && plan.product_variant.action === 'existing' && plan.retailer.action === 'existing'
      && String(plan.retailer.id) === String(evidence.retailer_id)
      && plan.retailer_product.action === 'noop' && plan.price_history.action === 'noop'
      && timestampEpochNanoseconds(plan.offer.values.last_checked_at) === timestampEpochNanoseconds(run.capturedAt)
      && timestampEpochNanoseconds(plan.offer.values.last_checked_at) > timestampEpochNanoseconds(plan.expected_state.offer.last_checked_at), 'commercial/catalogue plan or delta');
    for (const field of ['price', 'shipping_cost', 'total_price', 'in_stock', 'url'])
      requireScope(canonicalJson(plan.offer.values[field]) === canonicalJson(plan.expected_state.offer[field]), 'commercial plan values drift');
  }
  requireScope(validations?.length === run.artifacts.length && validations.length > 0, 'missing SQL validation');
  for (const [index, artifact] of run.artifacts.entries()) {
    const { artifact_fingerprint, ...core } = artifact, validation = validations[index];
    const batchDelta = { row_count_deltas: delta.row_count_deltas,
      logical_field_deltas: { ...delta.logical_field_deltas, last_checked_at_updates: artifact.rows.length } };
    requireScope(artifact.state === 'DRY_RUN_READY' && artifact.block === null
      && canonicalJson(artifact.expected_deltas) === canonicalJson(batchDelta)
      && artifact.source_captured_at === run.capturedAt && sealArtifact(core).artifact_fingerprint === artifact_fingerprint
      && canonicalJson(validation.request.artifact) === canonicalJson(artifact)
      && Date.parse(validation.request.validation_expires_at) > now
      && validation.result.valid === true && validation.result.status === 'DRY_RUN_VALIDATED'
      && Number(validation.result.row_count) === artifact.rows.length, 'stale/mismatched SQL validation');
  }
  return { result: 'PASS', execution_count: actual.length, execution_ids_sha256: idsHash(actual), review_count: reviews.length,
    source_run_id: evidence.source_evidence.run_id, source_artifact_id: evidence.source_evidence.artifact_id };
}
function readSealedJson(file, sha256) {
  const bytes = fs.readFileSync(file);
  requireScope(crypto.createHash('sha256').update(bytes).digest('hex') === sha256, 'manual evidence SHA mismatch');
  return JSON.parse(bytes);
}

function loadExactManualConfirmation(root, config, args, manifest, binding, now = Date.now()) {
  const policy = config.exact_manual_confirmation;
  requireScope(args.target === 'production' && args.mode === 'apply' && args.scopeSegment
    && config.preparation_only === true && policy?.sha256 === args.manualConfirmation
    && /^config\/retailers\/[a-z0-9-]+\.json$/.test(policy.path)
    && args.validatedPackage && args.sourceCapture, 'manual approval or execution context missing');
  const review = readSealedJson(path.join(root, policy.path), policy.sha256);
  requireScope(review.schema_version === 1 && review.kind === 'exact-manual-offer-confirmation'
    && review.target_environment === 'PRODUCTION' && review.target_project_ref === binding.ref
    && review.retailer_id === config.retailer_id && review.retailer_slug === config.retailer_slug
    && review.approved_manifest_sha256 === config.manifest_sha256
    && review.migration_count === binding.versions.length && review.migration_fingerprint === binding.fingerprint,
  'manual approval identity or ledger drift');
  const captured = Date.parse(review.source.captured_at), expires = Date.parse(review.source.valid_until);
  requireScope(captured <= now && expires > now && expires - captured <= config.guardrails.source_freshness_hours * 3600000,
    'manual confirmation source expired');
  requireScope(expires > now + 30 * 60000, 'manual confirmation source cannot cover the minimum parent approval window');
  const segment = review.segments.find(row => row.segment === args.scopeSegment);
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
  const controlIds = review.segments.flatMap(row => [row.parent_plan_id, row.child_plan_id]);
  requireScope(segment && controlIds.every(id => uuid.test(id)) && new Set(controlIds).size === controlIds.length,
    'missing or duplicate manual control identifiers');
  const packet = readSealedJson(args.validatedPackage, review.validated_package_sha256);
  requireScope(packet.executable === false && packet.approval_issued === false
    && packet.authorized_proposal_sha256 === review.reviewed_proposal_sha256
    && packet.source_capture_at === review.source.captured_at && packet.source_valid_until === review.source.valid_until,
  'manual confirmation validation evidence drift');
  const prepared = packet.packages.find(row => row.segment === segment.segment);
  requireScope(prepared?.child && prepared.validation?.length === 1, 'manual child not previously validated');
  const { artifact_fingerprint: fingerprint, ...core } = prepared.child;
  const rows = core.rows, scopeIds = sortedIds(segment.rows.map(row => row.offer_id));
  requireScope(fingerprint === segment.reviewed_artifact_fingerprint && sealArtifact(core).artifact_fingerprint === fingerprint
    && core.kind === 'retailer-existing-offer-mixed-batch-execution' && core.state === 'DRY_RUN_READY' && core.block === null
    && core.target_environment === 'PRODUCTION' && core.target_project_ref === binding.ref
    && core.target_database_identity === binding.identity
    && String(core.retailer_id) === String(review.retailer_id) && core.retailer_slug === review.retailer_slug
    && core.expected_migration_fingerprint === binding.fingerprint
    && canonicalJson(core.expected_migration_versions) === canonicalJson(binding.versions)
    && core.source_captured_at === review.source.captured_at && core.source_snapshot_fingerprint === review.source.semantic_sha256
    && scopeIds.length > 0 && scopeIds.length <= 20 && idsHash(rows.map(row => row.offer_id)) === idsHash(scopeIds)
    && prepared.validation[0].artifact_fingerprint === fingerprint && prepared.validation[0].valid === true
    && prepared.validation[0].status === 'DRY_RUN_VALIDATED' && prepared.validation[0].row_count === rows.length,
  'manual child artifact or validation drift');
  const targets = new Map(manifest.rows.map(row => [String(row.offer_id), row]));
  const approved = new Map(segment.rows.map(row => [row.offer_id, row]));
  const available = new Set(manifest.scope_segments?.[segment.segment]?.map(String));
  const delta = deltasForChanges({ price:false, stock:false, url:false });
  for (const row of rows) {
    const plan = row.atomic_plan, expected = approved.get(row.offer_id), target = targets.get(row.offer_id);
    requireScope(target && expected && available.has(row.offer_id)
      && row.retailer_product_id === expected.mapping_id && String(target.mapping_id) === expected.mapping_id
      && row.external_product_id === target.external_product_id && row.external_variant_id === target.external_variant_id
      && plan.meta.plan_fingerprint === expected.plan_fingerprint
      && String(plan.product.id) === String(target.canonical_product_id)
      && String(plan.product_variant.id) === String(target.canonical_variant_id)
      && row.action === 'VERIFY_NO_CHANGE' && Object.values(row.changed_fields).every(value => value === false)
      && canonicalJson(row.expected_deltas) === canonicalJson(delta)
      && plan.offer.action === 'verify_no_change' && String(plan.offer.id) === row.offer_id
      && plan.product.action === 'existing' && plan.product_variant.action === 'existing'
      && plan.retailer.action === 'existing' && String(plan.retailer.id) === String(review.retailer_id)
      && plan.retailer_product.action === 'noop' && String(plan.retailer_product.id) === expected.mapping_id
      && plan.price_history.action === 'noop' && plan.approval.approved === false
      && timestampEpochNanoseconds(plan.offer.values.last_checked_at) === timestampEpochNanoseconds(review.source.captured_at)
      && timestampEpochNanoseconds(plan.expected_state.offer.last_checked_at) < timestampEpochNanoseconds(review.source.captured_at),
    'manual row identity, time or scope drift');
    for (const field of ['price','shipping_cost','total_price','in_stock','url'])
      requireScope(canonicalJson(plan.offer.values[field]) === canonicalJson(plan.expected_state.offer[field]), 'manual commercial values drift');
  }
  requireScope(canonicalJson(core.expected_deltas) === canonicalJson(sumDeltas(rows)), 'manual aggregate delta drift');
  return { review, segment, reviewedChild: prepared.child, targetRows: scopeIds.map(id => targets.get(id)), expires };
}

module.exports = { enforceExactConfirmationScope, idsHash, loadExactConfirmationScope, loadExactManualConfirmation, sortedIds, stateFingerprint };
