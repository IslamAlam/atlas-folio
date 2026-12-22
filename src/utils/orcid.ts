/**
 * Reads an ORCID record for `yarn import:orcid` (scripts/import-orcid.ts).
 *
 * Everything here is pure (no network or file access) so it can be unit-tested.
 */
import type { BibEntry } from './bibtex.ts';
import { findDuplicate, parsePublicationId, type PublicationId } from './new-publication.ts';

/** The parts of ORCID's `/works` response that we read. */
export interface OrcidWorks {
  group?: {
    'work-summary'?: {
      title?: { title?: { value?: string } | null } | null;
      'publication-date'?: { year?: { value?: string } | null } | null;
      'external-ids'?: {
        'external-id'?: {
          'external-id-type'?: string;
          'external-id-value'?: string;
          'external-id-relationship'?: string;
        }[];
      } | null;
    }[];
  }[];
}

export interface OrcidWork {
  title: string;
  year: string;
  /** Missing when the record has neither a DOI nor an arXiv ID for the work. */
  id?: PublicationId;
}

/** Read an ORCID iD, bare or inside a URL. Returns null when its check digit is wrong. */
export function parseOrcid(input: string): string | null {
  const match = /^(?:https?:\/\/(?:www\.)?orcid\.org\/)?((?:\d{4}-){3}\d{3}[\dX])\/?$/i.exec(
    input.trim(),
  );
  if (!match) return null;
  const orcid = match[1].toUpperCase();
  const digits = orcid.replace(/-/g, '');
  let total = 0;
  for (const digit of digits.slice(0, -1)) total = (total + Number(digit)) * 2;
  const check = (12 - (total % 11)) % 11;
  return digits.at(-1) === (check === 10 ? 'X' : String(check)) ? orcid : null;
}

/** The same title typed two ways compares equal: only letters and digits count. */
const titleKey = (title: string): string =>
  title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The title to save. DOI records sometimes have odd capitals or no subtitle, so the ORCID title wins
 * when it is the same title or a longer one, unless it is all in capitals.
 */
export function pickTitle(orcidTitle: string, doiTitle: string): string {
  const key = titleKey(doiTitle);
  const shouting = orcidTitle === orcidTitle.toUpperCase();
  return key && !shouting && titleKey(orcidTitle).startsWith(key) ? orcidTitle : doiTitle;
}

const isPreprint = (id: PublicationId | undefined): boolean => id?.arxiv !== undefined;

/** One work per title. A preprint and its published version become the published one, with both IDs. */
export function readWorks(record: OrcidWorks): OrcidWork[] {
  const works = new Map<string, OrcidWork>();
  for (const group of record.group ?? []) {
    const summaries = group['work-summary'] ?? [];
    const title = summaries.find((s) => s.title?.title?.value)?.title?.title?.value?.trim();
    if (!title) continue;

    const ids = summaries
      .flatMap((s) => s['external-ids']?.['external-id'] ?? [])
      // "part-of" is the DOI of the book or proceedings, not of this work.
      .filter((e) => e['external-id-relationship']?.toLowerCase() === 'self')
      .filter((e) => ['doi', 'arxiv'].includes(e['external-id-type']?.toLowerCase() ?? ''))
      .flatMap((e) => parsePublicationId(e['external-id-value'] ?? '') ?? []);
    const published = ids.find((id) => !isPreprint(id));
    const preprint = ids.find(isPreprint);

    const key = titleKey(title);
    const earlier = works.get(key);
    const doi = published?.doi ?? (isPreprint(earlier?.id) ? undefined : earlier?.id?.doi);
    const arxiv = preprint?.arxiv ?? earlier?.id?.arxiv;
    const id = doi ? { doi, arxiv } : (preprint ?? earlier?.id);
    const year =
      summaries.find((s) => s['publication-date']?.year?.value)?.['publication-date']?.year
        ?.value ?? '';
    // With two versions, the published one's year wins.
    works.set(key, {
      title: published || !earlier ? title : earlier.title,
      year: (published && year) || earlier?.year || year,
      id,
    });
  }
  return [...works.values()];
}

/** Split works into those papers.bib already has, those to add (oldest first) and those without an ID. */
export function planImport(
  works: OrcidWork[],
  entries: BibEntry[],
): { known: OrcidWork[]; toAdd: (OrcidWork & { id: PublicationId })[]; noId: OrcidWork[] } {
  const titles = new Set(entries.map((e) => titleKey(e.fields.title ?? '')));
  const known: OrcidWork[] = [];
  const toAdd: (OrcidWork & { id: PublicationId })[] = [];
  const noId: OrcidWork[] = [];
  for (const work of works) {
    if (titles.has(titleKey(work.title)) || (work.id && findDuplicate(work.id, entries))) {
      known.push(work);
    } else if (work.id) {
      toAdd.push({ ...work, id: work.id });
    } else {
      noId.push(work);
    }
  }
  // New entries go above the first of their type, so adding the oldest first leaves the newest on top.
  toAdd.sort((a, b) => a.year.localeCompare(b.year));
  return { known, toAdd, noId };
}
