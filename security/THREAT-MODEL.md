# Authentication and exam hardening review

Reviewed 7 December 2026. This is a source and dummy-fixture review of this change, not an independent penetration test or an ASVS certification.

| Actor and entry point | Boundary and control | Evidence and remaining limit |
| --- | --- | --- |
| Anonymous visitor requesting an OTP or trial | Turnstile token forwarded to Supabase Auth; server actions return safe messages, never session tokens | Auth unit tests. Provider CAPTCHA enforcement, per-IP/device limits and five-try OTP policy still need owner evidence. |
| Student changing an attempt UUID | Database functions check authenticated ownership; RLS keeps direct reads owner-scoped | Two fixture accounts test snapshot and table reads. No production student data was inspected. |
| Logged-out browser with a still-valid JWT | Restricted tables and exam operations verify the JWT session ID against native Auth sessions | Revoked-session fixture tests. Cloud JWT lifetime and refresh settings still need confirmation. |
| Administrator with only a password | Admin API/UI require AAL2; the separate database migration enforces AAL2 in admin policies/functions | AAL1/AAL2 fixtures. Production DB enforcement waits for verified owner enrollment and a recovery administrator. |
| Student altering time, scoring or answer order | Server owns deadlines, scoring and the immutable attempt snapshot; options and correct index are permuted together | Snapshot stability, mapping, deadline and grading fixtures. Already-downloaded question content cannot be revoked from a browser. |
| Cross-site form submission | Exact Origin plus Fetch Metadata checks, SameSite cookies and Next server-action protections | Origin unit tests. This is not a synchronizer-token implementation; the literal checklist token item remains open. |
| Untrusted CSV upload | 3 MB bound, extension/MIME allowlist, fatal UTF-8 decoding, server parser and private bucket | Source checks and build; malformed/binary upload fixtures still need expansion. No macro-capable document parser remains installed. |
| Telemetry or private provider reads | Optional tracking excludes private routes; registered first-party writer is bounded; provider read secret stays server-only behind admin MFA | Analytics and heatmap tests. Production alert delivery, consent-record retention and child/guardian consent need separate verification. |

Production release dependencies: restorable backup, compatible native Auth session schema, production Turnstile public key, coordinated CAPTCHA activation, administrator enrollment, recovery access, then the database MFA gate.
