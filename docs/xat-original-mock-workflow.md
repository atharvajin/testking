# Original XAT mock workflow

The user approved creating these ten mocks in the shared live catalogue on 18 December 2026, after being told they will also appear on the main site. All ten were created using dev Admin's existing Create mock form, not by seeding production tables. No student attempts, scores, migrations or credentials were modified. Application changes remain on dev pending QA.

| Mock path (under `/tests/`) | Type | Questions | Minutes |
| --- | --- | ---: | ---: |
| xat-original-full-length-1 | Full length | 95 | 180 |
| xat-valr-sectional-1 | Sectional | 20 | 35 |
| xat-dm-sectional-1 | Sectional | 20 | 40 |
| xat-qadi-sectional-1 | Sectional | 20 | 40 |
| xat-gk-sectional-1 | Sectional | 20 | 10 |
| xat-daily-quant-1 | Daily practice | 10 | 20 |
| xat-daily-verbal-2 | Daily practice | 10 | 15 |
| xat-daily-decisions-3 | Daily practice | 10 | 20 |
| xat-daily-mixed-4 | Daily practice | 10 | 20 |
| xat-daily-gk-5 | Daily practice | 10 | 5 |

All use the 2027 profile and five options. Full length contains 26 VALR, 21 DM, 28 QADI and 20 GK questions, with 170 minutes for Part 1 and 10 for GK. Part 1 is +1/−0.25, with a 0.10 penalty after 12 unanswered Part 1 questions. GK is +1 with no negative marking and is reported separately. Short papers have no unanswered-question penalty; GK-only practice is scored out of its own question count.

## Verification boundaries

- Live Admin: created each bank exactly once using its intended category, count, year and duration; verified the resulting records and catalogue without starting live exam attempts.
- Disposable PostgreSQL: the actual publisher, snapshots, option shuffling, save/clear and scoring triggers run against all 225 original questions. Checks include repeated publication returning the same mock, timed-part rules, answer-key preservation, separate GK scoring and short-paper scoring.
- Isolated browser provider: Admin creates all ten papers, then a disposable student starts each, selects option E, saves, clears, marks for review, reloads, submits and revisits saved results. Full length also checks the GK transition. Desktop Chromium and mobile WebKit use only local fixture accounts; no real CAPTCHA/email or production student scores are involved. The HTTP fixture tests the UI contract; PostgreSQL tests separately verify actual database behavior.
- Short-paper instructions no longer imply a full-paper skip penalty; GK-only result notices identify the GK score instead of calling it Part 1. The catalogue blueprint now comes from a full-length paper rather than whichever sectional happens to sort first.
- Consecutive publications use a same-origin JSON endpoint with the existing live Admin/MFA gate and publisher validation. A confirmed save updates that bank row locally, without a background page refresh competing with navigation. The publisher remains idempotent for an already-imported bank. Cross-site, guest and student publication requests are rejected.
- Resume completion is tracked for the current attempt, and replaying the backup effect still releases the readiness gate without replaying answer/time deltas. A new attempt synchronizes its own clock. The legacy image-paper test also requires repeated GK reloads to keep GK selected and submission enabled.
- Clock synchronization reads only private JSON from an ownership-checked endpoint, instead of receiving a Server Action page payload. It retains the existing server deadline and round-trip correction. Signed-out callers and callers who do not own the requested attempt cannot read its clock.

Automated testing does not constitute independent question-content QA. Subject-expert review remains pending; Medium is an unrated storage default, with difficulty calibration deferred by the user. No main merge or production code release is authorized by creating these mocks.
