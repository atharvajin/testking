-- Compile private concept practice from new bank questions, guided by submitted mistakes.
alter table public.tests add column if not exists owner_id uuid references auth.users(id) on delete cascade;
alter table public.user_incorrect_questions add column if not exists question jsonb;
alter table public.user_incorrect_questions drop constraint if exists user_incorrect_questions_question_id_fkey;

-- Restore the question bank's restricted access; reviews use owner-checked snapshots.
drop policy if exists all_authenticated_questions_read on public.questions;
drop policy if exists questions_insert_auth on public.questions;
drop policy if exists tests_insert_auth on public.tests;
drop policy if exists sections_insert_auth on public.sections;
revoke insert, update, delete on public.tests, public.sections, public.questions from authenticated;
revoke select on public.questions from authenticated;
revoke select (correct_index, explanation, fastest_method, trap_details) on public.questions from authenticated;
grant select (id, section_id, position, stem, options, topic, difficulty) on public.questions to authenticated;
drop policy if exists read_tests on public.tests;
create policy read_tests on public.tests for select to anon, authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

-- Only grading may add mistakes. Students can read or explicitly dismiss their own.
drop policy if exists own_incorrect_questions on public.user_incorrect_questions;
revoke all on public.user_incorrect_questions from public, anon, authenticated;
grant select, delete on public.user_incorrect_questions to authenticated;
create policy read_own_incorrect_questions on public.user_incorrect_questions for select to authenticated
  using (user_id = (select auth.uid()));
create policy delete_own_incorrect_questions on public.user_incorrect_questions for delete to authenticated
  using (user_id = (select auth.uid()));
-- Older helper accepted an arbitrary user ID without checking ownership.
drop function if exists private.get_user_incorrect_questions_full(uuid);
revoke all on function private.user_incorrect_question_ids(uuid, uuid) from public, anon, authenticated;

create or replace function private.track_incorrect_questions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'submitted' then return new; end if;
  -- A claimed guest attempt moves its mistakes to the new owner too.
  if old.user_id <> new.user_id then
    update public.user_incorrect_questions set user_id=new.user_id where attempt_id=new.id;
  end if;
  if old.status = 'submitted' then return new; end if;
  insert into public.user_incorrect_questions(user_id,question_id,attempt_id,test_id,selected_index,correct_index,created_at,question)
  select new.user_id, aa.question_id, new.id, new.test_id, aa.selected_index,
    (q->>'correct_index')::integer, coalesce(new.submitted_at,now()), q
  from private.attempt_content ac
  cross join lateral jsonb_array_elements(ac.sections) s
  cross join lateral jsonb_array_elements(s->'questions') q
  join public.attempt_answers aa on aa.attempt_id=new.id and aa.question_id=(q->>'id')::uuid
  where ac.attempt_id=new.id and aa.selected_index is not null
    and aa.selected_index<>(q->>'correct_index')::integer
  on conflict (user_id,question_id,attempt_id) do update
    set selected_index=excluded.selected_index, correct_index=excluded.correct_index, question=excluded.question;
  return new;
end $$;
revoke all on function private.track_incorrect_questions() from public, anon, authenticated;
create trigger track_incorrect_questions after update of status, user_id on public.attempts
  for each row execute function private.track_incorrect_questions();

-- Backfill every completed mock using its historical answer key, including deleted bank questions.
insert into public.user_incorrect_questions(user_id,question_id,attempt_id,test_id,selected_index,correct_index,created_at,question)
select a.user_id, aa.question_id, a.id, a.test_id, aa.selected_index,
  (q->>'correct_index')::integer, coalesce(a.submitted_at,a.started_at), q
from public.attempts a join private.attempt_content ac on ac.attempt_id=a.id
cross join lateral jsonb_array_elements(ac.sections) s
cross join lateral jsonb_array_elements(s->'questions') q
join public.attempt_answers aa on aa.attempt_id=a.id and aa.question_id=(q->>'id')::uuid
where a.status='submitted' and aa.selected_index is not null
  and aa.selected_index<>(q->>'correct_index')::integer
