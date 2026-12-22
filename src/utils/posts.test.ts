import { describe, expect, it, vi } from 'vitest';

// Mock astro:content so the module resolves in unit tests
vi.mock('astro:content', () => ({ getCollection: vi.fn() }));

import {
  allCategories,
  allTags,
  categorySummaries,
  relatedPosts,
  sortPosts,
  visiblePosts,
} from './posts';

// Minimal post factory — only the fields used by utils/posts.ts
function makePost(
  id: string,
  opts: {
    date?: Date;
    tags?: string[];
    categories?: string[];
    hidden?: boolean;
    pinned?: boolean;
  } = {},
) {
  return {
    id,
    data: {
      title: id,
      date: opts.date ?? new Date('2024-01-01'),
      tags: opts.tags ?? [],
      categories: opts.categories ?? [],
      hidden: opts.hidden ?? false,
      pinned: opts.pinned ?? false,
    },
  } as any;
}

describe('sortPosts', () => {
  it('puts pinned posts first', () => {
    const a = makePost('a', { date: new Date('2024-01-01') });
    const b = makePost('b', { date: new Date('2024-06-01'), pinned: true });
    expect(sortPosts([a, b])[0].id).toBe('b');
  });

  it('sorts by date descending within same pinned status', () => {
    const old = makePost('old', { date: new Date('2020-01-01') });
    const recent = makePost('recent', { date: new Date('2024-01-01') });
    const result = sortPosts([old, recent]);
    expect(result[0].id).toBe('recent');
  });

  it('does not mutate the input array', () => {
    const posts = [makePost('a'), makePost('b')];
    const copy = [...posts];
    sortPosts(posts);
    expect(posts).toEqual(copy);
  });
});

describe('visiblePosts', () => {
  it('filters out hidden posts', () => {
    const visible = makePost('v');
    const hidden = makePost('h', { hidden: true });
    expect(visiblePosts([visible, hidden])).toEqual([visible]);
  });
});

describe('allTags', () => {
  it('returns unique sorted tags', () => {
    const posts = [makePost('a', { tags: ['z', 'a'] }), makePost('b', { tags: ['a', 'b'] })];
    expect(allTags(posts)).toEqual(['a', 'b', 'z']);
  });
});

describe('allCategories', () => {
  it('returns unique sorted categories', () => {
    const posts = [
      makePost('a', { categories: ['cs', 'ai'] }),
      makePost('b', { categories: ['ai'] }),
    ];
    expect(allCategories(posts)).toEqual(['ai', 'cs']);
  });
});

describe('categorySummaries', () => {
  it('counts posts, keeps the newest date and sorts by count, then name', () => {
    const posts = [
      makePost('a', { categories: ['tools', 'news'], date: new Date('2024-01-01') }),
      makePost('b', { categories: ['tools'], date: new Date('2025-01-01') }),
      makePost('c', { categories: ['demo'], date: new Date('2023-01-01') }),
    ];
    expect(categorySummaries(posts)).toEqual([
      { name: 'tools', count: 2, latest: new Date('2025-01-01') },
      { name: 'demo', count: 1, latest: new Date('2023-01-01') },
      { name: 'news', count: 1, latest: new Date('2024-01-01') },
    ]);
  });

  it('counts a post once when it repeats a category', () => {
    const posts = [makePost('a', { categories: ['tools', 'tools'] })];
    expect(categorySummaries(posts)[0].count).toBe(1);
  });
});

describe('relatedPosts', () => {
  it('excludes the current post', () => {
    const current = makePost('a', { tags: ['x'] });
    const other = makePost('b', { tags: ['x'] });
    const result = relatedPosts(current, [current, other]);
    expect(result.every((p) => p.id !== 'a')).toBe(true);
  });

  it('returns posts sorted by tag overlap', () => {
    const current = makePost('a', { tags: ['x', 'y', 'z'] });
    const high = makePost('high', { tags: ['x', 'y', 'z'] });
    const low = makePost('low', { tags: ['x'] });
    const result = relatedPosts(current, [current, low, high]);
    expect(result[0].id).toBe('high');
  });

  it('excludes posts with no shared tags', () => {
    const current = makePost('a', { tags: ['x'] });
    const unrelated = makePost('b', { tags: ['q'] });
    expect(relatedPosts(current, [current, unrelated])).toHaveLength(0);
  });

  it('respects the limit parameter', () => {
    const current = makePost('a', { tags: ['x'] });
    const others = ['b', 'c', 'd'].map((id) => makePost(id, { tags: ['x'] }));
    expect(relatedPosts(current, [current, ...others], 2)).toHaveLength(2);
  });
});
