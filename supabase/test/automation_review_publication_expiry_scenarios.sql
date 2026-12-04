-- Disposable PostgreSQL only. Uses the real publisher, checkpoint, immutable
-- execution-request trigger and audit triggers; no mocked SQL state changes.
begin;
do $guard$
begin
  if current_database() !~ '^supplementscout_stage2_test_atomic_import_[a-z0-9_]+$'
     or inet_server_addr() is not null then raise exception 'LOCAL_PUBLICATION_SCENARIOS_ONLY'; end if;
end
$guard$;
set request.jwt.claim.role='service_role';
\if :{?expect_pre_upgrade}
set test.expect_pre_upgrade='on';
\endif

create function pg_temp.expiry_snapshot() returns jsonb language sql as $$
  select jsonb_build_object(
    'queue',(select jsonb_agg(to_jsonb(t) order by id) from public.product_match_review_queue t),
    'review_events',(select jsonb_agg(to_jsonb(t) order by id) from public.product_match_review_events t),
    'requests',(select jsonb_agg(to_jsonb(t) order by id) from public.automation_review_execution_requests t),
    'execution_events',(select jsonb_agg(to_jsonb(t) order by id) from public.automation_review_execution_events t),
    'publications',(select jsonb_agg(to_jsonb(t) order by id) from public.automation_review_queue_publications t))
$$;

do $scenarios$
declare
  v_review public.product_match_review_queue%rowtype;
  v_request_id uuid:=gen_random_uuid(); v_counts jsonb; v_request jsonb;
  v_create jsonb; v_expire jsonb; v_mutation jsonb; v_result jsonb;
  v_snapshot jsonb; v_catalogue jsonb; v_error text; v_case integer;
