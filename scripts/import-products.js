const fs = require("fs");
const crypto = require("crypto");
const path = require("path");
const { parse } = require("csv-parse/sync");
const dotenv = require("dotenv");
const { createClient } = require("@supabase/supabase-js");
const { Client } = require("pg");
const {
  addDecimalStrings,
  assertNoUndefined,
  assertPostgresJsonCompatible,
  canonicalJson,
  normalizeDecimalString,
  normalizeNumbersToDecimalStrings,
  omitUndefinedObjectFields,
} = require("./lib/canonical-json");
const {
  attachSharedParentIdentityContracts,
  normalizeSharedParentPeer,
  peerFromMapping,
  validateSharedParentPeerCohort,
  validateReviewedParentMembership,
} = require("./lib/retailer-shared-parent-identity");
const { loadReviewedSourceProfile, usesProductCountForDefaultVariant } = require("./lib/reviewed-catalogue-package");
const { projectShopifyCatalogueReviewRecords } = require("./lib/retailer-canonical-matcher");
const { validateCanonicalIdentityEvidence, MANUAL_OWNER_RESOLUTION_KIND, readManualOwnerResolution } = require("./lib/reviewed-catalogue-canonical-evidence");
const {
  CONTRACT_KIND: REVIEWED_V3_KIND,
  isV3SourceExcluded,
  parseCount,
} = require("./lib/reviewed-catalogue-v3");
const {
  bindDurableArtifactContract,
  createSealedArtifactsService,
  createSupabaseSealedArtifactAdapters,
  guardDependentMutation,
} = require("./lib/sealed-artifacts");
const {
  buildStateRequest,
  createStateClient,
  readState,
  validatePlans,
} = require("./lib/reviewed-catalogue-state");
const {
  assertManifestTarget,
  clientConfig,
  parseCredential,
  roleTransaction,
  targetContract,
} = require("./lib/reviewed-catalogue-target");
const {
  analyzeFeedRows,
  assertCataloguePolicyAllowsRecords,
  assertCataloguePolicyAllowsPlan,
  assessVariantCompatibility,
  formatPreflightReport,
  getExternalGtin,
  getProductLevelGtin,
  getProhibitedCatalogueTypeReason,
  isAmbiguousFeedRow,
  isSafeCreateRowAmbiguous,
  isProductGtinVerified,
  normalizeFlavour,
  parseFlavour,
  parsePackCount,
  parseProductFormat,
  parseSize,
  parseStrictBoolean,
  parseVariantIdentity,
  sizeKey,
} = require("./lib/feed-variant-guards");
const SIX_PACK_REVIEWED_FAMILY_BATCH = require("../config/retailers/six-pack-reviewed-family-batch-v1.json");
const SIX_PACK_REVIEWED_MISSING_VARIANTS_BATCH = require("../config/retailers/six-pack-reviewed-missing-variants-batch-v3.json");
const SIX_PACK_REVIEWED_FAMILY_MAP_BATCH = require("../config/retailers/six-pack-reviewed-family-map-batch-v4.json");
const SIX_PACK_REVIEWED_FAMILY_MAP_FINAL = require("../config/retailers/six-pack-reviewed-family-map-batch-v5.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH = require("../config/retailers/six-pack-reviewed-large-family-batch-v7.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V8 = require("../config/retailers/six-pack-reviewed-large-family-batch-v8.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V9 = require("../config/retailers/six-pack-reviewed-large-family-batch-v9.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V10 = require("../config/retailers/six-pack-reviewed-large-family-batch-v10.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V11 = require("../config/retailers/six-pack-reviewed-large-family-batch-v11.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V12 = require("../config/retailers/six-pack-reviewed-large-family-batch-v12.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V13 = require("../config/retailers/six-pack-reviewed-large-family-batch-v13.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V14 = require("../config/retailers/six-pack-reviewed-large-family-batch-v14.json");
const SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V15 = require("../config/retailers/six-pack-reviewed-large-family-batch-v15.json");
const EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_K = require("../config/retailers/ebay-reviewed-cross-product-parent-batch-k-v1.json");
const EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_L = require("../config/retailers/ebay-reviewed-cross-product-parent-batch-l-v1.json");
const EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_O = require("../config/retailers/ebay-reviewed-cross-product-parent-batch-o-v1.json");
const EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_P = require("../config/retailers/ebay-reviewed-cross-product-parent-batch-p-v1.json");
const EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_R = require("../config/retailers/ebay-reviewed-cross-product-parent-batch-r-v1.json");
const PREDATORS_GEAR_REVIEWED_CROSS_PRODUCT_PARENT_CM3 = require("../config/retailers/predators-gear-reviewed-cross-product-parent-cm3-v1.json");
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1 = require("../config/retailers/predators-gear-reviewed-new-products-v1.json");
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3 = require("../config/retailers/predators-gear-reviewed-new-products-v3.json");
const PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1 = require("../config/retailers/predators-gear-reviewed-cm3-missing-variants-v1.json");
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8 = require("../config/retailers/10reps-reviewed-new-products-v8.json");
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V9 = require("../config/retailers/10reps-reviewed-new-products-v9-large-101.json");
const TEN_REPS_REVIEWED_CATALOGUE_V10 = require("../config/retailers/10reps-reviewed-catalogue-v10-93.json");

const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_SHA256 =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.canonical_csv.sha256;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.post_create_remaining_simple_profile;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SHA256 =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE.sha256;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.post_create_remaining_sibling_profile;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING_SHA256 =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING.sha256;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCT_ROWS = new Map(
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.rows.map((row) => [
    String(row.external_variant_id),
    row,
  ])
);
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_SHA256 =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.canonical_csv.sha256;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.initial_anchor_profile;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA256 =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL.sha256;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.remaining_sibling_profile;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING_SHA256 =
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING.sha256;
const PREDATORS_GEAR_REVIEWED_NEW_PRODUCT_V3_ROWS = new Map(
  PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.rows.map((row) => [
    String(row.external_variant_id),
    row,
  ])
);
const PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_SHA256 =
  PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.canonical_csv.sha256;
const PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANT_ROWS = new Map(
  PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.rows.map((row) => [
    String(row.external_variant_id),
    row,
  ])
);
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_BOOTSTRAP_SHA256 =
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.bootstrap_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_BOOTSTRAP_IDS = new Set(
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.bootstrap_profile.external_variant_ids.map(String)
);
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_SHA256 =
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.time4_remaining_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_IDS = new Set(
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.time4_remaining_profile.external_variant_ids.map(String)
);
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_REMAINING_SHA256 =
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.remaining_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_REMAINING_IDS = new Set(
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.remaining_profile.external_variant_ids.map(String)
);
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_ROWS = new Map(
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.rows.map((row) => [
    String(row.external_variant_id),
    row,
  ])
);
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_BOOTSTRAP_SHA256 =
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.bootstrap_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_BOOTSTRAP_IDS = new Set(
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.bootstrap_profile.external_variant_ids.map(String)
);
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_REMAINING_SHA256 =
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.remaining_profile.sha256;
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_REMAINING_IDS = new Set(
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.remaining_profile.external_variant_ids.map(String)
);
const TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_ROWS = new Map(
  TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.rows.map((row) => [
    String(row.external_variant_id),
    row,
  ])
);
const TEN_REPS_REVIEWED_CATALOGUE_V10_BOOTSTRAP_SHA256 =
  TEN_REPS_REVIEWED_CATALOGUE_V10.bootstrap_profile.sha256;
const TEN_REPS_REVIEWED_CATALOGUE_V10_BOOTSTRAP_IDS = new Set(
  TEN_REPS_REVIEWED_CATALOGUE_V10.bootstrap_profile.external_variant_ids.map(String)
);
const TEN_REPS_REVIEWED_CATALOGUE_V10_REMAINING_SHA256 =
  TEN_REPS_REVIEWED_CATALOGUE_V10.remaining_profile.sha256;
const TEN_REPS_REVIEWED_CATALOGUE_V10_REMAINING_IDS = new Set(
  TEN_REPS_REVIEWED_CATALOGUE_V10.remaining_profile.external_variant_ids.map(String)
);
const TEN_REPS_REVIEWED_CATALOGUE_V10_ROWS = new Map(
  TEN_REPS_REVIEWED_CATALOGUE_V10.rows.map((row) => [
    String(row.external_variant_id),
    row,
  ])
);

const SIX_PACK_REVIEWED_BATCH_ROW_COUNTS = new Map([
  ["six-pack-reviewed-family-batch-v1", 21],
  ["six-pack-reviewed-missing-variants-batch-v3", 17],
  ["six-pack-reviewed-family-map-batch-v4", 19],
  ["six-pack-reviewed-family-map-batch-v5", 19],
  ["six-pack-reviewed-large-family-batch-v7", 77],
  ["six-pack-reviewed-large-family-batch-v8", 34],
  ["six-pack-reviewed-large-family-batch-v9", 36],
  ["six-pack-reviewed-large-family-batch-v10", 32],
  ["six-pack-reviewed-large-family-batch-v11", 19],
  ["six-pack-reviewed-large-family-batch-v12", 65],
  ["six-pack-reviewed-large-family-batch-v13", 16],
  ["six-pack-reviewed-large-family-batch-v14", 50],
  ["six-pack-reviewed-large-family-batch-v15", 69],
]);

const SIX_PACK_REVIEWED_FAMILY_ROWS = new Map(
  [SIX_PACK_REVIEWED_FAMILY_BATCH, SIX_PACK_REVIEWED_MISSING_VARIANTS_BATCH, SIX_PACK_REVIEWED_FAMILY_MAP_BATCH, SIX_PACK_REVIEWED_FAMILY_MAP_FINAL, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V8, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V9, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V10, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V11, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V12, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V13, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V14, SIX_PACK_REVIEWED_LARGE_FAMILY_BATCH_V15]
    .flatMap((batch) => (batch.rows || batch.families.flatMap((family) =>
      family.variants.map((variant) => ({
        ...variant,
        product_id: family.product_id || null,
        approved_product_name: family.name || null,
        approved_product_slug: family.slug || null,
        approved_brand: family.brand || null,
        approved_category: family.category || null,
        size:
          variant.is_default === true
            ? null
            : variant.size ?? family.size,
        size_unit:
          variant.is_default === true
            ? null
            : variant.size_unit ?? family.size_unit,
        product_format: family.product_format,
        family_kind: family.kind,
      }))
    )).map((row) => [
      String(row.external_variant_id),
      { batch, row },
    ]))
);

dotenv.config({
  path: path.join(process.cwd(), ".env.local"),
  quiet: true,
});

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase;

function getSupabase() {
  if (supabase) {
    return supabase;
  }

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
    );
  }

  supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return supabase;
}

function setSupabaseForTests(client) {
  supabase = client;
}

function hashJson(value, algorithm = "md5") {
  assertNoUndefined(value);
  return crypto.createHash(algorithm).update(canonicalJson(value)).digest("hex");
}

function normalizeSourceRow(row) {
  return normalizeNumbersToDecimalStrings(omitUndefinedObjectFields(row));
}

function sourceFingerprintProjection(row) {
  const normalized = normalizeSourceRow(row);
  const manualReview = typeof normalized.owner_resolutions === "string"
    ? (() => { try { return JSON.parse(normalized.owner_resolutions); } catch { return null; } })()
    : normalized.owner_resolutions;
  if (manualReview?.kind === MANUAL_OWNER_RESOLUTION_KIND) {
    normalized.owner_resolutions = normalizeNumbersToDecimalStrings(structuredClone(manualReview));
    normalized.owner_resolutions.source_row_fingerprint = null;
    normalized.owner_resolutions.decision_evidence_sha256 = null;
  }
  const identity = normalized?.__reviewed_catalogue_identity;
  const evidence = identity?.canonical_identity_evidence;

  if (identity?.contract !== REVIEWED_V3_KIND || evidence == null) {
    return normalized;
  }

  const hasOwn = (value, key) => value != null
    && typeof value === "object"
    && !Array.isArray(value)
    && Object.prototype.hasOwnProperty.call(value, key);
  const rawFacts = evidence.raw_source_facts;
  const completeSelfReferenceShape = hasOwn(identity, "source_row_fingerprint")
    && hasOwn(evidence.binding, "source_row_fingerprint")
    && Array.isArray(rawFacts)
    && rawFacts.length > 0
    && rawFacts.every((fact) => hasOwn(fact, "source_row_fingerprint"))
    && hasOwn(evidence.evidence_review_decision, "decision_evidence_sha256");

  if (!completeSelfReferenceShape) {
    throw new Error("V3_CANONICAL_EVIDENCE_FINGERPRINT_SELF_REFERENCE_SHAPE_INVALID");
  }

  const projected = structuredClone(normalized);
  const projectedIdentity = projected.__reviewed_catalogue_identity;
  const projectedEvidence = projectedIdentity.canonical_identity_evidence;

  // These values are derived from the enclosing row/evidence. Neutralizing only
  // their exact slots breaks the hash cycle while every identity, semantic and
  // commercial input remains bound by the source-row fingerprint. The full
  // evidence (including these values) remains protected by plan_fingerprint and
  // by validateCanonicalIdentityEvidence at validation/apply time.
  projectedIdentity.source_row_fingerprint = null;
  projectedEvidence.binding.source_row_fingerprint = null;
  for (const fact of projectedEvidence.raw_source_facts) {
    fact.source_row_fingerprint = null;
  }
  projectedEvidence.evidence_review_decision.decision_evidence_sha256 = null;

  return projected;
}

function sourceRowFingerprint(row) {
  return hashJson(sourceFingerprintProjection(row), "sha256");
}

// Trust model: service_role is a trusted backend administrator. Fingerprints and
// the one-time ledger bind an operator-reviewed artifact to one source row and
// protect against accidental cross-record apply, changed input, replay and stale
// state. They are not a cryptographic boundary against a malicious service_role.
function approvalFingerprint(approval) {
  return hashJson({ ...approval, approval_fingerprint: null });
}

function planFingerprint(plan) {
  if (["4", "5"].includes(String(plan.meta?.version))) assertPostgresJsonCompatible(plan);
  const unhashed = {
    ...plan,
    meta: { ...plan.meta, plan_fingerprint: null },
  };
  const normalized = String(plan.meta?.version) === "5" ? unhashed : normalizeNumbersToDecimalStrings(unhashed);
  if (["4", "5"].includes(String(normalized.meta?.version))) {
    assertPostgresJsonCompatible(normalized);
  }
  return hashJson(normalized);
}

function serializeImportPlan(plan) {
  if (["4", "5"].includes(String(plan.meta?.version))) assertPostgresJsonCompatible(plan);
  const normalized = String(plan.meta?.version) === "5" ? plan : normalizeNumbersToDecimalStrings(plan);
  assertNoUndefined(normalized);
  if (["4", "5"].includes(String(normalized.meta?.version))) {
    assertPostgresJsonCompatible(normalized);
  }
  return JSON.parse(canonicalJson(normalized));
}

function decimalOrNull(value, fieldName) {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  return normalizeDecimalString(value, fieldName);
}

function positiveDecimal(value, fieldName) {
  const normalized = normalizeDecimalString(value, fieldName);
  if (normalized.startsWith("-") || normalized === "0") {
    throw new Error(`${fieldName} must be greater than 0`);
  }
  return normalized;
}

function nonNegativeDecimal(value, fieldName) {
  const normalized = normalizeDecimalString(value, fieldName);
  if (normalized.startsWith("-")) throw new Error(`${fieldName} must be 0 or greater`);
  return normalized;
}

const IMPORT_ARTIFACT_VERSION = 1;
const IMPORT_ARTIFACT_ROOT = path.join(process.cwd(), "tmp", "import-plans");
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const MD5_PATTERN = /^[0-9a-f]{32}$/;

function sha256Bytes(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function artifactSidecarPath(artifactPath) {
  return `${artifactPath}.sha256`;
}

function buildDryRunArtifact(rows, result, options = {}) {
  const runId = String(options.runId || crypto.randomUUID()).trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(runId)) {
    throw new Error("Dry-run artifact run_id is invalid");
  }
  const createdAt = String(options.createdAt || new Date().toISOString());
  if (!Number.isFinite(Date.parse(createdAt))) throw new Error("Dry-run artifact created_at is invalid");
  const sourceBytes = Buffer.isBuffer(options.sourceBytes)
    ? options.sourceBytes
    : Buffer.from(String(options.sourceContent ?? canonicalJson(normalizeSourceRow(rows))), "utf8");
  const approvedByRow = new Map(
    (result.report?.approvedRows || []).map((item) => [item.rowNumber, item])
  );
  const blockedByRow = new Map(
    (result.blockedRows || []).map((item) => [item.rowNumber, item])
  );
  const sourceRows = rows.map((row, index) => {
    const rowNumber = index + 2;
    const approved = approvedByRow.get(rowNumber);
    const normalizedSourceRow = normalizeSourceRow(approved?.row || row);
    return {
      row_number: String(rowNumber),
      normalized_source_row: normalizedSourceRow,
      source_row_fingerprint: sourceRowFingerprint(normalizedSourceRow),
      status: approved ? "planned" : blockedByRow.has(rowNumber) ? "blocked" : "skipped",
      plan_fingerprint: approved?.importPlan?.meta?.plan_fingerprint || null,
    };
  });
  const plans = (result.report?.approvedRows || []).map((item) => {
    const plan = serializeImportPlan(item.importPlan);
    const retailerId = plan.retailer.action === "existing" ? plan.retailer.id : null;
    const entry = {
      row_number: String(item.rowNumber),
      source_row_fingerprint: plan.meta.source_row_fingerprint,
      plan_fingerprint: plan.meta.plan_fingerprint,
      retailer_id: retailerId,
      plan_kind: plan.meta.plan_kind,
      operation_type: plan.meta.operation_type,
      resolved_plan: plan,
    };
    if (item.legacyMappingUpgrade) {
      entry.retailer_product_id = String(item.mapping.id);
      entry.before = normalizeNumbersToDecimalStrings(
        expectedMappingState(item.mapping)
      );
      entry.after = plan.retailer_product.values;
      entry.exact_url_evidence = item.legacyMappingUpgrade.exactUrl;
      entry.expected_updated_at = item.legacyMappingUpgrade.controls.expectedUpdatedAt;
      entry.approved_evidence_summary = item.legacyMappingUpgrade.approvedEvidence;
    }
    return entry;
  });
  const artifact = {
    artifact_version: String(IMPORT_ARTIFACT_VERSION),
    run_id: runId,
    created_at: createdAt,
    source_file_name: path.basename(String(options.sourceFileName || "programmatic-input.json")),
    source_file_sha256: sha256Bytes(sourceBytes),
    row_count: String(rows.length),
    source_rows: sourceRows,
    plans,
    blocked_rows: result.blockedRows || [],
    summary: {
      plan_count: String(plans.length),
      blocked_row_count: String((result.blockedRows || []).length),
      skipped_row_count: String(result.skipped || 0),
    },
    environment_marker: String(options.environmentMarker || "local"),
  };
  assertNoUndefined(artifact);
  return JSON.parse(canonicalJson(artifact));
}

function writeDryRunArtifact(rows, result, options = {}) {
  let artifact = buildDryRunArtifact(rows, result, options);
  const artifactPath = path.resolve(
    options.artifactPath || path.join(IMPORT_ARTIFACT_ROOT, `${artifact.run_id}.json`)
  );
  const durableEnvironment = ["production", "staging", "test"].includes(options.durableEnvironment || options.environmentMarker)
    ? options.durableEnvironment || options.environmentMarker
    : null;
  if (durableEnvironment) {
    artifact = bindDurableArtifactContract(artifact, {
      artifactKind: "APPROVED_PLAN",
      environment: durableEnvironment,
      filename: path.basename(artifactPath),
      schemaVersion: Number(artifact.artifact_version),
      producer: "import-products.writeDryRunArtifact",
      gitSha: options.gitSha || process.env.GITHUB_SHA,
      runId: artifact.run_id,
    }, options.rolloutEnv || process.env);
  }
  const bytes = Buffer.from(`${JSON.stringify(artifact, null, 2)}\n`, "utf8");
  const artifactSha256 = sha256Bytes(bytes);
  fs.mkdirSync(path.dirname(artifactPath), { recursive: true });
  fs.writeFileSync(artifactPath, bytes, { encoding: "utf8", flag: "wx" });
  try {
    fs.writeFileSync(artifactSidecarPath(artifactPath), `${artifactSha256}\n`, {
      encoding: "utf8",
      flag: "wx",
    });
  } catch (error) {
    fs.unlinkSync(artifactPath);
    throw error;
  }
  return { artifact, artifactPath, artifactSha256 };
}

function loadDryRunArtifact(artifactPath) {
  const resolvedPath = path.resolve(String(artifactPath || ""));
  if (!artifactPath || !fs.existsSync(resolvedPath)) throw new Error("Dry-run artifact not found");
  const sidecar = artifactSidecarPath(resolvedPath);
  if (!fs.existsSync(sidecar)) throw new Error("Dry-run artifact SHA-256 sidecar not found");
  const bytes = fs.readFileSync(resolvedPath);
  const rawArtifactSha256 = sha256Bytes(bytes);
  const expectedSha256 = fs.readFileSync(sidecar, "utf8").trim().toLowerCase();
  const text = bytes.toString("utf8");
  const normalizedArtifactSha256 = text.includes("\r\n")
    ? sha256Bytes(Buffer.from(text.replace(/\r\n/g, "\n"), "utf8"))
    : rawArtifactSha256;
  if (
    !SHA256_PATTERN.test(expectedSha256) ||
    (rawArtifactSha256 !== expectedSha256 && normalizedArtifactSha256 !== expectedSha256)
  ) {
    throw new Error("Dry-run artifact SHA-256 mismatch");
  }
  const artifactSha256 = expectedSha256;
  const artifact = JSON.parse(bytes.toString("utf8"));
  assertNoUndefined(artifact);
  if (artifact.artifact_version !== String(IMPORT_ARTIFACT_VERSION)) {
    throw new Error("Unsupported dry-run artifact version");
  }
  if (!Array.isArray(artifact.source_rows) || !Array.isArray(artifact.plans)) {
    throw new Error("Dry-run artifact schema is invalid");
  }
  if (artifact.row_count !== String(artifact.source_rows.length)) {
    throw new Error("Dry-run artifact row_count mismatch");
  }
  for (const sourceRow of artifact.source_rows) {
    if (sourceRow.source_row_fingerprint !== sourceRowFingerprint(sourceRow.normalized_source_row)) {
      throw new Error("Dry-run artifact source row fingerprint mismatch");
    }
  }
  for (const entry of artifact.plans) {
    const plan = entry.resolved_plan;
    if (!plan || entry.plan_fingerprint !== plan.meta?.plan_fingerprint
        || entry.source_row_fingerprint !== plan.meta?.source_row_fingerprint
        || entry.plan_kind !== plan.meta?.plan_kind
        || entry.operation_type !== plan.meta?.operation_type
        || !["standard_import", "legacy_mapping_upgrade", "verify_offer_no_change", "reviewed_variant_create_rebind_offer_update"].includes(entry.operation_type)
        || (plan.meta?.version !== undefined && !(String(plan.meta.version) === "2" ||
          String(plan.meta.version) === "3" && entry.operation_type === "reviewed_variant_create_rebind_offer_update" ||
          String(plan.meta.version) === "4" && entry.operation_type === "standard_import" ||
          String(plan.meta.version) === "5" && entry.operation_type === "reviewed_variant_create_rebind_offer_update"))
        || entry.plan_fingerprint !== planFingerprint(plan)
        || !MD5_PATTERN.test(entry.plan_fingerprint)
        || !SHA256_PATTERN.test(entry.source_row_fingerprint)) {
      throw new Error("Dry-run artifact plan metadata mismatch");
    }
    const retailerId = plan.retailer?.action === "existing" ? plan.retailer.id : null;
    if (entry.retailer_id !== retailerId) throw new Error("Dry-run artifact retailer_id mismatch");
    const sourceRow = artifact.source_rows.find((row) => row.row_number === entry.row_number);
    if (!sourceRow || sourceRow.source_row_fingerprint !== entry.source_row_fingerprint) {
      throw new Error("Dry-run artifact plan/source row mismatch");
    }
    if (entry.operation_type === "legacy_mapping_upgrade") {
      const source = sourceRow.normalized_source_row || {};
      if (
        String(source.legacy_mapping_upgrade ?? "").trim().toLowerCase() !== "true" ||
        String(source.retailer_product_id ?? "").trim() !== String(plan.retailer_product?.id) ||
        String(source.expected_retailer_product_updated_at ?? "").trim() !== entry.expected_updated_at ||
        entry.retailer_product_id !== String(plan.retailer_product?.id) ||
        plan.retailer_product?.action === "create" ||
        entry.expected_updated_at !== entry.before?.updated_at ||
        entry.exact_url_evidence !== entry.before?.external_url ||
        entry.exact_url_evidence !== entry.after?.external_url ||
        canonicalJson(entry.before) !== canonicalJson(plan.expected_state?.retailer_product) ||
        canonicalJson(entry.after) !== canonicalJson(plan.retailer_product?.values) ||
        !["noop", "identity_update"].includes(plan.offer?.action) ||
        plan.price_history?.action !== "noop"
      ) {
        throw new Error("Dry-run artifact legacy mapping upgrade metadata mismatch");
      }
    }
    if (entry.operation_type === "verify_offer_no_change") {
      const source = sourceRow.normalized_source_row || {};
      const target = source.target || {};
      const sourceEvidence = source.source || {};
      const expected = plan.expected_state || {};
      const values = plan.offer?.values || {};
      if (
        entry.plan_kind !== "feed" ||
        plan.meta?.target_environment?.toLowerCase() !== artifact.environment_marker ||
        source.source_snapshot_sha256 !== plan.meta?.source_snapshot_sha256 ||
        source.source_captured_at !== plan.meta?.source_captured_at ||
        plan.meta?.source_row_fingerprint !== sourceRow.source_row_fingerprint ||
        plan.product?.action !== "existing" ||
        plan.product_variant?.action !== "existing" ||
        plan.retailer?.action !== "existing" ||
        plan.retailer_product?.action !== "noop" ||
        plan.offer?.action !== "verify_no_change" ||
        plan.price_history?.action !== "noop" ||
        plan.approval?.approved !== false ||
        plan.approval?.approval_type !== "none" ||
        canonicalJson(expected) !== canonicalJson(target) ||
        canonicalJson(plan.retailer_product?.values) !== canonicalJson(target.retailer_product) ||
        plan.product?.id !== target.product?.id ||
        plan.product_variant?.id !== target.product_variant?.id ||
        plan.retailer?.id !== target.retailer?.id ||
        plan.retailer_product?.id !== target.retailer_product?.id ||
        plan.offer?.id !== target.offer?.id ||
        plan.product_variant?.evidence?.external_product_id !== sourceEvidence.external_product_id ||
        plan.product_variant?.evidence?.external_variant_id !== sourceEvidence.external_variant_id ||
        target.retailer_product?.external_product_id !== sourceEvidence.external_product_id ||
        target.retailer_product?.external_variant_id !== sourceEvidence.external_variant_id ||
        target.retailer_product?.external_url !== (sourceEvidence.external_url ?? sourceEvidence.url) ||
        target.offer?.url !== sourceEvidence.url ||
        target.offer?.price !== sourceEvidence.price ||
        target.offer?.in_stock !== sourceEvidence.in_stock ||
        values.price !== target.offer?.price ||
        values.shipping_cost !== target.offer?.shipping_cost ||
        values.total_price !== target.offer?.total_price ||
        values.in_stock !== target.offer?.in_stock ||
        values.url !== target.offer?.url ||
        values.last_checked_at !== source.source_captured_at
      ) {
        throw new Error("Dry-run artifact verified no-change metadata mismatch");
      }
    }
    if (entry.operation_type === "reviewed_variant_create_rebind_offer_update") {
      const source = sourceRow.normalized_source_row || {};
      if (plan.meta?.version === "5") {
        const expected = plan.expected_state || {};
        const rebuilt = require("./lib/reviewed-variant-create-rebind-offer-update").buildExistingTargetIdentityRebindPlan({
          state: { product: expected.product, variant: expected.product_variant, retailer: expected.retailer,
            mapping: expected.retailer_product, offer: expected.offer, price_history: expected.history, price_identity_series: [] },
          targetVariant: expected.target_variant, sourceRecord: source, ownerResolution: plan.owner_resolution, expiresAt: plan.meta.expires_at,
        });
        if (canonicalJson(rebuilt) !== canonicalJson(plan)) throw new Error("Dry-run artifact identity-only rebind metadata mismatch");
        continue;
      }
      if (
        entry.plan_kind !== "feed" ||
        plan.meta?.version !== "3" ||
        plan.meta?.source_row_fingerprint !== sourceRow.source_row_fingerprint ||
        canonicalJson(plan.source_record) !== canonicalJson(source) ||
        plan.product?.action !== "existing" ||
        plan.product_variant?.action !== "create_variant" ||
        plan.retailer?.action !== "existing" ||
        plan.retailer_product?.action !== "update" ||
        plan.offer?.action !== "update" ||
        plan.price_history?.action !== "create" ||
        plan.approval?.approved !== false ||
        plan.approval?.approval_type !== "owner_reviewed_variant_create_rebind_offer_update" ||
        plan.approval?.approval_fingerprint !== plan.meta?.approval_fingerprint ||
        !SHA256_PATTERN.test(plan.meta?.source_snapshot_sha256 || "") ||
        !SHA256_PATTERN.test(plan.meta?.approval_fingerprint || "") ||
        !SHA256_PATTERN.test(plan.meta?.idempotency_key || "") ||
        plan.retailer_product?.id !== plan.product_variant?.evidence?.approved_mapping_id ||
        plan.retailer_product?.values?.product_variant_id !== null ||
        plan.offer?.values?.product_variant_id !== null ||
        plan.expected_state?.retailer_product?.id !== plan.retailer_product?.id ||
        plan.expected_state?.offer?.id !== plan.offer?.id ||
        plan.expected_state?.product_variant?.id !== plan.expected_state?.retailer_product?.product_variant_id ||
        plan.expected_state?.product_variant?.id !== plan.expected_state?.offer?.product_variant_id
      ) {
        throw new Error("Dry-run artifact reviewed variant create/rebind metadata mismatch");
      }
    }
  }
  const sourceByFingerprint = new Map(artifact.source_rows.filter(row => row.status === "planned")
    .map(row => [row.source_row_fingerprint, row.normalized_source_row]));
  for (const entry of artifact.plans) assertCataloguePolicyAllowsPlan(entry.resolved_plan, sourceByFingerprint.get(entry.source_row_fingerprint));
  return { artifact, artifactBytes: bytes, artifactPath: resolvedPath, artifactSha256 };
}

function selectArtifactPlan(loaded, fingerprint) {
  const requested = String(fingerprint || "").trim().toLowerCase();
  if (!MD5_PATTERN.test(requested)) throw new Error("A valid --plan-fingerprint is required");
  const matches = loaded.artifact.plans.filter((entry) => entry.plan_fingerprint === requested);
  if (matches.length !== 1) throw new Error("Artifact must contain exactly one matching plan");
  return matches[0];
}

const CATEGORY_MAPPINGS = new Map([
  ["pre-workout", "Pre Workout"],
  ["pre workout", "Pre Workout"],
  ["creatine supplements", "Creatine"],
  ["amino acid supplements", "Amino Acids"],
]);

function required(value, fieldName, rowNumber) {
  const cleaned = String(value || "").trim();

  if (!cleaned) {
    throw new Error(`Row ${rowNumber}: missing ${fieldName}`);
  }

  return cleaned;
}

function normalizeWhitespace(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function normalizeCategory(value) {
  const cleaned = normalizeWhitespace(value);
  const mapped = CATEGORY_MAPPINGS.get(cleaned.toLowerCase());

  return mapped || cleaned;
}

function shouldLogCategoryNormalization(inputCategory, normalizedCategory) {
  return normalizedCategory !== normalizeWhitespace(inputCategory);
}

function optionalNumber(value) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }

  const number = Number(value);

  if (Number.isNaN(number)) {
    throw new Error(`Invalid number: ${value}`);
  }

  return number;
}

function parseFiniteNumber(value, fieldName) {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw new Error(`${fieldName} is required`);
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new Error(`${fieldName} must be a finite number`);
  }

  return number;
}

function parseOptionalFiniteNumber(value, fieldName) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new Error(`${fieldName} must be a finite number`);
  }

  return number;
}

function getInputShippingValue(row) {
  if (
    rowHasColumn(row, "shipping_cost") &&
    row.shipping_cost !== null &&
    row.shipping_cost !== undefined &&
    row.shipping_cost !== ""
  ) {
    return row.shipping_cost;
  }

  if (rowHasColumn(row, "delivery_cost")) {
    return row.delivery_cost;
  }

  if (rowHasColumn(row, "shipping_cost")) {
    return row.shipping_cost;
  }

  return undefined;
}

function getRetailerProductUrl(row) {
  return (
    getDirectRetailerProductUrl(row) ||
    String(row.url || "").trim()
  );
}

function getDirectRetailerProductUrl(row) {
  return (
    String(row.merchant_deep_link || "").trim() ||
    String(row.external_url || "").trim() ||
    String(row.direct_url || "").trim()
  );
}

function getOfferUrl(row) {
  return (
    String(row.aw_deep_link || "").trim() ||
    String(row.affiliate_url || "").trim() ||
    String(row.url || "").trim()
  );
}

function isSimplySupplementsRow(row) {
  const merchantId = String(row.merchant_id || "").trim();
  const merchantName = String(row.merchant_name || row.retailer_name || "")
    .trim()
    .toLowerCase();

  return merchantId === "5959" || merchantName === "simply supplements";
}

function inferSimplySupplementsShipping(price) {
  return price >= 20 ? 0 : 1.99;
}

