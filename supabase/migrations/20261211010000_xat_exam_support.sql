-- Dev-staged XAT support. Apply only in the approved database release.
-- Existing attempts retain their original snapshots and scores.
alter table public.question_banks add column exam_slug text not null default 'snap';
alter table public.question_banks add constraint bank_exam_slug check(exam_slug in ('snap','xat'));
alter table public.tests add column exam_year integer;
alter table public.tests add constraint test_exam_year check(exam_year is null or exam_year in (2026,2027));
alter table private.attempt_content add column exam_rules jsonb;
alter table public.attempts add column score_breakdown jsonb;
alter table public.questions drop constraint questions_correct_index_check;
alter table public.questions add constraint questions_correct_index_check check(correct_index>=0 and correct_index<jsonb_array_length(options) and jsonb_array_length(options) between 4 and 5);
alter table public.attempt_answers drop constraint selected_index_range;
alter table public.attempt_answers add constraint selected_index_range check(selected_index between 0 and 4) not valid;

insert into public.exams(slug,name,tagline,status,total_questions,duration_minutes,correct_mark,wrong_mark,sort_order)
values('xat','XAT','Decision making, verbal reasoning, quant and general knowledge.','live',95,180,1,-0.25,2)
on conflict(slug) do update set name=excluded.name,tagline=excluded.tagline,status='live',total_questions=95,duration_minutes=180;

-- Unpublish the retired catalogue without deleting immutable attempts or answer snapshots.
update public.tests set status='coming_soon',archived_at=clock_timestamp()
where owner_id is null and kind<>'personalized' and slug<>'snap-mock-1'
 and exam_id in(select id from public.exams where slug<>'xat') and archived_at is null;
update public.question_banks b set archived_at=clock_timestamp()
where b.archived_at is null and exists(select 1 from public.tests t join public.exams e on e.id=t.exam_id where t.id=b.imported_test_id and t.slug<>'snap-mock-1' and e.slug<>'xat' and t.archived_at is not null);

