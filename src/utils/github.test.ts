import { describe, expect, it } from 'vitest';

import {
  aggregateLanguages,
  compactNumber,
  type GitHubRepoApi,
  type GitHubUserApi,
  languageColor,
  summarizeProfile,
  summarizeRepo,
} from './github';

function repo(overrides: Partial<GitHubRepoApi> = {}): GitHubRepoApi {
  return {
    name: 'demo',
    full_name: 'me/demo',
    html_url: 'https://github.com/me/demo',
    description: null,
    language: 'Python',
    stargazers_count: 0,
    forks_count: 0,
    topics: [],
    homepage: null,
    fork: false,
    archived: false,
    pushed_at: '2026-01-01T00:00:00Z',
    owner: { login: 'me' },
    ...overrides,
  };
}

describe('aggregateLanguages', () => {
  it('counts primary languages of own repos, ignoring forks and unknown languages', () => {
    const result = aggregateLanguages([
      repo({ language: 'Python' }),
      repo({ language: 'Python' }),
      repo({ language: 'Rust' }),
      repo({ language: 'Go', fork: true }),
      repo({ language: null }),
    ]);
    expect(result.map((l) => [l.name, l.count])).toEqual([
      ['Python', 2],
      ['Rust', 1],
    ]);
    expect(result[0].percent).toBeCloseTo(66.7);
  });

  it('folds the tail beyond the limit into "Other"', () => {
    const langs = ['A', 'B', 'C', 'D'];
    const result = aggregateLanguages(
      langs.map((language) => repo({ language })),
      2,
    );
    expect(result.map((l) => l.name)).toEqual(['A', 'B', 'Other']);
    expect(result.at(-1)?.count).toBe(2);
  });

  it('returns an empty list when nothing qualifies', () => {
    expect(aggregateLanguages([repo({ fork: true })])).toEqual([]);
  });
});

describe('summarizeProfile', () => {
  it('sums stars on own repos only and extracts the join year', () => {
    const user: GitHubUserApi = {
      login: 'me',
      name: null,
      html_url: 'https://github.com/me',
      bio: 'Hi',
      public_repos: 3,
      followers: 5,
      created_at: '2013-05-08T23:30:51Z',
    };
    const summary = summarizeProfile(user, [
      repo({ stargazers_count: 4 }),
      repo({ stargazers_count: 10, fork: true }),
    ]);
    expect(summary.name).toBe('me');
    expect(summary.stars).toBe(4);
    expect(summary.memberSince).toBe(2013);
  });
});

describe('summarizeRepo', () => {
  it('maps API fields and normalises empty homepage', () => {
    const summary = summarizeRepo(repo({ homepage: '', topics: undefined, language: 'TeX' }));
    expect(summary.homepage).toBeNull();
    expect(summary.topics).toEqual([]);
    expect(summary.languageColor).toBe('#3d6117');
  });
});

describe('languageColor / compactNumber', () => {
  it('falls back to grey for unknown languages and null for none', () => {
    expect(languageColor('Brainfuck')).toBe('#8b949e');
    expect(languageColor(null)).toBeNull();
  });

  it('formats large counts compactly', () => {
    expect(compactNumber(999)).toBe('999');
    expect(compactNumber(1000)).toBe('1k');
    expect(compactNumber(1234)).toBe('1.2k');
    expect(compactNumber(25_400)).toBe('25k');
  });
});
