BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));
LOCK TABLE public.retailer_catalogue_parent_plans, public.automation_review_execution_requests,
  public.approved_import_plans IN SHARE MODE;

DO $observe$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_excluded constant bigint[] := ARRAY[4881,5061,5062,6120,6121,6122]::bigint[];
  v_physical integer;
  v_approved integer;
  v_found_excluded bigint[];
  v_binding_sha256 text;
  v_selected_preflight_blockers jsonb;
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'PPLABS_PRICE_OBSERVATION_TARGET_MISMATCH';
  END IF;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  WITH active_control AS (
    SELECT 'CATALOGUE_PARENT'::text kind, id::text id, status::text status
      FROM public.retailer_catalogue_parent_plans WHERE retailer_id = 17
        AND status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    UNION ALL
    SELECT 'REVIEW_EXECUTION', id::text, status::text
      FROM public.automation_review_execution_requests WHERE retailer_id = 17
        AND status IN ('QUEUED','DISPATCHED','EXECUTING')
    UNION ALL
    SELECT 'ATOMIC_APPROVAL', id::text, status::text
      FROM public.approved_import_plans WHERE retailer_id = 17
        AND status = 'approved' AND expires_at > now()
  )
  SELECT coalesce(jsonb_agg(to_jsonb(active_control) ORDER BY kind,id),'[]'::jsonb)
    INTO v_selected_preflight_blockers FROM active_control;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  IF jsonb_array_length(v_selected_preflight_blockers) > 0 THEN
    RAISE EXCEPTION 'PPLABS_PRICE_OBSERVATION_ACTIVE_CONTROL';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = to_regprocedure('public.record_identity_proven_price_observation(bigint,text,text,text,bigint)')
      AND proowner = 'postgres'::regrole AND prosecdef
      AND proacl = ARRAY['postgres=X/postgres'::aclitem]
      AND proconfig = ARRAY['search_path=pg_catalog, public, pg_temp']
      AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') = '8a7cbf3b4b01b1ee0d210f76519749b944ae0a0c80298f3ad4069845b68b705b'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = to_regprocedure('public.apply_approved_product_import_plan(uuid,text,text,text,bigint,text,text)')
      AND proowner = 'postgres'::regrole AND prosecdef
      AND proacl @> ARRAY['postgres=X/postgres','service_role=X/postgres','retailer_catalogue_production_executor=X/postgres']::aclitem[]
      AND cardinality(proacl) = 3
      AND proconfig = ARRAY['search_path=pg_catalog, public, pg_temp']
      AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') = '7ff06466d51c956629e0d58a848b0c3421630eedee964d035b8e3d86b4b3d1b0'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = to_regprocedure('public.retailer_offer_sync_execute_batch_unreviewed_internal(jsonb)')
      AND proowner = 'postgres'::regrole AND prosecdef
      AND proacl @> ARRAY['postgres=X/postgres','retailer_catalogue_production_executor=X/postgres']::aclitem[]
      AND cardinality(proacl) = 2
      AND proconfig = ARRAY['search_path=pg_catalog, public, pg_temp']
      AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') = 'b1e7dcd729b89405cf8c2381e571952995eb0fec977fdef56c6269fd839f3ff4'
  ) THEN
    RAISE EXCEPTION 'PPLABS_PRICE_OBSERVATION_LINEAGE_MISMATCH';
  END IF;

  SELECT count(*), count(*) FILTER (WHERE o.id <> ALL(v_excluded)),
    array_agg(o.id ORDER BY o.id) FILTER (WHERE o.id = ANY(v_excluded)),
    public.retailer_catalogue_sha256_json(jsonb_agg(jsonb_build_object(
      'mapping_id',m.id::text,'offer_id',o.id::text,'external_product_id',m.external_product_id,
      'external_variant_id',m.external_variant_id,'canonical_product_id',p.id::text,
      'canonical_variant_id',v.id::text) ORDER BY m.id) FILTER (WHERE o.id <> ALL(v_excluded)))
    INTO v_physical, v_approved, v_found_excluded, v_binding_sha256
    FROM public.offers o
    JOIN public.retailer_products m ON m.id = o.retailer_product_id AND m.retailer_id = o.retailer_id
      AND m.product_id = o.product_id AND m.product_variant_id = o.product_variant_id
    JOIN public.products p ON p.id = o.product_id
    JOIN public.product_variants v ON v.id = o.product_variant_id AND v.product_id = p.id
    WHERE o.retailer_id = 17;

  IF v_physical <> 1345 OR v_approved <> 1339 OR v_found_excluded IS DISTINCT FROM v_excluded
    OR (SELECT count(*) FROM public.offers WHERE retailer_id = 17) <> 1345
    OR (SELECT count(*) FROM public.retailer_products WHERE retailer_id = 17) <> 1345
    OR v_binding_sha256 IS DISTINCT FROM '38de588fabca0d9db6539b26e73c98b1e5a7ddac0997d87c20b2eeb0c45b83de'
    OR NOT EXISTS (
      SELECT 1 FROM public.retailer_offer_sync_parent_profiles()
      WHERE retailer_id = 17 AND retailer_slug = 'precision-performance-labs'
        AND required_manifest_sha256 = '3e211108bcd318e349e06e8edd5ceabc4de916c495c30c8380bbe7453a378376'
    )
    OR EXISTS (SELECT 1 FROM public.price_observation_producers WHERE retailer_id = 17) THEN
    RAISE EXCEPTION 'PPLABS_PRICE_OBSERVATION_SCOPE_MISMATCH';
  END IF;

  INSERT INTO public.price_observation_producers
    (retailer_id, retailer_slug, source_importer, approved_scope, technically_capable, enabled, public_use, terms_mode)
  VALUES (17, 'precision-performance-labs', 'retailer_offer_mixed_batch', 'approved-1339', true, true, 'blocked', 'standard-single-purchase-only');
END
$observe$;

COMMIT;
