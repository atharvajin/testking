begin;
-- Run standalone with the legacy fixture; the workflow runner repeats with anonymous Auth.
insert into auth.users(id,email,raw_user_meta_data,is_anonymous) values
 ('92000000-0000-4000-8000-000000000001',
  case when current_setting('testking.fixture_anonymous_guest',true) = 'on' then null else 'guest-workflow@guest.testking.dev' end,
  '{"full_name":"Guest","is_admin":true}', coalesce(current_setting('testking.fixture_anonymous_guest',true) = 'on',false)),
 ('92000000-0000-4000-8000-000000000002','guest-owner@example.invalid','{"full_name":"Registered student"}',false),
 ('92000000-0000-4000-8000-000000000003','guest-non-owner@example.invalid','{}',false);
-- Only local empty databases need fixture papers. Live tests reuse catalog papers and roll back all attempts.
do $$ begin
  if not exists(select 1 from public.tests where slug='snap-mock-1') then
    insert into public.exams(slug,name,status,total_questions,duration_minutes,correct_mark,wrong_mark) values('guest-check','Guest check','live',1,60,1,-0.25);
    perform public.seed_mock('{"exam_slug":"guest-check","slug":"snap-mock-1","name":"Guest trial","duration_minutes":60,"sections":[{"slug":"english","name":"English","questions":[{"stem":"Question","options":["A","B","C","D"],"answer":0,"explanation":"Answer A","difficulty":"medium"}]}]}'::jsonb);
    perform public.seed_mock('{"exam_slug":"guest-check","slug":"guest-check-other","name":"Other mock","duration_minutes":60,"sections":[{"slug":"english","name":"English","questions":[{"stem":"Question","options":["A","B","C","D"],"answer":0,"explanation":"Answer A","difficulty":"medium"}]}]}'::jsonb);
  end if;
end $$;
select set_config('guest.mock',id::text,true) from public.tests where slug='snap-mock-1';
select set_config('guest.other',id::text,true) from public.tests where slug<>'snap-mock-1' and status='live' limit 1;
select set_config('request.jwt.claims','{"sub":"92000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  begin perform public.start_exam_attempt(current_setting('guest.other')::uuid); raise exception 'FAIL: guest starts another mock'; exception when insufficient_privilege then null; end;
end $$;
select set_config('guest.attempt',public.start_exam_attempt(current_setting('guest.mock')::uuid)::text,true);
do $$ declare content jsonb; begin
  if public.start_exam_attempt(current_setting('guest.mock')::uuid)::text<>current_setting('guest.attempt') then raise exception 'FAIL: guest resume duplicated attempt'; end if;
  content:=public.get_exam_content(current_setting('guest.attempt')::uuid);
  if public.get_attempt_race(current_setting('guest.attempt')::uuid)->'points'<>'null'::jsonb then raise exception 'FAIL: guest sees private replay while taking trial'; end if;
  if content->'sections'->0->'questions'->0 ? 'correct_index' then raise exception 'FAIL: guest sees answers during trial'; end if;
end $$;
reset role;
update public.attempts set submit_after=started_at where id=current_setting('guest.attempt')::uuid;
set local role authenticated;
select public.submit_exam_attempt(current_setting('guest.attempt')::uuid,'[]',0,null);
do $$ begin
  if exists(select 1 from public.attempts where id=current_setting('guest.attempt')::uuid) then raise exception 'FAIL: guest reads submitted score via table'; end if;
  if public.guest_trial_attempt()->>'status'<>'submitted' then raise exception 'FAIL: submitted gate state unavailable'; end if;
  begin perform public.get_exam_content(current_setting('guest.attempt')::uuid); raise exception 'FAIL: guest reads submitted solutions'; exception when insufficient_privilege then null; end;
  begin perform public.get_attempt_race(current_setting('guest.attempt')::uuid); raise exception 'FAIL: guest reads submitted replay'; exception when insufficient_privilege then null; end;
  begin perform public.get_user_incorrect_questions(); raise exception 'FAIL: guest bypasses via notebook'; exception when insufficient_privilege then null; end;
  begin perform public.start_exam_attempt(current_setting('guest.mock')::uuid); raise exception 'FAIL: guest starts second trial'; exception when insufficient_privilege then null; end;
end $$;
select set_config('guest.secret',public.prepare_guest_claim(current_setting('guest.attempt')::uuid)::text,true);
reset role;
select set_config('request.jwt.claims','{"sub":"92000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  begin perform public.claim_guest_attempt(current_setting('guest.attempt')::uuid); raise exception 'FAIL: claim by guessing attempt ID'; exception when insufficient_privilege then null; end;
  begin perform public.claim_guest_attempt(current_setting('guest.attempt')::uuid,gen_random_uuid()); raise exception 'FAIL: claim with wrong secret'; exception when insufficient_privilege then null; end;
  begin perform public.prepare_guest_claim(current_setting('guest.attempt')::uuid); raise exception 'FAIL: other account obtains secret'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"92000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select public.claim_guest_attempt(current_setting('guest.attempt')::uuid,current_setting('guest.secret')::uuid);
do $$ declare content jsonb; begin
  if not exists(select 1 from public.attempts where id=current_setting('guest.attempt')::uuid and user_id=auth.uid() and status='submitted' and score=0) then raise exception 'FAIL: ownership, score, or submitted result lost'; end if;
  content:=public.get_exam_content(current_setting('guest.attempt')::uuid);
  if not(content->'sections'->0->'questions'->0 ? 'correct_index') then raise exception 'FAIL: registered owner cannot see solution'; end if;
  if not public.claim_guest_attempt(current_setting('guest.attempt')::uuid,current_setting('guest.secret')::uuid) then raise exception 'FAIL: claim retry'; end if;
  perform public.start_exam_attempt(current_setting('guest.other')::uuid);
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"92000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  begin perform public.get_exam_content(current_setting('guest.attempt')::uuid); raise exception 'FAIL: guest accesses claimed result'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Guest workflow checks passed: one Mock 1 trial, hidden results, ownership proof, account transfer and registered access.' as result;
