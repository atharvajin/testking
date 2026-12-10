# XAT setup and release checklist

Implemented on dev. Hosted database migration is staged, not applied.

- [x] Existing public SNAP catalogue limited to Mock 1; direct links and new starts cannot reopen retired SNAP mocks.
- [x] Newly published XAT papers can appear in the catalogue. Admin uploads select SNAP or XAT; creation uses the bank's exam, mock type, difficulty and pattern year.
- [x] Five-option CSV parsing, E answers, canonical VALR/DM/QADI/GK section aliases, full-paper 95-question/180-minute validation and sectional validation.
- [x] XAT 2027: Part 1 170 minutes, GK 10 minutes, +1/-0.25 in Part 1, separate GK score with no negative marking, 12 free unanswered Part 1 questions then -0.10 each. XAT 2026 uses 8 free unanswered questions.
- [x] New snapshots freeze their edition rules. Server checks timed-part eligibility, including retry batches; the UI locks unavailable parts and restores rejected late changes to the last confirmed answer.
- [x] Result/analysis/dashboard score denominators and section labels support the separate GK score; what-if calculations include the additional unanswered penalty.
- [x] XAT landing information, pattern/syllabus guides, internal links, structured metadata and a four-row CSV example (not a complete exam).
- [x] Migration validated in isolated PGlite: admin gate, full-bank publication, five-option shuffling, timed-part access, GK scoring, penalty, old score retention and frozen year rules.
- [x] Production build, 116 regression tests and existing workflow checks passed. Public HTML/metadata checks cover both XAT guides; 19 public destinations have no broken links. SNAP listing contains only Mock 1; retired direct URLs return 404.
- [x] Browser fixture checks: exam dropdown, 95-question/180-minute defaults and edition selector. Main/GK locks, fifth option and zero GK wrong marks checked at narrow widths, using a local server with no real backend. Runner grid/header corrected to fit 320 px.
- [ ] Final deployed dev smoke check after the push.
- [ ] QA approval and the approved release/database migration. Production is unchanged.

## Source and edition notes

Official source: https://xatonline.in/ and https://xatonline.in/assets/pdf/xat-2027-overview.pdf . Checked 11 December 2026. The official homepage's latest 2027 notice raises the free-unanswered allowance from 8 to 12; its older generic marking table still says 8. The 2027 notice takes precedence for new 2027 mocks, while PYQs can select the 2026 rules. Confirm the final exam-day instructions if the authority changes its pattern.

## Admin workflow after the approved release

1. Open Admin → Question banks. Choose XAT, the paper format and difficulty; upload a UTF-8 CSV of 1–500 questions.
2. Use section names VALR, DM, QADI or GK. Supply five distinct options (`option_a` through `option_e`) and an answer A–E or 1–5. `correct_index` remains zero-based 0–4.
3. Click Create mock, choose the 2026 or 2027 pattern and enter a unique mock slug/name. Full-length/PYQ requires 26 VALR, 21 DM, 28 QADI and 20 GK questions and 180 minutes. Sectionals contain one section; shorter practice keeps GK separate from Part 1.
4. Publish. The paper appears under XAT with its type and difficulty filters. No fabricated mocks or students are created.

## Database release

Apply `supabase/migrations/20261211010000_xat_exam_support.sql` only during the approved release. It enables XAT, adds the bank/edition/scoring fields, expands validated choices to five, and archives the other existing public non-XAT mocks while keeping Mock 1, personalized practice, old attempts, answer snapshots and results.

Do not run it against the shared hosted database during dev-only QA. Admin SNAP uploads remain compatible before migration; XAT upload/publishing requires the migration. Use a current restorable backup and a normal migration transaction. Do not delete historical attempt data. Deploy the matching application code in the same approved release.
