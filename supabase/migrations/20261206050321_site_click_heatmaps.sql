create schema if not exists telemetry;
revoke all on schema telemetry from public;
grant usage on schema telemetry to anon,authenticated;

create table telemetry.click_heatmap_daily (
  day date not null default current_date,
  path text not null,
  device text not null check(device in ('mobile','tablet','desktop')),
  x smallint not null check(x between 0 and 19),
  y smallint not null check(y between 0 and 49),
  clicks bigint not null check(clicks>0),
  primary key(day,path,device,x,y)
);
create table telemetry.heatmap_ingest_limits (
  day date not null default current_date,
  session_id uuid not null,
  accepted integer not null check(accepted between 1 and 300),
  primary key(day,session_id)
);
alter table telemetry.click_heatmap_daily enable row level security;
alter table telemetry.heatmap_ingest_limits enable row level security;
revoke all on all tables in schema telemetry from public,anon,authenticated;

create function telemetry.record_clicks(p_session_id uuid,p_path text,p_device text,p_points jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare point jsonb; n integer; used integer;
begin
  if p_session_id is null or p_path is null or p_device is null or p_device not in ('mobile','tablet','desktop')
    or jsonb_typeof(p_points) is distinct from 'array' then raise exception 'Invalid heatmap batch.'; end if;
  n:=jsonb_array_length(p_points);
  if n<1 or n>25 then raise exception 'Invalid batch size.'; end if;
  if p_path not in ('/','/exams','/calendar','/planner','/dashboard') then
    if p_path ~ '^/exams/[a-z0-9-]{1,80}$' then
      if not exists(select 1 from public.exams where slug=split_part(p_path,'/',3)) then raise exception 'Unknown page.'; end if;
    elsif p_path ~ '^/tests/[a-z0-9-]{1,80}$' then
      if not exists(select 1 from public.tests where slug=split_part(p_path,'/',3) and owner_id is null and kind<>'personalized') then raise exception 'Unknown page.'; end if;
    else raise exception 'This page is not tracked.'; end if;
  end if;
  for point in select value from jsonb_array_elements(p_points) loop
    if jsonb_typeof(point) is distinct from 'object' or jsonb_typeof(point->'x') is distinct from 'number' or jsonb_typeof(point->'y') is distinct from 'number' then raise exception 'Invalid point.'; end if;
    if (select count(*) from jsonb_object_keys(point))<>2 or (point->>'x') !~ '^[0-9]+$' or (point->>'y') !~ '^[0-9]+$' then raise exception 'Invalid point.'; end if;
    if (point->>'x')::integer not between 0 and 19 or (point->>'y')::integer not between 0 and 49 then raise exception 'Point out of bounds.'; end if;
  end loop;
  delete from telemetry.click_heatmap_daily where day<current_date-29;
  delete from telemetry.heatmap_ingest_limits where day<current_date-29;
  insert into telemetry.heatmap_ingest_limits(day,session_id,accepted) values(current_date,p_session_id,n)
    on conflict(day,session_id) do update set accepted=telemetry.heatmap_ingest_limits.accepted+excluded.accepted returning accepted into used;
  insert into telemetry.click_heatmap_daily(day,path,device,x,y,clicks)
    select current_date,p_path,p_device,(value->>'x')::smallint,(value->>'y')::smallint,count(*) from jsonb_array_elements(p_points) group by value->>'x',value->>'y'
    on conflict(day,path,device,x,y) do update set clicks=telemetry.click_heatmap_daily.clicks+excluded.clicks;
end $$;
create function public.record_heatmap_clicks(p_session_id uuid,p_path text,p_device text,p_points jsonb)
returns void language sql security invoker set search_path='' as $$ select telemetry.record_clicks(p_session_id,p_path,p_device,p_points) $$;
revoke all on function telemetry.record_clicks(uuid,text,text,jsonb),public.record_heatmap_clicks(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function telemetry.record_clicks(uuid,text,text,jsonb),public.record_heatmap_clicks(uuid,text,text,jsonb) to anon,authenticated;

create function telemetry.admin_heatmaps(p_path text,p_device text,p_days integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare pages jsonb; cells jsonb;
begin
  perform private.require_admin();
  if p_days is null or p_days not in (1,7,30) or p_device is null or p_device not in ('mobile','tablet','desktop') or p_path is null or length(p_path)>100 then raise exception 'Invalid heatmap filters.'; end if;
  select coalesce(jsonb_agg(row order by row.clicks desc),'[]'::jsonb) into pages from (
    select path,sum(clicks) clicks from telemetry.click_heatmap_daily where day>=current_date-(p_days-1) and device=p_device group by path
  ) row;
  select coalesce(jsonb_agg(row),'[]'::jsonb) into cells from (
    select x,y,sum(clicks) clicks from telemetry.click_heatmap_daily where day>=current_date-(p_days-1) and device=p_device and path=p_path group by x,y
  ) row;
  return jsonb_build_object('pages',pages,'cells',cells);
end $$;
create function public.get_admin_heatmaps(p_path text default '/',p_device text default 'desktop',p_days integer default 7)
returns jsonb language sql security invoker set search_path='' as $$ select telemetry.admin_heatmaps(p_path,p_device,p_days) $$;
revoke all on function telemetry.admin_heatmaps(text,text,integer),public.get_admin_heatmaps(text,text,integer) from public,anon,authenticated;
grant execute on function telemetry.admin_heatmaps(text,text,integer),public.get_admin_heatmaps(text,text,integer) to authenticated;
