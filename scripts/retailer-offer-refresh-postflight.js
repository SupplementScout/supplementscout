const { MEMBERSHIP, bindMembership, assertArtifactMembership, assertMembershipRows } = require("./lib/ebay-membership");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");
const { canonicalJson, normalizeDecimalString } = require("./lib/canonical-json");
const { canonicalizeTimestamps, timestampEpochNanoseconds } = require("./lib/canonical-timestamp");
const { reconcileApprovedCatalogueScope } = require("./lib/feed-variant-guards");
const { normalizeConnectionString, withPostgresRoleSession } = require("./lib/retailer-offer-sync/production-role-session");
const { mixedRefreshContract,sharedRunnerProfile } = require("./lib/retailer-offer-sync/mixed-refresh-profiles");

function sharedProfile(key) {
  const source = sharedRunnerProfile(key);
  return { retailerId: String(source.retailer_id), retailerName: source.retailer_name,
    credential: `${source.environment_prefix}_VALIDATOR_DATABASE_URL`,
    manifestPath: source.manifest_path, approvedMappingCount: source.approved_mapping_count };
}

const ROOT = path.resolve(__dirname, "..");
const VALIDATOR_LOGIN = "supplementscout_production_validator_login";
const VALIDATOR_ROLE = "retailer_catalogue_production_validator";
const PROFILES = Object.freeze({
  "gym-high": { retailerId:"1",retailerName:"GYM HIGH",credential:"GYM_HIGH_VALIDATOR_DATABASE_URL",approvedMappingCount:66 },
  "precision-performance-labs": sharedProfile("precision-performance-labs"),
  "holland-barrett": sharedProfile("holland-barrett"),
  "10-reps": {
    retailerId: "14",
    retailerName: "10 Reps",
    credential: "TEN_REPS_REFRESH_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/10reps-approved-offer-manifest.json",
    approvedMappingCount: 950,
  },
  "discount-supplements": {
    retailerId: "4",
    retailerName: "Discount Supplements",
    credential: "DISCOUNT_SUPPLEMENTS_REFRESH_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/discount-supplements-approved-offer-manifest.json",
    approvedMappingCount: 109,
  },
  "dolphin-fitness": {
    retailerId: "5",
    retailerName: "Dolphin Fitness",
    credential: "DOLPHIN_REFRESH_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/dolphin-vegan-protein-approved-offer-manifest.json",
    approvedMappingCount: 1,
  },
  "ebay-uk": {
    retailerId: "12",
    retailerName: "eBay UK",
    credential: "EBAY_REFRESH_VALIDATOR_DATABASE_URL",
    offerIds: MEMBERSHIP.offerIds,
    approvedMappingCount: MEMBERSHIP.count,
    membership: MEMBERSHIP,
  },
  "fit-house": {
    retailerId: "9",
    retailerName: "Fit House",
    credential: "FIT_HOUSE_SYNC_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/fit-house-approved-offer-manifest-owner-withdrawal-v2.json",
    approvedMappingCount: 284,
    physicalMappingCount: 286,
  },
  "gladiator-nutrition": {
    retailerId: "15",
    retailerName: "Gladiator Nutrition",
    credential: "GLADIATOR_NUTRITION_REFRESH_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/gladiator-nutrition-approved-offer-manifest.json",
    approvedMappingCount: 603,
  },
  "kior-health": {
    retailerId: "8",
    retailerName: "KIOR Health",
    credential: "KIOR_REFRESH_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/kior-approved-offer-manifest.json",
    approvedMappingCount: 11,
  },
  "jons-supplements": {
    retailerId: "10",
    retailerName: "Jon's Supplements",
    credential: "JONS_SYNC_VALIDATOR_DATABASE_URL",
    approvedMappingCount: 506,
  },
  "simply-supplements": {
    retailerId: "7",
    retailerName: "Simply Supplements",
    credential: "SIMPLY_SUPPLEMENTS_REFRESH_VALIDATOR_DATABASE_URL",
    approvedMappingCount: 120,
  },
  "six-pack-supplements": {
    retailerId: "11",
    retailerName: "6 Pack Supplements",
    credential: "SIX_PACK_SYNC_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/six-pack-approved-offer-manifest-owner-withdrawal-v2.json",
    approvedMappingCount: 504,
    physicalMappingCount: 506,
  },
  "whey-okay": {
    retailerId: "3",
    retailerName: "Whey Okay",
    credential: "WHEY_OKAY_REFRESH_VALIDATOR_DATABASE_URL",
    manifestPath: "config/retailers/whey-okay-approved-offer-manifest.json",
    manifestEnvironment: "production",
    approvedMappingCount: 589,
  },
});

