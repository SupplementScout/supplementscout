BEGIN;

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
    RAISE EXCEPTION 'PPLABS_CONFIRMED_PRICE_ACTIVE_CONTROL';
  END IF;
END
$activity$;


DO $pplabs_confirmed_price$
DECLARE
  v_oid regprocedure := 'public.require_retailer_price_confirmation(jsonb,text,text)'::regprocedure;
  v_before text := '{"3":"whey-okay","4":"discount-supplements","5":"dolphin-fitness","7":"simply-supplements","8":"kior-health","9":"fit-house","10":"jon-s-supplements","14":"10-reps","15":"gladiator-nutrition","16":"holland-barrett","17":"precision-performance-labs"}';
  v_after text := '{"3":"whey-okay","4":"discount-supplements","5":"dolphin-fitness","7":"simply-supplements","8":"kior-health","9":"fit-house","10":"jon-s-supplements","14":"10-reps","15":"gladiator-nutrition","16":"holland-barrett"}';
  v_function record;
  v_definition text;
  v_target jsonb := public.retailer_catalogue_actual_database_target();
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
     OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
     OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
     OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'PPLABS_CONFIRMED_PRICE_TARGET_MISMATCH';
  END IF;
  SELECT * INTO STRICT v_function FROM pg_proc WHERE oid = v_oid;
  IF pg_get_userbyid(v_function.proowner) IS DISTINCT FROM 'postgres'
     OR v_function.proacl::text IS DISTINCT FROM '{postgres=X/postgres}'
     OR v_function.prosecdef IS DISTINCT FROM true
     OR v_function.proconfig IS DISTINCT FROM ARRAY['search_path=public, pg_temp']
     OR encode(sha256(convert_to(v_function.prosrc, 'UTF8')), 'hex') IS DISTINCT FROM '673ffb56221b923c7e6570752bb72e82f69bb875abacd8179054c67e3d6d0b7f'
     OR cardinality(string_to_array(v_function.prosrc, v_before)) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'PPLABS_CONFIRMED_PRICE_LINEAGE_MISMATCH';
  END IF;
  v_definition := pg_get_functiondef(v_oid);
  EXECUTE replace(v_definition, v_before, v_after);
  IF (SELECT encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') FROM pg_proc WHERE oid = v_oid)
       IS DISTINCT FROM '74e5aa0789b75d48923d4548d034c81d922b4d7cd8e5fbc1c6efa215ddba9af3' THEN
    RAISE EXCEPTION 'PPLABS_CONFIRMED_PRICE_POSTCONDITION_MISMATCH';
  END IF;
END
$pplabs_confirmed_price$;

COMMIT;
