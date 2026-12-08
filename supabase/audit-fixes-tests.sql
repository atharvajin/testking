begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('98000000-0000-4000-8000-000000000001','audit-admin@example.invalid','{}'),
 ('98000000-0000-4000-8000-000000000002','audit-student@example.invalid','{}'),
 ('98000000-0000-4000-8000-000000000003','audit-outsider@example.invalid','{}');
update public.profiles set is_admin=true where id='98000000-0000-4000-8000-000000000001';
insert into auth.sessions(id,user_id) select id,id from auth.users where email like 'audit-%@example.invalid';
insert into public.question_banks(id,file_name,mime_type,size_bytes,storage_path,status,question_count,parsed_sections,mock_type,uploaded_by)
select '98000000-0000-4000-8000-000000000010','fixture.csv','text/csv',100,'fixture.csv','parsed',10,
 jsonb_agg(jsonb_build_object('section_name','English','section_slug','english','position',n,'stem','Question '||n,'options',jsonb_build_array('A','B','C','D'),'correct_index',0,'difficulty','medium','topic','Grammar')),
 'sectional_sprint','98000000-0000-4000-8000-000000000001' from generate_series(1,10)n;
select set_config('request.jwt.claims','{"sub":"98000000-0000-4000-8000-000000000001","session_id":"98000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
set local role authenticated;
select set_config('audit.test',(public.admin_publish_question_bank('98000000-0000-4000-8000-000000000010','{"exam_slug":"audit-fixture","exam_name":"Fixture","test_slug":"audit-fixture","test_name":"English 10","duration_minutes":60,"correct_mark":1,"wrong_mark":-0.25,"mock_type":"sectional_sprint","difficulty":"medium","question_count":10}')->>'testId'),true);
reset role;
select set_config('request.jwt.claims','{"sub":"98000000-0000-4000-8000-000000000002","session_id":"98000000-0000-4000-8000-000000000002","aal":"aal1"}',true);
set local role authenticated;
select set_config('audit.attempt',public.start_exam_attempt(current_setting('audit.test')::uuid)::text,true);
do $$ declare clock jsonb;begin
 clock:=public.get_attempt_clock(current_setting('audit.attempt')::uuid);
 if (clock->>'deadlineAt')::timestamptz<=(clock->>'serverNow')::timestamptz then raise exception 'FAIL: clock deadline';end if;
end $$;
select set_config('audit.question',public.get_exam_content(current_setting('audit.attempt')::uuid)->'sections'->0->'questions'->0->>'id',true);
select public.save_exam_progress(current_setting('audit.attempt')::uuid,jsonb_build_array(jsonb_build_object('question_id',current_setting('audit.question'),'selected_index',0,'marked',false,'visited',true)),0,null);
-- A sixty-minute paper must allow submission before the old forty-minute lock.
select public.submit_exam_attempt(current_setting('audit.attempt')::uuid,'[]',0,null);
reset role;
select set_config('request.jwt.claims','{"sub":"98000000-0000-4000-8000-000000000003","session_id":"98000000-0000-4000-8000-000000000003","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 begin perform public.get_attempt_clock(current_setting('audit.attempt')::uuid);raise exception 'FAIL: outsider clock access';exception when insufficient_privilege then null;end;
 begin perform public.admin_archive_question_bank('98000000-0000-4000-8000-000000000010');raise exception 'FAIL: student archive';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"98000000-0000-4000-8000-000000000001","session_id":"98000000-0000-4000-8000-000000000001","aal":"aal1"}',true);
set local role authenticated;
do $$ begin
 begin perform public.admin_archive_question_bank('98000000-0000-4000-8000-000000000010');raise exception 'FAIL: admin without MFA';exception when insufficient_privilege then null;end;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"98000000-0000-4000-8000-000000000001","session_id":"98000000-0000-4000-8000-000000000001","aal":"aal2"}',true);
set local role authenticated;
select public.admin_archive_question_bank('98000000-0000-4000-8000-000000000010');
select public.admin_archive_question_bank('98000000-0000-4000-8000-000000000010');
reset role;
do $$ begin
 if not exists(select 1 from public.attempts where id=current_setting('audit.attempt')::uuid and status='submitted')
 or not exists(select 1 from private.attempt_content where attempt_id=current_setting('audit.attempt')::uuid)
 or not exists(select 1 from public.attempt_answers where attempt_id=current_setting('audit.attempt')::uuid)
 or not exists(select 1 from public.tests where id=current_setting('audit.test')::uuid and archived_at is not null and status='coming_soon') then raise exception 'FAIL: archive lost history or did not unpublish';end if;
 if has_table_privilege('authenticated','public.tests','delete') or has_table_privilege('authenticated','public.question_banks','delete') then raise exception 'FAIL: destructive deletes remain enabled';end if;
end $$;
insert into telemetry.hm_pages(day,path,version,width,views,clicks) values
 ((now() at time zone 'Asia/Kolkata')::date,'/exams','5c78d31ea8d6',1440,2,3),
 ((now() at time zone 'Asia/Kolkata')::date,'/exams','7493eb39977c',1440,4,5),
 ((now() at time zone 'Asia/Kolkata')::date,'/exams','older-design',1440,7,8);
set local role authenticated;
do $$ declare report jsonb;begin
 report:=public.heatmap_report('/exams','studio-2026-12',1440,7);
 if report->'totals'->>'views'<>'6' or report->'totals'->>'clicks'<>'8' then raise exception 'FAIL: compatible release counts not combined';end if;
 if jsonb_array_length(report->'pages')<>2 then raise exception 'FAIL: different design merged';end if;
end $$;
reset role;
rollback;
select 'Audit checks passed: clock ownership, early submission, short sectionals, MFA-gated archive, result preservation and stable heatmap history.' as result;
