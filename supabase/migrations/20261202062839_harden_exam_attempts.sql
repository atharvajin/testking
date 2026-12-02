-- Apply after schema.sql. Existing attempts and scores are preserved.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

alter table public.attempts
  add column deadline_at timestamptz,
  add column submit_after timestamptz,
  add column correct_mark numeric,
  add column wrong_mark numeric,
  add column total_questions integer,
  add column last_question_id uuid;

create table private.attempt_content (
  attempt_id uuid primary key references public.attempts(id) on delete cascade,
  test_name text not null,
  test_slug text not null,
  exam_name text not null,
  sections jsonb not null
);
alter table private.attempt_content enable row level security;
revoke all on private.attempt_content from public, anon, authenticated;

create function private.test_sections(p_test_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'name', s.name, 'slug', s.slug, 'question_count', s.question_count,
    'sort_order', s.sort_order, 'questions', (
      select coalesce(jsonb_agg(to_jsonb(q) - 'section_id' order by q.position), '[]'::jsonb)
      from public.questions q where q.section_id = s.id
    )) order by s.sort_order), '[]'::jsonb)
  from public.sections s where s.test_id = p_test_id;
$$;
revoke all on function private.test_sections(uuid) from public, anon, authenticated;

-- Legacy attempts can only be snapshotted from the question bank available today.
insert into private.attempt_content(attempt_id, test_name, test_slug, exam_name, sections)
select a.id, t.name, t.slug, e.name, private.test_sections(t.id)
from public.attempts a join public.tests t on t.id=a.test_id join public.exams e on e.id=t.exam_id;
update public.attempts a set
  deadline_at=a.started_at + make_interval(mins => t.duration_minutes),
  submit_after=a.started_at + make_interval(mins => greatest(t.duration_minutes - 20, 0)),
  correct_mark=e.correct_mark, wrong_mark=e.wrong_mark,
  total_questions=(select count(*) from public.questions q join public.sections s on s.id=q.section_id where s.test_id=t.id)
from public.tests t join public.exams e on e.id=t.exam_id where t.id=a.test_id;
alter table public.attempts
  alter column deadline_at set not null,
  alter column submit_after set not null,
  alter column correct_mark set not null,
  alter column wrong_mark set not null,
  alter column total_questions set not null;

-- Do not tie historical answers to a mutable question bank.
alter table public.attempt_answers drop constraint attempt_answers_question_id_fkey;
alter table public.attempt_answers add constraint selected_index_range check (selected_index between 0 and 3) not valid;
alter table public.attempts add constraint valid_tab_switches check (tab_switches >= 0) not valid;

-- All user writes go through the validated, atomic functions below.
revoke all on public.exams, public.tests, public.sections, public.questions,
  public.attempts, public.attempt_answers, public.ai_explanations, public.profiles
  from public, anon, authenticated;
grant select on public.exams, public.tests, public.sections to anon, authenticated;
grant select (id, section_id, position, stem, options, topic, difficulty) on public.questions to authenticated;
grant select on public.attempts, public.attempt_answers, public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

do $$ declare p record; begin
  for p in select tablename, policyname from pg_policies where schemaname='public'
    and tablename in ('attempts','attempt_answers','ai_explanations','profiles','questions') loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;
create policy own_attempts on public.attempts for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "read exams" on public.exams;
drop policy if exists "read tests" on public.tests;
drop policy if exists "read sections" on public.sections;
create policy read_exams on public.exams for select to anon,authenticated using (true);
create policy read_tests on public.tests for select to anon,authenticated using (true);
create policy read_sections on public.sections for select to anon,authenticated using (true);
create policy own_answers on public.attempt_answers for select to authenticated using (
  exists(select 1 from public.attempts a where a.id=attempt_id and a.user_id=(select auth.uid()))
);
create policy own_profile on public.profiles for select to authenticated using ((select auth.uid())=id);
create policy update_profile on public.profiles for update to authenticated
  using ((select auth.uid())=id) with check ((select auth.uid())=id);
create policy runner_questions on public.questions for select to authenticated using (
  exists(select 1 from public.sections s join public.attempts a on a.test_id=s.test_id
    where s.id=section_id and a.user_id=(select auth.uid()) and a.status='in_progress')
);
revoke execute on function public.handle_new_user(), public.auto_confirm_user() from public, anon, authenticated;
alter function public.handle_new_user() set search_path = '';

