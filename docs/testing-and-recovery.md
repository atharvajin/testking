# Browser tests, diagnostics and recovery

## Isolated browser journeys

`npm run build:e2e` creates a marked production-mode fixture build with a clean environment; `npm run test:e2e` refuses an unmarked/normal deployment build and uses it plus `e2e/provider.mjs`, a synthetic loopback-only provider contract fixture. It cannot target dev or production: the base URL, provider URL and ports are fixed. No production credentials are used. A loopback HTTPS test server generates an ephemeral certificate so CSP upgrades and Secure cookies stay enabled in both browser engines. Only that test context ignores the self-signed certificate. Auth and CAPTCHA are simulated. The fixture normalizes browser connectivity notifications because the offline container has no external network; reconnect tests still block actual browser requests with Playwright offline mode. This proves UI/server-action integration against the fixture; it does not certify the real providers. SQL/RLS/scoring regressions continue separately in PGlite.

CI builds and runs Chromium desktop and WebKit mobile emulation inside an offline container. A failed journey retains synthetic screenshots/traces for seven days. Public search/navigation, save/clear/review, reconnect/reload, submission/results, XAT part gates and pagination are covered. Physical-phone and real-provider verification remain release QA tasks.

For local Docker testing use the same restricted command in `.github/workflows/browser-tests.yml`. Do not point these tests at shared Supabase or add a production key. A separate Supabase project for interactive dev testing is still a hosting/configuration change and must be provisioned and approved separately; the isolated fixture is not a replacement for that project.

Pagination uses ordinary server links, so changing pages works without JavaScript and avoids a reproduced query-only client-router navigation stall. Each request still fetches at most 20 rows; the all-history summary is separate.

## Operational diagnostics

Vercel runtime logs expose `backend_request` for failed or >=1000ms backend calls, `server_error` with a bounded reference, and consenting public-page `web_vital` records. Backend logs contain operation names, HTTP status and elapsed milliseconds; error logs use route templates and classifications. Raw exception text, headers, bodies, URL parameters, account IDs and tokens are excluded. Search the support reference against `server_error.reference` when a student reports a failed page. The page retry reloads the current URL to obtain fresh server data; a reproduced client-only reset reused the failed server payload.

Web Vitals respect renewed optional analytics consent, DNT/GPC and public-page exclusions. Values are rounded; no metric IDs or interaction targets are transmitted. The receiver bounds bodies, metrics and per-instance rate-limit state. This is operational sampling in platform logs, not a durable historical analytics dashboard. Retention follows the hosting account's runtime-log settings. A distributed rate limiter or long-term metric store requires separate infrastructure approval.

## Database rollout

`20261213194315_dashboard_overview.sql` is additive and read-only. It enforces an active, non-banned, non-guest account and scopes all aggregates to `auth.uid()`. Applied to the shared database after explicit user approval on 14 December 2026 IST (remote migration version 20261213194315). Live ACL checks and an active-owner read-only count comparison passed. The application preserves correct totals through a thin, paginated compatibility scan if that RPC is missing. The scan avoids response row caps but is slower than the approved aggregate.

## Full managed-project recovery rehearsal

The existing backup job restores core tables into disposable PostgreSQL and verifies Storage checksums. That is not a full managed Supabase recovery.

1. Select a recent successful encrypted backup and verify its checksum; retain the original encrypted artifact. Keep the passphrase outside logs and chat.
2. Provision a disposable Supabase project with matching PostgreSQL/extensions in an approved region. Confirm its project ref differs from production before any restore. Never use dev if it shares the live database.
3. Obtain an explicit approval for that target, restore procedure and any cost. Use test-only API credentials and a local environment file excluded from Git.
4. Follow Supabase's managed-project restore procedure for schema, roles, functions, RLS, data, Auth and Storage. The archive contains provider-managed schemas, so do not blindly replay a full pg_restore against a hosted project. Record required omissions and provider configuration separately.
5. Restore Storage objects using the manifest, verify object counts/checksums and private-bucket access. Reconfigure isolated Auth/SMTP/callback origins; do not send messages to restored student addresses.
6. Verify an owner can open an existing saved result, another user cannot, guest result locks hold, Admin requires MFA, historical attempt snapshots match, and one synthetic paper can be submitted. Test recovery email only with an approved controlled mailbox.
7. Record duration, missing configuration, data reconciliation and rollback/recovery steps. Obtain QA approval. Destroy only the named disposable target after explicit cleanup approval.

Do not claim the full rehearsal passed based only on archive integrity or core-table restoration. No live restore or new hosted project is authorized by these instructions alone.

The user chose to keep CI fixture isolation only for now. No hosted test project or full managed-project recovery target was provisioned.
