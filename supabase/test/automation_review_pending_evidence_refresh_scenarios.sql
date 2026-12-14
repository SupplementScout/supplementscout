-- Run only against the existing disposable publication fixture.
begin;
do $guard$
begin
  if current_database() !~ '^supplementscout_stage2_test_atomic_import_[a-z0-9_]+$'
     or inet_server_addr() is not null then
    raise exception 'LOCAL_PUBLICATION_SCENARIOS_ONLY';
  end if;
end
$guard$;
set local request.jwt.claim.role = 'service_role';
\if :{?expect_pre_upgrade}
set local test.expect_pre_upgrade = 'on';
\endif

create function pg_temp.pending_refresh_snapshot() returns jsonb language sql as $$
  select jsonb_build_object(
    'queue',(select jsonb_agg(to_jsonb(t) order by id) from public.product_match_review_queue t),
    'events',(select jsonb_agg(to_jsonb(t) order by id) from public.product_match_review_events t),
    'execution',(select jsonb_agg(to_jsonb(t) order by id) from public.automation_review_execution_requests t),
    'publications',(select jsonb_agg(to_jsonb(t) order by id) from public.automation_review_queue_publications t),
    'offers',(select jsonb_agg(to_jsonb(t) order by id) from public.offers t),
    'history',(select jsonb_agg(to_jsonb(t) order by id) from public.price_history t))
$$;

do $scenarios$
declare
  v_review public.product_match_review_queue%rowtype;
  v_before jsonb; v_proposed jsonb; v_binding jsonb; v_problem jsonb;
  v_operations jsonb := '[]'; v_counts jsonb; v_request jsonb; v_mutation jsonb;
  v_snapshot jsonb; v_result jsonb; v_error text; v_case integer; v_rows integer;
  v_receipt_count bigint; v_offer_rows jsonb;
