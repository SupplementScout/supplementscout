begin;
-- Extend exact control-only recovery to expired plans with a committed prefix and unapproved suffix.
set local lock_timeout='5s';
set local statement_timeout='60s';

do $migration$
declare
  v_proc pg_catalog.pg_proc%rowtype;
  v_wrapper pg_catalog.pg_proc%rowtype;
  v_body text;
  v_patch record;
begin
  select * into v_proc from pg_catalog.pg_proc where oid=to_regprocedure('public.retailer_offer_sync_close_expired_approval_internal(jsonb)');
  select * into v_wrapper from pg_catalog.pg_proc where oid=to_regprocedure('public.close_expired_retailer_offer_sync_approval(jsonb)');
  if v_proc.oid is null or v_wrapper.oid is null
     or pg_catalog.pg_get_userbyid(v_proc.proowner)<>'postgres'
     or pg_catalog.pg_get_userbyid(v_wrapper.proowner)<>'postgres'
     or v_proc.prosecdef is distinct from true or v_wrapper.prosecdef is distinct from false
     or v_proc.proconfig is distinct from array['search_path=pg_catalog, public, pg_temp']
     or v_wrapper.proconfig is distinct from v_proc.proconfig
     or v_proc.proacl::text is distinct from '{postgres=X/postgres,retailer_catalogue_production_approver=X/postgres}'
     or v_wrapper.proacl::text is distinct from v_proc.proacl::text
     or encode(pg_catalog.sha256(convert_to(replace(v_wrapper.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')
       is distinct from '053dfa3f55a92cf6de8835fa880600d75656f40f536b240e32ee1d4452c84efb' then
    raise exception 'Control close wrapper, owner or access contract drifted';
  end if;

  v_body:=replace(v_proc.prosrc,E'\r\n',E'\n');
  if encode(pg_catalog.sha256(convert_to(v_body,'UTF8')),'hex')<>'35977d1adeb271929097dae9056ac15106a10fdf9512cf713959b11f51cb7914' then
    raise exception 'Control close input function fingerprint mismatch';
  end if;
  for v_patch in select * from (values
    (1,$before$  v_audit jsonb;$before$,$after$  v_audit jsonb;
  v_unapproved_suffix boolean:=p_request->>'kind'='EXPIRED_PARTIAL_UNAPPROVED_SUFFIX';
  v_close_event text;
  v_parent_deadline timestamptz;$after$),
    (2,$before$p_request->>'kind'='NEVER_APPROVED_PLANNED_SEQUENTIAL_PLAN'$before$,$after$(p_request->>'kind'='NEVER_APPROVED_PLANNED_SEQUENTIAL_PLAN' or v_unapproved_suffix)$after$),
    (3,$before$       or v_parent.approval_id is not null or v_parent.approved_by is not null or v_parent.approved_at is not null
       or v_parent.approval_expires_at is not null or v_parent.approval_consumed_at is not null
       or v_parent.status not in ('PLANNED','SUPERSEDED') then
      perform public.retailer_catalogue_raise('RSBI_REPLAY_BLOCKED','Parent is not an exact never-approved tree');
    end if;
    if ((v_parent.plan_json->>'expires_at')::timestamptz=(p_request->>'expected_parent_expires_at')::timestamptz
        and (v_parent.plan_json->>'expires_at')::timestamptz<=clock_timestamp()) is not true then
      perform public.retailer_catalogue_raise('RSBI_SOURCE_STALE','Original registration deadline has not elapsed or drifted');
    end if;
$before$,$after$       or (case when v_unapproved_suffix then
         v_parent.approval_id is null or v_parent.approved_by is null or v_parent.approved_at is null
         or v_parent.approval_expires_at is null or v_parent.approval_consumed_at is null
         or v_parent.status not in ('PARTIALLY_APPLIED','SUPERSEDED')
       else
         v_parent.approval_id is not null or v_parent.approved_by is not null or v_parent.approved_at is not null
         or v_parent.approval_expires_at is not null or v_parent.approval_consumed_at is not null
         or v_parent.status not in ('PLANNED','SUPERSEDED')
       end) then
      perform public.retailer_catalogue_raise('RSBI_REPLAY_BLOCKED','Parent is not an exact unapproved control tree');
    end if;
    v_parent_deadline:=case when v_unapproved_suffix then v_parent.approval_expires_at
      else (v_parent.plan_json->>'expires_at')::timestamptz end;
    if (v_parent_deadline=(p_request->>'expected_parent_expires_at')::timestamptz
        and v_parent_deadline<=clock_timestamp()) is not true then
      perform public.retailer_catalogue_raise('RSBI_SOURCE_STALE','Control deadline has not elapsed or drifted');
    end if;
    select count(*) into v_applied_children from public.retailer_catalogue_child_plans
      where parent_plan_id=v_parent.id and status='APPLIED';
    if v_unapproved_suffix is distinct from (v_applied_children>0) or v_applied_children>=v_child_count then
      perform public.retailer_catalogue_raise('RSBI_PARTIAL_BATCH_STATE','Control tree has no matching unapproved suffix');
    end if;
    v_close_event:=case when v_unapproved_suffix then 'EXPIRED_PARTIAL_UNAPPROVED_SUFFIX_SUPERSEDED'
      else 'NEVER_APPROVED_PLANNED_TREE_SUPERSEDED' end;
$after$),
    (4,$before$           c.status is distinct from v_parent.status
           or c.approval_id is not null or c.approved_at is not null
           or c.approval_expires_at is not null or c.approval_consumed_at is not null$before$,$after$           (case when c.batch_index<v_applied_children then
              c.status<>'APPLIED' or c.approval_id is null or c.approved_at is null
              or c.approval_expires_at is null or c.approval_consumed_at is null
            else
              c.status is distinct from case when v_parent.status='SUPERSEDED' then 'SUPERSEDED' else 'PLANNED' end
              or c.approval_id is not null or c.approved_at is not null
              or c.approval_expires_at is not null or c.approval_consumed_at is not null
            end)$after$),
    (5,$before$    if exists(select 1 from public.retailer_offer_sync_batch_approvals a join public.retailer_catalogue_child_plans c on c.id=a.child_plan_id where c.parent_plan_id=v_parent.id)
       or exists(select 1 from public.approved_import_plans a join public.retailer_catalogue_child_plans c on c.child_plan_fingerprint=a.artifact_sha256 where c.parent_plan_id=v_parent.id and a.source='retailer_offer_mixed_batch')
       or exists(select 1 from public.retailer_catalogue_apply_runs r where r.parent_plan_id=v_parent.id or r.child_plan_id in (select id from public.retailer_catalogue_child_plans where parent_plan_id=v_parent.id))
       or exists(select 1 from public.retailer_catalogue_production_recovery_manifests m where m.child_plan_id in (select id from public.retailer_catalogue_child_plans where parent_plan_id=v_parent.id))
       or exists(select 1 from public.retailer_catalogue_production_recovery_approvals a join public.retailer_catalogue_production_recovery_manifests m on m.id=a.recovery_manifest_id where m.child_plan_id in (select id from public.retailer_catalogue_child_plans where parent_plan_id=v_parent.id))
       or exists(select 1 from public.retailer_catalogue_production_recovery_audit a join public.retailer_catalogue_production_recovery_manifests m on m.id=a.recovery_manifest_id where m.child_plan_id in (select id from public.retailer_catalogue_child_plans where parent_plan_id=v_parent.id)) then
      perform public.retailer_catalogue_raise('RSBI_REPLAY_BLOCKED','Approval, apply or recovery evidence exists for never-approved tree');
    end if;
$before$,$after$    -- Require consumed evidence for each applied child and a clean unapproved suffix.
    if exists (
      select 1 from public.retailer_catalogue_child_plans c where c.parent_plan_id=v_parent.id and (
        (select count(*) from public.retailer_offer_sync_batch_approvals a where a.child_plan_id=c.id)
          <>case when c.status='APPLIED' then 1 else 0 end
        or (select count(*) from public.approved_import_plans a
            where a.artifact_sha256=c.child_plan_fingerprint and a.source='retailer_offer_mixed_batch')
          <>case when c.status='APPLIED' then jsonb_array_length(c.plan_json->'rows') else 0 end
        or (select count(*) from public.retailer_catalogue_apply_runs r where r.child_plan_id=c.id)
          <>case when c.status='APPLIED' then 1 else 0 end
        or (select count(*) from public.retailer_catalogue_production_recovery_manifests m where m.child_plan_id=c.id)
          <>case when c.status='APPLIED' then 1 else 0 end
        or (c.status='APPLIED' and (
          not exists(select 1 from public.retailer_offer_sync_batch_approvals a
            where a.child_plan_id=c.id and a.artifact_fingerprint=c.child_plan_fingerprint
              and a.consumed_at is not null and a.closed_at is null and a.result->>'status'='APPLIED')
          or exists(select 1 from public.approved_import_plans a
            where a.artifact_sha256=c.child_plan_fingerprint and a.source='retailer_offer_mixed_batch'
              and (a.status<>'consumed' or a.consumed_at is null))
          or not exists(select 1 from public.retailer_catalogue_production_recovery_manifests m
            join public.retailer_catalogue_apply_runs r on r.id=m.apply_run_id
            where m.child_plan_id=c.id and m.status='READY' and r.child_plan_id=c.id and r.parent_plan_id=v_parent.id
              and r.run_type='APPLY' and r.status='SUCCEEDED')
        ))
      )
    ) or (select count(*) from public.retailer_catalogue_apply_runs r where r.parent_plan_id=v_parent.id)<>v_applied_children
       or exists(select 1 from public.retailer_catalogue_production_recovery_approvals a join public.retailer_catalogue_production_recovery_manifests m on m.id=a.recovery_manifest_id where m.child_plan_id in (select id from public.retailer_catalogue_child_plans where parent_plan_id=v_parent.id))
       or exists(select 1 from public.retailer_catalogue_production_recovery_audit a join public.retailer_catalogue_production_recovery_manifests m on m.id=a.recovery_manifest_id where m.child_plan_id in (select id from public.retailer_catalogue_child_plans where parent_plan_id=v_parent.id)) then
      perform public.retailer_catalogue_raise('RSBI_REPLAY_BLOCKED','Applied prefix or unapproved suffix evidence does not match');
    end if;
$after$),
    (6,$before$v_audit->>'event'='NEVER_APPROVED_PLANNED_TREE_SUPERSEDED'$before$,$after$v_audit->>'event'=v_close_event$after$),
    (7,$before$c.parent_plan_id=v_parent.id and c.audit_log->-1 is distinct from v_audit$before$,$after$c.parent_plan_id=v_parent.id and c.status='SUPERSEDED' and c.audit_log->-1 is distinct from v_audit$after$),
    (8,$before$      'preserved_applied_child_count',0,'closed_child_count',v_child_count,'approval_closed',false,
      'control_writes',v_child_count+1,'business_writes',0,'price_history_writes',0);
    v_audit:=jsonb_build_object('event','NEVER_APPROVED_PLANNED_TREE_SUPERSEDED',$before$,$after$      'preserved_applied_child_count',v_applied_children,'closed_child_count',v_child_count-v_applied_children,
      'approval_closed',false,'control_writes',v_child_count-v_applied_children+1,'business_writes',0,'price_history_writes',0);
    v_audit:=jsonb_build_object('event',v_close_event,$after$),
    (9,$before$    if v_rows<>v_child_count then perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Planned child close count mismatch'); end if;$before$,$after$    if v_rows<>v_child_count-v_applied_children then perform public.retailer_catalogue_raise('RSBI_EXPECTED_STATE_MISMATCH','Planned child close count mismatch'); end if;$after$),
    (10,$before$      audit_log=audit_log||jsonb_build_array(v_audit) where id=v_parent.id and status='PLANNED';$before$,$after$      audit_log=audit_log||jsonb_build_array(v_audit) where id=v_parent.id and status in ('PLANNED','PARTIALLY_APPLIED');$after$)
  ) patches(step,anchor,replacement) order by step loop
    if strpos(v_body,v_patch.anchor)=0 then
      raise exception 'Control close source anchor missing at step %',v_patch.step;
    end if;
    v_body:=replace(v_body,v_patch.anchor,v_patch.replacement);
  end loop;
  if encode(pg_catalog.sha256(convert_to(v_body,'UTF8')),'hex')<>'c0f3212e4e48f2c0379e385ee21baa92fb99ff0443ec6356014d007bb96d0df9' then
    raise exception 'Control close output function fingerprint mismatch';
  end if;
  execute 'create or replace function public.retailer_offer_sync_close_expired_approval_internal(p_request jsonb)
    returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public,pg_temp as '
    ||quote_literal(v_body);
end
$migration$;

commit;
