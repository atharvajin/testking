-- New attempts record saved-answer pace. Historical runs are never reconstructed.
create table private.attempt_race_runs (
  attempt_id uuid primary key references public.attempts(id) on delete cascade,
  points jsonb not null default '[[0,0]]'::jsonb,
  duration_ms integer,
  overflowed boolean not null default false
);
alter table private.attempt_race_runs enable row level security;
revoke all on private.attempt_race_runs from public,anon,authenticated;

create function private.track_race_attempt() returns trigger
language plpgsql security definer set search_path='' as $$
declare elapsed integer; answered integer;
begin
  if tg_op='INSERT' then
    if auth.uid()=new.user_id then insert into private.attempt_race_runs(attempt_id) values(new.id); end if;
  elsif new.status='submitted' and old.status is distinct from new.status then
    elapsed:=greatest(0,floor(extract(epoch from (least(clock_timestamp(),new.deadline_at)-new.started_at))*1000))::integer;
    select count(*) into answered from public.attempt_answers where attempt_id=new.id and selected_index is not null;
    update private.attempt_race_runs set duration_ms=elapsed,
      points=case when jsonb_array_length(points)<5000 then points||jsonb_build_array(jsonb_build_array(greatest(elapsed,(points->-1->>0)::integer),answered)) else points end,
      overflowed=overflowed or jsonb_array_length(points)>=5000 where attempt_id=new.id;
  end if;
  return new;
end $$;
revoke all on function private.track_race_attempt() from public,anon,authenticated;
create trigger record_race_attempt after insert or update of status on public.attempts for each row execute function private.track_race_attempt();

create function private.track_race_answer() returns trigger
language plpgsql security definer set search_path='' as $$
declare a public.attempts; elapsed integer; answered integer;
begin
  if (tg_op='INSERT' and new.selected_index is null) or (tg_op='UPDATE' and new.selected_index is not distinct from old.selected_index) then return new; end if;
  select * into a from public.attempts where id=new.attempt_id;
  if a.status<>'in_progress' then return new; end if;
  elapsed:=greatest(0,floor(extract(epoch from (least(clock_timestamp(),a.deadline_at)-a.started_at))*1000))::integer;
  select count(*) into answered from public.attempt_answers where attempt_id=a.id and selected_index is not null;
  update private.attempt_race_runs set
    points=case when jsonb_array_length(points)<4999 then points||jsonb_build_array(jsonb_build_array(greatest(elapsed,(points->-1->>0)::integer),answered)) else points end,
    overflowed=overflowed or jsonb_array_length(points)>=4999
    where attempt_id=a.id and not overflowed and (points->-1->>1)::integer<>answered;
  return new;
end $$;
revoke all on function private.track_race_answer() from public,anon,authenticated;
create trigger record_race_answer after insert or update of selected_index on public.attempt_answers for each row execute function private.track_race_answer();

