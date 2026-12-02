-- Baseline exported from the existing TestKing project. Apply to an empty Supabase public schema.
set search_path = public;
create table public.ai_explanations (
  question_id uuid not null,
  body text not null,
  created_at timestamp with time zone default now() not null
);

create table public.attempt_answers (
  attempt_id uuid not null,
  question_id uuid not null,
  selected_index integer,
  marked boolean default false not null,
  visited boolean default true not null
);

create table public.attempts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  test_id uuid not null,
  status text default 'in_progress'::text not null,
  started_at timestamp with time zone default now() not null,
  submitted_at timestamp with time zone,
  score numeric,
  correct_count integer,
  wrong_count integer,
  unattempted_count integer,
  tab_switches integer default 0 not null
);

create table public.exams (
  id uuid default gen_random_uuid() not null,
  slug text not null,
  name text not null,
  tagline text,
  status text default 'coming_soon'::text not null,
  total_questions integer default 60 not null,
  duration_minutes integer default 60 not null,
  correct_mark numeric default 1 not null,
  wrong_mark numeric default '-0.25'::numeric not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null
);

create table public.profiles (
  id uuid not null,
  email text,
  full_name text,
  created_at timestamp with time zone default now() not null
);

create table public.questions (
  id uuid default gen_random_uuid() not null,
  section_id uuid not null,
  "position" integer not null,
  stem text not null,
  options jsonb not null,
  correct_index integer not null,
  explanation text,
  topic text,
  difficulty text default 'medium'::text not null
);

create table public.sections (
  id uuid default gen_random_uuid() not null,
  test_id uuid not null,
  name text not null,
  slug text not null,
  question_count integer not null,
  sort_order integer not null
);

create table public.tests (
  id uuid default gen_random_uuid() not null,
  exam_id uuid not null,
  slug text not null,
  name text not null,
  description text,
  status text default 'live'::text not null,
  total_questions integer default 60 not null,
  duration_minutes integer default 60 not null,
  sort_order integer default 0 not null,
  created_at timestamp with time zone default now() not null
);
alter table ai_explanations add constraint ai_explanations_pkey PRIMARY KEY (question_id);
alter table attempt_answers add constraint attempt_answers_pkey PRIMARY KEY (attempt_id, question_id);
alter table attempts add constraint attempts_pkey PRIMARY KEY (id);
alter table exams add constraint exams_pkey PRIMARY KEY (id);
alter table profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table questions add constraint questions_pkey PRIMARY KEY (id);
alter table sections add constraint sections_pkey PRIMARY KEY (id);
alter table tests add constraint tests_pkey PRIMARY KEY (id);
alter table questions add constraint questions_section_id_position_key UNIQUE (section_id, "position");
alter table sections add constraint sections_test_id_slug_key UNIQUE (test_id, slug);
alter table tests add constraint tests_slug_key UNIQUE (slug);
alter table exams add constraint exams_slug_key UNIQUE (slug);
alter table questions add constraint questions_correct_index_check CHECK (((correct_index >= 0) AND (correct_index <= 3)));
alter table attempt_answers add constraint attempt_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE;
alter table attempt_answers add constraint attempt_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE;
alter table attempts add constraint attempts_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE;
alter table sections add constraint sections_test_id_fkey FOREIGN KEY (test_id) REFERENCES tests(id) ON DELETE CASCADE;
alter table attempts add constraint attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table tests add constraint tests_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE;
alter table questions add constraint questions_section_id_fkey FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE CASCADE;
alter table ai_explanations add constraint ai_explanations_question_id_fkey FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX attempts_active_uniq ON public.attempts USING btree (user_id, test_id) WHERE (status = 'in_progress'::text);
alter table public.exams enable row level security;
alter table public.tests enable row level security;
alter table public.sections enable row level security;
alter table public.questions enable row level security;
alter table public.profiles enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;
alter table public.ai_explanations enable row level security;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.auto_confirm_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'auth'
AS $function$
begin
  if new.email_confirmed_at is null then
    new.email_confirmed_at = now();
  end if;
  return new;
end;
$function$
;
CREATE TRIGGER auto_confirm_user BEFORE INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION auto_confirm_user();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
