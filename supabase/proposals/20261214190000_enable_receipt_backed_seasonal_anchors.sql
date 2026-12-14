BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));
LOCK TABLE public.retailer_catalogue_parent_plans, public.automation_review_execution_requests IN SHARE MODE;

DO $preflight$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_selected_preflight_blockers jsonb;
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_TARGET_MISMATCH';
  END IF;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  WITH active_control AS (
    SELECT 'CATALOGUE_PARENT'::text kind,id::text id,status::text status
      FROM public.retailer_catalogue_parent_plans
      WHERE status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    UNION ALL
    SELECT 'REVIEW_EXECUTION',id::text,status::text
      FROM public.automation_review_execution_requests
      WHERE status IN ('QUEUED','DISPATCHED','EXECUTING')
  )
  SELECT coalesce(jsonb_agg(to_jsonb(active_control) ORDER BY kind,id),'[]'::jsonb)
    INTO v_selected_preflight_blockers FROM active_control;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  IF jsonb_array_length(v_selected_preflight_blockers) > 0 THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_ACTIVE_CONTROL';
  END IF;
END
$preflight$;

-- Both existing validators use the same receipt check. The runner sees only
-- the exact requested offer/history IDs and the receipt that proves continuity.
CREATE FUNCTION public.retailer_offer_sync_seasonal_receipts(p_retailer_id bigint,p_candidates jsonb)
RETURNS TABLE (offer_id text,history_id text,receipt_id text)
LANGUAGE sql STABLE
SET search_path=pg_catalog,public,pg_temp
AS $receipts$
  WITH targets AS MATERIALIZED (
    SELECT o.id AS offer_id,h.id AS history_id,h.checked_at AS previous_checked_at,
      o.last_checked_at,requested.receipt_id,public.retailer_offer_sync_row_state(o.id) AS live
    FROM jsonb_to_recordset(p_candidates) AS requested(offer_id bigint,history_id bigint,receipt_id uuid)
    JOIN public.offers o ON o.id=requested.offer_id AND o.retailer_id=p_retailer_id AND o.in_stock
    JOIN public.retailer_products m ON m.id=o.retailer_product_id AND m.retailer_id=o.retailer_id
      AND m.product_id=o.product_id AND m.product_variant_id=o.product_variant_id
    JOIN public.products p ON p.id=o.product_id AND p.is_active
      AND p.owner_withdrawal_state IS NULL AND p.merged_into_product_id IS NULL
    JOIN public.product_variants v ON v.id=o.product_variant_id AND v.product_id=p.id AND v.is_active
    JOIN public.price_history h ON h.id=requested.history_id AND h.offer_id=o.id
      AND h.currency='GBP' AND h.in_stock AND h.evidence_status='proven'
      AND h.anomaly_flags IN ('{}'::text[],array['PUBLICATION_BLOCKED']::text[])
      AND h.price=o.price AND h.shipping_cost=o.shipping_cost AND h.total_price=o.total_price
      AND h.checked_at<o.last_checked_at
      AND h.checked_at>=date_trunc('day',o.last_checked_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
    JOIN public.price_identity_series s ON s.id=h.identity_series_id AND s.offer_id=o.id
      AND s.retailer_id=o.retailer_id AND s.retailer_product_id=m.id AND s.product_id=p.id AND s.product_variant_id=v.id
      AND s.external_product_id=m.external_product_id AND s.external_variant_id=m.external_variant_id
      AND s.currency='GBP' AND s.size_value=v.size_value AND s.size_unit=v.size_unit AND s.pack_count=v.pack_count
      AND s.product_format IS NOT DISTINCT FROM coalesce(v.product_format,p.product_format)
      AND s.flavour IS NOT DISTINCT FROM coalesce(v.flavour_code,v.flavour_label)
    WHERE o.total_price=o.price+o.shipping_cost
      AND EXISTS (SELECT 1 FROM public.price_observation_producers producer
        WHERE producer.retailer_id=p_retailer_id AND producer.source_importer='retailer_offer_mixed_batch'
          AND producer.technically_capable AND producer.enabled)
      AND NOT EXISTS (SELECT 1 FROM public.price_history newer
        WHERE newer.offer_id=o.id AND newer.checked_at BETWEEN h.checked_at AND o.last_checked_at AND newer.id<>h.id)
  ), matches AS (
    SELECT t.offer_id,t.history_id,m.id AS receipt_id,
      count(*) OVER (PARTITION BY t.offer_id,t.history_id) AS match_count
    FROM targets t
    JOIN public.retailer_catalogue_parent_plans p ON p.retailer_id=p_retailer_id
      AND p.target_environment='PRODUCTION' AND p.status='COMPLETED' AND p.source_captured_at=t.last_checked_at
    JOIN public.retailer_catalogue_child_plans c ON c.parent_plan_id=p.id AND c.retailer_id=p.retailer_id AND c.status='APPLIED'
    JOIN public.retailer_catalogue_production_recovery_manifests m ON m.child_plan_id=c.id
      AND (t.receipt_id IS NULL OR m.id=t.receipt_id) AND m.status='READY' AND m.recovered_at IS NULL
      AND m.ownership->>'kind'='MIXED_EXISTING_OFFER_UPDATE'
    JOIN public.retailer_catalogue_apply_runs r ON r.id=m.apply_run_id AND r.child_plan_id=c.id
      AND r.parent_plan_id=p.id AND r.retailer_id=p.retailer_id AND r.target_environment='PRODUCTION'
      AND r.run_type='APPLY' AND r.status='SUCCEEDED'
    JOIN public.retailer_offer_sync_batch_approvals a ON a.id=m.package_id AND a.child_plan_id=c.id
      AND a.consumed_at IS NOT NULL AND a.execution_fingerprint=m.execution_fingerprint
      AND a.artifact_fingerprint=m.mixed_batch_artifact_fingerprint
      AND (a.approved_manifest->>'source_captured_at')::timestamptz=t.last_checked_at
    JOIN LATERAL jsonb_array_elements(m.mixed_batch_applied_state) after(value) ON after.value=t.live
    JOIN LATERAL jsonb_array_elements(m.mixed_batch_before_state) before(value)
      ON before.value-'last_checked_at'=after.value-'last_checked_at'
      AND (before.value->>'last_checked_at')::timestamptz=t.previous_checked_at
  )
  SELECT offer_id::text,history_id::text,receipt_id::text FROM matches WHERE match_count=1;
$receipts$;
REVOKE ALL ON FUNCTION public.retailer_offer_sync_seasonal_receipts(bigint,jsonb)
  FROM PUBLIC,anon,authenticated,service_role,retailer_catalogue_production_validator,
    retailer_catalogue_production_approver,retailer_catalogue_production_executor;

DO $install$
DECLARE
  v_dispatch regprocedure := 'public.retailer_offer_sync_validate_batch_read_only_internal(jsonb)'::regprocedure;
  v_confirmation regprocedure := 'public.require_retailer_price_confirmation(jsonb,text,text)'::regprocedure;
  v_body text;
  v_redlined text;
  v_edit text[];
  v_dispatch_insert constant text := $entry$  if p_request->>'kind'='seasonal-receipt-continuity-v1' then
    if current_setting('transaction_read_only') is distinct from 'on'
       or not public.atomic_import_has_exact_keys(p_request,array['kind','retailer_id','candidates'])
       or coalesce(p_request->>'retailer_id','') !~ '^[1-9][0-9]{0,8}$'
       or jsonb_typeof(p_request->'candidates') is distinct from 'array' then
      perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Invalid seasonal receipt lookup');
    end if;
    if jsonb_array_length(p_request->'candidates') not between 1 and 100
       or exists(select 1 from jsonb_array_elements(p_request->'candidates') c(value)
          where not public.atomic_import_has_exact_keys(value,array['offer_id','history_id'])
             or coalesce(value->>'offer_id','') !~ '^[1-9][0-9]{0,17}$'
             or coalesce(value->>'history_id','') !~ '^[1-9][0-9]{0,17}$') then
      perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Invalid seasonal receipt scope');
    end if;
    perform public.retailer_catalogue_production_runtime_guard('PRODUCTION','aftboxmrdgyhizicfsfu','supplementscout-production:aftboxmrdgyhizicfsfu');
    return jsonb_build_object('kind','seasonal-receipt-continuity-v1','anchors',(
      select coalesce(jsonb_agg(to_jsonb(r) order by r.offer_id),'[]'::jsonb)
      from public.retailer_offer_sync_seasonal_receipts((p_request->>'retailer_id')::bigint,p_request->'candidates') r
    ));
  end if;
$entry$;
  v_dispatch_before constant text := $needle$  if p_request#>>'{retailer_price_confirmation,kind}'='retailer-two-capture-price-confirmation-v3' then$needle$;
  v_edits constant text[][] := array[
    array[$old$          'regular_checked_at','captures','expires_at','evidence_sha256'
        ]),false)$old$,$new$          'regular_checked_at','captures','expires_at','evidence_sha256'
        ] || case when v_witness ? 'receipt_id' then array['receipt_id'] else array[]::text[] end),false)
          or (v_witness ? 'receipt_id' and coalesce(v_witness->>'receipt_id','') !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')$new$],
    array[$old$            and current.offer_id=o.id and current.checked_at=o.last_checked_at$old$,$new$            and current.offer_id=o.id
            and (case when v_witness ? 'receipt_id' then exists(
              select 1 from public.retailer_offer_sync_seasonal_receipts(p_retailer_id::bigint,
                jsonb_build_array(jsonb_build_object('offer_id',o.id::text,'history_id',current.id::text,'receipt_id',v_witness->>'receipt_id'))) receipt
            ) else current.checked_at=o.last_checked_at end)$new$]
  ];
