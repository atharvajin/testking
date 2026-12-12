# ILoveMocks: Your practice studio

Design source: [Google Stitch project](https://stitch.withgoogle.com/projects/6911400661232742613), design system `assets/bbc04c9062244044bf5ea98d4960ffce`.

## Direction

A confident, friendly workspace for Indian exam preparation. The memorable element is a question students can actually try in the homepage preview. Everything around it helps them choose, attempt, review and practise again.

The initial generic landing-page approach was revised: no decorative statistics, anonymous student counts, stock photography, repeated card grids or oversized charts. Catalogue counts come from published papers. Preview questions and explanatory illustrations are clearly identified as examples.

## Palette and type

- Canvas: `#F7F8FC`; panels: white.
- Ink: `#19213D`; secondary text: `#58647D`.
- Violet: `#6449F5`, with `#F0EDFF` for selected navigation and quiet surfaces.
- Teal: `#147D75` for constructive feedback and completed work.
- Coral: `#FF8066` for small illustrative accents; never white body text on coral.
- Outfit for headings; Plus Jakarta Sans for body text. Both are self-hosted. Use tabular numerals for clocks and scores.

Dark mode uses cool navy surfaces, pale lavender actions and readable status colors. Existing red/green/purple answer-state meanings remain consistent in the real exam runner.

## Layout

Desktop uses a centred 1200px canvas. A left-aligned hero sits beside an interactive question workspace. The catalogue is a compact list of papers with a distinct filter toolbar and a useful next-paper rail. Dashboard, Notebook, Planner and Calendar share the same typography, controls and surfaces.

```text
Brand       Exams  Planner  Dashboard  Notebook  Calendar       Account

Mock tests that make          Try one question
revision count                [question + answer options]
[Find your mock]              [check answer / explanation]

[Search published papers]       [available exam links]

Choose how you practise        [full] [sectional] [PYQ] [daily]

Mistake notebook + personalised practice     Calendar / Race your best

Practice → Review → Retry             FAQ
```

At tablet width the hero stacks; on phones controls wrap, paper metadata stacks, and the preview stays readable without horizontal scrolling. No fixed page heights. Touch controls have 44px targets, focus is visible, and motion respects reduced-motion settings.

## Interaction and content

- Homepage search opens the existing catalogue with the search applied.
- The question preview is local practice, with no account or exam submission side effects.
- Mock filtering, saved answers, timers, scoring, authentication and database permissions keep their existing behaviour.
- Labels use sentence case. Acronyms such as SNAP and PYQ keep their official spelling.
- Show real empty states. Do not invent activity, testimonials, results or admissions claims.

## Review

Check desktop, tablet, narrow mobile, dark mode, keyboard use, long paper titles, empty filters and active-attempt actions. Validate the existing functional checks alongside the production build before publication.

## Page coverage

Home and Exams have dedicated Stitch concepts and implemented compositions. The shared typography, palette, controls and header apply across the site. Dedicated concepts for the remaining pages must reflect their existing capabilities:

- Dashboard: personal progress, resume an attempt, notebook shortcut and attempt history.
- Notebook: retry missed questions and create fresh practice on the same concepts.
- Planner: a practice, review and retry routine; no task scheduling feature.
- Calendar: follow multiple exams, month or agenda view, countdowns and official sources.
- Mock runner: timer, sections, draft versus saved answers, review state and question palette.
- Results: score, analysis, timing comparisons, race replay and sharing.

Verification on 8 December 2026: 74 existing tests passed; TypeScript and production compilation passed. Browser checks covered correct and incorrect preview answers, search, format and difficulty filters, empty/reset state, 320px mobile width, dark mode, Escape/focus behaviour, Calendar and the short-height login layout. Signed-in Dashboard and real exam submission were not exercised in this local design preview.

Stitch now contains separate visible concepts for Home, Exams, Dashboard, Notebook, Planner, Calendar, Mock Runner, Results, Analysis and Admin. Earlier duplicates are retained but hidden on the canvas. Analysis and Admin use an adapted free BoardUI stat-card composition in code. See `DESIGN-REVIEW.md` for the unslop pass, source attribution and verification limits.

## Quick search refinement — December 2026

Header, mobile-menu and footer search open a shadcn Command dialog in place. Search uses the existing semantic violet/navy palette and Lucide icons. Public exams, mocks, guides and workspace destinations are grouped; typed queries filter a short-lived client index without being sent as analytics. Keyboard navigation, Escape, explicit close, focus return, reduced motion, loading/retry/empty states and a visual-viewport-sized mobile panel are required. The direct `/search` route remains a noindex fallback. See `docs/search-dialog-design.md` for the surface contract and finish review.