create function private.start_exam_attempt(p_test_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); aid uuid; t record; content jsonb; n integer;
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text || p_test_id::text, 0));
  select id into aid from public.attempts where user_id=uid and test_id=p_test_id and status='in_progress';
  if found then return aid; end if;
  select x.*, e.name exam_name, e.correct_mark, e.wrong_mark into t
    from public.tests x join public.exams e on e.id=x.exam_id
    where x.id=p_test_id and x.status='live' and e.status='live';
  if not found then raise exception 'This test is not available.'; end if;
  if t.duration_minutes <= 0 then raise exception 'Invalid test duration.'; end if;
  content := private.test_sections(p_test_id);
  select count(*) into n from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') q;
  if n=0 or n<>t.total_questions or exists (
    select 1 from jsonb_array_elements(content) s
    where jsonb_array_length(s->'questions')<>(s->>'question_count')::integer
  ) then raise exception 'The question bank is incomplete.'; end if;
  insert into public.attempts(user_id,test_id,deadline_at,submit_after,correct_mark,wrong_mark,total_questions)
    values(uid,p_test_id,now()+make_interval(mins=>t.duration_minutes),
      now()+make_interval(mins=>greatest(t.duration_minutes-20,0)),t.correct_mark,t.wrong_mark,n) returning id into aid;
  insert into private.attempt_content values(aid,t.name,t.slug,t.exam_name,content);
  return aid;
end $$;

create function private.save_exam_progress(p_attempt_id uuid, p_answers jsonb, p_tab_switches integer, p_last_question_id uuid)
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
        or (item->>'selected_index') !~ '^[0-3]$')) then raise exception 'Invalid answer.'; end if;
    select v into q from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') v
      where v->>'id'=item->>'question_id';
    if not found then raise exception 'Question does not belong to this test.'; end if;
    if (item->>'selected_index')::integer >= jsonb_array_length(q->'options') then raise exception 'Invalid option.'; end if;
    insert into public.attempt_answers(attempt_id,question_id,selected_index,marked,visited)
      values(a.id,(item->>'question_id')::uuid,(item->>'selected_index')::integer,(item->>'marked')::boolean,(item->>'visited')::boolean)
      on conflict(attempt_id,question_id) do update set selected_index=excluded.selected_index,
        marked=excluded.marked,visited=public.attempt_answers.visited or excluded.visited;
  end loop;
  update public.attempts set tab_switches=greatest(tab_switches,p_tab_switches),
    last_question_id=coalesce(p_last_question_id,last_question_id) where id=a.id;
  return jsonb_build_object('ok',true);
end $$;

create function private.submit_exam_attempt(p_attempt_id uuid, p_answers jsonb, p_tab_switches integer, p_last_question_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); a public.attempts; c integer; w integer; u integer; expired boolean; saved jsonb;
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select * into a from public.attempts where id=p_attempt_id and user_id=uid for update;
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if a.status='submitted' then return jsonb_build_object('ok',true); end if;
  if p_answers is null or jsonb_typeof(p_answers)<>'array' or jsonb_array_length(p_answers)>500
    or p_tab_switches is null or p_tab_switches<0 then raise exception 'Invalid submission.'; end if;
  if clock_timestamp()<a.submit_after then raise exception 'Submission unlocks in the last 20 minutes.'; end if;
  expired := clock_timestamp()>=a.deadline_at;
  if not expired then
    saved := private.save_exam_progress(p_attempt_id,p_answers,p_tab_switches,p_last_question_id);
    expired := coalesce((saved->>'expired')::boolean,false);
  end if;
  select count(*) filter(where ans.selected_index=(q->>'correct_index')::integer),
    count(*) filter(where ans.selected_index is not null and ans.selected_index<>(q->>'correct_index')::integer),
    count(*) filter(where ans.selected_index is null) into c,w,u
    from private.attempt_content ac cross join lateral jsonb_array_elements(ac.sections) s
    cross join lateral jsonb_array_elements(s->'questions') q
    left join public.attempt_answers ans on ans.attempt_id=a.id and ans.question_id=(q->>'id')::uuid
    where ac.attempt_id=a.id;
  if c+w+u<>a.total_questions then raise exception 'Attempt content is incomplete.'; end if;
  update public.attempts set status='submitted',submitted_at=least(clock_timestamp(),a.deadline_at),
    correct_count=c,wrong_count=w,unattempted_count=u,score=c*a.correct_mark+w*a.wrong_mark,
    tab_switches=greatest(tab_switches,p_tab_switches) where id=a.id;
  return jsonb_build_object('ok',true,'unsaved_expired',expired and jsonb_array_length(p_answers)>0);
