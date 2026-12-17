const crypto=require("node:crypto");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const {Client}=require("pg");
const {readPostgresPriceHistoryCount,readPostgrestPriceHistoryCount}=require("./lib/retailer-offer-sync/price-history-count");
const {postgresClientConfig}=require("./lib/secure-postgres");
const {createClient}=require("@supabase/supabase-js");
const {readShopifySnapshot,readShopifySeasonalQuotes,projectShopifyVariants,sha256}=require("./lib/shopify-snapshot-reader");
const {classifyExistingOffers,confirmedPriceOnlyOfferIds,confirmedPricePolicyFor,confirmedSeasonalPricesAllowed,ordinaryPriceOnlyOfferIds,isolateAggregateRiskRows}=require("./lib/retailer-offer-sync/classifier");
const {confirmSeasonalPrices,prepareSeasonalPriceConfirmation}=require("./lib/retailer-offer-sync/seasonal-price-evidence");
const {confirmedPriceExecutionBatches,reviewReportRow}=require("./fit-house-offer-refresh");
const {sealArtifact}=require("./lib/retailer-offer-sync/artifacts");
const {buildVerifiedNoChangePlan}=require("./verified-no-change-offer-refresh");
const {buildExistingOfferUpdatePlan}=require("./lib/retailer-offer-sync/existing-offer-plan");
const {bindReviewedMixedChangeContract,buildMappedScopeEvidence,buildReviewedMixedChangeContract,buildScopedSourceEvidence,loadReviewedMixedChangeManifest}=require("./lib/retailer-offer-sync/reviewed-mixed-change");
const {migrationBinding}=require("./lib/environment-migrations");
const {canonicalJson}=require("./lib/canonical-json");
const {canonicalTimestamp}=require("./lib/canonical-timestamp");
const {createSequentialExecutionProgress,applyRefreshChild,summariseCommittedRefresh,
  confirmedPriceApprovalExpiry,assertConfirmedPriceRegistrationWindow,priceConfirmationForChild,bindSeasonalRegistration}=require("./lib/retailer-offer-sync/sequential-execution-progress");
const config=require("../config/retailers/jons-supplements-offer-sync.json");

const ROOT=path.resolve(__dirname,"..");
const OUT=path.join(ROOT,"tmp","jons-offer-refresh");
const TARGETS={staging:{environment:"STAGING",ref:"hxnrsyyqffztlvcrtgbf",identity:"supplementscout-staging:hxnrsyyqffztlvcrtgbf"},production:{environment:"PRODUCTION",ref:"aftboxmrdgyhizicfsfu",identity:"supplementscout-production:aftboxmrdgyhizicfsfu"}};
const ZERO_ROWS={products:0,product_variants:0,retailer_products:0,offers:0,price_history:0};
const ZERO_LOGICAL={offer_price_updates:0,offer_shipping_updates:0,offer_total_updates:0,offer_stock_updates:0,offer_url_updates:0,mapping_url_updates:0,mapping_updated_at_updates:0,last_checked_at_updates:0};

