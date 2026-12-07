-- Follow-up to 20261207070024: pre-auth rate limits, durable consent records,
-- app-level audit events and scheduled retention.
create table if not exists private.security_ip_usage(
  ip_hash text not null,
  kind text not null,
  window_start timestamptz not null,
  count integer not null,
  primary key(ip_hash,kind,window_start)
);
alter table private.security_ip_usage enable row level security;
revoke all on private.security_ip_usage from public,anon,authenticated;

-- Callable before a user exists, so the server action hashes the caller address
-- and the limit is applied per address rather than per account.
create or replace function public.consume_auth_limit(p_kind text,p_ip_hash text) returns void
language plpgsql security definer set search_path='' as $$
declare cap integer;seconds integer;bucket timestamptz;n integer;
begin
 if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid request.';end if;
 case p_kind
  when 'login' then cap:=20;seconds:=60;
  when 'otp' then cap:=5;seconds:=600;
  when 'signup' then cap:=5;seconds:=3600;
  else raise exception 'Invalid request.';
 end case;
 bucket:=to_timestamp(floor(extract(epoch from clock_timestamp())/seconds)*seconds);
 insert into private.security_ip_usage as u(ip_hash,kind,window_start,count) values(p_ip_hash,p_kind,bucket,1)
 on conflict(ip_hash,kind,window_start) do update set count=u.count+1 where u.count<cap
 returning count into n;
 if n is null then
  insert into private.security_audit(actor_id,event,entity_table) values(null,'ip_rate_limited',p_kind);
  raise exception 'Too many attempts. Please wait and try again.' using errcode='P0001';
 end if;
end $$;
revoke all on function public.consume_auth_limit(text,text) from public;
grant execute on function public.consume_auth_limit(text,text) to anon,authenticated;

create table if not exists public.consent_records(
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 purpose text not null check (purpose in ('analytics','terms')),
 granted boolean not null,
 policy_version text not null check (policy_version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
 recorded_at timestamptz not null default clock_timestamp()
);
create index if not exists consent_records_user_time on public.consent_records(user_id,purpose,recorded_at desc);
alter table public.consent_records enable row level security;
revoke all on public.consent_records from public,anon,authenticated;
grant select on public.consent_records to authenticated;
drop policy if exists consent_own_read on public.consent_records;
create policy consent_own_read on public.consent_records for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists active_session_required on public.consent_records;
create policy active_session_required on public.consent_records as restrictive for all to authenticated
 using ((select private.session_is_active())) with check ((select private.session_is_active()));

create or replace function public.record_consent(p_purpose text,p_granted boolean,p_version text) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private.ensure_active_user();
 if p_purpose not in ('analytics','terms') or p_granted is null or p_version is null
 or p_version !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Invalid consent.';end if;
 insert into public.consent_records(user_id,purpose,granted,policy_version) values(auth.uid(),p_purpose,p_granted,p_version);
end $$;
revoke all on function public.record_consent(text,boolean,text) from public,anon,authenticated;
grant execute on function public.record_consent(text,boolean,text) to authenticated;

-- Terms acceptance is carried in signup metadata by the server action only, so
-- the record exists before the confirmation email is clicked.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path='' as $$
declare version text:=new.raw_user_meta_data->>'terms_version';
begin
 insert into public.profiles (id, email, full_name)
 values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
 on conflict (id) do nothing;
 if version ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
  insert into public.consent_records(user_id,purpose,granted,policy_version) values(new.id,'terms',true,version);
 end if;
 return new;
end $$;

create or replace function private.prune_security_data() returns void language plpgsql security definer set search_path='' as $$
begin
 delete from private.security_usage where window_start<now()-interval '2 days';
 delete from private.security_ip_usage where window_start<now()-interval '2 days';
 delete from private.security_audit where occurred_at<now()-interval '180 days';
end $$;
revoke all on function private.prune_security_data() from public,anon,authenticated;

do $$ begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
  if exists(select 1 from cron.job where jobname='security-prune') then perform cron.unschedule('security-prune');end if;
  perform cron.schedule('security-prune','17 2 * * *','select private.prune_security_data()');
 end if;
end $$;
