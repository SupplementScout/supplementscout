const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");
const { createClient } = require("@supabase/supabase-js");
const {
  buildPublicationRpcRequest,
  fetchActiveExecutionRequests,
  ACTIVE_STATUSES,
  sha256,
} = require("./lib/automation-review-publisher");
const { bindDurableArtifactContract } = require("./lib/sealed-artifacts");
const { migrationBinding } = require("./lib/environment-migrations");
const {
  PROFILES,
  profileFor: publicationProfileFor,
} = require("./lib/automation-review-publication-profiles");

const ROOT = path.resolve(__dirname, "..");
const REPOSITORY = "SupplementScout/supplementscout";
const RETAILER = PROFILES["fit-house"].retailer;
// Review evidence is captured before catalogue execution.  The queue describes
// rows that are deliberately excluded from execution, so its availability must
// not depend on unrelated execution batches finishing successfully.
const CONTRACT_FILE = "automation-review-source-contract.json";
const PENDING_EVIDENCE_REFRESH_MIGRATION = "20261213231000_refresh_unchanged_pending_review_evidence";
const CATALOGUE_TABLES = Object.freeze(["products", "product_variants", "retailer_products", "offers", "price_history"]);
const HEX64 = /^[0-9a-f]{64}$/;

function fail(message) { throw new Error(message); }
function invariant(condition, message) { if (!condition) fail(message); }
function readJson(file) { return JSON.parse(fs.readFileSync(file, "utf8")); }
function fileSha256(file) { return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"); }
function sortedIds(values) { return [...new Set(values.map(String))].sort((a, b) => Number(a) - Number(b) || a.localeCompare(b)); }
function sameJson(left, right, message) { invariant(JSON.stringify(left) === JSON.stringify(right), message); }
function nullable(value) { return value == null ? null : String(value); }
function sameMoney(left, right) { return Number.isFinite(Number(left)) && Number(left).toFixed(2) === Number(right).toFixed(2); }
function profileFor(value = "fit-house") {
  return publicationProfileFor(value, invariant);
}
function profileLabel(profile) { return profile.retailer.name; }
function defaultSource(profile) { return path.join(ROOT, "tmp", profile.sourceDirectory); }
function defaultOutput(profile) { return path.join(ROOT, "tmp", "automation-review-reconciliation", profile.reconciliationFile); }

function insideTmp(value, label) {
  const resolved = path.resolve(value);
  const relative = path.relative(path.join(ROOT, "tmp"), resolved);
  invariant(relative && !relative.startsWith("..") && !path.isAbsolute(relative), `${label} must stay inside tmp`);
  return resolved;
}

function pathsFor(directory, fileNames) {
  const source = path.resolve(directory);
  return Object.fromEntries(Object.entries(fileNames).map(([key, name]) => [key, path.join(source, name)]));
}

function loadAndValidateSource(directory, profileValue = "fit-house", fileNames = null) {
  const profile = profileFor(profileValue);
  fileNames ||= profile.captureFiles;
  const retailer = profile.retailer;
  const label = profileLabel(profile);
  const files = pathsFor(directory, fileNames);
  for (const file of Object.values(files)) invariant(fs.existsSync(file), `Missing ${label} source file ${path.basename(file)}`);
  const report = readJson(files.report);
  const diagnostic = files.diagnostic ? readJson(files.diagnostic) : null;
  const baseline = readJson(files.baseline);

  profile.validateCapture(profile, { report, diagnostic, files, invariant });
  invariant(baseline.schema_version === 1 && baseline.kind === "retailer-offer-refresh-db-baseline" && baseline.result === "PASS" && baseline.profile === profile.postflightProfile, `${label} DB baseline is invalid`);
  invariant(baseline.snapshot?.retailer_id === retailer.id && baseline.snapshot?.retailer_name === retailer.name && baseline.snapshot?.row_count === profile.approvedMappingCount && Array.isArray(baseline.snapshot?.rows) && baseline.snapshot.rows.length === profile.approvedMappingCount, `${label} DB baseline scope drifted`);
  const sourceFingerprint = profile.sourceFingerprint(report, diagnostic, files);
  invariant(/^[0-9a-f]{64}$/.test(sourceFingerprint || ""), `${label} preflight source binding drifted`);

  const baselineByOffer = new Map(baseline.snapshot.rows.map((row) => [String(row.offer_id), row]));
  invariant(baselineByOffer.size === profile.approvedMappingCount, `${label} baseline contains duplicate offers`);
  const partition = profile.validate(profile, { report, diagnostic, baselineByOffer, files, invariant, sameJson, sortedIds });
  const { changedRows, reviewIds } = partition;
  invariant(report.review_row_count === report.review_rows.length && report.review_row_count === changedRows.length, `${label} review row count drifted`);
  sameJson(reviewIds, changedRows.map((row) => row.offer_id), `${label} report and normalized review IDs drifted`);
  invariant(partition.executionIds.every((offerId) => !reviewIds.includes(offerId)), `${label} executable and review scopes overlap`);
  profile.validateChangedRows(profile, changedRows, invariant);
  for (const changed of changedRows) {
    const row = baselineByOffer.get(changed.offer_id);
    invariant(row && String(row.mapping_id) === changed.retailer_product_id, `${label} baseline mapping missing for offer ${changed.offer_id}`);
    invariant(String(row.external_product_id) === changed.external_product_id && String(row.external_variant_id) === changed.external_variant_id, `${label} source identity drift for offer ${changed.offer_id}`);
    invariant(sameMoney(row.price, changed.old_price) && row.in_stock === changed.old_stock, `${label} before-state drift for offer ${changed.offer_id}`);
  }
  return { profile, retailer, files, fileNames, report, diagnostic, baseline, changedRows, baselineByOffer, sourceFingerprint, codeCommit: partition.codeCommit || null };
}

function contractCore(source, env) {
  const profile = source.profile;
  const retailer = source.retailer;
  const fileHashes = Object.fromEntries(Object.entries(source.files).map(([key, file]) => [key, fileSha256(file)]));
  const catalogueOfferIds = sortedIds(source.baseline.snapshot.rows.map((row) => row.offer_id));
  const reviewScopeFingerprint = sha256({
    contract: profile.contractName,
    retailer_id: retailer.id,
    source_fingerprint: source.sourceFingerprint,
    changed_rows: source.changedRows,
  });
  const createdAt = profile.captureTimestamp(source);
  invariant(createdAt && Number.isFinite(Date.parse(createdAt)), `${profileLabel(profile)} capture timestamp is invalid`);
  if (source.codeCommit) invariant(source.codeCommit === String(env.GITHUB_SHA || ""), `${profileLabel(profile)} immutable commit binding drifted`);
  return {
    schema_version: 2,
    kind: "automation-review-source-contract",
    profile: retailer.slug,
    publication_mode: profile.publicationMode,
    repository: REPOSITORY,
    workflow: profile.workflow,
    workflow_name: profile.workflowName,
    run_id: String(env.GITHUB_RUN_ID || ""),
    run_attempt: String(env.GITHUB_RUN_ATTEMPT || ""),
    commit_sha: String(env.GITHUB_SHA || ""),
    created_at: createdAt,
    expires_at: new Date(Date.parse(createdAt) + 24 * 60 * 60 * 1000).toISOString(),
    retailer,
    approved_mapping_count: profile.approvedMappingCount,
    executable_plan_count: source.report.executable_plan_count,
    review_row_count: source.changedRows.length,
    blocked_row_count: 0,
    catalogue_offer_ids: catalogueOfferIds,
    review_offer_ids: source.changedRows.map((row) => row.offer_id),
    source_fingerprint: source.sourceFingerprint,
    review_scope_fingerprint: reviewScopeFingerprint,
    evidence_stage: "pre-execution-review-classification",
    file_names: source.fileNames,
    file_hashes: fileHashes,
    baseline_evidence_hash: source.baseline.evidence_hash,
    plan_fingerprint: sha256({ retailer_id: retailer.id, catalogue_offer_ids: catalogueOfferIds, review_scope_fingerprint: reviewScopeFingerprint, source_fingerprint: source.sourceFingerprint }),
    catalogue_writes: 0,
  };
}

function buildSourceContract(directory, env = process.env, profileValue = "fit-house", fileNames = null) {
  const profile = profileFor(profileValue);
  fileNames ||= profile.captureFiles;
  invariant(env.GITHUB_ACTIONS === "true" && ["schedule", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME) && env.GITHUB_REF === "refs/heads/main" && env.GITHUB_REPOSITORY === REPOSITORY, "RETAILER_REVIEW_SOURCE_CONTEXT_INVALID");
  invariant(/^[1-9][0-9]*$/.test(String(env.GITHUB_RUN_ID || "")) && /^[0-9a-f]{40}$/.test(String(env.GITHUB_SHA || "")), "RETAILER_REVIEW_SOURCE_IDENTITY_INVALID");
  const source = loadAndValidateSource(directory, profile.key, fileNames);
  const core = contractCore(source, env);
  return { ...core, contract_fingerprint: sha256(core) };
}

function bindSource(directory, env = process.env, profileValue = "fit-house") {
  const profile = profileFor(profileValue);
  invariant(env.GITHUB_OUTPUT, "GITHUB_OUTPUT_MISSING");
  directory ||= defaultSource(profile);
  const capture = pathsFor(directory, profile.captureFiles);
  const sealed = pathsFor(directory, profile.sealedFiles);
  for (const [key, sourceFile] of Object.entries(capture)) {
    invariant(fs.existsSync(sourceFile), `Missing ${profileLabel(profile)} source file ${path.basename(sourceFile)}`);
    fs.copyFileSync(sourceFile, sealed[key], fs.constants.COPYFILE_EXCL);
  }
  const contract = buildSourceContract(directory, env, profile.key, profile.sealedFiles);
  const output = path.join(directory, CONTRACT_FILE);
  fs.writeFileSync(output, `${JSON.stringify(contract, null, 2)}\n`, { flag: "wx" });
  const values = { contract_sha256: fileSha256(output), review_scope_fingerprint: contract.review_scope_fingerprint, publication_mode: contract.publication_mode };
  fs.appendFileSync(env.GITHUB_OUTPUT, Object.entries(values).map(([key, value]) => `${key}=${value}`).join("\n") + "\n");
  return values;
}

function parseArgs(argv) {
  const options = { mode: null, profile: "fit-house", sourceArtifactDir: null, output: null };
  for (const argument of argv) {
    const match = argument.match(/^--([a-z0-9-]+)(?:=(.*))?$/i);
    invariant(match, `Invalid argument ${argument}`);
    const key = match[1].replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    invariant(["mode", "profile", "sourceArtifactDir", "sourceRunId", "sourceArtifactId", "sourceCommitSha", "sourceArtifactDigest", "sourceContractSha256", "output"].includes(key) && match[2], `Invalid argument ${argument}`);
    options[key] = match[2];
  }
  invariant(["bind", "reconcile"].includes(options.mode), "Mode must be bind or reconcile");
  const profile = profileFor(options.profile);
  options.sourceArtifactDir ||= defaultSource(profile);
  options.output ||= defaultOutput(profile);
  options.sourceArtifactDir = insideTmp(options.sourceArtifactDir, "Source artifact directory");
  options.output = insideTmp(options.output, "Reconciliation output");
  if (options.mode === "reconcile") {
    invariant(/^[1-9][0-9]*$/.test(options.sourceRunId || "") && /^[1-9][0-9]*$/.test(options.sourceArtifactId || ""), "Source run or artifact ID is invalid");
    invariant(/^[0-9a-f]{40}$/.test(options.sourceCommitSha || ""), "Source commit SHA is invalid");
    invariant(HEX64.test(options.sourceArtifactDigest || "") && HEX64.test(options.sourceContractSha256 || ""), "Source artifact or contract digest is invalid");
  }
  return options;
}

function verifySourceContract(options, now = new Date()) {
  const profile = profileFor(options.profile);
  const retailer = profile.retailer;
  const label = profileLabel(profile);
  const contractPath = path.join(options.sourceArtifactDir, CONTRACT_FILE);
  invariant(fs.existsSync(contractPath) && fileSha256(contractPath) === options.sourceContractSha256, `${label} source contract hash mismatch`);
  const contract = readJson(contractPath);
  invariant(contract.schema_version === 2 && contract.kind === "automation-review-source-contract" && contract.profile === retailer.slug, `${label} source contract schema mismatch`);
  invariant((!profile.requireBoundPublicationAuthority && !Object.hasOwn(contract, "publication_mode"))
    || contract.publication_mode === profile.publicationMode, `${label} source publication authority mismatch`);
  invariant(contract.repository === REPOSITORY && contract.workflow === profile.workflow && contract.workflow_name === profile.workflowName, `${label} source workflow mismatch`);
  invariant(contract.run_id === options.sourceRunId && contract.commit_sha === options.sourceCommitSha && contract.retailer?.id === retailer.id && contract.retailer?.name === retailer.name, `${label} source identity mismatch`);
  invariant(contract.approved_mapping_count === profile.approvedMappingCount && Number.isInteger(contract.executable_plan_count) && contract.executable_plan_count >= 0 && contract.executable_plan_count <= profile.approvedMappingCount && Number.isInteger(contract.review_row_count) && contract.review_row_count >= 0 && contract.review_row_count <= profile.approvedMappingCount && contract.executable_plan_count + contract.review_row_count === profile.approvedMappingCount && contract.blocked_row_count === 0 && contract.catalogue_writes === 0, `${label} source contract scope mismatch`);
  invariant(Date.parse(contract.expires_at) > Date.parse(contract.created_at) && Date.parse(contract.expires_at) > now.getTime(), `${label} source contract expiry is invalid`);
  invariant(contract.contract_fingerprint === sha256(Object.fromEntries(Object.entries(contract).filter(([key]) => key !== "contract_fingerprint"))), `${label} source contract fingerprint mismatch`);
  invariant(contract.evidence_stage === "pre-execution-review-classification", `${label} source evidence stage mismatch`);
  invariant(
    JSON.stringify(contract.file_names) === JSON.stringify(profile.sealedFiles)
      || JSON.stringify(contract.file_names) === JSON.stringify(profile.captureFiles),
    `${label} source file set mismatch`,
  );
  const source = loadAndValidateSource(options.sourceArtifactDir, profile.key, contract.file_names);
  for (const [key, file] of Object.entries(source.files)) invariant(contract.file_hashes[key] === fileSha256(file), `${label} ${key} hash mismatch`);
  sameJson(contract.catalogue_offer_ids, sortedIds(source.baseline.snapshot.rows.map((row) => row.offer_id)), `${label} catalogue offer scope mismatch`);
  sameJson(contract.review_offer_ids, source.changedRows.map((row) => row.offer_id), `${label} review offer scope mismatch`);
  invariant(contract.review_scope_fingerprint === contractCore(source, { GITHUB_RUN_ID: contract.run_id, GITHUB_RUN_ATTEMPT: contract.run_attempt, GITHUB_SHA: contract.commit_sha }).review_scope_fingerprint, `${label} review scope fingerprint mismatch`);
  invariant(contract.executable_plan_count === source.report.executable_plan_count, `${label} source contract executable count drifted`);
  invariant(contract.review_row_count === source.changedRows.length, `${label} source contract review count drifted`);
  return { contract, ...source };
}

async function githubJson(url, token, fetchImpl = fetch) {
  const response = await fetchImpl(url, { headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "x-github-api-version": "2022-11-28", "user-agent": "SupplementScout-Shared-Retailer-Review-Source/1.0" } });
  invariant(response.ok, `GitHub source metadata request failed with HTTP ${response.status}`);
  return response.json();
}

