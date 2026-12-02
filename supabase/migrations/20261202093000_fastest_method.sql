alter table public.questions add column if not exists fastest_method text;

comment on column public.questions.fastest_method is
  'One-line fastest way to solve the question, shown only in post-test review.';
