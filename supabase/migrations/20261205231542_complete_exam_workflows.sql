alter table public.tests add column if not exists difficulty text not null default 'medium' check(difficulty in ('easy','medium','hard'));
alter table public.tests add constraint tests_kind_allowed check(kind in ('full','sprint','daily','pyq','personalized'));
alter table public.question_banks add column if not exists difficulty text not null default 'medium' check(difficulty in ('easy','medium','hard'));
alter table public.question_banks drop constraint if exists question_banks_mock_type_check;
alter table public.question_banks add constraint question_banks_mock_type_check check(mock_type in ('full_length','sectional_sprint','daily_practice','pyq'));

-- Repair already published banks using their recorded type, without changing their questions or results.
update public.tests t set kind=case b.mock_type when 'sectional_sprint' then 'sprint' when 'daily_practice' then 'daily' when 'pyq' then 'pyq' else 'full' end
from (select distinct on(imported_test_id) imported_test_id,mock_type from public.question_banks
  where imported_test_id is not null and mock_type is not null order by imported_test_id,created_at desc,id) b where t.id=b.imported_test_id and t.owner_id is null;

-- Preserve marking-rule validation and snapshot preservation in the existing importer.
do $$ declare definition text; needle text:='return jsonb_build_object(''testId'',tid,''questionCount'',n);'; begin
 definition:=pg_get_functiondef('private.admin_upload_question_bank(jsonb)'::regprocedure);
 if strpos(definition,needle)=0 then raise exception 'Unexpected question importer implementation'; end if;
 definition:=replace(definition,needle,$insert$
 if p_bank ? 'mock_type' then
   if p_bank->>'mock_type' not in ('full_length','sectional_sprint','daily_practice','pyq') then raise exception 'Invalid mock type.'; end if;
   update public.tests set kind=case p_bank->>'mock_type' when 'sectional_sprint' then 'sprint' when 'daily_practice' then 'daily' when 'pyq' then 'pyq' else 'full' end where id=tid;
 end if;
 if p_bank ? 'difficulty' then
   if p_bank->>'difficulty' not in ('easy','medium','hard') then raise exception 'Invalid paper difficulty.'; end if;
   update public.tests set difficulty=p_bank->>'difficulty' where id=tid;
 end if;
 return jsonb_build_object('testId',tid,'questionCount',n);
 $insert$);
 execute definition;
end $$;

