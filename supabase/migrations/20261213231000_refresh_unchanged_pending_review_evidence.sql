begin;

set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- Teach the existing publisher to refresh identical pending evidence with a new exact fingerprint.
do $edit$
declare
  v_target regprocedure := to_regprocedure('public.publish_automation_review_queue_changes(jsonb)');
  v_definition text;
  v_acl aclitem[];
  v_change record;
begin
  select pg_get_functiondef(oid), proacl into v_definition, v_acl
    from pg_proc
   where oid = v_target and pg_get_userbyid(proowner) = 'postgres' and prosecdef
     and encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') = '10201cafd3bdd6ce21d5322751cd0c11a1f9efa3a7e8bfb186764ea7f04f980d';
  if current_user <> 'postgres' or v_definition is null then
    raise exception 'AUTOMATION_REVIEW_PENDING_REFRESH_PUBLISHER_LINEAGE_MISMATCH';
  end if;

  for v_change in
    select previous_text, next_text
    from (values
      ($prior$  v_proposed_offer jsonb;$prior$,
       $next$  v_proposed_offer jsonb;
  v_pending_evidence_changed boolean;$next$),
      ($prior$if p_request->>'schema_version' not in ('1','2')$prior$,
       $next$if p_request->>'schema_version' not in ('1','2','3')$next$),
      ($prior$      where op#>>'{expected,review_status}' = 'APPROVED'
        and (op#>>'{expected,review_id}') ~ '^[0-9]+$'$prior$,
       $next$      where (op#>>'{expected,review_status}' = 'APPROVED'
        or (p_request->>'schema_version' = '3' and op->>'op' = 'REFRESH' and (op->'row') ? 'unchanged_problem'))
        and (op#>>'{expected,review_id}') ~ '^[0-9]+$'$next$),
      ($prior$p_request->>'schema_version' <> '2'$prior$,
       $next$p_request->>'schema_version' not in ('2','3')$next$),
      ($prior$        v_row := v_operation->'row';
        if v_existing_review.review_status <> 'PENDING'
           or jsonb_typeof(v_row) <> 'object'
           or not public.atomic_import_has_exact_keys(
             v_row,
             array['identity','execution_binding','source_evidence','source_captured_at','expires_at','workflow_run_url','artifact_url']
           )$prior$,
       $next$        v_row := v_operation->'row';
        v_pending_evidence_changed := v_row#>>'{identity,source_row_fingerprint}' is distinct from v_existing_review.source_row_fingerprint;
        if v_existing_review.review_status <> 'PENDING'
           or jsonb_typeof(v_row) <> 'object'
           or not public.atomic_import_has_exact_keys(
             v_row,
             array['identity','execution_binding','source_evidence','source_captured_at','expires_at','workflow_run_url','artifact_url']
               || case when v_pending_evidence_changed then array['unchanged_problem'] else array[]::text[] end
           )
           or (v_pending_evidence_changed and p_request->>'schema_version' <> '3')$next$),
      ($prior$           or v_row#>>'{identity,reason_codes}' is distinct from v_existing_review.reason_codes
           or v_row#>>'{identity,source_row_fingerprint}' is distinct from v_existing_review.source_row_fingerprint then
          raise exception 'AUTOMATION_REVIEW_PUBLICATION_REFRESH_IDENTITY_DRIFT';
        end if;

        if v_row->'execution_binding' = 'null'::jsonb then$prior$,
       $next$           or v_row#>>'{identity,reason_codes}' is distinct from v_existing_review.reason_codes then
          raise exception 'AUTOMATION_REVIEW_PUBLICATION_REFRESH_IDENTITY_DRIFT';
        end if;

        -- A new exact evidence fingerprint can replace only the same locked,
        -- still-PENDING problem. Older forms and requests keep their old binding.
        if v_pending_evidence_changed and (
             coalesce(v_row#>>'{identity,source_row_fingerprint}', '') !~ '^[0-9a-f]{64}$'
             or jsonb_typeof(v_row->'unchanged_problem') is distinct from 'object'
             or not public.atomic_import_has_exact_keys(v_row->'unchanged_problem', array['before_state','proposed_state','impact_summary'])
             or v_row#>'{unchanged_problem,before_state}' is distinct from coalesce(v_existing_review.before_state, 'null'::jsonb)
             or v_row#>'{unchanged_problem,proposed_state}' is distinct from coalesce(v_existing_review.proposed_state, 'null'::jsonb)
             or v_row#>'{unchanged_problem,impact_summary}' is distinct from coalesce(v_existing_review.impact_summary, '{}'::jsonb)
             or coalesce(v_existing_review.source_evidence->>'source_fingerprint', '') !~ '^[0-9a-f]{64}$'
             or coalesce(v_row#>>'{source_evidence,source_fingerprint}', '') !~ '^[0-9a-f]{64}$'
             or v_row#>>'{source_evidence,source_fingerprint}' = v_existing_review.source_evidence->>'source_fingerprint'
             or v_row#>>'{source_evidence,workflow_run_id}' is distinct from v_workflow_run_id
             or v_row#>>'{source_evidence,artifact_id}' is distinct from v_artifact_id
             or (v_row->>'source_captured_at')::timestamptz is distinct from v_capture_timestamp
             or ((v_row->'source_evidence') - array['workflow_run_id','artifact_id','artifact_digest','contract_sha256','source_fingerprint','review_scope_fingerprint'])
               is distinct from (v_existing_review.source_evidence - array['workflow_run_id','artifact_id','artifact_digest','contract_sha256','source_fingerprint','review_scope_fingerprint'])
             or exists (select 1 from public.automation_review_execution_requests r
               where r.review_id = v_existing_review.id and r.status in ('QUEUED','DISPATCHED','EXECUTING'))
             or (v_row->'execution_binding' is distinct from 'null'::jsonb and (
                  v_row#>'{execution_binding,before_state}' is distinct from v_row#>'{unchanged_problem,before_state}'
                  or v_row#>'{execution_binding,proposed_state}' is distinct from v_row#>'{unchanged_problem,proposed_state}'
                  or v_row#>'{execution_binding,impact_summary}' is distinct from v_row#>'{unchanged_problem,impact_summary}'
                  or nullif(v_row#>>'{execution_binding,source_price}','')::numeric is distinct from v_existing_review.source_price
                  or nullif(v_row#>>'{execution_binding,source_url}','') is distinct from v_existing_review.source_url
                ))
           ) then
          raise exception 'AUTOMATION_REVIEW_PUBLICATION_PENDING_PROBLEM_DRIFT';
        end if;

        if v_row->'execution_binding' = 'null'::jsonb then$next$),
      ($prior$          update public.product_match_review_queue set
            source_evidence = v_row->'source_evidence',$prior$,
       $next$          update public.product_match_review_queue set
            source_row_fingerprint = v_row#>>'{identity,source_row_fingerprint}',
            source_evidence = v_row->'source_evidence',$next$),
      ($prior$          update public.product_match_review_queue set
            source_price = (v_row#>>'{execution_binding,source_price}')::numeric,$prior$,
       $next$          update public.product_match_review_queue set
            source_row_fingerprint = v_row#>>'{identity,source_row_fingerprint}',
            source_price = (v_row#>>'{execution_binding,source_price}')::numeric,$next$)
    ) edits(previous_text, next_text)
  loop
    if (length(v_definition) - length(replace(v_definition, v_change.previous_text, ''))) <> length(v_change.previous_text) then
      raise exception 'AUTOMATION_REVIEW_PENDING_REFRESH_PUBLISHER_ANCHOR_MISMATCH';
    end if;
    v_definition := replace(v_definition, v_change.previous_text, v_change.next_text);
  end loop;

  execute v_definition;
  if not exists (
    select 1 from pg_proc
     where oid = v_target and pg_get_userbyid(proowner) = 'postgres' and prosecdef and proacl is not distinct from v_acl
       and encode(sha256(convert_to(prosrc, 'UTF8')), 'hex') = '15d49ae60289ef02bbaeadaebd45a5ad129dd5601b028223ca990529ca3cee1d'
  ) then
    raise exception 'AUTOMATION_REVIEW_PENDING_REFRESH_PUBLISHER_READBACK_MISMATCH';
  end if;
end
$edit$;

commit;
