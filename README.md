# atlas-folio

**An Astro theme for academic websites, with publications from BibTeX, a CV that turns into a PDF in
the browser, a photo gallery on a timeline, and a map of the places you have worked and travelled.**

atlas-folio is a fork of [as-folio](https://github.com/dadangnh/as-folio) by
[Dadang NH](https://github.com/dadangnh), which began as an Astro take on the
[al-folio](https://github.com/alshedivat/al-folio) Jekyll theme. It split from as-folio 2.0.1 and is
developed on its own since then. It is the engine behind [imansour.net](https://imansour.net).

**[Live demo](https://imansour.net/atlas-folio/)** · **[Use this template](https://github.com/IslamAlam/atlas-folio/generate)** · [Customization guide](CUSTOMIZE.md)

[![Astro](https://img.shields.io/badge/Astro-7-FF5D01?logo=astro&logoColor=white)](https://astro.build)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/IslamAlam/atlas-folio/actions/workflows/ci.yml/badge.svg)](https://github.com/IslamAlam/atlas-folio/actions/workflows/ci.yml)

[![The demo site's home page in the Classic theme (light) and the Ocean theme (dark)](.github/assets/screenshot.jpg)](https://imansour.net/atlas-folio/)

---

## What's different from as-folio

| Feature               | atlas-folio                                                                                                                                                                       | as-folio 2.0.1             |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Color themes          | Six full color themes (Classic, Ocean, Forest, Paper, Slate, Plum), each with light and dark variants, picked from the navbar and remembered. Contrast is tested against WCAG AA. | Accent color only          |
| Travel map            | `/travel/`: Leaflet map with clustered city markers, country outlines and flags. Can be built from a Google Timeline export (city level only).                                    | No                         |
| Research map          | `/research-map/`: the places your research is about, each linked to its papers and project. Data in one YAML file, checked by `yarn check:content`.                               | No                         |
| Gallery with timeline | `/gallery/`: albums grouped by year, optimized thumbnails, PhotoSwipe lightbox that loads full size only on open                                                                  | No                         |
| Talks page            | `/talks/`: talks and posters by year. Slides, posters and videos come from `papers.bib` when a talk belongs to a paper.                                                           | No                         |
| CV PDF                | Built in the visitor's browser from `cv.yml` with pdf-lib, round photo included. Always matches the CV page, nothing to regenerate.                                               | Static PDF you upload      |
| Updates               | `yarn update:template` brings new releases into a site made from the template, without touching your content                                                                      | By hand                    |
| Content checks        | `yarn check:content` validates `papers.bib` fields and keys, preview and PDF file names and news file names. Runs on pre-commit and in CI.                                        | No                         |
| Contact page          | `/contact/`: an accessible list of every configured social link, from the same source as the icon row                                                                             | No                         |
| Site OG image         | `/og/site.png`, made from your photo, name and research summary                                                                                                                   | Per-post images only       |
| Publications          | Filters by type and topic, BibTeX download of the filtered list, preview thumbnails with a naming convention, thesis examiners, open-access PDF links                             | Thumbnails, no conventions |
| Deploy                | Cloudflare Workers static assets (`wrangler.jsonc`), security headers in `public/_headers`                                                                                        | GitHub Pages and others    |

Everything else from as-folio is still here: blog with MDX and KaTeX, projects, teaching, people,
books, News, Pagefind search, dark mode, JSON-LD, RSS, sitemap, Giscus or Disqus comments, and a
single typed config file.

## Screenshots

From the [live demo](https://imansour.net/atlas-folio/). Click a picture to open that page.

|                                                                                                                                                                              |                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [![Travel: a world map with clustered city markers and a list of visited countries with flags](.github/assets/screens/travel.jpg)](https://imansour.net/atlas-folio/travel/) | [![Publications: the list filtered to journal papers on quantum theory, with Type and Topic buttons above it and a Download BibTeX button](.github/assets/screens/publications.jpg)](https://imansour.net/atlas-folio/publications/) |
| **Travel** map, built from a Google Timeline export at city level                                                                                                            | **Publications** from `papers.bib`, filtered by type and topic                                                                                                                                                                       |
| [![Projects: a grid of project cards with images, grouped by category](.github/assets/screens/projects.jpg)](https://imansour.net/atlas-folio/projects/)                     | [![Bookshelf: book covers grouped by year, with reading status and star ratings](.github/assets/screens/books.jpg)](https://imansour.net/atlas-folio/books/)                                                                         |
| **Projects** with cover images and categories                                                                                                                                | **Books** with covers from Open Library, status and ratings                                                                                                                                                                          |
| [![CV page with contact details, summary and education, and a Download PDF button](.github/assets/screens/cv.jpg)](https://imansour.net/atlas-folio/cv/)                     | [![Gallery: photo albums grouped by year on a timeline](.github/assets/screens/gallery.jpg)](https://imansour.net/atlas-folio/gallery/)                                                                                              |
| **CV** from `cv.yml`, with a PDF made in the browser                                                                                                                         | **Gallery** albums on a timeline                                                                                                                                                                                                     |

### Color themes

Six themes, each with a light and a dark mode. Visitors pick one with the palette button in the
navbar and switch modes with the sun/moon button next to it. To choose the default theme, or fix one
for your site, see [Color palettes](CUSTOMIZE.md#color-palettes-theme-picker).

**Light mode**

![The demo home page in light mode in all six color themes: Classic, Ocean, Forest, Paper, Slate and Plum](.github/assets/screens/themes-light.jpg)

**Dark mode**

![The demo home page in dark mode in all six color themes: Classic, Ocean, Forest, Paper, Slate and Plum](.github/assets/screens/themes-dark.jpg)

---

## Quick start

```bash
# Prerequisites: Node 24 or newer.
# Node 25+ no longer ships Corepack, so install it first: npm install -g corepack
corepack enable

# Click "Use this template" on GitHub (or open
# https://github.com/IslamAlam/atlas-folio/generate), then clone your copy
git clone https://github.com/<you>/<your-site>.git
cd <your-site>

yarn install
yarn setup              # asks for your details and removes the demo content
yarn dev                # http://localhost:4321
```

`yarn setup` writes your name, links and site address to the config, lets you pick the pages in the
menu, and clears the Einstein demo. It lists what it will change and asks before doing it. To look
around the demo first, run it later, or use `--keep-demo` to fill in your details only. Then
`yarn import:orcid` adds the papers on your ORCID record.

Useful checks before pushing:

```bash
yarn test:types   # astro check + tsc --noEmit
yarn lint:ci       # ESLint
yarn test          # unit tests and content checks
yarn build          # production build, includes Pagefind indexing
yarn test:e2e       # Playwright smoke tests against the build
```

The demo content uses Albert Einstein as its persona, taken from as-folio's demo.

---

## Make it yours

1. **`src/config/site.ts`**: name, job title, affiliation, socials, navbar, analytics, color
   themes and feature flags. Every option has a JSDoc comment. For your own link
   preview, set `og.image` to `/og/site.png` and clear `og.title` and `og.cardLabel`.
2. **`src/data/about.mdx`** and **`about-short.mdx`**: the full bio for `/about/` and the short one
   on the home page.
3. **`src/data/papers.bib`**: your publications. The header comment lists every supported field.
   `yarn import:orcid <your ORCID iD>` fills it from your ORCID record, and `yarn check:content`
   tells you if a key or file name doesn't follow the conventions.
4. **`src/data/cv.yml`** ([RenderCV](https://docs.rendercv.com) format), or
   **`src/data/resume.json`** ([JSON Resume](https://jsonresume.org)) with
   `site.cv.format = 'jsonresume'`.
5. **`public/assets/img/prof_pic.webp`**: your photo. It is also used in the CV PDF.
6. **Content collections** under `src/content/`: posts, projects, news (`announcements`),
   teaching, people, books and gallery albums. Delete the demo entries you don't need.
7. **`.github/FUNDING.yml`**: the Sponsor button on your repository. Your copy starts with the
   theme maintainer's Ko-fi page, so put your own account there or delete the file. The issue forms
   in `.github/ISSUE_TEMPLATE/` are about the theme too, so delete that folder.

[CUSTOMIZE.md](CUSTOMIZE.md) is the full reference for every option and content type.

### Get new versions

```bash
yarn update:template --dry-run   # what would change
yarn update:template             # update to the latest release
```

This applies what changed in the template since your copy, and leaves your content, photos, data and
README alone. Nothing is committed until you have looked at it. If your copy doesn't have the command
yet, see [Updating to a new version](CUSTOMIZE.md#24-updating-to-a-new-version).

### Travel map

Edit `src/data/travel-cities.json` and `travel-countries.json` by hand, then run `yarn travel:geo`
to rebuild the country outlines (`travel-countries-geo.json`). Flags for new countries are picked
up from `travel-countries.json` automatically.

To build the lists from a Google Timeline export instead:

```bash
pip install reverse_geocoder pycountry
python3 scripts/process_timeline.py /path/to/Timeline.json src/data
yarn travel:geo
```

Get the export from the Google Maps app: Settings → Location → Timeline → Export Timeline data.
**Never commit the raw `Timeline.json`.** It is precise, dated location history, and `.gitignore`
blocks `Timeline*.json`. The script writes only a city and country summary, with no dates or visit
counts.

### Gallery

1. Put the photos in `src/assets/img/gallery/<folder>/`.
2. Add `src/content/gallery/<slug>.md` with `title`, `year`, `folder` and optionally `yearLabel`,
   `cover`, `description` and `order`. The demo albums show every field.

Photos live under `src/assets/` so Astro can make small WebP thumbnails at build time.

### CV PDF

There is no PDF to keep up to date. `src/utils/cv-pdf.ts` builds it from `cv.yml` when a visitor
clicks the download button on `/cv/` or the CV icon. Edit `cv.yml` and the page and the PDF change
together.

---

## Deployment

`ASTRO_SITE` and `ASTRO_BASE` set the site URL and base path at build time. They default to
`https://example.com` and `''` in `astro.config.mjs`; change that default or set the variables in
your CI.

**GitHub Pages:** `.github/workflows/pages.yml` builds and deploys on every push to `main`. Open
Settings → Pages and set "Source" to "GitHub Actions". The workflow reads the site URL and base path
from your Pages settings, so project pages (`<user>.github.io/<repo>`) and custom domains work
without editing `astro.config.mjs`.

**Cloudflare Workers:** the included `wrangler.jsonc` deploys `dist/` as static assets, with no
Cloudflare adapter (the site is fully static). Run `yarn build && yarn wrangler deploy`, or connect
the repo in the Cloudflare dashboard. If you use Cloudflare only, delete `pages.yml`.

Any other static host works too, since `dist/` is plain files.

---

## Tech stack

| Layer           | Technology                                                                               |
| --------------- | ---------------------------------------------------------------------------------------- |
| Framework       | [Astro 7](https://astro.build)                                                           |
| CSS             | [Tailwind CSS v4](https://tailwindcss.com)                                               |
| Types           | TypeScript (strict)                                                                      |
| Math            | KaTeX via remark-math + rehype-katex                                                     |
| Search          | [Pagefind](https://pagefind.app) + [ninja-keys](https://github.com/ssleptsov/ninja-keys) |
| BibTeX          | Custom build-time parser (zero runtime deps)                                             |
| CV PDF          | [pdf-lib](https://pdf-lib.js.org)                                                        |
| Maps            | [Leaflet](https://leafletjs.com) + markercluster, Natural Earth boundaries               |
| Gallery         | [PhotoSwipe](https://photoswipe.com)                                                     |
| Icons           | [Iconify](https://iconify.design) (Font Awesome, Academicons, flags)                     |
| Package manager | Yarn 4 (Berry)                                                                           |
| Node            | 24+                                                                                      |

---

## Acknowledgements

atlas-folio is built on [as-folio](https://github.com/dadangnh/as-folio) by
[Dadang NH](https://github.com/dadangnh) and its contributors. as-folio began as an Astro take on
[al-folio](https://github.com/alshedivat/al-folio) by Maruan Al-Shedivat and contributors. The demo
content (the Einstein persona, publications, projects and photos) comes from as-folio's demo.

## License

MIT, see [LICENSE](LICENSE). The license keeps both copyright lines: Dadang NH for the original
as-folio template and Islam Mansour for the changes and additions in atlas-folio.
