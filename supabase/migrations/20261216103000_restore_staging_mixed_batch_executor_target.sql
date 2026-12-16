begin;

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $staging_exec$
declare
  v_identity jsonb := public.retailer_catalogue_actual_database_target();
  v_function regprocedure := to_regprocedure('public.retailer_offer_sync_execute_batch_unreviewed_internal(jsonb)');
  v_integrity jsonb;
  v_definition text;
  v_selected_preflight_blockers jsonb;
begin
  if current_user <> 'postgres'
     or v_identity->>'target_environment' is distinct from 'STAGING'
     or v_identity->>'project_ref' is distinct from 'hxnrsyyqffztlvcrtgbf'
     or v_identity->>'database_identity' is distinct from 'supplementscout-staging:hxnrsyyqffztlvcrtgbf' then
    raise exception 'Gladiator executor repair requires the exact staging target';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));
  lock table public.retailer_catalogue_parent_plans, public.retailer_catalogue_child_plans,
    public.retailer_offer_sync_batch_approvals, public.approved_import_plans,
    public.automation_review_execution_requests in share mode;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  with blockers as (
    select 'EXECUTOR_LINEAGE'::text reason, null::text id
    where not exists (
      select 1 from pg_proc
      where oid = to_regprocedure('public.retailer_offer_sync_execute_batch_unreviewed_internal(jsonb)')
        and proowner = 'postgres'::regrole and prosecdef
        and proconfig = array['search_path=pg_catalog, public, pg_temp']
        and proacl @> array['postgres=X/postgres', 'retailer_catalogue_staging_executor=X/postgres']::aclitem[]
        and cardinality(proacl) = 2
        and encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') = '3cfdd5c5fab35b1d689eb98c3f3580bd0029a00d933adb0ea1aff72fd4d90405'
    )
    union all
    select 'CATALOGUE_PARENT', id::text from public.retailer_catalogue_parent_plans
    where status in ('PLANNED', 'APPROVED', 'PARTIALLY_APPLIED', 'FAILED')
    union all
    select 'CATALOGUE_CHILD', id::text from public.retailer_catalogue_child_plans
    where status in ('PLANNED', 'APPROVED', 'APPLYING')
    union all
    select 'BATCH_APPROVAL', id::text from public.retailer_offer_sync_batch_approvals
    where consumed_at is null and closed_at is null and expires_at > now()
    union all
    select 'ATOMIC_APPROVAL', id::text from public.approved_import_plans
    where status = 'approved' and expires_at > now()
    union all
    select 'REVIEW_EXECUTION', id::text from public.automation_review_execution_requests
    where status in ('QUEUED', 'DISPATCHED', 'EXECUTING')
  )
  select coalesce(jsonb_agg(to_jsonb(blockers) order by reason, id), '[]'::jsonb)
    into v_selected_preflight_blockers from blockers;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  if jsonb_array_length(v_selected_preflight_blockers) <> 0 then
    raise exception 'Gladiator staging executor repair preflight blocked: %', v_selected_preflight_blockers;
  end if;

  select jsonb_build_array(proowner, proacl, prosecdef, proconfig, provolatile),
         pg_get_functiondef(oid)
    into strict v_integrity, v_definition
    from pg_proc where oid = v_function;

  v_definition := replace(v_definition, $token$'production_project_ref'$token$, $token$'staging_project_ref'$token$);
  v_definition := replace(v_definition, $token$'production_database_identity'$token$, $token$'staging_database_identity'$token$);
  v_definition := replace(v_definition, $token$retailer_catalogue_production_runtime_guard$token$, $token$retailer_catalogue_staging_runtime_guard$token$);
  v_definition := replace(v_definition, $token$'PRODUCTION'$token$, $token$'STAGING'$token$);
  v_definition := replace(v_definition, $token$retailer_catalogue_production_recovery_manifests$token$, $token$retailer_catalogue_staging_recovery_manifests$token$);
  execute v_definition;

  if not exists (
    select 1 from pg_proc where oid = v_function
      and jsonb_build_array(proowner, proacl, prosecdef, proconfig, provolatile) = v_integrity
      and encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') = 'c1502fc2b9ffbee02bc5d4ebe0cdcc27367eb2ed3023e79092240426a8b68e10'
  ) then
    raise exception 'Gladiator staging executor lineage or ACL mismatch';
  end if;
end
$staging_exec$;

commit;
