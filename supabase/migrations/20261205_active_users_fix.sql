create or replace function private.get_admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  perform private.require_admin();
  select jsonb_build_object(
    'stats',(select jsonb_build_object('totalUsers',count(*),'activeUsers',count(*) filter(where u.last_sign_in_at > now() - interval '30 minutes'),
      'guestUsers',count(*) filter(where p.email like '%@guest.testking.dev'),'bannedUsers',count(*) filter(where p.is_banned)) from public.profiles p left join auth.users u on u.id=p.id),
    'users',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'email',p.email,'full_name',p.full_name,'is_admin',p.is_admin,'is_banned',p.is_banned,'created_at',p.created_at,'last_login_at',u.last_sign_in_at) order by p.created_at desc),'[]'::jsonb) from public.profiles p left join auth.users u on u.id=p.id),
    'reported',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'question_id',r.question_id,'question_stem',coalesce(snap.q->>'stem',q.stem),'options',coalesce(snap.q->'options',q.options),'correct_index',coalesce((snap.q->>'correct_index')::integer,q.correct_index),'explanation',coalesce(snap.q->>'explanation',q.explanation),'attempt_id',r.attempt_id,'user_email',p.email,'user_name',p.full_name,'category',r.category,'message',r.message,'created_at',r.created_at,'resolved',r.resolved) order by r.created_at desc),'[]'::jsonb) from public.error_reports r left join public.profiles p on p.id=r.user_id left join public.questions q on q.id=r.question_id left join lateral (select v q from private.attempt_content c cross join lateral jsonb_array_elements(c.sections) s cross join lateral jsonb_array_elements(s->'questions') v where c.attempt_id=r.attempt_id and v->>'id'=r.question_id::text limit 1) snap on true),
    'mostGiven',(select coalesce(jsonb_agg(to_jsonb(m) order by m.attempt_count desc,m.test_id),'[]'::jsonb) from ( select a.test_id,t.name test_name,count(*) attempt_count from public.attempts a join public.tests t on t.id=a.test_id where a.status='submitted' and coalesce(a.session_id,'') not like 'dummy-session-%' and t.owner_id is null and t.kind<>'personalized' and exists(select 1 from private.attempt_content c where c.attempt_id=a.id) group by a.test_id,t.name order by count(*) desc,a.test_id limit 20 ) m)
  ) into result;
  return result;
end $$;
