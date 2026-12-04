begin;
insert into auth.users(id,email,raw_user_meta_data,last_sign_in_at) values
 ('91000000-0000-4000-8000-000000000001','workflow-admin@example.invalid','{"full_name":"Workflow admin"}',now()),
 ('91000000-0000-4000-8000-000000000002','workflow-student@example.invalid','{"full_name":"Workflow student","is_admin":true}',now());
update public.profiles set is_admin=true where id='91000000-0000-4000-8000-000000000001';
select set_config('admin.bank','{"exam_slug":"workflow-check","exam_name":"Workflow exam","test_slug":"workflow-check-paper","test_name":"Workflow paper","duration_minutes":10,"correct_mark":1,"wrong_mark":-0.25,"sections":[{"section_name":"Reasoning","section_slug":"reasoning","position":20,"stem":"Second input row","options":["A","B","C","D"],"correct_index":0,"difficulty":"hard"},{"section_name":"Reasoning","section_slug":"reasoning","position":10,"stem":"First input row","options":["E","F","G","H"],"correct_index":2,"topic":"Algebra"},{"section_name":"English","section_slug":"english","position":1,"stem":"English question","options":["I","J","K","L"],"correct_index":1}]}',true);
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  begin perform public.get_admin_dashboard(); raise exception 'FAIL: student dashboard access'; exception when insufficient_privilege then null; end;
  begin perform public.admin_upload_question_bank(current_setting('admin.bank')::jsonb); raise exception 'FAIL: student import'; exception when insufficient_privilege then null; end;
  begin perform public.admin_set_user_blocked('91000000-0000-4000-8000-000000000001',true); raise exception 'FAIL: student blocks admin'; exception when insufficient_privilege then null; end;
  begin perform public.admin_resolve_report(1); raise exception 'FAIL: student resolves reports'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$ declare bank jsonb:=current_setting('admin.bank')::jsonb; result jsonb; failed boolean:=false; tid uuid; begin
  result:=public.admin_upload_question_bank(bank);
  tid:=(result->>'testId')::uuid;
  perform set_config('admin.mock_id',tid::text,true);
  if result->>'questionCount'<>'3' then raise exception 'FAIL: import count'; end if;
  if (select total_questions from public.tests where id=tid)<>3 then raise exception 'FAIL: test metadata'; end if;
  result:=public.get_admin_dashboard();
  if not exists(select 1 from jsonb_array_elements(result->'users') u where u->>'id'='91000000-0000-4000-8000-000000000002' and u ? 'last_login_at') then raise exception 'FAIL: user list shape'; end if;
  begin perform public.admin_set_user_blocked(auth.uid(),true); exception when raise_exception then failed:=true; end;
  if not failed then raise exception 'FAIL: self-block allowed'; end if;
  failed:=false;
  begin perform public.admin_upload_question_bank(jsonb_set(bank,'{sections,0,options}','["A","A","C","D"]')); exception when raise_exception then failed:=true; end;
  if not failed then raise exception 'FAIL: invalid options accepted'; end if;
  failed:=false;
  begin perform public.admin_upload_question_bank(jsonb_set(bank,'{correct_mark}','2')); exception when raise_exception then failed:=true; end;
  if not failed then raise exception 'FAIL: existing exam rules overwritten'; end if;
end $$;
reset role;
-- A later database constraint failure must roll the entire import back too.
update public.tests set name='Original title' where id=current_setting('admin.mock_id')::uuid;
set local role authenticated;
do $$ declare bank jsonb:=current_setting('admin.bank')::jsonb; failed boolean:=false; begin
  begin perform public.admin_upload_question_bank(jsonb_set(bank,'{exam_slug}','"workflow-conflicting-exam"')); exception when raise_exception then failed:=true; end;
  if not failed or exists(select 1 from public.exams where slug='workflow-conflicting-exam') or (select name from public.tests where id=current_setting('admin.mock_id')::uuid)<>'Original title' then raise exception 'FAIL: failed import left partial writes'; end if;
end $$;
reset role;
-- Get the normalized, sorted first question without exposing its key to a normal user.
select set_config('admin.question_id',q.id::text,true) from public.questions q join public.sections s on s.id=q.section_id
 where s.test_id=current_setting('admin.mock_id')::uuid and s.slug='reasoning' and q.position=1;
do $$ begin
  if (select stem from public.questions where id=current_setting('admin.question_id')::uuid)<>'First input row' then raise exception 'FAIL: upload positions ignored'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select set_config('admin.attempt_id',public.start_exam_attempt(current_setting('admin.mock_id')::uuid)::text,true);
select public.submit_exam_attempt(current_setting('admin.attempt_id')::uuid,jsonb_build_array(jsonb_build_object('question_id',current_setting('admin.question_id'),'selected_index',0,'marked',false,'visited',true)),0,null);
select public.report_error(current_setting('admin.attempt_id')::uuid,current_setting('admin.question_id')::uuid,'wrong_answer','Synthetic admin review check');
reset role;
select set_config('admin.report_id',id::text,true) from public.error_reports where attempt_id=current_setting('admin.attempt_id')::uuid;
update public.questions set stem='Edited after report' where id=current_setting('admin.question_id')::uuid;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$ declare result jsonb; begin
  result:=public.get_admin_dashboard();
  if not exists(select 1 from jsonb_array_elements(result->'reported') r where r->>'id'=current_setting('admin.report_id') and r->>'question_stem'='First input row' and r->>'message'='Synthetic admin review check') then raise exception 'FAIL: report details or historical question lost'; end if;
  if not exists(select 1 from jsonb_array_elements(result->'mostGiven') m where m->>'test_id'=current_setting('admin.mock_id') and m->>'attempt_count'='1') then raise exception 'FAIL: usage grouping'; end if;
  perform public.admin_resolve_report(current_setting('admin.report_id')::bigint);
  result:=public.get_admin_dashboard();
  if not exists(select 1 from jsonb_array_elements(result->'reported') r where r->>'id'=current_setting('admin.report_id') and r->>'resolved'='true') then raise exception 'FAIL: report not resolved'; end if;
end $$;
reset role;
do $$ begin
  if (select is_reported from public.questions where id=current_setting('admin.question_id')::uuid) then raise exception 'FAIL: resolved question remains excluded'; end if;
end $$;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select set_config('admin.active_attempt_id',public.start_exam_attempt(current_setting('admin.mock_id')::uuid)::text,true);
reset role;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
select public.admin_set_user_blocked('91000000-0000-4000-8000-000000000002',true);
reset role;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  begin perform public.get_exam_content(current_setting('admin.active_attempt_id')::uuid); raise exception 'FAIL: blocked account reads an active exam'; exception when insufficient_privilege then null; end;
  begin perform public.save_exam_progress(current_setting('admin.active_attempt_id')::uuid,'[]',0,null); raise exception 'FAIL: blocked account saves progress'; exception when insufficient_privilege then null; end;
  begin perform public.start_exam_attempt(current_setting('admin.mock_id')::uuid); raise exception 'FAIL: blocked account starts a new attempt'; exception when insufficient_privilege then null; end;
  begin update public.profiles set is_banned=false where id=auth.uid(); raise exception 'FAIL: student unblocks self'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
select public.admin_set_user_blocked('91000000-0000-4000-8000-000000000002',false);
reset role;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
select public.start_exam_attempt(current_setting('admin.mock_id')::uuid);
reset role;
set local role anon;
do $$ begin
  begin perform public.get_admin_dashboard(); raise exception 'FAIL: anonymous admin dashboard'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Admin workflow checks passed: access, dashboard, upload, reports, blocking, and rollback.' as result;