function invariant(condition, message) { if (!condition) throw new Error(message); }
function jsonSerializable(value) { return JSON.parse(JSON.stringify(value)); }
function hash(value) { return crypto.createHash("sha256").update(canonicalJson(canonicalizeTimestamps(jsonSerializable(value)))).digest("hex"); }
function epoch(value) { return timestampEpochNanoseconds(value); }
function decimalEqual(left, right, field) {
  if (left === null || right === null) return left === right;
  return normalizeDecimalString(left, field) === normalizeDecimalString(right, field);
}
function baselineHash(value) { const payload = { ...value }; delete payload.evidence_hash; return hash(payload); }
function read(file) { return JSON.parse(fs.readFileSync(file, "utf8")); }
function approvedOfferIds(profile) {
  if (profile.offerIds) {
    invariant(profile.offerIds.length === profile.approvedMappingCount, "Approved postflight scope count drift");
    invariant(new Set(profile.offerIds).size === profile.offerIds.length, "Approved postflight scope contains duplicate offers");
    return [...profile.offerIds];
  }
  if (!profile.manifestPath) return null;
  const manifest = read(path.join(ROOT, profile.manifestPath));
  const offerIds = manifest.rows.map((row) => {
    const offerId = row.offer_id ??
      row.environment_bindings?.[profile.manifestEnvironment]?.offer_id;
    invariant(offerId !== undefined && offerId !== null, "Approved postflight manifest row lacks offer ID");
    return String(offerId);
  });
  invariant(offerIds.length === profile.approvedMappingCount, "Approved postflight scope count drift");
  invariant(new Set(offerIds).size === offerIds.length, "Approved postflight scope contains duplicate offers");
  return offerIds;
}
function insideTmp(value) {
  const resolved = path.resolve(value);
  const relative = path.relative(path.join(ROOT, "tmp"), resolved);
  invariant(relative && !relative.startsWith("..") && !path.isAbsolute(relative), "Evidence paths must stay inside repository tmp");
  return resolved;
}
function parseArgs(argv) {
  const values = {};
  for (const argument of argv) {
    const match = argument.match(/^--(profile|mode|baseline|execution|output)=(.*)$/);
    invariant(match && values[match[1]] === undefined, `Invalid argument ${argument}`);
    values[match[1]] = match[2];
  }
  invariant(PROFILES[values.profile], "Unsupported retailer postflight profile");
  invariant(["baseline", "postflight"].includes(values.mode), "Postflight mode must be baseline or postflight");
  invariant(values.output, "Postflight output is required");
  if (values.mode === "postflight") invariant(values.baseline && values.execution, "Postflight requires baseline and execution evidence");
  return {
    profile: values.profile,
    mode: values.mode,
    baseline: values.baseline ? insideTmp(values.baseline) : null,
    execution: values.execution ? insideTmp(values.execution) : null,
    output: insideTmp(values.output),
  };
}

