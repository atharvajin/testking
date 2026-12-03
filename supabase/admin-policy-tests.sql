begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('81000000-0000-4000-8000-000000000001','policy-student@example.invalid','{"full_name":"Policy student","is_admin":true}'),
 ('81000000-0000-4000-8000-000000000002','policy-admin@example.invalid','{"full_name":"Policy admin"}');
update public.profiles set is_admin=true where id='81000000-0000-4000-8000-000000000002';
insert into public.exams(id,slug,name,status) values('82000000-0000-4000-8000-000000000001','policy-check','Policy exam','live');
insert into public.tests(id,exam_id,slug,name,total_questions,duration_minutes) values('83000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000001','policy-check','Policy mock',1,10);
insert into public.sections(id,test_id,name,slug,question_count,sort_order) values('84000000-0000-4000-8000-000000000001','83000000-0000-4000-8000-000000000001','Policy section','policy',1,0);
insert into public.questions(id,section_id,position,stem,options,correct_index) values('85000000-0000-4000-8000-000000000001','84000000-0000-4000-8000-000000000001',1,'Synthetic policy question','["A","B","C","D"]',0);
select set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
set local role authenticated;
do $$ declare aid uuid; begin
  if private.is_admin() then raise exception 'FAIL: user metadata grants admin'; end if;
  if not exists(select 1 from public.exams where slug='policy-check') then raise exception 'FAIL: exams not readable'; end if;
  if not exists(select 1 from public.tests where slug='policy-check') then raise exception 'FAIL: mock not readable'; end if;
  if not exists(select 1 from public.sections where slug='policy') then raise exception 'FAIL: sections not readable'; end if;
  if not exists(select 1 from public.profiles where id=auth.uid()) then raise exception 'FAIL: own profile not readable'; end if;
  if exists(select 1 from public.profiles where id='81000000-0000-4000-8000-000000000002') then raise exception 'FAIL: student sees other profiles'; end if;
  update public.profiles set full_name='Student edit' where id='81000000-0000-4000-8000-000000000002';
  if found then raise exception 'FAIL: student updates another profile'; end if;
  begin update public.profiles set is_admin=true where id=auth.uid(); raise exception 'FAIL: self promotion'; exception when insufficient_privilege then null; end;
  aid:=public.start_exam_attempt('83000000-0000-4000-8000-000000000001');
  perform set_config('policy.attempt',aid::text,true);
  if not exists(select 1 from public.attempts where id=aid) then raise exception 'FAIL: dashboard attempts not readable'; end if;
  perform public.get_exam_content(aid);
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  if not private.is_admin() then raise exception 'FAIL: real admin rejected'; end if;
  if (select count(*) from public.profiles where id in ('81000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002'))<>2 then raise exception 'FAIL: admin profiles inaccessible'; end if;
  if not exists(select 1 from public.attempts where id=current_setting('policy.attempt')::uuid) then raise exception 'FAIL: admin attempts inaccessible'; end if;
  update public.profiles set full_name='Admin edit' where id='81000000-0000-4000-8000-000000000001';
  if not found then raise exception 'FAIL: admin cannot edit profile'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  if not exists(select 1 from public.exams where slug='policy-check') then raise exception 'FAIL: public exams unavailable'; end if;
  begin perform private.is_admin(); raise exception 'FAIL: anonymous admin helper'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Admin policy regression checks passed; synthetic fixtures rolled back.' as result;
