# Public-page SEO checklist

Implemented on `dev`; production release requires QA confirmation.

- [x] Stable, lowercase public exam URLs: `/snap-mock-test`, `/snap-exam-pattern`, `/snap-syllabus`. Years stay in edition titles/content. Attempt IDs remain on private, noindex routes.
- [x] Separate mock and guide routes with real navigation links. Legacy `/exams/:slug` URLs return 301 redirects and preserve query parameters. Admin section anchors remain internal dashboard navigation.
- [x] Public content is server-rendered. HTML-response checks verified headings and paragraphs on nine public pages without executing JavaScript.
- [x] Production robots.txt allows crawling and points to the canonical sitemap. It does not block private-page noindex directives or CSS/JavaScript. Preview builds intentionally disallow indexing.
- [x] Private route layouts emit noindex metadata; response headers protect private redirects too. Coming-soon exam landings are noindex and excluded from the sitemap.
- [x] Public pages have clean, route-specific canonical URLs on `https://ilovemocks.in`, excluding tracking parameters.
- [x] One H1 on each checked public page, with H2 sections and H3 subsections/cards. Auth intro text is no longer a heading before the page H1; the exam runner has an accessible H1.

## Validation

- 107 regression tests passed, including crawler environment isolation, canonical normalization, sitemap filtering and heatmap URL compatibility.
- Production build and existing admin/exam/security workflow checks passed.
- `node scripts/check-seo.mjs http://127.0.0.1:3307` passed against the built app using production indexing rules.
- Browser navigation and mock filters checked; guide layout checked at widths 1366, 1024, 390 and 320 without horizontal overflow.
- Preview check: `node scripts/check-seo.mjs https://dev.ilovemocks.in --preview`.
- After the approved production release: `node scripts/check-seo.mjs https://ilovemocks.in`.

The deployed-SEO workflow checks production and dev after deployment-success events. GitHub will activate this new workflow after it reaches the default branch in the approved release. Until then, run the preview check explicitly. No production indexing, database, or hosting configuration has been changed by this work.