BEGIN
  IF (SELECT proacl::text FROM pg_proc
      WHERE oid='public.retailer_offer_sync_seasonal_receipts(bigint,jsonb)'::regprocedure)
      IS DISTINCT FROM '{postgres=X/postgres}' THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_PRIVATE_ACL_MISMATCH';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=v_dispatch AND proowner='postgres'::regrole
    AND prosecdef AND provolatile='s' AND proconfig=ARRAY['search_path=pg_catalog, public, pg_temp']
    AND proacl::text='{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}'
    AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='16b30a47c4afbca5c8f63bae3395faab7e8ca7e7d9653916662156d16bbaca04')
    OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=v_confirmation AND proowner='postgres'::regrole
      AND prosecdef AND provolatile='v' AND proconfig=ARRAY['search_path=public, pg_temp']
      AND proacl::text='{postgres=X/postgres}'
      AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='6a3ab4ef08ad0d9af06d6490eb5a7dc285dd64f8b6fa50dd82c58cd0087f67b9') THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_LINEAGE_MISMATCH';
  END IF;

  v_body:=pg_get_functiondef(v_dispatch);
  v_redlined:=replace(v_body,v_dispatch_before,v_dispatch_insert||v_dispatch_before);
  IF cardinality(string_to_array(v_body,v_dispatch_before)) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_DISPATCH_MISMATCH';
  END IF;
  EXECUTE v_redlined;

  v_body:=pg_get_functiondef(v_confirmation);
  FOREACH v_edit SLICE 1 IN ARRAY v_edits LOOP
    v_redlined:=replace(v_body,v_edit[1],v_edit[2]);
    IF cardinality(string_to_array(v_body,v_edit[1])) IS DISTINCT FROM 2 THEN
      RAISE EXCEPTION 'SEASONAL_RECEIPT_PROOF_MISMATCH';
    END IF;
    v_body:=v_redlined;
  END LOOP;
  EXECUTE v_body;
  IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid=v_dispatch)
       IS DISTINCT FROM '6478dbcedac39a2c014ad89335ead764f9659e5469e9ef450a1a335c9fdef8c5'
    OR (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid=v_confirmation)
       IS DISTINCT FROM 'a728a4f2742e62124a133f8a3401cec1ddaa23869a2f42c0496dade9811bce50' THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_POSTCONDITION_MISMATCH';
  END IF;
END
$install$;

COMMIT;
