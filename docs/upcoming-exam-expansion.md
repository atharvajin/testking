# Upcoming exam expansion

This is a dev-first first wave, selected against official information reviewed on
21 December 2026. It does not claim to cover every Indian exam or every shift.

## Exam profiles

| Exam | Practice edition | Full paper | Options | Correct / wrong |
| --- | --- | --- | --- | --- |
| CMAT | 2027 | 100 questions / 180 minutes | 4 | +4 / −1 |
| MAH MBA CET | 2027 | 150 questions / 120 minutes | 5 | +1 / 0 |
| SSC GD CBE, English | 2026 verified pattern | 80 questions / 60 minutes | 4 | +2 / −0.25 |

The SSC 2027 window is tentative. Its rules are **not** inferred from the calendar.
MAH MBA CET 2022–2026 retains 200 questions / 150 minutes. CMAT supports the
2022–2027 five-section pattern. SSC GD supports the 2023–2026 80-question pattern;
older papers need their own historical rules before import. Practice results are
raw marks, not official percentiles, shift-normalised scores or recruitment merit.

Sources:

- [CMAT official FAQ](https://nta.gov.in/uploads/CMAT_FAQ_40c59cb9ba.pdf)
- [CMAT 2027 bulletin](https://cdnbbsr.s3waas.gov.in/s3a381c2c35c9157f6b67fd07d5a200ae1/uploads/2026/11/202611251159357847.pdf)
- [MAH CET 2027 syllabus and marking](https://cetcell.mahacet.org/wp-content/uploads/2026/11/Cet_2027_28.pdf), page 2
- [MAH CET tentative 2027 dates](https://cetcell.mahacet.org/wp-content/uploads/2026/11/DATES-OF-COMMENCEMENT-OF-MAHA-CET-2027-16-NOV-2026.pdf), page 2
- [SSC GD 2026 notification](https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/Notice_of_CTGD_2026.pdf), pages 15–17
- [SSC tentative examination calendar](https://ssc.gov.in/for-candidates/examination-calendar)

## Starter drafts

| Exam | Full-length | Sectionals | Daily sets | Separate questions |
| --- | --- | --- | --- | --- |
| CMAT | 1 × 100 | 5 × 20 | 5 × 10 | 250 |
| MAH MBA CET | 1 × 150 | 4 × 20 | 5 × 10 | 280 |
| SSC GD | 1 × 80 | 4 × 20 | 5 × 10 | 210 |
| Total | 3 | 13 | 15 | 740 |

Full papers, sectionals and daily sets have separate questions. The builder draws
without replacement and rejects repeated question text after Unicode and
whitespace normalisation, including matches in the existing original XAT banks.
Each arrangement has its own independent setup; no arrangement setup is shared
between banks. Reading-passage groups stay together in one bank. New questions may test the same
concept using different data; a text duplicate gate is not a semantic plagiarism
or subject-quality assessment.

These are original AI-assisted drafts, not official PYQs. [The content QA review](upcoming-content-qa.md)
covers all 31 banks and records corrected prompts, explanations and difficulty
estimates, with independent checks of the rendered mathematical and reasoning data.
Some quantitative and
arrangement questions are generated from explicit problem structures with distinct
data. The files include explanations and a private answer audit. Independent
subject-expert review and performance-based difficulty calibration remain required.
Question difficulty is provisionally estimated from calculation steps, interacting
constraints, reading/grammar demands and recall specificity. Each exam has Easy,
Medium and Hard sets in each exam collection.
Introductory and final daily sets are deliberately composed from different levels;
questions are swapped between draft slots, never copied. Paper labels are derived
from the final mix (see the manifest for thresholds), rather than randomly assigned.
The upload form requires an explicit paper difficulty instead of silently choosing
Medium.

Run `python scripts/upcoming-exams/build-banks.py` to regenerate the CSVs, manifest,
answer audit and local `.verification/upcoming-exams/REVIEW.html`. The generator
never connects to a database. Answer-bearing files stay outside `public/`.

Admin's `/admin/practice-library` offers the review CSVs through an authenticated,
MFA-protected download endpoint. It cannot publish them automatically. Upload a
reviewed CSV through Question banks, choose the matching exam and pattern year,
then publish using its recorded count and duration. The server and database both
validate the paper profile. New original mocks are also checked against question
text already used in other active public full-length, sectional or daily mocks.
The duplicate check excludes the same test slug so corrections can update a mock.

## PYQ source audit

`data/upcoming-exams/pyq-sources.json` tracks the five most recent completed target
years, 2022–2026, for each exam. It distinguishes an actual paper from an answer
key, a notice about a response-sheet window, or a recalled compilation.

No new PYQ is marked import-ready:

- CMAT 2022: official paper downloaded; matching final key still needs checking.
- CMAT 2025 Shift 2: official paper and final key located. The final key accepts
  multiple answers for at least one question. The single-key runner must support
  this correctly before this paper is imported. Shift 1 is not verified here.
- CMAT 2024 and 2026: final keys located; matching full papers still need checking.
- Other CMAT, MAH MBA CET and SSC GD year/shift packages remain pending. This is
  not a claim that the papers do not exist.

NTA's [copyright policy](https://examination.nta.gov.in/policies/copyright/)
allows accurate, attributed reproduction of its historical papers for free study,
with exclusions for third-party material and other uses. Reproduction rights for
other authorities and third-party compilations must be established separately.
No candidate login or paywall is bypassed. Do not replace missing official papers
with invented or memory-based material and label it authentic.

## Release and verification

- New application work belongs on `dev`; `main` remains a separate QA release.
- `20261221010000_upcoming_mcq_exams.sql` was applied after explicit user approval.
  Preview shares the live database. The reviewed banks were uploaded privately;
  student publication and the compatible application release are separate steps.
- The migration extends bank exam choices and paper years, adds profile validation
  and a text-duplicate lookup index, and registers new series as coming soon.
  It neither submits student attempts nor rewrites historical scores or snapshots.
- The latest read-only check verifies all 31 active private banks against the
  corrected CSV bytes, parsed questions, storage checksums and publication rules.
  It confirms 740 questions, no published-question overlap and no anonymous access.
- The user has requested publication. Prepare the exact current draft IDs with
  `prepare-publication.py --draft-report <private-audit.json> --output <local-plan.json>`.
  This offline command validates hashes and metadata and prepares readable mock
  names; it does not connect to the database or publish anything.
- Release the compatible application through the tested dev-to-main PR after QA
  confirmation, then publish the 31 planned mocks using the existing MFA-protected
  Admin workflow. Read bank status after any interrupted request before retrying.
  Do not publish new-exam data while production still runs an incompatible runner.
- Home collections, exam counts, search and planner use the public catalogue.
  They update after successful Admin publication invalidates its shared cache.
  Guides link to each exam's practice page, calendar selection and study planner.
  Calendar keeps its curated schedule independent of database availability.
- Isolated tests validate all 31 banks against the real PostgreSQL importer,
  reject invalid profiles and question reuse, and preserve a historical score.
  Further checks independently calculate all 174 Quant/Elementary Math answers,
  solve 156 independent arrangements, and transform 33 grids. The full CMAT and
  MAH MBA CET papers also contain three independent data-interpretation cases
  (15 questions), included in the numerical answer checks. Other authored content
  still needs subject review; passing software tests is not content QA approval.
- The real SQL submission function is exercised for each new exam with one right
  answer, one wrong answer and a third response saved then cleared. Expected
  scores are CMAT 3, MAH MBA CET 1 and SSC GD 1.75; the cleared response is unattempted.
- Browser fixtures use fake authentication, CAPTCHA and a loopback provider. They
  exercise the application but do not verify live email delivery or provider RLS;
  PostgreSQL access and publication regressions run separately.

## Next exam groups

Use verified upcoming schedules to choose each subsequent wave, rather than
creating unsupported exam cards. JEE Main needs typed numeric responses; GATE
needs branch-specific MCQ, multiple-select and numeric/range grading. CAT needs
numeric TITA answers and locked sectional clocks. Add and test those answer and
timing models before offering their full-length simulations. Recheck official
dates and patterns when adding each exam and whenever a new notification appears.