class RefreshError extends Error{
  constructor(code,message,stage,detail={}){super(message);this.name="RefreshError";this.code=code;this.stage=stage;this.detail=detail}
}
function invariant(value,message){if(!value)throw new Error(message)}
function sourceCaptureTimestamp(value=new Date()){return canonicalTimestamp(value,"source capture")}
function parseArgs(argv){const out={};for(const arg of argv){const m=arg.match(/^--([^=]+)=(.*)$/);if(!m||out[m[1]]!==undefined||!["target","mode","reviewed-manifest","reviewed-manifest-sha256","isolate-unsafe"].includes(m[1]))throw new Error(`invalid argument ${arg}`);out[m[1]]=m[2]}if(!TARGETS[out.target]||!["dry-run","apply"].includes(out.mode))throw new Error("required --target=staging|production --mode=dry-run|apply");if(Boolean(out["reviewed-manifest"])!==Boolean(out["reviewed-manifest-sha256"]))throw new Error("reviewed manifest path and SHA-256 must be supplied together");if(out["isolate-unsafe"]!==undefined&&!['true','false'].includes(out["isolate-unsafe"]))throw new Error("isolate-unsafe must be true or false");out.isolateUnsafe=out["isolate-unsafe"]==="true";delete out["isolate-unsafe"];return out}
function loadEnvFile(file){if(!fs.existsSync(file))return{};const out={};for(const line of fs.readFileSync(file,"utf8").split(/\r?\n/)){const m=line.match(/^([A-Z0-9_]+)=(.*)$/);if(m)out[m[1]]=m[2].trim().replace(/^(['"])(.*)\1$/,"$2")}return out}
function loadEnvironment(){Object.assign(process.env,Object.fromEntries(Object.entries(loadEnvFile(path.join(ROOT,".env.local"))).filter(([key])=>!process.env[key])))}
function roleCredential(target,kind){const direct=process.env[`JONS_SYNC_${kind.toUpperCase()}_DATABASE_URL`];let url=direct;if(!url){const file=target==="production"?path.join(process.env.USERPROFILE||"", ".supplementscout","credentials",`production-${kind}.env`):path.join(ROOT,`.env.staging.${kind}.local`);const values=loadEnvFile(file);url=Object.entries(values).find(([key])=>key.endsWith("_DATABASE_URL"))?.[1]}invariant(url,`missing ${kind} database URL`);const parsed=new URL(url);invariant(!parsed.href.includes(TARGETS[target==="production"?"staging":"production"].ref),`${kind} opposite target`);return parsed.href}
function git(...args){return execFileSync("git",args,{cwd:ROOT,encoding:"utf8",timeout:30000}).trim()}
function canonicalHash(value){return sha256(canonicalJson(JSON.parse(JSON.stringify(value))))}
function uuid(){return crypto.randomUUID()}
function write(name,value){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,name),`${JSON.stringify(value,null,2)}\n`)}
function loadReviewedMissingVariantManifest(){const file=path.join(ROOT,config.reviewed_missing_variant_manifest_path),bytes=fs.readFileSync(file),digest=crypto.createHash("sha256").update(bytes).digest("hex");invariant(digest===config.reviewed_missing_variant_manifest_sha256,"Jon's reviewed missing-variant manifest hash mismatch");const manifest=JSON.parse(bytes);invariant(manifest.schema_version===1&&manifest.kind==="jons-reviewed-missing-variants-v1"&&manifest.authority==="owner-approved-chat-2026-08-10-five-jons-recommendations"&&manifest.retailer_id==="10"&&manifest.retailer_slug==="jon-s-supplements"&&manifest.row_count===3&&manifest.policy==="KEEP_CANONICAL_IDENTITY_AND_MARK_OFFER_OOS_WHILE_EXACT_SOURCE_VARIANT_IS_ABSENT"&&Array.isArray(manifest.rows)&&manifest.rows.length===3,"Jon's reviewed missing-variant manifest schema mismatch");const expected=["1398:1212:858:1284:10044164899154:50651557757266:CNP60005","1429:1243:866:1315:10032290431314:50602413949266:CNP09013","1654:1468:931:2950:10085668684114:50825200271698:"];const actual=manifest.rows.map(row=>[row.mapping_id,row.offer_id,row.canonical_product_id,row.canonical_variant_id,row.external_product_id,row.external_variant_id,row.external_sku??""].join(":")).sort();invariant(JSON.stringify(actual)===JSON.stringify(expected),"Jon's reviewed missing-variant scope mismatch");return{manifest,sha256:digest}}
function reconcileReviewedMissingVariants(records,sourceVariants,reviewed=loadReviewedMissingVariantManifest(),{isolateUnsafe=false}={}){const sourceIds=new Set(sourceVariants.map(row=>String(row.external_variant_id))),reviewedByVariant=new Map(reviewed.manifest.rows.map(row=>[row.external_variant_id,row])),synthetic=[],unapproved=[];for(const record of records){const variantId=String(record.mapping.external_variant_id);if(sourceIds.has(variantId))continue;const approved=reviewedByVariant.get(variantId);if(!approved){unapproved.push({mapping_id:String(record.mapping.id),offer_id:String(record.offer.id),external_product_id:String(record.mapping.external_product_id),external_variant_id:variantId});continue}invariant(String(record.mapping.id)===approved.mapping_id&&String(record.offer.id)===approved.offer_id&&String(record.product.id)===approved.canonical_product_id&&String(record.variant.id)===approved.canonical_variant_id&&String(record.mapping.external_product_id)===approved.external_product_id&&(record.mapping.external_sku||null)===(approved.external_sku||null),"Jon's reviewed missing variant no longer matches its canonical mapping");const direct=new URL(record.mapping.external_url),parts=direct.pathname.split("/").filter(Boolean),productHandle=parts[0]==="products"?parts[1]:null;invariant(productHandle,"Jon's reviewed missing variant URL is invalid");synthetic.push({external_product_id:approved.external_product_id,external_variant_id:approved.external_variant_id,product_handle:productHandle,external_sku:approved.external_sku,price:money(record.offer.price),shipping_cost:money(record.offer.shipping_cost),in_stock:false,source_updated_at:null,reviewed_source_absent:true})}if(unapproved.length&&!isolateUnsafe)throw new RefreshError("IDENTITY_DRIFT","unreviewed Jon's mapped variants are absent from source","CLASSIFIER",{unapproved_missing_variants:unapproved});return{sourceVariants:[...sourceVariants,...synthetic],reviewed_missing:synthetic.map(row=>row.external_variant_id),unreviewed_missing:unapproved,manifest_sha256:reviewed.sha256}}
function sourceHealth(snapshot,sourceVariants){
  const baseline=config.source_baseline;
  invariant(baseline&&baseline.product_count>0&&baseline.variant_count>0,"Jon's source baseline missing");
  const rawVariants=snapshot.products.reduce((count,product)=>count+(Array.isArray(product.variants)?product.variants.length:0),0);
  const productRatio=snapshot.products.length/baseline.product_count,variantRatio=sourceVariants.length/baseline.variant_count,ratio=Math.min(productRatio,variantRatio);
  const evidence={baseline_products:baseline.product_count,baseline_variants:baseline.variant_count,product_count:snapshot.products.length,raw_variant_count:rawVariants,normalised_variant_count:sourceVariants.length,product_ratio:productRatio,variant_ratio:variantRatio,observed_ratio:ratio,minimum_ratio:baseline.minimum_count_ratio,genuine_collapse_ratio:baseline.genuine_collapse_ratio};
  if(!snapshot.source_diagnostic?.pagination_completed||snapshot.products.length===0||rawVariants===0||sourceVariants.length===0)return{result:"BLOCK",code:"SOURCE_INCOMPLETE",...evidence};
  if(ratio<baseline.genuine_collapse_ratio)return{result:"BLOCK",code:"GENUINE_SOURCE_COLLAPSE",...evidence};
  if(ratio<baseline.minimum_count_ratio)return{result:"BLOCK",code:"SOURCE_DEGRADED",...evidence};
  return{result:"PASS",code:null,...evidence};
}
function diagnosticName(argv,env=process.env){
  const target=argv.find(value=>value.startsWith("--target="))?.slice(9)||"unknown";
  const mode=argv.find(value=>value.startsWith("--mode="))?.slice(7)||"startup";
  const phase=String(env.JONS_REFRESH_PHASE||mode).replace(/[^a-z0-9_-]+/gi,"-").toLowerCase();
  return`${target}-${phase}-diagnostic.json`;
}
function diagnosticTemplate(argv,env=process.env){
  let commit=env.GITHUB_SHA||null;try{commit||=git("rev-parse","HEAD")}catch{}
  return{
    schema_version:1,
    timestamp:new Date().toISOString(),
    result:"STARTED",
    workflow_run_context:{repository:env.GITHUB_REPOSITORY||"SupplementScout/supplementscout",run_id:env.GITHUB_RUN_ID||null,run_attempt:env.GITHUB_RUN_ATTEMPT||null,actor:env.GITHUB_ACTOR||null,event_name:env.GITHUB_EVENT_NAME||"local",ref:env.GITHUB_REF||null,actions:env.GITHUB_ACTIONS==="true"},
    trigger_type:env.JONS_REFRESH_TRIGGER_TYPE||env.GITHUB_EVENT_NAME||"local",
    commit,
    source:{url:new URL("/products.json",config.store_url).href,type:"SHOPIFY_PRODUCTS_JSON",http_status:null,content_type:null,bytes_received:0,pages_fetched:0,pagination_completed:false,product_count:0,raw_variant_count:0,normalised_count:0,baseline_product_count:config.source_baseline.product_count,baseline_variant_count:config.source_baseline.variant_count,product_ratio:0,variant_ratio:0,ratio:0,minimum_ratio:config.source_baseline.minimum_count_ratio,genuine_collapse_ratio:config.source_baseline.genuine_collapse_ratio,request_headers:null,redirect_policy:null,retries:0},
    approved_mapping_count:0,approved_offer_count:0,mappings_matched:0,mappings_missing:0,guard_results:[],
    validator_result:"NOT_RUN",approver_result:"NOT_RUN",executor_result:"NOT_RUN",
    failure_stage:null,error_code:null,error_message:null,
    database_writes_attempted:0,database_writes_completed:0,
    business_writes_completed:0,control_writes_completed:0,approvals_created:0,approvals_consumed:0,recovery_calls:0,
  };
}
function writeDiagnostic(name,diagnostic,outDir=OUT){fs.mkdirSync(outDir,{recursive:true});fs.writeFileSync(path.join(outDir,name),`${JSON.stringify(diagnostic,null,2)}\n`)}
function applySourceDiagnostic(diagnostic,snapshot,sourceVariants,health){
  const source=snapshot.source_diagnostic||{};
  Object.assign(diagnostic.source,{http_status:source.final_http_status,content_type:source.final_content_type,bytes_received:source.bytes_received||0,pages_fetched:source.pages_fetched||0,pagination_completed:Boolean(source.pagination_completed),product_count:snapshot.products.length,raw_variant_count:health.raw_variant_count,normalised_count:sourceVariants.length,product_ratio:health.product_ratio,variant_ratio:health.variant_ratio,ratio:health.observed_ratio,request_headers:source.request_headers||null,redirect_policy:source.redirect_policy||null,retries:source.retry_count||0,pages:source.pages||[]});
}
async function all(client,table,columns,filter){const out=[];for(let from=0;;from+=1000){let query=client.from(table).select(columns).range(from,from+999);if(filter)query=filter(query);const{data,error}=await query;if(error)throw error;out.push(...(data||[]));if(!data||data.length<1000)return out}}
function money(value){return value==null?null:Number(value).toFixed(2)}
function timestamp(value){return value instanceof Date?value.toISOString():value}
function executionRow(row){return{offer_id:row.offer_id,retailer_product_id:row.retailer_product_id,external_product_id:row.external_product_id,external_variant_id:row.external_variant_id,action:row.action,changed_fields:row.changed_fields,source_captured_at:row.source_captured_at,expected_deltas:row.expected_deltas,atomic_plan:row.atomic_plan}}
function sumDeltas(rows){const out={row_count_deltas:{...ZERO_ROWS},logical_field_deltas:{...ZERO_LOGICAL}};for(const row of rows){for(const key of Object.keys(out.row_count_deltas))out.row_count_deltas[key]+=Number(row.expected_deltas.row_count_deltas[key]);for(const key of Object.keys(out.logical_field_deltas))out.logical_field_deltas[key]+=Number(row.expected_deltas.logical_field_deltas[key])}return out}

async function readState(target){
  const spec=TARGETS[target],url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;let retailers,products,variants,mappings,offers,historyCount;
  if(url&&key&&new URL(url).hostname.split(".")[0]===spec.ref){const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});[retailers,products,variants,mappings,offers,historyCount]=await Promise.all([
      all(client,"retailers","id,name,slug,website",q=>q.eq("id",10)),all(client,"products","id,name,is_active,merged_into_product_id,product_format"),all(client,"product_variants","id,product_id,variant_key,display_name,flavour_code,flavour_label,size_value,size_unit,pack_count,product_format,is_active,is_default"),all(client,"retailer_products","id,retailer_id,product_id,product_variant_id,external_product_id,external_variant_id,external_sku,external_options,external_name,external_slug,external_gtin,external_url,match_method,match_confidence,updated_at",q=>q.eq("retailer_id",10)),all(client,"offers","id,product_id,retailer_id,product_variant_id,retailer_product_id,price,shipping_cost,total_price,in_stock,url,last_checked_at",q=>q.eq("retailer_id",10)),readPostgrestPriceHistoryCount(client)]);
  }else{invariant(target==="staging"&&!process.env.GITHUB_ACTIONS,"read-only Supabase target mismatch");const values=loadEnvFile(path.join(ROOT,".env.staging.audit.local")),connection=Object.entries(values).find(([name])=>name.endsWith("_DATABASE_URL"))?.[1];invariant(connection,"staging audit credential missing");const client=new Client(postgresClientConfig({connectionString:connection,applicationName:"jons-offer-refresh-staging-read",defaultReadOnly:true}));await client.connect();try{await client.query("begin read only");[retailers,products,variants,mappings,offers,historyCount]=await Promise.all([
        client.query("select id,name,slug,website from public.retailers where id=10").then(r=>r.rows),client.query("select id,name,is_active,merged_into_product_id,product_format from public.products").then(r=>r.rows),client.query("select id,product_id,variant_key,display_name,flavour_code,flavour_label,size_value,size_unit,pack_count,product_format,is_active,is_default from public.product_variants").then(r=>r.rows),client.query("select id,retailer_id,product_id,product_variant_id,external_product_id,external_variant_id,external_sku,external_options,external_name,external_slug,external_gtin,external_url,match_method,match_confidence,to_char(updated_at at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') updated_at from public.retailer_products where retailer_id=10").then(r=>r.rows),client.query("select id,product_id,retailer_id,product_variant_id,retailer_product_id,price,shipping_cost,total_price,in_stock,url,to_char(last_checked_at at time zone 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"') last_checked_at from public.offers where retailer_id=10").then(r=>r.rows),readPostgresPriceHistoryCount(client)]);await client.query("rollback")}finally{await client.end()}}
  invariant(retailers.length===1&&retailers[0].slug==="jon-s-supplements"&&retailers[0].website==="https://jonssupplements.co.uk","Jon's retailer mismatch");
  invariant(mappings.length===506&&offers.length===506,"Jon's approved scope must be 506/506");
  const productBy=new Map(products.map(row=>[String(row.id),row])),variantBy=new Map(variants.map(row=>[String(row.id),row])),offerByMapping=new Map(offers.map(row=>[String(row.retailer_product_id),row]));
  const records=mappings.map(mapping=>{const offer=offerByMapping.get(String(mapping.id)),product=productBy.get(String(mapping.product_id)),variant=variantBy.get(String(mapping.product_variant_id));invariant(offer&&product&&variant&&product.is_active&&!product.merged_into_product_id&&variant.is_active,"inactive or missing approved mapping state");return{product,variant,retailer:retailers[0],mapping,offer}}).sort((a,b)=>Number(a.offer.id)-Number(b.offer.id));
  invariant(new Set(records.map(row=>String(row.mapping.external_variant_id))).size===506,"duplicate approved external variant identity");
  return{records,counts:{products:products.length,variants:variants.length,mappings:mappings.length,offers:offers.length,history:historyCount}};
}

function sourceFor(record,sourceByVariant){const source=sourceByVariant.get(String(record.mapping.external_variant_id));invariant(source,"missing mapped Shopify variant");invariant(String(source.external_product_id)===String(record.mapping.external_product_id),"Shopify product relationship drift");const url=new URL(`/products/${source.product_handle}`,config.store_url);url.searchParams.set("variant",String(source.external_variant_id));return{...source,url:url.href,total_price:(Number(source.price)+Number(source.shipping_cost||0)).toFixed(2)}}
function targetFor(record){return{offer_id:String(record.offer.id),retailer_product_id:String(record.mapping.id),external_product_id:String(record.mapping.external_product_id),external_variant_id:String(record.mapping.external_variant_id),external_sku:record.mapping.external_sku||null,price:money(record.offer.price),shipping_cost:money(record.offer.shipping_cost),total_price:money(record.offer.total_price),in_stock:Boolean(record.offer.in_stock),url:record.offer.url,external_url:record.mapping.external_url,last_checked_at:timestamp(record.offer.last_checked_at)}}
function verificationRecord(record,source,snapshotFingerprint,capturedAt){const mapping={...record.mapping};delete mapping.updated_at;return{source_snapshot_sha256:snapshotFingerprint,source_captured_at:capturedAt,source:{external_product_id:String(source.external_product_id),external_variant_id:String(source.external_variant_id),price:money(source.price),in_stock:Boolean(source.in_stock),url:source.url},target:{product:{...record.product,id:String(record.product.id),merged_into_product_id:record.product.merged_into_product_id==null?null:String(record.product.merged_into_product_id)},retailer:{...record.retailer,id:String(record.retailer.id)},product_variant:{...record.variant,id:String(record.variant.id),product_id:String(record.variant.product_id),size_value:record.variant.size_value==null?null:String(record.variant.size_value),pack_count:record.variant.pack_count==null?null:String(record.variant.pack_count)},retailer_product:{...mapping,id:String(mapping.id),retailer_id:String(mapping.retailer_id),product_id:String(mapping.product_id),product_variant_id:String(mapping.product_variant_id),match_confidence:mapping.match_confidence==null?null:String(mapping.match_confidence)},offer:{...record.offer,id:String(record.offer.id),product_id:String(record.offer.product_id),retailer_id:String(record.offer.retailer_id),product_variant_id:String(record.offer.product_variant_id),retailer_product_id:String(record.offer.retailer_product_id),price:money(record.offer.price),shipping_cost:money(record.offer.shipping_cost),total_price:money(record.offer.total_price),last_checked_at:timestamp(record.offer.last_checked_at)}}}}
function classificationDiagnostic(classification){
  const rows=Array.isArray(classification.rows)?classification.rows:[];
  const quarantined=Array.isArray(classification.quarantined_rows)?classification.quarantined_rows:[];
  return{
    state:classification.state,
    reason:classification.reason||null,
    scope:classification.guard_evidence||null,
    action_counts:rows.reduce((counts,row)=>({...counts,[row.action]:(counts[row.action]||0)+1}),{}),
    changed_row_ids:rows.filter(row=>row.action!=="VERIFY_NO_CHANGE").map(row=>String(row.offer_id)),
    changed_rows:rows.filter(row=>row.action!=="VERIFY_NO_CHANGE").map(row=>({offer_id:String(row.offer_id),retailer_product_id:String(row.retailer_product_id),external_product_id:String(row.external_product_id),external_variant_id:String(row.external_variant_id),action:row.action,changed_fields:row.changed_fields})),
    quarantined_rows:quarantined.map(row=>({offer_id:String(row.offer_id),retailer_product_id:String(row.retailer_product_id),external_product_id:String(row.external_product_id),external_variant_id:String(row.external_variant_id),action:row.action,reason:row.reason,changed_fields:row.changed_fields})),
  };
}

function selectReviewedClassificationRows(classification,reviewed){
  if(reviewed.manifest?.kind==="jons-existing-offer-1-price-change-reviewed-manifest"){
    invariant((classification.state==="DRY_RUN_READY"||classification.reason==="MASS_OOS")&&classification.rows.length===506,
      "reviewed price execution requires an exact full-scope ready or MASS_OOS classification");
    const expectedIdentity=new Set(reviewed.reviewed_rows.map(row=>`${row.external_product_id}:${row.external_variant_id}`));
    const changed=classification.rows.filter(row=>row.action!=="VERIFY_NO_CHANGE");
    const approved=changed.filter(row=>row.offer_id==="1098");
    invariant(approved.length===1&&approved[0].retailer_product_id==="1284"
      &&approved[0].external_product_id==="10074965508434"
      &&approved[0].external_variant_id==="50781523575122"
      &&approved[0].action==="UPDATE_PRICE"
      &&approved[0].target.price==="27.95"&&approved[0].source.price==="9.99"
      &&approved[0].target.in_stock===true&&approved[0].source.in_stock===true
      &&expectedIdentity.has(`${approved[0].external_product_id}:${approved[0].external_variant_id}`),
    "live price changes differ from the exact owner-approved offer 1098 scope");
    return approved;
  }
  invariant(classification.reason==="MASS_OOS"&&classification.rows.length===506,
    "reviewed execution requires an exact full-scope MASS_OOS block");
  const expected=reviewed.reviewed_rows.map(row=>`${row.external_product_id}:${row.external_variant_id}:${row.action}`).sort();
  const expectedIdentity=new Set(reviewed.reviewed_rows.map(row=>`${row.external_product_id}:${row.external_variant_id}`));
  const selected=classification.rows.filter(row=>expectedIdentity.has(`${row.external_product_id}:${row.external_variant_id}`));
  const stable=selected.map(row=>`${row.external_product_id}:${row.external_variant_id}:${row.action}`).sort();
  invariant(JSON.stringify(stable)===JSON.stringify(expected),
    "live reviewed rows differ from the exact owner-approved scope");
  const unapprovedNewOos=classification.rows.filter(row=>row.target.in_stock===true
    && row.source.in_stock===false
    && !expectedIdentity.has(`${row.external_product_id}:${row.external_variant_id}`));
  invariant(unapprovedNewOos.length===0,
    "a new OOS transition exists outside the owner-approved scope");
  return selected;
}

function guardrailsFor(rows,sourceProducts,policyFingerprint=rows[0]?.policy_fingerprint){invariant(/^[0-9a-f]{64}$/.test(String(policyFingerprint||"")),"policy fingerprint is required");const changed=rows.filter(row=>row.action!=="VERIFY_NO_CHANGE"),newOos=rows.filter(row=>row.atomic_plan.expected_state.offer.in_stock&&!row.atomic_plan.offer.values.in_stock),currentOos=rows.filter(row=>!row.atomic_plan.offer.values.in_stock),previousOos=rows.filter(row=>!row.atomic_plan.expected_state.offer.in_stock),price=rows.filter(row=>row.changed_fields.price),priceAnomalies=price.filter(row=>{const oldPrice=Number(row.atomic_plan.expected_state.offer.price),newPrice=Number(row.atomic_plan.offer.values.price),absolute=Math.abs(newPrice-oldPrice),ratio=absolute/Math.max(0.01,oldPrice);return absolute>=Number(config.guardrails.per_row_price_hard_block_absolute_gbp)||ratio>=Number(config.guardrails.per_row_price_hard_block_ratio)});return{schema_version:1,policy_fingerprint:policyFingerprint,source_product_count:sourceProducts,previous_source_product_count:config.source_baseline.product_count,required_source_rows:rows.length,matched_source_rows:rows.length,new_oos_count:newOos.length,total_oos_count:currentOos.length,previous_oos_count:previousOos.length,changed_row_count:changed.length,price_changed_row_count:price.length,price_anomaly_count:priceAnomalies.length,limits:{minimum_source_count_ratio:String(config.guardrails.full_snapshot_minimum_source_count_ratio),maximum_new_oos_count:String(config.guardrails.mass_oos_block_count-1),maximum_oos_increase_ratio:String(config.guardrails.maximum_oos_increase_percentage_points),maximum_total_oos_ratio:String(config.guardrails.maximum_total_oos_ratio),maximum_changed_record_ratio:String(config.guardrails.maximum_changed_record_ratio),mass_price_change_ratio:String(config.guardrails.mass_price_change_block_ratio),price_anomaly_ratio:String(config.guardrails.per_row_price_hard_block_ratio),price_anomaly_absolute_gbp:String(config.guardrails.per_row_price_hard_block_absolute_gbp)},result:"PASS"}}

function partitionExecutionRows(rows,maximumRows=50){
  invariant(Number.isInteger(maximumRows)&&maximumRows>0,"maximum rows must be a positive integer");
  if(rows.length<=maximumRows)return[[...rows].sort((left,right)=>Number(left.offer_id)-Number(right.offer_id))];
  const bucketCount=Math.ceil(rows.length/maximumRows),buckets=Array.from({length:bucketCount},()=>[]),stats=Array.from({length:bucketCount},()=>({newOos:0,currentOos:0,price:0,changed:0}));
  const flags=row=>({newOos:Boolean(row.atomic_plan.expected_state.offer.in_stock&&!row.atomic_plan.offer.values.in_stock),currentOos:!row.atomic_plan.offer.values.in_stock,price:Boolean(row.changed_fields.price),changed:row.action!=="VERIFY_NO_CHANGE"});
  const ordered=[...rows].sort((left,right)=>{const a=flags(left),b=flags(right),score=(value)=>(value.newOos?16:0)+(value.price?8:0)+(value.currentOos?4:0)+(value.changed?2:0);return score(b)-score(a)||Number(left.offer_id)-Number(right.offer_id)});
  for(const row of ordered){
    const rowFlags=flags(row),candidates=buckets.map((bucket,index)=>({bucket,index})).filter(({bucket})=>bucket.length<maximumRows);
    candidates.sort((left,right)=>{
      const a=stats[left.index],b=stats[right.index];
      for(const key of ["newOos","currentOos","price","changed"]){if(rowFlags[key]&&a[key]!==b[key])return a[key]-b[key]}
      return left.bucket.length-right.bucket.length||left.index-right.index;
    });
    const chosen=candidates[0];invariant(chosen,"unable to partition execution rows");chosen.bucket.push(row);
    for(const key of ["newOos","currentOos","price","changed"])if(rowFlags[key])stats[chosen.index][key]+=1;
  }
  for(const bucket of buckets)bucket.sort((left,right)=>Number(left.offer_id)-Number(right.offer_id));
  invariant(buckets.every(bucket=>bucket.length>0&&bucket.length<=maximumRows)&&buckets.reduce((sum,bucket)=>sum+bucket.length,0)===rows.length,"invalid execution row partition");
  return buckets;
}

function partitionIsolatedExecutionRows(rows,maximumRows=50,maximumChildren=20){
  invariant(Number.isInteger(maximumRows)&&maximumRows>=12,"isolated maximum rows must be at least 12");
  const newOos=rows.filter(row=>row.action!=="VERIFY_NO_CHANGE"&&row.target.in_stock===true&&row.source.in_stock===false);
  const otherChanged=rows.filter(row=>row.action!=="VERIFY_NO_CHANGE"&&!newOos.includes(row));
  const unchangedOos=rows.filter(row=>row.action==="VERIFY_NO_CHANGE"&&row.source.in_stock===false);
  const unchangedAvailable=rows.filter(row=>row.action==="VERIFY_NO_CHANGE"&&row.source.in_stock===true);
  const sensitive=[];
  for(let index=0;index<newOos.length;index+=3)sensitive.push(newOos.slice(index,index+3));
  if(!sensitive.length&&otherChanged.length)sensitive.push([]);
  for(const row of otherChanged){
    const rowChangesPrice=Boolean(row.changed_fields.price);
    let bucket=sensitive.find(candidate=>candidate.length<12&&(!rowChangesPrice||candidate.filter(item=>item.changed_fields.price).length<9));
    if(!bucket){bucket=[];sensitive.push(bucket)}
    bucket.push(row);
  }
  const available=[...unchangedAvailable];
  for(const bucket of sensitive){
    const currentOos=bucket.filter(row=>row.source.in_stock===false).length;
    const priceChanges=bucket.filter(row=>row.changed_fields.price).length;
    const requiredForChangeRatio=bucket.length*3;
    const requiredForOosRatio=Math.max(0,Math.ceil(currentOos/0.35)-currentOos);
    const requiredForPriceRatio=Math.max(0,priceChanges*5+1-bucket.length);
    const required=Math.max(requiredForChangeRatio,requiredForOosRatio,requiredForPriceRatio);
    invariant(available.length>=required,"not enough unchanged available rows to isolate safe changes");
    bucket.push(...available.splice(0,required));
  }
  const batches=[...sensitive];
  const remaining=[];
  const chooseCandidate=(rowIsOos)=>{
    const candidates=sensitive.filter(bucket=>bucket.length<maximumRows&&(!rowIsOos||(bucket.filter(item=>item.source.in_stock===false).length+1)/(bucket.length+1)<=config.guardrails.maximum_total_oos_ratio));
    candidates.sort((left,right)=>left.length-right.length||Number(left[0]?.offer_id||0)-Number(right[0]?.offer_id||0));
    return candidates[0]||null;
  };
  const pendingAvailable=[...available];
  for(const row of unchangedOos){
    let candidate=chooseCandidate(true);
    while(!candidate&&pendingAvailable.length){
      const support=chooseCandidate(false);
      if(!support)break;
      support.push(pendingAvailable.shift());
      candidate=chooseCandidate(true);
    }
    if(candidate)candidate.push(row);else remaining.push(row);
  }
  for(const row of pendingAvailable){const candidate=chooseCandidate(false);if(candidate)candidate.push(row);else remaining.push(row)}
  if(remaining.length)batches.push(...partitionExecutionRows(remaining,maximumRows));
  if(!batches.length&&rows.length)batches.push([...rows]);
  invariant(batches.length>0&&batches.length<=maximumChildren,"isolated execution exceeds the maximum child count");
  invariant(batches.every(batch=>batch.length>0&&batch.length<=maximumRows),"invalid isolated execution batch size");
  invariant(batches.reduce((sum,batch)=>sum+batch.length,0)===rows.length,"isolated execution rows do not reconcile");
  for(const batch of batches){
    const guard=guardrailsFor(batch,config.source_baseline.product_count,batch[0]?.policy_fingerprint);
    invariant(guard.new_oos_count<=Number(guard.limits.maximum_new_oos_count),"isolated batch exceeds new OOS limit");
    invariant(guard.changed_row_count/batch.length<=config.guardrails.maximum_changed_record_ratio,"isolated batch exceeds change ratio");
    invariant(guard.price_changed_row_count/batch.length<config.guardrails.mass_price_change_block_ratio,"isolated batch exceeds price-change ratio");
    invariant(guard.total_oos_count/batch.length<=config.guardrails.maximum_total_oos_ratio,"isolated batch exceeds OOS ratio");
  }
  return batches.map(batch=>batch.sort((left,right)=>Number(left.offer_id)-Number(right.offer_id)));
}

function mappedOfferSourceFingerprint(records,sourceVariants,isolatedMissingVariantIds=new Set()){
  const byVariant=new Map(sourceVariants.map(row=>[String(row.external_variant_id),row]));
  return canonicalHash(records.map(record=>{
    const source=byVariant.get(String(record.mapping.external_variant_id));
    if(!source){invariant(isolatedMissingVariantIds.has(String(record.mapping.external_variant_id)),"mapped source fingerprint is missing a variant");return{offer_id:String(record.offer.id),external_product_id:String(record.mapping.external_product_id),external_variant_id:String(record.mapping.external_variant_id),source_absent:true}}
    return{offer_id:String(record.offer.id),external_product_id:String(source.external_product_id),external_variant_id:String(source.external_variant_id),product_handle:source.product_handle,price:money(source.price),in_stock:source.in_stock??null,...(confirmedPricePolicyFor({id:10,slug:config.retailer_slug})?{shipping_cost:money(source.shipping_cost)}:{})};
  }).sort((left,right)=>Number(left.offer_id)-Number(right.offer_id)));
}

async function confirmAggregateSource(state,firstSourceFingerprint,diagnostic,isolatedMissingVariantIds=new Set()){
  const capturedAt=sourceCaptureTimestamp();
  const snapshot=await readShopifySnapshot({storeUrl:config.store_url,marketCountry:"GB",noCache:true,capturedAt,timeoutMs:config.source_fetch.timeout_ms,maximumPages:config.source_fetch.maximum_pages,maximumAttempts:config.source_fetch.maximum_attempts,retryBaseDelayMs:config.source_fetch.retry_base_delay_ms,userAgent:config.source_fetch.user_agent});
  const raw=projectShopifyVariants(snapshot,{shippingCost:"3.99"});
  const health=sourceHealth(snapshot,raw);
  invariant(health.result==="PASS","second Jon's source capture failed health checks");
  const reconciled=reconcileReviewedMissingVariants(state.records,raw,loadReviewedMissingVariantManifest(),{isolateUnsafe:isolatedMissingVariantIds.size>0});
  const secondFingerprint=mappedOfferSourceFingerprint(state.records,reconciled.sourceVariants,isolatedMissingVariantIds);
  invariant(secondFingerprint===firstSourceFingerprint,"Jon's mapped offers changed between confirmation captures");
  if(diagnostic)diagnostic.aggregate_confirmation={result:"PASS",first_mapped_fingerprint:firstSourceFingerprint,second_mapped_fingerprint:secondFingerprint,second_source_fingerprint:snapshot.semantic_source_fingerprint,second_captured_at:capturedAt};
  return{snapshot,sourceVariants:reconciled.sourceVariants,mappedFingerprint:secondFingerprint,capturedAt};
}

async function buildRun(target,state,diagnostic=null,reviewed=null,isolateUnsafe=false){
  const spec=TARGETS[target],capturedAt=sourceCaptureTimestamp();
  let snapshot;
  try{
    snapshot=await readShopifySnapshot({storeUrl:config.store_url,marketCountry:"GB",noCache:true,capturedAt,timeoutMs:config.source_fetch.timeout_ms,maximumPages:config.source_fetch.maximum_pages,maximumAttempts:config.source_fetch.maximum_attempts,retryBaseDelayMs:config.source_fetch.retry_base_delay_ms,userAgent:config.source_fetch.user_agent});
  }catch(error){
    if(diagnostic&&error.diagnostic)Object.assign(diagnostic.source,{http_status:error.diagnostic.final_http_status,content_type:error.diagnostic.final_content_type,bytes_received:error.diagnostic.bytes_received||0,pages_fetched:error.diagnostic.pages_fetched||0,pagination_completed:Boolean(error.diagnostic.pagination_completed),request_headers:error.diagnostic.request_headers||null,redirect_policy:error.diagnostic.redirect_policy||null,retries:error.diagnostic.retry_count||0,pages:error.diagnostic.pages||[]});
    throw new RefreshError(error.code||"SOURCE_UNAVAILABLE",error.message,"SOURCE_FETCH",{source_diagnostic:error.diagnostic||null});
  }
  const sourceVariants=projectShopifyVariants(snapshot,{shippingCost:"3.99"}),health=sourceHealth(snapshot,sourceVariants);
  if(diagnostic){applySourceDiagnostic(diagnostic,snapshot,sourceVariants,health);diagnostic.guard_results.push({guard:"SOURCE_HEALTH",result:health.result,code:health.code,product_ratio:health.product_ratio,variant_ratio:health.variant_ratio,threshold:health.minimum_ratio,genuine_collapse_threshold:health.genuine_collapse_ratio})}
  if(health.result!=="PASS")throw new RefreshError(health.code,`Jon's source guard blocked: ${health.code}`,"SOURCE_GUARD",health);
  invariant(new Set(sourceVariants.map(row=>String(row.external_variant_id))).size===sourceVariants.length,"duplicate source identity");
  const duplicateSku=new Map();for(const row of sourceVariants)if(row.external_sku)duplicateSku.set(row.external_sku,(duplicateSku.get(row.external_sku)||0)+1);
  const targets=state.records.map(targetFor),targetByVariant=new Map(targets.map(row=>[row.external_variant_id,row]));for(const row of sourceVariants){const targetRow=targetByVariant.get(String(row.external_variant_id));if(targetRow&&targetRow.external_sku===null&&row.external_sku&&duplicateSku.get(row.external_sku)>1)row.external_sku=null}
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
  const missingReconciliation=reconcileReviewedMissingVariants(state.records,sourceVariants,loadReviewedMissingVariantManifest(),{isolateUnsafe:isolateUnsafe&&!reviewed});
  const effectiveSourceVariants=missingReconciliation.sourceVariants;
  const isolatedMissingVariantIds=new Set(missingReconciliation.unreviewed_missing.map(row=>row.external_variant_id));
  if(diagnostic)diagnostic.guard_results.push({guard:"REVIEWED_MISSING_VARIANTS",result:isolatedMissingVariantIds.size?"PASS_WITH_REVIEW":"PASS",manifest_sha256:missingReconciliation.manifest_sha256,reviewed_missing:missingReconciliation.reviewed_missing,isolated_unreviewed_missing:missingReconciliation.unreviewed_missing});
  const retailer={id:10,slug:config.retailer_slug};
  const ordinaryPricePolicy=isolateUnsafe&&!reviewed?confirmedPricePolicyFor(retailer,target):null;
  const policy={...config.guardrails,required_matched_offers:506,store_url:config.store_url,
    ...(ordinaryPricePolicy?{per_row_price_hard_block_ratio:Math.min(config.guardrails.per_row_price_hard_block_ratio,ordinaryPricePolicy.maximum_relative_change_basis_points/10000)}:{})};
  const reviewedPriceAnomalyOfferIds=reviewed?.manifest.kind==="jons-existing-offer-1-price-change-reviewed-manifest"?reviewed.manifest.immutable_scope_offer_ids:[];
  let classification=classifyExistingOffers({targets,sourceVariants:effectiveSourceVariants,policy,guardScope:{name:"JONS_FULL_506",retailer:"Jon's Supplements"},sourceCapturedAt:capturedAt,now:new Date(capturedAt),sourceProductCount:snapshot.products.length,previousSourceProductCount:config.source_baseline.product_count,reviewedPriceAnomalyOfferIds,quarantineUnsafeRows:isolateUnsafe&&!reviewed});
  let automaticPriceConfirmation=null;
  let reviewedRows=null;
  if(reviewed){
    try{reviewedRows=selectReviewedClassificationRows(classification,reviewed)}catch(error){
      throw new RefreshError("REVIEWED_MANIFEST_DRIFT",error.message,"REVIEWED_CONTRACT",{classifier_reason:classification.reason||null,reviewed_manifest_sha256:reviewed.sha256,reviewed_source_fingerprint:reviewed.manifest.source_capture_sha256,live_source_fingerprint:snapshot.semantic_source_fingerprint});
    }
    if(!reviewed.scoped&&!reviewed.mapped&&snapshot.semantic_source_fingerprint!==reviewed.manifest.source_capture_sha256){
      throw new RefreshError("REVIEWED_MANIFEST_DRIFT","live Jon's source fingerprint differs from reviewed manifest","REVIEWED_CONTRACT",{reviewed_manifest_sha256:reviewed.sha256,reviewed_source_fingerprint:reviewed.manifest.source_capture_sha256,live_source_fingerprint:snapshot.semantic_source_fingerprint});
    }
  }else if(isolateUnsafe){
    const aggregateReasons=new Set(["MASS_OOS","MASS_CHANGE","MASS_PRICE"]);
    const accepted=classification.state==="DRY_RUN_READY"||classification.state==="DRY_RUN_READY_WITH_REVIEW"||aggregateReasons.has(classification.reason);
    if(!accepted||!Array.isArray(classification.rows)||classification.rows.length<1)throw new RefreshError(classification.reason||"CLASSIFIER_BLOCKED","isolated Jon's classifier blocked","CLASSIFIER",{...(classification.detail||{}),guard_evidence:classification.guard_evidence||null});
    const hardPriceOfferIds=(classification.quarantined_rows||[]).filter(row=>row.reason==="HARD_PRICE_ANOMALY").map(row=>String(row.offer_id)).sort((a,b)=>Number(a)-Number(b));
    const ordinaryPriceOfferIds=ordinaryPricePolicy?ordinaryPriceOnlyOfferIds(classification,ordinaryPricePolicy,state.records):[];
    const needsConfirmation=aggregateReasons.has(classification.reason)||Boolean(ordinaryPricePolicy?ordinaryPriceOfferIds.length:hardPriceOfferIds.length);
    let seasonal;
    if(ordinaryPricePolicy&&confirmedSeasonalPricesAllowed(retailer,target)&&process.env.RETAILER_REFRESH_PHASE!=="idempotency"){
      const held=(classification.quarantined_rows||[]).filter(row=>row.reason==="HARD_PRICE_ANOMALY"&&row.target&&row.source?.in_stock===true
        &&Math.abs(Number(row.source.price)-Number(row.target.price))*100<ordinaryPricePolicy.maximum_absolute_change_pence);
      try{
        seasonal=await prepareSeasonalPriceConfirmation({snapshot,rows:held,retailerId:retailer.id,needsConfirmation,nativeIdentity:true,
          readQuotes:(capture,rows)=>readShopifySeasonalQuotes(capture,rows,{userAgent:config.source_fetch.user_agent}),
          readHistory:callback=>roleCall(target,"validator",true,callback).then(({result})=>result),
        });
        if(diagnostic&&seasonal?.anchors?.length===0)diagnostic.seasonal_price_history={result:"PASS",qualified:[]};
      }catch(error){
        if(diagnostic)diagnostic.seasonal_price_history={result:"FAIL",code:error.code||"SEASONAL_PRICE_EVIDENCE_FAILED"};
      }
    }
    if(needsConfirmation||seasonal?.anchors?.length){
      const beforeSeasonal=classification;
      try{
        const firstMappedFingerprint=mappedOfferSourceFingerprint(state.records,effectiveSourceVariants,isolatedMissingVariantIds);
        const confirmation=await confirmAggregateSource(state,firstMappedFingerprint,diagnostic,isolatedMissingVariantIds);
        let seasonalEvidence=[];
        if(seasonal){
          try{
            const {witnesses,evidence}=await confirmSeasonalPrices(seasonal,confirmation.snapshot,confirmation.sourceVariants);
            seasonalEvidence=evidence;
            if(diagnostic){
              diagnostic.seasonal_price_witnesses=witnesses;
              diagnostic.seasonal_price_history={result:"PASS",qualified:evidence};
            }
          }catch(error){
            if(diagnostic)diagnostic.seasonal_price_history={result:"FAIL",code:error.code||"SEASONAL_PRICE_EVIDENCE_FAILED"};
          }
        }
        const priceIds=seasonalEvidence.length?confirmedPriceOnlyOfferIds(classification,ordinaryPricePolicy,state.records,seasonalEvidence):ordinaryPriceOfferIds;
        const reviewedHardPriceIds=ordinaryPricePolicy?hardPriceOfferIds.filter(id=>priceIds.includes(id)):hardPriceOfferIds;
        if(reviewedHardPriceIds.length){
          classification=classifyExistingOffers({targets,sourceVariants:confirmation.sourceVariants,policy,guardScope:{name:"JONS_FULL_506",retailer:"Jon's Supplements"},sourceCapturedAt:capturedAt,now:new Date(capturedAt),sourceProductCount:confirmation.snapshot.products.length,previousSourceProductCount:config.source_baseline.product_count,reviewedPriceAnomalyOfferIds:reviewedHardPriceIds,quarantineUnsafeRows:true});
          const confirmedObserved=new Set((classification.rows||[]).filter(row=>row.changed_fields.price&&reviewedHardPriceIds.includes(String(row.offer_id))).map(row=>String(row.offer_id)));
          invariant(confirmedObserved.size===reviewedHardPriceIds.length,"confirmed Jon's price scope changed during reclassification");
        }
        if(ordinaryPricePolicy){
          invariant(JSON.stringify(confirmedPriceOnlyOfferIds(classification,ordinaryPricePolicy,state.records,seasonalEvidence))===JSON.stringify(priceIds),"confirmed Jon's price eligibility drift");
          if(priceIds.length)automaticPriceConfirmation={kind:"retailer-two-capture-price-confirmation-v3",retailer_id:"10",retailer_slug:config.retailer_slug,policy_fingerprint:ordinaryPricePolicy.policy_fingerprint,first_source_fingerprint:snapshot.semantic_source_fingerprint,second_source_fingerprint:confirmation.snapshot.semantic_source_fingerprint,first_mapped_fingerprint:firstMappedFingerprint,second_mapped_fingerprint:confirmation.mappedFingerprint,second_captured_at:confirmation.capturedAt,confirmed_offer_ids:priceIds};
          const confirmedSeasonal=seasonalEvidence.filter(row=>priceIds.includes(row.offer_id));
          if(confirmedSeasonal.length)automaticPriceConfirmation.seasonal_price_evidence=confirmedSeasonal;
          if(aggregateReasons.has(classification.reason))classification=isolateAggregateRiskRows(classification,{confirmedPriceOfferIds:priceIds,confirmedPricePolicy:ordinaryPricePolicy,seasonalPriceEvidence:seasonalEvidence});
        }else if(hardPriceOfferIds.length){
          automaticPriceConfirmation={kind:"jons-two-capture-price-confirmation-v1",first_source_fingerprint:snapshot.semantic_source_fingerprint,second_source_fingerprint:confirmation.snapshot.semantic_source_fingerprint,first_mapped_fingerprint:firstMappedFingerprint,second_mapped_fingerprint:confirmation.mappedFingerprint,second_captured_at:confirmation.capturedAt,confirmed_offer_ids:hardPriceOfferIds};
        }
      }catch(error){
        if(needsConfirmation)throw error;
        classification=beforeSeasonal;
        automaticPriceConfirmation=null;
        if(diagnostic)diagnostic.seasonal_price_history={result:"FAIL",code:error.code||"SEASONAL_PRICE_EVIDENCE_FAILED"};
      }
    }
  }else if(classification.state!=="DRY_RUN_READY"||classification.rows.length!==506)throw new RefreshError(classification.reason||"CLASSIFIER_BLOCKED","full Jon's classifier blocked","CLASSIFIER",{...(classification.detail||{}),guard_evidence:classification.guard_evidence||null});
  if(diagnostic){
    if(ordinaryPricePolicy)diagnostic.confirmed_price_policy=ordinaryPricePolicy;
    if(ordinaryPricePolicy&&automaticPriceConfirmation){
      const proof=automaticPriceConfirmation;
      diagnostic.price_confirmation_scope={kind:proof.kind,policy_fingerprint:proof.policy_fingerprint,
        first_mapped_fingerprint:proof.first_mapped_fingerprint,second_mapped_fingerprint:proof.second_mapped_fingerprint,
        confirmed_observation_offer_ids:proof.confirmed_offer_ids,
        executable_price_offer_ids:classification.rows.filter(row=>row.changed_fields.price).map(row=>String(row.offer_id)),
        quarantined_offer_ids:(classification.quarantined_rows||[]).map(row=>String(row.offer_id)),exclusions:[]};
    }
    diagnostic.classifier_summary=classificationDiagnostic(classification);
    diagnostic.mappings_matched=Array.isArray(classification.rows)?classification.rows.length:0;
    diagnostic.mappings_missing=Math.max(0,targets.length-diagnostic.mappings_matched);
    if(classification.guard_evidence)for(const guard of classification.guard_evidence.guards)diagnostic.guard_results.push({...guard,scope_name:classification.guard_evidence.scope_name,retailer:classification.guard_evidence.retailer,scope_row_ids:classification.guard_evidence.scope_row_ids});
  }
  const sourceByVariant=new Map(effectiveSourceVariants.map(row=>[String(row.external_variant_id),row])),recordByOffer=new Map(state.records.map(row=>[String(row.offer.id),row])),binding=migrationBinding(spec.environment),head=process.env.GITHUB_SHA||git("rev-parse","HEAD"),policyFingerprint=sha256(config),adapterFingerprint=sha256({reader:fs.readFileSync(path.join(ROOT,"scripts","lib","shopify-snapshot-reader.js"),"utf8"),classifier:fs.readFileSync(path.join(ROOT,"scripts","lib","retailer-offer-sync","classifier.js"),"utf8"),config}),expectedStateFingerprint=canonicalHash(state.records.map(row=>({product:row.product,variant:row.variant,mapping:row.mapping,offer:row.offer}))),rows=[];
  const plannedRows=reviewed?reviewedRows:classification.rows;
  for(const classified of plannedRows){const record=recordByOffer.get(String(classified.offer_id)),source=sourceFor(record,sourceByVariant);let plan;if(classified.action==="VERIFY_NO_CHANGE")plan=buildVerifiedNoChangePlan(verificationRecord(record,source,snapshot.semantic_source_fingerprint,capturedAt),{targetEnvironment:spec.environment,targetProjectRef:spec.ref,sourceSnapshotSha256s:new Set([snapshot.semantic_source_fingerprint]),now:new Date(capturedAt)}).plan;else{const built=buildExistingOfferUpdatePlan({product:record.product,variant:record.variant,retailer:record.retailer,mapping:record.mapping,offer:record.offer,source:{...source,url:source.url,shipping_cost:source.shipping_cost,total_price:source.total_price},sourceCapturedAt:capturedAt,sourceSnapshotFingerprint:snapshot.semantic_source_fingerprint});plan=built.plan;invariant(built.changed.price===classified.changed_fields.price&&built.changed.stock===classified.changed_fields.stock&&built.changed.url===classified.changed_fields.url,"classifier/plan changed-field mismatch")}
    rows.push({...classified,atomic_plan:plan,policy_fingerprint:policyFingerprint});
  }
  const artifacts=[];const partitions=reviewed?[rows]:ordinaryPricePolicy&&automaticPriceConfirmation?confirmedPriceExecutionBatches(rows,automaticPriceConfirmation.confirmed_offer_ids,other=>partitionIsolatedExecutionRows(other,50,20),50,20):isolateUnsafe?partitionIsolatedExecutionRows(rows,50,20):partitionExecutionRows(rows,50);for(const partition of partitions){const part=partition.map(executionRow),expected=sumDeltas(part),actionManifestFingerprint=canonicalHash({state:"DRY_RUN_READY",rows:part,expected_deltas:expected});artifacts.push(sealArtifact({kind:"retailer-existing-offer-mixed-batch-execution",retailer_slug:"jon-s-supplements",retailer_id:"10",target_environment:spec.environment,target_project_ref:spec.ref,target_database_identity:spec.identity,expected_migration_versions:binding.versions,expected_migration_fingerprint:binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",source_snapshot_fingerprint:snapshot.semantic_source_fingerprint,adapter_fingerprint:adapterFingerprint,policy_fingerprint:policyFingerprint,code_commit:head,expected_state_fingerprint:expectedStateFingerprint,source_captured_at:capturedAt,state:"DRY_RUN_READY",block:null,rows:part,expected_deltas:expected,action_manifest_fingerprint:actionManifestFingerprint}))}
  const manifest=[...state.records].sort((a,b)=>Number(a.mapping.id)-Number(b.mapping.id)).map(row=>({mapping_id:String(row.mapping.id),offer_id:String(row.offer.id),external_product_id:String(row.mapping.external_product_id),external_variant_id:String(row.mapping.external_variant_id)}));
  const sourceIds=new Set(effectiveSourceVariants.map(row=>String(row.external_variant_id))),rawSourceIds=new Set(sourceVariants.map(row=>String(row.external_variant_id))),mappedIds=new Set(manifest.map(row=>row.external_variant_id));
  const discovery={new_variants:[...sourceIds].filter(id=>!mappedIds.has(id)),missing_variants:[...mappedIds].filter(id=>!sourceIds.has(id))};
  discovery.reviewed_raw_missing_variants=[...mappedIds].filter(id=>!rawSourceIds.has(id));
  if(diagnostic){diagnostic.mappings_matched=manifest.length-discovery.missing_variants.length;diagnostic.mappings_missing=discovery.missing_variants.length;diagnostic.guard_results.push({guard:"APPROVED_MAPPING_COVERAGE",result:discovery.missing_variants.length===0?"PASS":"BLOCK",expected:manifest.length,matched:diagnostic.mappings_matched,missing:discovery.missing_variants.length})}
  const reviewedExpiresAt=reviewed?new Date(Date.now()+14*60000).toISOString():null;
  const reviewedContract=reviewed?buildReviewedMixedChangeContract({reviewed,artifact:artifacts[0],targetEnvironment:spec.environment,expiresAt:reviewedExpiresAt,scopedSourceEvidence,mappedSourceEvidence}):null;
  return{target,spec,capturedAt,snapshot,sourceVariants,classification,artifacts,manifest,manifestFingerprint:canonicalHash(manifest),binding,head,discovery,isolatedMissingVariants:[...isolatedMissingVariantIds].sort(),reviewed,reviewedExpiresAt,reviewedContract,scopedSourceEvidence,mappedSourceEvidence,isolateUnsafe,automaticPriceConfirmation};
}

async function roleCall(target,kind,readOnly,body){const spec=TARGETS[target],client=new Client(postgresClientConfig({connectionString:roleCredential(target,kind),applicationName:`jons-offer-refresh-${kind}`}));await client.connect();try{await client.query(readOnly?"begin read only":kind==="executor"?"begin isolation level repeatable read":"begin");await client.query(`select set_config('app.safe_update','false',true),set_config('app.retailer_catalogue_${target}_marker','1',true),set_config('app.retailer_catalogue_allow','1',true)`);await client.query(`set role retailer_catalogue_${target}_${kind}`);const who=(await client.query("select current_user,session_user,current_setting('transaction_read_only') ro")).rows[0];invariant(who.current_user===`retailer_catalogue_${target}_${kind}`,`${kind} role mismatch`);if(readOnly)invariant(who.ro==="on",`${kind} transaction is not read-only`);const result=await body(client,spec);await client.query(readOnly?"rollback":"commit");return{result,identity:who}}catch(error){try{await client.query("rollback")}catch{}throw error}finally{await client.end()}}
function validationRequest(run,artifact){const expires=run.reviewedExpiresAt||new Date(Date.now()+14*60000).toISOString(),guard=guardrailsFor(artifact.rows,run.snapshot.products.length,artifact.policy_fingerprint);if(run.reviewed)guard.result="BLOCK";const request={schema_version:1,kind:"retailer-existing-offer-mixed-batch-read-only-validation",artifact,validation_expires_at:expires,[`${run.target}_project_ref`]:run.spec.ref,[`${run.target}_database_identity`]:run.spec.identity,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",code_commit:run.head,source_snapshot_fingerprint:artifact.source_snapshot_fingerprint,policy_fingerprint:artifact.policy_fingerprint,action_manifest_fingerprint:artifact.action_manifest_fingerprint,artifact_fingerprint:artifact.artifact_fingerprint,guardrails:guard,batch_fingerprint:canonicalHash({artifact_fingerprint:artifact.artifact_fingerprint,action_manifest_fingerprint:artifact.action_manifest_fingerprint,policy_fingerprint:artifact.policy_fingerprint,source_snapshot_fingerprint:artifact.source_snapshot_fingerprint,row_count:artifact.rows.length,rows:artifact.rows}),package_fingerprint:null};if(run.reviewed)return bindReviewedMixedChangeContract(request,run.reviewedContract);const proof=priceConfirmationForChild(run.automaticPriceConfirmation,artifact,canonicalHash);if(proof){if(proof.kind==="retailer-two-capture-price-confirmation-v3")request.retailer_price_confirmation=proof;else request.jons_price_confirmation=proof}request.package_fingerprint=canonicalHash(request);return request}
async function validate(run){const outputs=[];for(const artifact of run.artifacts){const request=validationRequest(run,artifact),call=await roleCall(run.target,"validator",true,client=>client.query("select public.validate_retailer_offer_sync_batch_read_only($1::jsonb) result",[request]));const result=call.result.rows[0].result;invariant(result.valid&&result.status==="DRY_RUN_VALIDATED"&&Number(result.row_count)===artifact.rows.length,"validator rejected child");outputs.push({request,result,identity:call.identity})}return outputs}
function registrationRequest(run, validations = []) {
  const requestedExpiry = run.reviewedExpiresAt || new Date(Date.now() + 14 * 60_000).toISOString();
  // The first child sets the database parent expiry. Seal the same ceiling before registering any child.
  const expiresAt = run.artifacts.reduce((ceiling, artifact, index) =>
    confirmedPriceApprovalExpiry(run, artifact, validations[index], ceiling), requestedExpiry);
  const parentId = uuid();
  const children = run.artifacts.map((artifact, index) =>
    bindSeasonalRegistration({ child_plan_id: uuid(), artifact }, validations[index]));
  const workflow = {
    repository: process.env.GITHUB_REPOSITORY || "SupplementScout/supplementscout",
    run_id: process.env.GITHUB_RUN_ID || `local-${Date.now()}`,
    run_attempt: process.env.GITHUB_RUN_ATTEMPT || "1",
    actor: process.env.GITHUB_ACTOR || "local-authorised-operator",
  };
  const parentHashInput = {
    schema_version: 1,
    kind: "jons-existing-offer-sync-parent",
    parent_plan_id: parentId,
    target_environment: run.spec.environment,
    target_project_ref: run.spec.ref,
    target_database_identity: run.spec.identity,
    retailer_id: "10",
    source_country: "GB",
    source_snapshot_fingerprint: run.snapshot.semantic_source_fingerprint,
    source_captured_at: run.capturedAt,
    manifest_fingerprint: run.manifestFingerprint,
    child_plan_ids: children.map(({ child_plan_id }) => child_plan_id),
    child_fingerprints: children.map(({ artifact }) => artifact.artifact_fingerprint),
    code_commit: run.head,
    expires_at: expiresAt,
    workflow,
  };
  const request = {
    schema_version: parentHashInput.schema_version,
    kind: "jons-existing-offer-sync-control-plan-registration",
    target_environment: parentHashInput.target_environment,
    target_project_ref: parentHashInput.target_project_ref,
    target_database_identity: parentHashInput.target_database_identity,
    retailer_id: parentHashInput.retailer_id,
    retailer_slug: "jon-s-supplements",
    source_platform: "SHOPIFY",
    source_domain: "jonssupplements.co.uk",
    source_country: parentHashInput.source_country,
    source_snapshot_fingerprint: parentHashInput.source_snapshot_fingerprint,
    source_captured_at: parentHashInput.source_captured_at,
    manifest: run.manifest,
    manifest_fingerprint: parentHashInput.manifest_fingerprint,
    parent_plan_id: parentId,
    parent_plan_fingerprint: canonicalHash(parentHashInput),
    children,
    code_commit: run.head,
    expires_at: expiresAt,
    workflow,
    request_fingerprint: null,
  };
  if (run.reviewed) request.reviewed_mixed_change_contract = run.reviewedContract;
  request.request_fingerprint = canonicalHash(request);
  return request;
}
async function register(run,request){const rpc=run.reviewed?"register_reviewed_mixed_change_control_plan":"register_jons_offer_sync_control_plan",call=await roleCall(run.target,"validator",false,client=>client.query(`select public.${rpc}($1::jsonb) result`,[request])),result=call.result.rows[0].result;invariant(result.status==="REGISTERED"&&Number(result.mapping_count)===506&&Number(result.child_count)===run.artifacts.length&&Number(result.business_writes)===0,"registration failed");if(run.reviewed)invariant(result.reviewed_mixed_change===true&&Number(result.operation_count)===run.artifacts[0].rows.length,"reviewed registration failed");return{result,identity:call.identity}}
async function approveAndExecute(run,registration,validations,diagnostic=null){
  const results=[],expiresAt=registration.expires_at;
  const progress=diagnostic?createSequentialExecutionProgress(diagnostic,registration.children):null;
  invariant(Date.parse(expiresAt)>Date.now()&&Date.parse(expiresAt)<=Date.now()+15*60000,"registered approval expiry is invalid");
  for(let index=0;index<registration.children.length;index++){
    const child=registration.children[index],artifact=child.artifact;
    progress?.start(index);
    const executionFingerprint=canonicalHash({child_plan_id:child.child_plan_id,artifact_fingerprint:artifact.artifact_fingerprint,target_environment:run.spec.environment,project_ref:run.spec.ref,database_identity:run.spec.identity,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1"});
    const approvalRequest={schema_version:1,child_plan_id:child.child_plan_id,parent_plan_fingerprint:registration.parent_plan_fingerprint,child_plan_fingerprint:artifact.artifact_fingerprint,artifact,execution_fingerprint:executionFingerprint,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",approved_by:`github-jons-sync:${registration.workflow.run_id}`,expires_at:expiresAt,[`${run.target}_project_ref`]:run.spec.ref,[`${run.target}_database_identity`]:run.spec.identity};
    if(run.reviewed)approvalRequest.reviewed_mixed_change_contract=run.reviewedContract;
    let approved;
    try{
      approvalRequest.expires_at=confirmedPriceApprovalExpiry(run,artifact,validations[index],expiresAt);
      approved=await roleCall(run.target,"approver",false,client=>client.query("select public.approve_retailer_offer_sync_batch($1::jsonb) result",[approvalRequest]))
    }
    catch(error){throw progress?progress.failed(error):error}
    let approval;
    try{
      approval=approved.result.rows[0].result;
      invariant(approval.status==="APPROVED","approval failed");
      progress?.approved(approval);
    }catch(error){throw progress?progress.failed(error):error}
    const executeRequest={schema_version:1,approval_id:approval.approval_id,execution_fingerprint:executionFingerprint,expected_migration_versions:run.binding.versions,expected_migration_fingerprint:run.binding.fingerprint,migration_fingerprint_algorithm:"SHA-256",migration_fingerprint_version:"RSBI-CJ1",[`${run.target}_project_ref`]:run.spec.ref,[`${run.target}_database_identity`]:run.spec.identity,requested_at:new Date().toISOString(),explicit_allow:true};
    let executed;
    try{executed=await roleCall(run.target,"executor",false,client=>applyRefreshChild(client,child,executeRequest))}
    catch(error){throw progress?progress.failed(error):error}
    let result;
    try{
      result=executed.result;
      progress?.applied(result);
    }catch(error){throw progress?progress.failed(error):error}
    results.push({validation:validations[index].result,approval,result});
  }
  return results;
}

async function executeRefresh(args,diagnostic){
  const spec=TARGETS[args.target];
  invariant(!process.env.SAFE_UPDATE,"SAFE_UPDATE must be unset");
  invariant(git("branch","--show-current")==="main","main required");
  if(!process.env.GITHUB_ACTIONS)invariant(git("status","--short").split(/\r?\n/).filter(line=>line&&!line.startsWith("?? tmp/")).length===0,"unexpected tracked worktree changes");
  const reviewed=args["reviewed-manifest"]?loadReviewedMixedChangeManifest(args["reviewed-manifest"],args["reviewed-manifest-sha256"]):null;
  const before=await readState(args.target);
  diagnostic.approved_mapping_count=before.counts.mappings;
  diagnostic.approved_offer_count=before.counts.offers;
  diagnostic.database_before=before.counts;
  const run=await buildRun(args.target,before,diagnostic,reviewed,args.isolateUnsafe);
  const isolatedMissing=[...run.isolatedMissingVariants].sort();
  if(run.discovery.missing_variants.length!==0&&(!args.isolateUnsafe||JSON.stringify([...run.discovery.missing_variants].sort())!==JSON.stringify(isolatedMissing)))throw new RefreshError("SOURCE_INCOMPLETE","missing mapped source identity","SOURCE_GUARD",{missing_variants:run.discovery.missing_variants});
  const counts={};for(const row of run.classification.rows)counts[row.action]=(counts[row.action]||0)+1;
  const validations=await validate(run);
  diagnostic.validator_result="PASS";
  diagnostic.guard_results.push({guard:"VALIDATOR",result:"PASS",batches:validations.length});
  const appliedExpected=run.artifacts.reduce((total,artifact)=>{for(const key of Object.keys(total.row_count_deltas))total.row_count_deltas[key]+=artifact.expected_deltas.row_count_deltas[key];for(const key of Object.keys(total.logical_field_deltas))total.logical_field_deltas[key]+=artifact.expected_deltas.logical_field_deltas[key];return total},{row_count_deltas:{...ZERO_ROWS},logical_field_deltas:{...ZERO_LOGICAL}});
  const quarantined=run.classification.quarantined_rows||[];
  const commonPricePolicy=confirmedPricePolicyFor({id:10,slug:config.retailer_slug},args.target);
  const reviewRows=commonPricePolicy?quarantined.map(row=>reviewReportRow(row,{confirmedPricePolicy:commonPricePolicy})):quarantined.map(row=>({offer_id:row.offer_id,retailer_product_id:row.retailer_product_id,external_product_id:row.external_product_id,external_variant_id:row.external_variant_id,reason:row.reason,old_price:row.target.price,new_price:row.source?.price??null,old_stock:row.target.in_stock,new_stock:row.source?.in_stock??null}));
  const executablePlanCount=run.artifacts.reduce((sum,artifact)=>sum+artifact.rows.length,0);
  const approvedMappingCount=reviewed?executablePlanCount+reviewRows.length:506;
  const base={result:quarantined.length?"PASS_WITH_REVIEW":"PASS",mode:args.mode,target:args.target,project_ref:spec.ref,approved_mapping_count:approvedMappingCount,executable_plan_count:executablePlanCount,executed_plan_count:0,review_row_count:reviewRows.length,blocked_row_count:0,source:{country:"GB",products:run.snapshot.products.length,variants:run.sourceVariants.length,available:run.sourceVariants.filter(row=>row.in_stock).length,fingerprint:run.snapshot.semantic_source_fingerprint,diagnostic:run.snapshot.source_diagnostic},scope:{mappings:506,offers:506,children:run.artifacts.length,rows:executablePlanCount},classification:counts,review:{required:reviewRows.length,rows:reviewRows},review_rows:reviewRows,isolation:{enabled:Boolean(args.isolateUnsafe),aggregate_confirmation:diagnostic.aggregate_confirmation||null},expected_deltas:appliedExpected,reviewed_mixed_change:reviewed?{manifest_sha256:reviewed.sha256,scope_hash:reviewed.reviewed_scope_hash,authorization_id:run.reviewedContract.authorization_id,contract_kind:run.reviewedContract.kind,full_source_fingerprint:run.reviewedContract.full_source_fingerprint||run.reviewedContract.reviewed_source_fingerprint,mapped_scope_fingerprint:run.reviewedContract.mapped_scope_fingerprint||null,reviewed_change_scope_hash:run.reviewedContract.reviewed_change_scope_hash||run.reviewedContract.reviewed_scope_hash,unmapped_source_delta_hash:run.reviewedContract.unmapped_source_delta_hash||null}:null,discovery:{new_variants:run.discovery.new_variants.length,missing_variants:run.discovery.missing_variants.length},validator_batches:validations.length,safe_update:"unset"};
  if(args.mode==="dry-run"){write(`${args.target}-dry-run.json`,base);return base}
  const registration=registrationRequest(run,validations);
  assertConfirmedPriceRegistrationWindow(run,registration,validations);
  diagnostic.database_writes_attempted=1;
  const registered=await register(run,registration);
  diagnostic.control_writes_completed=1;
  const executions=await approveAndExecute(run,registration,validations,diagnostic);
  diagnostic.approver_result="PASS";
  diagnostic.executor_result="PASS";
  diagnostic.approvals_created=executions.length;
  diagnostic.approvals_consumed=executions.length;
  const after=await readState(args.target);
  diagnostic.database_after=after.counts;
  const transactions=summariseCommittedRefresh(registration.children,executions,appliedExpected);
  const historyDelta=transactions.price_history_delta;
  invariant(after.counts.mappings===before.counts.mappings&&after.counts.offers===before.counts.offers,"retailer mapping or offer count changed");
  diagnostic.database_writes_completed=executions.length;
  const appliedRows=run.artifacts.reduce((sum,artifact)=>sum+artifact.rows.length,0);
  diagnostic.business_writes_completed=appliedRows;
  const output={...base,executed_plan_count:appliedRows,registration:registered.result,executions:executions.map(row=>row.result),transaction_scoped_verification:transactions,business:{products_delta:0,variants_delta:0,mappings_delta:0,offers_delta:0,price_history_delta:historyDelta,offers_refreshed:appliedRows},recovery_calls:0};
  write(`${args.target}-apply.json`,output);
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
module.exports={RefreshError,buildRun,canonicalHash,classificationDiagnostic,diagnosticTemplate,executionRow,guardrailsFor,loadReviewedMissingVariantManifest,mappedOfferSourceFingerprint,migrationBinding,parseArgs,partitionExecutionRows,partitionIsolatedExecutionRows,readState,reconcileReviewedMissingVariants,registrationRequest,runWithDiagnostic,selectReviewedClassificationRows,sourceCaptureTimestamp,sourceHealth,sumDeltas,verificationRecord};
