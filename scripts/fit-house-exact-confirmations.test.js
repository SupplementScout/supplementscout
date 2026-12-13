const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),test=require('node:test'),vm=require('node:vm'),yaml=require('js-yaml');
const {createRequire}=require('node:module');
// The archived Fit House evidence belongs to the Fit House runner, including in the PPLabs job.
const engine=(()=>{
 const previousProfile=process.env.RETAILER_REFRESH_PROFILE;
 process.env.RETAILER_REFRESH_PROFILE='fit-house';
 try{return require('./fit-house-offer-refresh');}
 finally{
  if(previousProfile===undefined)delete process.env.RETAILER_REFRESH_PROFILE;
  else process.env.RETAILER_REFRESH_PROFILE=previousProfile;
 }
})();
const {enforceExactConfirmationScope,idsHash,loadExactConfirmationScope,loadExactManualConfirmation}=require('./lib/retailer-offer-sync/exact-confirmation-scope');
const {reconcileApprovedCatalogueScope}=require('./lib/feed-variant-guards');
const {sealArtifact}=require('./lib/retailer-offer-sync/artifacts');
const {createHash,randomUUID}=require('node:crypto');
const {tmpdir}=require('node:os');
const {buildVerifiedNoChangePlan,buildVerifiedNoChangeDryRun}=require('./verified-no-change-offer-refresh');
const {buildDryRunArtifact}=require('./import-products');
const {migrationBinding}=require('./lib/environment-migrations');
const {sha256}=require('./lib/shopify-snapshot-reader');
const {scheduledExecutionAllowed,scheduledRowGroups}=require('./lib/retailer-offer-sync/scheduled-execution');
const pplabs=require('../config/retailers/precision-performance-labs-offer-sync.json');
const pplabsManifest=require('../config/retailers/precision-performance-labs-offer-manifest.json');
const {projectRowManifestOfferSyncState,ROW_MANIFEST_OFFER_SYNC_KEYS}=require('./lib/reviewed-catalogue-state');
const activeConfig=require('../config/retailers/fit-house-offer-sync.json'),prior=require('./test-fixtures/retailer-quarantine-captured-evidence-2026-11-09.json');
// Archived policy is exercised only as a historical gate fixture, never active runtime configuration.
const config={...activeConfig,require_exact_confirmation_scope:true,exact_confirmation_scope:{
 segment:'owner_exact_confirmations_261',path:'config/retailers/fit-house-exact-confirmations-2026-11-10.json',
 sha256:'c3bc81f6d788a835bb89ab6b6afb2323b068ae36c3329e7722f55d76405f9cd1',authority:'owner-chat-2026-11-10-fit-house-exact-261'}};
const ROOT=path.resolve(__dirname,'..'),evidence=loadExactConfirmationScope(ROOT,config);
const NOW=Date.parse('2026-11-10T12:00:00Z'),capturedAt=new Date(NOW-1000).toISOString(),sourceHash='a'.repeat(64);
const state=reconcileApprovedCatalogueScope(engine.loadApprovedManifest().manifest,structuredClone(prior.fit.records));
const delta={row_count_deltas:{products:0,product_variants:0,retailer_products:0,offers:0,price_history:0},
 logical_field_deltas:{offer_price_updates:0,offer_shipping_updates:0,offer_total_updates:0,offer_stock_updates:0,offer_url_updates:0,mapping_url_updates:0,mapping_updated_at_updates:0,last_checked_at_updates:1}};

function fixture(){
 const byId=new Map(state.records.map(r=>[String(r.offer.id),r]));
 const verificationRecords=[];
 const rows=evidence.execution_offer_ids.map(id=>{
  const record=structuredClone(byId.get(id));record.retailer={id:9,name:'Fit House',slug:'fit-house',website:'https://fithouse.uk'};
  // Retained identity fixtures omit nullable label fields; these nulls are test-only, never source evidence.
  for(const [part,keys] of [['product','products'],['variant','product_variants'],['mapping','retailer_products'],['offer','offers']])
   for(const key of ROW_MANIFEST_OFFER_SYNC_KEYS[keys])if(record[part][key]===undefined)record[part][key]=null;
  const bounded=projectRowManifestOfferSyncState({retailer:record.retailer,products:[record.product],product_variants:[record.variant],retailer_products:[record.mapping],offers:[record.offer],price_history:[]});
  Object.assign(record,{product:bounded.products[0],variant:bounded.product_variants[0],mapping:bounded.retailer_products[0],offer:bounded.offers[0]});
  const source={external_product_id:record.mapping.external_product_id,external_variant_id:record.mapping.external_variant_id,
   price:record.offer.price,in_stock:record.offer.in_stock,url:record.offer.url,external_url:record.mapping.external_url};
  const verification=engine.verificationRecord(record,source,sourceHash,capturedAt);
  verificationRecords.push(verification);
  const {plan}=buildVerifiedNoChangePlan(verification,{
   targetEnvironment:'PRODUCTION',targetProjectRef:evidence.target_project_ref,sourceSnapshotSha256s:new Set([sourceHash]),now:new Date(NOW)});
  return{offer_id:id,action:'VERIFY_NO_CHANGE',changed_fields:{price:false,stock:false,url:false,blocked:false},expected_deltas:structuredClone(delta),atomic_plan:plan};
 });
 const artifacts=engine.balancedExecutionBatches(rows).map(batch=>sealArtifact({rows:batch,expected_deltas:engine.sumDeltas(batch),source_snapshot_fingerprint:sourceHash,source_captured_at:capturedAt,state:'DRY_RUN_READY',block:null}));
 const run={target:'production',spec:{ref:evidence.target_project_ref,identity:evidence.target_database_identity},binding:migrationBinding('PRODUCTION',
  fs.readdirSync(path.join(ROOT,'supabase/migrations')).filter(name=>name<'20261110170000_align_reviewed_catalogue_affiliate_url_contract.sql')),
  capturedAt,snapshot:{source_diagnostic:{pagination_completed:true}},isolateUnsafe:true,reviewed:null,
  classification:{state:'DRY_RUN_READY_WITH_REVIEW',rows,quarantined_rows:evidence.review_offer_ids.map(offer_id=>({offer_id}))},artifacts,
  exactConfirmationState:{active:engine.confirmationStateFingerprint(state.records),historical:engine.confirmationStateFingerprint(state.historical_records),mapped_source:evidence.mapped_source_fingerprint}};
 const validations=artifacts.map(artifact=>({request:{artifact:structuredClone(artifact),validation_expires_at:new Date(NOW+14*60000).toISOString()},
  result:{valid:true,status:'DRY_RUN_VALIDATED',row_count:artifact.rows.length}}));
 return{run,validations,verificationRecords};
}
function check(f,e=evidence,c=config){return enforceExactConfirmationScope(f.run,e,f.validations,c,NOW);}
function blocked(mutate){const f=fixture();mutate(f);assert.throws(()=>check(f));}

