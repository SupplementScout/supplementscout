BEGIN;

SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution',0));
LOCK TABLE public.retailer_catalogue_parent_plans, public.automation_review_execution_requests,
  public.approved_import_plans IN SHARE MODE;
LOCK TABLE public.price_observation_producers IN SHARE ROW EXCLUSIVE MODE;

DO $gladiator_seasonal$
DECLARE
  v_target jsonb:=public.retailer_catalogue_actual_database_target();
  v_selected_preflight_blockers jsonb;
  v_lineage record;
  v_function pg_proc%rowtype;
  v_definition text;
  v_edit text[];
  v_scope_size integer;
  v_scope_sha text;
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'GLADIATOR_SEASONAL_TARGET_MISMATCH';
  END IF;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  WITH active_control AS (
    SELECT 'CATALOGUE_PARENT'::text kind, id::text id, status::text status
    FROM public.retailer_catalogue_parent_plans WHERE retailer_id=15
      AND status NOT IN ('COMPLETED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    UNION ALL
    SELECT 'REVIEW_EXECUTION', id::text, status::text
    FROM public.automation_review_execution_requests WHERE retailer_id=15
      AND status IN ('QUEUED','DISPATCHED','EXECUTING')
    UNION ALL
    SELECT 'ATOMIC_APPROVAL', id::text, status::text
    FROM public.approved_import_plans WHERE retailer_id=15 AND status='approved' AND expires_at>now()
  )
  SELECT coalesce(jsonb_agg(to_jsonb(active_control) ORDER BY kind,id),'[]'::jsonb)
  INTO v_selected_preflight_blockers FROM active_control;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  IF jsonb_array_length(v_selected_preflight_blockers)>0 THEN
    RAISE EXCEPTION 'GLADIATOR_SEASONAL_ACTIVE_CONTROL';
  END IF;

  -- Reuse the exact frozen native and canonical binding fingerprint in the registrar.
  SELECT count(*), public.retailer_catalogue_sha256_json(jsonb_agg(jsonb_build_object(
    'mapping_id',m.id::text,'offer_id',o.id::text,'external_product_id',m.external_product_id,
    'external_variant_id',m.external_variant_id,'canonical_product_id',m.product_id::text,
    'canonical_variant_id',m.product_variant_id::text) ORDER BY m.id))
  INTO v_scope_size,v_scope_sha
  FROM public.offers o JOIN public.retailer_products m ON m.id=o.retailer_product_id
    AND m.retailer_id=o.retailer_id AND m.product_id=o.product_id AND m.product_variant_id=o.product_variant_id
  WHERE o.retailer_id=15;
  IF v_scope_size<>603 OR v_scope_sha IS DISTINCT FROM 'f2e46baa948348ccd92535095ad6833ee2a4b3b7a11547335c580e7a1b07962a'
    OR (SELECT count(*) FROM public.offers WHERE retailer_id=15)<>603
    OR (SELECT count(*) FROM public.retailer_products WHERE retailer_id=15)<>603 THEN
    RAISE EXCEPTION 'GLADIATOR_SEASONAL_MANIFEST_MISMATCH';
  END IF;
  IF EXISTS (SELECT 1 FROM public.price_observation_producers WHERE retailer_id=15) THEN
    RAISE EXCEPTION 'GLADIATOR_SEASONAL_PRODUCER_ALREADY_PRESENT';
  END IF;

  IF EXISTS (
    SELECT 1 FROM (VALUES
      (to_regprocedure('public.require_retailer_price_confirmation(jsonb,text,text)'),
       'a728a4f2742e62124a133f8a3401cec1ddaa23869a2f42c0496dade9811bce50','{postgres=X/postgres}'),
      (to_regprocedure('public.retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)'),
       '88b616f35a0ce2c096ebd30726f848fbe6defb02a34607c791aab12f6dc49dc8','{postgres=X/postgres,retailer_catalogue_production_approver=X/postgres}'),
      (to_regprocedure('public.retailer_offer_sync_execute_batch_unreviewed_internal(jsonb)'),
       'b1e7dcd729b89405cf8c2381e571952995eb0fec977fdef56c6269fd839f3ff4','{postgres=X/postgres,retailer_catalogue_production_executor=X/postgres}')
    ) AS expected(oid,sha,acl)
    LEFT JOIN pg_proc p ON p.oid=expected.oid
    WHERE p.oid IS NULL OR pg_get_userbyid(p.proowner) IS DISTINCT FROM 'postgres' OR NOT p.prosecdef
      OR p.proacl::text IS DISTINCT FROM expected.acl
      OR encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') IS DISTINCT FROM expected.sha
  ) THEN
    RAISE EXCEPTION 'GLADIATOR_SEASONAL_SHARED_POLICY_LINEAGE_MISMATCH';
  END IF;

  -- Offer 4111 and 4217 have exact IDs but still await verified formulation.
  FOR v_lineage IN SELECT * FROM (VALUES
    (to_regprocedure('public.register_gladiator_nutrition_offer_sync_control_plan(jsonb)'),
      '9a97459db6f39df320fff0f121b2f7e3a137adc1eb91416245b6f9b507e6a9be',
      '6e0b588eaedf6d6dbfe1c18c47fb095d92744dd8b5059a8a1198f68444c44307',
      '{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}',
      ARRAY[
        ARRAY[$before$  v_artifact jsonb; v_child_manifest jsonb:='[]'::jsonb;$before$, $after$  v_artifact jsonb; v_price_request jsonb; v_child_manifest jsonb:='[]'::jsonb;$after$],
        ARRAY[$before$    if not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact']) then$before$, $after$    if not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact']) and not (
      v_target='PRODUCTION' and public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact','retailer_price_confirmation'])
    ) then$after$],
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
        ARRAY[$before$        'workflow',p_request->'workflow','batch_index',v_child_index,'artifact_fingerprint',v_artifact->>'artifact_fingerprint')));$before$, $after$        'workflow',p_request->'workflow','batch_index',v_child_index,'artifact_fingerprint',v_artifact->>'artifact_fingerprint')
        || case when v_child ? 'retailer_price_confirmation' then jsonb_build_object(
          'confirmed_price_proof_fingerprint',v_child#>>'{retailer_price_confirmation,proof_fingerprint}',
          'confirmed_price_expires_at',least(v_source_captured_at+interval '15 minutes',v_expires_at)) else '{}'::jsonb end));$after$]
      ]),
    (to_regprocedure('public.record_identity_proven_price_observation(bigint,text,text,text,bigint)'),
      '8a7cbf3b4b01b1ee0d210f76519749b944ae0a0c80298f3ad4069845b68b705b',
      'ae4d670bc704acc6c8b77e26e5530dd373601fefcbed90d7ab4c95024474aab7',
      '{postgres=X/postgres}',
      ARRAY[
        ARRAY[$before$     or nullif(trim(v_mapping.external_product_id),'') is null$before$, $after$     or nullif(trim(v_mapping.external_product_id),'') is null
     or (v_offer.retailer_id=15 and p_source_importer='retailer_offer_mixed_batch'
         and (v_offer.id in (4111,4217) or nullif(trim(v_mapping.external_variant_id),'') is null))$after$]
      ])
  ) AS expected(oid,before_sha,after_sha,acl,edits) LOOP
    SELECT * INTO v_function FROM pg_proc WHERE oid=v_lineage.oid;
    IF NOT FOUND OR pg_get_userbyid(v_function.proowner) IS DISTINCT FROM 'postgres'
      OR v_function.proacl::text IS DISTINCT FROM v_lineage.acl OR NOT v_function.prosecdef
      OR v_function.provolatile IS DISTINCT FROM 'v'
      OR v_function.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public, pg_temp']
      OR encode(sha256(convert_to(v_function.prosrc,'UTF8')),'hex') IS DISTINCT FROM v_lineage.before_sha THEN
      RAISE EXCEPTION 'GLADIATOR_SEASONAL_FUNCTION_LINEAGE_MISMATCH';
    END IF;
    v_definition:=pg_get_functiondef(v_function.oid);
    FOREACH v_edit SLICE 1 IN ARRAY v_lineage.edits LOOP
      IF position(v_edit[1] in v_definition)=0 THEN
        RAISE EXCEPTION 'GLADIATOR_SEASONAL_FUNCTION_ANCHOR_MISMATCH';
      END IF;
      v_definition:=replace(v_definition,v_edit[1],v_edit[2]);
    END LOOP;
    EXECUTE v_definition;
    IF NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=v_function.oid AND p.proowner=v_function.proowner
       AND p.proacl IS NOT DISTINCT FROM v_function.proacl AND p.prosecdef=v_function.prosecdef
       AND p.provolatile=v_function.provolatile AND p.proconfig IS NOT DISTINCT FROM v_function.proconfig
       AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=v_lineage.after_sha) THEN
      RAISE EXCEPTION 'GLADIATOR_SEASONAL_FUNCTION_POSTFLIGHT_MISMATCH';
    END IF;
  END LOOP;

  INSERT INTO public.price_observation_producers
    (retailer_id,retailer_slug,source_importer,approved_scope,technically_capable,enabled,public_use,terms_mode)
  VALUES (15,'gladiator-nutrition','retailer_offer_mixed_batch','approved-603-formulation-holds-excluded',
    true,true,'blocked','standard-single-purchase-only');
END
$gladiator_seasonal$;

COMMIT;
