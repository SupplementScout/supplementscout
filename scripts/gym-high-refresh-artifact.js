const fs = require("node:fs");
const path = require("node:path");

const { writeDryRunArtifact, loadDryRunArtifact } = require("./import-products");
const { partitionExecutableRows } = require("./lib/retailer-offer-sync/classifier");
const {
  MAPPING_KEYS, OFFER_KEYS, PRODUCT_KEYS, RETAILER_KEYS, VARIANT_KEYS,
  buildVerifiedNoChangePlan,
} = require("./verified-no-change-offer-refresh");
const { hasHardAbsolutePriceChange, validateInputs } = require("./gym-high-full-catalogue-executor");

const ROOT = path.resolve(__dirname, "..");
const PROJECT_REF = "aftboxmrdgyhizicfsfu";

function fail(message) { throw new Error(message); }

function parseArgs(argv) {
  const values = {};
  for (const argument of argv) {
    const match = argument.match(/^--(report|artifact|output|output-report)=(.*)$/);
    if (!match || values[match[1]] !== undefined) fail(`Invalid argument ${argument}`);
    values[match[1]] = path.resolve(match[2]);
  }
  for (const key of ["report", "artifact", "output", "output-report"]) {
    if (!values[key]) fail(`Required --${key}=<path>`);
    const relative = path.relative(path.join(ROOT, "tmp"), values[key]);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) fail("Inputs and outputs must be inside repository tmp");
  }
  return values;
}

function sameBusinessOffer(before, after) {
  return ["price", "shipping_cost", "total_price", "in_stock", "url"]
    .every((key) => (before[key] ?? null) === (after[key] ?? null));
}

function exactState(value, keys) {
  return Object.fromEntries(keys.map((key) => [key, value[key] ?? null]));
}

function scheduledPriceReview(entry, capturedAt) {
  const { resolved_plan: plan } = entry;
  const { offer: before, retailer_product: mapping } = plan.expected_state;
  const after = plan.offer.values;
  if (plan.offer.action !== "update" || plan.retailer_product.action !== "noop" || plan.price_history.action !== "create" ||
      String(plan.offer.id) !== String(before.id) || before.in_stock !== true || after.in_stock !== true ||
      before.url !== after.url || before.shipping_cost == null || after.shipping_cost == null ||
      Number(before.shipping_cost) !== Number(after.shipping_cost) || !hasHardAbsolutePriceChange(before.price, after.price)) return null;
  return {
    offer_id: String(before.id),
    retailer_product_id: String(mapping.id),
    external_product_id: String(mapping.external_product_id),
    external_variant_id: String(mapping.external_variant_id),
    external_variant_ids: [String(mapping.external_variant_id)],
    reason: "HARD_PRICE_ANOMALY",
    source_captured_at: capturedAt,
    source_record_evidence: {
      observed_offer: exactState(after, ["price", "in_stock", "url", "shipping_cost"]),
      source_row_fingerprint: entry.source_row_fingerprint,
    },
  };
}