async function capture(client, profile) {
  const scopedOfferIds = approvedOfferIds(profile);
  const lifecycleManifest = profile.physicalMappingCount ? read(path.join(ROOT, profile.manifestPath)) : null;
  if (lifecycleManifest) {
    const counts = (await client.query("select (select count(*)::int from public.retailer_products where retailer_id=$1::bigint) mappings,(select count(*)::int from public.offers where retailer_id=$1::bigint) offers", [profile.retailerId])).rows[0];
    invariant(counts.mappings === profile.physicalMappingCount && counts.offers === profile.physicalMappingCount, "Physical postflight DB scope drift");
  }
  const result = await client.query(`
    select rp.id::text mapping_id, rp.retailer_id::text retailer_id,
           rp.product_id::text mapping_product_id, rp.product_variant_id::text mapping_variant_id,
           rp.external_product_id, rp.external_variant_id, rp.external_sku, rp.external_gtin,
           rp.external_options, rp.external_url,
           o.id::text offer_id, o.product_id::text offer_product_id,
           o.product_variant_id::text offer_variant_id, o.price::text, o.shipping_cost::text,
           o.total_price::text, o.in_stock, o.url, o.last_checked_at
           ${lifecycleManifest ? ",to_jsonb(p) catalogue_product,to_jsonb(v) catalogue_variant" : ""}
      from public.retailer_products rp
      join public.offers o on o.retailer_product_id=rp.id and o.retailer_id=rp.retailer_id
      ${lifecycleManifest ? "join public.products p on p.id=rp.product_id join public.product_variants v on v.id=rp.product_variant_id" : ""}
     where rp.retailer_id=$1::bigint
       and ($2::bigint[] is null or o.id=any($2::bigint[]))
     order by o.id`, [profile.retailerId, lifecycleManifest ? null : scopedOfferIds]);
  let rows = result.rows, historicalRows = [], historicalHistory = [];
  if (lifecycleManifest) {
    invariant(rows.length === profile.physicalMappingCount, "Physical postflight scope drift");
    const partition = reconcileApprovedCatalogueScope(lifecycleManifest, rows.map(row => ({
      product: row.catalogue_product, variant: row.catalogue_variant,
      mapping: { id: row.mapping_id, retailer_id: row.retailer_id, product_id: row.mapping_product_id, product_variant_id: row.mapping_variant_id,
        external_product_id: row.external_product_id, external_variant_id: row.external_variant_id },
      offer: { id: row.offer_id, retailer_id: row.retailer_id, retailer_product_id: row.mapping_id, product_id: row.offer_product_id, product_variant_id: row.offer_variant_id },
    })));
    const historicalIds = new Set(partition.historical_records.map(r => String(r.offer.id)));
    historicalRows = rows.filter(row => historicalIds.has(row.offer_id));
    rows = rows.filter(row => !historicalIds.has(row.offer_id)).map(row => {
      const value = { ...row }; delete value.catalogue_product; delete value.catalogue_variant; return value;
    });
    historicalHistory = (await client.query("select to_jsonb(h) row from public.price_history h where offer_id=any($1::bigint[]) order by id", [[...historicalIds]])).rows.map(row => row.row);
  }
  if (profile.approvedMappingCount !== undefined) {
    invariant(rows.length === profile.approvedMappingCount, "Approved postflight DB scope drift");
  }
  if (profile.membership) assertMembershipRows(rows, "database", profile.membership, { deferLegacyNativeDrift: true });
  const offerIds = rows.map((row) => row.offer_id);
  const history = await client.query(`
    select count(*)::integer count,
           count(*) filter(where observation_kind is distinct from 'daily_confirmation')::integer business_count,
           count(*) filter(where observation_kind='daily_confirmation')::integer daily_confirmation_count
      from public.price_history
     where offer_id=any($1::bigint[])`, [offerIds]);
  return {
    captured_at: new Date().toISOString(), retailer_id: profile.retailerId,
    retailer_name: profile.retailerName, row_count: rows.length,
    price_history_count: history.rows[0].count,
    business_price_history_count: history.rows[0].business_count,
    daily_confirmation_count: history.rows[0].daily_confirmation_count,
    rows,
    ...(lifecycleManifest ? { physical_row_count: result.rows.length, historical_row_count: historicalRows.length,
      historical_rows: historicalRows, historical_price_history: historicalHistory } : {}),
  };
}

