# Security operations

Owner contact: manishlingesan@gmail.com. This runbook records work to perform; it is not evidence that cloud settings, legal obligations or recovery targets have been verified.

## Release order

0. Make changes on the `dev` branch, run `npm test`, `npx tsc --noEmit` and `npm audit --omit=dev`, then merge `dev` into `main`. Vercel deploys production only from `main`.
1. Pass isolated unit, database and build checks using dummy identities. Keep failed or unverified checklist steps unchecked.
2. Review and apply `20261207070024_security_checklist_core.sql` after confirming a restorable database backup and `auth.sessions` compatibility. `20261207175702_security_auth_limits_consent_retention.sql` follows it (per-IP limits, consent records, retention schedule).
3. Deploy the server-only authentication forms, Turnstile widget, nonce CSP and `/account/security` together. Confirm the production public Turnstile key is present at build time. Enable matching Supabase CAPTCHA only once these forms are live.
4. An administrator signs in, opens Account security and verifies their authenticator. Confirm an independent recovery administrator can sign in as well. Do not disable or replace verified factors while testing.
5. Only then apply `20261207070026_enforce_admin_mfa.sql`. Verify an AAL1 fixture cannot use administrator operations and an AAL2 owner can. Do not weaken ownership policies to resolve a failure.
6. Check login, password reset, Google callback, guest Mock 1, offline resume, submission, owned result access and CSV upload in the approved release environment. Never run vulnerability scanners against production without separate scope.

## Provider settings needing owner evidence

- Supabase: CAPTCHA on, email OTP expiry 300 seconds, 8-digit OTP, JWT lifetime 3600 s and refresh rotation all verified on 8 December 2026. Token verification is capped at 360 requests/hour per IP; Supabase has no per-code attempt counter.
- Require MFA and least privilege for GitHub, Vercel, Supabase, Cloudflare and the registrar. Review access on each staff departure; revoke access and tokens the same day.
- Confirm production, staging and local credentials are separate. Never copy production secrets into CI. Review dependencies, lockfile changes and lifecycle scripts before approving updates.
- Review available WAF/bot rules and alert channels without enabling a paid plan. Rate-limit authentication and administration at the edge as well as the database. Avoid blocking approved guest access.
- Confirm registrar transfer lock, DNSSEC, and email SPF/DKIM/DMARC with the actual DNS and mail provider. Do not invent DNS records or publish a DMARC reject policy before verifying legitimate senders.
- Confirm provider data-processing agreements, child/guardian consent requirements and a retention/deletion schedule with a qualified adviser. A privacy page alone does not establish compliance.

## Incident response

1. Record discovery time, symptoms, affected systems, scope and incident owner in a restricted incident record. Preserve logs and evidence without copying tokens, answer content or unnecessary personal data.
2. Contain the affected path, revoke compromised sessions/keys and remove unauthorized access. Preserve backups before remediation. Use the smallest available rollback; never erase audit records to hide an incident.
3. Have the responsible owner promptly assess applicable CERT-In and privacy reporting duties with legal advice, using `security/INCIDENT-NOTIFICATION.md` (CERT-In six-hour and DPDP templates, sign-off blank until approved). Record report deadlines, reports and reasons; do not assume one universal deadline applies to every incident.
4. Restore from a known clean version, verify ownership and exam integrity with dummy accounts, then monitor for recurrence. Record cause, affected users, remediation and follow-up work. Notify affected users when required.

## Backups and recovery