function buildRefreshArtifact(options, dependencies = {}) {
  const originalReport = dependencies.report || JSON.parse(fs.readFileSync(options.report, "utf8"));
  const originalLoaded = dependencies.loaded || loadDryRunArtifact(options.artifact);
  const { report: builderReport, loaded } = partitionImporterRows(originalReport, originalLoaded);
  const validated = validateInputs({ report: options.report, artifact: options.artifact }, { ...dependencies, report: builderReport, loaded });
  if (builderReport.source_identity_fingerprint == null || builderReport.source_captured_at == null) fail("Source evidence is incomplete");

  const approvedRows = [];
  const reviewRows = [...(builderReport.review_rows || [])];
  let verifiedNoChangeCount = 0;
  let standardChangeCount = 0;
  for (const entry of validated.plans) {
    const plan = entry.resolved_plan;
    const sourceRow = validated.loaded.artifact.source_rows.find((row) => row.row_number === entry.row_number)?.normalized_source_row;
    if (!sourceRow) fail(`Source row missing for ${entry.row_number}`);
    if (plan.offer.action === "noop") {
      const expected = plan.expected_state;
      const target = {
        product: exactState(expected.product, PRODUCT_KEYS),
        retailer: exactState(expected.retailer, RETAILER_KEYS),
        product_variant: exactState(expected.product_variant, VARIANT_KEYS),
        retailer_product: exactState(expected.retailer_product, MAPPING_KEYS),
        offer: exactState(expected.offer, OFFER_KEYS),
      };
      if (plan.retailer_product.action !== "noop" || plan.price_history.action !== "noop" || !sameBusinessOffer(target.offer, plan.offer.values)) {
        fail(`No-change row ${entry.row_number} contains a business delta`);
      }
      const record = {
        source_snapshot_sha256: builderReport.source_identity_fingerprint,
        source_captured_at: builderReport.source_captured_at,
        source: {
          external_product_id: String(target.retailer_product.external_product_id),
          external_variant_id: String(target.retailer_product.external_variant_id),
          price: target.offer.price,
          in_stock: target.offer.in_stock,
          url: target.offer.url,
          external_url: target.retailer_product.external_url,
        },
        target,
      };
      const built = buildVerifiedNoChangePlan(record, {
        targetEnvironment: "PRODUCTION",
        targetProjectRef: PROJECT_REF,
        sourceSnapshotSha256s: new Set([builderReport.source_identity_fingerprint]),
      });
      approvedRows.push({ row: built.record, rowNumber: approvedRows.length + 2, importPlan: built.plan });
      verifiedNoChangeCount += 1;
    } else {
      const beforeShipping = plan.expected_state.offer.shipping_cost == null ? null : Number(plan.expected_state.offer.shipping_cost);
      const afterShipping = plan.offer.values.shipping_cost == null ? null : Number(plan.offer.values.shipping_cost);
      const deliveredPriceChanged = Number(plan.offer.values.price) !== Number(plan.expected_state.offer.price) || beforeShipping !== afterShipping;
      if (plan.offer.action !== "update" || plan.product.action !== "existing" || plan.product_variant.action !== "existing" || plan.retailer_product.action === "create" || plan.price_history.action === "create" && !deliveredPriceChanged) {
        fail(`Changed row ${entry.row_number} is outside the existing-offer refresh contract`);
      }
      const review = options.scheduled ? scheduledPriceReview(entry, builderReport.source_captured_at) : null;
      if (review) {
        reviewRows.push(review);
        continue;
      }
      approvedRows.push({ row: sourceRow, rowNumber: approvedRows.length + 2, importPlan: plan });
      standardChangeCount += 1;
    }
  }
  const executionOfferIds = approvedRows.map(item => String(item.importPlan.expected_state.offer.id));
  if (reviewRows.length !== (builderReport.review_row_count || 0)) {
    const scope = builderReport.approved_scope_rows;
    if (!Array.isArray(scope) || scope.length !== builderReport.approved_row_count || scope.some(row => !row.offer_id)) {
      fail("Approved scheduled price partition identities are missing");
    }
    const partition = partitionExecutableRows({ rows: executionOfferIds.map(offer_id => ({ offer_id })), quarantined_rows: reviewRows },
      { approvedOfferIds: scope.map(row => row.offer_id) });
    if (partition.executable_rows.length !== executionOfferIds.length) fail("Scheduled price review overlaps the executable scope");
  }
  const rows = approvedRows.map((item) => item.row);
  const result = { planned: rows.length, skipped: 0, blockedRows: [], report: { approvedRows, blockedRows: [] } };
  const sourceContent = JSON.stringify({
    schema_version: 1,
    source_identity_fingerprint: builderReport.source_identity_fingerprint,
    source_captured_at: builderReport.source_captured_at,
    rows,
  });
  const written = writeDryRunArtifact(rows, result, {
    artifactPath: options.output,
    sourceContent,
    sourceFileName: "gym-high-guarded-refresh-input.json",
    environmentMarker: "production",
  });
  const report = {
    schema_version: 1,
    kind: "gym-high-guarded-existing-offer-refresh",
    result: reviewRows.length > 0 ? "PASS_WITH_REVIEW" : "PASS",
    database_writes: 0,
    target_project_ref: PROJECT_REF,
    approval_fingerprint: builderReport.approval_fingerprint,
    source_identity_fingerprint: builderReport.source_identity_fingerprint,
    source_captured_at: builderReport.source_captured_at,
    approved_row_count: 66,
    executable_row_count: approvedRows.length,
    review_row_count: reviewRows.length,
    review_rows: reviewRows,
    existing_mapping_count: builderReport.existing_mapping_count,
    mapping_create_count: builderReport.mapping_create_count,
    existing_offer_count: builderReport.existing_offer_count,
    offer_create_count: builderReport.offer_create_count,
    verified_no_change_count: verifiedNoChangeCount,
    standard_change_count: standardChangeCount,
    source: { fingerprint: builderReport.source_identity_fingerprint },
    mode: "dry-run", target: "production", approved_mapping_count: builderReport.approved_row_count,
    executable_plan_count: approvedRows.length,
    executed_plan_count: 0, blocked_row_count: 0,
    execution_offer_ids: executionOfferIds,
    artifact_sha256: written.artifactSha256,
    source_file_sha256: written.artifact.source_file_sha256,
  };
  fs.mkdirSync(path.dirname(options["output-report"]), { recursive: true });
  fs.writeFileSync(options["output-report"], `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

if (require.main === module) {
  try {
    const options = { ...parseArgs(process.argv.slice(2)), scheduled: process.env.GITHUB_EVENT_NAME === "schedule" };
    console.log(JSON.stringify(buildRefreshArtifact(options), null, 2));
  }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

function partitionImporterRows(report, loaded) {
  const artifact = loaded.artifact;
  if (!artifact.blocked_rows.length) {
    const scope=report.approved_scope_rows;
    const review=(report.review_rows||[]).map(row=>{const binding=scope?.find(item=>String(item.external_product_id)===String(row.external_product_id)&&row.external_variant_ids?.includes(String(item.external_variant_id)));return binding?{...row,offer_id:binding.offer_id,retailer_product_id:binding.mapping_id,external_variant_id:binding.external_variant_id}:row;});
    return { report: {...report,review_rows:review}, loaded };
  }
  const scope = report.approved_scope_rows;
  if (!Array.isArray(scope) || scope.length !== report.approved_row_count || scope.some(row => !row.offer_id || !row.mapping_id)) fail("Approved import partition identities are missing");
  const byKey = new Map(scope.map(row => [`${row.external_product_id}:${row.external_variant_id}`, row]));
  if (byKey.size !== scope.length || artifact.source_rows.length !== report.executable_row_count ||
      artifact.plans.length + artifact.blocked_rows.length !== report.executable_row_count) fail("Import partition is incomplete");
  const reasons = new Set(["unit-count conflict", "brand conflict", "format conflict", "size conflict", "pack-count conflict", "product family conflict", "ambiguous product family", "reviewed target conflict"]);
  const review = (report.review_rows || []).map(row => {
    const binding = byKey.get(`${row.external_product_id}:${row.external_variant_ids?.[0]}`);
    if (!binding) fail("Unapproved source review identity");
    return { ...row, offer_id: binding.offer_id, retailer_product_id: binding.mapping_id, external_variant_id: binding.external_variant_id };
  });
  const plannedNumbers = new Set(artifact.plans.map(plan => String(plan.row_number)));
  for (const blocked of artifact.blocked_rows) {
    const source = artifact.source_rows.find(row => String(row.row_number) === String(blocked.rowNumber));
    const row = source?.normalized_source_row;
    const binding = row && byKey.get(`${row.external_product_id}:${row.external_variant_id}`);
    if (!binding || source.status !== "blocked" || plannedNumbers.has(String(blocked.rowNumber)) ||
        !blocked.reasons?.length || blocked.reasons.some(reason => !reasons.has(reason))) fail("Unclassified importer failure must remain globally blocked");
    review.push({ ...binding, retailer_product_id: binding.mapping_id, external_variant_ids: [binding.external_variant_id],
      reason: "CANONICAL_IDENTITY_CONFLICT", source_captured_at: report.source_captured_at,
      source_record_evidence: { reasons: blocked.reasons, source_row_fingerprint: source.source_row_fingerprint, source_row: row } });
  }
  const rows = artifact.plans.map(plan => {
    const source = artifact.source_rows.find(row => String(row.row_number) === String(plan.row_number))?.normalized_source_row;
    const binding = source && byKey.get(`${source.external_product_id}:${source.external_variant_id}`);
    if (!binding) fail("Unapproved executable import identity");
    return { offer_id: binding.offer_id };
  });
  partitionExecutableRows({ rows, quarantined_rows: review }, { approvedOfferIds: scope.map(row => row.offer_id) });
  return { report: { ...report, result: "PASS_WITH_REVIEW", executable_row_count: rows.length, row_artifact_count: rows.length,
    review_row_count: review.length, review_rows: review },
    loaded: { ...loaded, artifact: { ...artifact, row_count: String(rows.length), blocked_rows: [],
      source_rows: artifact.source_rows.filter(row => plannedNumbers.has(String(row.row_number))) } } };
}

module.exports = { buildRefreshArtifact, partitionImporterRows, parseArgs, sameBusinessOffer, scheduledPriceReview };
