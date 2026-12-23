import { CountBadge, formatCount } from './CountBadge';

interface Props {
  /** Google Scholar user ID from site.socials.scholar_userid. */
  scholarUserId: string;
  /** Per-paper Scholar ID from the BibTeX google_scholar_id field. */
  googleScholarId: string;
  /** Pre-fetched OpenAlex citation count from citations.yml (optional). */
  count?: number;
}

const SCHOLAR_ICON =
  'M5.242 13.769 0 9.5 12 0l12 9.5-5.242 4.269C17.548 11.249 14.978 9.5 12 9.5c-2.977 0-5.548 1.748-6.758 4.269zM12 10a7 7 0 1 0 0 14 7 7 0 0 0 0-14z';

/** Google Scholar citation badge, linking to the paper on the author's profile. */
export function GoogleScholarBadge({ scholarUserId, googleScholarId, count }: Props) {
  if (!scholarUserId || !googleScholarId) return null;

  return (
    <CountBadge
      href={`https://scholar.google.com/citations?view_op=view_citation&hl=en&user=${scholarUserId}&citation_for_view=${scholarUserId}:${googleScholarId}`}
      name="Scholar"
      value={count !== undefined ? formatCount(count) : 'cite'}
      title={
        count !== undefined
          ? `${count} citations (OpenAlex), open in Google Scholar`
          : 'Google Scholar'
      }
      iconPath={SCHOLAR_ICON}
    />
  );
}
