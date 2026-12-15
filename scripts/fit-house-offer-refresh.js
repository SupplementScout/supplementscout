const crypto=require("node:crypto");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const {Client}=require("pg");
const {postgresClientConfig}=require("./lib/secure-postgres");
const {createClient}=require("@supabase/supabase-js");
const {readShopifySnapshot,readShopifySeasonalQuotes,projectShopifyVariants,shopifySnapshotFingerprints,sha256}=require("./lib/shopify-snapshot-reader");
const {readDolphinSnapshot}=require("./dolphin-vegan-protein-feed");
const {readWooCommerceMappedSnapshot}=require("./lib/woocommerce-mapped-snapshot-reader");
const {readCsvProductFeed}=require("./lib/csv-product-feed-reader");
const {readPartnerizeProductFeed}=require("./lib/partnerize-product-feed-reader");
const {classifyExistingOffers,confirmedPriceOnlyOfferIds,confirmedPricePolicyFor,confirmedPriceRegistrationAllowed,confirmedSeasonalPricesAllowed,ordinaryPriceOnlyOfferIds,isolateAggregateRiskRows,partitionExecutableRows}=require("./lib/retailer-offer-sync/classifier");
const {sealArtifact}=require("./lib/retailer-offer-sync/artifacts");
const {confirmSeasonalPrices,prepareSeasonalPriceConfirmation}=require("./lib/retailer-offer-sync/seasonal-price-evidence");
const {buildVerifiedNoChangePlan}=require("./verified-no-change-offer-refresh");
const {buildExistingOfferUpdatePlan,canonicalIdentityConflict}=require("./lib/retailer-offer-sync/existing-offer-plan");
const {migrationBinding}=require("./lib/environment-migrations");
const {readRowManifestState}=require("./lib/reviewed-catalogue-state");
const {readPostgresPriceHistoryCount,readPostgrestPriceHistoryCount}=require("./lib/retailer-offer-sync/price-history-count");
const {canonicalJson,addDecimalStrings}=require("./lib/canonical-json");
const {assertCataloguePolicyAllowsRecords,catalogueScopeBindings,reconcileApprovedCatalogueScope}=require("./lib/feed-variant-guards");
const {canonicalTimestamp}=require("./lib/canonical-timestamp");
const {bindReviewedMixedChangeContract,buildMappedScopeEvidence,buildReviewedMixedChangeContract,buildScopedSourceEvidence}=require("./lib/retailer-offer-sync/reviewed-mixed-change");
const {bindAutomationReviewDecision,verifyAutomationReviewIdempotencyTransition}=require("./lib/retailer-offer-sync/automation-review-decision");
const {selectReviewQueueExecutionRows}=require("./lib/automation-review-execution-selection");
const stockIdentity=require("./lib/fit-house-stock-identity");
const {createSequentialExecutionProgress,applyRefreshChild,summariseCommittedRefresh,
  confirmedPriceApprovalExpiry,assertConfirmedPriceRegistrationWindow,priceConfirmationForChild,bindSeasonalRegistration}=require("./lib/retailer-offer-sync/sequential-execution-progress");
const {scheduledExecutionAllowed,scheduledRowGroups}=require("./lib/retailer-offer-sync/scheduled-execution");
const {enforceExactConfirmationScope,loadExactConfirmationScope,loadExactManualConfirmation,stateFingerprint,
  MAXIMUM_SEQUENTIAL_CHILDREN,MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD,MINIMUM_PARENT_WINDOW_MS}=require("./lib/retailer-offer-sync/exact-confirmation-scope");
const PROFILE=process.env.RETAILER_REFRESH_PROFILE||"fit-house";
const { sharedRunnerProfile } = require("./lib/retailer-offer-sync/mixed-refresh-profiles");
const validatedManualRuns = new WeakSet();
const validatedScheduledRuns = new WeakSet();
const config = sharedRunnerProfile(PROFILE);
invariantProfile(config,`unsupported retailer refresh profile ${PROFILE}`);
const proportionalStockConfigured=config.guardrails.proportional_stock_availability==="confirmed-catalogue-stock-v1";

config.output_directory||="fit-house-offer-refresh";
config.environment_prefix||="FIT_HOUSE_SYNC";
config.phase_prefix||="FIT_HOUSE_REFRESH";
config.registration_rpc||="register_fit_house_offer_sync_control_plan";
config.guard_scope_name||="FIT_HOUSE_APPROVED_286";
config.manifest_mode||="row_manifest";

const ROOT=path.resolve(__dirname,"..");
const OUT=path.join(ROOT,"tmp",config.output_directory);
const TARGETS={staging:{environment:"STAGING",ref:"hxnrsyyqffztlvcrtgbf",identity:"supplementscout-staging:hxnrsyyqffztlvcrtgbf"},production:{environment:"PRODUCTION",ref:"aftboxmrdgyhizicfsfu",identity:"supplementscout-production:aftboxmrdgyhizicfsfu"}};
const ZERO_ROWS={products:0,product_variants:0,retailer_products:0,offers:0,price_history:0};
const ZERO_LOGICAL={offer_price_updates:0,offer_shipping_updates:0,offer_total_updates:0,offer_stock_updates:0,offer_url_updates:0,mapping_url_updates:0,mapping_updated_at_updates:0,last_checked_at_updates:0};
const DATABASE_CONNECTION_TIMEOUT_MS=15000;
const DATABASE_QUERY_TIMEOUT_MS=120000;
const SUPABASE_PAGE_TIMEOUT_MS=30000;
const APPROVED_CANONICAL_REBINDINGS=Object.freeze([
  {mapping_id:"689",from_variant_id:"532",variant_key:"1000g",display_name:"1kg",size_value:1000,size_unit:"g",pack_count:1,product_format:"powder"},
  {mapping_id:"736",from_variant_id:"565",variant_key:"natural-200g",display_name:"200g / Natural",size_value:200,size_unit:"g",pack_count:1,product_format:"powder"},
  {mapping_id:"864",from_variant_id:"624",variant_key:"60-servings",display_name:"60 Servings",size_value:60,size_unit:"servings",pack_count:1,product_format:"capsule"},
  {mapping_id:"865",from_variant_id:"630",variant_key:"unflavoured-250g",display_name:"250g / Unflavoured",size_value:250,size_unit:"g",pack_count:1,product_format:"powder"},
]);

