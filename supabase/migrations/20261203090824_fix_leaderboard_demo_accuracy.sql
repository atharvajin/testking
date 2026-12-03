-- Show accuracy for demo entries too (remove the is_demo null override in leaderboard)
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

create or replace function private.get_mock_leaderboard(p_test_id uuid,p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); result jsonb;
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  if p_page is null or p_page<1 or p_page>100000 then raise exception 'Invalid leaderboard page.'; end if;
  if not exists(select 1 from public.tests t where t.id=p_test_id and t.owner_id is null and t.kind<>'personalized') then
    raise exception 'This mock has no public leaderboard.';
  end if;
  with ranked as materialized (select * from private.mock_rankings(array[p_test_id])),
  page_rows as (select * from ranked order by ordinal limit 50 offset ((p_page::bigint-1)*50))
  select jsonb_build_object(
    'total',(select count(*) from ranked),'realTotal',(select count(*) from ranked where not is_demo),
    'demoTotal',(select count(*) from ranked where is_demo),
    'myRank',(select rank from ranked where user_id=uid and not is_demo),
    'myRealRank',(select real_rank from ranked where user_id=uid and not is_demo),
    'rows',coalesce((select jsonb_agg(jsonb_build_object(
      'ordinal',ordinal,'rank',rank,'name',display_name,'score',score,'isDemo',is_demo,
      'accuracy',case when correct_count+wrong_count>0 then round(100.0*correct_count/(correct_count+wrong_count)) else 0 end,
      'submittedAt',submitted_at,'isMe',coalesce(user_id=uid,false)) order by ordinal) from page_rows),'[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function private.get_mock_leaderboard(uuid,integer) from public,anon,authenticated;
grant execute on function private.get_mock_leaderboard(uuid,integer) to authenticated;
