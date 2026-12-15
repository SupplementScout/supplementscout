const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { canonicalJson } = require('../canonical-json');
const { canonicalizeTimestamps, timestampEpochNanoseconds } = require('../canonical-timestamp');
const { sealArtifact } = require('./artifacts');
const { deltasForChanges, sumDeltas } = require('./action-contract');

const MAXIMUM_SEQUENTIAL_CHILDREN = 50;
const MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD = 20;
const MINIMUM_PARENT_WINDOW_MS = 30 * 60000;
const HEX64 = /^[0-9a-f]{64}$/;
const UNCHANGED_FIELDS = Object.freeze({ price:false, stock:false, url:false, blocked:false });

function requireScope(value, message) {
  if (!value) { const error = new Error(`Exact confirmation scope: ${message}`); error.code = 'EXACT_CONFIRMATION_SCOPE_BLOCKED'; error.stage = 'EXACT_CONFIRMATION_SCOPE'; throw error; }
}
function sortedIds(values) {
  requireScope(Array.isArray(values) && values.every(id => typeof id === 'string' && /^[1-9]\d*$/.test(id)), 'invalid offer IDs');
  requireScope(new Set(values).size === values.length, 'duplicate offer IDs');
  return [...values].sort((a, b) => Number(a) - Number(b));
}
function idsHash(ids) { return crypto.createHash('sha256').update(JSON.stringify(sortedIds(ids))).digest('hex'); }
function orderedHash(value) { return crypto.createHash('sha256').update(canonicalJson(value)).digest('hex'); }
function stateFingerprint(targets) {
  const sorted = [...targets].sort((a, b) => Number(a.offer_id) - Number(b.offer_id));
  return orderedHash(canonicalizeTimestamps(sorted));
}
function loadExactConfirmationScope(root, config) {
  const policy = config.exact_confirmation_scope;
  requireScope(policy && /^config\/retailers\/[a-z0-9-]+\.json$/.test(policy.path), 'missing approval evidence');
  requireScope(fs.existsSync(path.join(root, policy.path)), 'missing approval evidence file');
  const text = fs.readFileSync(path.join(root, policy.path), 'utf8').replace(/\r\n/g, '\n');
  requireScope(crypto.createHash('sha256').update(text).digest('hex') === policy.sha256, 'approval evidence SHA mismatch');
  const evidence = JSON.parse(text);
  const environment = policy.target_environment ?? 'PRODUCTION';
  requireScope(evidence.schema_version === 1 && evidence.kind === 'owner-approved-exact-confirmation-subset'
    && evidence.authority === policy.authority && typeof policy.authority === 'string'
    && String(evidence.retailer_id) === String(config.retailer_id) && evidence.retailer_slug === config.retailer_slug
    && evidence.segment === policy.segment
    && evidence.approved_manifest_sha256 === config.manifest_sha256
    && evidence.active_count === config.approved_mapping_count, 'approval identity mismatch');
  requireScope(['PRODUCTION', 'STAGING'].includes(environment)
    && (evidence.target_environment ?? 'PRODUCTION') === environment, 'approval environment mismatch');
  const ids = sortedIds(evidence.execution_offer_ids), reviews = sortedIds(evidence.review_offer_ids);
  const deferred = environment === 'STAGING' ? sortedIds(evidence.deferred_confirmation_offer_ids) : [];
  requireScope(ids.length === evidence.execution_count && reviews.length === evidence.review_count
    && sortedIds([...ids, ...reviews, ...deferred]).length === evidence.active_count
    && idsHash(ids) === evidence.execution_ids_sha256, 'approval partition/hash mismatch');
  const source = evidence.source_evidence;
  requireScope(environment === 'STAGING'
    ? HEX64.test(source?.staging_dry_run_sha256)
    : source?.run_id && source.artifact_id && HEX64.test(source.zip_sha256), 'missing artifact provenance');
  return evidence;
}