- Verified in the Supabase dashboard on 7 December 2026: the current Free plan has no scheduled backups available. No paid plan is enabled.
- Point-in-time logical backup taken on 8 December 2026 00:01 UTC from production: schemas public, private, telemetry, auth and storage; 61 table-data entries; `auth.sessions` and `auth.refresh_tokens` excluded; 1,112,234 bytes; DPAPI-encrypted with the archive catalogue verified before encryption. Storage objects are not included and must be copied separately.
- **Restore test passed on 8 December 2026 00:12 UTC.** The archive decrypted, was restored with `pg_restore` 17.12 into a fresh local PostgreSQL 17.12 cluster (not Docker), and finished in 5.3 s. Row counts matched production exactly (profiles 37, attempts 550, attempt answers 949, questions 460, page views 2842, question banks 5). 24 tables had RLS enabled, 40 policies restored including 11 `active_session_required`, and the `consent_records` table, `consume_auth_limit`, `record_consent`, `record_security_audit` and the private 3 MB `text/csv` `question-banks` bucket all came back. The only two errors were expected: `CREATE SCHEMA public` already existed, and the `auth.mfa_amr_claims` foreign key cannot be built because session data is excluded by design.
- Evidence is stored outside the repository: `C:\Users\Jog JK\ILoveMocks-private-backups\20261208-000111\` holds the encrypted archive, `manifest.json` (`restoreTested: true`) and `restore-test.json` with the full check list.
- The archive is encrypted to this Windows profile. Copy it to a second durable, access-restricted location (or re-encrypt with the GPG passphrase below) so losing the profile does not lose the backup.
- `.github/workflows/backup.yml` runs daily at 20:30 UTC once `SUPABASE_DB_URL` (session pooler, `sslmode=require`) and `BACKUP_PASSPHRASE` are set as repository secrets. Artifacts are GPG-encrypted and kept 90 days. **On 8 December 2026 the repository's Actions secrets list was empty**, so the workflow skips every scheduled run. Add both under Settings → Secrets and variables → Actions; the workflow then needs no code change.
- Repeat the restore test after any schema change and after every scheduled backup. Start a fresh cluster, create the Supabase roles as NOLOGIN, then `pg_restore --no-owner --no-privileges`; compare row counts and the checks above. Disable outbound notifications and analytics in any nonproduction copy.
- Measured on the test: full logical restore of the current database takes about 5 s plus cluster start. Proposed objectives for owner approval: RPO 24 hours (daily dump), RTO 4 hours including validation. The timing is verified; the objectives still need owner sign-off.

## Scheduled retention

- `pg_cron` job `security-prune` runs `private.prune_security_data()` daily at 02:17 UTC. It deletes rate-limit counters older than two days, `private.security_audit` rows older than 180 days and `private.security_alerts` rows older than 90 days.
- `pg_cron` job `scan-security-alerts` runs `private.scan_security_alerts()` every 15 minutes. It records `heavy_fetch` (10+ attempts started in an hour per account), `otp_burst`, repeated `rate_limit_near` and admin-count drift in `private.security_alerts`; the admin console shows the last seven days. Detection was verified on 8 December 2026.
- Verify the jobs after each database change: `select jobname, schedule, active from cron.job;` and `select * from cron.job_run_details order by start_time desc limit 5;`.
- The audit table is the central application log for logins, logouts, password changes, administrator views, OTP requests, exam starts/submissions, admin mutations, uploads and rate-limit trips. Unhandled server errors are written by `instrumentation.ts` to the Vercel runtime log. Provider logs (Supabase Auth, Vercel) still need export if a single external log store is required.
- Alert delivery is in-app only. Email or Slack delivery needs a Resend key or webhook URL; the in-app `security_alerts` feed works without a paid service.

## Offboarding and access review

On the day a person leaves or loses the role:

1. Remove them from the GitHub repository/team, Vercel team and Supabase organization. Revoke personal access tokens, CLI sessions and deploy hooks they created.
2. If they were an application administrator, run `update public.profiles set is_admin=false where id='<uuid>';` and confirm `select email,is_admin from public.profiles where is_admin;` lists only current staff.
3. Revoke their sessions: `select auth.signOut` is not available in SQL, so use the Supabase dashboard (Authentication → Users → sign out) or delete rows from `auth.sessions` for that user.
4. Rotate any shared secret they could read (Supabase service key, Gemini key, PostHog project key, Vercel tokens) and redeploy.
5. Record the date, reviewer and systems checked in the restricted incident/access log. Review administrator membership monthly even without a departure.

**Access review, 8 December 2026:** GitHub repository `atharvajin/testking` has one collaborator (admin), the Vercel team has one OWNER, and the Supabase organisation has one member (Owner). No stale or shared accounts were found. The only application administrator is `anmolahuja51@gmail.com`.

## Feature and access review

For every feature, record its actors, data, entry points, authorization boundary, abuse limits, failure/retry behavior and one cross-account test. Review uploads, browser storage, analytics exclusions and secrets separately. Review administrator membership monthly and on every departure.

External VAPT, ASVS coverage, WAF effectiveness, backup restore, legal compliance and owner-controlled MFA remain open until evidence is recorded in `checklist-status.json`.