end $$;

create function private.get_exam_content(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a public.attempts; content jsonb; result jsonb;
begin
  if auth.uid() is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select * into a from public.attempts where id=p_attempt_id and user_id=auth.uid();
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  select to_jsonb(ac)-'attempt_id' into result from private.attempt_content ac where ac.attempt_id=a.id;
  if result is null then raise exception 'Attempt content not found.'; end if;
  if a.status<>'submitted' then
    select coalesce(jsonb_agg(s || jsonb_build_object('questions', (
      select coalesce(jsonb_agg(q-'correct_index'-'explanation'),'[]'::jsonb) from jsonb_array_elements(s->'questions') q
    ))),'[]'::jsonb) into content from jsonb_array_elements(result->'sections') s;
    result := jsonb_set(result,'{sections}',content);
  end if;
  return result || jsonb_build_object('server_now',clock_timestamp());
end $$;

create table private.ai_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  minute_start timestamptz not null default now(), minute_count integer not null default 0,
  day_start timestamptz not null default now(), day_count integer not null default 0
);
alter table private.ai_usage enable row level security;
revoke all on private.ai_usage from public, anon, authenticated;
create function private.claim_ai_request() returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); allowed boolean;
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  insert into private.ai_usage(user_id,minute_count,day_count) values(uid,1,1)
  on conflict(user_id) do update set
    minute_start=case when private.ai_usage.minute_start<=now()-interval '1 minute' then now() else private.ai_usage.minute_start end,
    minute_count=case when private.ai_usage.minute_start<=now()-interval '1 minute' then 1 else private.ai_usage.minute_count+1 end,
    day_start=case when private.ai_usage.day_start<=now()-interval '1 day' then now() else private.ai_usage.day_start end,
    day_count=case when private.ai_usage.day_start<=now()-interval '1 day' then 1 else private.ai_usage.day_count+1 end
  where (private.ai_usage.minute_start<=now()-interval '1 minute' or private.ai_usage.minute_count<10)
    and (private.ai_usage.day_start<=now()-interval '1 day' or private.ai_usage.day_count<100)
  returning true into allowed;
  return coalesce(allowed,false);
end $$;

-- Exposed entry points are invokers; privileged implementations live outside the API schema.
create function public.start_exam_attempt(p_test_id uuid) returns uuid language sql security invoker set search_path='' as $$ select private.start_exam_attempt(p_test_id) $$;
create function public.save_exam_progress(p_attempt_id uuid,p_answers jsonb,p_tab_switches integer,p_last_question_id uuid) returns jsonb
  language sql security invoker set search_path='' as $$ select private.save_exam_progress(p_attempt_id,p_answers,p_tab_switches,p_last_question_id) $$;
create function public.submit_exam_attempt(p_attempt_id uuid,p_answers jsonb,p_tab_switches integer,p_last_question_id uuid) returns jsonb
  language sql security invoker set search_path='' as $$ select private.submit_exam_attempt(p_attempt_id,p_answers,p_tab_switches,p_last_question_id) $$;
create function public.get_exam_content(p_attempt_id uuid) returns jsonb language sql security invoker set search_path='' as $$ select private.get_exam_content(p_attempt_id) $$;
create function public.claim_ai_request() returns boolean language sql security invoker set search_path='' as $$ select private.claim_ai_request() $$;

revoke all on function private.test_sections(uuid),private.start_exam_attempt(uuid),private.save_exam_progress(uuid,jsonb,integer,uuid),
  private.submit_exam_attempt(uuid,jsonb,integer,uuid),private.get_exam_content(uuid),private.claim_ai_request() from public,anon,authenticated;
