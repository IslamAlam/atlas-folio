/**
 * Builds new papers.bib entries for `yarn new:pub` (scripts/new-publication.ts).
 *
 * Everything here is pure (no network or file access) so it can be unit-tested. The output
 * follows the conventions that src/data/content.test.ts enforces.
 */
import type { BibEntry } from './bibtex.ts';

/** The parts of a CSL-JSON record (what doi.org returns) that we read. */
export interface CslWork {
  type?: string;
  title?: string | string[];
  author?: { family?: string; given?: string; literal?: string; name?: string }[];
  issued?: { 'date-parts'?: (number | string | null)[][] };
  'container-title'?: string | string[];
  'container-title-short'?: string | string[];
  publisher?: string;
  volume?: string | number;
  issue?: string | number;
  page?: string;
  abstract?: string;
  /** Crossref only: where the DOI leads, e.g. the paper's IEEE Xplore page. */
  resource?: { primary?: { URL?: string } };
}

/** What the entry is built from, whether it came from doi.org or was typed in. */
export interface Publication {
  /** BibTeX entry type, e.g. article or inproceedings. */
  type: string;
  title: string;
  /** BibTeX name list: "Last, First and Last, First". */
  author: string;
  year: string;
  venue?: string;
  shortVenue?: string;
  volume?: string;
  number?: string;
  pages?: string;
  doi?: string;
  arxiv?: string;
  html?: string;
  abstract?: string;
  abbr?: string;
  selected?: boolean;
}

export type PublicationId = { doi: string; arxiv?: string };

function decodeLink(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value; // a stray % that isn't an escape
  }
}

/** Read a DOI or arXiv ID, bare or inside a URL. Returns null for anything else. */
export function parsePublicationId(input: string): PublicationId | null {
  const trimmed = input.trim();
  const link = /^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i.exec(trimmed);
  // Only links are percent-encoded; a bare DOI is taken literally.
  const text = link ? decodeLink(link[1]) : trimmed.replace(/^doi:\s*/i, '');
  const arxiv =
    /^(?:arxiv:|https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf)\/|10\.48550\/arxiv\.)?(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?\/?$/i.exec(
      text,
    );
  if (arxiv) return { doi: `10.48550/arXiv.${arxiv[1]}`, arxiv: arxiv[1] };
  return /^10\.\d{4,9}\/\S+$/.test(text) ? { doi: text } : null;
}

/** The doi.org link for a DOI, with characters like # and ? escaped. */
export const doiUrl = (doi: string): string =>
  `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`;

const first = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? '';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Drop the HTML/JATS markup publishers put in metadata, and collapse whitespace. */
function plainText(value: string): string {
  return value
    .replace(/<(?:jats:)?title>.*?<\/(?:jats:)?title>/gis, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, code: string) =>
      String.fromCodePoint(Number(/^x/i.test(code) ? `0${code}` : code)),
    )
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name])
    .replace(/\s+/g, ' ')
    .trim();
}

/** Drop Markdown badges and keep only the text of Markdown links, which Zenodo abstracts can have. */
const withoutMarkdownLinks = (value: string): string =>
  value.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

const CSL_TYPES: Record<string, string> = {
  'article-journal': 'article',
  'journal-article': 'article',
  'paper-conference': 'inproceedings',
  'proceedings-article': 'inproceedings',
  chapter: 'incollection',
  'book-chapter': 'incollection',
  book: 'book',
  monograph: 'book',
  thesis: 'phdthesis',
  dissertation: 'phdthesis',
  report: 'techreport',
  dataset: 'dataset',
};

/** The publisher's page for the paper, or the DOI link when the record doesn't name one. */
function landingPage(work: CslWork, id: PublicationId): string {
  const url = work.resource?.primary?.URL;
  return url && /^https:\/\/\S+$/.test(url) ? url : doiUrl(id.doi);
}

/** Convert a CSL-JSON record into a Publication. */
export function publicationFromCsl(work: CslWork, id: PublicationId): Publication {
  const type = id.arxiv ? 'misc' : (CSL_TYPES[work.type ?? ''] ?? 'misc');
  const author = (work.author ?? [])
    .map((a) => {
      if (a.family) return a.given ? `${a.family}, ${a.given}` : a.family;
      return a.literal ?? a.name ?? '';
    })
    .map(plainText)
    .filter(Boolean)
    .join(' and ');
  return {
    type,
    title: plainText(first(work.title)),
    author,
    year: String(work.issued?.['date-parts']?.[0]?.[0] ?? ''),
    venue: plainText(first(work['container-title']) || work.publisher || ''),
    shortVenue: plainText(first(work['container-title-short'])),
    volume: work.volume === undefined ? undefined : String(work.volume),
    number: work.issue === undefined ? undefined : String(work.issue),
    pages: work.page,
    doi: id.arxiv ? undefined : id.doi,
    arxiv: id.arxiv,
    html: id.arxiv ? undefined : landingPage(work, id),
    abstract: work.abstract ? plainText(withoutMarkdownLinks(work.abstract)) : undefined,
  };
}