class RefreshError extends Error{
  constructor(code,message,stage,detail={}){super(message);this.name="RefreshError";this.code=code;this.stage=stage;this.detail=detail}
}
function invariantProfile(value,message){if(!value)throw new Error(message)}
function invariant(value,message){if(!value)throw new Error(message)}
function parseArgs(argv) {
  const keys = new Map([
    ["target","target"],["mode","mode"],["isolate-unsafe","isolateUnsafe"],["scope-segment","scopeSegment"],
    ["manual-confirmation","manualConfirmation"],["validated-package","validatedPackage"],["source-capture","sourceCapture"],
    ["approval-index","approvalIndex"],
  ]);
  const out = {};
  for (const arg of argv) {
    const match = arg.match(/^--([^=]+)=(.*)$/);
    const key = match && keys.get(match[1]);
    if (!key || Object.hasOwn(out,key)) throw new Error(`invalid argument ${arg}`);
    out[key] = match[2];
  }
  if (!TARGETS[out.target] || !["dry-run","apply"].includes(out.mode))
    throw new Error("required --target=staging|production --mode=dry-run|apply");
  if (out.isolateUnsafe !== undefined && !["true","false"].includes(out.isolateUnsafe))
    throw new Error("isolate-unsafe must be true or false");
  out.isolateUnsafe = out.isolateUnsafe === "true";
  if (!out.scopeSegment) delete out.scopeSegment;
  if ([out.manualConfirmation,out.validatedPackage,out.sourceCapture,out.approvalIndex].some(value=>value!==undefined)) {
    invariant(out.target==="production" && out.mode==="apply" && out.scopeSegment && !out.isolateUnsafe
      && /^[0-9a-f]{64}$/.test(out.manualConfirmation||"") && out.validatedPackage && out.sourceCapture && out.approvalIndex!=="",
    "manual confirmation requires an exact production apply, segment, approval SHA, validated package and source capture");
  }
  return out;
}
function loadEnvFile(file){if(!fs.existsSync(file))return{};const out={};for(const line of fs.readFileSync(file,"utf8").split(/\r?\n/)){const m=line.replace(/^\uFEFF/,"").match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);if(m)out[m[1]]=m[2].trim().replace(/^(['"])(.*)\1$/,"$2")}return out}
function loadEnvironment(){const files=[path.join(ROOT,".env.local")];if(config.local_env_path){invariant(/^\.env\.[a-z0-9.-]+\.local$/.test(config.local_env_path)||config.local_env_path==="../supplementscout.env.10reps.local","invalid local env path");files.push(path.resolve(ROOT,config.local_env_path))}for(const file of files)Object.assign(process.env,Object.fromEntries(Object.entries(loadEnvFile(file)).filter(([key])=>!process.env[key])))}
function roleCredential(target,kind){const direct=process.env[`${config.environment_prefix}_${kind.toUpperCase()}_DATABASE_URL`]||process.env[`RETAILER_REFRESH_${kind.toUpperCase()}_DATABASE_URL`];let url=direct;if(!url){const file=target==="production"?path.join(process.env.USERPROFILE||"", ".supplementscout","credentials",`production-${kind}.env`):path.join(ROOT,`.env.staging.${kind}.local`);const values=loadEnvFile(file);url=Object.entries(values).find(([key])=>key.endsWith("_DATABASE_URL"))?.[1]}invariant(url,`missing ${kind} database URL`);const parsed=new URL(url);invariant(!parsed.href.includes(TARGETS[target==="production"?"staging":"production"].ref),`${kind} opposite target`);return parsed.href}
function git(...args){return execFileSync("git",args,{cwd:ROOT,encoding:"utf8",timeout:30000}).trim()}
function canonicalHash(value){return sha256(canonicalJson(JSON.parse(JSON.stringify(value))))}
function freshCapturedAt(now=new Date()){return canonicalTimestamp(now,"source capture")}
function safeUpdateDisabled(value){return value==null||["","0","false","off"].includes(String(value).trim().toLowerCase())}
function enforceConfirmationOnly(run,setting){
  invariant(setting===undefined||setting===""||setting==="false"||setting==="true","invalid confirmations-only setting");
  if(setting!=="true")return;
  invariant(run.classification.rows.length===config.approved_mapping_count
    &&run.classification.rows.every(row=>row.action==="VERIFY_NO_CHANGE")
    &&(run.classification.quarantined_rows||[]).length===0
    &&run.artifacts.flatMap(artifact=>artifact.rows).length===config.approved_mapping_count,
  "confirmation-only execution scope changed; no registration or write authorized");
}
function isolateAggregatePriceChanges(classification){
  return isolateAggregateRiskRows(classification);
}
function selectOwnerReconciledSourceVariants(sourceVariants,ownerApprovedMissing,ownerApprovedSix){
  return ownerApprovedSix?.sourceVariants||ownerApprovedMissing?.sourceVariants||sourceVariants;
}
function normalizeExactScopeRows(rows){return rows.map(row=>({mapping_id:String(row.mapping_id),offer_id:String(row.offer_id),external_product_id:String(row.external_product_id),external_variant_id:String(row.external_variant_id),canonical_product_id:String(row.canonical_product_id),canonical_variant_id:String(row.canonical_variant_id)}))}
function effectiveOfferPolicy(ordinary=null){
  return{...config.guardrails,required_matched_offers:config.approved_mapping_count,store_url:config.store_url,
    ...(ordinary?{per_row_price_hard_block_ratio:Math.min(config.guardrails.per_row_price_hard_block_ratio,ordinary.maximum_relative_change_basis_points/10000)}:{})};
}
function runtimePolicyFingerprint(){
  // Execution authority is separately SHA-pinned and still included in the adapter/artifact fingerprint.
  // It must not change the installed business-policy/SQL guard contract.
  const policyConfig={...config};delete policyConfig.exact_confirmation_scope;delete policyConfig.require_exact_confirmation_scope;delete policyConfig.exact_manual_confirmation;delete policyConfig.scheduled_execution;
  // The common rule is bound by its own v3 proof fingerprint. Preserve the
  // installed baseline contract used by existing registration and approvals.
  return sha256({config:policyConfig,effective_guardrails:effectiveOfferPolicy()});
}
function uuid(){return crypto.randomUUID()}
function write(name,value,options){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,name),`${JSON.stringify(value,null,2)}\n`,options)}
function loadApprovedManifest(){
  const file=path.join(ROOT,config.manifest_path),bytes=fs.readFileSync(file),actual=crypto.createHash("sha256").update(bytes.toString("utf8").replace(/\r\n/g,"\n")).digest("hex");
  invariant(actual===config.manifest_sha256,"approved manifest SHA mismatch");
  const manifest=JSON.parse(bytes);
  if(config.manifest_mode==="authority_fingerprint"){
    invariant(manifest.retailer_id===config.retailer_id&&manifest.retailer_slug===config.retailer_slug&&manifest.row_count===config.approved_mapping_count&&manifest.artifact_fingerprint===config.authority_artifact_fingerprint,"approved authority shape mismatch");
  }else{
    invariant(manifest.retailer?.id===config.retailer_id&&manifest.retailer?.slug===config.retailer_slug&&manifest.approved_mapping_count===config.approved_mapping_count&&manifest.rows?.length===config.approved_mapping_count,"approved manifest shape mismatch");
    invariant(new Set(manifest.rows.map(row=>String(row.external_variant_id))).size===config.approved_mapping_count,"approved manifest duplicate variant identity");
    if(manifest.scope_segments){const segmentIds=Object.values(manifest.scope_segments).flat().map(String),manifestIds=manifest.rows.map(row=>String(row.offer_id));invariant(segmentIds.length===config.approved_mapping_count&&new Set(segmentIds).size===segmentIds.length&&segmentIds.every(id=>manifestIds.includes(id)),"approved manifest scope segment drift")}
  }
  if(config.guardrails.require_source_identity){
    const baselines=manifest.source_identity_baseline,ids=new Set(manifest.rows.map(row=>String(row.external_variant_id)));
    invariant(Array.isArray(baselines)&&baselines.length===config.approved_mapping_count,"source identity baseline coverage mismatch");
    invariant(new Set(baselines.map(row=>row.external_variant_id)).size===baselines.length,"source identity baseline duplicate variant");
    for(const row of baselines)invariant(JSON.stringify(Object.keys(row).sort())===JSON.stringify(["external_variant_id","identity","sha256"])
      &&typeof row.external_variant_id==="string"&&ids.has(row.external_variant_id)&&row.identity&&typeof row.identity==="object"&&!Array.isArray(row.identity)
      &&/^[0-9a-f]{64}$/.test(row.sha256)&&canonicalHash(row.identity)===row.sha256,"source identity baseline binding mismatch");
  }
  return{manifest,sha256:actual};
}
function sourceIdentityTargets(records,manifest){
  if(!config.guardrails.require_source_identity)return records.map(targetFor);
  const byVariant=new Map(manifest.source_identity_baseline.map(row=>[row.external_variant_id,row]));
  return records.map(record=>{const proof=byVariant.get(String(record.mapping.external_variant_id));return{...targetFor(record),external_gtin:record.mapping.external_gtin??null,source_identity_sha256:proof?.sha256,source_identity:proof?.identity}});
}
function sourceHealth(snapshot,sourceVariants){
  const baseline=config.source_baseline;
  invariant(baseline&&baseline.product_count>0&&baseline.variant_count>0,`${config.retailer_name} source baseline missing`);
  const rawVariants=snapshot.products.reduce((count,product)=>count+(Array.isArray(product.variants)?product.variants.length:0),0);
  const productRatio=snapshot.products.length/baseline.product_count,variantRatio=sourceVariants.length/baseline.variant_count,ratio=Math.min(productRatio,variantRatio);
  const evidence={baseline_products:baseline.product_count,baseline_variants:baseline.variant_count,product_count:snapshot.products.length,raw_variant_count:rawVariants,normalised_variant_count:sourceVariants.length,product_ratio:productRatio,variant_ratio:variantRatio,observed_ratio:ratio,minimum_ratio:baseline.minimum_count_ratio,genuine_collapse_ratio:baseline.genuine_collapse_ratio};
  if(!snapshot.source_diagnostic?.pagination_completed||snapshot.products.length===0||rawVariants===0||sourceVariants.length===0)return{result:"BLOCK",code:"SOURCE_INCOMPLETE",...evidence};
  if(baseline.maximum_file_age_hours!==undefined){
    invariant(Number.isFinite(baseline.maximum_file_age_hours)&&baseline.maximum_file_age_hours>0,"invalid source file freshness policy");
    const captured=Date.parse(snapshot.captured_at),modified=Date.parse(snapshot.source_diagnostic.http_last_modified),age=captured-modified;
    Object.assign(evidence,{source_file_last_modified_at:snapshot.source_diagnostic.http_last_modified||null,source_file_age_hours:Number.isFinite(age)?age/3600000:null,maximum_file_age_hours:baseline.maximum_file_age_hours});
    if(!Number.isFinite(age))return{result:"BLOCK",code:"SOURCE_FILE_FRESHNESS_UNKNOWN",...evidence};
    if(age < -config.guardrails.future_clock_skew_minutes*60000)return{result:"BLOCK",code:"SOURCE_FILE_FUTURE_TIMESTAMP",...evidence};
    if(age > baseline.maximum_file_age_hours*3600000)return{result:"BLOCK",code:"SOURCE_FILE_STALE",...evidence};
  }
  if(ratio<baseline.genuine_collapse_ratio)return{result:"BLOCK",code:"GENUINE_SOURCE_COLLAPSE",...evidence};
  if(ratio<baseline.minimum_count_ratio)return{result:"BLOCK",code:"SOURCE_DEGRADED",...evidence};
  return{result:"PASS",code:null,...evidence};
}
function approvedStableOosBaseline(){const isFitHouse=config.retailer_id===9&&config.retailer_slug==="fit-house";if(!isFitHouse){invariant(config.approved_stable_oos_baseline===undefined,`${config.retailer_name} must not define the Fit House stable OOS baseline`);return null}const baseline=config.approved_stable_oos_baseline;invariant(baseline&&baseline.retailer_id===9&&baseline.approved_mapping_count===286&&baseline.count===104&&baseline.maximum_new_oos_count===3&&baseline.require_total_oos_not_above_previous===true&&baseline.authority==="owner-approved-chat-2026-09-09-fit-house-944-and-39-monitored-offers"&&baseline.reviewed_manifest_sha256==="3bcac846d086c8bc71ce9c5bf5bf8e135f704f8e6eed543d03ab7bbaae0d578c","Fit House approved stable OOS baseline contract mismatch");return baseline}
function appliedAutomationReviewStockDelta(state,transition){if(!transition)return 0;const verified=verifyAutomationReviewIdempotencyTransition(transition);invariant(verified.retailer_id===String(config.retailer_id)&&verified.retailer_slug===config.retailer_slug,"AUTOMATION_REVIEW_IDEMPOTENCY_RETAILER_DRIFT");const record=state.records.find(candidate=>String(candidate.offer.id)===verified.offer_id);invariant(record&&record.offer.in_stock===verified.after_in_stock,"AUTOMATION_REVIEW_IDEMPOTENCY_AFTER_STATE_DRIFT");return verified.before_in_stock&&!verified.after_in_stock?1:-1}
function durableAutomationReviewStockTransitions(state, idempotencyTransition = null) {
  if (config.retailer_id !== 9) return [];
  const reviews = new Map((state.automationReviews || []).map(review => [String(review.id), review]));
  const records = new Map(state.records.map(record => [String(record.offer.id), record]));
  const legacy = new Set(loadOwnerApprovedSixAbsentManifest().manifest.rows.map(row => row.offer_id));
  const byOffer = new Map();
  for (const execution of state.automationReviewExecutions || []) {
    const review = reviews.get(String(execution.review_id)), offerId = String(review?.offer_id || "");
    const completedAt = Date.parse(execution.completed_at || "");
    const exact = review && review.review_status === "EXECUTED" && review.operation_type === "UPDATE_STOCK"
      && review.source_row_fingerprint === execution.review_fingerprint && review.plan_fingerprint === execution.plan_fingerprint
      && typeof review.before_state?.in_stock === "boolean" && typeof review.proposed_state?.in_stock === "boolean"
      && review.before_state.in_stock !== review.proposed_state.in_stock
      && execution.status === "EXECUTED" && execution.retailer_id === 9 && execution.operation_type === "UPDATE_STOCK"
      && /^[0-9a-f]{64}$/.test(String(execution.postflight_hash || "")) && execution.idempotency_result === "PASS"
      && ["POSTFLIGHT_PASSED", "IDEMPOTENCY_PASSED", "VERIFIED_POSTFLIGHT_RECOVERY"].includes(execution.last_checkpoint)
      && Array.isArray(execution.executed_offer_ids) && execution.executed_offer_ids.map(String).includes(offerId)
      && Array.isArray(execution.failed_offer_ids) && execution.failed_offer_ids.length === 0
      && Array.isArray(execution.remaining_offer_ids) && execution.remaining_offer_ids.length === 0
      && Number(execution.actual_deltas?.stock) === 1 && Number(execution.database_writes) >= 1
      && Number.isFinite(completedAt) && records.has(offerId);
    if (!exact || legacy.has(offerId)) continue;
    const history = byOffer.get(offerId) || [];
    history.push({ review, execution, completedAt });
    byOffer.set(offerId, history);
  }

  const allowed = [];
  for (const [offerId, history] of byOffer) {
    history.sort((left, right) => left.completedAt - right.completedAt);
    const first = history[0], latest = history.at(-1);
    const transition = idempotencyTransition?.offer_id === offerId ? idempotencyTransition : null;
    const alreadyRecorded = transition && latest.execution.id === transition.execution_request_id;
    if (alreadyRecorded) {
      const exactDecision = String(latest.review.id) === transition.review_id
        && latest.review.source_row_fingerprint === transition.review_fingerprint
        && latest.review.plan_fingerprint === transition.plan_fingerprint
        && latest.review.before_state.in_stock === transition.before_in_stock
        && latest.review.proposed_state.in_stock === transition.after_in_stock;
      if (!exactDecision) throw new RefreshError(
        "DURABLE_REVIEW_STOCK_BINDING_DRIFT", "Verified stock decision does not match the idempotency transition", "STATE_GUARD", { offer_id: offerId },
      );
    }
    // A pending idempotency check observes the new stock, while the prior durable
    // history must still end at the approved transition's before-state.
    const expectedStock = transition && !alreadyRecorded ? transition.before_in_stock : records.get(offerId).offer.in_stock;
    const after = latest.review.proposed_state.in_stock;
    if (after !== expectedStock) continue;
    for (let index = 1; index < history.length; index += 1) {
      const previous = history[index - 1], current = history[index];
      if (previous.completedAt >= current.completedAt
        || previous.review.proposed_state.in_stock !== current.review.before_state.in_stock) {
        throw new RefreshError(
          "DURABLE_REVIEW_STOCK_SEQUENCE_INVALID", "Verified stock decisions are not a continuous sequence", "STATE_GUARD", { offer_id: offerId },
        );
      }
    }
    const before = first.review.before_state.in_stock;
    allowed.push({ offer_id: offerId, before_in_stock: before, after_in_stock: after, oos_delta: Number(!after) - Number(!before) });
  }
  return allowed.sort((left, right) => Number(left.offer_id) - Number(right.offer_id));
}

function applyApprovedStableOosBaselineGuard(state, diagnostic = null, idempotencyTransition = null) {
  const baseline = approvedStableOosBaseline();
  if (!baseline) return null;
  const databaseOosCount = state.records.filter(record => !record.offer.in_stock).length;
  const transition = idempotencyTransition ? verifyAutomationReviewIdempotencyTransition(idempotencyTransition) : null;
  let reviewStockDelta = appliedAutomationReviewStockDelta(state, transition);
  const durableReviewTransitions = durableAutomationReviewStockTransitions(state, transition);
  const durableReviewStockDelta = durableReviewTransitions.reduce((sum, row) => sum + row.oos_delta, 0);
  if (transition && durableReviewTransitions.some(row => row.offer_id === transition.offer_id
    && row.after_in_stock === transition.after_in_stock)) {
    reviewStockDelta = 0;
  }
  if (databaseOosCount > baseline.count) {
    const reviewed = loadOwnerApprovedSixAbsentManifest();
    const byOffer = new Map(state.records.map(record => [String(record.offer.id), record]));
    const applied = reviewed.manifest.approved_offer_ids.filter(id => byOffer.get(id)?.offer.in_stock === false).length;
    const expectedOosCount = baseline.count + applied + durableReviewStockDelta + reviewStockDelta;
    if (databaseOosCount !== expectedOosCount) {
      throw new RefreshError(
        "STABLE_OOS_BASELINE_EXCEEDED",
        `Fit House current OOS count ${databaseOosCount} exceeds approved stable baseline ${baseline.count}`,
        "STATE_GUARD",
        { current_oos_count: databaseOosCount, approved_stable_oos_count: baseline.count, expected_oos_count: expectedOosCount,
          durable_review_stock_transitions: durableReviewTransitions, applied_review_stock_delta: reviewStockDelta,
          authority: baseline.authority, reviewed_manifest_sha256: baseline.reviewed_manifest_sha256 },
      );
    }
  }
  const result = {
    guard: "FIT_HOUSE_APPROVED_STABLE_OOS_BASELINE", result: "PASS", current_oos_count: databaseOosCount,
    maximum_approved_oos_count: baseline.count + 6 + durableReviewStockDelta + reviewStockDelta,
    durable_automation_review_stock_transitions: durableReviewTransitions, durable_automation_review_stock_delta: durableReviewStockDelta,
    applied_review_stock_delta: reviewStockDelta, authority: baseline.authority, reviewed_manifest_sha256: baseline.reviewed_manifest_sha256,
  };
  if (diagnostic) diagnostic.guard_results.push(result);
  return result;
}
function reviewedShopifyFormulationEvidence(manifest, scopeSegment = null, records = []) {
  const entries = manifest.source_formulation_evidence;
  if (entries === undefined) return new Map();
  invariant(config.source_platform === "SHOPIFY" && Array.isArray(entries) && entries.length > 0,
    "Reviewed formulation evidence requires a Shopify manifest");
  const allowed = new Map(manifest.rows.map(row => [String(row.external_variant_id), row]));
  const segment = scopeSegment && manifest.scope_segments?.[scopeSegment];
  if (scopeSegment) invariant(Array.isArray(segment) && segment.length > 0, "Unknown reviewed formulation scope segment");
  // A full-state run still checks the non-executing rows it classifies.
  const relevantOffers = segment && new Set([...segment.map(String), ...records.map(record => String(record.offer.id))]);
  const reviewed = new Map();
  for (const row of entries) {
    const binding = row && allowed.get(row.external_variant_id);
    invariant(row && Object.keys(row).sort().join(",") === "external_product_id,external_variant_id,source_evidence_sha256" &&
      typeof row.external_variant_id === "string" && typeof row.external_product_id === "string" &&
      binding && String(binding.external_product_id) === row.external_product_id &&
      /^[1-9]\d*$/.test(String(binding.offer_id)) && /^[1-9]\d*$/.test(String(binding.mapping_id)) &&
      /^[0-9a-f]{64}$/.test(row.source_evidence_sha256) && !reviewed.has(row.external_variant_id),
    "Reviewed formulation evidence differs from approved native identities");
    reviewed.set(row.external_variant_id, { ...row, offer_id: String(binding.offer_id), mapping_id: String(binding.mapping_id) });
  }
  if (relevantOffers) {
    for (const [variantId, row] of reviewed) {
      if (!relevantOffers.has(row.offer_id)) reviewed.delete(variantId);
    }
  }
  return reviewed;
}

function bindReviewedShopifyFormulation(snapshot, sourceVariants, records, reviewed) {
  if (reviewed.size === 0) return sourceVariants;
  invariant(snapshot.source_diagnostic?.pagination_completed === true &&
    shopifySnapshotFingerprints(snapshot).semantic_source_fingerprint === snapshot.semantic_source_fingerprint,
  "Reviewed formulation source capture is incomplete or changed");
  const rawByVariant = new Map();
  for (const product of snapshot.products) {
    for (const variant of product.variants || []) {
      if (reviewed.has(String(variant.id))) rawByVariant.set(String(variant.id), product);
    }
  }
  const recordsByVariant = new Map(records.map(record => [String(record.mapping.external_variant_id), record]));
  const bound = new Set();
  const projected = sourceVariants.map(source => {
    const variantId = String(source.external_variant_id);
    const proof = reviewed.get(variantId);
    if (!proof) return source;
    const product = rawByVariant.get(variantId);
    const record = recordsByVariant.get(variantId);
    invariant(product && record && String(product.id) === proof.external_product_id &&
      String(source.external_product_id) === proof.external_product_id &&
      String(record.mapping.external_product_id) === proof.external_product_id &&
      String(record.offer.id) === proof.offer_id && String(record.mapping.id) === proof.mapping_id,
    "Reviewed formulation parent or variant identity changed");
    const description = product.body_html;
    invariant(typeof description === "string" && description.trim() &&
      canonicalHash({ external_product_id: proof.external_product_id, external_variant_id: variantId, description }) ===
        proof.source_evidence_sha256,
    "Reviewed formulation description or evidence fingerprint changed");
    const exactSource = { ...source, product_name: product.title, raw_category: product.product_type,
      description, reviewed_formulation_evidence_sha256: proof.source_evidence_sha256 };
    assertCataloguePolicyAllowsRecords([{ ...record, source: exactSource }]);
    bound.add(variantId);
    return exactSource;
  });
  invariant(bound.size === reviewed.size, "Reviewed formulation evidence is missing its exact native variant");
  return projected;
}

function projectSourceVariants(snapshot){
  if(config.source_platform==="PARTNERIZE_PRODUCT_FEED"){
    invariant(config.shipping_policy.mode==="source","source delivery must not be overridden");
    return snapshot.source_variants;
  }
  if(["WOOCOMMERCE_PRODUCT_PAGES","CSV_PRODUCT_FEED"].includes(config.source_platform)){const rows=snapshot.source_variants;if(config.shipping_policy.mode==="fixed")for(const row of rows)row.shipping_cost=Number(config.shipping_policy.cost_gbp).toFixed(2);return rows}
  const rows=projectShopifyVariants(snapshot,{shippingCost:config.shipping_policy.mode==="fixed"?config.shipping_policy.cost_gbp:null});
  if(config.shipping_policy.mode==="threshold")for(const row of rows){const price=Number(row.price);row.shipping_cost=(price>=Number(config.shipping_policy.free_from_gbp)?0:Number(config.shipping_policy.standard_gbp)).toFixed(2)}
  return rows;
}
async function readSourceSnapshot(capturedAt){
  if(config.source_platform==="PARTNERIZE_PRODUCT_FEED"){
    const feedUrl=process.env[config.source_url_env]||process.env.RETAILER_REFRESH_SOURCE_URL;invariant(feedUrl,`${config.source_url_env} is required`);
    const baselines=loadApprovedManifest().manifest.source_identity_baseline;
    return readPartnerizeProductFeed({feedUrl,feedUrlSha256:config.source_url_sha256,storeUrl:config.store_url,
      reviewedIdentities:baselines.map(row=>({sku:row.identity.sku,identity:row.identity,sha256:row.sha256})),
      timeoutMs:config.source_fetch.timeout_ms,maximumBytes:config.source_fetch.maximum_bytes,maximumAttempts:config.source_fetch.maximum_attempts,retryBaseDelayMs:config.source_fetch.retry_base_delay_ms});
  }
  if(config.source_platform==="CSV_PRODUCT_FEED"){
    const feedUrl=process.env[config.source_url_env];invariant(feedUrl,`${config.source_url_env} is required`);
    return readCsvProductFeed({feedUrl,storeUrl:config.store_url,capturedAt,timeoutMs:config.source_fetch.timeout_ms,maximumBytes:config.source_fetch.maximum_bytes,maximumAttempts:config.source_fetch.maximum_attempts,retryBaseDelayMs:config.source_fetch.retry_base_delay_ms});
  }
  if(config.source_platform==="WOOCOMMERCE_PRODUCT_PAGES"){
    const approved=loadApprovedManifest().manifest;
    return readWooCommerceMappedSnapshot({storeUrl:config.store_url,manifestRows:approved.rows,expectedCount:config.approved_mapping_count,capturedAt,timeoutMs:config.source_fetch.timeout_ms,maximumAttempts:config.source_fetch.maximum_attempts,retryBaseDelayMs:config.source_fetch.retry_base_delay_ms,userAgent:config.source_fetch.user_agent,allowedPathPrefixes:config.source_fetch.allowed_path_prefixes});
  }
  return config.source_platform==="PRODUCT_PAGE"
    ?readDolphinSnapshot({capturedAt,timeoutMs:config.source_fetch.timeout_ms,maximumAttempts:config.source_fetch.maximum_attempts,retryBaseDelayMs:config.source_fetch.retry_base_delay_ms,userAgent:config.source_fetch.user_agent})
    :readShopifySnapshot({storeUrl:config.store_url,marketCountry:"GB",noCache:true,capturedAt,timeoutMs:config.source_fetch.timeout_ms,maximumPages:config.source_fetch.maximum_pages,maximumAttempts:config.source_fetch.maximum_attempts,retryBaseDelayMs:config.source_fetch.retry_base_delay_ms,userAgent:config.source_fetch.user_agent,paginationCompletion:config.source_fetch.pagination_completion||"short-page"});
}
function mappedOfferSourceFingerprint(records,sourceVariants){
  const includeDelivery=Boolean(confirmedPricePolicyFor(config));
  const byVariant=new Map(sourceVariants.map(row=>[String(row.external_variant_id),row]));
  return canonicalHash(records.map(record=>{
    const source=byVariant.get(String(record.mapping.external_variant_id));
    if(!source)return{offer_id:String(record.offer.id),external_product_id:String(record.mapping.external_product_id),external_variant_id:String(record.mapping.external_variant_id),source_absent:true};
    return{offer_id:String(record.offer.id),external_product_id:String(source.external_product_id),external_variant_id:String(source.external_variant_id),product_handle:source.product_handle||null,price:money(source.price),in_stock:source.in_stock??null,...(source.catalogue_policy_code?{catalogue_policy_code:source.catalogue_policy_code}:{}),...((config.guardrails.require_source_identity||includeDelivery)?{external_gtin:source.external_gtin??null,shipping_cost:source.shipping_cost??null,total_price:source.total_price??null,validated_in_stock:source.in_stock??null,source_validation:source.source_validation??null}:{})};
  }).sort((left,right)=>Number(left.offer_id)-Number(right.offer_id)));
}
function diagnosticName(argv,env=process.env){
  const target=argv.find(value=>value.startsWith("--target="))?.slice(9)||"unknown";
  if (argv.some(value=>value.startsWith("--manual-confirmation="))) {
    const segment=argv.find(value=>value.startsWith("--scope-segment="))?.slice(16);
    if (/^[a-zA-Z0-9_-]+$/.test(segment||"")) return `${target}-manual-confirmation-${segment}-diagnostic.json`;
  }
  const mode=argv.find(value=>value.startsWith("--mode="))?.slice(7)||"startup";
  const phase=String(env[`${config.phase_prefix}_PHASE`]||env.RETAILER_REFRESH_PHASE||mode).replace(/[^a-z0-9_-]+/gi,"-").toLowerCase();
  return`${target}-${phase}-diagnostic.json`;
}
function diagnosticTemplate(argv,env=process.env){
  let commit=env.GITHUB_SHA||null;try{commit||=git("rev-parse","HEAD")}catch{}
  return{
    schema_version:1,
    timestamp:new Date().toISOString(),
    result:"STARTED",
    workflow_run_context:{repository:env.GITHUB_REPOSITORY||"SupplementScout/supplementscout",run_id:env.GITHUB_RUN_ID||null,run_attempt:env.GITHUB_RUN_ATTEMPT||null,actor:env.GITHUB_ACTOR||null,event_name:env.GITHUB_EVENT_NAME||"local",ref:env.GITHUB_REF||null,actions:env.GITHUB_ACTIONS==="true"},
    trigger_type:env[`${config.phase_prefix}_TRIGGER_TYPE`]||env.RETAILER_REFRESH_TRIGGER_TYPE||env.GITHUB_EVENT_NAME||"local",
    commit,
    source:{url:["CSV_PRODUCT_FEED","PARTNERIZE_PRODUCT_FEED"].includes(config.source_platform)?"[PROTECTED_FEED]":config.source_platform==="PRODUCT_PAGE"?config.source_url:config.source_platform==="WOOCOMMERCE_PRODUCT_PAGES"?config.store_url:new URL("/products.json",config.store_url).href,type:["CSV_PRODUCT_FEED","PARTNERIZE_PRODUCT_FEED"].includes(config.source_platform)?config.source_platform:config.source_platform==="PRODUCT_PAGE"?"EXACT_PRODUCT_JSON_LD":config.source_platform==="WOOCOMMERCE_PRODUCT_PAGES"?"APPROVED_WOOCOMMERCE_PRODUCT_PAGES":"SHOPIFY_PRODUCTS_JSON",http_status:null,content_type:null,bytes_received:0,pages_fetched:0,pagination_completed:false,product_count:0,raw_variant_count:0,normalised_count:0,baseline_product_count:config.source_baseline.product_count,baseline_variant_count:config.source_baseline.variant_count,product_ratio:0,variant_ratio:0,ratio:0,minimum_ratio:config.source_baseline.minimum_count_ratio,genuine_collapse_ratio:config.source_baseline.genuine_collapse_ratio,request_headers:null,redirect_policy:null,retries:0},
    approved_mapping_count:0,approved_offer_count:0,mappings_matched:0,mappings_missing:0,guard_results:[],
    validator_result:"NOT_RUN",parent_approval_result:"NOT_RUN",approver_result:"NOT_RUN",executor_result:"NOT_RUN",
    failure_stage:null,error_code:null,error_message:null,
    database_writes_attempted:0,database_writes_completed:0,
    business_writes_completed:0,control_writes_completed:0,approvals_created:0,approvals_consumed:0,recovery_calls:0,
  };
}
function writeDiagnostic(name,diagnostic,outDir=OUT){fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,name),`${JSON.stringify(diagnostic,null,2)}\n`)}
function controlRegistrationEvidence(request,result){
  invariant(request&&result&&Array.isArray(request.children),"control registration evidence requires a completed registration");
  return{
    status:result.status,
    parent_plan_id:request.parent_plan_id,
    parent_plan_fingerprint:request.parent_plan_fingerprint,
    retailer_id:String(request.retailer_id),
    retailer_slug:request.retailer_slug,
    source_snapshot_fingerprint:request.source_snapshot_fingerprint,
    manifest_fingerprint:request.manifest_fingerprint,
    expires_at:request.expires_at,
    workflow:{repository:request.workflow.repository,run_id:String(request.workflow.run_id),run_attempt:String(request.workflow.run_attempt),actor:request.workflow.actor},
    child_count:Number(result.child_count),
    child_plans:request.children.map(child=>({child_plan_id:child.child_plan_id,child_plan_fingerprint:child.artifact.artifact_fingerprint})),
    mapping_count:Number(result.mapping_count),
    business_writes:Number(result.business_writes),
  };
}
function controlParentApprovalError(error,registrationEvidence){
  if(error instanceof RefreshError)return error;
  const safe=safeRetailerCatalogueError(error);
  return new RefreshError(
    safe.validator_code||"CONTROL_PARENT_APPROVAL_OUTCOME_UNKNOWN",
    safe.validator_code?safe.validator_summary:"registered control plan parent approval outcome is unknown",
    "CONTROL_PARENT_APPROVAL",
    {control_registration:registrationEvidence},
  );
}
function controlChildApprovalError(error,registrationEvidence,child,batchIndex){
  if(error instanceof RefreshError)return error;
  const safe=safeRetailerCatalogueError(error);
  return new RefreshError(
    safe.validator_code||"CONTROL_CHILD_APPROVAL_OUTCOME_UNKNOWN",
    safe.validator_code?safe.validator_summary:"registered control plan child approval outcome is unknown",
    "CONTROL_CHILD_APPROVAL",
    {
      control_registration:registrationEvidence,
      control_child:{
        batch_index:Number(batchIndex),
        child_plan_id:child.child_plan_id,
        child_plan_fingerprint:child.artifact.artifact_fingerprint,
      },
    },
  );
}
function applySourceDiagnostic(diagnostic,snapshot,sourceVariants,health){
  const source=snapshot.source_diagnostic||{};
  Object.assign(diagnostic.source,{http_status:source.final_http_status,content_type:source.final_content_type,bytes_received:source.bytes_received||0,pages_fetched:source.pages_fetched||0,pagination_completed:Boolean(source.pagination_completed),product_count:snapshot.products.length,raw_variant_count:health.raw_variant_count,normalised_count:sourceVariants.length,product_ratio:health.product_ratio,variant_ratio:health.variant_ratio,ratio:health.observed_ratio,request_headers:source.request_headers||null,redirect_policy:source.redirect_policy||null,retries:source.retry_count||0,pages:source.pages||[]});
}
async function all(client,table,columns,filter){const out=[];for(let from=0;;from+=1000){let query=client.from(table).select(columns).range(from,from+999);if(filter)query=filter(query);const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),SUPABASE_PAGE_TIMEOUT_MS);try{const{data,error}=await query.abortSignal(controller.signal);if(error)throw error;out.push(...(data||[]));if(!data||data.length<1000)return out}finally{clearTimeout(timer)}}}
function money(value){return value==null?null:Number(value).toFixed(2)}
function timestamp(value){return value instanceof Date?value.toISOString():value}
function executionRow(row){return{offer_id:row.offer_id,retailer_product_id:row.retailer_product_id,external_product_id:row.external_product_id,external_variant_id:row.external_variant_id,action:row.action,changed_fields:row.changed_fields,source_captured_at:row.source_captured_at,expected_deltas:row.expected_deltas,atomic_plan:row.atomic_plan}}
function buildRefreshArtifact({spec,binding,head,snapshot,adapterFingerprint,policyFingerprint,expectedStateFingerprint,rows}){
  const expectedDeltas=sumDeltas(rows);
  return sealArtifact({
    kind:"retailer-existing-offer-mixed-batch-execution",retailer_slug:config.retailer_slug,retailer_id:String(config.retailer_id),
    target_environment:spec.environment,target_project_ref:spec.ref,target_database_identity:spec.identity,
    expected_migration_versions:binding.versions,expected_migration_fingerprint:binding.fingerprint,
    migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",
    source_snapshot_fingerprint:snapshot.semantic_source_fingerprint,source_captured_at:snapshot.captured_at,
    adapter_fingerprint:adapterFingerprint,policy_fingerprint:policyFingerprint,code_commit:head,expected_state_fingerprint:expectedStateFingerprint,
    state:"DRY_RUN_READY",block:null,rows,expected_deltas:expectedDeltas,
    action_manifest_fingerprint:canonicalHash({state:"DRY_RUN_READY",rows,expected_deltas:expectedDeltas}),
  });
}
function refreshAdapterFingerprint(readerFile){
  return sha256({
    reader:fs.readFileSync(path.join(ROOT,"scripts",readerFile),"utf8"),
    classifier:fs.readFileSync(path.join(ROOT,"scripts/lib/retailer-offer-sync/classifier.js"),"utf8"),
    config,...stockIdentity.adapterFingerprint(config),
    ...(["CSV_PRODUCT_FEED","PARTNERIZE_PRODUCT_FEED"].includes(config.source_platform)?{
      feed_body:fs.readFileSync(path.join(ROOT,"scripts/lib/bounded-feed-body.js"),"utf8")}: {}),
    ...(config.source_platform==="PARTNERIZE_PRODUCT_FEED"?{projector:fs.readFileSync(path.join(ROOT,"scripts/lib/partnerize-product-feed-projector.js"),"utf8"),
      canonical_json:fs.readFileSync(path.join(ROOT,"scripts/lib/canonical-json.js"),"utf8")}: {}),
  });
}
function reviewReportRow(row,{confirmedPricePolicy=null}={}){
  const target=row.target||{},source=row.source||{};
  return{
    offer_id:String(row.offer_id),
    retailer_product_id:String(row.retailer_product_id),
    external_product_id:String(row.external_product_id),
    external_variant_id:String(row.external_variant_id),
    reason:row.reason,
    action:row.action,
    changed_fields:row.changed_fields,
    old_price:money(target.price),
    new_price:money(source.price),
    old_stock:target.in_stock==null?null:Boolean(target.in_stock),
    new_stock:source.in_stock==null?null:Boolean(source.in_stock),
    source_captured_at:row.source_captured_at,
    ...(["UPDATE_STOCK","UPDATE_PRICE_AND_STOCK"].includes(row.action)?{proposed_offer:{
      price:money(source.price),shipping_cost:money(source.shipping_cost),
      total_price:source.price==null||source.shipping_cost==null?null:addDecimalStrings(source.price,source.shipping_cost),
      in_stock:source.in_stock,url:row.changed_fields?.url?source.url:target.url,
    }}:{}),
    ...(row.identity_evidence?{identity_evidence:row.identity_evidence}:{}),
    ...(row.source_record_evidence?{source_record_evidence:row.source_record_evidence,proposed_offer:null,new_price:null,new_stock:null}:{}),
    ...(confirmedPricePolicy&&row.reason==="HARD_PRICE_ANOMALY"&&!row.source_record_evidence?{
      source_record_evidence:{policy_fingerprint:confirmedPricePolicy.policy_fingerprint,
        expected_offer:{price:money(target.price),shipping_cost:money(target.shipping_cost),in_stock:target.in_stock,url:target.url},
        observed_offer:{price:money(source.price),shipping_cost:money(source.shipping_cost),in_stock:source.in_stock}},
      proposed_offer:null,
      new_price:null,new_stock:null,
    }:{}),
    ...(["SOURCE_VARIANT_MISSING",...stockIdentity.IDENTITY_REASONS].includes(row.reason)?{commercial_identity:"UNVERIFIED",proposed_offer:null,new_price:null,new_stock:null}:{}),
  };
}
function scopeSegmentSummary(manifest,classification,artifacts,executed=false){if(!manifest.scope_segments)return undefined;const executableIds=new Set(artifacts.flatMap(artifact=>artifact.rows.map(row=>String(row.offer_id)))),reviewIds=new Set((classification.quarantined_rows||[]).map(row=>String(row.offer_id))),actionByOffer=new Map((classification.rows||[]).map(row=>[String(row.offer_id),row.action]));return Object.fromEntries(Object.entries(manifest.scope_segments).map(([name,values])=>{const ids=values.map(String),actions={};for(const id of ids){const action=actionByOffer.get(id);if(action)actions[action]=(actions[action]||0)+1}return[name,{approved_mapping_count:ids.length,executable_plan_count:ids.filter(id=>executableIds.has(id)).length,executed_plan_count:executed?ids.filter(id=>executableIds.has(id)).length:0,review_row_count:ids.filter(id=>reviewIds.has(id)).length,blocked_row_count:0,classification:actions}]}))}
function selectApprovedScopeSegment(rows, classification, manifest, scopeSegment, reviewed = false) {
  if (!scopeSegment) return rows;
  invariant(!reviewed, "reviewed execution cannot select an approved scope segment");
  const exact = config.exact_confirmation_scope?.segment === scopeSegment ? loadExactConfirmationScope(ROOT, config) : null;
  const approved = exact ? exact.execution_offer_ids : manifest.scope_segments?.[scopeSegment];
  invariant(Array.isArray(approved) && approved.length > 0, `unknown approved scope segment ${scopeSegment}`);
  const approvedIds = new Set(approved.map(String));
  const selected = rows.filter(row => approvedIds.has(String(row.offer_id)));
  const reviewIds = new Set((classification.quarantined_rows || []).map(row => String(row.offer_id)));
  invariant(selected.length + approved.filter(id => reviewIds.has(String(id))).length === approved.length,
    "approved scope segment execution coverage drift");
  if (exact?.target_environment === "STAGING") {
    const deferredIds = new Set(exact.deferred_confirmation_offer_ids);
    invariant(selected.length === approved.length && rows.length === selected.length + deferredIds.size
      && rows.every(row => row.action === "VERIFY_NO_CHANGE"
        && (approvedIds.has(String(row.offer_id)) || deferredIds.has(String(row.offer_id)))),
    "staging exact confirmation scope drift");
  } else if (exact) {
    invariant(selected.length === rows.length, "exact confirmation scope cannot discard extra executable rows");
  }
  return selected;
}
function sumDeltas(rows){const out={row_count_deltas:{...ZERO_ROWS},logical_field_deltas:{...ZERO_LOGICAL}};for(const row of rows){for(const key of Object.keys(out.row_count_deltas))out.row_count_deltas[key]+=Number(row.expected_deltas.row_count_deltas[key]);for(const key of Object.keys(out.logical_field_deltas))out.logical_field_deltas[key]+=Number(row.expected_deltas.logical_field_deltas[key])}return out}
function balancedExecutionBatches(rows,maximumBatchSize=MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD,maximumNewOosPerBatch=3,confirmedPriceOfferIds=[]){invariant(Number.isInteger(maximumBatchSize)&&maximumBatchSize>0,"invalid maximum batch size");invariant(Number.isInteger(maximumNewOosPerBatch)&&maximumNewOosPerBatch>0,"invalid new OOS batch limit");invariant(Array.isArray(confirmedPriceOfferIds),"invalid confirmed price offer ids");if(rows.length===0)return[];const confirmedPriceIds=new Set(confirmedPriceOfferIds.map(String));for(const offerId of confirmedPriceIds)invariant(rows.some(row=>String(row.offer_id)===offerId&&Boolean(row.changed_fields?.price)),"confirmed price scope drift");const newOos=rows.filter(row=>Boolean(row.atomic_plan.expected_state.offer.in_stock)&&!Boolean(row.atomic_plan.offer.values.in_stock)),count=Math.max(Math.ceil(rows.length/maximumBatchSize),Math.ceil(newOos.length/maximumNewOosPerBatch)),batches=Array.from({length:count},()=>[]),priceChanged=[],otherChanged=[],existingOos=[],unchanged=[];for(const row of rows){const before=Boolean(row.atomic_plan.expected_state.offer.in_stock),after=Boolean(row.atomic_plan.offer.values.in_stock);if(!after&&before)continue;if(Boolean(row.changed_fields?.price))priceChanged.push(row);else if(row.action!=="VERIFY_NO_CHANGE")otherChanged.push(row);else if(!after)existingOos.push(row);else unchanged.push(row)}let cursor=0;for(const group of[newOos,priceChanged,otherChanged,existingOos,unchanged])for(const row of group){while(batches[cursor%count].length>=maximumBatchSize)cursor+=1;batches[cursor%count].push(row);cursor+=1}for(const batch of batches){batch.sort((a,b)=>Number(a.offer_id)-Number(b.offer_id));const unconfirmedPriceCount=batch.filter(row=>Boolean(row.changed_fields?.price)&&!confirmedPriceIds.has(String(row.offer_id))).length;invariant(batch.length>0&&batch.length<=maximumBatchSize,"balanced batch size drift");invariant(batch.filter(row=>Boolean(row.atomic_plan.expected_state.offer.in_stock)&&!Boolean(row.atomic_plan.offer.values.in_stock)).length<=maximumNewOosPerBatch,"new OOS batch limit exceeded");invariant(unconfirmedPriceCount/batch.length<Number(config.guardrails.mass_price_change_block_ratio),"balanced batch price-change ratio drift")}invariant(batches.reduce((sum,batch)=>sum+batch.length,0)===rows.length,"balanced batch coverage drift");return batches}

