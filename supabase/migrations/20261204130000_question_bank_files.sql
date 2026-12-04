-- Source documents (PDF / DOCX / CSV) uploaded by admins to build new mocks.
create table if not exists public.question_banks (
  id uuid primary key default gen_random_uuid(),
  file_name text not null check (length(file_name) between 1 and 240),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  storage_path text not null unique,
  status text not null default 'uploaded' check (status in ('uploaded','parsed','imported','failed')),
  question_count integer not null default 0 check (question_count >= 0),
  parsed_sections jsonb,
  parse_error text,
  imported_test_id uuid,
  uploaded_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists question_banks_created_idx on public.question_banks (created_at desc);

alter table public.question_banks enable row level security;

drop policy if exists "admins read question banks" on public.question_banks;
create policy "admins read question banks" on public.question_banks
  for select to authenticated using ((select private.is_admin()));

drop policy if exists "admins insert question banks" on public.question_banks;
create policy "admins insert question banks" on public.question_banks
  for insert to authenticated with check ((select private.is_admin()) and uploaded_by = (select auth.uid()));

drop policy if exists "admins update question banks" on public.question_banks;
create policy "admins update question banks" on public.question_banks
  for update to authenticated using ((select private.is_admin()));

drop policy if exists "admins delete question banks" on public.question_banks;
create policy "admins delete question banks" on public.question_banks
  for delete to authenticated using ((select private.is_admin()));

-- Private bucket holding the original documents.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('question-banks','question-banks',false,10485760,
  array['application/pdf','text/csv','text/plain',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins read question bank files" on storage.objects;
create policy "admins read question bank files" on storage.objects
  for select to authenticated using (bucket_id = 'question-banks' and (select private.is_admin()));

drop policy if exists "admins upload question bank files" on storage.objects;
create policy "admins upload question bank files" on storage.objects
  for insert to authenticated with check (bucket_id = 'question-banks' and (select private.is_admin()));

drop policy if exists "admins update question bank files" on storage.objects;
create policy "admins update question bank files" on storage.objects
  for update to authenticated using (bucket_id = 'question-banks' and (select private.is_admin()));

drop policy if exists "admins delete question bank files" on storage.objects;
create policy "admins delete question bank files" on storage.objects
  for delete to authenticated using (bucket_id = 'question-banks' and (select private.is_admin()));
