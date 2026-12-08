create table telemetry.hm_visits (
 id uuid primary key, day date not null default (now() at time zone 'Asia/Kolkata')::date, path text not null, version text not null,
 width integer not null, depth integer not null default 0, duration integer not null default 0,
 exited boolean not null default false, batches integer not null default 0, clicks integer not null default 0
);
create table telemetry.hm_receipts (visit uuid not null references telemetry.hm_visits(id) on delete cascade, seq integer not null, primary key(visit,seq));
create table telemetry.hm_pages (
 day date not null, path text not null, version text not null, width integer not null,
 views bigint not null default 0, clicks bigint not null default 0, exits bigint not null default 0,
 duration bigint not null default 0, last_seen timestamptz not null default clock_timestamp(),
 primary key(day,path,version,width)
);
create table telemetry.hm_clicks (
 day date not null, path text not null, version text not null, width integer not null,
 x integer not null, y integer not null, selector text not null, rx integer not null, ry integer not null,
 fixed boolean not null, label text not null, clicks bigint not null default 1,
 primary key(day,path,version,width,x,y,selector,rx,ry,fixed,label)
);
create table telemetry.hm_scroll (
 day date not null, path text not null, version text not null, width integer not null,
 depth integer not null, views bigint not null default 0, primary key(day,path,version,width,depth)
);
create table telemetry.hm_limits (minute timestamptz not null, network text not null, requests integer not null default 1, primary key(minute,network));
create table telemetry.hm_health (
 singleton boolean primary key default true check(singleton), accepted bigint not null default 0,
 rejected bigint not null default 0, failures bigint not null default 0, retries bigint not null default 0,
 last_success timestamptz, last_failure timestamptz, last_error text
);
insert into telemetry.hm_health(singleton) values(true);
alter table telemetry.hm_visits enable row level security;
alter table telemetry.hm_receipts enable row level security;
alter table telemetry.hm_pages enable row level security;
alter table telemetry.hm_clicks enable row level security;
alter table telemetry.hm_scroll enable row level security;
alter table telemetry.hm_limits enable row level security;
alter table telemetry.hm_health enable row level security;
revoke all on telemetry.hm_visits,telemetry.hm_receipts,telemetry.hm_pages,telemetry.hm_clicks,telemetry.hm_scroll,telemetry.hm_limits,telemetry.hm_health from public,anon,authenticated;

