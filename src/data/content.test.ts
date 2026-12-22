// @vitest-environment node
/**
 * Content checks: keep papers.bib, publication previews, PDFs and news files
 * following the conventions documented in the papers.bib header and
 * CUSTOMIZE.md. These run with `yarn test`, so the pre-commit hook and CI
 * both enforce them. Run only these with `yarn check:content`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import * as yaml from 'js-yaml';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { BIBTEX_INTERNAL_FIELDS, getYear, parseBibtex } from '../utils/bibtex';
import { parseTalks } from '../utils/talks';

const ROOT = process.cwd();
const BIB_PATH = path.join(ROOT, 'src/data/papers.bib');
const PREVIEW_DIR = path.join(ROOT, 'public/assets/img/publication_preview');
const PDF_DIR = path.join(ROOT, 'public/assets/pdf');
const NEWS_DIR = path.join(ROOT, 'src/content/announcements');

const bibRaw = readFileSync(BIB_PATH, 'utf8');
const entries = parseBibtex(bibRaw);

const listFiles = (dir: string) => readdirSync(dir).filter((f) => !f.startsWith('.'));
const previewFiles = listFiles(PREVIEW_DIR);
const pdfFiles = listFiles(PDF_DIR);
const newsFiles = listFiles(NEWS_DIR);
const coauthors = Object.entries(
  (yaml.load(readFileSync(path.join(ROOT, 'src/data/coauthors.yml'), 'utf8')) ?? {}) as Record<
    string,
    { url?: string; scholar?: string; orcid?: string }
  >,
);

/** YYYY-venue-topic.jpg: year first, then at least two lowercase hyphenated parts. */
const PREVIEW_NAME = /^(\d{4})(-[a-z0-9]+){2,}\.jpg$/;
/** Lowercase words joined by hyphens, e.g. 2022-eusar-forest-height.pdf. */
const PDF_NAME = /^[a-z0-9]+(-[a-z0-9]+)*\.pdf$/;
/** YYYY-MM-slug.md, matching the announcement's date. */
const NEWS_NAME = /^(\d{4})-(\d{2})-[a-z0-9]+(-[a-z0-9]+)*\.mdx?$/;

const MAX_PREVIEW_WIDTH = 800;
const MAX_PREVIEW_HEIGHT = 900;
const MAX_PREVIEW_KB = 150;

/** Standard BibTeX/BibLaTeX fields in use or likely to be. Anything else is probably a typo. */
const STANDARD_FIELDS = new Set([
  'address',
  'author',
  'booktitle',
  'date',
  'doi',
  'edition',
  'editor',
  'eventtitle',
  'howpublished',
  'institution',
  'isbn',
  'issn',
  'journal',
  'journaltitle',
  'langid',
  'month',
  'note',
  'number',
  'organization',
  'pages',
  'publisher',
  'school',
  'series',
  'shortjournal',
  'title',
  'type',
  'url',
  'urldate',
  'volume',
  'year',
]);
/** Display-only fields read by the site but not in BIBTEX_INTERNAL_FIELDS (kept in the citation). */
const EXTRA_SITE_FIELDS = new Set(['arxiv', 'hal']);

const URL_FIELDS = ['html', 'url', 'website', 'code', 'blog', 'video'];
/** Fields that take either a URL or a file name in public/assets/pdf/. */
const FILE_OR_URL_FIELDS = ['pdf', 'slides', 'supp', 'poster'];
const BOOL_FIELDS = ['selected', 'bibtex_show'];

const isUrl = (v: string) => /^https?:\/\/\S+$/.test(v);

describe('papers.bib', () => {
  it('parses every entry (none silently dropped)', () => {
    const declared = bibRaw.match(/^\s*@\w+\s*\{/gm) ?? [];
    expect(entries.length).toBe(declared.length);
  });

  it('has unique citation keys', () => {
    const keys = entries.map((e) => e.key);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });

  it.each(entries.map((e) => [e.key, e] as const))('%s follows the template', (key, entry) => {
    const f = entry.fields;
    const problems: string[] = [];

    for (const field of ['title', 'author', 'abbr']) {
      if (!f[field]?.trim()) problems.push(`missing required field "${field}"`);
    }
    const year = getYear(entry);
    if (!year) problems.push('missing "year" (or a "date" starting with YYYY)');

    // Key: first author's last name (lowercase, ASCII) + the year somewhere after it.
    const firstLast = (f.author ?? '')
      .split(/\s+and\s+/i)[0]
      .split(',')[0]
      .trim();
    const keyPrefix = firstLast
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z]/g, '');
    if (!key.startsWith(keyPrefix)) {
      problems.push(`key should start with the first author's last name "${keyPrefix}"`);
    }
    if (year && !key.includes(String(year))) problems.push(`key should contain the year ${year}`);

    for (const field of Object.keys(f)) {
      const known =
        STANDARD_FIELDS.has(field) ||
        BIBTEX_INTERNAL_FIELDS.has(field) ||
        EXTRA_SITE_FIELDS.has(field);
      if (!known) problems.push(`unknown field "${field}" (typo? or add it to content.test.ts)`);
    }

    for (const field of URL_FIELDS) {
      if (f[field] && !isUrl(f[field])) problems.push(`"${field}" must be an http(s) URL`);
    }
    for (const field of FILE_OR_URL_FIELDS) {
      const v = f[field];
      if (!v || isUrl(v)) continue;
      if (!PDF_NAME.test(v)) problems.push(`"${field}" file "${v}" must be lowercase-hyphenated`);
      if (!existsSync(path.join(PDF_DIR, v))) {
        problems.push(`"${field}" file "${v}" not found in public/assets/pdf/`);
      }
    }
    for (const field of BOOL_FIELDS) {
      if (f[field] && !['true', 'false'].includes(f[field])) {
        problems.push(`"${field}" must be true or false`);
      }
    }
    if (f.doi && !/^10\.\d{4,9}\/\S+$/.test(f.doi)) {
      problems.push('"doi" must be a bare DOI like 10.1109/... (no https://doi.org/ prefix)');
    }
    if (f.arxiv && !/^\d{4}\.\d{4,5}(v\d+)?$/.test(f.arxiv)) {
      problems.push('"arxiv" must be a bare arXiv ID like 2501.12345');
    }

    if (f.preview) {
      const m = PREVIEW_NAME.exec(f.preview);
      if (!m) {
        problems.push(`preview "${f.preview}" must be named YYYY-venue-topic.jpg`);
      } else if (year && Number(m[1]) !== year) {
        problems.push(`preview "${f.preview}" should start with the entry's year ${year}`);
      }
      if (!existsSync(path.join(PREVIEW_DIR, f.preview))) {
        problems.push(`preview "${f.preview}" not found in public/assets/img/publication_preview/`);
      }
    }

    expect(problems).toEqual([]);
  });
});

