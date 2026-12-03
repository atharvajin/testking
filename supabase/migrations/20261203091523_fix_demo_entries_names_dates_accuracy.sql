-- Fix demo entries: random Indian names, random dates (Nov 20 - today),
-- and appropriate accuracy (not all 100%) aligned with score.

-- 1. Add submitted_at column to demo entries
alter table private.mock_demo_entries
  add column if not exists submitted_at timestamptz;

-- 2. Update each demo entry with random Indian name, random date, and
--    appropriate correct/wrong counts (not all 100% accuracy)
with name_list as (
  select unnest(array[
    'Rahul','Priya','Soniya','Aditya','Amit','Neha','Rohan','Ananya',
    'Vikram','Pooja','Arjun','Kavya','Siddharth','Ishaan','Diya','Kabir',
    'Myra','Vihaan','Aanya','Reyansh'
  ]) as name
),
numbered as (
  select d.id, d.score,
         n.name,
         ('2026-11-20'::date + floor(random() * 14)::int)::date
           + make_interval(hours => floor(random() * 24)::int,
                           minutes => floor(random() * 60)::int) as rand_date,
         case
           when d.score >= 50 then (random() * 4)::int * 4          -- 0,4,8,12 wrong
           when d.score >= 30 then (random() * 6)::int * 4          -- 0..20 wrong
           else (random() * 8)::int * 4                             -- 0..28 wrong
         end as wrong_cnt
  from private.mock_demo_entries d
  cross join lateral (
    select name from name_list
    order by random()
    limit 1
  ) n
)
update private.mock_demo_entries d
set display_name = x.name,
    submitted_at = x.rand_date,
    correct_count = ceil(d.score + x.wrong_cnt * 0.25)::int,
    wrong_count = x.wrong_cnt
from numbered x
where x.id = d.id;

-- 3. Update mock_rankings to read submitted_at and accuracy from demo entries
create or replace function private.mock_rankings(p_test_ids uuid[])
returns table(attempt_id uuid,user_id uuid,test_id uuid,score numeric,correct_count integer,
  wrong_count integer,submitted_at timestamptz,is_demo boolean,display_name text,
  rank bigint,ordinal bigint,participants bigint,real_rank bigint,real_participants bigint)
language sql stable set search_path = '' as $$
  with latest as (
    select distinct on (a.test_id,a.user_id) a.id,a.user_id,a.test_id,a.score,
      a.correct_count,a.wrong_count,coalesce(a.submitted_at,a.started_at) submitted_at,
      coalesce(nullif(btrim(p.full_name),''),'Student') display_name
    from public.attempts a join public.tests t on t.id=a.test_id
    left join public.profiles p on p.id=a.user_id
    where a.test_id=any(p_test_ids) and a.status='submitted' and a.score is not null
      and coalesce(a.session_id,'') not like 'dummy-session-%'
      and t.owner_id is null and t.kind<>'personalized'
      and exists(select 1 from private.attempt_content c where c.attempt_id=a.id)
    order by a.test_id,a.user_id,coalesce(a.submitted_at,a.started_at) desc,a.started_at desc,a.id desc
  ), participants as (
    select id attempt_id,user_id,test_id,score,correct_count,wrong_count,submitted_at,
      false is_demo,display_name,user_id::text participant_key,
      dense_rank() over(partition by test_id order by score desc) real_rank
    from latest
    union all
    select null::uuid,null::uuid,d.test_id,d.score,d.correct_count,d.wrong_count,d.submitted_at,
      true,d.display_name,d.id::text,null::bigint
    from private.mock_demo_entries d join public.tests t on t.id=d.test_id
    where d.test_id=any(p_test_ids) and t.owner_id is null and t.kind<>'personalized'
  )
  select attempt_id,user_id,test_id,score,correct_count,wrong_count,submitted_at,is_demo,display_name,
    dense_rank() over(partition by test_id order by score desc),
    row_number() over(partition by test_id order by score desc,is_demo,submitted_at,participant_key),
    count(*) over(partition by test_id),real_rank,
    count(*) filter(where not is_demo) over(partition by test_id)
  from participants;
$$;
revoke all on function private.mock_rankings(uuid[]) from public,anon,authenticated;
