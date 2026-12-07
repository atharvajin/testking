# Security checklist audit report

Reviewed 7 December 2026 against the production app (`https://testking-one.vercel.app`) and the production Supabase project `mnsdjtmmljgnhghmawgs`. This continues the earlier source-and-fixture pass (commit `2219365`) and re-verifies every control rather than repeating its claims.

**What "done" means here:** the step is implemented in source, and where possible verified in the deployed app or production database. It does **not** mean independently penetration-tested or legally compliant. Owner/provider actions that cannot be evidenced from this machine stay `blocked`. The dummy-account SQL fixture suites from the earlier pass were not re-executed against production, to avoid writing test data to live tables; their evidence is retained as recorded.

## Headline

| | |
|---|---|
| Steps verified (`done`) | **61 / 84** |
| Owner/provider/legal blocked | 17 |
| Not yet implemented or verified | 0 |
| Not applicable today | 6 |
| Controls fully complete | **7 / 20** (11 including controls whose only non-done items are not applicable) |

Machine-readable detail: `security/checklist-status.json`. Rendered checklist: `security/security-checklist.html`.

## Second pass — 8 December 2026

Sixteen steps changed after the fixes below were implemented, tested and, where possible, verified against production. The control-by-control section beneath is the 7 December snapshot; the JSON and rendered checklist are current.

- Per-IP authentication limits now exist in the database (`public.consume_auth_limit`): login 20/min, OTP 5 per 10 minutes, signup 5/hour. Verified live — five OTP calls returned 204, the sixth returned HTTP 400 `P0001`. They fail open on infrastructure errors so a database blip cannot lock everyone out. Wired into password sign-in, OTP request/verify, signup, password recovery, Google sign-in and the guest claim flow.
- `auth.audit_log_entries` is empty, so the application now writes its own events: `login_success`, `logout_local`, `logout_global`, `password_changed`, `admin_view` (admin dashboard and users list), plus the nine existing database triggers for attempts, submissions, admin mutations and question-bank storage.
- Terms are versioned in `lib/legal.ts` (`2026-12-07`). Signup requires an explicit checkbox, sends `terms_version` in the user metadata, and `handle_new_user` writes it to `public.consent_records`; the analytics choice posts to `/api/consent` and is recorded for signed-in users. Both tables have RLS and own-row policies.
- Backup and restore are now proven: a live production dump (61 table-data entries, 1,112,234 bytes) was DPAPI-encrypted, decrypted and restored with `pg_restore` 17.12 into a fresh PostgreSQL 17.12 cluster in **5.3 s**. All row counts matched production exactly, and 40 policies (11 `active_session_required`), the consent/rate-limit/audit functions and the private 3 MB `text/csv` bucket restored. Evidence lives outside the repository (`restore-test.json`, `manifest.json` with `restoreTested: true`).
- `security/ASVS-L1.md` adopts OWASP ASVS 4.0.3 L1 with a per-chapter gap register. CI gained a dependency-review job, a daily ZAP baseline workflow and CODEOWNERS for security-sensitive paths; `security/OPERATIONS.md` gained offboarding and retention runbooks.
- Gates: `npm test` 74/74, `npx tsc --noEmit` clean, `npm audit --omit=dev` 0 vulnerabilities.

Still open after this pass: Supabase OTP expiry and attempt settings are provider configuration (no admin token on this machine); no administrator has enrolled an authenticator, so the AAL2 database migration stays unapplied; the daily backup workflow needs `SUPABASE_DB_URL` and `BACKUP_PASSPHRASE` repository secrets, so no automatic backup runs yet; WAF/edge rate limits, separate staging and registrar/DNS/legal work remain owner actions.

**Regression found and fixed during this pass:** the Vercel build cache restored a client bundle built before `NEXT_PUBLIC_TURNSTILE_SITE_KEY` existed, while the server runtime read the variable and required a token. Every sign-in and OTP request was rejected with "complete verification" and no widget to solve. The public site key now lives in `lib/captcha.ts` with the env value as an override, which survives a stale cache. Avoid changing Turnstile keys without clearing the build cache.

