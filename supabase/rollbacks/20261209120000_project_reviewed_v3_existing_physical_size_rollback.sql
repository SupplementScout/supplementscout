begin;

-- Restore the locked pre-change projection without altering approval rows or privileges.

set local lock_timeout='5s';
set local statement_timeout='120s';

select pg_advisory_xact_lock(hashtextextended('reviewed-catalogue-v3-schema',0));
lock table public.approved_import_plans in share mode;

do $projection$
declare
  v_target jsonb:=public.retailer_catalogue_actual_database_target();
  v_function regprocedure:='public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)'::regprocedure;
  v_definition text:=pg_get_functiondef(v_function);
  v_sha text;
  v_metadata jsonb;
  v_after_metadata jsonb;
  v_before text:=$before$      if v_match_count<>1 then
        raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: canonical size does not select exactly one proven role';
      end if;
      if v_physical_match then$before$;
  v_added_pattern text:=$pattern$      if v_match_count=0\n[\s\S]*?      elsif v_physical_match then$pattern$;
begin
  if current_user<>'postgres'
     or v_target->>'target_environment' is distinct from 'STAGING'
     or v_target->>'project_ref' is distinct from 'hxnrsyyqffztlvcrtgbf'
     or v_target->>'database_identity' is distinct from 'supplementscout-staging:hxnrsyyqffztlvcrtgbf' then
    raise exception 'reviewed V3 existing-size rollback requires the exact staging target';
  end if;
  if exists (
    select 1 from public.approved_import_plans
    where source like 'reviewed-catalogue-package-v3:%'
      and status='approved' and consumed_at is null and expires_at>now()
  ) then
    raise exception 'reviewed V3 existing-size rollback blocked by a live approval';
  end if;
  select encode(sha256(convert_to(prosrc,'UTF8')),'hex'),
         jsonb_build_array(proowner::text,proacl::text,proconfig,provolatile,prosecdef,prolang::text)
    into v_sha,v_metadata from pg_proc where oid=v_function;
  if v_sha is distinct from 'e14b76c7ddeaa5d55f1c0acd29bf97368ee558af056890f80900aa48a5f61453'
     or not exists (
       select 1 from pg_proc p
       where p.oid=v_function and p.proowner='postgres'::regrole and p.prosecdef
         and p.provolatile='s' and p.proconfig=array['search_path=pg_catalog, public, pg_temp']::text[]
         and not exists (
           select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
           where acl.grantee<>p.proowner and acl.privilege_type='EXECUTE'
         )
     ) then
    raise exception 'reviewed V3 existing-size rollback projection lineage or ACL differs';
  end if;
  if v_definition !~ v_added_pattern then
    raise exception 'reviewed V3 existing-size rollback anchor differs';
  end if;
  execute regexp_replace(v_definition,v_added_pattern,v_before);
  select encode(sha256(convert_to(prosrc,'UTF8')),'hex'),
         jsonb_build_array(proowner::text,proacl::text,proconfig,provolatile,prosecdef,prolang::text)
    into v_sha,v_after_metadata from pg_proc where oid=v_function;
  if v_sha is distinct from 'a5a684dd4dfc5d7598b5664d224c2121c7de80a3fa757e8bca9788057fe00d90'
     or v_after_metadata is distinct from v_metadata then
    raise exception 'reviewed V3 existing-size rollback postflight differs';
  end if;
end
$projection$;

commit;