async function verifyGithubBinding(options, env = process.env, fetchImpl = fetch) {
  const profile = profileFor(options.profile);
  const label = profileLabel(profile);
  invariant(env.GITHUB_TOKEN, "GITHUB_TOKEN is required for source metadata verification");
  const api = env.GITHUB_API_URL || "https://api.github.com";
  const run = await githubJson(`${api}/repos/${REPOSITORY}/actions/runs/${options.sourceRunId}`, env.GITHUB_TOKEN, fetchImpl);
  invariant(String(run.id) === options.sourceRunId && run.repository?.full_name === REPOSITORY && String(run.path || "").split("@")[0] === profile.workflow && run.name === profile.workflowName, `${label} source run binding mismatch`);
  const sameRun = env.GITHUB_ACTIONS === "true" && String(env.GITHUB_RUN_ID) === options.sourceRunId && run.status === "in_progress";
  invariant((run.status === "completed" && run.conclusion === "success") || sameRun, `${label} source run is not usable`);
  invariant(["schedule", "workflow_dispatch"].includes(run.event) && run.head_branch === "main" && run.head_sha === options.sourceCommitSha, `${label} source branch or commit mismatch`);
  invariant(!profile.automaticPublicationEvents || profile.automaticPublicationEvents.includes(run.event), `${label} source publication event is not authorized`);
  const attempt=String(env.GITHUB_RUN_ATTEMPT || "1");
  invariant(/^[1-9][0-9]*$/.test(attempt) && String(run.run_attempt || "1")===attempt, `${label} source run attempt mismatch`);
  const artifact = await githubJson(`${api}/repos/${REPOSITORY}/actions/artifacts/${options.sourceArtifactId}`, env.GITHUB_TOKEN, fetchImpl);
  invariant(String(artifact.id) === options.sourceArtifactId && String(artifact.workflow_run?.id) === options.sourceRunId && artifact.name === `${profile.artifactPrefix}-${options.sourceRunId}-${attempt}` && artifact.expired === false, `${label} source artifact binding mismatch`);
  invariant(artifact.digest === `sha256:${options.sourceArtifactDigest}`, `${label} source artifact digest mismatch`);
}