describe.skipIf(previewFiles.length === 0)('publication previews', () => {
  const referenced = new Set(entries.map((e) => e.fields.preview).filter(Boolean));

  it.each(previewFiles)('%s is named YYYY-venue-topic.jpg', (file) => {
    expect(file).toMatch(PREVIEW_NAME);
  });

  it.each(previewFiles)('%s is used by a papers.bib entry', (file) => {
    expect(referenced.has(file)).toBe(true);
  });

  it.each(previewFiles)('%s is web-sized', async (file) => {
    const full = path.join(PREVIEW_DIR, file);
    const { width = 0, height = 0 } = await sharp(full).metadata();
    expect(width).toBeLessThanOrEqual(MAX_PREVIEW_WIDTH);
    expect(height).toBeLessThanOrEqual(MAX_PREVIEW_HEIGHT);
    expect(statSync(full).size / 1024).toBeLessThanOrEqual(MAX_PREVIEW_KB);
  });
});

describe.skipIf(pdfFiles.length === 0)('public PDFs', () => {
  it.each(pdfFiles)('%s is lowercase-hyphenated', (file) => {
    expect(file).toMatch(PDF_NAME);
  });
});

describe('talks.yml', () => {
  const talks = parseTalks(readFileSync(path.join(ROOT, 'src/data/talks.yml'), 'utf8'));

  it('has unique ids', () => {
    const ids = talks.map((t) => t.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it.each(talks.map((t) => [t.id, t] as const))('%s links to things that exist', (_id, talk) => {
    if (talk.publication) expect(entries.map((e) => e.key)).toContain(talk.publication);
    for (const file of [talk.slides, talk.poster]) {
      if (file && !isUrl(file)) expect(existsSync(path.join(PDF_DIR, file)), file).toBe(true);
    }
  });
});

describe.skipIf(newsFiles.length === 0)('news (announcements)', () => {
  it.each(newsFiles)('%s is named YYYY-MM-slug.md and matches its date', (file) => {
    const m = NEWS_NAME.exec(file);
    expect(m, 'name it YYYY-MM-slug.md').not.toBeNull();
    const front = readFileSync(path.join(NEWS_DIR, file), 'utf8').match(/^---\n([\s\S]*?)\n---/);
    // js-yaml turns an unquoted 2025-04-01 into a Date (UTC midnight).
    const date = (yaml.load(front?.[1] ?? '') as { date?: unknown } | undefined)?.date;
    const iso = date instanceof Date ? date.toISOString() : String(date ?? '');
    expect(iso.slice(0, 7)).toBe(`${m?.[1]}-${m?.[2]}`);
  });
});

describe.skipIf(coauthors.length === 0)('coauthors.yml', () => {
  it.each(coauthors)('%s has valid links', (_name, entry) => {
    if (entry.url) expect(entry.url).toMatch(/^https?:\/\/\S+$/);
    if (entry.orcid) expect(entry.orcid).toMatch(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/);
  });
});

describe('study-areas.yml', () => {
  const areas = (yaml.load(readFileSync(path.join(ROOT, 'src/data/study-areas.yml'), 'utf8')) ??
    []) as {
    id: string;
    publications?: string[];
    project?: string;
    image?: string;
    image_alt?: string;
  }[];
  const keys = new Set(entries.map((e) => e.key));

  it('has unique ids', () => {
    const ids = areas.map((a) => a.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  it.each(areas.map((a) => [a.id, a] as const))('%s links to things that exist', (id, area) => {
    expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect((area.publications ?? []).filter((key) => !keys.has(key))).toEqual([]);
    if (area.project) {
      const file = path.join(ROOT, 'src/content/projects', area.project);
      expect(
        ['.md', '.mdx'].some((ext) => existsSync(file + ext)),
        area.project,
      ).toBe(true);
    }
    if (area.image) {
      expect(existsSync(path.join(ROOT, 'public', area.image)), area.image).toBe(true);
      expect(area.image_alt, 'image needs image_alt').toBeTruthy();
    }
  });
});
