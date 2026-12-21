# AGENTS.md — atlas-folio

Guidelines for AI agents (Claude Code, Codex, Copilot Workspace, etc.) working on this repo.

This is the atlas-folio theme, a fork of the [as-folio](https://github.com/dadangnh/as-folio)
template. All content in this repo is demo content and must stay generic (the maintainer's own
credit card and project are the one exception). For the full architecture deep-dive and a table of
known pitfalls (Tailwind cascade-layer gotchas, the CV PDF's isomorphic photo-embedding
design, the Cloudflare deploy config, etc.), **read [CLAUDE.md](CLAUDE.md) first** — this
file only covers what's needed to get oriented quickly.

---

## Repository layout

```text
atlas-folio/
├── src/
│   ├── config/site.ts        ← single config file (start here)
│   ├── content/               ← collections: posts, projects, people, teaching, books,
│   │                             announcements, gallery
│   ├── content.config.ts     ← collection schemas (Zod)
│   ├── data/
│   │   ├── papers.bib         ← BibTeX bibliography
│   │   ├── coauthors.yml      ← co-author profile links (LastName: { url, scholar, orcid })
│   │   ├── citations.yml      ← citation counts keyed by google_scholar_id (auto-updated)
│   │   ├── cv.yml             ← RenderCV format CV (active source of truth)
│   │   ├── resume.json        ← JSONResume format CV (alternative, site.cv.format)
│   │   ├── repositories.yml   ← GitHub repos config
│   │   └── travel-*.json      ← travel map cities/countries
│   ├── layouts/                ← Base.astro, Page.astro, Post.astro, Distill.astro
│   ├── components/             ← UI components (cv/, about/, search/, projects/)
│   ├── pages/                  ← Astro route pages, incl. gallery/, travel/, contact.astro,
│   │                              og/[...path].png.ts (dynamic OG image generation)
│   ├── utils/                  ← bibtex.ts, cv.ts, cv-pdf.ts, gallery.ts, socialLinks.ts, base.ts
│   └── styles/                 ← global.css, _colors.css
├── scripts/
│   ├── update-citations.ts       ← fetches citation counts from OpenAlex API
│   └── generate-travel-countries-geo.mjs
├── public/                    ← static assets (favicon; most images live in src/assets/ instead,
│                                  so Astro's image pipeline can process them)
├── astro.config.mjs
├── wrangler.jsonc              ← Cloudflare Workers static-assets deploy config — see CLAUDE.md
│                                  before touching; removing it breaks the deploy
├── package.json
├── CLAUDE.md                   ← read this first
├── AGENTS.md                   ← this file
├── README.md
└── CUSTOMIZE.md
```

All paths in this file are relative to the repository root.

---

## Build command

```bash
yarn build        # must exit 0 before considering a change done
```

Run this after every non-trivial change. If the build fails, fix it before proceeding.

---

## What to do first

1. **Read `CLAUDE.md`** — architecture, deployment, and known pitfalls
2. **Read `src/config/site.ts`** — understand the config shape before touching features
3. **Read `src/content.config.ts`** — understand content schemas before adding fields
4. **Run `yarn build`** — confirm baseline passes

---

## Key rules

### Package manager

Use `yarn`. Never `npm` or `npx`. Never `yarn add --dev` — use `yarn add -D`.

### Content Layer API

Use Astro 6 API: `const { Content } = await render(entry)` — not `entry.render()`.

### CSS

- CSS custom properties for all theming (see `src/styles/_colors.css`)
- Dark mode via `[data-theme='dark']` selector — never Tailwind's `dark:` prefix
- No `innerHTML` with untrusted content — use `textContent`

### Config changes

Any new feature should have:

- A flag in `site.ts` with a JSDoc comment, rather than a hardcoded value in a component
- Documentation in `CUSTOMIZE.md`
- Build verified to exit 0

### Schema changes

When adding BibTeX fields, frontmatter fields, or collection fields:

- Update `src/content.config.ts` with the Zod schema
- Use `z.coerce.string()` for fields that YAML may parse as numbers (ISBN, IDs)
- Add `optional()` with a default for fields that may not be present

---

## Files you should NOT modify

- `yarn.lock` — managed by yarn automatically (a version-drift mismatch between local yarn and
  the pinned `packageManager` version has broken CI before — see CLAUDE.md's pitfalls table)
- `dist/` — build output, not tracked in git
- `.husky/` — hooks managed by husky

---

## Testing

```bash
yarn test           # unit tests (Vitest)
yarn lint           # ESLint
yarn format         # Prettier (check only in CI)
yarn build           # full production build + pagefind index
```

The build is the primary acceptance test. All pages must generate without errors.

---

## Committing

Only commit when explicitly asked. Changes go through pull requests against `main`, with
Conventional Commit titles (release-please builds the changelog from them).
Group unrelated changes into separate commits rather than one large one.
