begin;
set local lock_timeout='5s';
set local statement_timeout='120s';

select pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
lock table public.approved_import_plans in share mode;

create function public.atomic_import_reviewed_v3_measure_option(p_value text,p_size boolean)
returns jsonb language plpgsql immutable strict set search_path to pg_catalog
as $measure$
declare
  v_label text:=btrim(p_value);
  v_match text[];
  v_pack text;
  v_format text;
  v_unit text;
  v_size numeric;
begin
  v_match:=regexp_match(v_label,'^([0-9]+(?:[.,][0-9]+)?)\s*(mcg|mg|kg|g|ml|cl|l)$','i');
  if v_match is null and p_size then
    v_match:=regexp_match(v_label,'^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\s*\(\s*[1-9][0-9]*\s+servings?\s*\)$','i');
    if v_match is not null then v_pack:='1'; end if;
  end if;
  if v_match is null then
    v_match:=regexp_match(v_label,'^[1-9][0-9]*\s*(?:servings?|capsules?|caps?|tablets?|tabs?|softgels?|sachets?|shots?|pieces?|gummy|gummies)\s*\(\s*([0-9]+(?:[.,][0-9]+)?)\s*(mcg|mg|kg|g|ml|cl|l)\s*\)$','i');
  end if;
  if v_match is null and p_size then
    v_match:=coalesce(
      regexp_match(v_label,'^([1-9][0-9]{0,8})\s*[x×]\s*(bars?|bottles?|cans?)\s*\(\s*([0-9]+(?:[.,][0-9]+)?)\s*(kg|g|l|cl|ml)\s+each\s*\)$','i'),
      regexp_match(v_label,'^([1-9][0-9]{0,8})\s*(bars?|bottles?|cans?)\s*[x×]\s*([0-9]+(?:[.,][0-9]+)?)\s*(kg|g|l|cl|ml)$','i')
    );
    if v_match is not null then
      v_pack:=v_match[1];
      v_format:=case when lower(v_match[2]) in ('bar','bars') then 'snack' else 'liquid' end;
      v_match:=array[v_match[3],v_match[4]];
    end if;
  end if;
  if v_match is null then return null; end if;
  v_size:=replace(v_match[1],',','.')::numeric;
  v_unit:=lower(v_match[2]);
  if v_unit='kg' then v_size:=v_size*1000; v_unit:='g';
  elsif v_unit='l' then v_size:=v_size*1000; v_unit:='ml';
  elsif v_unit='cl' then v_size:=v_size*10; v_unit:='ml'; end if;
  if v_size<=0 or (v_format='snack' and v_unit<>'g') or (v_format='liquid' and v_unit<>'ml') then
    return '{"invalid":true}'::jsonb;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('size_value',trim_scale(v_size)::text,
    'size_unit',v_unit,'pack_count',v_pack,'product_format',v_format));
exception when invalid_text_representation or numeric_value_out_of_range then
  return '{"invalid":true}'::jsonb;
end
$measure$;

create function public.atomic_import_reviewed_v3_container_unit(p_format text)
returns text language sql immutable strict set search_path to pg_catalog
as $container$
  select case p_format when 'tablet' then 'tablets' when 'capsule' then 'capsules'
    when 'sachet' then 'sachets' end
$container$;
revoke all on function public.atomic_import_reviewed_v3_measure_option(text,boolean),
  public.atomic_import_reviewed_v3_container_unit(text) from public, anon, authenticated, service_role;

do $dimensions$
declare
  v_target jsonb:=public.retailer_catalogue_actual_database_target();
  v_environment text:=v_target->>'target_environment';
  v_function record;
  v_patch record;
  v_approval record;
  v_definition text;
  v_acl aclitem[];
  v_projection jsonb;
  v_original jsonb:='{}'::jsonb;
  v_selected_preflight_blockers jsonb;
