# ILoveMocks

Next.js 15 / React 19 exam practice app with Supabase authentication and PostgreSQL, timed attempts, saved progress, scored reviews, and Gemini explanations.

## Run locally

Use Node.js 22 or newer. Run commands from this directory.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the project's public connection settings. Set the server-only `GEMINI_API_KEY` for AI explanations. `GEMINI_MODELS` optionally overrides the default two-model sequence. Never put a service key in a `NEXT_PUBLIC_` variable.

The existing project is **testking**, reference `mnsdjtmmljgnhghmawgs`. The database is the runtime source of truth for the exam catalog and questions. Mock 1 stays in the database; the existing Mock 2–5 JSON files are optional administrative import fixtures, not a complete database backup.

## Database setup and release

`supabase/schema.sql` records the pre-fix table structure and auth triggers from the existing project. It contains no user records or exam questions. Apply it only to an empty Supabase public schema, then apply the SQL in `supabase/migrations/` in order. Catalog and question content must be provisioned separately for a new project.

For the existing project, apply only migrations not already recorded in its migration history, **not** `schema.sql`. The migration and updated application must be released together: the old application writes tables directly and cannot run after these grants are restricted.

The migration preserves users, questions, attempt rows, and stored scores. It adds deadlines, snapshotted marking rules and question sets, owner-checked database functions, and database-backed AI quotas. It removes the answer-to-live-question foreign key so changing the question bank cannot delete historical responses; question membership is validated against each attempt's private snapshot instead. Existing attempts are snapshotted from the question bank available at migration time; earlier versions cannot be reconstructed. Existing auth-confirmation behavior is preserved.

Privileged function implementations live in `private`, outside the exposed API schema. Do not add `private` to Supabase's exposed schemas. Public RPC wrappers use invoker permissions; private implementations validate `auth.uid()`, ownership, state, membership, option bounds, and deadlines. Only service-role administration can import questions. Users cannot directly update scores, answer keys, or AI caches.

Configure Supabase Auth's Site URL and allow your app's `/auth/callback` URL in Redirect URLs. Registration supports both immediate sessions and email confirmation, according to the project's auth settings and existing triggers.

## Main workflow

1. Browse `/exams`, open a series, and read `/tests/[slug]` instructions.
2. `start_exam_attempt` creates or resumes one active attempt and snapshots its questions and rules.
3. `/exam/take/[attemptId]` loads sanitized snapshot content. Answer writes are serialized, retried, and backed up locally while pending. Check the save status before leaving.
4. `save_exam_progress` validates and saves a batch under an attempt-row lock. Late answers are rejected. Browser tab counts are best-effort telemetry, not proof of exam integrity.
5. `submit_exam_attempt` checks the submission window, saves pending changes before the deadline, and calculates the result in one transaction. Repeated submissions return the existing result.
6. `/results/[attemptId]` reviews the immutable question snapshot. `/api/explain` requires ownership of a submitted attempt containing that question.

The runner computes remaining time from a fixed time target instead of decrementing an interval counter. PostgreSQL enforces the actual deadline. A closed or disconnected browser cannot submit until it reconnects, but it cannot save answers after expiry. Unsaved answers arriving after expiry are excluded and an explicit notice is shown.

AI explanations use Next.js's server-only Data Cache, keyed by prompt content and model configuration, with a one-day TTL. The old user-writable `ai_explanations` table is retained but inaccessible to browser roles. AI quotas are 10 requests per minute and 100 per rolling day per user. Provider credentials stay in request headers on the server.

## Checks

```sh
npm run typecheck
npm test
npm run seed:check
npm run build
```

GitHub Actions runs these checks on pushes and pull requests. The unit tests cover safe login destinations, elapsed-time calculation, progress validation, save ordering, and offline retry retention.

For isolated PostgreSQL regression checks without connecting to Supabase:

```sh
npm install --prefix .verification --no-save --package-lock=false @electric-sql/pglite
node scripts/check-database.mjs
```

This runs the baseline and migration against an in-memory PostgreSQL instance, checks that a synthetic legacy attempt survives migration, then runs `supabase/tests.sql`. The database tests use synthetic accounts/questions and roll back every fixture. They cover permissions, ownership, answer-key protection, scoring, snapshots, submission timing, idempotency, and AI quotas.

## Optional administrative imports

`npm run seed:check` validates local JSON files without database access. To import those files, set a **server-only** `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` and run `npm run seed`. Never use a normal user account for imports or expose this credential to the application browser. The RPC import is transactional per paper and returns a failing exit code on import errors. Existing attempt snapshots preserve the paper version used at the time of starting.

## Personalized concept practice

Notebook is the single entry point for mistakes and personalized practice. The old incorrect-questions URL redirects to Notebook. The header shows Notebook without separate SNAP guide, incorrect-question, or personalized-mock links.

Apply the migrations in order, including fix_personalized_mock, with the updated application. This migration backfills mistakes from private submitted-attempt snapshots and tracks future submissions. It compiles one unseen bank question for each unique missed question, matching sub_topic (or topic) within the source exam and preferring the same difficulty. Previously seen question IDs and question text are excluded, including copies in sprints. A missing concept tag or insufficient fresh questions produces a clear error and no partial mock. Each mock supports up to 500 questions, uses +1/-0.25 marking, and allows immediate submission. Original mistakes remain available for revision; wrong answers on new practice questions join Notebook too.

Personalized tests are visible only to their owner and are excluded from the public catalog. Question bank writes and answer keys remain restricted; all compilation runs atomically through an owner-checked private function. The existing runner, saved progress, deadlines, scoring, and result review are reused.

