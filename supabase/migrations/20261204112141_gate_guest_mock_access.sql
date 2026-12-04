-- Guest identity comes from Auth, never editable profile or user metadata.
create function private.is_guest_user() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select u.is_anonymous or coalesce(lower(u.email) like '%@guest.testking.dev',false)
    from auth.users u where u.id=auth.uid()),true)
$$;
revoke all on function private.is_guest_user() from public,anon,authenticated;
grant execute on function private.is_guest_user() to authenticated;

create function private.require_registered_user() returns void
language plpgsql stable security definer set search_path='' as $$ begin
  perform private.ensure_active_user();
  if private.is_guest_user() then raise exception 'Create a free account to view results and unlock every mock.' using errcode='42501'; end if;
end $$;
revoke all on function private.require_registered_user() from public,anon,authenticated;

create function private.enforce_guest_trial() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  if auth.uid()=new.user_id and private.is_guest_user() then
    perform pg_advisory_xact_lock(hashtextextended('guest-trial:'||new.user_id::text,0));
    if not exists(select 1 from public.tests where id=new.test_id and slug='snap-mock-1' and kind<>'personalized')
      or exists(select 1 from public.attempts where user_id=new.user_id) then
      raise exception 'Guests can take Mock 1 once. Create a free account to continue.' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.enforce_guest_trial() from public,anon,authenticated;
create trigger enforce_guest_trial before insert on public.attempts for each row execute function private.enforce_guest_trial();

-- A restrictive policy also covers permissive public/administrator read policies.
create policy guest_results_locked on public.attempts as restrictive for select to authenticated
  using (not (select private.is_guest_user()) or (user_id=(select auth.uid()) and status='in_progress'));
create policy guest_mistakes_locked on public.user_incorrect_questions as restrictive for select to authenticated
  using (not (select private.is_guest_user()));

create function private.guest_trial_attempt() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform private.ensure_active_user();
  if not private.is_guest_user() then return null; end if;
  select jsonb_build_object('id',a.id,'status',a.status,'test_slug',t.slug) into result
    from public.attempts a join public.tests t on t.id=a.test_id
    where a.user_id=auth.uid() order by a.started_at desc,a.id desc limit 1;
  return result;
end $$;
create function public.guest_trial_attempt() returns jsonb language sql security invoker set search_path='' as $$ select private.guest_trial_attempt() $$;

create or replace function private.get_exam_content(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.attempts; content jsonb; result jsonb;
begin
  perform private.ensure_active_user();
  select * into a from public.attempts where id=p_attempt_id and user_id=auth.uid();
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if private.is_guest_user() and (a.status='submitted' or not exists(select 1 from public.tests where id=a.test_id and slug='snap-mock-1')) then
    raise exception 'Create a free account to view your result or take this mock.' using errcode='42501';
  end if;
  select to_jsonb(ac)-'attempt_id' into result from private.attempt_content ac where ac.attempt_id=a.id;
  if result is null then raise exception 'Attempt content not found.'; end if;
  if a.status<>'submitted' then
    select coalesce(jsonb_agg(s || jsonb_build_object('questions', (
      select coalesce(jsonb_agg(q-'correct_index'-'explanation'-'fastest_method'-'trap_details'),'[]'::jsonb) from jsonb_array_elements(s->'questions') q
    ))),'[]'::jsonb) into content from jsonb_array_elements(result->'sections') s;
    result:=jsonb_set(result,'{sections}',content);
  end if;
  return result || jsonb_build_object('server_now',clock_timestamp());
end $$;

-- Keep existing analytics implementations; add the same guard at their entry point.
do $$ declare f record; definition text; begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='private' and p.proname in ('attempt_standing','get_user_mock_ranks','get_mock_leaderboard','get_user_incorrect_questions','create_personalized_mock') loop
    definition:=pg_get_functiondef(f.oid);
    if definition !~* '\mbegin\M' then raise exception 'Expected a PL/pgSQL analytics implementation'; end if;
    execute regexp_replace(definition,'\mbegin\M','begin perform private.require_registered_user();','i');
  end loop;
end $$;

-- A secret issued to the actual guest owner proves possession across the Auth switch.
create table private.guest_attempt_claims (
  attempt_id uuid primary key references public.attempts(id) on delete cascade,
  guest_user_id uuid not null references auth.users(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  expires_at timestamptz not null default now()+interval '7 days'
);
alter table private.guest_attempt_claims enable row level security;
revoke all on private.guest_attempt_claims from public,anon,authenticated;

create function private.prepare_guest_claim(p_attempt_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare secret uuid;
begin
  perform private.ensure_active_user();
  if not private.is_guest_user() then raise exception 'Guest session required.' using errcode='42501'; end if;
  perform 1 from public.attempts where id=p_attempt_id and user_id=auth.uid() and status='submitted' for update;
  if not found then raise exception 'Submitted guest attempt not found.' using errcode='42501'; end if;
  insert into private.guest_attempt_claims(attempt_id,guest_user_id) values(p_attempt_id,auth.uid())
    on conflict(attempt_id) do update set expires_at=now()+interval '7 days' returning token into secret;
  return secret;
end $$;
create function public.prepare_guest_claim(p_attempt_id uuid) returns uuid language sql security invoker set search_path='' as $$ select private.prepare_guest_claim(p_attempt_id) $$;

create function private.claim_guest_attempt(p_attempt_id uuid,p_claim_token uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare a public.attempts;
begin
  perform private.require_registered_user();
  select * into a from public.attempts where id=p_attempt_id for update;
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if a.user_id=auth.uid() then return true; end if;
  if a.status<>'submitted' or not exists(select 1 from private.guest_attempt_claims c
    where c.attempt_id=a.id and c.guest_user_id=a.user_id and c.token=p_claim_token and c.expires_at>now()) then
    raise exception 'Guest attempt ownership could not be verified.' using errcode='42501';
  end if;
  update public.attempts set user_id=auth.uid() where id=a.id;
  delete from private.guest_attempt_claims where attempt_id=a.id;
  return true;
end $$;
create function public.claim_guest_attempt(p_attempt_id uuid,p_claim_token uuid) returns boolean language sql security invoker set search_path='' as $$ select private.claim_guest_attempt(p_attempt_id,p_claim_token) $$;
revoke all on function public.claim_guest_attempt(uuid),private.claim_guest_attempt(uuid) from public,anon,authenticated;
revoke all on function private.guest_trial_attempt(),public.guest_trial_attempt(),private.prepare_guest_claim(uuid),public.prepare_guest_claim(uuid),
  private.claim_guest_attempt(uuid,uuid),public.claim_guest_attempt(uuid,uuid) from public,anon,authenticated;
grant execute on function private.guest_trial_attempt(),public.guest_trial_attempt(),private.prepare_guest_claim(uuid),public.prepare_guest_claim(uuid),
  private.claim_guest_attempt(uuid,uuid),public.claim_guest_attempt(uuid,uuid) to authenticated;
