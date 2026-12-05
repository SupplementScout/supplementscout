begin;
-- Owner-approved release candidate. Existing validator/proof/executor only.
set local lock_timeout='5s';
set local statement_timeout='60s';

-- Reuse the existing write lock and selected-migration preflight contract.
select pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
lock table public.retailer_catalogue_parent_plans in share mode;
lock table public.automation_review_execution_requests in share mode;
do $activity$
declare v_selected_preflight_blockers jsonb;
begin
  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  with active_control as (
    select 'CATALOGUE_PARENT'::text kind,id::text id,status::text status
      from public.retailer_catalogue_parent_plans
     where status not in ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    union all
    select 'REVIEW_EXECUTION',id::text,status::text
      from public.automation_review_execution_requests
     where status in ('QUEUED','DISPATCHED','EXECUTING')
  )
  select coalesce(jsonb_agg(to_jsonb(active_control) order by kind,id),'[]'::jsonb) as blockers
    into v_selected_preflight_blockers from active_control;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  if jsonb_array_length(v_selected_preflight_blockers)>0 then
    raise exception 'CONFIRMED_PRICE_POLICY_ACTIVE_CONTROL: %',v_selected_preflight_blockers;
  end if;
end
$activity$;

do $guard$
begin
  if current_user<>'postgres'
     or public.retailer_catalogue_actual_database_target()->>'target_environment' is distinct from 'PRODUCTION'
     or public.retailer_catalogue_actual_database_target()->>'project_ref' is distinct from 'aftboxmrdgyhizicfsfu'
     or public.retailer_catalogue_actual_database_target()->>'database_identity' is distinct from 'supplementscout-production:aftboxmrdgyhizicfsfu' then
    raise exception 'CONFIRMED_PRICE_POLICY_TARGET_MISMATCH';
  end if;
  if encode(sha256(convert_to((select prosrc from pg_proc where oid=to_regprocedure('require_retailer_price_confirmation(jsonb,text,text)')),'UTF8')),'hex') is distinct from '20f0805383050d50849413077f0aacd2c1433b7fecc9aee4890cf2306c0bb485' then
    raise exception 'CONFIRMED_PRICE_POLICY_LINEAGE_MISMATCH: require_retailer_price_confirmation(jsonb,text,text)';
  end if;
  if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('require_retailer_price_confirmation(jsonb,text,text)')
    and pg_get_userbyid(p.proowner)='postgres'
    and p.proacl::text is not distinct from '{postgres=X/postgres}'
    and p.prosecdef=true
    and p.provolatile='v'
    and p.proconfig is not distinct from array['search_path=public, pg_temp']::text[]) then
    raise exception 'CONFIRMED_PRICE_POLICY_SECURITY_LINEAGE_MISMATCH: require_retailer_price_confirmation(jsonb,text,text)';
  end if;
  if encode(sha256(convert_to((select prosrc from pg_proc where oid=to_regprocedure('retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb)')),'UTF8')),'hex') is distinct from '9cdd15e6d7ea2549c2912ed58e1151bfa3138da73cec4a9695221dac1987adfe' then
    raise exception 'CONFIRMED_PRICE_POLICY_LINEAGE_MISMATCH: retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb)';
  end if;
  if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb)')
    and pg_get_userbyid(p.proowner)='postgres'
    and p.proacl::text is not distinct from '{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}'
    and p.prosecdef=true
    and p.provolatile='s'
    and p.proconfig is not distinct from array['search_path=pg_catalog, public, pg_temp']::text[]) then
    raise exception 'CONFIRMED_PRICE_POLICY_SECURITY_LINEAGE_MISMATCH: retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb)';
  end if;
  if encode(sha256(convert_to((select prosrc from pg_proc where oid=to_regprocedure('retailer_offer_sync_validate_batch_read_only_internal(jsonb)')),'UTF8')),'hex') is distinct from 'f535004331193ce94df6977aaebab43d966d56e800375fcf21b98af74b94140c' then
    raise exception 'CONFIRMED_PRICE_POLICY_LINEAGE_MISMATCH: retailer_offer_sync_validate_batch_read_only_internal(jsonb)';
  end if;
  if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('retailer_offer_sync_validate_batch_read_only_internal(jsonb)')
    and pg_get_userbyid(p.proowner)='postgres'
    and p.proacl::text is not distinct from '{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}'
    and p.prosecdef=true
    and p.provolatile='s'
    and p.proconfig is not distinct from array['search_path=pg_catalog, public, pg_temp']::text[]) then
    raise exception 'CONFIRMED_PRICE_POLICY_SECURITY_LINEAGE_MISMATCH: retailer_offer_sync_validate_batch_read_only_internal(jsonb)';
  end if;
  if encode(sha256(convert_to((select prosrc from pg_proc where oid=to_regprocedure('retailer_offer_sync_validate_manifest(jsonb)')),'UTF8')),'hex') is distinct from '8962a3145c59cd39e915c257cf68baca0be0964540fb2d66af0387c44cf71336' then
    raise exception 'CONFIRMED_PRICE_POLICY_LINEAGE_MISMATCH: retailer_offer_sync_validate_manifest(jsonb)';
  end if;
  if not exists(select 1 from pg_proc p where p.oid=to_regprocedure('retailer_offer_sync_validate_manifest(jsonb)')
    and pg_get_userbyid(p.proowner)='postgres'
    and p.proacl::text is not distinct from '{postgres=X/postgres}'
    and p.prosecdef=true
    and p.provolatile='s'
    and p.proconfig is not distinct from array['search_path=pg_catalog, public, pg_temp']::text[]) then
    raise exception 'CONFIRMED_PRICE_POLICY_SECURITY_LINEAGE_MISMATCH: retailer_offer_sync_validate_manifest(jsonb)';
  end if;
