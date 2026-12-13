BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));

DO $observe$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_recorder regprocedure := to_regprocedure('public.record_identity_proven_price_observation(bigint,text,text,text,bigint)');
  v_definition text;
  v_original constant text := $line$  v_status:=case when cardinality(v_flags)>0 then 'quarantined' else 'proven' end;$line$;
  v_private constant text := $line$  v_status:=case when cardinality(v_flags)>0 then 'quarantined' else 'proven' end;
  if v_policy.public_use = 'blocked' then
    v_flags:=array_append(v_flags,'PUBLICATION_BLOCKED');
  end if;$line$;
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'HB_PRICE_OBSERVATION_TARGET_MISMATCH';
  END IF;

  SELECT pg_get_functiondef(p.oid) INTO v_definition
  FROM pg_proc p
  WHERE p.oid = v_recorder AND p.proowner = 'postgres'::regrole AND p.prosecdef
    AND p.proacl = ARRAY['postgres=X/postgres'::aclitem]
    AND p.proconfig = ARRAY['search_path=pg_catalog, public, pg_temp']
    AND encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') = 'd42128b2811fa8053df1402b7a09e6a9a4a269540c73ac9a76c789ec722d4200';
  IF v_definition IS NULL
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

  -- Keep the proof status for automation. The existing public chart requires no flags.
  EXECUTE replace(v_definition, v_original, v_private);
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = v_recorder AND p.proowner = 'postgres'::regrole AND p.prosecdef
      AND p.proacl = ARRAY['postgres=X/postgres'::aclitem]
      AND p.proconfig = ARRAY['search_path=pg_catalog, public, pg_temp']
      AND encode(sha256(convert_to(p.prosrc, 'UTF8')), 'hex') = '8a7cbf3b4b01b1ee0d210f76519749b944ae0a0c80298f3ad4069845b68b705b'
  ) THEN
    RAISE EXCEPTION 'HB_PRICE_OBSERVATION_RECORDER_READBACK_MISMATCH';
  END IF;

  INSERT INTO public.price_observation_producers
    (retailer_id, retailer_slug, source_importer, approved_scope, technically_capable, enabled, public_use, terms_mode)
  VALUES (16, 'holland-barrett', 'retailer_offer_mixed_batch', 'approved-219', true, true, 'blocked', 'standard-single-purchase-only');
END
$observe$;

COMMIT;
