import { CountBadge, formatCount } from './CountBadge';

interface Props {
  /** Google Scholar user ID from site.socials.scholar_userid. */
  scholarUserId: string;
  /** Per-paper Scholar ID from the BibTeX google_scholar_id field. */
  googleScholarId: string;
  /** Pre-fetched OpenAlex citation count from citations.yml (optional). */
  count?: number;
}

/**
 * Citation badge linking to the paper on the author's Google Scholar profile. The count
 * comes from OpenAlex, so the badge doesn't present it as a Scholar number.
 */
export function GoogleScholarBadge({ scholarUserId, googleScholarId, count }: Props) {
  if (!scholarUserId || !googleScholarId) return null;

  return (
    <CountBadge
      href={`https://scholar.google.com/citations?view_op=view_citation&hl=en&user=${scholarUserId}&citation_for_view=${scholarUserId}:${googleScholarId}`}
      name={count !== undefined ? 'Cited by' : 'Scholar'}
      value={count !== undefined ? formatCount(count) : 'view'}
      title={
        count !== undefined
          ? `Cited by ${count} (source: OpenAlex). Opens Google Scholar.`
          : 'View on Google Scholar'
      }
    />
  );
}
