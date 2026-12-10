begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- Keep reviewed facts and audit rows intact. An application requires an exact
-- owner-reviewed data recovery before reverting this application contract.
do $guard$
begin
  if exists (select 1 from public.product_variant_nutrition_reviewed_applications a
     cross join lateral jsonb_array_elements(a.contract->'changes') c
     where c#>'{after_nutrition_override,reviewed_physical_count}' is not null) then
    raise exception 'PVN_PHYSICAL_COUNT_ROLLBACK_REQUIRES_REVIEWED_RECOVERY';
  end if;
end
$guard$;

do $upgrade$
declare v_definition text; v_owner text; v_before text; v_after text;
begin
  select pg_get_functiondef(p.oid),pg_get_userbyid(p.proowner) into strict v_definition,v_owner
  from pg_proc p where p.oid='apply_reviewed_product_variant_nutrition(jsonb,boolean)'::regprocedure;
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'f9cf50fd7b87349e503954e26e35282a0f6886a99d2213ed49a9369adbca9c41' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: apply_reviewed_product_variant_nutrition';
  end if;
  v_before:=$before$    if v_change->'after_nutrition_override' ? 'reviewed_physical_count' then
      perform atomic_import_private.assert_reviewed_physical_count_peers(v_variant,v_change->'after_nutrition_override',p_dry_run);
    end if;

    if v_variant.nutrition_override = v_change->'before_nutrition_override' then$before$;
  v_after:=$after$    if v_variant.nutrition_override = v_change->'before_nutrition_override' then$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: apply_reviewed_product_variant_nutrition';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$    if v_change->'after_nutrition_override' ? 'reviewed_physical_count' then
      perform atomic_import_private.assert_reviewed_physical_count_change(v_change);
    end if;

    if v_previous_change is not null$before$;
  v_after:=$after$    if v_previous_change is not null$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: apply_reviewed_product_variant_nutrition';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$       or (not (v_change->'after_nutrition_override' ? 'reviewed_physical_count') and (
         not public.atomic_import_has_exact_keys(
         v_change->'after_nutrition_override',
         array[
           'net_weight_g','serving_count_verified','serving_size_g',
           'protein_per_serving_g','creatine_per_serving_g','product_format',
           'unit_pricing_verified','nutrition_verified','source_url',
           'source_type','evidence'
         ])
       or jsonb_typeof(v_change#>'{after_nutrition_override,net_weight_g}')
            is distinct from 'number'
       or jsonb_typeof(v_change#>'{after_nutrition_override,serving_count_verified}')
            is distinct from 'number'
       or jsonb_typeof(v_change#>'{after_nutrition_override,serving_size_g}')
            is distinct from 'number'
       or jsonb_typeof(v_change#>'{after_nutrition_override,protein_per_serving_g}')
            not in ('number','null')
       or jsonb_typeof(v_change#>'{after_nutrition_override,creatine_per_serving_g}')
            not in ('number','null')
       or jsonb_typeof(v_change#>'{after_nutrition_override,unit_pricing_verified}')
            is distinct from 'boolean'
       or jsonb_typeof(v_change#>'{after_nutrition_override,nutrition_verified}')
            is distinct from 'boolean'
       or v_change#>>'{after_nutrition_override,source_url}' is distinct from v_change->>'source_url'
       or v_change#>>'{after_nutrition_override,evidence}' is distinct from v_change->>'evidence'
       or v_change#>>'{after_nutrition_override,source_type}' <> 'manufacturer_product_page'
       or (v_change#>>'{after_nutrition_override,net_weight_g}')::numeric <= 0
       or (v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric <= 0
       or (v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric
            <> trunc((v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric)
       or (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric <= 0
       or abs(
            (v_change#>>'{after_nutrition_override,net_weight_g}')::numeric
            - (
              (v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric
              * (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric
            )
          ) > (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric
       or coalesce((v_change#>>'{after_nutrition_override,protein_per_serving_g}')::numeric,0) < 0
       or coalesce((v_change#>>'{after_nutrition_override,creatine_per_serving_g}')::numeric,0) < 0
       or greatest(
            coalesce((v_change#>>'{after_nutrition_override,protein_per_serving_g}')::numeric,0),
            coalesce((v_change#>>'{after_nutrition_override,creatine_per_serving_g}')::numeric,0)
          ) > (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric
       or (
         coalesce((v_change#>>'{after_nutrition_override,protein_per_serving_g}')::numeric,0) = 0
         and coalesce((v_change#>>'{after_nutrition_override,creatine_per_serving_g}')::numeric,0) = 0
       )
       or v_change#>>'{after_nutrition_override,product_format}' <> 'powder'
       or (v_change#>>'{after_nutrition_override,unit_pricing_verified}')::boolean is not true
       or (v_change#>>'{after_nutrition_override,nutrition_verified}')::boolean is not true
       ))$before$;
  v_after:=$after$       or not public.atomic_import_has_exact_keys(
         v_change->'after_nutrition_override',
         array[
           'net_weight_g','serving_count_verified','serving_size_g',
           'protein_per_serving_g','creatine_per_serving_g','product_format',
           'unit_pricing_verified','nutrition_verified','source_url',
           'source_type','evidence'
         ])
       or jsonb_typeof(v_change#>'{after_nutrition_override,net_weight_g}')
            is distinct from 'number'
       or jsonb_typeof(v_change#>'{after_nutrition_override,serving_count_verified}')
            is distinct from 'number'
       or jsonb_typeof(v_change#>'{after_nutrition_override,serving_size_g}')
            is distinct from 'number'
       or jsonb_typeof(v_change#>'{after_nutrition_override,protein_per_serving_g}')
            not in ('number','null')
       or jsonb_typeof(v_change#>'{after_nutrition_override,creatine_per_serving_g}')
            not in ('number','null')
       or jsonb_typeof(v_change#>'{after_nutrition_override,unit_pricing_verified}')
            is distinct from 'boolean'
       or jsonb_typeof(v_change#>'{after_nutrition_override,nutrition_verified}')
            is distinct from 'boolean'
       or v_change#>>'{after_nutrition_override,source_url}' is distinct from v_change->>'source_url'
       or v_change#>>'{after_nutrition_override,evidence}' is distinct from v_change->>'evidence'
       or v_change#>>'{after_nutrition_override,source_type}' <> 'manufacturer_product_page'
       or (v_change#>>'{after_nutrition_override,net_weight_g}')::numeric <= 0
       or (v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric <= 0
       or (v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric
            <> trunc((v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric)
       or (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric <= 0
       or abs(
            (v_change#>>'{after_nutrition_override,net_weight_g}')::numeric
            - (
              (v_change#>>'{after_nutrition_override,serving_count_verified}')::numeric
              * (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric
            )
          ) > (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric
       or coalesce((v_change#>>'{after_nutrition_override,protein_per_serving_g}')::numeric,0) < 0
       or coalesce((v_change#>>'{after_nutrition_override,creatine_per_serving_g}')::numeric,0) < 0
       or greatest(
            coalesce((v_change#>>'{after_nutrition_override,protein_per_serving_g}')::numeric,0),
            coalesce((v_change#>>'{after_nutrition_override,creatine_per_serving_g}')::numeric,0)
          ) > (v_change#>>'{after_nutrition_override,serving_size_g}')::numeric
       or (
         coalesce((v_change#>>'{after_nutrition_override,protein_per_serving_g}')::numeric,0) = 0
         and coalesce((v_change#>>'{after_nutrition_override,creatine_per_serving_g}')::numeric,0) = 0
       )
       or v_change#>>'{after_nutrition_override,product_format}' <> 'powder'
       or (v_change#>>'{after_nutrition_override,unit_pricing_verified}')::boolean is not true
       or (v_change#>>'{after_nutrition_override,nutrition_verified}')::boolean is not true$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: apply_reviewed_product_variant_nutrition';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  execute v_definition;
end
$upgrade$;

do $upgrade$
declare v_definition text; v_owner text; v_before text; v_after text;
begin
  select pg_get_functiondef(p.oid),pg_get_userbyid(p.proowner) into strict v_definition,v_owner
  from pg_proc p where p.oid='atomic_import_validate_standard_plan_core(jsonb)'::regprocedure;
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'16391029f2c16e23037418fbabc6637a9f07b76a203c6aea8d9b98e5154112d3' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: atomic_import_validate_standard_plan_core';
  end if;
  v_before:=$before$    if not found then raise exception 'stale product import plan: product variant'; end if;
    perform atomic_import_private.assert_reviewed_standard_physical_count(p_plan,v_variant);$before$;
  v_after:=$after$    if not found then raise exception 'stale product import plan: product variant'; end if;$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_validate_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$  if p_plan#>>'{meta,version}' in ('2','4') and atomic_import_private.physical_label_has_count(v_option_size)
     and atomic_import_private.reviewed_source_physical_count(p_plan) then
    v_option_size:=null;
  end if;
  if v_option_size is not null
$before$;
  v_after:=$after$  if v_option_size is not null
$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_validate_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  execute v_definition;
end
$upgrade$;

do $upgrade$
declare v_definition text; v_owner text; v_before text; v_after text;
begin
  select pg_get_functiondef(p.oid),pg_get_userbyid(p.proowner) into strict v_definition,v_owner
  from pg_proc p where p.oid='atomic_import_apply_standard_plan_core(jsonb)'::regprocedure;
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'5c0c955b32da1ae594bef057941e083cc9eb0a7e49f617276c4bfc9dfbfb3e5d' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: atomic_import_apply_standard_plan_core';
  end if;
  v_before:=$before$  if p_plan#>>'{meta,version}'='2' and v_variant_action='existing' then
    perform atomic_import_private.assert_reviewed_standard_physical_count(p_plan,v_variant);
  end if;

  -- Recheck while the table predicate guards and original row locks are held.$before$;
  v_after:=$after$  -- Recheck while the table predicate guards and original row locks are held.$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_apply_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$  if p_plan#>>'{meta,version}' = '2' and atomic_import_private.physical_label_has_count(v_option_size)
     and atomic_import_private.reviewed_source_physical_count(p_plan) then
    v_option_size:=null;
  end if;
  if v_option_size is not null
$before$;
  v_after:=$after$  if v_option_size is not null
$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_apply_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$  if p_plan#>>'{meta,version}'='4' and p_plan#>>'{product_variant,evidence,unit_count}' is not null and v_option_size is not null
     and (not coalesce(v_variant.nutrition_override ? 'reviewed_physical_count',false)
          or atomic_import_private.physical_label_has_count(v_option_size)) then$before$;
  v_after:=$after$  if p_plan#>>'{meta,version}'='4' and p_plan#>>'{product_variant,evidence,unit_count}' is not null and v_option_size is not null then$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_apply_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$    v_reviewed_v3_legacy_evidence := p_plan#>'{product_variant,evidence}';
    if p_plan#>>'{meta,version}'='2' then
      v_reviewed_v3_legacy_evidence:=v_reviewed_v3_legacy_evidence-array['unit_count','unit_type'];
    end if;$before$;
  v_after:=$after$    v_reviewed_v3_legacy_evidence := p_plan#>'{product_variant,evidence}';$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_apply_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  execute v_definition;
end
$upgrade$;

do $upgrade$
declare v_definition text; v_owner text; v_before text; v_after text;
begin
  select pg_get_functiondef(p.oid),pg_get_userbyid(p.proowner) into strict v_definition,v_owner
  from pg_proc p where p.oid='atomic_import_private.assert_standard_plan(jsonb)'::regprocedure;
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'5d3808769266b0061188b4c2a88e1ba5a6d6e43efdd64bbfb2eab1f83f913d0b' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: assert_standard_plan';
  end if;
  v_before:=$before$  if v_variant.nutrition_override ? 'reviewed_physical_count' then
    perform atomic_import_private.assert_reviewed_standard_physical_count(p_plan,v_variant);
  elsif v_evidence ? 'unit_count' or (coalesce(v_variant.display_name,$before$;
  v_after:=$after$  if v_evidence ? 'unit_count' or (coalesce(v_variant.display_name,$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: assert_standard_plan';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  execute v_definition;
end
$upgrade$;

drop function atomic_import_private.assert_reviewed_standard_physical_count(jsonb,public.product_variants);
drop function atomic_import_private.reviewed_source_physical_count(jsonb);
drop function atomic_import_private.assert_reviewed_physical_count_peers(public.product_variants,jsonb,boolean);
drop function atomic_import_private.assert_reviewed_physical_count_change(jsonb);
drop function atomic_import_private.physical_label_has_count(text);
commit;