test('owner evidence pins original artifact, exact261 IDs,23 exclusions and unchanged284+2 manifest',()=>{
 assert.equal(evidence.source_evidence.run_id,42692247024);assert.equal(evidence.source_evidence.artifact_id,13707591856);
 assert.equal(evidence.source_evidence.zip_sha256,'36b9fadb3b50d6d3b95b54efa2f018e3d1a5d00d4004fe9179a61289d42485f8');
 assert.equal(idsHash(evidence.execution_offer_ids),'df3f35359365bfadd016b36bbb78098333dc3fb36849e422bd21353ba3bd32fd');
 assert.equal(evidence.execution_count,261);assert.equal(evidence.review_count,23);assert.equal(state.records.length,284);assert.equal(state.historical_records.length,2);
 assert.equal(engine.loadApprovedManifest().sha256,'b25aaafadecb848e08507ba488f34a4b4a84871f67d993d93538eff50600e3b5');
});
test('the archived Fit House melatonin rows stay withdrawn and a PPLabs manifest rejects the snapshot',()=>{
 assert.deepEqual(state.historical_records.map(row=>String(row.offer.id)),['1896','1965']);
 assert.throws(()=>reconcileApprovedCatalogueScope(pplabsManifest,structuredClone(prior.fit.records)),error=>{
  assert.equal(error.code,'CATALOGUE_POLICY_SCOPE_BLOCKED');
  assert.equal(error.stage,'CATALOGUE_POLICY');
  assert.equal(error.detail.automatic_scope_reduction,false);
  assert.deepEqual(error.detail.blocked_records.map(({offer_id,code})=>[offer_id,code]),[
   ['1896','EXCLUDE_MELATONIN'],['1965','EXCLUDE_MELATONIN'],
  ]);
  return true;
 });
});
test('exact execution authority preserves the installed SQL business-policy fingerprint,not guard changes',()=>{
 const businessConfig={...config};delete businessConfig.exact_confirmation_scope;delete businessConfig.require_exact_confirmation_scope;
 assert.equal(engine.runtimePolicyFingerprint(),sha256({config:businessConfig,effective_guardrails:engine.effectiveOfferPolicy()}));
 const before=engine.runtimePolicyFingerprint(),limit=config.guardrails.maximum_total_oos_ratio;
 try{config.guardrails.maximum_total_oos_ratio=0.36;assert.notEqual(engine.runtimePolicyFingerprint(),before);}finally{config.guardrails.maximum_total_oos_ratio=limit;}
});
test('exact261 native verification plans PASS with14 read-only SQL batches',()=>{
 const f=fixture();assert.equal(f.run.artifacts.length,14);assert.equal(check(f).execution_count,261);
});