on conflict (user_id,question_id,attempt_id) do update
  set selected_index=excluded.selected_index, correct_index=excluded.correct_index, question=excluded.question;

create or replace function private.get_user_incorrect_questions() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'attemptId',i.attempt_id,'sectionName',i.section_name,'sectionSlug',i.section_slug,'timeMs',i.time_ms,
    'questionId',i.question_id,'selectedIndex',i.selected_index,'correctIndex',i.correct_index,
    'wrongAt',i.created_at,'testId',i.test_id,'testName',i.test_name,
    'question',jsonb_build_object('id',i.question_id,'stem',i.question->>'stem','options',i.question->'options',
      'position',(i.question->>'position')::integer,'fastest_method',i.question->>'fastest_method',
      'correctIndex',i.correct_index,'explanation',i.question->>'explanation','topic',i.question->>'topic',
      'difficulty',i.question->>'difficulty','questionType',i.question->>'question_type',
      'mainCategory',i.question->>'main_category','subTopic',i.question->>'sub_topic',
      'trapDetails',i.question->>'trap_details','examName',i.question->>'exam_name'))
    order by i.created_at desc,i.question_id),'[]'::jsonb) into result
  from (
    select distinct on (x.question_id) x.*, ac.test_name, s->>'name' section_name, s->>'slug' section_slug, aa.time_ms
    from public.user_incorrect_questions x join public.attempts a on a.id=x.attempt_id
    join private.attempt_content ac on ac.attempt_id=a.id
    cross join lateral jsonb_array_elements(ac.sections) s
    join public.attempt_answers aa on aa.attempt_id=a.id and aa.question_id=x.question_id
    where exists(select 1 from jsonb_array_elements(s->'questions') q where q->>'id'=x.question_id::text) and x.user_id=auth.uid() and a.user_id=auth.uid() and a.status='submitted' and x.question is not null
    order by x.question_id,x.created_at desc,x.attempt_id
  ) i;
  return result;
end $$;