function confirmedPriceExecutionBatches(rows,confirmedPriceOfferIds,partitionOtherRows,maximumBatchSize=MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD,maximumChildren=MAXIMUM_SEQUENTIAL_CHILDREN){
  const confirmed=new Set(confirmedPriceOfferIds.map(String));
  invariant(confirmed.size===confirmedPriceOfferIds.length,"duplicate confirmed price batch scope");
  const prices=rows.filter(row=>confirmed.has(String(row.offer_id)));
  invariant(prices.length===confirmed.size&&prices.every(row=>row.action==="UPDATE_PRICE"&&!row.changed_fields.stock&&!row.changed_fields.url),"confirmed price batch action drift");
  const batches=[...balancedExecutionBatches(prices,maximumBatchSize,3,confirmedPriceOfferIds),...partitionOtherRows(rows.filter(row=>!confirmed.has(String(row.offer_id))))];
  invariant(batches.length<=maximumChildren&&batches.flat().length===rows.length,"confirmed price batch coverage or capacity drift");
  return batches;
}
function priceObservationFingerprint(row){
  return canonicalHash({offer_id:String(row.offer_id),retailer_product_id:String(row.retailer_product_id),
    external_product_id:String(row.external_product_id),external_variant_id:String(row.external_variant_id),source:row.source,target:row.target});
}

// Observation confirmation is not execution authority. Account for each earlier
// observation against the final scope without changing the original proof.
function confirmedPriceExecutionScope(confirmation,observations,classification,executionRows,sourceFingerprint,diagnostic=null){
  if(!confirmation){invariant(observations.length===0,"missing price confirmation evidence");return[]}
  const ids=confirmation.confirmed_offer_ids,review=classification.quarantined_rows||[];
  const ordinary=confirmation.kind==="retailer-two-capture-price-confirmation-v3"?confirmedPricePolicyFor(config):null;
  const detail={...(ordinary?{kind:confirmation.kind,policy_fingerprint:ordinary.policy_fingerprint}:{}),confirmed_observation_offer_ids:Array.isArray(ids)?ids:[],
    executable_price_offer_ids:executionRows.filter(row=>row.changed_fields?.price).map(row=>String(row.offer_id)),
    quarantined_offer_ids:review.map(row=>String(row.offer_id)),exclusions:[],
    first_mapped_fingerprint:/^[0-9a-f]{64}$/.test(confirmation.first_mapped_fingerprint)?confirmation.first_mapped_fingerprint:null,
    second_mapped_fingerprint:/^[0-9a-f]{64}$/.test(confirmation.second_mapped_fingerprint)?confirmation.second_mapped_fingerprint:null};
  if(diagnostic)diagnostic.price_confirmation_scope=detail;
  const check=(ok,reason)=>{if(!ok)throw new RefreshError("PRICE_CONFIRMATION_SCOPE_DRIFT",reason,"EXECUTION_SCOPE",detail)};
  check(["retailer-two-capture-price-confirmation-v1","retailer-two-capture-price-confirmation-v2","retailer-two-capture-price-confirmation-v3"].includes(confirmation.kind)
    &&confirmation.retailer_id===String(config.retailer_id)&&confirmation.retailer_slug===config.retailer_slug
    &&/^[0-9a-f]{64}$/.test(sourceFingerprint)&&confirmation.first_source_fingerprint===sourceFingerprint
    &&/^[0-9a-f]{64}$/.test(confirmation.first_mapped_fingerprint)
    &&confirmation.first_mapped_fingerprint===confirmation.second_mapped_fingerprint
    &&/^[0-9a-f]{64}$/.test(confirmation.second_source_fingerprint),"price confirmation source binding drift");
  check(confirmation.kind!=="retailer-two-capture-price-confirmation-v3"||(ordinary&&confirmation.policy_fingerprint===ordinary.policy_fingerprint),"ordinary price policy binding drift");
  check(Array.isArray(ids)&&ids.length>0&&new Set(ids).size===ids.length,"price confirmation observation scope invalid");
  const observed=new Map(observations.map(row=>[String(row.offer_id),row.fingerprint]));
  check(observed.size===observations.length&&observed.size===ids.length&&ids.every(id=>observed.has(id)),"price confirmation observation evidence drift");
  const executable=new Map(executionRows.map(row=>[String(row.offer_id),row])),quarantined=new Map(review.map(row=>[String(row.offer_id),row]));
  check(executable.size===executionRows.length&&quarantined.size===review.length,"price confirmation partition duplicate");
  if(confirmation.kind==="retailer-two-capture-price-confirmation-v2")check(detail.executable_price_offer_ids.every(id=>observed.has(id)),"unconfirmed executable price change");
  const selected=[];
  for(const id of ids){
    const row=executable.get(id),held=quarantined.get(id);
    check(!(row&&held),"quarantined confirmed price cannot execute");
    check(Boolean(row||held),"confirmed price disappeared without quarantine");
    check(priceObservationFingerprint(row||held)===observed.get(id),"confirmed price observation changed after capture");
    if(row){check(row.changed_fields?.price===true&&!row.changed_fields.blocked,"confirmed price became an unrelated executable action");if(ordinary)check(confirmedPriceOnlyOfferIds({rows:[row]},ordinary,[],confirmation.seasonal_price_evidence).includes(id),"price action exceeds confirmed scope");selected.push(id);continue}
    const aggregate=["MASS_OOS","MASS_CHANGE","MASS_PRICE"].includes(held.reason)
      &&held.changed_fields?.price===true
      &&classification.guard_evidence?.scope_row_ids?.includes(id)
      &&classification.guard_evidence.guards.some(guard=>guard.guard===held.reason&&guard.result==="BLOCK");
    if(aggregate){
      // Reuse the guard's own row predicate, including OOS/price precedence.
      let verified;
      try{verified=isolateAggregateRiskRows({...classification,reason:held.reason,rows:[held],quarantined_rows:[]})}
      catch{check(false,"confirmed price aggregate guard predicate failed")}
      check(verified.quarantined_rows[0]?.reason===held.reason,"confirmed price aggregate quarantine changed");
    }
    const identity=stockIdentity.IDENTITY_REASONS.includes(held.reason)
      &&held.identity_evidence?.source_fingerprint===sourceFingerprint
      &&(held.reason==="OWNER_HOLD"?held.identity_evidence.status==="OWNER_HOLD"&&String(held.identity_evidence.owner_hold?.offer_id)===id
        :held.identity_evidence.status==="UNVERIFIED"&&held.identity_evidence.technical_reason===held.reason);
    check(aggregate||identity,"confirmed price quarantine lacks guard evidence");
    detail.exclusions.push({offer_id:id,reason:held.reason,evidence_fingerprint:observed.get(id)});
  }
  return selected;
}

function reconcileMissingMappedVariants(targets,sourceVariants,discoveryPolicy=config.discovery_policy,{isolateUnsafe=false}={}){
  invariant(["MARK_UNAVAILABLE","BLOCK"].includes(discoveryPolicy?.missing_mapped_variant_mode),"missing mapped variant policy must fail closed");
  const sourceIds=new Set(sourceVariants.map(row=>String(row.external_variant_id)));
  const missing=targets.filter(target=>!sourceIds.has(String(target.external_variant_id)));
  const maximumCount=Number(discoveryPolicy.maximum_missing_mapped_variants);
  const maximumRatio=Number(discoveryPolicy.maximum_missing_mapped_variant_ratio);
  invariant(Number.isInteger(maximumCount)&&maximumCount>=0&&maximumRatio>=0&&maximumRatio<=1,"invalid missing mapped variant limits");
  if(discoveryPolicy.missing_mapped_variant_mode==="BLOCK"&&isolateUnsafe)return{sourceVariants,missingVariantIds:missing.map(row=>String(row.external_variant_id)),newUnavailableCount:0,reviewOnly:true};
  invariant(missing.length<=maximumCount&&missing.length/Math.max(1,targets.length)<=maximumRatio,"missing mapped variant safety limit exceeded");
  if(discoveryPolicy.missing_mapped_variant_mode==="BLOCK")return{sourceVariants,missingVariantIds:[],newUnavailableCount:0};
  const unavailable=missing.map(target=>{
    const currentUrl=new URL(target.external_url||target.url);
    const expectedHost=new URL(config.store_url).hostname.toLowerCase().replace(/^www\./,"");
    invariant(currentUrl.hostname.toLowerCase().replace(/^www\./,"")===expectedHost,"missing variant URL domain drift");
    const match=currentUrl.pathname.match(/^\/products\/([^/]+)\/?$/);
    invariant(match,"missing variant product URL drift");
    return{external_product_id:String(target.external_product_id),external_variant_id:String(target.external_variant_id),external_sku:target.external_sku||null,product_handle:decodeURIComponent(match[1]),price:money(target.price),shipping_cost:money(target.shipping_cost),total_price:money(target.total_price),in_stock:false,source_absence:true};
  });
  return{sourceVariants:[...sourceVariants,...unavailable],missingVariantIds:missing.map(row=>String(row.external_variant_id)),newUnavailableCount:missing.filter(row=>row.in_stock).length};
}

function loadAuditedMissingVariantManifest(){
  const policy=config.discovery_policy,file=path.join(ROOT,policy.audited_missing_variant_manifest_path||""),bytes=fs.readFileSync(file),digest=crypto.createHash("sha256").update(bytes).digest("hex");
  invariant(digest===policy.audited_missing_variant_manifest_sha256,"Fit House audited missing-variant manifest SHA mismatch");
  const manifest=JSON.parse(bytes),topKeys=["schema_version","kind","authority","review_status","owner_authority","retailer_id","retailer_slug","row_count","policy","audit","rows"].sort();
  invariant(JSON.stringify(Object.keys(manifest).sort())===JSON.stringify(topKeys)
    &&manifest.schema_version===1
    &&manifest.kind==="fit-house-audited-missing-variants-v1"
    &&manifest.authority==="read-only-double-source-audit-2026-08-10"
    &&manifest.review_status==="OWNER_OOS_APPROVAL_REQUIRED"
    &&manifest.owner_authority==="owner-approved-only-two-rebinds-2026-08-10-no-approval-for-78-oos"
    &&manifest.retailer_id==="9"&&manifest.retailer_slug==="fit-house"
    &&manifest.row_count===78
    &&manifest.policy==="CLASSIFICATION_EVIDENCE_ONLY_PRESERVE_CANONICAL_IDENTITY_NO_OOS_APPLY_AUTHORITY"
    &&Array.isArray(manifest.rows)&&manifest.rows.length===78,"Fit House audited missing-variant manifest schema mismatch");
  const captureKeys=["captured_at","semantic_source_fingerprint","product_count","variant_count"].sort();
  for(const capture of[manifest.audit?.capture_a,manifest.audit?.capture_b])invariant(capture&&JSON.stringify(Object.keys(capture).sort())===JSON.stringify(captureKeys)&&Number.isFinite(Date.parse(capture.captured_at))&&/^[0-9a-f]{64}$/.test(capture.semantic_source_fingerprint)&&capture.product_count===240&&capture.variant_count===332,"Fit House audited missing-variant capture mismatch");
  invariant(manifest.audit.capture_a.semantic_source_fingerprint===manifest.audit.capture_b.semantic_source_fingerprint,"Fit House audited missing-variant captures disagree");
  const rowKeys=["mapping_id","offer_id","canonical_product_id","canonical_variant_id","external_product_id","external_variant_id","external_sku","label"].sort();
  for(const row of manifest.rows)invariant(JSON.stringify(Object.keys(row).sort())===JSON.stringify(rowKeys)&&[row.mapping_id,row.offer_id,row.canonical_product_id,row.canonical_variant_id,row.external_product_id,row.external_variant_id].every(value=>/^\d+$/.test(value))&&(row.external_sku===null||typeof row.external_sku==="string")&&typeof row.label==="string"&&row.label.length>0,"Fit House audited missing-variant row mismatch");
  invariant(new Set(manifest.rows.map(row=>row.mapping_id)).size===78&&new Set(manifest.rows.map(row=>row.offer_id)).size===78&&new Set(manifest.rows.map(row=>row.external_variant_id)).size===78&&manifest.rows.every((row,index)=>index===0||Number(manifest.rows[index-1].mapping_id)<Number(row.mapping_id)),"Fit House audited missing-variant identities must be unique and ascending");
  return{manifest,sha256:digest};
}

function loadOwnerApprovedMissingVariantManifest(){
  const file=path.join(ROOT,"config","retailers","fit-house-owner-approved-missing-variant-2026-08-18.json"),bytes=fs.readFileSync(file),digest=crypto.createHash("sha256").update(bytes).digest("hex");
  invariant(digest==="613575ec4fc1dfb989c0113c67032d9f5ad30a24c68c23f87b6b04969a3b23a7","Fit House owner-approved missing-variant manifest SHA mismatch");
  const manifest=JSON.parse(bytes),topKeys=["schema_version","kind","authority","authorized_at","retailer_id","retailer_slug","policy","row_count","audit","rows"].sort();
  invariant(JSON.stringify(Object.keys(manifest).sort())===JSON.stringify(topKeys)&&manifest.schema_version===1&&manifest.kind==="fit-house-owner-approved-missing-variant-v1"&&manifest.authority==="owner-approved-chat-2026-08-18-mutant-creakong-source-removal-as-oos"&&manifest.authorized_at==="2026-08-18T06:24:12.898Z"&&manifest.retailer_id==="9"&&manifest.retailer_slug==="fit-house"&&manifest.policy==="KEEP_CANONICAL_IDENTITY_AND_MARK_EXACT_OFFER_OOS_WHILE_EXACT_SOURCE_PRODUCT_IS_ABSENT"&&manifest.row_count===1&&Array.isArray(manifest.rows)&&manifest.rows.length===1,"Fit House owner-approved missing-variant manifest schema mismatch");
  const captureKeys=["captured_at","semantic_source_fingerprint","product_count","variant_count","identity_present","direct_status","direct_location"].sort();
  for(const capture of[manifest.audit?.capture_a,manifest.audit?.capture_b])invariant(capture&&JSON.stringify(Object.keys(capture).sort())===JSON.stringify(captureKeys)&&Number.isFinite(Date.parse(capture.captured_at))&&/^[0-9a-f]{64}$/.test(capture.semantic_source_fingerprint)&&capture.product_count===251&&capture.variant_count===346&&capture.identity_present===false&&capture.direct_status===404&&capture.direct_location===null,"Fit House owner-approved missing-variant capture mismatch");
  invariant(manifest.audit.capture_a.semantic_source_fingerprint===manifest.audit.capture_b.semantic_source_fingerprint,"Fit House owner-approved missing-variant captures disagree");
  const row=manifest.rows[0],rowKeys=["mapping_id","offer_id","canonical_product_id","canonical_variant_id","external_product_id","external_variant_id","external_sku","old_price","new_price","old_stock","new_stock","url","label"].sort();
  invariant(JSON.stringify(Object.keys(row).sort())===JSON.stringify(rowKeys)&&[row.mapping_id,row.offer_id,row.canonical_product_id,row.canonical_variant_id,row.external_product_id,row.external_variant_id].join(":")==="689:697:679:532:10028457820400:49744956850416"&&row.external_sku===null&&row.old_price==="26.99"&&row.new_price==="26.99"&&row.old_stock===true&&row.new_stock===false&&row.url==="https://fithouse.uk/products/mutant-creakong-advanced-creatine-1kg?variant=49744956850416"&&row.label==="Mutant Creakong Advanced Creatine 1kg","Fit House owner-approved missing-variant scope mismatch");
  return{manifest,sha256:digest};
}

function isApprovedCanonicalSuccessor(record,row){
  if(String(record.variant.id)===row.canonical_variant_id)return true;
  const alignment=APPROVED_CANONICAL_REBINDINGS.find(item=>item.mapping_id===String(row.mapping_id)&&item.from_variant_id===String(row.canonical_variant_id));
  return Boolean(alignment)
    &&record.variant.variant_key===alignment.variant_key
    &&record.variant.display_name===alignment.display_name
    &&Number(record.variant.size_value)===alignment.size_value
    &&record.variant.size_unit===alignment.size_unit
    &&Number(record.variant.pack_count)===alignment.pack_count
    &&record.variant.product_format===alignment.product_format;
}

function reconcileOwnerApprovedMissingVariant(records,sourceVariants,reviewed=loadOwnerApprovedMissingVariantManifest()){
  const row=reviewed.manifest.rows[0],record=records.find(item=>String(item.mapping.id)===row.mapping_id),sourceIds=new Set(sourceVariants.map(item=>String(item.external_variant_id)));
  invariant(record&&String(record.offer.id)===row.offer_id&&String(record.product.id)===row.canonical_product_id&&isApprovedCanonicalSuccessor(record,row)&&String(record.mapping.external_product_id)===row.external_product_id&&String(record.mapping.external_variant_id)===row.external_variant_id&&(record.mapping.external_sku||null)===row.external_sku&&money(record.offer.price)===row.old_price&&[row.old_stock,row.new_stock].includes(Boolean(record.offer.in_stock))&&record.offer.url===row.url&&record.mapping.external_url===row.url,"Fit House owner-approved missing variant no longer matches live canonical state");
  if(sourceIds.has(row.external_variant_id))return{sourceVariants,missingVariantIds:[],newUnavailableCount:0,manifest_sha256:reviewed.sha256,approved_rows:reviewed.manifest.rows};
  const direct=new URL(row.url),parts=direct.pathname.split("/").filter(Boolean),productHandle=parts[0]==="products"?parts[1]:null;
  invariant(direct.hostname==="fithouse.uk"&&productHandle,"Fit House owner-approved missing variant URL is invalid");
  const synthetic={external_product_id:row.external_product_id,external_variant_id:row.external_variant_id,product_handle:productHandle,external_sku:row.external_sku,price:row.new_price,shipping_cost:money(record.offer.shipping_cost),total_price:money(record.offer.total_price),in_stock:false,source_updated_at:null,owner_approved_source_absent:true};
  return{sourceVariants:[...sourceVariants,synthetic],missingVariantIds:[row.external_variant_id],newUnavailableCount:record.offer.in_stock?1:0,manifest_sha256:reviewed.sha256,approved_rows:reviewed.manifest.rows};
}

function loadOwnerApprovedSixAbsentManifest(){
  const file=path.join(ROOT,"config","retailers","fit-house-owner-approved-six-absent-2026-09-22.json");
  const bytes=fs.readFileSync(file),sha256=crypto.createHash("sha256").update(bytes).digest("hex");
  invariant(sha256==="967f378d7bb13f1ab71478843b776486ae6b0add65d3378f4c60ab3bd2296e07","Fit House six-offer owner manifest SHA mismatch");
  const manifest=JSON.parse(bytes),approved=["718","749","757","759","913","940"],all=[...approved,"939"].sort((a,b)=>Number(a)-Number(b));
  invariant(manifest.schema_version===1&&manifest.kind==="fit-house-owner-approved-absent-offers-v1"&&manifest.authority==="owner-chat-2026-09-22-six-fit-house-offers-oos"&&manifest.retailer_id==="9"&&manifest.retailer_slug==="fit-house"&&manifest.source_snapshot_fingerprint==="ebe563f0f620ff4b501c1e8f56adfe51d854ff912e5089149688d5d0a60c43c1"&&JSON.stringify(manifest.approved_offer_ids)===JSON.stringify(approved)&&manifest.preserve_oos_offer_id==="939"&&manifest.rows.length===7&&JSON.stringify(manifest.rows.map(row=>row.offer_id))===JSON.stringify(all)&&manifest.rows.every(row=>row.old_stock===(row.offer_id!=="939")),"Fit House six-offer owner manifest scope mismatch");
  return{manifest,sha256};
}

function loadOwnerApprovedReturnedOfferManifest(){
  const file=path.join(ROOT,"config","retailers","fit-house-owner-approved-return-offer-759-2026-10-01.json");
  const bytes=fs.readFileSync(file),sha256=crypto.createHash("sha256").update(bytes).digest("hex");
  invariant(sha256==="92ecd3977478a91a8ce268e699884c39d8b6870c1cf2b2dd7f03a0b2162e4f65","Fit House returned-offer owner manifest SHA mismatch");
  const manifest=JSON.parse(bytes),keys=["schema_version","kind","authority","authorized_at","target_environment","retailer_id","retailer_slug","offer_id","mapping_id","canonical_product_id","canonical_variant_id","external_product_id","external_variant_id","product_handle","external_sku","price","old_stock","new_stock","url","required_other_protected_offer_ids_oos"].sort();
  invariant(JSON.stringify(Object.keys(manifest).sort())===JSON.stringify(keys)
    &&manifest.schema_version===1&&manifest.kind==="fit-house-owner-approved-returned-offer-v1"
    &&manifest.authority==="owner-chat-2026-10-01-fit-house-offer-759-restock"&&Number.isFinite(Date.parse(manifest.authorized_at))
    &&manifest.target_environment==="PRODUCTION"&&manifest.retailer_id==="9"&&manifest.retailer_slug==="fit-house"
    &&manifest.offer_id==="759"&&manifest.mapping_id==="873"&&manifest.canonical_product_id==="740"&&manifest.canonical_variant_id==="3021"
    &&manifest.external_product_id==="9168824172784"&&manifest.external_variant_id==="46969725714672"
    &&manifest.product_handle==="7-nutrition-berberine-stack-90-vege-caps"&&manifest.external_sku===null
    &&manifest.price==="11.99"&&manifest.old_stock===false&&manifest.new_stock===true
    &&manifest.url==="https://fithouse.uk/products/7-nutrition-berberine-stack-90-vege-caps?variant=46969725714672"
    &&JSON.stringify(manifest.required_other_protected_offer_ids_oos)===JSON.stringify(["718","749","757","913","939","940"]),
  "Fit House returned-offer owner manifest scope mismatch");
  return{manifest,sha256};
}

