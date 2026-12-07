# OWASP ASVS 4.0.3 Level 1 gap register

Adopted as the minimum application standard on 7 December 2026. This is a working
map, not a certification: a chapter is only "met" when the evidence is deployed
and verifiable. Owner, provider and legal items stay open until recorded.

| ASVS chapter | Status | Evidence or remaining gap |
|---|---|---|
| V1 Architecture | Partial | `security/THREAT-MODEL.md`, PR template, deny-by-default RLS. No separate staging database; trust boundaries depend on Supabase/Vercel. |
| V2 Authentication | Met | Server-only auth, PKCE, fixed OTP replies, per-IP limits, live Turnstile CAPTCHA, 300 s OTP expiry with 8-digit codes, short JWT with rotation, AAL2 admin gate with enrolled TOTP. Provider caps token verification at 360/hour per IP instead of a per-code counter. |
| V3 Session | Met | HttpOnly/Secure/SameSite cookies, PKCE, live-session DB check, local and global sign-out, password change revokes sessions. |
| V4 Access control | Met | RLS on every public table, restrictive active-session policies, ownership checks, UUID identifiers, cross-account fixtures. |
| V5 Validation | Met | Every server action validates type, length, format and allow-lists; database constraints and RPC parameters; no dynamic SQL. |
| V6 Cryptography | Partial | TLS 1.2+ with HSTS; Supabase encrypts at rest; backup encrypted with DPAPI/AES. Full provider key-management evidence not collected. |
| V7 Error handling | Met | Generic error page, fixed API messages, no stack traces, server-side logging only. |
| V8 Data protection | Partial | Minimal profile fields, no PII in URLs, PostHog masks text and keeps memory-only profiles. No documented retention/deletion execution yet. |
| V9 Communication | Met | HTTPS/HSTS, CSP upgrade-insecure-requests, no mixed content. |
| V10 Malicious code | Met | Local Semgrep rules, Gitleaks history scan, dependency review, no dynamic code execution. |
| V11 Business logic | Met | Server timer/scoring, attempt locking, option shuffle, per-attempt content, exam integrity fixtures. |
| V12 Files | Met | Private CSV bucket, 3 MB limit, MIME allow-list, server-side parse, fatal UTF-8, no macros or generated spreadsheets. |
| V13 API | Partial | Auth on data endpoints, status codes, schema checks, per-user and per-IP limits. Edge WAF/rate limits require a paid plan. |
| V14 Configuration | Partial | Security headers, origin checks, separate server-only secrets, pinned CI actions. No isolated staging project and no WAF. |

## Open Level 1 items

1. ~~Turnstile + CAPTCHA~~ done 8 Dec 2026: widget live, token accepted.
2. ~~OTP/JWT settings~~ done 8 Dec 2026: expiry 300 s, 8-digit code, JWT 3600 s, rotation on. Supabase has no per-code attempt counter; verification is capped hourly per IP.
3. ~~Admin MFA~~ done 8 Dec 2026: one admin enrolled, second demoted, `aal2` gate applied.
4. Enable the daily encrypted dump: the repository still has **no Actions secrets**, so `backup.yml` skips every run. Restore itself is proven (5.3 s).
5. Alerting is in-app (`security_alerts` + admin console); add email/webhook delivery if a destination is agreed.
6. Enable edge rate limits/WAF when the plan allows, or document the accepted risk (accepted on the free plan).
7. Isolated staging is blocked by the free two-project limit; code is isolated on `dev`.
8. Complete registrar/DNS/email and legal (DPDP) work with the owner; drafts are in `security/INCIDENT-NOTIFICATION.md`.

Re-run this table at each release. Do not mark a chapter met from documentation alone.
