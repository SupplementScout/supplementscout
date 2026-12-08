-- Captured READ ONLY from production 8 December 2026, before H&B migration.
-- Exact existing approval/child-ledger bodies and security; isolated test input only.
CREATE OR REPLACE FUNCTION public.retailer_catalogue_production_approve_fixture_internal(p_approval jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare v_id uuid; v_package jsonb; v_actual_ledger text;
begin
  if not public.atomic_import_has_exact_keys(p_approval,array['schema_version','package_id','package_fingerprint','target_environment','production_project_ref','production_database_identity','fixture_id','fixture_fingerprint','fixture_build_commit','source_snapshot_fingerprint','canonical_snapshot_fingerprint','adapter_fingerprint','policy_fingerprint','code_commit','expected_migration_identifiers','expected_migration_ledger_fingerprint','canonical_decisions','approved_by','expires_at']) then perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid production fixture approval keys'); end if;
  perform public.retailer_catalogue_production_runtime_guard(p_approval->>'target_environment',p_approval->>'production_project_ref',p_approval->>'production_database_identity');
  if p_approval->>'fixture_id'<>'jons-production-canary-real-10-v1-20260717' or p_approval->>'fixture_fingerprint'<>'2c62a82c169ee20fab8a86c125423aa50b2d9613283907c408726d4ed89981f5' then perform public.retailer_catalogue_raise('RSBI_CANONICAL_SNAPSHOT_STALE','Fixture identity rejected'); end if;
  if (p_approval->>'fixture_build_commit')!~'^[0-9a-f]{40}$' or (p_approval->>'code_commit')!~'^[0-9a-f]{40}$' then perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Fixture/package commit is invalid'); end if;
  if nullif(trim(p_approval->>'approved_by'),'') is null or p_approval->>'approved_by' in ('service_role','production-executor') or (p_approval->>'expires_at')::timestamptz<=now() or (p_approval->>'expires_at')::timestamptz>now()+interval '120 minutes' then perform public.retailer_catalogue_raise('RSBI_APPROVAL_EXPIRED','Fixture approval operator or expiry rejected'); end if;
  if p_approval#>>'{canonical_decisions,50844992602450}' is distinct from 'APPROVE_SIMPLE_CANONICAL' or p_approval#>>'{canonical_decisions,53951719768402}' is distinct from 'APPROVE_SIMPLE_CANONICAL' or p_approval#>>'{canonical_decisions,51935656018258,product_id}' is distinct from '91' or p_approval#>>'{canonical_decisions,51935656018258,variant_id}' is distinct from '39' then perform public.retailer_catalogue_raise('RSBI_CANONICAL_SNAPSHOT_STALE','Canonical decision approval rejected'); end if;
  v_package:=p_approval-array['canonical_decisions','approved_by','expires_at'];
  if p_approval->>'package_fingerprint' is distinct from public.retailer_catalogue_production_package_fingerprint(v_package) then perform public.retailer_catalogue_raise('RSBI_SOURCE_HASH_MISMATCH','Immutable production package fingerprint mismatch'); end if;
  v_actual_ledger:=public.retailer_catalogue_assert_migration_ledger(p_approval->'expected_migration_identifiers',p_approval->>'expected_migration_ledger_fingerprint');
  insert into public.retailer_catalogue_production_fixture_approvals(package_id,package_fingerprint,fixture_id,fixture_fingerprint,fixture_build_commit,project_ref,database_identity,migration_ledger_fingerprint,expected_migration_identifiers,source_snapshot_fingerprint,canonical_snapshot_fingerprint,adapter_fingerprint,policy_fingerprint,code_commit,canonical_decisions,approved_by,expires_at)
  values((p_approval->>'package_id')::uuid,p_approval->>'package_fingerprint',p_approval->>'fixture_id',p_approval->>'fixture_fingerprint',p_approval->>'fixture_build_commit',p_approval->>'production_project_ref',p_approval->>'production_database_identity',v_actual_ledger,p_approval->'expected_migration_identifiers',p_approval->>'source_snapshot_fingerprint',p_approval->>'canonical_snapshot_fingerprint',p_approval->>'adapter_fingerprint',p_approval->>'policy_fingerprint',p_approval->>'code_commit',p_approval->'canonical_decisions',trim(p_approval->>'approved_by'),(p_approval->>'expires_at')::timestamptz) returning id into v_id;
  return jsonb_build_object('fixture_approval_id',v_id,'status','APPROVED','actual_migration_ledger_fingerprint',v_actual_ledger);
end
$function$;
revoke all on function retailer_catalogue_production_approve_fixture_internal(jsonb) from public;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_approve_batch_unreviewed_internal(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare v_child public.retailer_catalogue_child_plans%rowtype; v_parent public.retailer_catalogue_parent_plans%rowtype; v_id uuid; v_manifest jsonb; v_parent_approval jsonb; v_child_approval jsonb; v_execution text; v_actual_migration text;
begin
  if not public.atomic_import_has_exact_keys(p_request,array['schema_version','child_plan_id','parent_plan_fingerprint','child_plan_fingerprint','artifact','execution_fingerprint','expected_migration_versions','expected_migration_fingerprint','migration_fingerprint_algorithm','migration_fingerprint_version','approved_by','expires_at','production_project_ref','production_database_identity']) then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid mixed approval keys');
  end if;
  if p_request->>'schema_version'<>'1' or p_request->>'execution_fingerprint'!~'^[0-9a-f]{64}$' or (p_request->>'expires_at')::timestamptz<=now() or (p_request->>'expires_at')::timestamptz>now()+interval '15 minutes' then
    perform public.retailer_catalogue_raise('RSBI_APPROVAL_EXPIRED','Mixed approval expiry/fingerprint invalid');
  end if;
  perform public.retailer_catalogue_production_runtime_guard('PRODUCTION',p_request->>'production_project_ref',p_request->>'production_database_identity');
  v_manifest:=p_request->'artifact'; perform public.retailer_offer_sync_validate_manifest(v_manifest);
  if p_request->'expected_migration_versions' is distinct from v_manifest->'expected_migration_versions'
     or p_request->>'expected_migration_fingerprint' is distinct from v_manifest->>'expected_migration_fingerprint'
     or p_request->>'migration_fingerprint_algorithm' is distinct from v_manifest->>'migration_fingerprint_algorithm'
     or p_request->>'migration_fingerprint_version' is distinct from v_manifest->>'migration_fingerprint_version' then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_HASH_MISMATCH','Approval migration binding does not match artifact');
  end if;
  v_actual_migration:=public.retailer_catalogue_assert_migration_ledger_for_child(v_manifest->'expected_migration_versions',v_manifest->>'expected_migration_fingerprint',(p_request->>'child_plan_id')::uuid);
  select * into v_child from public.retailer_catalogue_child_plans where id=(p_request->>'child_plan_id')::uuid for update;
  if not found then perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Child not found'); end if;
  select * into v_parent from public.retailer_catalogue_parent_plans where id=v_child.parent_plan_id for update;
  if v_child.status<>'PLANNED' or v_parent.status not in ('PLANNED','APPROVED','PARTIALLY_APPLIED') or v_parent.parent_plan_fingerprint is distinct from p_request->>'parent_plan_fingerprint' or v_child.child_plan_fingerprint is distinct from p_request->>'child_plan_fingerprint'
     or v_child.child_plan_fingerprint is distinct from v_manifest->>'artifact_fingerprint' or v_child.expected_deltas is distinct from v_manifest->'expected_deltas' or v_child.plan_json is distinct from v_manifest
     or v_child.retailer_id is distinct from (v_manifest->>'retailer_id')::bigint or v_child.target_environment is distinct from v_manifest->>'target_environment' or v_child.source_snapshot_fingerprint is distinct from v_manifest->>'source_snapshot_fingerprint' or v_child.adapter_fingerprint is distinct from v_manifest->>'adapter_fingerprint' or v_child.policy_fingerprint is distinct from v_manifest->>'policy_fingerprint' or v_child.code_commit is distinct from v_manifest->>'code_commit' or v_child.expected_state_fingerprint is distinct from v_manifest->>'expected_state_fingerprint'
     or v_manifest->>'target_project_ref' is distinct from p_request->>'production_project_ref' or v_manifest->>'target_database_identity' is distinct from p_request->>'production_database_identity' then
    perform public.retailer_catalogue_raise('RSBI_CHILD_FINGERPRINT_MISMATCH','Approved child does not exactly bind the artifact');
  end if;
  
  if v_parent.status in ('APPROVED','PARTIALLY_APPLIED') then
    if v_parent.approval_id is null or v_parent.approval_expires_at<=now()
       or v_parent.approved_by is distinct from trim(p_request->>'approved_by') then
      perform public.retailer_catalogue_raise('RSBI_APPROVAL_EXPIRED','Parent approval is expired or belongs to another identity');
    end if;
    if v_parent.source_snapshot_fingerprint is distinct from v_child.source_snapshot_fingerprint
       or v_parent.adapter_fingerprint is distinct from v_child.adapter_fingerprint
       or v_parent.policy_fingerprint is distinct from v_child.policy_fingerprint
       or v_parent.code_commit is distinct from v_child.code_commit
       or v_parent.expected_state_fingerprint is distinct from v_child.expected_state_fingerprint
       or v_child.parent_plan_fingerprint is distinct from v_parent.parent_plan_fingerprint then
      perform public.retailer_catalogue_raise('RSBI_PARENT_FINGERPRINT_MISMATCH','Parent and child immutable bindings differ');
    end if;
    if (select count(*) from public.retailer_catalogue_child_plans c where c.parent_plan_id=v_parent.id)<>v_child.batch_count
       or v_child.batch_index<>(select count(*) from public.retailer_catalogue_child_plans c where c.parent_plan_id=v_parent.id and c.status='APPLIED')
       or exists(select 1 from public.retailer_catalogue_child_plans c where c.parent_plan_id=v_parent.id and c.batch_index<v_child.batch_index and c.status<>'APPLIED')
       or exists(select 1 from public.retailer_catalogue_child_plans c where c.parent_plan_id=v_parent.id and c.batch_index>v_child.batch_index and c.status<>'PLANNED') then
      perform public.retailer_catalogue_raise('RSBI_DEPENDENCY_NOT_APPLIED','Child is not the next exact ordinal');
    end if;
    if v_parent.child_manifest->(v_child.batch_index) is null
       or v_parent.child_manifest->(v_child.batch_index)->>'child_plan_id' is distinct from v_child.id::text
       or v_parent.child_manifest->(v_child.batch_index)->>'child_plan_fingerprint' is distinct from v_child.child_plan_fingerprint
       or v_parent.child_manifest->(v_child.batch_index)->>'batch_index' is distinct from v_child.batch_index::text
       or v_parent.child_manifest->(v_child.batch_index)->>'batch_count' is distinct from v_child.batch_count::text
       or v_parent.child_manifest->(v_child.batch_index)->'record_ids' is distinct from v_child.record_ids
       or v_child.child_plan_fingerprint is distinct from public.retailer_catalogue_sha256_json(v_child.plan_json-'artifact_fingerprint') then
      perform public.retailer_catalogue_raise('RSBI_CHILD_FINGERPRINT_MISMATCH','Child manifest or payload hash changed');
    end if;
    if exists(select 1 from public.retailer_offer_sync_batch_approvals a join public.retailer_catalogue_child_plans c on c.id=a.child_plan_id where c.parent_plan_id=v_parent.id and a.consumed_at is null and a.expires_at>now()) then
      perform public.retailer_catalogue_raise('RSBI_REPLAY_BLOCKED','Another active child approval exists');
    end if;
  end if;
  v_execution:=public.retailer_catalogue_sha256_json
(jsonb_build_object('child_plan_id',v_child.id,'artifact_fingerprint',v_manifest->>'artifact_fingerprint','target_environment','PRODUCTION','project_ref',p_request->>'production_project_ref','database_identity',p_request->>'production_database_identity','expected_migration_versions',v_manifest->'expected_migration_versions','expected_migration_fingerprint',v_manifest->>'expected_migration_fingerprint','migration_fingerprint_algorithm',v_manifest->>'migration_fingerprint_algorithm','migration_fingerprint_version',v_manifest->>'migration_fingerprint_version'));
  if v_execution is distinct from p_request->>'execution_fingerprint' then perform public.retailer_catalogue_raise('RSBI_CHILD_FINGERPRINT_MISMATCH','Execution fingerprint is not deterministic'); end if;
  
  if v_parent.status='PLANNED' then
    v_parent_approval:=public.approve_retailer_catalogue_parent_plan(v_parent.id,v_parent.parent_plan_fingerprint,trim(p_request->>'approved_by'),(p_request->>'expires_at')::timestamptz);
  else
    v_parent_approval:=jsonb_build_object('parent_plan_id',v_parent.id,'approval_id',v_parent.approval_id,'status',v_parent.status,'expires_at',v_parent.approval_expires_at,'noop',true);
  end if;

  v_child_approval:=public.approve_retailer_catalogue_child_plan(v_child.id,(v_parent_approval->>'approval_id')::uuid,v_parent.parent_plan_fingerprint,v_child.child_plan_fingerprint,(p_request->>'expires_at')::timestamptz);
  insert into public.retailer_offer_sync_batch_approvals(child_plan_id,artifact_fingerprint,execution_fingerprint,target_environment,project_ref,database_identity,expected_migration_versions,expected_migration_fingerprint,migration_fingerprint_algorithm,migration_fingerprint_version,approved_manifest,expected_deltas,approved_by,expires_at)
  values(v_child.id,v_manifest->>'artifact_fingerprint',p_request->>'execution_fingerprint','PRODUCTION',p_request->>'production_project_ref',p_request->>'production_database_identity',v_manifest->'expected_migration_versions',v_actual_migration,v_manifest->>'migration_fingerprint_algorithm',v_manifest->>'migration_fingerprint_version',v_manifest,v_manifest->'expected_deltas',trim(p_request->>'approved_by'),(p_request->>'expires_at')::timestamptz) returning id into v_id;
  return jsonb_build_object('approval_id',v_id,'parent_approval_id',v_parent_approval->>'approval_id','child_approval_id',v_child_approval->>'approval_id','child_plan_id',v_child.id,'status','APPROVED','row_count',jsonb_array_length(v_manifest->'rows'),'actual_migration_fingerprint',v_actual_migration,'business_writes',0);
end
$function$;
revoke all on function retailer_offer_sync_approve_batch_unreviewed_internal(jsonb) from public;
grant execute on function retailer_offer_sync_approve_batch_unreviewed_internal(jsonb) to retailer_catalogue_production_approver;

CREATE OR REPLACE FUNCTION public.retailer_catalogue_assert_migration_ledger_for_child(p_expected_identifiers jsonb, p_expected_fingerprint text, p_child_plan_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_ledger jsonb;
  v_actual_identifiers jsonb;
  v_actual_fingerprint text;
  v_child public.retailer_catalogue_child_plans%rowtype;
  v_parent public.retailer_catalogue_parent_plans%rowtype;
  v_expected_with_migration jsonb;
begin
  v_ledger := public.retailer_catalogue_actual_migration_ledger();
  select coalesce(jsonb_agg(value->>'identifier' order by (value->>'ordinal')::integer),'[]'::jsonb)
  into v_actual_identifiers
  from jsonb_array_elements(v_ledger->'migrations');
  v_actual_fingerprint := public.retailer_catalogue_sha256_json(v_ledger);

  if jsonb_typeof(p_expected_identifiers)='array'
     and v_actual_identifiers is not distinct from p_expected_identifiers
     and v_actual_fingerprint is not distinct from p_expected_fingerprint then
    return v_actual_fingerprint;
  end if;

  select * into v_child from public.retailer_catalogue_child_plans where id=p_child_plan_id;
  if found then
    select * into v_parent from public.retailer_catalogue_parent_plans where id=v_child.parent_plan_id;
  end if;
  v_expected_with_migration := coalesce(p_expected_identifiers,'[]'::jsonb)
    || to_jsonb('20260722140000_renew_and_resume_sequential_sync_plans'::text);

  if v_parent.id='be94ac00-4f61-44f8-8e2e-1aa4ae4dc6ba'::uuid
     and v_parent.target_environment='STAGING'
     and v_parent.parent_plan_fingerprint='752a8bf3c12dbd8aafa66b4bac8b0df6cb08056161538abe1c3bb83dd391d2cc'
     and v_child.parent_plan_fingerprint=v_parent.parent_plan_fingerprint
     and p_expected_identifiers is not distinct from v_child.plan_json->'expected_migration_versions'
     and p_expected_fingerprint is not distinct from v_child.plan_json->>'expected_migration_fingerprint'
     and v_actual_identifiers is not distinct from v_expected_with_migration
     and exists (
       select 1 from jsonb_array_elements(v_parent.audit_log) event
       where event->>'event'='EXACT_STAGING_PARENT_APPROVAL_RENEWED'
         and event->>'migration'='20260722140000'
     ) then
    return p_expected_fingerprint;
  end if;

  perform public.retailer_catalogue_raise(
    'RSBI_SOURCE_HASH_MISMATCH',
    'Actual migration ledger does not match the approved child package',
    jsonb_build_object('actual_fingerprint',v_actual_fingerprint,'actual_identifiers',v_actual_identifiers,'child_plan_id',p_child_plan_id)
  );
  return null;
end
$function$;
revoke all on function retailer_catalogue_assert_migration_ledger_for_child(jsonb,text,uuid) from public;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_execute_batch_unreviewed_internal(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare v_approval public.retailer_offer_sync_batch_approvals%rowtype; v_child public.retailer_catalogue_child_plans%rowtype; v_parent public.retailer_catalogue_parent_plans%rowtype; v_row jsonb; v_plan jsonb; v_row_approval jsonb; v_row_result jsonb; v_current_state jsonb; v_run jsonb; v_run_id uuid; v_before jsonb:='[]'; v_after jsonb:='[]'; v_history_ids jsonb:='[]'; v_approval_ids jsonb:='[]'; v_before_counts jsonb; v_after_counts jsonb; v_expected_history integer; v_actual_history integer; v_result jsonb; v_manifest_id uuid; v_actual_deltas jsonb; v_price_updates integer; v_shipping_updates integer; v_total_updates integer; v_stock_updates integer; v_offer_url_updates integer; v_mapping_url_updates integer; v_mapping_time_updates integer; v_checked_updates integer; v_other_before text; v_protected_before text; v_actual_migration text;
begin
  if not public.atomic_import_has_exact_keys(p_request,array['schema_version','approval_id','execution_fingerprint','expected_migration_versions','expected_migration_fingerprint','migration_fingerprint_algorithm','migration_fingerprint_version','production_project_ref','production_database_identity','requested_at','explicit_allow']) or coalesce((p_request->>'explicit_allow')::boolean,false)=false then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid mixed execution request');
  end if;
  perform public.retailer_catalogue_production_runtime_guard('PRODUCTION',p_request->>'production_project_ref',p_request->>'production_database_identity');
  select * into v_approval from public.retailer_offer_sync_batch_approvals where id=(p_request->>'approval_id')::uuid for update;
  if not found then perform public.retailer_catalogue_raise('RSBI_APPROVAL_MISMATCH','Batch approval not found'); end if;
  if p_request->'expected_migration_versions' is distinct from v_approval.expected_migration_versions
     or p_request->>'expected_migration_fingerprint' is distinct from v_approval.expected_migration_fingerprint
     or p_request->>'migration_fingerprint_algorithm' is distinct from v_approval.migration_fingerprint_algorithm
     or p_request->>'migration_fingerprint_version' is distinct from v_approval.migration_fingerprint_version then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_HASH_MISMATCH','Mixed execution migration binding mismatch');
  end if;
  v_actual_migration:=public.retailer_catalogue_assert_migration_ledger(v_approval.expected_migration_versions,v_approval.expected_migration_fingerprint);
  if v_approval.consumed_at is not null then return coalesce(v_approval.result,'{}')||jsonb_build_object('code','RSBI_REPLAY_BLOCKED','noop',true,'business_writes',0); end if;
  if v_approval.expires_at<=now() or v_approval.execution_fingerprint is distinct from p_request->>'execution_fingerprint' then perform public.retailer_catalogue_raise('RSBI_APPROVAL_EXPIRED','Batch approval expired or mismatched'); end if;
  perform public.retailer_offer_sync_validate_manifest(v_approval.approved_manifest);
  select * into v_child from public.retailer_catalogue_child_plans where id=v_approval.child_plan_id for update; select * into v_parent from public.retailer_catalogue_parent_plans where id=v_child.parent_plan_id for update;
  if v_child.status<>'APPROVED' then perform public.retailer_catalogue_raise('RSBI_INVALID_TRANSITION','Child is not approved'); end if;
  for v_row in select value from jsonb_array_elements(v_approval.approved_manifest->'rows') order by (value->>'offer_id')::bigint loop
    perform pg_advisory_xact_lock((v_row->>'offer_id')::bigint); perform 1 from public.offers where id=(v_row->>'offer_id')::bigint for update;
    perform public.validate_product_import_plan_read_only(v_row->'atomic_plan');
    v_before:=v_before||jsonb_build_array(public.retailer_offer_sync_row_state((v_row->>'offer_id')::bigint));
  end loop;
  v_before_counts:=public.retailer_catalogue_business_counts(); v_other_before:=public.retailer_catalogue_other_retailer_fingerprint_v2(v_child.retailer_id); v_protected_before:=public.retailer_catalogue_protected_shared_fingerprint();
  v_run:=public.begin_retailer_catalogue_child_apply(v_child.id,v_parent.parent_plan_fingerprint,v_child.child_plan_fingerprint,v_child.source_snapshot_fingerprint,v_child.canonical_snapshot_fingerprint,v_child.adapter_fingerprint,v_child.policy_fingerprint,v_child.code_commit,v_child.expected_state_fingerprint,'retailer_offer_sync');
  v_run_id:=(v_run->>'run_id')::uuid;
  for v_row in select value from jsonb_array_elements(v_approval.approved_manifest->'rows') order by (value->>'offer_id')::bigint loop
    v_plan:=v_row->'atomic_plan';
    v_row_approval:=public.approve_product_import_plan(v_plan,v_approval.artifact_fingerprint,'mbs-'||left(v_approval.execution_fingerprint,16)||'-'||lpad((v_row->>'offer_id'),12,'0')||'-'||left(v_plan#>>'{meta,plan_fingerprint}',16),'retailer_offer_mixed_batch',least(v_approval.expires_at,now()+interval '15 minutes'));
    v_row_result:=public.apply_approved_product_import_plan((v_row_approval->>'approval_id')::uuid,v_approval.artifact_fingerprint,v_plan#>>'{meta,plan_fingerprint}',v_plan#>>'{meta,source_row_fingerprint}',(v_plan#>>'{retailer,id}')::bigint,v_plan#>>'{meta,plan_kind}',v_row_approval->>'run_id');
    v_approval_ids:=v_approval_ids||jsonb_build_array(v_row_approval->>'approval_id');
    if v_row_result ? 'price_history_id' and nullif(v_row_result->>'price_history_id','') is not null then v_history_ids:=v_history_ids||jsonb_build_array(v_row_result->>'price_history_id'); end if;
  end loop;
  for v_row in select value from jsonb_array_elements(v_approval.approved_manifest->'rows') order by (value->>'offer_id')::bigint loop
    v_current_state:=public.retailer_offer_sync_row_state((v_row->>'offer_id')::bigint);
    v_after:=v_after||jsonb_build_array(v_current_state);
    v_plan:=v_row->'atomic_plan';
    if v_current_state->>'last_checked_at' is distinct from to_char((v_approval.approved_manifest->>'source_captured_at')::timestamptz at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
       or v_current_state->>'price' is distinct from v_plan#>>'{offer,values,price}'
       or v_current_state->>'shipping_cost' is distinct from v_plan#>>'{offer,values,shipping_cost}'
       or v_current_state->>'total_price' is distinct from v_plan#>>'{offer,values,total_price}'
       or (v_current_state->>'in_stock')::boolean is distinct from (v_plan#>>'{offer,values,in_stock}')::boolean
       or v_current_state->>'offer_url' is distinct from v_plan#>>'{offer,values,url}'
       or v_current_state->>'mapping_url' is distinct from v_plan#>>'{retailer_product,values,external_url}' then
      perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Exact mixed post-state mismatch');
    end if;
  end loop;
  select count(*) filter(where b.value->>'price' is distinct from a.value->>'price'),count(*) filter(where b.value->>'shipping_cost' is distinct from a.value->>'shipping_cost'),count(*) filter(where b.value->>'total_price' is distinct from a.value->>'total_price'),count(*) filter(where b.value->>'in_stock' is distinct from a.value->>'in_stock'),count(*) filter(where b.value->>'offer_url' is distinct from a.value->>'offer_url'),count(*) filter(where b.value->>'mapping_url' is distinct from a.value->>'mapping_url'),count(*) filter(where b.value->>'mapping_updated_at' is distinct from a.value->>'mapping_updated_at'),count(*) filter(where b.value->>'last_checked_at' is distinct from a.value->>'last_checked_at')
  into v_price_updates,v_shipping_updates,v_total_updates,v_stock_updates,v_offer_url_updates,v_mapping_url_updates,v_mapping_time_updates,v_checked_updates
  from jsonb_array_elements(v_before) b(value) join jsonb_array_elements(v_after) a(value) on a.value->>'offer_id'=b.value->>'offer_id';
  v_after_counts:=public.retailer_catalogue_business_counts(); v_expected_history:=coalesce((v_approval.expected_deltas#>>'{row_count_deltas,price_history}')::integer,0); v_actual_history:=(v_after_counts->>'price_history')::integer-(v_before_counts->>'price_history')::integer;
  v_actual_deltas:=jsonb_build_object('row_count_deltas',jsonb_build_object('products',(v_after_counts->>'products')::int-(v_before_counts->>'products')::int,'product_variants',(v_after_counts->>'product_variants')::int-(v_before_counts->>'product_variants')::int,'retailer_products',(v_after_counts->>'retailer_products')::int-(v_before_counts->>'retailer_products')::int,'offers',(v_after_counts->>'offers')::int-(v_before_counts->>'offers')::int,'price_history',v_actual_history),'logical_field_deltas',jsonb_build_object('offer_price_updates',v_price_updates,'offer_shipping_updates',v_shipping_updates,'offer_total_updates',v_total_updates,'offer_stock_updates',v_stock_updates,'offer_url_updates',v_offer_url_updates,'mapping_url_updates',v_mapping_url_updates,'mapping_updated_at_updates',v_mapping_time_updates,'last_checked_at_updates',v_checked_updates));
  if v_actual_deltas is distinct from v_approval.expected_deltas or v_actual_history<>v_expected_history or jsonb_array_length(v_approval_ids)<>jsonb_array_length(v_approval.approved_manifest->'rows')
     or public.retailer_catalogue_other_retailer_fingerprint_v2(v_child.retailer_id) is distinct from v_other_before or public.retailer_catalogue_protected_shared_fingerprint() is distinct from v_protected_before then
    perform public.retailer_catalogue_raise('RSBI_EXPECTED_DELTA_MISMATCH','Exact mixed batch deltas mismatch');
  end if;
  v_result:=jsonb_build_object('status','APPLIED','child_plan_id',v_child.id,'run_id',v_run_id,'row_approvals_created',jsonb_array_length(v_approval_ids),'row_approvals_consumed',jsonb_array_length(v_approval_ids),'expected_deltas',v_approval.expected_deltas,'price_history_delta',v_actual_history,'execution_fingerprint',v_approval.execution_fingerprint,'actual_migration_fingerprint',v_actual_migration,'business_writes',jsonb_array_length(v_approval.approved_manifest->'rows'));
  perform public.complete_retailer_catalogue_child_apply(v_run_id,v_parent.parent_plan_fingerprint,v_child.child_plan_fingerprint,v_after_counts,v_result,'retailer_offer_sync');
  insert into public.retailer_catalogue_production_recovery_manifests(package_id,package_fingerprint,child_plan_id,apply_run_id,dependency_group,execution_fingerprint,rollback_manifest_fingerprint,created_product_ids,created_variant_ids,created_mapping_ids,created_offer_ids,created_price_history_ids,updated_before_state,ownership,reverse_dependency_order,before_counts,other_retailer_fingerprint,protected_shared_fingerprint,orphan_counts,applied_owned_state_fingerprint,mixed_batch_artifact_fingerprint,mixed_batch_before_state,mixed_batch_applied_state,mixed_batch_migration_versions,mixed_batch_expected_migration_fingerprint,mixed_batch_migration_fingerprint_algorithm,mixed_batch_migration_fingerprint_version,mixed_batch_execution_migration_fingerprint)
  values(v_approval.id,v_approval.artifact_fingerprint,v_child.id,v_run_id,v_child.dependency_group,v_approval.execution_fingerprint,public.retailer_catalogue_sha256_json(jsonb_build_object('before',v_before,'after',v_after,'history',v_history_ids)),'[]','[]','[]','[]',v_history_ids,v_before,jsonb_build_object('kind','MIXED_EXISTING_OFFER_UPDATE','price_history_state',(select coalesce(jsonb_agg(jsonb_build_object('id',ph.id::text,'offer_id',ph.offer_id::text,'price',public.atomic_import_decimal_string(ph.price),'shipping_cost',case when ph.shipping_cost is null then null else to_jsonb(public.atomic_import_decimal_string(ph.shipping_cost)) end,'total_price',case when ph.total_price is null then null else to_jsonb(public.atomic_import_decimal_string(ph.total_price)) end,'checked_at',to_char(ph.checked_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) order by ph.id),'[]'::jsonb) from public.price_history ph where ph.id in(select value::bigint from jsonb_array_elements_text(v_history_ids)))),'[]',v_before_counts,v_other_before,v_protected_before,public.retailer_catalogue_orphan_counts(),public.retailer_catalogue_sha256_json(v_after),v_approval.artifact_fingerprint,v_before,v_after,v_approval.expected_migration_versions,v_approval.expected_migration_fingerprint,v_approval.migration_fingerprint_algorithm,v_approval.migration_fingerprint_version,v_actual_migration) returning id into v_manifest_id;
  v_result:=v_result||jsonb_build_object('recovery_manifest_id',v_manifest_id);
  update public.retailer_offer_sync_batch_approvals set consumed_at=now(),result=v_result where id=v_approval.id;
  return v_result;
end
$function$;
revoke all on function retailer_offer_sync_execute_batch_unreviewed_internal(jsonb) from public;
grant execute on function retailer_offer_sync_execute_batch_unreviewed_internal(jsonb) to retailer_catalogue_production_executor;
