# Website and security checklist — 12 December 2026

This records the paused-redesign follow-up. Checked items describe reviewed source and regression coverage, not approval to release. The two new database migrations remain unapplied to the shared/live database. Dev and production share that database.

## Website checklist

- [x] Site search: public mocks, exam guides and page destinations; unpublished papers and personal results excluded. `/search` is noindex.
- [x] Dark-mode toggle: existing persisted theme retained.
- [x] Contact: existing Contact page and support@ilovemocks.in links retained.
- [x] Loading feedback: shared accessible spinner and loading text; reduced-motion support.
- [x] Sticky header: existing header retained.
- [x] Analytics banner/preferences: optional collection; withdrawal, DNT and GPC respected. Expanded campaign collection requires renewed acceptance; previous refusals remain refused.
- [x] Hover/focus states: existing button/link styles retained.
- [x] Progress: existing test, results and planner progress retained.
- [x] Password visibility toggle: existing field retained.
- [x] Mobile menu: existing menu/Escape/login-destination behavior retained; mobile search link added.
- [x] Copy buttons: existing result-link and summary copying, with manual-copy fallback.
- [x] FAQs: existing FAQ disclosure sections retained.
- [x] Back to top: appears after 600 px, respects reduced motion, returns keyboard focus to main; absent during tests/Admin.
- [x] Confirmation modals: existing end-test and destructive-action confirmations retained.
- [x] Updated dates: public guidance/legal dates retained; Privacy updated for this change.
- [x] Print stylesheet: hides navigation/actions/dialogs, restores readable tables/light colors; active exam screen prints a warning only.
- [x] Skip to content: existing skip link; main now programmatically focusable.
- [x] UTM implementation: consenting visits only; bounded source/medium/campaign labels, retry deduplication and Admin summaries. No arbitrary query strings, referrers or account IDs. Database activation pending.
- [x] Error states: existing form, retry, empty-result and unavailable-report messages retained.
- [x] Success states: existing save, login, password and share confirmations retained.

## Security screenshot checklist

These are threat classes, not 20 vulnerabilities proven on this site. Do not tick an infrastructure threat as fixed merely because an application test passes.

| Threat | Evidence / scope | Status |
| --- | --- | --- |
| HTTP/2 Rapid Reset | Vercel terminates HTTP; no load/availability attack performed. | Provider validation required |
| Long username / truncation | Guest signup bounds name length; identity is Auth UUID/email, not a truncated display name. | Reviewed; no confirmed identity bypass |
| SAML bypass | No app SAML implementation. | Not applicable |
| OAuth email spoof | Server-side Supabase OAuth/PKCE callback; local callback and trusted-origin tests. No forged provider identity tested. | Provider behavior not independently proven |
| GraphQL aliases | No app GraphQL handler; live database extension metadata previously showed GraphQL absent. | No exposed app surface identified |
| 2FA replay | Admin-only MFA/AAL2 checks; ordinary students cannot enroll through app actions. Actual provider TOTP replay not tested. | Provider validation required |
| ReDoS | New search uses bounded literal matching, not user-supplied regular expressions. Existing inputs bounded. | Source reviewed; no availability attack |
| JWT algorithm confusion | Tokens verified through Supabase Auth; no custom JWT verifier. | Provider boundary |
| Request smuggling | Edge/server HTTP parsing belongs to Vercel. | Provider validation required |
| Cache poisoning | Session-aware pages private/no-store; public catalogue uses anonymous client without user cookies. | Regression covered |
| Spoofed IP header | App rate limiting depends on forwarded headers from the trusted deployment edge. Do not treat a header alone as proof of identity. | Edge behavior needs validation |
| Views/RLS bypass | No public application views found in earlier read-only metadata audit. Broad submitted-attempt policy reproduced with dummy principals and fixed by restrictive ownership/MFA boundary. | Migration tested; not live |
| Math.random tokens | CSP nonce uses crypto.getRandomValues; visit IDs use crypto.randomUUID; Auth handles session tokens. | Reviewed paths use cryptographic randomness |
| Timing attack | Recovery responses do not disclose account existence; no statistical timing attack performed. | Response tests covered; timing not proven |
| Padding oracle | No custom ciphertext decryption endpoint identified. | No app surface identified |
| Prototype pollution | New campaign and heatmap payloads use explicit field validation; no arbitrary object merge added. | Bounded payload tests covered |
| Template injection | React escaping; JSON-LD serializes closing script tags safely. | Regression covered |
| XXE | No app XML upload/parser identified. | No app surface identified |
| WebSocket hijacking | No custom application WebSocket endpoint; Supabase service is provider-managed. | Provider boundary |
| Unicode username collision | Display names are not login identifiers or authorization principals. | No name-based access path identified |

## Additional security fix

- [x] App signup, guest signup and password reset reject known compromised passwords using the free Pwned Passwords five-character hash-prefix API, padded responses and a four-second timeout. Passwords/full hashes are never sent. Existing login is unaffected; unavailable screening blocks a new password with a retry message.
- [ ] Supabase's provider-level leaked-password guard remains disabled/plan-dependent. App screening does not enforce direct calls to the provider Auth API; do not report that provider warning as resolved.
- [ ] Apply `20261212040000_restrict_submitted_attempt_visibility.sql` only in the approved production release. This is the important outstanding raw-attempt privacy fix.
- [ ] Apply `20261212041000_consented_campaign_summaries.sql` in that release, then verify consenting collection, Admin reports and pruning.
- [x] Browser preview checks: XAT public search results, empty-state reset, mobile menu open/Escape, one H1/noindex and no horizontal overflow at 390 px. Back-to-top appears after scrolling.
- [ ] Print-preview and signed-in Admin campaign-table QA remain outstanding; campaign storage migration is not live.
- [ ] Explicit QA confirmation for the tested commit, followed by a dev-to-main release PR and production verification.

## Verification

Baseline full offline regression suite: 143 passed, one fixture SQL syntax error. The corrected ownership fixture plus new search and renewed-consent tests: 12 passed. Offline TypeScript check passed. CI for 9930d9a passed the full test suite, TypeScript, Admin workflow check, seed dry-run and production build, plus secret/static/dependency scans. Vercel preview built successfully. A subsequent mobile icon-specificity adjustment must pass CI again. Final tested commit and results are recorded in the development PR; these results are not release approval.
