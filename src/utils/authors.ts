/**
 * Author name processing utilities for publication lists.
 *
 * Supports co-author URL linking via coauthors.yml and self-identification
 * by last name match.
 */

export interface AuthorLink {
  /** Display name exactly as it appears in the author list. */
  name: string;
  /** Profile URL from coauthors.yml, if matched. */
  url?: string;
  /** True when the last name matches the site owner's configured last name. */
  isSelf: boolean;
}

/** One entry in coauthors.yml (keyed by last name). */
export interface CoauthorEntry {
  /** Author's personal or lab website URL. */
  url?: string;
  /** Google Scholar user ID. */
  scholar?: string;
  /** ORCID iD. */
  orcid?: string;
}

/** Parsed structure of src/data/coauthors.yml. */
export type CoauthorMap = Record<string, CoauthorEntry>;

/** Strip Unicode combining diacritics and lowercase a string for comparison. */
function normalizeForMatch(str: string): string {
  return str
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .trim();
}

/**
 * Annotate a list of author name strings with profile URLs and self-identification.
 *
 * Looks up each author's last name in coauthors.yml for a profile URL.
 * Matching is case- and accent-insensitive.
 *
 * @param authorList      Names in "First Last" format (output of getAuthors()).
 * @param coauthors       Parsed coauthors.yml data.
 * @param authorLastName  Site owner's last name for self-identification.
 */
export function linkAuthors(
  authorList: string[],
  coauthors: CoauthorMap,
  authorLastName: string,
): AuthorLink[] {
  const normOwner = normalizeForMatch(authorLastName);
  return authorList.map((author) => {
    const parts = author.trim().split(/\s+/);
    if (parts.length === 0) return { name: author, isSelf: false };

    const last = parts[parts.length - 1];
    const normLast = normalizeForMatch(last);

    const isSelf = normOwner !== '' && normLast === normOwner;

    // Find coauthor entry: exact key first, then accent-normalized fallback
    const entry: CoauthorEntry | undefined =
      coauthors[last] ??
      Object.entries(coauthors).find(([k]) => normalizeForMatch(k) === normLast)?.[1];

    return { name: author, url: entry?.url, isSelf };
  });
}

/** Pluralized "and N more author(s)" suffix (with its own leading comma), or '' if nothing is hidden. */
export function moreAuthorsSuffix(hiddenCount: number): string {
  return hiddenCount > 0 ? `, and ${hiddenCount} more author${hiddenCount > 1 ? 's' : ''}` : '';
}

/**
 * Joins a possibly-truncated author list into display text: "A, B, C" when
 * everything fits within maxAuthorLimit, or "A, B, C, and 2 more authors"
 * when truncated. The visible names are never comma-joined with the "and N
 * more" suffix — the suffix supplies its own leading comma — so callers
 * (BibSearch.tsx renders each name as its own link/em, not this string
 * directly) must apply the same rule: no trailing separator after the last
 * *visible* item, regardless of whether the list was truncated.
 */
export function joinTruncatedAuthors(names: string[], maxAuthorLimit?: number): string {
  const visible = maxAuthorLimit ? names.slice(0, maxAuthorLimit) : names;
  const hiddenCount = names.length - visible.length;
  return visible.join(', ') + moreAuthorsSuffix(hiddenCount);
}