async function fetchPublicationBaseline(db, source) {
  const retailer = source.retailer;
  const label = profileLabel(source.profile);
  const catalogueCounts = {};
  for (const table of CATALOGUE_TABLES) {
    const { count, error } = await db.from(table).select("*", { count: "exact", head: true });
    if (error) throw error;
    catalogueCounts[table] = count;
  }
  const { data: retailers, error: retailerError } = await db.from("retailers").select("id,name,slug").eq("id", retailer.id);
  if (retailerError) throw retailerError;
  invariant(retailers?.length === 1 && String(retailers[0].id) === retailer.id && retailers[0].name === retailer.name && retailers[0].slug === retailer.slug, `${label} retailer binding mismatch`);
  const { data: activeRows, error: activeError } = await db.from("product_match_review_queue").select("*").eq("retailer_id", retailer.id).in("review_status", [...ACTIVE_STATUSES]).order("id", { ascending: true });
  if (activeError) throw activeError;
  const executionRequests = await fetchActiveExecutionRequests(db, retailer.id, activeRows || []);
  const baselineRows = source.changedRows.map((changed) => source.baselineByOffer.get(changed.offer_id));
  const offerIds = baselineRows.map((row) => String(row.offer_id));
  const mappingIds = baselineRows.map((row) => String(row.mapping_id));
  const productIds = sortedIds(baselineRows.map((row) => row.offer_product_id));
  const variantIds = sortedIds(baselineRows.map((row) => row.offer_variant_id));
  const results = offerIds.length ? await Promise.all([
    db.from("offers").select("id,retailer_id,retailer_product_id,product_id,product_variant_id,price,shipping_cost,total_price,in_stock,url").in("id", offerIds),
    db.from("retailer_products").select(`id,retailer_id,product_id,product_variant_id,external_product_id,external_variant_id,external_sku,external_gtin${source.profile.identityReviewReasons ? ",external_options" : ""},external_url`).in("id", mappingIds),
    db.from("products").select("id,name").in("id", productIds),
    db.from("product_variants").select(`id,display_name${source.profile.identityReviewReasons ? ",flavour_label,flavour_code" : ""}`).in("id", variantIds),
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];
  for (const result of results) if (result.error) throw result.error;
  return { catalogueCounts, activeRows: activeRows || [], executionRequests, offers: results[0].data || [], mappings: results[1].data || [], products: results[2].data || [], variants: results[3].data || [] };
}

function buildManifestRows(source, baseline, options) {
  const profile = source.profile;
  const retailer = source.retailer;
  const label = profileLabel(profile);
  const offers = new Map(baseline.offers.map((row) => [String(row.id), row]));
  const mappings = new Map(baseline.mappings.map((row) => [String(row.id), row]));
  const products = new Map(baseline.products.map((row) => [String(row.id), row]));
  const variants = new Map(baseline.variants.map((row) => [String(row.id), row]));
  const expiresAt = source.contract.expires_at;
  return source.changedRows.map((changed) => {
    const before = source.baselineByOffer.get(changed.offer_id);
    const offer = offers.get(changed.offer_id);
    const mapping = mappings.get(changed.retailer_product_id);
    invariant(offer && mapping, `Current ${label} state missing for offer ${changed.offer_id}`);
    invariant(String(offer.retailer_id) === retailer.id && String(mapping.retailer_id) === retailer.id && String(offer.retailer_product_id) === String(mapping.id), `Current ${label} retailer binding drift for offer ${changed.offer_id}`);
    invariant(String(offer.product_id) === String(before.offer_product_id) && String(offer.product_variant_id) === String(before.offer_variant_id) && String(mapping.product_id) === String(before.mapping_product_id) && String(mapping.product_variant_id) === String(before.mapping_variant_id), `Current ${label} canonical identity drift for offer ${changed.offer_id}`);
    invariant(String(mapping.external_product_id) === changed.external_product_id && String(mapping.external_variant_id) === changed.external_variant_id, `Current ${label} source identity drift for offer ${changed.offer_id}`);
    invariant(sameMoney(offer.price, changed.old_price) && offer.in_stock === changed.old_stock
      && ["shipping_cost", "total_price"].every(field => offer[field] == null || before[field] == null
        ? offer[field] == null && before[field] == null : sameMoney(offer[field], before[field]))
      && nullable(offer.url) === nullable(before.url) && nullable(mapping.external_url) === nullable(before.external_url), `Current ${label} commercial state drift for offer ${changed.offer_id}`);
    const beforeState = { offer_id: changed.offer_id, retailer_product_id: changed.retailer_product_id, product_id: String(offer.product_id), product_variant_id: String(offer.product_variant_id), price: String(offer.price), shipping_cost: nullable(offer.shipping_cost), total_price: nullable(offer.total_price), in_stock: offer.in_stock === true, url: offer.url || null, external_url: mapping.external_url || null, external_product_id: nullable(mapping.external_product_id), external_variant_id: nullable(mapping.external_variant_id) };
    const card = profile.reviewCard(beforeState, changed, { offer, mapping, variant: variants.get(String(offer.product_variant_id)), sourceFingerprint: source.contract.source_fingerprint, sourceCapturedAt: source.contract.created_at });
    const proposedState = card.proposedState;
    const semanticIdentity = card.identityEvidence ? { ...card.identityEvidence } : null;
    if (semanticIdentity) delete semanticIdentity.source_captured_at;
    const sourceRowFingerprint = sha256({ contract: `${profile.key}-automation-review-row-v1`, retailer_id: retailer.id, offer_id: changed.offer_id, source_fingerprint: source.contract.source_fingerprint, before_state: beforeState, proposed_state: proposedState, ...(semanticIdentity ? { identity_evidence: semanticIdentity, review_reason: card.evidenceReason } : {}), ...(card.sourceRecordEvidence ? {source_record_evidence:card.sourceRecordEvidence,review_reason:card.evidenceReason} : {}) });
    return {
      snapshot_id: `automation-review-${retailer.id}-${options.sourceRunId}`,
      review_item_id: `${retailer.id}:${changed.offer_id}:${options.sourceRunId}:${sourceRowFingerprint}`,
      source_record_id: `${retailer.id}:${changed.offer_id}`,
      retailer: retailer.name,
      product_title: products.get(String(offer.product_id))?.name || `Offer ${changed.offer_id}`,
      variant_title: variants.get(String(offer.product_variant_id))?.display_name || null,
      primary_status: "PENDING",
      reason_codes: card.reasonCodes,
      confidence: card.confidence,
      canonical_candidates: [],
      source_sku: mapping.external_sku || null,
      source_gtin: mapping.external_gtin || null,
      source_weight: null,
      source_price: card.sourcePrice,
      // Execution binds the protected offer URL. Raw source URL remains in the
      // immutable baseline/contract, separately from the affiliate offer URL.
      source_url: card.reviewKind === "COMMERCIAL_CHANGE" ? proposedState.url : mapping.external_url || offer.url || null,
      suggested_action: "MANUAL_REVIEW",
      retailer_id: retailer.id,
      retailer_product_id: changed.retailer_product_id,
      offer_id: changed.offer_id,
      current_product_id: String(offer.product_id),
      current_variant_id: String(offer.product_variant_id),
      proposed_product_id: null,
      proposed_variant_id: null,
      review_status: "PENDING",
      review_kind: card.reviewKind,
      operation_type: card.operationType,
      before_state: beforeState,
      proposed_state: proposedState,
      impact_summary: { catalogue_writes: 0, executable: false, review_only: true },
      source_evidence: { workflow_run_id: options.sourceRunId, artifact_id: options.sourceArtifactId, artifact_digest: options.sourceArtifactDigest, contract_sha256: options.sourceContractSha256, source_fingerprint: source.contract.source_fingerprint, review_scope_fingerprint: source.contract.review_scope_fingerprint, reason: card.evidenceReason, ...(card.identityEvidence ? { identity_check: card.identityEvidence } : {}), ...(card.sourceRecordEvidence ? { source_record_check: card.sourceRecordEvidence } : {}) },
      source_captured_at: source.contract.created_at,
      expires_at: expiresAt,
      workflow_run_url: `https://github.com/${REPOSITORY}/actions/runs/${options.sourceRunId}`,
      artifact_url: `https://github.com/${REPOSITORY}/actions/runs/${options.sourceRunId}/artifacts/${options.sourceArtifactId}`,
      source_row_fingerprint: sourceRowFingerprint,
      artifact_fingerprint: source.contract.review_scope_fingerprint,
      plan_fingerprint: source.contract.plan_fingerprint,
      plan_artifact_sha256: options.sourceContractSha256,
    };
  });
}

function buildOutput(source, baseline, rows, options, env = process.env) {
  const profile = source.profile;
  const retailer = source.retailer;
  const catalogueOfferIds = new Set(source.contract.catalogue_offer_ids);
  const lifecycleRows = baseline.activeRows.filter(row => String(row.retailer_id) === retailer.id && profile.matchesActiveReview(row));
  const ownedRows = lifecycleRows.filter(row => catalogueOfferIds.has(String(row.offer_id)));
  const outsideCatalogueReviewIds = lifecycleRows.filter(row => !catalogueOfferIds.has(String(row.offer_id))).map(row => String(row.id));
  const priorReviewIds = ownedRows.map(row => String(row.offer_id));
  const observedOfferIds = sortedIds([...source.contract.review_offer_ids, ...priorReviewIds]);
  invariant([...observedOfferIds, ...rows.map(row => String(row.offer_id))].every(offerId => catalogueOfferIds.has(offerId)), `${profileLabel(profile)} active review is outside the fresh catalogue scope`);
  const manifest = { schema_version: 1, kind: "automation-review-publisher-manifest", generated_at: source.contract.created_at, retailer_id: retailer.id, retailer: retailer.name, retailer_slug: retailer.slug, observed_offer_ids: observedOfferIds, workflow_run_id: options.sourceRunId, artifact_id: options.sourceArtifactId, commit_sha: options.sourceCommitSha, report_sha256: source.contract.file_hashes.report, artifact_sha256: options.sourceArtifactDigest, rows };
  const scopedActiveRows = profile.reviewType === "source-missing" || profile.manualReviewOnly
    ? ownedRows
    : baseline.activeRows;
  invariant(!baseline.activeRows.some(row => String(row.retailer_id) === retailer.id
    && rows.some(incoming => incoming.offer_id === String(row.offer_id))
    && !scopedActiveRows.includes(row)), `${profileLabel(profile)} conflicting active review is outside this lifecycle`);
  const request = buildPublicationRpcRequest(manifest, scopedActiveRows, {
    catalogueCounts: baseline.catalogueCounts,
    executionRequests: baseline.executionRequests,
    allowPendingEvidenceRefresh: migrationBinding("PRODUCTION").versions.includes(PENDING_EVIDENCE_REFRESH_MIGRATION),
  });
  // The RPC locks/counts all active retailer cards; lifecycle operations only own
  // the profile's review kinds, including when another kind shares an offer.
  request.expected_baseline.active_review_count = baseline.activeRows.length;
  const operations = { CREATE: 0, REFRESH: 0, SUPERSEDE: 0, RESOLVE_BY_SOURCE: 0, EXPIRE: 0 };
  for (const operation of request.operations) operations[operation.op] = (operations[operation.op] || 0) + 1;
  return bindDurableArtifactContract({
    schema_version: 1,
    kind: "automation-review-queue-reconciliation-dry-run",
    result: "PASS",
    mode: "dry-run",
    publication_mode: source.contract.publication_mode || profile.publicationMode,
    retailer,
    production_writes: 0,
    direct_rest_writes: 0,
    source: { run_id: options.sourceRunId, artifact_id: options.sourceArtifactId, artifact_name: `${profile.artifactPrefix}-${options.sourceRunId}-${source.contract.run_attempt}`, commit_sha: options.sourceCommitSha, artifact_digest: options.sourceArtifactDigest, contract_sha256: options.sourceContractSha256, publication_mode: source.contract.publication_mode || profile.publicationMode, review_scope_fingerprint: source.contract.review_scope_fingerprint, contract_expires_at: source.contract.expires_at, review_offer_ids: source.contract.review_offer_ids },
    github_context: { run_id: env.GITHUB_RUN_ID || null, run_attempt: env.GITHUB_RUN_ATTEMPT || null, commit_sha: env.GITHUB_SHA || null, event_name: env.GITHUB_EVENT_NAME || null, ref: env.GITHUB_REF || null },
    baseline: { catalogue_counts: baseline.catalogueCounts, active_review_count: baseline.activeRows.length },
    operations,
    expected: { catalogue_writes: 0, final_active_review_count: baseline.activeRows.length + operations.CREATE - operations.SUPERSEDE - operations.RESOLVE_BY_SOURCE - operations.EXPIRE },
    request_summary: { operation_count: request.operations.length, changeset_fingerprint: request.changeset_fingerprint, publisher_batch_fingerprint: request.publisher_batch_fingerprint, idempotency_key: request.idempotency_key },
    lifecycle_consistency: { one_future_rpc: true, no_direct_rest_writes: true, catalogue_writes: 0, outside_catalogue_review_ids: outsideCatalogueReviewIds },
    request,
    reconciliation_manifest_sha256: sha256(manifest),
  }, {
    artifactKind: "REVIEW_REGISTRATION",
    environment: "production",
    filename: path.basename(options.output),
    schemaVersion: 1,
    producer: "automation-review-reconciliation",
    gitSha: options.sourceCommitSha,
    runId: options.sourceRunId,
    artifactFingerprint: request.changeset_fingerprint,
  }, env);
}

function database(env = process.env) {
  dotenv.config({ path: path.join(ROOT, ".env.local"), quiet: true });
  const url = env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  invariant(url && key, "Shared retailer Review Queue credentials are missing");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function reconcile(options, dependencies = {}) {
  const env = dependencies.env || process.env;
  invariant(env.GITHUB_ACTIONS === "true" && ["schedule", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME) && env.GITHUB_REF === "refs/heads/main" && env.GITHUB_REPOSITORY === REPOSITORY && String(env.GITHUB_RUN_ID) === options.sourceRunId && env.GITHUB_SHA === options.sourceCommitSha, "RETAILER_RECONCILIATION_CONTEXT_INVALID");
  await verifyGithubBinding(options, env, dependencies.fetchImpl || fetch);
  const source = verifySourceContract(options);
  invariant(source.contract.run_attempt===String(env.GITHUB_RUN_ATTEMPT || "1"), "RETAILER_RECONCILIATION_SOURCE_ATTEMPT_MISMATCH");
  const baseline = await fetchPublicationBaseline(dependencies.client || database(env), source);
  const rows = buildManifestRows(source, baseline, options);
  const output = buildOutput(source, baseline, rows, options, env);
  fs.mkdirSync(path.dirname(options.output), { recursive: true });
  fs.writeFileSync(options.output, `${JSON.stringify(output, null, 2)}\n`, { flag: "wx" });
  if (env.GITHUB_OUTPUT) fs.appendFileSync(env.GITHUB_OUTPUT, `publication_mode=${output.publication_mode}\n`);
  return output;
}

async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.mode === "bind") return bindSource(options.sourceArtifactDir, process.env, options.profile);
  return reconcile(options);
}

if (require.main === module) main().then((result) => console.log(JSON.stringify(result))).catch((error) => { console.error(error.stack || error.message); process.exitCode = 1; });

module.exports = { PROFILES, RETAILER, bindSource, buildManifestRows, buildOutput, buildSourceContract, contractCore, fetchPublicationBaseline, loadAndValidateSource, parseArgs, profileFor, reconcile, verifyGithubBinding, verifySourceContract };