begin
  if current_user<>'postgres' or not (
    v_target->>'target_environment'='STAGING'
      and v_target->>'project_ref'='hxnrsyyqffztlvcrtgbf'
      and v_target->>'database_identity'='supplementscout-staging:hxnrsyyqffztlvcrtgbf'
    or v_target->>'target_environment'='PRODUCTION'
      and v_target->>'project_ref'='aftboxmrdgyhizicfsfu'
      and v_target->>'database_identity'='supplementscout-production:aftboxmrdgyhizicfsfu'
  ) is true then
    raise exception 'reviewed V3 dimensions require the exact selected database target';
  end if;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  with expected(environment,signature,volatility,previous_sha,next_sha,slot) as (
    values
    ('STAGING','public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)','i'::"char",'3f24554479fcdb9c5c917933dc20f99d84d69e49f2051d4c8dcddac8043d313e','e05e179130dca5a640c34adae6b8b3d76f7a7cb3f7ec3ada4e919c038a62247d',1),
    ('STAGING','public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)','s'::"char",'6845039a54787d915c866933c8a2abc0aa95110afc190be3900be2198b3b9250','21e3e683984459dc8060d30f2bbef4f909905d315d9261ff747017a53d78b009',2),
    ('STAGING','public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)','s'::"char",'c9d1ffe1198e9f0d6fdc2627e89469bc70bb4aa5699b64ca62ea77e7996681c3','9b8ffe823a48090e0dd54cec510deac144dff745b1e1ccb508266168fce2cf5c',3),
    ('PRODUCTION','public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)','i'::"char",'b04103cd10dfe3ed8a69d917481650a39631aa4b306836b53739f22b22a8d080','e05e179130dca5a640c34adae6b8b3d76f7a7cb3f7ec3ada4e919c038a62247d',4),
    ('PRODUCTION','public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)','s'::"char",'a5a684dd4dfc5d7598b5664d224c2121c7de80a3fa757e8bca9788057fe00d90','cce77f35a5a9bda696d75236ae097a3983fee6f0f44bf1e1ad1b561fd58e6bc1',5),
    ('PRODUCTION','public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)','s'::"char",'6e4c27265a82e42016111d0f2df7f1e3d6b9b5eb34ce59399687f28a49fa0473','272d0f8d53000c14f13765561f7f04ec9aea4ccc358eb2b8dff95f08dbf4c4d5',6)
  ), blockers as (
    select 'FUNCTION_LINEAGE'::text reason,signature id from expected
    where environment=public.retailer_catalogue_actual_database_target()->>'target_environment'
      and not exists (
        select 1 from pg_proc p where p.oid=to_regprocedure(expected.signature)
          and p.proowner='postgres'::regrole and p.prosecdef and p.provolatile=expected.volatility
          and p.proconfig=array['search_path=pg_catalog, public, pg_temp']::text[]
          and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=expected.previous_sha
          and not exists (
            select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl
            where acl.grantee<>p.proowner and acl.privilege_type='EXECUTE'
          )
      )
    union all
    select 'LIVE_APPROVAL',id::text from public.approved_import_plans
    where source like 'reviewed-catalogue-package-v3:%'
      and status='approved' and consumed_at is null and expires_at>now()
  )
  select coalesce(jsonb_agg(to_jsonb(blockers) order by reason,id),'[]'::jsonb)
    into v_selected_preflight_blockers from blockers;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  if jsonb_array_length(v_selected_preflight_blockers)<>0 then
    raise exception 'reviewed V3 dimensions preflight blocked: %',v_selected_preflight_blockers;
  end if;

  for v_approval in select id,plan_json,authorization_envelope
    from public.approved_import_plans
    where source like 'reviewed-catalogue-package-v3:%' and consumed_at is not null
    order by id
  loop
    begin
      v_projection:=jsonb_build_object('evidence',public.atomic_import_reviewed_v3_legacy_validation_projection(
        v_approval.plan_json,v_approval.authorization_envelope));
    exception when raise_exception or invalid_text_representation or numeric_value_out_of_range then
      v_projection:=jsonb_build_object('state',sqlstate,'reason',sqlerrm);
    end;
    v_original:=jsonb_set(v_original,array[v_approval.id::text],v_projection,true);
  end loop;

  for v_function in
    select * from (values
    ('STAGING','public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)','i'::"char",'3f24554479fcdb9c5c917933dc20f99d84d69e49f2051d4c8dcddac8043d313e','e05e179130dca5a640c34adae6b8b3d76f7a7cb3f7ec3ada4e919c038a62247d',1),
    ('STAGING','public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)','s'::"char",'6845039a54787d915c866933c8a2abc0aa95110afc190be3900be2198b3b9250','21e3e683984459dc8060d30f2bbef4f909905d315d9261ff747017a53d78b009',2),
    ('STAGING','public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)','s'::"char",'c9d1ffe1198e9f0d6fdc2627e89469bc70bb4aa5699b64ca62ea77e7996681c3','9b8ffe823a48090e0dd54cec510deac144dff745b1e1ccb508266168fce2cf5c',3),
    ('PRODUCTION','public.atomic_import_reviewed_v3_physical_role_allowed(jsonb,jsonb)','i'::"char",'b04103cd10dfe3ed8a69d917481650a39631aa4b306836b53739f22b22a8d080','e05e179130dca5a640c34adae6b8b3d76f7a7cb3f7ec3ada4e919c038a62247d',4),
    ('PRODUCTION','public.atomic_import_reviewed_v3_legacy_validation_projection(jsonb,jsonb)','s'::"char",'a5a684dd4dfc5d7598b5664d224c2121c7de80a3fa757e8bca9788057fe00d90','cce77f35a5a9bda696d75236ae097a3983fee6f0f44bf1e1ad1b561fd58e6bc1',5),
    ('PRODUCTION','public.atomic_import_validate_pre_source_metadata_plan_core(jsonb)','s'::"char",'6e4c27265a82e42016111d0f2df7f1e3d6b9b5eb34ce59399687f28a49fa0473','272d0f8d53000c14f13765561f7f04ec9aea4ccc358eb2b8dff95f08dbf4c4d5',6)
    ) as contract(environment,signature,volatility,previous_sha,next_sha,slot)
    where environment=v_environment
  loop
    select pg_get_functiondef(oid),proacl into strict v_definition,v_acl
    from pg_proc where oid=to_regprocedure(v_function.signature)
      and encode(sha256(convert_to(prosrc,'UTF8')),'hex')=v_function.previous_sha;
    for v_patch in
      select * from (values
      (1,$before0_0$
declare
  v_candidates integer;
  v_match text[];
  v_per_item text[];
  v_per_item_pattern constant text:='^(?:([1-9][0-9]{0,8})\s*x\s*(bars?|bottles?|cans?)\s*\(\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml)\s+each\s*\)|([1-9][0-9]{0,8})\s*(bars?|bottles?|cans?)\s*x\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml))$';
  v_amount numeric;
  v_unit text;
begin
  select count(*) into v_candidates from jsonb_each_text(p_options) option
    where lower(btrim(option.key)) in ('weight','size') and (
      option.value ~* '^[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)$'
      or (lower(btrim(option.key))='size' and btrim(option.value) ~* '^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\s*\(\s*[1-9][0-9]*\s+servings?\s*\)$')
      or (lower(btrim(option.key))='size' and btrim(option.value) ~* v_per_item_pattern)
      or option.value ~* '^[1-9][0-9]*\s*(serving|servings|capsule|capsules|cap|caps|tablet|tablets|tab|tabs|softgel|softgels|sachet|sachets|shot|shots|piece|pieces|gummy|gummies)\s*\(\s*[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)\s*\)$'
    );
  if jsonb_typeof(p_role)='null' then return v_candidates=0; end if;
  if jsonb_typeof(p_role)<>'object' or v_candidates<>1
     or not public.atomic_import_has_exact_keys(p_role,array['source_key','source_value','size_value','size_unit'])
     or lower(btrim(p_role->>'source_key')) not in ('weight','size')
     or p_options->>(p_role->>'source_key') is distinct from p_role->>'source_value' then return false; end if;
  v_match:=regexp_match(btrim(p_role->>'source_value'),'^(\d+(?:[.,]\d+)?)\s*(mcg|mg|kg|g|ml|cl|l)$','i');
  if v_match is null then
    v_match:=regexp_match(btrim(p_role->>'source_value'),'^[1-9][0-9]*\s*(?:serving|servings|capsule|capsules|cap|caps|tablet|tablets|tab|tabs|softgel|softgels|sachet|sachets|shot|shots|piece|pieces|gummy|gummies)\s*\(\s*(\d+(?:[.,]\d+)?)\s*(mcg|mg|kg|g|ml|cl|l)\s*\)$','i');
  end if;
  if v_match is null and lower(btrim(p_role->>'source_key'))='size' then
    v_match:=regexp_match(btrim(p_role->>'source_value'),'^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\s*\(\s*[1-9][0-9]*\s+servings?\s*\)$','i');
  end if;
  if v_match is null and lower(btrim(p_role->>'source_key'))='size' then
    v_per_item:=regexp_match(btrim(p_role->>'source_value'),v_per_item_pattern,'i');
    if v_per_item is not null then
      v_unit:=lower(coalesce(v_per_item[4],v_per_item[8]));
      if v_unit<>(case when lower(coalesce(v_per_item[2],v_per_item[6])) in ('bar','bars')
                     then 'g' else 'ml' end) then return false; end if;
      v_match:=array[coalesce(v_per_item[3],v_per_item[7]),v_unit];
    end if;
  end if;
  if v_match is null then return false; end if;
  v_amount:=replace(v_match[1],',','.')::numeric; v_unit:=lower(v_match[2]);
  if v_unit='kg' then v_amount:=v_amount*1000; v_unit:='g';
  elsif v_unit='l' then v_amount:=v_amount*1000; v_unit:='ml';
  elsif v_unit='cl' then v_amount:=v_amount*10; v_unit:='ml'; end if;
  return v_amount>0 and v_amount is not distinct from (p_role->>'size_value')::numeric
    and v_unit is not distinct from p_role->>'size_unit';
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end
$before0_0$,$after0_0$
declare
  v_candidates integer;
  v_measure jsonb;
begin
  select count(*) into v_candidates from jsonb_each_text(p_options) option
    where lower(btrim(option.key)) in ('weight','size')
      and public.atomic_import_reviewed_v3_measure_option(option.value,lower(btrim(option.key))='size') is not null;
  if jsonb_typeof(p_role)='null' then return v_candidates=0; end if;
  if jsonb_typeof(p_role)<>'object' or v_candidates<>1
     or not public.atomic_import_has_exact_keys(p_role,array['source_key','source_value','size_value','size_unit'])
     or lower(btrim(p_role->>'source_key')) not in ('weight','size')
     or p_options->>(p_role->>'source_key') is distinct from p_role->>'source_value' then return false; end if;
  v_measure:=public.atomic_import_reviewed_v3_measure_option(p_role->>'source_value',lower(btrim(p_role->>'source_key'))='size');
  return v_measure is not null and not (v_measure ? 'invalid')
    and (v_measure->>'size_value')::numeric is not distinct from (p_role->>'size_value')::numeric
    and v_measure->>'size_unit' is not distinct from p_role->>'size_unit';
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end
$after0_0$),
      (2,$before1_0$  v_per_item text[];
  v_per_item_format text;
  v_per_item_pattern constant text:='^(?:([1-9][0-9]{0,8})\s*x\s*(bars?|bottles?|cans?)\s*\(\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml)\s+each\s*\)|([1-9][0-9]{0,8})\s*(bars?|bottles?|cans?)\s*x\s*([0-9]+(?:[.,][0-9]+)?)\s*(g|ml))$';
$before1_0$,$after1_0$  v_measure jsonb;
$after1_0$),
      (2,$before1_1$  -- A sealed standalone container has an exact count and no physical variant size.
  if p_envelope->>'reviewed_action'='create_product_with_variant'
     and p_plan#>>'{product,action}'='create_or_reuse_reviewed'
     and p_plan#>>'{product_variant,action}'='create_reviewed_variant'
     and (
       p_plan#>>'{product,values,product_format}' in ('tablet','capsule')
       or (
         p_plan#>>'{product,values,product_format}'='sachet'
         and p_envelope#>>'{retailer,id}'='14'
         and p_envelope#>>'{retailer,slug}'='optimum-nutrition-uk'
       )
     )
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
         or (
           p_plan#>>'{product,values,product_format}' in ('tablet','capsule')
           and public.atomic_import_reviewed_v3_canonical_role_allowed(p_plan,p_envelope,'container_count')
         )
       ) then
      raise exception 'V3_CONTAINER_COUNT_MISMATCH: exact standalone container count required';
    end if;
  end if;

$before1_1$,$after1_1$  -- A sealed standalone container has an exact count and no physical variant size.
  if p_envelope->>'reviewed_action'='create_product_with_variant'
     and p_plan#>>'{product,action}'='create_or_reuse_reviewed'
     and p_plan#>>'{product_variant,action}'='create_reviewed_variant'
     and public.atomic_import_reviewed_v3_container_unit(p_plan#>>'{product,values,product_format}') is not null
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
       or v_evidence->>'unit_type' is distinct from public.atomic_import_reviewed_v3_container_unit(p_plan#>>'{product,values,product_format}')
       or p_plan#>>'{product,values,unit_count}' is distinct from v_evidence->>'unit_count'
       or p_plan#>>'{product,values,unit_type}' is distinct from v_evidence->>'unit_type'
       or not (
         (v_count->>'count_value' is not distinct from v_evidence->>'unit_count'
          and v_count->>'count_unit' is not distinct from v_evidence->>'unit_type')
         or (
           p_plan#>>'{product,values,product_format}' in ('tablet','capsule')
           and public.atomic_import_reviewed_v3_canonical_role_allowed(p_plan,p_envelope,'container_count')
         )
       ) then
      raise exception 'V3_CONTAINER_COUNT_MISMATCH: exact standalone container count required';
    end if;
  end if;

$after1_1$),
      (2,$before1_2$  if lower(btrim(v_physical_key))='size' then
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

$before1_2$,$after1_2$  if lower(btrim(v_physical_key))='size' then
    v_measure:=public.atomic_import_reviewed_v3_measure_option(v_physical->>'source_value',true);
    if v_measure->>'product_format' is not null then
      if p_envelope->>'reviewed_action' not in ('create_product_with_variant','create_variant_on_existing_product')
         or v_physical_key is distinct from v_size_key
         or (v_raw_options->>v_size_key) is distinct from v_physical->>'source_value'
         or v_count is distinct from 'null'::jsonb
         or p_plan#>>'{product_variant,evidence,unit_count}' is not null
         or p_plan#>>'{product_variant,evidence,unit_type}' is not null
         or p_plan#>>'{product_variant,values,pack_count}' is distinct from (v_measure->>'pack_count')
         or v_evidence->>'pack_count' is distinct from (v_measure->>'pack_count')
         or p_plan#>>'{product_variant,values,product_format}' is distinct from (v_measure->>'product_format')
         or v_evidence->>'product_format' is distinct from (v_measure->>'product_format')
      then
        raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: per-item size requires exact pack dimensions';
      end if;
    end if;
  end if;

$after1_2$),
      (2,$before1_3$      if v_per_item is not null or (v_count_key is not null
          and v_physical_key=v_count_key
          and v_physical->>'source_value' is not distinct from v_count->>'source_value')
         or (v_count_key is null and v_physical->>'source_value' ~* '^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g)\s*\(\s*[1-9][0-9]*\s+servings?\s*\)$') then
        if v_per_item is null and v_count_key is null and (
          p_plan#>>'{product_variant,values,pack_count}' is distinct from '1'
          or v_evidence->>'pack_count' is distinct from '1'
        ) then
          raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: mass with servings requires one container';
        end if;
$before1_3$,$after1_3$      if (v_count_key is null and v_measure->>'pack_count' is not null)
         or (v_count_key is not null and v_physical_key=v_count_key
             and v_physical->>'source_value' is not distinct from v_count->>'source_value') then
        if v_count_key is null and (
          p_plan#>>'{product_variant,values,pack_count}' is distinct from (v_measure->>'pack_count')
          or v_evidence->>'pack_count' is distinct from (v_measure->>'pack_count')
        ) then
          raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: exact measured pack count required';
        end if;
$after1_3$),
      (3,$before2_0$  or (
    -- The existing trusted projection below validates the original sealed count evidence.
    not (
      v_trusted_v3
      and (
        v_product_values->>'product_format' in ('tablet','capsule')
        or (v_product_values->>'product_format'='sachet' and p_plan#>>'{retailer,id}'='14')
      )
      and v_variant_values->'size_value' is not distinct from 'null'::jsonb
      and v_variant_values->'size_unit' is not distinct from 'null'::jsonb
    )
    and (
      not public.atomic_import_is_decimal_string(v_variant_values->>'size_value')
      or (v_variant_values->>'size_value')::numeric <= 0
      or nullif(btrim(v_variant_values->>'size_unit'), '') is null
    )
  )
$before2_0$,$after2_0$  or (
    -- The existing trusted projection below validates the original sealed count evidence.
    not (
      v_trusted_v3 is true
      and public.atomic_import_reviewed_v3_container_unit(v_product_values->>'product_format') is not null
      and v_variant_values->'size_value' is not distinct from 'null'::jsonb
      and v_variant_values->'size_unit' is not distinct from 'null'::jsonb
    )
    and (
      not public.atomic_import_is_decimal_string(v_variant_values->>'size_value')
      or (v_variant_values->>'size_value')::numeric <= 0
      or nullif(btrim(v_variant_values->>'size_unit'), '') is null
    )
  )
$after2_0$),
      (4,$before3_0$
declare
  v_candidates integer;
  v_match text[];
  v_amount numeric;
  v_unit text;
begin
  select count(*) into v_candidates from jsonb_each_text(p_options) option
    where lower(btrim(option.key)) in ('weight','size') and (
      option.value ~* '^[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)$'
      or option.value ~* '^[1-9][0-9]*\s*(serving|servings|capsule|capsules|cap|caps|tablet|tablets|tab|tabs|softgel|softgels|sachet|sachets|shot|shots|piece|pieces|gummy|gummies)\s*\(\s*[0-9]+(?:[.,][0-9]+)?\s*(mcg|mg|kg|g|ml|cl|l)\s*\)$'
    );
  if jsonb_typeof(p_role)='null' then return v_candidates=0; end if;
  if jsonb_typeof(p_role)<>'object' or v_candidates<>1
     or not public.atomic_import_has_exact_keys(p_role,array['source_key','source_value','size_value','size_unit'])
     or lower(btrim(p_role->>'source_key')) not in ('weight','size')
     or p_options->>(p_role->>'source_key') is distinct from p_role->>'source_value' then return false; end if;
  v_match:=regexp_match(btrim(p_role->>'source_value'),'^(\d+(?:[.,]\d+)?)\s*(mcg|mg|kg|g|ml|cl|l)$','i');
  if v_match is null then
    v_match:=regexp_match(btrim(p_role->>'source_value'),'^[1-9][0-9]*\s*(?:serving|servings|capsule|capsules|cap|caps|tablet|tablets|tab|tabs|softgel|softgels|sachet|sachets|shot|shots|piece|pieces|gummy|gummies)\s*\(\s*(\d+(?:[.,]\d+)?)\s*(mcg|mg|kg|g|ml|cl|l)\s*\)$','i');
  end if;
  if v_match is null then return false; end if;
  v_amount:=replace(v_match[1],',','.')::numeric; v_unit:=lower(v_match[2]);
  if v_unit='kg' then v_amount:=v_amount*1000; v_unit:='g';
  elsif v_unit='l' then v_amount:=v_amount*1000; v_unit:='ml';
  elsif v_unit='cl' then v_amount:=v_amount*10; v_unit:='ml'; end if;
  return v_amount>0 and v_amount is not distinct from (p_role->>'size_value')::numeric
    and v_unit is not distinct from p_role->>'size_unit';
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end
$before3_0$,$after3_0$
declare
  v_candidates integer;
  v_measure jsonb;
begin
  select count(*) into v_candidates from jsonb_each_text(p_options) option
    where lower(btrim(option.key)) in ('weight','size')
      and public.atomic_import_reviewed_v3_measure_option(option.value,lower(btrim(option.key))='size') is not null;
  if jsonb_typeof(p_role)='null' then return v_candidates=0; end if;
  if jsonb_typeof(p_role)<>'object' or v_candidates<>1
     or not public.atomic_import_has_exact_keys(p_role,array['source_key','source_value','size_value','size_unit'])
     or lower(btrim(p_role->>'source_key')) not in ('weight','size')
     or p_options->>(p_role->>'source_key') is distinct from p_role->>'source_value' then return false; end if;
  v_measure:=public.atomic_import_reviewed_v3_measure_option(p_role->>'source_value',lower(btrim(p_role->>'source_key'))='size');
  return v_measure is not null and not (v_measure ? 'invalid')
    and (v_measure->>'size_value')::numeric is not distinct from (p_role->>'size_value')::numeric
    and v_measure->>'size_unit' is not distinct from p_role->>'size_unit';
exception when invalid_text_representation or numeric_value_out_of_range then return false;
end
$after3_0$),
      (5,$before4_0$  v_size_key_count integer;
$before4_0$,$after4_0$  v_size_key_count integer;
  v_measure jsonb;
$after4_0$),
      (5,$before4_1$  v_evidence:=v_evidence-array['unit_count','unit_type','canonical_identity_evidence'];$before4_1$,$after4_1$  -- A sealed standalone container has an exact count and no physical variant size.
  if p_envelope->>'reviewed_action'='create_product_with_variant'
     and p_plan#>>'{product,action}'='create_or_reuse_reviewed'
     and p_plan#>>'{product_variant,action}'='create_reviewed_variant'
     and public.atomic_import_reviewed_v3_container_unit(p_plan#>>'{product,values,product_format}') is not null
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
       or v_evidence->>'unit_type' is distinct from public.atomic_import_reviewed_v3_container_unit(p_plan#>>'{product,values,product_format}')
       or p_plan#>>'{product,values,unit_count}' is distinct from v_evidence->>'unit_count'
       or p_plan#>>'{product,values,unit_type}' is distinct from v_evidence->>'unit_type'
       or not (
         (v_count->>'count_value' is not distinct from v_evidence->>'unit_count'
          and v_count->>'count_unit' is not distinct from v_evidence->>'unit_type')
         or (
           p_plan#>>'{product,values,product_format}' in ('tablet','capsule')
           and public.atomic_import_reviewed_v3_canonical_role_allowed(p_plan,p_envelope,'container_count')
         )
       ) then
      raise exception 'V3_CONTAINER_COUNT_MISMATCH: exact standalone container count required';
    end if;
  end if;

  v_evidence:=v_evidence-array['unit_count','unit_type','canonical_identity_evidence'];$after4_1$),
      (5,$before4_2$  if v_physical_key is not null and v_count_key is not null$before4_2$,$after4_2$  if lower(btrim(v_physical_key))='size' then
    v_measure:=public.atomic_import_reviewed_v3_measure_option(v_physical->>'source_value',true);
    if v_measure->>'product_format' is not null then
      if p_envelope->>'reviewed_action' not in ('create_product_with_variant','create_variant_on_existing_product')
         or v_physical_key is distinct from v_size_key
         or (v_raw_options->>v_size_key) is distinct from v_physical->>'source_value'
         or v_count is distinct from 'null'::jsonb
         or p_plan#>>'{product_variant,evidence,unit_count}' is not null
         or p_plan#>>'{product_variant,evidence,unit_type}' is not null
         or p_plan#>>'{product_variant,values,pack_count}' is distinct from (v_measure->>'pack_count')
         or v_evidence->>'pack_count' is distinct from (v_measure->>'pack_count')
         or p_plan#>>'{product_variant,values,product_format}' is distinct from (v_measure->>'product_format')
         or v_evidence->>'product_format' is distinct from (v_measure->>'product_format')
      then
        raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: per-item size requires exact pack dimensions';
      end if;
    end if;
  end if;

  if v_physical_key is not null and v_count_key is not null$after4_2$),
      (5,$before4_3$      if v_count_key is not null
         and v_physical_key=v_count_key
         and v_physical->>'source_value' is not distinct from v_count->>'source_value' then
$before4_3$,$after4_3$      if (v_count_key is null and v_measure->>'pack_count' is not null)
         or (v_count_key is not null and v_physical_key=v_count_key
             and v_physical->>'source_value' is not distinct from v_count->>'source_value') then
        if v_count_key is null and (
          p_plan#>>'{product_variant,values,pack_count}' is distinct from (v_measure->>'pack_count')
          or v_evidence->>'pack_count' is distinct from (v_measure->>'pack_count')
        ) then
          raise exception 'V3_LEGACY_COMPATIBILITY_MISMATCH: exact measured pack count required';
        end if;
$after4_3$),
      (6,$before5_0$  or not public.atomic_import_is_decimal_string(v_variant_values->>'size_value')
  or (v_variant_values->>'size_value')::numeric <= 0
  or nullif(btrim(v_variant_values->>'size_unit'), '') is null
$before5_0$,$after5_0$  or (
    -- The existing trusted projection below validates the original sealed count evidence.
    not (
      v_trusted_v3 is true
      and public.atomic_import_reviewed_v3_container_unit(v_product_values->>'product_format') is not null
      and v_variant_values->'size_value' is not distinct from 'null'::jsonb
      and v_variant_values->'size_unit' is not distinct from 'null'::jsonb
    )
    and (
      not public.atomic_import_is_decimal_string(v_variant_values->>'size_value')
      or (v_variant_values->>'size_value')::numeric <= 0
      or nullif(btrim(v_variant_values->>'size_unit'), '') is null
    )
  )
$after5_0$)
      ) as patches(slot,old_text,new_text) where slot=v_function.slot
    loop
      if length(v_definition)-length(replace(v_definition,v_patch.old_text,''))<>length(v_patch.old_text) then
        raise exception 'reviewed V3 dimensions patch anchor differs for %',v_function.signature;
      end if;
      v_definition:=replace(v_definition,v_patch.old_text,v_patch.new_text);
    end loop;
    execute v_definition;
    if not exists (
      select 1 from pg_proc p where p.oid=to_regprocedure(v_function.signature)
        and p.proacl is not distinct from v_acl and p.proowner='postgres'::regrole
        and p.prosecdef and p.provolatile=v_function.volatility
        and p.proconfig=array['search_path=pg_catalog, public, pg_temp']::text[]
        and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=v_function.next_sha
    ) then
      raise exception 'reviewed V3 dimensions postflight differs for %',v_function.signature;
    end if;
  end loop;
  for v_approval in select id,plan_json,authorization_envelope
    from public.approved_import_plans
    where source like 'reviewed-catalogue-package-v3:%' and consumed_at is not null
    order by id
  loop
    begin
      v_projection:=jsonb_build_object('evidence',public.atomic_import_reviewed_v3_legacy_validation_projection(
        v_approval.plan_json,v_approval.authorization_envelope));
    exception when raise_exception or invalid_text_representation or numeric_value_out_of_range then
      v_projection:=jsonb_build_object('state',sqlstate,'reason',sqlerrm);
    end;
    if v_original->v_approval.id::text is distinct from v_projection then
      raise exception 'V3 dimension replay changed previously consumed approval %',v_approval.id;
    end if;
  end loop;
  raise notice 'V3 retained % previously consumed approval projections', (select count(*) from jsonb_object_keys(v_original));

end
$dimensions$;

commit;
