# Security operations

Owner contact: manishlingesan@gmail.com. This runbook records work to perform; it is not evidence that cloud settings, legal obligations or recovery targets have been verified.

## Release order

1. Pass isolated unit, database and build checks using dummy identities. Keep failed or unverified checklist steps unchecked.
2. Review and apply `20261207070024_security_checklist_core.sql` after confirming a restorable database backup and `auth.sessions` compatibility.
3. Deploy the server-only authentication forms, Turnstile widget, nonce CSP and `/account/security` together. Confirm the production public Turnstile key is present at build time. Enable matching Supabase CAPTCHA only once these forms are live.
4. An administrator signs in, opens Account security and verifies their authenticator. Confirm an independent recovery administrator can sign in as well. Do not disable or replace verified factors while testing.
5. Only then apply `20261207070026_enforce_admin_mfa.sql`. Verify an AAL1 fixture cannot use administrator operations and an AAL2 owner can. Do not weaken ownership policies to resolve a failure.
6. Check login, password reset, Google callback, guest Mock 1, offline resume, submission, owned result access and CSV upload in the approved release environment. Never run vulnerability scanners against production without separate scope.

## Provider settings needing owner evidence

- Supabase: CAPTCHA, email OTP expiry of 300 seconds, verification-attempt/rate limits, short JWT expiry and refresh rotation; review Auth audit logs. Application code alone cannot prevent direct calls to Auth.
- Require MFA and least privilege for GitHub, Vercel, Supabase, Cloudflare and the registrar. Review access on each staff departure; revoke access and tokens the same day.
- Confirm production, staging and local credentials are separate. Never copy production secrets into CI. Review dependencies, lockfile changes and lifecycle scripts before approving updates.
- Review available WAF/bot rules and alert channels without enabling a paid plan. Rate-limit authentication and administration at the edge as well as the database. Avoid blocking approved guest access.
- Confirm registrar transfer lock, DNSSEC, and email SPF/DKIM/DMARC with the actual DNS and mail provider. Do not invent DNS records or publish a DMARC reject policy before verifying legitimate senders.
- Confirm provider data-processing agreements, child/guardian consent requirements and a retention/deletion schedule with a qualified adviser. A privacy page alone does not establish compliance.

## Incident response

1. Record discovery time, symptoms, affected systems, scope and incident owner in a restricted incident record. Preserve logs and evidence without copying tokens, answer content or unnecessary personal data.
2. Contain the affected path, revoke compromised sessions/keys and remove unauthorized access. Preserve backups before remediation. Use the smallest available rollback; never erase audit records to hide an incident.
3. Have the responsible owner promptly assess applicable CERT-In and privacy reporting duties with legal advice. Record report deadlines, reports and reasons; do not assume one universal deadline applies to every incident.
4. Restore from a known clean version, verify ownership and exam integrity with dummy accounts, then monitor for recurrence. Record cause, affected users, remediation and follow-up work. Notify affected users when required.

## Backups and recovery

- Verified in the TestKing Supabase dashboard on 7 December 2026: the current Free plan has no scheduled backups available. No restore was attempted and no paid plan was enabled. A CLI dry-run can prepare a logical dump, but this computer has no native `pg_dump`/`pg_restore`; Docker is unavailable. A dry-run is not a backup.
- For a free logical backup, install PostgreSQL client tools matching or newer than the server, then use the Supabase CLI's remote schema/role/data dump procedure with a private connection. Keep database passwords out of chat, source control, shell history and CI. Store the output in access-restricted encrypted storage outside this repository. Include the application's private schemas and the required Auth/Storage metadata; back up stored files separately. Verify the chosen restore procedure in an isolated database before relying on it.
- Confirm the current Supabase plan's backup frequency and retention; do not claim daily backups without evidence. Record the backup identifier and date before database changes.
- Restore into an isolated, access-restricted nonproduction project with separate credentials. Disable outbound notifications and analytics. Compare row counts, ownership, scoring and administrator access using approved fixtures.
- Record the actual restore duration and acceptable data loss. The owner must agree recovery-time and recovery-point objectives; neither is currently certified by this checklist.
- The security migration provides pruning for 180-day security events and two-day counters. Configure and verify a privileged scheduled job plus restricted log export/alerts before marking retention or monitoring complete.

## Feature and access review

For every feature, record its actors, data, entry points, authorization boundary, abuse limits, failure/retry behavior and one cross-account test. Review uploads, browser storage, analytics exclusions and secrets separately. Review administrator membership monthly and on every departure.

External VAPT, ASVS coverage, WAF effectiveness, backup restore, legal compliance and owner-controlled MFA remain open until evidence is recorded in `checklist-status.json`.
