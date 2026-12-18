begin;

set local lock_timeout = '5s';
set local statement_timeout = '120s';

select pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
lock table public.approved_import_plans in share mode;

do $parity_rollback$
declare
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_projection regprocedure := 'public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)'::regprocedure;
  v_validator regprocedure := 'public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)'::regprocedure;
  v_function regprocedure;
  v_definition text;
  v_updated text;
  v_acl aclitem[];
  v_lineage text;
  v_projection_anchor text := $projection$  v_evidence:=v_evidence-array['unit_count','unit_type','canonical_identity_evidence'];$projection$;
  v_projection_pattern text := $projection_pattern$  -- Standalone tablet and capsule containers[\s\S]*?  v_evidence:=v_evidence-array\['unit_count','unit_type','canonical_identity_evidence'\];$projection_pattern$;
  v_validator_anchor text := $validator$  or not public.atomic_import_is_decimal_string(v_variant_values->>'size_value')
  or (v_variant_values->>'size_value')::numeric <= 0
  or nullif(btrim(v_variant_values->>'size_unit'), '') is null
  or (v_variant_values->>'pack_count')$validator$;
  v_validator_pattern text := $validator_pattern$  or \(
    -- The existing trusted projection[\s\S]*?  or \(v_variant_values->>'pack_count'\)$validator_pattern$;
begin
  if current_user<>'postgres'
     or v_target->>'target_environment' is distinct from 'STAGING'
     or v_target->>'project_ref' is distinct from 'hxnrsyyqffztlvcrtgbf'
     or v_target->>'database_identity' is distinct from 'supplementscout-staging:hxnrsyyqffztlvcrtgbf' then
    raise exception 'reviewed V3 container count rollback requires the exact staging target';
  end if;
  if exists (
    select 1 from public.approved_import_plans
    where source like 'reviewed-catalogue-package-v3:%'
      and status='approved' and consumed_at is null and expires_at>now()
  ) then
    raise exception 'reviewed V3 container count rollback blocked by a live approval';
  end if;

  foreach v_function in array array[v_projection,v_validator] loop
    v_definition:=pg_get_functiondef(v_function);
    select encode(sha256(convert_to(prosrc,'UTF8')),'hex'),proacl
      into v_lineage,v_acl from pg_proc where oid=v_function;
    if v_lineage is distinct from (case when v_function=v_projection
       then '9724b2ac6dd1bc6d0c48756cfd126d0c6dda6397af03d7af7d08ea306b318573'
       else 'a55843943f189871a3a8eb792e4ff39dc4c9fa4c14c63116511dc17b37c8749d' end) then
      raise exception 'reviewed V3 container count rollback lineage differs for %',v_function;
    end if;
    v_updated:=case when v_function=v_projection
      then regexp_replace(v_definition,v_projection_pattern,v_projection_anchor)
      else regexp_replace(v_definition,v_validator_pattern,v_validator_anchor)
    end;
    if v_updated=v_definition then
      raise exception 'reviewed V3 container count rollback anchor differs for %',v_function;
    end if;
    execute v_updated;
    if not exists (
      select 1 from pg_proc p where p.oid=v_function and p.proacl is not distinct from v_acl
        and p.proowner='postgres'::regrole and p.prosecdef and p.provolatile='s'
        and p.proconfig=array['search_path=pg_catalog, public, pg_temp']::text[]
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=case when v_function=v_projection
          then 'e14b76c7ddeaa5d55f1c0acd29bf97368ee558af056890f80900aa48a5f61453'
          else 'a00e8a6176a31deedb39d96c496e69f395257b3adc442cf55c802545812aa59d' end
    ) then
      raise exception 'reviewed V3 container count rollback postflight differs for %',v_function;
    end if;
  end loop;
end
$parity_rollback$;

commit;
