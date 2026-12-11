-- Hosted verification using only synthetic rows; the transaction always rolls back.
begin;
set local statement_timeout='20s';
do $qa$
declare admin_id uuid:=gen_random_uuid(); student_id uuid:=gen_random_uuid(); admin_session uuid:=gen_random_uuid(); student_session uuid:=gen_random_uuid(); bank_id uuid:=gen_random_uuid(); aid uuid; tid uuid; rows jsonb; details jsonb; publication jsonb; content jsonb; main_answers jsonb; gk_answers jsonb; gk_id uuid; snapshot_rules jsonb; saved jsonb; obtained numeric; breakdown jsonb; slug text:='xat-rollback-qa-'||substr(gen_random_uuid()::text,1,8);
begin
insert into auth.users(id,email,raw_user_meta_data,last_sign_in_at) values(admin_id,'xat-admin-'||admin_id||'@example.invalid','{"full_name":"Rollback XAT QA admin"}',now()),(student_id,'xat-student-'||student_id||'@example.invalid','{"full_name":"Rollback XAT QA student"}',now());
update public.profiles set is_admin=true where id=admin_id;
insert into auth.sessions(id,user_id) values(admin_session,admin_id),(student_session,student_id);
perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id,'role','authenticated','aal','aal2','session_id',admin_session)::text,true);
select jsonb_agg(jsonb_build_object('section_name',s.name,'section_slug',s.slug,'position',n,'stem','Synthetic rollback-only QA question '||s.slug||' '||n,'options',jsonb_build_array('Choice A','Choice B','Choice C','Choice D','Choice E'),'correct_index',4,'difficulty','medium','topic','Synthetic verification','explanation','Rollback-only fixture')) into rows
from (values('VALR','verbal-ability-logical-reasoning',26),('DM','decision-making',21),('QADI','quantitative-aptitude-data-interpretation',28),('GK','general-knowledge',20)) s(name,slug,total) cross join lateral generate_series(1,s.total) n;
set local role authenticated;
insert into public.question_banks(id,file_name,mime_type,size_bytes,storage_path,status,question_count,parsed_sections,mock_type,difficulty,uploaded_by,exam_slug)
values(bank_id,'rollback-xat-qa.csv','text/csv',1,admin_id||'/rollback-xat-qa.csv','parsed',95,rows,'full_length','medium',admin_id,'xat');
details:=jsonb_build_object('exam_slug','xat','exam_name','XAT','test_slug',slug,'test_name','Synthetic rollback-only XAT QA','exam_year',2027,'duration_minutes',180,'correct_mark',1,'wrong_mark',-0.25,'mock_type','full_length','difficulty','medium','difficulty_filter','all');
publication:=public.admin_publish_question_bank(bank_id,details);tid:=(publication->>'testId')::uuid;
if publication->>'questionCount'<>'95' then raise exception 'QA publication count mismatch';end if;
reset role;
perform set_config('request.jwt.claims',jsonb_build_object('sub',student_id,'role','authenticated','aal','aal1','session_id',student_session)::text,true);
set local role authenticated;
aid:=public.start_exam_attempt(tid);
reset role;
select sections,exam_rules into content,snapshot_rules from private.attempt_content where attempt_id=aid;
if snapshot_rules->>'free_skips'<>'12' or snapshot_rules->>'part1_seconds'<>'10200' or snapshot_rules->>'gk_seconds'<>'600' then raise exception 'QA snapshot mismatch';end if;
if exists(select 1 from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') q where jsonb_array_length(q->'options')<>5 or q->'options'->>((q->>'correct_index')::int)<>'Choice E') then raise exception 'QA shuffled option key mismatch';end if;
select (q->>'id')::uuid into gk_id from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') q where s->>'slug'='general-knowledge' limit 1;
set local role authenticated;
saved:=public.save_exam_progress(aid,jsonb_build_array(jsonb_build_object('question_id',gk_id,'selected_index',0,'marked',false,'visited',true)),10800,null);
if saved->'ignored_question_ids' is null or not (saved->'ignored_question_ids' ? gk_id::text) then raise exception 'QA GK early save was not ignored';end if;
reset role;
select jsonb_agg(jsonb_build_object('question_id',q->>'id','selected_index',case when n<=50 then (q->>'correct_index')::int else ((q->>'correct_index')::int+1)%5 end,'marked',false,'visited',true))
into main_answers from (select q,row_number() over() n from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') q where s->>'slug'<>'general-knowledge') main where n<=60;
set local role authenticated;
perform public.save_exam_progress(aid,main_answers,10800,null);
reset role;
update public.attempts set started_at=now()-interval '171 minutes',deadline_at=now()+interval '9 minutes',submit_after=now()-interval '11 minutes' where id=aid;
select jsonb_agg(jsonb_build_object('question_id',q->>'id','selected_index',case when n<=10 then (q->>'correct_index')::int else ((q->>'correct_index')::int+1)%5 end,'marked',false,'visited',true))
into gk_answers from (select q,row_number() over() n from jsonb_array_elements(content) s cross join lateral jsonb_array_elements(s->'questions') q where s->>'slug'='general-knowledge') gk;
set local role authenticated;
perform public.save_exam_progress(aid,gk_answers,540,null);
perform public.submit_exam_attempt(aid,'[]',540,null);
reset role;
select score,score_breakdown into obtained,breakdown from public.attempts where id=aid;
if obtained<>47.2 or breakdown->>'gk_score'<>'10' or breakdown->>'maximum'<>'75' or (breakdown->>'skip_penalty')::numeric<>0.3 then raise exception 'QA score mismatch: % %',obtained,breakdown;end if;
end $qa$;
rollback;
select 'PASS hosted XAT: authenticated bank publication, 95 five-option questions, shuffled answer keys, frozen timing, locked GK, student save/submit, 47.2 Part 1 score and 10 GK; all synthetic rows rolled back.' as verification;