function normalizeShippingForImport(row, mode = "manual") {
  const shippingInput = getInputShippingValue(row);
  const parsedShipping = parseOptionalFiniteNumber(shippingInput, "shipping_cost");

  if (parsedShipping !== null) {
    if (parsedShipping < 0) {
      throw new Error("shipping_cost must be 0 or greater");
    }

    return {
      row: { ...row, shipping_cost: parsedShipping },
      shippingInferredFromPolicy: false,
    };
  }

  if (mode !== "feed" || !isSimplySupplementsRow(row)) {
    return {
      row: { ...row, shipping_cost: null },
      shippingInferredFromPolicy: false,
    };
  }

  const price = parseFiniteNumber(row.price, "price");

  if (price <= 0) {
    throw new Error("price must be greater than 0");
  }

  const inferredShipping = inferSimplySupplementsShipping(price);

  if (!Number.isFinite(inferredShipping) || inferredShipping < 0) {
    throw new Error("inferred shipping_cost must be a finite non-negative number");
  }

  return {
    row: { ...row, shipping_cost: inferredShipping },
    shippingInferredFromPolicy: true,
  };
}

function rowHasColumn(row, fieldName) {
  return Object.prototype.hasOwnProperty.call(row, fieldName);
}

function optionalPositiveNumber(row, fieldName, rowNumber) {
  if (!rowHasColumn(row, fieldName)) {
    return undefined;
  }

  const number = optionalNumber(row[fieldName]);

  if (number === null) {
    return null;
  }

  if (number <= 0) {
    throw new Error(`Row ${rowNumber}: ${fieldName} must be greater than 0`);
  }

  return number;
}

function optionalNonNegativeNumber(row, fieldName, rowNumber) {
  if (!rowHasColumn(row, fieldName)) {
    return undefined;
  }

  const number = optionalNumber(row[fieldName]);

  if (number === null) {
    return null;
  }

  if (number < 0) {
    throw new Error(`Row ${rowNumber}: ${fieldName} must be 0 or greater`);
  }

  return number;
}

function optionalPositiveInteger(row, fieldName, rowNumber) {
  if (!rowHasColumn(row, fieldName)) {
    return undefined;
  }

  const number = optionalNumber(row[fieldName]);

  if (number === null) {
    return null;
  }

  if (!Number.isInteger(number) || number <= 0) {
    throw new Error(`Row ${rowNumber}: ${fieldName} must be a positive integer`);
  }

  return number;
}

function optionalText(row, fieldName) {
  if (!rowHasColumn(row, fieldName)) {
    return undefined;
  }

  return String(row[fieldName] || "").trim().toLowerCase() || null;
}

function parseRequiredBoolean(value, fieldName) {
  const cleaned = String(value || "").trim().toLowerCase();

  if (["true", "1", "yes", "y"].includes(cleaned)) {
    return true;
  }

  if (["false", "0", "no", "n"].includes(cleaned)) {
    return false;
  }

  throw new Error(`${fieldName} must be a boolean`);
}

const CANONICAL_RETAILER_FEED_SIGNATURE_COLUMNS = [
  "external_product_id",
  "external_variant_id",
  "shipping_known",
];

const CANONICAL_RETAILER_FEED_REQUIRED_COLUMNS = [
  "retailer_name",
  "retailer_website",
  "external_product_id",
  "external_variant_id",
  "product_name",
  "brand",
  "category",
  "slug",
  "external_url",
  "affiliate_url",
  "price",
  "shipping_known",
  "in_stock",
  "is_for_sale",
];

const CANONICAL_RETAILER_FEED_FORBIDDEN_COLUMNS = [
  "gtin",
  "product_gtin_verified",
  "net_weight_g",
  "net_volume_ml",
  "serving_count_verified",
  "serving_size_g",
  "serving_size_ml",
  "protein_per_serving_g",
  "creatine_per_serving_g",
  "unit_count",
  "unit_type",
  "unit_pricing_verified",
  "nutrition_verified",
];

const REVIEWED_NOCCO_RTD_VARIANT_IDS = new Set(["1790", "1791", "1792", "1796"]);
const WHEY_OKAY_Q1_Q2_PACKAGE_SHA256 =
  "2358a0effe447256b0fe10e56c80be6f611e0068defaa66ee004aeea13729b13";
const WHEY_OKAY_Q1_Q2_REVIEW_PATH = path.join(
  process.cwd(),
  "data/verified/whey-okay-reviewed-format-q1-q2-2026-07-24.json"
);
const WHEY_OKAY_Q1_Q2_REVIEW_SHA256 =
  "cc483cf1071c0da136f6244289dbd74b34daf1309416a3603e093769a15946a4";

function loadWheyOkayQ1Q2ReviewedFormatEvidence() {
  const bytes = fs.readFileSync(WHEY_OKAY_Q1_Q2_REVIEW_PATH);
  if (sha256Bytes(bytes) !== WHEY_OKAY_Q1_Q2_REVIEW_SHA256) {
    throw new Error("Whey Okay Q1/Q2 reviewed-format evidence SHA-256 mismatch");
  }
  const evidence = JSON.parse(bytes);
  if (
    evidence.contract !== "whey-okay-reviewed-format-q1-q2-2026-07-24" ||
    String(evidence.package_csv_sha256 || "").toLowerCase() !==
      WHEY_OKAY_Q1_Q2_PACKAGE_SHA256 ||
    evidence.decision?.question !== "Q2" ||
    evidence.decision?.approved_format !== "powder" ||
    evidence.decision?.approved_rows !== 13 ||
    !Array.isArray(evidence.rows) ||
    evidence.rows.length !== 13
  ) {
    throw new Error("invalid Whey Okay Q1/Q2 reviewed-format evidence contract");
  }
  const rows = new Map();
  for (const row of evidence.rows) {
    const key = `${optionalIdentifier(row.external_product_id)}:${optionalIdentifier(
      row.external_variant_id
    )}`;
    if (
      rows.has(key) ||
      !optionalIdentifier(row.external_sku) ||
      !optionalIdentifier(row.external_gtin) ||
      !optionalIdentifier(row.product_id) ||
      !String(row.product_name || "").trim() ||
      !String(row.size || "").trim() ||
      String(row.size_unit || "").trim().toLowerCase() !== "g" ||
      String(row.product_format || "").trim().toLowerCase() !== "powder"
    ) {
      throw new Error("invalid Whey Okay Q1/Q2 reviewed-format evidence row");
    }
    rows.set(key, {
      contract: evidence.contract,
      productId: String(row.product_id),
      productName: String(row.product_name),
      externalSku: String(row.external_sku),
      externalGtin: String(row.external_gtin),
      size: String(row.size),
      sizeUnit: "g",
      productFormat: "powder",
      sourceFileSha256: WHEY_OKAY_Q1_Q2_PACKAGE_SHA256,
      allowMissingCanonicalProductFormat: true,
    });
  }
  return rows;
}

const REVIEWED_WHEY_OKAY_Q1_Q2_FORMAT_IDENTITIES =
  loadWheyOkayQ1Q2ReviewedFormatEvidence();

const REVIEWED_WHEY_OKAY_FORMAT_IDENTITIES = new Map(
  [
    ["11", "12,13,14,15,17,4006,4007,4008,4009", "BioTech USA Iso Whey Zero 1816g", "1816", "g", "powder"],
    ["18", "20,21,22,23,1146,4039,4040,4041,4042,4043", "USN Blue Lab 100% Whey Premium Protein 2kg", "2000", "g", "powder"],
    ["33", "35,36,37,38,39,40,41,42", "BioTech USA Iso Whey Zero 908g", "908", "g", "powder"],
    ["55", "59", "Optimum Nutrition Gold Standard Pre-Workout 330g", "330", "g", "powder"],
    ["101", "103", "PEScience High Volume 252g", "252", "g", "powder"],
    ["191", "193,194,195,1915,1916", "PEScience Amino IV 375g", "375", "g", "powder"],
    ["211", "214,2624,2625,3991", "Ghost Legend V4 Pre-Workout 660g", "660", "g", "powder"],
    ["289", "291,292", "BioTech USA Micellar Casein 908g", "908", "g", "powder"],
    ["387", "390,391,393", "Optimum Nutrition Amino Energy 270g", "270", "g", "powder"],
    ["638", "641", "Grenade Defend BCAA 390g", "390", "g", "powder"],
    ["658", "660,661,662,663,665,3894", "5% Nutrition Rich Piana  All Day You May 465g", "465", "g", "powder"],
    ["686", "3691", "Applied Nutrition Critical Mass Gainer 6kg", "6000", "g", "powder"],
    ["855", "857,858", "Optimum Nutrition Protein Crisp Bar 10x65g", "65", "g", "snack"],
    ["987", "1001,1002", "Lenny & Larry's Complete Vegan Cookie  113g", "113", "g", "snack"],
    ["1005", "1009,1010,1011", "Clif Bar Energy Bar 12x68g", "68", "g", "snack"],
    ["1113", "1118", "Applied Nutrition ISO-XP 1.8kg", "1800", "g", "powder"],
    ["1774", "1776,1777,1778,1780,1782,1784,1785,2399,2400", "Grenade Carb Killa Protein Bar 60g", "60", "g", "snack"],
    ["1896", "1898,1899", "Love Vegan High Energy Protein Bite 45g", "45", "g", "snack"],
    ["1946", "1948,1949", "BioTech USA Black Blood CAF+ 300g", "300", "g", "powder"],
    ["1952", "1954,1955,4005", "BioTech USA Black Blood NOX+ 330g", "330", "g", "powder"],
    ["2160", "2162,2163,2164", "Grenade Carb Killa Protein Spread 360g", "360", "g", "spread"],
    ["2418", "2422,2423,2424,2425,2426", "Applied Nutrition Clear Whey Protein 875g", "875", "g", "powder"],
    ["3465", "3467,3468", "USN QHUSH Black Pre-workout 220g", "220", "g", "powder"],
    ["3477", "3479", "Naughty Boy Winter Soldier Sick Pump 325g", "325", "g", "powder"],
    ["3552", "3554,3555", "Reflex Nutrition Clear Whey Isolate 510g 17 Servings", "510", "g", "powder"],
    ["3789", "3791,3792,3793,3794,3795,3796", "Mutant Madness Pre Workout 225g", "225", "g", "powder"],
    ["3952", "3954", "Creatine Gummies 400g 80 Gummies  Applied Nutrition", "400", "g", "gummy"],
  ].flatMap(([parentId, variantIds, productName, size, sizeUnit, productFormat]) =>
    variantIds.split(",").map((variantId) => [
      `${parentId}:${variantId}`,
      { productName, size, sizeUnit, productFormat },
    ])
  )
);

function applyReviewedCanonicalFeedCorrections(row, options = {}) {
  const sourceRow = { ...row };
  delete sourceRow.__reviewed_whey_okay_format_identity;
  delete sourceRow.__reviewed_whey_okay_existing_variant_identity;
  delete sourceRow.__reviewed_whey_okay_q1_q2_package_identity;
  delete sourceRow.__reviewed_six_pack_family_identity;
  delete sourceRow.__reviewed_predators_new_product_identity;
  delete sourceRow.__reviewed_10reps_new_product_identity;
  delete sourceRow.__reviewed_catalogue_identity;
  row = sourceRow;
  const externalProductId = optionalIdentifier(row.external_product_id);
  const externalVariantId = optionalIdentifier(row.external_variant_id);
  const productName = String(row.product_name || "").trim();
  const brand = String(row.brand || "").trim().toLowerCase();
  const size = String(row.size || "").trim();
  const sizeUnit = String(row.size_unit || "").trim().toLowerCase();
  const description = String(row.description || "");
  const sourceKey = `${externalProductId}:${externalVariantId}`;
  const predatorsReviewedRow =
    PREDATORS_GEAR_REVIEWED_NEW_PRODUCT_ROWS.get(externalVariantId);
  const predatorsSourceSha = String(options.sourceFileSha256 || "").toLowerCase();
  const isTenRepsV9BootstrapSource =
    predatorsSourceSha === TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_BOOTSTRAP_SHA256;
  const isTenRepsV9RemainingSource =
    predatorsSourceSha === TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_REMAINING_SHA256;
  const isTenRepsV10BootstrapSource =
    predatorsSourceSha === TEN_REPS_REVIEWED_CATALOGUE_V10_BOOTSTRAP_SHA256;
  const isTenRepsV10RemainingSource =
    predatorsSourceSha === TEN_REPS_REVIEWED_CATALOGUE_V10_REMAINING_SHA256;
  const tenRepsReviewedManifest = isTenRepsV10BootstrapSource || isTenRepsV10RemainingSource
    ? TEN_REPS_REVIEWED_CATALOGUE_V10
    : isTenRepsV9BootstrapSource || isTenRepsV9RemainingSource
      ? TEN_REPS_REVIEWED_NEW_PRODUCTS_V9
      : TEN_REPS_REVIEWED_NEW_PRODUCTS_V8;
  const tenRepsReviewedRows = isTenRepsV10BootstrapSource || isTenRepsV10RemainingSource
    ? TEN_REPS_REVIEWED_CATALOGUE_V10_ROWS
    : isTenRepsV9BootstrapSource || isTenRepsV9RemainingSource
      ? TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_ROWS
      : TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_ROWS;
  const tenRepsReviewedRow = tenRepsReviewedRows.get(externalVariantId);
  const isTenRepsBootstrapSource =
    predatorsSourceSha === TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_BOOTSTRAP_SHA256;
  const isTenRepsTime4RemainingSource =
    predatorsSourceSha === TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_SHA256;
  const isTenRepsVariantRemainingSource =
    predatorsSourceSha === TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_REMAINING_SHA256;
  const isTenRepsReviewedSource =
    isTenRepsBootstrapSource || isTenRepsTime4RemainingSource ||
    isTenRepsVariantRemainingSource || isTenRepsV9BootstrapSource ||
    isTenRepsV9RemainingSource || isTenRepsV10BootstrapSource ||
    isTenRepsV10RemainingSource;
  const isTenRepsReviewedIdentity = Boolean(
    tenRepsReviewedRow &&
      (
        isTenRepsBootstrapSource &&
          TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_BOOTSTRAP_IDS.has(externalVariantId) ||
        isTenRepsTime4RemainingSource &&
          TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_IDS.has(externalVariantId) ||
        isTenRepsVariantRemainingSource &&
          TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_REMAINING_IDS.has(externalVariantId) ||
        isTenRepsV9BootstrapSource &&
          TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_BOOTSTRAP_IDS.has(externalVariantId) ||
        isTenRepsV9RemainingSource &&
          TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_REMAINING_IDS.has(externalVariantId) ||
        isTenRepsV10BootstrapSource &&
          TEN_REPS_REVIEWED_CATALOGUE_V10_BOOTSTRAP_IDS.has(externalVariantId) ||
        isTenRepsV10RemainingSource &&
          TEN_REPS_REVIEWED_CATALOGUE_V10_REMAINING_IDS.has(externalVariantId)
      ) &&
      slugifyRetailerName(String(row.retailer_name || "")) === "10-reps"
  );
  if (
    tenRepsReviewedRow &&
    (TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_BOOTSTRAP_IDS.has(externalVariantId) ||
      TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_BOOTSTRAP_IDS.has(externalVariantId) ||
      TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_REMAINING_IDS.has(externalVariantId) ||
      TEN_REPS_REVIEWED_CATALOGUE_V10_BOOTSTRAP_IDS.has(externalVariantId) ||
      TEN_REPS_REVIEWED_CATALOGUE_V10_REMAINING_IDS.has(externalVariantId)) &&
    slugifyRetailerName(String(row.retailer_name || "")) === "10-reps" &&
    !isTenRepsReviewedSource
  ) {
    throw new Error("10 Reps reviewed new-product source SHA mismatch");
  }
  if (isTenRepsReviewedSource) {
    if (!isTenRepsReviewedIdentity) {
      throw new Error("10 Reps reviewed new-product row is outside the approved bootstrap manifest");
    }
    const exactTextFields = [
      ["retailer_name", tenRepsReviewedManifest.retailer.name],
      ["retailer_website", tenRepsReviewedManifest.retailer.website],
      ["external_product_id", tenRepsReviewedRow.external_product_id],
      ["external_variant_id", tenRepsReviewedRow.external_variant_id],
      ["external_sku", tenRepsReviewedRow.external_sku],
      ["external_gtin", ""],
      ["product_name", tenRepsReviewedRow.product_name],
      ["slug", tenRepsReviewedRow.slug],
      ["brand", tenRepsReviewedRow.brand],
      ["category", tenRepsReviewedRow.category],
      ["description", ""],
      ["product_format", tenRepsReviewedRow.product_format],
      ["image", tenRepsReviewedRow.image],
      ["external_url", tenRepsReviewedRow.source_url],
      ["affiliate_url", tenRepsReviewedRow.source_url],
      ["pack_count", "1"],
      ["variant_name", tenRepsReviewedRow.variant_name],
      ["flavour", tenRepsReviewedRow.flavour || ""],
      ["size", `${tenRepsReviewedRow.size} ${tenRepsReviewedRow.size_unit}`],
      ["size_unit", tenRepsReviewedRow.size_unit],
    ];
    for (const [field, expected] of exactTextFields) {
      if (String(row[field] ?? "").trim() !== String(expected ?? "")) {
        throw new Error(`10 Reps reviewed new-product ${field} mismatch`);
      }
    }
    const reviewedExternalOptions =
      isTenRepsTime4RemainingSource &&
      tenRepsReviewedRow.action === "create_product_with_default_variant"
        ? {}
        : tenRepsReviewedRow.external_options;
    if (
      canonicalJson(parseExternalOptions(row.external_options)) !==
      canonicalJson(reviewedExternalOptions)
    ) {
      throw new Error("10 Reps reviewed new-product external_options mismatch");
    }
    const isTenRepsSiblingSource = isTenRepsVariantRemainingSource ||
      isTenRepsV9RemainingSource || isTenRepsV10RemainingSource;
    const expectedParentProductId = isTenRepsSiblingSource
      ? String(tenRepsReviewedManifest.remaining_profile.parent_product_ids[tenRepsReviewedRow.external_product_id] || "")
      : "";
    if (
      isTenRepsSiblingSource
        ? optionalIdentifier(row.product_id) !== expectedParentProductId ||
          optionalIdentifier(row.product_variant_id)
        : optionalIdentifier(row.product_id) || optionalIdentifier(row.product_variant_id)
    ) {
      throw new Error("10 Reps reviewed new-product canonical IDs mismatch");
    }
    const expectedPrice = normalizeDecimalString(tenRepsReviewedRow.price, "price");
    if (
      normalizeDecimalString(row.price, "price") !== expectedPrice ||
      normalizeDecimalString(row.shipping_cost, "shipping_cost") !== "3.99" ||
      !parseRequiredBoolean(row.shipping_known, "shipping_known") ||
      parseRequiredBoolean(row.in_stock, "in_stock") !==
        Boolean(tenRepsReviewedRow.in_stock) ||
      !parseRequiredBoolean(row.is_for_sale, "is_for_sale")
    ) {
      throw new Error("10 Reps reviewed new-product commercial fields mismatch");
    }
    if (
      String(row.total_price ?? "").trim() &&
      normalizeDecimalString(row.total_price, "total_price") !==
        addDecimalStrings(expectedPrice, "3.99")
    ) {
      throw new Error("10 Reps reviewed new-product delivered price mismatch");
    }
    row = {
      ...row,
      __reviewed_10reps_new_product_identity: {
        contract: tenRepsReviewedManifest.kind,
        review_row: tenRepsReviewedRow.review_row,
        action: tenRepsReviewedRow.action,
        external_product_id: tenRepsReviewedRow.external_product_id,
        external_variant_id: tenRepsReviewedRow.external_variant_id,
        flavour: tenRepsReviewedRow.flavour,
        size_value: String(tenRepsReviewedRow.size),
        size_unit: tenRepsReviewedRow.size_unit,
        product_format: tenRepsReviewedRow.product_format,
        source_url: tenRepsReviewedRow.source_url,
      },
    };
  }
  const isPredatorsInitialReviewedSource =
    predatorsSourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_SHA256;
  const isPredatorsPostCreateReviewedSource =
    predatorsSourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SHA256;
  const isPredatorsPostCreateSiblingSource =
    predatorsSourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING_SHA256;
  const isPredatorsReviewedSourceIdentity = Boolean(
    predatorsReviewedRow &&
      slugifyRetailerName(String(row.retailer_name || "")) === "predators-gear"
  );
  if (
    isPredatorsReviewedSourceIdentity &&
    !isPredatorsInitialReviewedSource &&
    !isPredatorsPostCreateReviewedSource &&
    !isPredatorsPostCreateSiblingSource
  ) {
    throw new Error("Predators Gear reviewed new-product source SHA mismatch");
  }
  if (
    isPredatorsInitialReviewedSource ||
    isPredatorsPostCreateReviewedSource ||
    isPredatorsPostCreateSiblingSource
  ) {
    if (!isPredatorsReviewedSourceIdentity) {
      throw new Error("Predators Gear reviewed new-product row is outside the approved manifest");
    }
    if (
      isPredatorsPostCreateReviewedSource &&
      !PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE.included_review_rows.includes(
        predatorsReviewedRow.review_row
      )
    ) {
      throw new Error("Predators Gear post-create row is outside the approved remaining scope");
    }
    if (
      isPredatorsPostCreateSiblingSource &&
      !PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING.included_review_rows.includes(
        predatorsReviewedRow.review_row
      )
    ) {
      throw new Error("Predators Gear sibling row is outside the approved remaining scope");
    }
    const exactTextFields = [
      ["retailer_name", PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.retailer.name],
      ["retailer_website", PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.retailer.website],
      ["external_product_id", predatorsReviewedRow.external_product_id],
      ["external_variant_id", predatorsReviewedRow.external_variant_id],
      ["external_sku", predatorsReviewedRow.external_sku],
      ["external_gtin", predatorsReviewedRow.external_gtin],
      ["product_name", predatorsReviewedRow.product_name],
      ["slug", predatorsReviewedRow.slug],
      ["brand", predatorsReviewedRow.brand],
      ["category", predatorsReviewedRow.category],
      ["description", ""],
      ["product_format", predatorsReviewedRow.product_format],
      ["image", predatorsReviewedRow.image],
      ["external_url", predatorsReviewedRow.source_url],
      ["affiliate_url", predatorsReviewedRow.source_url],
      ["pack_count", "1"],
    ];
    for (const [field, expected] of exactTextFields) {
      if (String(row[field] ?? "").trim() !== String(expected ?? "")) {
        throw new Error(`Predators Gear reviewed new-product ${field} mismatch`);
      }
    }
    const reviewedVariant =
      predatorsReviewedRow.action === "create_reviewed_product_variant";
    const expectedOptions = reviewedVariant
      ? canonicalJson(predatorsReviewedRow.external_options)
      : null;
    const actualOptions = parseExternalOptions(row.external_options);
    if (
      (reviewedVariant && canonicalJson(actualOptions) !== expectedOptions) ||
      (!reviewedVariant && actualOptions !== null)
    ) {
      throw new Error("Predators Gear reviewed new-product external_options mismatch");
    }
    const conditionalFields = reviewedVariant
      ? [
          ["variant_name", predatorsReviewedRow.variant_name],
          ["flavour", predatorsReviewedRow.flavour],
          ["size", `${predatorsReviewedRow.size} ${predatorsReviewedRow.size_unit}`],
          ["size_unit", predatorsReviewedRow.size_unit],
        ]
      : [
          ["variant_name", ""],
          ["flavour", ""],
          ["size", ""],
          ["size_unit", ""],
        ];
    for (const [field, expected] of conditionalFields) {
      if (String(row[field] ?? "").trim() !== String(expected ?? "")) {
        throw new Error(`Predators Gear reviewed new-product ${field} mismatch`);
      }
    }
    const suppliedProductId = optionalIdentifier(row.product_id);
    const suppliedVariantId = optionalIdentifier(row.product_variant_id);
    if (isPredatorsInitialReviewedSource && (suppliedProductId || suppliedVariantId)) {
      throw new Error("Predators Gear reviewed new-product rows cannot supply canonical IDs");
    }
    if (isPredatorsPostCreateReviewedSource || isPredatorsPostCreateSiblingSource) {
      if (suppliedProductId || suppliedVariantId) {
        throw new Error("Predators Gear post-create canonical ID mismatch");
      }
    }
    if (
      normalizeDecimalString(row.price, "price") !==
        normalizeDecimalString(predatorsReviewedRow.price, "price") ||
      normalizeDecimalString(row.shipping_cost, "shipping_cost") !== "0" ||
      normalizeDecimalString(row.total_price, "total_price") !==
        normalizeDecimalString(predatorsReviewedRow.price, "price") ||
      !parseRequiredBoolean(row.shipping_known, "shipping_known") ||
      !parseRequiredBoolean(row.in_stock, "in_stock") ||
      !parseRequiredBoolean(row.is_for_sale, "is_for_sale")
    ) {
      throw new Error("Predators Gear reviewed new-product commercial fields mismatch");
    }
    row = {
      ...row,
      __reviewed_predators_new_product_identity: {
        contract: PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.kind,
        review_row: predatorsReviewedRow.review_row,
        action: predatorsReviewedRow.action,
        external_product_id: predatorsReviewedRow.external_product_id,
        external_variant_id: predatorsReviewedRow.external_variant_id,
        flavour: predatorsReviewedRow.flavour || null,
        size_value: predatorsReviewedRow.size || null,
        size_unit: predatorsReviewedRow.size_unit || null,
        product_format: predatorsReviewedRow.product_format,
        source_url: predatorsReviewedRow.source_url,
        post_create_sibling: isPredatorsPostCreateSiblingSource,
      },
    };
  }
  const predatorsV3ReviewedRow =
    PREDATORS_GEAR_REVIEWED_NEW_PRODUCT_V3_ROWS.get(externalVariantId);
  const isPredatorsV3FullSource =
    predatorsSourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_SHA256;
  const isPredatorsV3InitialSource =
    predatorsSourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA256;
  const isPredatorsV3RemainingSource =
    predatorsSourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING_SHA256;
  const isPredatorsV3Identity = Boolean(
    predatorsV3ReviewedRow &&
      slugifyRetailerName(String(row.retailer_name || "")) === "predators-gear"
  );
  if (
    isPredatorsV3Identity &&
    !isPredatorsV3FullSource &&
    !isPredatorsV3InitialSource &&
    !isPredatorsV3RemainingSource
  ) {
    throw new Error("Predators Gear reviewed new-product v3 source SHA mismatch");
  }
  if (isPredatorsV3FullSource || isPredatorsV3InitialSource || isPredatorsV3RemainingSource) {
    if (!isPredatorsV3Identity) {
      throw new Error("Predators Gear reviewed new-product v3 row is outside the approved manifest");
    }
    if (
      isPredatorsV3InitialSource &&
      !PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL.included_review_rows.includes(
        predatorsV3ReviewedRow.review_row
      )
    ) {
      throw new Error("Predators Gear reviewed new-product v3 row is outside the initial anchor scope");
    }
    if (
      isPredatorsV3RemainingSource &&
      !PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING.included_review_rows.includes(
        predatorsV3ReviewedRow.review_row
      )
    ) {
      throw new Error("Predators Gear reviewed new-product v3 row is outside the remaining sibling scope");
    }
    const exactTextFields = [
      ["retailer_name", PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.retailer.name],
      ["retailer_website", PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.retailer.website],
      ["external_product_id", predatorsV3ReviewedRow.external_product_id],
      ["external_variant_id", predatorsV3ReviewedRow.external_variant_id],
      ["external_sku", predatorsV3ReviewedRow.external_sku],
      ["external_gtin", predatorsV3ReviewedRow.external_gtin],
      ["product_name", predatorsV3ReviewedRow.product_name],
      ["slug", predatorsV3ReviewedRow.slug],
      ["brand", predatorsV3ReviewedRow.brand],
      ["category", predatorsV3ReviewedRow.category],
      ["description", ""],
      ["product_format", predatorsV3ReviewedRow.product_format],
      ["image", predatorsV3ReviewedRow.image],
      ["external_url", predatorsV3ReviewedRow.source_url],
      ["affiliate_url", predatorsV3ReviewedRow.source_url],
      ["pack_count", "1"],
    ];
    for (const [field, expected] of exactTextFields) {
      if (String(row[field] ?? "").trim() !== String(expected ?? "")) {
        throw new Error(`Predators Gear reviewed new-product v3 ${field} mismatch`);
      }
    }
    const reviewedVariant =
      predatorsV3ReviewedRow.action === "create_reviewed_product_variant";
    const actualOptions = parseExternalOptions(row.external_options);
    if (
      (reviewedVariant &&
        canonicalJson(actualOptions) !== canonicalJson(predatorsV3ReviewedRow.external_options)) ||
      (!reviewedVariant && actualOptions !== null)
    ) {
      throw new Error("Predators Gear reviewed new-product v3 external_options mismatch");
    }
    const conditionalFields = reviewedVariant
      ? [
          ["variant_name", predatorsV3ReviewedRow.variant_name],
          ["flavour", predatorsV3ReviewedRow.flavour],
          ["size", `${predatorsV3ReviewedRow.size} ${predatorsV3ReviewedRow.size_unit}`],
          ["size_unit", predatorsV3ReviewedRow.size_unit],
        ]
      : [
          ["variant_name", ""],
          ["flavour", ""],
          ["size", ""],
          ["size_unit", ""],
        ];
    for (const [field, expected] of conditionalFields) {
      if (String(row[field] ?? "").trim() !== String(expected ?? "")) {
        throw new Error(`Predators Gear reviewed new-product v3 ${field} mismatch`);
      }
    }
    if (optionalIdentifier(row.product_id) || optionalIdentifier(row.product_variant_id)) {
      throw new Error("Predators Gear reviewed new-product v3 rows cannot supply canonical IDs");
    }
    if (
      normalizeDecimalString(row.price, "price") !==
        normalizeDecimalString(predatorsV3ReviewedRow.price, "price") ||
      normalizeDecimalString(row.shipping_cost, "shipping_cost") !== "0" ||
      normalizeDecimalString(row.total_price, "total_price") !==
        normalizeDecimalString(predatorsV3ReviewedRow.price, "price") ||
      !parseRequiredBoolean(row.shipping_known, "shipping_known") ||
      !parseRequiredBoolean(row.in_stock, "in_stock") ||
      !parseRequiredBoolean(row.is_for_sale, "is_for_sale")
    ) {
      throw new Error("Predators Gear reviewed new-product v3 commercial fields mismatch");
    }
    row = {
      ...row,
      __reviewed_predators_new_product_identity: {
        contract: PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.kind,
        review_row: predatorsV3ReviewedRow.review_row,
        action: predatorsV3ReviewedRow.action,
        external_product_id: predatorsV3ReviewedRow.external_product_id,
        external_variant_id: predatorsV3ReviewedRow.external_variant_id,
        flavour: predatorsV3ReviewedRow.flavour || null,
        size_value: predatorsV3ReviewedRow.size || null,
        size_unit: predatorsV3ReviewedRow.size_unit || null,
        product_format: predatorsV3ReviewedRow.product_format,
        source_url: predatorsV3ReviewedRow.source_url,
        ...(isPredatorsV3RemainingSource ? { post_create_sibling: true } : {}),
        safe_create_category_reviewed:
          predatorsV3ReviewedRow.category === "Pre Workout",
      },
    };
  }
  const predatorsCm3ReviewedRow =
    PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANT_ROWS.get(externalVariantId);
  const isPredatorsCm3ReviewedSource =
    predatorsSourceSha === PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_SHA256;
  const isPredatorsCm3ReviewedIdentity = Boolean(
    predatorsCm3ReviewedRow &&
      slugifyRetailerName(String(row.retailer_name || "")) === "predators-gear"
  );
  if (isPredatorsCm3ReviewedIdentity && !isPredatorsCm3ReviewedSource) {
    throw new Error("Predators Gear reviewed CM3 source SHA mismatch");
  }
  if (isPredatorsCm3ReviewedSource) {
    if (!isPredatorsCm3ReviewedIdentity) {
      throw new Error("Predators Gear reviewed CM3 row is outside the approved manifest");
    }
    const reviewedProduct =
      PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.existing_products.find(
        (entry) => Number(entry.product_id) === Number(predatorsCm3ReviewedRow.target_product_id)
      );
    if (!reviewedProduct) {
      throw new Error("Predators Gear reviewed CM3 target product is outside the approved manifest");
    }
    const exactTextFields = [
      ["retailer_name", PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.retailer.name],
      ["retailer_website", PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.retailer.website],
      ["product_id", ""],
      ["product_variant_id", ""],
      ["external_product_id", predatorsCm3ReviewedRow.external_product_id],
      ["external_variant_id", predatorsCm3ReviewedRow.external_variant_id],
      ["external_sku", predatorsCm3ReviewedRow.external_sku],
      ["external_gtin", predatorsCm3ReviewedRow.external_gtin],
      ["product_name", reviewedProduct.name],
      ["variant_name", predatorsCm3ReviewedRow.variant_name],
      ["brand", reviewedProduct.brand],
      ["category", reviewedProduct.category],
      ["description", ""],
      ["image", PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.image],
      ["slug", reviewedProduct.slug],
      ["external_url", PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.parent_url],
      ["affiliate_url", PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.parent_url],
      ["size", `${predatorsCm3ReviewedRow.size} ${predatorsCm3ReviewedRow.size_unit}`],
      ["size_unit", predatorsCm3ReviewedRow.size_unit],
      ["flavour", predatorsCm3ReviewedRow.flavour],
      ["product_format", reviewedProduct.product_format],
      ["pack_count", "1"],
    ];
    for (const [field, expected] of exactTextFields) {
      if (String(row[field] ?? "").trim() !== String(expected ?? "")) {
        throw new Error(`Predators Gear reviewed CM3 ${field} mismatch`);
      }
    }
    if (
      canonicalJson(parseExternalOptions(row.external_options)) !==
      canonicalJson(predatorsCm3ReviewedRow.external_options)
    ) {
      throw new Error("Predators Gear reviewed CM3 external_options mismatch");
    }
    if (
      normalizeDecimalString(row.price, "price") !==
        normalizeDecimalString(predatorsCm3ReviewedRow.price, "price") ||
      normalizeDecimalString(row.shipping_cost, "shipping_cost") !== "0" ||
      normalizeDecimalString(row.total_price, "total_price") !==
        normalizeDecimalString(predatorsCm3ReviewedRow.price, "price") ||
      !parseRequiredBoolean(row.shipping_known, "shipping_known") ||
      !parseRequiredBoolean(row.in_stock, "in_stock") ||
      !parseRequiredBoolean(row.is_for_sale, "is_for_sale")
    ) {
      throw new Error("Predators Gear reviewed CM3 commercial fields mismatch");
    }
    row = {
      ...row,
      __reviewed_predators_new_product_identity: {
        contract: PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.kind,
        review_row: predatorsCm3ReviewedRow.review_row,
        action: predatorsCm3ReviewedRow.action,
        external_product_id: predatorsCm3ReviewedRow.external_product_id,
        external_variant_id: predatorsCm3ReviewedRow.external_variant_id,
        flavour: predatorsCm3ReviewedRow.flavour,
        size_value: predatorsCm3ReviewedRow.size,
        size_unit: predatorsCm3ReviewedRow.size_unit,
        product_format: reviewedProduct.product_format,
        source_url: PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.parent_url,
        cm3_missing_variant: true,
        target_product_id: String(predatorsCm3ReviewedRow.target_product_id),
      },
    };
  }
  const sixPackReviewedEntry = SIX_PACK_REVIEWED_FAMILY_ROWS.get(externalVariantId);
  const sixPackReviewed = sixPackReviewedEntry?.row;
  const sixPackReviewedBatch = sixPackReviewedEntry?.batch;
  const reviewedSize = sixPackReviewed?.size
    ? parseSize(`${sixPackReviewed.size} ${sixPackReviewed.size_unit}`)
    : null;
  const inputSize = size ? parseSize(size) : null;
  const isLargeSixPackBatch =
    /^six-pack-reviewed-large-family-batch-v\d+$/.test(
      sixPackReviewedBatch?.kind || ""
    );
  const largeNewProductIdentity =
    isLargeSixPackBatch &&
    sixPackReviewed?.family_kind === "NEW_CANONICAL_PRODUCT" &&
    optionalIdentifier(row.product_id) &&
    optionalIdentifier(row.product_variant_id) &&
    productName === sixPackReviewed.approved_product_name &&
    String(row.slug || "").trim() ===
      sixPackReviewed.approved_product_slug &&
    String(row.brand || "").trim() === sixPackReviewed.approved_brand &&
    String(row.category || "").trim() ===
      sixPackReviewed.approved_category;
  const approvedProductIdentity =
    largeNewProductIdentity ||
    optionalIdentifier(row.product_id) ===
      String(sixPackReviewed?.product_id);
  const approvedVariantIdentity = isLargeSixPackBatch
    ? Boolean(optionalIdentifier(row.product_variant_id)) &&
      (!sixPackReviewed?.product_variant_id ||
        optionalIdentifier(row.product_variant_id) ===
          String(sixPackReviewed.product_variant_id))
    : [
        sixPackReviewed?.product_variant_id || null,
        sixPackReviewed?.bootstrapped_product_variant_id || null,
      ].includes(optionalIdentifier(row.product_variant_id));
  const exactSixPackReviewedIdentity =
    sixPackReviewedBatch?.approved === true &&
    SIX_PACK_REVIEWED_BATCH_ROW_COUNTS.get(
      sixPackReviewedBatch.kind
    ) ===
      (sixPackReviewedBatch.rows?.length ||
        sixPackReviewedBatch.row_count) &&
    slugifyRetailerName(String(row.retailer_name || "")) ===
      "6-pack-supplements" &&
    sixPackReviewed &&
    approvedProductIdentity &&
    approvedVariantIdentity &&
    normalizeFlavour(row.flavour || "") ===
      normalizeFlavour(sixPackReviewed.flavour || "") &&
    sizeKey(inputSize) === sizeKey(reviewedSize) &&
    String(row.product_format || "").trim().toLowerCase() ===
      String(sixPackReviewed.product_format || "").trim().toLowerCase();
  const reviewedWheyIdentity =
    REVIEWED_WHEY_OKAY_Q1_Q2_FORMAT_IDENTITIES.get(sourceKey) ||
    REVIEWED_WHEY_OKAY_FORMAT_IDENTITIES.get(sourceKey);
  const normalizedInputSize = size.toLowerCase();
  const isExactReviewedWheyFormatIdentity =
    slugifyRetailerName(String(row.retailer_name || "")) === "whey-okay" &&
    reviewedWheyIdentity &&
    (!reviewedWheyIdentity.sourceFileSha256 ||
      String(options.sourceFileSha256 || "").toLowerCase() ===
        reviewedWheyIdentity.sourceFileSha256) &&
    (!reviewedWheyIdentity.productId ||
      optionalIdentifier(row.product_id) === reviewedWheyIdentity.productId) &&
    productName === reviewedWheyIdentity.productName &&
    (normalizedInputSize === reviewedWheyIdentity.size ||
      normalizedInputSize ===
        `${reviewedWheyIdentity.size} ${reviewedWheyIdentity.sizeUnit}`) &&
    sizeUnit === reviewedWheyIdentity.sizeUnit &&
    String(row.product_format || "").trim().toLowerCase() ===
      reviewedWheyIdentity.productFormat &&
    (reviewedWheyIdentity.externalSku
      ? optionalIdentifier(row.external_sku) === reviewedWheyIdentity.externalSku
      : optionalIdentifier(row.external_sku)) &&
    (reviewedWheyIdentity.externalGtin
      ? optionalIdentifier(row.external_gtin) === reviewedWheyIdentity.externalGtin
      : optionalIdentifier(row.external_gtin));
  const isExactReviewedNoccoRtd =
    slugifyRetailerName(String(row.retailer_name || "")) === "whey-okay" &&
    externalProductId === "1788" &&
    REVIEWED_NOCCO_RTD_VARIANT_IDS.has(externalVariantId) &&
    brand === "nocco" &&
    productName === "Nocco BCAA Drink 330ml" &&
    size === "330" &&
    sizeUnit === "ml" &&
    /\bcarbonated water\b/i.test(description) &&
    /\bpre and post workout drink\b/i.test(description);

  if (isExactReviewedWheyFormatIdentity) {
    row = {
      ...row,
      __reviewed_whey_okay_format_identity: {
        contract:
          reviewedWheyIdentity.contract ||
          "whey-okay-format-groups-2026-07-23",
        canonical_product_id: reviewedWheyIdentity.productId || null,
        product_format: reviewedWheyIdentity.productFormat,
        size: reviewedWheyIdentity.size,
        size_unit: reviewedWheyIdentity.sizeUnit,
        allow_missing_canonical_product_format: Boolean(
          reviewedWheyIdentity.allowMissingCanonicalProductFormat
        ),
      },
    };
  }

  const isExactReviewedExistingVariant =
    slugifyRetailerName(String(row.retailer_name || "")) === "whey-okay" &&
    sourceKey === "4162:4163" &&
    String(options.sourceFileSha256 || "").toLowerCase() ===
      WHEY_OKAY_Q1_Q2_PACKAGE_SHA256 &&
    optionalIdentifier(row.product_id) === "528" &&
    productName === "Nutrend  Pump Pre-Workout" &&
    optionalIdentifier(row.external_sku) === "8594073170446" &&
    optionalIdentifier(row.external_gtin) === "8594073170446" &&
    (normalizedInputSize === "225" || normalizedInputSize === "225 g") &&
    sizeUnit === "g" &&
    String(row.product_format || "").trim().toLowerCase() === "powder" &&
    normalizeFlavour(row.flavour) === "tropical blend";

  if (isExactReviewedExistingVariant) {
    row = {
      ...row,
      product_variant_id: "977",
      __reviewed_whey_okay_existing_variant_identity: {
        contract: "whey-okay-existing-variant-q1-2026-07-24",
        canonical_product_id: "528",
        canonical_product_variant_id: "977",
        variant_key: "tropical-blend-225g",
        display_name: "Tropical Blend / 225g",
        flavour_code: "tropical blend",
        size_value: "225",
        size_unit: "g",
        pack_count: "1",
      },
    };
  }

  if (
    String(options.sourceFileSha256 || "").toLowerCase() ===
      WHEY_OKAY_Q1_Q2_PACKAGE_SHA256 &&
    slugifyRetailerName(String(row.retailer_name || "")) === "whey-okay"
  ) {
    row = {
      ...row,
      __reviewed_whey_okay_q1_q2_package_identity: {
        contract: "whey-okay-q1-q2-package-2026-07-24",
        source_file_sha256: WHEY_OKAY_Q1_Q2_PACKAGE_SHA256,
      },
    };
  }

  if (exactSixPackReviewedIdentity) {
    row = {
      ...row,
      __reviewed_six_pack_family_identity: {
        contract: sixPackReviewedBatch.kind,
        external_variant_id: externalVariantId,
        canonical_product_id: optionalIdentifier(row.product_id),
        canonical_product_variant_id:
          optionalIdentifier(row.product_variant_id),
        flavour: sixPackReviewed.flavour || null,
        size_value: sixPackReviewed.size || null,
        size_unit: sixPackReviewed.size_unit || null,
        product_format: sixPackReviewed.product_format,
      },
    };
  }

  if (!isExactReviewedNoccoRtd) return row;
  const currentFormat = String(row.product_format || "").trim().toLowerCase();
  if (currentFormat === "liquid") return row;
  if (currentFormat !== "powder") {
    throw new Error(
      "reviewed NOCCO RTD correction requires the known powder misclassification"
    );
  }
  return { ...row, product_format: "liquid" };
}

