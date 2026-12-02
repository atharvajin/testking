-- Synthetic fixtures only; every change is rolled back. Run with the SQL editor or psql as postgres.
begin;
insert into auth.users(id,email) values
 ('10000000-0000-4000-8000-000000000001','testking-check-1@example.invalid'),
 ('10000000-0000-4000-8000-000000000002','testking-check-2@example.invalid');
insert into public.exams(id,slug,name,status,total_questions,duration_minutes,correct_mark,wrong_mark)
 values('20000000-0000-4000-8000-000000000001','testking-regression','Regression exam','live',3,60,2,-0.5);
insert into public.tests(id,exam_id,slug,name,status,total_questions,duration_minutes)
 values('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','testking-regression-paper','Regression paper','live',3,60);
insert into public.sections(id,test_id,name,slug,question_count,sort_order)
 values('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Regression section','regression',3,0);
insert into public.questions(id,section_id,position,stem,options,correct_index,explanation) values
 ('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1,'One plus one?','["2","3","4","5"]',0,'One plus one equals two.'),
 ('50000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',2,'Two plus two?','["4","5","6","7"]',0,'Two plus two equals four.'),
 ('50000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000001',3,'Three plus three?','["6","7","8","9"]',0,'Three plus three equals six.');


insert into public.tests(id,exam_id,slug,name,total_questions,duration_minutes)
 values('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','second-paper','Second paper',1,10);
insert into public.sections(id,test_id,name,slug,question_count,sort_order)
 values('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Second section','second',1,0);
insert into public.questions(id,section_id,position,stem,options,correct_index,trap_details,fastest_method)
 values('50000000-0000-4000-8000-000000000004','40000000-0000-4000-8000-000000000002',1,'Historical question','["A","B","C","D"]',0,'Secret trap','Secret method');
update public.questions set topic=case when id='50000000-0000-4000-8000-000000000004' then 'Algebra' else 'Addition' end;
insert into public.tests(id,exam_id,slug,name,total_questions,duration_minutes)
 values('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','unseen-bank','Unseen bank',3,10);
insert into public.sections(id,test_id,name,slug,question_count,sort_order)
 values('40000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000003','Unseen section','unseen',3,0);
insert into public.questions(id,section_id,position,stem,options,correct_index,topic,trap_details,fastest_method) values
 ('50000000-0000-4000-8000-000000000005','40000000-0000-4000-8000-000000000003',1,'Fresh addition','["A","B","C","D"]',0,'Addition','Trap','Method'),
 ('50000000-0000-4000-8000-000000000006','40000000-0000-4000-8000-000000000003',2,'Fresh algebra A','["A","B","C","D"]',0,'Algebra','Trap','Method'),
 ('50000000-0000-4000-8000-000000000007','40000000-0000-4000-8000-000000000003',3,'Fresh algebra B','["A","B","C","D"]',0,'Algebra','Trap','Method');
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
select set_config('testking.first',public.start_exam_attempt('30000000-0000-4000-8000-000000000001')::text,true);
select set_config('testking.second',public.start_exam_attempt('30000000-0000-4000-8000-000000000002')::text,true);
reset role;
update public.attempts set submit_after=now()-interval '1 minute' where user_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
select public.submit_exam_attempt(current_setting('testking.first')::uuid,'[
 {"question_id":"50000000-0000-4000-8000-000000000001","selected_index":0,"marked":false,"visited":true},
 {"question_id":"50000000-0000-4000-8000-000000000002","selected_index":1,"marked":false,"visited":true}]',0,null);
select public.submit_exam_attempt(current_setting('testking.second')::uuid,'[
 {"question_id":"50000000-0000-4000-8000-000000000004","selected_index":1,"marked":false,"visited":true}]',0,null);
-- Repeating a mistake must not duplicate it in the list or compiled mock.
select set_config('testking.repeat',public.start_exam_attempt('30000000-0000-4000-8000-000000000002')::text,true);
reset role;
update public.questions set stem='Edited later',correct_index=1 where id='50000000-0000-4000-8000-000000000004';
set local role authenticated;
select public.submit_exam_attempt(current_setting('testking.repeat')::uuid,'[
 {"question_id":"50000000-0000-4000-8000-000000000004","selected_index":1,"marked":false,"visited":true}]',0,null);
reset role;
delete from public.questions where id='50000000-0000-4000-8000-000000000004';
set local role authenticated;
do $$ declare result jsonb; content jsonb; before_count integer; failed boolean := false; begin
  result := public.get_user_incorrect_questions();
  if jsonb_array_length(result)<>2 then raise exception 'FAIL: unique mistakes across mocks, excluding correct/skipped'; end if;
  if not exists(select 1 from jsonb_array_elements(result) q where q->'question'->>'stem'='Historical question' and q->>'correctIndex'='0') then raise exception 'FAIL: historical snapshot lost after bank edit/delete'; end if;
  select count(*) into before_count from public.tests;
  begin
    perform public.create_personalized_mock(array['50000000-0000-4000-8000-000000000001'::uuid],'Invalid');
  exception when raise_exception then failed := true; end;
  if not failed or (select count(*) from public.tests)<>before_count then raise exception 'FAIL: accepts non-mistake or creates partial mock'; end if;
  result := public.create_personalized_mock(array['50000000-0000-4000-8000-000000000002'::uuid,'50000000-0000-4000-8000-000000000004'::uuid,'50000000-0000-4000-8000-000000000002'::uuid],'Personal practice');
  perform set_config('testking.practice',result->>'attemptId',true);
  perform set_config('testking.practice_test',result->>'testId',true);
  if result->>'questionCount'<>'2' then raise exception 'FAIL: duplicate compilation'; end if;
  if jsonb_array_length(public.get_user_incorrect_questions())<>2 then raise exception 'FAIL: creation prematurely masters questions'; end if;
  content := public.get_exam_content((result->>'attemptId')::uuid);
  if exists(select 1 from jsonb_array_elements(content->'sections'->0->'questions') q where q->>'id' in ('50000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000003','50000000-0000-4000-8000-000000000004')) then raise exception 'FAIL: previously seen question reused'; end if;
  if not exists(select 1 from jsonb_array_elements(content->'sections'->0->'questions') q where q->>'topic'='Addition')
     or not exists(select 1 from jsonb_array_elements(content->'sections'->0->'questions') q where q->>'topic'='Algebra') then raise exception 'FAIL: concept coverage'; end if;
  if exists(select 1 from jsonb_array_elements(content->'sections'->0->'questions') q where q ?| array['correct_index','explanation','fastest_method','trap_details']) then raise exception 'FAIL: solutions leaked to runner'; end if;
  begin perform correct_index from public.questions limit 1; raise exception 'FAIL: bank answer-key access'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002"}',true);
set local role authenticated;
do $$ declare failed boolean := false; begin
  if public.get_user_incorrect_questions()<>'[]'::jsonb then raise exception 'FAIL: other user sees mistakes'; end if;
  if exists(select 1 from public.tests where id=current_setting('testking.practice_test')::uuid) then raise exception 'FAIL: private mock is public'; end if;
  begin perform public.create_personalized_mock(array['50000000-0000-4000-8000-000000000002'::uuid],'Stolen'); exception when raise_exception then failed := true; end;
  if not failed then raise exception 'FAIL: other user compiles questions'; end if;
  begin perform public.get_exam_content(current_setting('testking.practice')::uuid); raise exception 'FAIL: stolen snapshot'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001"}',true);
set local role authenticated;
do $$ declare aid uuid := current_setting('testking.practice')::uuid; result jsonb; qid uuid; failed boolean := false; before_count integer; begin
  -- Concept practice scores new questions and preserves original mistake history.
  perform public.submit_exam_attempt(aid,'[{"question_id":"50000000-0000-4000-8000-000000000005","selected_index":0,"marked":false,"visited":true}]',0,null);
  if (select score from public.attempts where id=aid)<>1 then raise exception 'FAIL: practice score'; end if;
  if jsonb_array_length(public.get_user_incorrect_questions())<>2 then raise exception 'FAIL: concept practice erased original mistakes'; end if;
  perform public.submit_exam_attempt(aid,'[]',0,null);
  if jsonb_array_length(public.get_user_incorrect_questions())<>2 then raise exception 'FAIL: repeated submit changes mistakes'; end if;
  select count(*) into before_count from public.tests;
  begin
    perform public.create_personalized_mock(array['50000000-0000-4000-8000-000000000002'::uuid],'Exhausted concept');
  exception when raise_exception then failed := true; end;
  if not failed or (select count(*) from public.tests)<>before_count then raise exception 'FAIL: exhausted concept reuses questions or creates partial mock'; end if;
  result := public.create_personalized_mock(array['50000000-0000-4000-8000-000000000004'::uuid],'Retry algebra');
  qid := (public.get_exam_content((result->>'attemptId')::uuid)->'sections'->0->'questions'->0->>'id')::uuid;
  perform public.submit_exam_attempt((result->>'attemptId')::uuid,jsonb_build_array(jsonb_build_object('question_id',qid,'selected_index',2,'marked',false,'visited',true)),0,null);
  result := public.get_user_incorrect_questions();
  if jsonb_array_length(result)<>3 or not exists(select 1 from jsonb_array_elements(result) q where q->>'questionId'=qid::text and q->>'selectedIndex'='2') then raise exception 'FAIL: new wrong answer not tracked'; end if;
  delete from public.user_incorrect_questions where user_id='10000000-0000-4000-8000-000000000001';
  if public.get_user_incorrect_questions()<>'[]'::jsonb then raise exception 'FAIL: manual mastery'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.get_user_incorrect_questions(); raise exception 'FAIL: anonymous mistakes'; exception when insufficient_privilege then null; end;
  begin perform public.create_personalized_mock(array['50000000-0000-4000-8000-000000000002'::uuid],'Guest'); raise exception 'FAIL: anonymous compilation'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Personalized mock regression checks passed; synthetic fixtures rolled back.' as result;
