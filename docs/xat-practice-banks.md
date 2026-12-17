# Original XAT practice banks

Work on dev only. The first collection contains one full-length paper, four single-section papers and five daily sets, with 225 distinct original AI-assisted questions. They are review drafts, not official XAT papers, independently commissioned expert material or previously administered questions.

All ten files were uploaded through dev Admin on 18 December 2026. A read-only database check confirmed 225 parsed rows, 225 five-option questions, 225 explanations and exactly one copy of each bank. The user subsequently explicitly approved creating all ten mocks in the shared live catalogue, acknowledging that dev and main share this data. All ten now show **Mock created** in Admin. See [mock workflow and timings](xat-original-mock-workflow.md). Independent subject-expert review remains pending.

| Bank | Questions | Suggested duration when creating a mock |
| --- | ---: | ---: |
| Full length 01 | 95 | 180 minutes (170 + 10) |
| VALR sectional | 20 | 35 minutes |
| Decision Making sectional | 20 | 40 minutes |
| Quant/DI sectional | 20 | 40 minutes |
| GK sectional | 20 | 10 minutes |
| Daily Quant 01 | 10 | 20 minutes |
| Daily Verbal 02 | 10 | 15 minutes |
| Daily Decisions 03 | 10 | 20 minutes |
| Daily Mixed 04 | 10 | 20 minutes |
| Daily GK 05 | 10 | 5 minutes |

The upload saves the exam, category, difficulty and questions. The table's durations were explicitly entered when creating these mocks; the upload alone does not store mock timing. The existing form defaults future short papers to 20 minutes. The full-length form infers the 2027 pattern and 180 minutes from the file name and category. GK retains its separate XAT scoring rules.

The full-length GK section has eight static and twelve dated current-affairs questions. Source links for all fifty GK questions are preserved in the CSVs and answer audit. Questions about earlier events specify the year; the corpus is not a comprehensive current-affairs syllabus.

The full-length practice paper uses the official 2027 overview's approximate 26 VALR / 21 DM / 28 QADI / 20 GK distribution, with 170 minutes for Part 1 and 10 for GK. The newer notice and 2027 overview specify 12 penalty-free Part 1 blanks; an older panel on the official homepage still says eight. The application already distinguishes historical editions. Sources: https://xatonline.in/assets/pdf/xat-2027-overview.pdf and https://xatonline.in/ (checked 17 December 2026).

## Deferred difficulty work

- [ ] Review the difficulty of the five converted PYQ banks question by question. The user explicitly deferred this on 17 December 2026.
- [ ] Review the original banks' difficulty using a subject-expert rubric and, later, real response data. Until then, `medium` is the existing schema's **unrated storage default**, not an assessment of every question.

## Content and release checks

- Original passages, decision scenarios and numeric datasets must travel with every dependent question.
- Each question needs five distinct options, one keyed answer, a topic and an explanation. GK needs a fact-check URL and a dated event where applicable.
- Full-length counts must match the selected edition. A sectional bank contains one section. Short mixed practice excludes GK, which has separate scoring.
- Avoid repeating a question between the full-length, sectional and daily banks. Record bank type/count/duration in `data/xat-practice/manifest.json`.
- Run the actual CSV importer and XAT validator, check answer-key mapping, calculations and duplicate stems, then review the local answer-bearing HTML.
- Subject-expert review is pending. Automated checks and author review do not establish calibrated XAT difficulty, psychometric equivalence or expert QA approval.
- Upload private banks through Admin for review. Do not publish new mocks into the shared live database before the approved application release and QA confirmation.

Rebuild with `python scripts/xat-practice/build-banks.py`. Generated CSVs and the manifest are in `data/xat-practice/`; the offline review is in `.verification/xat-original-practice/REVIEW.html`.

Validation: the actual importer and edition validator accept all 225 records; tests check key-to-option mapping, unique question stems, source presence, all 62 Quant/DI keys and numerical decision scenarios. The local full suite passes 185 tests and TypeScript checking. These checks do not replace the deferred difficulty and subject-expert reviews above.
