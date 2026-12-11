-- One private account row; revision checks prevent stale tabs overwriting saved work.
create table public.study_plans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{"targets":[],"minutes":60,"days":[1,2,3,4,5]}',
  tasks jsonb not null default '[]',
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  constraint study_plan_preferences_shape check (coalesce(octet_length(preferences::text)<=4096 and jsonb_typeof(preferences)='object' and jsonb_typeof(preferences->'targets')='array' and jsonb_array_length(preferences->'targets')<=5 and jsonb_typeof(preferences->'days')='array' and jsonb_array_length(preferences->'days') between 1 and 7 and (preferences->>'minutes')::integer between 15 and 360,false)),
  constraint study_plan_tasks_size check (jsonb_typeof(tasks)='array' and jsonb_array_length(tasks)<=84 and octet_length(tasks::text)<=60000)
);
alter table public.study_plans enable row level security;
revoke all on public.study_plans from public, anon, authenticated;
grant select,insert,update,delete on public.study_plans to authenticated;
create policy own_study_plan on public.study_plans for all to authenticated
using (user_id=(select auth.uid()) and (select private.session_is_active()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and not p.is_banned))
with check (user_id=(select auth.uid()) and (select private.session_is_active()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and not p.is_banned));
