-- Fix leaderboard ranking: use dense_rank so tied ranks don't skip (e.g. #2,#2,#3 instead of #2,#2,#4)
-- Add correct_count/wrong_count to demo entries so accuracy can be shown for demos.

-- 1. Add accuracy columns to demo entries
alter table private.mock_demo_entries
  add column if not exists correct_count integer,
  add column if not exists wrong_count integer;

-- 2. Populate existing demo entries with estimated correct/wrong from score
--    (Score = correct - 0.25*wrong; assume wrong=0 for positive scores)
update private.mock_demo_entries
set correct_count = greatest(score::integer, 0),
    wrong_count = case when score < 0 then ceil((-score) / 0.25)::integer else 0 end
where correct_count is null or wrong_count is null;

-- 3. Recreate mock_rankings with dense_rank() and demo accuracy from correct/wrong counts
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
    select null::uuid,null::uuid,d.test_id,d.score,d.correct_count,d.wrong_count,null::timestamptz,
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