Run node scripts/check-database.mjs for regression coverage of legacy mistake backfill, concept matching, unseen-question filtering, duplicate removal, privacy, scoring, and question-bank exhaustion.

## Mock rankings

Dashboard, mock leaderboards, and result standings share the private mock_rankings query. Each real student contributes their latest genuine submitted attempt per standard mock. Demo entries are stored separately in private.mock_demo_entries and identified by names such as Demo Person 001, without a separate badge. The migration preserves the original marked dummy attempts and copies their latest sample scores into distinct demo participants, then fills each current standard mock with at least 100 labeled demo entries. No real attempts are deleted or replaced.

The combined leaderboard includes real and demo participants. Equal scores share competition rank (1, 2, 2, 4). Dashboard and result pages also show the real-student rank. Percentiles use real students only. Marked dummy attempts and attempts without snapshots do not count as real submissions. Personalized mocks have no leaderboard.

Leaderboards require sign-in, paginate 50 participants per page, and return the viewer's combined and real-only rank even when they are outside the page. New functions return display names, scores, accuracy, dates and ranks without returning profile emails or raw attempts. Demo entries have no invented accuracy or submission date. Existing table access policies are unchanged.

Run node scripts/check-database.mjs for ranking regression coverage of 1,001 retakes, combined/real ranks, demo labels, tied scores, negative scores, per-mock isolation, pagination, and restricted private helpers.

## Page loading and admin policy regression

The recursive admins-manage-profiles policy is repaired by a private, caller-only is_admin helper. It reads the trusted profiles flag, never user_metadata, and does not accept an arbitrary user ID. Run node scripts/check-admin-policy.mjs to reproduce the original 42P17 failure and verify student/admin access after the fix. The checks use synthetic records and roll them back.

Vercel remains in Mumbai (bom1). The current Supabase project is in Seoul; moving it to Mumbai requires creating a new project, migrating existing database/auth data and settings, verifying counts and workflows, and updating deployment environment variables.

Server clients and user lookups use React request-scoped cache, never process-wide authenticated singletons. Public exam/test/section metadata uses an anonymous-only 60-second cache that excludes private/personalized tests. Admin question-bank uploads invalidate that catalog tag. Results, attempts, answers, user profiles, and ranks remain live reads. Dashboard attempts and ranking requests run in parallel.

Analytics uses a nonblocking HTTP request on entry and one beacon on exit; hide/pagehide/unmount events cannot duplicate the exit record. API responses are private/no-store. Unit tests cover request isolation, public catalog boundaries, analytics duplication, and blocked browser storage.

## Admin console repair

The admin console uses get_admin_dashboard for users, real authentication sign-in dates, reports with immutable question snapshots, and genuine mock usage. Admin operations are enforced by private.require_admin, which checks the trusted profile flag and blocked status. No service key or broad authenticated table-write grants are used.

The repair_admin_workflows migration adds the missing is_banned flag and report-resolution fields. Blocking protects administrator accounts, prevents blocked students from starting/resuming/saving exams, and is enforced in middleware and server-side account checks. Admin login routing uses database profile flags rather than user-editable metadata.

Question-bank imports go through one validated transaction. They sort each section by its supplied positions, preserve historical attempt snapshots, retain existing exam marking rules, publish the imported mock, and roll back completely on failure. Replacing a mock updates its live questions; the upload form describes this behavior. Admins can inspect report text, original options and explanations, then resolve all reports for a corrected question to restore its availability.

Run npm test and node scripts/check-admin-workflows.mjs. Database checks use synthetic accounts/mocks and roll back every fixture; they cover student/anonymous denials, admin data access, atomic imports, reports, protected administrator accounts, and blocking/unblocking.

## Site heatmaps and sharing

Admin heatmaps use the first-party click and scroll collector and authenticated live page previews. Eligible public pages appear automatically; the viewer refreshes every 30 seconds. Consent, browser privacy signals, private-route exclusions and form-value exclusions remain enforced. Event batches are deduplicated and aggregates are retained for 30 days.

`NEXT_PUBLIC_HEATMAP_VERSION` is an explicit design version in next.config.ts. Change it only for a public layout change, not on every deployment. The audit migration maps the four known compatible collection releases to studio-2026-12 without rewriting or deleting their recorded events. Different older designs remain separate.

The previous PostHog image-read endpoint is retained for historical data only. New collection and the default Admin viewer require no PostHog credentials. Result sharing copies a private result link or a score summary; copying a link does not publish private results.

## Audit fixes and recovery

CSV `correct_index` is zero-based (0–3); `answer` accepts A–D or 1–4. Category/header aliases are normalized consistently and distinct main-category/sub-topic tags are retained. Invalid CSV records are reported rather than silently omitted. Each bank supports 1–500 questions; publishing validates the configured paper question count after filtering, without imposing SNAP-sized section minimums.

Archiving a bank unpublishes its mock but preserves its file, student attempts, answers, snapshots and results. Routine authenticated DELETE grants for tests and banks are revoked. Archived banks remain visible in Admin. Use a new slug for a replacement paper.

The runner synchronizes its deadline with an owner-checked server clock before enabling answers, deducts request travel time conservatively, and resynchronizes on reconnect and every 30 seconds. Race comparisons load after the paper instead of blocking the initial screen. Account/profile reads are cached only within a render request. Students have device sign-out controls; authenticator setup is offered only to administrators, whose MFA requirement remains enforced.

See [BACKUPS.md](BACKUPS.md) for encrypted Auth/application/telemetry/Storage backups, required GitHub secrets, an isolated core-data recovery rehearsal and the full replacement-project recovery procedure. No project region changes are required.