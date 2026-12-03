-- Admin system
-- 1. Admin flag on profiles
alter table public.profiles
  add column if not exists is_admin boolean default false not null;

-- 2. Index for fast admin lookups
create index if not exists profiles_is_admin_idx on public.profiles(is_admin) where is_admin;

-- 3. RLS on profiles: admins can read/update all profiles
alter table public.profiles enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='profiles' and policyname='admins manage profiles'
  ) then
    create policy "admins manage profiles" on public.profiles
      for all
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;

-- 4. Questions table: admins can manage questions
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='questions' and policyname='admins manage questions'
  ) then
    create policy "admins manage questions" on public.questions
      for all
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='sections' and policyname='admins manage sections'
  ) then
    create policy "admins manage sections" on public.sections
      for all
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='tests' and policyname='admins manage tests'
  ) then
    create policy "admins manage tests" on public.tests
      for all
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='exams' and policyname='admins manage exams'
  ) then
    create policy "admins manage exams" on public.exams
      for all
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;

-- 5. Error reports: admins can read all
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='error_reports' and policyname='admins read error reports'
  ) then
    create policy "admins read error reports" on public.error_reports
      for select
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;

-- 6. Attempts: admins can read all for stats
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='attempts' and policyname='admins read attempts'
  ) then
    create policy "admins read attempts" on public.attempts
      for select
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;

-- 7. Attempt content: admins can read
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname='private' and tablename='attempt_content' and policyname='admins read attempt content'
  ) then
    create policy "admins read attempt content" on private.attempt_content
      for select
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = auth.uid() and p.is_admin
        )
      );
  end if;
end $$;
