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

For the existing project, apply only the new `harden_exam_attempts` migration, **not** `schema.sql`. The migration and updated application must be released together: the old application writes tables directly and cannot run after these grants are restricted.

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

Admin → Heatmaps displays click and scroll overlays on private page screenshots, with page, screen-size and period filters. Counts, collection status and this browser's privacy status are shown beside the maps. The viewer refreshes each minute while visible. Empty scroll data is reported honestly until page-exit data arrives. The legacy Supabase grid and client collector have been retired; historical migrations remain, and the retirement migration revokes the old public ingestion functions.

Set NEXT_PUBLIC_POSTHOG_KEY to the publishable project token and NEXT_PUBLIC_POSTHOG_HOST to https://us.i.posthog.com or https://eu.i.posthog.com. POSTHOG_PROJECT_ID selects the project for private Admin reads. Never use a personal API key in a NEXT_PUBLIC_ variable. Configure production before deployment; preview environments stay unconfigured by default.

The in-Admin viewer additionally needs POSTHOG_PROJECT_ID and a server-only POSTHOG_PERSONAL_API_KEY restricted to that project with heatmap:read. It lists public screenshot heatmaps saved in PostHog and streams their images through admin-authorized endpoints; it does not publish shared dashboards or expose the key. Click coordinates and scroll buckets are read as aggregates. Matching nearby viewport widths are grouped around each available screenshot; the displayed layout can differ from an older visitor's page. Up to 5,000 hottest positions are rendered, with a notice if more exist.

Enable heatmaps in the PostHog project and save the free plan's three capture URL patterns: the homepage, /exams* and /tests/* for the production domain. The in-app PostHog viewer is available on the free plan; toolbar heatmaps require pay-as-you-go. No payment card or paid plan is needed for this integration. The configured URL rules currently cover testking-one.vercel.app, not the separate custom domain.

The SDK loads only after optional analytics is accepted on public eligible pages, and browser DNT/GPC opt-outs still prevent capture. Analytics identifiers stay in memory, person profiles and replay are disabled, element text/attributes are masked, and query strings, fragments, referrers and identity properties are removed before sending. Configure the project's IP data capture setting to Discard. No account IDs, names or emails are passed to PostHog. Authentication, admin, notebook, results and active-exam pages are excluded. Footer → Analytics preferences lets visitors change their choice.

Only the public heatmap pages allow framing by the selected PostHog UI origin. Sensitive routes retain CSP frame-ancestors none and X-Frame-Options DENY. No reverse proxy is used to evade browser blockers.

Result sharing opens a dialog with Copy link and Share summary. Result links keep the existing account-access rules; sharing a link does not publish private answers or results.

The UI brand is ILoveMocks. Existing session, theme and exam-backup storage keys and guest-auth identifiers remain compatible. Shared pages link to the all-exam catalogue; exam-specific pages retain their actual names and rules.
