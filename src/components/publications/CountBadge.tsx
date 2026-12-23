interface Props {
  href: string;
  /** Source name on the left half, e.g. "Scholar". */
  name: string;
  /** Text on the right half: a formatted count, or a short fallback. */
  value: string;
  /** Full text for screen readers, e.g. "Google Scholar: 12 citations". */
  title: string;
  /** Path of a 24×24 icon shown before the name. */
  iconPath?: string;
}

export function formatCount(n: number): string {
  return n >= 1000 ? `${Math.round(n / 100) / 10}K` : String(n);
}

/** Two-part badge in the same size as the Altmetric and Dimensions widgets (see `.badges`). */
export function CountBadge({ href, name, value, title, iconPath }: Props) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="count-badge"
      aria-label={title}
      title={title}
    >
      <span className="count-badge-name">
        {iconPath && (
          <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
            <path fill="currentColor" d={iconPath} />
          </svg>
        )}
        {name}
      </span>
      <span className="count-badge-value">{value}</span>
    </a>
  );
}