create or replace function private.create_personalized_mock(p_question_ids uuid[], p_test_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); content jsonb; n integer; expected integer; tid uuid; aid uuid;
  eid uuid; minutes integer; mock_name text; mock_slug text; source jsonb; candidate jsonb;
  concept text; fresh jsonb := '[]'::jsonb;
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  if p_question_ids is null or cardinality(p_question_ids) not between 1 and 500
    or array_position(p_question_ids,null) is not null then raise exception 'Select between 1 and 500 valid questions.'; end if;
  mock_name := trim(p_test_name);
  if mock_name is null or length(mock_name) not between 1 and 120 then raise exception 'Use a mock name between 1 and 120 characters.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text || ':personalized',0));
  select count(distinct id) into expected from unnest(p_question_ids) id;
  select jsonb_agg(i.question || jsonb_build_object('source_exam_id',i.exam_id) order by i.created_at desc,i.question_id),count(*) into content,n
  from (
    select distinct on (x.question_id) x.*, t.exam_id
    from public.user_incorrect_questions x join public.attempts a on a.id=x.attempt_id
    join public.tests t on t.id=x.test_id
    where x.user_id=uid and a.user_id=uid and a.status='submitted'
      and x.question_id=any(p_question_ids) and x.question is not null
    order by x.question_id,x.created_at desc,x.attempt_id
  ) i;
  if n<>expected then raise exception 'Some selected questions are no longer in your incorrect list. Refresh and try again.'; end if;
  -- A real exam FK is required. Practice uses consistent +1/-0.25 marking across source exams.
  select t.exam_id into eid from public.user_incorrect_questions i
    join public.tests t on t.id=i.test_id where i.user_id=uid and i.question_id=any(p_question_ids)
    order by i.created_at desc limit 1;
  -- Match each mistake with an unseen bank question on the same concept.
  for source in select value from jsonb_array_elements(content) loop
    concept := lower(btrim(coalesce(nullif(btrim(source->>'sub_topic'),''),nullif(btrim(source->>'topic'),''))));
    if concept is null then raise exception 'A missed question has no concept tag. Add its topic before creating concept practice.'; end if;
    select to_jsonb(q)-'section_id' into candidate
    from public.questions q join public.sections s on s.id=q.section_id
    join public.tests t on t.id=s.test_id
    where t.exam_id=(source->>'source_exam_id')::uuid and t.status='live' and t.owner_id is null
      and lower(btrim(coalesce(nullif(btrim(q.sub_topic),''),nullif(btrim(q.topic),''))))=concept
      and not exists (
        select 1 from public.attempts a join private.attempt_content ac on ac.attempt_id=a.id
        cross join lateral jsonb_array_elements(ac.sections) old_section
        cross join lateral jsonb_array_elements(old_section->'questions') old_q
        where a.user_id=uid and (old_q->>'id'=q.id::text or lower(btrim(old_q->>'stem'))=lower(btrim(q.stem)))
      )
      and not exists(select 1 from jsonb_array_elements(fresh) f
        where f->>'id'=q.id::text or lower(btrim(f->>'stem'))=lower(btrim(q.stem)))
    order by (q.difficulty=source->>'difficulty') desc, random()
    limit 1;
    if candidate is null then
      raise exception 'No new questions are available for "%". More questions on this concept need to be added to the question bank.', concept;
    end if;
    fresh := fresh || jsonb_build_array(candidate || jsonb_build_object(
      'position',jsonb_array_length(fresh)+1,'source_question_id',source->>'id'));
  end loop;
  content := fresh;
  minutes := greatest(10,ceil(n*0.8)::integer);
  mock_slug := 'personalized-' || gen_random_uuid()::text;
  insert into public.tests(exam_id,slug,name,description,total_questions,duration_minutes,sort_order,kind,owner_id)
    values(eid,mock_slug,mock_name,'New questions on concepts from your previous mistakes',n,minutes,9999,'personalized',uid) returning id into tid;
  -- Keep fresh question IDs and answer keys in the private snapshot; no public question copies.
  content := jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','Personalized Questions',
    'slug','personalized-questions','question_count',n,'sort_order',0,'questions',content));
  insert into public.attempts(user_id,test_id,deadline_at,submit_after,correct_mark,wrong_mark,total_questions)
    values(uid,tid,now()+make_interval(mins=>minutes),now(),1,-0.25,n) returning id into aid;
  insert into private.attempt_content(attempt_id,test_name,test_slug,exam_name,sections)
    values(aid,mock_name,mock_slug,'Personalized practice',content);
  return jsonb_build_object('attemptId',aid,'testId',tid,'questionCount',n);
end $$;

create or replace function public.get_user_incorrect_questions() returns jsonb
language sql security invoker set search_path = '' as $$ select private.get_user_incorrect_questions() $$;
create or replace function public.create_personalized_mock(p_question_ids uuid[],p_test_name text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.create_personalized_mock(p_question_ids,p_test_name) $$;
revoke all on function private.get_user_incorrect_questions(), private.create_personalized_mock(uuid[],text),
  public.get_user_incorrect_questions(), public.create_personalized_mock(uuid[],text) from public,anon,authenticated;
grant execute on function private.get_user_incorrect_questions(), private.create_personalized_mock(uuid[],text),
  public.get_user_incorrect_questions(), public.create_personalized_mock(uuid[],text) to authenticated;

-- Hide solution hints until the practice attempt has been submitted.
create or replace function private.get_exam_content(p_attempt_id uuid) returns jsonb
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
      select coalesce(jsonb_agg(q-'correct_index'-'explanation'-'fastest_method'-'trap_details'),'[]'::jsonb) from jsonb_array_elements(s->'questions') q
    ))),'[]'::jsonb) into content from jsonb_array_elements(result->'sections') s;
    result := jsonb_set(result,'{sections}',content);
  end if;
  return result || jsonb_build_object('server_now',clock_timestamp());
end $$;