create function telemetry.ingest_heatmap(p_batch jsonb,p_network text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b record; v telemetry.hm_visits; p jsonb; n integer; used integer; fresh boolean:=false; minute timestamptz:=date_trunc('minute',clock_timestamp());
begin
 if p_network is null or p_network !~ '^[a-f0-9]{64}$' or jsonb_typeof(p_batch) is distinct from 'object' then raise exception 'Invalid batch';end if;
 insert into telemetry.hm_limits values(minute,'global',1) on conflict on constraint hm_limits_pkey do update set requests=telemetry.hm_limits.requests+1 returning requests into used;
 if used>1500 then
  update telemetry.hm_health set rejected=rejected+1,last_failure=clock_timestamp(),last_error='Site ingestion rate limit';return jsonb_build_object('ok',false,'error','rate_limit');
 end if;
 insert into telemetry.hm_limits values(minute,p_network,1) on conflict on constraint hm_limits_pkey do update set requests=telemetry.hm_limits.requests+1 returning requests into used;
 if used>120 then
  update telemetry.hm_health set rejected=rejected+1,last_failure=clock_timestamp(),last_error='Network ingestion rate limit';return jsonb_build_object('ok',false,'error','rate_limit');
 end if;
 select * into b from jsonb_to_record(p_batch) as x(visit uuid,seq integer,path text,version text,width integer,height integer,depth integer,duration integer,exit boolean,failures integer,points jsonb);
 if b.visit is null or b.seq is null or b.seq not between 1 and 200 or b.path is null or length(b.path)>100 or b.version is null or b.version !~ '^[a-zA-Z0-9._-]{1,64}$'
  or b.width is null or b.width not in (360,400,768,1024,1280,1440,1920,2560) or b.height is null or b.height not between 1 and 100000
  or b.depth is null or b.depth not between 0 and 100 or b.duration is null or b.duration not between 0 and 7200000 or b.exit is null
  or b.failures is null or b.failures not between 0 and 3 or jsonb_typeof(b.points) is distinct from 'array' then raise exception 'Invalid batch';end if;
 if b.path not in ('/','/exams') then
  if b.path ~ '^/exams/[a-z0-9-]{1,80}$' then
   if not exists(select 1 from public.exams where slug=split_part(b.path,'/',3)) then raise exception 'Unknown page';end if;
  elsif b.path ~ '^/tests/[a-z0-9-]{1,80}$' then
   if not exists(select 1 from public.tests where slug=split_part(b.path,'/',3) and owner_id is null and kind<>'personalized' and status='live') then raise exception 'Unknown page';end if;
  else raise exception 'Private page';end if;
 end if;
 n:=jsonb_array_length(b.points);if n>25 then raise exception 'Too many points';end if;
 for p in select value from jsonb_array_elements(b.points) loop
  if jsonb_typeof(p) is distinct from 'object' or (p->>'x')::integer not between 0 and 10000 or (p->>'y')::integer not between 0 and 10000
   or (p->>'rx')::integer not between 0 and 10000 or (p->>'ry')::integer not between 0 and 10000
   or jsonb_typeof(p->'fixed') is distinct from 'boolean' or coalesce(p->>'selector','') !~ '^[a-z][a-z0-9-]*(:nth-of-type\([1-9][0-9]{0,2}\))?(>[a-z][a-z0-9-]*(:nth-of-type\([1-9][0-9]{0,2}\))?){0,7}$'
   or length(p->>'selector')>300 or coalesce(p->>'label','') !~ '^[a-zA-Z0-9 /·_-]{1,80}$'
   or not(p ?& array['x','y','rx','ry','fixed','selector','label']) then raise exception 'Invalid point';end if;
 end loop;
 insert into telemetry.hm_visits(id,path,version,width) values(b.visit,b.path,b.version,b.width) on conflict do nothing returning true into fresh;
 fresh:=coalesce(fresh,false);
 select * into v from telemetry.hm_visits where id=b.visit for update;
 if v.day<(now() at time zone 'Asia/Kolkata')::date-1 or v.path<>b.path or v.version<>b.version or v.width<>b.width then raise exception 'Visit mismatch';end if;
 if exists(select 1 from telemetry.hm_receipts where visit=b.visit and seq=b.seq) then return jsonb_build_object('ok',true,'duplicate',true);end if;
 if v.batches>=200 or v.clicks+n>500 then return jsonb_build_object('ok',false,'error','visit_limit');end if;
 insert into telemetry.hm_receipts values(b.visit,b.seq);
 insert into telemetry.hm_pages(day,path,version,width,views) values(v.day,b.path,b.version,b.width,case when fresh then 1 else 0 end)
  on conflict on constraint hm_pages_pkey do update set views=telemetry.hm_pages.views+excluded.views;
 update telemetry.hm_pages set clicks=clicks+n,exits=exits+case when b.exit and not v.exited then 1 else 0 end,
  duration=duration+greatest(0,b.duration-v.duration),last_seen=clock_timestamp()
  where day=v.day and path=b.path and version=b.version and width=b.width;
 if fresh or b.depth>v.depth then
  if not fresh then update telemetry.hm_scroll set views=views-1 where day=v.day and path=b.path and version=b.version and width=b.width and depth=v.depth;end if;
  insert into telemetry.hm_scroll values(v.day,b.path,b.version,b.width,greatest(v.depth,b.depth),1)
   on conflict on constraint hm_scroll_pkey do update set views=telemetry.hm_scroll.views+1;
 end if;
 insert into telemetry.hm_clicks(day,path,version,width,x,y,selector,rx,ry,fixed,label,clicks)
  select v.day,b.path,b.version,b.width,(point_json->>'x')::integer,(point_json->>'y')::integer,point_json->>'selector',(point_json->>'rx')::integer,(point_json->>'ry')::integer,(point_json->>'fixed')::boolean,point_json->>'label',count(*)
  from jsonb_array_elements(b.points) as item(point_json) group by point_json
  on conflict on constraint hm_clicks_pkey do update set clicks=telemetry.hm_clicks.clicks+excluded.clicks;
 update telemetry.hm_visits set batches=batches+1,clicks=clicks+n,depth=greatest(depth,b.depth),duration=greatest(duration,b.duration),exited=exited or b.exit where id=b.visit;
 update telemetry.hm_health set accepted=accepted+1,retries=retries+b.failures,last_success=clock_timestamp();
 return jsonb_build_object('ok',true);
end $$;
create function public.ingest_heatmap(p_batch jsonb,p_network text) returns jsonb language sql security invoker set search_path='' as $$select telemetry.ingest_heatmap(p_batch,p_network)$$;
revoke all on function telemetry.ingest_heatmap(jsonb,text),public.ingest_heatmap(jsonb,text) from public,anon,authenticated;
grant execute on function telemetry.ingest_heatmap(jsonb,text),public.ingest_heatmap(jsonb,text) to anon,authenticated;

create function telemetry.note_heatmap_failure(p_network text,p_code text) returns void language plpgsql security definer set search_path='' as $$
declare used integer; minute timestamptz:=date_trunc('minute',clock_timestamp());
begin
 if p_network is null or p_network !~ '^[a-f0-9]{64}$' or p_code not in('invalid_request','invalid_batch','too_large','collection_unavailable') then return;end if;
 insert into telemetry.hm_limits values(minute,'failure-global',1) on conflict on constraint hm_limits_pkey do update set requests=telemetry.hm_limits.requests+1 returning requests into used;
 if used>200 then return;end if;
 insert into telemetry.hm_limits values(minute,p_network||':failure',1) on conflict on constraint hm_limits_pkey do update set requests=telemetry.hm_limits.requests+1 returning requests into used;
 if used>20 then return;end if;
 update telemetry.hm_health set failures=failures+1,last_failure=clock_timestamp(),last_error=p_code;
end $$;
create function public.note_heatmap_failure(p_network text,p_code text) returns void language sql security invoker set search_path='' as $$select telemetry.note_heatmap_failure(p_network,p_code)$$;
revoke all on function telemetry.note_heatmap_failure(text,text),public.note_heatmap_failure(text,text) from public,anon,authenticated;
grant execute on function telemetry.note_heatmap_failure(text,text),public.note_heatmap_failure(text,text) to anon,authenticated;

create function telemetry.heatmap_report(p_path text,p_version text,p_width integer,p_days integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb; since date:=(now() at time zone 'Asia/Kolkata')::date-(p_days-1);
begin
 perform private.require_admin();
 if p_days is null or p_days not in(1,7,30) or p_width is null or p_width not in(360,400,768,1024,1280,1440,1920,2560) or p_path is null or length(p_path)>100 or p_version is null or length(p_version)>64 then raise exception 'Invalid filters';end if;
 select jsonb_build_object(
  'pages',(select coalesce(jsonb_agg(to_jsonb(r) order by last_seen desc),'[]') from (select path,version,width,sum(views) views,sum(clicks) clicks,max(last_seen) last_seen from telemetry.hm_pages where day>=since group by path,version,width order by max(last_seen) desc limit 500) r),
  'clicks',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (select x,y,selector,rx,ry,fixed,label,sum(clicks) count from telemetry.hm_clicks where day>=since and path=p_path and version=p_version and width=p_width group by x,y,selector,rx,ry,fixed,label order by sum(clicks) desc limit 5000) r),
  'scroll',(select coalesce(jsonb_agg(to_jsonb(r) order by depth),'[]') from (select depth,sum(views) views from telemetry.hm_scroll where day>=since and path=p_path and version=p_version and width=p_width group by depth having sum(views)>0) r),
  'totals',(select jsonb_build_object('views',coalesce(sum(views),0),'clicks',coalesce(sum(clicks),0),'exits',coalesce(sum(exits),0),'duration',coalesce(sum(duration),0)) from telemetry.hm_pages where day>=since and path=p_path and version=p_version and width=p_width),
  'health',(select to_jsonb(h)-'singleton' from telemetry.hm_health h)
 ) into result;return result;
end $$;
create function public.heatmap_report(p_path text default '/',p_version text default '',p_width integer default 1440,p_days integer default 7) returns jsonb language sql security invoker set search_path='' as $$select telemetry.heatmap_report(p_path,p_version,p_width,p_days)$$;
revoke all on function telemetry.heatmap_report(text,text,integer,integer),public.heatmap_report(text,text,integer,integer) from public,anon,authenticated;
grant execute on function telemetry.heatmap_report(text,text,integer,integer),public.heatmap_report(text,text,integer,integer) to authenticated;

create function telemetry.prune_heatmaps() returns void language plpgsql security definer set search_path='' as $$begin
 delete from telemetry.hm_visits where day<(now() at time zone 'Asia/Kolkata')::date-1;
 delete from telemetry.hm_limits where minute<now()-interval '1 day';
 delete from telemetry.hm_pages where day<(now() at time zone 'Asia/Kolkata')::date-29;
 delete from telemetry.hm_clicks where day<(now() at time zone 'Asia/Kolkata')::date-29;
 delete from telemetry.hm_scroll where day<(now() at time zone 'Asia/Kolkata')::date-29;
end $$;
revoke all on function telemetry.prune_heatmaps() from public,anon,authenticated;
select cron.schedule('prune-first-party-heatmaps','17 3 * * *','select telemetry.prune_heatmaps()');
