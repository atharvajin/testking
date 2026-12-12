# Search dialog — direction contract

Mode: Operate. A student wants to jump to a paper, guide or workspace without losing their current page. Keep the existing iLoveMocks identity and all exam/auth behavior.

## Direction contract

**THESIS:** Search is an immediate navigation tool, not another destination to fill in a form.

**OWN-WORLD:** Existing violet selection, white/navy semantic surfaces, Outfit/Jakarta typography, Lucide icons. One compact shadcn Command in a Base UI Dialog.

**STORY:** Open from header, mobile menu, footer or Ctrl/Cmd+K. Type, scan grouped results, choose with pointer or arrow keys/Enter. Escape returns to the same page and opener.

**FIRST VIEWPORT:** A 640 px desktop dialog with title and explicit close control, a prominent 48 px search field, grouped results and a small keyboard-help footer. On mobile: inset panel within the visual viewport, fixed field, independently scrolling results, touch-sized rows.

**FORM:** seed: none (pinned). “when i click on search icon a page opens” is the behavior being replaced; the agreed form is an in-place quick search dialog.

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance".

No new imagery. No search-query analytics. The public catalogue is fetched on opening and filtered locally. Errors preserve useful static destinations; no private attempts, answers or user records enter the index. Existing /search remains a direct-link fallback.

## Finish review

Verdict: ready for development QA. UI commit `83e0112` passes CI typecheck, regression suite, production build, Admin workflow checks and security/dependency scans. Browser review confirms header and mobile-menu opening without navigation, a named/focused combobox, grouped SNAP/XAT results, arrow/Enter navigation to a guide, Ctrl+K reopening, no-match/reset, Escape dismissal, focus return and Tab cycling within the dialog. Viewed desktop light/dark and mobile 390 px; a 320 by 420 px viewport keeps the panel within the viewport with internal result scrolling. Fixed duplicate input outlines and made the first visible result the default selection.

Public-index caching, malformed/external destination rejection and unavailable-service response are covered by isolated fixtures. A browser-side fetch mock did not intercept the application request, so an actual offline/retry visual flow is not claimed as verified. No credentials, account changes or database writes were used in UI review. No images were introduced. Physical-device soft-keyboard behavior remains a QA check beyond the responsive visual-viewport simulation.

Source attribution: official shadcn base-nova Command, Dialog and Empty components (MIT; existing components/ui/LICENSE.md), adapted to configured aliases, Lucide icons and existing semantic colors. Impeccable's local launcher could not install its missing engine, so the existing DESIGN.md and Operate/craft-floor guidance were read directly; screenshots were reviewed through the connected browser. ui-ux-pro-max's modal-focus guidance informed focus trapping/return and visible focus checks.
