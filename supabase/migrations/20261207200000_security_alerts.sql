-- Free-tier security alerting: anomalies are detected by pg_cron and surfaced in
-- the admin console. No paid monitoring or log drain is required.
create table if not exists private.security_alerts(
 id bigint generated always as identity primary key,
 kind text not null,
 actor_id uuid,
 detail text not null,
 occurrences integer not null default 1,
 occurred_at timestamptz not null default now()
);
create index if not exists security_alerts_occurred_idx on private.security_alerts(occurred_at desc);
revoke all on private.security_alerts from public,anon,authenticated;

create or replace function private.scan_security_alerts() returns void
language plpgsql security definer set search_path='' as $$
declare admins integer;
begin
 insert into private.security_alerts(kind,actor_id,detail,occurrences)
 select 'heavy_fetch',a.user_id,'Attempts started in the last hour: '||count(*),count(*)
 from public.attempts a
 where a.started_at>now()-interval '1 hour'
  and not exists(select 1 from private.security_alerts x where x.kind='heavy_fetch' and x.actor_id=a.user_id and x.occurred_at>now()-interval '6 hours')
 group by a.user_id having count(*)>=10;

 insert into private.security_alerts(kind,actor_id,detail,occurrences)
 select 'otp_burst',s.actor_id,'OTP requests in the last hour: '||count(*),count(*)
 from private.security_audit s
 where s.event='otp_requested' and s.actor_id is not null and s.occurred_at>now()-interval '1 hour'
  and not exists(select 1 from private.security_alerts x where x.kind='otp_burst' and x.actor_id=s.actor_id and x.occurred_at>now()-interval '6 hours')
 group by s.actor_id having count(*)>=10;

 insert into private.security_alerts(kind,actor_id,detail,occurrences)
 select 'rate_limit',s.actor_id,'Rate limit warnings in the last hour: '||count(*),count(*)
 from private.security_audit s
 where s.event='rate_limit_near' and s.actor_id is not null and s.occurred_at>now()-interval '1 hour'
  and not exists(select 1 from private.security_alerts x where x.kind='rate_limit' and x.actor_id=s.actor_id and x.occurred_at>now()-interval '6 hours')
 group by s.actor_id having count(*)>=3;

 select count(*) into admins from public.profiles where is_admin and not is_banned;
 if admins<>1 and not exists(select 1 from private.security_alerts where kind='admin_count' and occurred_at>now()-interval '1 day') then
  insert into private.security_alerts(kind,detail) values('admin_count','Active administrators: '||admins);
 end if;
end $$;
revoke all on function private.scan_security_alerts() from public,anon,authenticated;

create or replace function private.prune_security_data() returns void
language plpgsql security definer set search_path='' as $$
begin
 delete from private.security_usage where window_start<now()-interval '2 days';
 delete from private.security_ip_usage where window_start<now()-interval '2 days';
 delete from private.security_audit where occurred_at<now()-interval '180 days';
 delete from private.security_alerts where occurred_at<now()-interval '90 days';
end $$;
revoke all on function private.prune_security_data() from public,anon,authenticated;

create or replace function private.security_alerts_feed() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform private.require_admin();
 return coalesce((
  select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'actor_id',actor_id,'detail',detail,'occurrences',occurrences,'occurred_at',occurred_at) order by occurred_at desc)
  from (select * from private.security_alerts where occurred_at>now()-interval '7 days' order by occurred_at desc limit 20) x
 ),'[]'::jsonb);
end $$;
revoke all on function private.security_alerts_feed() from public,anon,authenticated;

create or replace function public.get_security_alerts() returns jsonb
language sql security invoker set search_path='' as $$ select private.security_alerts_feed() $$;
revoke all on function public.get_security_alerts() from public,anon,authenticated;
grant execute on function public.get_security_alerts() to authenticated;

do $$ begin
 if not exists(select 1 from cron.job where jobname='scan-security-alerts') then
  perform cron.schedule('scan-security-alerts','*/15 * * * *','select private.scan_security_alerts()');
 end if;
end $$;
