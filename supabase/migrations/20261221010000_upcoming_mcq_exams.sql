-- Staged on dev. Do not apply to the shared production database without approval.
-- Adds verified single-answer MCQ profiles; leaves SNAP/XAT attempts untouched.
alter table public.question_banks drop constraint bank_exam_slug;
alter table public.question_banks add constraint bank_exam_slug check(exam_slug in ('snap','xat','cmat','mah-mba-cet','ssc-gd'));
alter table public.tests drop constraint test_exam_year;
alter table public.tests add constraint test_exam_year check(exam_year is null or exam_year between 1990 and 2100);

create function private.practice_exam_format(p_slug text,p_year integer) returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_build_object('options',options,'minutes',minutes,'correct',correct,'wrong',wrong,'sections',sections)
 from (values
 ('cmat',2022,2027,4,180,4::numeric,-1::numeric,'{"quantitative-techniques-data-interpretation":20,"logical-reasoning":20,"language-comprehension":20,"general-awareness":20,"innovation-entrepreneurship":20}'::jsonb),
 ('mah-mba-cet',2022,2026,5,150,1,0,'{"logical-reasoning":75,"abstract-reasoning":25,"quantitative-aptitude":50,"verbal-ability-reading-comprehension":50}'::jsonb),
 ('mah-mba-cet',2027,2027,5,120,1,0,'{"logical-reasoning":60,"abstract-reasoning":10,"quantitative-aptitude":40,"verbal-ability-reading-comprehension":40}'::jsonb),
 ('ssc-gd',2023,2026,4,60,2,-0.25,'{"general-intelligence-reasoning":20,"general-knowledge-awareness":20,"elementary-mathematics":20,"english":20}'::jsonb)
 ) f(slug,first_year,last_year,options,minutes,correct,wrong,sections)
 where slug=p_slug and p_year between first_year and last_year
$$;
revoke all on function private.practice_exam_format(text,integer) from public,anon,authenticated;

-- A compact functional index keeps duplicate checks bounded as the bank grows.
-- This hash is only a lookup key for text deduplication, never an auth token.
create index questions_practice_stem_key on public.questions
 (md5(lower(regexp_replace(btrim(stem),'[[:space:]]+',' ','g'))));

