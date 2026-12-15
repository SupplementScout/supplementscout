BEGIN;

-- Reversible control change. Retain all recorded history and its publication flags.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
LOCK TABLE public.retailer_catalogue_parent_plans, public.automation_review_execution_requests,
  public.approved_import_plans IN SHARE MODE;

DO $whey_seasonal$
DECLARE
  v_target jsonb:=public.retailer_catalogue_actual_database_target();
  v_selected_preflight_blockers jsonb;
  v_lineage record;
  v_function pg_proc%rowtype;
  v_definition text;
  v_edit text[];
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'WHEY_SEASONAL_TARGET_MISMATCH';
  END IF;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  WITH active_control AS (
    SELECT 'CATALOGUE_PARENT'::text kind, id::text id, status::text status
      FROM public.retailer_catalogue_parent_plans WHERE retailer_id = 3
        AND status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    UNION ALL
    SELECT 'REVIEW_EXECUTION', id::text, status::text
      FROM public.automation_review_execution_requests WHERE retailer_id = 3
        AND status IN ('QUEUED','DISPATCHED','EXECUTING')
    UNION ALL
    SELECT 'ATOMIC_APPROVAL', id::text, status::text
      FROM public.approved_import_plans WHERE retailer_id = 3
        AND status = 'approved' AND expires_at > now()
  )
  SELECT coalesce(jsonb_agg(to_jsonb(active_control) ORDER BY kind,id),'[]'::jsonb)
    INTO v_selected_preflight_blockers FROM active_control;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  IF jsonb_array_length(v_selected_preflight_blockers) > 0 THEN
    RAISE EXCEPTION 'WHEY_SEASONAL_ACTIVE_CONTROL';
  END IF;

  FOR v_lineage IN SELECT * FROM (VALUES
    (to_regprocedure('public.register_whey_okay_offer_sync_control_plan(jsonb)'),
      '8e333e01bb1cfeed9296182408d3de5432453e6373b41f6456a301941d7fdcd4',
      '628c3e9db76a160bec32e10c08cbe0bbab785cdaa3df7e648c7c9799cab63315',
      '{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}',
      ARRAY[
        ARRAY[$before$  v_child jsonb;
  v_artifact jsonb;
  v_price_request jsonb;$before$, $after$  v_child jsonb;
  v_artifact jsonb;$after$],
        ARRAY[$before$      v_child,array['child_plan_id','artifact']
    ) and not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact','retailer_price_confirmation']) then$before$, $after$      v_child,array['child_plan_id','artifact']
    ) then$after$],
        ARRAY[$before$    if v_child ? 'retailer_price_confirmation' then
      if v_child#>>'{retailer_price_confirmation,kind}' is distinct from 'retailer-two-capture-price-confirmation-v3'
        or jsonb_typeof(v_child#>'{retailer_price_confirmation,seasonal_price_evidence}') is distinct from 'array'
        or jsonb_array_length(v_child#>'{retailer_price_confirmation,seasonal_price_evidence}')<1 then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Invalid seasonal registration scope');
      end if;
      v_price_request:=jsonb_build_object('artifact',v_artifact,'retailer_price_confirmation',v_child->'retailer_price_confirmation','package_fingerprint',null);
      v_price_request:=jsonb_set(v_price_request,'{package_fingerprint}',to_jsonb(public.retailer_catalogue_sha256_json(v_price_request)),false);
      perform public.require_retailer_price_confirmation(v_price_request,v_artifact->>'retailer_id',v_artifact->>'retailer_slug');
    end if;
    if v_child_index=0 then$before$, $after$    if v_child_index=0 then$after$],
        ARRAY[$before$        'batch_index',v_child_index,
        'artifact_fingerprint',v_artifact->>'artifact_fingerprint'
      ) || case when v_child ? 'retailer_price_confirmation' then jsonb_build_object(
        'confirmed_price_proof_fingerprint',v_child#>>'{retailer_price_confirmation,proof_fingerprint}',
        'confirmed_price_expires_at',least(v_source_captured_at+interval '15 minutes',(p_request->>'expires_at')::timestamptz))
        else '{}'::jsonb end)$before$, $after$        'batch_index',v_child_index,
        'artifact_fingerprint',v_artifact->>'artifact_fingerprint'
      ))$after$]
      ]),
    (to_regprocedure('public.record_identity_proven_price_observation(bigint,text,text,text,bigint)'),
      '8fb00483d77e083cc7d8a5f96a6157151ea0cc8bdf48343f6135cd723337f3ee',
      'ae4d670bc704acc6c8b77e26e5530dd373601fefcbed90d7ab4c95024474aab7',
      '{postgres=X/postgres}',
      ARRAY[
        ARRAY[$before$     or nullif(trim(v_mapping.external_product_id),'') is null
     or (v_offer.retailer_id=3 and p_source_importer='retailer_offer_mixed_batch'
         and (v_mapping.id=65 or v_offer.id=73 or nullif(trim(v_mapping.external_variant_id),'') is null))$before$, $after$     or nullif(trim(v_mapping.external_product_id),'') is null$after$]
      ])
  ) AS expected(oid,before_sha,after_sha,acl,edits) LOOP
    SELECT * INTO v_function FROM pg_proc WHERE oid=v_lineage.oid;
    IF NOT FOUND OR pg_get_userbyid(v_function.proowner) IS DISTINCT FROM 'postgres'
      OR v_function.proacl::text IS DISTINCT FROM v_lineage.acl OR NOT v_function.prosecdef
      OR v_function.provolatile IS DISTINCT FROM 'v'
      OR v_function.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public, pg_temp']
      OR encode(sha256(convert_to(v_function.prosrc,'UTF8')),'hex') IS DISTINCT FROM v_lineage.before_sha THEN
      RAISE EXCEPTION 'WHEY_SEASONAL_FUNCTION_LINEAGE_MISMATCH';
    END IF;
    v_definition:=pg_get_functiondef(v_lineage.oid);
    FOREACH v_edit SLICE 1 IN ARRAY v_lineage.edits LOOP
      IF cardinality(string_to_array(v_definition,v_edit[1])) IS DISTINCT FROM 2 THEN
        RAISE EXCEPTION 'WHEY_SEASONAL_FUNCTION_ANCHOR_MISMATCH';
      END IF;
      v_definition:=replace(v_definition,v_edit[1],v_edit[2]);
    END LOOP;
    EXECUTE v_definition;
    IF NOT EXISTS (
      SELECT 1 FROM pg_proc WHERE oid=v_lineage.oid AND proowner=v_function.proowner
        AND proacl IS NOT DISTINCT FROM v_function.proacl AND prosecdef=v_function.prosecdef
        AND provolatile=v_function.provolatile AND proconfig IS NOT DISTINCT FROM v_function.proconfig
        AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')=v_lineage.after_sha
    ) THEN
      RAISE EXCEPTION 'WHEY_SEASONAL_FUNCTION_POSTCONDITION_MISMATCH';
    END IF;
  END LOOP;

  UPDATE public.price_observation_producers
    SET approved_scope='approved-586-only',enabled=false,public_use='eligible-after-separate-approval',updated_at=clock_timestamp()
    WHERE retailer_id=3 AND retailer_slug='whey-okay' AND source_importer='retailer_offer_mixed_batch'
      AND technically_capable AND terms_mode='standard-single-purchase-only'
      AND approved_scope='approved-589' AND enabled=true AND public_use='blocked';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'WHEY_SEASONAL_PRODUCER_STATE_MISMATCH';
  END IF;
END
$whey_seasonal$;

COMMIT;
