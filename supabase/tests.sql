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

set local role anon;
do $$ begin
  begin perform correct_index from public.questions limit 1; raise exception 'FAIL: anonymous answer-key access'; exception when insufficient_privilege then null; end;
  begin perform public.start_exam_attempt('30000000-0000-4000-8000-000000000001'); raise exception 'FAIL: anonymous attempt creation'; exception when insufficient_privilege then null; end;
  begin perform public.seed_mock('{}'); raise exception 'FAIL: anonymous import access'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$ declare aid uuid; content jsonb; failed boolean; begin
  aid := public.start_exam_attempt('30000000-0000-4000-8000-000000000001');
  perform set_config('testking.attempt',aid::text,true);
  if public.start_exam_attempt('30000000-0000-4000-8000-000000000001')<>aid then raise exception 'FAIL: duplicate active attempt'; end if;
  content := public.get_exam_content(aid);
  if (content->'sections'->0->'questions'->0) ? 'correct_index' or (content->'sections'->0->'questions'->0) ? 'explanation' then raise exception 'FAIL: answer keys in runner'; end if;
  begin perform correct_index from public.questions limit 1; raise exception 'FAIL: authenticated answer-key access'; exception when insufficient_privilege then null; end;
  begin update public.attempts set score=999 where id=aid; raise exception 'FAIL: direct score tampering'; exception when insufficient_privilege then null; end;
  begin insert into public.ai_explanations(question_id,body) values('50000000-0000-4000-8000-000000000001','poison'); raise exception 'FAIL: cache tampering'; exception when insufficient_privilege then null; end;
  begin perform public.seed_mock('{}'); raise exception 'FAIL: authenticated import access'; exception when insufficient_privilege then null; end;
  failed := false;
  begin perform public.submit_exam_attempt(aid,'[]',0,null); exception when raise_exception then failed := true; end;
  if not failed then raise exception 'FAIL: early submission'; end if;
  failed := false;
  begin perform public.save_exam_progress(aid,'[{"question_id":"50000000-0000-4000-8000-000000000099","selected_index":0,"marked":false,"visited":true}]',0,null); exception when raise_exception then failed := true; end;
  if not failed then raise exception 'FAIL: cross-test question'; end if;
  failed := false;
  begin perform public.save_exam_progress(aid,'[{"question_id":"50000000-0000-4000-8000-000000000001","selected_index":4,"marked":false,"visited":true}]',0,null); exception when raise_exception then failed := true; end;
  if not failed then raise exception 'FAIL: option bounds'; end if;
  perform public.save_exam_progress(aid,'[{"question_id":"50000000-0000-4000-8000-000000000001","selected_index":0,"marked":true,"visited":true}]',2,'50000000-0000-4000-8000-000000000001');
end $$;
reset role;

-- Changing the live question bank must not change an existing attempt's scoring or review.
update public.questions set correct_index=1,stem='Edited later' where id='50000000-0000-4000-8000-000000000001';
update public.attempts set submit_after=now()-interval '1 minute' where id=current_setting('testking.attempt')::uuid;
set local role authenticated;
do $$ declare aid uuid := current_setting('testking.attempt')::uuid; a public.attempts; content jsonb; begin
  perform public.submit_exam_attempt(aid,'[{"question_id":"50000000-0000-4000-8000-000000000002","selected_index":1,"marked":false,"visited":true}]',4,'50000000-0000-4000-8000-000000000002');
  select * into a from public.attempts where id=aid;
  if a.score<>1.5 or a.correct_count<>1 or a.wrong_count<>1 or a.unattempted_count<>1 or a.tab_switches<>4 then raise exception 'FAIL: atomic scoring or metadata'; end if;
  content := public.get_exam_content(aid);
  if content->'sections'->0->'questions'->0->>'stem'<>'One plus one?' then raise exception 'FAIL: snapshot changed'; end if;
  if content->'sections'->0->'questions'->0->>'correct_index'<>'0' then raise exception 'FAIL: snapshot key changed'; end if;
  perform public.submit_exam_attempt(aid,'[]',0,null);
  if (select score from public.attempts where id=aid)<>1.5 then raise exception 'FAIL: submission is not idempotent'; end if;
end $$;
reset role;

select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  if exists(select 1 from public.attempts where id=current_setting('testking.attempt')::uuid) then raise exception 'FAIL: other user can read attempt'; end if;
  begin perform public.get_exam_content(current_setting('testking.attempt')::uuid); raise exception 'FAIL: other user can read snapshot'; exception when insufficient_privilege then null; end;
  begin perform public.submit_exam_attempt(current_setting('testking.attempt')::uuid,'[]',0,null); raise exception 'FAIL: other user can submit attempt'; exception when insufficient_privilege then null; end;
end $$;
reset role;

select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
select set_config('testking.expired',public.start_exam_attempt('30000000-0000-4000-8000-000000000001')::text,true);
reset role;
update public.attempts set deadline_at=now()-interval '1 second',submit_after=now()-interval '1 minute'
  where id=current_setting('testking.expired')::uuid;
set local role authenticated;
do $$ declare aid uuid := current_setting('testking.expired')::uuid; result jsonb; i integer; begin
  result := public.save_exam_progress(aid,'[]',0,null);
  if not (result->>'expired')::boolean then raise exception 'FAIL: expired progress accepted'; end if;
  result := public.submit_exam_attempt(aid,'[{"question_id":"50000000-0000-4000-8000-000000000001","selected_index":1,"marked":false,"visited":true}]',0,null);
  if not (result->>'unsaved_expired')::boolean or (select correct_count from public.attempts where id=aid)<>0 then raise exception 'FAIL: late answers scored'; end if;
  for i in 1..10 loop if not public.claim_ai_request() then raise exception 'FAIL: quota denied too early'; end if; end loop;
  if public.claim_ai_request() then raise exception 'FAIL: AI quota not enforced'; end if;
end $$;
reset role;
rollback;
select 'All database regression checks passed; synthetic fixtures rolled back.' as result;
