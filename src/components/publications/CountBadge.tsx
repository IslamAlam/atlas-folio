interface Props {
  href: string;
  /** Source name on the left half, e.g. "Cited by". */
  name: string;
  /** Text on the right half: a formatted count, or a short fallback. */
  value: string;
  /** Full text for screen readers, e.g. "InspireHEP: 12 citations". */
  title: string;
}

export function formatCount(n: number): string {
  return n >= 1000 ? `${Math.round(n / 100) / 10}K` : String(n);
}

/** Two-part badge in the same size as the Altmetric and Dimensions widgets (see `.badges`). */
export function CountBadge({ href, name, value, title }: Props) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="count-badge"
      aria-label={title}
      title={title}
    >
      <span className="count-badge-name">{name}</span>
      <span className="count-badge-value">{value}</span>
    </a>
  );
}
