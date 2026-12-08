begin;
-- Owner-approved H&B85 source policy; preserve every other retailer and guard.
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
    raise exception 'HB_SOURCE_POLICY_ACTIVE_CONTROL: %',v_selected_preflight_blockers;
  end if;
end
$activity$;

do $target$ begin
  if current_user<>'postgres' or public.retailer_catalogue_actual_database_target()->>'target_environment' is distinct from 'PRODUCTION'
    or public.retailer_catalogue_actual_database_target()->>'project_ref' is distinct from 'aftboxmrdgyhizicfsfu' then
    raise exception 'HB_SOURCE_POLICY_TARGET_MISMATCH';
  end if;
end $target$;

do $change$
declare v_before pg_proc%rowtype; v_after pg_proc%rowtype; v_definition text; v_changed text;
begin
  select * into strict v_before from pg_proc where oid='public.retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb)'::regprocedure;
  if encode(sha256(convert_to(v_before.prosrc,'UTF8')),'hex') is distinct from '7ffb694be6e7e456321ceb425e15a5625dbb83ac1e109868767c9af1a71866d3'
    or pg_get_userbyid(v_before.proowner)<>'postgres'
    or v_before.proacl::text is distinct from '{postgres=X/postgres}'
    or not v_before.prosecdef or v_before.provolatile<>'s'
    or v_before.proconfig is distinct from array['search_path=pg_catalog, public, pg_temp']::text[] then
    raise exception 'HB_SOURCE_POLICY_FUNCTION_LINEAGE_MISMATCH: retailer_offer_sync_validate_batch_read_only_unreviewed_interna(jsonb,jsonb)';
  end if;
  v_definition:=pg_get_functiondef(v_before.oid);
  v_changed:=replace(v_definition,$old$if v_minimum_source_ratio not between 0.90 and 1$old$,$new$if v_minimum_source_ratio is null or v_minimum_source_ratio not between
     (case when v_artifact->>'policy_fingerprint'='fb28e4c4f053031d27aca2ac98a377f5c2c3dafea66b20fde8589854d65545d5'
        and v_artifact->>'target_environment'='PRODUCTION'
        and (v_guardrails->>'previous_source_product_count')::integer=4732
        and exists(select 1 from public.retailer_offer_sync_parent_profiles() p
          join public.retailers r on r.id=p.retailer_id and r.slug=p.retailer_slug
          where p.retailer_id=(v_artifact->>'retailer_id')::bigint
            and p.retailer_slug=v_artifact->>'retailer_slug'
            and p.required_manifest_sha256='6c0ca5ee3bba035671ef587de2b9d08ae0a96402f1364e88e413b71f73cea3b8'
            and r.website='https://www.hollandandbarrett.com'
            and not exists(select 1 from jsonb_array_elements(v_artifact->'rows') row(value)
              left join public.offers o on o.id=(row.value->>'offer_id')::bigint
              where o.id is null or o.retailer_id<>p.retailer_id))
      then 0.85 else 0.90 end) and 1$new$);
  v_changed:=replace(v_changed,$old$if v_source_products<=0 or v_previous_source_products<=0$old$,$new$if v_source_products is null or v_previous_source_products is null
     or v_source_products<=0 or v_previous_source_products<=0$new$);
  if v_changed=v_definition then raise exception 'HB_SOURCE_POLICY_ANCHOR_MISSING'; end if;
  execute v_changed;
  select * into strict v_after from pg_proc where oid=v_before.oid;
  if encode(sha256(convert_to(v_after.prosrc,'UTF8')),'hex') is distinct from '9fb621ce97671d38521717f360786b7ee4eb30af04bc34b01c7a70ef11ae0e63'
    or v_after.proowner is distinct from v_before.proowner or v_after.proacl is distinct from v_before.proacl
    or v_after.prosecdef is distinct from v_before.prosecdef or v_after.provolatile is distinct from v_before.provolatile
    or v_after.proconfig is distinct from v_before.proconfig then
    raise exception 'HB_SOURCE_POLICY_POSTFLIGHT_MISMATCH';
  end if;
end $change$;

