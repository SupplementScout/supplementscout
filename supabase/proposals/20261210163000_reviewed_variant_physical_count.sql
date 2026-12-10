begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- Preserve structural variant dimensions. Count facts live in the existing
-- owner-reviewed override and are compared separately from size/serving evidence.
create function atomic_import_private.physical_label_has_count(p_label text)
returns boolean language sql immutable set search_path=pg_catalog
as $has$
  select coalesce(p_label,'') ~* '\m[0-9]+[[:space:]-]*(caps?|capsules?|softgels?|tabs?|tablets?)\M'
$has$;

create function atomic_import_private.assert_reviewed_physical_count_change(p_change jsonb)
returns void language plpgsql immutable set search_path=pg_catalog
as $facts$
declare
  v_before jsonb:=p_change->'before_nutrition_override';
  v_after jsonb:=p_change->'after_nutrition_override';
  v_review jsonb:=v_after->'reviewed_physical_count';
  v_core jsonb;
  v_binding jsonb;
  v_previous bigint:=0;
begin
  if public.atomic_import_has_exact_keys(v_review,array['source_url','evidence','evidence_sha256','retailer_bindings']) is distinct from true
     or v_review->>'source_url' is distinct from p_change->>'source_url'
     or v_review->>'evidence' is distinct from p_change->>'evidence'
     or jsonb_typeof(v_review->'evidence_sha256') is distinct from 'string'
     or coalesce(v_review->>'evidence_sha256','') !~ '^[a-f0-9]{64}$'
     or jsonb_typeof(v_review->'retailer_bindings') is distinct from 'array' then
    raise exception 'PVN_PHYSICAL_COUNT_EVIDENCE_INVALID';
  end if;
  if jsonb_typeof(v_after->'unit_count') is distinct from 'number'
     or coalesce(v_after->>'unit_count','') !~ '^[1-9][0-9]{0,9}$'
     or coalesce(v_after->>'unit_type','') not in ('capsule','softgel','tablet')
     or (v_after->>'unit_count')::numeric > 2147483647
     or (v_after ? 'serving_count_verified' and
       (jsonb_typeof(v_after->'serving_count_verified') is distinct from 'number'
        or coalesce(v_after->>'serving_count_verified','') !~ '^[1-9][0-9]{0,9}$'
        or (v_after->>'serving_count_verified')::numeric > 2147483647))
     or (v_after ? 'units_per_serving' and
       (jsonb_typeof(v_after->'units_per_serving') is distinct from 'number'
        or coalesce(v_after->>'units_per_serving','') !~ '^[1-9][0-9]{0,9}$'
        or (v_after->>'units_per_serving')::numeric > (v_after->>'unit_count')::numeric
        or (v_after ? 'serving_count_verified' and
          (v_after->>'units_per_serving')::numeric * (v_after->>'serving_count_verified')::numeric
          <> (v_after->>'unit_count')::numeric))) then
    raise exception 'PVN_PHYSICAL_COUNT_INVALID';
  end if;
  v_core:=v_after-array['reviewed_physical_count','unit_count','unit_type','units_per_serving'];
  if not (v_before ? 'serving_count_verified') then v_core:=v_core-'serving_count_verified'; end if;
  if v_core is distinct from v_before or jsonb_array_length(v_review->'retailer_bindings')>100 then
    raise exception 'PVN_PHYSICAL_COUNT_OVERRIDE_CONFLICT';
  end if;
  for v_binding in select value from jsonb_array_elements(v_review->'retailer_bindings') loop
    if public.atomic_import_has_exact_keys(v_binding,array['mapping_id','identity_sha256','evidence_sha256']) is distinct from true
       or jsonb_typeof(v_binding->'mapping_id') is distinct from 'string'
       or coalesce(v_binding->>'mapping_id','') !~ '^[1-9][0-9]{0,18}$'
       or coalesce(v_binding->>'identity_sha256','') !~ '^[a-f0-9]{64}$'
       or coalesce(v_binding->>'evidence_sha256','') !~ '^[a-f0-9]{64}$'
       or (v_binding->>'mapping_id')::numeric<=v_previous then
      raise exception 'PVN_PHYSICAL_COUNT_PEER_BINDING_INVALID';
    end if;
    v_previous:=(v_binding->>'mapping_id')::bigint;
  end loop;