function loadOwnerApprovedReturnIsolationManifest(){
  const file=path.join(ROOT,"config","retailers","fit-house-owner-approved-return-isolation-2026-10-01.json");
  const bytes=fs.readFileSync(file),sha256=crypto.createHash("sha256").update(bytes).digest("hex");
  invariant(sha256==="b696f4b07bdaeaffe94a148ec33af8683036576473a2dfcd686490e616aa2153","Fit House returned-offer isolation manifest SHA mismatch");
  const manifest=JSON.parse(bytes),topKeys=["schema_version","kind","authority","authorized_at","target_environment","retailer_id","retailer_slug","return_offer_id","freshness_confirmation_count","freshness_confirmation_commercial_changes_allowed","evidence","deferred_rows"].sort(),evidenceKeys=["run_id","artifact_id","artifact_digest","source_fingerprint"].sort(),rowKeys=["offer_id","mapping_id","external_product_id","external_variant_id","price","old_stock","new_stock"].sort(),expectedIds=["697","735","921","944","951","953","954","963","972","983","1859","1904","1938","1982"];
  invariant(JSON.stringify(Object.keys(manifest).sort())===JSON.stringify(topKeys)
    &&manifest.schema_version===1&&manifest.kind==="fit-house-owner-approved-return-isolation-v1"
    &&manifest.authority==="owner-chat-2026-10-01-fit-house-offer-759-isolation"&&Number.isFinite(Date.parse(manifest.authorized_at))
    &&manifest.target_environment==="PRODUCTION"&&manifest.retailer_id==="9"&&manifest.retailer_slug==="fit-house"
    &&manifest.return_offer_id==="759"&&manifest.freshness_confirmation_count===19&&manifest.freshness_confirmation_commercial_changes_allowed===0
    &&JSON.stringify(Object.keys(manifest.evidence||{}).sort())===JSON.stringify(evidenceKeys)
    &&manifest.evidence.run_id==="36829215331"&&manifest.evidence.artifact_id==="11146044349"
    &&manifest.evidence.artifact_digest==="sha256:48a7a9c59b860e74e03af1aaf6da40243b16bcbbee2e53146ebd0bc7a87fa962"
    &&manifest.evidence.source_fingerprint==="8074eefe826362f2ae8d7e8333452ffebf1e3a7b787f1028e0b0bc1145d6e991"
    &&Array.isArray(manifest.deferred_rows)&&manifest.deferred_rows.length===14
    &&JSON.stringify(manifest.deferred_rows.map(row=>row.offer_id))===JSON.stringify(expectedIds)
    &&manifest.deferred_rows.every(row=>JSON.stringify(Object.keys(row).sort())===JSON.stringify(rowKeys)&&/^\d+$/.test(row.mapping_id)&&/^\d+$/.test(row.external_product_id)&&/^\d+$/.test(row.external_variant_id)&&/^\d+\.\d{2}$/.test(row.price)&&typeof row.old_stock==="boolean"&&typeof row.new_stock==="boolean"&&row.old_stock!==row.new_stock),
  "Fit House returned-offer isolation manifest scope mismatch");
  return{manifest,sha256};
}

function reconcileOwnerApprovedSixAbsent(records,sourceVariants,sourceFingerprint,reviewed=loadOwnerApprovedSixAbsentManifest(),returnedReview=loadOwnerApprovedReturnedOfferManifest(),isolationReview=loadOwnerApprovedReturnIsolationManifest(),automationReviewStockDelta=0){
  invariant(/^[0-9a-f]{64}$/.test(sourceFingerprint),"Fit House source fingerprint is invalid");
  invariant(Number.isInteger(automationReviewStockDelta)&&Math.abs(automationReviewStockDelta)<=config.approved_mapping_count,"Fit House automation review stock delta is invalid");
  const returned=returnedReview.manifest,isolation=isolationReview.manifest,sourceByVariant=new Map(sourceVariants.map(row=>[String(row.external_variant_id),row])),byOffer=new Map(records.map(record=>[String(record.offer.id),record]));
  invariant(isolation.return_offer_id===returned.offer_id,"Fit House returned-offer isolation target drift");
  const synthetic=[];let newUnavailableCount=0;
  for(const row of reviewed.manifest.rows){
    const record=byOffer.get(row.offer_id),approved=reviewed.manifest.approved_offer_ids.includes(row.offer_id),isReturned=row.offer_id===returned.offer_id;
    invariant(record&&String(record.mapping.id)===row.mapping_id&&String(record.product.id)===row.canonical_product_id&&String(record.variant.id)===row.canonical_variant_id&&String(record.mapping.external_product_id)===row.external_product_id&&String(record.mapping.external_variant_id)===row.external_variant_id&&record.mapping.external_sku==null&&record.mapping.external_url===row.url&&record.offer.url===row.url&&money(record.offer.price)===row.old_price&&(isReturned?[returned.old_stock,returned.new_stock].includes(Boolean(record.offer.in_stock)):record.offer.in_stock===false),"Fit House protected-offer live identity/state drift");
    if(isReturned){
      const source=sourceByVariant.get(row.external_variant_id);
      invariant(source&&String(source.external_product_id)===returned.external_product_id&&String(source.external_variant_id)===returned.external_variant_id&&source.product_handle===returned.product_handle&&(source.external_sku||null)===returned.external_sku&&money(source.price)===returned.price&&source.in_stock===returned.new_stock,"Fit House owner-approved returned source identity/state drift");
      continue;
    }
    invariant(!sourceByVariant.has(row.external_variant_id),"Fit House protected absent source identity returned; review required");
    if(approved&&record.offer.in_stock)newUnavailableCount++;
    const url=new URL(row.url),handle=url.pathname.split("/")[2];
    invariant(url.hostname==="fithouse.uk"&&handle,"Fit House protected-offer URL drift");
    synthetic.push({external_product_id:row.external_product_id,external_variant_id:row.external_variant_id,product_handle:handle,external_sku:null,price:row.old_price,shipping_cost:money(record.offer.shipping_cost),total_price:money(record.offer.total_price),in_stock:false,source_updated_at:null,owner_approved_source_absent:true});
  }
  const applied=reviewed.manifest.rows.filter(row=>reviewed.manifest.approved_offer_ids.includes(row.offer_id)&&!byOffer.get(row.offer_id).offer.in_stock).length;
  invariant(records.filter(record=>!record.offer.in_stock).length===104+applied+automationReviewStockDelta,"Fit House protected-offer stable OOS baseline drift");
  const authorizedChangeCount=byOffer.get(returned.offer_id).offer.in_stock===returned.old_stock?1:0;
  return{sourceVariants:[...sourceVariants,...synthetic],missingVariantIds:synthetic.map(row=>row.external_variant_id),newUnavailableCount,authorizedChangeCount,manifest_sha256:reviewed.sha256,returned_manifest_sha256:returnedReview.sha256,isolation_manifest_sha256:isolationReview.sha256,approved_rows:reviewed.manifest.rows.filter(row=>reviewed.manifest.approved_offer_ids.includes(row.offer_id)),returned,isolation,applied};
}

function reconcileAuditedMissingVariants(records,sourceVariants,audited=loadAuditedMissingVariantManifest(),historicalRecords=[],{isolateUnsafe=false,sourceComplete=false}={}){
  // Historical evidence retains every binding; only the activated active scope
  // may participate in source reconciliation or acquire synthetic OOS facts.
  const physicalRecords=[...records,...historicalRecords];
  const partition=reconcileApprovedCatalogueScope(loadApprovedManifest().manifest,physicalRecords);
  const historicalIds=new Set(partition.historical_records.map(record=>String(record.mapping.id)));
  invariant(historicalRecords.length===historicalIds.size&&historicalRecords.every(record=>historicalIds.has(String(record.mapping.id))),"Fit House audited missing variant lifecycle partition mismatch");
  const byMapping=new Map(physicalRecords.map(record=>[String(record.mapping.id),record])),activeIds=new Set(records.map(record=>String(record.mapping.id))),sourceIds=new Set(sourceVariants.map(row=>String(row.external_variant_id))),allowlisted=new Set(),synthetic=[],returnedLive=[];
  for(const row of audited.manifest.rows){const record=byMapping.get(row.mapping_id);invariant(record&&String(record.offer.id)===row.offer_id&&String(record.product.id)===row.canonical_product_id&&isApprovedCanonicalSuccessor(record,row)&&String(record.mapping.external_product_id)===row.external_product_id&&String(record.mapping.external_variant_id)===row.external_variant_id&&(record.mapping.external_sku||null)===(row.external_sku||null),"Fit House audited missing variant no longer matches its canonical mapping");if(activeIds.has(row.mapping_id)){allowlisted.add(row.external_variant_id);if(sourceIds.has(row.external_variant_id))returnedLive.push(row.external_variant_id)}}
  const unallowlisted=[];
  for(const record of records){const variantId=String(record.mapping.external_variant_id);if(sourceIds.has(variantId))continue;if(!allowlisted.has(variantId)){unallowlisted.push({mapping_id:String(record.mapping.id),offer_id:String(record.offer.id),external_product_id:String(record.mapping.external_product_id),external_variant_id:variantId});continue}const direct=new URL(record.mapping.external_url),expectedHost=new URL(config.store_url).hostname.toLowerCase().replace(/^www\./,""),parts=direct.pathname.split("/").filter(Boolean),productHandle=parts[0]==="products"?parts[1]:null;invariant(direct.hostname.toLowerCase().replace(/^www\./,"")===expectedHost&&productHandle,"Fit House audited missing variant URL is invalid");synthetic.push({external_product_id:String(record.mapping.external_product_id),external_variant_id:variantId,product_handle:productHandle,external_sku:record.mapping.external_sku||null,price:money(record.offer.price),shipping_cost:money(record.offer.shipping_cost),total_price:money(record.offer.total_price),in_stock:false,source_updated_at:null,audited_source_absent:true})}
  if(unallowlisted.length&&!(isolateUnsafe&&sourceComplete))throw new RefreshError("IDENTITY_DRIFT","an unallowlisted Fit House mapped variant is absent from source","CLASSIFIER",{unallowlisted_missing_variants:unallowlisted});
  // Leave unknown absences out of sourceVariants: the existing classifier emits
  // SOURCE_VARIANT_MISSING, never a synthetic OOS or executable confirmation.
  return{sourceVariants:[...sourceVariants,...synthetic],missingVariantIds:synthetic.map(row=>row.external_variant_id),reviewOnlyMissingVariantIds:unallowlisted.map(row=>row.external_variant_id),newUnavailableCount:synthetic.filter(row=>{const record=records.find(item=>String(item.mapping.external_variant_id)===row.external_variant_id);return Boolean(record.offer.in_stock)}).length,returnedLive,manifest_sha256:audited.sha256,review_status:audited.manifest.review_status};
}

function loadReviewedMassOosManifest(){
  const policy=config.discovery_policy,file=path.join(ROOT,policy.reviewed_mass_oos_manifest_path||""),bytes=fs.readFileSync(file),actual=crypto.createHash("sha256").update(bytes).digest("hex");
  invariant(actual===policy.reviewed_mass_oos_manifest_sha256,"reviewed mass OOS manifest SHA mismatch");
  const manifest=JSON.parse(bytes),topKeys=["schema_version","kind","retailer_id","retailer_slug","target_environment","authorized_by","authorized_at","source_snapshot_fingerprint","row_count","rows"].sort();
  invariant(JSON.stringify(Object.keys(manifest).sort())===JSON.stringify(topKeys)&&manifest.schema_version===1&&manifest.kind==="fit-house-reviewed-mass-oos-v1"&&manifest.retailer_id===9&&manifest.retailer_slug==="fit-house"&&manifest.target_environment==="PRODUCTION","reviewed mass OOS manifest contract mismatch");
  invariant(typeof manifest.authorized_by==="string"&&manifest.authorized_by.startsWith("owner-instruction-")&&Number.isFinite(Date.parse(manifest.authorized_at))&&/^[0-9a-f]{64}$/.test(manifest.source_snapshot_fingerprint),"reviewed mass OOS authority mismatch");
  invariant(Array.isArray(manifest.rows)&&manifest.row_count===manifest.rows.length&&manifest.row_count>0,"reviewed mass OOS row count mismatch");
  const rowKeys=["offer_id","mapping_id","external_product_id","external_variant_id","action","old_price","new_price","old_stock","new_stock"].sort();
  for(const row of manifest.rows)invariant(JSON.stringify(Object.keys(row).sort())===JSON.stringify(rowKeys)&&/^\d+$/.test(row.offer_id)&&/^\d+$/.test(row.mapping_id)&&/^\d+$/.test(row.external_product_id)&&/^\d+$/.test(row.external_variant_id)&&["UPDATE_STOCK","UPDATE_PRICE_AND_STOCK"].includes(row.action)&&row.old_stock===true&&row.new_stock===false,"reviewed mass OOS row contract mismatch");
  invariant(new Set(manifest.rows.map(row=>row.offer_id)).size===manifest.row_count&&manifest.rows.every((row,index)=>index===0||Number(manifest.rows[index-1].offer_id)<Number(row.offer_id)),"reviewed mass OOS identities must be unique and ascending");
  return{manifest,sha256:actual};
}

function authorizeReviewedMassOos(classification,sourceFingerprint,{isolateUnsafe=false}={}){
  if(classification.state!=="BLOCKED"||classification.reason!=="MASS_OOS")return{classification,review:null};
  if(config.reviewed_mass_oos_enabled===false)return{classification,review:null};
  const reviewed=loadReviewedMassOosManifest();
  if(isolateUnsafe&&sourceFingerprint!==reviewed.manifest.source_snapshot_fingerprint)return{classification,review:null};
  invariant(sourceFingerprint===reviewed.manifest.source_snapshot_fingerprint,"reviewed mass OOS source fingerprint drift");
  const rows=classification.rows.filter(row=>row.target.in_stock&&!row.source.in_stock).map(row=>({offer_id:String(row.offer_id),mapping_id:String(row.retailer_product_id),external_product_id:String(row.external_product_id),external_variant_id:String(row.external_variant_id),action:row.action,old_price:money(row.target.price),new_price:money(row.source.price),old_stock:true,new_stock:false}));
  if(isolateUnsafe&&canonicalHash(rows)!==canonicalHash(reviewed.manifest.rows))return{classification,review:null};
  invariant(canonicalHash(rows)===canonicalHash(reviewed.manifest.rows),"reviewed mass OOS scope drift");
  return{classification:{...classification,state:"DRY_RUN_READY",reason:null,action:"REVIEWED_MASS_OOS"},review:{manifest_sha256:reviewed.sha256,authorized_by:reviewed.manifest.authorized_by,authorized_at:reviewed.manifest.authorized_at,row_count:reviewed.manifest.row_count,source_snapshot_fingerprint:sourceFingerprint}};
}

function isExactOwnerBoundAuditedMissingReview(auditedMissing,reconciled,classification,reviewed){
  if(!reviewed||reviewed.manifest?.retailer_id!=="9"
    ||reviewed.manifest?.authority!=="owner-approved-chat-2026-08-10-all-three-fit-house-points-47-current-changes"
    ||reviewed.manifest?.audited_missing_manifest_sha256!==auditedMissing.sha256)return false;
  const auditedByVariant=new Map(auditedMissing.manifest.rows.map(row=>[row.external_variant_id,row]));
  const approvedRows=new Map(reviewed.manifest.rows.map(row=>[String(row.offer_id),row]));
  const newlyUnavailable=classification.rows.filter(row=>row.target.in_stock&&!row.source.in_stock);
  const reconciledMissing=new Set(reconciled.missingVariantIds.map(String));
  const syntheticNewlyUnavailable=newlyUnavailable.filter(row=>reconciledMissing.has(String(row.external_variant_id)));
  if(newlyUnavailable.length!==36||syntheticNewlyUnavailable.length!==Number(reconciled.newUnavailableCount))return false;
  return newlyUnavailable.every(row=>{
    const approved=approvedRows.get(String(row.offer_id)),audited=auditedByVariant.get(String(row.external_variant_id));
    const synthetic=reconciledMissing.has(String(row.external_variant_id));
    return approved
      &&String(approved.mapping_id)===String(row.retailer_product_id)
      &&String(approved.external_product_id)===String(row.external_product_id)
      &&String(approved.external_variant_id)===String(row.external_variant_id)
      &&approved.old_stock===true&&approved.new_stock===false
      &&Boolean(approved.evidence?.audited_source_absent)===synthetic
      &&(!synthetic||(audited
        &&String(audited.offer_id)===String(row.offer_id)
        &&String(audited.mapping_id)===String(row.retailer_product_id)
        &&String(audited.external_product_id)===String(row.external_product_id)
        &&String(audited.external_variant_id)===String(row.external_variant_id)));
  });
}
function requireAuditedMissingOwnerApproval(auditedMissing,reconciled,classification,reviewed,ownerApprovedMissing=null){
  if(!auditedMissing||Number(reconciled.newUnavailableCount)===0)return;
  const approvedOfferIds=new Set((ownerApprovedMissing?.approved_rows||[]).map(row=>String(row.offer_id)));
  const missingVariantIds=new Set(reconciled.missingVariantIds.map(String));
  const newlyUnavailable=(classification.rows||[]).filter(row=>row.target.in_stock&&!row.source.in_stock&&missingVariantIds.has(String(row.external_variant_id)));
  if(Number(ownerApprovedMissing?.newUnavailableCount||0)===Number(reconciled.newUnavailableCount)
    &&newlyUnavailable.length===Number(reconciled.newUnavailableCount)
    &&newlyUnavailable.every(row=>approvedOfferIds.has(String(row.offer_id))))return;
  if(isExactOwnerBoundAuditedMissingReview(auditedMissing,reconciled,classification,reviewed))return;
  throw new RefreshError("OWNER_OOS_APPROVAL_REQUIRED","new Fit House OOS transitions from audited missing-source evidence require an exact owner-bound reviewed contract","OWNER_APPROVAL",{audited_manifest_sha256:reconciled.manifest_sha256,review_status:reconciled.review_status,new_unavailable_count:Number(reconciled.newUnavailableCount),classifier_state:classification.state,classifier_reason:classification.reason||null,artifacts_created:0,registration_attempted:false});
}
function authorizeOwnerApprovedSixStockOnly(classification,ownerApprovedSix,{isolateUnsafe=false}={}){
  if(!ownerApprovedSix)return classification;
  const approved=new Set(ownerApprovedSix.approved_rows.map(row=>row.offer_id)),rows=classification.rows||[],deferredByOffer=new Map(ownerApprovedSix.isolation.deferred_rows.map(row=>[row.offer_id,row]));
  const selected=rows.filter(row=>approved.has(String(row.offer_id))),allChanged=rows.filter(row=>row.action!=="VERIFY_NO_CHANGE");
  const changed=selected.filter(row=>row.action!=="VERIFY_NO_CHANGE");
  const returnedOfferId=ownerApprovedSix.returned.offer_id;
  const deferredChanged=allChanged.filter(row=>deferredByOffer.has(String(row.offer_id)));
  const exactDeferred=deferredChanged.every(row=>{
    const expected=deferredByOffer.get(String(row.offer_id));
    return String(row.retailer_product_id)===expected.mapping_id&&String(row.external_product_id)===expected.external_product_id&&String(row.external_variant_id)===expected.external_variant_id
      &&row.action==="UPDATE_STOCK"&&money(row.target.price)===expected.price&&money(row.source.price)===expected.price
      &&row.target.in_stock===expected.old_stock&&row.source.in_stock===expected.new_stock
      &&row.changed_fields?.stock===true&&!row.changed_fields?.price&&!row.changed_fields?.url&&!row.changed_fields?.blocked;
  });
  const stableDeferred=rows.filter(row=>deferredByOffer.has(String(row.offer_id))&&!deferredChanged.includes(row));
  const exactStableDeferred=stableDeferred.length===deferredByOffer.size-deferredChanged.length&&stableDeferred.every(row=>{
    const expected=deferredByOffer.get(String(row.offer_id));
    return String(row.retailer_product_id)===expected.mapping_id&&String(row.external_product_id)===expected.external_product_id&&String(row.external_variant_id)===expected.external_variant_id
      &&row.action==="VERIFY_NO_CHANGE"&&money(row.target.price)===expected.price&&money(row.source.price)===expected.price
      &&row.target.in_stock===row.source.in_stock&&!row.changed_fields?.price&&!row.changed_fields?.stock&&!row.changed_fields?.url&&!row.changed_fields?.blocked;
  });
  const selectedScopeExact=selected.length===6&&changed.length===ownerApprovedSix.authorizedChangeCount
    &&exactDeferred&&exactStableDeferred
    &&selected.every(row=>String(row.offer_id)===returnedOfferId
      ? row.action==="VERIFY_NO_CHANGE"
        ? row.target.in_stock===true&&row.source.in_stock===true&&!row.changed_fields?.price&&!row.changed_fields?.stock&&!row.changed_fields?.url
        : row.action==="UPDATE_STOCK"&&row.target.in_stock===false&&row.source.in_stock===true&&row.changed_fields?.stock===true&&!row.changed_fields?.price&&!row.changed_fields?.url
      : row.action==="VERIFY_NO_CHANGE"&&row.target.in_stock===false&&row.source.in_stock===false&&!row.changed_fields?.price&&!row.changed_fields?.stock&&!row.changed_fields?.url);
  // A consumed one-time contract is not authority over later ordinary rows.
  // Retain every protected binding across the existing commercial/review partition.
  const partitionByOffer=new Map([...rows,...(classification.quarantined_rows||[])].map(row=>[String(row.offer_id),row]));
  const deferredBindingsExact=[...deferredByOffer.values()].every(expected=>{
    const row=partitionByOffer.get(expected.offer_id);
    return row&&String(row.retailer_product_id)===expected.mapping_id&&String(row.external_product_id)===expected.external_product_id&&String(row.external_variant_id)===expected.external_variant_id;
  });
  const selectedStable=selected.length===approved.size&&selected.every(row=>row.action==="VERIFY_NO_CHANGE"
    &&row.target.in_stock===(String(row.offer_id)===returnedOfferId)&&row.source.in_stock===row.target.in_stock
    &&!row.changed_fields?.price&&!row.changed_fields?.stock&&!row.changed_fields?.url);
  if(isolateUnsafe&&ownerApprovedSix.authorizedChangeCount===0&&selectedStable&&deferredBindingsExact){
    // During MASS_OOS, restocks are observations requiring review too. New OOS
    // transitions continue through the unchanged shared aggregate-risk partition.
    const held=[...deferredChanged,...allChanged.filter(row=>!deferredByOffer.has(String(row.offer_id))
      &&classification.reason==="MASS_OOS"&&row.changed_fields?.stock&&row.target.in_stock===false&&row.source.in_stock===true)];
    const deferredIds=new Set(held.map(row=>String(row.offer_id)));
    const remaining=rows.filter(row=>!deferredIds.has(String(row.offer_id)));
    const unrelatedChanged=remaining.filter(row=>row.action!=="VERIFY_NO_CHANGE");
    return{...classification,state:unrelatedChanged.length?classification.state:"DRY_RUN_READY_WITH_REVIEW",reason:unrelatedChanged.length?classification.reason:null,rows:remaining,quarantined_rows:[...(classification.quarantined_rows||[]),...held.map(row=>({...row,reason:"OWNER_DEFERRED_STOCK_REVIEW"}))],deferred_changed_offer_ids:[...deferredIds]};
  }
  const exact=rows.length===config.approved_mapping_count&&selected.length===6
    &&allChanged.length===ownerApprovedSix.authorizedChangeCount+deferredChanged.length
    &&changed.length===ownerApprovedSix.authorizedChangeCount
    &&exactDeferred&&exactStableDeferred
    &&allChanged.every(row=>String(row.offer_id)===returnedOfferId||deferredByOffer.has(String(row.offer_id)))
    &&selectedScopeExact;
  if(!(classification.reason==="MASS_OOS"&&exact))
    throw new RefreshError("FIT_HOUSE_ISOLATION_SCOPE_MISMATCH","Fit House returned-offer isolation scope mismatch","CLASSIFIER",{classifier:classificationDiagnostic(classification),approved_offer_ids:[...approved],authorized_return_offer_id:returnedOfferId,authorized_deferred_offer_ids:[...deferredByOffer.keys()],registration_attempted:false});
  const isolated=deferredChanged.map(row=>({...row,reason:"OWNER_DEFERRED_STOCK_REVIEW"}));
  return{...classification,state:"DRY_RUN_READY_WITH_REVIEW",reason:null,action:"OWNER_APPROVED_PROTECTED_STOCK_ONLY",quarantined_rows:[...(classification.quarantined_rows||[]),...isolated],deferred_changed_offer_ids:deferredChanged.map(row=>String(row.offer_id))};
}
function selectOwnerApprovedSixExecutionRows(classification,ownerApprovedSix){
  const approved=new Set(ownerApprovedSix.approved_rows.map(row=>row.offer_id)),deferred=new Set(ownerApprovedSix.isolation.deferred_rows.map(row=>row.offer_id)),returnedOfferId=ownerApprovedSix.returned.offer_id;
  const selected=classification.rows.filter(row=>String(row.offer_id)===returnedOfferId&&row.action==="UPDATE_STOCK");
  invariant(classification.action==="OWNER_APPROVED_PROTECTED_STOCK_ONLY"&&selected.length===ownerApprovedSix.authorizedChangeCount&&selected.every(row=>row.target.in_stock===false&&row.source.in_stock===true&&row.changed_fields.stock&&!row.changed_fields.price&&!row.changed_fields.url),"Fit House protected-offer execution scope mismatch");
  const batchCount=Math.ceil(selected.length),confirmationCount=ownerApprovedSix.isolation.freshness_confirmation_count*batchCount;
  const confirmations=classification.rows.filter(row=>!approved.has(String(row.offer_id))&&!deferred.has(String(row.offer_id))&&row.action==="VERIFY_NO_CHANGE"&&row.target.in_stock===true&&row.source.in_stock===true&&!row.changed_fields?.price&&!row.changed_fields?.stock&&!row.changed_fields?.url).sort((a,b)=>Number(a.offer_id)-Number(b.offer_id)).slice(0,confirmationCount);
  invariant(confirmations.length===confirmationCount&&new Set([...selected,...confirmations].map(row=>String(row.offer_id))).size===selected.length+confirmationCount&&[...selected,...confirmations].every(row=>!deferred.has(String(row.offer_id))),"Fit House returned-offer confirmation scope mismatch");
  return[...selected,...confirmations];
}
function selectOrdinaryExecutionRows(classification,ownerApprovedSix){
  if(ownerApprovedSix?.authorizedChangeCount)return selectOwnerApprovedSixExecutionRows(classification,ownerApprovedSix);
  return partitionExecutableRows(classification).executable_rows;
}
function authorizeOwnerApprovedMissingVariant(classification,ownerApprovedMissing){
  if(Number(ownerApprovedMissing?.newUnavailableCount||0)===0)return classification;
  const changed=(classification.rows||[]).filter(row=>row.action!=="VERIFY_NO_CHANGE");
  const baseline=approvedStableOosBaseline();
  invariant(classification.reason==="MASS_OOS"&&classification.rows.length===286
    &&changed.length===1&&changed[0].offer_id==="697"&&changed[0].retailer_product_id==="689"
    &&changed[0].external_product_id==="10028457820400"&&changed[0].external_variant_id==="49744956850416"
    &&changed[0].action==="UPDATE_STOCK"&&changed[0].target.in_stock===true&&changed[0].source.in_stock===false
    &&classification.guard_evidence.current_oos<=103
    &&classification.guard_evidence.new_oos<=baseline.maximum_new_oos_count,
  "Fit House owner-approved missing variant classifier scope mismatch");
  return{...classification,state:"DRY_RUN_READY",reason:null,action:"OWNER_APPROVED_EXACT_MISSING_VARIANT"};
}