create function private.admin_publish_question_bank(p_bank_id uuid,p_details jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b public.question_banks; bank_kind text; paper_difficulty text; question_filter text; questions jsonb; required_count integer; result jsonb; linked public.tests;
begin
 perform private.require_admin();
 if jsonb_typeof(p_details) is distinct from 'object' then raise exception 'Invalid mock details.'; end if;
 select * into b from public.question_banks where id=p_bank_id for update;
 if not found then raise exception 'Question bank not found.'; end if;
 if b.status='imported' then
   select * into linked from public.tests where id=b.imported_test_id;
   if found then return jsonb_build_object('testId',linked.id,'questionCount',linked.total_questions); end if;
 end if;
 if b.parsed_sections is null or jsonb_typeof(b.parsed_sections)<>'array' then raise exception 'This bank has no readable questions.'; end if;
 bank_kind:=coalesce(p_details->>'mock_type',b.mock_type,'full_length');
 paper_difficulty:=coalesce(p_details->>'difficulty',b.difficulty,'medium');
 question_filter:=coalesce(p_details->>'difficulty_filter','all');
 if bank_kind not in ('full_length','sectional_sprint','daily_practice','pyq') or paper_difficulty not in ('easy','medium','hard') or question_filter not in ('all','easy','medium','hard') then raise exception 'Choose a valid mock type and difficulty.'; end if;
 required_count:=case bank_kind when 'full_length' then 60 when 'sectional_sprint' then 20 when 'daily_practice' then 10 else 1 end;
 select coalesce(jsonb_agg(q),'[]'::jsonb) into questions from jsonb_array_elements(b.parsed_sections) q where question_filter='all' or q->>'difficulty'=question_filter;
 if jsonb_array_length(questions)<required_count then raise exception 'This mock type needs at least % questions after filtering; found %.',required_count,jsonb_array_length(questions); end if;
 if exists(select 1 from public.tests where slug=p_details->>'test_slug' and id is distinct from b.imported_test_id) then raise exception 'That mock slug already exists. Choose another.'; end if;
 result:=private.admin_upload_question_bank(p_details||jsonb_build_object('sections',questions,'mock_type',bank_kind,'difficulty',paper_difficulty));
 update public.question_banks set status='imported',imported_test_id=(result->>'testId')::uuid,mock_type=bank_kind,difficulty=paper_difficulty where id=b.id;
 return result;
end $$;
create function public.admin_publish_question_bank(p_bank_id uuid,p_details jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select private.admin_publish_question_bank(p_bank_id,p_details) $$;
revoke all on function private.admin_publish_question_bank(uuid,jsonb),public.admin_publish_question_bank(uuid,jsonb) from public,anon,authenticated;
grant execute on function private.admin_publish_question_bank(uuid,jsonb),public.admin_publish_question_bank(uuid,jsonb) to authenticated;

create function private.snapshot_mock_difficulty() returns trigger language plpgsql security definer set search_path='' as $$ begin
 select difficulty into new.difficulty from public.tests where id=new.test_id;
 return new;
end $$;
revoke all on function private.snapshot_mock_difficulty() from public,anon,authenticated;
create trigger snapshot_mock_difficulty before insert on public.attempts for each row execute function private.snapshot_mock_difficulty();

-- Stable batch IDs make retries safe even after the save succeeded but its response was lost.
create table private.exam_save_receipts (
 attempt_id uuid not null references public.attempts(id) on delete cascade,
 batch_id uuid not null,
 response jsonb not null,
 primary key(attempt_id,batch_id)
);
alter table private.exam_save_receipts enable row level security;
revoke all on private.exam_save_receipts from public,anon,authenticated;
create function private.save_exam_progress_once(p_attempt_id uuid,p_answers jsonb,p_tab_switches integer,p_last_question_id uuid,p_batch_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$ declare response jsonb; begin
 perform private.ensure_active_user();
 perform 1 from public.attempts where id=p_attempt_id and user_id=auth.uid() for update;
 if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
 if p_batch_id is not null then
   select r.response into response from private.exam_save_receipts r where r.attempt_id=p_attempt_id and r.batch_id=p_batch_id;
   if found then return response; end if;
 end if;
 response:=private.save_exam_progress(p_attempt_id,p_answers,p_tab_switches,p_last_question_id);
 if p_batch_id is not null then insert into private.exam_save_receipts values(p_attempt_id,p_batch_id,response); end if;
 return response;
end $$;
drop function public.save_exam_progress(uuid,jsonb,integer,uuid);
create function public.save_exam_progress(p_attempt_id uuid,p_answers jsonb,p_tab_switches integer,p_last_question_id uuid,p_batch_id uuid default null) returns jsonb
language sql security invoker set search_path='' as $$ select private.save_exam_progress_once(p_attempt_id,p_answers,p_tab_switches,p_last_question_id,p_batch_id) $$;
revoke all on function private.save_exam_progress_once(uuid,jsonb,integer,uuid,uuid),public.save_exam_progress(uuid,jsonb,integer,uuid,uuid) from public,anon,authenticated;
grant execute on function private.save_exam_progress_once(uuid,jsonb,integer,uuid,uuid),public.save_exam_progress(uuid,jsonb,integer,uuid,uuid) to authenticated;
create function private.clear_exam_save_receipts() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if new.status='submitted' then delete from private.exam_save_receipts where attempt_id=new.id; end if;
 return new;
end $$;
revoke all on function private.clear_exam_save_receipts() from public,anon,authenticated;
create trigger clear_exam_save_receipts after update of status on public.attempts for each row execute function private.clear_exam_save_receipts();

-- Only sample display names change. Genuine account names, attempts, and scores are untouched.
do $$ begin
 if to_regclass('private.mock_demo_entries') is not null then
   with first_names as (select unnest(array['Aarav','Vihaan','Aditya','Arjun','Ananya','Diya','Ishaan','Kavya','Rohan','Saanvi','Dev','Meera','Kabir','Nisha','Pranav','Riya','Siddharth','Tanvi','Varun','Zoya','Anika','Dhruv','Ira','Kunal','Lavanya','Manav','Neha','Omkar','Pooja','Rahul','Sneha','Yash']) name),
   last_names as (select unnest(array['Sharma','Patel','Mehta','Iyer','Nair','Desai','Joshi','Reddy','Rao','Singh','Verma','Gupta','Kulkarni','Shah','Menon','Bose','Chatterjee','Kapoor','Malhotra','Bhat','Shetty','Pillai','Chauhan','Agarwal','Saxena','Mishra','Sinha','Pandey','Kulshreshtha','Deshmukh','Jadhav','Bansal']) name),
   combinations as (select t.test_id,f.name||' '||l.name name,row_number() over(partition by t.test_id order by md5(t.test_id::text||f.name||l.name)) ordinal from (select distinct test_id from private.mock_demo_entries) t cross join first_names f cross join last_names l),
   entries as (select id,test_id,row_number() over(partition by test_id order by demo_key,id) ordinal from private.mock_demo_entries)
   update private.mock_demo_entries d set display_name=c.name from entries e join combinations c on c.test_id=e.test_id and c.ordinal=e.ordinal where d.id=e.id;
 end if;
end $$;
