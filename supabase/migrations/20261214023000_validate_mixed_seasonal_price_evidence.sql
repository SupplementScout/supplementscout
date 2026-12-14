BEGIN;

-- Validate seasonal witnesses through the installed shared price-only proof contract.

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));
LOCK TABLE public.retailer_catalogue_parent_plans IN SHARE MODE;
LOCK TABLE public.automation_review_execution_requests IN SHARE MODE;

DO $activity$
DECLARE
  v_selected_preflight_blockers jsonb;
BEGIN
  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  WITH active_control AS (
    SELECT 'CATALOGUE_PARENT'::text kind, id::text id, status::text status
      FROM public.retailer_catalogue_parent_plans
      WHERE status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    UNION ALL
    SELECT 'REVIEW_EXECUTION', id::text, status::text
      FROM public.automation_review_execution_requests
      WHERE status IN ('QUEUED','DISPATCHED','EXECUTING')
  )
  SELECT coalesce(jsonb_agg(to_jsonb(active_control) ORDER BY kind,id),'[]'::jsonb)
    INTO v_selected_preflight_blockers FROM active_control;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  IF jsonb_array_length(v_selected_preflight_blockers) > 0 THEN
    RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_ACTIVE_CONTROL';
  END IF;
END
$activity$;

DO $seasonal$
DECLARE
  v_target jsonb:=public.retailer_catalogue_actual_database_target();
  v_oid regprocedure:='public.require_retailer_price_confirmation(jsonb,text,text)'::regprocedure;
  v_function pg_proc%rowtype;
  v_def text;
  v_before text;
  v_after text;
  v_edit text[];
  edits text[][]:=ARRAY[
    ARRAY[$before$  v_after jsonb;$before$, $after$  v_after jsonb;
  v_seasonal jsonb:=v_proof->'seasonal_price_evidence';
  v_witness jsonb;
  v_seasonal_ids jsonb:='[]'::jsonb;
  v_regular numeric;
  v_discount numeric;$after$],
    ARRAY[$before$    for v_row in select value from jsonb_array_elements(p_request#>'{artifact,rows}') loop$before$, $after$    if v_seasonal is not null and (
       jsonb_typeof(v_seasonal) is distinct from 'array'
       or jsonb_array_length(v_seasonal)<1
       or not exists(select 1 from public.price_observation_producers producer
         where producer.retailer_id=p_retailer_id::bigint and producer.retailer_slug=p_retailer_slug
           and producer.source_importer='retailer_offer_mixed_batch'
           and producer.enabled and producer.technically_capable)
    ) then
      perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Seasonal evidence requires an enabled exact observation producer');
    end if;
    for v_row in select value from jsonb_array_elements(p_request#>'{artifact,rows}') loop$after$],
    ARRAY[$before$         or abs((v_after->>'price')::numeric-(v_before->>'price')::numeric)*100>=2000
         or abs((v_after->>'price')::numeric-(v_before->>'price')::numeric)*10000>=(v_before->>'price')::numeric*5000 then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price change reaches the approved individual limit');
      end if;$before$, $after$         or abs((v_after->>'price')::numeric-(v_before->>'price')::numeric)*100>=2000 then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Ordinary price change reaches the approved individual limit');
      end if;
      if abs((v_after->>'price')::numeric-(v_before->>'price')::numeric)*10000 >= (v_before->>'price')::numeric*5000 then
        select value into v_witness from jsonb_array_elements(v_seasonal) evidence(value)
          where value->>'offer_id'=v_row->>'offer_id';
        if not coalesce(public.atomic_import_has_exact_keys(v_witness,array[
          'offer_id','kind','regular_pence','discount_pence','quote_sha256','retailer_product_id',
          'external_product_id','external_variant_id','last_checked_at','shipping_cost','retailer_id',
          'identity_series_id','current_history_id','current_history_status','regular_history_id',
          'regular_checked_at','captures','expires_at','evidence_sha256'
        ]),false)
          or v_witness->>'retailer_id' is distinct from p_retailer_id
          or v_witness->>'retailer_product_id' is distinct from v_row->>'retailer_product_id'
          or v_witness->>'external_product_id' is distinct from v_row->>'external_product_id'
          or v_witness->>'external_variant_id' is distinct from v_row->>'external_variant_id'
          or (v_witness->>'last_checked_at')::timestamptz is distinct from (v_before->>'last_checked_at')::timestamptz
          or (v_witness->>'shipping_cost')::numeric is distinct from (v_before->>'shipping_cost')::numeric
          or coalesce(v_witness->>'kind','') not in ('discount','return-to-regular')
          or v_before->'in_stock' is distinct from 'true'::jsonb
          or coalesce(v_witness->>'quote_sha256','')!~'^[0-9a-f]{64}$'
          or coalesce(v_witness->>'regular_pence','')!~'^[1-9][0-9]*$'
          or coalesce(v_witness->>'discount_pence','')!~'^[1-9][0-9]*$'
          or public.retailer_catalogue_sha256_json(v_witness-'evidence_sha256') is distinct from v_witness->>'evidence_sha256'
          or not coalesce(public.atomic_import_has_exact_keys(v_witness->'captures',array[
            'first_at','second_at','first_source_fingerprint','second_source_fingerprint'
          ]),false)
          or (v_witness#>>'{captures,first_at}')::timestamptz is distinct from (p_request#>>'{artifact,source_captured_at}')::timestamptz
          or (v_witness#>>'{captures,second_at}')::timestamptz is distinct from (v_proof->>'second_captured_at')::timestamptz
          or v_witness#>>'{captures,first_source_fingerprint}' is distinct from v_proof->>'first_source_fingerprint'
          or v_witness#>>'{captures,second_source_fingerprint}' is distinct from v_proof->>'second_source_fingerprint'
          or (v_witness->>'expires_at')::timestamptz is null
          or (v_witness->>'expires_at')::timestamptz<=now()
          or (v_witness->>'expires_at')::timestamptz>(p_request#>>'{artifact,source_captured_at}')::timestamptz+interval '15 minutes'
        then
          perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Seasonal price proof is missing, expired or bound to different facts');
        end if;
        v_regular:=(v_witness->>'regular_pence')::numeric/100;
        v_discount:=(v_witness->>'discount_pence')::numeric/100;
        if v_discount>=v_regular or v_discount*2<v_regular
           or (v_witness->>'kind'='discount' and (
             (v_before->>'price')::numeric<>v_regular or (v_after->>'price')::numeric<>v_discount))
           or (v_witness->>'kind'='return-to-regular' and (
             (v_before->>'price')::numeric<>v_discount or (v_after->>'price')::numeric<>v_regular))
        then perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Seasonal price pair is outside the verified regular price');
        end if;

        -- Check the exact retained observations cited by the proof against the current physical identity.
        if not exists (
          select 1 from public.offers o
          join public.retailer_products m on m.id=o.retailer_product_id and m.retailer_id=o.retailer_id
            and m.product_id=o.product_id and m.product_variant_id=o.product_variant_id
          join public.price_history current on current.id=(v_witness->>'current_history_id')::bigint
            and current.offer_id=o.id and current.checked_at=o.last_checked_at
            and current.price=o.price and current.shipping_cost=o.shipping_cost and current.total_price=o.total_price
            and current.currency='GBP' and current.in_stock
            and current.evidence_status=v_witness->>'current_history_status'
            and current.identity_series_id=(v_witness->>'identity_series_id')::bigint
          join public.price_identity_series series on series.id=current.identity_series_id
            and series.offer_id=o.id and series.retailer_id=o.retailer_id and series.retailer_product_id=m.id
            and series.product_id=o.product_id and series.product_variant_id=o.product_variant_id
            and series.external_product_id=m.external_product_id and series.external_variant_id=m.external_variant_id
            and series.currency='GBP'
          join public.products product on product.id=o.product_id and product.is_active
            and product.merged_into_product_id is null and product.owner_withdrawal_state is null
          join public.product_variants variant on variant.id=o.product_variant_id and variant.product_id=product.id
            and variant.is_active and variant.size_value=series.size_value and variant.size_unit=series.size_unit
            and variant.pack_count=series.pack_count and coalesce(variant.product_format,product.product_format) is not distinct from series.product_format
            and coalesce(variant.flavour_code,variant.flavour_label) is not distinct from series.flavour
          join public.price_history regular on regular.id=(v_witness->>'regular_history_id')::bigint
            and regular.offer_id=o.id and regular.identity_series_id=current.identity_series_id
            and regular.checked_at=(v_witness->>'regular_checked_at')::timestamptz
            and regular.checked_at>=current.checked_at-interval '90 days'
            and regular.price=v_regular and regular.shipping_cost=o.shipping_cost
            and regular.total_price=regular.price+regular.shipping_cost
            and regular.currency='GBP' and regular.in_stock and regular.evidence_status='proven'
            and regular.anomaly_flags in ('{}'::text[],array['PUBLICATION_BLOCKED']::text[])
          where o.id=(v_row->>'offer_id')::bigint and o.retailer_id=p_retailer_id::bigint and o.in_stock
            and o.last_checked_at=(v_witness->>'last_checked_at')::timestamptz and o.last_checked_at<(p_request#>>'{artifact,source_captured_at}')::timestamptz
            and o.price=(v_before->>'price')::numeric and o.shipping_cost=(v_before->>'shipping_cost')::numeric
            and o.total_price=o.price+o.shipping_cost and o.url is not distinct from v_before->>'url'
            and m.id=(v_witness->>'retailer_product_id')::bigint and m.external_product_id=v_witness->>'external_product_id'
            and m.external_variant_id=v_witness->>'external_variant_id'
            and (case v_witness->>'kind' when 'discount' then regular.id=current.id
                 else regular.checked_at<current.checked_at
                   and (regular.source_importer,regular.source_run_id)<>(current.source_importer,current.source_run_id) end)
            and ((current.evidence_status='proven' and current.anomaly_flags in ('{}'::text[],array['PUBLICATION_BLOCKED']::text[]))
              or (v_witness->>'kind'='return-to-regular' and v_discount*2=v_regular and o.shipping_cost=0
                and current.observation_kind='delivered_price_changed' and current.evidence_status='quarantined'
                and current.anomaly_flags in (array['LARGE_PERCENT_CHANGE']::text[],array['LARGE_PERCENT_CHANGE','PUBLICATION_BLOCKED']::text[])
                and regular.id=(select prior.id from public.price_history prior
                  where prior.identity_series_id=current.identity_series_id and prior.offer_id=o.id
                    and (prior.checked_at,prior.id)<(current.checked_at,current.id)
                  order by prior.checked_at desc,prior.id desc limit 1)))
        ) then
          perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Seasonal price history was not proven on the current exact variant');
        end if;
        v_seasonal_ids:=v_seasonal_ids||to_jsonb(v_row->>'offer_id');
      end if;$after$],
    ARRAY[$before$    select coalesce(jsonb_agg(value->>'offer_id' order by (value->>'offer_id')::bigint),'[]'::jsonb)
      into v_expected_ids from jsonb_array_elements(p_request#>'{artifact,rows}') row(value)
     where value->>'action'='UPDATE_PRICE';$before$, $after$    if jsonb_array_length(v_seasonal_ids) is distinct from coalesce(jsonb_array_length(v_seasonal),0)
       or exists(select 1 from jsonb_array_elements(v_seasonal) item(value)
         where not coalesce(v_seasonal_ids ? (value->>'offer_id'),false)) then
      perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Seasonal validation scope has missing or surplus offers');
    end if;
    select coalesce(jsonb_agg(value->>'offer_id' order by (value->>'offer_id')::bigint),'[]'::jsonb)
      into v_expected_ids from jsonb_array_elements(p_request#>'{artifact,rows}') row(value)
     where value->>'action'='UPDATE_PRICE';$after$],
    ARRAY[$before$array['policy_fingerprint'] else array[]::text[] end)$before$, $after$array['policy_fingerprint']||case when v_seasonal is not null then array['seasonal_price_evidence'] else array[]::text[] end else array[]::text[] end)$after$]
  ];
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
     OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
     OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
     OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_TARGET_MISMATCH';
  END IF;
  SELECT * INTO STRICT v_function FROM pg_proc WHERE oid=v_oid;
  v_before:=encode(sha256(convert_to(v_function.prosrc,'UTF8')),'hex');
  v_after:=CASE v_before
    WHEN '74e5aa0789b75d48923d4548d034c81d922b4d7cd8e5fbc1c6efa215ddba9af3' THEN '49881154c11638d9db6a56d621d6268af2a5703cde4845cd4ca88f3b3e65a7a2'
    WHEN '673ffb56221b923c7e6570752bb72e82f69bb875abacd8179054c67e3d6d0b7f' THEN '6a3ab4ef08ad0d9af06d6490eb5a7dc285dd64f8b6fa50dd82c58cd0087f67b9'
    END;
  IF v_after IS NULL OR pg_get_userbyid(v_function.proowner) IS DISTINCT FROM 'postgres'
     OR v_function.proacl::text IS DISTINCT FROM '{postgres=X/postgres}'
     OR v_function.prosecdef IS DISTINCT FROM true OR v_function.provolatile IS DISTINCT FROM 'v'
     OR v_function.proconfig IS DISTINCT FROM ARRAY['search_path=public, pg_temp'] THEN
    RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_LINEAGE_MISMATCH';
  END IF;
  v_def:=pg_get_functiondef(v_oid);
  FOREACH v_edit SLICE 1 IN ARRAY edits LOOP
    IF cardinality(string_to_array(v_def,v_edit[1])) IS DISTINCT FROM 2 THEN
      RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_ANCHOR_MISMATCH';
    END IF;
    v_def:=replace(v_def,v_edit[1],v_edit[2]);
  END LOOP;
  EXECUTE v_def;
  IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid=v_oid)
    IS DISTINCT FROM v_after THEN
    RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_POSTCONDITION_MISMATCH';
  END IF;
END
$seasonal$;

-- SEASONAL_REGISTRATION_AUTHORITY
DO $authority$
DECLARE
  v_shared_expiry_installed boolean:=exists(select 1 from supabase_migrations.schema_migrations
    where version='20261214010000' and name='allow_holland_barrett_confirmed_price_registration');
  v_lineage record;
  v_function pg_proc%rowtype;
  v_edit text[];
  v_def text;
BEGIN
  FOR v_lineage IN SELECT * FROM (VALUES
    ('public.register_fit_house_offer_sync_control_plan(jsonb)'::regprocedure,
      '552c845716f1e80ee6e0166402a7054ed7eef5db58d0ab3bcbabc9ec781d806f', 'efcdb71068c3169e9b70016cba4038e2f324f553c49cbd63a7e3b5f3dccff19b',
      '{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}',false,
      ARRAY[
      ARRAY[$before$  v_child jsonb;
  v_artifact jsonb;$before$, $after$  v_child jsonb;
  v_artifact jsonb;
  v_price_request jsonb;$after$],
      ARRAY[$before$      v_child,array['child_plan_id','artifact']
    ) then$before$, $after$      v_child,array['child_plan_id','artifact']
    ) and not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact','retailer_price_confirmation']) then$after$],
      ARRAY[$before$    if v_child_index=0 then$before$, $after$    if v_child ? 'retailer_price_confirmation' then
      if v_child#>>'{retailer_price_confirmation,kind}' is distinct from 'retailer-two-capture-price-confirmation-v3'
        or jsonb_typeof(v_child#>'{retailer_price_confirmation,seasonal_price_evidence}') is distinct from 'array'
        or jsonb_array_length(v_child#>'{retailer_price_confirmation,seasonal_price_evidence}')<1 then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Invalid seasonal registration scope');
      end if;
      v_price_request:=jsonb_build_object('artifact',v_artifact,'retailer_price_confirmation',v_child->'retailer_price_confirmation','package_fingerprint',null);
      v_price_request:=jsonb_set(v_price_request,'{package_fingerprint}',to_jsonb(public.retailer_catalogue_sha256_json(v_price_request)),false);
      perform public.require_retailer_price_confirmation(v_price_request,v_artifact->>'retailer_id',v_artifact->>'retailer_slug');
    end if;
    if v_child_index=0 then$after$],
      ARRAY[$before$        'batch_index',v_child_index,
        'artifact_fingerprint',v_artifact->>'artifact_fingerprint'
      ))$before$, $after$        'batch_index',v_child_index,
        'artifact_fingerprint',v_artifact->>'artifact_fingerprint'
      ) || case when v_child ? 'retailer_price_confirmation' then jsonb_build_object(
        'confirmed_price_proof_fingerprint',v_child#>>'{retailer_price_confirmation,proof_fingerprint}',
        'confirmed_price_expires_at',v_source_captured_at+interval '15 minutes') else '{}'::jsonb end)$after$]
      ]),
    ('public.register_jons_offer_sync_control_plan(jsonb)'::regprocedure,
      'f59124802571874a0e2be8f984bbc62c1a91ab3f543d26f3caaed99b0e38b1ea', '2a98991b005e586bd4b6db0a3a87fbd7532400c3f86244a15ab19caf61ccfdb7',
      '{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}',false,
      ARRAY[
      ARRAY[$before$  v_child jsonb;
  v_artifact jsonb;$before$, $after$  v_child jsonb;
  v_artifact jsonb;
  v_price_request jsonb;$after$],
      ARRAY[$before$    if not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact']) then$before$, $after$    if not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact'])
      and not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact','retailer_price_confirmation']) then$after$],
      ARRAY[$before$    if v_child_index=0 then$before$, $after$    if v_child ? 'retailer_price_confirmation' then
      if v_child#>>'{retailer_price_confirmation,kind}' is distinct from 'retailer-two-capture-price-confirmation-v3'
        or jsonb_typeof(v_child#>'{retailer_price_confirmation,seasonal_price_evidence}') is distinct from 'array'
        or jsonb_array_length(v_child#>'{retailer_price_confirmation,seasonal_price_evidence}')<1 then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Invalid seasonal registration scope');
      end if;
      v_price_request:=jsonb_build_object('artifact',v_artifact,'retailer_price_confirmation',v_child->'retailer_price_confirmation','package_fingerprint',null);
      v_price_request:=jsonb_set(v_price_request,'{package_fingerprint}',to_jsonb(public.retailer_catalogue_sha256_json(v_price_request)),false);
      perform public.require_retailer_price_confirmation(v_price_request,v_artifact->>'retailer_id',v_artifact->>'retailer_slug');
    end if;
    if v_child_index=0 then$after$],
      ARRAY[$before$        'artifact_fingerprint',v_artifact->>'artifact_fingerprint')));$before$, $after$        'artifact_fingerprint',v_artifact->>'artifact_fingerprint')
        || case when v_child ? 'retailer_price_confirmation' then jsonb_build_object(
          'confirmed_price_proof_fingerprint',v_child#>>'{retailer_price_confirmation,proof_fingerprint}',
          'confirmed_price_expires_at',v_source_captured_at+interval '15 minutes') else '{}'::jsonb end));$after$]
      ]),
    ('public.retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)'::regprocedure,
      case when v_shared_expiry_installed then '88b616f35a0ce2c096ebd30726f848fbe6defb02a34607c791aab12f6dc49dc8' else 'ff414f7c342270b06d456a10f2bbe729998c266d35e7e92d72a616715831c84e' end,
      '88b616f35a0ce2c096ebd30726f848fbe6defb02a34607c791aab12f6dc49dc8',
      '{postgres=X/postgres,retailer_catalogue_production_approver=X/postgres}',v_shared_expiry_installed,
      ARRAY[
      ARRAY[$before$  select * into v_parent from public.retailer_catalogue_parent_plans where id=v_child.parent_plan_id for update;$before$, $after$  if v_child.audit_log#>>'{0,confirmed_price_expires_at}' is not null and (
    (v_child.audit_log#>>'{0,confirmed_price_expires_at}')::timestamptz<=now()
    or (p_request->>'expires_at')::timestamptz>(v_child.audit_log#>>'{0,confirmed_price_expires_at}')::timestamptz
  ) then
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Registered price proof expires before the requested approval');
  end if;
  select * into v_parent from public.retailer_catalogue_parent_plans where id=v_child.parent_plan_id for update;$after$]
      ])
  ) AS functions(oid,before_sha,after_sha,acl,already_managed,edits) LOOP
    SELECT * INTO STRICT v_function FROM pg_proc WHERE oid=v_lineage.oid;
    IF pg_get_userbyid(v_function.proowner) IS DISTINCT FROM 'postgres'
       OR v_function.proacl::text IS DISTINCT FROM v_lineage.acl
       OR v_function.prosecdef IS DISTINCT FROM true OR v_function.provolatile IS DISTINCT FROM 'v'
       OR v_function.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public, pg_temp']
       OR encode(sha256(convert_to(v_function.prosrc,'UTF8')),'hex') IS DISTINCT FROM v_lineage.before_sha THEN
      RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_CONTROL_LINEAGE_MISMATCH: %',v_lineage.oid;
    END IF;
    IF v_lineage.already_managed THEN CONTINUE; END IF;
    v_def:=pg_get_functiondef(v_lineage.oid);
    FOREACH v_edit SLICE 1 IN ARRAY v_lineage.edits LOOP
      IF cardinality(string_to_array(v_def,v_edit[1])) IS DISTINCT FROM 2 THEN
        RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_CONTROL_ANCHOR_MISMATCH: %',v_lineage.oid;
      END IF;
      v_def:=replace(v_def,v_edit[1],v_edit[2]);
    END LOOP;
    EXECUTE v_def;
    IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid=v_lineage.oid)
      IS DISTINCT FROM v_lineage.after_sha THEN
      RAISE EXCEPTION 'MIXED_SEASONAL_PRICE_CONTROL_POSTCONDITION_MISMATCH: %',v_lineage.oid;
    END IF;
  END LOOP;
END
$authority$;

COMMIT;
