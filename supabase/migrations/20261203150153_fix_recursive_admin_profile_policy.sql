-- Read only the caller's admin flag without re-entering the profiles RLS policy.
-- The helper stays outside the exposed API schema and accepts no user ID.
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where auth.uid() is not null and p.id = auth.uid() and p.is_admin
  );
$$;
revoke all on function private.is_admin() from public, anon, authenticated;
grant execute on function private.is_admin() to authenticated;

alter policy "admins manage profiles" on public.profiles
  using ((select private.is_admin()))
  with check ((select private.is_admin()));
