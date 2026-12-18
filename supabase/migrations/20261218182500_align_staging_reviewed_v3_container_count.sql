begin;

set local lock_timeout = '5s';
set local statement_timeout = '120s';

select pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
lock table public.approved_import_plans in share mode;

do $parity$
declare
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_projection regprocedure := 'public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)'::regprocedure;
  v_validator regprocedure := 'public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)'::regprocedure;
  v_function regprocedure;
  v_definition text;
  v_acl aclitem[];
  v_before text;
  v_after text;
  v_selected_preflight_blockers jsonb;
  v_projection_anchor text := $old_projection$  v_evidence:=v_evidence-array['unit_count','unit_type','canonical_identity_evidence'];$old_projection$;
  v_projection_patch text := $new_projection$  -- Standalone tablet and capsule containers have a count but no physical variant size.
  if p_envelope->>'reviewed_action'='create_product_with_variant'
     and p_plan#>>'{product,action}'='create_or_reuse_reviewed'
     and p_plan#>>'{product_variant,action}'='create_reviewed_variant'
     and p_plan#>>'{product,values,product_format}' in ('tablet','capsule')
     and (p_plan#>>'{product_variant,values,size_value}' is null
          or p_plan#>>'{product_variant,values,size_unit}' is null) then
    if p_plan#>'{product_variant,values,size_value}' is distinct from 'null'::jsonb
       or p_plan#>'{product_variant,values,size_unit}' is distinct from 'null'::jsonb
       or v_evidence->'size_value' is distinct from 'null'::jsonb
       or v_evidence->'size_unit' is distinct from 'null'::jsonb
       or v_physical is distinct from 'null'::jsonb
       or p_plan#>>'{product_variant,values,pack_count}' is distinct from '1'
       or v_evidence->>'pack_count' is distinct from '1'
       or p_plan#>>'{product_variant,values,product_format}' is distinct from p_plan#>>'{product,values,product_format}'
       or v_evidence->>'product_format' is distinct from p_plan#>>'{product,values,product_format}'
       or coalesce(v_evidence->>'unit_count','') !~ '^[1-9][0-9]{0,9}$'
       or (v_evidence->>'unit_count')::numeric > 2147483647
       or v_evidence->>'unit_type' is distinct from (p_plan#>>'{product,values,product_format}')||'s'
       or p_plan#>>'{product,values,unit_count}' is distinct from v_evidence->>'unit_count'
       or p_plan#>>'{product,values,unit_type}' is distinct from v_evidence->>'unit_type'
       or not (
         (v_count->>'count_value' is not distinct from v_evidence->>'unit_count'
          and v_count->>'count_unit' is not distinct from v_evidence->>'unit_type')
         or public.atomic_import_reviewed_v3_canonical_role_allowed(p_plan,p_envelope,'container_count')
       ) then
      raise exception 'V3_CONTAINER_COUNT_MISMATCH: exact tablet or capsule container count required';
    end if;
  end if;

  v_evidence:=v_evidence-array['unit_count','unit_type','canonical_identity_evidence'];$new_projection$;
  v_validator_anchor text := $old_validator$  or not public.atomic_import_is_decimal_string(v_variant_values->>'size_value')
  or (v_variant_values->>'size_value')::numeric <= 0
  or nullif(btrim(v_variant_values->>'size_unit'), '') is null$old_validator$;
  v_validator_patch text := $new_validator$  or (
    -- The existing trusted projection below validates the original sealed count evidence.
    not (
      v_trusted_v3
      and v_product_values->>'product_format' in ('tablet','capsule')
      and v_variant_values->'size_value' is not distinct from 'null'::jsonb
      and v_variant_values->'size_unit' is not distinct from 'null'::jsonb
    )
    and (
      not public.atomic_import_is_decimal_string(v_variant_values->>'size_value')
      or (v_variant_values->>'size_value')::numeric <= 0
      or nullif(btrim(v_variant_values->>'size_unit'), '') is null
    )
  )$new_validator$;
begin
  if current_user<>'postgres'
     or v_target->>'target_environment' is distinct from 'STAGING'
     or v_target->>'project_ref' is distinct from 'hxnrsyyqffztlvcrtgbf'
     or v_target->>'database_identity' is distinct from 'supplementscout-staging:hxnrsyyqffztlvcrtgbf' then
    raise exception 'reviewed V3 container count parity requires the exact staging target';
  end if;
  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  with expected(signature, body_sha256) as (
    values
      ('public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)', 'e14b76c7ddeaa5d55f1c0acd29bf97368ee558af056890f80900aa48a5f61453'),
      ('public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)', 'a00e8a6176a31deedb39d96c496e69f395257b3adc442cf55c802545812aa59d')
  ), blockers as (
    select 'FUNCTION_LINEAGE'::text as reason, signature as id from expected
    where not exists (
      select 1 from pg_proc p where p.oid=to_regprocedure(expected.signature)
        and p.proowner='postgres'::regrole and p.prosecdef and p.provolatile='s'
        and p.proconfig=array['search_path=pg_catalog, public, pg_temp']::text[]
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=expected.body_sha256
        and not exists (
          select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
          where acl.grantee<>p.proowner and acl.privilege_type='EXECUTE'
        )
    )
    union all
    select 'LIVE_APPROVAL', id::text from public.approved_import_plans
    where source like 'reviewed-catalogue-package-v3:%'
      and status='approved' and consumed_at is null and expires_at>now()
  )
  select coalesce(jsonb_agg(to_jsonb(blockers) order by reason,id),'[]'::jsonb)
    into v_selected_preflight_blockers from blockers;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  if jsonb_array_length(v_selected_preflight_blockers)<>0 then
    raise exception 'reviewed V3 container count parity preflight blocked: %',v_selected_preflight_blockers;
  end if;

  foreach v_function in array array[v_projection,v_validator] loop
    v_definition:=pg_get_functiondef(v_function);
    select proacl into strict v_acl from pg_proc where oid=v_function;
    v_before:=case when v_function=v_projection then v_projection_anchor else v_validator_anchor end;
    v_after:=case when v_function=v_projection then v_projection_patch else v_validator_patch end;
    if length(v_definition)-length(replace(v_definition,v_before,''))<>length(v_before) then
      raise exception 'reviewed V3 container count parity patch anchor differs for %',v_function;
    end if;
    execute replace(v_definition,v_before,v_after);
    if not exists (
      select 1 from pg_proc p where p.oid=v_function and p.proacl is not distinct from v_acl
        and p.proowner='postgres'::regrole and p.prosecdef and p.provolatile='s'
        and p.proconfig=array['search_path=pg_catalog, public, pg_temp']::text[]
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=case when v_function=v_projection
          then '9724b2ac6dd1bc6d0c48756cfd126d0c6dda6397af03d7af7d08ea306b318573'
          else 'a55843943f189871a3a8eb792e4ff39dc4c9fa4c14c63116511dc17b37c8749d' end
    ) then
      raise exception 'reviewed V3 container count parity postflight differs for %',v_function;
    end if;
  end loop;
end
$parity$;

commit;
