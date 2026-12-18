begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';

select pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
lock table public.approved_import_plans in share mode;

do $mass_servings$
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
    raise exception 'reviewed V3 mass with servings requires the exact staging target';
  end if;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  with expected(signature, volatility, body_sha256) as (
    values
      ('public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)', 'i'::"char", 'b04103cd10dfe3ed8a69d917481650a39631aa4b306836b53739f22b22a8d080'),
      ('public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)', 's'::"char", '9724b2ac6dd1bc6d0c48756cfd126d0c6dda6397af03d7af7d08ea306b318573')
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
    raise exception 'reviewed V3 mass with servings preflight blocked: %',v_selected_preflight_blockers;
  end if;

  for v_function in
    select * from (values
      ('public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)'::regprocedure, 'i'::"char", 'b04103cd10dfe3ed8a69d917481650a39631aa4b306836b53739f22b22a8d080', '80cea145836fa0141c2e1988b029f532a82b6bde115c6b49a3bca2f4ee240cb2'),
      ('public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)'::regprocedure, 's'::"char", '9724b2ac6dd1bc6d0c48756cfd126d0c6dda6397af03d7af7d08ea306b318573', 'f3062676c40bdb1930b4f5b04f85fc15e1dc7c4eba9970f6f6f0e19695f653fe')
    ) as contract(signature, volatility, previous_sha, next_sha)
  loop
    select pg_get_functiondef(oid), proacl into strict v_definition,v_acl
      from pg_proc where oid=v_function.signature and encode(sha256(convert_to(prosrc,'UTF8')),'hex')=v_function.previous_sha;
    for v_patch in
      select * from (values
      (1, $before0$      option.value ~* '^[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)$'
      or option.value ~* '^[1-9][0-9]*\s*(serving|servings|capsule|capsules|cap|caps|tablet|tablets|tab|tabs|softgel|softgels|sachet|sachets|shot|shots|piece|pieces|gummy|gummies)\s*\(\s*[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)\s*\)$'$before0$, $after0$      option.value ~* '^[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)$'
      or (lower(btrim(option.key))='size' and btrim(option.value) ~* '^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\s*\(\s*[1-9][0-9]*\s+servings?\s*\)$')
      or option.value ~* '^[1-9][0-9]*\s*(serving|servings|capsule|capsules|cap|caps|tablet|tablets|tab|tabs|softgel|softgels|sachet|sachets|shot|shots|piece|pieces|gummy|gummies)\s*\(\s*[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)\s*\)$'$after0$),
      (1, $before1$  if v_match is null then return false; end if;$before1$, $after1$  if v_match is null and lower(btrim(p_role->>'source_key'))='size' then
    v_match:=regexp_match(btrim(p_role->>'source_value'),'^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\s*\(\s*[1-9][0-9]*\s+servings?\s*\)$','i');
  end if;
  if v_match is null then return false; end if;$after1$),
      (2, $before2$      if v_count_key is not null
         and v_physical_key=v_count_key
         and v_physical->>'source_value' is not distinct from v_count->>'source_value' then$before2$, $after2$      if (v_count_key is not null
          and v_physical_key=v_count_key
          and v_physical->>'source_value' is not distinct from v_count->>'source_value')
         or (v_count_key is null and v_physical->>'source_value' ~* '^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\s*\(\s*[1-9][0-9]*\s+servings?\s*\)$') then
        if v_count_key is null and (
          p_plan#>>'{product_variant,values,pack_count}' is distinct from '1'
          or v_evidence->>'pack_count' is distinct from '1'
        ) then
          raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: mass with servings requires one container';
        end if;$after2$)
      ) as changes(slot, old_text, new_text)
      where slot=case when v_function.volatility='i' then 1 else 2 end
    loop
      if length(v_definition)-length(replace(v_definition,v_patch.old_text,''))<>length(v_patch.old_text) then
        raise exception 'reviewed V3 mass with servings patch anchor differs for %',v_function.signature;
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
      raise exception 'reviewed V3 mass with servings postflight differs for %',v_function.signature;
    end if;
  end loop;
end
$mass_servings$;

commit;
