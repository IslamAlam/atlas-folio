# CLAUDE.md — atlas-folio

Instructions for Claude Code when working on this repository.

---

## Project overview

**atlas-folio** is an Astro theme for academic websites, forked from
[as-folio](https://github.com/dadangnh/as-folio) 2.0.1 and developed on its own since. It adds a
Travel map, a Gallery with timeline, a Contact page, an in-browser CV PDF with an embedded photo,
and content checks for `papers.bib`.

This is a **template repo**: everything under `src/content/`, `src/data/` and `public/assets/` is
demo content (the Albert Einstein persona from as-folio's demo) and must stay generic. Never add
a real person's data here. The one exception is maintainer credit: the atlas-folio project
and repository card, which link to the maintainer's GitHub (IslamAlam). There is no People card for the
maintainer: Astro's theme directory doesn't accept real personal details in a demo. Keep the config-driven architecture (`src/config/site.ts` as the single
source of truth for identity, socials and features) so sites built on the theme change config and
content, not components.

The default deploy target is Cloudflare Workers (see "Deployment" below).

---

## Package manager

**Always use `yarn`. Never use `npm` or `npx`.**

```bash
yarn install        # install dependencies
yarn dev            # development server
yarn build          # production build (includes pagefind indexing)
yarn lint           # ESLint
yarn format         # Prettier
```

---

## Architecture

### Config

- `src/config/site.ts` — all site settings, typed, JSDoc-documented. Add new config here (with
  JSDoc) when adding features.

### Content Layer (Astro 7)

- `src/content.config.ts` — collection schemas using `glob` loader + Zod
- Collections: `posts`, `projects`, `people`, `teaching`, `announcements`, `books`, `gallery`
- Use `z.coerce.string()` for ISBN/OLID fields (YAML parses bare numbers as JS numbers)
- Use `render(entry)` not `entry.render()` (Astro 7 API)
- Posts support `draft: boolean` (excluded from listings and search index) and `lastmod: date`
  (shown in header, used in JSON-LD `dateModified`)

### CSS

- Tailwind v4 via `@tailwindcss/vite` plugin — no `tailwind.config.js`
- CSS custom properties defined in `src/styles/_colors.css`
- Dark mode via `[data-theme='dark']` selector on `<html>` (not Tailwind's `dark:` variant)
- Never use `dark:` Tailwind prefix — use CSS variable overrides instead
- **Cascade layers matter**: Tailwind wraps its own rules in `@layer base/components/utilities`.
  A Tailwind _utility_ class (e.g. `max-w-none`) always beats a selector in `@layer base` (e.g.
  a custom `.prose` rule), regardless of source order or specificity — the layer wins the tie,
  not the cascade position. Astro component-scoped `<style>` blocks are _unlayered_, so they beat
  both. Keep this in mind before assuming "later in the file wins."
- `site.theme.color` overrides are injected as an inline `<style>` in `Base.astro`'s `<head>`,
  emitted before the linked global stylesheet — it needs `!important` to actually win, since
  equal-specificity + earlier-in-source loses to `_colors.css`'s later `:root` rule otherwise.

### Icons

- `astro-icon` with `@iconify-json/fa-brands`, `@iconify-json/fa-solid`, `@iconify-json/fa-regular`
- `@iconify-json/academicons` for academic social icons
- Usage: `<Icon name="fa-brands:github" />` or `<Icon name="academicons:google-scholar" />`
- New icon names must be added to `icon.include['fa-solid']` (etc.) in `astro.config.mjs` or the
  build fails to find them
- `<Icon>` forwards unrecognized props (including `class`) to the rendered `<svg>` — this is how
  you style icons from a parent's scoped `<style>` (Astro's scope attribute propagates through)

### Social links

- `src/utils/socialLinks.ts` — **single source of truth** for every configured social/contact
  link (`getSocialLinks()`), built from `site.socials`. Returns both a short `label` (for the
  compact icon row) and a full descriptive `text` (e.g. "Follow Albert Einstein on GitHub", for the
  Contact page's accessible list). Add a new platform once here — both `SocialLinks.astro` (icon
  row in the sidebar: full set on the homepage, primary links elsewhere) and `contact.astro` (descriptive list) pick it up automatically.
  Don't duplicate link-building logic elsewhere.

### BibTeX

- `src/utils/bibtex.ts` — custom build-time BibTeX parser (no external dependencies), produces
  typed `BibEntry[]`
  - `cleanBibText()` — strips LaTeX braces and converts `--`/`---` to real en/em dashes, used by
    `getTitle()`/`getVenue()` for _display_. Raw `--` is legitimate BibTeX (page ranges) and
    stays untouched in `getCleanBibtex()`'s copyable citation output — only clean it for display.
  - `BIBTEX_INTERNAL_FIELDS` — set of display-only fields excluded from the copyable citation
  - `getCleanBibtex(entry)` — citation-safe BibTeX string with internal fields stripped
- `src/data/papers.bib` — demo publication list. `src/data/content.test.ts` (`yarn check:content`,
  also part of `yarn test`) validates its fields, keys, preview/PDF names and files; a new field
  name must be added to its allowlist
- `src/data/coauthors.yml` — co-author profile links; format: `LastName: { url, scholar, orcid }`
- `src/data/citations.yml` — citation counts keyed by `google_scholar_id`; auto-updated
- Never fetch BibTeX at runtime; always parse at build time in `getStaticPaths` or page frontmatter
- Any prose field pulled from `.md`/`.bib` source (titles, descriptions) that uses the `--`/`---`
  typewriter-dash convention needs converting to a real dash somewhere — nothing in Astro's
  markdown pipeline does this automatically (no smartypants-equivalent plugin is configured)

### CV: RenderCV data + generated PDF

- `src/data/cv.yml` — RenderCV-format YAML, the active CV data source (`site.cv.format ===
'rendercv'`, the default). `src/data/resume.json` (JSONResume format) is the supported
  alternative (`site.cv.format === 'jsonresume'`); it has no PDF builder, so it uses a static
  `site.cv.pdfPath` instead. Keep both formats working and both demo files valid.
- `src/utils/cv.ts` — types (`RenderCV`, `RenderCVEntry`) and date formatters
  (`formatCVDate`/`formatDateRange`) shared between the web page and the PDF builder.
- `src/utils/cv-pdf.ts` — builds the CV PDF directly from `cv.yml` data with `pdf-lib`.
  It runs on demand in the browser when the download button on `/cv/` (or the `cv_pdf` social
  link) is clicked, so the PDF can never drift from what `cv.yml` currently says. No PDF is
  stored in the repo. Keep it free of Node-only APIs.
  - Circular photo: drawn with `pdf-lib`'s low-level path operators
    (`moveTo`/`appendBezierCurve`/`clip`/`endPath`) — there's no built-in circular-clip helper.
  - `pdf-lib` can only embed PNG/JPG, **not** the site's source WebP photo
    (`public/assets/img/prof_pic.webp`). To keep `cv-pdf.ts` itself environment-agnostic, it
    accepts pre-decoded PNG bytes as an optional param; each caller decodes WebP→PNG the way
    that's native to its environment (browser: Canvas/`createImageBitmap`). Don't try to decode
    WebP inside `cv-pdf.ts` itself.
  - If you change `cv.yml`, both the web page and the PDF update automatically — no separate
    regeneration step.

### Gallery

- `src/utils/gallery.ts` — scans `src/assets/img/gallery/**` via Vite's `import.meta.glob()`
  (must be a static string literal — a Vite requirement, evaluated at build time). Images live
  under `src/assets/`, not `public/`, specifically so Astro's image pipeline can process them.
- Listing/grid thumbnails render through `astro:assets`' `<Image>` (small, WebP) — the PhotoSwipe
  lightbox links to each photo's untouched original (`img.image.src`). Full resolution only loads
  when a visitor actually opens a photo, not on the listing page.

### Travel

- `src/pages/travel/index.astro` — Leaflet map with clustered city markers and a country-boundary
  layer. Data in `src/data/travel-cities.json` / `travel-countries.json`; the boundary GeoJSON is
  regenerated via `yarn travel:geo` (`scripts/generate-travel-countries-geo.mjs`).
- `scripts/process_timeline.py` — Python, not wired into `yarn` scripts (separate toolchain).
  Bulk-regenerates `travel-cities.json`/`travel-countries.json` from a Google Timeline export. See
  README's Travel section for usage. The raw export is privacy-sensitive (precise dated location
  history) and must never be committed — `.gitignore` blocks `Timeline*.json`, and the script
  itself only ever writes a stripped-down city/country summary, never the raw data.

### OG images

- `src/pages/og/[...path].png.ts` — dynamic OG image generation at build time via
  Satori (SVG) + `@resvg/resvg-js` (SVG→PNG). Generates `/og/blog/<id>.png`,
  `/og/project/<slug>.png`, and one default `/og/site.png` (used as `site.og.image`, built from
  photo + name + job title + research summary by `siteCard()`; the demo's `site.og.image` is a static
  card about the theme instead). Add a new static-path entry here rather than a one-off image
  generator elsewhere — it reuses the existing `ogCard()` layout and font-loading.

### Analytics

- All analytics scripts loaded via Partytown (`@astrojs/partytown`)
- Only inject scripts when the relevant `site.analytics.*` field is non-empty

---

## Deployment

Deployed to **Cloudflare Workers** (static assets), not GitHub Pages — `wrangler.jsonc` at the
repo root configures this as an assets-only Worker (`assets.directory: "./dist"`), deliberately
with **no** `@astrojs/cloudflare` adapter, since this is a fully static site
(`output: 'static'` in `astro.config.mjs`). Without `wrangler.jsonc`, `wrangler deploy` falls back
to a zero-config onboarding wizard that auto-adds that SSR-oriented adapter and breaks the build
(`rollupOptions.input should not be an html file when building for SSR`) — don't remove this file
or add the Cloudflare adapter without understanding why it's absent.

`astro.config.mjs`'s `site`/`base` default to `https://example.com` / `''`, overridable via the
`ASTRO_SITE`/`ASTRO_BASE` env vars for other deployment targets. In Astro/GH-Actions, an unset
`vars.X` renders as an _empty string_, not `undefined` — `??` doesn't treat `''` as nullish, so a
misconfigured (rather than unset) env var silently produces `site: ''` and an "Invalid URL" crash
rather than falling back. If you see that error, check whether the env var is set-but-empty vs.
genuinely unset.

---

## Template updates

`scripts/update-template.ts` (`yarn update:template`) brings new releases into sites made with "Use
this template", which share no git history with this repo. It finds the version a copy started from by
matching its first commit's tree id with ours, then cherry-picks the difference. Rules it relies on:

- New user content or demo files belong in one of its `OWNED` paths; code never does (except
  `*.test.ts`). Add a path there when you add a new kind of user content.
- A new `src/data/` file that a page imports reaches existing sites with its list emptied, so pages
  must build with `[]`.
- It must import only Node built-ins, because older sites run the file on its own.

---

## Coding conventions

### Astro components

- All CSS in `<style>` blocks (scoped) or inline `style` attributes using CSS variables
- Avoid Tailwind classes for component-level layout — use CSS custom properties for theming
- Script blocks use vanilla JS only (no framework imports in `<script>`)
- Use `is:inline` only when the script must run before hydration (e.g., dark mode FOUC prevention)

### TypeScript

- Strict mode is on. No `any` types without a comment explaining why.
- Use `as const` on config objects to preserve literal types
- Prefer `z.coerce.string()` over `z.string()` for data that YAML may parse as numbers

### Security

- Never use `innerHTML` or `set:html` with user-provided content
- Use `textContent` for dynamic text in client scripts
- Sanitize any content coming from external APIs before rendering

### No backwards-compat hacks

- Delete unused code outright — don't leave `// removed` comments or re-export removed types
- Don't add `_var` renaming just to silence "unused" warnings — fix the actual issue

---

## Adding a new feature

1. Add the feature flag to `site.ts` with a JSDoc comment
2. Add any new content schema fields to `src/content.config.ts`
3. Implement in the relevant component/page
4. If it's a per-post CDN widget, add the frontmatter flag to `posts` schema and
   inject the CDN script in `src/layouts/Post.astro` following the existing pattern
5. Document in `CUSTOMIZE.md` under the appropriate section

---

## Common pitfalls

| Issue                                          | Fix                                                                                                                                                                                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `render()` error                               | Use `const { Content } = await render(entry)` (Astro 7 API)                                                                                                                                                                 |
| YAML number parsed as string                   | Use `z.coerce.string()` in schema                                                                                                                                                                                           |
| Dark mode flash                                | Ensure `<script is:inline>` with `localStorage` check is in `<head>` before CSS                                                                                                                                             |
| Nested `<a>` elements                          | Use `data-href` + JS click handler for clickable cards; inner links stay real `<a>`                                                                                                                                         |
| `as const` type error                          | Use `as 'literal'` type assertion for string union fields in site config                                                                                                                                                    |
| ISBN coercion                                  | Always `z.coerce.string()` for isbn/olid fields                                                                                                                                                                             |
| Icon not found at build                        | Add new icon names to the `icon.include['fa-solid']` array in `astro.config.mjs`                                                                                                                                            |
| Image zoom stuck / no close                    | medium-zoom only attaches to `img[data-zoomable]`; use `<Figure zoomable />` to opt in. The `transitionend` failsafe (400ms timeout) handles environments where the CSS transition doesn't fire.                            |
| BibTeX field shows in cite                     | Add the field name to `BIBTEX_INTERNAL_FIELDS` in `src/utils/bibtex.ts` so it's stripped from the copyable citation block.                                                                                                  |
| Theme color override has no effect             | The inline override `<style>` in `Base.astro` needs `!important` — it's emitted before `_colors.css` in `<head>`, so equal-specificity rules there win on source order otherwise.                                           |
| Tailwind utility silently wins                 | A `@layer utilities` class (most Tailwind utilities) beats a `@layer base` rule regardless of source order — check for a stray utility class like `max-w-none` before debugging specificity.                                |
| pdf-lib can't embed the photo                  | It only supports PNG/JPG, not WebP. Decode WebP→PNG at the call site (e.g. Canvas in the browser) — never inside `cv-pdf.ts` itself (must stay isomorphic).                                                                 |
| `astro dev` shows a new collection as empty    | Content collections load once at server start — restart `yarn dev` after adding a collection to `content.config.ts`, not just after adding content files.                                                                   |
| Cloudflare deploy breaks after working locally | Check `wrangler.jsonc` exists and is committed — without it, `wrangler deploy` auto-runs `astro add cloudflare` and breaks the static build. See "Deployment" above.                                                        |
| `yarn install --immutable` fails only in CI    | Local yarn may have rewritten `yarn.lock`'s `__metadata.version` or a patch resolution/checksum to a newer format than the pinned `packageManager` version. Diff against the last-known-good lockfile rather than guessing. |

---

## Build verification

After any significant change:

```bash
yarn build
```

The build must:

- Exit with code 0
- Have 0 TypeScript errors
- Produce all expected pages in `dist/`
- Include `dist/pagefind/` (search index)
