BEGIN;

-- Carry the existing common price proof through H&B registration and child approval.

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
    RAISE EXCEPTION 'HB_CONFIRMED_PRICE_ACTIVE_CONTROL';
  END IF;
END
$activity$;

DO $hb_confirmed_price$
DECLARE
  v_target jsonb := public.retailer_catalogue_actual_database_target();
  v_proof pg_proc%rowtype;
  v_function pg_proc%rowtype;
  v_lineage record;
  v_edit text[];
  v_definition text;
BEGIN
  IF current_user IS DISTINCT FROM 'postgres'
     OR v_target->>'target_environment' IS DISTINCT FROM 'PRODUCTION'
     OR v_target->>'project_ref' IS DISTINCT FROM 'aftboxmrdgyhizicfsfu'
     OR v_target->>'database_identity' IS DISTINCT FROM 'supplementscout-production:aftboxmrdgyhizicfsfu' THEN
    RAISE EXCEPTION 'HB_CONFIRMED_PRICE_TARGET_MISMATCH';
  END IF;
  SELECT * INTO STRICT v_proof FROM pg_proc WHERE oid = 'public.require_retailer_price_confirmation(jsonb,text,text)'::regprocedure;
  IF pg_get_userbyid(v_proof.proowner) IS DISTINCT FROM 'postgres'
     OR v_proof.proacl::text IS DISTINCT FROM '{postgres=X/postgres}'
     OR v_proof.prosecdef IS DISTINCT FROM true
     OR v_proof.provolatile IS DISTINCT FROM 'v'
     OR v_proof.proconfig IS DISTINCT FROM ARRAY['search_path=public, pg_temp']
     OR encode(sha256(convert_to(v_proof.prosrc,'UTF8')),'hex') NOT IN (
       '74e5aa0789b75d48923d4548d034c81d922b4d7cd8e5fbc1c6efa215ddba9af3',
       '673ffb56221b923c7e6570752bb72e82f69bb875abacd8179054c67e3d6d0b7f'
     ) THEN
    RAISE EXCEPTION 'HB_CONFIRMED_PRICE_PROOF_LINEAGE_MISMATCH';
  END IF;

  FOR v_lineage IN SELECT * FROM (VALUES
      ('public.register_holland_barrett_offer_sync_control_plan(jsonb)'::regprocedure,
       'b388ed2f7f4f7302ccd0655c96c410af6d3770b0950ba73ecf2eb439d6fde6e7',
       '869db775bf045d50f7e7320c02da06f468592ee6bfe9ceded16da0d241e86f83',
       '{postgres=X/postgres,retailer_catalogue_production_validator=X/postgres}',
       ARRAY[
          ARRAY[$old$  v_artifact jsonb; v_child_manifest$old$, $new$  v_price_confirmation jsonb; v_price_request jsonb;
  v_artifact jsonb; v_child_manifest$new$],
          ARRAY[$old$    if not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact']) then$old$, $new$    if not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact'])
      and not public.atomic_import_has_exact_keys(v_child,array['child_plan_id','artifact','retailer_price_confirmation']) then$new$],
          ARRAY[$old$    if v_child_index=0 then$old$, $new$    v_price_confirmation:=v_child->'retailer_price_confirmation';
    if v_price_confirmation is not null then
      if v_price_confirmation->>'kind' is distinct from 'retailer-two-capture-price-confirmation-v3' then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','H&B requires the common confirmed price proof');
      end if;
      v_price_request:=jsonb_build_object('artifact',v_artifact,'retailer_price_confirmation',v_price_confirmation,'package_fingerprint',null);
      v_price_request:=jsonb_set(v_price_request,'{package_fingerprint}',to_jsonb(public.retailer_catalogue_sha256_json(v_price_request)),false);
      perform public.require_retailer_price_confirmation(v_price_request,v_retailer_id::text,'holland-barrett');
    end if;
    if v_child_index=0 then$new$],
          ARRAY[$old$        or abs(v_price-v_offer.price)>=20 or abs(v_price-v_offer.price)/v_offer.price>=0.25 then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','H&B delivery and hard-price guards require owner review');
      end if;$old$, $new$        or abs(v_price-v_offer.price)>=20
        or (abs(v_price-v_offer.price)/v_offer.price>=0.25
          and (v_price_confirmation is null or v_row->>'action' is distinct from 'UPDATE_PRICE')) then
        perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','H&B delivery and hard-price guards require owner review');
      end if;
      if v_price_confirmation is not null and v_row->>'action'='UPDATE_PRICE' and (
        (v_plan#>>'{expected_state,offer,price}')::numeric is distinct from v_offer.price
        or (v_values->>'in_stock')::boolean is distinct from v_offer.in_stock
      ) then
        perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','H&B confirmed price before-state changed');
      end if;$new$],
          ARRAY[$old$        'workflow',p_request->'workflow','batch_index',v_child_index,'artifact_fingerprint',v_artifact->>'artifact_fingerprint')));$old$, $new$        'workflow',p_request->'workflow','batch_index',v_child_index,'artifact_fingerprint',v_artifact->>'artifact_fingerprint')
        || case when v_child ? 'retailer_price_confirmation' then jsonb_build_object(
          'confirmed_price_proof_fingerprint',v_child#>>'{retailer_price_confirmation,proof_fingerprint}',
          'confirmed_price_expires_at',v_source_captured_at+interval '15 minutes') else '{}'::jsonb end));$new$]
       ]),
      ('public.retailer_offer_sync_approve_batch_unreviewed_internal(jsonb)'::regprocedure,
       'ff414f7c342270b06d456a10f2bbe729998c266d35e7e92d72a616715831c84e',
       '88b616f35a0ce2c096ebd30726f848fbe6defb02a34607c791aab12f6dc49dc8',
       '{postgres=X/postgres,retailer_catalogue_production_approver=X/postgres}',
       ARRAY[
          ARRAY[$old$  select * into v_parent from public.retailer_catalogue_parent_plans where id=v_child.parent_plan_id for update;$old$, $new$  if v_child.audit_log#>>'{0,confirmed_price_expires_at}' is not null and (
    (v_child.audit_log#>>'{0,confirmed_price_expires_at}')::timestamptz<=now()
    or (p_request->>'expires_at')::timestamptz>(v_child.audit_log#>>'{0,confirmed_price_expires_at}')::timestamptz
  ) then
    perform public.retailer_catalogue_raise('RSBI_GUARDRAIL_EXCEEDED','Registered price proof expires before the requested approval');
  end if;
  select * into v_parent from public.retailer_catalogue_parent_plans where id=v_child.parent_plan_id for update;$new$]
       ])
  ) AS functions(oid, before_sha, after_sha, acl, edits) LOOP
    SELECT * INTO STRICT v_function FROM pg_proc WHERE oid=v_lineage.oid;
    IF pg_get_userbyid(v_function.proowner) IS DISTINCT FROM 'postgres'
       OR v_function.proacl::text IS DISTINCT FROM v_lineage.acl
       OR v_function.prosecdef IS DISTINCT FROM true
       OR v_function.provolatile IS DISTINCT FROM 'v'
       OR v_function.proconfig IS DISTINCT FROM ARRAY['search_path=pg_catalog, public, pg_temp']
       OR encode(sha256(convert_to(v_function.prosrc,'UTF8')),'hex') IS DISTINCT FROM v_lineage.before_sha THEN
      RAISE EXCEPTION 'HB_CONFIRMED_PRICE_LINEAGE_MISMATCH: %',v_lineage.oid;
    END IF;
    v_definition:=pg_get_functiondef(v_lineage.oid);
    FOREACH v_edit SLICE 1 IN ARRAY v_lineage.edits LOOP
      IF cardinality(string_to_array(v_definition,v_edit[1])) IS DISTINCT FROM 2 THEN
        RAISE EXCEPTION 'HB_CONFIRMED_PRICE_ANCHOR_MISMATCH: %',v_lineage.oid;
      END IF;
      v_definition:=replace(v_definition,v_edit[1],v_edit[2]);
    END LOOP;
    EXECUTE v_definition;
    IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid=v_lineage.oid)
      IS DISTINCT FROM v_lineage.after_sha THEN
      RAISE EXCEPTION 'HB_CONFIRMED_PRICE_POSTCONDITION_MISMATCH: %',v_lineage.oid;
    END IF;
  END LOOP;
END
$hb_confirmed_price$;

COMMIT;