end
$facts$;

create function atomic_import_private.assert_reviewed_physical_count_peers(
  p_variant public.product_variants, p_after jsonb, p_dry_run boolean
) returns void language plpgsql set search_path=pg_catalog
as $peers$
declare
  v_claims jsonb:=p_after#>'{reviewed_physical_count,retailer_bindings}';
  v_count text:=p_after->>'unit_count';
  v_unit text:=(p_after->>'unit_type')||'s';
  v_mapping public.retailer_products%rowtype;
  v_binding jsonb;
  v_label text;
  v_identity jsonb;
  v_seen integer:=0;
begin
  if p_variant.is_default or p_variant.pack_count is distinct from 1
     or (p_variant.size_unit in ('serving','servings','serve','serves')
       and p_after ? 'serving_count_verified'
       and p_variant.size_value is distinct from (p_after->>'serving_count_verified')::numeric)
     or (p_variant.size_unit in ('g','kg','mg','mcg','iu','l','ml'))
     or (atomic_import_private.physical_label_has_count(public.atomic_import_decimal_string(p_variant.size_value)||' '||p_variant.size_unit)
       and not atomic_import_private.physical_count_matches(public.atomic_import_decimal_string(p_variant.size_value)||' '||p_variant.size_unit,v_count,v_unit)) then
    raise exception 'PVN_PHYSICAL_COUNT_STRUCTURAL_CONFLICT';
  end if;
  foreach v_label in array array[p_variant.display_name,p_variant.variant_key] loop
    if atomic_import_private.physical_label_has_count(v_label)
       and not atomic_import_private.physical_count_matches(v_label,v_count,v_unit) then
      raise exception 'PVN_PHYSICAL_COUNT_STRUCTURAL_CONFLICT';
    end if;
  end loop;
  if not p_dry_run then
    -- The caller already locks the canonical variant. Lock its attached rows in
    -- ID order while comparing stable source identities against the owner contract.
    perform id from public.retailer_products where product_variant_id=p_variant.id order by id for share;
  end if;
  for v_mapping in select * from public.retailer_products where product_variant_id=p_variant.id order by id loop
    v_identity:=jsonb_build_object(
      'id',v_mapping.id::text,'retailer_id',v_mapping.retailer_id::text,
      'external_product_id',v_mapping.external_product_id,'external_variant_id',v_mapping.external_variant_id,
      'external_sku',v_mapping.external_sku,'external_name',v_mapping.external_name,
      'external_gtin',v_mapping.external_gtin,'external_options',v_mapping.external_options
    );
    v_binding:=v_claims->v_seen;
    if (v_binding->>'mapping_id') is distinct from v_mapping.id::text
       or (v_binding->>'identity_sha256') is distinct from public.retailer_catalogue_sha256_json(v_identity) then
      raise exception 'PVN_PHYSICAL_COUNT_PEER_STATE_CHANGED';
    end if;
    for v_label in
      select v_mapping.external_name union all
      select value from jsonb_each_text(coalesce(nullif(v_mapping.external_options,'null'::jsonb),'{}'::jsonb))
        where lower(key) in ('size','count','unit_count','option1','option2','option3')
    loop
      if atomic_import_private.physical_label_has_count(v_label)
         and not atomic_import_private.physical_count_matches(v_label,v_count,v_unit) then
        raise exception 'PVN_PHYSICAL_COUNT_CONFLICTING_RETAILER';
      end if;
    end loop;
    v_seen:=v_seen+1;
  end loop;
  if v_seen<>jsonb_array_length(v_claims) then
    raise exception 'PVN_PHYSICAL_COUNT_PEER_STATE_CHANGED';
  end if;
end
$peers$;

create function atomic_import_private.reviewed_source_physical_count(p_plan jsonb)
returns boolean language plpgsql immutable set search_path=pg_catalog
as $source$
declare
  v_count text:=p_plan#>>'{product_variant,evidence,unit_count}';
  v_unit text:=p_plan#>>'{product_variant,evidence,unit_type}';
  v_label text;
  v_seen boolean:=false;
