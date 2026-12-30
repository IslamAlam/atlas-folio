# Customization Guide

This guide walks through every aspect of personalizing your atlas-folio site.

> atlas-folio is a fork of [as-folio](https://github.com/dadangnh/as-folio). Most of this guide
> applies to both; the Travel map, Gallery, Contact page, in-browser CV PDF and content checks are
> atlas-folio additions.

---

## Table of contents

1. [Deployment config](#1-deployment-config)
2. [Site identity](#2-site-identity)
3. [Profile photo](#3-profile-photo)
4. [Social links](#4-social-links)
5. [About page content](#5-about-page-content)
6. [Blog posts](#6-blog-posts)
7. [Publications (BibTeX)](#7-publications-bibtex) — BibTeX fields, co-author links, citation badges
8. [Projects](#8-projects)
9. [CV](#9-cv)
10. [Books](#10-books)
11. [Teaching](#11-teaching)
12. [People / Lab members](#12-people--lab-members)
13. [Repositories page](#13-repositories-page)
14. [Announcements](#14-announcements)
15. [Dark mode](#15-dark-mode)
16. [Comments (Giscus / Disqus)](#16-comments-giscus--disqus)
17. [Analytics](#17-analytics)
18. [Newsletter](#18-newsletter)
19. [Cookie consent](#19-cookie-consent)
20. [Search](#20-search)
21. [Deployment base path](#21-deployment-base-path)
22. [Enabling / disabling features](#22-enabling--disabling-features)
23. [Custom styles](#23-custom-styles)
24. [Footer position](#24-footer-position)
25. [Updating to a new version](#24-updating-to-a-new-version)

---

> Starting from the template? `yarn setup` fills in your details and removes the demo content.
> `yarn setup --dry-run` shows what it would do. The rest of this guide covers every option by hand.

---

## 1. Deployment config

Deployment is env-first. These values flow through the app like this:

```text
ASTRO_SITE / ASTRO_BASE
→ astro.config.mjs
→ import.meta.env.SITE / import.meta.env.BASE_URL
→ src/config/site.ts
```

That means `src/config/site.ts` reads the resolved deployment values, but it is not the
source of truth for them.

### Local development

Copy `.env.example` to `.env`, then set:

```dotenv
ASTRO_SITE=https://username.github.io
ASTRO_BASE=
```

For a project page:

```dotenv
ASTRO_SITE=https://username.github.io
ASTRO_BASE=/repo-name
```

Rules:

- `ASTRO_SITE` should be the site origin only, with no trailing slash
- use `ASTRO_BASE=` for root deployments
- if you accidentally set `ASTRO_BASE=/`, the config normalizes it back to `''`

### GitHub Pages

`.github/workflows/pages.yml` builds with `yarn build` and deploys `dist/` on every push to `main`.
Enable it under Settings → Pages → Source: "GitHub Actions". It sets `ASTRO_SITE` and `ASTRO_BASE`
from the Pages settings (`actions/configure-pages`), so a project page gets `/<repo>` as its base
path automatically. If visitors reach the site through another domain (for example a proxy that
serves it at `https://example.com/<repo>/`), set a repository variable `SITE_URL` to that origin so
canonical, sitemap and OG URLs use it. GitHub Pages on a private repo needs a paid GitHub plan.

### Cloudflare Workers

Production is a static-assets-only Worker configured by `wrangler.jsonc` (no Cloudflare adapter).
With `ASTRO_SITE`/`ASTRO_BASE` unset, the build uses `https://example.com` and `''`. Response
headers (security headers, long-lived caching for hashed assets) are set in `public/_headers`,
which Astro copies into `dist/`.

---

## 2. Site identity

Edit `src/config/site.ts`:

```typescript
export const site = {
  title: 'Your Name',
  description: 'Brief description of your site',
  lang: 'en',

  author: {
    name: 'Your Name',
    email: 'you@example.com',
    subtitle: 'Professor of Physics · MIT',
    moreInfo: `
      <p>Department of Physics</p>
      <p>77 Massachusetts Avenue</p>
      <p>Cambridge, MA 02139</p>
    `,
  },
};
```

`subtitle` and `moreInfo` support HTML.

`site.og.image` is the default link preview image. Set it to `/og/site.png` for a card generated
from your photo, name and research summary. `site.og.title` sets the title of the home page's link
preview (empty uses your name), and `site.og.cardLabel` sets the small label on the generated
preview images (empty hides it). Use a JPG or PNG for a post's `image`: some sites, LinkedIn among
them, may not show a WebP preview.

`site.pages.travel.intro` is the paragraph above the travel map.

`url` and `base` in `site.ts` are derived from Astro's resolved environment, so you normally
should not edit them directly. Use `ASTRO_SITE` and `ASTRO_BASE` instead.

---

## 3. Profile photo

Replace `public/assets/img/prof_pic.jpg` (or `.svg`, `.png`, `.webp`) with your own photo.

Update the path in `site.ts`:

```typescript
author: {
  avatar: '/assets/img/prof_pic.jpg',
}
```

Recommended: square image, at least 400×400 px.

---

## 4. Social links

Set any platform to `undefined` to hide it:

```typescript
socials: {
  email: 'you@example.com',
  github_username: 'your-github',
  x_username: undefined,               // hide X/Twitter
  linkedin_username: 'your-linkedin',
  scholar_userid: 'YOUR_SCHOLAR_ID',   // part after user= in Scholar URL
  orcid_id: '0000-0000-0000-0000',
  inspire_id: undefined,
  researchgate_username: undefined,
  arxiv_id: undefined,
  webofscience_id: undefined,          // part after /wos/author/record/ in your profile URL
  researcherid_id: undefined,          // legacy researcherid.com/rid/... — distinct from webofscience_id
  scopus_id: undefined,                // authorId= value in your Scopus author profile URL
  semantic_scholar_id: undefined,      // numeric ID at the end of your /author/Name-Slug/ID URL
  youtube_id: undefined,
  instagram_username: undefined,
  mastodon_url: undefined,
  bluesky_handle: 'you.bsky.social',
  medium_username: undefined,
  cv_pdf: true,                        // show CV icon, linking to the /cv/ page
  rss_icon: true,
},
```

---

## 5. About page content

The home page and the About page share their text with two content files:

- **`site.author.researchSummary`** (in `site.ts`): the one-sentence summary shown in large type
  at the top of the home page.
- **`src/data/about-short.mdx`**: the short bio on the home page (two paragraphs or so), followed by
  a link to the full story.
- **`site.author.fullStoryText`** (in `site.ts`): the text of that link.
- **`src/data/about.mdx`**: the full story, rendered on its own page at `/about/`. The navbar's
  About link opens this page; the site name in the navbar opens the home page.

Below the short bio, the home page auto-pulls from:

- **Announcements**: up to `site.announcements.limit` items from `src/content/announcements/`
- **Latest posts**: up to `site.latestPosts.limit` posts from `src/content/posts/`
- **Selected papers**: entries with `selected = {true}` in `src/data/papers.bib`

All three sections can be disabled in `site.ts`.

---

## 6. Blog posts

Create `.md` or `.mdx` files in `src/content/posts/`:

```yaml
---
title: "Post Title"
date: 2024-06-01
lastmod: 2024-09-01  # optional: last modified date — shown in header and JSON-LD
description: "Shown in listings and meta tags"
tags: [physics, math]
categories: [science]
math: true           # enable KaTeX rendering
toc: true            # table of contents, for posts with three or more headings (default: true)
pinned: false        # pin to top of blog listing
hidden: false        # hide from listing (accessible via URL)
draft: false         # exclude from listings and search index until published
image: /assets/img/post-thumb.jpg
---

Post body in Markdown/MDX.

Inline math: $E = mc^2$

Display math:
$$
\int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi}
$$
```

### Blog listing options

Control reading-speed estimate and the empty-state message:

```typescript
blog: {
  wordsPerMinute: 200,              // used to calculate estimated reading time
  emptyMessage: 'No posts yet. Check back soon!',
},
```

Posts in the listing are grouped by year automatically.

The top of the listing links to `/blog/categories/` and `/blog/tags/`, which are built from the
`categories` and `tags` in your posts' frontmatter. Visitors can sort the categories by number of
posts, name or newest post. To also show specific ones at the top of the listing, add them to
`blog.displayCategories` and `blog.displayTags`.

### MDX components available in posts

```mdx
import VideoEmbed from '@components/VideoEmbed.astro';
import AudioPlayer from '@components/AudioPlayer.astro';
import Tabs from '@components/Tabs.astro';

<VideoEmbed src="https://www.youtube.com/watch?v=..." />
<AudioPlayer src="/assets/audio/demo.mp3" />
```

### Per-post CDN widgets

Enable in frontmatter:

| Flag                   | What it loads           |
| ---------------------- | ----------------------- |
| `mermaid: true`        | Mermaid diagrams        |
| `chart_js: true`       | Chart.js                |
| `echarts: true`        | Apache ECharts          |
| `vega: true`           | Vega/Vega-Lite          |
| `plotly: true`         | Plotly.js               |
| `pseudocode: true`     | pseudocode.js           |
| `typograms: true`      | Typograms               |
| `tikzjax: true`        | TikzJax                 |
| `map: true`            | Leaflet maps            |
| `img_comparison: true` | Image comparison slider |
| `code_diff: true`      | Diff2Html               |
| `gallery: true`        | PhotoSwipe gallery      |

---

## 6. Publications (BibTeX)

Edit `src/data/papers.bib`. Standard BibTeX format with extra atlas-folio fields:

```bibtex
@article{yourkey2024,
  % ── Standard BibTeX fields ──────────────────────────────────────────────
  title    = {Your Paper Title},
  author   = {Your Name and Coauthor Name},
  journal  = {Journal of Example},
  year     = {2024},
  volume   = {42},
  pages    = {1--10},
  doi      = {10.1000/xyz123},

  % ── Display / layout ────────────────────────────────────────────────────
  selected    = {true},               % show on the home page under Selected Publications
  abbr        = {J. Ex.},             % short venue badge (e.g. NeurIPS, Nature)
  abstract    = {Your abstract.},
  topics      = {Relativity, Optics}, % filter buttons on /publications/
  annotation  = {Short note shown below authors as italic tooltip.},
  additional_info = {Workshop version also presented at ICML.},
  preview     = {paper-thumb.jpg},    % relative to publications.previewDir
  award       = {Best Paper Award},
  award_name  = {Best Paper},         % short badge label (defaults to award text)
  bibtex_show = {true},               % show Bib button (copies clean BibTeX)

  % ── Links ───────────────────────────────────────────────────────────────
  html    = {https://journal.example.com/article},  % landing page
  pdf     = {https://arxiv.org/pdf/...},            % URL or local path (relative to pdfDir)
  arxiv   = {2400.00001},                           % arXiv ID — auto-links to arxiv.org
  hal     = {hal-00000000},                         % HAL ID — auto-links to hal.science
  code    = {https://github.com/you/repo},
  slides  = {/assets/pdf/talk.pdf},
  poster  = {/assets/pdf/poster.pdf},
  supp    = {/assets/pdf/supplemental.pdf},
  video   = {https://www.youtube.com/watch?v=...},
  blog    = {https://example.com/blog-post},
  website = {https://project-page.example.com},

  % ── Citation metric badges (all optional) ───────────────────────────────
  google_scholar_id = {PAPER_ID},   % paper-level Scholar ID (from citation_for_view= in URL)
  altmetric         = {true},       % {true} uses DOI; or supply an explicit Altmetric ID
  dimensions        = {true},       % {true} uses the DOI, or else the arXiv ID; hidden at zero citations
  inspirehep_id     = {12345},      % InspireHEP literature record ID
}
```

The publication page groups entries by year, newest first. BibTeX is parsed at build time — no runtime dependency.

### Filters and BibTeX download

![The demo's publications filtered to journal papers on quantum theory: 4 of 12 are listed](https://raw.githubusercontent.com/IslamAlam/atlas-folio/main/.github/assets/screens/publications.jpg)

Above the list, visitors can filter by type and by topic. The two work together, and with the search
box. "Download BibTeX" saves whatever is listed at that moment as one `.bib` file.

**Type** comes from the BibTeX entry type, so there is nothing to set:

| Button     | Entry types                                     |
| ---------- | ----------------------------------------------- |
| Journal    | `@article`                                      |
| Conference | `@inproceedings`, `@conference`, `@proceedings` |
| Thesis     | `@phdthesis`, `@mastersthesis`, `@thesis`       |
| Book       | `@book`, `@inbook`, `@incollection`             |
| Report     | `@techreport`, `@report`                        |
| Dataset    | `@dataset`                                      |
| Preprint   | anything else with an `arxiv` field             |
| Other      | everything else                                 |

**Topic** comes from the `topics` field, a comma-separated list you write yourself.

A row only appears when there are at least two options. If all your papers are journal articles, there
is no Type row until you add something else.

### Adding a publication

`yarn new:pub` writes a new entry to `papers.bib` in the format above, with a valid citation key:

```bash
yarn new:pub 10.1109/TGRS.2024.3520387   # DOI, or a https://doi.org/ link
yarn new:pub 2504.08909                  # arXiv ID, or an arxiv.org link
yarn new:pub                             # no DOI: asks for the details
```

Add `--selected` to show it on the home page, `--abbr TGRS` to set the venue badge, or `--dry-run`
to print the entry without saving it. The badge is otherwise reused from an earlier paper in the
same venue or guessed from the venue name, so check it. Papers already in the file are refused.

### Importing from ORCID

`yarn import:orcid` adds every publication on an ORCID record that `papers.bib` doesn't have yet:

```bash
yarn import:orcid 0000-0002-1825-0097             # an ORCID iD or orcid.org link
yarn import:orcid                                 # uses socials.orcid_id from site.ts
yarn import:orcid 0000-0002-1825-0097 --dry-run   # print the entries without saving them
```

It reads the public part of the record, then gets each paper's details from doi.org the way
`yarn new:pub` does. A preprint and its published version become one entry. Works without a DOI or
arXiv ID are listed at the end so you can add them with `yarn new:pub`. Check the `abbr` badges
afterwards, and mark the papers for your home page with `selected = {true}`.

### Dead-link check

`.github/workflows/link-check.yml` builds the site every Monday and checks every link on it with
[lychee](https://lychee.cli.rs/). Dead links are listed in one GitHub issue, "Dead links on the
site" (label `dead links`), which is updated on each run and closed once they all work. Run it any time from the
Actions tab. Links that block automated visitors (403, 429 and similar) don't count as dead. To
ignore a link, add a pattern to `exclude` in `lychee.toml`.

### Author highlighting and asset paths

The publication list italicises **your name** in author lists. Configure in `site.ts`:

```typescript
publications: {
  /** Last name used to italicise your name in author lists.
   *  Defaults to the last word of site.author.name — usually correct without setting. */
  authorLastName: undefined,   // e.g. 'Einstein' — omit to auto-derive

  /** Max authors shown before "and N more..." link. undefined = always show all. */
  maxAuthorLimit: 3,

  /** Show thumbnail images when `preview` is set in BibTeX. */
  thumbnails: true,

  /** Directory prefix for thumbnail images (value of the `preview` BibTeX field). */
  previewDir: '/assets/img/publication_preview/',

  /** Directory prefix for local PDF files (value of the `pdf` BibTeX field). */
  pdfDir: '/assets/pdf/',

  /** Enable or disable metric badge types globally. */
  badges: {
    altmetric: true,
    dimensions: true,
    googleScholar: true,
    inspirehep: true,
  },

  /** UI labels — override to translate or rename buttons. */
  labels: {
    abstract: 'Abs',
    bibtex: 'Bib',
    supp: 'Supp',
    searchPlaceholder: 'Search publications…',
    noResults: 'No publications match your search.',
    type: 'Type',
    topic: 'Topic',
    all: 'All',
    download: 'Download BibTeX',
  },
},
```

**Thumbnail naming.** Name preview images `YYYY-venue-topic.jpg`: publication year first,
then a short venue tag, then a topic slug, all lowercase with hyphens (for example
`2025-tgrs-hybrid-model.jpg`). Starting with the year makes the folder sort chronologically,
the same way the publication list is grouped, and matches the date-first names used for gallery
photos. Use JPEG at about 640 px wide.

**Automatic checks.** `src/data/content.test.ts` enforces these conventions. It runs with
`yarn test`, so both the pre-commit hook and CI run it, and `yarn check:content` runs it alone.
It fails when:

- a `papers.bib` entry lacks `title`, `author`, `abbr` or a year
- a citation key doesn't start with the first author's last name or doesn't contain the year
- a field name is unknown, which usually means a typo like `preivew`
- a link field isn't a URL
- a DOI or arXiv ID has a URL prefix
- a referenced preview or PDF is missing
- a preview isn't named `YYYY-venue-topic.jpg` with the entry's year, isn't used by any entry, or
  is larger than 800×900 px or 150 KB
- a file in `public/assets/pdf/` isn't lowercase-hyphenated
- a news file isn't named `YYYY-MM-slug.md` to match its `date`

To use a new BibTeX field, add it to the field lists at the top of the test.

`authorLastName` auto-derives from `site.author.name`, so most users never need to set it explicitly.

### Co-author links

Add co-author profile links to `src/data/coauthors.yml`. Any author whose last name matches a key will get a hyperlink on the publications page:

```yaml
# src/data/coauthors.yml
# Key is the author's last name as it appears in the BibTeX `author` field.
Einstein:
  url: https://en.wikipedia.org/wiki/Albert_Einstein
  scholar: qc6CJjYAAAAJ
  orcid: 0000-0000-0000-0000

Podolsky:
  url: https://en.wikipedia.org/wiki/Boris_Podolsky
```

Supported keys per entry: `url` (profile link), `scholar` (Google Scholar ID), `orcid`.

### Citation counts

The “Cited by” badges link to Google Scholar, but their counts come from [OpenAlex](https://openalex.org) and can differ from Scholar's. They are stored in `src/data/citations.yml`, keyed by the `google_scholar_id` BibTeX field:

```yaml
# src/data/citations.yml — auto-generated, do not edit by hand
qyhmnyLat1gC: 14200 # EPR paper
```

**Refreshing counts:**

```bash
yarn citations:update
```

Papers are looked up by `doi`, or by `arxiv` when they have no DOI.

This calls the [OpenAlex API](https://openalex.org) (free, no auth) to fetch current counts for every paper that has both `doi` and `google_scholar_id` set. Results are written back to `citations.yml`.

The weekly GitHub Actions workflow (`.github/workflows/update-citations.yml`) does the same and opens a pull request when a count changed. The pull request merges itself, so it also works when your `main` branch only accepts pull requests. It stays open for you to check when:

- a count drops to zero
- a paper that had citations is no longer found
- a count can't be fetched after three tries

It then has the `needs check` label. Every citation pull request has the `citations` label.

If a fetch fails and no count changed, there is nothing to put in a pull request, so the run fails instead.

The workflow needs one repository setting: Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests". If `main` also requires a review or a status check, the pull request can't merge itself and waits for you.

---

## 7. Projects

Create `.md` files in `src/content/projects/`:

```yaml
---
title: 'Project Name'
description: 'What this project does'
img: /assets/img/projects/my-project.jpg
img_alt: 'Screenshot of the project'
github: username/repo # links to GitHub
github_stars: username/repo # shows live star count
url: https://project-website.com # button on the project page
importance: 1 # sort order (lower = first)
category: open source # groups cards under this heading
redirect: https://external-url.com # redirect instead of showing project page
related_publications: [key1, key2] # cite from papers.bib
giscus_comments: false
---
Project description content (Markdown).
```

Add images to `public/assets/img/projects/`.

Set the subtitle shown below the page heading in `site.ts`:

```typescript
pages: {
  projects: {
    description: 'A growing collection of your cool projects.',
  },
},
```

### Research map

`/research-map/` shows the places your research is about on a Leaflet map, with a list below it that
links each place to its papers and project. List them in `src/data/study-areas.yml`:

```yaml
- id: gabon # unique, also the anchor: /research-map/#gabon
  name: Gabon
  region: Central Africa # optional second line
  lat: -0.8
  lon: 11.6
  bounds: [[-3.9, 8.7], [2.3, 14.5]] # optional outline: [[south, west], [north, east]]
  summary: What you studied there, in one or two sentences.
  publications: [key1, key2] # from papers.bib
  project: my-project # file name in src/content/projects/
  image: /assets/img/projects/my-figure.jpg # optional, needs image_alt
  image_alt: What the picture shows
```

`yarn check:content` fails when a citation key, project or image doesn't exist. With an empty list
(`[]`) the page is kept out of search engines and the sitemap. The text above the map is
`pages.researchMap` in `site.ts`, and the menu entry is in `navbar.items`.

---

## 8. CV

The CV page supports two formats — switch with `site.cv.format`.

### RenderCV format (`src/data/cv.yml`)

```yaml
cv:
  name: Your Name
  label: Professor of Physics
  email: you@example.com

  sections:
    education:
      - institution: MIT
        area: Physics
        degree: PhD
        location: Cambridge, MA
        start_date: 2010-09
        end_date: 2015-06
    experience:
      - company: Your University
        position: Professor
        location: Your City, Country
        summary: One line in italics about the role
        start_date: 2015-09
        end_date: present
        highlights:
          - Teaching and research
    languages:
      - label: English
        details: fluent
```

Publications don't go in this file. They come from `papers.bib`, on the page and in the PDF, and
`site.cv.publications` picks which ones:

- `'selected'` (default): entries marked `selected = {true}`
- `'all'`: every entry
- `'cv.yml'`: a list you type under `sections.publications` (`title`, `authors`, `journal`, `date`,
  `doi`)

### JSONResume format (`src/data/resume.json`)

Standard [JSONResume](https://jsonresume.org/) schema. Set `site.cv.format: 'jsonresume'`.

### CV PDF

With `rendercv` there is no PDF file to maintain: the "Download PDF" button on `/cv/` and the
`cv_pdf` social link build it in the browser from `cv.yml` (`src/utils/cv-pdf.ts`).

`site.cv.pdfLayout` picks its look:

- `'timeline'` (default): matches the CV page, with a date badge and the location in a left column.
  The badges use the light-mode color from `site.theme.color`.
- `'classic'`: single column with the dates and locations on the right, easy to print

With `jsonresume`, place a PDF in `public/assets/pdf/` and point `site.cv.pdfPath` at it:

```typescript
cv: {
  format: 'jsonresume',
  pdfPath: '/assets/pdf/your-cv.pdf',
}
```

---

## 9. Books

Create `.md` files in `src/content/books/`:

```yaml
---
title: 'Book Title'
author: Author Name
isbn: '9780000000000' # for Open Library cover lookup
olid: 'OL00000000M' # Open Library ID (alternative to ISBN)
cover: /assets/img/book_covers/mybook.jpg # or use ISBN/OLID
status: finished # reading | finished | queued | paused | abandoned | interested | reread
stars: 5 # 1–5
started: 2024-01-01
finished: 2024-03-15
released: 1984 # original publication year
categories: science fiction
buy_link: https://bookshop.org/...
goodreads_review: '123456789'
importance: 1 # sort order within the same year
---
Optional personal notes about the book.
```

Books are grouped by year read (most recent first). Books without dates go in a "To Read" section.

---

## 10. Teaching

Create `.md` files in `src/content/teaching/`:

```yaml
---
title: 'Introduction to Quantum Mechanics'
code: 'PHYS 401'
description: 'Undergraduate course covering wave functions and operators'
term: 'Spring 2024'
institution: 'Your University'
url: https://course-website.example.com
importance: 1
category: current # 'current' or 'past'
---
Course description content (optional).
```

Set the subtitle shown below the page heading in `site.ts`:

```typescript
pages: {
  teaching: {
    description: 'Course materials, schedules, and resources for classes taught.',
  },
},
```

### Talks

`/talks/` lists talks and posters by year. Add them to `src/data/talks.yml`:

```yaml
- id: igarss-2024
  title: Title of the talk
  type: talk # talk, invited, keynote, poster or lecture
  event: IGARSS 2024
  date: '2024-07-10' # or '2024-07' or '2024', in quotes
  location: Athens, Greece
  publication: citationkey2024 # links the paper and reuses its slides, poster and video
  slides: 2024-igarss-talk.pdf # URL or file in public/assets/pdf/, if there is no paper
  url: https://example.com/event
```

Slides, posters and videos already in `papers.bib` don't need to be repeated: set `publication` and
the page picks them up. With an empty list (`[]`) the page is kept out of search engines and the
sitemap.

---

## 11. People / Lab members

Create `.md` files in `src/content/people/`:

```yaml
---
name: 'Lab Member Name'
role: 'PhD Student'
photo: /assets/img/people/member.jpg
description: 'Research interests: quantum computing, information theory'
website: https://member-site.com
github: github-username
scholar: SCHOLAR_ID
orcid: 0000-0000-0000-0000
importance: 1
group: current # 'current' or 'alumni'
---
```

---

## 12. Repositories page

Edit `src/data/repositories.yml`:

```yaml
github_users:
  - your-github-username
  - collaborator-username

github_repos:
  - username/repo-name
  - username/another-repo
```

The page fetches each user's profile and each listed repository from the GitHub
REST API **at build time** (`src/utils/github.ts`) and renders them as plain HTML
cards in the site's own theme. No third-party image services are involved, so
nothing breaks when those go down, and visitors' browsers never contact GitHub.

- **Rate limit:** without a token the API allows 60 requests/hour, and one build
  uses about `2 + number of repos`. Set `GITHUB_TOKEN` (any token, no scopes
  needed) to raise this to 5,000/hour. The GitHub Actions workflows already pass
  the built-in `secrets.GITHUB_TOKEN`.
- **Caching:** responses are cached for 6 hours in `node_modules/.cache/github-data/`.
  If GitHub is unreachable, the last cached copy is used; if there is none, the
  card is skipped with a build warning instead of failing the build.
- **Private or renamed repos** return 404 and are skipped with a warning.

Toggles in `site.ts`:

```typescript
repositories: {
  githubUsers: true, // profile summary (stats + top languages)
  githubRepos: true, // repository cards
},
```

The page description lives in `site.pages.repositories.description`.

---

## 13. Announcements

Create `.md` files in `src/content/announcements/`:

```yaml
---
date: 2024-06-01
pinned: false
---
Announcement text here. HTML and Markdown are supported.
[Link text](https://example.com) works too.
```

Announcements appear on the home page (if `site.announcements.enabled: true`) and on the dedicated `/news` page.

---

## 14. Dark mode

Dark mode is enabled by default (`site.features.darkmode: true`). The initial theme follows the OS preference.

To default to a specific theme:

```typescript
theme: {
  default: 'light',   // 'light' | 'dark' | 'system'
},
```

Users can always toggle with the sun/moon button in the navbar.

### Theme color

Override the primary accent color (used for links, active nav items, buttons, and badges)
in `site.ts`:

```typescript
theme: {
  default: 'system',
  color: {
    light: '#b509ac',  // accent color in light mode (any CSS color string)
    dark: '#2698ba',   // accent color in dark mode
  },
},
```

Set either value to `'auto'` to keep the built-in default for that mode.

**Preset palettes:**

| Name             | `light`   | `dark`    |
| ---------------- | --------- | --------- |
| Purple (default) | `#b509ac` | `#2698ba` |
| Blue             | `#0076df` | `#68c0d9` |
| Red              | `#ff3636` | `#f29105` |
| Green            | `#009f06` | `#b7d12a` |
| Orange           | `#f29105` | `#efcc00` |

`color` applies to the **Classic** palette only. The other palettes below bring their own accent.

### Color palettes (theme picker)

A palette is a full theme: background, cards, text, accent, dividers, code blocks and footer, each
with a light and a dark variant. Visitors pick one from the palette button next to the sun/moon
toggle; the two work independently, and the choice is remembered in the browser
(`localStorage.palette`).

Built in: **Classic** (the base look plus `theme.color`), **Ocean**, **Forest**, **Paper**,
**Slate** and **Plum**.

![The six palettes in light mode](https://raw.githubusercontent.com/IslamAlam/atlas-folio/main/.github/assets/screens/themes-light.jpg)

![The six palettes in dark mode](https://raw.githubusercontent.com/IslamAlam/atlas-folio/main/.github/assets/screens/themes-dark.jpg)

```typescript
theme: {
  palettes: {
    switcher: true,             // show the picker (hidden when fewer than 2 palettes)
    default: 'classic',         // palette used until a visitor picks one
    available: ['classic', 'ocean', 'forest', 'paper', 'slate', 'plum'], // order in the menu
  },
},
```

To give the whole site one fixed look, set `default` to that palette and `switcher: false`.

To add a palette:

1. Add `{ id, label, swatch: { light, dark } }` to `PALETTES` in `src/utils/palettes.ts`.
2. Add two blocks to `src/styles/_palettes.css`, `html[data-palette='<id>']` and
   `html[data-palette='<id>'][data-theme='dark']`, each setting every variable in
   `PALETTE_VARIABLES`. `yarn test` fails if one is missing.
3. Add the id to `site.theme.palettes.available`.

---

## 15. Comments (Giscus / Disqus)

### Giscus (GitHub Discussions — recommended)

1. Go to [giscus.app](https://giscus.app) and follow the setup instructions
2. Copy the values into `site.ts`:

```typescript
giscus: {
  enabled: true,
  repo: 'username/repo',
  repoId: 'R_...',
  category: 'Comments',
  categoryId: 'DIC_...',
  mapping: 'title',
  strict: true,
  reactionsEnabled: true,
  inputPosition: 'bottom',
  darkTheme: 'dark',
  lightTheme: 'light',
  lang: 'en',
},
```

Giscus appears on all blog posts. Enable per-project with `giscus_comments: true` in project frontmatter.

### Disqus

Set your Disqus shortname in `site.ts` (leave empty to disable):

```typescript
comments: {
  disqusShortname: 'your-disqus-shortname',
},
```

Find your shortname in your Disqus admin dashboard → Settings → General → Shortname. Disqus and Giscus can coexist — both will appear on posts if both are configured.

---

## 16. Analytics

Set any analytics provider in `site.ts` (leave others as empty string `''`):

```typescript
analytics: {
  ga4: 'G-XXXXXXXXXX',          // Google Analytics 4
  cronitor: 'YOUR_SITE_ID',     // Cronitor RUM
  pirsch: 'YOUR_CODE',          // Pirsch.io
  openpanel: 'YOUR_CLIENT_ID',  // OpenPanel
  googleVerification: '',       // Google Search Console
  bingVerification: '',         // Bing Webmaster
},
```

All analytics scripts are loaded via Partytown (web worker) to avoid blocking the main thread. Only non-empty strings are injected.

---

## 17. Newsletter

Integration with [Loops.so](https://loops.so):

1. Create a form in Loops and copy the form endpoint
2. Enable in `site.ts`:

```typescript
features: {
  newsletter: true,
},
newsletter: {
  endpoint: 'https://app.loops.so/api/newsletter-form/YOUR_ID',
},
```

The newsletter form appears in the footer.

---

## 18. Cookie consent

Enable GDPR-compliant cookie consent:

```typescript
features: {
  cookieConsent: true,
},
```

The dialog uses [vanilla-cookieconsent](https://github.com/orestbida/cookieconsent) loaded from CDN. Users must accept before analytics scripts run.

---

## 19. Search

Search is enabled by default. It's powered by [Pagefind](https://pagefind.app) (build-time index) with [ninja-keys](https://github.com/ssleptsov/ninja-keys) for the ⌘K command palette UI.

To disable:

```typescript
features: {
  search: false,
},
```

The search index is rebuilt on every `yarn build` run.

---

## 20. Deployment base path

**User/org pages** (`username.github.io`):

```dotenv
ASTRO_SITE=https://username.github.io
ASTRO_BASE=
```

**Project pages** (`username.github.io/repo-name`):

```dotenv
ASTRO_SITE=https://username.github.io
ASTRO_BASE=/repo-name
```

`ASTRO_SITE` should not include the repo path or a trailing slash.

---

## 21. Enabling / disabling features

All feature flags live in the `features` block of `site.ts`:

```typescript
features: {
  darkmode: true,       // dark/light toggle in navbar
  search: true,         // ⌘K search
  progressBar: true,    // scroll progress bar: true (every page), 'posts' or false
  backToTop: true,      // floating back-to-top button
  masonry: true,        // auto masonry layout for projects
  mediumZoom: true,     // click-to-zoom on images
  cookieConsent: false, // GDPR cookie dialog
  newsletter: false,    // newsletter form in footer
  videoEmbedding: false,// embed video links in bib entries
},
```

---

## 22. Custom styles

All theming is done through CSS custom properties defined in `src/styles/_colors.css`. Override them to change colors, fonts, and spacing site-wide:

```css
:root {
  --global-theme-color: #b509ac; /* accent color (default: purple) */
  --global-bg-color: #ffffff;
  --global-text-color: #000000;
  /* ... see _colors.css for full list */
}

[data-theme='dark'] {
  --global-theme-color: #b509ac;
  --global-bg-color: #1a1a1a;
  --global-text-color: #e0e0e0;
}
```

The easiest way to change the accent color is via `site.ts` (see §14 — Dark mode → Theme color), and the easiest way to change the whole color scheme is a palette (§14 → Color palettes). For other CSS variable overrides (background, text, borders, fonts, etc.), edit `src/styles/_colors.css` directly.

---

## 23. Footer position

Control where and whether the footer appears with `site.footer.position`:

```typescript
footer: {
  text: 'Powered by atlas-folio. Hosted by GitHub Pages.', // HTML is supported
  lastUpdated: false,
  impressum: undefined,
  position: 'sticky',   // 'sticky' | 'normal' | 'hidden'
},
```

| Value      | Behaviour                                                                                 |
| ---------- | ----------------------------------------------------------------------------------------- |
| `'sticky'` | Footer is always visible at the bottom of the viewport (default, matches al-folio)        |
| `'normal'` | Footer sits at the natural bottom of the page content — only visible after scrolling down |
| `'hidden'` | Footer is not rendered at all                                                             |

The footer starts with `© Copyright <year> <your name>.`, followed by `site.footer.text`. The year updates itself in the browser, so it stays right without a new deploy. Change "Hosted by" in `text` if you deploy somewhere else.

When `'sticky'`, the footer is a slim bar with smaller text. It stays still when the page bounces past its end, and the page reserves room for it, so it never covers the last lines, and the back-to-top button sits above it.

---

## 24. Updating to a new version

A site made with "Use this template" doesn't follow the template by itself. To bring in the latest
release, commit your work, then run:

```bash
yarn update:template --dry-run   # what would change
yarn update:template             # update to the latest release
yarn update:template v1.11.0     # or to one release
```

It finds the version your copy started from and applies only what the template changed since then,
so your own edits to the code stay. The result is staged but not committed. Check it with
`yarn test && yarn build`, then commit, or undo it with `git reset --hard`.

| Files                                                                                                                                                                                        | What happens                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/content/`, `src/data/`, `src/assets/img/gallery/`, `public/assets/img/`, `public/assets/pdf/`, `README.md`, `CHANGELOG.md`, `LICENSE`, `.github/FUNDING.yml`, `.github/ISSUE_TEMPLATE/` | Never changed. When a new page needs a new file in `src/data/`, the file is added; YAML lists start empty.                     |
| Everything else, including `src/config/site.ts`                                                                                                                                              | Template changes are merged into yours. If you both changed the same lines, the command lists the file and git marks the spot. |
| `package.json`                                                                                                                                                                               | New and updated packages and scripts are added. Your name, version and own packages stay.                                      |
| Files you deleted                                                                                                                                                                            | Stay deleted.                                                                                                                  |

The version is saved in `.atlas-folio.json`. Commit that file: the next update starts from it.

### If your copy doesn't have the command

Copies made before the command existed can run it straight from the template, once. Node 24 or newer
is needed. After that update, `yarn update:template` is there.

```bash
git fetch https://github.com/IslamAlam/atlas-folio.git main
git show FETCH_HEAD:scripts/update-template.ts > .git/update-template.ts
node .git/update-template.ts
```

### If it can't find your version

This happens when the first commit isn't an exact copy of the template. The `CHANGELOG.md` in that
commit starts with the version you copied. Name it once:

```bash
yarn update:template --from v1.8.0
```
