BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));

DO $observe$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'HB_PRICE_OBSERVATION_TARGET_MISMATCH';
  END IF;

  IF (SELECT encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') FROM pg_proc
      WHERE oid = to_regprocedure('public.record_identity_proven_price_observation(bigint,text,text,text,bigint)'))
      IS DISTINCT FROM 'd42128b2811fa8053df1402b7a09e6a9a4a269540c73ac9a76c789ec722d4200'
    OR (SELECT encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') FROM pg_proc
      WHERE oid = to_regprocedure('public.apply_approved_product_import_plan(uuid,text,text,text,bigint,text,text)'))
      IS DISTINCT FROM '7ff06466d51c956629e0d58a848b0c3421630eedee964d035b8e3d86b4b3d1b0' THEN
    RAISE EXCEPTION 'HB_PRICE_OBSERVATION_LINEAGE_MISMATCH';
  END IF;

  IF NOT EXISTS (
      SELECT 1 FROM public.retailer_offer_sync_parent_profiles() p
      WHERE p.retailer_id = 16 AND p.retailer_slug = 'holland-barrett'
        AND p.required_manifest_sha256 = '6c0ca5ee3bba035671ef587de2b9d08ae0a96402f1364e88e413b71f73cea3b8'
    ) OR (SELECT count(*) FROM public.offers WHERE retailer_id = 16) <> 219
    OR (SELECT count(*) FROM public.retailer_products WHERE retailer_id = 16) <> 219
    OR EXISTS (SELECT 1 FROM public.price_observation_producers WHERE retailer_id = 16) THEN
    RAISE EXCEPTION 'HB_PRICE_OBSERVATION_SCOPE_MISMATCH';
  END IF;

  IF EXISTS (
      SELECT 1 FROM public.retailer_catalogue_parent_plans WHERE retailer_id = 16
        AND status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
    ) OR EXISTS (
      SELECT 1 FROM public.automation_review_execution_requests WHERE retailer_id = 16
        AND status IN ('QUEUED','DISPATCHED','EXECUTING')
    ) THEN
    RAISE EXCEPTION 'HB_PRICE_OBSERVATION_ACTIVE_CONTROL';
  END IF;

  INSERT INTO public.price_observation_producers
    (retailer_id, retailer_slug, source_importer, approved_scope, technically_capable, enabled, public_use, terms_mode)
  VALUES (16, 'holland-barrett', 'retailer_offer_mixed_batch', 'approved-219', true, true, 'blocked', 'standard-single-purchase-only');
END
$observe$;

COMMIT;
