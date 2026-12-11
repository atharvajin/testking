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

- 110 regression tests passed, including crawler environment isolation, canonical normalization, sitemap filtering and heatmap URL compatibility.
- Production build and existing admin/exam/security workflow checks passed.
- `node scripts/check-seo.mjs http://127.0.0.1:3307` passed against the built app using production indexing rules.
- Browser navigation and mock filters checked; guide layout checked at widths 1366, 1024, 390 and 320 without horizontal overflow.
- Preview check: `node scripts/check-seo.mjs https://dev.ilovemocks.in --preview`.
- After the approved production release: `node scripts/check-seo.mjs https://ilovemocks.in`.

The deployed-SEO workflow checks production and dev after deployment-success events. GitHub will activate this new workflow after it reaches the default branch in the approved release. Until then, run the preview check explicitly. No production indexing, database, or hosting configuration has been changed by this work.

## Structured data, trust and performance — 10 December 2026

- [x] Home Organization and WebSite JSON-LD; guide Article and BreadcrumbList JSON-LD. Serialization escapes HTML closing tags and scripts carry the CSP nonce.
- [x] Schema.org Validator code-snippet checks: Home identity data and guide data each report zero errors and zero warnings. This validates vocabulary, not eligibility for a particular Google presentation.
- [x] About and Contact pages, footer links and sitemap entries. Public support contact is support@ilovemocks.in. Privacy/Terms, authentication help and security.txt contacts updated; security.txt canonical uses the main domain. Guide byline identifies the actual publisher; personal authors, credentials and unverified publication dates remain unpublished as requested.
- [x] Guides link to related preparation material and mocks, with visible breadcrumbs and the Symbiosis/SNAP non-affiliation disclaimer.
- [x] Public Open Graph/Twitter metadata with clean URLs and a generated 1200 × 630 PNG. The source logo stays intact; Next Image supplies negotiated AVIF/WebP variants and reserves image dimensions. Header logo loads with priority; footer remains lazy.
- [x] Analytics collection code loads only after eligible-page consent checks; withdrawal is checked again after the import, and failed loads retry within the existing limit.
- [x] Local production build: HTTP 404 for unknown root, mock-shaped and nested URLs; 17 public link destinations without broken links; metadata and 1200 × 630 image checks passed. Confirmed on dev.ilovemocks.in as well.
- [x] Schema.org Validator fetched the deployed SNAP pattern guide: zero errors and zero warnings for Article and BreadcrumbList. Deployed Home, guide and Contact layouts checked at 320, 390 and 1366 pixels without horizontal overflow.
- [ ] Search Console URL inspection: the connected Google account shows its welcome/setup screen; no verified site property is currently available.
- [ ] Physical-phone interaction testing and field INP: not available from a desktop emulation. PageSpeed currently reports no CrUX user data.
- [ ] WhatsApp and Telegram actual share-card checks after approved production release. Production canonical image URLs point to the production asset, which will not exist there until release. No messages have been sent to other people.

### Mobile baseline before this update

PageSpeed Insights website, mobile Moto G Power simulation, Lighthouse 13.7.0, Slow 4G. These are individual lab runs of the previous dev deployment, not field measurements or a guarantee for every visit.

| Page | Performance | LCP | CLS | Total blocking time |
| --- | --- | --- | --- | --- |
| Home | 100 | 1.1 s | 0.031 | 0 ms |
| SNAP mocks | 98 | 2.4 s | 0 | 40 ms |
| SNAP pattern guide | 100 | 1.1 s | 0 | 0 ms |

Reports: [Home](https://pagespeed.web.dev/analysis/https-dev-ilovemocks-in/h11yr9ej3o1wqs0cr88ef6?form_factor=mobile), [SNAP mocks](https://pagespeed.web.dev/analysis/https-dev-ilovemocks-in-snap-mock-test/7duu3vfg0mxfi2y4exu747?form_factor=mobile). The preview SEO score is intentionally reduced by staging noindex; do not remove that protection to improve a lab score. The API returned quota exceeded, so the public PageSpeed website was used instead.

Deployed assets: the 256 px logo request negotiated image/avif at 2,461 bytes; the generated 1200 × 630 sharing PNG is 211,407 bytes with public CDN caching. No source-image alteration or new package was required. Public structured-data validation: https://validator.schema.org/#url=https%3A%2F%2Fdev.ilovemocks.in%2Fsnap-exam-pattern .