grant execute on function private.start_exam_attempt(uuid),private.save_exam_progress(uuid,jsonb,integer,uuid),
  private.submit_exam_attempt(uuid,jsonb,integer,uuid),private.get_exam_content(uuid),private.claim_ai_request() to authenticated;
revoke all on function public.start_exam_attempt(uuid),public.save_exam_progress(uuid,jsonb,integer,uuid),
  public.submit_exam_attempt(uuid,jsonb,integer,uuid),public.get_exam_content(uuid),public.claim_ai_request() from public,anon;
grant execute on function public.start_exam_attempt(uuid),public.save_exam_progress(uuid,jsonb,integer,uuid),
  public.submit_exam_attempt(uuid,jsonb,integer,uuid),public.get_exam_content(uuid),public.claim_ai_request() to authenticated;

create index if not exists tests_exam_id_idx on public.tests(exam_id);
create index if not exists attempts_test_id_idx on public.attempts(test_id);
create index if not exists attempts_user_started_idx on public.attempts(user_id,started_at desc);
create index if not exists attempt_answers_question_idx on public.attempt_answers(question_id);

-- Administrative import only. A normal account must never be able to replace exam content.
create function public.seed_mock(payload jsonb) returns uuid
language plpgsql security invoker set search_path='' as $$
declare tid uuid; eid uuid; sid uuid; section jsonb; question jsonb; n integer; pos integer;
begin
  select id into eid from public.exams where slug=coalesce(payload->>'exam_slug','snap');
  if eid is null then raise exception 'Exam not found.'; end if;
  if jsonb_typeof(payload->'sections')<>'array' then raise exception 'Invalid sections.'; end if;
  select sum(jsonb_array_length(s->'questions')) into n from jsonb_array_elements(payload->'sections') s;
  if n is null or n<1 or n>500 then raise exception 'Invalid question count.'; end if;
  insert into public.tests(exam_id,slug,name,description,status,total_questions,duration_minutes,sort_order)
    values(eid,payload->>'slug',payload->>'name',payload->>'description','live',n,
      coalesce((payload->>'duration_minutes')::integer,60),coalesce((payload->>'sort_order')::integer,0))
    on conflict(slug) do update set name=excluded.name,description=excluded.description,
      total_questions=excluded.total_questions,duration_minutes=excluded.duration_minutes,sort_order=excluded.sort_order
    returning id into tid;
  pos := 0;
  for section in select value from jsonb_array_elements(payload->'sections') loop
    insert into public.sections(test_id,name,slug,question_count,sort_order)
      values(tid,section->>'name',section->>'slug',jsonb_array_length(section->'questions'),pos)
      on conflict(test_id,slug) do update set name=excluded.name,question_count=excluded.question_count,sort_order=excluded.sort_order returning id into sid;
    pos := pos+1;
    for question in select value || jsonb_build_object('position',ordinality) from jsonb_array_elements(section->'questions') with ordinality loop
      if jsonb_array_length(question->'options')<>4 or (question->>'answer')::integer not between 0 and 3
        or length(trim(question->>'stem'))=0 then raise exception 'Invalid question.'; end if;
      insert into public.questions(section_id,position,stem,options,correct_index,explanation,topic,difficulty)
        values(sid,(question->>'position')::integer,question->>'stem',question->'options',(question->>'answer')::integer,
          question->>'explanation',question->>'topic',coalesce(question->>'difficulty','medium'))
        on conflict(section_id,position) do update set stem=excluded.stem,options=excluded.options,correct_index=excluded.correct_index,
          explanation=excluded.explanation,topic=excluded.topic,difficulty=excluded.difficulty;
    end loop;
    delete from public.questions where section_id=sid and position>jsonb_array_length(section->'questions');
  end loop;
  delete from public.sections where test_id=tid and slug not in (select s->>'slug' from jsonb_array_elements(payload->'sections') s);
  return tid;
end $$;
revoke all on function public.seed_mock(jsonb) from public, anon, authenticated;
grant execute on function public.seed_mock(jsonb) to service_role;
grant all on public.exams,public.tests,public.sections,public.questions,public.attempts,
  public.attempt_answers,public.ai_explanations,public.profiles to service_role;