create function private.get_attempt_race(p_attempt_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare a public.attempts; snapshot jsonb; own_run private.attempt_race_runs; topper jsonb; personal_best jsonb; timings jsonb; elapsed integer;
begin
  perform private.ensure_active_user();
  select * into a from public.attempts where id=p_attempt_id and user_id=auth.uid();
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if private.is_guest_user() and (a.status='submitted' or not exists(select 1 from public.tests where id=a.test_id and slug='snap-mock-1')) then
    raise exception 'Create a free account to view your result.' using errcode='42501';
  end if;
  select sections into snapshot from private.attempt_content where attempt_id=a.id;
  select * into own_run from private.attempt_race_runs where attempt_id=a.id;
  elapsed:=coalesce(own_run.duration_ms,greatest(0,floor(extract(epoch from (least(coalesce(a.submitted_at,clock_timestamp()),a.deadline_at)-a.started_at))*1000))::integer);

  -- Ghosts contain only anonymous counts and elapsed times, never answer keys or identities.
  select jsonb_build_object('points',r.points,'durationMs',r.duration_ms) into topper
    from public.attempts other join private.attempt_content ac on ac.attempt_id=other.id
    join private.attempt_race_runs r on r.attempt_id=other.id join auth.users u on u.id=other.user_id
    where other.test_id=a.test_id and other.id<>a.id and other.status='submitted' and other.score is not null and other.submitted_at<=a.started_at
      and not r.overflowed and r.duration_ms is not null and ac.sections=snapshot
      and other.deadline_at-other.started_at=a.deadline_at-a.started_at
      and coalesce(other.session_id,'') not like 'dummy-session-%' and not u.is_anonymous
      and coalesce(lower(u.email),'') not like '%@guest.testking.dev'
    order by other.score desc,r.duration_ms,other.submitted_at,other.id limit 1;
  select jsonb_build_object('points',r.points,'durationMs',r.duration_ms) into personal_best
    from public.attempts other join private.attempt_content ac on ac.attempt_id=other.id
    join private.attempt_race_runs r on r.attempt_id=other.id
    where other.test_id=a.test_id and other.user_id=auth.uid() and other.id<>a.id and other.status='submitted' and other.score is not null and other.submitted_at<=a.started_at
      and not r.overflowed and r.duration_ms is not null and ac.sections=snapshot
      and other.deadline_at-other.started_at=a.deadline_at-a.started_at
      and coalesce(other.session_id,'') not like 'dummy-session-%'
    order by other.score desc,r.duration_ms,other.submitted_at,other.id limit 1;

  with target as (
    select q.value as question from jsonb_array_elements(snapshot) s cross join lateral jsonb_array_elements(s->'questions') q(value)
  ), latest as (
    select distinct on (other.user_id) other.id
    from public.attempts other join auth.users u on u.id=other.user_id
    where other.test_id=a.test_id and other.user_id<>auth.uid() and other.status='submitted'
      and coalesce(other.session_id,'') not like 'dummy-session-%' and not u.is_anonymous
      and coalesce(lower(u.email),'') not like '%@guest.testking.dev'
    order by other.user_id,other.submitted_at desc,other.started_at desc,other.id desc
  ), samples as (
    select t.question->>'id' question_id,avg(ans.time_ms)::integer average_ms,count(*) sample_count
    from latest l join private.attempt_content ac on ac.attempt_id=l.id
    cross join lateral jsonb_array_elements(ac.sections) s cross join lateral jsonb_array_elements(s->'questions') q(value)
    join target t on t.question->>'id'=q.value->>'id' and t.question->>'stem'=q.value->>'stem' and t.question->'options'=q.value->'options' and t.question->'correct_index'=q.value->'correct_index'
    join public.attempt_answers ans on ans.attempt_id=l.id and ans.question_id=(q.value->>'id')::uuid
    join public.attempts other on other.id=l.id
    where ans.selected_index=(q.value->>'correct_index')::integer and ans.time_ms>0
      and ans.time_ms<=extract(epoch from (other.deadline_at-other.started_at))*1000
    group by t.question->>'id'
  ) select coalesce(jsonb_agg(jsonb_build_object('questionId',t.question->>'id','averageMs',s.average_ms,'samples',coalesce(s.sample_count,0))),'[]'::jsonb)
    into timings from target t left join samples s on s.question_id=t.question->>'id';
  return jsonb_build_object('totalQuestions',a.total_questions,'durationMs',elapsed,
    'points',case when a.status='submitted' and not coalesce(own_run.overflowed,true) then own_run.points else null end,
    'topper',topper,'personalBest',personal_best,'questionTimes',timings);
end $$;
create function public.get_attempt_race(p_attempt_id uuid) returns jsonb
language sql security invoker set search_path='' as $$ select private.get_attempt_race(p_attempt_id) $$;
revoke all on function private.get_attempt_race(uuid),public.get_attempt_race(uuid) from public,anon,authenticated;
grant execute on function private.get_attempt_race(uuid),public.get_attempt_race(uuid) to authenticated;
