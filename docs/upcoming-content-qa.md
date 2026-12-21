# Upcoming-bank content QA

Review date: 21 December 2026. Scope: all 740 questions in all 31 original
practice banks. These are original practice drafts, not official PYQs.

This is an AI-assisted editorial review with independent executable checks.
It is not a claim of external human examiner certification or measured
exam-equivalent difficulty. Student-performance calibration remains pending.

## Coverage

| Content | Questions | Review |
| --- | ---: | --- |
| Quant and elementary mathematics | 174 | Recalculate exact answers from the rendered question text; reject inconsistent premises, equivalent answer options and invalid probability/remainder options |
| Arrangements | 156 | Parse the English clues, enumerate all 720 orders, require one solution, answer the actual query and compare the explanation |
| Grid transformations | 33 | Apply an independent coordinate mapping to the rendered grid and compare all alternatives |
| Logic, business and other authored questions | 120 | Review the prompt, every offered alternative, answer and explanation |
| Vocabulary | 60 | Review the intended lexical sense and distractors |
| Grammar | 46 | Check the construction and whether another offered completion is valid |
| Reading comprehension | 48 | Check every answer against its own passage; distinguish supported inference from overstatement |
| General awareness | 103 | Factual review with educational and institutional references recorded in the review snapshot |
| Total | 740 | 31 banks |

`data/upcoming-exams/semantic-review.json` records the 377 semantic reviews,
their reviewed answers and hashes of the exact prompts, options and explanations.
The other 363 questions have executable checks of the rendered question data.
Changing reviewed semantic content requires updating its review record; CI rejects
an unreviewed change. The checker has separate regression cases for exact fractions,
thousands separators, inconsistent mathematical data, non-unique arrangements,
grid directions and questions answered directly by one clue.

## Corrections

- Clarified 24 prompts, including employee status, revenue, article type,
  preposition context, question-tag purpose and the mandative subjunctive.
- Specified that each training-table participant belongs to one course, so totals
  of enrolments can legitimately be interpreted as numbers of people.
- Removed the rotation-centre instruction from a cell-state interchange.
- Corrected the provenance passage's sentence structure and replaced all 48 generic
  reading explanations with explanations grounded in their particular passage.
- Replaced impossible probability and remainder distractors with valid alternatives;
  explanations now show the intermediate calculation.
- Identified 26 arrangement queries answered by a single explicit clue. These are
  Easy, even when their surrounding puzzle has several other clues. Seventeen had
  previously been labelled Hard. The builder reallocates independent questions to
  preserve distinct banks and the intended introductory/challenging sets.
- Refined constitutional and historical wording and removed unhelpful explanation
  boilerplate. No keyed numerical answer remains incorrect in the independent audit.

The corrected collection has 11 Easy, 14 Medium and 6 Hard banks. Twenty-five CSVs
changed; six passed without a byte change. Some questions moved between banks when
their difficulty was corrected; all 740 remain distinct and no reading passage or
DI case is split across banks.

## References

- [BIPM SI Brochure](https://www.bipm.org/documents/20126/41483022/SI-Brochure-9-EN.pdf/2d2b50bf-f2b4-9661-f402-5f9d66e4b507?version=4.0), base and derived unit tables
- [Constitution of India, Legislative Department](https://www.legislative.gov.in/static/uploads/2025/08/b9a933fb88c0a5afba254256bc55a3f0.pdf), relevant Parts, Articles and Schedules
- [NCERT political map](https://www.ncert.nic.in/textbook/pdf/hees107.pdf#page=22) and [Chhattisgarh government](https://www.cgstate.gov.in/en), state capitals
- [NCERT textbooks](https://ncert.nic.in/textbook.php), school science and history; [Biomolecules vitamin table](https://ncert.nic.in/textbook/pdf/lech205.pdf#page=16)
- [CBSE history marking scheme](https://cbseacademic.nic.in/web_material/SQP/ClassXII_2022_23/History-MS.pdf#page=3), Prayaga Prashasti
- [UN system](https://www.un.org/en/about-us/un-system) and [UN abbreviation directory](https://www.un.org/dgacm/en/node/4422)
- [Cambridge grammar: question tags](https://dictionary.cambridge.org/grammar/british-grammar/tags), including positive-positive tags

## Reproduce and test

Run:

```text
python scripts/upcoming-exams/build-banks.py
python -B scripts/upcoming-exams/test-content-qa.py
python -B scripts/upcoming-exams/content-qa.py
npm run typecheck
npm test
```

Content CI runs offline without credentials. The isolated database regression
creates all 31 synthetic mocks and grades one correct response, one incorrect
response and one saved-then-cleared response for every bank. The browser journey
downloads all 31 private CSVs and verifies their checksums, creates the synthetic
mocks, tests format/difficulty filters, then completes save, clear, review,
reload, submit and saved-result checks for every bank on desktop and mobile.

Dev shares the live database. Those exam-creation and submission journeys must use
the isolated fixture, never the shared student catalogue. Only private draft
corrections and signed-in Admin review are allowed on the hosted dev site. Keep
superseded private drafts archived for recovery after their replacements are
verified. This QA work does not authorize publishing a student mock or releasing
code to main.
