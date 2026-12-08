# ILoveMocks redesign review

Direction: a focused, encouraging practice workspace built around question papers and revision notes. The question preview and answer-outcome breakdown carry the visual emphasis. Numbered question markers connect the marketing page to the exam interface.

## Unslop audit and changes

1. Spacing: the Analysis and Admin workspaces use 16/20/24/32px group spacing, aligned table columns and a 240px Admin sidebar. Existing exam controls retain their functional sizing.
2. Color: removed the colored preview shadow and full-width violet closing banner. Retained the chosen violet for actions and selection; red and green indicate answer outcomes. Workspace surfaces use existing semantic theme tokens.
3. Icons: replaced Admin's mixed Unicode symbols with the site's SVG set. Removed decorative icons and invented deltas from BoardUI statistics.
4. Copy: replaced the generic homepage claim with a specific mock-and-revision heading. Removed the greeting headline and static Admin live indicator. Recent sign-ins now describes the actual 30-minute metric.
5. Type: retained self-hosted Outfit and Plus Jakarta Sans. Reduced headline weight and set tabular figures in the shared statistic cards.
6. Layout: kept the existing sections and workflows. Added a clear Notebook practice banner and compact BoardUI statistics to Analysis and Admin.
7. Details: retained keyboard focus, draft/saved answer-state meanings, real empty states and responsive controls. Corrected Analysis's maximum score to include the paper's marks per question.
8. Visuals: the interactive sample question remains the homepage visual. The Analysis distribution uses actual attempt outcomes; no stock imagery, invented activity or decorative chart data.
9. Motion: no new automatic animation; existing reduced-motion support remains.

## Sources and scope

- [Stitch project](https://stitch.withgoogle.com/projects/6911400661232742613): dedicated student and administrative design concepts. Illustrative records in Stitch are design material, not production student records.
- [BoardUI StatCards source](https://github.com/BoardUI/boardui/blob/main/components/application/dashboard/stat-cards.tsx): the plain stat-card composition was adapted to the existing CSS tokens and server rendering. Demo metrics, icon packages, delta chips, optional tooltips and unrelated template features were omitted. MIT license retained in `components/boardui/LICENSE`. No Pro source or templates used.
- Unslop by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Applied from the user's local unslop skill as a polish pass, retaining the selected brand and product features.

The local preview uses real published catalogue data. Development-only `/ui-check` fixtures provide synthetic exam, results and BoardUI layout checks. They return 404 in production. Real authenticated Admin mutations and exam submission require separate signed-in verification; they are not simulated by the layout fixtures.

## Verification

- 74 existing regression tests passed, including draft confirmation, save retries, guest access, filters and Admin authorization.
- TypeScript and the production build passed.
- Browser checks: interactive question feedback, catalogue search and filter reset, mobile overflow, dark mode, menu Escape/focus, Calendar, short-height login, BoardUI layout fixture and runner palette colors. Computed runner styles distinguish red drafts, green saved answers and purple review markers.
- No database migration, analytics configuration or production release is part of this design change.
