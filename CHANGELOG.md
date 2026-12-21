# Changelog

## 1.0.0 (2026-12-21)

First release of atlas-folio, forked from [as-folio](https://github.com/dadangnh/as-folio) 2.0.1.

### Features

- Travel map (`/travel/`) with clustered city markers, country outlines and flags, plus an importer
  for Google Timeline exports that keeps only a city and country summary.
- Gallery (`/gallery/`) with albums on a year timeline, WebP thumbnails and a PhotoSwipe lightbox.
- CV PDF built in the browser from `cv.yml` with pdf-lib, including a round profile photo.
  JSON Resume (`resume.json`) stays supported as an alternative CV source.
- Content checks (`yarn check:content`) for `papers.bib`, publication previews, PDFs and news files.
- Contact page (`/contact/`) built from the same social-link list as the icon row.
- Default site OG image (`/og/site.png`) from name, job title and affiliation.
- Cloudflare Workers static-assets deploy (`wrangler.jsonc`) with security headers in
  `public/_headers`.
