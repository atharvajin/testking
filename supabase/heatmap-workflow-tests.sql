begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('97000000-0000-4000-8000-000000000001','heatmap-admin@example.invalid','{}'),
 ('97000000-0000-4000-8000-000000000002','heatmap-student@example.invalid','{}');
update public.profiles set is_admin=true where id='97000000-0000-4000-8000-000000000001';
insert into telemetry.click_heatmap_daily values(current_date-40,'/','desktop',0,0,1);
set local role anon;
select public.record_heatmap_clicks('97000000-0000-4000-8000-000000000003','/exams','mobile','[{"x":1,"y":2},{"x":1,"y":2},{"x":3,"y":4}]');
do $$ begin
  begin perform * from telemetry.click_heatmap_daily; raise exception 'Anonymous reads must fail'; exception when insufficient_privilege then null; end;
  begin perform public.get_admin_heatmaps(); raise exception 'Anonymous admin RPC must fail'; exception when insufficient_privilege then null; end;
  begin perform public.record_heatmap_clicks('97000000-0000-4000-8000-000000000003','/results/private','mobile','[{"x":1,"y":2}]'); raise exception 'Private route accepted'; exception when raise_exception then if sqlerrm='Private route accepted' then raise; end if; end;
  begin perform public.record_heatmap_clicks('97000000-0000-4000-8000-000000000003','/','mobile','[{"x":20,"y":2}]'); raise exception 'Invalid point accepted'; exception when raise_exception then if sqlerrm='Invalid point accepted' then raise; end if; end;
  begin perform public.record_heatmap_clicks('97000000-0000-4000-8000-000000000003','/','mobile','[{"x":1,"y":2,"answer":"private"}]'); raise exception 'Extra data accepted'; exception when raise_exception then if sqlerrm='Extra data accepted' then raise; end if; end;
end $$;
reset role;
do $$ begin
 if exists(select 1 from telemetry.click_heatmap_daily where day<current_date-29) then raise exception 'Retention cleanup failed'; end if;
 if (select sum(clicks) from telemetry.click_heatmap_daily where path='/exams' and device='mobile')<>3 then raise exception 'Click aggregation failed'; end if;
end $$;
update telemetry.heatmap_ingest_limits set accepted=300 where session_id='97000000-0000-4000-8000-000000000003';
set local role anon;
do $$ begin
 begin perform public.record_heatmap_clicks('97000000-0000-4000-8000-000000000003','/exams','mobile','[{"x":1,"y":2}]'); raise exception 'Limit failed'; exception when check_violation then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000002"}',true);
do $$ begin
 begin perform public.get_admin_heatmaps(); raise exception 'Student accessed heatmaps'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000001"}',true);
do $$ declare result jsonb; begin
 result:=public.get_admin_heatmaps('/exams','mobile',7);
 if jsonb_array_length(result->'cells')<>2 or not (result->'pages' @> '[{"path":"/exams","clicks":3}]') then raise exception 'Admin aggregates failed'; end if;
 if jsonb_array_length(public.get_admin_heatmaps('/exams','desktop',7)->'cells')<>0 then raise exception 'Devices mixed'; end if;
end $$;
reset role;
rollback;
select 'Heatmap checks passed: anonymous writes, aggregate counts, privacy validation, rate limits, retention and admin-only reads.' as result;
