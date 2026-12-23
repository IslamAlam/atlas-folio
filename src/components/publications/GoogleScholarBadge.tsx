import type { BadgeIcon } from '../../utils/scholar-icon';
import { CountBadge, formatCount } from './CountBadge';

interface Props {
  /** Google Scholar user ID from site.socials.scholar_userid. */
  scholarUserId: string;
  /** Per-paper Scholar ID from the BibTeX google_scholar_id field. */
  googleScholarId: string;
  /** Pre-fetched OpenAlex citation count from citations.yml (optional). */
  count?: number;
  /** Google Scholar icon from utils/scholar-icon.ts. */
  icon?: BadgeIcon;
}

/**
 * Badge linking to the paper on the author's Google Scholar profile. With citations it
 * reads "Cited by N": the count comes from OpenAlex, so it isn't presented as a Scholar
 * number. Without any it reads "Scholar cite".
 */
export function GoogleScholarBadge({ scholarUserId, googleScholarId, count, icon }: Props) {
  if (!scholarUserId || !googleScholarId) return null;

  return (
    <CountBadge
      href={`https://scholar.google.com/citations?view_op=view_citation&hl=en&user=${scholarUserId}&citation_for_view=${scholarUserId}:${googleScholarId}`}
      name={count ? 'Cited by' : 'Scholar'}
      value={count ? formatCount(count) : 'cite'}
      title={
        count
          ? `Cited by ${count} (source: OpenAlex). Opens Google Scholar.`
          : 'View on Google Scholar'
      }
      icon={icon}
    />
  );
}