function normalizeVerifiedAutomationReviewStockTransitionRows(rows){
  const automationReviews=[],automationReviewExecutions=[];
  for(const row of rows||[]){
    automationReviews.push({
      id:String(row.review_id),offer_id:String(row.offer_id),review_status:row.review_status,
      operation_type:row.review_operation_type,source_row_fingerprint:row.source_row_fingerprint,
      plan_fingerprint:row.review_plan_fingerprint,before_state:{in_stock:row.before_in_stock},
      proposed_state:{in_stock:row.proposed_in_stock},
    });
    automationReviewExecutions.push({
      id:String(row.execution_request_id),review_id:String(row.review_id),retailer_id:Number(row.retailer_id),
      operation_type:row.execution_operation_type,review_fingerprint:row.review_fingerprint,
      plan_fingerprint:row.execution_plan_fingerprint,status:row.execution_status,
      postflight_hash:row.postflight_hash,executed_offer_ids:row.executed_offer_ids,
      failed_offer_ids:row.failed_offer_ids,remaining_offer_ids:row.remaining_offer_ids,
      actual_deltas:row.actual_deltas,database_writes:row.database_writes,
      idempotency_result:row.idempotency_result,last_checkpoint:row.last_checkpoint,
      completed_at:row.completed_at instanceof Date?row.completed_at.toISOString():row.completed_at,
    });
  }
  return{automationReviews,automationReviewExecutions};
}

async function readVerifiedAutomationReviewStockTransitionEvidence(client,retailerId){
  const available=(await client.query(
    "select to_regprocedure('public.read_verified_automation_review_stock_transitions_v1(bigint)') is not null available",
  )).rows[0]?.available===true;
  if(!available)return{automationReviews:[],automationReviewExecutions:[],interfaceAvailable:false};
  const rows=(await client.query(
    "select * from public.read_verified_automation_review_stock_transitions_v1($1)",
    [retailerId],
  )).rows;
  return{...normalizeVerifiedAutomationReviewStockTransitionRows(rows),interfaceAvailable:true};
}

async function readState(target){
  const spec=TARGETS[target],url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY,approved=loadApprovedManifest(),exactRows=config.manifest_mode==="row_manifest"&&approved.manifest.rows.every(row=>row.mapping_id&&row.offer_id)?(approved.manifest.historical_withdrawn_rows?catalogueScopeBindings(approved.manifest):approved.manifest.rows):null;const productColumns="id,name,is_active,merged_into_product_id,product_format"+(approved.manifest.historical_withdrawn_rows?",owner_withdrawal_state,owner_withdrawal_reason,owner_withdrawn_at":"");let retailers,products,variants,mappings,offers,historyCount,authoritativeCounts=null,automationReviews=[],automationReviewExecutions=[];
  if(!config.scheduled_execution&&url&&key&&new URL(url).hostname.split(".")[0]===spec.ref){const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});[retailers,products,variants,mappings,offers,historyCount,automationReviews,automationReviewExecutions]=await Promise.all([
      all(client,"retailers","id,name,slug,website",q=>q.eq("id",config.retailer_id)),all(client,"products",productColumns),all(client,"product_variants","id,product_id,variant_key,display_name,flavour_code,flavour_label,size_value,size_unit,pack_count,product_format,is_active,is_default"),all(client,"retailer_products","id,retailer_id,product_id,product_variant_id,external_product_id,external_variant_id,external_sku,external_options,external_name,external_slug,external_gtin,external_url,match_method,match_confidence,updated_at",q=>q.eq("retailer_id",config.retailer_id)),all(client,"offers","id,product_id,retailer_id,product_variant_id,retailer_product_id,price,shipping_cost,total_price,in_stock,url,last_checked_at",q=>q.eq("retailer_id",config.retailer_id)),readPostgrestPriceHistoryCount(client),config.retailer_id===9?all(client,"product_match_review_queue","id,offer_id,review_status,operation_type,source_row_fingerprint,plan_fingerprint,before_state,proposed_state",q=>q.eq("retailer_id",config.retailer_id).eq("review_status","EXECUTED")):Promise.resolve([]),config.retailer_id===9?all(client,"automation_review_execution_requests","id,review_id,retailer_id,operation_type,review_fingerprint,plan_fingerprint,status,postflight_hash,executed_offer_ids,failed_offer_ids,remaining_offer_ids,actual_deltas,database_writes,idempotency_result,last_checkpoint,completed_at",q=>q.eq("retailer_id",config.retailer_id).eq("status","EXECUTED")):Promise.resolve([])]);
  }else{const connection=roleCredential(target,"validator");const client=new Client(postgresClientConfig({connectionString:connection,applicationName:`${config.retailer_slug}-offer-refresh-${target}-read`,connectionTimeoutMillis:DATABASE_CONNECTION_TIMEOUT_MS,queryTimeoutMs:DATABASE_QUERY_TIMEOUT_MS,statementTimeoutMs:DATABASE_QUERY_TIMEOUT_MS,keepAlive:true,defaultReadOnly:true}));await client.connect();try{await client.query("begin read only");await client.query(`select set_config('app.retailer_catalogue_${target}_marker','1',true),set_config('app.retailer_catalogue_allow','1',true)`);await client.query(`set role retailer_catalogue_${target}_validator`);invariant((await client.query("select current_user,current_setting('transaction_read_only') ro")).rows[0].current_user===`retailer_catalogue_${target}_validator`,"read role mismatch");if(exactRows&&(target==="staging"||config.scheduled_execution)){const state=await readRowManifestState(client,{targetEnvironment:spec.environment,targetProjectRef:spec.ref,retailer:{id:config.retailer_id,slug:config.retailer_slug},rows:exactRows});retailers=[state.retailer];products=state.products;variants=state.product_variants;mappings=state.retailer_products;offers=state.offers;historyCount=Number(state.counts.price_history);authoritativeCounts={products:Number(state.counts.products),variants:Number(state.counts.product_variants)}}else [retailers,products,variants,mappings,offers,historyCount]=await Promise.all([
        client.query("select id,name,slug,website from public.retailers where id=$1",[config.retailer_id]).then(r=>r.rows),client.query(`select ${productColumns} from public.products`).then(r=>r.rows),client.query("select id,product_id,variant_key,display_name,flavour_code,flavour_label,size_value,size_unit,pack_count,product_format,is_active,is_default from public.product_variants").then(r=>r.rows),client.query("select id,retailer_id,product_id,product_variant_id,external_product_id,external_variant_id,external_sku,external_options,external_name,external_slug,external_gtin,external_url,match_method,match_confidence,to_char(updated_at at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') updated_at from public.retailer_products where retailer_id=$1",[config.retailer_id]).then(r=>r.rows),client.query("select id,product_id,retailer_id,product_variant_id,retailer_product_id,price,shipping_cost,total_price,in_stock,url,to_char(last_checked_at at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') last_checked_at from public.offers where retailer_id=$1",[config.retailer_id]).then(r=>r.rows),readPostgresPriceHistoryCount(client)]);const evidence=await readVerifiedAutomationReviewStockTransitionEvidence(client,config.retailer_id);automationReviews=evidence.automationReviews;automationReviewExecutions=evidence.automationReviewExecutions;await client.query("rollback")}finally{await client.end()}}
  invariant(retailers.length===1&&retailers[0].slug===config.retailer_slug&&retailers[0].website===config.store_url,`${config.retailer_name} retailer mismatch`);
  if(exactRows){
    const mappingIds=new Set(exactRows.map(row=>String(row.mapping_id))),offerIds=new Set(exactRows.map(row=>String(row.offer_id)));
    mappings=mappings.filter(row=>mappingIds.has(String(row.id)));
    offers=offers.filter(row=>offerIds.has(String(row.id))&&mappingIds.has(String(row.retailer_product_id)));
  }
  invariant(mappings.length===(config.physical_mapping_count||config.approved_mapping_count)&&offers.length===(config.physical_mapping_count||config.approved_mapping_count),`${config.retailer_name} approved scope must be ${config.approved_mapping_count}/${config.approved_mapping_count}`);
  const productBy=new Map(products.map(row=>[String(row.id),row])),variantBy=new Map(variants.map(row=>[String(row.id),row])),offerByMapping=new Map(offers.map(row=>[String(row.retailer_product_id),row]));
  let records=mappings.map(mapping=>{const offer=offerByMapping.get(String(mapping.id)),product=productBy.get(String(mapping.product_id)),variant=variantBy.get(String(mapping.product_variant_id));invariant(offer&&product&&variant&&(approved.manifest.historical_withdrawn_rows||(product.is_active&&!product.merged_into_product_id&&variant.is_active)),"inactive or missing approved mapping state");return{product,variant,retailer:retailers[0],mapping,offer}}).sort((a,b)=>Number(a.offer.id)-Number(b.offer.id));
  for(const record of records){const conflict=canonicalIdentityConflict(record,variants);if(conflict)record.canonical_identity_conflict=conflict;}
  const partition=reconcileApprovedCatalogueScope(approved.manifest,records);records=partition.records;
  const activeMappings=records.map(r=>r.mapping);
  const scopeRows=[...records].sort((a,b)=>Number(a.mapping.id)-Number(b.mapping.id)).map(row=>({mapping_id:String(row.mapping.id),offer_id:String(row.offer.id),external_product_id:String(row.mapping.external_product_id),external_variant_id:String(row.mapping.external_variant_id),canonical_product_id:String(row.product.id),canonical_variant_id:String(row.variant.id)}));
  if(config.manifest_mode==="authority_fingerprint")invariant(canonicalHash(scopeRows)===config.approved_scope_fingerprint,`${config.retailer_name} approved scope fingerprint drift`);
  else{const expected=approved.manifest.rows.map(row=>`${row.external_product_id}:${row.external_variant_id}`).sort(),actual=activeMappings.map(row=>`${row.external_product_id}:${row.external_variant_id}`).sort();invariant(JSON.stringify(actual)===JSON.stringify(expected),`${config.retailer_name} approved stable source scope drift`);if(exactRows)invariant(canonicalHash(scopeRows)===canonicalHash(normalizeExactScopeRows(approved.manifest.rows)),`${config.retailer_name} exact mapping and offer scope drift`)}
  invariant(new Set(records.map(row=>String(row.mapping.external_variant_id))).size===config.approved_mapping_count,"duplicate approved external variant identity");
  // Bounded validator reads expose authoritative global product/variant counts and
  // retailer-scoped history counts; mappings/offers remain the exact approved scope.
  return{...partition,records,automationReviews,automationReviewExecutions,counts:{products:authoritativeCounts?.products??products.length,variants:authoritativeCounts?.variants??variants.length,mappings:mappings.length,offers:offers.length,history:historyCount}};
}

function sourceFor(record,sourceByVariant){const source=sourceByVariant.get(String(record.mapping.external_variant_id));invariant(source,"missing mapped source variant");invariant(String(source.external_product_id)===String(record.mapping.external_product_id),"source product relationship drift");const url=config.guardrails.preserve_existing_urls?new URL(record.offer.url):new URL(`/products/${source.product_handle}`,config.store_url);if(!config.guardrails.preserve_existing_urls)url.searchParams.set("variant",String(source.external_variant_id));const shipping=config.shipping_policy.mode==="preserve_existing_reviewed"?money(record.offer.shipping_cost):source.shipping_cost;return{...source,shipping_cost:shipping,url:url.href,external_url:config.guardrails.preserve_existing_urls?record.mapping.external_url:url.href,total_price:(Number(source.price)+Number(shipping||0)).toFixed(2)}}
function targetFor(record){return{...(record.canonical_identity_conflict?{canonical_identity_conflict:record.canonical_identity_conflict}:{}),offer_id:String(record.offer.id),retailer_product_id:String(record.mapping.id),external_product_id:String(record.mapping.external_product_id),external_variant_id:String(record.mapping.external_variant_id),external_sku:record.mapping.external_sku||null,price:money(record.offer.price),shipping_cost:money(record.offer.shipping_cost),total_price:money(record.offer.total_price),in_stock:Boolean(record.offer.in_stock),url:record.offer.url,external_url:record.mapping.external_url,last_checked_at:timestamp(record.offer.last_checked_at)}}
function confirmationStateFingerprint(records){return stateFingerprint(records.map(record=>({...targetFor(record),product_id:String(record.product.id),variant_id:String(record.variant.id),product_active:record.product.is_active,variant_active:record.variant.is_active})))}
function verificationRecord(record,source,snapshotFingerprint,capturedAt){const mapping={...record.mapping};delete mapping.updated_at;return{source_snapshot_sha256:snapshotFingerprint,source_captured_at:capturedAt,source:{external_product_id:String(source.external_product_id),external_variant_id:String(source.external_variant_id),price:money(source.price),in_stock:Boolean(source.in_stock),url:source.url,external_url:source.external_url||source.url},target:{product:{...record.product,id:String(record.product.id),merged_into_product_id:record.product.merged_into_product_id==null?null:String(record.product.merged_into_product_id)},retailer:{...record.retailer,id:String(record.retailer.id)},product_variant:{...record.variant,id:String(record.variant.id),product_id:String(record.variant.product_id),size_value:record.variant.size_value==null?null:String(record.variant.size_value),pack_count:record.variant.pack_count==null?null:String(record.variant.pack_count)},retailer_product:{...mapping,id:String(mapping.id),retailer_id:String(mapping.retailer_id),product_id:String(mapping.product_id),product_variant_id:String(mapping.product_variant_id),match_confidence:mapping.match_confidence==null?null:String(mapping.match_confidence)},offer:{...record.offer,id:String(record.offer.id),product_id:String(record.offer.product_id),retailer_id:String(record.offer.retailer_id),product_variant_id:String(record.offer.product_variant_id),retailer_product_id:String(record.offer.retailer_product_id),price:money(record.offer.price),shipping_cost:money(record.offer.shipping_cost),total_price:money(record.offer.total_price),last_checked_at:timestamp(record.offer.last_checked_at)}}}}
function classificationDiagnostic(classification){
  const rows=Array.isArray(classification.rows)?classification.rows:[];
  return{
    state:classification.state,
    reason:classification.reason||null,
    scope:classification.guard_evidence||null,
    availability_calibration:classification.availability_calibration||null,
    proportional_stock_offer_ids:classification.proportional_stock_offer_ids||[],
    action_counts:rows.reduce((counts,row)=>({...counts,[row.action]:(counts[row.action]||0)+1}),{}),
    changed_row_ids:rows.filter(row=>row.action!=="VERIFY_NO_CHANGE").map(row=>String(row.offer_id)),
    deferred_changed_offer_ids:classification.deferred_changed_offer_ids||[],
    changed_rows:rows.filter(row=>row.action!=="VERIFY_NO_CHANGE").map(row=>({offer_id:String(row.offer_id),retailer_product_id:String(row.retailer_product_id),external_product_id:String(row.external_product_id),external_variant_id:String(row.external_variant_id),action:row.action,changed_fields:row.changed_fields,old_price:row.target.price,new_price:row.source.price,old_stock:Boolean(row.target.in_stock),new_stock:Boolean(row.source.in_stock)})),
  };
}

function guardrailsFor(rows,sourceProducts,policyFingerprint=rows[0]?.policy_fingerprint,policy=config.guardrails){invariant(/^[0-9a-f]{64}$/.test(String(policyFingerprint||"")),"policy fingerprint is required");const changed=rows.filter(row=>row.action!=="VERIFY_NO_CHANGE"),newOos=rows.filter(row=>row.atomic_plan.expected_state.offer.in_stock&&!row.atomic_plan.offer.values.in_stock),currentOos=rows.filter(row=>!row.atomic_plan.offer.values.in_stock),previousOos=rows.filter(row=>!row.atomic_plan.expected_state.offer.in_stock),price=rows.filter(row=>row.changed_fields.price),priceAnomalies=price.filter(row=>{const oldPrice=Math.round(Number(row.atomic_plan.expected_state.offer.price)*100),newPrice=Math.round(Number(row.atomic_plan.offer.values.price)*100),absolute=Math.abs(newPrice-oldPrice)/100,ratio=Math.abs(newPrice-oldPrice)/Math.max(1,oldPrice);return absolute>=Number(policy.per_row_price_hard_block_absolute_gbp)||ratio>=Number(policy.per_row_price_hard_block_ratio)});return{schema_version:1,policy_fingerprint:policyFingerprint,source_product_count:sourceProducts,previous_source_product_count:config.source_baseline.product_count,required_source_rows:rows.length,matched_source_rows:rows.length,new_oos_count:newOos.length,total_oos_count:currentOos.length,previous_oos_count:previousOos.length,changed_row_count:changed.length,price_changed_row_count:price.length,price_anomaly_count:priceAnomalies.length,limits:{minimum_source_count_ratio:String(policy.full_snapshot_minimum_source_count_ratio),maximum_new_oos_count:String(policy.mass_oos_block_count-1),maximum_oos_increase_ratio:String(policy.maximum_oos_increase_percentage_points),maximum_total_oos_ratio:String(policy.maximum_total_oos_ratio),maximum_changed_record_ratio:String(policy.maximum_changed_record_ratio),mass_price_change_ratio:String(policy.mass_price_change_block_ratio),price_anomaly_ratio:String(policy.per_row_price_hard_block_ratio),price_anomaly_absolute_gbp:String(policy.per_row_price_hard_block_absolute_gbp)},result:"PASS"}}
function applyReviewedOffer697GuardProof(guard,reviewed){
  if(reviewed?.manifest?.authority!=="owner-approved-chat-2026-08-18-mutant-creakong-offer-697-oos")return guard;
  invariant(reviewed.manifest.row_count===1&&reviewed.manifest.immutable_scope_offer_ids[0]==="697"
    &&guard.required_source_rows===1&&guard.matched_source_rows===1&&guard.changed_row_count===1
    &&guard.new_oos_count===1,"Fit House reviewed offer 697 guard proof scope mismatch");
  guard.limits.maximum_new_oos_count="0";
  guard.result="BLOCK";
  return guard;
}
function applyOwnerApprovedMissingVariantGuardBaseline(guard,authorization){
  if(authorization?.offer_id!=="697")return guard;
  approvedStableOosBaseline();
  invariant(authorization.manifest_sha256==="613575ec4fc1dfb989c0113c67032d9f5ad30a24c68c23f87b6b04969a3b23a7"
    &&authorization.global_total_oos_count===103
    &&guard.new_oos_count===1&&guard.total_oos_count===guard.previous_oos_count+1,
  "Fit House owner-approved offer 697 baseline proof mismatch");
  guard.previous_oos_count=guard.total_oos_count;
  return guard;
}

