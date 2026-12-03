-- Allow users to read their own profile (needed for admin redirect on login)
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='profiles' and policyname='users read own profile'
  ) then
    create policy "users read own profile" on public.profiles
      for select
      to authenticated
      using (id = auth.uid());
  end if;
end $$;
