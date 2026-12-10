-- Existing statistics only. Save at B0, B0+24h/T0, T0+24h and T0+72h.
-- No reset, EXPLAIN ANALYZE, business-table scan, filesystem read or scheduler.
BEGIN READ ONLY;
SET LOCAL statement_timeout='5s';
SET LOCAL lock_timeout='1s';
SELECT jsonb_build_object(
  'observed_at',clock_timestamp(),
  'server_version',current_setting('server_version'),
  'block_size',current_setting('block_size')::integer,
  'io_timing_enabled',current_setting('track_io_timing'),
  'statement_tracking',current_setting('pg_stat_statements.track'),
  'statements_info',(SELECT to_jsonb(i) FROM pg_stat_statements_info i),
  'statements',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.queryid,x.userid),'[]'::jsonb) FROM (
    SELECT dbid::text,userid::text,queryid::text,calls,total_exec_time,rows,
      shared_blks_hit,shared_blks_read,temp_blks_read,temp_blks_written,
      wal_bytes
    FROM pg_stat_statements
    WHERE dbid=(SELECT oid FROM pg_database WHERE datname=current_database())
      AND queryid IN (-5618593397542410422,5279357640702285466,1304884893573281302)
  ) x),
  'database',(SELECT jsonb_build_object('stats_reset',stats_reset,'connections',numbackends,
    'blocks_read',blks_read,'blocks_hit',blks_hit,'temp_files',temp_files,'temp_bytes',temp_bytes,
    'read_ms',blk_read_time,'write_ms',blk_write_time)
    FROM pg_stat_database WHERE datname=current_database()),
  'wal',(SELECT jsonb_build_object('stats_reset',stats_reset,'wal_bytes',wal_bytes,
    'wal_records',wal_records,'wal_buffers_full',wal_buffers_full) FROM pg_stat_wal),
  'tables',(SELECT jsonb_agg(to_jsonb(x)) FROM (
    SELECT relname,heap_blks_read,heap_blks_hit,idx_blks_read,idx_blks_hit,toast_blks_read,toast_blks_hit
    FROM pg_statio_user_tables WHERE schemaname='public'
      AND relname IN ('approved_import_plans','product_match_review_queue')
  ) x),
  'index',(SELECT jsonb_build_object('definition',pg_get_indexdef(i.indexrelid),
    'valid',i.indisvalid,'ready',i.indisready,'live',i.indislive,
    'bytes',pg_relation_size(i.indexrelid),'scans',s.idx_scan,
    'tuples_read',s.idx_tup_read,'tuples_fetched',s.idx_tup_fetch)
    FROM pg_index i LEFT JOIN pg_stat_all_indexes s ON s.indexrelid=i.indexrelid
    WHERE i.indexrelid=to_regclass('public.approved_import_plans_retailer_id_id_idx')),
  'reader',(SELECT jsonb_build_object('body_md5',md5(prosrc),'owner',pg_get_userbyid(proowner),
    'acl',proacl,'config',proconfig,'volatility',provolatile,'definer',prosecdef)
    FROM pg_proc WHERE oid='public.read_automation_review_queue_page_v1(jsonb)'::regprocedure),
  'activity',(SELECT jsonb_build_object('other_active',count(*) FILTER(WHERE state='active'),
    'io_wait',count(*) FILTER(WHERE wait_event_type='IO'),
    'old_transactions',count(*) FILTER(WHERE xact_start<now()-interval '60 seconds'))
    FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()),
  'waiting_locks',(SELECT count(*) FROM pg_locks WHERE NOT granted),
  'index_builds',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) FROM pg_stat_progress_create_index p)
);
COMMIT;
