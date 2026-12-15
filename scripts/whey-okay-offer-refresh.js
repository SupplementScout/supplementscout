const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { Client } = require("pg");
const { postgresClientConfig } = require("./lib/secure-postgres");
const {
  readEkmGoogleProductFeed,
  sha256,
} = require("./lib/ekm-google-product-feed-reader");
const {
  classifyExistingOffers,
  confirmedPriceOnlyOfferIds,
  confirmedPricePolicyFor,
  confirmedSeasonalPricesAllowed,
  ordinaryPriceOnlyOfferIds,
  isolateAggregateRiskRows,
} = require("./lib/retailer-offer-sync/classifier");
const { confirmedPriceExecutionBatches, reviewReportRow } = require("./fit-house-offer-refresh");
const { prepareSeasonalPriceConfirmation, confirmSeasonalPrices } = require("./lib/retailer-offer-sync/seasonal-price-evidence");
const { sealArtifact } = require("./lib/retailer-offer-sync/artifacts");
const { canonicalTimestamp } = require("./lib/canonical-timestamp");
const { fingerprint: snapshotFingerprint } = require("./lib/retailer-offer-sync/artifacts");
const {
  buildExistingOfferUpdatePlan,
} = require("./lib/retailer-offer-sync/existing-offer-plan");
const {
  buildVerifiedNoChangePlan,
} = require("./verified-no-change-offer-refresh");
const {
  canonicalHash,
  executionRow,
  migrationBinding,
  sumDeltas,
  verificationRecord,
} = require("./jons-offer-refresh");
const {
  selectReviewQueueExecutionRows,
} = require("./lib/automation-review-execution-selection");
const {
  bindAutomationReviewDecision,
} = require("./lib/retailer-offer-sync/automation-review-decision");
const {
  createSequentialExecutionProgress,
  confirmedPriceApprovalExpiry,
  assertConfirmedPriceRegistrationWindow,
  bindSeasonalRegistration,
  priceConfirmationForChild,
} = require("./lib/retailer-offer-sync/sequential-execution-progress");
const config = require("../config/retailers/whey-okay-offer-sync.json");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "tmp", "whey-okay-offer-refresh");
const TARGETS = {
  staging: {
    environment: "STAGING",
    ref: "hxnrsyyqffztlvcrtgbf",
    identity: "supplementscout-staging:hxnrsyyqffztlvcrtgbf",
  },
  production: {
    environment: "PRODUCTION",
    ref: "aftboxmrdgyhizicfsfu",
    identity: "supplementscout-production:aftboxmrdgyhizicfsfu",
  },
};

class RefreshError extends Error {
  constructor(code, message, stage, detail = {}) {
    super(message);
    this.name = "RefreshError";
    this.code = code;
    this.stage = stage;
    this.detail = detail;
  }
}