begin
  update public.product_match_review_queue set review_status='APPROVED',
    source_captured_at=now()-interval '2 days',expires_at=now()-interval '1 day',
    decision_actor='fixture-owner',decision_at=now()-interval '2 days'
    where offer_id=1 returning * into strict v_review;
  insert into public.automation_review_execution_requests(
    id,review_id,retailer_id,retailer_slug,operation_type,review_fingerprint,plan_fingerprint,
    workflow_name,environment_name,execution_mode,idempotency_key,requested_by)
  values(v_request_id,v_review.id,901,'fixture-retailer',v_review.operation_type,v_review.source_row_fingerprint,
    v_review.plan_fingerprint,'fixture.yml','production','review-queue',repeat('e',64),'fixture-owner');
  select jsonb_build_object('products',(select count(*) from public.products),
    'product_variants',(select count(*) from public.product_variants),
    'retailer_products',(select count(*) from public.retailer_products),
    'offers',(select count(*) from public.offers),'price_history',(select count(*) from public.price_history)) into v_counts;
  select jsonb_build_object('offers',(select jsonb_agg(to_jsonb(t) order by id) from public.offers t),
    'history',(select jsonb_agg(to_jsonb(t) order by id) from public.price_history t)) into v_catalogue;
  select jsonb_object_agg(k,to_jsonb(v_review)->k) into v_create from unnest(array[
    'snapshot_id','review_item_id','source_record_id','retailer','product_title','variant_title',
    'primary_status','reason_codes','confidence','canonical_candidates','source_sku','source_gtin',
    'source_weight','source_price','source_url','suggested_action','retailer_id','retailer_product_id',
    'offer_id','current_product_id','current_variant_id','proposed_product_id','proposed_variant_id',
    'review_status','review_kind','operation_type','before_state','proposed_state','impact_summary',
    'source_evidence','source_captured_at','expires_at','workflow_run_url','artifact_url',
    'source_row_fingerprint','artifact_fingerprint','plan_fingerprint','plan_artifact_sha256']) k;
  v_create:=v_create||jsonb_build_object('review_status','PENDING','primary_status','PENDING',
    'review_item_id','fresh-problem','source_row_fingerprint',repeat('f',64),
    'source_captured_at',now(),'expires_at',now()+interval '1 day');
  v_expire:=jsonb_build_object('op','EXPIRE','expected',jsonb_build_object('review_id',v_review.id::text,
    'review_status','APPROVED','source_row_fingerprint',v_review.source_row_fingerprint,'superseded_by_review_id',null),
    'row',jsonb_build_object('execution_request_id',v_request_id,'plan_fingerprint',v_review.plan_fingerprint,
      'expires_at',v_review.expires_at),'replacement_row',null);
  v_request:=jsonb_build_object('schema_version',2,'kind','automation-review-queue-publication',
    'retailer',jsonb_build_object('id','901','slug','fixture-retailer'),
    'publisher_batch_fingerprint',repeat('a',64),'idempotency_key',repeat('b',64),
    'changeset_fingerprint',repeat('c',64),'workflow_run_id','fixture-run',
    'artifact_id','fixture-artifact','commit_sha',repeat('d',40),'capture_timestamp',now(),
    'expected_baseline',jsonb_build_object('active_review_count',
      (select count(*) from public.product_match_review_queue where review_status in ('PENDING','APPROVED')),
      'catalogue_counts',v_counts,'catalogue_hash_without_review_queue',public.retailer_catalogue_sha256_json(v_counts)),
    'operations',jsonb_build_array(jsonb_build_object('op','CREATE','expected',jsonb_build_object(
      'review_id',null,'review_status',null,'source_row_fingerprint',null,'superseded_by_review_id',null),
      'row',v_create,'replacement_row',null),v_expire));

  -- An app deployed before its separately approved SQL must fail before writes.
  if current_setting('test.expect_pre_upgrade',true)='on' then
    v_snapshot:=pg_temp.expiry_snapshot();v_error:=null;
    begin perform public.publish_automation_review_queue_changes(v_request);
    exception when others then v_error:=sqlerrm;end;
    if v_error is distinct from 'AUTOMATION_REVIEW_PUBLICATION_SCHEMA_INVALID'
       or pg_temp.expiry_snapshot() is distinct from v_snapshot then raise exception 'EXPIRY_PRE_UPGRADE_NOT_FAIL_CLOSED';end if;
    raise notice 'SHARED_PUBLICATION_PRE_UPGRADE_REJECTED_WITHOUT_WRITES';return;
  end if;
  -- Each failure occurs after CREATE in the same request: every table must roll back.
  for v_case in 1..17 loop
    v_mutation:=v_request;
    case v_case
      when 1 then v_mutation:=jsonb_set(v_mutation,'{operations,1,op}','"SUPERSEDE"');
      when 2 then v_mutation:=jsonb_set(v_mutation,'{operations,1,op}','"RESOLVE_BY_SOURCE"');
      when 3 then v_mutation:=jsonb_set(v_mutation,'{operations,1,op}','"REFRESH"');
      when 4 then v_mutation:=jsonb_set(v_mutation,'{operations,1,row,plan_fingerprint}',to_jsonb(repeat('0',64)));
      when 5 then v_mutation:=jsonb_set(v_mutation,'{operations,1,row,execution_request_id}',to_jsonb(gen_random_uuid()));
      when 6 then v_mutation:=jsonb_set(v_mutation,'{operations,1,row,expires_at}',to_jsonb(now()));
      when 7 then update public.automation_review_execution_requests set status='DISPATCHED' where id=v_request_id;
      when 8 then update public.automation_review_execution_requests set status='EXECUTING' where id=v_request_id;
      when 9 then update public.automation_review_execution_requests set database_writes=1 where id=v_request_id;
      when 10 then update public.automation_review_execution_requests set run_id='started' where id=v_request_id;
      when 11 then update public.product_match_review_queue set expires_at=now()+interval '1 day' where id=v_review.id;
      when 12 then v_mutation:=jsonb_set(v_mutation,'{capture_timestamp}',to_jsonb(now()-interval '2 days'));
      when 13 then update public.product_match_review_queue set review_kind='IDENTITY_CONFLICT' where id=v_review.id;
      when 14 then perform set_config('request.jwt.claim.role','anon',true);
      when 15 then v_mutation:=jsonb_set(v_mutation,'{operations,1,row}',v_expire->'row'||'{"extra":true}');
      when 16 then v_mutation:=jsonb_set(v_mutation,'{capture_timestamp}','null');
      when 17 then v_mutation:=jsonb_set(v_mutation,'{schema_version}','1');
    end case;
    v_snapshot:=pg_temp.expiry_snapshot(); v_error:=null;
    begin perform public.publish_automation_review_queue_changes(v_mutation);
    exception when others then v_error:=sqlerrm; end;
    if v_error is null or v_error not in ('AUTOMATION_REVIEW_PUBLICATION_APPROVED_EXPIRY_FORBIDDEN',
      'AUTOMATION_REVIEW_PUBLICATION_EXECUTION_EXPIRY_DRIFT','AUTOMATION_REVIEW_PUBLICATION_SERVICE_ROLE_REQUIRED')
    then raise exception 'EXPIRY_NEGATIVE_NOT_REJECTED: case=%, error=%',v_case,v_error; end if;
    if pg_temp.expiry_snapshot() is distinct from v_snapshot then raise exception 'EXPIRY_PARTIAL_WRITE: case=%',v_case; end if;
    update public.automation_review_execution_requests set status='QUEUED',database_writes=null,run_id=null where id=v_request_id;
    update public.product_match_review_queue set expires_at=v_review.expires_at,review_kind=v_review.review_kind where id=v_review.id;
    perform set_config('request.jwt.claim.role','service_role',true);
  end loop;

  v_result:=public.publish_automation_review_queue_changes(v_request);
  if v_result->>'created_count'<>'1' or v_result->>'expired_count'<>'1'
     or v_result->>'expired_execution_request_count'<>'1' or v_result->>'catalogue_writes'<>'0'
     or v_result->>'audit_event_delta'<>'2' or v_result->>'database_writes'<>'7'
     or (select status from public.automation_review_execution_requests where id=v_request_id)<>'EXPIRED'
     or (select review_status from public.product_match_review_queue where id=v_review.id)<>'EXPIRED'
     or not exists(select 1 from public.automation_review_execution_events where execution_request_id=v_request_id
       and previous_status='QUEUED' and new_status='EXPIRED' and checkpoint='FAILED_REVALIDATION'
       and evidence->>'database_writes'='0' and evidence->>'error_code'='REVIEW_EVIDENCE_EXPIRED')
     or not exists(select 1 from public.product_match_review_queue where source_row_fingerprint=repeat('f',64)
       and review_status='PENDING' and decision_actor='automation-review-publisher' and decision_at is null)
  then raise exception 'EXPIRY_ATOMIC_RESULT_INVALID: %',v_result; end if;
  v_snapshot:=pg_temp.expiry_snapshot();
  v_result:=public.publish_automation_review_queue_changes(v_request);
  if v_result->>'already_applied'<>'true' or v_result->>'database_writes'<>'0'
     or pg_temp.expiry_snapshot() is distinct from v_snapshot then raise exception 'EXPIRY_IDEMPOTENCY_FAILED'; end if;
  if (select jsonb_build_object('offers',(select jsonb_agg(to_jsonb(t) order by id) from public.offers t),
    'history',(select jsonb_agg(to_jsonb(t) order by id) from public.price_history t))) is distinct from v_catalogue
  then raise exception 'EXPIRY_CHANGED_CATALOGUE'; end if;
  raise notice 'SHARED_PUBLICATION_EXPIRY_PASS: negative_cases=17 atomic=true fresh_pending=true idempotent=true catalogue_writes=0';
end
$scenarios$;
rollback;
