-- Timing per question, product events, error reports and honest standing.

alter table public.tests add column if not exists kind text not null default 'full';
alter table public.attempt_answers add column if not exists time_ms integer not null default 0;

create table if not exists public.events (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  name text not null,
  attempt_id uuid,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.events enable row level security;
revoke all on public.events from public, anon, authenticated;

create table if not exists public.error_reports (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid() references auth.users(id) on delete set null,
  attempt_id uuid,
  question_id uuid,
  category text not null,
  message text,
  created_at timestamptz not null default now()
);
alter table public.error_reports enable row level security;
revoke all on public.error_reports from public, anon, authenticated;

-- Accumulate time instead of overwriting it: each save carries a delta.
create or replace function private.save_exam_progress(p_attempt_id uuid, p_answers jsonb, p_tab_switches integer, p_last_question_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); a public.attempts; item jsonb; q jsonb; content jsonb;
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select * into a from public.attempts where id=p_attempt_id and user_id=uid for update;
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if a.status<>'in_progress' then raise exception 'This test has already been submitted.'; end if;
  if clock_timestamp()>=a.deadline_at then return jsonb_build_object('ok',false,'expired',true,'error','Time is up. Only answers saved before the deadline will count.'); end if;
  if p_answers is null or jsonb_typeof(p_answers)<>'array' or jsonb_array_length(p_answers)>500
    or p_tab_switches is null or p_tab_switches<0 then raise exception 'Invalid progress.'; end if;
  select sections into content from private.attempt_content where attempt_id=a.id;
  if p_last_question_id is not null and not exists (
    select 1 from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') v
    where v->>'id'=p_last_question_id::text
  ) then raise exception 'Question does not belong to this test.'; end if;
  for item in select value from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(item)<>'object' or not (item ?& array['question_id','selected_index','marked','visited'])
      or jsonb_typeof(item->'marked')<>'boolean' or jsonb_typeof(item->'visited')<>'boolean'
      or (item->'selected_index'<>'null'::jsonb and (jsonb_typeof(item->'selected_index')<>'number'
        or (item->>'selected_index') !~ '^[0-3]$'))
      or (item ? 'time_ms' and (jsonb_typeof(item->'time_ms')<>'number' or (item->>'time_ms') !~ '^\d{1,7}$'))
    then raise exception 'Invalid answer.'; end if;
    select v into q from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') v
      where v->>'id'=item->>'question_id';
    if not found then raise exception 'Question does not belong to this test.'; end if;
    if (item->>'selected_index')::integer >= jsonb_array_length(q->'options') then raise exception 'Invalid option.'; end if;
    insert into public.attempt_answers(attempt_id,question_id,selected_index,marked,visited,time_ms)
      values(a.id,(item->>'question_id')::uuid,(item->>'selected_index')::integer,(item->>'marked')::boolean,(item->>'visited')::boolean,
        least(coalesce((item->>'time_ms')::integer,0),600000))
      on conflict(attempt_id,question_id) do update set selected_index=excluded.selected_index,
        marked=excluded.marked,visited=public.attempt_answers.visited or excluded.visited,
        time_ms=public.attempt_answers.time_ms + excluded.time_ms;
  end loop;
  update public.attempts set tab_switches=greatest(tab_switches,p_tab_switches),
    last_question_id=coalesce(p_last_question_id,last_question_id) where id=a.id;
  return jsonb_build_object('ok',true);
end $$;

create or replace function private.log_event(p_name text, p_attempt_id uuid, p_props jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  if p_name is null or p_name !~ '^[a-z0-9_.-]{1,60}$' then raise exception 'Invalid event.'; end if;
  if p_props is not null and octet_length(p_props::text)>4000 then raise exception 'Invalid event data.'; end if;
  if p_attempt_id is not null and not exists (
    select 1 from public.attempts where id=p_attempt_id and user_id=uid
  ) then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if p_attempt_id is not null and exists (
    select 1 from public.events where name=p_name and attempt_id=p_attempt_id
      and created_at>now()-interval '5 minutes'
  ) then return; end if;
  insert into public.events(user_id,name,attempt_id,props)
    values(uid,p_name,p_attempt_id,coalesce(p_props,'{}'::jsonb));
end $$;

create or replace function private.report_error(p_attempt_id uuid, p_question_id uuid, p_category text, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  if p_category not in ('wrong_answer','typo','explanation','other') then raise exception 'Invalid category.'; end if;
  if p_message is not null and length(p_message)>2000 then raise exception 'Message is too long.'; end if;
  if p_attempt_id is null or not exists (
    select 1 from public.attempts where id=p_attempt_id and user_id=uid
  ) then raise exception 'Attempt not found.' using errcode='42501'; end if;
  insert into public.error_reports(user_id,attempt_id,question_id,category,message)
    values(uid,p_attempt_id,p_question_id,p_category,nullif(trim(p_message),''));
end $$;

-- Percentile as a range, rank only meaningful with a real cohort.
create or replace function private.attempt_standing(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.attempts; n integer; better integer; equal integer;
begin
  if auth.uid() is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select * into a from public.attempts where id=p_attempt_id and user_id=auth.uid();
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  select count(*), count(*) filter (where score>a.score), count(*) filter (where score=a.score)
    into n, better, equal
    from public.attempts where test_id=a.test_id and status='submitted';
  if n=0 then return jsonb_build_object('n',0); end if;
  return jsonb_build_object(
    'n',n,
    'rank',better+1,
    'percentile_low',greatest(floor(100.0*(n-better-equal)/n)::integer,0),
    'percentile_high',least(ceil(100.0*(n-better)/n)::integer,100)
  );
end $$;

create or replace function public.log_event(p_name text, p_attempt_id uuid, p_props jsonb) returns void
  language sql security invoker set search_path='' as $$ select private.log_event(p_name,p_attempt_id,p_props) $$;
create or replace function public.report_error(p_attempt_id uuid, p_question_id uuid, p_category text, p_message text) returns void
  language sql security invoker set search_path='' as $$ select private.report_error(p_attempt_id,p_question_id,p_category,p_message) $$;
create or replace function public.attempt_standing(p_attempt_id uuid) returns jsonb
  language sql security invoker set search_path='' as $$ select private.attempt_standing(p_attempt_id) $$;

revoke all on function private.log_event(text,uuid,jsonb),private.report_error(uuid,uuid,text,text),private.attempt_standing(uuid) from public,anon,authenticated;
grant execute on function private.log_event(text,uuid,jsonb),private.report_error(uuid,uuid,text,text),private.attempt_standing(uuid) to authenticated;
revoke all on function public.log_event(text,uuid,jsonb),public.report_error(uuid,uuid,text,text),public.attempt_standing(uuid) from public,anon;
grant execute on function public.log_event(text,uuid,jsonb),public.report_error(uuid,uuid,text,text),public.attempt_standing(uuid) to authenticated;

grant all on public.events, public.error_reports to service_role;
create index if not exists events_created_idx on public.events(created_at desc);
create index if not exists error_reports_created_idx on public.error_reports(created_at desc);
