// @vitest-environment node
import { readFileSync } from 'node:fs';

import * as yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';

import {
  type Answers,
  cleanUrl,
  hideFromMenu,
  leadingComment,
  menuLabels,
  setSiteValues,
  siteValues,
  starterCv,
  usernameFrom,
} from './setup';

const answers: Answers = {
  name: "Jane O'Doe",
  email: 'jane@example.org',
  url: 'https://jane.example.org',
  jobTitle: 'Research Engineer',
  affiliation: 'R&D Lab',
  location: 'Oslo, Norway',
  researchSummary: 'I map "sea ice": from space.',
  github: 'jane',
  scholar: '',
  orcid: '',
  linkedin: '',
};

const source = `
export const site = {
  /** Keep me. */
  title: 'Old',
  socials: { email: 'old@example.com', orcid_id: '1' as string | undefined },
  navbar: {
    items: [
      { label: 'About', href: '/about/' },
      { label: 'Books', href: '/books/' },
      { label: 'More', children: [{ label: 'News', href: '/news/' }, { label: 'People', href: '/people/' }] },
    ] as NavItem[],
  },
} as const;
`;

describe('answers', () => {
  it('reads a site address, with or without https://', () => {
    expect(cleanUrl('https://jane-doe.org/')).toBe('https://jane-doe.org');
    expect(cleanUrl('jane-doe.org')).toBe('https://jane-doe.org');
    expect(cleanUrl('http://localhost:4321')).toBe('http://localhost:4321');
    for (const bad of [
      'jane',
      'https://jane.org/site',
      'ftp://jane.org',
      'jane@doe.org',
      'a b.org',
    ])
      expect(cleanUrl(bad)).toBeNull();
  });

  it('reads a username from a name, an @name or a profile link', () => {
    for (const input of [
      'jane-d',
      '@jane-d',
      'https://github.com/jane-d/',
      'github.com/jane-d?tab=x',
    ])
      expect(usernameFrom(input, 'github.com/')).toBe('jane-d');
    expect(
      usernameFrom(
        'https://scholar.google.com/citations?hl=en&user=qc6CJjYAAAAJ&sortby=x',
        'user=',
      ),
    ).toBe('qc6CJjYAAAAJ');
    for (const bad of ['jane d', 'https://example.org/jane', 'github.com/'])
      expect(usernameFrom(bad, 'github.com/')).toBeNull();
  });
});

describe('setSiteValues', () => {
  it('replaces values and keeps comments and types', () => {
    const result = setSiteValues(source, { title: "O'Doe", 'socials.orcid_id': undefined });
    expect(result).toContain("/** Keep me. */\n  title: 'O\\'Doe',");
    expect(result).toContain('orcid_id: undefined as string | undefined');
    expect(result).toContain("email: 'old@example.com'");
  });

  it('names a setting that does not exist', () => {
    expect(() => setSiteValues(source, { 'author.name': 'x' })).toThrow('author.name');
  });

  it('knows every setting it changes in the real site.ts', () => {
    const real = readFileSync('src/config/site.ts', 'utf8');
    expect(setSiteValues(real, siteValues(answers))).toContain("name: 'Jane O\\'Doe'");
  });
});

describe('menu', () => {
  it('lists pages, including those in dropdowns', () => {
    expect(menuLabels(source)).toEqual(['About', 'Books', 'News', 'People']);
  });

  it('hides pages and drops an empty dropdown', () => {
    expect(menuLabels(hideFromMenu(source, ['books', 'News']))).toEqual(['About', 'People']);
    const result = hideFromMenu(source, ['News', 'People']);
    expect(result).not.toContain('More');
    expect(menuLabels(result)).toEqual(['About', 'Books']);
  });
});

describe('siteValues', () => {
  it('escapes HTML in the fields that allow it, and switches off empty links', () => {
    const values = siteValues(answers);
    expect(values['author.subtitle']).toBe('Research Engineer &nbsp;·&nbsp; R&amp;D Lab');
    expect(values['author.affiliation']).toBe('R&D Lab');
    expect(values['socials.orcid_id']).toBeUndefined();
  });
});

describe('starter files', () => {
  it('writes a valid cv.yml', () => {
    expect(yaml.load(starterCv(answers))).toMatchObject({
      cv: {
        name: "Jane O'Doe",
        summary: 'I map "sea ice": from space.',
        sections: { education: [], experience: [] },
      },
    });
  });

  it('keeps only the comment at the top of a data file', () => {
    expect(leadingComment('# one\n# two\n\nkey: 1\n# three\n', '#')).toBe('# one\n# two');
  });
});
