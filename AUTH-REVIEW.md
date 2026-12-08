# Authentication update — 8 December 2026

The official shadcn CLI installed Base UI / Nova form components. Sign-in, signup, password recovery and password update now share the existing ILoveMocks colors and self-hosted fonts. Generated font replacement was removed. Component source and MIT attribution are retained locally; the CLI is a pinned development dependency.

## Email-code diagnosis

Read-only inspection of this Supabase project's Emails dashboard showed that custom SMTP is not configured. The Magic link or OTP template is locked to the default **Your sign-in link** email, not a numeric-code email. The former website requested OTP delivery, then asked the student for a numeric code. It also treated non-CAPTCHA provider errors as successful requests.

Email-code sign-in and its server actions have been removed. Password sign-in remains, including safe redirects, rate limits, guest-claim handling and CAPTCHA validation. Signup/recovery display a neutral delivery-unavailable message for known mail-provider outages and rate limits, while missing-account replies remain non-enumerating.

Custom SMTP is still needed for reliable confirmation and password-recovery emails to general students. No SMTP credentials, email templates, CAPTCHA secrets or Auth provider settings were changed. No live test email was sent.

Sources: [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [shadcn Field](https://ui.shadcn.com/docs/components/base/field), [Turnstile widget sizes](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/#widget-sizes).

## Interface and policies

- Responsive account card with helpful practice context; short screens scroll naturally.
- Labelled inputs, show/hide password, pending states, explicit error/status announcements and native validation.
- CAPTCHA precedes submit; missing verification cannot submit. Narrow layouts use compact CAPTCHA. A width-mode change clears the previous token; cleanup removes the widget and prevents late callbacks.
- The previously missing Terms route now contains a plain-language policy draft. Privacy copy now also explains public leaderboards and AI explanation requests, matching existing behavior. Both are linked at signup and in the footer, with dated consent version `2026-12-08`.
- Policy copy is an operational draft for the site owner to review, not a legal-compliance certification. It does not implement or claim verified parental consent.

## Verification

All 76 regression tests passed, including new mail-provider failure and CAPTCHA resize/cleanup cases. TypeScript passed. Browser checks covered light/dark theme, 320px width, signup consent, password visibility, password mismatch before submission and working policy routes. Successful live authentication/email delivery requires valid CAPTCHA and configured service providers; no CAPTCHA bypass was introduced.