-- Expand the existing validated importer without replacing its admin/MFA checks or atomic publishing.
do $$ declare definition text;begin
 definition:=pg_get_functiondef('public.seed_mock(jsonb)'::regprocedure);
 if position($patch$jsonb_array_length(question->'options')<>4 or (question->>'answer')::integer not between 0 and 3$patch$ in definition)=0 then raise exception 'Unexpected implementation of public.seed_mock(jsonb)';end if;
 definition:=replace(definition,$patch$jsonb_array_length(question->'options')<>4 or (question->>'answer')::integer not between 0 and 3$patch$,$patch$jsonb_array_length(question->'options') not between 4 and 5 or (question->>'answer')::integer not between 0 and jsonb_array_length(question->'options')-1$patch$);
 execute definition;
 definition:=pg_get_functiondef('private.shuffle_attempt_options()'::regprocedure);
 if position($patch$jsonb_array_length(question->'options')<>4$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.shuffle_attempt_options()';end if;
 definition:=replace(definition,$patch$jsonb_array_length(question->'options')<>4$patch$,$patch$jsonb_array_length(question->'options') not between 4 and 5$patch$);
 execute definition;
 definition:=pg_get_functiondef('private.admin_upload_question_bank(jsonb)'::regprocedure);
 if position($patch$jsonb_array_length(row->'options')<>4$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.admin_upload_question_bank(jsonb)';end if;
 definition:=replace(definition,$patch$jsonb_array_length(row->'options')<>4$patch$,$patch$jsonb_array_length(row->'options')<>(case when p_bank->>'exam_slug'='xat' then 5 else 4 end)$patch$);
 if position($patch$(select count(distinct o) from jsonb_array_elements(row->'options') o)<>4$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.admin_upload_question_bank(jsonb)';end if;
 definition:=replace(definition,$patch$(select count(distinct o) from jsonb_array_elements(row->'options') o)<>4$patch$,$patch$(select count(distinct o) from jsonb_array_elements(row->'options') o)<>jsonb_array_length(row->'options')$patch$);
 if position($patch$coalesce(row->>'correct_index','') !~ '^[0-3]$'$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.admin_upload_question_bank(jsonb)';end if;
 definition:=replace(definition,$patch$coalesce(row->>'correct_index','') !~ '^[0-3]$'$patch$,$patch$coalesce(row->>'correct_index','') !~ '^[0-4]$' or (row->>'correct_index')::integer>=jsonb_array_length(row->'options')$patch$);
 if position($patch$return jsonb_build_object('testId',tid,'questionCount',n);$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.admin_upload_question_bank(jsonb)';end if;
 definition:=replace(definition,$patch$return jsonb_build_object('testId',tid,'questionCount',n);$patch$,$patch$update public.tests set exam_year=case when p_bank->>'exam_slug'='xat' then coalesce((p_bank->>'exam_year')::integer,2027) else null end where id=tid; return jsonb_build_object('testId',tid,'questionCount',n);$patch$);
 if position($patch$perform pg_advisory_xact_lock($patch$ in definition)=0 then raise exception 'Unexpected implementation of private.admin_upload_question_bank(jsonb)';end if;
 definition:=replace(definition,$patch$perform pg_advisory_xact_lock($patch$,$patch$if p_bank->>'exam_slug'='xat' then perform private.validate_xat_bank(jsonb_populate_record(null::public.question_banks,jsonb_build_object('exam_slug','xat','parsed_sections',p_bank->'sections','mock_type',coalesce(p_bank->>'mock_type','full_length'))),p_bank);end if; perform pg_advisory_xact_lock($patch$);
 execute definition;
end $$;

create function private.validate_xat_bank(p_bank public.question_banks,p_details jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare rows jsonb;kind text;section record;expected integer;minutes integer;begin
 if (p_details->>'exam_slug') is distinct from p_bank.exam_slug then raise exception 'Use the exam selected when this bank was uploaded.';end if;
 if p_bank.exam_slug<>'xat' then return;end if;
 if coalesce(p_details->>'exam_year','2027') not in ('2026','2027') then raise exception 'Choose XAT 2026 or 2027.';end if;
 if (p_details->>'correct_mark')::numeric<>1 or (p_details->>'wrong_mark')::numeric<>-0.25 then raise exception 'XAT uses +1 and -0.25; GK exceptions are applied separately.';end if;
 select coalesce(jsonb_agg(row),'[]') into rows from jsonb_array_elements(p_bank.parsed_sections) row
 where coalesce(p_details->>'difficulty_filter','all')='all' or row->>'difficulty'=p_details->>'difficulty_filter';
 if exists(select 1 from jsonb_array_elements(rows) row where jsonb_array_length(row->'options')<>5 or row->>'section_slug' not in ('verbal-ability-logical-reasoning','decision-making','quantitative-aptitude-data-interpretation','general-knowledge')) then raise exception 'XAT requires five options and canonical XAT sections.';end if;
 kind:=coalesce(p_details->>'mock_type',p_bank.mock_type);minutes:=(p_details->>'duration_minutes')::integer;
 if kind in ('full_length','pyq') then
  if minutes<>180 then raise exception 'Full XAT papers require 180 minutes.';end if;
  for section in select * from (values('verbal-ability-logical-reasoning',26),('decision-making',21),('quantitative-aptitude-data-interpretation',28),('general-knowledge',20)) s(slug,n) loop
   select count(*) into expected from jsonb_array_elements(rows) row where row->>'section_slug'=section.slug;
   if expected<>section.n then raise exception 'XAT section % requires % questions.',section.slug,section.n;end if;
  end loop;
 else
  if kind='sectional_sprint' and (select count(distinct row->>'section_slug') from jsonb_array_elements(rows) row)<>1 then raise exception 'Use one section for a sectional paper.';end if;
  if exists(select 1 from jsonb_array_elements(rows) row where row->>'section_slug'='general-knowledge') and exists(select 1 from jsonb_array_elements(rows) row where row->>'section_slug'<>'general-knowledge') then raise exception 'Keep GK separate in shorter practice papers.';end if;
 end if;
end $$;
revoke all on function private.validate_xat_bank(public.question_banks,jsonb) from public,anon,authenticated;
do $$ declare definition text;begin
 definition:=pg_get_functiondef('private.admin_publish_question_bank(uuid,jsonb)'::regprocedure);
 if position('result:=private.admin_upload_question_bank' in definition)=0 then raise exception 'Unexpected bank publisher';end if;
 definition:=replace(definition,'result:=private.admin_upload_question_bank','perform private.validate_xat_bank(b,p_details); result:=private.admin_upload_question_bank');execute definition;
end $$;

create function private.snapshot_xat_rules() returns trigger
language plpgsql security definer set search_path='' as $$
declare meta record;main_count integer;gk_count integer;full_paper boolean;begin
 select t.kind,t.exam_year,t.duration_minutes,e.slug into meta from public.attempts a join public.tests t on t.id=a.test_id join public.exams e on e.id=t.exam_id where a.id=new.attempt_id;
 if meta.slug<>'xat' or meta.kind='personalized' then return new;end if;
 select count(*) filter(where s->>'slug'<>'general-knowledge'),count(*) filter(where s->>'slug'='general-knowledge') into main_count,gk_count from jsonb_array_elements(new.sections) s cross join lateral jsonb_array_elements(s->'questions') q;
 full_paper:=meta.kind in ('full','pyq');
 new.exam_rules:=jsonb_build_object('exam_slug','xat','year',coalesce(meta.exam_year,2027),'part1_seconds',case when full_paper then 10200 when main_count>0 then meta.duration_minutes*60 else 0 end,'gk_seconds',case when full_paper then 600 when gk_count>0 then meta.duration_minutes*60 else 0 end,'free_skips',case when not full_paper then 500 when coalesce(meta.exam_year,2027)=2026 then 8 else 12 end,'skip_penalty',0.1);
 return new;
end $$;
revoke all on function private.snapshot_xat_rules() from public,anon,authenticated;
create trigger snapshot_xat_rules before insert on private.attempt_content for each row execute function private.snapshot_xat_rules();

create function private.xat_question_open(p_attempt uuid,p_question uuid) returns boolean
language sql volatile security definer set search_path='' as $$
 select coalesce((select case when ac.exam_rules is null or (ac.exam_rules->>'part1_seconds')::integer=0 or (ac.exam_rules->>'gk_seconds')::integer=0 then true
 when s->>'slug'='general-knowledge' then clock_timestamp()>=a.started_at+make_interval(secs=>(ac.exam_rules->>'part1_seconds')::integer)
 else clock_timestamp()<a.started_at+make_interval(secs=>(ac.exam_rules->>'part1_seconds')::integer) end
 from public.attempts a join private.attempt_content ac on ac.attempt_id=a.id cross join lateral jsonb_array_elements(ac.sections) s cross join lateral jsonb_array_elements(s->'questions') q
 where a.id=p_attempt and a.user_id=auth.uid() and q->>'id'=p_question::text),false)
$$;
revoke all on function private.xat_question_open(uuid,uuid) from public,anon,authenticated;
do $$ declare definition text;begin
 definition:=pg_get_functiondef('private.save_exam_progress(uuid,jsonb,integer,uuid)'::regprocedure);
 if position($patch$content jsonb;$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.save_exam_progress(uuid,jsonb,integer,uuid)';end if;
 definition:=replace(definition,'^[0-3]$','^[0-4]$');
 definition:=replace(definition,$patch$content jsonb;$patch$,$patch$content jsonb; ignored jsonb:='[]';$patch$);
 if position($patch$insert into public.attempt_answers$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.save_exam_progress(uuid,jsonb,integer,uuid)';end if;
 definition:=replace(definition,$patch$insert into public.attempt_answers$patch$,$patch$if not private.xat_question_open(a.id,(item->>'question_id')::uuid) then ignored:=ignored||jsonb_build_array(item->>'question_id');continue;end if; insert into public.attempt_answers$patch$);
 if position($patch$return jsonb_build_object('ok',true);$patch$ in definition)=0 then raise exception 'Unexpected implementation of private.save_exam_progress(uuid,jsonb,integer,uuid)';end if;
 definition:=replace(definition,$patch$return jsonb_build_object('ok',true);$patch$,$patch$return jsonb_build_object('ok',true,'ignored_question_ids',ignored);$patch$);
 execute definition;
end $$;

create function private.score_xat_attempt() returns trigger
language plpgsql security definer set search_path='' as $$
declare rules jsonb;main_correct integer;main_wrong integer;main_left integer;gk_correct integer;gk_total integer;main_total integer;penalty numeric;begin
 if new.status<>'submitted' or old.status='submitted' then return new;end if;
 select ac.exam_rules into rules from private.attempt_content ac where ac.attempt_id=new.id;
 if rules is null then return new;end if;
 select count(*) filter(where s->>'slug'<>'general-knowledge' and ans.selected_index=(q->>'correct_index')::integer),
 count(*) filter(where s->>'slug'<>'general-knowledge' and ans.selected_index is not null and ans.selected_index<>(q->>'correct_index')::integer),
 count(*) filter(where s->>'slug'<>'general-knowledge' and ans.selected_index is null),
 count(*) filter(where s->>'slug'='general-knowledge' and ans.selected_index=(q->>'correct_index')::integer),
 count(*) filter(where s->>'slug'='general-knowledge'),count(*) filter(where s->>'slug'<>'general-knowledge')
 into main_correct,main_wrong,main_left,gk_correct,gk_total,main_total
 from private.attempt_content ac cross join lateral jsonb_array_elements(ac.sections) s cross join lateral jsonb_array_elements(s->'questions') q left join public.attempt_answers ans on ans.attempt_id=new.id and ans.question_id=(q->>'id')::uuid where ac.attempt_id=new.id;
 penalty:=greatest(0,main_left-(rules->>'free_skips')::integer)*(rules->>'skip_penalty')::numeric;
 new.score:=case when main_total=0 then gk_correct else main_correct-main_wrong*0.25-penalty end;
 new.score_breakdown:=jsonb_build_object('main_correct',main_correct,'main_wrong',main_wrong,'main_skipped',main_left,'gk_score',gk_correct,'gk_total',gk_total,'skip_penalty',penalty,'maximum',case when main_total=0 then gk_total else main_total end);
 return new;
end $$;
revoke all on function private.score_xat_attempt() from public,anon,authenticated;
create trigger score_xat_attempt before update of status on public.attempts for each row execute function private.score_xat_attempt();
