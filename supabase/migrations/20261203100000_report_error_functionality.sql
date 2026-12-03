-- Report an Error functionality
-- 1. Add is_reported flag to questions so reported questions are removed from the pool
-- 2. Create error_report_notifications table for internal team flags (not visible to users)
-- 3. Update report_error RPC to set the flag, create notification, and require message
-- 4. Update test_sections to exclude reported questions from the question pool

-- 1. Add reported flag columns to questions
alter table public.questions
  add column if not exists is_reported boolean default false not null,
  add column if not exists reported_at timestamp with time zone;

-- 2. Create internal notification table for reported errors (not visible to users via app UI)
create table if not exists private.error_report_notifications (
  id uuid default gen_random_uuid() not null,
  question_id uuid not null references public.questions(id) on delete cascade,
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  message text,
  created_at timestamp with time zone default now() not null,
  resolved boolean default false not null,
  resolved_at timestamp with time zone,
  resolved_by uuid references auth.users(id)
);
alter table private.error_report_notifications enable row level security;
revoke all on private.error_report_notifications from public, anon, authenticated;
grant all on private.error_report_notifications to service_role;

-- Only service role / team can read notifications (not exposed to normal users via app)
create policy if not exists "service role manages notifications" on private.error_report_notifications
  for all to service_role using (true) with check (true);

-- 3. Update report_error RPC: require message, set is_reported flag, create notification
create or replace function private.report_error(
  p_attempt_id uuid,
  p_question_id uuid,
  p_category text,
  p_message text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  v_question_exists boolean;
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  if p_category not in ('wrong_answer','typo','explanation','other') then
    raise exception 'Invalid category.';
  end if;
  if p_message is null or trim(p_message) = '' then
    raise exception 'Error description is required.';
  end if;
  if length(p_message) > 2000 then raise exception 'Message is too long.'; end if;
  if p_attempt_id is null or not exists (
    select 1 from public.attempts where id=p_attempt_id and user_id=uid
  ) then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if not exists (
    select 1 from public.questions where id=p_question_id
  ) then raise exception 'Question not found.'; end if;

  -- Insert the error report
  insert into public.error_reports(user_id,attempt_id,question_id,category,message)
    values(uid,p_attempt_id,p_question_id,p_category,nullif(trim(p_message),''));

  -- Flag the question as reported (temporarily removes from pool via test_sections)
  update public.questions
    set is_reported = true, reported_at = now()
    where id = p_question_id;

  -- Create internal notification for the team (not visible to users)
  insert into private.error_report_notifications(
    question_id, attempt_id, user_id, category, message, created_at
  )
    values(p_question_id, p_attempt_id, uid, p_category, nullif(trim(p_message),''), now());
end $$;

-- 4. Update test_sections to exclude reported questions from the question pool
create or replace function private.test_sections(p_test_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'name', s.name, 'slug', s.slug, 'question_count', s.question_count,
    'sort_order', s.sort_order, 'questions', (
      select coalesce(jsonb_agg(to_jsonb(q) - 'section_id' order by q.position), '[]'::jsonb)
      from public.questions q
      where q.section_id = s.id
        and q.is_reported = false
    )) order by s.sort_order), '[]'::jsonb)
  from public.sections s where s.test_id = p_test_id;
$$;

-- Re-grant execute on updated function
revoke all on function private.report_error(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function private.report_error(uuid,uuid,text,text) to authenticated;
revoke all on function private.test_sections(uuid) from public, anon, authenticated;
-- test_sections is used internally by start_exam_attempt (security definer), no direct grant needed