do $change$
declare v_before pg_proc%rowtype; v_after pg_proc%rowtype; v_definition text; v_changed text;
begin
  select * into strict v_before from pg_proc where oid='public.retailer_catalogue_assert_migration_ledger(jsonb,text)'::regprocedure;
  if encode(sha256(convert_to(v_before.prosrc,'UTF8')),'hex') is distinct from '6d91a9dcc016f9790c0df0ef02136d8c73d25d00f09ad9ffcdf1a60478e5ede2'
    or pg_get_userbyid(v_before.proowner)<>'postgres'
    or v_before.proacl::text is distinct from '{postgres=X/postgres}'
    or not v_before.prosecdef or v_before.provolatile<>'s'
    or v_before.proconfig is distinct from array['search_path=pg_catalog, public, pg_temp']::text[] then
    raise exception 'HB_SOURCE_POLICY_FUNCTION_LINEAGE_MISMATCH: retailer_catalogue_assert_migration_ledger(jsonb,text)';
  end if;
  v_definition:=pg_get_functiondef(v_before.oid);
  v_changed:=replace(v_definition,$old$  if jsonb_typeof(p_expected_identifiers)<>'array'$old$,$new$  -- Only this reviewed additive contract can coexist with its exact predecessor.
  -- Neither arbitrary prefixes nor any future ledger receive this allowance.
  if v_actual_fingerprint='f0ff415da8b40f941200b8fd7475b66415b07f25ec64acc2c742df81134fde67'
     and p_expected_fingerprint='4e8510bd1bb6b710a7e2ecfb3f14a8aa128b3614ea8fb4a2b315bb6abb8d9435'
     and jsonb_typeof(p_expected_identifiers)='array'
     and jsonb_array_length(p_expected_identifiers)=275
     and v_actual_identifiers=p_expected_identifiers||jsonb_build_array('20261208090000_allow_holland_barrett_partial_source_refresh')
     and public.retailer_catalogue_actual_database_target()->>'project_ref'='aftboxmrdgyhizicfsfu' then
    return v_actual_fingerprint;
  end if;
  if jsonb_typeof(p_expected_identifiers)<>'array'$new$);
  if v_changed=v_definition then raise exception 'HB_SOURCE_POLICY_ANCHOR_MISSING'; end if;
  execute v_changed;
  select * into strict v_after from pg_proc where oid=v_before.oid;
  if encode(sha256(convert_to(v_after.prosrc,'UTF8')),'hex') is distinct from '582b704c5d428425ce98b4491485ce23342537a11634c5ab752bc97f6837e627'
    or v_after.proowner is distinct from v_before.proowner or v_after.proacl is distinct from v_before.proacl
    or v_after.prosecdef is distinct from v_before.prosecdef or v_after.provolatile is distinct from v_before.provolatile
    or v_after.proconfig is distinct from v_before.proconfig then
    raise exception 'HB_SOURCE_POLICY_POSTFLIGHT_MISMATCH';
  end if;
end $change$;

do $change$
declare v_before pg_proc%rowtype; v_after pg_proc%rowtype; v_definition text; v_changed text;
begin
  select * into strict v_before from pg_proc where oid='public.retailer_catalogue_production_approve_fixture_internal(jsonb)'::regprocedure;
  if encode(sha256(convert_to(v_before.prosrc,'UTF8')),'hex') is distinct from 'ac9da256e3b7f5b2f1508cfaa062b78e7dc244379bca6e2ee474f8a3400169f9'
    or pg_get_userbyid(v_before.proowner)<>'postgres'
    or v_before.proacl::text is distinct from '{postgres=X/postgres}'
    or not v_before.prosecdef or v_before.provolatile<>'v'
    or v_before.proconfig is distinct from array['search_path=pg_catalog, public, pg_temp']::text[] then
    raise exception 'HB_SOURCE_POLICY_FUNCTION_LINEAGE_MISMATCH: retailer_catalogue_production_approve_fixture_internal(jsonb)';
  end if;
  v_definition:=pg_get_functiondef(v_before.oid);
  v_changed:=replace(v_definition,$old$v_actual_ledger,p_approval->'expected_migration_identifiers'$old$,$new$p_approval->>'expected_migration_ledger_fingerprint',p_approval->'expected_migration_identifiers'$new$);
  if v_changed=v_definition then raise exception 'HB_SOURCE_POLICY_ANCHOR_MISSING'; end if;
  execute v_changed;
  select * into strict v_after from pg_proc where oid=v_before.oid;
  if encode(sha256(convert_to(v_after.prosrc,'UTF8')),'hex') is distinct from '644cd7ad0103f31551ecbf066716c8d86dc462acae886f223bd87d30ac7ac96f'
    or v_after.proowner is distinct from v_before.proowner or v_after.proacl is distinct from v_before.proacl
    or v_after.prosecdef is distinct from v_before.prosecdef or v_after.provolatile is distinct from v_before.provolatile
    or v_after.proconfig is distinct from v_before.proconfig then
    raise exception 'HB_SOURCE_POLICY_POSTFLIGHT_MISMATCH';
  end if;
end $change$;

