begin;

insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('97200000-0000-4000-8000-000000000001','pending-signup@example.invalid',null,'{}'),
 ('97200000-0000-4000-8000-000000000002','already-verified@example.invalid','2026-12-09T12:00:00Z','{}');

do $$
begin
  if not exists (
    select 1 from auth.users where id='97200000-0000-4000-8000-000000000001'
      and email_confirmed_at is null
  ) then raise exception 'FAIL: new signup was auto-confirmed'; end if;

  if not exists (
    select 1 from auth.users where id='97200000-0000-4000-8000-000000000002'
      and email_confirmed_at='2026-12-09T12:00:00Z'::timestamptz
  ) then raise exception 'FAIL: explicit confirmation timestamp was not preserved'; end if;

  if (select count(*) from public.profiles where id in (
    '97200000-0000-4000-8000-000000000001','97200000-0000-4000-8000-000000000002'
  )) <> 2 then raise exception 'FAIL: profile creation was interrupted'; end if;
end $$;

rollback;
select 'Email confirmation checks passed: new signup remains pending and profile creation is unchanged.' as result;
