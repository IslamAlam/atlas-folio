/**
 * atlas-folio site configuration
 *
 * This file replaces _config.yml from al-folio.
 * Update the values below to personalize your site.
 * All configuration is fully typed — your editor will catch mistakes.
 */

import type { CVPdfLayout, CVPublicationSource } from '../utils/cv';
import type { PaletteId } from '../utils/palettes';

// ─── Navigation types (exported for use in Navbar.astro / SearchTrigger) ────

/** A simple navigation link. */
export type NavLeaf = { label: string; href: string };

/**
 * A dropdown group. `label` is the trigger text; `children` are the menu items.
 * Maximum supported depth is 2 levels (group → item). Do not nest further.
 */
export type NavDropdown = { label: string; children: NavLeaf[] };

/** A top-level nav entry — either a plain link or a dropdown group. */
export type NavItem = NavLeaf | NavDropdown;

export const site = {
  // ─── Derived deployment values ────────────────────────────────────────────

  /** Site origin from Astro's resolved `site` option. */
  url: import.meta.env.SITE.replace(/\/$/, ''),

  /** Base path from Astro's resolved `base` option. */
  base: import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL.replace(/\/$/, ''),

  // ─── Identity ──────────────────────────────────────────────────────────────

  /** Site title. Shown in the browser tab and navbar. */
  title: 'Albert Einstein',

  /** Site description. Used in meta tags. */
  description:
    'A demo academic site built with atlas-folio, an Astro theme for researchers with publications, CV, gallery and a travel map.',

  /** Language code for the site. */
  lang: 'en',

  // ─── Author ────────────────────────────────────────────────────────────────

  author: {
    /** Full name shown in navbar, about page heading, and footer. */
    name: 'Albert Einstein',

    /** Short email address (used in social links). */
    email: 'einstein@example.com',

    /** Path to profile photo. Place image in public/assets/img/. */
    avatar: '/assets/img/prof_pic.webp',

    /** Plain-text job title. Used in JSON-LD Person schema and the OG image (not just HTML display). */
    jobTitle: 'Theoretical Physicist',

    /** Plain-text affiliation/organization name. Used in JSON-LD Person schema, the OG image, and the identity sidebar. */
    affiliation: 'Institute for Advanced Study',

    /** Plain-text city/country. Shown in the identity sidebar with its own icon, separate from affiliation. */
    location: 'Princeton, NJ, USA',

    /**
     * One-sentence research summary shown in large type at the top of the home page,
     * above the short bio. Plain text. Leave empty to hide.
     */
    researchSummary:
      'I work on the structure of space, time and light, from special relativity to the quantum theory of radiation.',

    /** Text of the link to the About page below the short bio on the home page. */
    fullStoryText: 'Read the full story',

    /**
     * Subtitle below your name on the about page.
     * HTML is supported.
     */
    subtitle: `Theoretical Physicist
      &nbsp;·&nbsp;
      <a href="https://en.wikipedia.org/wiki/Institute_for_Advanced_Study">Institute for Advanced Study</a>,
      Princeton`,

    /**
     * Address block below profile photo.
     * HTML is supported.
     */
    moreInfo: `<p>Institute for Advanced Study</p>
      <p>Princeton, NJ 08540</p>`,
  },

  // ─── Social links ──────────────────────────────────────────────────────────
  //
  // Supported platforms (set to undefined to hide):
  //   email, x_username, linkedin_username, github_username, gitlab_username,
  //   scholar_userid, orcid_id, inspire_id, researchgate_username,
  //   arxiv_id, webofscience_id, researcherid_id, scopus_id,
  //   semantic_scholar_id, youtube_id, instagram_username, mastodon_url,
  //   bluesky_handle, medium_username, cv_pdf, rss_icon

  socials: {
    email: 'einstein@example.com',
    x_username: undefined as string | undefined,
    linkedin_username: undefined as string | undefined,
    github_username: undefined as string | undefined,
    gitlab_username: undefined as string | undefined,
    /**
     * Google Scholar user ID — the part after user= in your Scholar URL.
     * The demo leaves it empty, so its icon opens Scholar's home page instead of a real profile.
     */
    scholar_userid: '' as string | undefined,
    orcid_id: undefined as string | undefined,
    inspire_id: undefined as string | undefined,
    researchgate_username: undefined as string | undefined,
    arxiv_id: undefined as string | undefined,
    /** Web of Science author record ID — the part after /wos/author/record/ in your profile URL */
    webofscience_id: undefined as string | undefined,
    /** Legacy ResearcherID (researcherid.com/rid/...) — distinct from webofscience_id above; leave undefined if you only have a Web of Science profile */
    researcherid_id: undefined as string | undefined,
    /** Scopus Author ID — the authorId= value in your Scopus author profile URL */
    scopus_id: undefined as string | undefined,
    /** Semantic Scholar numeric author ID — the last segment of your /author/Name-Slug/ID profile URL */
    semantic_scholar_id: undefined as string | undefined,
    youtube_id: undefined as string | undefined,
    instagram_username: undefined as string | undefined,
    mastodon_url: undefined as string | undefined,
    bluesky_handle: undefined as string | undefined,
    medium_username: undefined as string | undefined,
    /** Show a CV icon in the social links, linking to the CV page (where the PDF is generated on click). */
    cv_pdf: true,
    /** Show RSS icon in social links */
    rss_icon: true,
  },

  // ─── Navigation ────────────────────────────────────────────────────────────

  navbar: {
    /** Fix navbar to top of viewport. */
    fixed: true,
    /** Show social icons in navbar (about page only). */
    socialIcons: false,
    /**
     * Top-level navigation items.
     * Use `{ label, href }` for a plain link.
     * Use `{ label, children: [...] }` for a dropdown group (max 2 levels).
     *
     * `href` values are relative to the site root (base is prepended automatically).
     */
    items: [
      { label: 'About', href: '/about/' },
      { label: 'CV', href: '/cv/' },
      { label: 'Publications', href: '/publications/' },
      { label: 'Projects', href: '/projects/' },
      { label: 'Blog', href: '/blog/' },
      { label: 'Gallery', href: '/gallery/' },
      { label: 'Travel', href: '/travel/' },
      {
        label: 'More',
        children: [
          { label: 'News', href: '/news/' },
          { label: 'Research map', href: '/research-map/' },
          { label: 'Teaching', href: '/teaching/' },
          { label: 'People', href: '/people/' },
          { label: 'Books', href: '/books/' },
          { label: 'Talks', href: '/talks/' },
          { label: 'Repositories', href: '/repositories/' },
          { label: 'Contact', href: '/contact/' },
        ],
      },
    ] as NavItem[],
  },

  // ─── Footer ────────────────────────────────────────────────────────────────

  footer: {
    /**
     * Text shown after "© Copyright <year> <name>." HTML is supported.
     * Change "Hosted by" if you deploy somewhere else.
     * Leave empty string to hide.
     */
    text: `Powered by <a href="https://astro.build" target="_blank" rel="noopener noreferrer">Astro</a> with <a href="https://github.com/IslamAlam/atlas-folio" target="_blank" rel="noopener noreferrer">atlas-folio</a> theme. Hosted by <a href="https://pages.github.com/" target="_blank" rel="noopener noreferrer">GitHub Pages</a>.`,
    /** Show "Last updated" timestamp in footer. */
    lastUpdated: false,
    /** Path to impressum/legal page (EU GDPR). Leave undefined to hide. */
    impressum: undefined as string | undefined,
    /**
     * Footer display mode:
     * 'sticky'  — slim bar, always visible at the bottom of the viewport (as in al-folio)
     * 'normal'  — sits at the natural bottom of page content (only visible when scrolled down)
     * 'hidden'  — footer is not rendered at all
     */
    position: 'sticky' as 'sticky' | 'normal' | 'hidden',
  },

  // ─── CV page ───────────────────────────────────────────────────────────────

  cv: {
    /**
     * Which CV data format to render.
     * 'rendercv' → reads src/data/cv.yml (RenderCV YAML format). The "Download PDF" button
     *   builds the PDF in the browser from this data (src/utils/cv-pdf.ts).
     * 'jsonresume' → reads src/data/resume.json (JSONResume format). There is no PDF
     *   builder for this format; set `pdfPath` to offer a static PDF instead.
     */
    format: 'rendercv' as 'rendercv' | 'jsonresume',
    /**
     * Publications on the CV page and in its PDF (only for `format: 'rendercv'`):
     * 'selected' → entries in papers.bib marked `selected = {true}`
     * 'all'      → every entry in papers.bib
     * 'cv.yml'   → the list typed in cv.yml under `sections.publications`
     */
    publications: 'selected' as CVPublicationSource,
    /**
     * Look of the generated CV PDF (only for `format: 'rendercv'`):
     * 'timeline' → matches the CV page: date badge and location in a left column
     * 'classic'  → single column, dates and locations on the right
     */
    pdfLayout: 'timeline' as CVPdfLayout,
    /**
     * Static CV PDF under public/, e.g. '/assets/pdf/cv.pdf'. Only used when `format` is
     * 'jsonresume'; leave undefined for 'rendercv'.
     */
    pdfPath: undefined as string | undefined,
  },

  // ─── Blog ──────────────────────────────────────────────────────────────────

  blog: {
    /** Name shown in the blog page heading. */
    name: 'Blog',
    description: 'Notes on physics, writing and research tools.',
    /** Number of posts per page. */
    postsPerPage: 5,
    /**
     * Tags shown as badges on the blog listing page header.
     * Users can click them to filter posts by tag.
     */
    displayTags: [] as string[],
    /** Categories shown as badges on the blog listing page header. */
    displayCategories: [] as string[],
    /**
     * External post sources (fetched at build time).
     * Each entry is either an RSS feed URL or a list of individual post objects.
     */
    externalSources: [] as Array<{
      name: string;
      rssUrl?: string;
      posts?: Array<{ url: string; publishedDate: string }>;
      categories?: string[];
      tags?: string[];
    }>,
    /** Average reading speed (words per minute) used for reading-time estimates. */
    wordsPerMinute: 200 as number,
    /** Message shown on the blog listing page when no posts exist. */
    emptyMessage: 'No posts yet. Check back soon!',
  },

  // ─── About page sections ──────────────────────────────────────────────────

  announcements: {
    /** Show news/announcements section on the about page. */
    enabled: true,
    /** Enable vertical scroll if more than 3 items. */
    scrollable: false,
    /** Max news items to show (undefined = show all). */
    limit: 5 as number | undefined,
  },

  latestPosts: {
    /** Show latest blog posts section on the about page. */
    enabled: false,
    scrollable: true,
    limit: 3 as number | undefined,
  },

  selectedPapers: {
    /** Show selected publications section on the about page. */
    enabled: true,
  },

  // ─── Features ─────────────────────────────────────────────────────────────

  features: {
    /** Enable dark/light mode toggle in navbar. */
    darkmode: true,
    /** Enable ⌘K search. */
    search: true,
    /**
     * Bar under the navbar that fills as the page is scrolled.
     * true → every page, 'posts' → blog posts only, false → off
     */
    progressBar: true as boolean | 'posts',
    /** Show back-to-top button. */
    backToTop: true,
    /** Enable automatic masonry layout for project cards. */
    masonry: true,
    /** Enable click-to-zoom on images (medium-zoom). */
    mediumZoom: true,
    /** Show styled CSS tooltips on hover for project card icons and publication annotations.
     *  When false, the browser's native title-attribute tooltip is used instead. */
    tooltips: false,
    /** Enable GDPR-compliant cookie consent dialog. */
    cookieConsent: false,
    /** Enable newsletter subscription form. */
    newsletter: false,
    /**
     * Enable video embedding for BibTeX entries.
     * If false, video links open in a new tab instead.
     */
    videoEmbedding: false,
    /**
     * Enable Astro View Transitions for smooth page-to-page animations.
     * Disable if you prefer full page reloads (e.g. for accessibility reasons).
     */
    viewTransitions: true,
    /** Show social sharing links (X, LinkedIn, Facebook, email) at the bottom of blog posts. */
    socialShare: true,
  },

  // ─── Giscus comments ──────────────────────────────────────────────────────
  // Follow setup at https://giscus.app/ then fill in the values below.

  giscus: {
    /** Set to true once you've configured the fields below. */
    enabled: false,
    /**
     * When true, Giscus is hidden behind a "Load comments" button — the
     * giscus.app script is only fetched after the user opts in.
     * Recommended for GDPR compliance (giscus sets third-party cookies).
     * Default: true.
     */
    lazyLoad: true,
    repo: '' as `${string}/${string}`,
    repoId: '',
    category: 'Comments',
    categoryId: '',
    /** How to map discussions to pages. */
    mapping: 'title' as 'pathname' | 'url' | 'title' | 'og:title',
    strict: true,
    reactionsEnabled: true,
    inputPosition: 'bottom' as 'top' | 'bottom',
    darkTheme: 'dark',
    lightTheme: 'light',
    lang: 'en',
  },

  // ─── Analytics ────────────────────────────────────────────────────────────

  analytics: {
    /** Google Analytics 4 measurement ID (format: G-XXXXXXXXXX). */
    ga4: '' as string,
    /** Cronitor RUM analytics site ID. */
    cronitor: '' as string,
    /** Pirsch analytics site ID. */
    pirsch: '' as string,
    /** OpenPanel analytics client ID. */
    openpanel: '' as string,
    /** Microsoft Clarity project ID (heatmaps + session recordings). */
    clarity: '' as string,
    /** Google Search Console verification ID. */
    googleVerification: '' as string,
    /** Bing Webmaster verification ID. */
    bingVerification: '' as string,
  },

  // ─── Open Graph ───────────────────────────────────────────────────────────

  og: {
    /** Include Open Graph meta tags. */
    enabled: true,
    /**
     * Default link preview image. The demo uses a card about the theme itself; set this to
     * '/og/site.png' for one generated from your photo, name and research summary, or to your
     * own JPG or PNG in public/ (1200×630).
     */
    image: '/assets/img/atlas-folio-card.jpg' as string,
    /** Title of the home page's link preview. Leave empty to use `author.name`. */
    title: 'atlas-folio: an Astro theme for academic websites' as string,
    /** Small label in the bottom corner of the generated post and project cards. Leave empty to hide it. */
    cardLabel: 'atlas-folio' as string,
  },

  // ─── Newsletter ───────────────────────────────────────────────────────────

  newsletter: {
    /** Loops.so form endpoint. */
    endpoint: '' as string,
  },

  // ─── Teaching page ────────────────────────────────────────────────────────

  teaching: {
    /**
     * Google Calendar ID for the "Upcoming Events" section.
     * Set to a calendar address like 'user@gmail.com' to show the embed.
     * Leave empty string to hide the calendar section entirely.
     */
    calendarId: '' as string,
    /** Timezone for the Google Calendar embed (e.g., 'America/New_York'). */
    timezone: 'America/New_York' as string,
  },

  // ─── Publications ─────────────────────────────────────────────────────────

  publications: {
    /**
     * Show badges for individual publication entries.
     * Can be disabled globally here; also toggleable per entry in BibTeX.
     */
    badges: {
      altmetric: true,
      dimensions: true,
      googleScholar: true,
      inspirehep: true,
    },
    /**
     * Max number of authors shown before "and N more..." link.
     * Set to undefined to always show all authors.
     */
    maxAuthorLimit: 3 as number | undefined,
    /** Enable thumbnail images for publications (if `preview` set in BibTeX). */
    thumbnails: true,
    /**
     * Last name used to italicise your name in publication author lists.
     * Defaults to the last word of `site.author.name` when not set.
     * Override explicitly if your publications use a different name form.
     */
    authorLastName: 'Einstein' as string | undefined,
    /** Path prefix (relative to public/) for publication preview images. */
    previewDir: '/assets/img/publication_preview/',
    /** Path prefix (relative to public/) for publication PDFs and supplements. */
    pdfDir: '/assets/pdf/',
    /** UI labels — override for non-English sites. */
    labels: {
      abstract: 'Abs',
      bibtex: 'Bib',
      supp: 'Supp',
      searchPlaceholder: 'Search publications…',
      noResults: 'No publications match your search.',
      /** Filter buttons. Topics come from the `topics` field in papers.bib. */
      type: 'Type',
      topic: 'Topic',
      all: 'All',
      /** Button that saves the listed publications as a .bib file. */
      download: 'Download BibTeX',
    },
  },

  // ─── Repositories ────────────────────────────────────────────────────────

  repositories: {
    /**
     * Show the GitHub profile summary for each user in repositories.yml.
     * Data is fetched from the GitHub API at build time (src/utils/github.ts);
     * set GITHUB_TOKEN to raise the rate limit (CI passes it automatically).
     */
    githubUsers: true,
    /** Show a card for each repository listed in repositories.yml. */
    githubRepos: true,
  },

  // ─── Comments ─────────────────────────────────────────────────────────────

  comments: {
    /**
     * Disqus shortname — the subdomain part of YOUR-SHORTNAME.disqus.com.
     * Required when a post sets `disqus: true` in frontmatter.
     * Leave empty string if not using Disqus.
     */
    disqusShortname: '' as string,
  },

  // ─── Page copy ────────────────────────────────────────────────────────────

  pages: {
    about: {
      /** Description shown below the "About" heading on the /about/ page (the full about.mdx bio). */
      description: 'The longer story: how I got here and what I work on.',
    },
    projects: {
      /** Description shown below the "projects" heading on the projects page. */
      description: 'A selection of research projects.',
    },
    teaching: {
      /** Description shown below the "teaching" heading on the teaching page. */
      description: 'Course materials, schedules, and resources for classes taught.',
    },
    talks: {
      /** Description shown below the "Talks" heading. */
      description: 'Talks, lectures and posters, with slides where I have them.',
    },
    travel: {
      /** Description shown below the "travel" heading on the travel page. */
      description: "Places I've lived, worked and visited.",
      /** Paragraph above the map. Leave empty to hide it. */
      intro:
        'The cities where I studied, taught and lectured, and the countries they are in. Zoom and pan to explore.' as string,
    },
    researchMap: {
      /** Description shown below the "Research map" heading. */
      description: 'The places behind the papers.',
      /** Paragraph above the map. Leave empty to hide it. */
      intro:
        'Pick a pin to see what I worked on there and the papers that came out of it.' as string,
    },
    gallery: {
      /** Description shown below the "gallery" heading on the gallery page. */
      description: 'Photo albums on a timeline.',
    },
    repositories: {
      /** Description shown below the "repositories" heading on the repositories page. */
      description: 'Open-source code from my research.',
    },
  },

  // ─── Theme defaults ───────────────────────────────────────────────────────

  theme: {
    /**
     * Default color theme.
     * 'system' follows OS preference.
     */
    default: 'system' as 'light' | 'dark' | 'system',

    /**
     * Primary accent color used for links, active nav items, badges, and highlights.
     * Accepts any CSS color string (hex, hsl, rgb, etc.).
     * Set to 'auto' to use the built-in defaults (purple in light mode, cyan in dark mode).
     *
     * Example presets:
     *   Purple (default): { light: '#b509ac', dark: '#2698ba' }
     *   Blue:             { light: '#0076df', dark: '#68c0d9' }
     *   Red:              { light: '#ff3636', dark: '#f29105' }
     *   Green:            { light: '#009f06', dark: '#b7d12a' }
     *   Orange:           { light: '#f29105', dark: '#efcc00' }
     */
    color: {
      light: 'var(--color-blue)' as string,
      dark: 'var(--color-cyan-light)' as string,
    },

    /**
     * Color palettes: full themes (background, cards, text, accent, footer) a visitor can pick
     * from a picker next to the dark-mode toggle. Each has a light and a dark variant, so the
     * picker and the dark-mode toggle work independently. The choice is remembered per browser.
     * `color` above applies only to the 'classic' palette.
     *
     * Palettes are defined in `src/utils/palettes.ts` (metadata) and
     * `src/styles/_palettes.css` (colors).
     */
    palettes: {
      /** Show the palette picker in the navbar. Needs at least two `available` palettes. */
      switcher: true as boolean,
      /** Palette used until a visitor picks one. Must be in `available`. */
      default: 'classic' as PaletteId,
      /** Palettes offered in the picker, in this order. */
      available: ['classic', 'ocean', 'forest', 'paper', 'slate', 'plum'] as PaletteId[],
    },
  },
} as const;

export type SiteConfig = typeof site;
