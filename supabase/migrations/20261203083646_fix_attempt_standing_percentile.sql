-- Percentile now calculated across all participants (including demo entries)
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
