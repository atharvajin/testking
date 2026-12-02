-- Add difficulty and session_id to attempts table
alter table public.attempts add column if not exists difficulty text default 'medium'::text;
alter table public.attempts add column if not exists session_id text;

-- Create website analytics table for page-level tracking
create table if not exists public.page_views (
  id uuid default gen_random_uuid() not null,
  session_id text not null,
  user_id uuid,
  path text not null,
  referrer text,
  user_agent text,
  screen_width integer,
  screen_height integer,
  time_on_page_ms integer,
  dropped boolean default false not null,
  created_at timestamp with time zone default now() not null
);

alter table public.page_views add constraint page_views_pkey primary key (id);
create index if not exists page_views_session_id_idx on public.page_views(session_id);
create index if not exists page_views_path_idx on public.page_views(path);
create index if not exists page_views_created_at_idx on public.page_views(created_at);

-- Enable RLS
alter table public.page_views enable row level security;

-- Create or replace function to log page view
create or replace function public.log_page_view(
  p_session_id text,
  p_path text,
  p_referrer text,
  p_user_agent text,
  p_screen_width integer,
  p_screen_height integer,
  p_time_on_page_ms integer,
  p_dropped boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  insert into public.page_views(session_id, user_id, path, referrer, user_agent, screen_width, screen_height, time_on_page_ms, dropped)
  values (p_session_id, uid, p_path, p_referrer, p_user_agent, p_screen_width, p_screen_height, p_time_on_page_ms, p_dropped);
end $$;

-- Grant permissions
grant select, insert on function public.log_page_view(text,text,text,text,integer,integer,integer,boolean) to authenticated;
grant select, insert on function public.log_page_view(text,text,text,text,integer,integer,integer,boolean) to anon;

-- Index for difficulty queries on attempts
create index if not exists attempts_difficulty_idx on public.attempts(difficulty);
create index if not exists attempts_session_id_idx on public.attempts(session_id);
