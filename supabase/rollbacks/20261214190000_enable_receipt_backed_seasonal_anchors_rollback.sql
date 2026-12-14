BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));
LOCK TABLE public.retailer_catalogue_parent_plans, public.automation_review_execution_requests IN SHARE MODE;

DO $uninstall$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_dispatch regprocedure := 'public.retailer_offer_sync_validate_batch_read_only_internal(jsonb)'::regprocedure;
  v_confirmation regprocedure := 'public.require_retailer_price_confirmation(jsonb,text,text)'::regprocedure;
  v_body text;
  v_start integer;
  v_end integer;
  v_edit text[];
  v_edits constant text[][] := array[
    array[$new$          'regular_checked_at','captures','expires_at','evidence_sha256'
        ] || case when v_witness ? 'receipt_id' then array['receipt_id'] else array[]::text[] end),false)
          or (v_witness ? 'receipt_id' and coalesce(v_witness->>'receipt_id','') !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')$new$,
      $old$          'regular_checked_at','captures','expires_at','evidence_sha256'
        ]),false)$old$],
    array[$new$            and current.offer_id=o.id
            and (case when v_witness ? 'receipt_id' then exists(
              select 1 from public.retailer_offer_sync_seasonal_receipts(p_retailer_id::bigint,
                jsonb_build_array(jsonb_build_object('offer_id',o.id::text,'history_id',current.id::text,'receipt_id',v_witness->>'receipt_id'))) receipt
            ) else current.checked_at=o.last_checked_at end)$new$,
      $old$            and current.offer_id=o.id and current.checked_at=o.last_checked_at$old$]
  ];
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_TARGET_MISMATCH';
  END IF;
  IF EXISTS (SELECT 1 FROM public.retailer_catalogue_parent_plans
      WHERE status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED'))
    OR EXISTS (SELECT 1 FROM public.automation_review_execution_requests
      WHERE status IN ('QUEUED','DISPATCHED','EXECUTING')) THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_ACTIVE_CONTROL';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=v_dispatch AND proowner='postgres'::regrole
    AND prosecdef AND provolatile='s' AND proconfig=ARRAY['search_path=pg_catalog, public, pg_temp']
    AND proacl::text='{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}'
    AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='6478dbcedac39a2c014ad89335ead764f9659e5469e9ef450a1a335c9fdef8c5')
    OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid=v_confirmation AND proowner='postgres'::regrole
      AND prosecdef AND provolatile='v' AND proconfig=ARRAY['search_path=public, pg_temp']
      AND proacl::text='{postgres=X/postgres}'
      AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='a728a4f2742e62124a133f8a3401cec1ddaa23869a2f42c0496dade9811bce50') THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_LINEAGE_MISMATCH';
  END IF;

  v_body:=pg_get_functiondef(v_dispatch);
  v_start:=strpos(v_body,$tag$  if p_request->>'kind'='seasonal-receipt-continuity-v1' then$tag$);
  v_end:=strpos(v_body,$tag$  if p_request#>>'{retailer_price_confirmation,kind}'='retailer-two-capture-price-confirmation-v3' then$tag$);
  IF v_start<1 OR v_end<=v_start THEN RAISE EXCEPTION 'SEASONAL_RECEIPT_DISPATCH_MISMATCH'; END IF;
  EXECUTE substr(v_body,1,v_start-1)||substr(v_body,v_end);

  v_body:=pg_get_functiondef(v_confirmation);
  FOREACH v_edit SLICE 1 IN ARRAY v_edits LOOP
    IF cardinality(string_to_array(v_body,v_edit[1])) IS DISTINCT FROM 2 THEN
      RAISE EXCEPTION 'SEASONAL_RECEIPT_PROOF_MISMATCH';
    END IF;
    v_body:=replace(v_body,v_edit[1],v_edit[2]);
  END LOOP;
  EXECUTE v_body;
  IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid=v_dispatch)
       IS DISTINCT FROM '16b30a47c4afbca5c8f63bae3395faab7e8ca7e7d9653916662156d16bbaca04'
    OR (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid=v_confirmation)
       IS DISTINCT FROM '6a3ab4ef08ad0d9af06d6490eb5a7dc285dd64f8b6fa50dd82c58cd0087f67b9' THEN
    RAISE EXCEPTION 'SEASONAL_RECEIPT_POSTCONDITION_MISMATCH';
  END IF;
END
$uninstall$;

DROP FUNCTION public.retailer_offer_sync_seasonal_receipts(bigint,jsonb);

COMMIT;