function isCanonicalRetailerFeedRow(row) {
  return CANONICAL_RETAILER_FEED_SIGNATURE_COLUMNS.every((column) =>
    rowHasColumn(row, column)
  );
}

function normalizeCanonicalRetailerFeedRows(rows, options = {}) {
  if (!rows.length || !isCanonicalRetailerFeedRow(rows[0])) {
    return rows;
  }
  const genericReviewedProfile = options.reviewedCatalogueProfile || null;
  const shopifySource = options.reviewedShopifySource;
  // Applied during new creation preparation only. The executor reads historical signed artifacts separately.
  const requireShopifyImageReview = genericReviewedProfile?.manifest.retailer.slug === "precision-performance-labs";
  const shopifyImages = shopifySource && new Map(projectShopifyCatalogueReviewRecords(shopifySource.snapshot)
    .map(record => [record.source_record_id, record]));
  if (shopifySource && (!genericReviewedProfile ||
    shopifySource.snapshot.store_origin !== new URL(genericReviewedProfile.manifest.retailer.website).origin)) {
    throw new Error("Reviewed Shopify image snapshot does not match the reviewed retailer");
  }
  const genericReviewedRows = genericReviewedProfile
    ? new Map(genericReviewedProfile.profile.rows.map((row) => [String(row.external_variant_id), row]))
    : null;
  if (genericReviewedProfile) {
    if (rows.length !== genericReviewedProfile.profile.row_count) {
      throw new Error("Reviewed catalogue CSV row count mismatch");
    }
    const actualIds = rows.map((row) => optionalIdentifier(row.external_variant_id)).sort();
    const reviewedIds = genericReviewedProfile.profile.rows.map((row) => row.external_variant_id).sort();
    if (new Set(actualIds).size !== reviewedIds.length || canonicalJson(actualIds) !== canonicalJson(reviewedIds)) {
      throw new Error("Reviewed catalogue CSV source scope mismatch");
    }
  }
  const tenRepsReviewedProfile =
    String(options.sourceFileSha256 || "").toLowerCase() ===
      TEN_REPS_REVIEWED_CATALOGUE_V10_BOOTSTRAP_SHA256
      ? TEN_REPS_REVIEWED_CATALOGUE_V10.bootstrap_profile
      : String(options.sourceFileSha256 || "").toLowerCase() ===
          TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_BOOTSTRAP_SHA256
      ? TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.bootstrap_profile
      : String(options.sourceFileSha256 || "").toLowerCase() ===
          TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_TIME4_SHA256
        ? TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.time4_remaining_profile
        : String(options.sourceFileSha256 || "").toLowerCase() ===
            TEN_REPS_REVIEWED_NEW_PRODUCTS_V8_REMAINING_SHA256
          ? TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.remaining_profile
          : String(options.sourceFileSha256 || "").toLowerCase() ===
              TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_BOOTSTRAP_SHA256
            ? TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.bootstrap_profile
            : String(options.sourceFileSha256 || "").toLowerCase() ===
                TEN_REPS_REVIEWED_NEW_PRODUCTS_V9_REMAINING_SHA256
              ? TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.remaining_profile
            : null;
  if (tenRepsReviewedProfile) {
    if (rows.length !== tenRepsReviewedProfile.row_count) {
      throw new Error(`10 Reps reviewed new-product contract requires exactly ${tenRepsReviewedProfile.row_count} rows`);
    }
    const actualVariantIds = rows
      .map((row) => optionalIdentifier(row.external_variant_id))
      .sort();
    const reviewedVariantIds = tenRepsReviewedProfile.external_variant_ids.map(String).sort();
    if (
      new Set(actualVariantIds).size !== reviewedVariantIds.length ||
      canonicalJson(actualVariantIds) !== canonicalJson(reviewedVariantIds)
    ) {
      throw new Error("10 Reps reviewed new-product bootstrap row set mismatch");
    }
  }
  if (
    String(options.sourceFileSha256 || "").toLowerCase() ===
    PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_SHA256
  ) {
    if (rows.length !== PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.canonical_csv.row_count) {
      throw new Error("Predators Gear reviewed new-product contract requires exactly 5 rows");
    }
    const actualVariantIds = rows
      .map((row) => optionalIdentifier(row.external_variant_id))
      .sort();
    const reviewedVariantIds = [
      ...PREDATORS_GEAR_REVIEWED_NEW_PRODUCT_ROWS.keys(),
    ].sort();
    if (
      new Set(actualVariantIds).size !== reviewedVariantIds.length ||
      canonicalJson(actualVariantIds) !== canonicalJson(reviewedVariantIds)
    ) {
      throw new Error("Predators Gear reviewed new-product row set mismatch");
    }
  }
  if (
    String(options.sourceFileSha256 || "").toLowerCase() ===
    PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SHA256
  ) {
    if (rows.length !== PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE.row_count) {
      throw new Error("Predators Gear post-create contract requires exactly 2 rows");
    }
    const actualVariantIds = rows
      .map((row) => optionalIdentifier(row.external_variant_id))
      .sort();
    const reviewedVariantIds = PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE
      .included_review_rows
      .map((reviewRow) => PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.rows
        .find((row) => row.review_row === reviewRow).external_variant_id)
      .sort();
    if (
      new Set(actualVariantIds).size !== reviewedVariantIds.length ||
      canonicalJson(actualVariantIds) !== canonicalJson(reviewedVariantIds)
    ) {
      throw new Error("Predators Gear post-create row set mismatch");
    }
  }
  if (
    String(options.sourceFileSha256 || "").toLowerCase() ===
    PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING_SHA256
  ) {
    if (rows.length !== PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING.row_count) {
      throw new Error("Predators Gear sibling contract requires exactly 2 rows");
    }
    const actualVariantIds = rows
      .map((row) => optionalIdentifier(row.external_variant_id))
      .sort();
    const reviewedVariantIds = PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING
      .included_review_rows
      .map((reviewRow) => PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.rows
        .find((row) => row.review_row === reviewRow).external_variant_id)
      .sort();
    if (
      new Set(actualVariantIds).size !== reviewedVariantIds.length ||
      canonicalJson(actualVariantIds) !== canonicalJson(reviewedVariantIds)
    ) {
      throw new Error("Predators Gear sibling row set mismatch");
    }
  }
  const predatorsV3SourceSha = String(options.sourceFileSha256 || "").toLowerCase();
  if (
    predatorsV3SourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_SHA256 ||
    predatorsV3SourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA256 ||
    predatorsV3SourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING_SHA256
  ) {
    const profile = predatorsV3SourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_SHA256
      ? {
          row_count: PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.canonical_csv.row_count,
          included_review_rows: PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.rows.map(
            (row) => row.review_row
          ),
        }
      : predatorsV3SourceSha === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL_SHA256
        ? PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_INITIAL
        : PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING;
    if (rows.length !== profile.row_count) {
      throw new Error(`Predators Gear reviewed new-product v3 contract requires exactly ${profile.row_count} rows`);
    }
    const actualVariantIds = rows
      .map((row) => optionalIdentifier(row.external_variant_id))
      .sort();
    const reviewedVariantIds = profile.included_review_rows
      .map((reviewRow) => PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.rows
        .find((row) => row.review_row === reviewRow).external_variant_id)
      .sort();
    if (
      new Set(actualVariantIds).size !== reviewedVariantIds.length ||
      canonicalJson(actualVariantIds) !== canonicalJson(reviewedVariantIds)
    ) {
      throw new Error("Predators Gear reviewed new-product v3 row set mismatch");
    }
  }
  if (
    String(options.sourceFileSha256 || "").toLowerCase() ===
    PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_SHA256
  ) {
    if (rows.length !== PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.canonical_csv.row_count) {
      throw new Error("Predators Gear reviewed CM3 contract requires exactly 5 rows");
    }
    const actualVariantIds = rows
      .map((row) => optionalIdentifier(row.external_variant_id))
      .sort();
    const reviewedVariantIds = [
      ...PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANT_ROWS.keys(),
    ].sort();
    if (
      new Set(actualVariantIds).size !== reviewedVariantIds.length ||
      canonicalJson(actualVariantIds) !== canonicalJson(reviewedVariantIds)
    ) {
      throw new Error("Predators Gear reviewed CM3 row set mismatch");
    }
  }
  if (
    String(options.sourceFileSha256 || "").toLowerCase() ===
    WHEY_OKAY_Q1_Q2_PACKAGE_SHA256
  ) {
    if (rows.length !== 51) {
      throw new Error("Whey Okay Q1/Q2 package contract requires exactly 51 rows");
    }
  }

  const headerRow = rows[0];
  const missingColumns = CANONICAL_RETAILER_FEED_REQUIRED_COLUMNS.filter(
    (column) => !rowHasColumn(headerRow, column)
  );
  const forbiddenColumns = CANONICAL_RETAILER_FEED_FORBIDDEN_COLUMNS.filter(
    (column) => rowHasColumn(headerRow, column)
  );

  if (missingColumns.length > 0) {
    throw new Error(
      `Canonical retailer feed missing required column(s): ${missingColumns.join(", ")}`
    );
  }

  if (forbiddenColumns.length > 0) {
    throw new Error(
      `Canonical retailer feed contains forbidden column(s): ${forbiddenColumns.join(", ")}`
    );
  }

  return rows.map((row, index) => {
    const rowNumber = index + 2;
    const existingProductVariantCandidate =
      options.safeCreate &&
      optionalIdentifier(row.product_id) &&
      optionalIdentifier(row.external_product_id) &&
      optionalIdentifier(row.external_variant_id);

    for (const column of CANONICAL_RETAILER_FEED_REQUIRED_COLUMNS) {
      if (column === "brand" && existingProductVariantCandidate) {
        continue;
      }
      required(row[column], column, rowNumber);
    }

    const shippingKnown = parseRequiredBoolean(row.shipping_known, "shipping_known");
    const shippingInput = String(row.shipping_cost ?? "").trim();
    let shippingCost = null;

    if (!shippingKnown && shippingInput) {
      throw new Error(
        `Row ${rowNumber}: shipping_cost must be blank when shipping_known is false`
      );
    }

    if (shippingKnown) {
      if (!shippingInput) {
        throw new Error(
          `Row ${rowNumber}: shipping_cost is required when shipping_known is true`
        );
      }

      shippingCost = parseFiniteNumber(shippingInput, "shipping_cost");

      if (shippingCost < 0) {
        throw new Error(`Row ${rowNumber}: shipping_cost must be 0 or greater`);
      }
    }

    const size = String(row.size ?? "").trim();
    const sizeUnit = String(row.size_unit ?? "").trim();
    const normalizedSize = size && sizeUnit ? `${size} ${sizeUnit}` : size;
    const packCount = String(row.pack_count ?? "").trim();
    const variantEvidence = [
      String(row.variant_name ?? "").trim(),
      packCount ? `pack of ${packCount}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const corrected = applyReviewedCanonicalFeedCorrections(
      {
        ...row,
        variant: variantEvidence,
        size: normalizedSize,
        shipping_cost: shippingCost,
        delivery_cost: undefined,
      },
      options
    );
    const genericReviewed = genericReviewedRows?.get(optionalIdentifier(row.external_variant_id));
    if (!genericReviewed) return corrected;
    let reviewedShopifyImageException = null;
    if (["create_product_with_variant", "create_product_with_default_variant"].includes(genericReviewed.action) &&
      (requireShopifyImageReview || shopifySource || row.shopify_image_capture_sha256 || row.shopify_image_exception)) {
      if (!shopifySource) throw new Error(`Row ${rowNumber}: reviewed Shopify image snapshot is required for canonical creation`);
      const captured = shopifyImages?.get(`${genericReviewed.external_product_id}:${genericReviewed.external_variant_id}`);
      if (!captured || row.shopify_image_capture_sha256 !== shopifySource.sha256 ||
        String(row.external_product_id) !== captured.external_product_id || captured.variant_url !== corrected.external_url) {
        throw new Error(`Row ${rowNumber}: reviewed Shopify image capture or source identity mismatch`);
      }
      const approved = String(corrected.merchant_image_url || "").trim();
      const exception = String(corrected.shopify_image_exception || "").trim();
      if (String(corrected.image || "").trim() ||
        (approved ? approved !== captured.merchant_image_url || exception : !exception)) {
        throw new Error(`Row ${rowNumber}: bind the exact Shopify merchant_image_url or an explicit reviewed image exception`);
      }
      if (!approved) reviewedShopifyImageException = exception;
    }
    const action = genericReviewed.action === "create_variant_on_existing_product"
      ? "create_variant_after_parent"
      : genericReviewed.action === "create_product_with_variant"
        ? "create_reviewed_product_variant"
        : genericReviewed.action;
    const reviewedContract = genericReviewedProfile.manifest.kind || "reviewed-catalogue-package-v1";
    return {
      ...corrected,
      external_options: action === "create_product_with_default_variant" && reviewedContract !== REVIEWED_V3_KIND
        ? "{}"
        : corrected.external_options,
      __reviewed_catalogue_identity: {
        contract: reviewedContract,
        retailer_slug: genericReviewedProfile.manifest.retailer.slug,
        ...(reviewedShopifyImageException ? { reviewed_shopify_image_exception: reviewedShopifyImageException } : {}),
        review_row: genericReviewed.review_row,
        action,
        external_product_id: genericReviewed.external_product_id,
        external_variant_id: genericReviewed.external_variant_id,
        product_id: genericReviewed.product_id,
        product_variant_id: genericReviewed.product_variant_id,
        product_name: genericReviewed.product_name,
        variant_name: genericReviewed.variant_name,
        flavour: genericReviewed.flavour,
        size_value: genericReviewed.size_value,
        size_unit: genericReviewed.size_unit,
        pack_count: genericReviewed.pack_count,
        product_format: genericReviewed.product_format,
        unit_count: genericReviewed.unit_count ?? null,
        unit_type: genericReviewed.unit_type ?? null,
        ...(["reviewed-catalogue-package-v2", REVIEWED_V3_KIND].includes(reviewedContract)
          ? {
              external_url: genericReviewed.external_url,
              affiliate_url: genericReviewed.affiliate_url,
              target_environment: genericReviewedProfile.manifest.target_environment,
              target_project_ref: genericReviewedProfile.manifest.target_project_ref,
            }
          : { source_url: genericReviewed.source_url }),
        ...(reviewedContract === REVIEWED_V3_KIND
          ? {
              external_sku: genericReviewed.external_sku,
              external_gtin: genericReviewed.external_gtin,
              source_row_fingerprint: genericReviewed.source_row_fingerprint,
              external_options: genericReviewed.external_options,
              option_roles: genericReviewed.option_roles,
              source_structure: genericReviewed.source_structure,
              canonical_identity_evidence: genericReviewed.canonical_identity_evidence ?? null,
              evidence_authorized_at: genericReviewedProfile.manifest.authorized_at,
              evidence_retailer_id: String(genericReviewedProfile.manifest.retailer.id),
            }
          : {}),
        brand: genericReviewed.brand,
        category: genericReviewed.category,
      },
    };
  });
}

function optionalBoolean(row, fieldName, rowNumber) {
  if (!rowHasColumn(row, fieldName)) {
    return undefined;
  }

  const cleaned = String(row[fieldName] || "").trim().toLowerCase();

  if (!cleaned) {
    return false;
  }

  if (["true", "1", "yes", "y"].includes(cleaned)) {
    return true;
  }

  if (["false", "0", "no", "n"].includes(cleaned)) {
    return false;
  }

  throw new Error(`Row ${rowNumber}: ${fieldName} must be a boolean`);
}

function buildRetailerProductPayload({
  row,
  retailerId,
  productId,
  name,
  slug,
  offerUrl,
  matchMethod,
  matchConfidence,
  productVariantId,
  includeUpdatedAt = false,
}) {
  const externalOptions = parseExternalOptions(row.external_options);
  const payload = {
    retailer_id: retailerId,
    product_id: productId,
    external_product_id: optionalIdentifier(row.external_product_id),
    external_variant_id: optionalIdentifier(row.external_variant_id),
    external_sku: optionalIdentifier(row.external_sku),
    external_options: externalOptions,
    external_name: name,
    external_slug: slug,
    external_gtin: getExternalGtin(row),
    external_url: getRetailerProductUrl(row) || offerUrl,
    match_method: matchMethod,
    match_confidence: matchConfidence,
  };

  if (productVariantId !== undefined && productVariantId !== null) {
    payload.product_variant_id = productVariantId;
  }

  if (includeUpdatedAt) {
    payload.updated_at = new Date().toISOString();
  }

  return payload;
}

function optionalIdentifier(value) {
  return String(value ?? "").trim() || null;
}

function parseLegacyMappingUpgradeControls(row) {
  if (rowHasColumn(row, "operation_type")) {
    throw new Error("operation_type is derived by the importer and cannot be supplied");
  }
  const hasFlag = rowHasColumn(row, "legacy_mapping_upgrade");
  const hasMappingId = rowHasColumn(row, "retailer_product_id");
  const hasExpectedUpdatedAt = rowHasColumn(
    row,
    "expected_retailer_product_updated_at"
  );
  const hasStandalone = rowHasColumn(row, "legacy_mapping_standalone");
  const hasOptioned = rowHasColumn(row, "legacy_mapping_optioned");
  const hasIdentityOnly = rowHasColumn(row, "legacy_mapping_identity_only");
  if (!hasFlag && !hasMappingId && !hasExpectedUpdatedAt && !hasStandalone && !hasOptioned && !hasIdentityOnly) return null;

  const enabled = String(row.legacy_mapping_upgrade ?? "").trim().toLowerCase();
  if (enabled !== "true") {
    throw new Error("legacy mapping upgrade requires legacy_mapping_upgrade=true");
  }
  const mappingId = optionalIdentifier(row.retailer_product_id);
  if (!mappingId || !/^\d+$/.test(mappingId) || mappingId === "0") {
    throw new Error("legacy mapping upgrade requires retailer_product_id");
  }
  const expectedUpdatedAt = String(
    row.expected_retailer_product_updated_at ?? ""
  ).trim();
  if (!expectedUpdatedAt || !Number.isFinite(Date.parse(expectedUpdatedAt))) {
    throw new Error(
      "legacy mapping upgrade requires expected_retailer_product_updated_at"
    );
  }
  const standalone = String(row.legacy_mapping_standalone ?? "")
    .trim()
    .toLowerCase();
  const standaloneEnabled = standalone === "true";
  if (standalone && !["true", "false"].includes(standalone)) {
    throw new Error("legacy mapping standalone proof must be true or false");
  }
  const optioned = String(row.legacy_mapping_optioned ?? "")
    .trim()
    .toLowerCase();
  const optionedEnabled = optioned === "true";
  if (optioned && !["true", "false"].includes(optioned)) {
    throw new Error("legacy mapping optioned proof must be true or false");
  }
  if (standaloneEnabled && optionedEnabled) {
    throw new Error("legacy mapping upgrade cannot be both standalone and optioned");
  }
  const identityOnly = String(row.legacy_mapping_identity_only ?? "")
    .trim()
    .toLowerCase();
  const identityOnlyEnabled = identityOnly === "true";
  if (identityOnly && !["true", "false"].includes(identityOnly)) {
    throw new Error("legacy mapping identity-only proof must be true or false");
  }
  if (identityOnlyEnabled && (standaloneEnabled || optionedEnabled)) {
    throw new Error("legacy mapping identity-only upgrade cannot be standalone or optioned");
  }
  if (identityOnlyEnabled) {
    for (const [field, message] of [
      ["legacy_duplicate_source_listing", "identity-only legacy mapping upgrade forbids duplicate source listings"],
      ["legacy_identity_drift", "identity-only legacy mapping upgrade forbids identity drift"],
    ]) {
      if (String(row[field] ?? "").trim().toLowerCase() !== "false") {
        throw new Error(message);
      }
    }
  }
  if (standaloneEnabled) {
    if (String(row.legacy_standalone_sellable_count ?? "").trim() !== "1") {
      throw new Error("standalone legacy mapping upgrade requires exactly one sellable source row");
    }
    for (const [field, message] of [
      ["legacy_standalone_has_options", "standalone legacy mapping upgrade forbids source options"],
      ["legacy_duplicate_source_listing", "standalone legacy mapping upgrade forbids duplicate source listings"],
      ["legacy_identity_drift", "standalone legacy mapping upgrade forbids identity drift"],
    ]) {
      if (String(row[field] ?? "").trim().toLowerCase() !== "false") {
        throw new Error(message);
      }
    }
  }
  if (optionedEnabled) {
    for (const [field, message] of [
      ["legacy_duplicate_source_listing", "optioned legacy mapping upgrade forbids duplicate source listings"],
      ["legacy_identity_drift", "optioned legacy mapping upgrade forbids identity drift"],
    ]) {
      if (String(row[field] ?? "").trim().toLowerCase() !== "false") {
        throw new Error(message);
      }
    }
    const optionTupleMode = String(row.legacy_option_tuple_mode ?? "").trim();
    if (optionTupleMode && optionTupleMode !== "flavour_only_parent_size") {
      throw new Error("optioned legacy mapping upgrade has unsupported option tuple mode");
    }
    if (optionTupleMode === "flavour_only_parent_size") {
      const parentSizeValue = String(row.legacy_parent_size_value ?? "").trim();
      const parentSizeUnit = String(row.legacy_parent_size_unit ?? "").trim().toLowerCase();
      if (!parentSizeValue || !parentSizeUnit || !parseExplicitSize(`${parentSizeValue}${parentSizeUnit}`)) {
        throw new Error("optioned legacy mapping upgrade requires exact parent size evidence");
      }
      if (!String(row.legacy_parent_size_source ?? "").trim()) {
        throw new Error("optioned legacy mapping upgrade requires parent size proof source");
      }
      if (String(row.legacy_parent_size_all_variants_same ?? "").trim().toLowerCase() !== "true") {
        throw new Error("optioned legacy mapping upgrade requires parent size to be constant for source variants");
      }
    }
  }
  return {
    mappingId,
    expectedUpdatedAt,
    standalone: standaloneEnabled,
    optioned: optionedEnabled,
    identityOnly: identityOnlyEnabled,
    optionTupleMode: optionedEnabled ? String(row.legacy_option_tuple_mode ?? "").trim() : "",
    parentSizeValue: String(row.legacy_parent_size_value ?? "").trim(),
    parentSizeUnit: String(row.legacy_parent_size_unit ?? "").trim().toLowerCase(),
    parentSizeSource: String(row.legacy_parent_size_source ?? "").trim(),
    parentSizeAllVariantsSame: String(row.legacy_parent_size_all_variants_same ?? "").trim().toLowerCase() === "true",
  };
}

function parseExternalOptions(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  let parsed = value;

  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      throw new Error("external_options must be valid JSON object");
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("external_options must be a JSON object");
  }

  return parsed;
}

function parseExplicitSize(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+(?:[.,]\d+)?\s*(?:kg|g|mg|mcg|iu|l|ml|servings?|serves?)$/i.test(text)) {
    return null;
  }
  return parseSize(text);
}

function slugifyRetailerName(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function feedRetailerSlug(row) {
  const reviewedSlug = row.__reviewed_catalogue_identity?.retailer_slug;
  return reviewedSlug === undefined
    ? slugifyRetailerName(String(row.retailer_name || "").trim())
    : reviewedSlug;
}

function assignIfSupplied(target, fieldName, value) {
  if (value !== undefined) {
    target[fieldName] = value;
  }
}

function readNormalizedProductFields(row, rowNumber) {
  const fields = {};

  assignIfSupplied(
    fields,
    "net_weight_g",
    optionalPositiveNumber(row, "net_weight_g", rowNumber)
  );
  assignIfSupplied(
    fields,
    "net_volume_ml",
    optionalPositiveNumber(row, "net_volume_ml", rowNumber)
  );
  assignIfSupplied(
    fields,
    "serving_count_verified",
    optionalPositiveInteger(row, "serving_count_verified", rowNumber)
  );
  assignIfSupplied(
    fields,
    "serving_size_g",
    optionalPositiveNumber(row, "serving_size_g", rowNumber)
  );
  assignIfSupplied(
    fields,
    "serving_size_ml",
    optionalPositiveNumber(row, "serving_size_ml", rowNumber)
  );
  assignIfSupplied(
    fields,
    "protein_per_serving_g",
    optionalNonNegativeNumber(row, "protein_per_serving_g", rowNumber)
  );
  assignIfSupplied(
    fields,
    "creatine_per_serving_g",
    optionalNonNegativeNumber(row, "creatine_per_serving_g", rowNumber)
  );
  assignIfSupplied(
    fields,
    "unit_count",
    optionalPositiveInteger(row, "unit_count", rowNumber)
  );
  assignIfSupplied(fields, "unit_type", optionalText(row, "unit_type"));
  assignIfSupplied(
    fields,
    "product_format",
    optionalText(row, "product_format")
  );
  assignIfSupplied(
    fields,
    "unit_pricing_verified",
    optionalBoolean(row, "unit_pricing_verified", rowNumber)
  );
  assignIfSupplied(
    fields,
    "nutrition_verified",
    optionalBoolean(row, "nutrition_verified", rowNumber)
  );

  if (
    fields.serving_size_g !== undefined &&
    fields.serving_size_g !== null &&
    fields.protein_per_serving_g !== undefined &&
    fields.protein_per_serving_g !== null &&
    fields.protein_per_serving_g > fields.serving_size_g
  ) {
    throw new Error(
      `Row ${rowNumber}: protein_per_serving_g cannot exceed serving_size_g`
    );
  }

  if (
    fields.serving_size_g !== undefined &&
    fields.serving_size_g !== null &&
    fields.creatine_per_serving_g !== undefined &&
    fields.creatine_per_serving_g !== null &&
    fields.creatine_per_serving_g > fields.serving_size_g
  ) {
    throw new Error(
      `Row ${rowNumber}: creatine_per_serving_g cannot exceed serving_size_g`
    );
  }

  if (fields.product_format === "liquid") {
    if (fields.net_weight_g !== undefined && fields.net_weight_g !== null) {
      throw new Error(
        `Row ${rowNumber}: liquid products must use net_volume_ml instead of net_weight_g`
      );
    }

    if (fields.serving_size_g !== undefined && fields.serving_size_g !== null) {
      throw new Error(
        `Row ${rowNumber}: liquid products must use serving_size_ml instead of serving_size_g`
      );
    }
  } else {
    if (fields.net_volume_ml !== undefined && fields.net_volume_ml !== null) {
      throw new Error(`Row ${rowNumber}: net_volume_ml requires product_format liquid`);
    }

    if (fields.serving_size_ml !== undefined && fields.serving_size_ml !== null) {
      throw new Error(`Row ${rowNumber}: serving_size_ml requires product_format liquid`);
    }
  }

  return fields;
}

function buildProductData(row, rowNumber, mode = "manual") {
  const inputCategory = required(row.category, "category", rowNumber);
  const productData = {
    name: required(row.product_name, "product_name", rowNumber),
    slug: required(row.slug, "slug", rowNumber),
    gtin: getProductLevelGtin(row, mode),
    brand: required(row.brand, "brand", rowNumber),
    category: normalizeCategory(inputCategory),
    servings: extractServings(row),
    description:
      String(row.description || "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .replace("[EKM-AUTOGENERATED]", "")
        .trim() || null,
    image: String(row.image || row.merchant_image_url || "").trim() || null,
    price: optionalNumber(row.price),
    ...readNormalizedProductFields(row, rowNumber),
  };

  if (shouldLogCategoryNormalization(inputCategory, productData.category)) {
    console.log(
      `Category normalized: "${inputCategory}" -> "${productData.category}"`
    );
  }

  return productData;
}

function priceHistoryTotal(price, shippingCost) {
  const productPrice = Number(price);

  if (!Number.isFinite(productPrice) || productPrice <= 0) {
    return null;
  }

  if (shippingCost === null || shippingCost === undefined || shippingCost === "") {
    return null;
  }

  const shipping = Number(shippingCost);

  if (!Number.isFinite(shipping) || shipping < 0) {
    return null;
  }

  return Math.round((productPrice + shipping) * 100) / 100;
}

function validateFeedRowForWrites(row, rowNumber, options = {}) {
  const safeCreate = Boolean(options.safeCreate);
  const errors = [];

  function capture(fn) {
    try {
      fn();
    } catch (error) {
      errors.push(error?.message || String(error));
    }
  }

  capture(() => required(row.retailer_name, "retailer_name", rowNumber));
  if (safeCreate) {
    capture(() => required(row.retailer_website, "retailer_website", rowNumber));
    const reviewedExistingVariant =
      row.__reviewed_six_pack_family_identity
        ?.canonical_product_variant_id;
    const reviewedImageException = row.__reviewed_catalogue_identity?.reviewed_shopify_image_exception;
    if (!reviewedExistingVariant && !reviewedImageException) {
      capture(() => required(row.image || row.merchant_image_url, "image", rowNumber));
    }
    capture(() => required(getDirectRetailerProductUrl(row), "merchant_deep_link", rowNumber));
    capture(() => required(getOfferUrl(row), "aw_deep_link", rowNumber));
  }
  capture(() => required(row.product_name, "product_name", rowNumber));
  capture(() => required(row.slug, "slug", rowNumber));
  capture(() => required(getOfferUrl(row), "url", rowNumber));
  const existingProductVariantCandidate =
    options.safeCreate &&
    optionalIdentifier(row.product_id) &&
    optionalIdentifier(row.external_product_id) &&
    optionalIdentifier(row.external_variant_id);
  if (!existingProductVariantCandidate) {
    capture(() => required(row.brand, "brand", rowNumber));
  }
  capture(() => required(row.category, "category", rowNumber));
  capture(() => {
    parseRequiredBoolean(row.in_stock, "in_stock");
  });
  if (safeCreate || rowHasColumn(row, "is_for_sale")) {
    capture(() => {
      if (safeCreate && !rowHasColumn(row, "is_for_sale")) {
        throw new Error("is_for_sale is required");
      }

      parseRequiredBoolean(row.is_for_sale, "is_for_sale");
    });
  }

  capture(() => {
    const price = parseFiniteNumber(row.price, "price");

    if (price <= 0) {
      throw new Error("price must be greater than 0");
    }
  });

  capture(() => {
    const shipping = parseOptionalFiniteNumber(
      getInputShippingValue(row),
      "shipping_cost"
    );

    if (shipping !== null && shipping < 0) {
      throw new Error("shipping_cost must be 0 or greater");
    }
  });

  if (rowHasColumn(row, "total_price") && String(row.total_price ?? "").trim()) {
    capture(() => {
      const total = nonNegativeDecimal(row.total_price, "total_price");
      const price = positiveDecimal(row.price, "price");
      const shipping = decimalOrNull(
        getInputShippingValue(row),
        "shipping_cost"
      );
      const calculated = shipping === null ? null : addDecimalStrings(price, shipping);
      if (calculated !== null && total !== calculated) {
        throw new Error("total_price must equal price plus shipping_cost");
      }
    });
  }

  capture(() => extractServings(row));
  capture(() => readNormalizedProductFields(row, rowNumber));

  return errors;
}

function validateSafeCreateCanonicalAvailability(row) {
  const errors = [];

  if (!parseRequiredBoolean(row.in_stock, "in_stock")) {
    errors.push("in_stock must be true to create a new canonical product");
  }

  if (!parseRequiredBoolean(row.is_for_sale, "is_for_sale")) {
    errors.push("is_for_sale must be true to create a new canonical product");
  }

  return errors;
}

function extractServings(row) {
  const directServings = optionalNumber(row.servings);

  if (directServings !== null) {
    return directServings;
  }

  const text = `${row.product_name || ""} ${row.description || ""}`;

  const patterns = [
    /(\d+)\s*servings?/i,
    /(\d+)\s*serves?/i,
    /(\d+)\s*portions?/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);

    if (match) {
      return Number(match[1]);
    }
  }

  return null;
}
function normalizeProductName(name = "") {
  return name
    .toLowerCase()
    .replace(/\b(gym high|capsules|caps|powder|servings|serves)\b/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function findExistingOfferForPreflight(retailerProductId) {
  if (!retailerProductId) {
    return null;
  }

  const supabase = getSupabase();
  const query = supabase
    .from("offers")
    .select(
      "id, product_id, retailer_id, retailer_product_id, product_variant_id, price, shipping_cost, total_price, in_stock, url, last_checked_at"
    )
    .eq("retailer_product_id", retailerProductId);

  const { data, error } = await query.limit(2);

  if (error) {
    throw error;
  }

  if ((data || []).length > 1) {
    throw new Error("ambiguous offer retailer_product identity");
  }

  return data?.[0] || null;
}

function buildOfferPlan(row, existingOffer, options = {}) {
  if (!existingOffer) {
    return {
      action: "create",
      priceChanged: false,
      shippingChanged: false,
      stockChanged: false,
      urlChanged: false,
      createsPriceHistory: true,
    };
  }

  const incomingPrice = positiveDecimal(row.price, "price");
  const existingPrice = positiveDecimal(existingOffer.price, "existing price");
  const existingShipping = decimalOrNull(existingOffer.shipping_cost, "existing shipping_cost");
  const incomingShipping = decimalOrNull(getInputShippingValue(row), "shipping_cost");
  const effectiveShipping =
    incomingShipping === null ? existingShipping : incomingShipping;
  const priceChanged = existingPrice !== incomingPrice;
  const shippingChanged = existingShipping !== effectiveShipping;
  const existingTotalPrice = decimalOrNull(existingOffer.total_price, "existing total_price");
  const derivedTotalPrice =
    effectiveShipping === null ? null : addDecimalStrings(incomingPrice, effectiveShipping);
  const historicalNullTotalNoop =
    Boolean(options.allowLegacyNullTotalNoop) &&
    existingTotalPrice === null &&
    derivedTotalPrice !== null &&
    existingPrice === incomingPrice &&
    existingShipping === effectiveShipping;
  const totalPriceChanged =
    !historicalNullTotalNoop && existingTotalPrice !== derivedTotalPrice;
  const stockChanged =
    Boolean(existingOffer.in_stock) !== parseRequiredBoolean(row.in_stock, "in_stock");
  const urlChanged = String(existingOffer.url || "") !== getOfferUrl(row);

  return {
    action:
      priceChanged || shippingChanged || totalPriceChanged || stockChanged || urlChanged
        ? "update"
        : "unchanged",
    priceChanged,
    shippingChanged,
    totalPriceChanged,
    stockChanged,
    urlChanged,
    createsPriceHistory: priceChanged || shippingChanged || totalPriceChanged,
  };
}

async function findRetailerBySlug(slug) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("retailers")
    .select("id, name, slug, website")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

function planRetailer(row) {
  const name = String(row.retailer_name || "").trim();

  if (!name) {
    return null;
  }

  return {
    name,
    slug: slugifyRetailerName(name),
    website: String(row.retailer_website || "").trim() || null,
  };
}

async function findProductById(productId) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("products")
    .select("id, name, brand, category, gtin, slug, is_active, merged_into_product_id, product_format, unit_count, unit_type, serving_count_verified, unit_pricing_verified")
    .eq("id", productId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

async function findProductForFeedRow(row) {
  const explicitProductId = optionalIdentifier(row.product_id);
  if (explicitProductId) {
    return findProductById(explicitProductId);
  }

  const supabase = getSupabase();
  const productLevelGtin = getProductLevelGtin(row, "feed");

  if (productLevelGtin) {
    const { data, error } = await supabase
      .from("products")
      .select("id, name, brand, category, gtin, slug, is_active, merged_into_product_id, product_format")
      .eq("gtin", productLevelGtin)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (data) {
      return data;
    }
  }

  const { data, error } = await supabase
    .from("products")
    .select("id, name, brand, category, gtin, slug, is_active, merged_into_product_id, product_format")
    .eq("slug", required(row.slug, "slug", 0))
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data;
}

function retailerUrlAddressesVariant(url, externalVariantId) {
  const identity = optionalIdentifier(externalVariantId);
  if (!identity) return false;
  try {
    const parsed = new URL(required(url, "url", 0));
    if ([...parsed.searchParams.values()].some((value) => value === identity)) {
      return true;
    }
    return parsed.pathname.split(/[^A-Za-z0-9]+/).includes(identity);
  } catch {
    return false;
  }
}

async function resolveRetailerMappingIdentity(retailerId, row) {
  const supabase = getSupabase();
  const externalVariantId = optionalIdentifier(row.external_variant_id);
  let query = supabase
    .from("retailer_products")
    .select(
      "id, retailer_id, product_id, product_variant_id, external_name, external_slug, external_gtin, external_url, external_product_id, external_variant_id, external_sku, external_options, match_method, match_confidence, updated_at"
    )
    .eq("retailer_id", retailerId);

  query = externalVariantId
    ? query.eq("external_variant_id", externalVariantId)
    : query.eq("external_url", required(getRetailerProductUrl(row), "url", 0));

  let { data, error } = await query.limit(2);

  if (error) {
    throw error;
  }

  if ((data || []).length > 1) {
    throw new Error(
      externalVariantId
        ? "ambiguous retailer product external_variant_id"
        : "ambiguous retailer product external_url"
    );
  }

  const exactMapping = data?.[0] || null;
  if (exactMapping) {
    return {
      mapping: exactMapping,
      urlPeers: [],
      sharedParentIdentityRequired: false,
    };
  }

  if (externalVariantId) {
    const urlResult = await supabase
      .from("retailer_products")
      .select(
        "id, retailer_id, product_id, product_variant_id, external_name, external_slug, external_gtin, external_url, external_product_id, external_variant_id, external_sku, external_options, match_method, match_confidence, updated_at"
      )
      .eq("retailer_id", retailerId)
      .eq("external_url", required(getRetailerProductUrl(row), "url", 0));

    if (urlResult.error) {
      throw urlResult.error;
    }

    const urlPeers = urlResult.data || [];
    const variantAddressedUrl = retailerUrlAddressesVariant(
      getRetailerProductUrl(row),
      externalVariantId
    );
    if (variantAddressedUrl) {
      if (urlPeers.length > 1) {
        throw new Error("ambiguous retailer product external_url");
      }
      const urlMapping = urlPeers[0] || null;
      if (
        urlMapping?.external_variant_id &&
        String(urlMapping.external_variant_id) !== externalVariantId
      ) {
        throw new Error(
          "variant-addressed retailer URL belongs to a different external_variant_id"
        );
      }
      return {
        mapping: urlMapping,
        urlPeers: [],
        sharedParentIdentityRequired: false,
      };
    }
    const externalProductId = optionalIdentifier(row.external_product_id);
    const reviewedPredatorsSharedParent = Boolean(
      row.__reviewed_predators_new_product_identity?.post_create_sibling ||
      row.__reviewed_predators_new_product_identity?.cm3_missing_variant
    );
    const sharedParentIdentityRequired = Boolean(
      externalProductId &&
      externalProductId !== externalVariantId &&
      (optionalIdentifier(row.product_id) || reviewedPredatorsSharedParent)
    );
    if (!sharedParentIdentityRequired) {
      if (urlPeers.length > 1) {
        throw new Error("ambiguous retailer product external_url");
      }
      const urlMapping = urlPeers[0] || null;
      if (
        urlMapping?.external_variant_id &&
        String(urlMapping.external_variant_id) !== externalVariantId
      ) {
        throw new Error(
          "retailer product URL belongs to a different external_variant_id"
        );
      }
      return {
        mapping: urlMapping,
        urlPeers: [],
        sharedParentIdentityRequired: false,
      };
    }
    return {
      mapping: null,
      urlPeers,
      sharedParentIdentityRequired,
    };
  }

  return {
    mapping: null,
    urlPeers: [],
    sharedParentIdentityRequired: false,
  };
}

async function findRetailerIdentityPeers(retailerId, field, value) {
  const identity = optionalIdentifier(value);
  if (!identity) return [];
  const { data, error } = await getSupabase()
    .from("retailer_products")
    .select(
      "id, retailer_id, product_id, product_variant_id, external_product_id, external_variant_id, external_sku, external_gtin, external_options, external_url"
    )
    .eq("retailer_id", retailerId)
    .eq(field, identity)
    .limit(3);
  if (error) throw error;
  return data || [];
}

function exactSourceOptions(row) {
  const options = parseExternalOptions(row.external_options);
  return options && Object.keys(options).length > 0 ? options : null;
}

function isExactEbayBatchRAnimalPakUnitCount(row) {
  return (
    optionalIdentifier(row.product_id) === "1104" &&
    optionalIdentifier(row.product_variant_id) === "2395" &&
    optionalIdentifier(row.external_product_id) === "235526727416" &&
    optionalIdentifier(row.external_variant_id) === "v1|235526727416|0" &&
    getRetailerProductUrl(row) === "https://www.ebay.co.uk/itm/235526727416" &&
    String(row.variant_name || "").trim() === "Unflavoured / 44 packs" &&
    String(row.pack_count || "").trim() === "1"
  );
}

function isExactEbayCrossProductParentVariant({
  row,
  retailer,
  externalProductId,
  externalVariantId,
  parentPeers,
}) {
  if (String(retailer?.slug || "").trim() !== "ebay-uk") return false;
  const reviewedConfigs = [
    {
      value: EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_K,
      contract: "ebay-reviewed-cross-product-parent-batch-k-v1",
      confirmation: "OWNER_APPROVED_EBAY_BATCH_K_EXACT_20",
      rows: 2,
    },
    {
      value: EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_L,
      contract: "ebay-reviewed-cross-product-parent-batch-l-v1",
      confirmation: "OWNER_APPROVED_EBAY_BATCH_L_EXACT_20",
      rows: 1,
    },
    {
      value: EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_O,
      contract: "ebay-reviewed-cross-product-parent-batch-o-v1",
      confirmation: "OWNER_APPROVED_EBAY_BATCH_O_EXACT_20",
      rows: 5,
    },
    {
      value: EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_P,
      contract: "ebay-reviewed-cross-product-parent-batch-p-v1",
      confirmation: "OWNER_APPROVED_EBAY_BATCH_P_EXACT_20",
      rows: 1,
    },
    {
      value: EBAY_REVIEWED_CROSS_PRODUCT_PARENT_BATCH_R,
      contract: "ebay-reviewed-cross-product-parent-batch-r-v1",
      confirmation: "OWNER_APPROVED_EBAY_BATCH_R_EXACT_39",
      rows: 2,
    },
  ];
  if (
    reviewedConfigs.some(({ value, contract, confirmation, rows }) =>
      value.schema_version !== 1 || value.contract !== contract ||
      value.owner_confirmation !== confirmation || value.rows.length !== rows
    ) ||
    !exactSourceOptions(row) ||
    !Array.isArray(parentPeers) ||
    parentPeers.length === 0
  ) return false;

  const reviewed = reviewedConfigs.flatMap(({ value }) => value.rows).find((entry) =>
    String(entry.product_id) === optionalIdentifier(row.product_id) &&
    String(entry.product_variant_id) === optionalIdentifier(row.product_variant_id) &&
    entry.external_product_id === externalProductId &&
    entry.external_variant_id === externalVariantId &&
    entry.external_url === getRetailerProductUrl(row) &&
    valuesEqual(entry.external_options, exactSourceOptions(row))
  );
  if (!reviewed) return false;

  const exactIdentity = (productId, variantId, url) => {
    const match = String(variantId || "").match(/^v1\|(\d+)\|(\d+)$/);
    if (!match || match[1] !== String(productId || "") || match[2] === "0") return false;
    try {
      const parsed = new URL(String(url || ""));
      return (
        new Set(["ebay.co.uk", "www.ebay.co.uk"]).has(parsed.hostname.toLowerCase()) &&
        parsed.pathname.replace(/\/+$/, "") === `/itm/${match[1]}` &&
        parsed.searchParams.get("var") === match[2]
      );
    } catch {
      return false;
    }
  };

  return (
    exactIdentity(externalProductId, externalVariantId, getRetailerProductUrl(row)) &&
    parentPeers.every((peer) =>
      exactIdentity(
        peer.external_product_id,
        peer.external_variant_id,
        peer.external_url
      )
    )
  );
}

function isExactPredatorsGearCrossProductParentVariant({
  row,
  retailer,
  product,
  productVariant,
  externalProductId,
  externalVariantId,
  parentPeers,
}) {
  const reviewed = PREDATORS_GEAR_REVIEWED_CROSS_PRODUCT_PARENT_CM3;
  if (
    String(retailer?.slug || "").trim() !== "predators-gear" ||
    reviewed.schema_version !== 1 ||
    reviewed.contract !== "predators-gear-reviewed-cross-product-parent-cm3-v1" ||
    reviewed.owner_confirmation !== "OWNER_APPROVED_PREDATORS_GEAR_BATCH_2_ROWS_4_5" ||
    reviewed.parent_external_product_id !== "8594181607503" ||
    reviewed.rows.length !== 2 ||
    !exactSourceOptions(row) ||
    !Array.isArray(parentPeers) ||
    parentPeers.length === 0
  ) return false;

  const reviewedCm3Identity = row.__reviewed_predators_new_product_identity;
  const reviewedCm3Row = PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANT_ROWS.get(
    externalVariantId
  );
  if (
    reviewedCm3Identity?.cm3_missing_variant === true &&
    reviewedCm3Identity.contract ===
      PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.kind &&
    reviewedCm3Row &&
    String(reviewedCm3Row.target_product_id) === String(product?.id) &&
    String(reviewedCm3Identity.target_product_id) === String(product?.id) &&
    productVariant?.planned_create === true &&
    String(productVariant.product_id) === String(product?.id) &&
    reviewedCm3Row.external_product_id === externalProductId &&
    reviewedCm3Row.external_variant_id === externalVariantId &&
    PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.parent_url ===
      getRetailerProductUrl(row) &&
    valuesEqual(reviewedCm3Row.external_options, exactSourceOptions(row))
  ) {
    const allowedPeers = [reviewed.required_anchor, ...reviewed.rows];
    const matchesAllowedPeer = (peer) => allowedPeers.some((entry) =>
      String(entry.product_id) === String(peer.product_id) &&
      String(entry.product_variant_id) === String(peer.product_variant_id) &&
      entry.external_product_id === String(peer.external_product_id) &&
      entry.external_variant_id === String(peer.external_variant_id) &&
      entry.external_url === peer.external_url &&
      valuesEqual(entry.external_options, peer.external_options)
    );
    return (
      parentPeers.length === allowedPeers.length &&
      parentPeers.every(matchesAllowedPeer)
    );
  }

  const incoming = reviewed.rows.find((entry) =>
    String(entry.product_id) === optionalIdentifier(row.product_id) &&
    String(entry.product_variant_id) === optionalIdentifier(row.product_variant_id) &&
    entry.external_product_id === externalProductId &&
    entry.external_variant_id === externalVariantId &&
    entry.external_url === getRetailerProductUrl(row) &&
    valuesEqual(entry.external_options, exactSourceOptions(row))
  );
  if (!incoming) return false;

  const allowedPeers = [reviewed.required_anchor, ...reviewed.rows];
  const matchesAllowedPeer = (peer) => allowedPeers.some((entry) =>
    String(entry.product_id) === String(peer.product_id) &&
    String(entry.product_variant_id) === String(peer.product_variant_id) &&
    entry.external_product_id === String(peer.external_product_id) &&
    entry.external_variant_id === String(peer.external_variant_id) &&
    entry.external_url === peer.external_url &&
    valuesEqual(entry.external_options, peer.external_options)
  );
  const hasRequiredAnchor = parentPeers.some((peer) =>
    String(reviewed.required_anchor.product_id) === String(peer.product_id) &&
    String(reviewed.required_anchor.product_variant_id) === String(peer.product_variant_id) &&
    reviewed.required_anchor.external_product_id === String(peer.external_product_id) &&
    reviewed.required_anchor.external_variant_id === String(peer.external_variant_id) &&
    reviewed.required_anchor.external_url === peer.external_url &&
    valuesEqual(reviewed.required_anchor.external_options, peer.external_options)
  );
  return hasRequiredAnchor && parentPeers.every(matchesAllowedPeer);
}

async function validateNewRetailerMappingIdentity({
  row,
  retailer,
  product,
  productVariant,
  urlPeers = [],
  contractVersion,
}) {
  const externalProductId = optionalIdentifier(row.external_product_id);
  const externalVariantId = optionalIdentifier(row.external_variant_id);
  if (!externalProductId || !externalVariantId) {
    throw new Error(
      "new retailer mapping requires exact external_product_id and external_variant_id"
    );
  }
  const exactPredatorsCm3PlannedVariant = Boolean(
    row.__reviewed_predators_new_product_identity?.cm3_missing_variant === true &&
    row.__reviewed_predators_new_product_identity?.contract ===
      PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.kind &&
    String(
      PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANT_ROWS.get(externalVariantId)
        ?.target_product_id
    ) === String(product?.id) &&
    String(row.__reviewed_predators_new_product_identity?.target_product_id) ===
      String(product?.id) &&
    productVariant?.planned_create === true &&
    String(productVariant.product_id) === String(product?.id)
  );
  const reviewedV3Sibling =
    PREDATORS_GEAR_REVIEWED_NEW_PRODUCT_V3_ROWS.get(externalVariantId);
  const exactPredatorsV3PlannedVariant = Boolean(
    row.__reviewed_predators_new_product_identity?.post_create_sibling === true &&
    row.__reviewed_predators_new_product_identity?.contract ===
      PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.kind &&
    reviewedV3Sibling &&
    PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3_REMAINING.included_review_rows.includes(
      reviewedV3Sibling.review_row
    ) &&
    String(reviewedV3Sibling.external_product_id) === externalProductId &&
    String(reviewedV3Sibling.external_variant_id) === externalVariantId &&
    productVariant?.planned_create === true &&
    String(productVariant.product_id) === String(product?.id)
  );
  const reviewedCatalogueIdentity = row.__reviewed_catalogue_identity;
  const exactReviewedCataloguePlannedVariant = Boolean(
    ["reviewed-catalogue-package-v1", "reviewed-catalogue-package-v2", REVIEWED_V3_KIND].includes(reviewedCatalogueIdentity?.contract) &&
    reviewedCatalogueIdentity.action === "create_variant_after_parent" &&
    reviewedCatalogueIdentity.external_product_id === externalProductId &&
    reviewedCatalogueIdentity.external_variant_id === externalVariantId &&
    productVariant?.planned_create === true &&
    String(productVariant.product_id) === String(product?.id)
  );
  if (
    (
      urlPeers.length > 0 ||
      (
        optionalIdentifier(row.external_product_id) !==
        optionalIdentifier(row.external_variant_id) &&
        !retailerUrlAddressesVariant(
          getRetailerProductUrl(row),
          row.external_variant_id
        )
      )
    ) &&
    (
      optionalIdentifier(row.product_id) !== String(product.id) ||
      (
        !productVariant.planned_create &&
        optionalIdentifier(row.product_variant_id) !== String(productVariant.id)
      )
    ) &&
    !exactPredatorsCm3PlannedVariant &&
    !exactPredatorsV3PlannedVariant &&
    !exactReviewedCataloguePlannedVariant
  ) {
    throw new Error(
      "shared parent URL requires explicit exact canonical product and variant IDs"
    );
  }
  if (
    product.is_active === false ||
    product.merged_into_product_id != null ||
    productVariant.is_active === false ||
    String(productVariant.product_id) !== String(product.id)
  ) {
    throw new Error(
      "new retailer mapping requires an active unmerged canonical product and active variant"
    );
  }

  const incomingPeer = normalizeSharedParentPeer({
    retailer_id: retailer.id,
    external_product_id: externalProductId,
    external_variant_id: externalVariantId,
    product_id: product.id,
    product_variant_id: productVariant.planned_create ? null : productVariant.id,
    canonical_variant: productVariant.planned_create ? productVariant : null,
    external_sku: row.external_sku,
    external_gtin: getExternalGtin(row),
    external_options: exactSourceOptions(row),
    external_url: getRetailerProductUrl(row),
    legacy: false,
  });
  const [skuPeers, gtinPeers, canonicalPeers, parentPeers] = await Promise.all([
    findRetailerIdentityPeers(retailer.id, "external_sku", row.external_sku),
    findRetailerIdentityPeers(retailer.id, "external_gtin", getExternalGtin(row)),
    findRetailerIdentityPeers(
      retailer.id,
      "product_variant_id",
      productVariant.id
    ),
    findRetailerIdentityPeers(
      retailer.id,
      "external_product_id",
      externalProductId
    ),
  ]);
  const review = String(contractVersion) === "4"
    ? readManualOwnerResolution(row, sourceRowFingerprint(row), { product, variant: productVariant }) : null;
  const reviewedMembership = Boolean(review?.parent_membership && validateReviewedParentMembership({
    review, incoming: incomingPeer, parentPeers, urlPeers,
  }));
  const canonicalUrlPeers = exactPredatorsCm3PlannedVariant || exactPredatorsV3PlannedVariant || exactReviewedCataloguePlannedVariant || reviewedMembership
    ? urlPeers.filter((peer) => String(peer.product_id) === String(product.id)) : urlPeers;
  validateSharedParentPeerCohort([...canonicalUrlPeers.map(peerFromMapping), incomingPeer]);
  if (skuPeers.length > 0) {
    throw new Error("new retailer mapping external SKU collision");
  }
  if (gtinPeers.length > 0) {
    throw new Error("new retailer mapping external GTIN collision");
  }
  if (canonicalPeers.length > 0) {
    throw new Error(
      "new retailer mapping canonical variant collision or external variant ID drift"
    );
  }
  const crossProductParent = parentPeers.some(
    (peer) => String(peer.product_id) !== String(product.id)
  );
  if (
    crossProductParent &&
    !reviewedMembership &&
    (String(contractVersion) === "4" || ![
      isExactEbayCrossProductParentVariant,
      isExactPredatorsGearCrossProductParentVariant,
    ].some((allows) => allows({
      row,
      retailer,
      product,
      productVariant,
      externalProductId,
      externalVariantId,
      parentPeers,
    })))
  ) {
    throw new Error("external parent ID canonical product drift");
  }
  const incomingOptions = exactSourceOptions(row);
  if (
    incomingOptions &&
    parentPeers.some((peer) =>
      peer.external_variant_id &&
      String(peer.external_variant_id) !== externalVariantId &&
      valuesEqual(peer.external_options, incomingOptions)
    )
  ) {
    throw new Error("new retailer mapping exact option tuple collision");
  }
}

function validateExistingRetailerMappingIdentity(row, mapping) {
  const externalProductId = optionalIdentifier(row.external_product_id);
  const externalVariantId = optionalIdentifier(row.external_variant_id);
  if (
    mapping.external_product_id &&
    externalProductId &&
    String(mapping.external_product_id) !== externalProductId
  ) {
    throw new Error("retailer mapping external product ID drift");
  }
  if (
    mapping.external_variant_id &&
    externalVariantId &&
    String(mapping.external_variant_id) !== externalVariantId
  ) {
    throw new Error("retailer mapping external variant ID drift");
  }
}

async function findRetailerMappingById(mappingId) {
  const { data, error } = await getSupabase()
    .from("retailer_products")
    .select(
      "id, retailer_id, product_id, product_variant_id, external_name, external_slug, external_gtin, external_url, external_product_id, external_variant_id, external_sku, external_options, match_method, match_confidence, updated_at"
    )
    .eq("id", mappingId)
    .limit(2);
  if (error) throw error;
  if ((data || []).length !== 1) {
    throw new Error("legacy mapping upgrade retailer_product_id is missing or ambiguous");
  }
  return data[0];
}

async function findRetailerProductPeers(retailerId, productId) {
  const { data, error } = await getSupabase()
    .from("retailer_products")
    .select(
      "id, retailer_id, product_id, product_variant_id, external_variant_id, external_url"
    )
    .eq("retailer_id", retailerId)
    .eq("product_id", productId)
    .limit(3);
  if (error) throw error;
  return data || [];
}

async function findExternalVariantPeers(retailerId, externalVariantId) {
  const { data, error } = await getSupabase()
    .from("retailer_products")
    .select("id, retailer_id, product_id, product_variant_id, external_variant_id")
    .eq("retailer_id", retailerId)
    .eq("external_variant_id", externalVariantId)
    .limit(3);
  if (error) throw error;
  return data || [];
}

async function findOffersForRetailerProduct(retailerId, productId) {
  const { data, error } = await getSupabase()
    .from("offers")
    .select(
      "id, product_id, retailer_id, product_variant_id, retailer_product_id, price, shipping_cost, total_price, in_stock, url, last_checked_at"
    )
    .eq("retailer_id", retailerId)
    .eq("product_id", productId)
    .limit(3);
  if (error) throw error;
  return data || [];
}

async function fetchProductVariantById(productVariantId) {
  const { data, error } = await getSupabase()
    .from("product_variants")
    .select(
      "id, product_id, variant_key, display_name, flavour_code, flavour_label, size_value, size_unit, pack_count, product_format, gtin, is_active, is_default"
    )
    .eq("id", productVariantId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

function exactLegacyExternalOptions(row, controls = null) {
  const options = parseExternalOptions(row.external_options);
  if (controls?.identityOnly) {
    const keys = Object.keys(options || {}).sort();
    if (keys.length !== 2 || keys[0] !== "Size" || keys[1] !== "Subscription") {
      throw new Error("identity-only legacy mapping upgrade requires exact Size and Subscription options");
    }
    if (!String(options.Size || "").trim() || options.Subscription !== "[Multibuy 1]") {
      throw new Error("identity-only legacy mapping upgrade requires exact reviewed option values");
    }
    if (!optionalIdentifier(row.external_sku)) {
      throw new Error("identity-only legacy mapping upgrade requires external_sku");
    }
    return { options, evidence: null, standalone: false, optioned: false, identityOnly: true };
  }
  const evidence = collectCanonicalVariantEvidence(row);
  if (controls?.standalone) {
    if (options !== null) {
      throw new Error("standalone legacy mapping upgrade requires null external_options");
    }
    if (evidence.flavour || evidence.size || evidence.discriminatingSupplied) {
      throw new Error("standalone legacy mapping upgrade forbids flavour or size evidence");
    }
    if (
      optionalIdentifier(row.external_product_id) !==
      optionalIdentifier(row.external_variant_id)
    ) {
      throw new Error("standalone legacy mapping upgrade requires matching EKM product and variant IDs");
    }
    return { options: null, evidence, standalone: true };
  }
  if (!options) {
    throw new Error("legacy mapping upgrade requires external_options");
  }
  const optionKeys = Object.keys(options).sort();
  if (controls?.optioned && controls.optionTupleMode === "flavour_only_parent_size") {
    if (optionKeys.length !== 1 || optionKeys[0] !== "Flavour") {
      throw new Error("optioned legacy mapping upgrade flavour-only mode requires exactly Flavour external option");
    }
    if (!evidence.size || !evidence.flavour) {
      throw new Error("optioned legacy mapping upgrade requires parent size and flavour evidence");
    }
    const parentSize = parseSize(`${controls.parentSizeValue}${controls.parentSizeUnit}`);
    if (!parentSize || sizeKey(parentSize) !== sizeKey(evidence.size)) {
      throw new Error("optioned legacy mapping upgrade parent size evidence mismatch");
    }
    if (!controls.parentSizeSource || !controls.parentSizeAllVariantsSame) {
      throw new Error("optioned legacy mapping upgrade requires constant parent size proof");
    }
    if (
      optionalIdentifier(row.external_product_id) === optionalIdentifier(row.external_variant_id)
    ) {
      throw new Error("optioned legacy mapping upgrade requires distinct EKM product and variant IDs");
    }
    return { options, evidence, standalone: false, optioned: true, optionTupleMode: controls.optionTupleMode };
  }
  if (
    optionKeys.length !== 2 ||
    optionKeys[0] !== "Flavour" ||
    optionKeys[1] !== "Size"
  ) {
    throw new Error("legacy mapping upgrade external_options must contain exactly Size and Flavour");
  }
  if (!evidence.size || !evidence.flavour) {
    throw new Error("legacy mapping upgrade requires matching size and flavour evidence");
  }
  if (controls?.optioned && (
    optionalIdentifier(row.external_product_id) === optionalIdentifier(row.external_variant_id)
  )) {
    throw new Error("optioned legacy mapping upgrade requires distinct EKM product and variant IDs");
  }
  return { options, evidence, standalone: false, optioned: Boolean(controls?.optioned) };
}

function legacyIdentityAfter(row, controls = null) {
  const { options } = exactLegacyExternalOptions(row, controls);
  return {
    external_product_id: optionalIdentifier(row.external_product_id),
    external_variant_id: optionalIdentifier(row.external_variant_id),
    external_sku: optionalIdentifier(row.external_sku),
    external_options: options,
    external_gtin: getExternalGtin(row),
  };
}

function isCompletedLegacyIdentity(mapping, after) {
  return ["external_product_id", "external_variant_id", "external_sku", "external_gtin"]
    .every((field) => valuesEqual(mapping[field], after[field])) &&
    valuesEqual(mapping.external_options, after.external_options);
}

function normalizedEvidenceValues(values, parser, key = (value) => value) {
  const parsed = values
    .filter((value) => value !== undefined && value !== null && String(value).trim())
    .map(parser)
    .filter((value) => value !== null && value !== undefined);
  const unique = new Map(parsed.map((value) => [key(value), value]));
  return [...unique.values()];
}

function externalOptionValues(options, names) {
  if (!options) {
    return [];
  }

  const wanted = new Set(names.map((name) => name.toLowerCase()));
  return Object.entries(options)
    .filter(([name]) => wanted.has(String(name).trim().toLowerCase()))
    .map(([, value]) => value);
}

function normalizeReviewedUnitType(value) {
  const normalized = String(value || "").trim().toLowerCase().replace(/[^a-z]/g, "");
  const aliases = new Map([
    ["tab", "tablets"], ["tabs", "tablets"], ["tablet", "tablets"], ["tablets", "tablets"],
    ["cap", "capsules"], ["caps", "capsules"], ["capsule", "capsules"], ["capsules", "capsules"],
    ["gummy", "gummies"], ["gummies", "gummies"], ["chew", "chews"], ["chews", "chews"],
    ["serving", "servings"], ["servings", "servings"], ["sachet", "sachets"], ["sachets", "sachets"],
  ]);
  return aliases.get(normalized) || null;
}

function reviewedCountIdentity(value, expectedCount, expectedType, canonicalDisplay = false) {
  if (canonicalDisplay) {
    const actual = parseCount(value, { canonicalDisplay: true });
    const expected = parseCount(`${expectedCount} ${expectedType}`);
    return Boolean(actual && expected && actual.count_unit !== "servings" &&
      actual.count_value === expected.count_value && actual.count_unit === expected.count_unit);
  }
  const match = String(value || "").trim().match(/^(\d+)\s*([a-z]+)$/i);
  return Boolean(
    match &&
    Number(match[1]) === Number(expectedCount) &&
    normalizeReviewedUnitType(match[2]) === normalizeReviewedUnitType(expectedType)
  );
}

function collectCanonicalVariantEvidence(row, contractOptions = {}) {
  const options = parseExternalOptions(row.external_options);
  const manualReview = String(contractOptions.contractVersion) === "4"
    ? readManualOwnerResolution(row, sourceRowFingerprint(row)) : null;
  if (row.owner_resolutions && !manualReview) throw new Error("Manual owner resolutions require import contract v4");
  const flavourAlias = manualReview?.flavour_aliases?.[String(row.external_variant_id)];
  const resolvedFlavour = value => {
    const normalized = normalizeFlavour(value);
    return flavourAlias && normalized === normalizeFlavour(flavourAlias.source)
      ? normalizeFlavour(flavourAlias.canonical) : normalized;
  };
  const reviewedTenReps = row.__reviewed_catalogue_identity ||
    row.__reviewed_10reps_new_product_identity;
  if (
    ["reviewed-catalogue-package-v1", REVIEWED_V3_KIND].includes(reviewedTenReps?.contract) &&
    reviewedTenReps.action === "create_product_with_default_variant"
  ) {
    return {
      flavour: null,
      size: null,
      packCount: 1,
      productFormat: parseProductFormat(reviewedTenReps.product_format),
      discriminatingSupplied: false,
      supplied: true,
    };
  }
  if (
    ["map_existing_variant", "create_reviewed_product_variant", "create_variant_after_parent"].includes(
      reviewedTenReps?.action
    )
  ) {
    return {
      flavour: normalizeFlavour(reviewedTenReps.flavour),
      size: reviewedTenReps.size_value && reviewedTenReps.size_unit
        ? parseSize(`${reviewedTenReps.size_value} ${reviewedTenReps.size_unit}`)
        : null,
      unitCount: reviewedTenReps.unit_count == null
        ? null
        : Number(reviewedTenReps.unit_count),
      unitType: reviewedTenReps.unit_type || null,
      packCount: parsePackCount(
        row.pack_count ? `pack of ${row.pack_count}` : ""
      ),
      productFormat: parseProductFormat(reviewedTenReps.product_format),
      discriminatingSupplied: true,
      supplied: true,
    };
  }
  const reviewedPredators = row.__reviewed_predators_new_product_identity;
  if (
    reviewedPredators?.action === "create_reviewed_product_variant"
  ) {
    const reviewedSize = parseSize(
      `${reviewedPredators.size_value} ${reviewedPredators.size_unit}`
    );
    const reviewedFlavour = normalizeFlavour(reviewedPredators.flavour);
    return {
      flavour: reviewedFlavour,
      size: reviewedSize,
      packCount: parsePackCount(
        row.pack_count ? `pack of ${row.pack_count}` : ""
      ),
      productFormat: parseProductFormat(reviewedPredators.product_format),
      discriminatingSupplied: true,
      supplied: true,
    };
  }
  const reviewedSixPack = row.__reviewed_six_pack_family_identity;
  if (reviewedSixPack) {
    const reviewedSize =
      reviewedSixPack.size_value && reviewedSixPack.size_unit
        ? parseSize(
            `${reviewedSixPack.size_value} ${reviewedSixPack.size_unit}`
          )
        : null;
    const reviewedFlavour = normalizeFlavour(reviewedSixPack.flavour || "");
    return {
      flavour: reviewedFlavour || null,
      size: reviewedSize,
      packCount: parsePackCount(
        row.pack_count ? `pack of ${row.pack_count}` : ""
      ),
      productFormat: parseProductFormat(reviewedSixPack.product_format),
      discriminatingSupplied: Boolean(reviewedFlavour || reviewedSize),
      supplied: true,
    };
  }
  let physicalCount = null;
  if (String(contractOptions.contractVersion) === "4" &&
      (row.unit_count != null && String(row.unit_count).trim() || row.unit_type != null && String(row.unit_type).trim())) {
    physicalCount = parseCount(`${String(row.unit_count ?? "").trim()} ${String(row.unit_type ?? "").trim()}`);
    if (!physicalCount || physicalCount.count_unit === "servings" ||
        !/^[1-9][0-9]*$/.test(physicalCount.count_value) ||
        !Number.isSafeInteger(Number(physicalCount.count_value))) {
      throw new Error("invalid physical unit count evidence");
    }
  }
  const nativeSizeOptions = externalOptionValues(options, ["size"]);
  const physicalSizeOptions = physicalCount ? nativeSizeOptions.filter(value => {
    const sourceCount = parseCount(value, { canonicalDisplay: true });
    return sourceCount && sourceCount.count_unit !== "servings";
  }) : [];
  const structuralSizeOptions = nativeSizeOptions.filter(value => !physicalSizeOptions.includes(value));
  const csvSize = row.size && row.size_unit && !parseExplicitSize(row.size)
    ? `${row.size} ${row.size_unit}`
    : row.size;
  const explicitSizeValues = [
    csvSize,
    ...structuralSizeOptions,
  ].filter((value) => String(value ?? "").trim());
  for (const value of explicitSizeValues) {
    if (!parseExplicitSize(value)) {
      throw new Error(`invalid size evidence: ${value}`);
    }
  }
  const variantText = [row.variant_name, row.variant].filter(Boolean);
  const optionFlavours = normalizedEvidenceValues(
    externalOptionValues(options, ["flavour", "flavor"]),
    resolvedFlavour
  );
  const csvFlavours = normalizedEvidenceValues(
    [row.flavour, row.flavor],
    resolvedFlavour
  );
  const fallbackFlavours = normalizedEvidenceValues(variantText, parseFlavour);
  const explicitFlavourConflict =
    optionFlavours.length > 1 ||
    csvFlavours.length > 1 ||
    (optionFlavours.length === 1 &&
      csvFlavours.length === 1 &&
      optionFlavours[0] !== csvFlavours[0]);
  const flavours = optionFlavours.length > 0
    ? optionFlavours
    : csvFlavours.length > 0
      ? csvFlavours
      : fallbackFlavours;
  const sizes = normalizedEvidenceValues(
    [
      csvSize,
      ...variantText,
      ...structuralSizeOptions,
    ],
    parseSize,
    sizeKey
  );
  const packCounts = normalizedEvidenceValues(
    isExactEbayBatchRAnimalPakUnitCount(row)
      ? [row.pack_count ? `pack of ${row.pack_count}` : null]
      : [
          row.pack_count ? `pack of ${row.pack_count}` : null,
          ...variantText,
          ...externalOptionValues(options, ["pack", "pack_count", "count"]),
        ],
    parsePackCount
  );
  const reviewedFormat = row.__reviewed_whey_okay_format_identity;
  const formats = normalizedEvidenceValues(
    reviewedFormat
      ? [row.product_format]
      : [
          row.product_format,
          ...variantText,
          ...externalOptionValues(options, ["format", "product_format"]),
        ],
    parseProductFormat
  );
  if (
    reviewedFormat &&
    formats[0] !== reviewedFormat.product_format
  ) {
    throw new Error("reviewed format evidence mismatch");
  }
  const conflicts = [];
  if (physicalCount) {
    if (variantText.some(value => /\b(?:[0-9]+\s*[x×]|packs?\b)/i.test(String(value)))) {
      throw new Error("ambiguous physical unit count: compound pack evidence");
    }
    const sourceCounts = [
      ...[...variantText, ...physicalSizeOptions].map(value => parseCount(value, { canonicalDisplay: true })),
      ...externalOptionValues(options, ["unit_count", "physical_unit_count"])
        .map(value => parseCount(`${value} ${row.unit_type}`)),
    ].filter(count => count && count.count_unit !== "servings");
    if (sourceCounts.some(count => count.count_value !== physicalCount.count_value || count.count_unit !== physicalCount.count_unit)) {
      conflicts.push("physical unit count");
    }
  }

  if (explicitFlavourConflict || flavours.length > 1) conflicts.push("flavour");
  if (sizes.length > 1) conflicts.push("size");
  if (packCounts.length > 1) conflicts.push("pack count");
  if (formats.length > 1) conflicts.push("product format");

  if (conflicts.length > 0) {
    throw new Error(`conflicting variant evidence: ${conflicts.join(", ")}`);
  }

  return {
    flavour: flavours[0] || null,
    size: sizes[0] || null,
    packCount: packCounts[0] ?? null,
    productFormat: formats[0] || null,
    ...(physicalCount ? { unitCount: physicalCount.count_value, unitType: physicalCount.count_unit } : {}),
    discriminatingSupplied:
      Boolean(physicalCount) || flavours.length > 0 ||
      sizes.length > 0 ||
      externalOptionValues(options, ["flavour", "flavor", "size"]).length > 0,
    supplied:
      flavours.length + sizes.length + packCounts.length + formats.length > 0,
  };
}

async function resolveCanonicalProductVariant(
  row,
  productId,
  mapping = null,
  options = {}
) {
  const supabase = getSupabase();
  const evidence = collectCanonicalVariantEvidence(row, options);
  const { data, error } = await supabase
    .from("product_variants")
    .select(
      "id, product_id, variant_key, display_name, flavour_code, flavour_label, size_value, size_unit, pack_count, product_format, is_active, is_default"
    )
    .eq("product_id", productId)
    .eq("is_active", true);

  if (error) {
    throw error;
  }

  const activeVariants = data || [];
  const product = options.product;
  const exactV4Target = String(options.contractVersion) === "4" && optionalIdentifier(row.product_variant_id);
  const hasVerifiedProductCount = exactV4Target && product?.unit_pricing_verified === true &&
    evidence.unitCount != null && String(product.unit_count) === evidence.unitCount &&
    parseCount(product.unit_count + " " + product.unit_type)?.count_unit === evidence.unitType;
  // The protected V4 validator checks sibling packs and attached bindings again at apply.
  const matchesProductCount = variant => hasVerifiedProductCount && String(variant.id) === exactV4Target &&
    !variant.is_default && variant.size_unit === "servings" && Number(variant.pack_count) === 1 &&
    Number(variant.size_value) > 0 && Number(variant.size_value) === Number(product.serving_count_verified);

  if (activeVariants.length === 0) {
    throw new Error("missing canonical product_variant");
  }

  const defaultVariants = activeVariants.filter((variant) => variant.is_default);
  const nonDefaultVariants = activeVariants.filter((variant) => !variant.is_default);

  if (mapping?.product_variant_id) {
    const mappedVariant = activeVariants.find(
      (variant) => variant.id === mapping.product_variant_id
    );
    if (!mappedVariant) {
      throw new Error("conflicting variant evidence: retailer product mapping");
    }
    if (String(options.contractVersion) === "4" && optionalIdentifier(row.product_variant_id) &&
        String(mappedVariant.id) !== optionalIdentifier(row.product_variant_id)) {
      throw new Error("conflicting variant evidence: requested mapping target");
    }
    if (options.legacyMappingUpgrade) {
      if (options.legacyMappingUpgrade.optioned) {
        if (!mappedVariant.is_default) {
          throw new Error("optioned legacy mapping upgrade requires current default variant");
        }
        exactLegacyExternalOptions(row, options.legacyMappingUpgrade);
        let targetCandidates = nonDefaultVariants.filter((variant) => {
          const variantFlavour =
            normalizeFlavour(variant.flavour_code) || normalizeFlavour(variant.flavour_label);
          const variantSize = parseSize(
            variant.size_value && variant.size_unit
              ? `${variant.size_value}${variant.size_unit}`
              : ""
          );
          const variantFormat = parseProductFormat(variant.product_format);
          const evidenceMatches =
            evidence.flavour &&
            evidence.flavour === variantFlavour &&
            evidence.size &&
            sizeKey(evidence.size) === sizeKey(variantSize) &&
            (evidence.packCount === null ||
              Number(evidence.packCount) === Number(variant.pack_count)) &&
            (!evidence.productFormat || !variantFormat || evidence.productFormat === variantFormat);
          const distinguishingFeaturesConfirmed =
            variantFlavour &&
            evidence.flavour === variantFlavour &&
            variantSize &&
            sizeKey(evidence.size) === sizeKey(variantSize) &&
            (variant.pack_count === null ||
              Number(variant.pack_count) === 1 ||
              Number(evidence.packCount) === Number(variant.pack_count));
          return evidenceMatches && distinguishingFeaturesConfirmed;
        });
        if (rowHasColumn(row, "product_variant_id")) {
          const requestedVariantId = optionalIdentifier(row.product_variant_id);
          targetCandidates = targetCandidates.filter(
            (variant) => String(variant.id) === requestedVariantId
          );
        }
        if (targetCandidates.length === 0) {
          throw new Error("missing canonical product_variant");
        }
        if (targetCandidates.length > 1) {
          throw new Error("ambiguous canonical product_variant");
        }
        return targetCandidates[0];
      }
      if (nonDefaultVariants.length > 0) {
        throw new Error(
          "legacy mapping upgrade cannot use a default variant when non-default variants exist"
        );
      }
      const mappedFlavour =
        normalizeFlavour(mappedVariant.flavour_code) ||
        normalizeFlavour(mappedVariant.flavour_label);
      const mappedSize = parseSize(
        mappedVariant.size_value && mappedVariant.size_unit
          ? `${mappedVariant.size_value}${mappedVariant.size_unit}`
          : ""
      );
      const mappedFormat = parseProductFormat(mappedVariant.product_format);
      if (
        (mappedFlavour && evidence.flavour !== mappedFlavour) ||
        (mappedSize && sizeKey(evidence.size) !== sizeKey(mappedSize)) ||
        (mappedVariant.pack_count !== null &&
          Number(mappedVariant.pack_count) !== 1 &&
          Number(evidence.packCount) !== Number(mappedVariant.pack_count)) ||
        (mappedFormat && evidence.productFormat !== mappedFormat)
      ) {
        throw new Error("legacy mapping upgrade evidence points to a different variant");
      }
      exactLegacyExternalOptions(row, options.legacyMappingUpgrade);
      return mappedVariant;
    }
    if (mappedVariant.is_default) {
      if (nonDefaultVariants.length > 0 || evidence.discriminatingSupplied) {
        throw new Error("conflicting variant evidence: retailer product mapping");
      }
      return mappedVariant;
    }

    const mappedFlavourCode = normalizeFlavour(mappedVariant.flavour_code);
    const mappedFlavourLabel = normalizeFlavour(mappedVariant.flavour_label);
    const explicitMappedVariant =
      rowHasColumn(row, "product_variant_id") &&
      String(mappedVariant.id) === optionalIdentifier(row.product_variant_id);
    const mappedFlavourMatches =
      !evidence.flavour ||
      evidence.flavour === mappedFlavourCode ||
      (explicitMappedVariant && evidence.flavour === mappedFlavourLabel);
    const mappedSize = parseSize(
      mappedVariant.size_value && mappedVariant.size_unit
        ? `${mappedVariant.size_value}${mappedVariant.size_unit}`
        : ""
    );
    const mappedFormat = parseProductFormat(mappedVariant.product_format);
    const mappingConflicts =
      !mappedFlavourMatches ||
      (evidence.unitCount != null && !matchesProductCount(mappedVariant) &&
        !reviewedCountIdentity(mappedVariant.display_name, evidence.unitCount, evidence.unitType, String(options.contractVersion) === "4") &&
        !reviewedCountIdentity(mappedVariant.variant_key, evidence.unitCount, evidence.unitType, String(options.contractVersion) === "4")) ||
      (evidence.size && sizeKey(evidence.size) !== sizeKey(mappedSize)) ||
      (Number(evidence.packCount) > 1 &&
        Number(evidence.packCount) !== Number(mappedVariant.pack_count)) ||
      (evidence.productFormat &&
        mappedFormat &&
        evidence.productFormat !== mappedFormat);

    if (mappingConflicts) {
      throw new Error("conflicting variant evidence: retailer product mapping");
    }

    // An approved retailer-product mapping is identity evidence in its own right.
    // Missing feed fields must not broaden the lookup beyond that exact mapping.
    return mappedVariant;
  }

  if (!evidence.discriminatingSupplied) {
    if (nonDefaultVariants.length > 0) {
      throw new Error("missing canonical product_variant");
    }
    if (defaultVariants.length !== 1) {
      throw new Error(
        defaultVariants.length === 0
          ? "missing canonical product_variant"
          : "ambiguous canonical product_variant"
      );
    }
    return defaultVariants[0];
  }

  let candidates = nonDefaultVariants.filter((variant) => {
      const variantFlavourCode = normalizeFlavour(variant.flavour_code);
      const variantFlavourLabel = normalizeFlavour(variant.flavour_label);
      const explicitRequestedVariant =
        rowHasColumn(row, "product_variant_id") &&
        String(variant.id) === optionalIdentifier(row.product_variant_id);
      const flavourMatches =
        !evidence.flavour ||
        evidence.flavour === variantFlavourCode ||
        (explicitRequestedVariant && evidence.flavour === variantFlavourLabel);
      const variantSize = parseSize(
        variant.size_value && variant.size_unit
          ? `${variant.size_value}${variant.size_unit}`
          : ""
      );
      const variantFormat = parseProductFormat(variant.product_format);
      const reviewedExistingVariant =
        row.__reviewed_whey_okay_existing_variant_identity;
      const reviewedMissingVariantFormat =
        reviewedExistingVariant &&
        String(variant.id) ===
          String(reviewedExistingVariant.canonical_product_variant_id) &&
        !variantFormat &&
        evidence.productFormat === "powder";

      const evidenceMatches =
        flavourMatches &&
        (!evidence.size || sizeKey(evidence.size) === sizeKey(variantSize)) &&
        (evidence.unitCount == null || matchesProductCount(variant) ||
          reviewedCountIdentity(variant.display_name, evidence.unitCount, evidence.unitType, String(options.contractVersion) === "4") ||
          reviewedCountIdentity(variant.variant_key, evidence.unitCount, evidence.unitType, String(options.contractVersion) === "4")) &&
        (evidence.packCount === null ||
          Number(evidence.packCount) === Number(variant.pack_count)) &&
        (!evidence.productFormat ||
          evidence.productFormat === variantFormat ||
          reviewedMissingVariantFormat);
      const distinguishingFeaturesConfirmed =
        ((!variantFlavourCode && !variantFlavourLabel) || flavourMatches) &&
        (!variantSize || sizeKey(evidence.size) === sizeKey(variantSize)) &&
        (variant.pack_count === null ||
          Number(variant.pack_count) === 1 ||
          Number(evidence.packCount) === Number(variant.pack_count));

      return evidenceMatches && distinguishingFeaturesConfirmed;
    });

  if (mapping?.product_variant_id && !options.legacyMappingUpgrade?.optioned) {
    candidates = candidates.filter(
      (variant) => variant.id === mapping.product_variant_id
    );
  }

  if (String(options.contractVersion) === "4" && optionalIdentifier(row.product_variant_id)) {
    candidates = candidates.filter(variant => String(variant.id) === optionalIdentifier(row.product_variant_id));
  }

  if (candidates.length === 0) {
    if (options.allowMissingVariantCreate && !mapping) {
      return planMissingProductVariant(
        row,
        options.product || { id: productId, is_active: true, merged_into_product_id: null },
        activeVariants,
        options.rowNumber || 0,
        evidence
      );
    }
    throw new Error("missing canonical product_variant");
  }
  if (candidates.length > 1) {
    throw new Error("ambiguous canonical product_variant");
  }
  return candidates[0];
}

async function validateLegacyMappingUpgrade({
  row,
  controls,
  retailer,
  product,
  mapping,
  productVariant,
}) {
  if (String(mapping.id) !== controls.mappingId) {
    throw new Error("legacy mapping upgrade resolved a different retailer_product_id");
  }
  if (String(mapping.updated_at) !== controls.expectedUpdatedAt) {
    throw new Error("legacy mapping upgrade expected updated_at is stale");
  }
  if (
    (controls.standalone || controls.optioned || controls.identityOnly) &&
    !new Set(["whey-okay", "fit-house", "gym-high", "simply-supplements"]).has(
      String(retailer.slug || "").trim()
    )
  ) {
    throw new Error("legacy mapping upgrade extension is limited to reviewed retailers");
  }
  if (controls.identityOnly && String(retailer.slug || "").trim() !== "simply-supplements") {
    throw new Error("identity-only legacy mapping upgrade is limited to Simply Supplements");
  }
  if (mapping.retailer_id !== retailer.id || mapping.product_id !== product.id) {
    throw new Error("legacy mapping upgrade mapping ownership mismatch");
  }
  if (controls.optioned) {
    if (mapping.product_variant_id === productVariant.id) {
      throw new Error("optioned legacy mapping upgrade requires current default to target non-default change");
    }
    const currentVariant = await fetchProductVariantById(mapping.product_variant_id);
    if (
      !currentVariant ||
      currentVariant.product_id !== product.id ||
      !currentVariant.is_active ||
      !currentVariant.is_default
    ) {
      throw new Error("optioned legacy mapping upgrade requires current mapping on active default variant");
    }
    if (
      productVariant.product_id !== product.id ||
      productVariant.is_default ||
      !productVariant.is_active
    ) {
      throw new Error("optioned legacy mapping upgrade requires active non-default target variant");
    }
  } else if (mapping.product_variant_id !== productVariant.id) {
    throw new Error("legacy mapping upgrade product_variant_id mismatch");
  }
  if (
    rowHasColumn(row, "product_variant_id") &&
    optionalIdentifier(row.product_variant_id) !== String(productVariant.id)
  ) {
    throw new Error("legacy mapping upgrade cannot change product_variant_id");
  }
  if (!product.is_active || product.merged_into_product_id !== null) {
    throw new Error("legacy mapping upgrade requires an active unmerged canonical product");
  }
  if (!productVariant.is_active) {
    throw new Error("legacy mapping upgrade requires an active product_variant");
  }
  const incomingUrl = required(getRetailerProductUrl(row), "external_url", 0);
  if (incomingUrl !== mapping.external_url) {
    throw new Error("legacy mapping upgrade requires exact external_url match");
  }
  if (
    String(row.product_name || "").trim() !== String(product.name || "").trim() ||
    String(row.product_name || "").trim() !== String(mapping.external_name || "").trim() ||
    String(row.brand || "").trim().toLowerCase() !==
      String(product.brand || "").trim().toLowerCase() ||
    String(row.slug || "").trim() !== String(product.slug || "").trim()
  ) {
    throw new Error("legacy mapping upgrade incoming product identity mismatch");
  }

  const after = legacyIdentityAfter(row, controls);
  const reviewedFitHouseNoSkuIdentity =
    controls.optioned &&
    String(retailer.slug || "").trim() === "fit-house" &&
    !after.external_sku &&
    !mapping.external_sku &&
    SHOPIFY_NUMERIC_ID_PATTERN.test(String(after.external_product_id || "")) &&
    SHOPIFY_NUMERIC_ID_PATTERN.test(String(after.external_variant_id || "")) &&
    after.external_product_id !== after.external_variant_id &&
    isLikelyShopifyVariantUrl(row, after.external_variant_id);
  const reviewedGymHighNoSkuIdentity =
    (controls.optioned || controls.standalone) &&
    String(retailer.slug || "").trim() === "gym-high" &&
    !after.external_sku &&
    !mapping.external_sku &&
    WOOCOMMERCE_NUMERIC_ID_PATTERN.test(String(after.external_product_id || "")) &&
    WOOCOMMERCE_NUMERIC_ID_PATTERN.test(String(after.external_variant_id || "")) &&
    (controls.standalone
      ? after.external_product_id === after.external_variant_id
      : after.external_product_id !== after.external_variant_id) &&
    REVIEWED_LEGACY_NO_SKU_IDENTITIES.has(
      [
        retailer.slug,
        product.id,
        mapping.id,
        after.external_product_id,
        after.external_variant_id,
        productVariant.id,
      ].join(":"),
    ) &&
    isLikelyWooCommerceProductUrl(row, after.external_product_id);
  if (
    !after.external_product_id ||
    !after.external_variant_id ||
    (!after.external_sku &&
      !reviewedFitHouseNoSkuIdentity &&
      !reviewedGymHighNoSkuIdentity)
  ) {
    throw new Error("legacy mapping upgrade requires complete external identity evidence");
  }
  const alreadyCompleted = isCompletedLegacyIdentity(mapping, after);
  if (mapping.external_variant_id !== null && !alreadyCompleted) {
    throw new Error("legacy mapping upgrade requires a null legacy external_variant_id");
  }
  for (const field of ["external_product_id", "external_sku", "external_gtin"]) {
    if (mapping[field] !== null && !valuesEqual(mapping[field], after[field])) {
      throw new Error(`legacy mapping upgrade existing ${field} conflicts with evidence`);
    }
  }
  if (
    mapping.external_options !== null &&
    !valuesEqual(mapping.external_options, after.external_options)
  ) {
    throw new Error("legacy mapping upgrade existing external_options conflicts with evidence");
  }

  const mappingPeers = await findRetailerProductPeers(retailer.id, product.id);
  if (mappingPeers.length !== 1 || String(mappingPeers[0].id) !== String(mapping.id)) {
    throw new Error("legacy mapping upgrade requires exactly one retailer/product mapping");
  }
  const variantPeers = await findExternalVariantPeers(
    retailer.id,
    after.external_variant_id
  );
  if (
    variantPeers.some((peer) => String(peer.id) !== String(mapping.id)) ||
    (!alreadyCompleted && variantPeers.length > 0)
  ) {
    throw new Error("legacy mapping upgrade external_variant_id conflicts with another mapping");
  }
  const offers = await findOffersForRetailerProduct(retailer.id, product.id);
  if (offers.length !== 1) {
    throw new Error("legacy mapping upgrade requires exactly one retailer/product offer");
  }
  const offer = offers[0];
  if (
    String(offer.retailer_product_id) !== String(mapping.id) ||
    (controls.optioned
      ? String(offer.product_variant_id) !== String(mapping.product_variant_id)
      : String(offer.product_variant_id) !== String(productVariant.id))
  ) {
    throw new Error("legacy mapping upgrade offer identity mismatch");
  }
  const offerPlan = buildOfferPlan(row, offer, {
    allowLegacyNullTotalNoop: true,
  });
  if (offerPlan.action !== "unchanged") {
    throw new Error("legacy mapping upgrade cannot change offer price, stock or URL");
  }
  return {
    operationType: "legacy_mapping_upgrade",
    controls,
    after,
    alreadyCompleted,
    exactUrl: incomingUrl,
    approvedEvidence: {
      product_name: String(row.product_name || "").trim(),
      brand: String(row.brand || "").trim(),
      size: String(row.size || "").trim(),
      flavour: String(row.flavour || row.flavor || "").trim(),
      product_format: String(row.product_format || "").trim(),
      pack_count: String(row.pack_count || "").trim(),
      external_product_id: after.external_product_id,
      external_variant_id: after.external_variant_id,
      external_sku: after.external_sku,
      external_options: after.external_options,
      external_gtin: after.external_gtin,
      external_url: incomingUrl,
      legacy_mapping_standalone: controls.standalone,
      legacy_mapping_optioned: controls.optioned,
      reviewed_fit_house_no_sku_identity: reviewedFitHouseNoSkuIdentity,
      reviewed_gym_high_no_sku_identity: reviewedGymHighNoSkuIdentity,
      legacy_standalone_sellable_count: controls.standalone
        ? String(row.legacy_standalone_sellable_count || "").trim()
        : "",
    },
    offer,
  };
}

const RETAILER_PRODUCT_PLAN_FIELDS = [
  "external_product_id",
  "external_variant_id",
  "external_sku",
  "external_options",
  "external_name",
  "external_slug",
  "external_gtin",
  "external_url",
  "match_method",
  "match_confidence",
  "product_variant_id",
];

const PRODUCT_PLAN_VALUE_FIELDS = [
  "name", "slug", "brand", "category", "price", "image", "description",
  "servings", "net_weight_g", "net_volume_ml", "serving_count_verified",
  "serving_size_g", "serving_size_ml", "protein_per_serving_g",
  "creatine_per_serving_g", "unit_count", "unit_type", "product_format",
  "unit_pricing_verified", "nutrition_verified", "gtin",
];

function valuesEqual(left, right) {
  return canonicalJson(left ?? null) === canonicalJson(right ?? null);
}

function completeObject(source, fields, defaults = {}) {
  return Object.fromEntries(
    fields.map((field) => [
      field,
      source?.[field] === undefined ? (defaults[field] ?? null) : source[field],
    ])
  );
}

function expectedProductState(product) {
  return product
    ? {
        id: product.id,
        name: product.name,
        is_active: product.is_active ?? true,
        merged_into_product_id: product.merged_into_product_id ?? null,
        product_format: product.product_format ?? null,
      }
    : null;
}

function expectedRetailerState(retailer) {
  return retailer
    ? {
        id: retailer.id,
        name: retailer.name,
        slug: retailer.slug,
        website: retailer.website ?? null,
      }
    : null;
}

function expectedVariantState(variant) {
  if (!variant) return null;
  return completeObject(variant, [
    "id", "product_id", "variant_key", "display_name", "flavour_code",
    "flavour_label", "size_value", "size_unit", "pack_count",
    "product_format", "is_active", "is_default",
  ], {
    variant_key: "default",
    display_name: "Default",
    is_active: true,
    is_default: true,
  });
}

function normalizeVariantDisplayIdentity(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SHOPIFY_NUMERIC_ID_PATTERN = /^[0-9]{10,}$/;
const WOOCOMMERCE_NUMERIC_ID_PATTERN = /^[1-9][0-9]{0,9}$/;
const REVIEWED_LEGACY_NO_SKU_IDENTITIES = new Set([
  "gym-high:1:1:632:632:2965",
  "gym-high:403:3:661:676:956",
  "gym-high:367:4:696:697:1044",
  "gym-high:414:5:639:640:2741",
  "gym-high:411:76:680:681:1047",
  "gym-high:444:77:702:702:2966",
  "gym-high:390:78:703:704:1064",
  "gym-high:429:106:635:635:2967",
  "gym-high:495:135:738:739:1843",
  "gym-high:508:136:2796:2796:2975",
  "gym-high:510:137:3627:4299:999",
  "gym-high:527:138:3955:3957:2711",
  "gym-high:427:139:638:638:2968",
  "gym-high:408:140:646:1337:2735",
  "gym-high:412:141:700:700:2969",
  "gym-high:413:142:707:707:2970",
  "gym-high:445:144:712:712:574",
  "gym-high:389:384:701:701:2971",
  "gym-high:516:385:3333:3333:2972",
  "gym-high:525:386:3405:3405:510",
  "gym-high:529:387:4623:4623:2973",
]);
const NO_SKU_SOURCE_EXCLUSION_PATTERN =
  /\b(bundle|stack|with\s+free|plus\s+free|free\s+item|bbe|dated|best\s+before|short\s+date|short\s+dated)\b/i;

function isLikelyShopifyVariantUrl(row, externalVariantId) {
  const directUrl = getDirectRetailerProductUrl(row) || getRetailerProductUrl(row);
  const retailerWebsite = String(row.retailer_website || "").trim();
  if (!directUrl || !retailerWebsite) return false;

  try {
    const parsedUrl = new URL(directUrl);
    const parsedRetailer = new URL(retailerWebsite);
    return (
      parsedUrl.hostname === parsedRetailer.hostname &&
      parsedUrl.pathname.includes("/products/") &&
      parsedUrl.searchParams.get("variant") === externalVariantId
    );
  } catch {
    return false;
  }
}

function isLikelyWooCommerceProductUrl(row, externalProductId) {
  const directUrl = getDirectRetailerProductUrl(row) || getRetailerProductUrl(row);
  const retailerWebsite = String(row.retailer_website || "").trim();
  if (!directUrl || !retailerWebsite) return false;

  try {
    const parsedUrl = new URL(directUrl);
    const parsedRetailer = new URL(retailerWebsite);
    return (
      parsedUrl.hostname === parsedRetailer.hostname &&
      (parsedUrl.searchParams.get("p") === externalProductId ||
        parsedUrl.pathname.includes("/product/"))
    );
  } catch {
    return false;
  }
}

const REVIEWED_PARENT_VARIANT_POLICY = new Map([
  ["NXT Nutrition Beef Protein Isolate 540g", { brand: "NXT Nutrition", category: "Protein Powder", format: "powder", size: "540:g", tenRepsV10Only: true }],
  ["Darkstims Pre V4 Pre-Workout 500g", { brand: "Dark Stims", category: "Pre Workout", format: "powder", size: "500:g", tenRepsV10Only: true }],
  ["Refined Nutrition Ultra Hydration 300g", { brand: "Refined Nutrition", category: "Electrolytes", format: "powder", size: "300:g", tenRepsV10Only: true }],
  ["NXT Nutrition TNT Nuclear Pump Stim-Free 500g", { brand: "NXT Nutrition", category: "Pre Workout", format: "powder", size: "500:g", tenRepsV10Only: true }],
  ["Pharma Grade EAA 390g", { brand: "Pharma Grade", category: "Amino Acids", format: "powder", size: "390:g", tenRepsV10Only: true }],
  ["NXT Nutrition Pure Whey ISO Juice 900g", { brand: "NXT Nutrition", category: "Whey Protein", format: "powder", size: "900:g", tenRepsV10Only: true }],
  ["Applied Nutrition L-Carnitine 3000 Liquid 480ml", { brand: "Applied Nutrition", category: "Weight Management", format: "liquid", size: "480:ml", tenRepsV10Only: true }],
  ["Warrior EAA Essential Amino Acids 360g", { brand: "Warrior", category: "Amino Acids", format: "powder", size: "360:g", tenRepsV10Only: true }],
  ["NXT Nutrition Pure Whey Deluxe 510g", { brand: "NXT Nutrition", category: "Whey Protein", format: "powder", size: "510:g", tenRepsV9Only: true }],
  ["NXT Nutrition Pure Whey Deluxe 2.1kg", { brand: "NXT Nutrition", category: "Whey Protein", format: "powder", size: "2100:g", tenRepsV9Only: true }],
  ["Cellucor C4 Original Pre-Workout Powder 30 Servings", { brand: "Cellucor", category: "Pre Workout", format: "powder", size: "30:servings", tenRepsV9Only: true }],
  ["Per4m Isolate Zero 2kg", { brand: "Per4m", category: "Whey Protein", format: "powder", size: "2000:g", tenRepsV9Only: true }],
  ["Cellucor C4 Original Pre-Workout Powder 60 Servings", { brand: "Cellucor", category: "Pre Workout", format: "powder", size: "60:servings", tenRepsV9Only: true }],
  ["Per4m Advanced Protein 800g", { brand: "Per4m", category: "Protein Powder", format: "powder", size: "800:g", tenRepsV9Only: true }],
  ["Darkstims Electrolytes Advanced Hydration Formula 195g", { brand: "Dark Stims", category: "Electrolytes", format: "powder", size: "195:g", tenRepsV9Only: true }],
  ["Chaos Crew Whey Protein Powder 720g", { brand: "Chaos Crew", category: "Whey Protein", format: "powder", size: "720:g", tenRepsV8Only: true }],
  ["AK-47 Labs Pre-Workout 240g", { brand: "AK - 47", category: "Pre Workout", format: "powder", size: "240:g", tenRepsV8Only: true }],
  ["Efectiv Whey – Advanced Protein Complex 900g", { brand: "Efectiv", category: "Whey Protein", format: "powder", size: "900:g", tenRepsV8Only: true }],
  ["Time 4 Glutamine 600g 120 Servings", { brand: "Time 4 Nutrition", category: "Amino Acids", format: "powder", size: "600:g", tenRepsV8Only: true, allowUnflavoured: true, simpleProduct: true }],
  ["DY Nutrition The Creatine Complex 316g", { brand: "DY Nutrition", category: "Creatine", format: "powder", size: "316:g" }],
  ["Olimp BCAA Xplode 500g", { brand: "Olimp", category: "Amino Acids", format: "powder", size: "500:g" }],
  ["Olimp Glutamine Xplode 500g", { brand: "Olimp", category: "Amino Acids", format: "powder", size: "500:g" }],
  ["Olimp EAA Xplode 520g", { brand: "Olimp", category: "Amino Acids", format: "powder", size: "520:g" }],
  ["Trec CM3 Creatine Powder 250g", { brand: "Trec Nutrition", category: "Creatine", format: "powder", size: "250:g", predatorsCm3Only: true }],
  ["Trec Nutrition CM3 Tri-Creatine Malate 500g White Cola", { brand: "Trec Nutrition", category: "Creatine", format: "powder", size: "500:g", predatorsCm3Only: true }],
  ["CNP Loaded Beef Protein 1.8kg", { brand: "CNP", category: "Whey Protein", format: "powder", size: "1800:g" }],
  ["CNP Loaded ISO Collagen Protein 2kg", { brand: "CNP", category: "Whey Protein", format: "powder", size: "2000:g" }],
  ["CNP Peptide Whey Protein Blend 2.27kg", { brand: "CNP", category: "Whey Protein", format: "powder", size: "2270:g" }],
  ["CNP Premium Whey 2kg", { brand: "CNP", category: "Whey Protein", format: "powder", size: "2000:g" }],
  ["CNP Premium Whey 900g", { brand: "CNP", category: "Whey Protein", format: "powder", size: "900:g" }],
  ["CNP Whey Isolate 1.8kg", { brand: "CNP", category: "Whey Protein", format: "powder", size: "1800:g" }],
  ["Strom StimuMAX Black Edition 360g", { brand: "Strom", category: "Pre Workout", format: "powder", size: "360:g" }],
  ["Strom StimuMAX Extreme Pre Workout 390g", { brand: "Strom", category: "Pre Workout", format: "powder", size: "390:g" }],
  ["Strom StimuMAX OG Pre Workout 360g", { brand: "Strom", category: "Pre Workout", format: "powder", size: "360:g" }],
  ["Strom StimuMAX PRO Pre Workout 360g", { brand: "Strom", category: "Pre Workout", format: "powder", size: "360:g" }],
  ["Strom VascuMAX PRO 470g", { brand: "Strom", category: "Pre Workout", format: "powder", size: "470:g" }],
  ["Trained By JP ISO PRO 1.8kg", { brand: "Trained By JP", category: "Whey Protein", format: "powder", size: "1800:g" }],
  ["Trained By JP Performance Isolate Tri Blend 2kg", { brand: "Trained By JP", category: "Whey Protein", format: "powder", size: "2000:g" }],
  ["Trained By JP Performance Protein 1kg", { brand: "Trained By JP", category: "Whey Protein", format: "powder", size: "1000:g" }],
  ["Trained By JP Performance Protein 2kg", { brand: "Trained By JP", category: "Whey Protein", format: "powder", size: "2000:g" }],
  ["Trained By JP DNFM PRE 40 Servings", { brand: "Trained By JP", category: "Pre Workout", format: "powder", size: "40:servings" }],
  ["Trained By JP PrePare Pro 400g", { brand: "Trained By JP", category: "Pre Workout", format: "powder", size: "400:g" }],
  ["Trained By JP Pumpage Pre Workout 400g", { brand: "Trained By JP", category: "Pre Workout", format: "powder", size: "400:g" }],
  ["ABE All Black Everything Pre-Workout 375g", { brand: "ABE All", category: "Pre Workout", format: "powder", size: "375:g" }],
  ["PER4M Energy Pre Workout 390g", { brand: "PER4M", category: "Pre Workout", format: "powder", size: "390:g" }],
  ["HR Labs DEFIB V3 Pre-Workout 420g", { brand: "HR Labs", category: "Pre Workout", format: "powder", size: "420:g" }],
  ["Gas Mark 10 No Games Pre Workout 30 Servings", { brand: "Gas Mark 10", category: "Pre Workout", format: "powder", size: "30:servings" }],
  ["Innovapharm MVPRE 3.0 Pre Workout 437g", { brand: "Innovapharm", category: "Pre Workout", format: "powder", size: "437:g" }],
  ["Conteh Sports Hydra Flow 300g", { brand: "Conteh Sports", category: "Health Supplements", format: "powder", size: "300:g" }],
  ["PER4M Hydrate Electrolyte Mix 210g", { brand: "PER4M", category: "Health Supplements", format: "powder", size: "210:g" }],
  ["PER4M Protein Bars Box of 12 x 62g", { brand: "PER4M", category: "Protein Bars", format: "bar", size: "62:g", packCount: 12 }],
  ["Strom Sports HydraMax 420g", { brand: "Strom", category: "Health Supplements", format: "powder", size: "420:g" }],
  ["Strom Sports HydraMax 1.08kg", { brand: "Strom", category: "Health Supplements", format: "powder", size: "1080:g" }],
  ["Strom Sports CarbMax 1.5kg", { brand: "Strom", category: "Health Supplements", format: "powder", size: "1500:g" }],
  ["Strom Sports MealMAX 2.5kg", { brand: "Strom", category: "Health Supplements", format: "powder", size: "2500:g" }],
  ["Strom Sports PerforMAX 900g", { brand: "Strom", category: "Health Supplements", format: "powder", size: "900:g" }],
  ["PER4M Plant Protein 2kg", { brand: "PER4M", category: "Whey Protein", format: "powder", size: "2000:g" }],
  ["Efectiv Hydration Electrolytes 330g", { brand: "Efectiv", category: "Health Supplements", format: "powder", size: "330:g" }],
  ["Strom Sports VelosiWhey 1.2kg", { brand: "Strom", category: "Whey Protein", format: "powder", size: "1200:g" }],
  ["Time 4 Pre Workout Professional 300g", { brand: "Time 4", category: "Pre Workout", format: "powder", size: "300:g" }],
  ["Conteh Sports Conviction ELITE Pre-Workout 375g", { brand: "Conteh Sports", category: "Pre Workout", format: "powder", size: "375:g" }],
  ["CNP Professional Full Tilt V2 Stim Pre Workout 570g", { brand: "CNP", category: "Pre Workout", format: "powder", size: "570:g" }],
  ["Strom Sports Nihpro Hydrolysed Protein Isolate 40 Servings", { brand: "Strom", category: "Whey Protein", format: "powder", size: "40:servings" }],
  ["Conteh Sports The Pump 414g", { brand: "Conteh Sports", category: "Pre Workout", format: "powder", size: "414:g" }],
  ["Efectiv Nutrition Legacy Pre-Workout 380g", { brand: "Efectiv", category: "Pre Workout", format: "powder", size: "380:g" }],
  ["Strom Sports VelosiWhey ISO 1kg", { brand: "Strom", category: "Whey Protein", format: "powder", size: "1000:g" }],
  ["Strom Sports FocusMax 36 Servings", { brand: "Strom", category: "Health Supplements", format: "powder", size: "36:servings" }],
  ["Strom Sports GlutathioneMAX 200g", { brand: "Strom", category: "Health Supplements", format: "powder", size: "200:g" }],
  ["Strom Sports SystolMAX 495g", { brand: "Strom", category: "Health Supplements", format: "powder", size: "495:g" }],
  ["Strom Sports DigestMax 480g", { brand: "Strom", category: "Health Supplements", format: "powder", size: "480:g" }],
  ["Strom MSM (Methylsulfonylmethane) 83 Servings", { brand: "Strom", category: "Health Supplements", format: "powder", size: "83:servings" }],
  ["CNP ProDough Protein Bars Box of 12 x 60g", { brand: "CNP", category: "Protein Bars", format: "bar", size: "60:g", packCount: 12 }],
  ["Efectiv Whey Protein 2kg", { brand: "Efectiv", category: "Whey Protein", format: "powder", size: "2000:g" }],
  ["PER4M Hydrate Unflavoured 159g", { brand: "PER4M", category: "Health Supplements", format: "powder", size: "159:g" }],
  ["Strom Sports LipidMax 400g", { brand: "Strom", category: "Health Supplements", format: "powder", size: "400:g" }],
  ["Time 4 Whey Protein Professional 1.8kg", { brand: "Time 4", category: "Whey Protein", format: "powder", size: "1800:g" }],
  ["Trained By JP Collagen Powder 300g", { brand: "Trained By JP", category: "Health Supplements", format: "powder", size: "300:g" }],
  ["Trained By JP Hydration 300g", { brand: "Trained By JP", category: "Health Supplements", format: "powder", size: "300:g" }],
  ["Trained By JP Join-In 210g", { brand: "Trained By JP", category: "Health Supplements", format: "powder", size: "210:g" }],
]);

function reviewedSizeKey(evidence) {
  if (!evidence?.size?.value || !evidence?.size?.unit) return null;
  return `${normalizeDecimalString(evidence.size.value, "size_value")}:${evidence.size.unit}`;
}

function assertReviewedParentVariantPolicy(row, rowNumber, evidence) {
  const productName = required(row.product_name, "product_name", rowNumber);
  const prohibitedReason = getProhibitedCatalogueTypeReason(row);
  if (prohibitedReason) {
    throw new Error(prohibitedReason);
  }
  const genericReviewed = row.__reviewed_catalogue_identity;
  const genericSize = genericReviewed
    ? parseSize(`${genericReviewed.size_value} ${genericReviewed.size_unit}`)
    : null;
  const policy = genericReviewed
    ? {
        brand: genericReviewed.brand,
        category: normalizeCategory(genericReviewed.category),
        format: parseProductFormat(genericReviewed.product_format),
        size: genericSize ? sizeKey(genericSize) : null,
        unitCount: genericReviewed.unit_count == null ? null : Number(genericReviewed.unit_count),
        unitType: genericReviewed.unit_type || null,
        packCount: Number(genericReviewed.pack_count || 1),
        allowUnflavoured:
          !genericReviewed.flavour ||
          normalizeFlavour(genericReviewed.flavour) === "unflavoured",
        simpleProduct: genericReviewed.external_product_id === genericReviewed.external_variant_id,
      }
    : REVIEWED_PARENT_VARIANT_POLICY.get(productName);
  if (!policy) {
    throw new Error("reviewed parent explicit-variant policy does not allow this canonical family");
  }

  const externalProductId = optionalIdentifier(row.external_product_id);
  const externalVariantId = optionalIdentifier(row.external_variant_id);
  const externalOptions = parseExternalOptions(row.external_options);
  required(row.retailer_name, "retailer_name", rowNumber);
  const retailerSlug = feedRetailerSlug(row);
  const reviewedTenReps = row.__reviewed_10reps_new_product_identity;
  const reviewedPredators = row.__reviewed_predators_new_product_identity;
  if (genericReviewed) {
    const reviewedUrlMatches = ["reviewed-catalogue-package-v2", REVIEWED_V3_KIND].includes(genericReviewed.contract)
      ? (getDirectRetailerProductUrl(row) || getRetailerProductUrl(row)) === genericReviewed.external_url &&
        getOfferUrl(row) === genericReviewed.affiliate_url
      : (getDirectRetailerProductUrl(row) || getRetailerProductUrl(row)) === genericReviewed.source_url;
    if (
      !["reviewed-catalogue-package-v1", "reviewed-catalogue-package-v2", REVIEWED_V3_KIND].includes(genericReviewed.contract) ||
      retailerSlug !== genericReviewed.retailer_slug ||
      !["create_reviewed_product_variant", "create_product_with_default_variant", "create_variant_after_parent"].includes(genericReviewed.action) ||
      externalProductId !== genericReviewed.external_product_id ||
      externalVariantId !== genericReviewed.external_variant_id ||
      !reviewedUrlMatches
    ) {
      throw new Error("reviewed catalogue parent identity contract mismatch");
    }
  } else if (reviewedTenReps) {
    if (
      retailerSlug !== "10-reps" ||
      ![
        TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.kind,
        TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.kind,
        TEN_REPS_REVIEWED_CATALOGUE_V10.kind,
      ].includes(reviewedTenReps.contract) ||
      !["create_reviewed_product_variant", "create_product_with_default_variant", "create_variant_after_parent"].includes(
        reviewedTenReps.action
      )
    ) {
      throw new Error("reviewed 10 Reps parent identity contract mismatch");
    }
    if (
      (policy.tenRepsV8Only && reviewedTenReps.contract !== TEN_REPS_REVIEWED_NEW_PRODUCTS_V8.kind) ||
      (policy.tenRepsV9Only && reviewedTenReps.contract !== TEN_REPS_REVIEWED_NEW_PRODUCTS_V9.kind) ||
      (policy.tenRepsV10Only && reviewedTenReps.contract !== TEN_REPS_REVIEWED_CATALOGUE_V10.kind)
    ) {
      throw new Error("reviewed 10 Reps parent policy version mismatch");
    }
    if (
      !WOOCOMMERCE_NUMERIC_ID_PATTERN.test(externalProductId || "") ||
      !WOOCOMMERCE_NUMERIC_ID_PATTERN.test(externalVariantId || "")
    ) {
      throw new Error("reviewed 10 Reps parent requires numeric product and variant IDs");
    }
    if (
      policy.simpleProduct
        ? externalProductId !== externalVariantId
        : externalProductId === externalVariantId
    ) {
      throw new Error("reviewed 10 Reps parent product/variant identity mismatch");
    }
    const directUrl = getDirectRetailerProductUrl(row) || getRetailerProductUrl(row);
    if (
      directUrl !== reviewedTenReps.source_url ||
      !isLikelyWooCommerceProductUrl(row, externalProductId)
    ) {
      throw new Error("reviewed 10 Reps parent URL mismatch");
    }
  } else if (reviewedPredators) {
    const reviewedPredatorsCm3 =
      reviewedPredators.cm3_missing_variant === true &&
      reviewedPredators.contract === PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.kind;
    if (
      retailerSlug !== "predators-gear" ||
      (
        reviewedPredators.contract !== PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V1.kind &&
        reviewedPredators.contract !== PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.kind &&
        !reviewedPredatorsCm3
      ) ||
      reviewedPredators.action !== "create_reviewed_product_variant"
    ) {
      throw new Error("reviewed Predators Gear parent identity contract mismatch");
    }
    if (
      !SHOPIFY_NUMERIC_ID_PATTERN.test(externalProductId || "") ||
      !SHOPIFY_NUMERIC_ID_PATTERN.test(externalVariantId || "") ||
      externalProductId === externalVariantId
    ) {
      throw new Error("reviewed Predators Gear parent requires distinct numeric product and variant IDs");
    }
    const directUrl = getDirectRetailerProductUrl(row) || getRetailerProductUrl(row);
    if (directUrl !== reviewedPredators.source_url) {
      throw new Error("reviewed Predators Gear parent URL mismatch");
    }
  } else {
    if (policy.tenRepsV8Only) {
      throw new Error("reviewed parent explicit-variant policy is 10 Reps v8 only");
    }
    if (policy.tenRepsV9Only) {
      throw new Error("reviewed parent explicit-variant policy is 10 Reps v9 only");
    }
    if (policy.tenRepsV10Only) {
      throw new Error("reviewed parent explicit-variant policy is 10 Reps v10 only");
    }
    if (policy.predatorsCm3Only) {
      throw new Error("reviewed CM3 parent explicit-variant policy is Predators Gear only");
    }
    if (retailerSlug !== "jon-s-supplements") {
      throw new Error("reviewed parent explicit-variant policy is retailer restricted");
    }
    if (!SHOPIFY_NUMERIC_ID_PATTERN.test(externalProductId || "") || !SHOPIFY_NUMERIC_ID_PATTERN.test(externalVariantId || "")) {
      throw new Error("reviewed parent explicit-variant requires Shopify product and variant IDs");
    }
    if (externalProductId === externalVariantId || !isLikelyShopifyVariantUrl(row, externalVariantId)) {
      throw new Error("reviewed parent explicit-variant requires strict Shopify variant URL identity");
    }
  }
  if (optionalIdentifier(row.product_id) || optionalIdentifier(row.product_variant_id)) {
    throw new Error("reviewed parent explicit-variant cannot supply canonical IDs");
  }
  if (required(row.brand, "brand", rowNumber) !== policy.brand) {
    throw new Error("reviewed parent explicit-variant brand mismatch");
  }
  if (normalizeCategory(required(row.category, "category", rowNumber)) !== policy.category) {
    throw new Error("reviewed parent explicit-variant category mismatch");
  }
  if (!evidence.flavour && !policy.allowUnflavoured) {
    throw new Error("reviewed parent explicit-variant requires explicit flavour");
  }
  if ((genericReviewed ? sizeKey(evidence.size) : reviewedSizeKey(evidence)) !== policy.size) {
    throw new Error("reviewed parent explicit-variant exact size mismatch");
  }
  if (genericReviewed && (evidence.unitCount !== policy.unitCount || evidence.unitType !== policy.unitType)) {
    throw new Error("reviewed parent explicit-variant exact unit count mismatch");
  }
  if (genericReviewed && !policy.size && !policy.unitCount) {
    throw new Error("reviewed parent explicit-variant requires a size or unit count identity");
  }
  if (policy.packCount !== undefined && Number(evidence.packCount) !== policy.packCount) {
    throw new Error("reviewed parent explicit-variant exact pack count mismatch");
  }
  if (evidence.productFormat !== policy.format || String(row.product_format || "").trim() !== policy.format) {
    throw new Error("reviewed parent explicit-variant product format mismatch");
  }
  if (!parseRequiredBoolean(row.in_stock, "in_stock") || !parseRequiredBoolean(row.is_for_sale, "is_for_sale")) {
    throw new Error("reviewed parent explicit-variant requires in-stock for-sale source row");
  }

  const reviewedV3 = genericReviewed?.contract === REVIEWED_V3_KIND;
  const optionFlavours = externalOptionValues(
    externalOptions,
    reviewedV3 ? ["flavour", "flavor", "flavours", "flavors"] : ["flavour", "flavor"],
  );
  if (
    policy.allowUnflavoured
      ? optionFlavours.length > 1 ||
        (optionFlavours.length === 1 && normalizeFlavour(optionFlavours[0]) !== evidence.flavour)
      : optionFlavours.length !== 1 || normalizeFlavour(optionFlavours[0]) !== evidence.flavour
  ) {
    throw new Error(
      reviewedPredators || reviewedTenReps
        ? "reviewed parent explicit-variant requires exact WooCommerce flavour option"
        : "reviewed parent explicit-variant requires exact Shopify flavour option"
    );
  }
  const optionSizes = externalOptionValues(externalOptions, ["size"]);
  const reviewedCountOptionMatches =
    genericReviewed &&
    optionSizes.length === 1 &&
    policy.unitCount != null &&
    reviewedCountIdentity(optionSizes[0], policy.unitCount, policy.unitType);
  const reviewedPackedSizeMatches =
    genericReviewed &&
    optionSizes.length === 1 &&
    Number(evidence.packCount) > 1 &&
    reviewedSizeKey({ size: parseSize(optionSizes[0]) }) === reviewedSizeKey(evidence) &&
    Number(parsePackCount(optionSizes[0])) === Number(evidence.packCount);
  if (reviewedV3) {
    if (!valuesEqual(externalOptions, genericReviewed.external_options)) {
      throw new Error("reviewed V3 raw Shopify option evidence mismatch");
    }
    const physical = genericReviewed.option_roles?.physical_size;
    const count = genericReviewed.option_roles?.count;
    const canonicalProjection = validateCanonicalIdentityEvidence(
      genericReviewed.canonical_identity_evidence,
      {
        retailer_id: genericReviewed.evidence_retailer_id,
        authorized_at: genericReviewed.evidence_authorized_at,
        external_product_id: genericReviewed.external_product_id,
        external_variant_id: genericReviewed.external_variant_id,
        source_row_fingerprint: genericReviewed.source_row_fingerprint,
        brand: genericReviewed.brand,
        product_identity: genericReviewed.product_name,
        external_gtin: genericReviewed.external_gtin,
        external_sku: genericReviewed.external_sku,
        external_options: genericReviewed.external_options,
        option_roles: genericReviewed.option_roles,
      },
    );
    const projectedPhysical = canonicalProjection?.selected_facts.physical_size;
    const projectedCount = canonicalProjection?.selected_facts.container_count;
    if (
      (policy.size &&
        (!physical || sizeKey(parseSize(`${physical.size_value} ${physical.size_unit}`)) !== policy.size) &&
        (!projectedPhysical || sizeKey(parseSize(`${projectedPhysical.normalized_value} ${projectedPhysical.unit}`)) !== policy.size)) ||
      (policy.unitCount != null &&
        (!count || Number(count.count_value) !== policy.unitCount || count.count_unit !== policy.unitType) &&
        (!projectedCount || Number(projectedCount.normalized_value) !== policy.unitCount || projectedCount.unit !== policy.unitType))
    ) {
      throw new Error("reviewed V3 resolved option role evidence mismatch");
    }
  } else if (optionSizes.length > 0 && (
    optionSizes.length !== 1 ||
    (!reviewedPackedSizeMatches && !reviewedCountOptionMatches && sizeKey(parseExplicitSize(optionSizes[0])) !== sizeKey(evidence.size))
  )) {
    throw new Error(
      reviewedPredators || reviewedTenReps
        ? "reviewed parent explicit-variant WooCommerce size option mismatch"
        : "reviewed parent explicit-variant Shopify size option mismatch"
    );
  }

  if (reviewedV3 ? isV3SourceExcluded(row) : NO_SKU_SOURCE_EXCLUSION_PATTERN.test([
    row.product_name, row.external_name, row.variant_name, row.description, row.external_url,
  ].filter(Boolean).join(" "))) {
    throw new Error("reviewed parent explicit-variant source row is bundle/free/BBE/dated");
  }
  if (/\b\d+(?:[.,]\d+)?\s*(kg|g|mg|mcg|iu|l|ml)\s*[-–]\s*\d+(?:[.,]\d+)?\s*(kg|g|mg|mcg|iu|l|ml)\b/i.test(productName)) {
    throw new Error("reviewed parent explicit-variant product name cannot contain a size range");
  }

  return { ...policy, productName };
}

async function findRetailerMappingBySku(retailerId, sku) {
  const externalSku = optionalIdentifier(sku);
  if (!externalSku) return null;
  const { data, error } = await getSupabase()
    .from("retailer_products")
    .select("id, retailer_id, product_id, product_variant_id, external_sku, external_variant_id")
    .eq("retailer_id", retailerId)
    .eq("external_sku", externalSku)
    .limit(2);
  if (error) throw error;
  if ((data || []).length > 1) throw new Error("ambiguous retailer product external_sku");
  return data?.[0] || null;
}

async function findExternalGtinPeer(retailerId, externalGtin, externalVariantId) {
  const gtin = optionalIdentifier(externalGtin);
  if (!gtin) return null;
  const { data, error } = await getSupabase()
    .from("retailer_products")
    .select("id, retailer_id, external_gtin, external_variant_id")
    .eq("external_gtin", gtin)
    .limit(2);
  if (error) throw error;
  return (data || []).find((row) =>
    Number(row.retailer_id) !== Number(retailerId) ||
    String(row.external_variant_id || "") !== String(externalVariantId || "")
  ) || null;
}

function assertStrictNoSkuShopifyCreateVariantEvidence(row, product, evidence, productFormat, options = {}) {
  const externalProductId = optionalIdentifier(row.external_product_id);
  const externalVariantId = optionalIdentifier(row.external_variant_id);
  const externalOptions = parseExternalOptions(row.external_options);
  const sourceText = [
    row.product_name,
    row.external_name,
    row.variant_name,
    row.description,
  ].filter(Boolean).join(" ");

  if (!externalProductId || !externalVariantId) {
    throw new Error("create_variant without SKU requires external product and variant identity");
  }
  const reviewedWooCommerceIdentity =
    row.__reviewed_six_pack_family_identity;
  const reviewedTenRepsIdentity =
    row.__reviewed_catalogue_identity || row.__reviewed_10reps_new_product_identity;
  const exactReviewedWooCommerceCreate =
    ((reviewedWooCommerceIdentity &&
      reviewedWooCommerceIdentity.canonical_product_variant_id === null &&
      reviewedWooCommerceIdentity.external_variant_id === externalVariantId &&
      reviewedWooCommerceIdentity.canonical_product_id ===
        String(product?.id || "")) ||
      (reviewedTenRepsIdentity &&
        ["create_reviewed_product_variant", "create_variant_after_parent"].includes(
          reviewedTenRepsIdentity.action
        ) &&
        reviewedTenRepsIdentity.external_product_id === externalProductId &&
        reviewedTenRepsIdentity.external_variant_id === externalVariantId)) &&
    WOOCOMMERCE_NUMERIC_ID_PATTERN.test(externalProductId) &&
    WOOCOMMERCE_NUMERIC_ID_PATTERN.test(externalVariantId) &&
    externalProductId !== externalVariantId;
  if (
    !exactReviewedWooCommerceCreate &&
    (!SHOPIFY_NUMERIC_ID_PATTERN.test(externalProductId) ||
      !SHOPIFY_NUMERIC_ID_PATTERN.test(externalVariantId) ||
      externalProductId === externalVariantId ||
      !isLikelyShopifyVariantUrl(row, externalVariantId))
  ) {
    throw new Error("create_variant without SKU requires strict Shopify product and variant identity");
  }
  if (product?.is_active === false || product?.merged_into_product_id != null) {
    throw new Error("create_variant without SKU requires an active unmerged canonical product");
  }
  if (!evidence.flavour) {
    throw new Error("create_variant without SKU requires explicit flavour evidence");
  }
  if (!evidence.size?.value || !evidence.size?.unit) {
    throw new Error("create_variant without SKU requires explicit size evidence");
  }
  const optionFlavours = externalOptionValues(
    externalOptions,
    exactReviewedWooCommerceCreate || reviewedTenRepsIdentity?.contract === REVIEWED_V3_KIND
      ? ["flavour", "flavor", "flavours", "flavors"]
      : ["flavour", "flavor"]
  );
  const optionSizes = externalOptionValues(externalOptions, ["size"]);
  if (
    !externalOptions ||
    optionFlavours.length !== 1 ||
    (!options.allowReviewedParentTitleSize &&
      !exactReviewedWooCommerceCreate &&
      optionSizes.length !== 1)
  ) {
    throw new Error("create_variant without SKU requires exact reviewed option flavour and size evidence");
  }
  if (
    product?.product_format &&
    productFormat &&
    product.product_format !== productFormat
  ) {
    throw new Error("create_variant without SKU product format mismatch");
  }
  if (reviewedTenRepsIdentity?.contract === REVIEWED_V3_KIND
    ? isV3SourceExcluded(row)
    : NO_SKU_SOURCE_EXCLUSION_PATTERN.test(sourceText)) {
    throw new Error("create_variant without SKU source row is bundle/free/BBE/dated");
  }
}

function variantSizeKeyFromFields(variant) {
  return sizeKey(parseSize(
    variant?.size_value && variant?.size_unit
      ? `${variant.size_value}${variant.size_unit}`
      : ""
  ));
}

function buildPlannedVariantValues(row, product, rowNumber, evidence, options = {}) {
  const rawFlavourLabel = String(row.flavour || row.flavor || "").trim();
  const flavourLabel = rawFlavourLabel || String(row.variant_name || "").split("/")[0].trim();
  const flavourCode = normalizeFlavour(flavourLabel);
  if (!flavourLabel || !flavourCode || !evidence.flavour) {
    throw new Error("create_variant requires explicit flavour evidence");
  }
  const reviewedCount = row.__reviewed_catalogue_identity?.unit_count == null
    ? null
    : Number(row.__reviewed_catalogue_identity.unit_count);
  const reviewedUnitType = row.__reviewed_catalogue_identity?.unit_type || null;
  if (
    (!evidence.size?.value || !evidence.size?.unit) &&
    (!Number.isSafeInteger(reviewedCount) || reviewedCount <= 0 || !normalizeReviewedUnitType(reviewedUnitType))
  ) {
    throw new Error("create_variant requires explicit size or reviewed unit count evidence");
  }
  if (rowHasColumn(row, "product_variant_id") && optionalIdentifier(row.product_variant_id)) {
    throw new Error("create_variant cannot supply product_variant_id");
  }
  if (!optionalIdentifier(row.external_product_id) || !optionalIdentifier(row.external_variant_id)) {
    throw new Error("create_variant requires external product and variant identity");
  }

  const sizeValue = evidence.size?.value
    ? normalizeDecimalString(evidence.size.value, "size_value")
    : null;
  const sizeUnit = evidence.size?.unit || null;
  const packCount = evidence.packCount === null
    ? "1"
    : normalizeDecimalString(evidence.packCount, "pack_count");
  const productFormat = evidence.productFormat || product?.product_format || null;
  const displayName = String(row.variant_name || "").trim() ||
    (sizeValue
      ? `${flavourLabel} / ${sizeValue}${sizeUnit}`
      : `${flavourLabel} / ${reviewedCount} ${reviewedUnitType}`);
  if (normalizeVariantDisplayIdentity(displayName) === "default") {
    throw new Error("create_variant cannot create a default variant");
  }
  if (!optionalIdentifier(row.external_sku)) {
    assertStrictNoSkuShopifyCreateVariantEvidence(row, product, evidence, productFormat, options);
  }
  const variantKey = [
    slugifyRetailerName(flavourLabel),
    sizeValue ? `${sizeValue}${sizeUnit}` : `${reviewedCount}-${reviewedUnitType}`,
    Number(packCount) === 1 ? "" : `${packCount}-pack`,
  ].filter(Boolean).join("-");

  return {
    variant_key: required(variantKey, "variant_key", rowNumber),
    display_name: required(displayName, "variant_name", rowNumber),
    flavour_code: flavourCode,
    flavour_label: flavourLabel,
    size_value: sizeValue,
    size_unit: sizeUnit,
    pack_count: packCount,
    product_format: productFormat,
  };
}

function planReviewedParentVariant(row, rowNumber, evidence) {
  const productValues = completeObject(
    { ...buildProductData(row, rowNumber, "feed"), gtin: null },
    PRODUCT_PLAN_VALUE_FIELDS,
    { unit_pricing_verified: false, nutrition_verified: false }
  );
  const pseudoProduct = {
    id: null,
    name: productValues.name,
    is_active: true,
    merged_into_product_id: null,
    product_format: productValues.product_format,
  };
  const variantValues = buildPlannedVariantValues(row, pseudoProduct, rowNumber, evidence, {
    allowReviewedParentTitleSize: true,
  });
  return {
    product: { ...productValues, planned_create: true },
    variant: {
      ...variantValues,
      id: null,
      product_id: null,
      is_active: true,
      is_default: false,
      planned_create: true,
      reviewed_parent_variant_create: true,
    },
  };
}

function variantMatchesPlannedValues(variant, values) {
  const variantFlavour = normalizeFlavour(variant.flavour_code) ||
    normalizeFlavour(variant.flavour_label);
  const valuesFlavour = normalizeFlavour(values.flavour_code) ||
    normalizeFlavour(values.flavour_label);
  const variantSize = variantSizeKeyFromFields(variant);
  const valuesSize = sizeKey(parseSize(`${values.size_value}${values.size_unit}`));
  return (
    variantFlavour &&
    valuesFlavour &&
    variantFlavour === valuesFlavour &&
    variantSize &&
    valuesSize &&
    variantSize === valuesSize &&
    Number(variant.pack_count ?? 1) === Number(values.pack_count ?? 1)
  );
}

function planMissingProductVariant(row, product, activeVariants, rowNumber, evidence) {
  if (product?.is_active === false || product.merged_into_product_id != null) {
    throw new Error("create_variant requires an active unmerged canonical product");
  }
  const defaultVariants = activeVariants.filter((variant) => variant.is_default);
  const exactReviewedTenRepsSibling =
    (row.__reviewed_catalogue_identity || row.__reviewed_10reps_new_product_identity)?.action ===
      "create_variant_after_parent";
  const strictReviewedWithoutDefault =
    defaultVariants.length === 0 &&
    (!optionalIdentifier(row.external_sku) || exactReviewedTenRepsSibling);
  if (defaultVariants.length > 1 || (defaultVariants.length === 0 && !strictReviewedWithoutDefault)) {
    throw new Error("create_variant requires exactly one active default product_variant");
  }
  const values = buildPlannedVariantValues(row, product, rowNumber, evidence);
  const normalizedDisplay = normalizeVariantDisplayIdentity(values.display_name);
  const normalizedVariantKey = normalizeVariantDisplayIdentity(values.variant_key);
  const duplicate = activeVariants.find((variant) =>
    normalizeVariantDisplayIdentity(variant.display_name) === normalizedDisplay ||
    normalizeVariantDisplayIdentity(variant.variant_key) === normalizedVariantKey ||
    variantMatchesPlannedValues(variant, values)
  );
  if (duplicate) {
    throw new Error("equivalent canonical product_variant already exists");
  }
  return {
    ...values,
    id: null,
    product_id: product.id,
    is_active: true,
    is_default: false,
    planned_create: true,
  };
}

function expectedMappingState(mapping) {
  if (!mapping) return null;
  return completeObject(mapping, [
    "id", "retailer_id", "product_id", "product_variant_id", "updated_at",
    "external_product_id", "external_variant_id", "external_sku",
    "external_options", "external_name", "external_slug", "external_gtin",
    "external_url", "match_method", "match_confidence",
  ]);
}

function expectedOfferState(offer) {
  if (!offer) return null;
  return completeObject(offer, [
    "id", "product_id", "retailer_id", "product_variant_id",
    "retailer_product_id", "price", "shipping_cost", "total_price",
    "in_stock", "url", "last_checked_at",
  ]);
}

function buildExpectedImportState({ product, retailer, productVariant, mapping, existingOffer }) {
  return {
    product: expectedProductState(product), retailer: expectedRetailerState(retailer),
    product_variant: productVariant?.planned_create ? null : expectedVariantState(productVariant),
    retailer_product: expectedMappingState(mapping), offer: expectedOfferState(existingOffer),
  };
}

function buildVariantEvidence(row, mapping, productVariant = null, contractOptions = {}) {
  if (String(row.legacy_mapping_identity_only ?? "").trim().toLowerCase() === "true") {
    return {
      flavour: productVariant?.flavour_code || productVariant?.flavour_label || null,
      size_value: productVariant?.size_value == null ? null : normalizeDecimalString(productVariant.size_value, "size_value"),
      size_unit: productVariant?.size_unit || null,
      pack_count: productVariant?.pack_count == null ? null : normalizeDecimalString(productVariant.pack_count, "pack_count"),
      product_format: productVariant?.product_format || null,
      external_options: parseExternalOptions(row.external_options),
      approved_mapping_id: mapping?.id ?? null,
    };
  }
  const evidence = collectCanonicalVariantEvidence(row, contractOptions);
  const reviewedProductFormat = String(
    row.__reviewed_six_pack_family_identity?.product_format || ""
  )
    .trim()
    .toLowerCase();
  const readyToDrinkFormats = [
    "ready-to-drink",
    "ready_to_drink",
    "ready to drink",
  ];
  const explicitReadyToDrink = readyToDrinkFormats.includes(String(row.product_format || "").trim().toLowerCase());
  const canonicalReadyToDrink = readyToDrinkFormats.includes(String(productVariant?.product_format || "").trim().toLowerCase());
  const sealedProductFormat = readyToDrinkFormats.includes(reviewedProductFormat)
    ? reviewedProductFormat
    : explicitReadyToDrink && canonicalReadyToDrink
      ? productVariant.product_format
    : evidence.productFormat;
  const optionTupleMode = String(row.legacy_option_tuple_mode ?? "").trim();
  const canonicalFlavour =
    productVariant && evidence.flavour
      ? productVariant.flavour_code || productVariant.flavour_label || evidence.flavour
      : evidence.flavour;
  const variantEvidence = {
    flavour: canonicalFlavour,
    size_value: evidence.size?.value === undefined
      ? null
      : normalizeDecimalString(evidence.size.value, "size_value"),
    size_unit: evidence.size?.unit ?? null,
    pack_count: evidence.packCount === null
      ? null
      : normalizeDecimalString(evidence.packCount, "pack_count"),
    product_format: sealedProductFormat,
    external_options: parseExternalOptions(row.external_options),
    approved_mapping_id: mapping?.id ?? null,
  };
  const reviewedCountIdentity = row.__reviewed_catalogue_identity;
  if (String(contractOptions.contractVersion) === "4" && evidence.unitCount != null) {
    variantEvidence.unit_count = evidence.unitCount;
    variantEvidence.unit_type = evidence.unitType;
  }
  if (reviewedCountIdentity?.canonical_identity_evidence) {
    variantEvidence.canonical_identity_evidence = reviewedCountIdentity.canonical_identity_evidence;
  }
  // Standard V2 default variants have a closed evidence shape. Their exact
  // container count is bound to the reviewed product fields in the same plan.
  if (reviewedCountIdentity?.unit_count != null &&
      !usesProductCountForDefaultVariant(reviewedCountIdentity.contract, reviewedCountIdentity)) {
    variantEvidence.unit_count = normalizeDecimalString(
      reviewedCountIdentity.unit_count,
      "unit_count"
    );
    variantEvidence.unit_type = reviewedCountIdentity.unit_type;
  }
  if (optionTupleMode === "flavour_only_parent_size") {
    variantEvidence.legacy_option_tuple_mode = optionTupleMode;
    variantEvidence.legacy_parent_size_value = String(row.legacy_parent_size_value ?? "").trim();
    variantEvidence.legacy_parent_size_unit = String(row.legacy_parent_size_unit ?? "").trim().toLowerCase();
    variantEvidence.legacy_parent_size_source = String(row.legacy_parent_size_source ?? "").trim();
    variantEvidence.legacy_parent_size_all_variants_same =
      String(row.legacy_parent_size_all_variants_same ?? "").trim().toLowerCase() === "true";
  }
  return variantEvidence;
}

function resolvePlanTimestamp(sourceCapturedAt) {
  if (sourceCapturedAt === undefined) return new Date().toISOString();
  const normalized = new Date(sourceCapturedAt).toISOString();
  if (normalized !== sourceCapturedAt) throw new Error("sourceCapturedAt must be an exact UTC RFC3339 timestamp");
  return normalized;
}

const UTC_SOURCE_TIMESTAMP_PATTERN =
  /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|\+00:00)$/;

function normalizeUtcSourceTimestamp(value) {
  if (!UTC_SOURCE_TIMESTAMP_PATTERN.test(value)) {
    throw new Error("source_updated_at must be UTC RFC3339 using Z or +00:00");
  }
  const timestampWithoutZone = value.endsWith("Z")
    ? value.slice(0, -1)
    : value.slice(0, -6);
  const [wholeSeconds, fraction = ""] = timestampWithoutZone.split(".");
  const expected = `${wholeSeconds}.${fraction.padEnd(3, "0")}Z`;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString() !== expected) {
    throw new Error("source_updated_at must be a valid UTC RFC3339 timestamp");
  }
  return parsed.toISOString();
}

function resolveRowSourceCapturedAt(row, options = {}) {
  const required = Boolean(options.required);
  const rawValue = row?.source_updated_at;
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === "") {
    if (required) throw new Error("REVIEWED_SOURCE_CAPTURE_TIMESTAMP_REQUIRED");
    return undefined;
  }

  const sourceCapturedAt = String(rawValue).trim();
  try {
    return normalizeUtcSourceTimestamp(sourceCapturedAt);
  } catch {
    if (required) throw new Error("REVIEWED_SOURCE_CAPTURE_TIMESTAMP_INVALID");
    return undefined;
  }
}

function requiresReviewedSourceCapturedAt(row) {
  return ["reviewed-catalogue-package-v2", REVIEWED_V3_KIND].includes(
    row?.__reviewed_catalogue_identity?.contract
  );
}

function buildAtomicImportPlan(item) {
  const {
    row, retailer, product, productVariant, mapping, existingOffer, offerPlan,
    legacyMappingUpgrade,
  } = item;
  const contractVersion = String(item.contractVersion ?? "2");
  if (!["2", "4"].includes(contractVersion)) throw new Error("Unsupported standard import contract version");
  if (contractVersion === "4" &&
      (!product || !retailer || !productVariant || productVariant.planned_create ||
       productVariant.reviewed_parent_variant_create || legacyMappingUpgrade)) {
    throw new Error("Import contract v4 requires existing product, variant and retailer without legacy upgrade");
  }
  const cataloguePolicyReason = getProhibitedCatalogueTypeReason(row);
  if (cataloguePolicyReason) throw new Error(cataloguePolicyReason);
  assertCataloguePolicyAllowsRecords([{ product, variant: productVariant, mapping, offer: existingOffer }]);
  const reviewedParentVariantCreate = Boolean(productVariant?.reviewed_parent_variant_create);
  const reviewedTenRepsDefaultVariant =
    (row.__reviewed_catalogue_identity || row.__reviewed_10reps_new_product_identity)?.action ===
      "create_product_with_default_variant";
  const capturedAt = contractVersion === "4" ? (item.sourceCapturedAt ?? row.source_captured_at) : item.sourceCapturedAt;
  if (contractVersion === "4" && !capturedAt) throw new Error("Import contract v4 requires source_captured_at");
  const now = resolvePlanTimestamp(capturedAt);
  const rawProductData = product ? null : (item.plannedProduct?.planned_create ? item.plannedProduct : buildProductData(row, item.rowNumber, "feed"));
  const reviewedProductCount = row.__reviewed_catalogue_identity?.unit_count;
  if (rawProductData && reviewedProductCount != null) {
    rawProductData.unit_count = normalizeDecimalString(reviewedProductCount, "unit_count");
    rawProductData.unit_type = row.__reviewed_catalogue_identity.unit_type;
  }
  if (rawProductData) rawProductData.gtin = null;
  const productData = rawProductData
    ? completeObject(rawProductData, PRODUCT_PLAN_VALUE_FIELDS, {
        unit_pricing_verified: false,
        nutrition_verified: false,
      })
    : null;
  const rawMappingValues = legacyMappingUpgrade
    ? {
        ...mapping,
        ...legacyMappingUpgrade.after,
        product_variant_id: legacyMappingUpgrade.controls.optioned
          ? productVariant.id
          : mapping.product_variant_id,
        external_url: mapping.external_url,
      }
    : buildRetailerProductPayload({
        row,
        retailerId: retailer?.id,
        productId: product?.id,
        productVariantId: productVariant?.planned_create ? null : productVariant?.id,
        name: required(row.product_name, "product_name", item.rowNumber),
        slug: required(row.slug, "slug", item.rowNumber),
        offerUrl: required(getRetailerProductUrl(row), "url", item.rowNumber),
        matchMethod: mapping?.match_method || (getExternalGtin(row) ? "gtin" : "slug"),
        matchConfidence: mapping?.match_confidence ?? (getExternalGtin(row) ? 100 : 90),
      });
  const mappingValues = completeObject(rawMappingValues, RETAILER_PRODUCT_PLAN_FIELDS);
  const mappingChanged = Boolean(
    mapping &&
      RETAILER_PRODUCT_PLAN_FIELDS.some(
        (field) => !valuesEqual(mapping[field], mappingValues[field])
      )
  );
  const price = positiveDecimal(required(row.price, "price", item.rowNumber), "price");
  const existingShipping = decimalOrNull(existingOffer?.shipping_cost, "existing shipping_cost");
  const incomingShipping = decimalOrNull(getInputShippingValue(row), "shipping_cost");
  const shippingCost =
    incomingShipping === null && existingOffer ? existingShipping : incomingShipping;
  const offerValues = legacyMappingUpgrade
    ? {
        ...completeObject(existingOffer, [
          "price", "shipping_cost", "total_price", "url", "in_stock", "last_checked_at",
        ]),
        ...(legacyMappingUpgrade.controls.optioned
          ? { product_variant_id: productVariant.id }
          : {}),
      }
    : {
        price,
        shipping_cost: shippingCost,
        total_price: shippingCost === null ? null : addDecimalStrings(price, shippingCost),
        url: required(getOfferUrl(row), "url", item.rowNumber),
        in_stock: parseRequiredBoolean(row.in_stock, "in_stock"),
        last_checked_at: now,
      };

  const sourceFingerprint = sourceRowFingerprint(row);
  let approval = {
    approved: false,
    approval_type: "none",
  };
  if (!product) {
    approval = {
      approved: true,
      approval_type: reviewedParentVariantCreate
        ? "reviewed_parent_variant_safe_create"
        : "safe_create",
      approved_category: productData.category,
      source_row_fingerprint: sourceFingerprint,
      canonical_name: productData.name,
      has_variant_evidence: reviewedParentVariantCreate,
      approval_fingerprint: null,
    };
    approval.approval_fingerprint = approvalFingerprint(approval);
  }

  const plan = {
    meta: {
      version: contractVersion,
      plan_kind: item.mode || "feed",
      operation_type: legacyMappingUpgrade
        ? "legacy_mapping_upgrade"
        : "standard_import",
      source_row_fingerprint: sourceFingerprint,
      plan_fingerprint: null,
    },
    product: product
      ? { action: "existing", id: product.id }
      : {
          action: reviewedParentVariantCreate ? "create_or_reuse_reviewed" : "create",
          values: productData,
        },
    product_variant: reviewedParentVariantCreate
      ? {
          action: "create_reviewed_variant",
          values: completeObject(productVariant, [
            "variant_key", "display_name", "flavour_code", "flavour_label",
            "size_value", "size_unit", "pack_count", "product_format",
          ]),
          evidence: buildVariantEvidence(row, mapping, productVariant, { contractVersion }),
        }
      : product
      ? productVariant?.planned_create
        ? {
            action: "create_variant",
            values: completeObject(productVariant, [
              "variant_key", "display_name", "flavour_code", "flavour_label",
              "size_value", "size_unit", "pack_count", "product_format",
            ]),
            evidence: buildVariantEvidence(row, mapping, productVariant, { contractVersion }),
          }
        : {
          action: "existing",
          id: productVariant.id,
          evidence: buildVariantEvidence(row, mapping, productVariant, { contractVersion }),
        }
      : {
          action: "create_default",
          evidence: reviewedTenRepsDefaultVariant
            ? {
                ...buildVariantEvidence(row, null),
                external_options: row.__reviewed_catalogue_identity
                  ? parseExternalOptions(row.external_options)
                  : {},
                flavour: null,
                size_value: null,
                size_unit: null,
              }
            : buildVariantEvidence(row, null),
        },
    retailer: retailer
      ? { action: "existing", id: retailer.id }
      : {
          action: "create",
          values: {
            name: required(row.retailer_name, "retailer_name", item.rowNumber),
            slug: slugifyRetailerName(row.retailer_name),
            website: required(row.retailer_website, "retailer_website", item.rowNumber),
          },
        },
    retailer_product: {
      action: mapping ? (mappingChanged ? "update" : "noop") : "create",
      ...(mapping ? { id: mapping.id } : {}),
      values: mappingValues,
      ...(item.sharedParentIdentityContract
        ? { identity_contract: item.sharedParentIdentityContract }
        : {}),
    },
    offer: {
      action: existingOffer
        ? legacyMappingUpgrade?.controls.optioned
          ? "identity_update"
          : (legacyMappingUpgrade || offerPlan.action === "unchanged" ? "noop" : "update")
        : "create",
      ...(existingOffer ? { id: existingOffer.id } : {}),
      values: offerValues,
    },
    price_history: {
      action: legacyMappingUpgrade
        ? "noop"
        : offerPlan.createsPriceHistory ? "create" : "noop",
    },
    approval,
    expected_state: buildExpectedImportState({ product, retailer, productVariant, mapping, existingOffer }),
  };
  if (contractVersion === "4") {
    plan.product_variant.evidence.source_captured_at = now;
    plan.product_variant.evidence.canonical_gtins = {
      product: product.gtin || null,
      variant: productVariant.gtin || null,
    };
    const review = readManualOwnerResolution(row, sourceFingerprint, {
      expectedState: plan.expected_state, product, variant: productVariant,
    });
    if (review) plan.product_variant.evidence.owner_resolutions = review;
  }
  const serialized = serializeImportPlan(plan);
  serialized.meta.plan_fingerprint = planFingerprint(serialized);
  return serializeImportPlan(serialized);
}

async function findSimilarProductConflict(row) {
  const supabase = getSupabase();
  const productData = buildProductData(row, 0, "feed");
  const normalizedName = normalizeProductName(productData.name);

  const { data, error } = await supabase
    .from("products")
    .select("id, name, brand, category, gtin, slug")
    .eq("brand", productData.brand)
    .eq("category", productData.category);

  if (error) {
    throw error;
  }

  return (
    data?.find((product) => normalizeProductName(product.name) === normalizedName) ||
    null
  );
}

function planProduct(row) {
  return {
    name: String(row.product_name || "").trim(),
    slug: String(row.slug || "").trim(),
  };
}

async function resolveFeedRow(row, rowNumber, options = {}) {
  const safeCreate = Boolean(options.safeCreate);
  let shippingNormalizedRow = row;
  let shippingInferredFromPolicy = false;
  const shippingErrors = [];
  let sourceCapturedAt;

  try {
    const shippingResult = normalizeShippingForImport(row, "feed");
    shippingNormalizedRow = shippingResult.row;
    shippingInferredFromPolicy = shippingResult.shippingInferredFromPolicy;
  } catch (error) {
    shippingErrors.push(error?.message || String(error));
  }

  try {
    sourceCapturedAt = resolveRowSourceCapturedAt(shippingNormalizedRow, {
      required:
        Boolean(options.requireSourceCapturedAt) ||
        requiresReviewedSourceCapturedAt(shippingNormalizedRow),
    });
  } catch (error) {
    shippingErrors.push(error?.message || String(error));
  }

  const validationErrors = [
    ...validateFeedRowForWrites(shippingNormalizedRow, rowNumber, { safeCreate }),
    ...shippingErrors,
  ];
  let legacyControls = null;
  try {
    legacyControls = parseLegacyMappingUpgradeControls(shippingNormalizedRow);
    if (legacyControls && options.totalRows !== 1) {
      throw new Error("legacy mapping upgrade requires exactly one input row");
    }
  } catch (error) {
    validationErrors.push(error?.message || String(error));
  }
  try {
    parseExternalOptions(shippingNormalizedRow.external_options);
  } catch (error) {
    validationErrors.push(error?.message || String(error));
  }
  const retailerName = String(shippingNormalizedRow.retailer_name || "").trim();
  const reviewedRetailerSlug = shippingNormalizedRow.__reviewed_catalogue_identity?.retailer_slug;
  const retailer = retailerName
    ? await findRetailerBySlug(feedRetailerSlug(shippingNormalizedRow))
    : null;
  if (reviewedRetailerSlug !== undefined && !retailer) {
    validationErrors.push("reviewed catalogue retailer not found");
  }
  let mapping = null;
  let product = null;
  let plannedRetailer = null;
  let plannedProduct = null;
  let existingOffer = null;
  let productVariant = null;
  let mappingResolution = {
    mapping: null,
    urlPeers: [],
    sharedParentIdentityRequired: false,
  };
  let legacyMappingUpgrade = null;
  let variantResolutionError = null;
  let reviewedParentVariantCreate = false;

  if (retailer) {
    try {
      if (legacyControls) {
        mapping = await findRetailerMappingById(legacyControls.mappingId);
      } else {
        mappingResolution = await resolveRetailerMappingIdentity(
          retailer.id,
          shippingNormalizedRow
        );
        mapping = mappingResolution.mapping;
        if (mapping) {
          validateExistingRetailerMappingIdentity(
            shippingNormalizedRow,
            mapping
          );
        }
      }
      if (legacyControls && mapping.retailer_id !== retailer.id) {
        throw new Error("legacy mapping upgrade retailer_id mismatch");
      }
    } catch (error) {
      validationErrors.push(error?.message || String(error));
    }

    if (mapping) {
      product = await findProductById(mapping.product_id);
      if (!product) {
        validationErrors.push("retailer product mapping has missing canonical product");
      }
    }
  }

  if (!product && String(shippingNormalizedRow.slug || "").trim()) {
    product = await findProductForFeedRow(shippingNormalizedRow);
  }

  if (mapping && product && mapping.product_id !== product.id) {
    validationErrors.push("retailer product mapping has conflicting canonical product");
  }

  if (validationErrors.length === 0 && product?.id) {
    if (product.is_active === false || product.merged_into_product_id != null) {
      validationErrors.push("canonical product is inactive or merged");
    }
    const reviewed = shippingNormalizedRow.__reviewed_catalogue_identity;
    if (
      reviewed?.contract === "reviewed-catalogue-package-v2" &&
      ["create_reviewed_product_variant", "create_product_with_default_variant"].includes(reviewed.action)
    ) {
      validationErrors.push("reviewed catalogue new product identity collision: use an explicit existing product plan");
    }
  }

  if (
    safeCreate &&
    validationErrors.length === 0 &&
    product?.id &&
    !mapping &&
    mappingResolution.sharedParentIdentityRequired &&
    shippingNormalizedRow.__reviewed_predators_new_product_identity?.post_create_sibling
  ) {
    try {
      const reviewed = shippingNormalizedRow.__reviewed_predators_new_product_identity;
      const evidence = collectCanonicalVariantEvidence(shippingNormalizedRow);
      assertReviewedParentVariantPolicy(shippingNormalizedRow, rowNumber, evidence);
      const isV3Remaining =
        reviewed.contract === PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.kind;
      if (isV3Remaining) {
        const anchorReviewRow = new Map([[6, 5], [8, 7], [9, 7]]).get(Number(reviewed.review_row));
        const anchorReviewed = PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_V3.rows.find(
          (entry) => entry.review_row === anchorReviewRow
        );
        if (
          !anchorReviewed ||
          product.name !== shippingNormalizedRow.product_name ||
          product.slug !== shippingNormalizedRow.slug ||
          product.brand !== shippingNormalizedRow.brand ||
          product.category !== shippingNormalizedRow.category ||
          product.product_format !== shippingNormalizedRow.product_format ||
          product.is_active !== true ||
          product.merged_into_product_id != null ||
          mappingResolution.urlPeers.length !== 1
        ) {
          throw new Error("reviewed Predators Gear v3 sibling canonical parent mismatch");
        }
        const anchorPeer = mappingResolution.urlPeers[0];
        if (
          Number(anchorPeer.product_id) !== Number(product.id) ||
          String(anchorPeer.external_product_id) !== String(anchorReviewed.external_product_id) ||
          String(anchorPeer.external_variant_id) !== String(anchorReviewed.external_variant_id) ||
          String(anchorPeer.external_gtin) !== String(anchorReviewed.external_gtin) ||
          anchorPeer.external_url !== anchorReviewed.source_url
        ) {
          throw new Error("reviewed Predators Gear v3 sibling anchor mapping mismatch");
        }
        const anchor = await fetchProductVariantById(anchorPeer.product_variant_id);
        if (
          !anchor ||
          Number(anchor.product_id) !== Number(product.id) ||
          anchor.is_active !== true ||
          anchor.is_default !== false ||
          normalizeFlavour(anchor.flavour_code || anchor.flavour_label) !==
            normalizeFlavour(anchorReviewed.flavour) ||
          normalizeDecimalString(anchor.size_value, "size_value") !==
            normalizeDecimalString(anchorReviewed.size, "size_value") ||
          anchor.size_unit !== anchorReviewed.size_unit
        ) {
          throw new Error("reviewed Predators Gear v3 sibling anchor variant mismatch");
        }
      } else {
        const siblingProfile = PREDATORS_GEAR_REVIEWED_NEW_PRODUCTS_POST_CREATE_SIBLING;
        if (
          Number(product.id) !== Number(siblingProfile.existing_product_id) ||
          product.name !== shippingNormalizedRow.product_name ||
          product.slug !== shippingNormalizedRow.slug ||
          product.brand !== shippingNormalizedRow.brand ||
          product.category !== shippingNormalizedRow.category ||
          product.product_format !== shippingNormalizedRow.product_format
        ) {
          throw new Error("reviewed Predators Gear sibling canonical parent mismatch");
        }
        const anchor = await fetchProductVariantById(siblingProfile.existing_anchor_variant_id);
        if (
          !anchor ||
          Number(anchor.product_id) !== Number(product.id) ||
          anchor.is_active !== true ||
          anchor.is_default !== false ||
          normalizeFlavour(anchor.flavour_code || anchor.flavour_label) !== "cherry" ||
          normalizeDecimalString(anchor.size_value, "size_value") !== "316" ||
          anchor.size_unit !== "g"
        ) {
          throw new Error("reviewed Predators Gear sibling anchor variant mismatch");
        }
        if (![2, 3].includes(Number(reviewed.review_row))) {
          throw new Error("reviewed Predators Gear sibling review row mismatch");
        }
      }
      const skuPeer = await findRetailerMappingBySku(
        retailer.id,
        shippingNormalizedRow.external_sku
      );
      if (skuPeer) {
        throw new Error("reviewed parent explicit-variant SKU conflict");
      }
      const gtinPeer = await findExternalGtinPeer(
        retailer.id,
        getExternalGtin(shippingNormalizedRow),
        optionalIdentifier(shippingNormalizedRow.external_variant_id)
      );
      if (gtinPeer) {
        throw new Error("reviewed parent explicit-variant GTIN conflict");
      }
      const planned = planReviewedParentVariant(shippingNormalizedRow, rowNumber, evidence);
      plannedProduct = planned.product;
      productVariant = planned.variant;
      reviewedParentVariantCreate = true;
      product = null;
    } catch (error) {
      variantResolutionError = error?.message || String(error);
    }
  }

  if (
    safeCreate &&
    validationErrors.length === 0 &&
    product?.id &&
    !mapping &&
    mappingResolution.sharedParentIdentityRequired &&
    shippingNormalizedRow.__reviewed_predators_new_product_identity?.cm3_missing_variant
  ) {
    try {
      const reviewed = shippingNormalizedRow.__reviewed_predators_new_product_identity;
      const reviewedRow =
        PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANT_ROWS.get(
          optionalIdentifier(shippingNormalizedRow.external_variant_id)
        );
      const reviewedProduct =
        PREDATORS_GEAR_REVIEWED_CM3_MISSING_VARIANTS_V1.existing_products.find(
          (entry) => Number(entry.product_id) === Number(reviewed.target_product_id)
        );
      if (!reviewedRow || !reviewedProduct) {
        throw new Error("reviewed Predators Gear CM3 identity is outside the approved profile");
      }
      if (
        Number(reviewedRow.target_product_id) !== Number(product.id) ||
        Number(reviewedProduct.product_id) !== Number(product.id) ||
        product.name !== reviewedProduct.name ||
        product.slug !== reviewedProduct.slug ||
        product.brand !== reviewedProduct.brand ||
        product.category !== reviewedProduct.category ||
        product.product_format !== reviewedProduct.product_format ||
        product.is_active !== true ||
        product.merged_into_product_id != null
      ) {
        throw new Error("reviewed Predators Gear CM3 canonical product mismatch");
      }
      for (const anchorVariantId of reviewedProduct.required_anchor_variant_ids) {
        const anchor = await fetchProductVariantById(anchorVariantId);
        if (
          !anchor ||
          Number(anchor.product_id) !== Number(product.id) ||
          anchor.is_active !== true
        ) {
          throw new Error("reviewed Predators Gear CM3 anchor variant mismatch");
        }
      }
      const allowedExistingPeers = [
        PREDATORS_GEAR_REVIEWED_CROSS_PRODUCT_PARENT_CM3.required_anchor,
        ...PREDATORS_GEAR_REVIEWED_CROSS_PRODUCT_PARENT_CM3.rows,
      ];
      const parentPeers = await findRetailerIdentityPeers(
        retailer.id,
        "external_product_id",
        optionalIdentifier(shippingNormalizedRow.external_product_id)
      );
      const peerAllowed = (peer) => allowedExistingPeers.some((entry) =>
        String(entry.product_id) === String(peer.product_id) &&
        String(entry.product_variant_id) === String(peer.product_variant_id) &&
        entry.external_product_id === String(peer.external_product_id) &&
        entry.external_variant_id === String(peer.external_variant_id) &&
        entry.external_url === peer.external_url &&
        valuesEqual(entry.external_options, peer.external_options)
      );
      if (
        parentPeers.length !== allowedExistingPeers.length ||
        !parentPeers.every(peerAllowed)
      ) {
        throw new Error("reviewed Predators Gear CM3 existing parent cohort mismatch");
      }
      const evidence = collectCanonicalVariantEvidence(shippingNormalizedRow);
      assertReviewedParentVariantPolicy(shippingNormalizedRow, rowNumber, evidence);
      const skuPeer = await findRetailerMappingBySku(
        retailer.id,
        shippingNormalizedRow.external_sku
      );
      if (skuPeer) {
        throw new Error("reviewed parent explicit-variant SKU conflict");
      }
      const gtinPeer = await findExternalGtinPeer(
        retailer.id,
        getExternalGtin(shippingNormalizedRow),
        optionalIdentifier(shippingNormalizedRow.external_variant_id)
      );
      if (gtinPeer) {
        throw new Error("reviewed parent explicit-variant GTIN conflict");
      }
      const planned = planReviewedParentVariant(shippingNormalizedRow, rowNumber, evidence);
      productVariant = {
        ...planned.variant,
        product_id: product.id,
        reviewed_parent_variant_create: false,
      };
    } catch (error) {
      variantResolutionError = error?.message || String(error);
    }
  }

  const genericReviewedExistingVariant =
    shippingNormalizedRow.__reviewed_catalogue_identity?.action ===
      "map_existing_variant"
      ? shippingNormalizedRow.__reviewed_catalogue_identity
      : null;
  if (
    validationErrors.length === 0 &&
    product?.id &&
    !productVariant &&
    genericReviewedExistingVariant
  ) {
    try {
      if (String(product.id) !== String(genericReviewedExistingVariant.product_id)) {
        throw new Error("reviewed catalogue product target mismatch");
      }
      const reviewedVariant = await fetchProductVariantById(
        genericReviewedExistingVariant.product_variant_id
      );
      if (
        !reviewedVariant ||
        reviewedVariant.is_active === false ||
        String(reviewedVariant.product_id) !== String(product.id)
      ) {
        throw new Error("reviewed catalogue variant target mismatch");
      }
      productVariant = reviewedVariant;
    } catch (error) {
      variantResolutionError = error?.message || String(error);
    }
  }

  if (validationErrors.length === 0 && product?.id && !productVariant) {
    try {
      productVariant = await resolveCanonicalProductVariant(
        shippingNormalizedRow,
        product.id,
        mapping,
        {
          legacyMappingUpgrade: legacyControls || false,
          allowMissingVariantCreate: Boolean(safeCreate && !legacyControls),
          product,
          rowNumber,
        }
      );
    } catch (error) {
      variantResolutionError = error?.message || String(error);
    }
  }

  if (
    validationErrors.length === 0 &&
    !variantResolutionError &&
    retailer?.id &&
    product?.id &&
    productVariant &&
    !mapping &&
    !legacyControls &&
    mappingResolution.sharedParentIdentityRequired
  ) {
    try {
      await validateNewRetailerMappingIdentity({
        row: shippingNormalizedRow,
        retailer,
        product,
        productVariant,
        urlPeers: mappingResolution.urlPeers,
      });
    } catch (error) {
      validationErrors.push(error?.message || String(error));
    }
  }

  if (safeCreate && validationErrors.length === 0 && !product) {
    validationErrors.push(
      ...validateSafeCreateCanonicalAvailability(shippingNormalizedRow)
    );
    try {
      const evidence = collectCanonicalVariantEvidence(shippingNormalizedRow);
      if (evidence.discriminatingSupplied) {
        assertReviewedParentVariantPolicy(shippingNormalizedRow, rowNumber, evidence);
        if (!retailer?.id) {
          throw new Error("reviewed parent explicit-variant requires existing active retailer");
        }
        const skuPeer = await findRetailerMappingBySku(retailer.id, shippingNormalizedRow.external_sku);
        if (
          skuPeer &&
          String(skuPeer.external_variant_id || "") !==
            String(optionalIdentifier(shippingNormalizedRow.external_variant_id) || "")
        ) {
          throw new Error("reviewed parent explicit-variant SKU conflict");
        }
        const gtinPeer = await findExternalGtinPeer(
          retailer.id,
          getExternalGtin(shippingNormalizedRow),
          optionalIdentifier(shippingNormalizedRow.external_variant_id)
        );
        if (gtinPeer) {
          throw new Error("reviewed parent explicit-variant GTIN conflict");
        }
        if (
          (shippingNormalizedRow.__reviewed_catalogue_identity || shippingNormalizedRow.__reviewed_10reps_new_product_identity)?.action !==
          "create_product_with_default_variant"
        ) {
          const planned = planReviewedParentVariant(shippingNormalizedRow, rowNumber, evidence);
          plannedProduct = planned.product;
          productVariant = planned.variant;
          reviewedParentVariantCreate = true;
        }
      }
    } catch (error) {
      variantResolutionError = error?.message || String(error);
    }
  }

  if (safeCreate && validationErrors.length === 0) {
    if (!retailer) {
      plannedRetailer = planRetailer(shippingNormalizedRow);
    }

    if (!product) {
      plannedProduct = plannedProduct || planProduct(shippingNormalizedRow);

      if (
        !reviewedParentVariantCreate &&
        !isSafeCreateRowAmbiguous(shippingNormalizedRow)
      ) {
        const conflict = await findSimilarProductConflict(shippingNormalizedRow);

        if (conflict) {
          validationErrors.push(
            `possible duplicate product found: may match product ID ${conflict.id} "${conflict.name}"`
          );
        }
      }
    }
  }

  if (
    validationErrors.length === 0 &&
    !variantResolutionError &&
    retailer?.id &&
    product?.id
  ) {
    if (legacyControls) {
      try {
        legacyMappingUpgrade = await validateLegacyMappingUpgrade({
          row: shippingNormalizedRow,
          controls: legacyControls,
          retailer,
          product,
          mapping,
          productVariant,
        });
        existingOffer = legacyMappingUpgrade.offer;
      } catch (error) {
        validationErrors.push(error?.message || String(error));
      }
    } else {
      existingOffer = await findExistingOfferForPreflight(mapping?.id);
    }
  }

  const offerPlan =
    validationErrors.length === 0 && !variantResolutionError
      ? buildOfferPlan(shippingNormalizedRow, existingOffer, {
          allowLegacyNullTotalNoop: Boolean(legacyMappingUpgrade),
        })
      : null;

  const resolved = {
    row: shippingNormalizedRow,
    rowNumber,
    retailer,
    product,
    mapping,
    plannedRetailer,
    plannedProduct,
    existingOffer,
    productVariant,
    variantResolutionError,
    reviewedParentVariantCreate,
    offerPlan,
    validationErrors,
    shippingInferredFromPolicy,
    mode: "feed",
    sourceCapturedAt,
    legacyMappingUpgrade,
    sharedParentUrlPeers: mappingResolution.urlPeers,
    sharedParentIdentityRequired:
      mappingResolution.sharedParentIdentityRequired,
    sharedParentCanonicalProductScoped: Boolean(
      shippingNormalizedRow.__reviewed_predators_new_product_identity
        ?.cm3_missing_variant
    ),
  };

  return resolved;
}

function addBatchIdentityCollisionErrors(resolvedRows) {
  const groups = new Map();
  const sharedUrlGroups = new Map();
  const add = (kind, key, item) => {
    if (!key) return;
    const groupKey = `${kind}:${key}`;
    if (!groups.has(groupKey)) groups.set(groupKey, { kind, items: [] });
    groups.get(groupKey).items.push(item);
  };

  for (const item of resolvedRows) {
    const retailerId = item.retailer?.id;
    const externalVariantId = optionalIdentifier(item.row.external_variant_id);
    if (
      !retailerId ||
      !externalVariantId ||
      item.mapping ||
      !item.sharedParentIdentityRequired
    ) continue;
    const sku = optionalIdentifier(item.row.external_sku);
    const gtin = getExternalGtin(item.row);
    const externalProductId = optionalIdentifier(item.row.external_product_id);
    const sharedUrlKey = `${retailerId}|${required(
      getRetailerProductUrl(item.row),
      "url",
      item.rowNumber
    )}`;
    if (!sharedUrlGroups.has(sharedUrlKey)) sharedUrlGroups.set(sharedUrlKey, []);
    sharedUrlGroups.get(sharedUrlKey).push(item);
    let options = null;
    try {
      options = exactSourceOptions(item.row);
    } catch {
      continue;
    }
    const canonicalVariantId = item.productVariant?.id;
    add("external SKU", sku ? `${retailerId}|${sku}` : null, item);
    add("external GTIN", gtin ? `${retailerId}|${gtin}` : null, item);
    add(
      "exact option tuple",
      externalProductId && options
        ? `${retailerId}|${externalProductId}|${canonicalJson(options)}`
        : null,
      item
    );
    add(
      "canonical variant",
      canonicalVariantId ? `${retailerId}|${canonicalVariantId}` : null,
      item
    );
  }

  for (const items of sharedUrlGroups.values()) {
    const externalProductIds = new Set(
      items.map((item) => optionalIdentifier(item.row.external_product_id))
    );
    if (items.length < 2 || externalProductIds.size < 2) continue;
    for (const item of items) {
      item.validationErrors.push(
        "batch shared parent URL external product ID drift"
      );
    }
  }

  for (const { kind, items } of groups.values()) {
    const externalVariantIds = new Set(
      items.map((item) => optionalIdentifier(item.row.external_variant_id))
    );
    if (items.length < 2 || externalVariantIds.size < 2) continue;
    for (const item of items) {
      item.validationErrors.push(
        `batch source identity ${kind} collision across distinct external variant IDs`
      );
    }
  }
}

async function preflightFeedRows(rows, options = {}) {
  const resolvedRows = [];
  const requireSourceCapturedAt =
    Boolean(options.requireSourceCapturedAt) ||
    rows.some(requiresReviewedSourceCapturedAt);

  for (let index = 0; index < rows.length; index += 1) {
    resolvedRows.push(await resolveFeedRow(rows[index], index + 2, {
      ...options,
      requireSourceCapturedAt,
      totalRows: rows.length,
    }));
  }

  addBatchIdentityCollisionErrors(resolvedRows);
  return analyzeFeedRows(resolvedRows, {
    ...options,
    planBuilder: buildAtomicImportPlan,
    prepareApprovedRows: attachSharedParentIdentityContracts,
  });
}

const MANUAL_DRY_RUN_RETAILER_READS = Symbol("manual dry-run retailer reads");

function createManualDryRunPlanner() {
  const options = { mode: "manual", dryRun: true, [MANUAL_DRY_RUN_RETAILER_READS]: new Map() };
  return (rows) => runImportRows(rows, options);
}

async function resolveManualImportPlan(row, rowNumber, options = {}) {
  const validationErrors = validateFeedRowForWrites(row, rowNumber, {
    safeCreate: false,
  });
  try {
    parseExternalOptions(row.external_options);
    collectCanonicalVariantEvidence(row, options);
  } catch (error) {
    validationErrors.push(error?.message || String(error));
  }
  if (validationErrors.length > 0) {
    throw new Error(validationErrors.join("; "));
  }

  const retailerSlug = slugifyRetailerName(required(row.retailer_name, "retailer_name", rowNumber));
  const retailerReads = options[MANUAL_DRY_RUN_RETAILER_READS];
  let retailer = retailerReads?.get(retailerSlug);
  if (!retailer) {
    retailer = await findRetailerBySlug(retailerSlug);
    if (retailer) retailerReads?.set(retailerSlug, retailer);
  }
  let mapping = null;
  let product = null;
  let mappingResolution = {
    mapping: null,
    urlPeers: [],
    sharedParentIdentityRequired: false,
  };

  if (retailer) {
    mappingResolution = await resolveRetailerMappingIdentity(retailer.id, row);
    mapping = mappingResolution.mapping;
    if (mapping) validateExistingRetailerMappingIdentity(row, mapping);
    if (mapping) product = await findProductById(mapping.product_id);
  }
  if (!product) product = await findProductForFeedRow(row);

  if (!product) {
    throw new Error(
      `Row ${rowNumber}: manual import requires an existing canonical product; use approved safe-create or create the product manually`
    );
  }
  const productVariant = await resolveCanonicalProductVariant(row, product.id, mapping, { ...options, product });
  if (
    !mapping &&
    retailer &&
    (mappingResolution.sharedParentIdentityRequired || String(options.contractVersion) === "4")
  ) {
    await validateNewRetailerMappingIdentity({
      row,
      retailer,
      product,
      productVariant,
      urlPeers: mappingResolution.urlPeers,
      contractVersion: options.contractVersion,
    });
  }

  const existingOffer = product && retailer
    ? await findExistingOfferForPreflight(mapping?.id)
    : null;
  const offerPlan = buildOfferPlan(row, existingOffer);
  const resolved = {
    row,
    rowNumber,
    retailer,
    product,
    mapping,
    productVariant,
    existingOffer,
    offerPlan,
    mode: "manual",
    contractVersion: options.contractVersion,
  };
  resolved.importPlan = buildAtomicImportPlan(resolved);
  return resolved;
}

function verifyOptionalSourceFile(loaded, sourcePath) {
  if (!sourcePath) return;
  const resolved = path.resolve(sourcePath);
  if (!fs.existsSync(resolved)) throw new Error(`Source file not found: ${resolved}`);
  if (sha256Bytes(fs.readFileSync(resolved)) !== loaded.artifact.source_file_sha256) {
    throw new Error("Source file SHA-256 does not match the dry-run artifact");
  }
}

function assertRpcMetadata(result, entry, loaded) {
  const expected = {
    artifact_sha256: loaded.artifactSha256,
    source_row_fingerprint: entry.source_row_fingerprint,
    plan_fingerprint: entry.plan_fingerprint,
    retailer_id: entry.retailer_id,
    plan_kind: entry.plan_kind,
    run_id: loaded.artifact.run_id,
  };
  for (const [field, value] of Object.entries(expected)) {
    if ((result?.[field] ?? null) !== (value ?? null)) {
      throw new Error(`Approval ledger ${field} does not match the dry-run artifact`);
    }
  }
}

function sealedArtifactsServiceFor(client) {
  return createSealedArtifactsService(createSupabaseSealedArtifactAdapters(client));
}

async function guardLoadedPlanMutation(loaded, supabaseClient, options, mutation) {
  return guardDependentMutation({
    artifact: loaded.artifact,
    exactBytes: loaded.artifactBytes,
    expectedArtifactKind: "APPROVED_PLAN",
    expectedEnvironment: options.expectedDurableEnvironment,
    serviceFactory: options.sealedArtifactsServiceFactory || (() => sealedArtifactsServiceFor(supabaseClient)),
    mutation,
  });
}

async function approveArtifactPlan(options = {}) {
  const supabase = getSupabase();
  if (typeof supabase.rpc !== "function") {
    throw new Error("Atomic product import RPC is unavailable");
  }
  const loaded = loadDryRunArtifact(options.artifactPath);
  verifyOptionalSourceFile(loaded, options.sourcePath);
  const entry = selectArtifactPlan(loaded, options.planFingerprint);
  assertCataloguePolicyAllowsPlan(entry.resolved_plan, loaded.artifact.source_rows.find(row =>
    row.source_row_fingerprint === entry.source_row_fingerprint)?.normalized_source_row);
  const approvalExpiresAt = entry.operation_type === "reviewed_variant_create_rebind_offer_update"
    ? entry.resolved_plan.meta.expires_at
    : options.approvalExpiresAt;
  const args = {
    p_plan: entry.resolved_plan,
    p_artifact_sha256: loaded.artifactSha256,
    p_run_id: loaded.artifact.run_id,
    p_source: String(options.approvalSource || "supplementscout_importer"),
    ...(approvalExpiresAt ? { p_expires_at: approvalExpiresAt } : {}),
  };
  const { data, error } = await guardLoadedPlanMutation(loaded, supabase, options, () => (
    supabase.rpc("approve_product_import_plan", args)
  ));
  if (error) throw error;
  assertRpcMetadata(data, entry, loaded);
  return {
    approvalId: data.approval_id,
    expiresAt: data.expires_at,
    artifactSha256: data.artifact_sha256,
    sourceRowFingerprint: data.source_row_fingerprint,
    planFingerprint: data.plan_fingerprint,
    retailerId: data.retailer_id,
    planKind: data.plan_kind,
    runId: data.run_id,
  };
}

async function applyArtifactPlan(options = {}) {
  if (!options.pilotApply) throw new Error("Artifact apply requires pilotApply=true");
  const approvalId = String(options.approvalId || "").trim();
  if (!approvalId || options.approvalIds !== undefined) {
    throw new Error("Pilot apply requires exactly one approval ID, not an array");
  }
  const supabase = getSupabase();
  if (typeof supabase.rpc !== "function") throw new Error("Atomic product import RPC is unavailable");
  const loaded = loadDryRunArtifact(options.artifactPath);
  verifyOptionalSourceFile(loaded, options.sourcePath);
  const entry = selectArtifactPlan(loaded, options.planFingerprint);
  assertCataloguePolicyAllowsPlan(entry.resolved_plan, loaded.artifact.source_rows.find(row =>
    row.source_row_fingerprint === entry.source_row_fingerprint)?.normalized_source_row);
  const { data, error } = await guardLoadedPlanMutation(loaded, supabase, options, () => (
    supabase.rpc("apply_approved_product_import_plan", {
      p_approval_id: approvalId,
      p_artifact_sha256: loaded.artifactSha256,
      p_plan_fingerprint: entry.plan_fingerprint,
      p_source_row_fingerprint: entry.source_row_fingerprint,
      p_retailer_id: entry.retailer_id,
      p_plan_kind: entry.plan_kind,
      p_run_id: loaded.artifact.run_id,
    })
  ));
  if (error) throw error;
  assertRpcMetadata(data, entry, loaded);
  const successfulRow = {
    rowNumber: entry.row_number,
    approvalId,
    artifactSha256: loaded.artifactSha256,
    sourceRowFingerprint: entry.source_row_fingerprint,
    planFingerprint: entry.plan_fingerprint,
    consumedAt: data.consumed_at,
  };
  return {
    successful: 1,
    failed: 0,
    skipped: 0,
    approvalId,
    artifactSha256: loaded.artifactSha256,
    sourceRowFingerprint: entry.source_row_fingerprint,
    planFingerprint: entry.plan_fingerprint,
    consumedAt: data.consumed_at,
    successfulRows: [successfulRow],
    failedRows: [],
    blockedRows: [],
    rpcResult: data,
  };
}

function buildRowLevelOfferResults(report) {
  return report.approvedRows.map((item) => ({
    rowNumber: item.rowNumber,
    slug: String(item.row.slug || "").trim(),
    offerAction: item.offerPlan.action,
  }));
}

async function runImportRows(rows, options = {}) {
  const mode = options.mode || "manual";
  const dryRun = Boolean(options.dryRun);
  const safeCreate = Boolean(options.safeCreate);
  validatePilotApply(rows, options);

  if (mode === "feed" && !options.rowsAlreadyNormalized) {
    rows = normalizeCanonicalRetailerFeedRows(rows, {
      safeCreate,
      sourceFileSha256: options.sourceFileSha256,
      reviewedCatalogueProfile: options.reviewedCatalogueProfile,
    });
  }

  if (mode === "feed") {
    const requireSourceCapturedAt =
      Boolean(options.requireSourceCapturedAt) ||
      rows.some(requiresReviewedSourceCapturedAt);
    const report = await preflightFeedRows(rows, {
      safeCreate,
      requireSourceCapturedAt,
    });

    console.log(formatPreflightReport(report));

    if (dryRun) {
      console.log("Dry run: no database writes performed.");
      return {
        successful: 0,
        failed: 0,
        planned: report.approvedRows.length,
        skipped: rows.length - report.approvedRows.length,
        report,
        rowLevelOffers: buildRowLevelOfferResults(report),
        successfulRows: [],
        failedRows: [],
        blockedRows: report.blockedRows,
      };
    }

    throw new Error("CSV-based writes are disabled; use a verified dry-run artifact");
  }

  const approvedRows = [];
  const blockedRows = [];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const rowNumber = index + 2;

    try {
      approvedRows.push(await resolveManualImportPlan(row, rowNumber, options));
    } catch (error) {
      blockedRows.push({
        rowNumber,
        productName: String(row.product_name || "").trim(),
        reason: error?.message || String(error),
        block_reason: error?.message || String(error),
        context: {
          rowNumber,
          productName: String(row.product_name || "").trim(),
          slug: String(row.slug || "").trim() || null,
          external_product_id: optionalIdentifier(row.external_product_id),
          external_variant_id: optionalIdentifier(row.external_variant_id),
          external_url: getRetailerProductUrl(row) || null,
        },
      });
    }
  }

  const report = { approvedRows, blockedRows };
  if (dryRun) {
    console.log("Dry run: no database writes performed.");
    return {
      successful: 0,
      failed: 0,
      planned: approvedRows.length,
      skipped: blockedRows.length,
      report,
      successfulRows: [],
      failedRows: [],
      blockedRows,
    };
  }

  throw new Error("CSV-based writes are disabled; use a verified dry-run artifact");
}

function parseArgs(argv) {
  const options = {
    mode: "manual",
    dryRun: false,
    safeCreate: false,
    pilotApply: false,
    approvePlan: false,
    approvalId: null,
    artifactPath: null,
    planFingerprint: null,
    csvProvided: false,
    csvPath: path.join(process.cwd(), "products-import.csv"),
    reviewedManifestPath: null,
    reviewedManifestSha256: null,
    reviewedProfileId: null,
    reviewedTarget: null,
  };

  for (const arg of argv) {
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--safe-create") {
      options.safeCreate = true;
    } else if (arg === "--pilot-apply") {
      options.pilotApply = true;
    } else if (arg === "--approve-plan") {
      options.approvePlan = true;
    } else if (arg.startsWith("--approval-id=")) {
      if (options.approvalId) throw new Error("Only one --approval-id is allowed");
      options.approvalId = arg.slice("--approval-id=".length);
    } else if (arg.startsWith("--artifact=")) {
      options.artifactPath = path.resolve(process.cwd(), arg.slice("--artifact=".length));
    } else if (arg.startsWith("--plan-fingerprint=")) {
      options.planFingerprint = arg.slice("--plan-fingerprint=".length).toLowerCase();
    } else if (arg === "--mode=feed") {
      options.mode = "feed";
    } else if (arg === "--mode=manual") {
      options.mode = "manual";
    } else if (arg.startsWith("--mode=")) {
      throw new Error(`Unsupported import mode: ${arg.slice("--mode=".length)}`);
    } else if (arg.startsWith("--contract-version=")) {
      if (options.contractVersion) throw new Error("Only one --contract-version is allowed");
      options.contractVersion = arg.slice("--contract-version=".length);
      if (!["2", "4"].includes(options.contractVersion)) throw new Error("Unsupported import contract version");
    } else if (arg.startsWith("--csv=")) {
      options.csvPath = path.resolve(process.cwd(), arg.slice("--csv=".length));
      options.csvProvided = true;
    } else if (arg.startsWith("--reviewed-shopify-snapshot=")) {
      if (options.reviewedShopifySnapshot) throw new Error("Only one reviewed Shopify snapshot is allowed");
      options.reviewedShopifySnapshot = path.resolve(arg.slice("--reviewed-shopify-snapshot=".length));
    } else if (arg.startsWith("--reviewed-manifest=")) {
      options.reviewedManifestPath = arg.slice("--reviewed-manifest=".length).replaceAll("\\", "/");
    } else if (arg.startsWith("--reviewed-manifest-sha256=")) {
      options.reviewedManifestSha256 = arg.slice("--reviewed-manifest-sha256=".length).toLowerCase();
    } else if (arg.startsWith("--reviewed-profile=")) {
      options.reviewedProfileId = arg.slice("--reviewed-profile=".length);
    } else if (arg.startsWith("--target=")) {
      if (options.reviewedTarget) throw new Error("Only one --target is allowed");
      options.reviewedTarget = arg.slice("--target=".length).toLowerCase();
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (options.contractVersion === "4" && (options.mode !== "manual" || !options.dryRun || options.safeCreate ||
    options.pilotApply || options.approvePlan || options.approvalId || options.artifactPath)) {
    throw new Error("Contract v4 CLI is restricted to an explicit manual CSV dry-run");
  }
  if (options.safeCreate && options.mode !== "feed") {
    throw new Error("--safe-create is only supported with --mode=feed");
  }
  if (options.pilotApply && options.dryRun) {
    throw new Error("--pilot-apply cannot be combined with --dry-run");
  }
  if (options.approvePlan && (options.dryRun || options.pilotApply)) {
    throw new Error("--approve-plan is a separate step and cannot be combined with dry-run or pilot apply");
  }
  if ((options.approvePlan || options.pilotApply) && (!options.artifactPath || !options.planFingerprint)) {
    throw new Error("Approval and pilot apply require --artifact and --plan-fingerprint");
  }
  if (options.approvePlan && options.approvalId) {
    throw new Error("Plan approval cannot consume an approval ID");
  }
  if (options.pilotApply && !options.approvalId) {
    throw new Error("Pilot apply requires exactly one --approval-id");
  }
  if (options.dryRun && options.approvalId) {
    throw new Error("Dry run cannot consume an approval ID");
  }
  const reviewedArguments = [options.reviewedManifestPath, options.reviewedManifestSha256, options.reviewedProfileId].filter(Boolean).length;
  if (reviewedArguments !== 0 && reviewedArguments !== 3) {
    throw new Error("Reviewed catalogue dry-run requires manifest, manifest SHA-256 and profile");
  }
  if (reviewedArguments === 3 && (!options.dryRun || options.mode !== "feed" || !options.safeCreate)) {
    throw new Error("Reviewed catalogue manifest is supported only for feed safe-create dry-runs");
  }
  if (options.reviewedTarget && !["staging", "production"].includes(options.reviewedTarget)) {
    throw new Error("Reviewed catalogue target must be staging or production");
  }
  if (options.reviewedShopifySnapshot && (reviewedArguments !== 3 || !options.reviewedTarget)) {
    throw new Error("Reviewed Shopify snapshot requires a targeted reviewed catalogue dry-run");
  }
  if (options.reviewedTarget && reviewedArguments !== 3) {
    throw new Error("--target is supported only for reviewed catalogue dry-runs");
  }

  return options;
}

async function runReviewedBoundedImport(rows, options, reviewedCatalogueProfile) {
  if (!options.reviewedTarget) throw new Error("Reviewed catalogue V2/V3 requires --target=staging or --target=production");
  assertManifestTarget(reviewedCatalogueProfile.manifest, options.reviewedTarget);
  const contract = targetContract(options.reviewedTarget, "validator");
  const connectionString = parseCredential(
    options.reviewedTarget,
    "validator",
    fs.readFileSync(contract.credentialPath, "utf8"),
  );
  const client = new Client(clientConfig(options.reviewedTarget, "validator", connectionString, {
    applicationName: `reviewed-catalogue-import-${options.reviewedTarget}-validator`,
  }));
  await client.connect();
  try {
    return await roleTransaction(client, options.reviewedTarget, "validator", async connection => {
      const snapshotBytes = options.reviewedShopifySnapshot && fs.readFileSync(options.reviewedShopifySnapshot);
      const normalizedRows = normalizeCanonicalRetailerFeedRows(rows, {
        reviewedShopifySource: snapshotBytes && { snapshot: JSON.parse(snapshotBytes), sha256: sha256Bytes(snapshotBytes) },
        safeCreate: options.safeCreate,
        sourceFileSha256: options.sourceFileSha256,
        reviewedCatalogueProfile,
      });
      const request = buildStateRequest(reviewedCatalogueProfile.manifest, normalizedRows, {
        directUrl: row => getDirectRetailerProductUrl(row) || getRetailerProductUrl(row),
        externalGtin: getExternalGtin,
        productData: row => buildProductData(row, 0, "feed"),
        productGtin: row => getProductLevelGtin(row, "feed"),
        productNameKey: normalizeProductName,
      });
      const state = await readState(connection, request);
      const previous = supabase;
      supabase = createStateClient(state);
      try {
        const result = await runImportRows(normalizedRows, { ...options, rowsAlreadyNormalized: true });
        await validatePlans(connection, result.report.approvedRows, {
          manifest: reviewedCatalogueProfile.manifest,
          profile: reviewedCatalogueProfile.profile,
          artifact: reviewedCatalogueProfile.artifact,
          manifestSha256: options.reviewedManifestSha256,
        });
        return result;
      } finally {
        supabase = previous;
      }
    }, { readOnly: true });
  } finally {
    await client.end().catch(() => {});
  }
}

function validatePilotApply(rows, options) {
  if (options.dryRun) {
    if (options.approvalId || options.approvalIds) throw new Error("Dry run cannot consume an approval ID");
    return;
  }
  throw new Error("Database writes require the dry-run artifact approval workflow");
}

async function runImport(options = parseArgs(process.argv.slice(2))) {
  if (options.approvePlan) {
    const result = await approveArtifactPlan({
      ...options,
      sourcePath: options.csvProvided ? options.csvPath : null,
    });
    console.log(`Approval ID: ${result.approvalId}`);
    console.log(`Expires at: ${result.expiresAt}`);
    console.log(`Artifact SHA-256: ${result.artifactSha256}`);
    console.log(`Plan fingerprint: ${result.planFingerprint}`);
    console.log(`Source row fingerprint: ${result.sourceRowFingerprint}`);
    console.log(`Retailer ID: ${result.retailerId ?? "null"}`);
    console.log(`Plan kind: ${result.planKind}`);
    return result;
  }
  if (options.pilotApply) {
    const result = await applyArtifactPlan({
      ...options,
      sourcePath: options.csvProvided ? options.csvPath : null,
    });
    console.log(`Consumed approval ID: ${result.approvalId}`);
    console.log(`Consumed at: ${result.consumedAt}`);
    console.log(`Artifact SHA-256: ${result.artifactSha256}`);
    console.log(`Plan fingerprint: ${result.planFingerprint}`);
    console.log(`Source row fingerprint: ${result.sourceRowFingerprint}`);
    return result;
  }
  const csvPath = options.csvPath;

  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV file not found: ${csvPath}`);
  }

  const csvContent = fs.readFileSync(csvPath, "utf8");
  const csvBytes = Buffer.from(csvContent, "utf8");
  const reviewedCatalogueProfile = options.reviewedManifestPath
    ? loadReviewedSourceProfile({
        root: process.cwd(),
        manifestPath: options.reviewedManifestPath,
        manifestSha256: options.reviewedManifestSha256,
        profileId: options.reviewedProfileId,
      }, csvBytes)
    : null;

  const rows = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  console.log(`Found ${rows.length} CSV row(s).`);
  if (reviewedCatalogueProfile?.manifest.kind === "reviewed-catalogue-package-v1" && options.reviewedTarget) {
    throw new Error("Reviewed catalogue V1 keeps its historical target behavior and does not accept --target");
  }
  const importOptions = {
    ...options,
    sourceFileSha256: sha256Bytes(csvBytes),
    reviewedCatalogueProfile,
  };
  const result = ["reviewed-catalogue-package-v2", REVIEWED_V3_KIND].includes(reviewedCatalogueProfile?.manifest.kind)
    ? await runReviewedBoundedImport(rows, importOptions, reviewedCatalogueProfile)
    : await runImportRows(rows, importOptions);

  if (options.dryRun) {
    const artifactResult = writeDryRunArtifact(rows, result, {
      artifactPath: options.artifactPath,
      sourceBytes: csvBytes,
      sourceFileName: csvPath,
      environmentMarker: "local",
    });
    Object.assign(result, {
      artifactPath: artifactResult.artifactPath,
      artifactSha256: artifactResult.artifactSha256,
      runId: artifactResult.artifact.run_id,
      sourceFileSha256: artifactResult.artifact.source_file_sha256,
      planFingerprints: artifactResult.artifact.plans.map((entry) => entry.plan_fingerprint),
    });
    console.log(`Dry-run artifact: ${artifactResult.artifactPath}`);
    console.log(`Artifact SHA-256: ${artifactResult.artifactSha256}`);
    console.log(`Plans: ${artifactResult.artifact.plans.length}`);
    console.log(`Blocked rows: ${artifactResult.artifact.blocked_rows.length}`);
  }

  const reportPath = String(process.env.SUPPLEMENTSCOUT_IMPORT_REPORT_PATH || "").trim();
  if (reportPath) {
    const reportRoot = path.resolve(process.cwd(), "tmp");
    const resolvedReportPath = path.resolve(reportPath);
    const relativeReportPath = path.relative(reportRoot, resolvedReportPath);
    if (!relativeReportPath || relativeReportPath.startsWith("..") || path.isAbsolute(relativeReportPath)) {
      throw new Error("Import report path must be inside the project tmp directory");
    }
    const runId = String(process.env.SUPPLEMENTSCOUT_IMPORT_RUN_ID || "").trim();
    if (!runId) throw new Error("Import report run ID is required");
    const temporaryPath = `${resolvedReportPath}.tmp-${process.pid}`;
    fs.mkdirSync(path.dirname(resolvedReportPath), { recursive: true });
    try {
      fs.writeFileSync(
        temporaryPath,
        `${JSON.stringify({
          runId,
          rowLevelOffers: result.rowLevelOffers || [],
          successfulRows: result.successfulRows || [],
          failedRows: result.failedRows || [],
          blockedRows: result.blockedRows || [],
          plans: (result.report?.approvedRows || []).map((item) => item.importPlan),
        }, null, 2)}\n`,
        "utf8"
      );
      fs.renameSync(temporaryPath, resolvedReportPath);
    } catch (error) {
      try {
        fs.unlinkSync(temporaryPath);
      } catch {}
      throw error;
    }
  }

  console.log("");
  console.log("Import finished.");
  console.log(`Successful: ${result.successful}`);
  if (options.dryRun && result.planned > 0) {
    console.log(`Approved rows planned: ${result.planned}`);
  }
  console.log(`Skipped for review: ${result.skipped}`);
  console.log(`Failed: ${result.failed}`);

  if (result.failed > 0) {
    process.exitCode = 1;
  }

  return result;
}

if (require.main === module) {
  runImport().catch((error) => {
    console.error("Import failed:", error?.message || error);
    process.exit(1);
  });
}

module.exports = {
  IMPORT_ARTIFACT_VERSION,
  applyReviewedCanonicalFeedCorrections,
  applyArtifactPlan,
  approveArtifactPlan,
  assessVariantCompatibility,
  buildDryRunArtifact,
  buildAtomicImportPlan,
  buildRetailerProductPayload,
  buildRowLevelOfferResults,
  buildVariantEvidence,
  buildExpectedImportState,
  collectCanonicalVariantEvidence,
  createManualDryRunPlanner,
  formatPreflightReport,
  getExternalGtin,
  getProductLevelGtin,
  getOfferUrl,
  getRetailerProductUrl,
  isAmbiguousFeedRow,
  isExactEbayCrossProductParentVariant,
  isExactPredatorsGearCrossProductParentVariant,
  isExactEbayBatchRAnimalPakUnitCount,
  isProductGtinVerified,
  parseArgs,
  parseFlavour,
  parsePackCount,
  parseProductFormat,
  parseStrictBoolean,
  parseSize,
  parseVariantIdentity,
  planFingerprint,
  parseExternalOptions,
  preflightFeedRows,
  normalizeCategory,
  normalizeFlavour,
  normalizeCanonicalRetailerFeedRows,
  normalizeSourceRow,
  sourceFingerprintProjection,
  normalizeShippingForImport,
  priceHistoryTotal,
  runImport,
  runImportRows,
  resolvePlanTimestamp,
  loadDryRunArtifact,
  selectArtifactPlan,
  serializeImportPlan,
  setSupabaseForTests,
  shouldLogCategoryNormalization,
  sourceRowFingerprint,
  validatePilotApply,
  writeDryRunArtifact,
};
