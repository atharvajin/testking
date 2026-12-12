-- Campaign labels accompany accepted heatmap visits; never account identities.
alter table telemetry.hm_visits add column if not exists campaign_counted boolean not null default false;
create table if not exists telemetry.campaign_daily (
 day date not null,source text not null,medium text not null,campaign text not null,visits bigint not null default 0,
 primary key(day,source,medium,campaign),
 check(source in ('google','bing','instagram','facebook','whatsapp','telegram','youtube','linkedin','newsletter','other')),
 check(medium in ('organic','social','email','referral','cpc','paid','display','other')),
 check(campaign='' or (campaign ~ '^[a-z][a-z0-9_-]{0,63}$' and campaign !~ '[a-f0-9]{24}' and campaign !~ '^https?[_-]'))
);
alter table telemetry.campaign_daily enable row level security;
revoke all on telemetry.campaign_daily from public,anon,authenticated;
do $$begin
 if to_regprocedure('telemetry.ingest_heatmap_core(jsonb,text)') is null then
  alter function telemetry.ingest_heatmap(jsonb,text) rename to ingest_heatmap_core;
 end if;
end$$;
revoke all on function telemetry.ingest_heatmap_core(jsonb,text) from public,anon,authenticated;
create or replace function telemetry.ingest_heatmap(p_batch jsonb,p_network text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;c jsonb:=p_batch->'campaign';visit_day date;
begin
 if p_batch ? 'campaign' then
  if jsonb_typeof(c) is distinct from 'object' or not(c ?& array['source','medium','campaign'])
   or (select count(*) from jsonb_object_keys(c))<>3
   or jsonb_typeof(c->'source') is distinct from 'string' or jsonb_typeof(c->'medium') is distinct from 'string' or jsonb_typeof(c->'campaign') is distinct from 'string'
   or c->>'source' not in ('google','bing','instagram','facebook','whatsapp','telegram','youtube','linkedin','newsletter','other')
   or c->>'medium' not in ('organic','social','email','referral','cpc','paid','display','other')
   or not(c->>'campaign'='' or (c->>'campaign' ~ '^[a-z][a-z0-9_-]{0,63}$' and c->>'campaign' !~ '[a-f0-9]{24}' and c->>'campaign' !~ '^https?[_-]')) then raise exception 'Invalid campaign';end if;
 end if;
 result:=telemetry.ingest_heatmap_core(p_batch-'campaign',p_network);
 if coalesce((result->>'ok')::boolean,false) and c is not null then
  update telemetry.hm_visits set campaign_counted=true where id=(p_batch->>'visit')::uuid and not campaign_counted returning day into visit_day;
  if visit_day is not null then
   insert into telemetry.campaign_daily as d(day,source,medium,campaign,visits) values(visit_day,c->>'source',c->>'medium',c->>'campaign',1)
   on conflict(day,source,medium,campaign) do update set visits=d.visits+1;
  end if;
 end if;
 return result;
end$$;
create or replace function public.ingest_heatmap(p_batch jsonb,p_network text) returns jsonb language sql security invoker set search_path='' as $$select telemetry.ingest_heatmap(p_batch,p_network)$$;
revoke all on function telemetry.ingest_heatmap(jsonb,text),public.ingest_heatmap(jsonb,text) from public,anon,authenticated;
grant execute on function telemetry.ingest_heatmap(jsonb,text),public.ingest_heatmap(jsonb,text) to anon,authenticated;
create or replace function public.campaign_summary(p_days integer default 7) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform private.require_admin();
 if p_days is null or p_days not in (1,7,30) then raise exception 'Invalid period';end if;
 return coalesce((select jsonb_agg(to_jsonb(r)) from (select source,medium,campaign,sum(visits)::bigint as visits from telemetry.campaign_daily where day>=(now() at time zone 'Asia/Kolkata')::date-(p_days-1) group by source,medium,campaign order by sum(visits) desc,source,medium,campaign limit 30)r),'[]'::jsonb);
end$$;
revoke all on function public.campaign_summary(integer) from public,anon,authenticated;
grant execute on function public.campaign_summary(integer) to authenticated;
create or replace function telemetry.prune_campaigns() returns void language sql security definer set search_path='' as $$delete from telemetry.campaign_daily where day<(now() at time zone 'Asia/Kolkata')::date-29$$;
revoke all on function telemetry.prune_campaigns() from public,anon,authenticated;
select cron.schedule('prune-campaign-summaries','27 3 * * *','select telemetry.prune_campaigns()');