function verifyPostflight(baseline, after, execution) {
  if (PROFILES[baseline.profile]?.membership) {
    assertArtifactMembership(execution);
    if (baseline.membership_version != null) {
      assertArtifactMembership(baseline);
      const partition = { reviewOfferIds: (execution.review_rows || []).map(row => String(row.offer_id)) };
      assertMembershipRows(baseline.snapshot.rows, "database", MEMBERSHIP, partition);
      assertMembershipRows(after.rows, "database", MEMBERSHIP, partition);
    }
  }
  invariant(baseline.result === "PASS" && baseline.kind === "retailer-offer-refresh-db-baseline", "Invalid DB baseline evidence");
  invariant(baseline.evidence_hash === baselineHash(baseline), "DB baseline evidence hash mismatch");
  invariant(execution.result === "PASS" || execution.result === "PASS_WITH_REVIEW", "Apply result did not pass");
  invariant(execution.approved_mapping_count === baseline.snapshot.row_count, "Approved mapping count drift");
  invariant(execution.blocked_row_count === 0, "Apply contains blocked rows");
  invariant(Number.isSafeInteger(execution.executed_plan_count) && execution.executed_plan_count >= 0, "Invalid executed plan count");
  invariant(execution.executed_plan_count === execution.executable_plan_count, "Executed plan count differs from executable plan count");
  invariant(after.row_count === baseline.snapshot.row_count, "Retailer mapping or offer row-count drift");
  if (baseline.snapshot.historical_rows) {
    invariant(after.physical_row_count === baseline.snapshot.physical_row_count, "Physical retailer scope drift");
    invariant(hash(after.historical_rows) === hash(baseline.snapshot.historical_rows), "Withdrawn historical catalogue changed");
    invariant(hash(after.historical_price_history) === hash(baseline.snapshot.historical_price_history), "Withdrawn price history changed");
  }
  const beforeByOffer = new Map(baseline.snapshot.rows.map((row) => [row.offer_id, row]));
  const afterByOffer = new Map(after.rows.map((row) => [row.offer_id, row]));
  const reviewIds = new Set((execution.review_rows || []).map((row) => String(row.offer_id)));
  const transactions = execution.transaction_scoped_verification;
  const contract = mixedRefreshContract(baseline.profile);
  if (contract && execution.executed_plan_count === 0 && execution.executions !== undefined) {
    invariant(Array.isArray(execution.executions) && execution.executions.length === 0, "Guarded child receipts contradict a zero-execution report");
  }
  if ((contract && execution.executed_plan_count > 0) || transactions !== undefined) {
    invariant(transactions?.kind === "mixed-refresh-transaction-receipts-v1" && Array.isArray(transactions.offers), "Missing transaction-scoped refresh evidence");
    invariant(contract && transactions.retailer_id === contract.retailerId &&
      baseline.snapshot.rows.every(row => String(row.retailer_id) === contract.retailerId),
    "Transaction evidence retailer differs from the independent baseline");
    invariant(transactions.price_history_delta === execution.expected_deltas?.row_count_deltas?.price_history, "Transaction history evidence differs from plan");
    invariant(Array.isArray(execution.executions) && execution.executions.length > 0, "Missing guarded child execution receipts");
    let receiptsRows = 0;
    let receiptsHistory = 0;
    const childIds = new Set();
    const runIds = new Set();
    for (const receipt of execution.executions) {
      invariant(receipt?.status === "APPLIED" && receipt.noop !== true && !receipt.code &&
        typeof receipt.child_plan_id === "string" && receipt.child_plan_id.length > 0 &&
        typeof receipt.run_id === "string" && receipt.run_id.length > 0 &&
        /^[0-9a-f]{64}$/i.test(receipt.execution_fingerprint ?? "") &&
        /^[0-9a-f]{64}$/i.test(receipt.actual_migration_fingerprint ?? "") &&
        typeof receipt.recovery_manifest_id === "string" && receipt.recovery_manifest_id.length > 0 &&
        !childIds.has(receipt.child_plan_id) && !runIds.has(receipt.run_id),
      "Invalid or duplicate committed child receipt");
      invariant(Number.isSafeInteger(receipt.business_writes) && receipt.business_writes > 0 &&
        receipt.business_writes === receipt.row_approvals_created && receipt.business_writes === receipt.row_approvals_consumed &&
        Number.isSafeInteger(receipt.price_history_delta) && receipt.price_history_delta >= 0 &&
        receipt.expected_deltas?.row_count_deltas?.price_history === receipt.price_history_delta &&
        ["products", "product_variants", "retailer_products", "offers"].every(key => receipt.expected_deltas.row_count_deltas[key] === 0),
      "Invalid committed child receipt deltas");
      childIds.add(receipt.child_plan_id);
      runIds.add(receipt.run_id);
      receiptsRows += receipt.business_writes;
      receiptsHistory += receipt.price_history_delta;
    }
    invariant(receiptsRows === execution.executed_plan_count && receiptsHistory === transactions.price_history_delta,
      "Committed child receipts do not account for the executed scope");
  }
  const planned = new Map((transactions?.offers ?? []).map(row => [String(row.offer_id), row]));
  if (transactions) invariant(planned.size === transactions.offers.length && planned.size === execution.executed_plan_count, "Duplicate or missing transaction offer evidence");
  const executedRows = Array.isArray(execution.rows) ? execution.rows : [];
  const executionOfferIds = execution.execution_offer_ids || (transactions ? [...planned.keys()] : null) ||
    (executedRows.length ? executedRows.map((row) => row.offer_id) : null) ||
    baseline.snapshot.rows.filter((row) => !reviewIds.has(row.offer_id)).map((row) => row.offer_id);
  invariant(executionOfferIds.every((offerId) => offerId !== undefined && offerId !== null), "Execution row lacks offer ID");
  const executionIds = new Set(executionOfferIds.map(String));
  invariant(executionIds.size === execution.executed_plan_count, "Execution offer scope differs from executed plan count");
  const nonExecutionIds = new Set(baseline.snapshot.rows.filter((row) => !executionIds.has(row.offer_id)).map((row) => row.offer_id));
  if (execution.executable_plan_count + execution.review_row_count === baseline.snapshot.row_count) {
    invariant(nonExecutionIds.size === execution.review_row_count, "Non-executed review scope differs from review row count");
  }
  if (execution.review_rows) {
    invariant(reviewIds.size === execution.review_row_count, "Review row count drift");
    invariant([...reviewIds].every((offerId) => nonExecutionIds.has(offerId)), "Review offer scope differs from non-executed scope");
  }
  const identityFields = ["mapping_id","retailer_id","mapping_product_id","mapping_variant_id","external_product_id","external_variant_id","external_sku","external_gtin","external_options","offer_id","offer_product_id","offer_variant_id"];
  let priceChanges = 0, stockChanges = 0, shippingChanges = 0, totalChanges = 0, offerUrlChanges = 0, mappingUrlChanges = 0, freshnessChanges = 0;
  for (const [offerId, before] of beforeByOffer) {
    const current = afterByOffer.get(offerId);
    invariant(current, `Offer ${offerId} disappeared during apply`);
    for (const field of identityFields) invariant(canonicalJson(current[field]) === canonicalJson(before[field]), `Forbidden ${field} change for offer ${offerId}`);
    if (!decimalEqual(current.price, before.price, "price")) priceChanges += 1;
    if (current.in_stock !== before.in_stock) stockChanges += 1;
    if (!decimalEqual(current.shipping_cost, before.shipping_cost, "shipping_cost")) shippingChanges += 1;
    if (!decimalEqual(current.total_price, before.total_price, "total_price")) totalChanges += 1;
    if (current.url !== before.url) offerUrlChanges += 1;
    if (current.external_url !== before.external_url) mappingUrlChanges += 1;
    if (executionIds.has(offerId)) {
      if (transactions) {
        const exact = planned.get(offerId);
        invariant(exact, `Missing transaction evidence for offer ${offerId}`);
        for (const field of ["price", "shipping_cost", "total_price"]) {
          invariant(decimalEqual(current[field], exact[field], field), `Unexpected ${field} for offer ${offerId}`);
        }
        for (const field of ["in_stock", "url", "external_url"]) {
          invariant(current[field] === exact[field], `Unexpected ${field} for offer ${offerId}`);
        }
        invariant(epoch(current.last_checked_at) === epoch(exact.checked_at), `Unexpected freshness for offer ${offerId}`);
      }
      invariant(epoch(current.last_checked_at) > epoch(before.last_checked_at), `Executable offer ${offerId} did not advance freshness`);
      freshnessChanges += 1;
    } else {
      const label = reviewIds.has(offerId) ? "Review" : "Non-executed";
      invariant(epoch(current.last_checked_at) === epoch(before.last_checked_at), `${label} offer ${offerId} changed`);
      invariant(hash({ ...current, last_checked_at: null }) === hash({ ...before, last_checked_at: null }), `${label} offer ${offerId} changed`);
    }
  }
  const logical = execution.expected_deltas?.logical_field_deltas || {};
  const rowDeltas = execution.expected_deltas?.row_count_deltas || {};
  invariant(priceChanges === Number(logical.offer_price_updates || 0), "Price update count differs from plan");
  invariant(stockChanges === Number(logical.offer_stock_updates || 0), "Stock update count differs from plan");
  invariant(shippingChanges === Number(logical.offer_shipping_updates || 0), "Shipping update count differs from plan");
  invariant(totalChanges === Number(logical.offer_total_updates || 0), "Total update count differs from plan");
  invariant(offerUrlChanges === Number(logical.offer_url_updates || 0), "Offer URL update count differs from plan");
  invariant(mappingUrlChanges === Number(logical.mapping_url_updates || 0), "Mapping URL update count differs from plan");
  invariant(freshnessChanges === execution.executed_plan_count, "Freshness update count differs from execution");
  if (logical.last_checked_at_updates !== undefined) {
    invariant(freshnessChanges === Number(logical.last_checked_at_updates), "Freshness update count differs from plan");
  }
  const rawHistoryDelta = after.price_history_count - baseline.snapshot.price_history_count;
  const hasObservationBreakdown = Number.isInteger(after.business_price_history_count)
    && Number.isInteger(after.daily_confirmation_count)
    && Number.isInteger(baseline.snapshot.business_price_history_count)
    && Number.isInteger(baseline.snapshot.daily_confirmation_count);
  const historyDelta = hasObservationBreakdown
    ? after.business_price_history_count - baseline.snapshot.business_price_history_count
    : rawHistoryDelta;
  const confirmationDelta = hasObservationBreakdown
    ? after.daily_confirmation_count - baseline.snapshot.daily_confirmation_count
    : 0;
  invariant(historyDelta === Number(rowDeltas.price_history || 0), "Price history delta differs from plan");
  if (hasObservationBreakdown) {
    invariant(rawHistoryDelta === historyDelta + confirmationDelta, "Price observation breakdown differs from raw history delta");
    invariant(confirmationDelta >= 0 && confirmationDelta <= execution.executed_plan_count, "Daily confirmation delta exceeds executed scope");
  }
  return { ...(PROFILES[baseline.profile]?.membership ? bindMembership() : {}), schema_version: 1, kind: "retailer-offer-refresh-db-postflight", result: "PASS", profile: baseline.profile, approved_mapping_count: execution.approved_mapping_count, executable_plan_count: execution.executable_plan_count, executed_plan_count: execution.executed_plan_count, review_row_count: execution.review_row_count, blocked_row_count: execution.blocked_row_count, price_change_count: priceChanges, stock_change_count: stockChanges, shipping_change_count: shippingChanges, total_change_count: totalChanges, offer_url_change_count: offerUrlChanges, mapping_url_change_count: mappingUrlChanges, freshness_change_count: freshnessChanges, price_history_delta: historyDelta, daily_confirmation_delta: confirmationDelta, raw_price_history_delta: rawHistoryDelta, baseline_hash: baseline.evidence_hash, postflight_hash: hash(after), ...(transactions ? { snapshot: after } : {}), completed_at: new Date().toISOString() };
}