// Checks the freshly built native plan; it neither selects rows nor grants an approval.
function enforceExactConfirmationScope(run, evidence, validations, config, now = Date.now()) {
  const environment = config.exact_confirmation_scope?.target_environment ?? 'PRODUCTION';
  const staging = environment === 'STAGING';
  requireScope(evidence && ['PRODUCTION', 'STAGING'].includes(environment)
    && (evidence.target_environment ?? 'PRODUCTION') === environment
    && run.target === environment.toLowerCase() && !run.reviewed && run.isolateUnsafe === true, 'unsupported execution context');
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
  const deferred = staging ? sortedIds(evidence.deferred_confirmation_offer_ids) : [];
  const expectedConfirmations = sortedIds([...actual, ...deferred]);
  requireScope(JSON.stringify(sortedIds(run.classification.rows.map(row => String(row.offer_id)))) === JSON.stringify(expectedConfirmations)
    && run.classification.rows.every(row => row.action === 'VERIFY_NO_CHANGE'), 'additional/changed executable classifier rows');
  const reviews = sortedIds((run.classification.quarantined_rows || []).map(row => String(row.offer_id)));
  requireScope(JSON.stringify(reviews) === JSON.stringify(sortedIds(evidence.review_offer_ids)), 'excluded review IDs drift');
  requireScope(sortedIds([...expectedConfirmations, ...reviews]).length === evidence.active_count, 'classified scope drift');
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
    ...(staging ? { deferred_confirmation_count: deferred.length, staging_dry_run_sha256: evidence.source_evidence.staging_dry_run_sha256 }
      : { source_run_id: evidence.source_evidence.run_id, source_artifact_id: evidence.source_evidence.artifact_id }) };
}
function readSealedJson(file, sha256) {
  const bytes = fs.readFileSync(file);
  requireScope(crypto.createHash('sha256').update(bytes).digest('hex') === sha256, 'manual evidence SHA mismatch');
  return JSON.parse(bytes);
}

function manualSourceExpiry(source, config, now) {
  const captured = Date.parse(source?.captured_at), expires = Date.parse(source?.valid_until);
  requireScope(HEX64.test(source?.raw_sha256) && HEX64.test(source?.semantic_sha256)
    && captured <= now && expires > now && expires - captured <= config.guardrails.source_freshness_hours * 3600000,
    'manual confirmation source expired or invalid');
  requireScope(expires > now + MINIMUM_PARENT_WINDOW_MS, 'manual confirmation source cannot cover the minimum parent approval window');
  return expires;
}

