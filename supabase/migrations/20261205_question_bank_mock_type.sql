-- Track what kind of mock each question bank is intended for, so uploads can be
-- validated against the required question count for that kind.

alter table public.question_banks
  add column if not exists mock_type text
    check (mock_type in ('full_length', 'sectional_sprint', 'daily_practice'));

comment on column public.question_banks.mock_type is
  'Intended mock kind: full_length (60 questions), sectional_sprint (20), daily_practice (10).';

create index if not exists idx_question_banks_mock_type on public.question_banks(mock_type);
