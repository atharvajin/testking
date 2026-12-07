-- Apply only after /account/security is deployed and an owner has verified enrollment.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select private.session_is_active() and coalesce(auth.jwt()->>'aal','aal1')='aal2' and exists(
  select 1 from public.profiles p where p.id=auth.uid() and p.is_admin and not p.is_banned
 );
$$;
revoke all on function private.is_admin() from public,anon,authenticated;
grant execute on function private.is_admin() to authenticated;