function invariant(value, message) {
  if (!value) throw new Error(message);
}
function safeUpdateDisabled(value) {
  return value == null || ["", "0", "false", "off"].includes(String(value).trim().toLowerCase());
}
function git(...args) {
  return execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    timeout: 30_000,
  }).trim();
}
function parseArgs(argv) {
  const result = {};
  const allowed = new Set(["target", "mode", "reviewed-mass-oos", "isolate-unsafe", "preflight-artifact"]);
  for (const argument of argv) {
    const match = argument.match(/^--([^=]+)=(.*)$/);
    if (!match || !allowed.has(match[1]) || result[match[1]] !== undefined) {
      throw new Error(`invalid argument ${argument}`);
    }
    result[match[1]] = match[2];
  }
  if (
    !TARGETS[result.target] ||
    !["dry-run", "apply", "control-diagnostic"].includes(result.mode)
  ) {
    throw new Error(
      "required --target=staging|production --mode=dry-run|apply|control-diagnostic",
    );
  }
  if (result["reviewed-mass-oos"] !== undefined) {
    invariant(
      result.target === "production" &&
        result["reviewed-mass-oos"] === config.reviewed_mass_oos.selector,
      "unknown reviewed MASS_OOS selector",
    );
  }
  if (result["isolate-unsafe"] !== undefined) {
    invariant(["true", "false"].includes(result["isolate-unsafe"]), "isolate-unsafe must be true or false");
  }
  result.isolateUnsafe = result["isolate-unsafe"] === "true";
  delete result["isolate-unsafe"];
  if (result.mode === "apply") {
    invariant(result["preflight-artifact"], "apply requires --preflight-artifact");
    result.preflightArtifact = path.resolve(result["preflight-artifact"]);
    const relative = path.relative(path.join(ROOT, "tmp"), result.preflightArtifact);
    invariant(relative && !relative.startsWith("..") && !path.isAbsolute(relative), "preflight artifact must be inside repository tmp");
  } else {
    invariant(result["preflight-artifact"] === undefined, "dry-run cannot consume a preflight artifact");
  }
  delete result["preflight-artifact"];
  return result;
}
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return {};
  const values = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) {
      values[match[1]] = match[2]
        .trim()
        .replace(/^(['"])(.*)\1$/, "$2");
    }
  }
  return values;
}
function roleCredential(target, kind) {
  const direct = process.env[`WHEY_OKAY_SYNC_${kind.toUpperCase()}_DATABASE_URL`];
  let url = direct;
  if (!url) {
    const file =
      target === "production"
        ? path.join(
            process.env.USERPROFILE || "",
            ".supplementscout",
            "credentials",
            `production-${kind}.env`,
          )
        : path.join(ROOT, `.env.staging.${kind}.local`);
    url = Object.entries(loadEnvFile(file)).find(([key]) =>
      key.endsWith("_DATABASE_URL"),
    )?.[1];
  }
  invariant(url, `missing ${kind} database URL`);
  const parsed = new URL(url);
  const opposite =
    TARGETS[target === "production" ? "staging" : "production"].ref;
  invariant(!parsed.href.includes(opposite), `${kind} opposite target`);
  return parsed.href;
}
async function roleCall(target, kind, readOnly, body) {
  const client = new Client(postgresClientConfig({
    connectionString: roleCredential(target, kind),
    applicationName: `whey-okay-offer-refresh-${kind}`,
    statementTimeoutMs: 180000,
    lockTimeoutMs: 15000,
  }));
  await client.connect();
  try {
    const safeUpdate = (
      await client.query("select current_setting('app.safe_update',true) value")
    ).rows[0].value;
    invariant(safeUpdateDisabled(safeUpdate), "SAFE_UPDATE must remain disabled");
    await client.query(readOnly ? "begin read only" : "begin");
    await client.query(
      `select set_config('app.retailer_catalogue_${target}_marker','1',true),
              set_config('app.retailer_catalogue_allow','1',true)`,
    );
    await client.query(`set role retailer_catalogue_${target}_${kind}`);
    const identity = (
      await client.query(
        "select current_user,session_user,current_setting('transaction_read_only') ro,current_setting('app.safe_update',true) safe_update",
      )
    ).rows[0];
    invariant(
      identity.current_user === `retailer_catalogue_${target}_${kind}`,
      `${kind} role mismatch`,
    );
    invariant(safeUpdateDisabled(identity.safe_update), "SAFE_UPDATE became enabled");
    if (readOnly) invariant(identity.ro === "on", "read transaction required");
    const result = await body(client, TARGETS[target]);
    await client.query(readOnly ? "rollback" : "commit");
    return { result, identity };
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {}
    throw error;
  } finally {
    await client.end();
  }
}
function manifestPath() {
  return path.join(ROOT, config.manifest_path);
}
function scopeForTarget(target = "production") {
  if (target === "staging") {
    return {
      approvedMappingCount: config.staging_scope.approved_mapping_count,
      legacyMappingCount: config.staging_scope.legacy_mapping_count,
    };
  }
  return {
    approvedMappingCount: config.approved_mapping_count,
    legacyMappingCount: config.legacy_mapping_count,
  };
}
function loadManifest(target = "production") {
  const bytes = fs.readFileSync(manifestPath());
  const actual = sha256(bytes).toUpperCase();
  invariant(actual === config.manifest_sha256, "approved manifest SHA mismatch");
  const fullManifest = JSON.parse(bytes);
  invariant(
    fullManifest.retailer.id === config.retailer_id &&
      fullManifest.approved_mapping_count === config.approved_mapping_count &&
      fullManifest.rows.length === config.approved_mapping_count,
    "approved manifest scope mismatch",
  );
  let manifest = fullManifest;
  let targetSha256 = actual;
  if (target === "staging") {
    const productionOnly = new Set(config.staging_scope.production_only_source_keys);
    manifest = structuredClone(fullManifest);
    manifest.approved_mapping_count = config.staging_scope.approved_mapping_count;
    manifest.legacy_mapping_count_excluded = config.staging_scope.legacy_mapping_count;
    manifest.reviewed_exceptions = manifest.reviewed_exceptions.filter(
      (row) => row.mapping_id !== 65,
    );
    manifest.rows = manifest.rows.filter((row) => !productionOnly.has(row.source_key));
    targetSha256 = sha256(`${JSON.stringify(manifest, null, 2)}\n`).toUpperCase();
    invariant(
      targetSha256 === config.staging_scope.manifest_sha256,
      "staging manifest projection SHA mismatch",
    );
  }
  const scope = scopeForTarget(target);
  invariant(manifest.rows.length === scope.approvedMappingCount, "target manifest scope mismatch");
  invariant(
    new Set(manifest.rows.map((row) => row.source_key)).size ===
      scope.approvedMappingCount,
    "approved manifest duplicate source identity",
  );
  for (const id of config.reviewed_exception_mapping_ids) {
    invariant(
      manifest.rows.every(
        (row) =>
          row.environment_bindings.staging.mapping_id !== id &&
          row.environment_bindings.production.mapping_id !== id,
      ),
      `reviewed exception ${id} entered manifest`,
    );
  }
  return { manifest, sha256: targetSha256 };
}
function reviewedSourceRow(row) {
  return {
    source_key: row.source_key,
    external_product_id: String(row.external_product_id),
    external_variant_id: String(row.external_variant_id),
    title: row.title,
    brand: row.brand,
    price: Number(row.price).toFixed(2),
    in_stock: Boolean(row.in_stock),
    url: row.url,
    source_url: row.source_url,
    feed_shipping_cost: Number(row.feed_shipping_cost).toFixed(2),
    gtin: row.gtin || null,
    mpn: row.mpn || null,
  };
}
function loadReviewedMassOosManifest(selector, approvedManifest) {
  if (!selector) return null;
  const reviewedConfig = config.reviewed_mass_oos;
  invariant(
    selector === reviewedConfig.selector,
    "reviewed MASS_OOS selector mismatch",
  );
  const bytes = fs.readFileSync(path.join(ROOT, reviewedConfig.manifest_path));
  const actual = sha256(bytes);
  invariant(
    actual === reviewedConfig.manifest_sha256,
    "reviewed MASS_OOS manifest SHA mismatch",
  );
  const manifest = JSON.parse(bytes);
  invariant(
    manifest.schema_version === 1 &&
      manifest.kind === "whey-okay-reviewed-mass-oos-v1" &&
      manifest.selector === selector &&
      manifest.retailer_id === config.retailer_id &&
      manifest.retailer_slug === config.retailer_slug &&
      manifest.target_environment === "PRODUCTION" &&
      manifest.authorized_by ===
        "owner-instruction-chat-2026-08-17-six-ghost-whey-oos" &&
      Number.isFinite(Date.parse(manifest.authorized_at)) &&
      /^[0-9a-f]{64}$/.test(manifest.source_semantic_fingerprint) &&
      Array.isArray(manifest.source_capture_evidence) &&
      manifest.source_capture_evidence.length === 2 &&
      Array.isArray(manifest.source_semantic_rows) &&
      manifest.source_semantic_rows.length === 6 &&
      canonicalHash(manifest.source_semantic_rows) ===
        manifest.source_semantic_fingerprint &&
      Array.isArray(manifest.rows) &&
      manifest.row_count === 6 &&
      manifest.rows.length === 6,
    "reviewed MASS_OOS manifest contract mismatch",
  );
  const [firstCapture, secondCapture] = manifest.source_capture_evidence;
  invariant(
    Date.parse(firstCapture.captured_at) < Date.parse(secondCapture.captured_at) &&
      firstCapture.raw_sha256 === secondCapture.raw_sha256 &&
      firstCapture.semantic_fingerprint === secondCapture.semantic_fingerprint &&
      firstCapture.last_modified === secondCapture.last_modified &&
      /^[0-9a-f]{64}$/.test(firstCapture.raw_sha256) &&
      /^[0-9a-f]{64}$/.test(firstCapture.semantic_fingerprint),
    "reviewed MASS_OOS capture evidence mismatch",
  );
  const offerIds = new Set();
  const sourceKeys = new Set();
  for (const row of manifest.rows) {
    const sourceKey = `${row.external_product_id}:${row.external_variant_id}`;
    const approved = approvedManifest.rows.find(
      (candidate) => candidate.source_key === sourceKey,
    );
    const binding = approved?.environment_bindings.production;
    invariant(
      row.action === "UPDATE_STOCK" &&
        row.old_stock === true &&
        row.new_stock === false &&
        Number(row.old_price).toFixed(2) === "39.87" &&
        Number(row.new_price).toFixed(2) === "39.87" &&
        binding?.mapping_id === Number(row.mapping_id) &&
        binding?.offer_id === Number(row.offer_id) &&
        binding?.canonical_product_id === Number(row.canonical_product_id) &&
        binding?.canonical_variant_id === Number(row.canonical_variant_id),
      "reviewed MASS_OOS row escaped approved binding",
    );
    offerIds.add(row.offer_id);
    sourceKeys.add(sourceKey);
  }
  invariant(
    offerIds.size === 6 && sourceKeys.size === 6,
    "reviewed MASS_OOS identities must be unique",
  );
  return { manifest, sha256: actual };
}
function authorizeReviewedMassOos(
  classification,
  records,
  feedRows,
  reviewed,
) {
  if (!reviewed) return { classification, review: null };
  invariant(
    classification.state === "BLOCKED" &&
      classification.reason === "MASS_OOS",
    "reviewed MASS_OOS selector is not applicable",
  );
  for (const guardName of ["MASS_CHANGE", "MASS_PRICE"]) {
    const guard = classification.guard_evidence.guards.find(
      (candidate) => candidate.guard === guardName,
    );
    invariant(
      guard?.result === "PASS",
      `reviewed MASS_OOS cannot bypass ${guardName}`,
    );
  }
  const feedByKey = new Map(feedRows.map((row) => [row.source_key, row]));
  const liveSemanticRows = reviewed.manifest.source_semantic_rows.map(
    (expected) => {
      const live = feedByKey.get(expected.source_key);
      invariant(live, "reviewed MASS_OOS source identity missing");
      return reviewedSourceRow(live);
    },
  );
  invariant(
    canonicalHash(liveSemanticRows) ===
      reviewed.manifest.source_semantic_fingerprint,
    "reviewed MASS_OOS live source drift",
  );
  const recordByOffer = new Map(
    records.map((record) => [String(record.offer.id), record]),
  );
  const newOosRows = classification.rows
    .filter((row) => row.target.in_stock && !row.source.in_stock)
    .map((row) => {
      const record = recordByOffer.get(String(row.offer_id));
      invariant(record, "reviewed MASS_OOS canonical record missing");
      return {
        offer_id: String(row.offer_id),
        mapping_id: String(row.retailer_product_id),
        external_product_id: String(row.external_product_id),
        external_variant_id: String(row.external_variant_id),
        canonical_product_id: String(record.product.id),
        canonical_variant_id: String(record.variant.id),
        display_name: record.variant.display_name,
        action: row.action,
        old_price: Number(row.target.price).toFixed(2),
        new_price: Number(row.source.price).toFixed(2),
        old_stock: Boolean(row.target.in_stock),
        new_stock: Boolean(row.source.in_stock),
      };
    })
    .sort((left, right) => Number(left.offer_id) - Number(right.offer_id));
  invariant(
    canonicalHash(newOosRows) === canonicalHash(reviewed.manifest.rows),
    "reviewed MASS_OOS changed row scope drift",
  );
  return {
    classification: {
      ...classification,
      state: "DRY_RUN_READY",
      reason: null,
      action: "REVIEWED_MASS_OOS",
    },
    review: {
      selector: reviewed.manifest.selector,
      manifest_sha256: reviewed.sha256,
      authorized_by: reviewed.manifest.authorized_by,
      authorized_at: reviewed.manifest.authorized_at,
      row_count: reviewed.manifest.row_count,
      source_semantic_fingerprint:
        reviewed.manifest.source_semantic_fingerprint,
    },
  };
}
function normalizeStatePayload(value) {
  return typeof value === "string" ? JSON.parse(value) : value;
}
function hasBlockingControls(controls = {}) {
  return [
    "import_approvals",
    "offer_approvals",
    "parents",
    "runs",
    "active_conflicting_sessions",
  ].some((key) => Number(controls[key] || 0) !== 0);
}
function blockingControlSummary(controls = {}) {
  const keys = [
    "import_approvals",
    "offer_approvals",
    "parents",
    "runs",
    "active_conflicting_sessions",
  ];
  const counts = Object.fromEntries(
    keys.map((key) => [key, Number(controls[key] || 0)]),
  );
  return {
    counts,
    blocking_keys: keys.filter((key) => counts[key] !== 0),
  };
}
async function readState(target, { allowBlockingControls = false } = {}) {
  const call = await roleCall(target, "validator", true, (client) =>
    client.query(
      "select public.read_retailer_offer_sync_approved_state($1::bigint) state",
      [config.retailer_id],
    ),
  );
  const state = normalizeStatePayload(call.result.rows[0].state);
  const { manifest } = loadManifest(target);
  const scope = scopeForTarget(target);
  invariant(state.retailer.id === config.retailer_id, "retailer identity drift");
  invariant(
    state.counts.approved_mappings === scope.approvedMappingCount &&
      state.counts.approved_offers === scope.approvedMappingCount &&
      state.counts.legacy_mappings === scope.legacyMappingCount,
    "Whey Okay approved/legacy scope drift",
  );
  if (!allowBlockingControls) {
    invariant(!hasBlockingControls(state.controls), "active approval, workflow or conflicting session exists");
  }
  const manifestBySource = new Map(
    manifest.rows.map((row) => [row.source_key, row]),
  );
  const records = state.records
    .map((record) => {
      const sourceKey = `${record.mapping.external_product_id}:${record.mapping.external_variant_id}`;
      const approved = manifestBySource.get(sourceKey);
      invariant(approved, `database source outside manifest ${sourceKey}`);
      const binding = approved.environment_bindings[target];
      invariant(
        Number(record.mapping.id) === binding.mapping_id &&
          Number(record.offer.id) === binding.offer_id &&
          Number(record.product.id) === binding.canonical_product_id &&
          Number(record.variant.id) === binding.canonical_variant_id,
        `environment binding drift ${sourceKey}`,
      );
      invariant(
        Number(record.offer.retailer_product_id) === Number(record.mapping.id) &&
          Number(record.offer.product_id) === Number(record.product.id) &&
          Number(record.offer.product_variant_id) === Number(record.variant.id),
        `offer target drift ${sourceKey}`,
      );
      return { ...record, approved, source_key: sourceKey };
    })
    .sort((left, right) => Number(left.offer.id) - Number(right.offer.id));
  invariant(records.length === scope.approvedMappingCount, "record count drift");
  return { ...state, records, identity: call.identity };
}
function money(value) {
  return value == null ? null : Number(value).toFixed(2);
}
function sourceCapturedAt(now = new Date()) {
  return canonicalTimestamp(now, "source_captured_at");
}
function deliveredTotalForSourcePrice(sourcePrice, target) {
  const price = money(sourcePrice);
  if (price === target.price || target.shipping_cost === null) {
    return target.total_price;
  }
  return (Number(price) + Number(target.shipping_cost)).toFixed(2);
}
function targetFor(record) {
  return {
    offer_id: String(record.offer.id),
    retailer_product_id: String(record.mapping.id),
    external_product_id: String(record.mapping.external_product_id),
    external_variant_id: String(record.mapping.external_variant_id),
    external_sku: record.mapping.external_sku || null,
    price: money(record.offer.price),
    shipping_cost: money(record.offer.shipping_cost),
    total_price: money(record.offer.total_price),
    in_stock: Boolean(record.offer.in_stock),
    url: record.offer.url,
    external_url: record.mapping.external_url,
    last_checked_at: record.offer.last_checked_at,
  };
}
function sourceFor(record, sourceByKey) {
  const source = sourceByKey.get(record.source_key);
  invariant(source, `missing approved feed identity ${record.source_key}`);
  const target = targetFor(record);
  return {
    ...source,
    external_sku: null,
    product_handle: null,
    shipping_cost: target.shipping_cost,
    total_price: deliveredTotalForSourcePrice(source.price, target),
  };
}
function sourceHealth(feed) {
  const baseline = config.source_baseline;
  const productRatio = feed.product_count / baseline.product_count;
  const rowRatio = feed.row_count / baseline.row_count;
  const ratio = Math.min(productRatio, rowRatio);
  const evidence = {
    baseline_products: baseline.product_count,
    baseline_rows: baseline.row_count,
    product_count: feed.product_count,
    row_count: feed.row_count,
    product_ratio: productRatio,
    row_ratio: rowRatio,
    observed_ratio: ratio,
    minimum_ratio: baseline.minimum_count_ratio,
    genuine_collapse_ratio: baseline.genuine_collapse_ratio,
  };
  if (feed.product_count === 0 || feed.row_count === 0) {
    return { result: "BLOCK", code: "SOURCE_INCOMPLETE", ...evidence };
  }
  if (ratio < baseline.genuine_collapse_ratio) {
    return { result: "BLOCK", code: "GENUINE_SOURCE_COLLAPSE", ...evidence };
  }
  if (ratio < baseline.minimum_count_ratio) {
    return { result: "BLOCK", code: "SOURCE_DEGRADED", ...evidence };
  }
  return { result: "PASS", code: null, ...evidence };
}
function balancedExecutionBatches(rows, maximumBatchSize = 50) {
  invariant(
    Number.isInteger(maximumBatchSize) && maximumBatchSize > 0,
    "invalid maximum batch size",
  );
  if (rows.length === 0) return [];
  const batchCount = Math.ceil(rows.length / maximumBatchSize);
  const batches = Array.from({ length: batchCount }, () => []);
  const newOos = [];
  const priceChanged = [];
  const otherChanged = [];
  const existingOos = [];
  const unchanged = [];
  for (const row of rows) {
    const before = Boolean(row.atomic_plan.expected_state.offer.in_stock);
    const after = Boolean(row.atomic_plan.offer.values.in_stock);
    if (!after && before) newOos.push(row);
    else if (row.changed_fields?.price) priceChanged.push(row);
    else if (row.action !== "VERIFY_NO_CHANGE") otherChanged.push(row);
    else if (!after) existingOos.push(row);
    else unchanged.push(row);
  }
  let cursor = 0;
  for (const group of [newOos, priceChanged, otherChanged, existingOos, unchanged]) {
    for (const row of group) {
      while (batches[cursor % batchCount].length >= maximumBatchSize) {
        cursor += 1;
      }
      batches[cursor % batchCount].push(row);
      cursor += 1;
    }
  }
  for (const batch of batches) {
    batch.sort((left, right) => Number(left.offer_id) - Number(right.offer_id));
    invariant(
      batch.length > 0 && batch.length <= maximumBatchSize,
      "balanced batch size drift",
    );
  }
  invariant(
    batches.reduce((count, batch) => count + batch.length, 0) === rows.length,
    "balanced batch coverage drift",
  );
  return batches;
}
function guardrailsFor(rows, sourceProducts, policyFingerprint) {
  const changed = rows.filter((row) => row.action !== "VERIFY_NO_CHANGE");
  const newOos = rows.filter(
    (row) =>
      row.atomic_plan.expected_state.offer.in_stock &&
      !row.atomic_plan.offer.values.in_stock,
  );
  const currentOos = rows.filter(
    (row) => !row.atomic_plan.offer.values.in_stock,
  );
  const previousOos = rows.filter(
    (row) => !row.atomic_plan.expected_state.offer.in_stock,
  );
  const price = rows.filter((row) => row.changed_fields.price);
  const priceAnomalies = price.filter((row) => {
    const before = Number(row.atomic_plan.expected_state.offer.price);
    const after = Number(row.atomic_plan.offer.values.price);
    return Math.abs(after - before) >= Number(config.guardrails.per_row_price_hard_block_absolute_gbp) ||
      Math.abs(after - before) / Math.max(0.01, before) >= Number(config.guardrails.per_row_price_hard_block_ratio);
  });
  return {
    schema_version: 1,
    policy_fingerprint: policyFingerprint,
    source_product_count: sourceProducts,
    previous_source_product_count: config.source_baseline.product_count,
    required_source_rows: rows.length,
    matched_source_rows: rows.length,
    new_oos_count: newOos.length,
    total_oos_count: currentOos.length,
    previous_oos_count: previousOos.length,
    changed_row_count: changed.length,
    price_changed_row_count: price.length,
    price_anomaly_count: priceAnomalies.length,
    limits: {
      minimum_source_count_ratio: String(
        config.guardrails.full_snapshot_minimum_source_count_ratio,
      ),
      maximum_new_oos_count: String(
        config.guardrails.mass_oos_block_count - 1,
      ),
      maximum_oos_increase_ratio: String(
        config.guardrails.maximum_oos_increase_percentage_points,
      ),
      maximum_total_oos_ratio: String(
        config.guardrails.maximum_total_oos_ratio,
      ),
      maximum_changed_record_ratio: String(
        config.guardrails.maximum_changed_record_ratio,
      ),
      mass_price_change_ratio: String(
        config.guardrails.mass_price_change_block_ratio,
      ),
      price_anomaly_ratio: String(
        config.guardrails.per_row_price_hard_block_ratio,
      ),
      price_anomaly_absolute_gbp: String(
        config.guardrails.per_row_price_hard_block_absolute_gbp,
      ),
    },
    result: "PASS",
  };
}
function artifactPrefix(target, mode, env = process.env) {
  const phase = String(env.WHEY_OKAY_REFRESH_PHASE || mode)
    .replace(/[^a-z0-9_-]+/gi, "-")
    .toLowerCase();
  return `${target}-${phase}`;
}
function write(name, value, outDir = OUT) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, name),
    `${JSON.stringify(value, null, 2)}\n`,
  );
}
function immutablePreflightName(target) {
  return `${target}-preflight-immutable.json`;
}
function immutablePreflightCore(run) {
  return {
    schema_version: 1,
    kind: "whey-okay-offer-refresh-immutable-preflight",
    target: run.target,
    source_captured_at: run.capturedAt,
    source_snapshot_fingerprint: run.feed.semantic_fingerprint,
    code_commit: run.head,
    approved_manifest_sha256: run.approvedManifestSha256,
    manifest_fingerprint: run.manifestFingerprint,
    isolate_unsafe: run.isolateUnsafe,
    reviewed_mass_oos_selector: run.reviewedMassOos?.selector || null,
    run,
  };
}
function sealImmutablePreflight(run) {
  const core = JSON.parse(JSON.stringify(immutablePreflightCore(run)));
  // The envelope includes diagnostic ratios, not just database decimals.
  // Preserve their JSON values using the shared snapshot hash; child plans
  // retain their strict decimal canonicalization and independent fingerprints.
  return { ...core, payload_sha256: snapshotFingerprint(core) };
}
function loadImmutablePreflight(file, args, options = {}) {
  const sealed = JSON.parse(fs.readFileSync(file, "utf8"));
  const { payload_sha256: payloadSha256, ...core } = sealed;
  invariant(
    /^[0-9a-f]{64}$/.test(payloadSha256 || "") && snapshotFingerprint(core) === payloadSha256,
    "immutable preflight payload hash mismatch",
  );
  invariant(
    core.schema_version === 1 && core.kind === "whey-okay-offer-refresh-immutable-preflight",
    "immutable preflight contract mismatch",
  );
  const run = core.run;
  invariant(run && run.target === args.target && core.target === args.target, "immutable preflight target mismatch");
  invariant(run.isolateUnsafe === args.isolateUnsafe && core.isolate_unsafe === args.isolateUnsafe, "immutable preflight isolation mismatch");
  invariant(
    (run.reviewedMassOos?.selector || null) === (args["reviewed-mass-oos"] || null) &&
      core.reviewed_mass_oos_selector === (args["reviewed-mass-oos"] || null),
    "immutable preflight reviewed scope mismatch",
  );
  const currentHead = options.currentHead || process.env.GITHUB_SHA || git("rev-parse", "HEAD");
  invariant(run.head === currentHead && core.code_commit === currentHead, "immutable preflight commit mismatch");
  invariant(
    run.approvedManifestSha256 === config.manifest_sha256 &&
      core.approved_manifest_sha256 === config.manifest_sha256,
    "immutable preflight manifest mismatch",
  );
  invariant(
    run.capturedAt === core.source_captured_at &&
      run.feed?.semantic_fingerprint === core.source_snapshot_fingerprint,
    "immutable preflight source mismatch",
  );
  const now = options.now || new Date();
  const capturedAt = Date.parse(run.capturedAt);
  invariant(
    Number.isFinite(capturedAt) &&
      capturedAt <= now.getTime() + config.guardrails.future_clock_skew_minutes * 60_000 &&
      now.getTime() - capturedAt <= config.guardrails.source_freshness_hours * 3_600_000,
    "immutable preflight source is not current",
  );
  invariant(Array.isArray(run.artifacts) && run.artifacts.length > 0, "immutable preflight has no executable artifacts");
  for (const artifact of run.artifacts) {
    const { artifact_fingerprint: artifactFingerprint, ...artifactCore } = artifact;
    invariant(canonicalHash(artifactCore) === artifactFingerprint, "immutable child artifact hash mismatch");
    invariant(
      artifact.source_snapshot_fingerprint === core.source_snapshot_fingerprint &&
        artifact.source_captured_at === core.source_captured_at,
      "immutable child source mismatch",
    );
    for (const row of artifact.rows) {
      invariant(
        row.atomic_plan?.meta?.source_snapshot_sha256 === core.source_snapshot_fingerprint &&
          row.atomic_plan?.meta?.source_captured_at === core.source_captured_at,
        "immutable row source mismatch",
      );
    }
  }
  return { sealed, run };
}
function diagnosticTemplate(argv, env = process.env) {
  const target =
    argv.find((value) => value.startsWith("--target="))?.slice(9) || "unknown";
  const mode =
    argv.find((value) => value.startsWith("--mode="))?.slice(7) || "startup";
  return {
    schema_version: 1,
    timestamp: new Date().toISOString(),
    result: "STARTED",
    target,
    mode,
    trigger_type:
      env.WHEY_OKAY_REFRESH_TRIGGER_TYPE || env.GITHUB_EVENT_NAME || "local",
    commit: env.GITHUB_SHA || null,
    manifest_sha256: config.manifest_sha256,
    approved_mapping_count: 0,
    mappings_matched: 0,
    mappings_missing: 0,
    source: null,
    guard_results: [],
    validator_result: "NOT_RUN",
    approver_result: "NOT_RUN",
    executor_result: "NOT_RUN",
    failure_stage: null,
    error_code: null,
    error_message: null,
    database_writes_attempted: 0,
    database_writes_completed: 0,
    business_writes_completed: 0,
    control_writes_completed: 0,
    approvals_created: 0,
    approvals_consumed: 0,
    recovery_calls: 0,
    safe_update: "unset",
  };
}
async function readFeedSnapshot(reader, capturedAt) {
  return reader({
    url: config.source_url,
    capturedAt,
    maximumAttempts: config.source_fetch.maximum_attempts,
    retryBaseDelayMs: config.source_fetch.retry_base_delay_ms,
    timeoutMs: config.source_fetch.timeout_ms,
    maximumRedirects: config.source_fetch.maximum_redirects,
    freshnessHours: config.guardrails.source_freshness_hours,
    futureClockSkewMinutes: config.guardrails.future_clock_skew_minutes,
    userAgent: config.source_fetch.user_agent,
  });
}
function projectFeedVariants(feed, targetByKey) {
  return feed.rows.map((row) => ({
    ...row,
    external_sku: null,
    product_handle: null,
    shipping_cost: targetByKey.get(row.source_key)?.shipping_cost || row.feed_shipping_cost,
    total_price: targetByKey.has(row.source_key)
      ? deliveredTotalForSourcePrice(row.price, targetByKey.get(row.source_key))
      : null,
  }));
}
function seasonalFeedQuotes(feed, rows) {
  const byKey = new Map(feed.rows.map(row => [row.source_key, row]));
  return rows.flatMap(({ target }) => {
    const source = byKey.get(`${target.external_product_id}:${target.external_variant_id}`);
    if (!source?.in_stock || money(source.feed_shipping_cost) !== money(target.shipping_cost)) return [];
    const terms = source.price_terms;
    return [{
      external_product_id: source.external_product_id,
      external_variant_id: source.external_variant_id,
      identity_sha256: canonicalHash({ source_key: source.source_key, url: source.url, gtin: source.gtin ?? null }),
      currency: "GBP",
      price: source.price,
      regular_price: terms?.regular_price ?? source.price,
      sale_price: source.price === terms?.sale_price ? terms.sale_price : null,
      shipping_cost: source.feed_shipping_cost,
      ...(terms ? { price_terms: terms } : {}),
    }];
  });
}
function mappedFeedConfirmation(records, sourceVariants) {
  const includeDelivery = Boolean(confirmedPricePolicyFor(config));
  const byKey = new Map(sourceVariants.map((row) => [row.source_key, row]));
  const matched = [];
  const missingSourceKeys = [];
  for (const record of records) {
    const source = byKey.get(record.source_key);
    if (!source) {
      missingSourceKeys.push(record.source_key);
      continue;
    }
    matched.push({
      offer_id: String(record.offer.id),
      source_key: record.source_key,
      price: money(source.price),
      in_stock: Boolean(source.in_stock),
      url: source.url,
      ...(source.price_valid_until ? { price_valid_until: source.price_valid_until } : {}),
      ...(source.price_terms ? { price_terms: source.price_terms } : {}),
      ...(includeDelivery ? { shipping_cost: money(source.shipping_cost), feed_shipping_cost: money(source.feed_shipping_cost) } : {}),
    });
  }
  matched.sort((left, right) => Number(left.offer_id) - Number(right.offer_id));
  missingSourceKeys.sort();
  return {
    matched_fingerprint: canonicalHash(matched),
    matched_count: matched.length,
    missing_count: missingSourceKeys.length,
    missing_source_keys: missingSourceKeys,
    missing_source_keys_fingerprint: canonicalHash(missingSourceKeys),
  };
}
function confirmMappedFeedScope(first, second) {
  if (
    first.matched_count !== second.matched_count ||
    first.matched_fingerprint !== second.matched_fingerprint ||
    first.missing_count !== second.missing_count ||
    first.missing_source_keys_fingerprint !==
      second.missing_source_keys_fingerprint
  ) {
    throw new RefreshError(
      "SOURCE_SCOPE_DRIFT",
      "Whey Okay mapped scope changed between confirmation captures",
      "SOURCE_CONFIRMATION",
      {
        first_matched_count: first.matched_count,
        second_matched_count: second.matched_count,
        first_missing_count: first.missing_count,
        second_missing_count: second.missing_count,
        matched_fingerprint_equal:
          first.matched_fingerprint === second.matched_fingerprint,
        missing_scope_equal:
          first.missing_source_keys_fingerprint ===
          second.missing_source_keys_fingerprint,
      },
    );
  }
  return true;
}
async function buildRun(target, state, diagnostic = null, options = {}) {
  const spec = TARGETS[target];
  const scope = scopeForTarget(target);
  const approved = loadManifest(target);
  const reviewed = loadReviewedMassOosManifest(
    options.reviewedMassOosSelector,
    approved.manifest,
  );
  const capturedAt = sourceCapturedAt();
  let feed;
  const reader = options.reader || readEkmGoogleProductFeed;
  try {
    feed = await readFeedSnapshot(reader, capturedAt);
  } catch (error) {
    throw new RefreshError(
      error.code || "SOURCE_UNAVAILABLE",
      error.message,
      "SOURCE_FETCH",
      { source_diagnostic: error.diagnostic || null },
    );
  }
  const health = sourceHealth(feed);
  if (diagnostic) {
    diagnostic.source = feed.diagnostic;
    diagnostic.guard_results.push({
      guard: "SOURCE_HEALTH",
      result: health.result,
      code: health.code,
      evidence: health,
    });
  }
  if (health.result !== "PASS") {
    throw new RefreshError(
      health.code,
      `Whey Okay source guard blocked: ${health.code}`,
      "SOURCE_GUARD",
      health,
    );
  }
  invariant(
    new Set(feed.rows.map((row) => row.source_key)).size === feed.rows.length,
    "duplicate source identity",
  );
  const targets = state.records.map(targetFor);
  const targetByKey = new Map(
    state.records.map((record) => [record.source_key, targetFor(record)]),
  );
  const sourceVariants = projectFeedVariants(feed, targetByKey);
  const firstMappedConfirmation = mappedFeedConfirmation(
    state.records,
    sourceVariants,
  );
  if (diagnostic) {
    diagnostic.approved_mapping_count = state.records.length;
    diagnostic.mappings_matched = firstMappedConfirmation.matched_count;
    diagnostic.mappings_missing = firstMappedConfirmation.missing_count;
  }
  const ordinaryPricePolicy = options.isolateUnsafe && !reviewed && !options.reviewQueueSelection
    ? confirmedPricePolicyFor(config, target) : null;
  const policy = {
    ...config.guardrails,
    required_matched_offers: scope.approvedMappingCount,
    store_url: config.store_url,
    ...(ordinaryPricePolicy ? {
      per_row_price_hard_block_ratio: Math.min(config.guardrails.per_row_price_hard_block_ratio,
        ordinaryPricePolicy.maximum_relative_change_basis_points / 10000),
    } : {}),
  };
  let classification = classifyExistingOffers({
    targets,
    sourceVariants,
    policy,
    sourceCapturedAt: capturedAt,
    now: new Date(capturedAt),
    sourceProductCount: feed.product_count,
    previousSourceProductCount: config.source_baseline.product_count,
    quarantineUnsafeRows: options.isolateUnsafe && !reviewed,
  });
  const reviewedAuthorization = authorizeReviewedMassOos(
    classification,
    state.records,
    feed.rows,
    reviewed,
  );
  classification = reviewedAuthorization.classification;
  let automaticPriceConfirmation = null;
  if (options.isolateUnsafe && !reviewed) {
    const aggregateReasons = new Set(["MASS_OOS", "MASS_CHANGE", "MASS_PRICE"]);
    const accepted = classification.state === "DRY_RUN_READY" || classification.state === "DRY_RUN_READY_WITH_REVIEW" || aggregateReasons.has(classification.reason);
    if (!accepted || !Array.isArray(classification.rows)) {
      throw new RefreshError(classification.reason || "CLASSIFIER_BLOCKED", "isolated Whey Okay classifier blocked", "CLASSIFIER", classification.detail || {});
    }
    const hardPriceOfferIds = (classification.quarantined_rows || [])
      .filter((row) => row.reason === "HARD_PRICE_ANOMALY")
      .map((row) => String(row.offer_id))
      .sort((left, right) => Number(left) - Number(right));
    const ordinaryPriceOfferIds = ordinaryPricePolicy ? ordinaryPriceOnlyOfferIds(classification, ordinaryPricePolicy, state.records) : [];
    const needsConfirmation = aggregateReasons.has(classification.reason) ||
      Boolean(ordinaryPricePolicy ? ordinaryPriceOfferIds.length : hardPriceOfferIds.length);
    const seasonalRows = ordinaryPricePolicy && confirmedSeasonalPricesAllowed(config, target) &&
      process.env.WHEY_OKAY_REFRESH_PHASE !== "idempotency"
      ? [...classification.rows, ...(classification.quarantined_rows || [])]
        .filter(row => (row.reason === "HARD_PRICE_ANOMALY" || row.action === "UPDATE_PRICE") &&
          !ordinaryPriceOfferIds.includes(String(row.offer_id)) &&
          row.target?.in_stock === true && row.source?.in_stock === true && !row.changed_fields?.url &&
          Math.abs(Math.round(Number(row.source.price) * 100) - Math.round(Number(row.target.price) * 100))
            < ordinaryPricePolicy.maximum_absolute_change_pence)
      : [];
    let seasonal;
    try {
      if (seasonalRows.length) {
        seasonal = await prepareSeasonalPriceConfirmation({
          snapshot: { ...feed, semantic_source_fingerprint: feed.semantic_fingerprint },
          rows: seasonalRows,
          needsConfirmation,
          retailerId: config.retailer_id,
          nativeIdentity: true,
          readQuotes: seasonalFeedQuotes,
          readHistory: callback => roleCall(target, "validator", true, callback).then(({ result }) => result),
        });
      }
    } catch (error) {
      if (diagnostic) diagnostic.seasonal_price_history = { result: "FAIL", code: error.code || "READBACK_FAILED" };
    }
    if (needsConfirmation || seasonal?.anchors?.length) {
      const secondCapturedAt = sourceCapturedAt();
      const secondFeed = await readFeedSnapshot(reader, secondCapturedAt);
      const secondHealth = sourceHealth(secondFeed);
      invariant(secondHealth.result === "PASS", "second Whey Okay source capture failed health checks");
      const secondVariants = projectFeedVariants(secondFeed, targetByKey);
      const secondMappedConfirmation = mappedFeedConfirmation(
        state.records,
        secondVariants,
      );
      confirmMappedFeedScope(firstMappedConfirmation, secondMappedConfirmation);
      if (diagnostic) diagnostic.aggregate_confirmation = {
        result: "PASS",
        first_mapped_fingerprint: firstMappedConfirmation.matched_fingerprint,
        second_mapped_fingerprint: secondMappedConfirmation.matched_fingerprint,
        matched_count: firstMappedConfirmation.matched_count,
        missing_count: firstMappedConfirmation.missing_count,
        missing_scope_fingerprint: firstMappedConfirmation.missing_source_keys_fingerprint,
        second_source_fingerprint: secondFeed.semantic_fingerprint,
        second_captured_at: secondCapturedAt,
      };
      let seasonalEvidence = [];
      if (seasonal) {
        try {
          const { evidence } = await confirmSeasonalPrices(seasonal, {
            ...secondFeed, semantic_source_fingerprint: secondFeed.semantic_fingerprint,
          }, secondVariants);
          seasonalEvidence = evidence;
          if (diagnostic) diagnostic.seasonal_price_history = { result: "PASS", qualified: evidence.length };
        } catch (error) {
          if (diagnostic) diagnostic.seasonal_price_history = { result: "FAIL", code: error.code || "READBACK_FAILED" };
        }
      }
      const priceIds = seasonalEvidence.length
        ? confirmedPriceOnlyOfferIds(classification, ordinaryPricePolicy, state.records, seasonalEvidence)
        : ordinaryPriceOfferIds;
      const reviewedHardPriceIds = ordinaryPricePolicy
        ? hardPriceOfferIds.filter(id => priceIds.includes(id)) : hardPriceOfferIds;
      if (reviewedHardPriceIds.length) {
        classification = classifyExistingOffers({
          targets, sourceVariants: secondVariants, policy, sourceCapturedAt: capturedAt, now: new Date(capturedAt),
          sourceProductCount: secondFeed.product_count, previousSourceProductCount: config.source_baseline.product_count,
          reviewedPriceAnomalyOfferIds: reviewedHardPriceIds, quarantineUnsafeRows: true,
        });
        const confirmed = new Set((classification.rows || []).filter((row) => row.changed_fields.price && reviewedHardPriceIds.includes(String(row.offer_id))).map((row) => String(row.offer_id)));
        invariant(confirmed.size === reviewedHardPriceIds.length, "confirmed Whey Okay price scope changed during reclassification");
      }
      if (ordinaryPricePolicy) {
        invariant(JSON.stringify(confirmedPriceOnlyOfferIds(classification, ordinaryPricePolicy, state.records, seasonalEvidence)) === JSON.stringify(priceIds), "Whey confirmed price eligibility drift");
        const acceptedSeasonal = seasonalEvidence.filter(proof => priceIds.includes(proof.offer_id));
        if (priceIds.length) automaticPriceConfirmation = { kind: "retailer-two-capture-price-confirmation-v3", retailer_id: String(config.retailer_id), retailer_slug: config.retailer_slug, policy_fingerprint: ordinaryPricePolicy.policy_fingerprint, first_source_fingerprint: feed.semantic_fingerprint, second_source_fingerprint: secondFeed.semantic_fingerprint, first_mapped_fingerprint: firstMappedConfirmation.matched_fingerprint, second_mapped_fingerprint: secondMappedConfirmation.matched_fingerprint, second_captured_at: secondCapturedAt, confirmed_offer_ids: priceIds,
          ...(acceptedSeasonal.length ? { seasonal_price_evidence: acceptedSeasonal } : {}) };
        if (aggregateReasons.has(classification.reason)) classification = isolateAggregateRiskRows(classification, { confirmedPriceOfferIds: priceIds, confirmedPricePolicy: ordinaryPricePolicy, seasonalPriceEvidence: acceptedSeasonal });
      } else if (hardPriceOfferIds.length) {
        automaticPriceConfirmation = { kind: "retailer-two-capture-price-confirmation-v1", retailer_id: String(config.retailer_id), retailer_slug: config.retailer_slug, first_source_fingerprint: feed.semantic_fingerprint, second_source_fingerprint: secondFeed.semantic_fingerprint, first_mapped_fingerprint: firstMappedConfirmation.matched_fingerprint, second_mapped_fingerprint: secondMappedConfirmation.matched_fingerprint, second_captured_at: secondCapturedAt, confirmed_offer_ids: hardPriceOfferIds };
      }
    }
  }
  if (diagnostic && reviewedAuthorization.review) {
    diagnostic.guard_results.push({
      guard: "REVIEWED_MASS_OOS",
      result: "PASS",
      ...reviewedAuthorization.review,
    });
  }
  if (diagnostic && ordinaryPricePolicy) {
    diagnostic.confirmed_price_policy = ordinaryPricePolicy;
    if (automaticPriceConfirmation) {
      const proof = automaticPriceConfirmation;
      diagnostic.price_confirmation_scope = { kind: proof.kind, policy_fingerprint: proof.policy_fingerprint,
        first_mapped_fingerprint: proof.first_mapped_fingerprint, second_mapped_fingerprint: proof.second_mapped_fingerprint,
        confirmed_observation_offer_ids: proof.confirmed_offer_ids,
        executable_price_offer_ids: classification.rows.filter(row => row.changed_fields.price).map(row => String(row.offer_id)),
        quarantined_offer_ids: (classification.quarantined_rows || []).map(row => String(row.offer_id)), exclusions: [] };
    }
  }
  if (
    !options.isolateUnsafe &&
    classification.state !== "DRY_RUN_READY" ||
    !options.isolateUnsafe && classification.rows.length !== scope.approvedMappingCount
  ) {
    throw new RefreshError(
      classification.reason || "CLASSIFIER_BLOCKED",
      "full Whey Okay classifier blocked",
      "CLASSIFIER",
      classification.detail || {},
    );
  }
  const sourceByKey = new Map(feed.rows.map((row) => [row.source_key, row]));
  const recordByOffer = new Map(
    state.records.map((row) => [String(row.offer.id), row]),
  );
  const binding = migrationBinding(spec.environment);
  const head = process.env.GITHUB_SHA || git("rev-parse", "HEAD");
  const policyFingerprint = sha256(JSON.stringify(config));
  const adapterFingerprint = sha256(
    JSON.stringify({
      reader: fs.readFileSync(
        path.join(ROOT, "scripts/lib/ekm-google-product-feed-reader.js"),
        "utf8",
      ),
      feed_body: fs.readFileSync(path.join(ROOT, "scripts/lib/bounded-feed-body.js"), "utf8"),
      classifier: fs.readFileSync(
        path.join(ROOT, "scripts/lib/retailer-offer-sync/classifier.js"),
        "utf8",
      ),
      manifest_sha256: config.manifest_sha256,
      config,
    }),
  );
  const expectedStateFingerprint = canonicalHash(
    state.records.map((row) => ({
      product: row.product,
      variant: row.variant,
      mapping: row.mapping,
      offer: row.offer,
    })),
  );
  const plannedRows = options.reviewQueueSelection
    ? selectReviewQueueExecutionRows(
        classification,
        options.reviewQueueSelection,
      )
    : classification.rows;
  const rows = [];
  for (const classified of plannedRows) {
    const record = recordByOffer.get(String(classified.offer_id));
    const source = sourceFor(record, sourceByKey);
    let plan;
    if (classified.action === "VERIFY_NO_CHANGE") {
      plan = buildVerifiedNoChangePlan(
        verificationRecord(
          record,
          source,
          feed.semantic_fingerprint,
          capturedAt,
        ),
        {
          targetEnvironment: spec.environment,
          targetProjectRef: spec.ref,
          sourceSnapshotSha256s: new Set([feed.semantic_fingerprint]),
          now: new Date(capturedAt),
        },
      ).plan;
    } else {
      const built = buildExistingOfferUpdatePlan({
        product: record.product,
        variant: record.variant,
        retailer: record.retailer,
        mapping: record.mapping,
        offer: record.offer,
        source,
        sourceCapturedAt: capturedAt,
        sourceSnapshotFingerprint: feed.semantic_fingerprint,
      });
      invariant(
        built.changed.price === classified.changed_fields.price &&
          built.changed.stock === classified.changed_fields.stock &&
          built.changed.url === classified.changed_fields.url,
        "classifier/plan changed-field mismatch",
      );
      plan = built.plan;
    }
    rows.push({
      ...classified,
      atomic_plan: plan,
      policy_fingerprint: policyFingerprint,
    });
  }
  const artifacts = [];
  const batches = ordinaryPricePolicy && automaticPriceConfirmation
    ? confirmedPriceExecutionBatches(rows, automaticPriceConfirmation.confirmed_offer_ids, other => balancedExecutionBatches(other, 50), 50, 20)
    : balancedExecutionBatches(rows, 50);
  for (const batch of batches) {
    const part = batch.map(executionRow);
    const expected = sumDeltas(part);
    const actionManifestFingerprint = canonicalHash({
      state: "DRY_RUN_READY",
      rows: part,
      expected_deltas: expected,
    });
    artifacts.push(
      sealArtifact({
        kind: "retailer-existing-offer-mixed-batch-execution",
        retailer_slug: config.retailer_slug,
        retailer_id: String(config.retailer_id),
        target_environment: spec.environment,
        target_project_ref: spec.ref,
        target_database_identity: spec.identity,
        expected_migration_versions: binding.versions,
        expected_migration_fingerprint: binding.fingerprint,
        migration_fingerprint_algorithm: "SHA-256",
        migration_fingerprint_version: "RSBI-CJ1",
        source_snapshot_fingerprint: feed.semantic_fingerprint,
        adapter_fingerprint: adapterFingerprint,
        policy_fingerprint: policyFingerprint,
        code_commit: head,
        expected_state_fingerprint: expectedStateFingerprint,
        source_captured_at: capturedAt,
        state: "DRY_RUN_READY",
        block: null,
        rows: part,
        expected_deltas: expected,
        action_manifest_fingerprint: actionManifestFingerprint,
      }),
    );
  }
  const manifest = state.records
    .map((row) => ({
      mapping_id: String(row.mapping.id),
      offer_id: String(row.offer.id),
      external_product_id: String(row.mapping.external_product_id),
      external_variant_id: String(row.mapping.external_variant_id),
      canonical_product_id: String(row.product.id),
      canonical_variant_id: String(row.variant.id),
    }))
    .sort((left, right) => Number(left.mapping_id) - Number(right.mapping_id));
  const sourceKeys = new Set(feed.rows.map((row) => row.source_key));
  const mappedKeys = new Set(state.records.map((row) => row.source_key));
  const discovery = {
    new_rows: feed.rows
      .filter((row) => !mappedKeys.has(row.source_key))
      .map((row) => ({
        source_key: row.source_key,
        title: row.title,
        price: row.price,
        in_stock: row.in_stock,
        url: row.url,
      })),
    missing_rows: state.records
      .filter((row) => !sourceKeys.has(row.source_key))
      .map((row) => ({
        source_key: row.source_key,
        mapping_id: row.mapping.id,
        offer_id: row.offer.id,
      })),
  };
  const shippingDifferences = state.records.flatMap((record) => {
    const source = sourceByKey.get(record.source_key);
    return source &&
      money(source.feed_shipping_cost) !== money(record.offer.shipping_cost)
      ? [
          {
            source_key: record.source_key,
            mapping_id: record.mapping.id,
            offer_id: record.offer.id,
            stored_shipping_cost: money(record.offer.shipping_cost),
            feed_shipping_cost: money(source.feed_shipping_cost),
            preserved: true,
          },
        ]
      : [];
  });
  if (diagnostic) {
    diagnostic.approved_mapping_count = scope.approvedMappingCount;
    diagnostic.mappings_matched =
      scope.approvedMappingCount - discovery.missing_rows.length;
    diagnostic.mappings_missing = discovery.missing_rows.length;
    diagnostic.guard_results.push({
      guard: "APPROVED_MANIFEST_COVERAGE",
      result: approvedManifestCoverage(
        discovery.missing_rows,
        options.isolateUnsafe,
      ),
      expected: scope.approvedMappingCount,
      matched: diagnostic.mappings_matched,
      missing: discovery.missing_rows.length,
    });
  }
  return {
    target,
    spec,
    capturedAt,
    feed,
    sourceVariants,
    classification,
    artifacts,
    manifest,
    manifestFingerprint: canonicalHash({
      approved_manifest_sha256: approved.sha256,
      environment: spec.environment,
      rows: manifest,
    }),
    approvedManifestSha256: approved.sha256,
    approvedMappingCount: scope.approvedMappingCount,
    legacyMappingCount: scope.legacyMappingCount,
    reviewedMassOos: reviewedAuthorization.review,
    binding,
    head,
    discovery,
    shippingDifferences,
    isolateUnsafe: options.isolateUnsafe,
    automaticPriceConfirmation,
  };
}
function buildReviewQueueRun(target, state, selection) {
  return buildRun(target, state, null, {
    isolateUnsafe: true,
    reviewQueueSelection: selection,
  });
}
function buildIdempotencyRun(target, state) {
  return buildRun(target, state, null, { isolateUnsafe: true });
}
function executionExpiry(feed, rows) {
  const now = Date.now();
  const sourceKeys = new Set(rows.map(row => `${row.external_product_id}:${row.external_variant_id}`));
  let expiresAt = now + 14 * 60_000;
  for (const source of feed.rows) {
    if (source.price_valid_until && sourceKeys.has(source.source_key)) {
      expiresAt = Math.min(expiresAt, Date.parse(source.price_valid_until));
    }
  }
  if (!(expiresAt > now)) {
    throw new RefreshError("SOURCE_PRICE_WINDOW_EXPIRED", "Whey Okay source price window expired", "SOURCE_GUARD");
  }
  return new Date(expiresAt).toISOString();
}
function validationRequest(run, artifact) {
  const expires = executionExpiry(run.feed, artifact.rows);
  const guard = guardrailsFor(
    artifact.rows,
    run.feed.product_count,
    artifact.policy_fingerprint,
  );
  const request = {
    schema_version: 1,
    kind: "retailer-existing-offer-mixed-batch-read-only-validation",
    artifact,
    validation_expires_at: expires,
    [`${run.target}_project_ref`]: run.spec.ref,
    [`${run.target}_database_identity`]: run.spec.identity,
    expected_migration_versions: run.binding.versions,
    expected_migration_fingerprint: run.binding.fingerprint,
    migration_fingerprint_algorithm: "SHA-256",
    migration_fingerprint_version: "RSBI-CJ1",
    code_commit: run.head,
    source_snapshot_fingerprint: artifact.source_snapshot_fingerprint,
    policy_fingerprint: artifact.policy_fingerprint,
    action_manifest_fingerprint: artifact.action_manifest_fingerprint,
    artifact_fingerprint: artifact.artifact_fingerprint,
    guardrails: guard,
    batch_fingerprint: canonicalHash({
      artifact_fingerprint: artifact.artifact_fingerprint,
      action_manifest_fingerprint: artifact.action_manifest_fingerprint,
      policy_fingerprint: artifact.policy_fingerprint,
      source_snapshot_fingerprint: artifact.source_snapshot_fingerprint,
      row_count: artifact.rows.length,
      rows: artifact.rows,
    }),
    package_fingerprint: null,
  };
  const proof = priceConfirmationForChild(run.automaticPriceConfirmation, artifact, canonicalHash);
  if (proof) request.retailer_price_confirmation = proof;
  if (run.automationReviewDecision) {
    return bindAutomationReviewDecision(request, run.automationReviewDecision);
  }
  request.package_fingerprint = canonicalHash(request);
  return request;
}
async function validate(run) {
  const outputs = [];
  for (const artifact of run.artifacts) {
    const request = validationRequest(run, artifact);
    const call = await roleCall(run.target, "validator", true, (client) =>
      client.query(
        "select public.validate_retailer_offer_sync_batch_read_only($1::jsonb) result",
        [request],
      ),
    );
    const result = call.result.rows[0].result;
    invariant(
      result.valid &&
        result.status === "DRY_RUN_VALIDATED" &&
        Number(result.row_count) === artifact.rows.length,
      "validator rejected child",
    );
    outputs.push({ request, result, identity: call.identity });
  }
  return outputs;
}
function registrationRequest(run, validations = []) {
  const parentId = crypto.randomUUID();
  const children = run.artifacts.map((artifact, index) => bindSeasonalRegistration({
    child_plan_id: crypto.randomUUID(),
    artifact,
  }, validations[index]));
  const workflow = {
    repository:
      process.env.GITHUB_REPOSITORY || "SupplementScout/supplementscout",
    run_id: process.env.GITHUB_RUN_ID || `local-${Date.now()}`,
    run_attempt: process.env.GITHUB_RUN_ATTEMPT || "1",
    actor: process.env.GITHUB_ACTOR || "local-authorised-operator",
  };
  const expiresAt = executionExpiry(run.feed, run.artifacts.flatMap(artifact => artifact.rows));
  const parentHashInput = {
    schema_version: 1,
    kind: "retailer-existing-offer-sync-parent",
    parent_plan_id: parentId,
    target_environment: run.spec.environment,
    target_project_ref: run.spec.ref,
    target_database_identity: run.spec.identity,
    retailer_id: String(config.retailer_id),
    source_country: "GB",
    source_snapshot_fingerprint: run.feed.semantic_fingerprint,
    source_captured_at: run.capturedAt,
    manifest_fingerprint: run.manifestFingerprint,
    approved_manifest_sha256: run.approvedManifestSha256,
    child_plan_ids: children.map((row) => row.child_plan_id),
    child_fingerprints: children.map(
      (row) => row.artifact.artifact_fingerprint,
    ),
    code_commit: run.head,
    expires_at: expiresAt,
    workflow,
  };
  const request = {
    schema_version: 1,
    kind: "retailer-existing-offer-sync-control-plan-registration",
    target_environment: run.spec.environment,
    target_project_ref: run.spec.ref,
    target_database_identity: run.spec.identity,
    retailer_id: String(config.retailer_id),
    retailer_slug: config.retailer_slug,
    source_platform: "EKM_GOOGLE_PRODUCT_FEED",
    source_domain: "wheyokay.com",
    source_country: "GB",
    source_snapshot_fingerprint: run.feed.semantic_fingerprint,
    source_captured_at: run.capturedAt,
    approved_manifest_sha256: run.approvedManifestSha256,
    manifest: run.manifest,
    manifest_fingerprint: run.manifestFingerprint,
    parent_plan_id: parentId,
    parent_plan_fingerprint: canonicalHash(parentHashInput),
    children,
    code_commit: run.head,
    expires_at: expiresAt,
    workflow,
    request_fingerprint: null,
  };
  request.request_fingerprint = canonicalHash(request);
  return request;
}
async function register(run, request) {
  const call = await roleCall(run.target, "validator", false, (client) =>
    client.query(
      "select public.register_whey_okay_offer_sync_control_plan($1::jsonb) result",
      [request],
    ),
  );
  const result = call.result.rows[0].result;
  invariant(
    result.status === "REGISTERED" &&
      Number(result.mapping_count) === run.approvedMappingCount &&
      Number(result.child_count) === run.artifacts.length &&
      Number(result.business_writes) === 0,
    "registration failed",
  );
  return { result, identity: call.identity };
}
async function approveAndExecute(run, registration, validations, diagnostic = null) {
  const results = [];
  const expiresAt = registration.expires_at;
  const progress = diagnostic
    ? createSequentialExecutionProgress(diagnostic, registration.children)
    : null;
  invariant(
    Date.parse(expiresAt) > Date.now() &&
      Date.parse(expiresAt) <= Date.now() + 15 * 60_000,
    "registered approval expiry is invalid",
  );
  for (let index = 0; index < registration.children.length; index += 1) {
    const child = registration.children[index];
    progress?.start(index);
    const artifact = child.artifact;
    const executionFingerprint = canonicalHash({
      child_plan_id: child.child_plan_id,
      artifact_fingerprint: artifact.artifact_fingerprint,
      target_environment: run.spec.environment,
      project_ref: run.spec.ref,
      database_identity: run.spec.identity,
      expected_migration_versions: run.binding.versions,
      expected_migration_fingerprint: run.binding.fingerprint,
      migration_fingerprint_algorithm: "SHA-256",
      migration_fingerprint_version: "RSBI-CJ1",
    });
    const approvalRequest = {
      schema_version: 1,
      child_plan_id: child.child_plan_id,
      parent_plan_fingerprint: registration.parent_plan_fingerprint,
      child_plan_fingerprint: artifact.artifact_fingerprint,
      artifact,
      execution_fingerprint: executionFingerprint,
      expected_migration_versions: run.binding.versions,
      expected_migration_fingerprint: run.binding.fingerprint,
      migration_fingerprint_algorithm: "SHA-256",
      migration_fingerprint_version: "RSBI-CJ1",
      approved_by: `github-whey-okay-sync:${registration.workflow.run_id}`,
      expires_at: expiresAt,
      [`${run.target}_project_ref`]: run.spec.ref,
      [`${run.target}_database_identity`]: run.spec.identity,
    };
    let approved;
    try {
      approvalRequest.expires_at = confirmedPriceApprovalExpiry(run, artifact, validations[index], expiresAt);
      approved = await roleCall(run.target, "approver", false, (client) =>
        client.query(
          "select public.approve_retailer_offer_sync_batch($1::jsonb) result",
          [approvalRequest],
        ),
      );
    } catch (error) {
      throw progress ? progress.failed(error) : error;
    }
    let approval;
    try {
      approval = approved.result.rows[0].result;
      invariant(approval.status === "APPROVED", "approval failed");
      progress?.approved(approval);
    } catch (error) {
      throw progress ? progress.failed(error) : error;
    }
    const executeRequest = {
      schema_version: 1,
      approval_id: approval.approval_id,
      execution_fingerprint: executionFingerprint,
      expected_migration_versions: run.binding.versions,
      expected_migration_fingerprint: run.binding.fingerprint,
      migration_fingerprint_algorithm: "SHA-256",
      migration_fingerprint_version: "RSBI-CJ1",
      [`${run.target}_project_ref`]: run.spec.ref,
      [`${run.target}_database_identity`]: run.spec.identity,
      requested_at: new Date().toISOString(),
      explicit_allow: true,
    };
    let executed;
    try {
      executed = await roleCall(run.target, "executor", false, (client) =>
        client.query(
          "select public.execute_retailer_offer_sync_batch($1::jsonb) result",
          [executeRequest],
        ),
      );
    } catch (error) {
      throw progress ? progress.failed(error) : error;
    }
    let result;
    try {
      result = executed.result.rows[0].result;
      invariant(
        result.status === "APPLIED" &&
          Number(result.row_approvals_created) === artifact.rows.length,
        "executor failed",
      );
      progress?.applied(result);
    } catch (error) {
      throw progress ? progress.failed(error) : error;
    }
    results.push({ validation: validations[index].result, approval, result });
  }
  return results;
}
function classificationCounts(rows) {
  const result = {};
  for (const row of rows) result[row.action] = (result[row.action] || 0) + 1;
  return result;
}
function approvedManifestCoverage(missingRows, isolateUnsafe) {
  if (missingRows.length === 0) return "PASS";
  return isolateUnsafe ? "PASS_WITH_REVIEW" : "BLOCK";
}
function changeSummary(rows) {
  return rows
    .filter((row) => row.action !== "VERIFY_NO_CHANGE")
    .map((row) => ({
      source_key: `${row.external_product_id}:${row.external_variant_id}`,
      mapping_id: row.retailer_product_id,
      offer_id: row.offer_id,
      action: row.action,
      changed_fields: row.changed_fields,
      before: row.atomic_plan.expected_state.offer,
      after: row.atomic_plan.offer.values,
    }));
}
function writeRunReports(args, run, base) {
  const prefix = artifactPrefix(args.target, args.mode);
  write(`${prefix}-discovery-report.json`, {
    result: "PASS",
    discovery_only: true,
    new_feed_rows: run.discovery.new_rows,
  });
  write(`${prefix}-missing-row-report.json`, {
    result: approvedManifestCoverage(
      run.discovery.missing_rows,
      run.isolateUnsafe,
    ),
    missing_approved_rows: run.discovery.missing_rows,
  });
  write(`${prefix}-shipping-differences.json`, {
    result: "REPORT_ONLY",
    expected_previous_count:
      config.shipping_policy.previously_expected_difference_count,
    actual_count: run.shippingDifferences.length,
    shipping_mutations: 0,
    rows: run.shippingDifferences,
  });
  write(`${prefix}-change-summary.json`, {
    result: "PASS",
    classification: base.classification,
    changes: changeSummary(
      run.artifacts.flatMap((artifact) => artifact.rows),
    ),
  });
}
async function executeRefresh(args, diagnostic) {
  invariant(process.env.SAFE_UPDATE === undefined, "SAFE_UPDATE must be unset");
  invariant(git("branch", "--show-current") === "main", "main required");
  if (!process.env.GITHUB_ACTIONS) {
    invariant(
      git("status", "--porcelain", "--untracked-files=no") === "",
      "tracked worktree must be clean",
    );
  }
  const before = await readState(args.target);
  diagnostic.database_before = before.counts;
  const immutablePreflight = args.mode === "apply"
    ? loadImmutablePreflight(args.preflightArtifact, args)
    : null;
  const run = immutablePreflight
    ? immutablePreflight.run
    : await buildRun(args.target, before, diagnostic, {
        reviewedMassOosSelector: args["reviewed-mass-oos"] || null,
        isolateUnsafe: args.isolateUnsafe,
      });
  if (immutablePreflight) {
    diagnostic.source = run.feed.diagnostic;
    diagnostic.approved_mapping_count = run.approvedMappingCount;
    diagnostic.mappings_matched = run.approvedMappingCount - run.discovery.missing_rows.length;
    diagnostic.mappings_missing = run.discovery.missing_rows.length;
    diagnostic.guard_results.push({
      guard: "IMMUTABLE_PREFLIGHT",
      result: "PASS",
      payload_sha256: immutablePreflight.sealed.payload_sha256,
      source_snapshot_fingerprint: immutablePreflight.sealed.source_snapshot_fingerprint,
      source_captured_at: immutablePreflight.sealed.source_captured_at,
    });
  }
  if (
    approvedManifestCoverage(
      run.discovery.missing_rows,
      run.isolateUnsafe,
    ) === "BLOCK"
  ) {
    throw new RefreshError(
      "SOURCE_INCOMPLETE",
      "missing approved source identity",
      "SOURCE_GUARD",
      { missing_rows: run.discovery.missing_rows },
    );
  }
  const commonPricePolicy = confirmedPricePolicyFor(config, args.target);
  const reviewRows = commonPricePolicy
    ? (run.classification.quarantined_rows || []).map(row => reviewReportRow(row, { confirmedPricePolicy: commonPricePolicy }))
    : (run.classification.quarantined_rows || []).map((row) => ({ offer_id: String(row.offer_id), reason: row.reason, external_product_id: String(row.external_product_id), external_variant_id: String(row.external_variant_id) }));
  const executablePlanCount = run.classification.rows.length;
  if (run.artifacts.length === 0) {
    const output = { result: "PASS_WITH_REVIEW", mode: args.mode, target: args.target, approved_mapping_count: run.approvedMappingCount, executable_plan_count: 0, executed_plan_count: 0, review_row_count: reviewRows.length, blocked_row_count: 0, scope: { mappings: run.approvedMappingCount, offers: run.approvedMappingCount, children: 0, rows: 0 }, review_rows: reviewRows, validator_batches: 0, safe_update: "unset" };
    write(`${artifactPrefix(args.target, args.mode)}-${args.mode}.json`, output);
    return output;
  }
  const validations = await validate(run);
  diagnostic.validator_result = "PASS";
  diagnostic.guard_results.push({
    guard: "VALIDATOR",
    result: reviewRows.length ? "PASS_WITH_REVIEW" : "PASS",
    batches: validations.length,
  });
  const classification = classificationCounts(run.classification.rows);
  const executionRows = run.artifacts.flatMap(artifact => artifact.rows);
  const expectedDeltas = sumDeltas(executionRows);
  const base = {
    result: reviewRows.length ? "PASS_WITH_REVIEW" : "PASS",
    mode: args.mode,
    target: args.target,
    approved_mapping_count: run.approvedMappingCount,
    executable_plan_count: executablePlanCount,
    executed_plan_count: 0,
    review_row_count: reviewRows.length,
    blocked_row_count: 0,
    project_ref: run.spec.ref,
    source: run.feed.diagnostic,
    manifest: {
      sha256: run.approvedManifestSha256,
      rows: run.approvedMappingCount,
    },
    scope: {
      mappings: run.approvedMappingCount,
      offers: run.approvedMappingCount,
      legacy_excluded: run.legacyMappingCount,
      children: run.artifacts.length,
    },
    classification,
    review_rows: reviewRows,
    execution_offer_ids: executionRows.map(row => String(row.offer_id)),
    expected_deltas: expectedDeltas,
    discovery: {
      new_rows: run.discovery.new_rows.length,
      missing_rows: run.discovery.missing_rows.length,
    },
    shipping_differences: {
      expected_previous: config.shipping_policy.previously_expected_difference_count,
      actual: run.shippingDifferences.length,
      mutations: 0,
    },
    reviewed_mass_oos: run.reviewedMassOos,
    validator_batches: validations.length,
    safe_update: "unset",
  };
  writeRunReports(args, run, base);
  if (args.mode === "dry-run") {
    const sealedPreflight = sealImmutablePreflight(run);
    write(immutablePreflightName(args.target), sealedPreflight);
    base.immutable_preflight = {
      file: immutablePreflightName(args.target),
      payload_sha256: sealedPreflight.payload_sha256,
      source_snapshot_fingerprint: sealedPreflight.source_snapshot_fingerprint,
      source_captured_at: sealedPreflight.source_captured_at,
    };
    write(`${artifactPrefix(args.target, args.mode)}-dry-run.json`, base);
    return base;
  }
  const registration = registrationRequest(run, validations);
  assertConfirmedPriceRegistrationWindow(run, registration, validations);
  diagnostic.database_writes_attempted = 1;
  const registered = await register(run, registration);
  diagnostic.control_writes_completed = 1 + run.artifacts.length;
  const executions = await approveAndExecute(run, registration, validations, diagnostic);
  diagnostic.approver_result = "PASS";
  diagnostic.executor_result = "PASS";
  diagnostic.approvals_created = executions.length;
  diagnostic.approvals_consumed = executions.length;
  const after = await readState(args.target);
  for (const key of [
    "products",
    "active_products",
    "product_variants",
    "retailer_products",
    "offers",
    "retailers",
  ]) {
    invariant(
      Number(after.counts[key]) === Number(before.counts[key]),
      `forbidden ${key} row-count delta`,
    );
  }
  invariant(
    JSON.stringify(after.reviewed_exceptions) ===
      JSON.stringify(before.reviewed_exceptions),
    "reviewed exception changed",
  );
  const historyDelta =
    Number(after.counts.price_history) - Number(before.counts.price_history);
  const expectedHistory = Number(expectedDeltas.row_count_deltas.price_history);
  invariant(historyDelta === expectedHistory, "price-history delta mismatch");
  diagnostic.database_after = after.counts;
  diagnostic.database_writes_completed = executions.length;
  diagnostic.business_writes_completed = executablePlanCount;
  const output = {
    ...base,
    executed_plan_count: executablePlanCount,
    registration: registered.result,
    executions: executions.map((row) => row.result),
    business: {
      products_delta: 0,
      active_products_delta: 0,
      variants_delta: 0,
      mappings_delta: 0,
      offers_delta: 0,
      retailers_delta: 0,
      price_history_delta: historyDelta,
      offers_refreshed: executablePlanCount,
      shipping_mutations: 0,
      reviewed_exception_mutations: 0,
    },
    approvals: {
      created: executions.length,
      consumed: executions.length,
    },
    recovery_calls: 0,
  };
  write(`${artifactPrefix(args.target, args.mode)}-apply.json`, output);
  return output;
}
async function executeControlDiagnostic(args, diagnostic) {
  invariant(args.mode === "control-diagnostic", "control diagnostic mode required");
  invariant(process.env.SAFE_UPDATE === undefined, "SAFE_UPDATE must be unset");
  const readback = await roleCall(args.target, "validator", true, async (client) => {
    const stateResult = await client.query(
      "select public.read_retailer_offer_sync_approved_state($1::bigint) state",
      [config.retailer_id],
    );
    const inventoryResult = await client.query(
      "select public.read_active_retailer_parent_inventory_v1() inventory",
    );
    return {
      state: normalizeStatePayload(stateResult.rows[0].state),
      inventory: normalizeStatePayload(inventoryResult.rows[0].inventory),
    };
  });
  const state = readback.result.state;
  const inventory = readback.result.inventory;
  const scope = scopeForTarget(args.target);
  invariant(state.retailer.id === config.retailer_id, "retailer identity drift");
  invariant(
    state.counts.approved_mappings === scope.approvedMappingCount &&
      state.counts.approved_offers === scope.approvedMappingCount &&
      state.counts.legacy_mappings === scope.legacyMappingCount,
    "Whey Okay approved/legacy scope drift",
  );
  const controls = blockingControlSummary(state.controls);
  invariant(
    Number(inventory.active_parent_count) === controls.counts.parents &&
      Array.isArray(inventory.active_parents) &&
      inventory.active_parents.length === controls.counts.parents,
    "active parent inventory/count mismatch",
  );
  diagnostic.database_before = state.counts;
  diagnostic.control_guard = controls;
  diagnostic.active_parent_inventory = inventory;
  const output = {
    schema_version: 1,
    kind: "whey-okay-control-guard-readback",
    result: controls.blocking_keys.length ? "BLOCKED_CONTROL" : "CLEAR",
    target: args.target,
    retailer_id: String(config.retailer_id),
    controls,
    active_parent_inventory: inventory,
    catalogue_counts: state.counts,
    read_transactions: 1,
    read_rpcs: 2,
    database_writes: 0,
    business_writes: 0,
    control_writes: 0,
    source_capture_started: false,
    retry_or_replay: false,
  };
  write(`${artifactPrefix(args.target, args.mode)}-control-diagnostic.json`, output);
  return output;
}
async function runWithDiagnostic(
  argv = process.argv.slice(2),
  { operation = executeRefresh, outDir = OUT, env = process.env } = {},
) {
  fs.mkdirSync(outDir, { recursive: true });
  const diagnostic = diagnosticTemplate(argv, env);
  const target = diagnostic.target;
  const mode = diagnostic.mode;
  const name = `${artifactPrefix(target, mode, env)}-diagnostic.json`;
  write(name, diagnostic, outDir);
  try {
    const args = parseArgs(argv);
    const result = await operation(args, diagnostic);
    Object.assign(diagnostic, {
      result: "PASS",
      completed_at: new Date().toISOString(),
      failure_stage: null,
      error_code: null,
      error_message: null,
    });
    write(name, diagnostic, outDir);
    return { result, diagnostic, diagnostic_path: path.join(outDir, name) };
  } catch (error) {
    Object.assign(diagnostic, {
      result: "FAIL",
      completed_at: new Date().toISOString(),
      failure_stage: error.stage || "STARTUP_OR_INTERNAL",
      error_code: error.code || "INTERNAL_ERROR",
      error_message: error.message,
    });
    if (error.detail && Object.keys(error.detail).length) {
      diagnostic.error_detail = error.detail;
    }
    write(name, diagnostic, outDir);
    throw error;
  }
}
async function main(argv = process.argv.slice(2)) {
  const mode = argv.find((value) => value.startsWith("--mode="))?.slice(7);
  const completed = await runWithDiagnostic(argv, {
    operation: mode === "control-diagnostic" ? executeControlDiagnostic : executeRefresh,
  });
  console.log(JSON.stringify(completed.result));
  return completed.result;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.stack || error);
    process.exitCode = 1;
  });
}

module.exports = {
  RefreshError,
  approveAndExecute,
  authorizeReviewedMassOos,
  approvedManifestCoverage,
  artifactPrefix,
  balancedExecutionBatches,
  blockingControlSummary,
  buildIdempotencyRun,
  buildReviewQueueRun,
  buildRun,
  changeSummary,
  confirmMappedFeedScope,
  deliveredTotalForSourcePrice,
  diagnosticTemplate,
  guardrailsFor,
  hasBlockingControls,
  loadManifest,
  loadImmutablePreflight,
  loadReviewedMassOosManifest,
  mappedFeedConfirmation,
  seasonalFeedQuotes,
  immutablePreflightName,
  parseArgs,
  readState,
  executeControlDiagnostic,
  register,
  registrationRequest,
  runWithDiagnostic,
  sealImmutablePreflight,
  sourceCapturedAt,
  sourceHealth,
  safeUpdateDisabled,
  targetFor,
  validationRequest,
  validate,
};
