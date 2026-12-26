/**
 * Lightweight BibTeX parser for atlas-folio.
 *
 * Handles the common entry types and custom fields used in the publications page.
 * Supports nested braces in values and LaTeX-encoded characters.
 */

export interface BibEntry {
  /** Entry type: article, inproceedings, book, phdthesis, misc, etc. */
  type: string;
  /** Citation key (e.g. einstein1905). */
  key: string;
  /** All parsed fields, lower-cased. Values have outer braces/quotes stripped. */
  fields: Record<string, string>;
}

/**
 * Find the position of the matching closing brace, respecting nesting.
 * Starts scanning from `from` (exclusive — assumes char at `from` is already '{').
 */
function matchingBrace(src: string, from: number): number {
  let depth = 1;
  let i = from + 1;
  while (i < src.length && depth > 0) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') depth--;
    i++;
  }
  return depth === 0 ? i - 1 : -1;
}

/**
 * Parse a BibTeX string into an array of entries.
 * Comments (`% ...`) and `@string` / `@preamble` directives are ignored.
 */
export function parseBibtex(src: string): BibEntry[] {
  const entries: BibEntry[] = [];

  // Remove line comments, while preserving escaped percent signs in BibTeX values.
  const cleaned = src
    .split('\n')
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] !== '%') continue;
        let backslashes = 0;
        for (let j = i - 1; j >= 0 && line[j] === '\\'; j--) backslashes++;
        if (backslashes % 2 === 0) return line.slice(0, i);
      }
      return line;
    })
    .join('\n');

  // Find all @type{ positions
  const entryPattern = /@(\w+)\s*\{/g;
  const matches = [...cleaned.matchAll(entryPattern)];

  for (const m of matches) {
    const type = m[1].toLowerCase();
    const openBrace = (m.index ?? 0) + m[0].length - 1;
    const closeBrace = matchingBrace(cleaned, openBrace);
    if (closeBrace === -1) continue;

    const body = cleaned.slice(openBrace + 1, closeBrace);

    // Skip @string and @preamble
    if (type === 'string' || type === 'preamble' || type === 'comment') continue;

    // Extract citation key (first token before the first comma)
    const keyMatch = body.match(/^\s*([\w:-]+)\s*,/);
    if (!keyMatch) {
      if (import.meta.env.DEV) {
        console.warn(
          `[atlas-folio] BibTeX: could not parse citation key in @${type} entry — skipped`,
        );
      }
      continue;
    }
    const key = keyMatch[1];
    const fieldsStr = body.slice(keyMatch[0].length);

    const fields: Record<string, string> = {};
    let pos = 0;

    while (pos < fieldsStr.length) {
      // Skip whitespace and commas
      while (pos < fieldsStr.length && /[\s,]/.test(fieldsStr[pos])) pos++;
      if (pos >= fieldsStr.length) break;

      // Field name
      const nameMatch = fieldsStr.slice(pos).match(/^([\w-]+)\s*=/);
      if (!nameMatch) break;
      const fieldName = nameMatch[1].toLowerCase();
      pos += nameMatch[0].length;

      // Skip whitespace
      while (pos < fieldsStr.length && /\s/.test(fieldsStr[pos])) pos++;

      // Field value — braces, quotes, or bare number
      let value: string;
      if (fieldsStr[pos] === '{') {
        const end = matchingBrace(fieldsStr, pos);
        if (end === -1) break;
        value = fieldsStr.slice(pos + 1, end);
        pos = end + 1;
      } else if (fieldsStr[pos] === '"') {
        const end = fieldsStr.indexOf('"', pos + 1);
        if (end === -1) break;
        value = fieldsStr.slice(pos + 1, end);
        pos = end + 1;
      } else {
        // Bare value (number or macro)
        const bareMatch = fieldsStr.slice(pos).match(/^([^,}\s]+)/);
        if (!bareMatch) break;
        value = bareMatch[1];
        pos += bareMatch[0].length;
      }

      value = value.trim();
      // `%` must be escaped in the file (it starts a comment), but a link needs it back.
      if (/^https?:\/\//.test(value)) value = value.replace(/\\%/g, '%');
      fields[fieldName] = value;
    }

    entries.push({ type, key, fields });
  }

  return entries;
}

// ─── Field accessors ──────────────────────────────────────────────────────────

/** Get the publication year as a number. */
export function getYear(entry: BibEntry): number {
  const year = entry.fields.year ?? entry.fields.date?.match(/^(\d{4})(?:-|$)/)?.[1];
  return parseInt(year ?? '0', 10);
}

/**
 * Get a zero-padded date sort key (YYYYMMDD or YYYYMM) from the entry's `date`
 * field, e.g. "2026-06" → "202606", "2026-12-02" → "20261202".
 * Returns '' when no parseable date is available, so entries without a date
 * fall back to their original order in the bib file.
 */
export function getDateSortKey(entry: BibEntry): string {
  const m = (entry.fields.date ?? '').match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?/);
  if (!m) return '';
  const [, year, month, day] = m;
  return `${year}${(month ?? '').padStart(2, '0')}${(day ?? '').padStart(2, '0')}`;
}

/** Sort entries newest first: by year, then by `date`. Undated ones keep their order in the file. */
export function sortByDate(entries: BibEntry[]): BibEntry[] {
  return [...entries].sort((a, b) => {
    const yearCmp = getYear(b) - getYear(a);
    if (yearCmp !== 0) return yearCmp;

    const dateA = getDateSortKey(a);
    const dateB = getDateSortKey(b);
    if (dateA && dateB) return dateB.localeCompare(dateA);
    if (dateA) return -1;
    return dateB ? 1 : 0;
  });
}

/** Get formatted authors string: "First Last, First Last, ..." */
export function getAuthors(entry: BibEntry): string {
  return formatNameList(entry.fields.author ?? '');
}