async function run(options, dependencies = {}) {
  const profile = PROFILES[options.profile];
  const env = dependencies.env || process.env;
  const session = await withPostgresRoleSession({
    connectionString: normalizeConnectionString(env[profile.credential] || env.RETAILER_REFRESH_VALIDATOR_DATABASE_URL, "validator"),
    applicationName: `${options.profile}-offer-refresh-postflight`,
    ClientClass: dependencies.Client || Client,
    defaultReadOnly: true,
    readOnly: true,
    role: VALIDATOR_ROLE,
    expectedSessionUser: VALIDATOR_LOGIN,
    kind: "validator",
  }, (client) => capture(client, profile));
  let evidence;
  if (options.mode === "baseline") {
    evidence = { ...(profile.membership ? bindMembership() : {}), schema_version: 1, kind: "retailer-offer-refresh-db-baseline", result: "PASS", profile: options.profile, snapshot: session.result };
    evidence.evidence_hash = baselineHash(evidence);
  } else {
    const baseline = read(options.baseline);
    const execution = read(options.execution);
    try {
      evidence = verifyPostflight(baseline, session.result, execution);
    } catch (error) {
      fs.mkdirSync(path.dirname(options.output), { recursive: true });
      fs.writeFileSync(options.output, JSON.stringify({
        kind: "retailer-offer-refresh-db-postflight", result: "FAIL", profile: options.profile,
        reason: error.message, baseline_hash: baseline.evidence_hash,
        postflight_hash: hash(session.result), snapshot: session.result,
      }, null, 2) + "\n");
      throw error;
    }
  }
  fs.mkdirSync(path.dirname(options.output), { recursive: true });
  fs.writeFileSync(options.output, `${JSON.stringify(evidence, null, 2)}\n`);
  return evidence;
}

if (require.main === module) run(parseArgs(process.argv.slice(2))).then((result) => {
  const summary = { ...result };
  if (summary.kind === "retailer-offer-refresh-db-postflight") delete summary.snapshot;
  console.log(JSON.stringify(summary));
}).catch((error) => { console.error(error.message); process.exitCode = 1; });

module.exports = { PROFILES, approvedOfferIds, baselineHash, capture, epoch, hash, parseArgs, run, verifyPostflight, VALIDATOR_LOGIN, VALIDATOR_ROLE };
