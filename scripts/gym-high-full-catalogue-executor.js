const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");
const { postgresClientConfig } = require("./lib/secure-postgres");
const { loadDryRunArtifact } = require("./import-products");
const { assertApproval, inspectVariants } = require("./gym-high-reviewed-catalogue-bootstrap");
const { shippingCostForPrice } = require("./gym-high-shipping-policy");
const { deltasForExistingOfferPlan, sumDeltas } = require("./lib/retailer-offer-sync/action-contract");
const { fingerprint } = require("./lib/retailer-offer-sync/artifacts");
const { confirmedPricePolicyFor, ordinaryPriceOnlyOfferIds } = require("./lib/retailer-offer-sync/classifier");
const { assertSource } = require("./gym-high-full-catalogue-feed-builder");

const ROOT = path.resolve(__dirname, "..");
const PROJECT_REF = "aftboxmrdgyhizicfsfu";
const APPROVAL_FINGERPRINT = "b5886eda9300b9cfb5319f868ad5b87e7e6b01b0b77d3d7c4ac270681c101919";
const APPROVAL = path.join(ROOT, "config", "retailers", "gym-high-reviewed-full-catalogue-2026-08-01.json");
const PRICE_CONFIRMATION_TTL_MS = 15 * 60 * 1000;

function fail(message) { throw new Error(message); }

function parseArgs(argv) {
  const out = {};
  for (const argument of argv) {
    const match = argument.match(/^--(mode|report|artifact|output)=(.*)$/);
    if (!match || out[match[1]] !== undefined) fail(`Invalid argument ${argument}`);
    out[match[1]] = match[2];
  }
  if (!["validate", "apply"].includes(out.mode)) fail("Required --mode=validate|apply");
  for (const key of ["report", "artifact", "output"]) {
    if (!out[key]) fail(`Required --${key}=<path>`);
    out[key] = path.resolve(out[key]);
  }
  const relative = path.relative(path.join(ROOT, "tmp"), out.output);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) fail("Output must be inside repository tmp");
  return out;
}

function credential(kind) {
  const value = process.env[`GYM_HIGH_${kind.toUpperCase()}_DATABASE_URL`];
  if (!value) fail(`Missing GYM_HIGH_${kind.toUpperCase()}_DATABASE_URL`);
  const parsed = new URL(value);
  if (parsed.href.includes("hxnrsyyqffztlvcrtgbf")) fail(`${kind} credential points to staging`);
  return parsed.href;
}

async function openRoleClient(kind) {
  const client = new Client(postgresClientConfig({
    connectionString: credential(kind),
    applicationName: `gym-high-full-catalogue-${kind}`,
  }));
  await client.connect();
  return client;
}

