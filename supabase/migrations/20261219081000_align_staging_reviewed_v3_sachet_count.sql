begin;
set local lock_timeout = '5s';
set local statement_timeout = '120s';

select pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
lock table public.approved_import_plans in share mode;

do $sachet_count$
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
    raise exception 'reviewed V3 sachet container count requires the exact staging target';
  end if;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  with expected(signature, volatility, body_sha256) as (
    values
      ('public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)', 's'::"char", 'a55843943f189871a3a8eb792e4ff39dc4c9fa4c14c63116511dc17b37c8749d'),
      ('public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)', 's'::"char", 'c35c6499ea0c3c1955acabc4b801035732f71a8f877d5a54f08c62503151af0f')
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
    raise exception 'reviewed V3 sachet container count preflight blocked: %',v_selected_preflight_blockers;
  end if;

  for v_function in
    select * from (values
      ('public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)'::regprocedure, 's'::"char", 'a55843943f189871a3a8eb792e4ff39dc4c9fa4c14c63116511dc17b37c8749d', 'c9d1ffe1198e9f0d6fdc2627e89469bc70bb4aa5699b64ca62ea77e7996681c3'),
      ('public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)'::regprocedure, 's'::"char", 'c35c6499ea0c3c1955acabc4b801035732f71a8f877d5a54f08c62503151af0f', '6845039a54787d915c866933c8a2abc0aa95110afc190be3900be2198b3b9250')
    ) as contract(signature, volatility, previous_sha, next_sha)
  loop
    select pg_get_functiondef(oid), proacl into strict v_definition,v_acl
      from pg_proc where oid=v_function.signature and encode(sha256(convert_to(prosrc,'UTF8')),'hex')=v_function.previous_sha;
    for v_patch in
      select * from (values
      (1, $before0$      and v_product_values->>'product_format' in ('tablet','capsule')$before0$, $after0$      and (
        v_product_values->>'product_format' in ('tablet','capsule')
        or (v_product_values->>'product_format'='sachet' and p_plan#>>'{retailer,id}'='14')
      )$after0$),
      (2, $before1$  -- Standalone tablet and capsule containers have a count but no physical variant size.$before1$, $after1$  -- A sealed standalone container has an exact count and no physical variant size.$after1$),
      (2, $before2$     and p_plan#>>'{product,values,product_format}' in ('tablet','capsule')$before2$, $after2$     and (
       p_plan#>>'{product,values,product_format}' in ('tablet','capsule')
       or (
         p_plan#>>'{product,values,product_format}'='sachet'
         and p_envelope#>>'{retailer,id}'='14'
         and p_envelope#>>'{retailer,slug}'='optimum-nutrition-uk'
       )
     )$after2$),
      (2, $before3$         or public.atomic_import_reviewed_v3_canonical_role_allowed(p_plan,p_envelope,'container_count')$before3$, $after3$         or (
           p_plan#>>'{product,values,product_format}' in ('tablet','capsule')
           and public.atomic_import_reviewed_v3_canonical_role_allowed(p_plan,p_envelope,'container_count')
         )$after3$),
      (2, $before4$      raise exception 'V3_CONTAINER_COUNT_MISMATCH: exact tablet or capsule container count required';$before4$, $after4$      raise exception 'V3_CONTAINER_COUNT_MISMATCH: exact standalone container count required';$after4$)
      ) as changes(slot, old_text, new_text)
      where slot=case when v_function.signature='public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)'::regprocedure then 1 else 2 end
    loop
      if length(v_definition)-length(replace(v_definition,v_patch.old_text,''))<>length(v_patch.old_text) then
        raise exception 'reviewed V3 sachet container count patch anchor differs for %',v_function.signature;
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
      raise exception 'reviewed V3 sachet container count postflight differs for %',v_function.signature;
    end if;
  end loop;
end
$sachet_count$;

commit;