begin
  for v_review in select * from public.product_match_review_queue where offer_id in (2,17) order by offer_id loop
    select jsonb_build_object(
      'offer_id',o.id::text,'retailer_product_id',rp.id::text,
      'product_id',o.product_id::text,'product_variant_id',o.product_variant_id::text,
      'price',o.price::text,'shipping_cost',o.shipping_cost::text,'total_price',o.total_price::text,
      'in_stock',o.in_stock,'url',o.url,'external_url',rp.external_url,
      'external_product_id',rp.external_product_id,'external_variant_id',rp.external_variant_id)
    into strict v_before from public.offers o join public.retailer_products rp on rp.id=o.retailer_product_id
    where o.id=v_review.offer_id;
    v_proposed := case when v_review.review_kind='COMMERCIAL_CHANGE' then jsonb_set(v_before,'{in_stock}','false')
      else jsonb_build_object('catalogue_action','KEEP_UNCHANGED','automatic_action',false) end;
    v_problem := jsonb_build_object('before_state',v_before,'proposed_state',v_proposed,
      'impact_summary',jsonb_build_object('catalogue_writes',0,'review_only',true));
    update public.product_match_review_queue set review_status='PENDING',decision_actor=null,
      source_captured_at=now()-interval '1 hour',expires_at=now()+interval '12 hours',
      before_state=v_before,proposed_state=v_proposed,impact_summary=v_problem->'impact_summary',
      source_price=(v_before->>'price')::numeric,source_url=v_before->>'url',
      source_evidence=jsonb_build_object('workflow_run_id','prior-run','artifact_id','prior-artifact',
        'source_fingerprint',repeat('a',64),'reason',v_review.reason_codes)
      where id=v_review.id returning * into strict v_review;
    v_binding := case when v_review.review_kind='COMMERCIAL_CHANGE' then jsonb_build_object(
      'source_price',v_review.source_price::text,'source_url',v_review.source_url,
      'before_state',v_before,'proposed_state',v_proposed,'impact_summary',v_problem->'impact_summary',
      'artifact_fingerprint',repeat('b',64),'plan_fingerprint',repeat('c',64),'plan_artifact_sha256',repeat('d',64))
      else 'null'::jsonb end;
    v_operations := v_operations||jsonb_build_array(jsonb_build_object(
      'op','REFRESH','expected',jsonb_build_object('review_id',v_review.id::text,
        'review_status','PENDING','source_row_fingerprint',v_review.source_row_fingerprint,'superseded_by_review_id',null),
      'row',jsonb_build_object('identity',jsonb_build_object(
        'retailer_id',v_review.retailer_id::text,'retailer_product_id',v_review.retailer_product_id::text,
        'offer_id',v_review.offer_id::text,'current_product_id',v_review.current_product_id::text,
        'current_variant_id',v_review.current_variant_id::text,'proposed_product_id',null,'proposed_variant_id',null,
        'review_kind',v_review.review_kind,'operation_type',v_review.operation_type,'reason_codes',v_review.reason_codes,
        'source_row_fingerprint',public.retailer_catalogue_sha256_json(to_jsonb('new-'||v_review.offer_id))),
        'execution_binding',v_binding,'unchanged_problem',v_problem,
        'source_evidence',jsonb_build_object('workflow_run_id','fixture-run','artifact_id','fixture-artifact',
          'source_fingerprint',repeat('e',64),'reason',v_review.reason_codes),
        'source_captured_at',now(),'expires_at',now()+interval '1 day',
        'workflow_run_url','https://fixture.invalid/run','artifact_url','https://fixture.invalid/artifact'),
      'replacement_row',null));
  end loop;
  if jsonb_array_length(v_operations) <> 2 then raise exception 'PENDING_REFRESH_FIXTURE_MISSING'; end if;
  select jsonb_build_object('products',(select count(*) from public.products),
    'product_variants',(select count(*) from public.product_variants),
    'retailer_products',(select count(*) from public.retailer_products),
    'offers',(select count(*) from public.offers),'price_history',(select count(*) from public.price_history)) into v_counts;
  v_request := jsonb_build_object('schema_version',3,'kind','automation-review-queue-publication',
    'retailer',jsonb_build_object('id','901','slug','fixture-retailer'),
    'publisher_batch_fingerprint',repeat('0',64),'idempotency_key',repeat('1',64),
    'changeset_fingerprint',repeat('2',64),'workflow_run_id','fixture-run',
    'artifact_id','fixture-artifact','commit_sha',repeat('3',40),'capture_timestamp',now(),
    'expected_baseline',jsonb_build_object('active_review_count',
      (select count(*) from public.product_match_review_queue where review_status in ('PENDING','APPROVED')),
      'catalogue_counts',v_counts,'catalogue_hash_without_review_queue',public.retailer_catalogue_sha256_json(v_counts)),
    'operations',v_operations);
  v_snapshot := pg_temp.pending_refresh_snapshot();
  if current_setting('test.expect_pre_upgrade',true)='on' then
    begin perform public.publish_automation_review_queue_changes(v_request);
    exception when others then v_error := sqlerrm; end;
    if v_error is distinct from 'AUTOMATION_REVIEW_PUBLICATION_SCHEMA_INVALID'
       or pg_temp.pending_refresh_snapshot() is distinct from v_snapshot then raise exception 'PENDING_PRE_UPGRADE_NOT_FAIL_CLOSED'; end if;
    raise notice 'PENDING_REFRESH_PRE_UPGRADE_REJECTED_WITHOUT_WRITES';
    return;
  end if;

  for v_case in 1..8 loop
    v_mutation := v_request;
    case v_case
      when 1 then v_mutation := jsonb_set(v_mutation,'{operations,1,row,unchanged_problem,proposed_state,catalogue_action}','"CHANGE"');
      when 2 then v_mutation := jsonb_set(v_mutation,'{operations,1,row,source_evidence,reason}','"CHANGED_REASON"');
      when 3 then v_mutation := jsonb_set(v_mutation,'{operations,1,row,source_evidence,artifact_id}','"different-artifact"');
      when 4 then v_mutation := jsonb_set(v_mutation,'{operations,0,row,execution_binding,proposed_state,price}','"12"');
      when 5 then v_mutation := jsonb_set(v_mutation,'{schema_version}','2');
      when 6 then v_mutation := jsonb_set(v_mutation,'{operations,1,expected,source_row_fingerprint}',to_jsonb(repeat('4',64)));
      when 7 then update public.product_match_review_queue set review_status='APPROVED' where offer_id=17;
      when 8 then v_mutation := jsonb_set(v_mutation,'{operations,1,row,source_evidence,source_fingerprint}',to_jsonb(repeat('a',64)));
    end case;
    v_snapshot:=pg_temp.pending_refresh_snapshot();
    v_error:=null;
    begin perform public.publish_automation_review_queue_changes(v_mutation);
    exception when others then v_error:=sqlerrm; end;
    if v_error is null or v_error not in ('AUTOMATION_REVIEW_PUBLICATION_PENDING_PROBLEM_DRIFT',
        'AUTOMATION_REVIEW_PUBLICATION_REFRESH_CONTRACT_INVALID','AUTOMATION_REVIEW_PUBLICATION_STALE_EXPECTED_STATE')
       or pg_temp.pending_refresh_snapshot() is distinct from v_snapshot then
      raise exception 'PENDING_REFRESH_NEGATIVE_FAILED: case=%, error=%',v_case,v_error;
    end if;
    if v_case=7 then update public.product_match_review_queue set review_status='PENDING' where offer_id=17; end if;
  end loop;

  v_snapshot:=pg_temp.pending_refresh_snapshot();
  v_offer_rows:=v_snapshot->'offers';
  v_receipt_count:=(select count(*) from public.product_match_review_queue);
  v_result:=public.publish_automation_review_queue_changes(v_request);
  if v_result->>'refreshed_count'<>'2' or v_result->>'created_count'<>'0'
     or v_result->>'superseded_count'<>'0' or v_result->>'database_writes'<>'5'
     or v_result->>'catalogue_writes'<>'0' or v_result->>'audit_event_delta'<>'2'
     or (select count(*) from public.product_match_review_queue)<>v_receipt_count
     or pg_temp.pending_refresh_snapshot()->'offers' is distinct from v_offer_rows
     or pg_temp.pending_refresh_snapshot()->'history' is distinct from v_snapshot->'history'
     or pg_temp.pending_refresh_snapshot()->'execution' is distinct from v_snapshot->'execution'
     or (select plan_fingerprint from public.product_match_review_queue where offer_id=2)<>repeat('c',64) then
    raise exception 'PENDING_REFRESH_RESULT_DRIFT: %',v_result;
  end if;
  update public.product_match_review_queue set review_status='APPROVED'
    where id=(v_operations#>>'{0,expected,review_id}')::bigint
      and source_row_fingerprint=v_operations#>>'{0,expected,source_row_fingerprint}'
      and review_status='PENDING';
  get diagnostics v_rows=row_count;
  if v_rows<>0 then raise exception 'PENDING_REFRESH_STALE_APPROVAL_ACCEPTED'; end if;
  v_snapshot:=pg_temp.pending_refresh_snapshot();
  v_result:=public.publish_automation_review_queue_changes(v_request);
  if v_result->>'already_applied'<>'true' or v_result->>'database_writes'<>'0'
     or pg_temp.pending_refresh_snapshot() is distinct from v_snapshot then raise exception 'PENDING_REFRESH_REPLAY_CHANGED_STATE';end if;
  raise notice 'PENDING_REFRESH_POSTGRES_PASS: negative_cases=8 refreshes=2 old_approval_rejected=true replay_writes=0';
end
$scenarios$;

rollback;
