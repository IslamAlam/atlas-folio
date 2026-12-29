/** Citation counts from OpenAlex, used by scripts/update-citations.ts. */

/** A count, `missing` when OpenAlex doesn't list the paper, or `error` when the lookup failed. */
export type CitationResult = number | 'missing' | 'error';

/** Waits (ms) before each retry of a failed lookup. */
const RETRY_DELAYS_MS = [5_000, 20_000];
const TIMEOUT_MS = 30_000;

/** Look up a paper's citation count by DOI. Retries network errors, rate limits and server errors. */
export async function fetchCitationCount(
  doi: string,
  userAgent: string,
  retryDelays: readonly number[] = RETRY_DELAYS_MS,
): Promise<CitationResult> {
  const work = encodeURIComponent(`https://doi.org/${doi}`);
  const url = `https://api.openalex.org/works/${work}?select=cited_by_count`;

  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': userAgent },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 404) return 'missing';
      if (res.ok) {
        const { cited_by_count: count } = (await res.json()) as { cited_by_count?: unknown };
        if (typeof count === 'number' && Number.isInteger(count) && count >= 0) return count;
        console.warn(`  ⚠ OpenAlex sent no citation count for DOI ${doi}`);
        return 'error';
      }
      console.warn(`  ⚠ OpenAlex returned HTTP ${res.status} for DOI ${doi}`);
      if (res.status !== 429 && res.status < 500) return 'error';
    } catch (err) {
      console.warn(`  ⚠ Network error for DOI ${doi}:`, err);
    }
    const delay = retryDelays[attempt];
    if (delay === undefined) return 'error';
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

export interface CitationLookup {
  /** BibTeX citation key, used in the messages. */
  key: string;
  /** `google_scholar_id`, the key in citations.yml. */
  id: string;
  result: CitationResult;
}

export interface CitationUpdate {
  counts: Record<string, number>;
  /** One line per count that changed. */
  changes: string[];
  /** One line per result that a person should check before it is published. */
  problems: string[];
}

/**
 * Apply lookup results to the stored counts. A failed lookup keeps the stored count. A count that
 * falls to zero is applied, but reported as a problem because it usually means bad data.
 */
export function applyCitationResults(
  stored: Readonly<Record<string, number>>,
  lookups: readonly CitationLookup[],
): CitationUpdate {
  const counts = { ...stored };
  const changes: string[] = [];
  const problems: string[] = [];

  for (const { key, id, result } of lookups) {
    const old = stored[id];
    if (result === 'error') {
      problems.push(`\`${key}\`: the count could not be fetched (kept ${old ?? 'no count'})`);
    } else if (result === 'missing') {
      // Normal for a paper that never had a count, e.g. one that is too new for OpenAlex
      if (old) problems.push(`\`${key}\`: no longer found in OpenAlex (kept ${old})`);
    } else {
      if (result === 0 && old) problems.push(`\`${key}\`: dropped from ${old} to 0`);
      if (result !== old) changes.push(`\`${key}\`: ${old ?? 'no count'} → ${result}`);
      counts[id] = result;
    }
  }

  return { counts, changes, problems };
}
