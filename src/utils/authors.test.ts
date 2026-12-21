import { describe, expect, it } from 'vitest';

import type { CoauthorMap } from './authors';
import { joinTruncatedAuthors, linkAuthors, moreAuthorsSuffix } from './authors';

const coauthors: CoauthorMap = {
  Podolsky: { url: 'https://example.com/podolsky', scholar: 'abc123' },
  Rosen: { url: 'https://example.com/rosen' },
  Müller: { url: 'https://example.com/muller' },
};

describe('linkAuthors', () => {
  it('returns empty array for empty input', () => {
    expect(linkAuthors([], coauthors, 'Einstein')).toEqual([]);
  });

  it('marks self by last name match (case-insensitive)', () => {
    const result = linkAuthors(['Albert Einstein'], coauthors, 'Einstein');
    expect(result[0].isSelf).toBe(true);
    expect(result[0].url).toBeUndefined();
  });

  it('marks self with different casing', () => {
    const result = linkAuthors(['Albert EINSTEIN'], coauthors, 'einstein');
    expect(result[0].isSelf).toBe(true);
  });

  it('does not mark self when authorLastName is empty', () => {
    const result = linkAuthors(['Albert Einstein'], coauthors, '');
    expect(result[0].isSelf).toBe(false);
  });

  it('links coauthor URL by last name', () => {
    const result = linkAuthors(['Boris Podolsky'], coauthors, 'Einstein');
    expect(result[0].url).toBe('https://example.com/podolsky');
    expect(result[0].isSelf).toBe(false);
  });

  it('links coauthor URL with accent-normalized last name', () => {
    const result = linkAuthors(['Hans Muller'], coauthors, 'Einstein');
    expect(result[0].url).toBe('https://example.com/muller');
  });

  it('preserves original name display string', () => {
    const result = linkAuthors(['Nathan Rosen'], coauthors, 'Einstein');
    expect(result[0].name).toBe('Nathan Rosen');
  });

  it('handles multiple authors in one call', () => {
    const result = linkAuthors(
      ['Albert Einstein', 'Boris Podolsky', 'Nathan Rosen'],
      coauthors,
      'Einstein',
    );
    expect(result).toHaveLength(3);
    expect(result[0].isSelf).toBe(true);
    expect(result[1].url).toBe('https://example.com/podolsky');
    expect(result[2].url).toBe('https://example.com/rosen');
  });

  it('returns isSelf=false and url=undefined for unknown authors', () => {
    const result = linkAuthors(['Max Planck'], coauthors, 'Einstein');
    expect(result[0].isSelf).toBe(false);
    expect(result[0].url).toBeUndefined();
  });

  it('handles single-word name (no last name split)', () => {
    const result = linkAuthors(['Einstein'], coauthors, 'Einstein');
    expect(result[0].isSelf).toBe(true);
  });

  it('handles empty coauthors map', () => {
    const result = linkAuthors(['Albert Einstein', 'Boris Podolsky'], {}, 'Einstein');
    expect(result[0].isSelf).toBe(true);
    expect(result[0].url).toBeUndefined();
    expect(result[1].isSelf).toBe(false);
    expect(result[1].url).toBeUndefined();
  });
});

describe('moreAuthorsSuffix', () => {
  it('returns empty string for zero hidden', () => {
    expect(moreAuthorsSuffix(0)).toBe('');
  });

  it('singular for exactly one hidden', () => {
    expect(moreAuthorsSuffix(1)).toBe(', and 1 more author');
  });

  it('plural for more than one hidden', () => {
    expect(moreAuthorsSuffix(5)).toBe(', and 5 more authors');
  });
});

describe('joinTruncatedAuthors', () => {
  // Regression test for the reported bug: a truncated list rendered a
  // double comma — "A, B, C, , and 1 more author" — because the last
  // *visible* author kept its own trailing separator in addition to the
  // "and N more" suffix's leading comma.
  it('never emits a double comma when truncated (1 author, limit 3)', () => {
    const result = joinTruncatedAuthors(['Albert Einstein'], 3);
    expect(result).toBe('Albert Einstein');
    expect(result).not.toContain(', ,');
  });

  it('2 authors, no truncation needed (limit 3)', () => {
    const result = joinTruncatedAuthors(['Albert Einstein', 'Marcel Grossmann'], 3);
    expect(result).toBe('Albert Einstein, Marcel Grossmann');
    expect(result).not.toContain(', ,');
  });

  it('3 authors, exactly at the limit — no truncation', () => {
    const result = joinTruncatedAuthors(['Albert Einstein', 'Marcel Grossmann', 'Mileva Marić'], 3);
    expect(result).toBe('Albert Einstein, Marcel Grossmann, Mileva Marić');
    expect(result).not.toContain(', ,');
  });

  it('4 authors, truncated to 3 — the exact reported bug scenario', () => {
    const result = joinTruncatedAuthors(
      ['Albert Einstein', 'Marcel Grossmann', 'Mileva Marić', 'Michele Besso'],
      3,
    );
    expect(result).toBe('Albert Einstein, Marcel Grossmann, Mileva Marić, and 1 more author');
    expect(result).not.toContain(', ,');
  });

  it('8 authors, truncated to 3 — plural suffix', () => {
    const result = joinTruncatedAuthors(
      [
        'L. M. Albrecht',
        'N. Basargin',
        'Albert Einstein',
        'A. Fourth',
        'B. Fifth',
        'C. Sixth',
        'D. Seventh',
        'E. Eighth',
      ],
      3,
    );
    expect(result).toBe('L. M. Albrecht, N. Basargin, Albert Einstein, and 5 more authors');
    expect(result).not.toContain(', ,');
  });

  it('no maxAuthorLimit shows every author, unsuffixed', () => {
    const names = ['A', 'B', 'C', 'D'];
    expect(joinTruncatedAuthors(names)).toBe('A, B, C, D');
  });
});
