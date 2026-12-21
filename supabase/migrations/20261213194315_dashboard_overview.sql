-- Additive read-only endpoint: stage on dev; apply shared/live DB only after approval.
create or replace function private.get_dashboard_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  perform private.ensure_active_user();
  if private.is_guest_user() then raise exception 'Create an account to view the dashboard.' using errcode='42501'; end if;
  with eligible as (
    select a.* from public.attempts a where a.user_id=auth.uid()
      and (a.session_id is null or a.session_id not like 'dummy-session-%')
  ), totals as (
    select count(*) as completed,max(score) as best,coalesce(sum(correct_count),0) as correct,
      coalesce(sum(wrong_count),0) as wrong,coalesce(sum(total_questions),0) as total
    from eligible where status='submitted'
  ), active as (
    select jsonb_build_object('id',a.id,'deadline_at',a.deadline_at,'tests',jsonb_build_object('name',t.name,'slug',t.slug)) as value
    from eligible a join public.tests t on t.id=a.test_id where a.status='in_progress'
    order by a.started_at desc,a.id desc limit 1
  )
  select jsonb_build_object('completed',completed,'best',best,'correct',correct,'wrong',wrong,'total',total,'active',(select value from active)) into result from totals;
  return result;
end $$;
revoke all on function private.get_dashboard_overview() from public,anon,authenticated;
grant execute on function private.get_dashboard_overview() to authenticated;
create or replace function public.get_dashboard_overview() returns jsonb
language sql stable security invoker set search_path='' as $$select private.get_dashboard_overview()$$;
revoke all on function public.get_dashboard_overview() from public,anon,authenticated;
grant execute on function public.get_dashboard_overview() to authenticated;
