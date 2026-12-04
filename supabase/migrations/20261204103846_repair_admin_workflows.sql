-- Admin workflow operations are validated in private functions; no broad table-write grants.
alter table public.profiles add column if not exists is_banned boolean not null default false;
alter table public.error_reports add column if not exists resolved boolean not null default false;
alter table public.error_reports add column if not exists resolved_at timestamptz;
alter table public.error_reports add column if not exists resolved_by uuid references auth.users(id);

create or replace function private.require_admin() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  if not private.is_admin() or exists(select 1 from public.profiles where id=uid and is_banned) then
    raise exception 'Administrator access required.' using errcode='42501';
  end if;
  return uid;
end $$;
revoke all on function private.require_admin() from public,anon,authenticated;

create or replace function private.get_admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform private.require_admin();
  select jsonb_build_object(
    'stats',(select jsonb_build_object('totalUsers',count(*),'activeUsers',count(*) filter(where not is_banned),
      'guestUsers',count(*) filter(where email like '%@guest.testking.dev'),'bannedUsers',count(*) filter(where is_banned)) from public.profiles),
    'users',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'email',p.email,'full_name',p.full_name,
      'is_admin',p.is_admin,'is_banned',p.is_banned,'created_at',p.created_at,'last_login_at',u.last_sign_in_at) order by p.created_at desc),'[]'::jsonb)
      from public.profiles p left join auth.users u on u.id=p.id),
    'reported',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'question_id',r.question_id,
      'question_stem',coalesce(snap.q->>'stem',q.stem),'options',coalesce(snap.q->'options',q.options),
      'correct_index',coalesce((snap.q->>'correct_index')::integer,q.correct_index),
      'explanation',coalesce(snap.q->>'explanation',q.explanation),'attempt_id',r.attempt_id,
      'user_email',p.email,'user_name',p.full_name,'category',r.category,'message',r.message,
      'created_at',r.created_at,'resolved',r.resolved) order by r.created_at desc),'[]'::jsonb)
      from public.error_reports r left join public.profiles p on p.id=r.user_id
      left join public.questions q on q.id=r.question_id
      left join lateral (select v q from private.attempt_content c
        cross join lateral jsonb_array_elements(c.sections) s
        cross join lateral jsonb_array_elements(s->'questions') v
        where c.attempt_id=r.attempt_id and v->>'id'=r.question_id::text limit 1) snap on true),
    'mostGiven',(select coalesce(jsonb_agg(to_jsonb(m) order by m.attempt_count desc,m.test_id),'[]'::jsonb) from (
      select a.test_id,t.name test_name,count(*) attempt_count from public.attempts a join public.tests t on t.id=a.test_id
      where a.status='submitted' and coalesce(a.session_id,'') not like 'dummy-session-%'
        and t.owner_id is null and t.kind<>'personalized'
        and exists(select 1 from private.attempt_content c where c.attempt_id=a.id)
      group by a.test_id,t.name order by count(*) desc,a.test_id limit 20
    ) m)
  ) into result;
  return result;
end $$;

create or replace function private.admin_set_user_blocked(p_user_id uuid,p_blocked boolean) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid; target public.profiles;
begin
  actor:=private.require_admin();
  if p_blocked is null then raise exception 'Invalid account status.'; end if;
  select * into target from public.profiles where id=p_user_id for update;
  if not found then raise exception 'User not found.'; end if;
  if p_blocked and (target.id=actor or target.is_admin) then raise exception 'Administrator accounts cannot be blocked here.'; end if;
  update public.profiles set is_banned=p_blocked where id=p_user_id;
end $$;



create or replace function private.ensure_active_user() returns void
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Please log in.' using errcode='42501'; end if;
  if exists(select 1 from public.profiles where id=auth.uid() and is_banned) then
    raise exception 'This account is blocked.' using errcode='42501';
  end if;
end $$;
revoke all on function private.ensure_active_user() from public,anon,authenticated;
grant execute on function private.ensure_active_user() to authenticated;
create or replace function public.start_exam_attempt(p_test_id uuid) returns uuid
language plpgsql security invoker set search_path='' as $$ begin
  perform private.ensure_active_user(); return private.start_exam_attempt(p_test_id);
