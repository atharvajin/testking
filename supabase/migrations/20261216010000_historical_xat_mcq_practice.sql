-- Staged on dev only. Preview shares the live database; apply in an approved release.
-- Older essay/typing periods are retained as a final GK practice period, with an
-- explicit MCQ-only notice in Admin and the student instructions. No essays are graded.
alter table public.tests drop constraint test_exam_year;
alter table public.tests add constraint test_exam_year check(exam_year is null or exam_year in(2020,2021,2022,2023,2024,2026,2027));

create function private.xat_edition(p_year integer) returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_build_object('year',year,'part1_seconds',part1*60,'gk_seconds',final*60,'minutes',part1+final,
   'dm',dm,'gk',gk,'free_skips',free_skips) from (values
   (2020,165,15,21,25,8),(2021,165,15,21,25,8),(2022,165,25,21,25,8),
   (2023,175,35,22,25,8),(2024,175,35,21,25,8),(2026,170,10,21,20,8),(2027,170,10,21,20,12)
 ) v(year,part1,final,dm,gk,free_skips) where year=p_year
$$;
revoke all on function private.xat_edition(integer) from public,anon,authenticated;

create or replace function private.validate_xat_bank(p_bank public.question_banks,p_details jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare rows jsonb;kind text;section record;actual integer;minutes integer;edition jsonb;begin
 if (p_details->>'exam_slug') is distinct from p_bank.exam_slug then raise exception 'Use the exam selected when this bank was uploaded.';end if;
 if exists(select 1 from jsonb_array_elements(p_bank.parsed_sections) row where position('[[xat-award:2023]]' in coalesce(row->>'stem',''))>0 and (p_bank.exam_slug<>'xat' or coalesce(p_details->>'exam_year','2027')<>'2023' or row->>'section_slug'<>'quantitative-aptitude-data-interpretation')) then raise exception 'Full credit is reserved for cancelled XAT 2023 Quant/DI questions.';end if;
 if p_bank.exam_slug<>'xat' then return;end if;
 edition:=private.xat_edition(coalesce((p_details->>'exam_year')::integer,2027));
 if edition is null then raise exception 'Choose a supported XAT year: 2020–2024, 2026 or 2027.';end if;
 if (p_details->>'correct_mark')::numeric<>1 or (p_details->>'wrong_mark')::numeric<>-0.25 then raise exception 'XAT uses +1 and -0.25; GK exceptions are applied separately.';end if;
 select coalesce(jsonb_agg(row),'[]') into rows from jsonb_array_elements(p_bank.parsed_sections) row
 where coalesce(p_details->>'difficulty_filter','all')='all' or row->>'difficulty'=p_details->>'difficulty_filter';
 if exists(select 1 from jsonb_array_elements(rows) row where jsonb_array_length(row->'options')<>5 or row->>'section_slug' not in ('verbal-ability-logical-reasoning','decision-making','quantitative-aptitude-data-interpretation','general-knowledge')) then raise exception 'XAT requires five options and canonical XAT sections.';end if;
 kind:=coalesce(p_details->>'mock_type',p_bank.mock_type);minutes:=(p_details->>'duration_minutes')::integer;
 if kind in ('full_length','pyq') then
  if minutes<>(edition->>'minutes')::integer then raise exception 'XAT % MCQ practice requires % minutes.',edition->>'year',edition->>'minutes';end if;
  for section in select * from (values('verbal-ability-logical-reasoning',26),('decision-making',(edition->>'dm')::integer),('quantitative-aptitude-data-interpretation',28),('general-knowledge',(edition->>'gk')::integer)) s(slug,n) loop
   select count(*) into actual from jsonb_array_elements(rows) row where row->>'section_slug'=section.slug;
   if actual<>section.n then raise exception 'XAT % section % requires % questions.',edition->>'year',section.slug,section.n;end if;
  end loop;
 else
  if kind='sectional_sprint' and (select count(distinct row->>'section_slug') from jsonb_array_elements(rows) row)<>1 then raise exception 'Use one section for a sectional paper.';end if;
  if exists(select 1 from jsonb_array_elements(rows) row where row->>'section_slug'='general-knowledge') and exists(select 1 from jsonb_array_elements(rows) row where row->>'section_slug'<>'general-knowledge') then raise exception 'Keep GK separate in shorter practice papers.';end if;
 end if;
end $$;
revoke all on function private.validate_xat_bank(public.question_banks,jsonb) from public,anon,authenticated;

create or replace function private.snapshot_xat_rules() returns trigger
language plpgsql security definer set search_path='' as $$
declare meta record;main_count integer;gk_count integer;full_paper boolean;edition jsonb;begin
 select t.kind,t.exam_year,t.duration_minutes,e.slug into meta from public.attempts a join public.tests t on t.id=a.test_id join public.exams e on e.id=t.exam_id where a.id=new.attempt_id;
 if meta.slug<>'xat' or meta.kind='personalized' then return new;end if;
 edition:=private.xat_edition(coalesce(meta.exam_year,2027));
 if edition is null then raise exception 'Unsupported XAT edition.';end if;
 select count(*) filter(where s->>'slug'<>'general-knowledge'),count(*) filter(where s->>'slug'='general-knowledge') into main_count,gk_count from jsonb_array_elements(new.sections) s cross join lateral jsonb_array_elements(s->'questions') q;
 full_paper:=meta.kind in ('full','pyq');
 new.exam_rules:=jsonb_build_object('exam_slug','xat','year',coalesce(meta.exam_year,2027),
   'part1_seconds',case when full_paper then (edition->>'part1_seconds')::integer when main_count>0 then meta.duration_minutes*60 else 0 end,
   'gk_seconds',case when full_paper then (edition->>'gk_seconds')::integer when gk_count>0 then meta.duration_minutes*60 else 0 end,
   'free_skips',case when full_paper then (edition->>'free_skips')::integer else 500 end,'skip_penalty',0.1);
 return new;
end $$;
revoke all on function private.snapshot_xat_rules() from public,anon,authenticated;

-- Reserved content marker survives the existing immutable snapshot and option
-- shuffle. Its numeric correct_index is a storage placeholder, never a key.
create function private.xat_full_credit(q jsonb) returns boolean
language sql immutable set search_path='' as $$
 select position('[[xat-award:2023]]' in coalesce(q->>'stem',''))>0
$$;
revoke all on function private.xat_full_credit(jsonb) from public,anon,authenticated;

create or replace function private.score_xat_attempt() returns trigger
language plpgsql security definer set search_path='' as $$
declare rules jsonb;main_correct integer;main_wrong integer;main_left integer;gk_correct integer;gk_wrong integer;gk_left integer;gk_total integer;main_total integer;awarded integer;penalty numeric;begin
 if new.status<>'submitted' or old.status='submitted' then return new;end if;
 select ac.exam_rules into rules from private.attempt_content ac where ac.attempt_id=new.id;
 if rules is null then return new;end if;
 select count(*) filter(where s->>'slug'<>'general-knowledge' and (private.xat_full_credit(q) or ans.selected_index=(q->>'correct_index')::integer)),
 count(*) filter(where s->>'slug'<>'general-knowledge' and not private.xat_full_credit(q) and ans.selected_index is not null and ans.selected_index<>(q->>'correct_index')::integer),
 count(*) filter(where s->>'slug'<>'general-knowledge' and not private.xat_full_credit(q) and ans.selected_index is null),
 count(*) filter(where s->>'slug'='general-knowledge' and ans.selected_index=(q->>'correct_index')::integer),
 count(*) filter(where s->>'slug'='general-knowledge' and ans.selected_index is not null and ans.selected_index<>(q->>'correct_index')::integer),
 count(*) filter(where s->>'slug'='general-knowledge' and ans.selected_index is null),
 count(*) filter(where s->>'slug'='general-knowledge'),count(*) filter(where s->>'slug'<>'general-knowledge'),
 count(*) filter(where private.xat_full_credit(q))
 into main_correct,main_wrong,main_left,gk_correct,gk_wrong,gk_left,gk_total,main_total,awarded
 from private.attempt_content ac cross join lateral jsonb_array_elements(ac.sections) s cross join lateral jsonb_array_elements(s->'questions') q left join public.attempt_answers ans on ans.attempt_id=new.id and ans.question_id=(q->>'id')::uuid where ac.attempt_id=new.id;
 penalty:=greatest(0,main_left-(rules->>'free_skips')::integer)*(rules->>'skip_penalty')::numeric;
 new.score:=case when main_total=0 then gk_correct else main_correct-main_wrong*0.25-penalty end;
 new.correct_count:=main_correct+gk_correct;new.wrong_count:=main_wrong+gk_wrong;new.unattempted_count:=main_left+gk_left;
 new.score_breakdown:=jsonb_build_object('main_correct',main_correct,'main_wrong',main_wrong,'main_skipped',main_left,'gk_score',gk_correct,'gk_total',gk_total,'skip_penalty',penalty,'awarded',awarded,'maximum',case when main_total=0 then gk_total else main_total end);
 return new;
end $$;
revoke all on function private.score_xat_attempt() from public,anon,authenticated;

-- Awarded questions must not become mistakes or personal-best solve benchmarks.
-- Preserve the established ownership, session and MFA code in these functions.
do $$ declare definition text;begin
 definition:=pg_get_functiondef('private.track_incorrect_questions()'::regprocedure);
 if position('and aa.selected_index<>(q->>''correct_index'')::integer' in definition)=0 then raise exception 'Unexpected mistake tracker';end if;
 definition:=replace(definition,'and aa.selected_index<>(q->>''correct_index'')::integer','and not private.xat_full_credit(q) and aa.selected_index<>(q->>''correct_index'')::integer');execute definition;
 definition:=pg_get_functiondef('private.get_attempt_race(uuid)'::regprocedure);
 if position('where ans.selected_index=(q.value->>''correct_index'')::integer' in definition)=0 then raise exception 'Unexpected timing sampler';end if;
 definition:=replace(definition,'where ans.selected_index=(q.value->>''correct_index'')::integer','where not private.xat_full_credit(q.value) and ans.selected_index=(q.value->>''correct_index'')::integer');execute definition;
 definition:=pg_get_functiondef('private.create_personalized_mock(uuid[],text)'::regprocedure);
 if position('where t.exam_id=(source->>''source_exam_id'')::uuid' in definition)=0 then raise exception 'Unexpected concept-practice compiler';end if;
 definition:=replace(definition,'where t.exam_id=(source->>''source_exam_id'')::uuid','where not private.xat_full_credit(to_jsonb(q)) and t.exam_id=(source->>''source_exam_id'')::uuid');execute definition;
end $$;