async function buildRun(target,state,diagnostic=null,reviewed=null,isolateUnsafe=false,scopeSegment=null,reviewQueueSelection=null,idempotencyTransition=null){
  const approvedManifest = loadApprovedManifest().manifest;
  const reviewedFormulations = reviewedShopifyFormulationEvidence(approvedManifest, scopeSegment, state.records);
  assertCataloguePolicyAllowsRecords(state.records.filter(record => !reviewedFormulations.has(String(record.mapping.external_variant_id))));
  const spec=TARGETS[target];let capturedAt=freshCapturedAt();
  const stableOosGuard=applyApprovedStableOosBaselineGuard({...state,records:[...state.records,...(state.historical_records||[])]},diagnostic,idempotencyTransition);
  let snapshot;
  try{
    snapshot=await readSourceSnapshot(capturedAt); capturedAt=snapshot.captured_at;invariant(Number.isFinite(Date.parse(capturedAt)),"source capture timestamp is required");if(config.source_fetch.retain_snapshot)write(`${target}-source-snapshot.json`,snapshot);
  }catch(error){
    if(diagnostic&&error.diagnostic)Object.assign(diagnostic.source,{http_status:error.diagnostic.final_http_status,content_type:error.diagnostic.final_content_type,bytes_received:error.diagnostic.bytes_received||0,pages_fetched:error.diagnostic.pages_fetched||0,pagination_completed:Boolean(error.diagnostic.pagination_completed),request_headers:error.diagnostic.request_headers||null,redirect_policy:error.diagnostic.redirect_policy||null,retries:error.diagnostic.retry_count||0,pages:error.diagnostic.pages||[]});
    throw new RefreshError(error.code||"SOURCE_UNAVAILABLE",error.message,"SOURCE_FETCH",{source_diagnostic:error.diagnostic||null});
  }
  const sourceVariants=bindReviewedShopifyFormulation(snapshot,projectSourceVariants(snapshot),state.records,reviewedFormulations),health=sourceHealth(snapshot,sourceVariants);
  if(diagnostic)diagnostic.source.fingerprint=snapshot.semantic_source_fingerprint;
  if(diagnostic){applySourceDiagnostic(diagnostic,snapshot,sourceVariants,health);diagnostic.guard_results.push({guard:"SOURCE_HEALTH",result:health.result,code:health.code,product_ratio:health.product_ratio,variant_ratio:health.variant_ratio,threshold:health.minimum_ratio,genuine_collapse_threshold:health.genuine_collapse_ratio})}
  if(health.result!=="PASS")throw new RefreshError(health.code,`${config.retailer_name} source guard blocked: ${health.code}`,"SOURCE_GUARD",health);
  invariant(new Set(sourceVariants.map(row=>String(row.external_variant_id))).size===sourceVariants.length,"duplicate source identity");
  const duplicateSku=new Map();for(const row of sourceVariants)if(row.external_sku)duplicateSku.set(row.external_sku,(duplicateSku.get(row.external_sku)||0)+1);
  const targets=sourceIdentityTargets(state.records,approvedManifest),targetByVariant=new Map(targets.map(row=>[row.external_variant_id,row]));for(const row of sourceVariants){const targetRow=targetByVariant.get(String(row.external_variant_id));if(targetRow&&targetRow.external_sku===null&&row.external_sku&&duplicateSku.get(row.external_sku)>1)row.external_sku=null}
  let scopedSourceEvidence=null,mappedSourceEvidence=null;
  if(reviewed?.mapped){
    try{
      mappedSourceEvidence=buildMappedScopeEvidence({reviewed,snapshot,sourceVariants,records:state.records,storeUrl:config.store_url});
      if(diagnostic)diagnostic.mapped_source_evidence={full_source_fingerprint:mappedSourceEvidence.full_source_fingerprint,observed_product_count:mappedSourceEvidence.observed_product_count,observed_variant_count:mappedSourceEvidence.observed_variant_count,mapped_scope_fingerprint:mappedSourceEvidence.mapped_scope_fingerprint,mapped_scope_row_count:mappedSourceEvidence.mapped_scope_row_count,unmapped_identity_row_count:mappedSourceEvidence.unmapped_identity_row_count,unmapped_identity_rows_hash:mappedSourceEvidence.unmapped_identity_rows_hash,unmapped_collisions:mappedSourceEvidence.unmapped_collisions,unmapped_collisions_hash:mappedSourceEvidence.unmapped_collisions_hash,allowed_unmapped_collisions_hash:mappedSourceEvidence.allowed_unmapped_collisions_hash,unmapped_drift_policy:mappedSourceEvidence.unmapped_drift_policy,collision_checks:mappedSourceEvidence.collision_checks};
    }catch(error){
      throw new RefreshError("REVIEWED_MANIFEST_DRIFT",error.message,"REVIEWED_CONTRACT",{reviewed_manifest_sha256:reviewed.sha256,reviewed_mapped_scope_fingerprint:reviewed.manifest.mapped_source_contract.mapped_scope_fingerprint,live_source_fingerprint:snapshot.semantic_source_fingerprint});
    }
  }else if(reviewed?.scoped){
    try{
      scopedSourceEvidence=buildScopedSourceEvidence({reviewed,snapshot,sourceVariants,records:state.records,storeUrl:config.store_url});
      if(diagnostic)diagnostic.scoped_source_evidence={full_source_fingerprint:scopedSourceEvidence.full_source_fingerprint,reviewed_full_source_fingerprint:scopedSourceEvidence.reviewed_full_source_fingerprint,mapped_scope_fingerprint:scopedSourceEvidence.mapped_scope_fingerprint,mapped_scope_row_count:scopedSourceEvidence.mapped_scope_row_count,unmapped_source_delta_hash:scopedSourceEvidence.unmapped_source_delta_hash,unmapped_source_delta:scopedSourceEvidence.unmapped_source_delta,collision_checks:scopedSourceEvidence.collision_checks};
    }catch(error){
      throw new RefreshError("REVIEWED_MANIFEST_DRIFT",error.message,"REVIEWED_CONTRACT",{reviewed_manifest_sha256:reviewed.sha256,reviewed_source_fingerprint:reviewed.manifest.source_capture_sha256,live_source_fingerprint:snapshot.semantic_source_fingerprint});
    }
  }
  const auditedMissing=config.discovery_policy.audited_missing_variant_manifest_path?loadAuditedMissingVariantManifest():null;
  const ownerApprovedMissing=config.retailer_id===9
    ? reconcileOwnerApprovedMissingVariant(state.records,sourceVariants)
    : null;
  const reviewStockDelta=stableOosGuard
    ? stableOosGuard.durable_automation_review_stock_delta+stableOosGuard.applied_review_stock_delta
    : 0;
  const ownerApprovedSix=config.retailer_id===9?reconcileOwnerApprovedSixAbsent([...state.records,...(state.historical_records||[])],ownerApprovedMissing?.sourceVariants||sourceVariants,snapshot.semantic_source_fingerprint,undefined,undefined,undefined,reviewStockDelta):null;
  const ownerReconciledSourceVariants=selectOwnerReconciledSourceVariants(sourceVariants,ownerApprovedMissing,ownerApprovedSix);
  const reconciled=auditedMissing?reconcileAuditedMissingVariants(state.records,ownerReconciledSourceVariants,auditedMissing,state.historical_records||[],{isolateUnsafe:isolateUnsafe&&!reviewed,sourceComplete:health.result==="PASS"&&snapshot.source_diagnostic?.pagination_completed===true}):reconcileMissingMappedVariants(targets,ownerReconciledSourceVariants,config.discovery_policy,{isolateUnsafe});
  if(ownerApprovedMissing){
    reconciled.missingVariantIds=[...ownerApprovedMissing.missingVariantIds,...reconciled.missingVariantIds];
    reconciled.newUnavailableCount=Number(ownerApprovedMissing.newUnavailableCount)+Number(reconciled.newUnavailableCount);
    reconciled.owner_approved_manifest_sha256=ownerApprovedMissing.manifest_sha256;
  }
  const legacyApprovedNewUnavailableCount=ownerApprovedMissing?.newUnavailableCount||0;
  if(ownerApprovedSix){
    reconciled.missingVariantIds=[...ownerApprovedSix.missingVariantIds,...reconciled.missingVariantIds];
    reconciled.newUnavailableCount+=ownerApprovedSix.newUnavailableCount;
    ownerApprovedMissing.approved_rows=[...ownerApprovedMissing.approved_rows,...ownerApprovedSix.approved_rows];
    ownerApprovedMissing.newUnavailableCount+=ownerApprovedSix.newUnavailableCount;
  }
  const ordinaryPricePolicy=!reviewed&&!reviewQueueSelection&&isolateUnsafe?confirmedPricePolicyFor(config,target):null;
  if(diagnostic&&ordinaryPricePolicy)diagnostic.confirmed_price_policy=ordinaryPricePolicy;
  const policy=effectiveOfferPolicy(ordinaryPricePolicy);
  const enforceProportionalStock=!reviewed&&!reviewQueueSelection&&isolateUnsafe&&proportionalStockConfigured;
  const classifiedRaw=reviewed?.classify
    ? reviewed.classify({targets,sourceVariants:reconciled.sourceVariants,sourceCapturedAt:capturedAt,sourceFingerprint:snapshot.semantic_source_fingerprint})
    : classifyExistingOffers({targets,sourceVariants:reconciled.sourceVariants,policy,guardScope:{name:config.guard_scope_name,retailer:config.retailer_name},sourceCapturedAt:capturedAt,now:new Date(capturedAt),sourceProductCount:snapshot.products.length,previousSourceProductCount:config.source_baseline.product_count,quarantineUnsafeRows:isolateUnsafe,enforceProportionalStock});
  const classified=reviewed?classifiedRaw:authorizeOwnerApprovedSixStockOnly(authorizeOwnerApprovedMissingVariant(classifiedRaw,ownerApprovedMissing?{...ownerApprovedMissing,newUnavailableCount:legacyApprovedNewUnavailableCount}:null),ownerApprovedSix,{isolateUnsafe});
  let massOosAuthorization;
  if(auditedMissing){
    requireAuditedMissingOwnerApproval(auditedMissing,reconciled,classified,reviewed,ownerApprovedMissing);
    massOosAuthorization={classification:classified,review:null};
  }else massOosAuthorization=authorizeReviewedMassOos(classified,snapshot.semantic_source_fingerprint,{isolateUnsafe});
  let classification=massOosAuthorization.classification;
  let automaticPriceConfirmation=null,confirmedPriceObservations=[];
  if(!reviewed&&isolateUnsafe){
    if(ordinaryPricePolicy)classification=stockIdentity.guardClassification(classification,{config,records:state.records,snapshot,sourceVariants:reconciled.sourceVariants});
    const aggregateReasons=new Set(["MASS_OOS","MASS_CHANGE","MASS_PRICE"]);
    const accepted=classification.state==="DRY_RUN_READY"||classification.state==="DRY_RUN_READY_WITH_REVIEW"||aggregateReasons.has(classification.reason);
    if(!accepted||!Array.isArray(classification.rows))throw new RefreshError(classification.reason||"CLASSIFIER_BLOCKED",`isolated ${config.retailer_name} classifier blocked`,"CLASSIFIER",{...(classification.detail||{}),guard_evidence:classification.guard_evidence||null});
    const hardPriceOfferIds=(classification.quarantined_rows||[]).filter(row=>row.reason==="HARD_PRICE_ANOMALY").map(row=>String(row.offer_id)).sort((a,b)=>Number(a)-Number(b));
    const ordinaryPriceOfferIds=ordinaryPricePolicy?ordinaryPriceOnlyOfferIds(classification,ordinaryPricePolicy,state.records):[];
    const confirmPriceAnomalies=!ordinaryPricePolicy&&config.guardrails.allow_two_capture_price_confirmation!==false;
    const needsConfirmation = aggregateReasons.has(classification.reason)
      || Boolean((confirmPriceAnomalies && hardPriceOfferIds.length) || ordinaryPriceOfferIds.length);
    const seasonalAuthority = ordinaryPricePolicy && confirmedSeasonalPricesAllowed(config, target);
    const nativeSeasonal = seasonalAuthority && config.source_platform === "SHOPIFY";
    const canCheckSeasonal = (seasonalAuthority || diagnostic) && ordinaryPricePolicy && target === "production"
      && process.env.RETAILER_REFRESH_PHASE !== "idempotency";
    const seasonalRows = canCheckSeasonal
      ? [...(classification.quarantined_rows || []), ...(nativeSeasonal && aggregateReasons.has(classification.reason) ? classification.rows : [])]
        .filter(row => (row.reason === "HARD_PRICE_ANOMALY" || row.action === "UPDATE_PRICE")
          && !ordinaryPriceOfferIds.includes(String(row.offer_id)) && row.target && row.source?.in_stock === true
          && (!nativeSeasonal || Math.abs(Number(row.source.price) - Number(row.target.price)) * 100 < ordinaryPricePolicy.maximum_absolute_change_pence))
      : [];
    let seasonal;
    try {
      seasonal = await prepareSeasonalPriceConfirmation({ snapshot,rows:seasonalRows,needsConfirmation,
        retailerId:config.retailer_id,nativeIdentity:nativeSeasonal,
        readQuotes:(capture,rows)=>nativeSeasonal ? readShopifySeasonalQuotes(capture,rows,{userAgent:config.source_fetch.user_agent}) : capture.seasonal_price_quotes || [],
        readHistory:callback=>roleCall(target,"validator",true,callback).then(({result})=>result),
      });
      if (diagnostic && seasonal?.anchors?.length===0) diagnostic.seasonal_price_history={result:"PASS",qualified:[]};
    } catch (error) {
      if (diagnostic) diagnostic.seasonal_price_history={result:"FAIL",...safeRetailerCatalogueError(error)};
    }
    if (needsConfirmation || seasonal?.anchors?.length) {
      const beforeSeasonal = classification;
      try {
        const firstMappedFingerprint=mappedOfferSourceFingerprint(state.records,reconciled.sourceVariants),secondCapturedAt=freshCapturedAt();
        const secondSnapshot=await readSourceSnapshot(secondCapturedAt),secondRaw=bindReviewedShopifyFormulation(secondSnapshot,projectSourceVariants(secondSnapshot),state.records,reviewedFormulations),secondHealth=sourceHealth(secondSnapshot,secondRaw);
        invariant(secondHealth.result==="PASS",`second ${config.retailer_name} source capture failed health checks`);
        const secondOwner=config.retailer_id===9?reconcileOwnerApprovedMissingVariant(state.records,secondRaw):null;
        const secondOwnerSix=config.retailer_id===9?reconcileOwnerApprovedSixAbsent([...state.records,...(state.historical_records||[])],secondOwner?.sourceVariants||secondRaw,secondSnapshot.semantic_source_fingerprint,undefined,undefined,undefined,reviewStockDelta):null;
        const secondOwnerReconciledSourceVariants=selectOwnerReconciledSourceVariants(secondRaw,secondOwner,secondOwnerSix);
        const secondReconciled=auditedMissing?reconcileAuditedMissingVariants(state.records,secondOwnerReconciledSourceVariants,auditedMissing,state.historical_records||[],{isolateUnsafe:isolateUnsafe&&!reviewed,sourceComplete:secondHealth.result==="PASS"&&secondSnapshot.source_diagnostic?.pagination_completed===true}):reconcileMissingMappedVariants(targets,secondOwnerReconciledSourceVariants,config.discovery_policy,{isolateUnsafe});
        const secondMappedFingerprint=mappedOfferSourceFingerprint(state.records,secondReconciled.sourceVariants);
        invariant(secondMappedFingerprint===firstMappedFingerprint,`${config.retailer_name} mapped offers changed between confirmation captures`);
        if(diagnostic && needsConfirmation)diagnostic.aggregate_confirmation={result:"PASS",first_mapped_fingerprint:firstMappedFingerprint,second_mapped_fingerprint:secondMappedFingerprint,second_source_fingerprint:secondSnapshot.semantic_source_fingerprint,second_captured_at:secondCapturedAt};
        let seasonalEvidence = [];
        if (seasonal) {
          try {
            const { witnesses,evidence } = await confirmSeasonalPrices(seasonal,secondSnapshot,secondReconciled.sourceVariants);
            seasonalEvidence=evidence;
            if (diagnostic) {
              diagnostic.seasonal_price_witnesses=witnesses;
              diagnostic.seasonal_price_history={result:"PASS",qualified:evidence};
            }
          } catch(error) {
            if (diagnostic) diagnostic.seasonal_price_history={result:"FAIL",...safeRetailerCatalogueError(error)};
          }
        }
        if (!seasonalAuthority) seasonalEvidence = [];
        const priceIds = seasonalEvidence.length ? confirmedPriceOnlyOfferIds(classification,ordinaryPricePolicy,state.records,seasonalEvidence) : ordinaryPriceOfferIds;
        const reviewedHardPriceIds=ordinaryPricePolicy?hardPriceOfferIds.filter(id=>priceIds.includes(id)):confirmPriceAnomalies?hardPriceOfferIds:[];
        if(reviewedHardPriceIds.length){
          classification=classifyExistingOffers({targets,sourceVariants:secondReconciled.sourceVariants,policy,guardScope:{name:config.guard_scope_name,retailer:config.retailer_name},sourceCapturedAt:capturedAt,now:new Date(capturedAt),sourceProductCount:secondSnapshot.products.length,previousSourceProductCount:config.source_baseline.product_count,reviewedPriceAnomalyOfferIds:reviewedHardPriceIds,quarantineUnsafeRows:true,enforceProportionalStock});
          const confirmedObserved=new Set((classification.rows||[]).filter(row=>row.changed_fields.price&&reviewedHardPriceIds.includes(String(row.offer_id))).map(row=>String(row.offer_id)));
          invariant(confirmedObserved.size===reviewedHardPriceIds.length,`confirmed ${config.retailer_name} price scope changed during reclassification`);
        }
        if(ordinaryPricePolicy){
          const confirmed=confirmedPriceOnlyOfferIds(classification,ordinaryPricePolicy,state.records,seasonalEvidence);
          invariant(JSON.stringify(confirmed)===JSON.stringify(priceIds),"price confirmation eligibility drift");
        }
        const confirmedPriceOfferIds=(ordinaryPricePolicy?priceIds:config.retailer_id===7?(classification.rows||[]).filter(row=>Boolean(row.changed_fields?.price)).map(row=>String(row.offer_id)):confirmPriceAnomalies?hardPriceOfferIds:[]).sort((a,b)=>Number(a)-Number(b));
        if(confirmedPriceOfferIds.length)automaticPriceConfirmation={kind:ordinaryPricePolicy?"retailer-two-capture-price-confirmation-v3":config.retailer_id===7?"retailer-two-capture-price-confirmation-v2":"retailer-two-capture-price-confirmation-v1",retailer_id:String(config.retailer_id),retailer_slug:config.retailer_slug,first_source_fingerprint:snapshot.semantic_source_fingerprint,second_source_fingerprint:secondSnapshot.semantic_source_fingerprint,first_mapped_fingerprint:firstMappedFingerprint,second_mapped_fingerprint:secondMappedFingerprint,second_captured_at:secondCapturedAt,confirmed_offer_ids:confirmedPriceOfferIds,...(ordinaryPricePolicy?{policy_fingerprint:ordinaryPricePolicy.policy_fingerprint}:{})};
        const confirmedPriceIds=new Set(confirmedPriceOfferIds);
        const confirmedSeasonal = seasonalEvidence.filter(row=>confirmedPriceIds.has(row.offer_id));
        if (confirmedSeasonal.length) automaticPriceConfirmation.seasonal_price_evidence=confirmedSeasonal;
        confirmedPriceObservations=(classification.rows||[]).filter(row=>confirmedPriceIds.has(String(row.offer_id)))
          .map(row=>({offer_id:String(row.offer_id),fingerprint:priceObservationFingerprint(row)}));
        if(aggregateReasons.has(classification.reason))classification=isolateAggregateRiskRows(classification,{
          confirmedPriceOfferIds:ordinaryPricePolicy?confirmedPriceOfferIds:[],
          confirmedPricePolicy:ordinaryPricePolicy,
          confirmedProportionalStock:enforceProportionalStock,
          seasonalPriceEvidence:seasonalEvidence,
        });
      } catch (error) {
        if (needsConfirmation) throw error;
        classification=beforeSeasonal;
        automaticPriceConfirmation=null;
        confirmedPriceObservations=[];
        if (diagnostic) diagnostic.seasonal_price_history = { result: "FAIL", ...safeRetailerCatalogueError(error) };
      }
    }
  }
  classification=stockIdentity.guardClassification(classification,{config,records:state.records,snapshot,sourceVariants:reconciled.sourceVariants});
  if(diagnostic){
    if(auditedMissing)diagnostic.guard_results.push({guard:"AUDITED_MISSING_VARIANTS",result:"EVIDENCE_ONLY",manifest_sha256:reconciled.manifest_sha256,review_status:reconciled.review_status,source_absent:reconciled.missingVariantIds.length,returned_live:reconciled.returnedLive});
    if(ownerApprovedMissing)diagnostic.guard_results.push({guard:"OWNER_APPROVED_MISSING_VARIANT",result:"PASS",manifest_sha256:ownerApprovedMissing.manifest_sha256,source_absent:ownerApprovedMissing.missingVariantIds.length,new_unavailable_count:ownerApprovedMissing.newUnavailableCount,offer_ids:ownerApprovedMissing.approved_rows.map(row=>row.offer_id)});
    if(ownerApprovedSix)diagnostic.guard_results.push({guard:"OWNER_APPROVED_PROTECTED_STOCK",result:"PASS",absent_manifest_sha256:ownerApprovedSix.manifest_sha256,returned_manifest_sha256:ownerApprovedSix.returned_manifest_sha256,isolation_manifest_sha256:ownerApprovedSix.isolation_manifest_sha256,returned_offer_id:ownerApprovedSix.returned.offer_id,authorized_change_count:ownerApprovedSix.authorizedChangeCount,deferred_offer_ids:ownerApprovedSix.isolation.deferred_rows.map(row=>row.offer_id),freshness_confirmation_count:ownerApprovedSix.isolation.freshness_confirmation_count,required_other_protected_oos:ownerApprovedSix.returned.required_other_protected_offer_ids_oos});
    diagnostic.classifier_summary=classificationDiagnostic(classification);
    diagnostic.mappings_matched=Array.isArray(classification.rows)?classification.rows.length:0;
    diagnostic.mappings_missing=Math.max(0,targets.length-diagnostic.mappings_matched);
    if(classification.guard_evidence)for(const guard of classification.guard_evidence.guards)diagnostic.guard_results.push({...guard,scope_name:classification.guard_evidence.scope_name,retailer:classification.guard_evidence.retailer,scope_row_ids:classification.guard_evidence.scope_row_ids});
    if(massOosAuthorization.review)diagnostic.guard_results.push({guard:"REVIEWED_MASS_OOS",result:"PASS",...massOosAuthorization.review});
  }
  if(reviewed){
    const changed=classification.rows.filter(row=>row.action!=="VERIFY_NO_CHANGE");
    const stable=changed.map(row=>`${row.external_product_id}:${row.external_variant_id}:${row.action}`).sort();
    const expected=reviewed.reviewed_rows.map(row=>`${row.external_product_id}:${row.external_variant_id}:${row.action}`).sort();
    if((reviewed.approved_baseline?classification.state!=="DRY_RUN_READY":classification.reason!=="MASS_OOS")
       || classification.rows.length!==(reviewed.approved_baseline?reviewed.manifest.row_count:config.approved_mapping_count)
       || (!reviewed.scoped&&!reviewed.mapped&&snapshot.semantic_source_fingerprint!==reviewed.manifest.source_capture_sha256)
       || JSON.stringify(stable)!==JSON.stringify(expected)){
      throw new RefreshError("REVIEWED_MANIFEST_DRIFT",`live ${config.retailer_name} source/state differs from reviewed mixed-change manifest`,"REVIEWED_CONTRACT",{classifier_reason:classification.reason||null,reviewed_manifest_sha256:reviewed.sha256,reviewed_source_fingerprint:reviewed.manifest.source_capture_sha256,live_source_fingerprint:snapshot.semantic_source_fingerprint,reviewed_scope:expected,live_scope:stable});
    }
  }else if(!isolateUnsafe&&(classification.state!=="DRY_RUN_READY"||classification.rows.length!==config.approved_mapping_count))throw new RefreshError(classification.reason||"CLASSIFIER_BLOCKED",`full ${config.retailer_name} classifier blocked`,"CLASSIFIER",{...(classification.detail||{}),guard_evidence:classification.guard_evidence||null});
  const sourceByVariant=new Map(reconciled.sourceVariants.map(row=>[String(row.external_variant_id),row])),recordByOffer=new Map(state.records.map(row=>[String(row.offer.id),row])),binding=migrationBinding(spec.environment),head=process.env.GITHUB_SHA||git("rev-parse","HEAD"),policyFingerprint=runtimePolicyFingerprint(),readerFile=config.source_platform==="PRODUCT_PAGE"?"dolphin-vegan-protein-feed.js":config.source_platform==="WOOCOMMERCE_PRODUCT_PAGES"?path.join("lib","woocommerce-mapped-snapshot-reader.js"):config.source_platform==="CSV_PRODUCT_FEED"?path.join("lib","csv-product-feed-reader.js"):config.source_platform==="PARTNERIZE_PRODUCT_FEED"?path.join("lib","partnerize-product-feed-reader.js"):path.join("lib","shopify-snapshot-reader.js"),adapterFingerprint=refreshAdapterFingerprint(readerFile),expectedStateFingerprint=canonicalHash(state.records.map(row=>({product:row.product,variant:row.variant,mapping:row.mapping,offer:row.offer}))),rows=[];
  partitionExecutableRows(classification,{approvedOfferIds:state.records.map(record=>String(record.offer.id))});
  const plannedRows=reviewQueueSelection?selectReviewQueueExecutionRows(classification,reviewQueueSelection):reviewed?classification.rows.filter(row=>row.action!=="VERIFY_NO_CHANGE"):selectOrdinaryExecutionRows(classification,ownerApprovedSix);
  for(const classified of plannedRows){const record=recordByOffer.get(String(classified.offer_id)),source=sourceFor(record,sourceByVariant);let plan;if(classified.action==="VERIFY_NO_CHANGE")plan=buildVerifiedNoChangePlan(verificationRecord(record,source,snapshot.semantic_source_fingerprint,capturedAt),{targetEnvironment:spec.environment,targetProjectRef:spec.ref,sourceSnapshotSha256s:new Set([snapshot.semantic_source_fingerprint]),now:new Date(capturedAt)}).plan;else{const built=buildExistingOfferUpdatePlan({product:record.product,variant:record.variant,retailer:record.retailer,mapping:record.mapping,offer:record.offer,source:{...source,url:source.url,shipping_cost:source.shipping_cost,total_price:source.total_price},sourceCapturedAt:capturedAt,sourceSnapshotFingerprint:snapshot.semantic_source_fingerprint});plan=built.plan;invariant(built.changed.price===classified.changed_fields.price&&built.changed.stock===classified.changed_fields.stock&&built.changed.url===classified.changed_fields.url,"classifier/plan changed-field mismatch")}
    rows.push({...classified,atomic_plan:plan,policy_fingerprint:policyFingerprint});
  }
  const executionRows=selectApprovedScopeSegment(rows,classification,approvedManifest,scopeSegment,Boolean(reviewed));
  const confirmedExecutionPriceIds=confirmedPriceExecutionScope(automaticPriceConfirmation,confirmedPriceObservations,classification,executionRows,snapshot.semantic_source_fingerprint,diagnostic);
  const scheduledGroups=config.scheduled_execution&&!scopeSegment&&!reviewed
    ?scheduledRowGroups(config.scheduled_execution.segments,approvedManifest,executionRows):null;
  const artifactGroups=(scheduledGroups||[{segment:scopeSegment,rows:executionRows}]).map(({segment,rows})=>{
    const batchRows=scheduledGroups?confirmedExecutionPriceIds.filter(id=>rows.some(row=>String(row.offer_id)===id)):confirmedExecutionPriceIds;
    const executionBatches=reviewed?[rows]:automaticPriceConfirmation?.kind==="retailer-two-capture-price-confirmation-v3"
      ?confirmedPriceExecutionBatches(rows,batchRows,other=>balancedExecutionBatches(other))
      :balancedExecutionBatches(rows,MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD,3,batchRows);
    invariant(executionBatches.length<=MAXIMUM_SEQUENTIAL_CHILDREN,"execution exceeds shared sequential child capacity");
    return {segment,artifacts:executionBatches.map(batch=>buildRefreshArtifact({spec,binding,head,snapshot,adapterFingerprint,
      policyFingerprint,expectedStateFingerprint,rows:batch.map(executionRow)}))};
  });
  const artifacts=artifactGroups.flatMap(group=>group.artifacts);
  const manifest=[...state.records].sort((a,b)=>Number(a.mapping.id)-Number(b.mapping.id)).map(row=>({mapping_id:String(row.mapping.id),offer_id:String(row.offer.id),external_product_id:String(row.mapping.external_product_id),external_variant_id:String(row.mapping.external_variant_id),canonical_product_id:String(row.product.id),canonical_variant_id:String(row.variant.id)}));
  const sourceIds=new Set(sourceVariants.map(row=>String(row.external_variant_id))),mappedIds=new Set(manifest.map(row=>row.external_variant_id));
  const discovery={new_variants:[...sourceIds].filter(id=>!mappedIds.has(id)),missing_variants:[...mappedIds].filter(id=>!sourceIds.has(id))};
  if(diagnostic){const reviewMissing=reconciled.reviewOnlyMissingVariantIds?.length??(reconciled.reviewOnly?discovery.missing_variants.length:0);diagnostic.mappings_matched=manifest.length-discovery.missing_variants.length;diagnostic.mappings_missing=discovery.missing_variants.length;diagnostic.guard_results.push({guard:"APPROVED_MAPPING_COVERAGE",result:reviewMissing?"REVIEW_ISOLATED":"PASS",expected:manifest.length,matched:manifest.length-discovery.missing_variants.length,source_absent_review_rows:reviewMissing,source_absent_marked_unavailable:discovery.missing_variants.length-reviewMissing,maximum_source_absent:config.discovery_policy.maximum_missing_mapped_variants})}
  const reviewedExpiresAt=reviewed?new Date(Date.now()+14*60000).toISOString():null;
  const reviewedContract=reviewed?(reviewed.buildContract
    ?reviewed.buildContract({artifact:artifacts[0],targetEnvironment:spec.environment,expiresAt:reviewedExpiresAt})
    :buildReviewedMixedChangeContract({reviewed,artifact:artifacts[0],targetEnvironment:spec.environment,expiresAt:reviewedExpiresAt,scopedSourceEvidence,mappedSourceEvidence})):null;
  const ownerApprovedMissingAuthorization=ownerApprovedMissing?.newUnavailableCount===1?{offer_id:"697",manifest_sha256:ownerApprovedMissing.manifest_sha256,global_total_oos_count:classification.guard_evidence.current_oos}:null;
  return{target,spec,capturedAt,snapshot,sourceVariants,classification,artifacts,scheduledArtifactGroups:scheduledGroups?artifactGroups:null,manifest,exactConfirmationState:config.exact_confirmation_scope?{active:confirmationStateFingerprint(state.records),historical:confirmationStateFingerprint(state.historical_records||[]),mapped_source:mappedOfferSourceFingerprint(state.records,reconciled.sourceVariants)}:null,manifestFingerprint:canonicalHash({approved_manifest_sha256:config.manifest_sha256.toUpperCase(),environment:spec.environment,rows:manifest}),binding,head,discovery,effectiveGuardrails:policy,massOosAuthorization:massOosAuthorization.review,ownerApprovedMissingAuthorization,reviewed,reviewedExpiresAt,reviewedContract,scopedSourceEvidence,mappedSourceEvidence,isolateUnsafe,automaticPriceConfirmation,scopeSegment,reviewQueueSelection,protectedStockExecutionActive:Number(ownerApprovedSix?.authorizedChangeCount||0)>0};
}
function buildReviewQueueRun(target,state,selection){return buildRun(target,state,null,null,true,null,selection)}
function buildIdempotencyRun(target,state,idempotencyTransition=null){return buildRun(target,state,null,null,true,null,null,idempotencyTransition)}