end $$;
create or replace function public.save_exam_progress(p_attempt_id uuid,p_answers jsonb,p_tab_switches integer,p_last_question_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$ begin
  perform private.ensure_active_user(); return private.save_exam_progress(p_attempt_id,p_answers,p_tab_switches,p_last_question_id);
end $$;
create or replace function public.submit_exam_attempt(p_attempt_id uuid,p_answers jsonb,p_tab_switches integer,p_last_question_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$ begin
  perform private.ensure_active_user(); return private.submit_exam_attempt(p_attempt_id,p_answers,p_tab_switches,p_last_question_id);
end $$;
create or replace function public.get_exam_content(p_attempt_id uuid) returns jsonb
language plpgsql security invoker set search_path='' as $$ begin
  perform private.ensure_active_user(); return private.get_exam_content(p_attempt_id);
end $$;

create or replace function private.enforce_active_attempt() returns trigger
language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
  if auth.uid() is null then return new; end if;
  if tg_table_name='attempts' then owner_id:=new.user_id;
  else select user_id into owner_id from public.attempts where id=new.attempt_id; end if;
  if auth.uid()=owner_id and exists(select 1 from public.profiles where id=owner_id and is_banned) then
    raise exception 'This account is blocked.' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function private.enforce_active_attempt() from public,anon,authenticated;
create trigger enforce_active_attempt before insert or update on public.attempts
  for each row execute function private.enforce_active_attempt();
create trigger enforce_active_answers before insert or update on public.attempt_answers
  for each row execute function private.enforce_active_attempt();

create or replace function private.admin_resolve_report(p_report_id bigint) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid; qid uuid;
begin
  actor:=private.require_admin();
  select question_id into qid from public.error_reports where id=p_report_id;
  if not found then raise exception 'Report not found.'; end if;
  if qid is null then
    update public.error_reports set resolved=true,resolved_at=now(),resolved_by=actor where id=p_report_id;
  else
    update public.error_reports set resolved=true,resolved_at=now(),resolved_by=actor where question_id=qid;
    update public.questions set is_reported=false,reported_at=null where id=qid;
    update private.error_report_notifications set resolved=true,resolved_at=now(),resolved_by=actor where question_id=qid;
  end if;
end $$;

create or replace function private.admin_upload_question_bank(p_bank jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid; row jsonb; value text; eid uuid; tid uuid; existing public.tests; exam public.exams;
  payload jsonb; nested jsonb; n integer; duration integer; correct numeric; wrong numeric;
begin
  actor:=private.require_admin();
  if p_bank is null or jsonb_typeof(p_bank)<>'object' or octet_length(p_bank::text)>1000000 then raise exception 'Invalid question bank.'; end if;
  foreach value in array array['exam_slug','test_slug'] loop
    if coalesce(p_bank->>value,'') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_bank->>value)>100 then raise exception 'Use a valid exam and test slug.'; end if;
  end loop;
  foreach value in array array['exam_name','test_name'] loop
    if coalesce(length(btrim(p_bank->>value)),0) not between 1 and 200 then raise exception 'Exam and mock names are required.'; end if;
  end loop;
  if coalesce(p_bank->>'duration_minutes','') !~ '^[0-9]{1,4}$' then raise exception 'Duration must be a whole number of minutes.'; end if;
  duration:=(p_bank->>'duration_minutes')::integer;
  if duration not between 1 and 1440 then raise exception 'Duration must be between 1 and 1440 minutes.'; end if;
  if jsonb_typeof(p_bank->'correct_mark') is distinct from 'number' or jsonb_typeof(p_bank->'wrong_mark') is distinct from 'number' then raise exception 'Numeric marking rules are required.'; end if;
  correct:=(p_bank->>'correct_mark')::numeric; wrong:=(p_bank->>'wrong_mark')::numeric;
  if correct<=0 or correct>100 or wrong>0 or wrong < -100 then raise exception 'Invalid marking rules.'; end if;
  if jsonb_typeof(p_bank->'sections') is distinct from 'array' then raise exception 'Provide the question rows in sections.'; end if;
  n:=jsonb_array_length(p_bank->'sections');
  if n not between 1 and 500 then raise exception 'Upload between 1 and 500 questions.'; end if;
  for row in select x from jsonb_array_elements(p_bank->'sections') x loop
    if jsonb_typeof(row)<>'object' or coalesce(row->>'section_slug','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      or coalesce(length(btrim(row->>'section_name')),0) not between 1 and 200 then raise exception 'Each row needs a valid section name and slug.'; end if;
    if coalesce(row->>'position','') !~ '^[0-9]{1,5}$' or (row->>'position')::integer<1 then raise exception 'Question positions must be positive whole numbers.'; end if;
    if coalesce(length(btrim(row->>'stem')),0) not between 1 and 20000 then raise exception 'Each question needs nonempty question text.'; end if;
    if jsonb_typeof(row->'options') is distinct from 'array' then raise exception 'Each question needs four text options.'; end if;
    if jsonb_array_length(row->'options')<>4 or exists(select 1 from jsonb_array_elements(row->'options') o where jsonb_typeof(o)<>'string' or length(btrim(o#>>'{}'))=0)
      or (select count(distinct o) from jsonb_array_elements(row->'options') o)<>4 then raise exception 'Each question needs four distinct, nonempty text options.'; end if;
    if coalesce(row->>'correct_index','') !~ '^[0-3]$' then raise exception 'Correct answer indices must be between 0 and 3.'; end if;
    if coalesce(row->>'difficulty','medium') not in ('easy','medium','hard','extreme') then raise exception 'Invalid question difficulty.'; end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_bank->'sections') r group by r->>'section_slug' having count(distinct r->>'section_name')>1)
    or exists(select 1 from jsonb_array_elements(p_bank->'sections') r group by r->>'section_slug',(r->>'position')::integer having count(*)>1)
    then raise exception 'Use one name per section and unique question positions within it.'; end if;
  perform pg_advisory_xact_lock(hashtextextended('admin-upload:'||(p_bank->>'test_slug'),0));
  select * into exam from public.exams where slug=p_bank->>'exam_slug' for update;
  if found then
    eid:=exam.id;
    if exam.correct_mark<>correct or exam.wrong_mark<>wrong then raise exception 'Use the existing exam marking rules; changing them would affect other mocks.'; end if;
  else
    insert into public.exams(slug,name,status,total_questions,duration_minutes,correct_mark,wrong_mark)
      values(p_bank->>'exam_slug',p_bank->>'exam_name','live',n,duration,correct,wrong) returning id into eid;
  end if;
  select * into existing from public.tests where slug=p_bank->>'test_slug';
  if found and (existing.owner_id is not null or existing.kind='personalized' or existing.exam_id<>eid) then raise exception 'That mock slug belongs to a different exam or a private mock.'; end if;
  select jsonb_agg(jsonb_build_object('slug',g.slug,'name',g.name,'questions',g.questions) order by g.first_row) into nested from (
    select r->>'section_slug' slug,min(r->>'section_name') name,min(ord) first_row,
      jsonb_agg(r || jsonb_build_object('answer',(r->>'correct_index')::integer) order by (r->>'position')::integer) questions
    from jsonb_array_elements(p_bank->'sections') with ordinality rows(r,ord) group by r->>'section_slug'
  ) g;
  payload:=jsonb_build_object('exam_slug',p_bank->>'exam_slug','slug',p_bank->>'test_slug','name',p_bank->>'test_name','duration_minutes',duration,'sections',nested);
  update public.exams set status='live' where id=eid;
  tid:=public.seed_mock(payload);
  update public.tests set status='live' where id=tid;
  -- Restore review-only metadata and make corrected questions available again.
  update public.questions q set is_reported=false,reported_at=null,
    question_type=r->>'question_type',main_category=r->>'main_category',sub_topic=r->>'sub_topic',
    trap_details=r->>'trap_details',fastest_method=r->>'fastest_method',exam_name=p_bank->>'exam_name'
  from public.sections s,jsonb_array_elements(nested) sec,
    lateral jsonb_array_elements(sec->'questions') with ordinality questions(r,pos)
  where s.test_id=tid and s.slug=sec->>'slug' and q.section_id=s.id and q.position=pos;
  return jsonb_build_object('testId',tid,'questionCount',n);
end $$;

create or replace function public.get_admin_dashboard() returns jsonb
language sql security invoker set search_path='' as $$ select private.get_admin_dashboard() $$;
create or replace function public.admin_set_user_blocked(p_user_id uuid,p_blocked boolean) returns void
language sql security invoker set search_path='' as $$ select private.admin_set_user_blocked(p_user_id,p_blocked) $$;
create or replace function public.admin_resolve_report(p_report_id bigint) returns void
language sql security invoker set search_path='' as $$ select private.admin_resolve_report(p_report_id) $$;
create or replace function public.admin_upload_question_bank(p_bank jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.admin_upload_question_bank(p_bank) $$;
revoke all on function private.get_admin_dashboard(),private.admin_set_user_blocked(uuid,boolean),private.admin_resolve_report(bigint),private.admin_upload_question_bank(jsonb),
  public.get_admin_dashboard(),public.admin_set_user_blocked(uuid,boolean),public.admin_resolve_report(bigint),public.admin_upload_question_bank(jsonb) from public,anon,authenticated;
grant execute on function private.get_admin_dashboard(),private.admin_set_user_blocked(uuid,boolean),private.admin_resolve_report(bigint),private.admin_upload_question_bank(jsonb),
  public.get_admin_dashboard(),public.admin_set_user_blocked(uuid,boolean),public.admin_resolve_report(bigint),public.admin_upload_question_bank(jsonb) to authenticated;
