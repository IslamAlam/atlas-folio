import { useEffect } from 'react';

interface Props {
  doi?: string;
  arxiv?: string;
  /** Explicit Altmetric ID — overrides DOI/arXiv lookup when provided. */
  altmetricId?: string;
  showAltmetric?: boolean;
  showDimensions?: boolean;
}

/**
 * Renders Altmetric and Dimensions badge placeholder elements.
 *
 * The external widget scripts (loaded on the publications page) scan for these
 * elements and populate them. After React hydration the scripts may need to
 * re-scan, so we trigger their reinit functions in a useEffect.
 */
export function BadgeSet({ doi, arxiv, altmetricId, showAltmetric, showDimensions }: Props) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const w = window as unknown as {
      Altmetric?: { init?: () => void };
      __dimensions_embed?: { addBadges?: () => void };
    };

    // The Altmetric and Dimensions widget scripts auto-scan the DOM on load,
    // but React may render the badge placeholders only after that. Poll for
    // each script to become available, then ask it once to fill new placeholders.
    let altmetricPending = !!showAltmetric;
    let dimensionsPending = !!showDimensions;
    let attempts = 0;
    const maxAttempts = 15; // poll for up to ~7.5 seconds
    const interval = setInterval(() => {
      attempts += 1;

      if (altmetricPending && w.Altmetric) {
        w.Altmetric.init?.();
        altmetricPending = false;
      }

      if (dimensionsPending && w.__dimensions_embed?.addBadges) {
        w.__dimensions_embed.addBadges();
        dimensionsPending = false;
      }

      if ((!altmetricPending && !dimensionsPending) || attempts >= maxAttempts) {
        clearInterval(interval);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [doi, arxiv, altmetricId, showAltmetric, showDimensions]);

  const hasAltmetricSource = !!(altmetricId || doi || arxiv);
  if (!showAltmetric && !showDimensions) return null;

  return (
    <div
      className="badges"
      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}
    >
      {showAltmetric && hasAltmetricSource && (
        <>
          {altmetricId ? (
            <div
              className="altmetric-embed"
              data-badge-type="2"
              data-badge-popover="right"
              data-hide-no-mentions="true"
              data-altmetric-id={altmetricId}
            />
          ) : doi ? (
            <div
              className="altmetric-embed"
              data-badge-type="2"
              data-badge-popover="right"
              data-hide-no-mentions="true"
              data-doi={doi}
            />
          ) : (
            <div
              className="altmetric-embed"
              data-badge-type="2"
              data-badge-popover="right"
              data-hide-no-mentions="true"
              data-arxiv-id={arxiv}
            />
          )}
        </>
      )}
      {showDimensions && doi && (
        <span
          className="__dimensions_badge_embed__"
          data-doi={doi}
          data-hide-zero-citations="true"
          data-style="small_rectangle"
          // The widget may fill this element before React hydrates; leave its content alone.
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: '' }}
        />
      )}
    </div>
  );
}
