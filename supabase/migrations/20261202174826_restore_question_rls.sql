-- Re-enable the existing runner policy after the earlier direct-read workaround.
alter table public.questions enable row level security;