function requireManualRow(row, expected, target, review) {
  const plan = row.atomic_plan;
  requireScope(target && expected
    && row.retailer_product_id === expected.mapping_id && String(target.mapping_id) === expected.mapping_id
    && row.external_product_id === target.external_product_id && row.external_variant_id === target.external_variant_id
    && plan.meta.plan_fingerprint === expected.plan_fingerprint
    && String(plan.product.id) === String(target.canonical_product_id)
    && String(plan.product_variant.id) === String(target.canonical_variant_id)
    && row.source_captured_at === review.source.captured_at
    && row.action === 'VERIFY_NO_CHANGE' && canonicalJson(row.changed_fields) === canonicalJson(UNCHANGED_FIELDS)
    && canonicalJson(row.expected_deltas) === canonicalJson(deltasForChanges(UNCHANGED_FIELDS))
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

// Use the URL namespace for stable RFC 9562 v5 identities. A restarted invocation
// refers to the same control rows, including an interrupted run with zero commits.
function manualControlId(sha256, segment, label) {
  const namespace = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex');
  const id = crypto.createHash('sha1').update(namespace).update(`urn:supplementscout:exact-confirmations:${sha256}:${segment}:${label}`).digest().subarray(0,16);
  id[6] = (id[6] & 0x0f) | 0x50;
  id[8] = (id[8] & 0x3f) | 0x80;
  const hex = id.toString('hex');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

function loadSequentialManualConfirmation(config, args, manifest, binding, now) {
  const approval = config.exact_manual_confirmation?.sequential_sha256;
  requireScope(HEX64.test(approval) && approval === args.manualConfirmation, 'sequential manual approval is not pinned');
  const review = readSealedJson(args.approvalIndex, approval);
  requireScope(review.schema_version === 1 && typeof review.kind === 'string' && review.kind === config.exact_manual_confirmation.sequential_index_kind
    && review.executable === false && review.authorization_granted === false
    && review.target_environment === 'PRODUCTION' && review.target_project_ref === binding.ref
    && review.retailer_id === config.retailer_id && review.approved_manifest_sha256 === config.manifest_sha256
    && review.migration_count === binding.versions.length && review.migration_fingerprint === binding.fingerprint,
  'sequential manual approval identity or ledger drift');
  const expires = manualSourceExpiry(review.source, config, now);
  requireScope(HEX64.test(review.source.retained_capture?.sha256), 'manual retained source seal missing');
  const scope = review.segments?.find(row => row.segment === args.scopeSegment);
  requireScope(scope && new Set(review.segments.map(row => row.segment)).size === review.segments.length, 'unknown or duplicate manual segment');
  const targets = new Map(manifest.rows.map(row => [String(row.offer_id), row]));
  const excluded = new Set([...review.consumed_canary_rows.map(row => row.offer_id), ...review.prior_stock_scope_excluded_ids, ...review.catalogue_hold_ids]);
  const allOfferIds = [], allMappingIds = [];
  for (const section of review.segments) {
    const allowed = new Set(manifest.scope_segments?.[section.segment]?.map(String));
    requireScope(section.children.length > 0 && section.children.length <= MAXIMUM_SEQUENTIAL_CHILDREN
      && orderedHash(section.children.map(child => child.exact_membership_sha256)) === section.exact_membership_sha256,
    'manual segment child count or fingerprint drift');
    for (const [index, child] of section.children.entries()) {
      requireScope(child.ordinal === index + 1 && child.count === child.rows.length
        && child.count > 0 && child.count <= MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD
        && orderedHash(child.rows) === child.exact_membership_sha256, 'manual child membership drift');
      for (const row of child.rows) {
        requireScope(allowed.has(row.offer_id) && !excluded.has(row.offer_id)
          && String(targets.get(row.offer_id)?.mapping_id) === row.mapping_id, 'manual membership outside approved segment');
        allOfferIds.push(row.offer_id);
        allMappingIds.push(row.mapping_id);
      }
    }
    requireScope(section.children.reduce((count, child) => count + child.count, 0) === section.count, 'manual segment row count drift');
  }
  requireScope(sortedIds(allOfferIds).length === review.row_count && sortedIds(allMappingIds).length === review.row_count
    && review.segments.reduce((count, section) => count + section.children.length, 0) === review.child_count
    && review.expected_business_delta.last_checked_at === review.row_count
    && Object.entries(review.expected_business_delta).every(([field, count]) => field === 'last_checked_at' || count === 0),
  'manual aggregate scope drift');
  const { artifact, artifactSha256 } = require('../../import-products').loadDryRunArtifact(args.validatedPackage);
  const planSha = review.evidence.original_plans.sha256;
  requireScope(artifactSha256 === planSha && crypto.createHash('sha256').update(fs.readFileSync(args.validatedPackage)).digest('hex') === planSha,
    'manual dry-run exact bytes drift');
  const plans = new Map(artifact.plans.map(entry => [String(entry.resolved_plan.offer.id), entry]));
  requireScope(plans.size === artifact.plans.length, 'duplicate manual dry-run plan');
  const reviewedChildren = scope.children.map(child => {
    const rows = child.rows.map(expected => {
      const entry = plans.get(expected.offer_id);
      const plan = entry?.resolved_plan;
      const target = targets.get(expected.offer_id);
      requireScope(entry?.plan_fingerprint === expected.plan_fingerprint && plan?.meta.target_environment === review.target_environment
        && plan.meta.target_project_ref === review.target_project_ref && plan.meta.source_captured_at === review.source.captured_at
        && plan.meta.source_snapshot_sha256 === review.source.semantic_sha256, 'manual dry-run plan source or fingerprint drift');
      const row = { offer_id:expected.offer_id, retailer_product_id:expected.mapping_id,
        external_product_id:target.external_product_id, external_variant_id:target.external_variant_id,
        action:'VERIFY_NO_CHANGE', changed_fields:UNCHANGED_FIELDS, source_captured_at:review.source.captured_at,
        expected_deltas:deltasForChanges(UNCHANGED_FIELDS), atomic_plan:plan };
      requireManualRow(row, expected, target, review);
      return row;
    });
    return { rows, expected_deltas:sumDeltas(rows) };
  });
  const controlId = (label) => manualControlId(approval, scope.segment, label);
  const toTargets = section => section.children.flatMap(child => child.rows.map(row => targets.get(row.offer_id)));
  return {
    review, expires, reviewedChildren, targetRows:toTargets(scope),
    predecessorRows:review.segments.slice(0, review.segments.indexOf(scope)).flatMap(toTargets),
    segment:{ segment:scope.segment, parent_plan_id:controlId('parent'), child_plan_ids:scope.children.map(child => controlId(`child:${child.ordinal}`)) },
  };
}

function loadExactManualConfirmation(root, config, args, manifest, binding, now = Date.now()) {
  const policy = config.exact_manual_confirmation;
  requireScope(args.target === 'production' && args.mode === 'apply' && args.scopeSegment
    && config.preparation_only === true && args.validatedPackage && args.sourceCapture, 'manual approval or execution context missing');
  if (args.approvalIndex) return loadSequentialManualConfirmation(config, args, manifest, binding, now);
  requireScope(policy?.sha256 === args.manualConfirmation
    && /^config\/retailers\/[a-z0-9-]+\.json$/.test(policy.path)
    && args.validatedPackage && args.sourceCapture, 'manual approval or execution context missing');
  const review = readSealedJson(path.join(root, policy.path), policy.sha256);
  requireScope(review.schema_version === 1 && review.kind === 'exact-manual-offer-confirmation'
    && review.target_environment === 'PRODUCTION' && review.target_project_ref === binding.ref
    && review.retailer_id === config.retailer_id && review.retailer_slug === config.retailer_slug
    && review.approved_manifest_sha256 === config.manifest_sha256
    && review.migration_count === binding.versions.length && review.migration_fingerprint === binding.fingerprint,
  'manual approval identity or ledger drift');
  const expires = manualSourceExpiry(review.source, config, now);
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
    && scopeIds.length > 0 && scopeIds.length <= MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD && idsHash(rows.map(row => row.offer_id)) === idsHash(scopeIds)
    && prepared.validation[0].artifact_fingerprint === fingerprint && prepared.validation[0].valid === true
    && prepared.validation[0].status === 'DRY_RUN_VALIDATED' && prepared.validation[0].row_count === rows.length,
  'manual child artifact or validation drift');
  const targets = new Map(manifest.rows.map(row => [String(row.offer_id), row]));
  const approved = new Map(segment.rows.map(row => [row.offer_id, row]));
  const available = new Set(manifest.scope_segments?.[segment.segment]?.map(String));
  for (const row of rows) {
    requireScope(available.has(row.offer_id), 'manual membership outside approved segment');
    requireManualRow(row, approved.get(row.offer_id), targets.get(row.offer_id), review);
  }
  requireScope(canonicalJson(core.expected_deltas) === canonicalJson(sumDeltas(rows)), 'manual aggregate delta drift');
  return { review, segment:{...segment, child_plan_ids:[segment.child_plan_id]}, reviewedChildren:[prepared.child],
    targetRows:scopeIds.map(id => targets.get(id)), predecessorRows:[], expires };
}

module.exports = { enforceExactConfirmationScope, idsHash, loadExactConfirmationScope, loadExactManualConfirmation,
  sortedIds, stateFingerprint, MAXIMUM_SEQUENTIAL_CHILDREN, MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD, MINIMUM_PARENT_WINDOW_MS };
