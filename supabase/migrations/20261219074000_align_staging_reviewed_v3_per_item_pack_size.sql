begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';

select pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
lock table public.approved_import_plans in share mode;

do $per_item_size$
declare
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_function record;
  v_patch record;
  v_definition text;
  v_acl aclitem[];
  v_selected_preflight_blockers jsonb;
begin
  if current_user<>'postgres'
     or v_target->>'target_environment' is distinct from 'STAGING'
     or v_target->>'project_ref' is distinct from 'hxnrsyyqffztlvcrtgbf'
     or v_target->>'database_identity' is distinct from 'supplementscout-staging:hxnrsyyqffztlvcrtgbf' then
    raise exception 'reviewed V3 per-item pack size requires the exact staging target';
  end if;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  with expected(signature, volatility, body_sha256) as (
    values
      ('public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)', 'i'::"char", '80cea145836fa0141c2e1988b029f532a82b6bde115c6b49a3bca2f4ee240cb2'),
      ('public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)', 's'::"char", 'f3062676c40bdb1930b4f5b04f85fc15e1dc7c4eba9970f6f6f0e19695f653fe')
  ), blockers as (
    select 'FUNCTION_LINEAGE'::text as reason, signature as id from expected
    where not exists (
      select 1 from pg_proc p where p.oid=to_regprocedure(expected.signature)
        and p.proowner='postgres'::regrole and p.prosecdef and p.provolatile=expected.volatility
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
    raise exception 'reviewed V3 per-item pack size preflight blocked: %',v_selected_preflight_blockers;
  end if;

  for v_function in
    select * from (values
      ('public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)'::regprocedure, 'i'::"char", '80cea145836fa0141c2e1988b029f532a82b6bde115c6b49a3bca2f4ee240cb2', '3f24554479fcdb9c5c917933dc20f99d84d69e49f2051d4c8dcddac8043d313e'),
      ('public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)'::regprocedure, 's'::"char", 'f3062676c40bdb1930b4f5b04f85fc15e1dc7c4eba9970f6f6f0e19695f653fe', 'c35c6499ea0c3c1955acabc4b801035732f71a8f877d5a54f08c62503151af0f')
    ) as contract(signature, volatility, previous_sha, next_sha)
  loop
    select pg_get_functiondef(oid), proacl into strict v_definition,v_acl
      from pg_proc where oid=v_function.signature and encode(sha256(convert_to(prosrc,'UTF8')),'hex')=v_function.previous_sha;
    for v_patch in
      select * from (values
      (1, $before0$  v_match text[];$before0$, $after0$  v_match text[];
  v_per_item text[];
  v_per_item_pattern constant text:='^(?:([1-9][0-9]{0,8})\s*x\s*(bars?|bottles?|cans?)\s*\(\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml)\s+each\s*\)|([1-9][0-9]{0,8})\s*(bars?|bottles?|cans?)\s*x\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml))$';$after0$),
      (1, $before1$      or option.value ~* '^[1-9][0-9]*$before1$, $after1$      or (lower(btrim(option.key))='size' and btrim(option.value) ~* v_per_item_pattern)
      or option.value ~* '^[1-9][0-9]*$after1$),
      (1, $before2$  if v_match is null then return false; end if;$before2$, $after2$  if v_match is null and lower(btrim(p_role->>'source_key'))='size' then
    v_per_item:=regexp_match(btrim(p_role->>'source_value'),v_per_item_pattern,'i');
    if v_per_item is not null then
      v_unit:=lower(coalesce(v_per_item[4],v_per_item[8]));
      if v_unit<>(case when lower(coalesce(v_per_item[2],v_per_item[6])) in ('bar','bars')
                     then 'g' else 'ml' end) then return false; end if;
      v_match:=array[coalesce(v_per_item[3],v_per_item[7]),v_unit];
    end if;
  end if;
  if v_match is null then return false; end if;$after2$),
      (2, $before3$  v_size_key_count integer;$before3$, $after3$  v_size_key_count integer;
  v_per_item text[];
  v_per_item_format text;
  v_per_item_pattern constant text:='^(?:([1-9][0-9]{0,8})\s*x\s*(bars?|bottles?|cans?)\s*\(\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml)\s+each\s*\)|([1-9][0-9]{0,8})\s*(bars?|bottles?|cans?)\s*x\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml))$';$after3$),
      (2, $before4$  if v_physical_key is not null and v_count_key is not null$before4$, $after4$  if lower(btrim(v_physical_key))='size' then
    v_per_item:=regexp_match(btrim(v_physical->>'source_value'),v_per_item_pattern,'i');
    if v_per_item is not null then
      v_per_item_format:=case when lower(coalesce(v_per_item[2],v_per_item[6])) in ('bar','bars')
                             then 'snack' else 'liquid' end;
      if p_envelope#>>'{retailer,id}' is distinct from '14'
         or p_envelope#>>'{retailer,slug}' is distinct from 'optimum-nutrition-uk'
         or p_envelope->>'reviewed_action' not in ('create_product_with_variant','create_variant_on_existing_product')
         or v_physical_key is distinct from v_size_key
         or (v_raw_options->>v_size_key) is distinct from v_physical->>'source_value'
         or v_count is distinct from 'null'::jsonb
         or p_plan#>>'{product_variant,evidence,unit_count}' is not null
         or p_plan#>>'{product_variant,evidence,unit_type}' is not null
         or p_plan#>>'{product_variant,values,pack_count}' is distinct from coalesce(v_per_item[1],v_per_item[5])
         or v_evidence->>'pack_count' is distinct from coalesce(v_per_item[1],v_per_item[5])
         or p_plan#>>'{product_variant,values,product_format}' is distinct from v_per_item_format
         or v_evidence->>'product_format' is distinct from v_per_item_format
      then
        raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: per-item size requires exact scoped pack dimensions';
      end if;
    end if;
  end if;

  if v_physical_key is not null and v_count_key is not null$after4$),
      (2, $before5$      if (v_count_key is not null
$before5$, $after5$      if v_per_item is not null or (v_count_key is not null
$after5$),
      (2, $before6$        if v_count_key is null and (
$before6$, $after6$        if v_per_item is null and v_count_key is null and (
$after6$)
      ) as changes(slot, old_text, new_text)
      where slot=case when v_function.volatility='i' then 1 else 2 end
    loop
      if length(v_definition)-length(replace(v_definition,v_patch.old_text,''))<>length(v_patch.old_text) then
        raise exception 'reviewed V3 per-item pack size patch anchor differs for %',v_function.signature;
      end if;
      v_definition:=replace(v_definition,v_patch.old_text,v_patch.new_text);
    end loop;
    execute v_definition;
    if not exists (
      select 1 from pg_proc p where p.oid=v_function.signature and p.proacl is not distinct from v_acl
        and p.proowner='postgres'::regrole and p.prosecdef and p.provolatile=v_function.volatility
        and p.proconfig=array['search_path=pg_catalog, public, pg_temp']::text[]
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=v_function.next_sha
    ) then
      raise exception 'reviewed V3 per-item pack size postflight differs for %',v_function.signature;
    end if;
  end loop;
end
$per_item_size$;

commit;
