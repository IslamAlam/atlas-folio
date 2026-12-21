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

    const w = window as unknown as Record<string, unknown>;

    // The Altmetric and Dimensions widget scripts auto-scan the DOM on load,
    // but React renders the .altmetric-embed placeholders only after hydration.
    // Poll for the Altmetric global to become available, then re-scan so the
    // badge placeholders get populated.
    let attempts = 0;
    const maxAttempts = 15; // poll for up to ~7.5 seconds
    const interval = setInterval(() => {
      attempts += 1;

      if (showAltmetric && w['Altmetric']) {
        (w['Altmetric'] as { init?: () => void }).init?.();
      }

      if (showDimensions && typeof w['__dimensions_badge_reload'] === 'function') {
        (w['__dimensions_badge_reload'] as () => void)();
      }

      if (
        (!showAltmetric || w['Altmetric']) &&
        (!showDimensions || typeof w['__dimensions_badge_reload'] === 'function')
      ) {
        clearInterval(interval);
      } else if (attempts >= maxAttempts) {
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
          data-legend="hover-right"
          data-style="small_rectangle"
        />
      )}
    </div>
  );
}
