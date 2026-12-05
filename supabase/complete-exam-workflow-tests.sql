begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('95000000-0000-4000-8000-000000000001','publish-admin@example.invalid','{}'),
 ('95000000-0000-4000-8000-000000000002','save-student@example.invalid','{}'),
 ('95000000-0000-4000-8000-000000000003','save-outsider@example.invalid','{}');
update public.profiles set is_admin=true where id='95000000-0000-4000-8000-000000000001';
select set_config('flow.details','{"exam_slug":"flow-check","exam_name":"Flow check","test_slug":"flow-check-pyq","test_name":"Flow PYQ","duration_minutes":10,"correct_mark":1,"wrong_mark":-0.25,"mock_type":"pyq","difficulty":"hard"}',true);
insert into public.question_banks(id,file_name,mime_type,size_bytes,storage_path,status,question_count,uploaded_by,mock_type,difficulty,parsed_sections) values
 ('95000000-0000-4000-8000-000000000010','flow.csv','text/csv',100,'flow-fixture.csv','parsed',1,'95000000-0000-4000-8000-000000000001','pyq','hard','[{"section_name":"English","section_slug":"english","position":1,"stem":"Fixture question","options":["A","B","C","D"],"correct_index":0,"difficulty":"hard"}]');
select set_config('request.jwt.claims','{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin begin perform public.admin_publish_question_bank('95000000-0000-4000-8000-000000000010',current_setting('flow.details')::jsonb);raise exception 'FAIL: student publishes';exception when insufficient_privilege then null;end;end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"95000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$ declare failed boolean:=false; result jsonb; begin
 begin perform public.admin_publish_question_bank('95000000-0000-4000-8000-000000000010',jsonb_set(current_setting('flow.details')::jsonb,'{mock_type}','"full_length"'));exception when raise_exception then failed:=true;end;
 if not failed then raise exception 'FAIL: filtered minimum bypass';end if;
 if exists(select 1 from public.exams where slug='flow-check') then raise exception 'FAIL: failed publication left partial exam';end if;
 result:=public.admin_publish_question_bank('95000000-0000-4000-8000-000000000010',current_setting('flow.details')::jsonb);
 perform set_config('flow.test',result->>'testId',true);
 if not exists(select 1 from public.tests where id=(result->>'testId')::uuid and kind='pyq' and difficulty='hard' and status='live' and owner_id is null) then raise exception 'FAIL: wrong published metadata';end if;
 if not exists(select 1 from public.question_banks where id='95000000-0000-4000-8000-000000000010' and status='imported' and imported_test_id=(result->>'testId')::uuid) then raise exception 'FAIL: bank and mock not linked atomically';end if;
 if public.admin_publish_question_bank('95000000-0000-4000-8000-000000000010',current_setting('flow.details')::jsonb)<>result then raise exception 'FAIL: duplicate publishing';end if;
end $$;
reset role;
set local role anon;
do $$ begin if not exists(select 1 from public.tests where id=current_setting('flow.test')::uuid and status='live') then raise exception 'FAIL: published test absent from public catalogue';end if;end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"95000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select set_config('flow.attempt',public.start_exam_attempt(current_setting('flow.test')::uuid)::text,true);
select set_config('flow.question',public.get_exam_content(current_setting('flow.attempt')::uuid)->'sections'->0->'questions'->0->>'id',true);
select public.save_exam_progress(current_setting('flow.attempt')::uuid,jsonb_build_array(jsonb_build_object('question_id',current_setting('flow.question'),'selected_index',0,'marked',false,'visited',true,'time_ms',4000)),0,null,'95000000-0000-4000-8000-000000000020');
select public.save_exam_progress(current_setting('flow.attempt')::uuid,jsonb_build_array(jsonb_build_object('question_id',current_setting('flow.question'),'selected_index',2,'marked',false,'visited',true,'time_ms',4000)),0,null,'95000000-0000-4000-8000-000000000020');
do $$ begin
 if not exists(select 1 from public.attempt_answers where attempt_id=current_setting('flow.attempt')::uuid and time_ms=4000 and selected_index=0) then raise exception 'FAIL: repeated batch counted twice or changed answer';end if;
 if not exists(select 1 from public.attempts where id=current_setting('flow.attempt')::uuid and difficulty='hard') then raise exception 'FAIL: attempt difficulty chosen incorrectly';end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"95000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
set local role authenticated;
do $$ begin begin perform public.save_exam_progress(current_setting('flow.attempt')::uuid,'[]',0,null,'95000000-0000-4000-8000-000000000020');raise exception 'FAIL: receipt bypasses ownership';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
select 'Complete workflow checks passed: atomic publishing, PYQ/difficulty metadata, catalogue access, duplicate-save protection, and ownership.' result;
