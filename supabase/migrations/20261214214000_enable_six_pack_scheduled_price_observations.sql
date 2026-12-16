BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));
LOCK TABLE public.retailer_catalogue_parent_plans, public.automation_review_execution_requests,
  public.approved_import_plans IN SHARE MODE;

DO $observe$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_physical integer;
  v_active integer;
  v_withdrawn jsonb;
  v_binding_sha256 text;
  v_selected_preflight_blockers jsonb;
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'SIX_PACK_PRICE_OBSERVATION_TARGET_MISMATCH';
  END IF;

  -- SELECTED_MIGRATION_PREFLIGHT_BEGIN
  WITH active_control AS (
    SELECT 'CATALOGUE_PARENT'::text kind, id::text id, status::text status
      FROM public.retailer_catalogue_parent_plans WHERE retailer_id = 11
        AND status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    UNION ALL
    SELECT 'REVIEW_EXECUTION', id::text, status::text
      FROM public.automation_review_execution_requests WHERE retailer_id = 11
        AND status IN ('QUEUED','DISPATCHED','EXECUTING')
    UNION ALL
    SELECT 'ATOMIC_APPROVAL', id::text, status::text
      FROM public.approved_import_plans WHERE retailer_id = 11
        AND status = 'approved' AND expires_at > now()
  )
  SELECT coalesce(jsonb_agg(to_jsonb(active_control) ORDER BY kind,id),'[]'::jsonb)
    INTO v_selected_preflight_blockers FROM active_control;
  -- SELECTED_MIGRATION_PREFLIGHT_END
  IF jsonb_array_length(v_selected_preflight_blockers) > 0 THEN
    RAISE EXCEPTION 'SIX_PACK_PRICE_OBSERVATION_ACTIVE_CONTROL';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = to_regprocedure('public.record_identity_proven_price_observation(bigint,text,text,text,bigint)')
      AND proowner = 'postgres'::regrole AND prosecdef
      AND proacl = ARRAY['postgres=X/postgres'::aclitem]
      AND proconfig = ARRAY['search_path=pg_catalog, public, pg_temp']
      AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') = '8fb00483d77e083cc7d8a5f96a6157151ea0cc8bdf48343f6135cd723337f3ee'
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE oid = to_regprocedure('public.apply_approved_product_import_plan(uuid,text,text,text,bigint,text,text)')
      AND proowner = 'postgres'::regrole AND prosecdef
      AND proacl @> ARRAY['postgres=X/postgres','service_role=X/postgres','retailer_catalogue_production_executor=X/postgres']::aclitem[]
      AND cardinality(proacl) = 3
      AND proconfig = ARRAY['search_path=pg_catalog, public, pg_temp']
      AND encode(sha256(convert_to(prosrc,'UTF8')),'hex') = '7ff06466d51c956629e0d58a848b0c3421630eedee964d035b8e3d86b4b3d1b0'
  ) THEN
    RAISE EXCEPTION 'SIX_PACK_PRICE_OBSERVATION_LINEAGE_MISMATCH';
  END IF;

  SELECT count(*), count(*) FILTER (WHERE p.owner_withdrawal_state IS NULL AND p.is_active AND v.is_active),
    jsonb_agg(jsonb_build_object('offer_id',o.id::text,'state',p.owner_withdrawal_state) ORDER BY o.id)
      FILTER (WHERE p.owner_withdrawal_state IS NOT NULL),
    public.retailer_catalogue_sha256_json(jsonb_agg(jsonb_build_object(
      'mapping_id',rp.id::text,'offer_id',o.id::text,'external_product_id',rp.external_product_id,
      'external_variant_id',rp.external_variant_id,'canonical_product_id',p.id::text,
      'canonical_variant_id',v.id::text) ORDER BY rp.id))
    INTO v_physical, v_active, v_withdrawn, v_binding_sha256
    FROM public.offers o
    JOIN public.retailer_products rp ON rp.id = o.retailer_product_id AND rp.retailer_id = o.retailer_id
      AND rp.product_id = o.product_id AND rp.product_variant_id = o.product_variant_id
    JOIN public.products p ON p.id = o.product_id AND p.merged_into_product_id IS NULL
    JOIN public.product_variants v ON v.id = o.product_variant_id AND v.product_id = p.id
    WHERE o.retailer_id = 11;

  IF v_physical <> 506 OR v_active <> 504
    OR (SELECT count(*) FROM public.offers WHERE retailer_id = 11) <> 506
    OR (SELECT count(*) FROM public.retailer_products WHERE retailer_id = 11) <> 506
    OR v_withdrawn IS DISTINCT FROM '[{"offer_id":"1984","state":"OWNER_EXCLUDED"},{"offer_id":"2396","state":"OWNER_DEFERRED"}]'::jsonb
    OR v_binding_sha256 IS DISTINCT FROM 'f5fa3477901de32f3255e64a16d773ca276c7d992f6ce0a6d98adaa219e72b5b'
    OR (SELECT count(*) FROM public.price_observation_producers WHERE retailer_id = 11) <> 1
    OR NOT EXISTS (
      SELECT 1 FROM public.price_observation_producers WHERE retailer_id = 11 AND retailer_slug = '6-pack-supplements'
        AND source_importer = 'retailer_offer_mixed_batch' AND approved_scope = 'blocked-pending-mass-oos-review'
        AND NOT technically_capable AND NOT enabled AND public_use = 'blocked'
        AND terms_mode = 'standard-single-purchase-only'
    ) THEN
    RAISE EXCEPTION 'SIX_PACK_PRICE_OBSERVATION_SCOPE_MISMATCH';
  END IF;

  INSERT INTO public.price_observation_producers
    (retailer_id, retailer_slug, source_importer, approved_scope, technically_capable, enabled, public_use, terms_mode)
  VALUES (11, '6-pack-supplements', 'six-pack-scheduled-offer-refresh', 'approved-504', true, true, 'blocked', 'standard-single-purchase-only');
END
$observe$;

COMMIT;
