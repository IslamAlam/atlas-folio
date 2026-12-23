import { useEffect, useState } from 'react';

import { CountBadge, formatCount } from './CountBadge';

interface Props {
  /** InspireHEP literature record ID from the BibTeX inspirehep_id field. */
  inspirehepId: string;
}

/**
 * Fetches the citation count from the public InspireHEP REST API.
 * Renders nothing on fetch failure.
 */
export function InspireHEPBadge({ inspirehepId }: Props) {
  const [count, setCount] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!inspirehepId) return;
    fetch(`https://inspirehep.net/api/literature/${inspirehepId}?fields=citation_count`)
      .then((r) => {
        if (!r.ok) throw new Error('fetch failed');
        return r.json() as Promise<{ metadata?: { citation_count?: number } }>;
      })
      .then((data) => {
        const c = data?.metadata?.citation_count;
        if (typeof c === 'number') setCount(c);
        setDone(true);
      })
      .catch(() => setDone(true));
  }, [inspirehepId]);

  if (!done || count === null || !inspirehepId) return null;

  return (
    <CountBadge
      href={`https://inspirehep.net/literature/${inspirehepId}`}
      name="Inspire"
      value={formatCount(count)}
      title={`InspireHEP: ${count} citations`}
    />
  );
}
