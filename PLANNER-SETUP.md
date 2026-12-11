# Study planner — dev QA

- [x] Target up to five exams, with preparation dates, available study days and a daily time budget.
- [x] Daily and weekly agendas; add, edit, move, complete and remove study sessions.
- [x] Recommendations use each exam's recent attempts and notebook concepts separately. Full mocks must fit the time budget. Past dates and expired attempts are excluded from new suggestions/resume links.
- [x] Recognise completed assigned mocks automatically; manual study sessions remain user-controlled.
- [x] Existing sessions survive weekly generation. Completed past sessions can be cleared without changing results.
- [x] Calendar links carry selected exams; Notebook links filter by exam. Exams without available papers support manual revision, with explicit availability text.
- [x] Account-scoped persistence with atomic revision matching. Conflicting tabs cannot overwrite another saved version. Failed saves preserve the old plan.
- [x] Stream the loading view and fetch bounded private data concurrently. Missing history/mistakes are reported as unavailable rather than counted as zero.
- [x] Full initial regression suite: 133 passed. Final planner/Calendar/server-page rerun: 15 passed, including completion/rescheduling/failure callbacks and database ownership/session isolation.
- [x] Rendered desktop fixture reviewed with synthetic data and no real backend credentials.
- [ ] Browser input/resize verification: browser connection timed out; interaction logic is covered by the callback tests. Real mobile/manual QA remains required.
- [x] Final production build passed.
- [ ] Deployed dev smoke check.
- [x] Shared database table activated on 11 December 2026 after explicit user approval. Hosted rollback-only checks verified owner save/read, revision conflicts, cross-account isolation, blocked/revoked access and validation; no synthetic data remained.

The only new database object is `public.study_plans`: one owner-scoped row containing preferences, at most 84 tasks, a revision and a timestamp. RLS requires ownership, an active session and an unblocked profile. Deleting an account removes its plan. No existing exam rows, answers, attempts, scores or authentication settings are modified.

The generated migration is `supabase/migrations/20261211074519_study_planner.sql`. Preview shares the hosted database; table activation was explicitly authorized by the user. Keep the main application branch unpromoted until user QA and release approval.

Sections are taken from available papers; SNAP/XAT have fallback section labels. Other exams use generic revision prompts when no paper is available. This is an editable study plan, not an official syllabus or a guarantee that mock content exists for every tracked exam. Suggestions use up to 200 recent attempts and 300 notebook entries. Planner dates use IST; students can replace suggested official/tentative calendar dates with their own target date.