async function roleTransaction(client, kind, callback) {
  try {
    await client.query("begin");
    await client.query("select set_config('app.retailer_catalogue_production_marker','1',true),set_config('app.retailer_catalogue_allow','1',true)");
    await client.query(`set role retailer_catalogue_production_${kind}`);
    const identity = (await client.query("select current_user")).rows[0].current_user;
    if (identity !== `retailer_catalogue_production_${kind}`) fail(`${kind} role mismatch`);
    const result = await callback(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  }
}

function validateInputs(options, dependencies = {}) {
  const approval = assertApproval(dependencies.approval || JSON.parse(fs.readFileSync(APPROVAL, "utf8")));
  const report = dependencies.report || JSON.parse(fs.readFileSync(options.report, "utf8"));
  const loaded = dependencies.loaded || loadDryRunArtifact(options.artifact);
  const artifact = loaded.artifact;
  const guardedRefresh = report.kind === "gym-high-guarded-existing-offer-refresh";
  const reviewRows = report.review_rows || [];
  const executableCount = report.executable_row_count ?? report.approved_row_count;
  if (
    !["PASS", "PASS_WITH_REVIEW"].includes(report.result) || (!guardedRefresh && report.kind !== "gym-high-reviewed-full-catalogue-feed") || report.database_writes !== 0 ||
    report.target_project_ref !== PROJECT_REF || report.approval_fingerprint !== APPROVAL_FINGERPRINT ||
    report.approved_row_count !== 66 || executableCount + reviewRows.length !== 66 || (report.review_row_count || 0) !== reviewRows.length || (!guardedRefresh && report.row_artifact_count !== executableCount) ||
    report.existing_mapping_count + report.mapping_create_count !== 66 ||
    report.existing_offer_count + report.offer_create_count !== 66 ||
    artifact.environment_marker !== (guardedRefresh ? "production" : "local") || artifact.plans.length !== executableCount || artifact.source_rows.length !== executableCount ||
    artifact.blocked_rows.length !== 0 || (!guardedRefresh && artifact.source_file_sha256 !== report.csv_sha256)
  ) fail("GYM HIGH full-catalogue report or artifact mismatch");
  if (guardedRefresh && (
    loaded.artifactSha256 !== report.artifact_sha256 || artifact.source_file_sha256 !== report.source_file_sha256 ||
    report.verified_no_change_count + report.standard_change_count !== executableCount ||
    !/^[0-9a-f]{64}$/.test(report.source_identity_fingerprint || "") ||
    !Number.isFinite(Date.parse(report.source_captured_at)) || Date.parse(report.source_captured_at) > Date.now() + 5 * 60_000 ||
    Date.parse(report.source_captured_at) < Date.now() - 24 * 60 * 60_000
  )) fail("GYM HIGH guarded refresh artifact mismatch");

  const approved = new Map();
  for (const family of approval.families) for (const variant of family.variants) {
    approved.set(`${family.external_product_id}:${variant.external_variant_id}`, { family, variant });
  }
  const reviewKeys = new Set(reviewRows.flatMap((row) => (row.external_variant_ids || []).map((variantId) => `${row.external_product_id}:${variantId}`)));
  if (reviewKeys.size !== reviewRows.length || [...reviewKeys].some((key) => !approved.has(key))) fail("GYM HIGH review scope is invalid");
  const sourceByRow = new Map(artifact.source_rows.map((row) => [String(row.row_number), row.normalized_source_row]));
  const variantsByFamily = new Map();
  const seen = new Set();
  const plans = [];
  for (const entry of artifact.plans) {
    const source = sourceByRow.get(String(entry.row_number));
    const plan = entry.resolved_plan;
    const sourceIdentity = entry.operation_type === "verify_offer_no_change" ? source?.source : source;
    const key = `${sourceIdentity?.external_product_id}:${sourceIdentity?.external_variant_id}`;
    const spec = approved.get(key);
    if (!spec || seen.has(key)) fail(`Unapproved or duplicate source row ${key}`);
    let url;
    try { url = new URL(plan.offer?.values?.url); } catch { fail(`Invalid offer URL for ${key}`); }
    if (
      !["standard_import", "verify_offer_no_change"].includes(entry.operation_type) || entry.plan_kind !== "feed" || String(entry.retailer_id) !== "1" ||
      plan.product?.action !== "existing" || String(plan.product.id) !== String(spec.family.product_id) ||
      plan.product_variant?.action !== "existing" || String(plan.product_variant.id) !== String(entry.operation_type === "verify_offer_no_change" ? source.target?.product_variant?.id : source.product_variant_id) ||
      plan.retailer?.action !== "existing" || String(plan.retailer.id) !== "1" ||
      !["create", "update", "noop"].includes(plan.retailer_product?.action) ||
      !["create", "update", "verify_no_change", "noop"].includes(plan.offer?.action) ||
      !["create", "noop"].includes(plan.price_history?.action) ||
      (entry.operation_type === "standard_import" && (String(source.product_id) !== String(spec.family.product_id) || source.product_name !== spec.family.expected_name ||
      source.retailer_name !== "GYM HIGH" || source.retailer_website !== "https://gymhigh.co.uk" ||
      source.shipping_known !== "true" || Number(source.shipping_cost) !== shippingCostForPrice(source.price) || source.is_for_sale !== "true")) ||
      plan.offer?.values?.shipping_cost == null || Number(plan.offer.values.shipping_cost) !== shippingCostForPrice(plan.offer.values.price) ||
      url.protocol !== "https:" || url.hostname !== "gymhigh.co.uk"
    ) fail(`Unsafe resolved plan for ${key}`);
    if (entry.operation_type === "verify_offer_no_change" && (
      !guardedRefresh || plan.retailer_product.action !== "noop" || plan.offer.action !== "verify_no_change" ||
      plan.price_history.action !== "noop" || source.source_captured_at !== report.source_captured_at ||
      source.source_snapshot_sha256 !== report.source_identity_fingerprint
    )) fail(`Unsafe verified no-change plan for ${key}`);
    if (guardedRefresh && (
      plan.product.action !== "existing" || plan.product_variant.action !== "existing" || plan.retailer.action !== "existing" ||
      !["noop", "update"].includes(plan.retailer_product.action) || !["verify_no_change", "update"].includes(plan.offer.action) ||
      !["noop", "create"].includes(plan.price_history.action)
    )) fail(`Guarded refresh attempted to create catalogue state for ${key}`);
    const expected = plan.expected_state?.product_variant;
    if (!expected || String(expected.id) !== String(plan.product_variant.id) || String(expected.product_id) !== String(spec.family.product_id) || expected.is_active !== true) fail(`Canonical variant evidence mismatch for ${key}`);
    if (!variantsByFamily.has(String(spec.family.external_product_id))) variantsByFamily.set(String(spec.family.external_product_id), []);
    variantsByFamily.get(String(spec.family.external_product_id)).push(expected);
    if (plan.retailer_product.action === "create" && plan.expected_state?.retailer_product != null) fail(`Mapping create precondition mismatch for ${key}`);
    if (plan.offer.action === "create" && plan.expected_state?.offer != null) fail(`Offer create precondition mismatch for ${key}`);
    seen.add(key);
    plans.push(entry);
  }
  if (seen.size + reviewKeys.size !== 66 || [...seen].some((key) => reviewKeys.has(key))) fail("GYM HIGH execution scope is incomplete");
  for (const family of approval.families) {
    const executableVariants = family.variants.filter((variant) => !reviewKeys.has(`${family.external_product_id}:${variant.external_variant_id}`));
    if (!executableVariants.length) continue;
    const inspected = inspectVariants({ ...family, variants: executableVariants }, variantsByFamily.get(String(family.external_product_id)) || []);
    if (inspected.length !== executableVariants.length || inspected.some((row) => row.action === "CREATE_VARIANT")) fail(`Canonical family binding mismatch for ${family.external_product_id}`);
  }
  return { loaded, plans: plans.sort((a, b) => Number(a.row_number) - Number(b.row_number)) };
}

function ordinaryPriceCandidates(plans) {
  const policy = confirmedPricePolicyFor({ id: 1, slug: "gym-high" }, "production", "atomic-offer");
  const rows = plans.map(({ resolved_plan: plan }) => {
    const before = plan.expected_state.offer, after = plan.offer.values, mapping = plan.expected_state.retailer_product;
    const externalIdentity = { external_product_id: mapping.external_product_id, external_variant_id: mapping.external_variant_id };
    return { offer_id: String(plan.offer.id), action: plan.offer.action === "update" && plan.retailer_product.action === "noop"
      && plan.price_history.action === "create" && before.in_stock === true && before.url === after.url ? "UPDATE_PRICE" : "VERIFY_NO_CHANGE",
      target: { ...before, ...externalIdentity }, source: { ...after, ...externalIdentity } };
  });
  const eligible = new Set(ordinaryPriceOnlyOfferIds({ rows }, policy));
  return rows.filter(row => eligible.has(row.offer_id));
}

function confirmScheduledPrices(plans, report, source, now) {
  const approval = assertApproval(JSON.parse(fs.readFileSync(APPROVAL, "utf8")));
  const before = Date.parse(report.source_captured_at), after = Date.parse(source.captured_at);
  const expires = before + PRICE_CONFIRMATION_TTL_MS;
  if (!(before < after && after <= now.getTime() && now.getTime() < expires)
      || source.source_identity_fingerprint !== report.source_identity_fingerprint) fail("GYM HIGH independent price source is stale or drifted");
  const observed = assertSource(approval, source, now);
  const candidates = ordinaryPriceCandidates(plans);
  const result = new Map();
  for (const row of candidates) {
    const quote = observed.get(`${row.source.external_product_id}:${row.source.external_variant_id}`);
    if (!quote || quote.in_stock !== true || Number(quote.price_gbp) !== Number(row.source.price)
        || quote.canonical_url !== row.source.url) fail(`GYM HIGH independent price changed for offer ${row.offer_id}`);
    result.set(row.offer_id, new Date(expires).toISOString());
  }
  return result;
}

function validateScheduledPlans(validated, report, freshSource = null, now = new Date()) {
  if (report.existing_mapping_count !== 66 || report.mapping_create_count !== 0 || report.existing_offer_count !== 66 || report.offer_create_count !== 0) fail("Scheduled refresh cannot create catalogue state");
  const confirmed = freshSource ? confirmScheduledPrices(validated.plans, report, freshSource, now) : new Map();
  let changed = 0;
  let priceChanged = 0;
  let newOutOfStock = 0;
  let currentOutOfStock = 0;
  let previousOutOfStock = 0;
  for (const entry of validated.plans) {
    const plan = entry.resolved_plan;
    const beforeMapping = plan.expected_state?.retailer_product;
    const before = plan.expected_state?.offer;
    const after = plan.offer?.values;
    if (!beforeMapping || !before || !after || !["update", "noop"].includes(plan.retailer_product.action) || !["update", "verify_no_change", "noop"].includes(plan.offer.action)) fail(`Scheduled refresh contains a create for row ${entry.row_number}`);
    if (after.shipping_cost == null || Number(after.shipping_cost) !== shippingCostForPrice(after.price)) fail(`Scheduled refresh violated the owner-confirmed shipping policy for row ${entry.row_number}`);
    let url;
    try { url = new URL(after.url); } catch { fail(`Scheduled refresh URL is invalid for row ${entry.row_number}`); }
    if (url.protocol !== "https:" || url.hostname !== "gymhigh.co.uk") fail(`Scheduled refresh URL escaped GYM HIGH for row ${entry.row_number}`);
    const priceChange = Number(before.price) !== Number(after.price);
    const stockChange = before.in_stock !== after.in_stock;
    const urlChange = before.url !== after.url;
    const independentlyConfirmed = confirmed.has(String(plan.offer.id));
    if ((priceChange || stockChange || urlChange) && !independentlyConfirmed) changed += 1;
    if (priceChange) {
      if (!independentlyConfirmed) priceChanged += 1;
      const absolute = Math.abs(Number(after.price) - Number(before.price));
      const ratio = absolute / Math.max(0.01, Number(before.price));
      if (ratio >= 0.6 || absolute >= 20) fail(`Scheduled refresh hard price anomaly for row ${entry.row_number}`);
    }
    if (before.in_stock === true && after.in_stock === false) newOutOfStock += 1;
    if (before.in_stock === false) previousOutOfStock += 1;
    if (after.in_stock === false) currentOutOfStock += 1;
  }
  const total = validated.plans.length;
  if (newOutOfStock >= 4 || currentOutOfStock / total > 0.35 || (currentOutOfStock - previousOutOfStock) / total > 0.05) fail("Scheduled refresh violates batch anomaly guardrails");
  if (changed / total > 0.2 || priceChanged / total >= 0.1) {
    const error = new Error("Scheduled refresh violates batch anomaly guardrails");
    if (!freshSource && priceChanged > 0 && ordinaryPriceCandidates(validated.plans).length) error.code = "GYM_HIGH_PRICE_CONFIRMATION_REQUIRED";
    throw error;
  }
  return confirmed;
}

async function executeEntry(entry, artifactSha256, runId, clients, confirmationExpiresAt = null) {
  const approval = await roleTransaction(clients.approver, "approver", async (client) => {
    const { rows } = await client.query(
      "select public.approve_product_import_plan($1::jsonb,$2,$3,$4,least(now()+interval '15 minutes',coalesce($5::timestamptz,'infinity'))) result",
      [entry.resolved_plan, artifactSha256, runId, "gym-high-reviewed-full-catalogue-v1", confirmationExpiresAt]
    );
    const approved = rows[0].result;
    if (approved.status !== "approved" || approved.artifact_sha256 !== artifactSha256 ||
        approved.plan_fingerprint !== entry.plan_fingerprint ||
        approved.source_row_fingerprint !== entry.source_row_fingerprint || approved.run_id !== runId) {
      fail(`Approval mismatch for row ${entry.row_number}`);
    }
    return approved;
  });
  const result = await roleTransaction(clients.executor, "executor", async (client) => {
    const { rows } = await client.query(
      "select public.apply_approved_product_import_plan($1::uuid,$2,$3,$4,$5::bigint,$6,$7) result",
      [approval.approval_id, artifactSha256, entry.plan_fingerprint, entry.source_row_fingerprint, entry.retailer_id, entry.plan_kind, runId]
    );
    const applied = rows[0].result;
    if (applied.approval_status !== "consumed" || applied.plan_fingerprint !== entry.plan_fingerprint ||
        applied.source_row_fingerprint !== entry.source_row_fingerprint ||
        applied.retailer_product_id == null || applied.offer_id == null) {
      fail(`Execution mismatch for row ${entry.row_number}`);
    }
    if (confirmationExpiresAt && (String(applied.offer_id) !== String(entry.resolved_plan.offer.id) ||
        String(applied.retailer_product_id) !== String(entry.resolved_plan.expected_state.retailer_product.id) ||
        applied.price_history_id == null)) {
      fail(`Confirmed GYM HIGH price receipt is incomplete for row ${entry.row_number}`);
    }
    return applied;
  });
  return { row_number: entry.row_number, approval_id: approval.approval_id, retailer_product_id: String(result.retailer_product_id), offer_id: String(result.offer_id), price_history_id: result.price_history_id == null ? null : String(result.price_history_id) };
}

function expectedOwnerConfirmation(builderReport) {
  const reviewRows = builderReport.review_rows || [];
  if (reviewRows.length === 0) return "OWNER_APPROVED_GYM_HIGH_SHIPPING_POLICY_2026_08_21_EXACT_66";
  if (reviewRows.length === 1 && String(reviewRows[0].external_product_id) === "701") {
    return "OWNER_APPROVED_GYM_HIGH_REFRESH_65_WITH_REVIEW_701_2026_09_10";
  }
  fail("Manual GYM HIGH apply has an unapproved review scope");
}

async function run(options) {
  const event = process.env.GITHUB_EVENT_NAME;
  if (process.env.GITHUB_ACTIONS !== "true" || process.env.GITHUB_REF !== "refs/heads/main" || process.env.GITHUB_REPOSITORY !== "SupplementScout/supplementscout" || !["workflow_dispatch", "schedule"].includes(event) || process.env.GYM_HIGH_APPROVAL_FINGERPRINT !== APPROVAL_FINGERPRINT) fail("GYM HIGH full-catalogue execution requires the protected GitHub context on main");
  const validated = validateInputs(options);
  const builderReport = JSON.parse(fs.readFileSync(options.report, "utf8"));
  let priceConfirmations = new Map();
  let priceCapture = null;
  if (event === "workflow_dispatch" && options.mode === "apply" && process.env.GYM_HIGH_OWNER_CONFIRMATION !== expectedOwnerConfirmation(builderReport)) fail("Manual GYM HIGH apply requires the exact owner confirmation");
  if (event === "schedule") {
    if (options.mode !== "apply") fail("Scheduled GYM HIGH refresh must use guarded apply mode");
    try {
      validateScheduledPlans(validated, builderReport);
    } catch (error) {
      const age = Date.now() - Date.parse(builderReport.source_captured_at);
      if (error.code !== "GYM_HIGH_PRICE_CONFIRMATION_REQUIRED" || process.env.GITHUB_RUN_ATTEMPT !== "1"
          || !(age >= 0 && age < PRICE_CONFIRMATION_TTL_MS)) throw error;
      const { buildCatalogueAudit } = require("./gym-high-catalogue-audit");
      const { loadScope } = require("./gym-high-source-monitor");
      const source = await buildCatalogueAudit(loadScope());
      priceConfirmations = validateScheduledPlans(validated, builderReport, source);
      priceCapture = { captured_at: source.captured_at, sha256: fingerprint(source) };
    }
  }
  const rows = [];
  const clients = {};
  try {
    if (options.mode === "apply") {
      clients.approver = await openRoleClient("approver");
      clients.executor = await openRoleClient("executor");
      const ordered = priceConfirmations.size ? [...validated.plans].sort((left, right) =>
        Number(priceConfirmations.has(String(right.resolved_plan.offer.id))) - Number(priceConfirmations.has(String(left.resolved_plan.offer.id)))) : validated.plans;
      for (const entry of ordered) {
        const expiry = priceConfirmations.get(String(entry.resolved_plan.offer.id)) || null;
        rows.push(await executeEntry(entry, validated.loaded.artifactSha256, validated.loaded.artifact.run_id, clients, expiry));
      }
    }
  } finally {
    await Promise.allSettled(Object.values(clients).map((client) => client.end()));
  }
  const reviewRows = builderReport.review_rows || [];
  const report = { schema_version: 1, kind: "gym-high-reviewed-full-catalogue-execution", result: reviewRows.length ? "PASS_WITH_REVIEW" : "PASS", mode: options.mode, target_project_ref: PROJECT_REF, approval_fingerprint: APPROVAL_FINGERPRINT, approved_mapping_count: 66, executable_plan_count: validated.plans.length, review_row_count: reviewRows.length, review_rows: reviewRows, validated_plan_count: validated.plans.length, executed_plan_count: rows.length, rows, completed_at: new Date().toISOString(),
    ...(builderReport.kind === "gym-high-guarded-existing-offer-refresh" ? {
      blocked_row_count: 0, execution_offer_ids: rows.length ? validated.plans.map(entry => String(entry.resolved_plan.expected_state.offer.id)) : [],
      expected_deltas: sumDeltas(validated.plans.map(entry => ({ expected_deltas: deltasForExistingOfferPlan(entry.resolved_plan) }))),
      ...(priceConfirmations.size ? {
        independently_confirmed_price_offer_ids: [...priceConfirmations.keys()],
        second_price_capture: priceCapture,
      } : {}),
    } : {}),
  };
  fs.mkdirSync(path.dirname(options.output), { recursive: true });
  fs.writeFileSync(options.output, `${JSON.stringify(report, null, 2)}\n`);
  return report;
}

if (require.main === module) run(parseArgs(process.argv.slice(2))).then((report) => console.log(JSON.stringify({ result: report.result, mode: report.mode, validated: report.validated_plan_count, executed: report.executed_plan_count }, null, 2))).catch((error) => { console.error(error.message); process.exitCode = 1; });

module.exports = { parseArgs, validateInputs, validateScheduledPlans, expectedOwnerConfirmation, executeEntry };
