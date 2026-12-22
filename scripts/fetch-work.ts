import { type CslWork, doiUrl, type PublicationId } from '../src/utils/new-publication.ts';

const TIMEOUT_MS = 20_000;

/** Get a paper's metadata from doi.org, which covers Crossref, DataCite and arXiv. */
export async function fetchWork(id: PublicationId): Promise<CslWork> {
  const res = await fetch(doiUrl(id.doi), {
    headers: { Accept: 'application/vnd.citationstyles.csl+json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) throw new Error(`doi.org doesn't know ${id.doi}. Check for a typo.`);
  if (!res.ok)
    throw new Error(`doi.org answered HTTP ${res.status} for ${id.doi}. Try again later.`);
  return (await res.json()) as CslWork;
}
