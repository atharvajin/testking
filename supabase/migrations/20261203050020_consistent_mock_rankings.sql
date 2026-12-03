-- Demo entries are separate from genuine attempts and always identified as demos.
create table private.mock_demo_entries (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests(id) on delete cascade,
  demo_key text not null,
  display_name text not null,
  score numeric not null,
  unique(test_id,demo_key)
);
alter table private.mock_demo_entries enable row level security;
revoke all on private.mock_demo_entries from public,anon,authenticated;

-- Preserve the existing seed scores, without attributing them to real account IDs.
with samples as (
  select distinct on (a.test_id,a.session_id) a.test_id,a.session_id,a.score
  from public.attempts a join public.tests t on t.id=a.test_id
  where a.session_id ~ '^dummy-session-[0-9]+$' and a.score is not null
    and t.owner_id is null and t.kind<>'personalized'
  order by a.test_id,a.session_id,coalesce(a.submitted_at,a.started_at) desc,a.id
)
insert into private.mock_demo_entries(test_id,demo_key,display_name,score)
select test_id,'demo-'||lpad((split_part(session_id,'-',3)::integer+1)::text,3,'0'),
  'Demo participant '||lpad((split_part(session_id,'-',3)::integer+1)::text,3,'0'),score from samples;

-- Provide a clearly labeled sample cohort for each current standard mock.
insert into private.mock_demo_entries(test_id,demo_key,display_name,score)
select t.id,'demo-'||lpad(i::text,3,'0'),'Demo participant '||lpad(i::text,3,'0'),
  round((t.total_questions*e.correct_mark*(0.85-(i-1)/99.0))*4)/4
from public.tests t join public.exams e on e.id=t.exam_id cross join generate_series(1,100) i
where t.owner_id is null and t.kind<>'personalized'
on conflict(test_id,demo_key) do nothing;

-- Leaderboard functions return only the intended display fields.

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

create or replace function private.get_user_mock_ranks()
returns table(attempt_id uuid,test_id uuid,rank bigint,participants bigint,real_rank bigint,real_participants bigint)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tids uuid[];
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select array_agg(distinct a.test_id) into tids from public.attempts a where a.user_id=uid and a.status='submitted';
  return query select r.attempt_id,r.test_id,r.rank,r.participants,r.real_rank,r.real_participants
    from private.mock_rankings(tids) r where r.user_id=uid and not r.is_demo;
end $$;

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
      'accuracy',case when is_demo then null when correct_count+wrong_count>0 then round(100.0*correct_count/(correct_count+wrong_count)) else 0 end,
      'submittedAt',submitted_at,'isMe',coalesce(user_id=uid,false)) order by ordinal) from page_rows),'[]'::jsonb)
  ) into result;
  return result;
end $$;

-- Percentiles use real students only; combined rank includes labeled demos.
create or replace function private.attempt_standing(p_attempt_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.attempts; n integer; rn integer; better integer; equal_scores integer; better_all integer; equal_all integer; current_attempt uuid; combined_rank bigint;
begin
  if auth.uid() is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select * into a from public.attempts where id=p_attempt_id and user_id=auth.uid();
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  select count(*),count(*) filter(where not r.is_demo),
    count(*) filter(where not r.is_demo and r.score>a.score),count(*) filter(where not r.is_demo and r.score=a.score),
    count(*) filter(where r.score>a.score),count(*) filter(where r.score=a.score),
    (array_agg(r.attempt_id) filter(where r.user_id=auth.uid() and not r.is_demo))[1],
    max(r.rank) filter(where r.user_id=auth.uid() and not r.is_demo)
    into n,rn,better,equal_scores,better_all,equal_all,current_attempt,combined_rank from private.mock_rankings(array[a.test_id]) r;
  if current_attempt is distinct from a.id then return jsonb_build_object('n',n,'real_n',rn,'ranked',false); end if;
  return jsonb_build_object('n',n,'real_n',rn,'ranked',true,'rank',combined_rank,'real_rank',better+1,
    'percentile',greatest(floor(100.0*(n-better_all)/n)::integer,0));
end $$;

create or replace function public.get_user_mock_ranks()
returns table(attempt_id uuid,test_id uuid,rank bigint,participants bigint,real_rank bigint,real_participants bigint)
language sql security invoker set search_path = '' as $$ select * from private.get_user_mock_ranks() $$;
create or replace function public.get_mock_leaderboard(p_test_id uuid,p_page integer default 1) returns jsonb
language sql security invoker set search_path = '' as $$ select private.get_mock_leaderboard(p_test_id,p_page) $$;
revoke all on function private.get_user_mock_ranks(),private.get_mock_leaderboard(uuid,integer),
  public.get_user_mock_ranks(),public.get_mock_leaderboard(uuid,integer) from public,anon,authenticated;
grant execute on function private.get_user_mock_ranks(),private.get_mock_leaderboard(uuid,integer),
  public.get_user_mock_ranks(),public.get_mock_leaderboard(uuid,integer) to authenticated;

create index if not exists attempts_ranking_idx on public.attempts
  (test_id,user_id,submitted_at desc,started_at desc,id desc)
  where status='submitted' and score is not null;