/** Lowercase ASCII letters only, the way content.test.ts reads an author's last name. */
const asciiLetters = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

const STOP_WORDS = new Set(
  'a an and are as at by for from how in into is my of on or our over the to towards toward using via what with'.split(
    ' ',
  ),
);

/** First author's last name + year + first meaningful title word, unique among `taken`. */
export function makeKey(pub: Publication, taken: string[]): string {
  const lastName = asciiLetters(pub.author.split(/\s+and\s+/i)[0].split(',')[0]);
  const word = pub.title
    .split(/[^\p{L}\p{M}]+/u)
    .map(asciiLetters)
    .find((w) => w.length > 1 && !STOP_WORDS.has(w));
  const base = `${lastName}${pub.year}${word ?? ''}`;
  let key = base;
  for (let n = 2; taken.includes(key); n++) key = `${base}-${n}`;
  return key;
}

/** The field that holds the venue for each entry type. */
const VENUE_FIELD: Record<string, string> = {
  article: 'journal',
  inproceedings: 'booktitle',
  incollection: 'booktitle',
  phdthesis: 'school',
  mastersthesis: 'school',
  techreport: 'institution',
  book: 'publisher',
  dataset: 'publisher',
  misc: 'howpublished',
};

/**
 * Venue badge: the one already used for this venue in papers.bib, else an acronym in the
 * venue name ("... (EUSAR)" or "IGARSS 2024 ..."), else the publisher's short title.
 */
export function guessAbbr(pub: Publication, entries: BibEntry[]): string {
  if (pub.arxiv && !pub.doi) return 'arXiv';
  const venue = pub.venue ?? '';
  const field = VENUE_FIELD[pub.type];
  const known = entries.find(
    (e) => venue && e.fields.abbr && e.fields[field]?.toLowerCase() === venue.toLowerCase(),
  );
  if (known) return known.fields.abbr;
  const acronym =
    /\(([A-Z][A-Za-z]*[A-Z][A-Za-z]*)\)/.exec(venue) ?? /\b([A-Z]{3,})\s+\d{4}\b/.exec(venue);
  if (acronym && acronym[1] !== 'IEEE') return acronym[1];
  return pub.shortVenue || venue;
}

/** Make a value safe inside `{...}`: no stray braces, and no bare % (starts a comment). */
const escapeValue = (value: string): string =>
  value
    .replace(/[{}]/g, '')
    .replace(/(?<!\\)%/g, '\\%')
    .replace(/\s+/g, ' ')
    .trim();

/** Render the entry in the same layout as the rest of papers.bib. */
export function formatEntry(pub: Publication, entries: BibEntry[]): { key: string; text: string } {
  const key = makeKey(
    pub,
    entries.map((e) => e.key),
  );
  const fields: [string, string | undefined][] = [
    ['abbr', pub.abbr || guessAbbr(pub, entries)],
    ['title', pub.title],
    ['author', pub.author],
    [VENUE_FIELD[pub.type] ?? 'howpublished', pub.arxiv && !pub.doi ? undefined : pub.venue],
    ['volume', pub.volume],
    ['number', pub.number],
    ['pages', pub.pages?.replace(/\s*[-–—]+\s*/g, '--')],
    ['year', pub.year],
    ['doi', pub.doi],
    ['html', pub.html],
    ['arxiv', pub.arxiv],
    ['abstract', pub.abstract],
    ['selected', pub.selected ? 'true' : undefined],
    ['bibtex_show', 'true'],
    ['altmetric', pub.doi || pub.arxiv ? 'true' : undefined],
    ['dimensions', pub.doi || pub.arxiv ? 'true' : undefined],
  ];
  const lines = fields
    .map(([name, value]) => [name, escapeValue(value ?? '')])
    .filter(([, value]) => value)
    .map(([name, value]) => `  ${name.padEnd(11)} = {${value}}`);
  return { key, text: `@${pub.type}{${key},\n${lines.join(',\n')}\n}\n` };
}

/** The entry that already lists this paper (same DOI or arXiv ID), if any. */
export function findDuplicate(id: PublicationId, entries: BibEntry[]): BibEntry | undefined {
  return entries.find(
    (e) =>
      e.fields.doi?.toLowerCase() === id.doi.toLowerCase() ||
      (id.arxiv !== undefined && e.fields.arxiv?.replace(/v\d+$/, '') === id.arxiv),
  );
}

/** Put the entry above the first one of its type, so it lands in the right section. */
export function insertEntry(bib: string, text: string): string {
  const type = /^@(\w+)/.exec(text)?.[1] ?? '';
  const match = new RegExp(`^@${type}\\s*\\{`, 'im').exec(bib);
  if (!match) return `${bib.trimEnd()}\n\n${text}`;
  return `${bib.slice(0, match.index)}${text}\n${bib.slice(match.index)}`;
}