/**
 * Thesis examiners from the display-only `examiners` field, in the same
 * BibTeX name-list format as `author` ("Last, First and Last, First").
 */
export function getExaminers(entry: BibEntry): string {
  return formatNameList(entry.fields.examiners ?? '');
}

/** BibTeX name list ("Last, First and ...") → display string ("First Last, ..."). */
function formatNameList(raw: string): string {
  if (!raw) return '';
  return raw
    .split(/\s+and\s+/i)
    .map((a) => {
      const trimmed = a.trim();
      // "Last, First" → "First Last"
      if (trimmed.includes(',')) {
        const [last, first] = trimmed.split(',').map((s) => s.trim());
        return `${first} ${last}`.trim();
      }
      return trimmed;
    })
    .join(', ');
}

/**
 * Strip LaTeX braces and convert BibTeX's ASCII dash conventions (`---`/`--`)
 * to real em/en dashes for display. Raw BibTeX legitimately uses `--` for
 * en dashes (e.g. page ranges, "AI--Physical") — that's correct in the
 * copyable citation block (getCleanBibtex), but reads as a literal double
 * hyphen when rendered as page text, so display-only getters clean it up.
 * Escaped characters (`89\%`) lose their backslash for the same reason.
 */
function cleanBibText(value: string): string {
  return value
    .replace(/[{}]/g, '')
    .replace(/\\([%&_#$])/g, '$1')
    .replace(/---/g, '—')
    .replace(/--/g, '–');
}

/** Get the venue: journal, book, school or institution, publisher, or howpublished. */
export function getVenue(entry: BibEntry): string {
  const raw =
    entry.fields.journal ??
    entry.fields.booktitle ??
    entry.fields.school ??
    entry.fields.institution ??
    entry.fields.publisher ??
    entry.fields.howpublished ??
    '';
  return cleanBibText(raw);
}

/** Get title with LaTeX braces stripped (e.g. {Word} → Word) and -- converted to an en dash. */
export function getTitle(entry: BibEntry): string {
  return cleanBibText(entry.fields.title ?? '');
}

/** Get the abstract, cleaned for display. Empty when the entry has none. */
export function getAbstract(entry: BibEntry): string {
  return cleanBibText(entry.fields.abstract ?? '');
}

/**
 * DOI to look up citation counts with: the paper's own, or else the one arXiv registers
 * for its preprint. Only for counts; the paper itself is never shown with the arXiv DOI.
 */
export function getCitationDoi(entry: BibEntry): string {
  const { doi, arxiv } = entry.fields;
  if (doi) return doi;
  return arxiv ? `10.48550/arXiv.${arxiv.replace(/^arxiv:/i, '').replace(/v\d+$/, '')}` : '';
}

/** Get a boolean custom field (returns true if value is 'true'). */
export function getBoolField(entry: BibEntry, field: string): boolean {
  return entry.fields[field]?.toLowerCase() === 'true';
}

/** Topics from the display-only `topics` field, a comma-separated list. */
export function getTopics(entry: BibEntry): string[] {
  return (entry.fields.topics ?? '')
    .split(',')
    .map((topic) => topic.trim())
    .filter(Boolean);
}

const KINDS: Record<string, string> = {
  article: 'Journal',
  inproceedings: 'Conference',
  conference: 'Conference',
  proceedings: 'Conference',
  phdthesis: 'Thesis',
  mastersthesis: 'Thesis',
  thesis: 'Thesis',
  book: 'Book',
  inbook: 'Book',
  incollection: 'Book',
  techreport: 'Report',
  report: 'Report',
  dataset: 'Dataset',
};

/** What kind of publication this is, for the filter buttons: Journal, Conference, Thesis, Dataset… */
export function getKind(entry: BibEntry): string {
  return KINDS[entry.type] ?? (entry.fields.arxiv ? 'Preprint' : 'Other');
}

// ─── Clean BibTeX output ──────────────────────────────────────────────────────

/**
 * atlas-folio display-only fields that should be excluded from the copyable
 * BibTeX citation block. These are template metadata, not standard BibTeX.
 */
export const BIBTEX_INTERNAL_FIELDS = new Set([
  'abbr',
  'abstract',
  'additional_info',
  'altmetric',
  'annotation',
  'award',
  'award_name',
  'bibtex_show',
  'blog',
  'code',
  'dimensions',
  'examiners',
  'google_scholar_id',
  'html',
  'inspirehep_id',
  'pdf',
  'poster',
  'preview',
  'selected',
  'slides',
  'supp',
  'topics',
  'video',
  'website',
]);

/**
 * Build a clean BibTeX citation string with atlas-folio internal fields removed.
 * Use this whenever displaying or copying citations to end users.
 */
/**
 * Basic citation style formatters.
 * These provide simple approximations of common styles using only BibEntry data.
 */
export const CitationStyles = {
  APA: (entry: BibEntry) => {
    const authors = getAuthors(entry);
    const year = getYear(entry);
    const title = getTitle(entry);
    const venue = getVenue(entry);
    return `${authors} (${year}). ${title}. ${venue}.`;
  },
  MLA: (entry: BibEntry) => {
    const authors = getAuthors(entry);
    const title = `"${getTitle(entry)}"`;
    const venue = getVenue(entry);
    const year = getYear(entry);
    return `${authors}. ${title}. ${venue}, ${year}.`;
  },
};

export function getCleanBibtex(entry: BibEntry): string {
  const fields = Object.entries(entry.fields)
    .filter(([k]) => !BIBTEX_INTERNAL_FIELDS.has(k))
    .map(([k, v]) => `  ${k} = {${v}}`)
    .join(',\n');
  return `@${entry.type}{${entry.key},\n${fields}\n}`;
}
