# XAT 2020–2024 question banks

Five CSVs are in `data/xat-pyq/banks/`: 100, 100, 100, 101 and 100 MCQs respectively. All 501 records pass the application's CSV parser and historical-edition validator. The answer audit records the source and mapping method for every record. References use different question and option orders; their letters were not copied indiscriminately.

## Import and release

1. Deploy the image renderer and `public/question-assets/xat/` with the application. Copying a CSV alone to an older release is insufficient.
2. Apply the staged `20261216010000_historical_xat_mcq_practice.sql` migration only during an approved database release. Preview currently shares the live database. Local tests use an isolated PGlite fixture; no live data has been imported by this conversion.
3. In Admin → Question banks, choose XAT, PYQ and upload one year's CSV. Parse the file, then Create mock. Check the inferred pattern year, question count and duration against the table below. Use all difficulty levels.
4. Check the question images, first and final questions, timed part transition, submission and result before publishing for students. Obtain QA approval on dev before promoting to main.

| Paper | VALR | DM | QADI | GK | Total MCQs | Part 1 | Final practice period |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2020 | 26 | 21 | 28 | 25 | 100 | 165 min | 15 min |
| 2021 | 26 | 21 | 28 | 25 | 100 | 165 min | 15 min |
| 2022 | 26 | 21 | 28 | 25 | 100 | 165 min | 25 min |
| 2023 | 26 | 22 | 28 | 25 | 101 | 175 min | 35 min |
| 2024 | 26 | 21 | 28 | 25 | 100 | 175 min | 35 min |

**2022–2024 are explicitly labelled MCQ-only practice adaptations.** Their original final period included an essay, and in 2023–2024 a typing check. This implementation makes that period available for GK. It does not simulate or grade essays or typing. The downloadable package preserves all 10 non-MCQ prompts, with original page images, separately. Do not import those rows as scored MCQs.

## Answer and image handling

- 733 lossless, content-hashed WebP clips preserve the supplied papers' passages, diagrams, formulas and printed answer choices. Images appear in the runner, results and Notebook, with retry and enlargement controls. No external image host is used. Public assets contain question content, never the answer audit.
- CSV options reference the **source** choice (A–E in 2020; 1–5 in later papers). These source labels remain attached to options if the application shuffles them. The snapshot's numeric key is shuffled with the options.
- Three cancelled 2023 QADI questions—source numbers 64, 74 and 76—use `FULL_CREDIT` and a reserved `[[xat-award:2023]]` content marker. The existing numeric storage key is ignored for these questions. Every candidate receives one mark even if unanswered; there is no wrong-answer or additional skip penalty for them. They are excluded from mistake collection and correct-solve timing samples. Review identifies an award rather than highlighting an invented correct option.
- 2022 source question 57 has a missing function even in the supplied PDF. Its formula is explicitly restored as text from the matching reference: `f(x) = log(3x - 7) / sqrt(2x^2 - 7x + 6)`.
- Difficulty is **medium as an unrated import default**, not an expert difficulty assessment. Optional explanations are blank unless independently supplied. The audit does not claim coaching keys are official keys.
- These are image-backed banks. They are not a fully transcribed screen-reader-accessible edition. AI explanations are disabled for image questions because the current text-only AI endpoint cannot read the diagrams or source options reliably.

## Rebuilding and validation

Install PyMuPDF and Pillow into a separate Python environment. Place the supplied PDFs in a local folder named `XAT-2020.pdf` through `XAT-2024.pdf`, then run:

```text
python scripts/xat-pyq/build-clips.py --source-dir PATH_TO_PDFS
node --test tests/xat-pyq-banks.test.mjs tests/question-media.test.mjs tests/xat.test.mjs
```

Rebuild CSV markers and assets together; lossless encoder versions can change their hashes. Run typecheck, the complete regression suite, a production build and the isolated browser journeys before release. Original source PDFs and third-party solution PDFs are not required in the deployed application.

Cancellation evidence: the [assessment discrepancy notices](https://cdn3.digialm.com/per/g21/pub/2076/touchstone/AssessmentQPHTMLMode1/2076O222/2076O222S1D526/1673935425357441/XAT23075087_2076O222S1D526E1.html) agree with [2IIM's 2023 QADI reference](https://online.2iim.com/XAT-question-paper/XAT-2023-Question-Paper-QADI/). Other answer-reference URLs are recorded per question in `data/xat-pyq/answer-key-audit.csv`.
