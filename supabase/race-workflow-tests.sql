begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('94000000-0000-4000-8000-000000000001','race-student@example.invalid','{}'),
 ('94000000-0000-4000-8000-000000000002','race-peer@example.invalid','{}'),
 ('94000000-0000-4000-8000-000000000003','race-outsider@example.invalid','{}'),
 ('94000000-0000-4000-8000-000000000004','guest-race@guest.testking.dev','{}');
insert into public.exams(slug,name,status,total_questions,duration_minutes,correct_mark,wrong_mark)
 values('race-check','Race check','live',2,10,1,-0.25);
select set_config('race.test',public.seed_mock('{"exam_slug":"race-check","slug":"race-check-paper","name":"Race check paper","duration_minutes":10,"sections":[{"slug":"english","name":"English","questions":[{"stem":"First question","options":["A","B","C","D"],"answer":0,"explanation":"A is right","difficulty":"medium"},{"stem":"Second question","options":["A","B","C","D"],"answer":1,"explanation":"B is right","difficulty":"medium"}]}]}'::jsonb)::text,true);
select set_config('race.q1',q.id::text,true) from public.questions q join public.sections s on s.id=q.section_id where s.test_id=current_setting('race.test')::uuid and q.position=1;
select set_config('race.q2',q.id::text,true) from public.questions q join public.sections s on s.id=q.section_id where s.test_id=current_setting('race.test')::uuid and q.position=2;
select set_config('request.jwt.claims','{"sub":"94000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select set_config('race.peer_attempt',public.start_exam_attempt(current_setting('race.test')::uuid)::text,true);
select public.save_exam_progress(current_setting('race.peer_attempt')::uuid,jsonb_build_array(
 jsonb_build_object('question_id',current_setting('race.q1'),'selected_index',0,'marked',false,'visited',true,'time_ms',20000),
 jsonb_build_object('question_id',current_setting('race.q2'),'selected_index',0,'marked',false,'visited',true,'time_ms',90000)),0,null);
select public.submit_exam_attempt(current_setting('race.peer_attempt')::uuid,'[]',0,null);
reset role;
-- All fixture requests share one transaction timestamp; order their completed runs explicitly.
update public.attempts set submitted_at=started_at where id=current_setting('race.peer_attempt')::uuid;
do $$ begin
 if not exists(select 1 from private.attempt_race_runs where attempt_id=current_setting('race.peer_attempt')::uuid and duration_ms is not null and points->-1->>1='2') then raise exception 'FAIL: completed progress not recorded'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"94000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
select set_config('race.student_attempt',public.start_exam_attempt(current_setting('race.test')::uuid)::text,true);
do $$ declare result jsonb; begin
 result:=public.get_attempt_race(current_setting('race.student_attempt')::uuid);
 if result->'topper'='null'::jsonb or result->'personalBest'<>'null'::jsonb or result->'points'<>'null'::jsonb then raise exception 'FAIL: initial ghost availability or own timeline exposed'; end if;
 if result::text like '%race-peer%' or result::text like '%selected_index%' or result::text like '%correct_index%' then raise exception 'FAIL: ghost leaks another student identity or answer key'; end if;
 if not exists(select 1 from jsonb_array_elements(result->'questionTimes') t where t->>'questionId'=current_setting('race.q1') and t->>'averageMs'='20000' and t->>'samples'='1') then raise exception 'FAIL: correct solve average missing: %',result; end if;
 if exists(select 1 from jsonb_array_elements(result->'questionTimes') t where t->>'questionId'=current_setting('race.q2') and t->'averageMs'<>'null'::jsonb) then raise exception 'FAIL: wrong attempts counted as solved'; end if;
 begin perform public.get_attempt_race(current_setting('race.peer_attempt')::uuid); raise exception 'FAIL: read another attempt'; exception when insufficient_privilege then null; end;
 begin perform points from private.attempt_race_runs; raise exception 'FAIL: raw race data readable'; exception when insufficient_privilege then null; end;
end $$;
select public.save_exam_progress(current_setting('race.student_attempt')::uuid,jsonb_build_array(jsonb_build_object('question_id',current_setting('race.q1'),'selected_index',0,'marked',false,'visited',true,'time_ms',30000)),0,null);
select public.submit_exam_attempt(current_setting('race.student_attempt')::uuid,'[]',0,null);
do $$ declare result jsonb; begin
 result:=public.get_attempt_race(current_setting('race.student_attempt')::uuid);
 if result->'points'='null'::jsonb then raise exception 'FAIL: own replay unavailable'; end if;
end $$;
reset role;
update public.attempts set submitted_at=started_at where id=current_setting('race.student_attempt')::uuid;
set local role authenticated;
select set_config('race.retake',public.start_exam_attempt(current_setting('race.test')::uuid)::text,true);
do $$ begin
 if public.get_attempt_race(current_setting('race.retake')::uuid)->'personalBest'='null'::jsonb then raise exception 'FAIL: personal best missing'; end if;
end $$;
reset role;
-- A higher-scoring sample record must never replace a genuine ghost or affect averages.
update public.attempts set session_id='dummy-session-race-check',score=999 where id=current_setting('race.peer_attempt')::uuid;
set local role authenticated;
do $$ declare result jsonb; begin
 result:=public.get_attempt_race(current_setting('race.retake')::uuid);
 if result->'topper'<>result->'personalBest' then raise exception 'FAIL: sample attempt selected'; end if;
 if exists(select 1 from jsonb_array_elements(result->'questionTimes') t where (t->>'samples')::integer<>0) then raise exception 'FAIL: samples contaminate averages'; end if;
end $$;
reset role;
-- A live bank edit cannot make an old paper into a comparable race or solve average.
update private.attempt_content set sections=jsonb_set(sections,'{0,questions,0,stem}','"Changed question"') where attempt_id=current_setting('race.retake')::uuid;
set local role authenticated;
do $$ begin
 if public.get_attempt_race(current_setting('race.retake')::uuid)->'personalBest'<>'null'::jsonb then raise exception 'FAIL: mismatched paper accepted'; end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"94000000-0000-4000-8000-000000000004","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
 begin perform public.get_attempt_race(current_setting('race.student_attempt')::uuid); raise exception 'FAIL: guest reads registered replay'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform public.get_attempt_race(current_setting('race.student_attempt')::uuid); raise exception 'FAIL: anonymous replay'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Race checks passed: recording, replay ownership, genuine ghosts, personal best, matching questions, and correct-solve averages.' as result;