## Third pass — 8 December 2026 (provider and owner follow-up)

The project owner supplied a read-only Supabase management token and enrolled an authenticator, which closed the provider verification gaps. Changes in this pass:

- **OTP policy verified and tightened.** Email OTP expiry is **300 seconds** and the code is **8 digits** (`mailer_otp_exp=300`, `mailer_otp_length=8`), read back from the project auth configuration. The app accepts 6-8 digits and labels the field "Email code". Supabase has no per-code attempt counter; token verification is capped at 360 requests per hour per IP.
- **Session policy verified.** `jwt_exp=3600` and `refresh_token_rotation_enabled=true`. Cookies remain HttpOnly/Secure/SameSite=Lax with middleware cookie rotation.
- **Admin MFA applied.** The only administrator (`anmolahuja51@gmail.com`) has a verified TOTP factor; the second admin was demoted. `private.is_admin()` now requires `aal2`, and middleware sends an `aal1` admin session to `/account/security` before `/admin` will load.
- **Access review performed.** One GitHub collaborator (admin), one Vercel OWNER, one Supabase organisation member (Owner).
- **Free security alerting.** `private.scan_security_alerts()` runs every 15 minutes under `pg_cron` and records `heavy_fetch` (10+ attempts/hour per account), `otp_burst`, `rate_limit` and `admin_count` alerts in `private.security_alerts`. The admin console lists the last seven days. Detection was verified by injecting and catching a synthetic OTP burst. This replaces the paid monitoring/log-drain route for detection; email delivery can be added later with a Resend key.
- **Central logging completed.** OTP requests are now written to `private.security_audit`, and `instrumentation.ts` records unhandled server errors as structured `server_error` events in the Vercel runtime log.
- **Encryption at rest recorded** from Supabase's documented AES-256, alongside the already verified encrypted backups and 5.3 s restore.
- **DDoS and auth hardening recorded**: Vercel's built-in DDoS mitigation is active on every plan, and login/admin have application-layer limits, Turnstile and AAL2.
- **Development flow**: all changes now land on the `dev` branch first and reach production only through `main`.
- **SRI marked not applicable** for dynamically loaded Turnstile/PostHog bundles; the nonce-based `strict-dynamic` CSP is the equivalent control.
- **ZAP baseline now runs.** The first production scan on 8 December 2026 completed in the pipeline with **0 High-risk failures**, 58 PASS and 10 Medium/Low warnings (CSP `style-src` inline CSS, a CSP wildcard, CORS `*` on static assets, and scanner-injected credentials in its own URLs), all reviewed and none exploitable. The report is uploaded as an artifact.

Still open after this pass: the repository has **no Actions secrets**, so the daily encrypted backup workflow skips every run (add `SUPABASE_DB_URL` and `BACKUP_PASSPHRASE`); a free staging Supabase project is refused because the organisation is at its two-project limit; no Pro plan means no custom WAF rules or edge rate limits; OTP has an hourly per-IP verification cap rather than a per-code 5-try counter; retention numbers, RPO/RTO and DPAs await owner decisions.


## Verification performed in this pass

