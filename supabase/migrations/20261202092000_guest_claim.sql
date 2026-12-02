-- Guests get a throwaway account; a finished attempt can move to a real account.
create or replace function private.claim_guest_attempt(p_attempt_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a public.attempts; owner_email text; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Please log in.' using errcode='42501'; end if;
  select * into a from public.attempts where id=p_attempt_id for update;
  if not found then raise exception 'Attempt not found.' using errcode='42501'; end if;
  if a.user_id=uid then return true; end if;
  if a.status<>'submitted' then raise exception 'Finish the test before saving it.'; end if;
  if a.submitted_at < now() - interval '7 days' then raise exception 'This attempt is too old to save.'; end if;
  select email into owner_email from auth.users where id=a.user_id;
  if owner_email is null or owner_email not like 'guest-%@guest.testking.dev' then
    raise exception 'This attempt cannot be moved.';
  end if;
  update public.attempts set user_id=uid where id=a.id;
  return true;
end $$;

create or replace function public.claim_guest_attempt(p_attempt_id uuid) returns boolean
  language sql security invoker set search_path='' as $$ select private.claim_guest_attempt(p_attempt_id) $$;

revoke all on function private.claim_guest_attempt(uuid) from public,anon,authenticated;
grant execute on function private.claim_guest_attempt(uuid) to authenticated;
revoke all on function public.claim_guest_attempt(uuid) from public,anon;
grant execute on function public.claim_guest_attempt(uuid) to authenticated;