test('historical exact confirmation evidence cannot authorize the current migration binding',()=>{
 const f=fixture();assert.equal(f.run.binding.versions.length,evidence.expected_migration_count);
 assert.equal(f.run.binding.fingerprint,evidence.expected_migration_fingerprint);
 f.run.binding=migrationBinding('PRODUCTION');
 assert.throws(()=>check(f),/migration binding drift/);
});
test('260,262,replaced and duplicate execution IDs BLOCK',()=>{
 blocked(f=>f.run.artifacts[0].rows.pop());
 blocked(f=>f.run.artifacts[0].rows.push({...f.run.artifacts[0].rows[0],offer_id:'999999'}));
 blocked(f=>f.run.artifacts[0].rows[0].offer_id='999999');
 blocked(f=>f.run.artifacts[0].rows[0].offer_id=f.run.artifacts[0].rows[1].offer_id);
});
test('ID ordering does not change sets, and cannot hide a replacement',()=>{
 const f=fixture();f.run.classification.rows.reverse();f.run.classification.quarantined_rows.reverse();f.run.artifacts.reverse();f.validations.reverse();
 assert.equal(check(f).result,'PASS');
 f.run.artifacts[0].rows[0].offer_id='999999';assert.throws(()=>check(f));
});
test('one stock,price,URL,shipping or catalogue/history change BLOCKS',()=>{
 for(const action of ['UPDATE_STOCK','UPDATE_PRICE','UPDATE_URL'])blocked(f=>{f.run.artifacts[0].rows[0].action=action;});
 for(const field of ['offer_price_updates','offer_stock_updates','offer_shipping_updates','offer_url_updates','mapping_updated_at_updates'])
  blocked(f=>{f.run.artifacts[0].rows[0].expected_deltas.logical_field_deltas[field]=1;});
 blocked(f=>{f.run.artifacts[0].rows[0].expected_deltas.row_count_deltas.price_history=1;});
 blocked(f=>{f.run.artifacts[0].rows[0].expected_deltas.logical_field_deltas.last_checked_at_updates=2;});
 blocked(f=>{f.run.artifacts[0].rows[0].atomic_plan.price_history.action='insert';});
 blocked(f=>{f.run.artifacts[0].rows[0].atomic_plan.retailer_product.action='update';});
 blocked(f=>{f.run.artifacts[0].rows[0].atomic_plan.offer.values.price='999';});
 blocked(f=>{f.run.artifacts[0].expected_deltas.logical_field_deltas.offer_stock_updates=1;});
});
test('review moved to executable,extra classifier rows,missing or replaced review IDs BLOCK',()=>{
 blocked(f=>{f.run.artifacts[0].rows[0].offer_id=evidence.review_offer_ids[0];});
 blocked(f=>{f.run.classification.rows.push({offer_id:'999999',action:'VERIFY_NO_CHANGE'});});
 blocked(f=>f.run.classification.quarantined_rows.pop());
 blocked(f=>{f.run.classification.quarantined_rows[0].offer_id='999999';});
});
test('stale source,changed DB/freshness/historical state and partial-execution replay BLOCK',()=>{
 blocked(f=>{f.run.capturedAt=new Date(NOW-25*3600000).toISOString();});
 blocked(f=>{f.run.snapshot.source_diagnostic.pagination_completed=false;});
 blocked(f=>{f.run.classification.state='BLOCKED';});
 for(const field of ['active','historical','mapped_source'])blocked(f=>{f.run.exactConfirmationState[field]='b'.repeat(64);});
 const changed=structuredClone(state.records);changed[0].offer.last_checked_at=capturedAt;
 blocked(f=>{f.run.exactConfirmationState.active=engine.confirmationStateFingerprint(changed);});
 changed[0].offer.price='999.00';assert.notEqual(engine.confirmationStateFingerprint(changed),evidence.active_state_sha256);
});
test('missing/tampered approval and stale/missing SQL validation BLOCK',()=>{
 assert.throws(()=>check(fixture(),null));
 assert.throws(()=>loadExactConfirmationScope(ROOT,{...config,exact_confirmation_scope:undefined}));
 assert.throws(()=>loadExactConfirmationScope(ROOT,{...config,exact_confirmation_scope:{...config.exact_confirmation_scope,sha256:'0'.repeat(64)}}));
 blocked(f=>{f.validations=[];});blocked(f=>{f.validations[0].result.valid=false;});
 blocked(f=>{f.validations[0].request.validation_expires_at=new Date(NOW-1).toISOString();});
 blocked(f=>{f.validations[0].request.artifact.rows=[];});
});
test('other retailer,target,migration or nonisolated context cannot use this approval',()=>{
 assert.throws(()=>check(fixture(),evidence,{...config,retailer_id:14,retailer_slug:'10reps'}));
 blocked(f=>{f.run.target='staging';});blocked(f=>{f.run.spec.ref='other';});blocked(f=>{f.run.reviewed={};});
 blocked(f=>{f.run.isolateUnsafe=false;});blocked(f=>{f.run.binding.fingerprint='0'.repeat(64);});
 blocked(f=>{f.run.binding=migrationBinding('PRODUCTION');});
 blocked(f=>{f.run.binding=migrationBinding('STAGING');});
 blocked(f=>{f.run.binding=migrationBinding('PRODUCTION',fs.readdirSync(path.join(ROOT,'supabase/migrations')).filter(name=>name!=='20261109120000_add_owner_withdrawal_terminal_preflight.sql'));});
});
test('retired exact selector is absent from the active policy and catalogue',()=>{
 const f=fixture(),m=engine.loadApprovedManifest().manifest;
 assert.equal(activeConfig.exact_confirmation_scope,undefined);assert.equal(activeConfig.require_exact_confirmation_scope,undefined);
 assert.throws(()=>engine.selectApprovedScopeSegment(f.run.classification.rows,f.run.classification,m,evidence.segment),/unknown approved scope segment/);
});
test('process gate is mandatory for configured ordinary apply, after SQL and before registration',()=>{
 const source=engine.executeRefresh.toString();
 assert.match(source,/args\.mode==="apply"&&\(config\.require_exact_confirmation_scope===true\|\|config\.exact_confirmation_scope\)/);
 const validation=source.indexOf('await validate(run,diagnostic)'),gate=source.indexOf('diagnostic.exact_confirmation_scope=enforceExactConfirmationScope'),registration=source.indexOf('await executeGuardedParent(run,validations');
 assert.ok(validation>=0&&gate>validation&&registration>gate);
 assert.match(source,/if\(run\.artifacts\.length===0\)\{\s*if\(exactScope\)enforceExactConfirmationScope/);
});
test('actual ordinary apply control flow reaches no registration for drift, even without a scope selector',async t=>{
 t.mock.method(Date,'now',()=>NOW);
 const filename=path.join(ROOT,'scripts/fit-house-offer-refresh.js'),source=fs.readFileSync(filename,'utf8');
 async function exercise(f,profileConfig=config){
  const harness={run:f.run,validations:f.validations,registrations:0,validationsCalled:0},runtimeModule={exports:{}};
  const nativeRequire=createRequire(filename),requireForTest=id=>id==='./lib/retailer-offer-sync/mixed-refresh-profiles'?{sharedRunnerProfile:()=>profileConfig}:nativeRequire(id);
  const context={module:runtimeModule,exports:runtimeModule.exports,require:requireForTest,__dirname:path.dirname(filename),__filename:filename,
   process:{env:{GITHUB_ACTIONS:'true'}},Buffer,console,Date,setTimeout,clearTimeout,harness};
  // Stub external I/O only. The production executeRefresh and exact gate run unchanged.
  vm.runInNewContext(source+`\n git=()=> 'main'; readState=async()=>({counts:{mappings:286,offers:286}});
   buildRun=async()=>harness.run; validate=async()=>{harness.validationsCalled++;return harness.validations;};
   executionReportContext=()=>({}); registrationRequest=()=>({});
   register=async()=>{harness.registrations++;throw new Error('REGISTRATION_BOUNDARY');};`,context,{timeout:1000});
  let error;try{await runtimeModule.exports.executeRefresh({target:'production',mode:'apply',isolateUnsafe:true},{guard_results:[]});}catch(e){error=e;}
  return{harness,error};
 }
 const ready=await exercise(fixture());assert.equal(ready.error.message,'REGISTRATION_BOUNDARY');assert.equal(ready.harness.registrations,1);
 const missing=await exercise(fixture(),{...config,exact_confirmation_scope:undefined});
 assert.match(missing.error.message,/missing approval evidence/);assert.equal(missing.harness.registrations,0);assert.equal(missing.harness.validationsCalled,0);
 for(const mutate of [f=>f.run.artifacts[0].rows.pop(),f=>{f.run.artifacts[0].rows.push({...f.run.artifacts[0].rows[0],offer_id:'999999'});},
  f=>{f.run.artifacts[0].rows[0].offer_id='999999';},f=>{f.run.artifacts[0].rows[0].action='UPDATE_STOCK';},
  f=>{f.run.artifacts[0].rows[0].atomic_plan.offer.values.price='999';},f=>{f.run.artifacts[0].rows[0].offer_id=evidence.review_offer_ids[0];},
  f=>{f.run.exactConfirmationState.active='0'.repeat(64);},f=>{f.run.capturedAt=new Date(NOW-25*3600000).toISOString();},
  f=>{f.validations[0].result.valid=false;}]){
  const f=fixture();mutate(f);const stopped=await exercise(f);assert.ok(stopped.error);assert.equal(stopped.harness.registrations,0);assert.equal(stopped.harness.validationsCalled,1);
 }
});

const workflow=yaml.load(fs.readFileSync(path.join(ROOT,'.github/workflows/fit-house-offer-refresh.yml'),'utf8'));
const outputs={artifact_id:'1',artifact_digest:'sealed',source_contract_sha256:'bound',review_scope_fingerprint:'scope'};
function enabled(item,operation,retailer='fit-house',event='workflow_dispatch',schedule='47 2 * * *'){
 const needs=Object.fromEntries(['fit-house-offer-refresh','ten-reps-offer-refresh','gladiator-nutrition-offer-refresh','holland-barrett-offer-refresh','pplabs-offer-refresh'].map(k=>[k,{outputs}]));
 return Boolean(vm.runInNewContext(item.if.replace(/^\$\{\{\s*|\s*\}\}$/g,'').replace(/needs\.([a-z-]+)/g,(_,key)=>`needs["${key}"]`),{github:{ref:'refs/heads/main',event_name:event,event:{schedule}},inputs:{operation,retailer},vars:{},needs,always:()=>true,success:()=>true},{timeout:1000}));
}
test('retired exact operation is unavailable and cannot enable any job or another retailer',()=>{
 assert.equal(workflow.on.workflow_dispatch.inputs.operation.options.includes('apply-exact-confirmations'),false);
 for(const key of ['fit-house-offer-refresh','ten-reps-offer-refresh','gladiator-nutrition-offer-refresh','refresh-review-queue','expired-control-plan-recovery'])
  for(const retailer of ['fit-house','10reps','gladiator-nutrition','all'])assert.equal(enabled(workflow.jobs[key],'apply-exact-confirmations',retailer),false,key+retailer);
 const fit=workflow.jobs['fit-house-offer-refresh'];assert.equal(fit.env.FIT_HOUSE_REFRESH_SCOPE_SEGMENT,undefined);
 for(const name of ['Capture Fit House DB baseline read-only','Apply all approved Fit House offer refresh','Verify Fit House DB postflight read-only','Verify idempotency with a fresh source capture'])
  assert.equal(enabled(fit.steps.find(s=>s.name===name),'apply-exact-confirmations'),false,name);
 assert.equal(enabled(fit,'apply-exact-confirmations','fit-house','schedule'),false);
});

test('ordinary operations keep their job/publication choices and existing permissions',()=>{
 for(const operation of ['dry-run','apply','review-only']){
  assert.equal(enabled(workflow.jobs['fit-house-offer-refresh'],operation),true);
  assert.equal(enabled(workflow.jobs['refresh-review-queue'],operation),operation!=='dry-run');
  assert.equal(enabled(workflow.jobs['ten-reps-offer-refresh'],operation,'10reps'),true);
 }
 assert.deepEqual(workflow.permissions,{contents:'read',actions:'read'});assert.equal(workflow.concurrency.group,'retailer-offer-production-write');
 const ds=require('../config/retailers/discount-supplements-approved-offer-manifest.json');
 const segment=Object.keys(ds.scope_segments)[0],rows=ds.rows.map(row=>({offer_id:String(row.offer_id)}));
 assert.equal(engine.selectApprovedScopeSegment(rows,{quarantined_rows:[]},ds,segment).length,ds.scope_segments[segment].length);
});
function manualFixture(t) {
 const dir=fs.mkdtempSync(path.join(tmpdir(),'exact-manual-confirmation-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const rawSha=bytes=>createHash('sha256').update(bytes).digest('hex');
 const save=(file,value)=>{
  const bytes=JSON.stringify(value);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,bytes);
  return rawSha(bytes);
 };
 const f=fixture();
 const first=f.run.artifacts[0].rows[0], plan=first.atomic_plan;
 const mapping=plan.expected_state.retailer_product;
 const row={...first,retailer_product_id:String(mapping.id),external_product_id:mapping.external_product_id,
  external_variant_id:mapping.external_variant_id,source_captured_at:capturedAt};
 const targetRow={offer_id:row.offer_id,mapping_id:row.retailer_product_id,canonical_product_id:String(plan.product.id),
  canonical_variant_id:String(plan.product_variant.id),external_product_id:row.external_product_id,external_variant_id:row.external_variant_id};
 const manifest={rows:[targetRow],scope_segments:{A:[row.offer_id]}};
 const binding={...migrationBinding('PRODUCTION'),ref:evidence.target_project_ref,identity:evidence.target_database_identity};
 const child=sealArtifact({kind:'retailer-existing-offer-mixed-batch-execution',state:'DRY_RUN_READY',block:null,
  target_environment:'PRODUCTION',target_project_ref:binding.ref,target_database_identity:binding.identity,retailer_slug:'fit-house',retailer_id:'9',
  expected_migration_fingerprint:binding.fingerprint,expected_migration_versions:binding.versions,
  source_captured_at:capturedAt,source_snapshot_fingerprint:sourceHash,expected_deltas:delta,rows:[row]});
 const expiry=new Date(NOW+3600000).toISOString();
 const packet={executable:false,approval_issued:false,authorized_proposal_sha256:'a'.repeat(64),
  source_capture_at:capturedAt,source_valid_until:expiry,packages:[{segment:'A',child,
   validation:[{artifact_fingerprint:child.artifact_fingerprint,valid:true,status:'DRY_RUN_VALIDATED',row_count:1}]}]};
 const packageFile=path.join(dir,'validation.json');
 const seal={schema_version:1,kind:'exact-manual-offer-confirmation',target_environment:'PRODUCTION',target_project_ref:binding.ref,
  retailer_id:9,retailer_slug:'fit-house',approved_manifest_sha256:activeConfig.manifest_sha256,
  migration_count:binding.versions.length,migration_fingerprint:binding.fingerprint,reviewed_proposal_sha256:packet.authorized_proposal_sha256,
  source:{captured_at:capturedAt,valid_until:expiry,semantic_sha256:sourceHash,raw_sha256:'b'.repeat(64)},
  segments:[{segment:'A',parent_plan_id:randomUUID(),child_plan_id:randomUUID(),reviewed_artifact_fingerprint:child.artifact_fingerprint,
   rows:[{offer_id:row.offer_id,mapping_id:row.retailer_product_id,plan_fingerprint:plan.meta.plan_fingerprint}]}]};
 const indexPath='config/retailers/test-exact-manual-confirmation.json';
 seal.validated_package_sha256=save(packageFile,packet);
 const indexSha=save(path.join(dir,indexPath),seal);
 const manualConfig={...activeConfig,preparation_only:true,exact_manual_confirmation:{path:indexPath,sha256:indexSha}};
 const args={target:'production',mode:'apply',scopeSegment:'A',manualConfirmation:indexSha,validatedPackage:packageFile,sourceCapture:'retained-test-file'};
 const scoped={counts:{},retailer:plan.expected_state.retailer,products:[plan.expected_state.product],
  product_variants:[plan.expected_state.product_variant],retailer_products:[mapping],offers:[plan.expected_state.offer],price_history:[{id:'1'}]};
 return{dir,args,manualConfig,manifest,binding,seal,scoped,save,packageFile};
}

test('manual confirmation loader requires pinned evidence, exact segment, ledger and unexpired source',t=>{
 const f=manualFixture(t);
 const load=(overrides={},runtime=f.manualConfig,binding=f.binding,now=NOW)=>
  loadExactManualConfirmation(f.dir,runtime,{...f.args,...overrides},f.manifest,binding,now);
 const verified=load();
 assert.equal(verified.segment.parent_plan_id,f.seal.segments[0].parent_plan_id);
 assert.equal(verified.segment.child_plan_id,f.seal.segments[0].child_plan_id);
 assert.deepEqual(verified.targetRows,f.manifest.rows);
 assert.throws(()=>load({target:'staging'}));
 assert.throws(()=>load({scopeSegment:'B'}));
 assert.throws(()=>load({manualConfirmation:'1'.repeat(64)}));
 assert.throws(()=>load({}, {...f.manualConfig,preparation_only:false}));
 assert.throws(()=>load({},f.manualConfig,{...f.binding,fingerprint:'3'.repeat(64)}));
 assert.throws(()=>load({},f.manualConfig,f.binding,Date.parse(f.seal.source.valid_until)-20*60000),/minimum parent approval window/);
 assert.throws(()=>load({},f.manualConfig,f.binding,Date.parse(f.seal.source.valid_until)),/source expired/);
 fs.appendFileSync(f.packageFile,' ');
 assert.throws(()=>load(),/SHA mismatch/);
});

test('manual execution reaches registration only after validation and rejects a consumed before-state',async t=>{
 t.mock.method(Date,'now',()=>NOW);
 const f=manualFixture(t),filename=path.join(ROOT,'scripts/fit-house-offer-refresh.js'),source=fs.readFileSync(filename,'utf8');
 const nativeRequire=createRequire(filename);
 const requireForTest=id=>{
  if(id==='./lib/retailer-offer-sync/mixed-refresh-profiles')return{sharedRunnerProfile:()=>f.manualConfig};
  if(id==='./lib/retailer-offer-sync/exact-confirmation-scope')return{...nativeRequire(id),
   loadExactManualConfirmation:(root,...args)=>loadExactManualConfirmation(f.dir,...args)};
  return nativeRequire(id);
 };
 const runtimeModule={exports:{}},harness={state:f.scoped,count:0,registration:null};
 const processStub={env:{}};
 vm.runInNewContext(source+`
 git=(operation)=>operation==="branch"?"main":operation==="status"?"":"a".repeat(40);
 loadApprovedManifest=()=>({manifest:harness.manifest});
 bindManualSource=()=>({snapshot:{captured_at:harness.capture,semantic_source_fingerprint:harness.source,products:[],source_diagnostic:{pagination_completed:true}},variants:[]});
 readManualConfirmationState=async()=>({scoped:harness.state,counts:{offers:1,mappings:1}});
 validate=async()=>{harness.count++;if(harness.fail)throw new Error("SQL_VALIDATION_FAILED");return[];};
 const originalRegister=register;
 module.exports.unapprovedRegister=originalRegister;
 register=async(run,request)=>{if(!validatedManualRuns.has(run))throw new Error("MISSING_PRIVATE_EXECUTION_AUTHORITY");harness.registration=request;throw new Error("REGISTRATION_BOUNDARY");};
 module.exports.verifyManualConfirmationPostflight=verifyManualConfirmationPostflight;
 `,{module:runtimeModule,exports:runtimeModule.exports,require:requireForTest,__dirname:path.dirname(filename),__filename:filename,
  process:processStub,Buffer,console,Date,URL,setTimeout,clearTimeout,harness},{timeout:1000});
 Object.assign(harness,{manifest:f.manifest,capture:capturedAt,source:sourceHash});
 const runtime=runtimeModule.exports;
 const execute=(args=f.args)=>runtime.executeRefresh(args,{guard_results:[]});
 await assert.rejects(runtime.unapprovedRegister({target:'production',artifacts:[],manualConfirmation:{}},{}),/REFRESH_PROFILE_NOT_ACTIVATED/);
 await assert.rejects(execute({target:'production',mode:'apply',scopeSegment:'A'}),/REFRESH_PROFILE_NOT_ACTIVATED/);
 processStub.env.GITHUB_ACTIONS='true';
 await assert.rejects(execute(),/local clean origin\/main/);
 delete processStub.env.GITHUB_ACTIONS;
 harness.fail=true;
 await assert.rejects(execute(),/SQL_VALIDATION_FAILED/);
 assert.equal(harness.registration,null);
 harness.fail=false;
 await assert.rejects(execute(),/REGISTRATION_BOUNDARY/);
 assert.equal(harness.registration.parent_plan_id,f.seal.segments[0].parent_plan_id);
 assert.equal(harness.registration.children[0].child_plan_id,f.seal.segments[0].child_plan_id);
 const final=structuredClone(f.scoped);
 final.offers[0].last_checked_at=capturedAt;
 const run={scopeSegment:'A',artifacts:[harness.registration.children[0].artifact]};
 assert.equal(runtime.verifyManualConfirmationPostflight(run,{scoped:f.scoped},{scoped:final}).timestamps,1);
 const drift=structuredClone(final);
 drift.price_history.push({id:'2'});
 assert.throws(()=>runtime.verifyManualConfirmationPostflight(run,{scoped:f.scoped},{scoped:drift}),/history postflight differs/);
 harness.state=final;
 harness.registration=null;
 await assert.rejects(execute(),/BEFORE_STATE_CHANGED_OR_CONSUMED/);
 assert.equal(harness.registration,null);
 assert.equal(harness.count,2);
});

function sequentialManualFixture(t) {
 const f=manualFixture(t);
 const input=fixture().verificationRecords.slice(0,3);
 const dryRun=buildVerifiedNoChangeDryRun(input,{
  targetEnvironment:'PRODUCTION',targetProjectRef:f.binding.ref,expectedCount:input.length,
  sourceSnapshotSha256s:[sourceHash],now:new Date(NOW),
 });
 const artifact=buildDryRunArtifact(dryRun.records,dryRun.result,{environmentMarker:'production'});
 const packSha=f.save(f.packageFile,artifact);
 fs.writeFileSync(`${f.packageFile}.sha256`,packSha);
 const targets=artifact.plans.map(({resolved_plan:p})=>({
  offer_id:p.offer.id,mapping_id:p.retailer_product.id,external_product_id:p.retailer_product.values.external_product_id,
  external_variant_id:p.retailer_product.values.external_variant_id,canonical_product_id:p.product.id,canonical_variant_id:p.product_variant.id,
 }));
 const approvalRows=targets.map((row,index)=>({
  offer_id:row.offer_id,mapping_id:row.mapping_id,plan_fingerprint:artifact.plans[index].plan_fingerprint,
 }));
 const makeSection=(segment,rows)=>{
  const children=rows.map((row,index)=>({ordinal:index+1,count:1,rows:[row],exact_membership_sha256:engine.canonicalHash([row])}));
  return{segment,count:rows.length,children,exact_membership_sha256:engine.canonicalHash(children.map(child=>child.exact_membership_sha256))};
 };
 const index={schema_version:1,kind:'test-sequential-exact-index',target_environment:'PRODUCTION',target_project_ref:f.binding.ref,
  retailer_id:f.seal.retailer_id,approved_manifest_sha256:f.seal.approved_manifest_sha256,
  migration_count:f.binding.versions.length,migration_fingerprint:f.binding.fingerprint,authorization_granted:false,executable:false,
  source:{...f.seal.source,retained_capture:{sha256:'2'.repeat(64)}},consumed_canary_rows:[],prior_stock_scope_excluded_ids:[],catalogue_hold_ids:[],
  row_count:3,child_count:3,expected_business_delta:{last_checked_at:3,price:0,stock:0},evidence:{original_plans:{sha256:packSha}},
  segments:[makeSection('A',approvalRows.slice(0,2)),makeSection('B',approvalRows.slice(2))],
 };
 const manifest={rows:targets,scope_segments:{A:targets.slice(0,2).map(row=>row.offer_id),B:[targets[2].offer_id]}};
 const file=path.join(f.dir,'approval-index.json');
 function seal(value=index){
  const manualConfirmation=f.save(file,value);
  return {args:{...f.args,manualConfirmation,approvalIndex:file},manualConfig:{...f.manualConfig,exact_manual_confirmation:{
   ...f.manualConfig.exact_manual_confirmation,sequential_sha256:manualConfirmation,sequential_index_kind:index.kind,
  }}};
 }
 const load=({args,manualConfig}=seal(),now=NOW)=>loadExactManualConfirmation(f.dir,manualConfig,args,manifest,f.binding,now);
 return {f,index,manifest,targets,artifact,load,seal};
}

test('sequential manual confirmation binds ordered children, stable IDs and all predecessor rows',t=>{
 const f=sequentialManualFixture(t);
 const sealed=f.seal();
 const a=f.load(sealed);
 const b=f.load({...sealed,args:{...sealed.args,scopeSegment:'B'}});
 assert.deepEqual(a.segment,f.load(sealed).segment);
 assert.equal(new Set([a.segment.parent_plan_id,...a.segment.child_plan_ids,b.segment.parent_plan_id,...b.segment.child_plan_ids]).size,5);
 assert.deepEqual(a.reviewedChildren.map(child=>child.rows[0].offer_id), f.manifest.scope_segments.A);
 for (const row of a.reviewedChildren.flatMap(child=>child.rows))
  assert.deepEqual(row.changed_fields,{price:false,stock:false,url:false,blocked:false});
 assert.deepEqual(b.reviewedChildren.map(child=>child.rows[0].offer_id), f.manifest.scope_segments.B);
 assert.deepEqual(b.predecessorRows,a.targetRows);
 assert.deepEqual(a.predecessorRows,[]);
 assert.throws(()=>f.load({...sealed,args:{...sealed.args,manualConfirmation:'0'.repeat(64)}}),/not pinned/);
 assert.throws(()=>f.load(sealed,Date.parse(f.index.source.valid_until)-30*60000),/minimum parent approval window/);
});

test('sequential manual confirmation rejects altered bytes, child order, excluded rows and commercial authority',t=>{
 const f=sequentialManualFixture(t);
 for (const [alter,message] of [
  [index=>index.segments[0].children.reverse(),/count or fingerprint drift/],
  [index=>{index.segments[0].children[0].ordinal=2;},/child membership drift/],
  [index=>index.catalogue_hold_ids.push(f.targets[0].offer_id),/outside approved segment/],
  [index=>{index.expected_business_delta.price=1;},/aggregate scope drift/],
 ]) {
  const index=structuredClone(f.index);
  alter(index);
  assert.throws(()=>f.load(f.seal(index)),message);
 }
 const sealed=f.seal();
 fs.appendFileSync(sealed.args.approvalIndex,' ');
 assert.throws(()=>f.load(sealed),/SHA mismatch/);
 f.seal();
 fs.appendFileSync(sealed.args.validatedPackage,' ');
 assert.throws(()=>f.load(sealed),/SHA-256 mismatch/);
});

test('shared runner registers the sealed child order and blocks B or a partial replay before registration',async t=>{
 t.mock.method(Date,'now',()=>NOW);
 const f=sequentialManualFixture(t),sealed=f.seal();
 const filename=path.join(ROOT,'scripts/fit-house-offer-refresh.js'),nativeRequire=createRequire(filename);
 const actualStates=new Map(f.artifact.plans.map(({resolved_plan})=>[resolved_plan.offer.id,structuredClone(resolved_plan.expected_state.offer)]));
 const runtimeModule={exports:{}},harness={registrations:[],validated:[]};
 const requireForTest=id=>{
  if(id==='./lib/retailer-offer-sync/mixed-refresh-profiles')return{sharedRunnerProfile:()=>sealed.manualConfig};
  if(id==='./lib/reviewed-catalogue-state')return{
   ...nativeRequire(id),
   readRowManifestState:async(_client,{rows})=>({
    offers:rows.map(row=>actualStates.get(row.offer_id)),retailer_products:rows.map(row=>({id:row.mapping_id})),
   }),
  };
  return nativeRequire(id);
 };
 vm.runInNewContext(fs.readFileSync(filename,'utf8')+`
 git=(operation)=>operation==="branch"?"main":operation==="status"?"":"a".repeat(40);
 loadApprovedManifest=()=>({manifest:harness.manifest});
 bindManualSource=()=>({snapshot:{captured_at:harness.capture,semantic_source_fingerprint:harness.source,products:[],source_diagnostic:{pagination_completed:true}},variants:[]});
 roleCall=async(_target,_role,readOnly,callback)=>{if(!readOnly)throw new Error("UNEXPECTED_WRITE");return{result:await callback({})};};
 validate=async run=>{harness.validated.push(run.artifacts.map(child=>child.rows.map(row=>row.offer_id)));return run.artifacts.map(()=>({result:{valid:true}}));};
 write=()=>{};
 register=async(run,request)=>{if(!validatedManualRuns.has(run))throw new Error("MISSING_PRIVATE_EXECUTION_AUTHORITY");harness.registrations.push(request);throw new Error("REGISTRATION_BOUNDARY");};
 `,{module:runtimeModule,exports:runtimeModule.exports,require:requireForTest,__dirname:path.dirname(filename),__filename:filename,
  process:{env:{}},Buffer,console,Date,URL,setTimeout,clearTimeout,harness},{timeout:1000});
 Object.assign(harness,{manifest:f.manifest,capture:capturedAt,source:sourceHash});
 const execute=segment=>runtimeModule.exports.executeRefresh({...sealed.args,scopeSegment:segment},{guard_results:[]});
 await assert.rejects(execute('B'),/PREDECESSOR_NOT_COMPLETE/);
 assert.equal(harness.validated.length,0);
 await assert.rejects(execute('A'),/REGISTRATION_BOUNDARY/);
 assert.deepEqual(Array.from(harness.registrations[0].children,child=>child.child_plan_id), f.load(sealed).segment.child_plan_ids);
 assert.equal(harness.validated[0].flat().join(','),f.manifest.scope_segments.A.join(','));
 actualStates.get(f.targets[0].offer_id).last_checked_at=capturedAt;
 await assert.rejects(execute('A'),/BEFORE_STATE_CHANGED_OR_CONSUMED/);
 await assert.rejects(execute('B'),/PREDECESSOR_NOT_COMPLETE/);
 assert.equal(harness.registrations.length,1);
 actualStates.get(f.targets[1].offer_id).last_checked_at=capturedAt;
 await assert.rejects(execute('B'),/REGISTRATION_BOUNDARY/);
 assert.equal(harness.validated[1].flat().join(','),f.manifest.scope_segments.B.join(','));
});

test('scheduled apply needs the exact PPLabs cron, protected job, first attempt and whole approved scope',()=>{
 const policy=pplabs.scheduled_execution;
 const args={target:'production',mode:'apply',isolateUnsafe:true};
 const env={GITHUB_ACTIONS:'true',GITHUB_EVENT_NAME:'schedule',GITHUB_REF:'refs/heads/main',GITHUB_WORKFLOW_REF:policy.workflow_ref,
  GITHUB_JOB:policy.job,GITHUB_REPOSITORY:'SupplementScout/supplementscout',GITHUB_RUN_ID:'3',GITHUB_RUN_ATTEMPT:'1',
  GITHUB_SHA:'a'.repeat(40),GITHUB_EVENT_PATH:'test-event.json',[policy.gate]:'true'};
 const evidence=()=>JSON.stringify({schedule:policy.cron});
 assert.equal(scheduledExecutionAllowed(policy,args,env,evidence),true);
 for (const [key,value] of [[policy.gate,'false'],['GITHUB_RUN_ATTEMPT','2'],['GITHUB_JOB','another-job'],
  ['GITHUB_WORKFLOW_REF','workflow@refs/heads/sandbox'],['GITHUB_EVENT_NAME','workflow_dispatch'],['GITHUB_REF','refs/heads/sandbox']])
  assert.equal(scheduledExecutionAllowed(policy,args,{...env,[key]:value},evidence),false,key);
 for (const overrides of [{scopeSegment:'B'},{manualConfirmation:'a'.repeat(64)},{target:'staging'},{isolateUnsafe:false}])
  assert.equal(scheduledExecutionAllowed(policy,{...args,...overrides},env,evidence),false);
 assert.equal(scheduledExecutionAllowed(policy,args,env,()=>JSON.stringify({schedule:'17 8 * * *'})),false);
 const groups=scheduledRowGroups(policy.segments,pplabsManifest,pplabsManifest.rows);
 assert.deepEqual(groups.map(({segment,rows})=>[segment,rows.length,Math.ceil(rows.length/20)]),[['A',671,34],['B',668,34]]);
 const held=['4881','5061','5062','6120','6121','6122'];
 assert.equal(groups.flatMap(group=>group.rows).some(row=>held.includes(row.offer_id)),false);
 assert.throws(()=>scheduledRowGroups(['B'],pplabsManifest,pplabsManifest.rows),/differs from the manifest/);
 const overlap=structuredClone(pplabsManifest);
 overlap.scope_segments.B.push(overlap.scope_segments.A[0]);
 assert.throws(()=>scheduledRowGroups(policy.segments,overlap,pplabsManifest.rows),/overlap/);
});

test('a scheduled partition is independently reconciled before the second parent can register',async()=>{
 const filename=path.join(ROOT,'scripts/fit-house-offer-refresh.js'),nativeRequire=createRequire(filename);
 const fixtureData=fixture();
 const rows=fixtureData.run.artifacts[0].rows.slice(0,2);
 const caseRun=async failA=>{
  const harness={events:[],failA};
  const runtime={exports:{}};
  const requireForTest=id=>{
   if(id==='./retailer-offer-refresh-postflight')return {
    PROFILES:{'precision-performance-labs':{}},capture:async()=>({clock:harness.events.length}),baselineHash:()=> 'test-baseline',
    verifyPostflight(_before,_after,report){
     assert.equal(report.executions.length,1);
     const segment=harness.events.at(-1).split(' ')[1];
     harness.events.push('postflight '+segment);
     if(failA&&segment==='A')throw new Error('INDEPENDENT_POSTFLIGHT_FAILED');
     return {postflight_hash:'verified-'+segment};
    },
   };
   if(id==='./lib/retailer-offer-sync/sequential-execution-progress')return {
    ...nativeRequire(id),summariseCommittedRefresh:()=>({price_history_delta:0}),
   };
   return nativeRequire(id);
  };
  vm.runInNewContext(fs.readFileSync(filename,'utf8')+`
   roleCall=async(_target,kind,readOnly,callback)=>{if(kind!=="validator"||!readOnly)throw new Error("POSTFLIGHT_ROLE_DRIFT");return{result:await callback({})};};
   write=()=>{};
   validate=async run=>{harness.events.push("validate "+run.scheduledSegment);return [{result:{valid:true}}];};
   executeGuardedParent=async run=>{
    if(!validatedScheduledRuns.has(run))throw new Error("PARENT_VALIDATION_REQUIRED");
    harness.events.push("commit "+run.scheduledSegment);
    return {registration:{children:[]},registered:{result:{}},executions:[{result:{status:"APPLIED"}}]};
   };
   module.exports.underTest=executeScheduledParents;
  `,{module:runtime,exports:runtime.exports,require:requireForTest,__dirname:path.dirname(filename),__filename:filename,
    process:{env:{RETAILER_REFRESH_PROFILE:'precision-performance-labs'}},Buffer,console,URL,Date,setTimeout,clearTimeout,harness},{timeout:1000});
  const run={target:'production',scheduledArtifactGroups:['A','B'].map((segment,index)=>({segment,artifacts:[{rows:[rows[index]]}]}))};
  const result=runtime.exports.underTest(run,{result:'PASS'}, {});
  if(failA)await assert.rejects(result,/INDEPENDENT_POSTFLIGHT_FAILED/);
  else assert.equal((await result).registrations.length,2);
  return harness.events;
 };
 assert.deepEqual(await caseRun(false),['validate A','commit A','postflight A','validate B','commit B','postflight B']);
 assert.deepEqual(await caseRun(true),['validate A','commit A','postflight A']);
});

test('PPLabs shipping drift and aggregate stock observations become read-only review cards',()=>{
 const {PROFILES}=require('./lib/automation-review-publication-profiles');
 const publication=PROFILES['precision-performance-labs'];
 assert.equal(publication.manualReviewOnly,true);
 assert.deepEqual(publication.automaticPublicationEvents,['schedule']);
 for(const reason of ['SHIPPING_POLICY_DRIFT','MASS_OOS']){
  const card=publication.reviewCard({price:'70.00',shipping_cost:'2.49',total_price:'72.49',in_stock:true},{
   action:'READ_ONLY_REVIEW',evidence_reason:reason,
  });
  assert.equal(card.operationType,'MANUAL_REVIEW');
  assert.deepEqual(card.proposedState,{catalogue_action:'KEEP_UNCHANGED',review_only:true,automatic_action:false});
 }
});
