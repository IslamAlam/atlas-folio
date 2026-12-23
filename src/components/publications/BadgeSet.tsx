import { useEffect } from 'react';

import type { BadgeIcon } from '../../utils/scholar-icon';
import { GoogleScholarBadge } from './GoogleScholarBadge';
import { InspireHEPBadge } from './InspireHEPBadge';

interface Props {
  doi?: string;
  arxiv?: string;
  /** DOI Dimensions counts citations for: the paper's own or its arXiv preprint's. */
  citationDoi?: string;
  /** Explicit Altmetric ID — overrides DOI/arXiv lookup when provided. */
  altmetricId?: string;
  scholarUserId?: string;
  googleScholarId?: string;
  /** OpenAlex citation count from citations.yml. */
  scholarCount?: number;
  scholarIcon?: BadgeIcon;
  inspirehepId?: string;
  showGoogleScholar?: boolean;
  showAltmetric?: boolean;
  showDimensions?: boolean;
  showInspireHEP?: boolean;
}

interface WidgetWindow {
  Altmetric?: { init?: () => void };
  __dimensions_embed?: { addBadges?: () => void };
}

const POLL_MS = 500;
const MAX_ATTEMPTS = 15; // give up after ~7.5 seconds
const waiting = { altmetric: false, dimensions: false };
let timer: ReturnType<typeof setInterval> | undefined;

/**
 * Ask the external widget scripts to fill new placeholders. They scan the page when
 * they load, but React may render placeholders only after that, so poll until each
 * script is there. One poll serves every paper on the page: a scan covers all
 * placeholders, and each Dimensions scan requests every badge's count again.
 */
function scanForWidgets(altmetric: boolean, dimensions: boolean) {
  waiting.altmetric ||= altmetric;
  waiting.dimensions ||= dimensions;
  clearInterval(timer);
  let attempts = 0;
  timer = setInterval(() => {
    attempts += 1;
    const w = window as unknown as WidgetWindow;

    if (waiting.altmetric && w.Altmetric) {
      w.Altmetric.init?.();
      waiting.altmetric = false;
    }
    if (waiting.dimensions && w.__dimensions_embed?.addBadges) {
      w.__dimensions_embed.addBadges();
      waiting.dimensions = false;
    }

    if ((!waiting.altmetric && !waiting.dimensions) || attempts >= MAX_ATTEMPTS) {
      clearInterval(timer);
      waiting.altmetric = waiting.dimensions = false;
    }
  }, POLL_MS);
}

/**
 * The row of metric badges for one paper: Google Scholar, Altmetric, Dimensions,
 * InspireHEP. All share one size, set under `.badges` in global.css; the widget
 * styles picked here (Altmetric type 1, Dimensions large_rectangle) are the ones
 * closest to it. Altmetric and Dimensions hide themselves when they have nothing to count.
 */
export function BadgeSet({
  doi,
  arxiv,
  citationDoi,
  altmetricId,
  scholarUserId,
  googleScholarId,
  scholarCount,
  scholarIcon,
  inspirehepId,
  showGoogleScholar,
  showAltmetric,
  showDimensions,
  showInspireHEP,
}: Props) {
  const altmetric = !!showAltmetric && !!(altmetricId || doi || arxiv);
  const dimensions = !!showDimensions && !!citationDoi;

  useEffect(() => {
    if (altmetric || dimensions) scanForWidgets(altmetric, dimensions);
  }, [altmetric, dimensions]);

  const altmetricSource = altmetricId
    ? { 'data-altmetric-id': altmetricId }
    : doi
      ? { 'data-doi': doi }
      : { 'data-arxiv-id': arxiv };

  return (
    <div className="badges">
      {showGoogleScholar && scholarUserId && googleScholarId && (
        <GoogleScholarBadge
          scholarUserId={scholarUserId}
          googleScholarId={googleScholarId}
          count={scholarCount}
          icon={scholarIcon}
        />
      )}
      {/* The widgets may fill their element before React hydrates; leave the content alone. */}
      {altmetric && (
        <div
          className="altmetric-embed"
          data-badge-type="1"
          data-badge-popover="right"
          data-hide-no-mentions="true"
          {...altmetricSource}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: '' }}
        />
      )}
      {dimensions && (
        <span
          className="__dimensions_badge_embed__"
          data-doi={citationDoi}
          data-hide-zero-citations="true"
          data-style="large_rectangle"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: '' }}
        />
      )}
      {showInspireHEP && inspirehepId && <InspireHEPBadge inspirehepId={inspirehepId} />}
    </div>
  );
}