end
$guard$;
do $absent$ begin
  if to_regprocedure('public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb)') is not null then raise exception 'CONFIRMED_PRICE_POLICY_ALREADY_EXISTS'; end if;
end $absent$;

CREATE OR REPLACE FUNCTION public.require_retailer_price_confirmation(p_request jsonb, p_retailer_id text, p_retailer_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_proof jsonb:=p_request->'retailer_price_confirmation';
  v_kind text:=v_proof->>'kind';
  v_expected_ids jsonb;
  v_row jsonb;
  v_before jsonb;
  v_after jsonb;
begin
  perform set_config('app.simply_aggregate_price_confirmation','false',true);
  if v_kind='retailer-two-capture-price-confirmation-v3' then
    -- Compiled from the canonical JSON policy; tests pin both copies to its hash.
    if v_proof->>'policy_fingerprint' is distinct from 'e7d39e8887b418f9f2e2b19fa14876f1cd591f6ab051907577f3aa9da6a63422'
       or ('{"3":"whey-okay","4":"discount-supplements","5":"dolphin-fitness","7":"simply-supplements","8":"kior-health","9":"fit-house","10":"jon-s-supplements","14":"10-reps","15":"gladiator-nutrition","16":"holland-barrett"}'::jsonb->>p_retailer_id) is distinct from p_retailer_slug
       or v_proof->>'retailer_id' is distinct from p_retailer_id
       or v_proof->>'retailer_slug' is distinct from p_retailer_slug
       or exists(select 1 from jsonb_each(v_proof) where value='null'::jsonb)
       or p_request#>>'{artifact,source_captured_at}' is null
       or (p_request#>>'{artifact,source_captured_at}')::timestamptz<now()-interval '15 minutes'
       or (p_request#>>'{artifact,source_captured_at}')::timestamptz>now()+interval '2 minutes'
       or (v_proof->>'second_captured_at')::timestamptz<=(p_request#>>'{artifact,source_captured_at}')::timestamptz
       or jsonb_typeof(p_request#>'{artifact,rows}') is distinct from 'array' then
      perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price policy or capture binding mismatch');
    end if;
    for v_row in select value from jsonb_array_elements(p_request#>'{artifact,rows}') loop
      v_before:=v_row#>'{atomic_plan,expected_state,offer}';
      v_after:=v_row#>'{atomic_plan,offer,values}';
      if v_row->>'action'='VERIFY_NO_CHANGE' then
        if v_row#>'{changed_fields,price}' is distinct from 'false'::jsonb
           or v_row#>'{changed_fields,stock}' is distinct from 'false'::jsonb
           or v_row#>'{changed_fields,url}' is distinct from 'false'::jsonb
           or v_row#>'{changed_fields,blocked}' is distinct from 'false'::jsonb
           or v_before->'price' is distinct from v_after->'price'
           or v_before->'shipping_cost' is distinct from v_after->'shipping_cost'
           or v_before->'total_price' is distinct from v_after->'total_price'
           or v_before->'in_stock' is distinct from v_after->'in_stock'
           or v_before->'url' is distinct from v_after->'url'
           or v_row#>>'{atomic_plan,product,action}' is distinct from 'existing'
           or v_row#>>'{atomic_plan,product_variant,action}' is distinct from 'existing'
           or v_row#>>'{atomic_plan,retailer_product,action}' is distinct from 'noop' then
          perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price no-change row has changed fields');
        end if;
        continue;
      end if;
      if v_row->>'action' is distinct from 'UPDATE_PRICE'
         or v_row#>'{changed_fields,price}' is distinct from 'true'::jsonb
         or v_row#>'{changed_fields,stock}' is distinct from 'false'::jsonb
         or v_row#>'{changed_fields,url}' is distinct from 'false'::jsonb
         or v_row#>'{changed_fields,blocked}' is distinct from 'false'::jsonb then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price batch contains an unconfirmed change class');
      end if;
      if coalesce(v_before->>'price','')!~'^[0-9]+(\.[0-9]{1,2})?$'
         or coalesce(v_after->>'price','')!~'^[0-9]+(\.[0-9]{1,2})?$'
         or coalesce(v_before->>'shipping_cost','')!~'^[0-9]+(\.[0-9]{1,2})?$'
         or coalesce(v_after->>'shipping_cost','')!~'^[0-9]+(\.[0-9]{1,2})?$'
         or jsonb_typeof(v_before->'in_stock') is distinct from 'boolean'
         or v_before->'in_stock' is distinct from v_after->'in_stock'
         or (v_before->>'shipping_cost')::numeric is distinct from (v_after->>'shipping_cost')::numeric
         or v_before->>'url' is distinct from v_after->>'url'
         or v_row#>>'{atomic_plan,product,action}' is distinct from 'existing'
         or v_row#>>'{atomic_plan,product_variant,action}' is distinct from 'existing'
         or v_row#>>'{atomic_plan,retailer_product,action}' is distinct from 'noop' then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price changes identity, stock, delivery or URL');
      end if;
      if (v_before->>'price')::numeric<=0 or (v_after->>'price')::numeric<=0
         or (v_before->>'price')::numeric=(v_after->>'price')::numeric
         or abs((v_after->>'price')::numeric-(v_before->>'price')::numeric)*100>=2000
         or abs((v_after->>'price')::numeric-(v_before->>'price')::numeric)*10000>=(v_before->>'price')::numeric*5000 then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price change reaches the approved individual limit');
      end if;
    end loop;
    select coalesce(jsonb_agg(value->>'offer_id' order by (value->>'offer_id')::bigint),'[]'::jsonb)
      into v_expected_ids from jsonb_array_elements(p_request#>'{artifact,rows}') row(value)
     where value->>'action'='UPDATE_PRICE';
    if jsonb_array_length(v_expected_ids)<1
       or (select count(distinct value) from jsonb_array_elements_text(v_expected_ids))<>jsonb_array_length(v_expected_ids) then
      perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price observation scope is empty or duplicated');
    end if;
  elsif v_kind='retailer-two-capture-price-confirmation-v2' and p_retailer_id='7' then
    select coalesce(jsonb_agg(value->>'offer_id' order by (value->>'offer_id')::bigint),'[]'::jsonb)
      into v_expected_ids
      from jsonb_array_elements(p_request#>'{artifact,rows}') row(value)
     where (value#>>'{changed_fields,price}')::boolean;
  elsif v_kind='retailer-two-capture-price-confirmation-v1' then
    select coalesce(jsonb_agg(value->>'offer_id' order by (value->>'offer_id')::bigint),'[]'::jsonb)
      into v_expected_ids
      from jsonb_array_elements(p_request#>'{artifact,rows}') row(value)
     where (value#>>'{changed_fields,price}')::boolean
       and (abs((value#>>'{atomic_plan,offer,values,price}')::numeric-(value#>>'{atomic_plan,expected_state,offer,price}')::numeric)>=(p_request#>>'{guardrails,limits,price_anomaly_absolute_gbp}')::numeric
         or abs((value#>>'{atomic_plan,offer,values,price}')::numeric-(value#>>'{atomic_plan,expected_state,offer,price}')::numeric)/greatest(0.01,(value#>>'{atomic_plan,expected_state,offer,price}')::numeric)>=(p_request#>>'{guardrails,limits,price_anomaly_ratio}')::numeric);
  else
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Retailer confirmed price scope or evidence mismatch');
  end if;

  if not public.atomic_import_has_exact_keys(v_proof,array['kind','retailer_id','retailer_slug','first_source_fingerprint','second_source_fingerprint','first_mapped_fingerprint','second_mapped_fingerprint','second_captured_at','confirmed_offer_ids','proof_fingerprint']||case when v_kind='retailer-two-capture-price-confirmation-v3' then array['policy_fingerprint'] else array[]::text[] end)
     or v_proof->>'retailer_id'<>p_retailer_id
     or v_proof->>'retailer_slug'<>p_retailer_slug
     or p_request#>>'{artifact,target_environment}'<>'PRODUCTION'
     or p_request#>>'{artifact,retailer_id}'<>p_retailer_id
     or p_request#>>'{artifact,retailer_slug}'<>p_retailer_slug
     or v_proof->>'first_source_fingerprint' is distinct from p_request#>>'{artifact,source_snapshot_fingerprint}'
     or v_proof->>'first_mapped_fingerprint' is distinct from v_proof->>'second_mapped_fingerprint'
     or v_proof->>'first_mapped_fingerprint'!~'^[0-9a-f]{64}$'
     or v_proof->>'second_source_fingerprint'!~'^[0-9a-f]{64}$'
     or (v_proof->>'second_captured_at')::timestamptz<now()-interval '15 minutes'
     or (v_proof->>'second_captured_at')::timestamptz>now()+interval '2 minutes'
     or jsonb_typeof(v_proof->'confirmed_offer_ids') is distinct from 'array'
     or jsonb_array_length(v_proof->'confirmed_offer_ids')<1
     or v_proof->>'proof_fingerprint'!~'^[0-9a-f]{64}$'
     or public.retailer_catalogue_sha256_json(jsonb_set(v_proof,'{proof_fingerprint}','null'::jsonb,false)) is distinct from v_proof->>'proof_fingerprint'
     or p_request->>'package_fingerprint'!~'^[0-9a-f]{64}$'
     or public.retailer_catalogue_sha256_json(jsonb_set(p_request,'{package_fingerprint}','null'::jsonb,false)) is distinct from p_request->>'package_fingerprint'
     or exists(select 1 from jsonb_array_elements(p_request#>'{artifact,rows}') row(value)
       where (row.value#>>'{atomic_plan,offer,values,price}')::numeric<=0)
     or v_expected_ids is distinct from v_proof->'confirmed_offer_ids' then
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Retailer confirmed price scope or evidence mismatch');
  end if;
  if v_kind='retailer-two-capture-price-confirmation-v2' then perform set_config('app.simply_aggregate_price_confirmation','true',true); end if;
  p_request:=p_request-'retailer_price_confirmation';
  return jsonb_set(p_request,'{package_fingerprint}',to_jsonb(public.retailer_catalogue_sha256_json(jsonb_set(p_request,'{package_fingerprint}','null'::jsonb,false))),false);
end
$function$;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(p_request jsonb, p_confirmed_price_proof jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_confirmed_price_only boolean:=false;
  v_artifact jsonb;
  v_guardrails jsonb;
  v_limits jsonb;
  v_manifest_result jsonb;
  v_row jsonb;
  v_row_result jsonb;
  v_row_results jsonb:='[]'::jsonb;
  v_row_count integer;
  v_changed integer;
  v_price_changed integer;
  v_new_oos integer;
  v_total_oos integer;
  v_previous_oos integer;
  v_price_anomalies integer;
  v_source_products integer;
  v_previous_source_products integer;
  v_minimum_source_ratio numeric;
  v_maximum_new_oos integer;
  v_maximum_oos_increase numeric;
  v_maximum_total_oos numeric;
  v_maximum_changed numeric;
  v_mass_price_ratio numeric;
  v_price_anomaly_ratio numeric;
  v_price_anomaly_absolute numeric;
  v_actual_migration text;
  v_actual_batch_fingerprint text;
begin
  if p_confirmed_price_proof is not null then
    if p_confirmed_price_proof->>'kind' is distinct from 'retailer-two-capture-price-confirmation-v3'
       or p_confirmed_price_proof is distinct from p_request->'retailer_price_confirmation' then
      perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price validation proof argument mismatch');
    end if;
    p_request:=public.require_retailer_price_confirmation(p_request,p_request#>>'{artifact,retailer_id}',p_request#>>'{artifact,retailer_slug}');
    v_confirmed_price_only:=true;
  end if;
  if not public.atomic_import_has_exact_keys(p_request,array[
       'schema_version','kind','artifact','validation_expires_at','production_project_ref',
       'production_database_identity','expected_migration_versions','expected_migration_fingerprint',
       'migration_fingerprint_algorithm','migration_fingerprint_version','code_commit',
       'source_snapshot_fingerprint','policy_fingerprint','action_manifest_fingerprint',
       'artifact_fingerprint','guardrails','batch_fingerprint','package_fingerprint'])
     or p_request->>'schema_version'<>'1'
     or p_request->>'kind'<>'retailer-existing-offer-mixed-batch-read-only-validation'
     or jsonb_typeof(p_request->'artifact') is distinct from 'object'
     or jsonb_typeof(p_request->'guardrails') is distinct from 'object' then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid read-only mixed-batch validation package');
  end if;

  if p_request->>'package_fingerprint'!~'^[0-9a-f]{64}$'
     or public.retailer_catalogue_sha256_json(jsonb_set(p_request,'{package_fingerprint}','null'::jsonb,false)) is distinct from p_request->>'package_fingerprint' then
    perform public.retailer_catalogue_raise('RSBI_CHILD_FINGERPRINT_MISMATCH','Read-only validation package fingerprint mismatch');
  end if;
  if (p_request->>'validation_expires_at')::timestamptz<=now()
     or (p_request->>'validation_expires_at')::timestamptz>now()+interval '15 minutes' then
    perform public.retailer_catalogue_raise('RSBI_APPROVAL_EXPIRED','Read-only validation expiry must be within 15 minutes');
  end if;

  perform public.retailer_catalogue_production_runtime_guard(
    'PRODUCTION',p_request->>'production_project_ref',p_request->>'production_database_identity');

  v_artifact:=p_request->'artifact';
  if p_request->'expected_migration_versions' is distinct from v_artifact->'expected_migration_versions'
     or p_request->>'expected_migration_fingerprint' is distinct from v_artifact->>'expected_migration_fingerprint'
     or p_request->>'migration_fingerprint_algorithm' is distinct from v_artifact->>'migration_fingerprint_algorithm'
     or p_request->>'migration_fingerprint_version' is distinct from v_artifact->>'migration_fingerprint_version'
     or p_request->>'code_commit' is distinct from v_artifact->>'code_commit'
     or p_request->>'source_snapshot_fingerprint' is distinct from v_artifact->>'source_snapshot_fingerprint'
     or p_request->>'policy_fingerprint' is distinct from v_artifact->>'policy_fingerprint'
     or p_request->>'action_manifest_fingerprint' is distinct from v_artifact->>'action_manifest_fingerprint'
     or p_request->>'artifact_fingerprint' is distinct from v_artifact->>'artifact_fingerprint'
     or p_request->>'code_commit'!~'^[0-9a-f]{40}$' then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_HASH_MISMATCH','Read-only validation bindings do not match the immutable artifact');
  end if;
  if exists(
    select 1 from jsonb_array_elements(v_artifact->'rows') row(value)
    where row.value#>>'{atomic_plan,meta,source_snapshot_sha256}' is distinct from p_request->>'source_snapshot_fingerprint'
       or row.value#>>'{atomic_plan,meta,source_captured_at}' is distinct from v_artifact->>'source_captured_at') then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_HASH_MISMATCH','Row source binding does not match the immutable artifact');
  end if;

  v_row_count:=jsonb_array_length(v_artifact->'rows');
  if exists(
    select 1
    from (
      select (value->>'offer_id')::bigint offer_id,
        lag((value->>'offer_id')::bigint) over(order by ordinality) previous_offer_id
      from jsonb_array_elements(v_artifact->'rows') with ordinality
    ) ordered
    where previous_offer_id is not null and offer_id<=previous_offer_id) then
    perform public.retailer_catalogue_raise('RSBI_DUPLICATE_IDENTITY','Rows must be unique and ascending by offer ID');
  end if;
  v_actual_batch_fingerprint:=public.retailer_catalogue_sha256_json(jsonb_build_object(
    'artifact_fingerprint',v_artifact->>'artifact_fingerprint',
    'action_manifest_fingerprint',v_artifact->>'action_manifest_fingerprint',
    'policy_fingerprint',v_artifact->>'policy_fingerprint',
    'source_snapshot_fingerprint',v_artifact->>'source_snapshot_fingerprint',
    'row_count',v_row_count,
    'rows',v_artifact->'rows'));
  if p_request->>'batch_fingerprint'!~'^[0-9a-f]{64}$'
     or p_request->>'batch_fingerprint' is distinct from v_actual_batch_fingerprint then
    perform public.retailer_catalogue_raise('RSBI_CHILD_FINGERPRINT_MISMATCH','Read-only batch fingerprint mismatch');
  end if;

  v_actual_migration:=public.retailer_catalogue_assert_migration_ledger(
    p_request->'expected_migration_versions',p_request->>'expected_migration_fingerprint');

  v_guardrails:=p_request->'guardrails';
  if not public.atomic_import_has_exact_keys(v_guardrails,array[
       'schema_version','policy_fingerprint','source_product_count','previous_source_product_count',
       'required_source_rows','matched_source_rows','new_oos_count','total_oos_count',
       'previous_oos_count','changed_row_count','price_changed_row_count','price_anomaly_count',
       'limits','result'])
     or v_guardrails->>'schema_version'<>'1'
     or v_guardrails->>'policy_fingerprint' is distinct from p_request->>'policy_fingerprint'
     or v_guardrails->>'result'<>'PASS'
     or jsonb_typeof(v_guardrails->'limits') is distinct from 'object' then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid read-only policy guardrail evidence');
  end if;
  v_limits:=v_guardrails->'limits';
  if not public.atomic_import_has_exact_keys(v_limits,array[
       'minimum_source_count_ratio','maximum_new_oos_count','maximum_oos_increase_ratio',
       'maximum_total_oos_ratio','maximum_changed_record_ratio','mass_price_change_ratio',
       'price_anomaly_ratio','price_anomaly_absolute_gbp']) then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid read-only policy guardrail limits');
  end if;

  v_minimum_source_ratio:=(v_limits->>'minimum_source_count_ratio')::numeric;
  v_maximum_new_oos:=(v_limits->>'maximum_new_oos_count')::integer;
  v_maximum_oos_increase:=(v_limits->>'maximum_oos_increase_ratio')::numeric;
  v_maximum_total_oos:=(v_limits->>'maximum_total_oos_ratio')::numeric;
  v_maximum_changed:=(v_limits->>'maximum_changed_record_ratio')::numeric;
  v_mass_price_ratio:=(v_limits->>'mass_price_change_ratio')::numeric;
  v_price_anomaly_ratio:=(v_limits->>'price_anomaly_ratio')::numeric;
  v_price_anomaly_absolute:=(v_limits->>'price_anomaly_absolute_gbp')::numeric;
  if v_minimum_source_ratio not between 0.90 and 1
     or v_maximum_new_oos not between 0 and 3
     or v_maximum_oos_increase not between 0 and (case when v_confirmed_price_only then 1 else 0.15 end)
     or v_maximum_total_oos not between 0 and (case when v_confirmed_price_only then 1 else 0.35 end)
     or v_maximum_changed not between 0 and (case when v_confirmed_price_only then 1 else 0.25 end)
     or v_mass_price_ratio<=0 or v_mass_price_ratio>(case when v_confirmed_price_only then 2 else 0.20 end)
     or v_price_anomaly_ratio<=0 or v_price_anomaly_ratio>0.60
     or v_price_anomaly_absolute<=0 or v_price_anomaly_absolute>20 then
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Read-only validation limits may not weaken the mixed-batch policy');
  end if;

  select count(*) filter(where value->>'action'<>'VERIFY_NO_CHANGE'),
         count(*) filter(where (value#>>'{changed_fields,price}')::boolean),
         count(*) filter(where (value#>>'{atomic_plan,expected_state,offer,in_stock}')::boolean and not (value#>>'{atomic_plan,offer,values,in_stock}')::boolean),
         count(*) filter(where not (value#>>'{atomic_plan,offer,values,in_stock}')::boolean),
         count(*) filter(where not (value#>>'{atomic_plan,expected_state,offer,in_stock}')::boolean),
         count(*) filter(where (value#>>'{changed_fields,price}')::boolean and
           (abs((value#>>'{atomic_plan,offer,values,price}')::numeric-(value#>>'{atomic_plan,expected_state,offer,price}')::numeric)>=v_price_anomaly_absolute
            or abs((value#>>'{atomic_plan,offer,values,price}')::numeric-(value#>>'{atomic_plan,expected_state,offer,price}')::numeric)
               /greatest(0.01,(value#>>'{atomic_plan,expected_state,offer,price}')::numeric)>=v_price_anomaly_ratio))
  into v_changed,v_price_changed,v_new_oos,v_total_oos,v_previous_oos,v_price_anomalies
  from jsonb_array_elements(v_artifact->'rows');

  v_source_products:=(v_guardrails->>'source_product_count')::integer;
  v_previous_source_products:=(v_guardrails->>'previous_source_product_count')::integer;
  if (v_guardrails->>'required_source_rows')::integer<>v_row_count
     or (v_guardrails->>'matched_source_rows')::integer<>v_row_count
     or (v_guardrails->>'new_oos_count')::integer<>v_new_oos
     or (v_guardrails->>'total_oos_count')::integer<>v_total_oos
     or (v_guardrails->>'previous_oos_count')::integer<>v_previous_oos
     or (v_guardrails->>'changed_row_count')::integer<>v_changed
     or (v_guardrails->>'price_changed_row_count')::integer<>v_price_changed
     or (v_guardrails->>'price_anomaly_count')::integer<>v_price_anomalies then
    perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Read-only source coverage or guardrail metrics do not match rows');
  end if;
  if v_source_products<=0 or v_previous_source_products<=0
     or v_source_products::numeric/v_previous_source_products<v_minimum_source_ratio then
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Read-only source collapse guard blocked the batch');
  end if;
  if v_new_oos>v_maximum_new_oos
     or (v_total_oos-v_previous_oos)::numeric/v_row_count>v_maximum_oos_increase
     or (v_new_oos>0 and v_total_oos::numeric/v_row_count>v_maximum_total_oos) then
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Read-only mass OOS guard blocked the batch');
  end if;
  if not v_confirmed_price_only and (v_changed::numeric/v_row_count>v_maximum_changed
     or v_price_changed::numeric/v_row_count>=v_mass_price_ratio
     or v_price_anomalies>0) then
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Read-only mass change or price anomaly guard blocked the batch');
  end if;

  v_manifest_result:=public.retailer_offer_sync_validate_manifest(v_artifact);
  for v_row in select value from jsonb_array_elements(v_artifact->'rows') order by (value->>'offer_id')::bigint loop
    v_row_result:=public.validate_product_import_plan_read_only(v_row->'atomic_plan');
    v_row_results:=v_row_results||jsonb_build_array(jsonb_build_object(
      'offer_id',v_row->>'offer_id','retailer_product_id',v_row->>'retailer_product_id',
      'action',v_row->>'action','valid',true,'expected_deltas',v_row->'expected_deltas',
      'validator_result',v_row_result));
  end loop;

  return jsonb_build_object(
    'valid',true,'status','DRY_RUN_VALIDATED','row_count',v_row_count,
    'rows',v_row_results,'expected_deltas',v_artifact->'expected_deltas',
    'batch_preview',jsonb_build_object(
      'actions',(select jsonb_object_agg(action,row_count) from (select value->>'action' action,count(*) row_count from jsonb_array_elements(v_artifact->'rows') group by value->>'action') counts),
      'guardrails',v_guardrails,'source_captured_at',v_artifact->>'source_captured_at',
      'batch_fingerprint',v_actual_batch_fingerprint,'artifact_fingerprint',v_artifact->>'artifact_fingerprint',
      'actual_migration_fingerprint',v_actual_migration),
    'manifest_validation',v_manifest_result,'business_writes',0,'control_writes',0,
    'validation_expires_at',p_request->>'validation_expires_at');
end
$function$;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
begin
  return public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(p_request,null::jsonb);
end
$function$;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_validate_batch_read_only_internal(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
begin
  if p_request#>>'{retailer_price_confirmation,kind}'='retailer-two-capture-price-confirmation-v3' then
    return public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(p_request,p_request->'retailer_price_confirmation');
  end if;
  if p_request#>>'{artifact,target_environment}'='PRODUCTION'
     and p_request#>>'{artifact,retailer_id}'='5' then
    return public.validate_dolphin_single_offer_read_only(p_request);
  end if;
  if p_request ? 'reviewed_mixed_change_contract' then
    return public.retailer_offer_sync_validate_reviewed_mixed_change_internal(p_request);
  end if;
  if p_request ? 'retailer_price_confirmation' then
    case p_request#>>'{artifact,retailer_id}'
      when '9' then return public.validate_fit_house_confirmed_price_read_only(p_request);
      when '7' then return public.validate_simply_confirmed_price_read_only(p_request);
      when '5' then return public.validate_dolphin_confirmed_price_read_only(p_request);
      when '3' then return public.validate_whey_okay_confirmed_price_read_only(p_request);
      when '4' then return public.validate_discount_supplements_confirmed_price_read_only(p_request);
      else perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Unsupported retailer price confirmation scope');
    end case;
  end if;
  if p_request ? 'jons_price_confirmation'
     and p_request#>>'{artifact,target_environment}'='PRODUCTION'
     and p_request#>>'{artifact,retailer_id}'='10' then
    return public.validate_jons_confirmed_price_read_only(p_request);
  end if;
  return public.retailer_offer_sync_validate_before_reviewed_mixed(p_request);
end
$function$;
alter function public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb) owner to postgres;
revoke all on function public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb) from public,anon,authenticated,service_role,retailer_catalogue_production_validator,retailer_catalogue_production_approver,retailer_catalogue_production_executor;
do $acl$
begin
  if (select proacl::text from pg_proc where oid='public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb)'::regprocedure) is distinct from '{postgres=X/postgres}' then
    raise exception 'CONFIRMED_PRICE_POLICY_PRIVATE_VALIDATOR_ACL';
  end if;
end
$acl$;

commit;
