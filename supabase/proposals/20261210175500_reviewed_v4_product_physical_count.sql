-- Production lineage proposal. Hosted execution requires a separate exact owner approval.
begin;
set local lock_timeout='4s';
set local statement_timeout='20s';
do $guard$
declare
  installed record;
  revised text;
begin
  if public.retailer_catalogue_actual_database_target()->>'target_environment' is distinct from 'PRODUCTION'
     or public.retailer_catalogue_actual_database_target()->>'project_ref' is distinct from 'aftboxmrdgyhizicfsfu' then
    raise exception 'REVIEWED_V4_PRODUCT_COUNT_WRONG_LINEAGE';
  end if;

  select pg_get_functiondef(p.oid) as ddl, pg_get_userbyid(p.proowner) as owner, p.proacl::text as acl
    into strict installed from pg_proc p
    where p.oid='atomic_import_apply_standard_plan_core(jsonb)'::regprocedure;
  if installed.owner is distinct from 'postgres'
     or installed.acl is distinct from '{postgres=X/postgres}'
     or encode(extensions.digest(installed.ddl, 'sha256'), 'hex') is distinct from 'f919b9200d8fd29a3f9efda94b2e73d82e68bdffffb751862dea30953c1be15b' then
    raise exception 'REVIEWED_V4_PRODUCT_COUNT_DEFINITION_DRIFT: atomic_import_apply_standard_plan_core(jsonb)';
  end if;

  select pg_get_functiondef(p.oid) as ddl, pg_get_userbyid(p.proowner) as owner, p.proacl::text as acl
    into strict installed from pg_proc p
    where p.oid='atomic_import_private.assert_standard_plan(jsonb)'::regprocedure;
  if installed.owner is distinct from 'postgres'
     or installed.acl is distinct from '{postgres=X/postgres}'
     or encode(extensions.digest(installed.ddl, 'sha256'), 'hex') is distinct from '2b49a5a836d1737f63dcc2b088390e60819f007d1a977eb72b1fb6d6ae1e916d' then
    raise exception 'REVIEWED_V4_PRODUCT_COUNT_DEFINITION_DRIFT: atomic_import_private.assert_standard_plan(jsonb)';
  end if;
  revised:=replace(installed.ddl,
$old$atomic_import_private.physical_count_matches(v_variant.variant_key,v_evidence->>'unit_count',v_evidence->>'unit_type')$old$,
$new$atomic_import_private.physical_count_matches(v_variant.variant_key,v_evidence->>'unit_count',v_evidence->>'unit_type') or (
          -- July product-level evidence applies to a selected, independently verified single pack.
          v_product.unit_pricing_verified is true
          and (v_evidence->'external_options') is not distinct from
            coalesce(p_plan#>'{retailer_product,values,external_options}',p_plan#>'{expected_state,retailer_product,external_options}')
          and v_product.unit_type in ('capsule','tablet','softgel')
          and v_product.unit_count::text=v_evidence->>'unit_count'
          and (v_product.unit_type||'s')=v_evidence->>'unit_type'
          and v_product.serving_count_verified > 0
          and v_variant.is_active and not v_variant.is_default
          and v_variant.size_unit='servings' and v_variant.pack_count=1 and v_variant.size_value=v_product.serving_count_verified
          and not exists (
            select 1 from (values (v_variant.display_name), (v_variant.variant_key)) selected(label)
            where selected.label ~* '[0-9]+[ -]*(tablets?|tabs?|capsules?|caps?|softgels?|sachets?|shots?|pieces?|gummy|gummies)\M'
              and atomic_import_private.physical_count_matches(selected.label,v_evidence->>'unit_count',v_evidence->>'unit_type') is distinct from true
          )
          and not exists (
            select 1 from public.product_variants peer
            where peer.product_id=v_product.id and peer.id<>v_variant.id
              and (
                (peer.is_default and exists (
                  select 1 from public.retailer_products binding where binding.product_variant_id=peer.id
                )) or (peer.is_active and not peer.is_default and (
                  (peer.size_unit='servings' and peer.pack_count=1 and peer.size_value=v_product.serving_count_verified and
                    (atomic_import_private.physical_count_matches(peer.display_name,v_evidence->>'unit_count',v_evidence->>'unit_type') or atomic_import_private.physical_count_matches(peer.variant_key,v_evidence->>'unit_count',v_evidence->>'unit_type'))) is distinct from true
                  or exists (
                    select 1 from (values (peer.display_name), (peer.variant_key)) sibling(label)
                    where sibling.label ~* '[0-9]+[ -]*(tablets?|tabs?|capsules?|caps?|softgels?|sachets?|shots?|pieces?|gummy|gummies)\M'
                      and atomic_import_private.physical_count_matches(sibling.label,v_evidence->>'unit_count',v_evidence->>'unit_type') is distinct from true
                  )
                ))
              )
          )
          and not exists (
            select 1 from public.product_variants member
            join public.retailer_products binding on binding.product_variant_id=member.id
            cross join lateral (
              select binding.external_name as label, false as explicit_count
              union all
              select case
                when lower(btrim(source_option.key)) in ('unit_count','physical_unit_count')
                     and btrim(source_option.value) ~ '^[0-9]+$' then
                  btrim(source_option.value)||' '||coalesce(binding.external_options->>'physical_unit_type',
                    binding.external_options->>'unit_type',binding.external_options->>'physical_format',v_product.unit_type)
                else source_option.value
              end, lower(btrim(source_option.key)) in ('unit_count','physical_unit_count')
              from jsonb_each_text(case
                when jsonb_typeof(binding.external_options)='object' then binding.external_options else '{}'::jsonb
              end) source_option
            ) merchant
            where member.product_id=v_product.id and (merchant.explicit_count or merchant.label ~* '[0-9]+[ -]*(tablets?|tabs?|capsules?|caps?|softgels?|sachets?|shots?|pieces?|gummy|gummies)\M')
              and atomic_import_private.physical_count_matches(merchant.label,v_evidence->>'unit_count',v_evidence->>'unit_type') is distinct from true
          )
        )$new$);
  if encode(extensions.digest(revised, 'sha256'), 'hex') is distinct from 'f2583ddf5c57c2faea298d437181522dea9dcf676eada7f722de8c24e7ec2074' then
    raise exception 'REVIEWED_V4_PRODUCT_COUNT_PROJECTION_DRIFT: atomic_import_private.assert_standard_plan(jsonb)';
  end if;
  execute revised;

  select pg_get_functiondef(p.oid) as ddl, pg_get_userbyid(p.proowner) as owner, p.proacl::text as acl
    into strict installed from pg_proc p
    where p.oid='atomic_import_validate_standard_plan_core(jsonb)'::regprocedure;
  if installed.owner is distinct from 'postgres'
     or installed.acl is distinct from '{postgres=X/postgres}'
     or encode(extensions.digest(installed.ddl, 'sha256'), 'hex') is distinct from '82c52ed1b1ea61c209fc58f30ece725bf42c3909ffd8f95eae619843ac5ea097' then
    raise exception 'REVIEWED_V4_PRODUCT_COUNT_DEFINITION_DRIFT: atomic_import_validate_standard_plan_core(jsonb)';
  end if;
  revised:=replace(installed.ddl,
$old$  if v_option_size is not null
     and not public.atomic_import_is_simply_identity_only_upgrade(p_plan) then$old$,
$new$  if p_plan#>>'{meta,version}'='4' and p_plan#>>'{product_variant,evidence,unit_count}' is not null and v_option_size is not null then
    if atomic_import_private.physical_count_matches(v_option_size,p_plan#>>'{product_variant,evidence,unit_count}',p_plan#>>'{product_variant,evidence,unit_type}') is distinct from true then
      raise exception 'IMPORT_V4_SOURCE_COUNT_MISMATCH';
    end if;
    v_option_size:=null; -- comparison view only; the sealed source options stay literal.
  end if;
  if v_option_size is not null
     and not public.atomic_import_is_simply_identity_only_upgrade(p_plan) then$new$);
  if encode(extensions.digest(revised, 'sha256'), 'hex') is distinct from '86b29b09fd5289914ff2a3bd931f13b583305b5fe4093e60128618f778a5ba2b' then
    raise exception 'REVIEWED_V4_PRODUCT_COUNT_PROJECTION_DRIFT: atomic_import_validate_standard_plan_core(jsonb)';
  end if;
  execute revised;
end
$guard$;
commit;