create function private.validate_practice_bank(p_bank jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare slug text:=p_bank->>'exam_slug';format jsonb;rows jsonb:=p_bank->'sections';kind text:=coalesce(p_bank->>'mock_type','full_length');section record;actual integer;begin
 if slug in ('snap','xat') then return;end if;
 if slug is null or slug not in ('cmat','mah-mba-cet','ssc-gd') then raise exception 'Choose a supported exam.';end if;
 if coalesce(p_bank->>'exam_year','') !~ '^20[0-9]{2}$' then raise exception 'Choose a supported pattern year.';end if;
 format:=private.practice_exam_format(slug,(p_bank->>'exam_year')::integer);
 if format is null then raise exception 'Unsupported pattern year for this exam.';end if;
 if (p_bank->>'correct_mark')::numeric is distinct from (format->>'correct')::numeric or (p_bank->>'wrong_mark')::numeric is distinct from (format->>'wrong')::numeric then raise exception 'Use the verified marking rules for this exam.';end if;
 if jsonb_typeof(rows) is distinct from 'array' or jsonb_array_length(rows) not between 1 and 500 then raise exception 'Provide 1 to 500 question rows.';end if;
 if exists(select 1 from jsonb_array_elements(rows) row where jsonb_array_length(row->'options')<>(format->>'options')::integer or not (format->'sections' ? (row->>'section_slug')) or position('[[xat-award:' in coalesce(row->>'stem',''))>0) then raise exception 'Use the canonical exam sections and required option count.';end if;
 if kind in ('full_length','pyq') then
  if (p_bank->>'duration_minutes')::integer<>(format->>'minutes')::integer then raise exception 'Full papers require % minutes.',format->>'minutes';end if;
  for section in select key,value from jsonb_each_text(format->'sections') loop
   select count(*) into actual from jsonb_array_elements(rows) row where row->>'section_slug'=section.key;
   if actual<>section.value::integer then raise exception 'Section % requires % questions.',section.key,section.value;end if;
  end loop;
 elsif kind='sectional_sprint' then
  if (select count(distinct row->>'section_slug') from jsonb_array_elements(rows) row)<>1 then raise exception 'A sectional paper must contain exactly one section.';end if;
 elsif kind<>'daily_practice' then raise exception 'Choose a supported mock type.';
 end if;
 if kind<>'pyq' then
  perform pg_advisory_xact_lock(hashtextextended('practice-question-uniqueness',0));
  if exists(select 1 from jsonb_array_elements(rows) row group by md5(lower(regexp_replace(btrim(row->>'stem'),'[[:space:]]+',' ','g'))) having count(*)>1) then raise exception 'Repeated question within this bank. Use a separate question for every position.';end if;
  if exists(select 1 from jsonb_array_elements(rows) row join public.questions q
   on md5(lower(regexp_replace(btrim(q.stem),'[[:space:]]+',' ','g')))=md5(lower(regexp_replace(btrim(row->>'stem'),'[[:space:]]+',' ','g')))
   join public.sections s on s.id=q.section_id join public.tests t on t.id=s.test_id
   where t.owner_id is null and t.archived_at is null and t.kind in ('full','sprint','daily') and t.slug is distinct from p_bank->>'test_slug')
   then raise exception 'A question is already used in another mock. Full-length, sectional and daily practice need separate questions.';end if;
 end if;
end $$;
revoke all on function private.validate_practice_bank(jsonb) from public,anon,authenticated;

-- Keep the existing importer, MFA, size limits, transaction locks and ownership
-- guards. Both CSV publishing and the legacy JSON importer pass through here.
do $$ declare definition text;begin
 definition:=pg_get_functiondef('private.admin_upload_question_bank(jsonb)'::regprocedure);
 if position($patch$(case when p_bank->>'exam_slug'='xat' then 5 else 4 end)$patch$ in definition)=0
 or position($patch$if p_bank->>'exam_slug'='xat' then perform private.validate_xat_bank$patch$ in definition)=0
 or position($patch$case when p_bank->>'exam_slug'='xat' then coalesce((p_bank->>'exam_year')::integer,2027) else null end$patch$ in definition)=0 then raise exception 'Unexpected bank importer; migration stopped without changes.';end if;
 definition:=replace(definition,$patch$(case when p_bank->>'exam_slug'='xat' then 5 else 4 end)$patch$,$patch$(case when p_bank->>'exam_slug' in ('xat','mah-mba-cet') then 5 else 4 end)$patch$);
 definition:=replace(definition,$patch$if p_bank->>'exam_slug'='xat' then perform private.validate_xat_bank$patch$,$patch$perform private.validate_practice_bank(p_bank); if p_bank->>'exam_slug'='xat' then perform private.validate_xat_bank$patch$);
 definition:=replace(definition,$patch$case when p_bank->>'exam_slug'='xat' then coalesce((p_bank->>'exam_year')::integer,2027) else null end$patch$,$patch$case when p_bank->>'exam_slug'='xat' then coalesce((p_bank->>'exam_year')::integer,2027) when p_bank->>'exam_slug' in ('cmat','mah-mba-cet','ssc-gd') then (p_bank->>'exam_year')::integer else null end$patch$);
 execute definition;
end $$;

-- A new series stays unavailable until Admin publishes a complete, reviewed bank.
-- Do not change existing exam rules or create student attempts in this migration.
insert into public.exams(slug,name,tagline,status,total_questions,duration_minutes,correct_mark,wrong_mark,sort_order) values
 ('cmat','CMAT','Quant, reasoning, language, general awareness and entrepreneurship.','coming_soon',100,180,4,-1,3),
 ('mah-mba-cet','MAH MBA CET','Reasoning, abstract patterns, quant and verbal practice.','coming_soon',150,120,1,0,4),
 ('ssc-gd','SSC GD','English-medium CBE practice using the verified 2026 pattern.','coming_soon',80,60,2,-0.25,5)
on conflict(slug) do nothing;
