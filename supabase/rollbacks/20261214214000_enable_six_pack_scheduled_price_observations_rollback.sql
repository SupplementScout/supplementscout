BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(hashtextextended('retailer-offer-sync:global-execution', 0));
LOCK TABLE public.retailer_catalogue_parent_plans, public.automation_review_execution_requests,
  public.approved_import_plans IN SHARE MODE;

DO $disable$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
    OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
    OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
    OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'SIX_PACK_PRICE_OBSERVATION_TARGET_MISMATCH';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.retailer_catalogue_parent_plans WHERE retailer_id = 11
      AND status NOT IN ('COMPLETED','FAILED','EXPIRED','SUPERSEDED','CLOSED','CANCELLED','REJECTED')
  ) OR EXISTS (
    SELECT 1 FROM public.automation_review_execution_requests WHERE retailer_id = 11
      AND status IN ('QUEUED','DISPATCHED','EXECUTING')
  ) OR EXISTS (
    SELECT 1 FROM public.approved_import_plans WHERE retailer_id = 11
      AND status = 'approved' AND expires_at > now()
  ) THEN
    RAISE EXCEPTION 'SIX_PACK_PRICE_OBSERVATION_ACTIVE_CONTROL';
  END IF;

  UPDATE public.price_observation_producers
    SET enabled = false, updated_at = clock_timestamp()
    WHERE retailer_id = 11 AND retailer_slug = '6-pack-supplements'
      AND source_importer = 'six-pack-scheduled-offer-refresh' AND approved_scope = 'approved-504'
      AND technically_capable AND enabled AND public_use = 'blocked'
      AND terms_mode = 'standard-single-purchase-only';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SIX_PACK_PRICE_OBSERVATION_SCOPE_MISMATCH';
  END IF;
END
$disable$;

COMMIT;
