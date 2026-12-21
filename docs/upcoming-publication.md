# CMAT, MAH MBA CET and SSC GD publication

The user has requested publication of the 31 reviewed original practice banks.
This adds 3 full-length papers, 13 sectionals and 15 daily sprints: 740 separate
questions. Difficulty estimates are 11 Easy, 14 Medium and 6 Hard. Content QA is
documented in [the review](upcoming-content-qa.md); external human examiner
certification and performance-based difficulty calibration are not claimed.

## Listings

| Exam | Full-length | Sectional | Daily | Questions |
| --- | ---: | ---: | ---: | ---: |
| CMAT, 2027 pattern | 1 | 5 | 5 | 250 |
| MAH MBA CET, 2027 pattern | 1 | 4 | 5 | 280 |
| SSC GD, verified 2026 CBE pattern | 1 | 4 | 5 | 210 |

Use each bank's existing manifest ID as its test slug; do not add a year or create
duplicate slugs on retry. Names include the practice year, exam, format and set
number. PYQs are not part of this release. No missing authentic paper is replaced
with original questions labelled as a PYQ. SSC GD's tentative 2027 calendar does
not change its verified 2026 practice rules.

## Website changes

- Home lists each available exam with counts from published catalogue records.
- Exam pages show their actual format mix, question counts, difficulty filters,
  correct marking and pattern notices, guide links, calendar and planner links.
- Search includes published exams and papers plus the new pattern/syllabus guides.
- Calendar links followed exams to their related practice pages without an extra
  database request. Planner already discovers published papers and exam sections.
- Guides, clean canonical URLs and sitemap support all three exams. Pending exam
  landing pages remain noindex until the catalogue marks the series live.
- About explains four/five-option support, original content and difficulty review.
- Middleware no longer echoes old session cookies into ordinary responses.
  Sign-out owns its cookie deletion, and genuine session refreshes retain
  HttpOnly, Secure, SameSite and seven-day cookie settings. Browser tests verify
  sign-out before switching from Admin to a student denied private bank access.

## Safe release order

Dev and production share Supabase. New application changes require explicit QA
confirmation for the tested commit under AGENTS.md. Prepare a dev-to-main PR,
record the confirmed commit, wait for required CI and release the compatible code
before publishing the shared catalogue records. Do not promote a dev preview as
a production shortcut. Keep raw banks, solutions and draft IDs private.

Re-run the private bank audit and live read-only profile/duplicate checks before
publication. Generate the local plan with `scripts/upcoming-exams/prepare-publication.py`.
Publish through the existing authenticated Admin endpoint; it enforces MFA,
profile rules and duplicate checks. Confirm each response and imported_test_id.
If interrupted, inspect the stored status before retrying. The publisher must not
overwrite an unrelated existing slug or re-import a completed bank.

Afterwards, verify all 31 imported banks and their live tests, section counts,
740 questions, difficulty mix, and clean exam URLs on production. Check Home,
Exams, search, guides, calendar and planner. Original CSVs must remain private,
and answers must remain inaccessible before authorized submission. Do not create
student attempts in the shared database just to demonstrate a completed test;
the isolated browser/database fixtures cover save, clear, reload and grading.

Bank publication authorization does not authorize changing other students' data,
changing service regions or publishing unreviewed additional question banks.