begin
  if coalesce(v_count,'') !~ '^[1-9][0-9]{0,9}$' or coalesce(v_unit,'') not in ('capsules','softgels','tablets') then
    return false;
  end if;
  for v_label in
    select p_plan#>>'{retailer_product,values,external_name}' union all
    select value from jsonb_each_text(coalesce(nullif(p_plan#>'{retailer_product,values,external_options}','null'::jsonb),'{}'))
      where lower(key) in ('size','count','unit_count','option1','option2','option3')
  loop
    if atomic_import_private.physical_label_has_count(v_label) then
      if not atomic_import_private.physical_count_matches(v_label,v_count,v_unit) then return false; end if;
      v_seen:=true;
    end if;
  end loop;
  return v_seen;
end
$source$;

create function atomic_import_private.assert_reviewed_standard_physical_count(
  p_plan jsonb, p_variant public.product_variants
) returns void language plpgsql immutable set search_path=pg_catalog
as $variant$
declare
  v_override jsonb:=p_variant.nutrition_override;
  v_count text:=p_plan#>>'{product_variant,evidence,unit_count}';
  v_unit text:=p_plan#>>'{product_variant,evidence,unit_type}';
begin
  -- An existing binding continues to refresh through the original exact
  -- before-state guards. A new binding must prove its physical count.
  if p_plan#>>'{retailer_product,action}' <> 'create' and v_count is null then return; end if;
  if v_override ? 'reviewed_physical_count' then
    if v_count is distinct from v_override->>'unit_count'
       or v_unit is distinct from (v_override->>'unit_type')||'s'
       or atomic_import_private.reviewed_source_physical_count(p_plan) is distinct from true then
      raise exception 'IMPORT_REVIEWED_PHYSICAL_COUNT_MISMATCH';
    end if;
  elsif p_plan#>>'{meta,version}'='2' and exists (
    select 1 from jsonb_each_text(coalesce(nullif(p_plan#>'{retailer_product,values,external_options}','null'::jsonb),'{}'))
    where lower(key)='size' and atomic_import_private.physical_label_has_count(value)
  ) then
    raise exception 'IMPORT_REVIEWED_PHYSICAL_COUNT_REQUIRED';
  end if;
end
$variant$;

revoke all on function atomic_import_private.physical_label_has_count(text),
  atomic_import_private.assert_reviewed_physical_count_change(jsonb),
  atomic_import_private.assert_reviewed_physical_count_peers(public.product_variants,jsonb,boolean),
  atomic_import_private.reviewed_source_physical_count(jsonb),
  atomic_import_private.assert_reviewed_standard_physical_count(jsonb,public.product_variants)
from public,anon,authenticated,service_role;

-- Replace exactly the verified installed definitions and preserve owners and grants.

do $upgrade$
declare v_definition text; v_owner text; v_before text; v_after text;
begin
  select pg_get_functiondef(p.oid),pg_get_userbyid(p.proowner) into strict v_definition,v_owner
  from pg_proc p where p.oid='apply_reviewed_product_variant_nutrition(jsonb,boolean)'::regprocedure;
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'6394a7518bb7a854f646481de836d52b2f021fc9ca133e26ae552f3f709488cb' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: apply_reviewed_product_variant_nutrition';
  end if;
  v_before:=$before$       or not public.atomic_import_has_exact_keys(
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
       or (v_change#>>'{after_nutrition_override,nutrition_verified}')::boolean is not true$before$;
  v_after:=$after$       or (not (v_change->'after_nutrition_override' ? 'reviewed_physical_count') and (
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
       ))$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: apply_reviewed_product_variant_nutrition';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$    if v_previous_change is not null$before$;
  v_after:=$after$    if v_change->'after_nutrition_override' ? 'reviewed_physical_count' then
      perform atomic_import_private.assert_reviewed_physical_count_change(v_change);
    end if;

    if v_previous_change is not null$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: apply_reviewed_product_variant_nutrition';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$    if v_variant.nutrition_override = v_change->'before_nutrition_override' then$before$;
  v_after:=$after$    if v_change->'after_nutrition_override' ? 'reviewed_physical_count' then
      perform atomic_import_private.assert_reviewed_physical_count_peers(v_variant,v_change->'after_nutrition_override',p_dry_run);
    end if;

    if v_variant.nutrition_override = v_change->'before_nutrition_override' then$after$;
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
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'82c52ed1b1ea61c209fc58f30ece725bf42c3909ffd8f95eae619843ac5ea097' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: atomic_import_validate_standard_plan_core';
  end if;
  v_before:=$before$  if v_option_size is not null
$before$;
  v_after:=$after$  if p_plan#>>'{meta,version}' in ('2','4') and atomic_import_private.physical_label_has_count(v_option_size)
     and atomic_import_private.reviewed_source_physical_count(p_plan) then
    v_option_size:=null;
  end if;
  if v_option_size is not null
$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_validate_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$    if not found then raise exception 'stale product import plan: product variant'; end if;$before$;
  v_after:=$after$    if not found then raise exception 'stale product import plan: product variant'; end if;
    perform atomic_import_private.assert_reviewed_standard_physical_count(p_plan,v_variant);$after$;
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
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'f919b9200d8fd29a3f9efda94b2e73d82e68bdffffb751862dea30953c1be15b' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: atomic_import_apply_standard_plan_core';
  end if;
  v_before:=$before$    v_reviewed_v3_legacy_evidence := p_plan#>'{product_variant,evidence}';$before$;
  v_after:=$after$    v_reviewed_v3_legacy_evidence := p_plan#>'{product_variant,evidence}';
    if p_plan#>>'{meta,version}'='2' then
      v_reviewed_v3_legacy_evidence:=v_reviewed_v3_legacy_evidence-array['unit_count','unit_type'];
    end if;$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_apply_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$  if p_plan#>>'{meta,version}'='4' and p_plan#>>'{product_variant,evidence,unit_count}' is not null and v_option_size is not null then$before$;
  v_after:=$after$  if p_plan#>>'{meta,version}'='4' and p_plan#>>'{product_variant,evidence,unit_count}' is not null and v_option_size is not null
     and (not coalesce(v_variant.nutrition_override ? 'reviewed_physical_count',false)
          or atomic_import_private.physical_label_has_count(v_option_size)) then$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_apply_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$  if v_option_size is not null
$before$;
  v_after:=$after$  if p_plan#>>'{meta,version}' = '2' and atomic_import_private.physical_label_has_count(v_option_size)
     and atomic_import_private.reviewed_source_physical_count(p_plan) then
    v_option_size:=null;
  end if;
  if v_option_size is not null
$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: atomic_import_apply_standard_plan_core';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  v_before:=$before$  -- Recheck while the table predicate guards and original row locks are held.$before$;
  v_after:=$after$  if p_plan#>>'{meta,version}'='2' and v_variant_action='existing' then
    perform atomic_import_private.assert_reviewed_standard_physical_count(p_plan,v_variant);
  end if;

  -- Recheck while the table predicate guards and original row locks are held.$after$;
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
  if v_owner<>'postgres' or encode(sha256(convert_to(v_definition,'UTF8')),'hex')<>'2b49a5a836d1737f63dcc2b088390e60819f007d1a977eb72b1fb6d6ae1e916d' then
    raise exception 'PVN_PHYSICAL_COUNT_LINEAGE_MISMATCH: assert_standard_plan';
  end if;
  v_before:=$before$  if v_evidence ? 'unit_count' or (coalesce(v_variant.display_name,$before$;
  v_after:=$after$  if v_variant.nutrition_override ? 'reviewed_physical_count' then
    perform atomic_import_private.assert_reviewed_standard_physical_count(p_plan,v_variant);
  elsif v_evidence ? 'unit_count' or (coalesce(v_variant.display_name,$after$;
  if (length(v_definition)-length(replace(v_definition,v_before,'')))/length(v_before)<>1 then
    raise exception 'PVN_PHYSICAL_COUNT_PATCH_SHAPE: assert_standard_plan';
  end if;
  v_definition:=replace(v_definition,v_before,v_after);
  execute v_definition;
end
$upgrade$;

commit;
