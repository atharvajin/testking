-- Protect raw attempt records independently of any permissive read policy.
drop policy if exists public_submitted_attempts_read on public.attempts;
drop policy if exists "admins read attempts" on public.attempts;
create policy "admins read attempts" on public.attempts for select to authenticated
  using ((select private.is_admin()));
drop policy if exists attempt_visibility_boundary on public.attempts;
create policy attempt_visibility_boundary on public.attempts as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
-- Existing guest-result and active-session restrictions still apply.
-- Leaderboards use their existing checked SECURITY DEFINER RPCs, not raw rows.