async function roleCall(target,kind,readOnly,body,run=null){if(!readOnly){if(config.preparation_only===true){invariant(run?.target===target&&(validatedManualRuns.has(run)||validatedScheduledRuns.has(run)),"REFRESH_PROFILE_NOT_ACTIVATED");if(run.manualConfirmation)invariant(Date.now()<run.manualConfirmation.expires,"EXACT_MANUAL_CONFIRMATION_SOURCE_EXPIRED");}if(config.guardrails.require_source_identity){const authority=loadApprovedManifest().manifest.authorization;invariant(authority?.status==="OWNER_APPROVED"&&authority.production_apply===true,"REFRESH_SOURCE_SCOPE_NOT_AUTHORIZED")}}const spec=TARGETS[target],client=new Client(postgresClientConfig({connectionString:roleCredential(target,kind),applicationName:`${config.retailer_slug}-offer-refresh-${kind}`,connectionTimeoutMillis:DATABASE_CONNECTION_TIMEOUT_MS,queryTimeoutMs:DATABASE_QUERY_TIMEOUT_MS,statementTimeoutMs:DATABASE_QUERY_TIMEOUT_MS,keepAlive:true}));await client.connect();try{invariant(safeUpdateDisabled((await client.query("select current_setting('app.safe_update',true) value")).rows[0].value),"SAFE_UPDATE must remain disabled");await client.query(readOnly?"begin read only":kind==="executor"?"begin isolation level repeatable read":"begin");await client.query(`select set_config('app.retailer_catalogue_${target}_marker','1',true),set_config('app.retailer_catalogue_allow','1',true)`);await client.query(`set role retailer_catalogue_${target}_${kind}`);const who=(await client.query("select current_user,session_user,current_setting('transaction_read_only') ro,current_setting('app.safe_update',true) safe_update")).rows[0];invariant(who.current_user===`retailer_catalogue_${target}_${kind}`,`${kind} role mismatch`);invariant(safeUpdateDisabled(who.safe_update),"SAFE_UPDATE became enabled");if(readOnly)invariant(who.ro==="on",`${kind} transaction is not read-only`);const result=await body(client,spec);await client.query(readOnly?"rollback":"commit");return{result,identity:who}}catch(error){try{await client.query("rollback")}catch{}throw error}finally{await client.end()}}
function validationRequest(run,artifact){const expires=run.reviewedExpiresAt||new Date(Date.now()+14*60000).toISOString(),guard=applyOwnerApprovedMissingVariantGuardBaseline(applyReviewedOffer697GuardProof(guardrailsFor(artifact.rows,run.snapshot.products.length,artifact.policy_fingerprint,run.effectiveGuardrails),run.reviewed),run.ownerApprovedMissingAuthorization);if(run.reviewed)guard.result="BLOCK";const request={schema_version:1,kind:"retailer-existing-offer-mixed-batch-read-only-validation",artifact,validation_expires_at:expires,[`${run.target}_project_ref`]:run.spec.ref,[`${run.target}_database_identity`]:run.spec.identity,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",code_commit:run.head,source_snapshot_fingerprint:artifact.source_snapshot_fingerprint,policy_fingerprint:artifact.policy_fingerprint,action_manifest_fingerprint:artifact.action_manifest_fingerprint,artifact_fingerprint:artifact.artifact_fingerprint,guardrails:guard,batch_fingerprint:canonicalHash({artifact_fingerprint:artifact.artifact_fingerprint,action_manifest_fingerprint:artifact.action_manifest_fingerprint,policy_fingerprint:artifact.policy_fingerprint,source_snapshot_fingerprint:artifact.source_snapshot_fingerprint,row_count:artifact.rows.length,rows:artifact.rows}),package_fingerprint:null};if(run.reviewed)return bindReviewedMixedChangeContract(request,run.reviewedContract);if(run.automationReviewDecision)return bindAutomationReviewDecision(request,run.automationReviewDecision);const proof=priceConfirmationForChild(run.automaticPriceConfirmation,artifact,canonicalHash);if(proof)request.retailer_price_confirmation=proof;request.package_fingerprint=canonicalHash(request);return request}
function validationGuardSummary(request,batchIndex){const guard=request.guardrails;return{batch_index:batchIndex,batch_size:request.artifact.rows.length,new_oos_count:guard.new_oos_count,total_oos_count:guard.total_oos_count,previous_oos_count:guard.previous_oos_count,changed_row_count:guard.changed_row_count,limits:{maximum_new_oos_count:guard.limits.maximum_new_oos_count,maximum_oos_increase_ratio:guard.limits.maximum_oos_increase_ratio,maximum_total_oos_ratio:guard.limits.maximum_total_oos_ratio,maximum_changed_record_ratio:guard.limits.maximum_changed_record_ratio}}}
function safeRetailerCatalogueError(error){
  const sqlstate=/^[A-Z0-9]{5}$/.test(error?.code||"")?error.code:null;
  const opaque={validator_code:null,validator_summary:"validator rejected the batch",sqlstate,database_error_fingerprint:canonicalHash({code:sqlstate,message:String(error?.message||"")})};
  if(error?.code!=="P0001")return opaque;
  try{
    const parsed=JSON.parse(error.message);
    const code=typeof parsed.code==="string"&&/^RSBI_[A-Z0-9_]{1,80}$/.test(parsed.code)?parsed.code:null;
    const summary=typeof parsed.summary==="string"&&/^[A-Za-z0-9 ,._:()'-]{1,200}$/.test(parsed.summary)?parsed.summary:"validator rejected the batch";
    return{validator_code:code,validator_summary:summary};
  }catch{return{...opaque,...(error.message==="variant evidence does not match default product variant"?{database_message:error.message}:{}),diagnostic_code:"UNSTRUCTURED_DATABASE_EXCEPTION"}}
}
function safeValidatorResult(result){return{valid:result?.valid===true,status:typeof result?.status==="string"&&/^[A-Z_]{1,40}$/.test(result.status)?result.status:null,row_count:Number.isInteger(Number(result?.row_count))&&Number(result.row_count)>=0?Number(result.row_count):null}}
async function validate(run,diagnostic=null){const outputs=[];for(const [index,artifact] of run.artifacts.entries()){const request=validationRequest(run,artifact),summary=validationGuardSummary(request,index+1);if(diagnostic)(diagnostic.validation_guard_batches||=[]).push(summary);try{const call=await roleCall(run.target,"validator",true,client=>client.query("select public.validate_retailer_offer_sync_batch_read_only($1::jsonb) result",[request]));const result=call.result.rows[0].result;if(!(result?.valid===true&&result.status==="DRY_RUN_VALIDATED"&&Number(result.row_count)===artifact.rows.length))throw new RefreshError("VALIDATOR_INVALID_RESULT","read-only validator returned an invalid batch result","VALIDATOR",{...summary,validator_result:safeValidatorResult(result)});outputs.push({request,result,identity:call.identity})}catch(error){if(error instanceof RefreshError)throw error;throw new RefreshError("VALIDATOR_REJECTED","read-only validator rejected an exact offer batch","VALIDATOR",{...summary,offer_ids:artifact.rows.map(row=>String(row.offer_id)),...safeRetailerCatalogueError(error)})}}return outputs}
function registrationChildren(run, validations) {
  const sendProof=confirmedPriceRegistrationAllowed(config,run.binding?.versions);
  return run.artifacts.map((artifact,index)=>{
    const child={child_plan_id:run.manualConfirmation?run.manualConfirmation.segment.child_plan_ids[index]:uuid(),artifact};
    const proof=sendProof?validations[index]?.request?.retailer_price_confirmation:null;
    if(proof)child.retailer_price_confirmation=proof;
    return proof ? child : bindSeasonalRegistration(child,validations[index]);
  });
}
function registrationRequest(run,validations=[]){stockIdentity.assertNoHeldExecution(config,run.artifacts);if(run.manualConfirmation)invariant(run.manualConfirmation.expires>Date.now()+MINIMUM_PARENT_WINDOW_MS,"EXACT_MANUAL_CONFIRMATION_PARENT_WINDOW_EXPIRED");if(run.manualConfirmation)invariant(run.manualConfirmation.segment.child_plan_ids.length===run.artifacts.length,"EXACT_MANUAL_CONFIRMATION_CHILD_COUNT_DRIFT");const parentId=run.manualConfirmation?.segment.parent_plan_id||uuid(),children=registrationChildren(run,validations),workflow=run.manualConfirmation?{repository:"SupplementScout/supplementscout",run_id:`local-exact-confirmation-${parentId}`,run_attempt:"1",actor:"local-authorised-operator"}:{repository:process.env.GITHUB_REPOSITORY||"SupplementScout/supplementscout",run_id:process.env.GITHUB_RUN_ID||`local-${Date.now()}`,run_attempt:process.env.GITHUB_RUN_ATTEMPT||"1",actor:process.env.GITHUB_ACTOR||"local-authorised-operator"},expiresAt=run.reviewedExpiresAt||new Date(Math.min(Date.now()+44*60000,run.manualConfirmation?.expires??Infinity)).toISOString(),approvedManifestSha=config.manifest_sha256.toUpperCase(),reviewedManifest=run.reviewed?run.manifest.map(row=>({mapping_id:row.mapping_id,offer_id:row.offer_id,external_product_id:row.external_product_id,external_variant_id:row.external_variant_id})):run.manifest,reviewedManifestFingerprint=run.reviewed?canonicalHash(reviewedManifest):run.manifestFingerprint,parentHashInput={schema_version:1,kind:"retailer-existing-offer-sync-parent",parent_plan_id:parentId,target_environment:run.spec.environment,target_project_ref:run.spec.ref,target_database_identity:run.spec.identity,retailer_id:String(config.retailer_id),source_country:"GB",source_snapshot_fingerprint:run.snapshot.semantic_source_fingerprint,source_captured_at:run.capturedAt,manifest_fingerprint:reviewedManifestFingerprint,...(run.reviewed?{}:{approved_manifest_sha256:approvedManifestSha}),child_plan_ids:children.map(row=>row.child_plan_id),child_fingerprints:children.map(row=>row.artifact.artifact_fingerprint),code_commit:run.head,expires_at:expiresAt,workflow};const request={schema_version:1,kind:"retailer-existing-offer-sync-control-plan-registration",target_environment:run.spec.environment,target_project_ref:run.spec.ref,target_database_identity:run.spec.identity,retailer_id:String(config.retailer_id),retailer_slug:config.retailer_slug,source_platform:config.source_platform,source_domain:new URL(config.store_url).hostname.replace(/^www\./,""),source_country:"GB",source_snapshot_fingerprint:run.snapshot.semantic_source_fingerprint,source_captured_at:run.capturedAt,...(run.reviewed?{}:{approved_manifest_sha256:approvedManifestSha}),manifest:reviewedManifest,manifest_fingerprint:reviewedManifestFingerprint,parent_plan_id:parentId,parent_plan_fingerprint:canonicalHash(parentHashInput),children,code_commit:run.head,expires_at:expiresAt,workflow,...(run.reviewed?{reviewed_mixed_change_contract:run.reviewedContract}:{}),request_fingerprint:null};request.request_fingerprint=canonicalHash(request);return request}
async function register(run,request){const rpc=run.reviewed?"register_reviewed_mixed_change_control_plan":config.registration_rpc,call=await roleCall(run.target,"validator",false,client=>client.query(`select public.${rpc}($1::jsonb) result`,[request]),run),result=call.result.rows[0].result;invariant(result.status==="REGISTERED"&&Number(result.mapping_count)===config.approved_mapping_count&&Number(result.child_count)===run.artifacts.length&&Number(result.business_writes)===0,"registration failed");if(run.reviewed)invariant(result.reviewed_mixed_change===true&&Number(result.operation_count)===run.artifacts[0].rows.length,"reviewed registration failed");return{result,identity:call.identity}}
async function prepareSequentialParentApproval(run, registration, callRole = roleCall) {
  // The existing staging batch approver approves its parent within the same transaction.
  if (run.reviewed || run.target === "staging") return null;
  const request = {
    schema_version: 1,
    parent_plan_id: registration.parent_plan_id,
    parent_plan_fingerprint: registration.parent_plan_fingerprint,
    retailer_id: String(config.retailer_id),
    approved_by: `github-${config.retailer_slug}-sync:${registration.workflow.run_id}`,
    expires_at: registration.expires_at,
    workflow: registration.workflow,
    [`${run.target}_project_ref`]: run.spec.ref,
    [`${run.target}_database_identity`]: run.spec.identity,
  };
  const prepared = await callRole(run.target, "approver", false, client =>
    client.query("select public.prepare_sequential_retailer_offer_sync_parent_approval($1::jsonb) result", [request]), run);
  const result = prepared.result.rows[0].result;
  invariant(result.status === "APPROVED" && Number(result.business_writes) === 0
    && String(result.retailer_id) === String(config.retailer_id), "sequential parent approval failed");
  return result;
}
async function approveAndExecute(run,registration,validations,registrationEvidence,diagnostic=null){
  const results=[];
  const parentExpiresAt=registration.expires_at;
  const progress=diagnostic?createSequentialExecutionProgress(diagnostic,registration.children):null;
  invariant(Date.parse(parentExpiresAt)>Date.now()&&Date.parse(parentExpiresAt)<=Date.now()+45*60000,"registered approval expiry is invalid");
  for(let index=0;index<registration.children.length;index++){
    const expiresAt=run.reviewed?parentExpiresAt:new Date(Math.min(Date.now()+14*60000,Date.parse(parentExpiresAt))).toISOString();
    const child=registration.children[index];
    progress?.start(index);
    const artifact=child.artifact;
    const executionFingerprint=canonicalHash({child_plan_id:child.child_plan_id,artifact_fingerprint:artifact.artifact_fingerprint,target_environment:run.spec.environment,project_ref:run.spec.ref,database_identity:run.spec.identity,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1"});
    const approvalRequest={schema_version:1,child_plan_id:child.child_plan_id,parent_plan_fingerprint:registration.parent_plan_fingerprint,child_plan_fingerprint:artifact.artifact_fingerprint,artifact,execution_fingerprint:executionFingerprint,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",approved_by:`github-${config.retailer_slug}-sync:${registration.workflow.run_id}`,expires_at:expiresAt,[`${run.target}_project_ref`]:run.spec.ref,[`${run.target}_database_identity`]:run.spec.identity};
    if(run.reviewed)approvalRequest.reviewed_mixed_change_contract=run.reviewedContract;
    let approved;
    try{
      if(run.manualConfirmation||run.scheduledSegment)invariant(Date.parse(validations[index]?.request.validation_expires_at)>Date.now(),
        "SEQUENTIAL_CHILD_VALIDATION_EXPIRED");
      approvalRequest.expires_at=confirmedPriceApprovalExpiry(run,artifact,validations[index],expiresAt);
      approved=await roleCall(run.target,"approver",false,client=>client.query("select public.approve_retailer_offer_sync_batch($1::jsonb) result",[approvalRequest]),run);
    }catch(error){
      const wrapped=controlChildApprovalError(error,registrationEvidence,child,index);
      throw progress?progress.failed(wrapped):wrapped;
    }
    let approval;
    try{
      approval=approved.result.rows[0].result;
      invariant(approval.status==="APPROVED","approval failed");
      progress?.approved(approval);
    }catch(error){
      throw progress?progress.failed(error):error;
    }
    const executeRequest={schema_version:1,approval_id:approval.approval_id,execution_fingerprint:executionFingerprint,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",[`${run.target}_project_ref`]:run.spec.ref,[`${run.target}_database_identity`]:run.spec.identity,requested_at:new Date().toISOString(),explicit_allow:true};
    let executed;
    try{
      executed=await roleCall(run.target,"executor",false,client=>applyRefreshChild(client,child,executeRequest),run);
    }catch(error){
      throw progress?progress.failed(error):error;
    }
    let result;
    try{
      result=executed.result;
      progress?.applied(result);
    }catch(error){
      throw progress?progress.failed(error):error;
    }
    results.push({validation:validations[index].result,approval,result});
    if(run.scheduledSegment||(run.manualConfirmation&&registration.children.length>1)) {
      const label=run.manualConfirmation?"manual-confirmation":"scheduled-refresh";
      const log=path.join(OUT,`production-${label}-${registration.parent_plan_id}-committed-children.jsonl`);
      fs.appendFileSync(log,`${JSON.stringify(result)}\n`,{flush:true});
    }
  }
  return results;
}

function executionReportContext(run){
  const missingReviewOnly=run.classification.quarantined_rows?.filter(row=>row.reason==="SOURCE_VARIANT_MISSING").length||0;
  return{approved_manifest_sha256:config.manifest_sha256,execution_scope_segment:run.scopeSegment,source:{country:"GB",products:run.snapshot.products.length,variants:run.sourceVariants.length,available:run.sourceVariants.filter(row=>row.in_stock).length,fingerprint:run.snapshot.semantic_source_fingerprint,diagnostic:run.snapshot.source_diagnostic},reviewed_mass_oos:run.massOosAuthorization,discovery:{new_variants:run.discovery.new_variants.length,missing_variants:run.discovery.missing_variants.length,missing_variants_review_only:missingReviewOnly,missing_variants_marked_unavailable:run.discovery.missing_variants.length-missingReviewOnly,catalogue_creates:0}};
}
function enforceProtectedStockReportScope(run,{executionOfferIds,stockChangeOfferIds,verificationOfferIds}){
  if(run.classification.action!=="OWNER_APPROVED_PROTECTED_STOCK_ONLY"||!run.protectedStockExecutionActive)return;
  invariant(stockChangeOfferIds.length+verificationOfferIds.length===executionOfferIds.length&&stockChangeOfferIds.length<=1&&verificationOfferIds.length===19*Math.ceil(stockChangeOfferIds.length/3),"Fit House protected-offer report scope mismatch");
}
function bindManualSource(manual, file) {
  const bytes = fs.readFileSync(file);
  const snapshot = JSON.parse(bytes.toString("utf8"));
  const expected = manual.review.source;
  if (expected.retained_capture) invariant(crypto.createHash("sha256").update(bytes).digest("hex") === expected.retained_capture.sha256,
    "Exact manual native source bytes drift");
  const fingerprints = shopifySnapshotFingerprints(snapshot);
  invariant(config.source_platform === "SHOPIFY" && snapshot.store_origin === config.store_url
    && snapshot.market_country === "GB" && snapshot.captured_at === expected.captured_at
    && fingerprints.raw_source_fingerprint === expected.raw_sha256
    && snapshot.semantic_source_fingerprint === expected.semantic_sha256
    && fingerprints.semantic_source_fingerprint === expected.semantic_sha256, "Exact manual native source drift");
  const variants = projectSourceVariants(snapshot);
  invariant(sourceHealth(snapshot, variants).result === "PASS", "Exact manual source health failed");
  const identities = new Map(variants.map(row => [String(row.external_variant_id), row]));
  invariant(identities.size === variants.length, "Duplicate native source identity");
  for (const row of manual.reviewedChildren.flatMap(child=>child.rows)) {
    const source = identities.get(row.external_variant_id);
    const offer = row.atomic_plan.offer.values;
    invariant(source && source.external_product_id === row.external_product_id && !source.catalogue_policy_code
      && Number(source.price) === Number(offer.price) && Number(source.shipping_cost) === Number(offer.shipping_cost)
      && source.in_stock === offer.in_stock, "Exact manual source facts changed");
  }
  return { snapshot, variants };
}
async function readManualConfirmationState(manual, spec, checkPredecessor=false) {
  const options = {targetEnvironment:spec.environment,targetProjectRef:spec.ref,retailer:{id:config.retailer_id,slug:config.retailer_slug},rows:manual.targetRows};
  const {result:scoped} = await roleCall("production","validator",true,async client=>{
    if (checkPredecessor && manual.predecessorRows.length) {
      const previous=await readRowManifestState(client,{...options,rows:manual.predecessorRows});
      invariant(previous.offers.every(offer=>canonicalTimestamp(offer.last_checked_at) === canonicalTimestamp(manual.review.source.captured_at)),
        "EXACT_MANUAL_CONFIRMATION_PREDECESSOR_NOT_COMPLETE");
    }
    return readRowManifestState(client,options);
  });
  const counts = {mappings:scoped.retailer_products.length,offers:scoped.offers.length};
  return { scoped, counts };
}
function buildManualConfirmationRun(manual, source, before, manifest, spec, binding, head) {
  const reviewedRows=manual.reviewedChildren.flatMap(child=>child.rows);
  const offers = new Map(before.scoped.offers.map(offer=>[String(offer.id),offer]));
  for (const row of reviewedRows) {
    const current = offers.get(row.offer_id);
    invariant(current && canonicalTimestamp(current.last_checked_at) === canonicalTimestamp(row.atomic_plan.expected_state.offer.last_checked_at),
      "EXACT_MANUAL_CONFIRMATION_BEFORE_STATE_CHANGED_OR_CONSUMED");
  }
  const scoped = {...before.scoped};
  delete scoped.counts;
  const expectedStateFingerprint=canonicalHash(scoped);
  const adapterFingerprint=refreshAdapterFingerprint(path.join("lib","shopify-snapshot-reader.js"));
  const policyFingerprint=runtimePolicyFingerprint();
  const artifacts=manual.reviewedChildren.map(({artifact_fingerprint,...approvedChild})=>artifact_fingerprint
    ?sealArtifact({...approvedChild,code_commit:head,expected_state_fingerprint:expectedStateFingerprint})
    :buildRefreshArtifact({spec,binding,head,snapshot:source.snapshot,adapterFingerprint,policyFingerprint,expectedStateFingerprint,rows:approvedChild.rows}));
  const mapped = new Set(manifest.rows.map(row=>row.external_variant_id));
  return {
    target:"production", spec, binding, head, manualConfirmation:manual,
    snapshot:source.snapshot, sourceVariants:source.variants, capturedAt:source.snapshot.captured_at,
    classification:{rows:reviewedRows,quarantined_rows:[]}, artifacts,
    effectiveGuardrails:effectiveOfferPolicy(), scopeSegment:manual.segment.segment, manifest:manifest.rows,
    manifestFingerprint:canonicalHash({approved_manifest_sha256:config.manifest_sha256.toUpperCase(),environment:spec.environment,rows:manifest.rows}),
    discovery:{new_variants:source.variants.filter(row=>!mapped.has(row.external_variant_id)),missing_variants:[]},
  };
}
function verifyManualConfirmationPostflight(run, before, after) {
  const catalogue = ({retailer,products,product_variants,retailer_products,price_history})=>({retailer,products,product_variants,retailer_products,price_history});
  const beforeCatalogue = catalogue(before.scoped), afterCatalogue = catalogue(after.scoped);
  const beforeOffers = before.scoped.offers, afterOffers = after.scoped.offers;
  invariant(canonicalHash(beforeCatalogue) === canonicalHash(afterCatalogue), "Exact manual catalogue or history postflight differs");
  const expected = new Map(run.artifacts.flatMap(child=>child.rows.map(row=>[row.offer_id,row.atomic_plan.offer.values.last_checked_at])));
  const omitTimestamp = offers=>offers.map(offer=>Object.fromEntries(Object.entries(offer).filter(([field])=>field!=="last_checked_at")));
  invariant(canonicalHash(omitTimestamp(beforeOffers)) === canonicalHash(omitTimestamp(afterOffers))
    && afterOffers.length === expected.size && afterOffers.every(offer=>expected.has(String(offer.id))
      && canonicalTimestamp(offer.last_checked_at) === canonicalTimestamp(expected.get(String(offer.id)))),
  "Exact manual offer postflight differs");
  return { result:"PASS", scopeSegment:run.scopeSegment, timestamps:expected.size, other_changes:0 };
}

async function executeGuardedParent(run,validations,diagnostic,approvalSha=null) {
  const registration=registrationRequest(run,validations);
  assertConfirmedPriceRegistrationWindow(run,registration,validations);
  if(run.scheduledSegment||(run.manualConfirmation&&registration.children.length>1)) {
    const label=run.manualConfirmation?"manual-confirmation":"scheduled-refresh";
    write(`production-${label}-${registration.parent_plan_id}-intent.json`,{
      ...(approvalSha?{approval_sha256:approvalSha}:{segment:run.scheduledSegment}),
      parent_plan_id:registration.parent_plan_id,parent_plan_fingerprint:registration.parent_plan_fingerprint,
      children:registration.children.map(child=>({id:child.child_plan_id,fingerprint:child.artifact.artifact_fingerprint})),
    },{flag:"wx",flush:true});
  }
  diagnostic.database_writes_attempted=1;
  const registered=await register(run,registration);
  diagnostic.control_writes_completed=1;
  diagnostic.control_registration=controlRegistrationEvidence(registration,registered.result);
  try {
    const approval=await prepareSequentialParentApproval(run,registration);
    diagnostic.parent_approval_result=approval?"PASS":"NOT_REQUIRED";
  } catch(error) {
    throw controlParentApprovalError(error,diagnostic.control_registration);
  }
  const executions=await approveAndExecute(run,registration,validations,diagnostic.control_registration,diagnostic);
  return {registration,registered,executions};
}

async function executeScheduledParents(run,base,diagnostic) {
  const {PROFILES,capture,baselineHash,verifyPostflight}=require("./retailer-offer-refresh-postflight");
  const profile=PROFILES[PROFILE];
  const readBaseline=async()=>{
    const {result:snapshot}=await roleCall(run.target,"validator",true,client=>capture(client,profile));
    const evidence={schema_version:1,kind:"retailer-offer-refresh-db-baseline",result:"PASS",profile:PROFILE,snapshot};
    return {...evidence,evidence_hash:baselineHash(evidence)};
  };
  const groups=run.scheduledArtifactGroups;
  invariant(groups?.length&&profile,"SCHEDULED_REFRESH_SCOPE_MISSING");
  const completed=[],combinedChildren=[],combinedExecutions=[];
  let previous=await readBaseline();
  diagnostic.scheduled_completed_segments=completed;
  for(const {segment,artifacts} of groups) {
    if(!artifacts.length)continue;
    diagnostic.scheduled_current_segment=segment;
    const parentRun={...run,artifacts,scheduledSegment:segment};
    const validations=await validate(parentRun,diagnostic);
    validatedScheduledRuns.add(parentRun);
    const committed=await executeGuardedParent(parentRun,validations,diagnostic);
    const rows=artifacts.flatMap(artifact=>artifact.rows);
    const expected=sumDeltas(rows);
    const transactions=summariseCommittedRefresh(committed.registration.children,committed.executions,expected);
    const report={...base,execution_offer_ids:rows.map(row=>String(row.offer_id)),review_row_count:0,review_rows:[],
      executable_plan_count:rows.length,executed_plan_count:rows.length,expected_deltas:expected,
      executions:committed.executions.map(row=>row.result),transaction_scoped_verification:transactions,registration:committed.registered.result};
    write(`production-scheduled-${segment}-receipts.json`,report,{flag:"wx",flush:true});
    const current=await readBaseline();
    const postflight=verifyPostflight(previous,current.snapshot,report);
    write(`production-scheduled-${segment}-db-postflight.json`,postflight,{flag:"wx",flush:true});
    completed.push({segment,registration:committed.registered.result,readback_hash:postflight.postflight_hash,rows:rows.length});
    combinedChildren.push(...committed.registration.children);
    combinedExecutions.push(...committed.executions);
    previous=current;
  }
  diagnostic.scheduled_current_segment=null;
  return {registrations:completed,children:combinedChildren,executions:combinedExecutions};
}

function assertBoundScheduledReview(run, reviewRows) {
  const bytes=fs.readFileSync(path.join(OUT,"automation-review-source-contract.json"));
  invariant(crypto.createHash("sha256").update(bytes).digest("hex")===process.env.RETAILER_REFRESH_REVIEW_CONTRACT_SHA,
    "SCHEDULED_REFRESH_REVIEW_CONTRACT_HASH_MISMATCH");
  const proof=JSON.parse(bytes);
  invariant(proof.kind==="automation-review-source-contract"&&proof.retailer.id===String(config.retailer_id)
    &&proof.run_id===process.env.GITHUB_RUN_ID&&proof.run_attempt===process.env.GITHUB_RUN_ATTEMPT
    &&proof.commit_sha===run.head&&proof.approved_mapping_count===config.approved_mapping_count
    &&Date.parse(proof.expires_at)>Date.now()&&proof.source_fingerprint===run.snapshot.semantic_source_fingerprint
    &&proof.executable_plan_count===run.artifacts.reduce((count,artifact)=>count+artifact.rows.length,0)
    &&canonicalHash([...proof.review_offer_ids].sort())===canonicalHash(reviewRows.map(row=>String(row.offer_id)).sort()),
  "SCHEDULED_REFRESH_REVIEW_SCOPE_DRIFT");
}

async function executeRefresh(args,diagnostic,reviewed=null){
  const spec=TARGETS[args.target];
  invariant(!process.env.SAFE_UPDATE,"SAFE_UPDATE must be unset");
  if(args.scopeSegment)invariant(args.scopeSegment===config.exact_confirmation_scope?.segment||Array.isArray(loadApprovedManifest().manifest.scope_segments?.[args.scopeSegment]),`unknown approved scope segment ${args.scopeSegment}`);
  invariant(git("branch","--show-current")==="main","main required");
  if(!process.env.GITHUB_ACTIONS)invariant(git("status","--short").split(/\r?\n/).filter(line=>line&&!line.startsWith("?? tmp/")).length===0,"unexpected tracked worktree changes");
  if(args.manualConfirmation)invariant(!reviewed&&!process.env.GITHUB_ACTIONS&&!process.env.GITHUB_EVENT_NAME
    && git("rev-parse","HEAD")===git("rev-parse","origin/main"),"Exact manual confirmation requires local clean origin/main");
  const approvedManifest=loadApprovedManifest().manifest;
  const manualBinding=args.manualConfirmation?migrationBinding(spec.environment):null;
  const manual=args.manualConfirmation?loadExactManualConfirmation(ROOT,config,args,approvedManifest,{...spec,...manualBinding}):null;
  const scheduled=!reviewed&&scheduledExecutionAllowed(config.scheduled_execution,args);
  if(scheduled)invariant(git("rev-parse","HEAD")===process.env.GITHUB_SHA,"SCHEDULED_REFRESH_RELEASE_COMMIT_MISMATCH");
  if(args.mode==="apply"&&config.preparation_only===true)invariant(manual||scheduled,"REFRESH_PROFILE_NOT_ACTIVATED");
  const retained=manual?bindManualSource(manual,args.sourceCapture):null;
  const stagedConfirmation = config.exact_confirmation_scope?.target_environment === "STAGING";
  if (stagedConfirmation && (args.mode === "apply" || args.scopeSegment === config.exact_confirmation_scope.segment)) {
    invariant(args.target === "staging" && args.scopeSegment === config.exact_confirmation_scope.segment
      && args.isolateUnsafe && !scheduled && !reviewed && !manual, "staging exact confirmation requires its approved segment");
  }
  // The configured ordinary apply cannot bypass owner scope by omitting a YAML operation/selector.
  const exactScope=!reviewed&&((args.mode==="apply"&&(config.require_exact_confirmation_scope===true||config.exact_confirmation_scope))
    ||(args.scopeSegment&&args.scopeSegment===config.exact_confirmation_scope?.segment))
    ?loadExactConfirmationScope(ROOT,config):null;
  const before=manual?await readManualConfirmationState(manual,spec,true):await readState(args.target);
  diagnostic.approved_mapping_count=config.approved_mapping_count;
  diagnostic.approved_offer_count=config.approved_mapping_count;
  diagnostic.database_before=before.counts;
  const run=manual?buildManualConfirmationRun(manual,retained,before,approvedManifest,spec,manualBinding,git("rev-parse","HEAD"))
    :await buildRun(args.target,before,diagnostic,reviewed,args.isolateUnsafe,args.scopeSegment);
  enforceConfirmationOnly(run,process.env[`${config.phase_prefix}_CONFIRMATIONS_ONLY`]);
  const counts={};for(const row of run.classification.rows)counts[row.action]=(counts[row.action]||0)+1;
  const reviewRows=(run.classification.quarantined_rows||[]).map(row=>reviewReportRow(row,{confirmedPricePolicy:confirmedPricePolicyFor(config,run.target)}));
  if(scheduled)assertBoundScheduledReview(run,reviewRows);
  if(config.scheduled_execution&&args.mode==="dry-run"&&process.env.RETAILER_REFRESH_PHASE==="idempotency"){
    invariant(run.artifacts.every(artifact=>artifact.rows.every(row=>row.action==="VERIFY_NO_CHANGE")),
      "SCHEDULED_REFRESH_IDEMPOTENCY_COMMERCIAL_DRIFT");
  }
  const reportContext=executionReportContext(run);
  if(run.artifacts.length===0){
    if(exactScope)enforceExactConfirmationScope(run,exactScope,[],config);
    const output={result:"PASS_WITH_REVIEW",mode:args.mode,target:args.target,project_ref:spec.ref,...reportContext,approved_mapping_count:config.approved_mapping_count,execution_offer_ids:[],stock_change_offer_ids:[],verification_offer_ids:[],deferred_changed_offer_ids:run.classification.deferred_changed_offer_ids||[],executable_plan_count:0,executed_plan_count:0,review_row_count:reviewRows.length,blocked_row_count:0,scope:{mappings:config.approved_mapping_count,offers:config.approved_mapping_count,children:0,rows:0},approved_scope_segments:scopeSegmentSummary(approvedManifest,run.classification,run.artifacts),classification:counts,review_rows:reviewRows,validator_batches:0,business:{products_delta:0,variants_delta:0,mappings_delta:0,offers_delta:0,price_history_delta:0,offers_refreshed:0},safe_update:"unset"};
    write(`${args.target}-${args.mode}.json`,output);
    return output;
  }
  const validations=scheduled?[]:await validate(run,diagnostic);
  if(!scheduled){
    diagnostic.validator_result="PASS";
    diagnostic.guard_results.push({guard:"VALIDATOR",result:"PASS",batches:validations.length});
  }
  const appliedExpected=run.artifacts.reduce((total,artifact)=>{for(const key of Object.keys(total.row_count_deltas))total.row_count_deltas[key]+=artifact.expected_deltas.row_count_deltas[key];for(const key of Object.keys(total.logical_field_deltas))total.logical_field_deltas[key]+=artifact.expected_deltas.logical_field_deltas[key];return total},{row_count_deltas:{...ZERO_ROWS},logical_field_deltas:{...ZERO_LOGICAL}});
  const executablePlanCount=run.artifacts.reduce((sum,artifact)=>sum+artifact.rows.length,0);
  const executionOfferIds=run.artifacts.flatMap(artifact=>artifact.rows.map(row=>String(row.offer_id))).sort((a,b)=>Number(a)-Number(b));
  const stockChangeOfferIds=run.artifacts.flatMap(artifact=>artifact.rows.filter(row=>row.changed_fields.stock).map(row=>String(row.offer_id))).sort((a,b)=>Number(a)-Number(b));
  const verificationOfferIds=run.artifacts.flatMap(artifact=>artifact.rows.filter(row=>row.action==="VERIFY_NO_CHANGE").map(row=>String(row.offer_id))).sort((a,b)=>Number(a)-Number(b));
  enforceProtectedStockReportScope(run,{executionOfferIds,stockChangeOfferIds,verificationOfferIds});
  if(exactScope)diagnostic.exact_confirmation_scope=enforceExactConfirmationScope(run,exactScope,validations,config);
  const base={result:reviewRows.length||run.classification.deferred_changed_offer_ids?.length?"PASS_WITH_REVIEW":"PASS",mode:args.mode,target:args.target,project_ref:spec.ref,...reportContext,approved_mapping_count:config.approved_mapping_count,execution_offer_ids:executionOfferIds,stock_change_offer_ids:stockChangeOfferIds,verification_offer_ids:verificationOfferIds,deferred_changed_offer_ids:run.classification.deferred_changed_offer_ids||[],executable_plan_count:executablePlanCount,executed_plan_count:0,review_row_count:reviewRows.length,blocked_row_count:0,scope:{mappings:config.approved_mapping_count,offers:config.approved_mapping_count,children:run.artifacts.length,rows:executablePlanCount},approved_scope_segments:scopeSegmentSummary(approvedManifest,run.classification,run.artifacts),classification:counts,review_rows:reviewRows,expected_deltas:appliedExpected,validator_batches:scheduled?run.artifacts.length:validations.length,safe_update:"unset"};
  if(args.mode==="dry-run"){write(`${args.target}-dry-run.json`,base);return base}
  if(scheduled) {
    const applied=await executeScheduledParents(run,base,diagnostic);
    const transactions=summariseCommittedRefresh(applied.children,applied.executions,appliedExpected);
    const output={...base,executed_plan_count:executablePlanCount,
      approved_scope_segments:scopeSegmentSummary(approvedManifest,run.classification,run.artifacts,true),
      registrations:applied.registrations,executions:applied.executions.map(row=>row.result),transaction_scoped_verification:transactions,
      business:{products_delta:0,variants_delta:0,mappings_delta:0,offers_delta:0,price_history_delta:transactions.price_history_delta,offers_refreshed:executablePlanCount},recovery_calls:0};
    Object.assign(diagnostic,{approver_result:"PASS",executor_result:"PASS",approvals_created:applied.executions.length,
      approvals_consumed:applied.executions.length,database_writes_completed:applied.executions.length,business_writes_completed:executablePlanCount,validator_result:"PASS"});
    diagnostic.guard_results.push({guard:"VALIDATOR",result:"PASS",batches:applied.executions.length});
    write(`${args.target}-apply.json`,output);
    return output;
  }
  if(manual)validatedManualRuns.add(run);
  const {registration,registered,executions}=await executeGuardedParent(run,validations,diagnostic,args.manualConfirmation);
  diagnostic.approver_result="PASS";
  diagnostic.executor_result="PASS";
  diagnostic.approvals_created=executions.length;
  diagnostic.approvals_consumed=executions.length;
  const manualReceipts=manual?summariseCommittedRefresh(registration.children,executions,appliedExpected):null;
  if(manual)write(`production-manual-confirmation-${manual.segment.segment}-receipts.json`,{
    approval_sha256:args.manualConfirmation,registration:registered.result,executions:executions.map(row=>row.result),
    transaction_scoped_verification:manualReceipts,
  });
  const after=manual?await readManualConfirmationState(manual,spec):await readState(args.target);
  const manualPostflight=manual?verifyManualConfirmationPostflight(run,before,after):null;
  diagnostic.database_after=after.counts;
  const transactions=manualReceipts||summariseCommittedRefresh(registration.children,executions,appliedExpected);
  const historyDelta=transactions.price_history_delta;
  invariant(after.counts.mappings===before.counts.mappings&&after.counts.offers===before.counts.offers,"retailer mapping or offer count changed");
  diagnostic.database_writes_completed=executions.length;
  const appliedRows=run.artifacts.reduce((sum,artifact)=>sum+artifact.rows.length,0);
  diagnostic.business_writes_completed=appliedRows;
  const output={...base,executed_plan_count:appliedRows,approved_scope_segments:scopeSegmentSummary(approvedManifest,run.classification,run.artifacts,true),registration:registered.result,executions:executions.map(row=>row.result),transaction_scoped_verification:transactions,...(manualPostflight?{exact_manual_confirmation:{approval_sha256:args.manualConfirmation,postflight:manualPostflight}}:{}),business:{products_delta:0,variants_delta:0,mappings_delta:0,offers_delta:0,price_history_delta:historyDelta,offers_refreshed:appliedRows},recovery_calls:0};
  write(manual ? `production-manual-confirmation-${manual.segment.segment}-apply.json` : `${args.target}-apply.json`,output);
  return output;
}
async function runWithDiagnostic(argv=process.argv.slice(2),{operation=executeRefresh,outDir=OUT,env=process.env}={}){
  fs.mkdirSync(outDir,{recursive:true});
  const name=diagnosticName(argv,env),diagnostic=diagnosticTemplate(argv,env);
  writeDiagnostic(name,diagnostic,outDir);
  try{
    loadEnvironment();
    const args=parseArgs(argv);
    const result=await operation(args,diagnostic);
    diagnostic.result="PASS";
    diagnostic.completed_at=new Date().toISOString();
    diagnostic.failure_stage=null;
    diagnostic.error_code=null;
    diagnostic.error_message=null;
    writeDiagnostic(name,diagnostic,outDir);
    return{result,diagnostic,diagnostic_path:path.join(outDir,name)};
  }catch(error){
    diagnostic.result="FAIL";
    diagnostic.completed_at=new Date().toISOString();
    diagnostic.failure_stage=error.stage||"STARTUP_OR_INTERNAL";
    diagnostic.error_code=error.code||"INTERNAL_ERROR";
    diagnostic.error_message=error.message;
    if(error.detail&&Object.keys(error.detail).length)diagnostic.error_detail=error.detail;
    writeDiagnostic(name,diagnostic,outDir);
    throw error;
  }
}
async function main(argv=process.argv.slice(2)){
  const completed=await runWithDiagnostic(argv);
  console.log(JSON.stringify(completed.result));
  return completed.result;
}

if(require.main===module)main().catch(error=>{console.error(error.stack||error);process.exitCode=1});
module.exports={bindReviewedShopifyFormulation,reviewedShopifyFormulationEvidence,confirmedPriceExecutionBatches,readSourceSnapshot,sourceIdentityTargets,confirmationStateFingerprint,enforceConfirmationOnly,enforceProtectedStockReportScope,APPROVED_CANONICAL_REBINDINGS,MAXIMUM_SEQUENTIAL_CHILDREN,MAXIMUM_SEQUENTIAL_ROWS_PER_CHILD,RefreshError,executionReportContext,appliedAutomationReviewStockDelta,durableAutomationReviewStockTransitions,applyApprovedStableOosBaselineGuard,applyOwnerApprovedMissingVariantGuardBaseline,applyReviewedOffer697GuardProof,approvedStableOosBaseline,approveAndExecute,authorizeOwnerApprovedMissingVariant,authorizeOwnerApprovedSixStockOnly,authorizeReviewedMassOos,balancedExecutionBatches,buildIdempotencyRun,buildReviewQueueRun,buildRun,canonicalHash,classificationDiagnostic,controlChildApprovalError,controlParentApprovalError,controlRegistrationEvidence,diagnosticTemplate,effectiveOfferPolicy,executeRefresh,executionRow,freshCapturedAt,guardrailsFor,isApprovedCanonicalSuccessor,isExactOwnerBoundAuditedMissingReview,isolateAggregatePriceChanges,loadApprovedManifest,loadAuditedMissingVariantManifest,loadOwnerApprovedMissingVariantManifest,loadOwnerApprovedReturnIsolationManifest,loadOwnerApprovedReturnedOfferManifest,loadOwnerApprovedSixAbsentManifest,loadReviewedMassOosManifest,mappedOfferSourceFingerprint,migrationBinding,normalizeExactScopeRows,normalizeVerifiedAutomationReviewStockTransitionRows,parseArgs,prepareSequentialParentApproval,projectSourceVariants,readState,readVerifiedAutomationReviewStockTransitionEvidence,reconcileAuditedMissingVariants,reconcileMissingMappedVariants,reconcileOwnerApprovedMissingVariant,reconcileOwnerApprovedSixAbsent,register,registrationRequest,requireAuditedMissingOwnerApproval,reviewReportRow,runWithDiagnostic,runtimePolicyFingerprint,safeRetailerCatalogueError,safeUpdateDisabled,safeValidatorResult,scopeSegmentSummary,selectApprovedScopeSegment,selectOrdinaryExecutionRows,selectOwnerApprovedSixExecutionRows,selectOwnerReconciledSourceVariants,selectReviewQueueExecutionRows,sourceHealth,sumDeltas,validate,validationGuardSummary,verificationRecord};