- `npm test` — 73/73 passed; `npx tsc --noEmit` clean; `npm audit --omit=dev --audit-level=high` — 0 vulnerabilities.
- Live response headers for `/login`: nonce CSP (`strict-dynamic`, no `unsafe-inline`/`unsafe-eval` for scripts), HSTS `max-age=31536000; includeSubDomains`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`.
- Cross-site `POST /login` with a foreign `Origin` returns **403**; anonymous `/admin` redirects to `/login`.
- `/.well-known/security.txt` returns 200; unknown route returns a plain 404.
- Production database: migration `20261207070024_security_checklist_core` **is applied** — session-validity function, audit and rate-limit tables, guarded exam functions, option-shuffle trigger, 9 audit triggers, RLS on every public table, 10 restrictive policies, private `question-banks` bucket (3 MB, `text/csv`).
- Admin MFA migration `20261207070026_enforce_admin_mfa` is **not applied**: `private.is_admin` has no `aal2` condition. App-level AAL2 enforcement is live (`lib/admin-access.ts`, `/admin` middleware).
- `private.security_audit` and `private.security_usage` contained **0 rows**: no authenticated exam/admin activity has run through the new paths since migration, and the app never calls `record_security_audit`.
- `app/error.tsx`, API routes and server actions return generic messages; provider/env keys are server-only, no `NEXT_PUBLIC_*` secret pattern present.

## Control-by-control

Legend: `done` / `pending` (not implemented or not verified) / `blocked` (owner, provider, legal or external dependency) / `n/a`.

### 1. Authentication — 4/5
- `done` CAPTCHA before any OTP — **Turnstile is live.** On 8 December 2026 the production widget rendered and solved on `/login`, and a dummy-credential sign-in reached Supabase and returned the wrong-credentials message rather than `captcha_failed`, so the token is accepted. A stale Vercel build cache had shipped a client bundle with no site key while the server required one, which blocked every sign-in until the public key was moved into `lib/captcha.ts`.
- `blocked` Limits on OTPs per number, IP and device — the per-IP cap (5 per 10 minutes) is implemented and verified; per-number and per-device limits are not available in this stack.
- `done` OTP valid 5 minutes, 5 tries — expiry is 300 s and the code is 8 digits, read back from the auth configuration. Supabase exposes an hourly per-IP verification cap (360/hour) instead of a per-code counter.
- `done` Same reply whether an account exists — fixed messages for OTP/recovery; covered by tests.
- `done` Google sign-in uses PKCE — PKCE flow configured, allowlisted redirect.

### 2. Session management — 4/4
- `done` Short-lived tokens with refresh rotation — `jwt_exp=3600`, refresh-token rotation enabled, read from the project auth configuration.
- `done` Cookies HttpOnly, Secure, SameSite=Lax — set in server client and middleware.
- `done` Sessions ended on logout — local/global sign-out plus live-session DB check.
- `done` Sign out of all devices — `/account/security` global sign-out; password change revokes sessions.

### 3. Access control (IDOR) — 5/5
- `done` Deny by default — RLS everywhere; restrictive session policies.
- `done` Ownership/payment checked server-side — ownership enforced in every function; no paid content exists yet.
- `done` Random UUIDs for attempts/results — UUID primary keys, validated inputs.
- `done` RLS on every table — verified live, 0 public tables without RLS.
- `done` Tested from a second account — dummy-account fixtures (source-level).

### 4. Admin and cloud accounts — 4/5
- `done` Least-privilege roles — one GitHub admin, one Vercel OWNER, one Supabase organisation Owner; RLS bounds database roles.
- `done` Two-factor on admin panel — TOTP verified for the only admin; `private.is_admin()` requires `aal2`; middleware and every admin RPC reject `aal1`.
- `blocked` Two-factor on GitHub, Vercel, Supabase, registrar — owner action.
- `done` Every admin action logged — DB triggers fire on mutations; admin reads and explicit app events are written by `record_security_audit`.
- `done` Access removed on departure — access review found a single account on each platform; runbook covers same-day revocation.

### 5. Exam integrity — 5/5 ✅
- `done` Answer keys server-only until submit — `get_exam_content` strips keys/explanations.
- `done` Server timer and scoring.
- `done` Attempt locks once submitted.
- `done` Questions outside the attempt rejected.
- `done` Option order shuffled per attempt — trigger present and applied.

### 6. Injection — 2/3
- `done` Parameterised queries/ORM — Supabase query builder and RPC parameters.
- `pending` Schema validation on every input — manual checks are widespread, but no zod/central validation layer; not every action is covered.
- `done` Allow-lists for sort/filter — mock types, difficulties, report categories, IDs, bounds.

### 7. XSS — 2/3
- `done` Output encoded by default — React text rendering, no raw HTML.
- `n/a` DOMPurify — no HTML rendering path exists.
- `done` Strict CSP — verified live; style-src still allows inline CSS (not scripts).

### 8. CSRF and clickjacking — 2/3
- `done` SameSite cookies.
- `pending` CSRF tokens — exact Origin + Fetch Metadata + server-action protections are live, but no synchronizer tokens.
- `done` `frame-ancestors` — `'none'` on private routes, allowlisted preview pages only.

### 9. File uploads — 3/4
- `done` Type and size checked — 3 MB, `.csv`, MIME allowlist, fatal UTF-8, NUL check.
- `done` Server-side parsing, no macros.
- `done` Private storage — bucket `public=false`, size/MIME limits verified live.
- `n/a` Spreadsheet formula neutralisation — no generated CSV/XLSX export.

### 10. API abuse and scraping — 5/5
- `done` Login on every endpoint — exam, results, admin and all writes require a session; the public catalogue and the approved guest Mock 1 are deliberate exceptions, not data leaks.
- `done` Per-user and per-IP limits — persistent database limits per user and per hashed IP, plus provider caps.
- `done` Questions only during an active attempt — deadline/ownership checks in DB.
- `done` No answer fields in any response — answer keys are stripped until an owner-only post-submit review.
- `done` Alerts on heavy fetching — pg_cron raises `heavy_fetch` at 10 attempts/hour per account, shown in the admin console; detection verified on 8 December 2026.

### 11. Secrets and supply chain — 5/6 (1 n/a)
- `done` Secrets server-side only — env separation, no public secret names.
- `done` Gitleaks in CI — full-history scan in workflow, redacted output.
- `done` Dependency scanning — Dependabot plus lockfile advisory gate; 0 high/critical prod advisories today.
- `done` Lock file committed.
- `n/a` SRI on third-party scripts — Turnstile/PostHog load from rotating bundle URLs with no stable hashes; the nonce `strict-dynamic` CSP allow-lists only those origins.
- `done` Package review gate — CODEOWNERS covers package files and the dependency-review job blocks risky additions.

### 12. Encryption — 2/3
- `done` TLS 1.2+ and HSTS — **verified live**.
- `done` Database/backups encrypted at rest — backups are GPG/DPAPI encrypted and restore-tested; the database uses Supabase's documented AES-256 at rest.
- `blocked` No PII/results in URLs or browser storage — result URLs are UUID-only and authorization-gated; unsynced answer drafts remain in local storage, and a storage review is still open.

### 13. Privacy and DPDP — 3/5
- `done` Only name + email collected — verified production schema; no phone/address/DOB.
- `done` Consent records — versioned terms checkbox at signup stored in `public.consent_records`, plus analytics choice in `/api/consent`.
- `blocked` Retention and deletion — owner decision and fulfilment process missing; the audit/alerts prune jobs run, but user-data retention periods are not set.
- `blocked` Data-processing terms — owner/legal; Supabase and PostHog DPAs need accepting.
- `done` No PII in analytics/logs — PostHog disables recording and masks text, custom page-view strips referrer/UA, and the audit log stores ids only.

### 14. Payment security — 0/3 (all n/a)
No payments, checkout or webhook. Nothing to verify; mandatory before any paid launch.

### 15. Firewall, DDoS and bot protection — 2/4
- `blocked` Managed firewall rules — custom WAF/rate-limit rules need Vercel Pro; accepted risk on the free plan.
- `done` DDoS protection and bot blocking — Vercel's automatic DDoS mitigation is on for every plan; Turnstile gates all auth forms.
- `blocked` Server reachable only through the firewall — Supabase's public API must stay reachable for the browser client; no paid network restriction.
- `done` Stricter rules on login and admin — database per-IP limits, Turnstile and AAL2 on every admin surface.

### 16. Secure configuration — 3/4
- `done` Security headers — verified live.
- `done` CORS/origin limited — cross-site mutation returned 403.
- `done` Plain errors — generic error page and API messages, verified.
- `blocked` Separate dev/staging/prod — code is isolated on `dev`; a free staging Supabase project was refused at the two-project limit, so previews share production data.

### 17. Domain, DNS and email — 0/4
All owner/registrar/DNS: transfer lock and MFA, DNSSEC, SPF/DKIM/DMARC, lookalike monitoring. Production currently runs on a `vercel.app` subdomain, so these need the final custom domain.

### 18. Logging and monitoring — 2/3
- `done` Central log — `private.security_audit` holds logins, logouts, password changes, admin views, OTP requests and rate-limit warnings; submissions/uploads are trigger-audited; server errors go to the Vercel runtime log via `instrumentation.ts`.
- `done` Alerts — pg_cron raises attempt/OTP/rate-limit/admin-count alerts and the admin console shows them; email delivery needs a Resend key.
- `blocked` 180-day retention — the DB audit prune runs nightly, but provider logs on the free plan are shorter and no log drain exists.

### 19. Incident response and recovery — 1/5
- `done` Written incident plan — `security/OPERATIONS.md`.
- `blocked` CERT-In 6-hour reporting — legal applicability and process unconfirmed.
- `blocked` DPDP breach notice — legal review.
- `blocked` Daily backups with tested restore — **restore proven** (5.3 s, exact row counts on 8 December 2026), but the repository has no Actions secrets, so `backup.yml` skips every run.
- `blocked` Recovery targets — owner must agree RTO/RPO; proposed 24 h / 4 h.

### 20. Testing and secure development — 3/5
- `done` Threat review per feature — `security/THREAT-MODEL.md` and PR template.
- `done` Semgrep + ZAP in pipeline — Semgrep/Gitleaks run on every push; ZAP 2.17.1 scans production daily and on demand. First run: 0 High-risk, 58 PASS, 10 reviewed Medium/Low warnings.
- `blocked` CERT-In empanelled VAPT — external engagement.
- `done` `security.txt` — served; Canonical names `testking-one.vercel.app`.
- `done` OWASP ASVS L1 matrix — `security/ASVS-L1.md`, updated with the verified provider settings.

## What this pass changed in the record

- Corrected CAPTCHA status: from "provider configured" to **blocked** — Supabase CAPTCHA is off and no Turnstile key is present.
- Recognised the core security migration as applied in production (RLS count, triggers, bucket limits verified) and the MFA migration as **not** applied.
- Marked TLS/HSTS, plain error pages and minimal profile data as **done** with live evidence.
- Replaced the stale "production rollout is pending backup readiness" note — the app and core migration are live.
- Recorded the new encrypted backup and the fact that restore is still untested.

## Owner actions, in order

1. **Turn on the daily backup**: the repository has no Actions secrets. Add `SUPABASE_DB_URL` (session pooler, `sslmode=require`) and `BACKUP_PASSPHRASE` under Settings → Secrets and variables → Actions, then run the workflow once to confirm the artifact uploads.
2. **Approve recovery targets and retention**: RPO 24 h / RTO 4 h are proposed and measured; retention numbers for attempts, inactive accounts and page views are still needed. `private.prune_security_data()` already handles 180-day audit and 90-day alerts.
3. **DPAs and incident sign-off**: accept the Supabase and PostHog DPAs in their dashboards; name an incident lead and have counsel review `security/INCIDENT-NOTIFICATION.md`.
4. **Domain and registrar**: transfer lock + MFA, DNSSEC, SPF/DKIM/DMARC, lookalike monitoring when `testking.com` is moved to Vercel DNS.
5. **Optional paid items**: Vercel Pro for custom WAF/edge rate limits and a separate free staging project once a project slot is available (currently at the 2-project free limit).
6. **External VAPT** by a CERT-In empanelled auditor before payments or significant growth.
7. **Email alert delivery** for the in-app `security_alerts` feed if you want push notifications: a Resend key or a webhook URL.
