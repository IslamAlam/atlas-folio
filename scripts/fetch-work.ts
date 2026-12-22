import { setTimeout } from 'node:timers/promises';

import { type CslWork, doiUrl, type PublicationId } from '../src/utils/new-publication.ts';

const TIMEOUT_MS = 20_000;
/** How long to wait before each new try when the server is busy. */
const RETRY_SECONDS = [2, 5, 15];
const MAX_WAIT_SECONDS = 60;

/** Fetch, waiting and trying again while the server says it has too many requests. */
async function fetchPatiently(url: string, headers: Record<string, string>): Promise<Response> {
  for (const seconds of RETRY_SECONDS) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status !== 429 && res.status !== 503) return res;
    const asked = Number(res.headers.get('retry-after')) || 0;
    await setTimeout(Math.min(Math.max(asked, seconds), MAX_WAIT_SECONDS) * 1000);
  }
  return fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
}

/** Get a paper's metadata from doi.org, which covers Crossref, DataCite and arXiv. */
export async function fetchWork(id: PublicationId): Promise<CslWork> {
  const res = await fetchPatiently(doiUrl(id.doi), {
    Accept: 'application/vnd.citationstyles.csl+json',
  });
  if (res.status === 404) throw new Error(`doi.org doesn't know ${id.doi}. Check for a typo.`);
  if (!res.ok)
    throw new Error(`doi.org answered HTTP ${res.status} for ${id.doi}. Try again later.`);
  return (await res.json()) as CslWork;
}
