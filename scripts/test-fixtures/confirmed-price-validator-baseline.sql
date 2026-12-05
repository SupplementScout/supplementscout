-- Captured existing function definitions, production READ ONLY, 5 December 2026. No offer data.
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
begin
  perform set_config('app.simply_aggregate_price_confirmation','false',true);
  if v_kind='retailer-two-capture-price-confirmation-v2' and p_retailer_id='7' then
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

  if not public.atomic_import_has_exact_keys(v_proof,array['kind','retailer_id','retailer_slug','first_source_fingerprint','second_source_fingerprint','first_mapped_fingerprint','second_mapped_fingerprint','second_captured_at','confirmed_offer_ids','proof_fingerprint'])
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
alter function require_retailer_price_confirmation(jsonb,text,text) owner to postgres;
revoke all on function require_retailer_price_confirmation(jsonb,text,text) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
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
     or v_maximum_oos_increase not between 0 and 0.15
     or v_maximum_total_oos not between 0 and 0.35
     or v_maximum_changed not between 0 and 0.25
     or v_mass_price_ratio<=0 or v_mass_price_ratio>0.20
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
  if v_changed::numeric/v_row_count>v_maximum_changed
     or v_price_changed::numeric/v_row_count>=v_mass_price_ratio
     or v_price_anomalies>0 then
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
alter function retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb) owner to postgres;
revoke all on function retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb) from public,anon,authenticated,service_role;
grant execute on function retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb) to retailer_catalogue_production_validator;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_validate_batch_read_only_internal(p_request jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
begin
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
alter function retailer_offer_sync_validate_batch_read_only_internal(jsonb) owner to postgres;
revoke all on function retailer_offer_sync_validate_batch_read_only_internal(jsonb) from public,anon,authenticated,service_role;
grant execute on function retailer_offer_sync_validate_batch_read_only_internal(jsonb) to retailer_catalogue_production_validator;

CREATE OR REPLACE FUNCTION public.retailer_offer_sync_validate_manifest(p_manifest jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare v_row jsonb; v_count integer; v_capture timestamptz; v_last bigint:=0; v_offer bigint; v_plan jsonb; v_price boolean; v_stock boolean; v_url boolean; v_shipping boolean; v_total boolean; v_expected_action text; v_expected_row jsonb; v_aggregate jsonb:=jsonb_build_object('row_count_deltas',jsonb_build_object('products',0,'product_variants',0,'retailer_products',0,'offers',0,'price_history',0),'logical_field_deltas',jsonb_build_object('offer_price_updates',0,'offer_shipping_updates',0,'offer_total_updates',0,'offer_stock_updates',0,'offer_url_updates',0,'mapping_url_updates',0,'mapping_updated_at_updates',0,'last_checked_at_updates',0));
begin
  if not public.atomic_import_has_exact_keys(p_manifest,array['schema_version','kind','retailer_slug','retailer_id','target_environment','target_project_ref','target_database_identity','expected_migration_versions','expected_migration_fingerprint','migration_fingerprint_algorithm','migration_fingerprint_version','source_snapshot_fingerprint','adapter_fingerprint','policy_fingerprint','code_commit','expected_state_fingerprint','source_captured_at','state','block','rows','expected_deltas','action_manifest_fingerprint','artifact_fingerprint'])
     or p_manifest->>'schema_version'<>'1' or jsonb_typeof(p_manifest->'rows')<>'array' then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid mixed-batch manifest keys');
  end if;
  if jsonb_typeof(p_manifest->'expected_migration_versions') is distinct from 'array' or jsonb_array_length(p_manifest->'expected_migration_versions')<1
     or exists(select 1 from jsonb_array_elements_text(p_manifest->'expected_migration_versions') v where v!~'^[0-9]+_[a-z0-9_]+$')
     or (select count(*) from jsonb_array_elements_text(p_manifest->'expected_migration_versions'))<>(select count(distinct value) from jsonb_array_elements_text(p_manifest->'expected_migration_versions'))
     or p_manifest->>'expected_migration_fingerprint'!~'^[0-9a-f]{64}$' or p_manifest->>'migration_fingerprint_algorithm'<>'SHA-256' or p_manifest->>'migration_fingerprint_version'<>'RSBI-CJ1' then
    perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Missing or invalid mixed migration binding');
  end if;
  v_count:=jsonb_array_length(p_manifest->'rows');
  if v_count<1 or v_count>50 then perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Mixed child size must be 1..50'); end if;
  if p_manifest->>'kind'<>'retailer-existing-offer-mixed-batch-execution' or p_manifest->>'state'<>'DRY_RUN_READY' or p_manifest->'block'<>'null'::jsonb or p_manifest->>'action_manifest_fingerprint'!~'^[0-9a-f]{64}$' or nullif(p_manifest->>'retailer_slug','') is null or nullif(p_manifest->>'retailer_id','')::bigint is null or p_manifest->>'target_environment'<>'PRODUCTION' or p_manifest->>'target_project_ref'<>'aftboxmrdgyhizicfsfu' or p_manifest->>'target_project_ref'='hxnrsyyqffztlvcrtgbf' or p_manifest->>'target_database_identity'<>'supplementscout-production:aftboxmrdgyhizicfsfu' or p_manifest->>'source_snapshot_fingerprint'!~'^[0-9a-f]{64}$' or p_manifest->>'adapter_fingerprint'!~'^[0-9a-f]{64}$' or p_manifest->>'policy_fingerprint'!~'^[0-9a-f]{64}$' or p_manifest->>'code_commit'!~'^[0-9a-f]{40}$' or p_manifest->>'expected_state_fingerprint'!~'^[0-9a-f]{64}$' then perform public.retailer_catalogue_raise('RSBI_ENVIRONMENT_BLOCKED','Mixed artifact target or immutable fingerprints are invalid'); end if;
  if p_manifest->>'artifact_fingerprint' !~ '^[0-9a-f]{64}$'
     or public.retailer_catalogue_sha256_json(p_manifest-'artifact_fingerprint') is distinct from p_manifest->>'artifact_fingerprint' then
    perform public.retailer_catalogue_raise('RSBI_CHILD_FINGERPRINT_MISMATCH','Artifact fingerprint mismatch');
  end if;
  v_capture:=(p_manifest->>'source_captured_at')::timestamptz;
  if v_capture<now()-interval '24 hours' or v_capture>now()+interval '5 minutes' then perform public.retailer_catalogue_raise('RSBI_SOURCE_STALE','Mixed source capture is stale or future'); end if;
  for v_row in select value from jsonb_array_elements(p_manifest->'rows') order by (value->>'offer_id')::bigint loop
    if not public.atomic_import_has_exact_keys(v_row,array['offer_id','retailer_product_id','external_product_id','external_variant_id','action','changed_fields','source_captured_at','expected_deltas','atomic_plan']) then
      perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid mixed row keys');
    end if;
    if v_row->>'action' not in ('VERIFY_NO_CHANGE','UPDATE_PRICE','UPDATE_STOCK','UPDATE_PRICE_AND_STOCK','UPDATE_URL','UPDATE_PRICE_STOCK_URL') then
      perform public.retailer_catalogue_raise('RSBI_UNSUPPORTED_ACTION','Blocked or unsupported mixed action');
    end if;
    v_offer:=(v_row->>'offer_id')::bigint;
    if v_offer<=v_last then perform public.retailer_catalogue_raise('RSBI_DUPLICATE_IDENTITY','Rows must be unique and ascending by offer ID'); end if;
    v_last:=v_offer;
    if (v_row->>'source_captured_at')::timestamptz is distinct from v_capture then perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Every row must use the common source capture'); end if;
    v_plan:=v_row->'atomic_plan';
    if (v_plan#>>'{offer,id}')::bigint is distinct from v_offer
       or (v_plan#>>'{retailer_product,id}')::bigint is distinct from (v_row->>'retailer_product_id')::bigint
       or (v_plan#>>'{offer,values,last_checked_at}')::timestamptz is distinct from v_capture then
      perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Row identity or capture does not bind the atomic plan');
    end if;
    if nullif(v_plan#>>'{expected_state,offer,last_checked_at}','') is null or v_capture<=(v_plan#>>'{expected_state,offer,last_checked_at}')::timestamptz then perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Source capture must be strictly newer than expected last_checked_at'); end if;
    if (v_row->>'action'='VERIFY_NO_CHANGE') is distinct from (v_plan#>>'{meta,operation_type}'='verify_offer_no_change') then
      perform public.retailer_catalogue_raise('RSBI_UNSUPPORTED_ACTION','Action does not bind the approved atomic plan');
    end if;
    if not public.atomic_import_has_exact_keys(v_row->'changed_fields',array['price','stock','url','blocked']) or coalesce((v_row#>>'{changed_fields,blocked}')::boolean,true) then perform public.retailer_catalogue_raise('RSBI_SOURCE_SCHEMA_MISMATCH','Invalid changed-fields bitmap'); end if;
    v_price:=(v_row#>>'{changed_fields,price}')::boolean; v_stock:=(v_row#>>'{changed_fields,stock}')::boolean; v_url:=(v_row#>>'{changed_fields,url}')::boolean;
    v_expected_action:=case when v_url and (v_price or v_stock) then 'UPDATE_PRICE_STOCK_URL' when v_url then 'UPDATE_URL' when v_price and v_stock then 'UPDATE_PRICE_AND_STOCK' when v_price then 'UPDATE_PRICE' when v_stock then 'UPDATE_STOCK' else 'VERIFY_NO_CHANGE' end;
    if v_row->>'action' is distinct from v_expected_action then perform public.retailer_catalogue_raise('RSBI_UNSUPPORTED_ACTION','Action and changed-fields bitmap disagree'); end if;
    v_shipping:=(v_plan#>>'{offer,values,shipping_cost}') is distinct from (v_plan#>>'{expected_state,offer,shipping_cost}');
    v_total:=(v_plan#>>'{offer,values,total_price}') is distinct from (v_plan#>>'{expected_state,offer,total_price}');
    v_expected_row:=jsonb_build_object('row_count_deltas',jsonb_build_object('products',0,'product_variants',0,'retailer_products',0,'offers',0,'price_history',v_price::int),'logical_field_deltas',jsonb_build_object('offer_price_updates',v_price::int,'offer_shipping_updates',v_shipping::int,'offer_total_updates',v_total::int,'offer_stock_updates',v_stock::int,'offer_url_updates',v_url::int,'mapping_url_updates',v_url::int,'mapping_updated_at_updates',v_url::int,'last_checked_at_updates',1));
    if v_row->'expected_deltas' is distinct from v_expected_row then perform public.retailer_catalogue_raise('RSBI_EXPECTED_DELTA_MISMATCH','Row logical delta does not match its action and atomic plan'); end if;
    v_aggregate:=jsonb_set(v_aggregate,'{row_count_deltas,price_history}',to_jsonb((v_aggregate#>>'{row_count_deltas,price_history}')::int+v_price::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,offer_price_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,offer_price_updates}')::int+v_price::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,offer_shipping_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,offer_shipping_updates}')::int+v_shipping::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,offer_total_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,offer_total_updates}')::int+v_total::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,offer_stock_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,offer_stock_updates}')::int+v_stock::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,offer_url_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,offer_url_updates}')::int+v_url::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,mapping_url_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,mapping_url_updates}')::int+v_url::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,mapping_updated_at_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,mapping_updated_at_updates}')::int+v_url::int));
    v_aggregate:=jsonb_set(v_aggregate,'{logical_field_deltas,last_checked_at_updates}',to_jsonb((v_aggregate#>>'{logical_field_deltas,last_checked_at_updates}')::int+1));
    perform public.validate_product_import_plan_read_only(v_plan);
  end loop;
  if p_manifest->'expected_deltas' is distinct from v_aggregate then perform public.retailer_catalogue_raise('RSBI_EXPECTED_DELTA_MISMATCH','Aggregate mixed-batch deltas mismatch'); end if;
  return jsonb_build_object('valid',true,'row_count',v_count,'source_captured_at',v_capture);
end
$function$;
alter function retailer_offer_sync_validate_manifest(jsonb) owner to postgres;
revoke all on function retailer_offer_sync_validate_manifest(jsonb) from public,anon,authenticated,service_role;
