-- ============================================================
-- Add new columns to questions table per the requested schema
-- ============================================================

-- 1. exam_name - name of the exam this question belongs to
alter table public.questions add column if not exists exam_name text;

-- 2. sr_no - serial number within the exam
alter table public.questions add column if not exists sr_no integer;

-- 3. question_type - PYQ / FLT / Sectional / Topic
alter table public.questions add column if not exists question_type text;

-- 4. main_category - General English, Analytical, etc.
alter table public.questions add column if not exists main_category text;

-- 5. sub_topic - Preposition, Vocabulary, Quantitative, etc.
alter table public.questions add column if not exists sub_topic text;

-- 6. difficulty - expand check constraint to include 'extreme'
-- Drop old check and recreate with expanded values
alter table public.questions drop constraint if exists questions_difficulty_check;
alter table public.questions add constraint questions_difficulty_check
  check (difficulty in ('easy', 'medium', 'hard', 'extreme'));

-- 7. stem + options already exist (question + options)
-- 8. correct_index already exists (the answer)
-- 9. explanation already exists (answer explanation)

-- 10. trap_details - explanation of the trap/common wrong answer
alter table public.questions add column if not exists trap_details text;

-- 11 & 12. Empty columns for future use
alter table public.questions add column if not exists extra_1 text;
alter table public.questions add column if not exists extra_2 text;

-- Update difficulty check constraint name to be clearer
alter table public.questions rename constraint questions_difficulty_check to questions_difficulty_check;

-- Grant select on new columns
grant select (exam_name, sr_no, question_type, main_category, sub_topic, trap_details, extra_1, extra_2) on public.questions to authenticated;

-- ============================================================
-- Update test_sections function to include new columns
-- ============================================================

create or replace function private.test_sections(p_test_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'name', s.name, 'slug', s.slug, 'question_count', s.question_count,
    'sort_order', s.sort_order, 'questions', (
      select coalesce(jsonb_agg(to_jsonb(q) - 'section_id' order by q.position), '[]'::jsonb)
      from public.questions q where q.section_id = s.id
    )) order by s.sort_order), '[]'::jsonb)
  from public.sections s where s.test_id = p_test_id;
$$;

-- ============================================================
-- Personalized mock: track incorrect questions per user
-- ============================================================

-- Table to store which questions a user got wrong in an attempt
create table if not exists public.user_incorrect_questions (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  test_id uuid not null references public.tests(id) on delete cascade,
  selected_index integer not null,
  correct_index integer not null,
  created_at timestamp with time zone default now() not null,
  unique(user_id, question_id, attempt_id)
);
alter table public.user_incorrect_questions enable row level security;

-- Index for fast lookup of a user's incorrect questions
create index if not exists user_incorrect_questions_user_idx on public.user_incorrect_questions(user_id);
create index if not exists user_incorrect_questions_test_idx on public.user_incorrect_questions(test_id);

-- RLS: users can only see their own incorrect questions
create policy own_incorrect_questions on public.user_incorrect_questions
  for all to authenticated using ((select auth.uid()) = user_id);

-- Grant permissions
grant all on public.user_incorrect_questions to authenticated;
grant usage on sequence public.user_incorrect_questions_id_seq to authenticated;

-- ============================================================
-- New test kind: personalized
-- ============================================================

-- Update TestMeta.kind type usage - already supports 'full' | 'sprint' | 'daily', add 'personalized'
-- (TypeScript side handles this; DB just stores it as text)

-- Function to get incorrect questions for a user across their attempts on a specific test
create or replace function private.user_incorrect_question_ids(
  p_user_id uuid, p_test_id uuid
) returns table(question_id uuid) language sql stable set search_path = '' as $$
  select distinct question_id from public.user_incorrect_questions
  where user_id = p_user_id and test_id = p_test_id;
$$;
revoke all on function private.user_incorrect_question_ids(uuid, uuid) from public, anon, authenticated;
grant execute on function private.user_incorrect_question_ids(uuid, uuid) to authenticated;

-- ============================================================
-- Populate user_incorrect_questions from existing submitted attempts
-- ============================================================

insert into public.user_incorrect_questions (
  user_id, question_id, attempt_id, test_id, selected_index, correct_index
)
select
  a.user_id,
  aa.question_id,
  aa.attempt_id,
  a.test_id,
  aa.selected_index,
  q.correct_index
from public.attempt_answers aa
join public.attempts a on a.id = aa.attempt_id
join public.questions q on q.id = aa.question_id
where a.status = 'submitted'
  and aa.selected_index is not null
  and aa.selected_index <> q.correct_index
on conflict (user_id, question_id, attempt_id) do nothing;

-- ============================================================
-- Create personalized test kind entries
-- ============================================================

-- We'll create personalized tests via a server action instead of SQL seed,
-- since each user needs their own personalized test based on their incorrect questions.