do $change$
declare v_before pg_proc%rowtype; v_after pg_proc%rowtype; v_definition text; v_changed text;
begin
  select * into strict v_before from pg_proc where oid='public.retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)'::regprocedure;
  if encode(sha256(convert_to(v_before.prosrc,'UTF8')),'hex') is distinct from 'e7565baea276b3cb5681841735e8b36c36d851c872d31101ee5165014b327be2'
    or pg_get_userbyid(v_before.proowner)<>'postgres'
    or v_before.proacl::text is distinct from '{postgres=X/postgres,retailer_catalogue_production_approver=X/postgres}'
    or not v_before.prosecdef or v_before.provolatile<>'v'
    or v_before.proconfig is distinct from array['search_path=pg_catalog, public, pg_temp']::text[] then
    raise exception 'HB_SOURCE_POLICY_FUNCTION_LINEAGE_MISMATCH: retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)';
  end if;
  v_definition:=pg_get_functiondef(v_before.oid);
  v_changed:=replace(v_definition,$old$values(v_child.id,v_manifest->>'artifact_fingerprint',p_request->>'execution_fingerprint','PRODUCTION',p_request->>'production_project_ref',p_request->>'production_database_identity',v_manifest->'expected_migration_versions',v_actual_migration,$old$,$new$values(v_child.id,v_manifest->>'artifact_fingerprint',p_request->>'execution_fingerprint','PRODUCTION',p_request->>'production_project_ref',p_request->>'production_database_identity',v_manifest->'expected_migration_versions',v_manifest->>'expected_migration_fingerprint',$new$);
  if v_changed=v_definition then raise exception 'HB_SOURCE_POLICY_ANCHOR_MISSING'; end if;
  execute v_changed;
  select * into strict v_after from pg_proc where oid=v_before.oid;
  if encode(sha256(convert_to(v_after.prosrc,'UTF8')),'hex') is distinct from 'ff414f7c342270b06d456a10f2bbe729998c266d35e7e92d72a616715831c84e'
    or v_after.proowner is distinct from v_before.proowner or v_after.proacl is distinct from v_before.proacl
    or v_after.prosecdef is distinct from v_before.prosecdef or v_after.provolatile is distinct from v_before.provolatile
    or v_after.proconfig is distinct from v_before.proconfig then
    raise exception 'HB_SOURCE_POLICY_POSTFLIGHT_MISMATCH';
  end if;
end $change$;

do $change$
declare v_before pg_proc%rowtype; v_after pg_proc%rowtype; v_definition text; v_changed text;
begin
  select * into strict v_before from pg_proc where oid='public.retailer_catalogue_assert_migration_ledger_for_child(jsonb,text,uuid)'::regprocedure;
  if encode(sha256(convert_to(v_before.prosrc,'UTF8')),'hex') is distinct from '11af0d25f8a3e24badfcab1f62c8b96a57f9692179ae7772aad1f9a3fcaddc21'
    or pg_get_userbyid(v_before.proowner)<>'postgres'
    or v_before.proacl::text is distinct from '{postgres=X/postgres}'
    or not v_before.prosecdef or v_before.provolatile<>'s'
    or v_before.proconfig is distinct from array['search_path=pg_catalog, public, pg_temp']::text[] then
    raise exception 'HB_SOURCE_POLICY_FUNCTION_LINEAGE_MISMATCH: retailer_catalogue_assert_migration_ledger_for_child(jsonb,text,uuid)';
  end if;
  v_definition:=pg_get_functiondef(v_before.oid);
  v_changed:=replace(v_definition,$old$  perform public.retailer_catalogue_raise(
    'RSBI_SOURCE_HASH_MISMATCH',
    'Actual migration ledger does not match the approved child package',
    jsonb_build_object('actual_fingerprint',v_actual_fingerprint,'actual_identifiers',v_actual_identifiers,'child_plan_id',p_child_plan_id)
  );
  return null;$old$,$new$  -- Reuse the central exact contract (including its reviewed transition pair).
  return public.retailer_catalogue_assert_migration_ledger(p_expected_identifiers,p_expected_fingerprint);$new$);
  if v_changed=v_definition then raise exception 'HB_SOURCE_POLICY_ANCHOR_MISSING'; end if;
  execute v_changed;
  select * into strict v_after from pg_proc where oid=v_before.oid;
  if encode(sha256(convert_to(v_after.prosrc,'UTF8')),'hex') is distinct from 'ceddb89f6a4be31121f9c0cca078724e25dfa2eeac3c361346277235c8151588'
    or v_after.proowner is distinct from v_before.proowner or v_after.proacl is distinct from v_before.proacl
    or v_after.prosecdef is distinct from v_before.prosecdef or v_after.provolatile is distinct from v_before.provolatile
    or v_after.proconfig is distinct from v_before.proconfig then
    raise exception 'HB_SOURCE_POLICY_POSTFLIGHT_MISMATCH';
  end if;
end $change$;

commit;
