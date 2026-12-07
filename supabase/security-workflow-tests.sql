begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('97000000-0000-4000-8000-000000000001','security-admin@example.invalid','{}'),
 ('97000000-0000-4000-8000-000000000002','security-student@example.invalid','{}'),
 ('97000000-0000-4000-8000-000000000003','security-outsider@example.invalid','{}');
update public.profiles set is_admin=true where id='97000000-0000-4000-8000-000000000001';
insert into auth.sessions(id,user_id) select id,id from auth.users where email like 'security-%@example.invalid';
insert into public.exams(id,slug,name,status,total_questions,duration_minutes) values ('97000000-0000-4000-8000-000000000010','security-fixture','Security fixture','live',1,10);
insert into public.tests(id,exam_id,slug,name,status,total_questions,duration_minutes) values ('97000000-0000-4000-8000-000000000011','97000000-0000-4000-8000-000000000010','security-fixture','Security fixture','live',1,10);
insert into public.sections(id,test_id,name,slug,question_count,sort_order) values ('97000000-0000-4000-8000-000000000012','97000000-0000-4000-8000-000000000011','Fixture','fixture',1,0);
insert into public.questions(id,section_id,position,stem,options,correct_index,explanation) values ('97000000-0000-4000-8000-000000000013','97000000-0000-4000-8000-000000000012',1,'Choose A','["A","B","C","D"]',0,'A is correct');
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000001","session_id":"97000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 if private.is_admin() then raise exception 'FAIL: AAL1 admin accepted';end if;
 begin perform public.get_admin_dashboard();raise exception 'FAIL: missing MFA accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000001","session_id":"97000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
set local role authenticated;
do $$ begin if not private.is_admin() then raise exception 'FAIL: AAL2 admin rejected';end if;perform public.get_admin_dashboard();end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000002","session_id":"97000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
set local role authenticated;
select set_config('security.attempt',public.start_exam_attempt('97000000-0000-4000-8000-000000000011')::text,true);
do $$ declare first jsonb;second jsonb;begin
 first:=public.get_exam_content(current_setting('security.attempt')::uuid);
 second:=public.get_exam_content(current_setting('security.attempt')::uuid);
 if first->'sections'<>second->'sections' then raise exception 'FAIL: option order changed on resume';end if;
 if (first->'sections'->0->'questions'->0) ?| array['correct_index','answer','explanation','fastest_method','trap_details'] then raise exception 'FAIL: answer key leaked';end if;
end $$;
reset role;
do $$ declare question jsonb;begin
 select sections->0->'questions'->0 into question from private.attempt_content where attempt_id=current_setting('security.attempt')::uuid;
 if question->'options'->>((question->>'correct_index')::integer)<>'A' then raise exception 'FAIL: option permutation broke correct answer';end if;
 if (select count(distinct x) from jsonb_array_elements_text(question->'options') x)<>4 then raise exception 'FAIL: shuffle lost options';end if;
 perform set_config('security.answer',question->>'correct_index',true);
end $$;
set local role authenticated;
select public.save_exam_progress(current_setting('security.attempt')::uuid,jsonb_build_array(jsonb_build_object('question_id','97000000-0000-4000-8000-000000000013','selected_index',current_setting('security.answer')::integer,'marked',false,'visited',true,'time_ms',100)),0,null);
reset role;
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000003","session_id":"97000000-0000-4000-8000-000000000003","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 if exists(select 1 from public.attempts where id=current_setting('security.attempt')::uuid) then raise exception 'FAIL: other account reads attempt';end if;
 begin perform public.get_exam_content(current_setting('security.attempt')::uuid);raise exception 'FAIL: other account reads snapshot';exception when insufficient_privilege then null;end;
end $$;
reset role;
update public.attempts set deadline_at=clock_timestamp()-interval '1 second' where id=current_setting('security.attempt')::uuid;
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000002","session_id":"97000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
set local role authenticated;
do $$ declare expired boolean:=false;begin
 begin perform public.get_exam_content(current_setting('security.attempt')::uuid);exception when raise_exception then if sqlerrm='Attempt expired.' then expired:=true;else raise;end if;end;
 if not expired then raise exception 'FAIL: expired questions served';end if;
 if exists(select 1 from public.questions where id='97000000-0000-4000-8000-000000000013') then raise exception 'FAIL: expired question bank access';end if;
 perform public.submit_exam_attempt(current_setting('security.attempt')::uuid,'[]',0,null);
 if not exists(select 1 from public.attempts where id=current_setting('security.attempt')::uuid and status='submitted' and score=1) then raise exception 'FAIL: shuffled answer graded incorrectly';end if;
 if not ((public.get_exam_content(current_setting('security.attempt')::uuid)->'sections'->0->'questions'->0) ? 'correct_index') then raise exception 'FAIL: owned submitted review missing';end if;
end $$;
reset role;
delete from auth.sessions where id='97000000-0000-4000-8000-000000000002';
select set_config('request.jwt.claims','{"sub":"97000000-0000-4000-8000-000000000002","session_id":"97000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 if exists(select 1 from public.attempts where id=current_setting('security.attempt')::uuid) then raise exception 'FAIL: revoked session reads attempt';end if;
 begin perform public.get_exam_content(current_setting('security.attempt')::uuid);raise exception 'FAIL: revoked session reads snapshot';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from private.security_audit where event='attempt_started' and actor_id='97000000-0000-4000-8000-000000000002') then raise exception 'FAIL: missing attempt audit';end if;
 if has_function_privilege('anon','public.log_page_view(text,text,text,text,integer,integer,integer,boolean)','execute') then raise exception 'FAIL: anonymous telemetry writer';end if;
end $$;
rollback;
select 'Security checks passed: administrator MFA, cross-account ownership, revoked sessions, private keys, stable answer permutation and audit records.' result;
