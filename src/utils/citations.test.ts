import { afterEach, describe, expect, it, vi } from 'vitest';

import { applyCitationResults, fetchCitationCount } from './citations';

describe('applyCitationResults', () => {
  const lookup = (result: number | 'missing' | 'error') => [{ key: 'bohr1913', id: 'a', result }];

  it('applies a new count without asking for a check', () => {
    expect(applyCitationResults({ a: 5, manual: 7 }, lookup(6))).toEqual({
      counts: { a: 6, manual: 7 },
      changes: ['`bohr1913`: 5 → 6'],
      problems: [],
    });
  });

  it('reports nothing when the count is the same', () => {
    expect(applyCitationResults({ a: 5 }, lookup(5))).toEqual({
      counts: { a: 5 },
      changes: [],
      problems: [],
    });
  });

  it('asks for a check when a count drops to zero', () => {
    const update = applyCitationResults({ a: 5 }, lookup(0));
    expect(update.counts).toEqual({ a: 0 });
    expect(update.problems).toEqual(['`bohr1913`: dropped from 5 to 0']);
  });

  it('accepts zero for a paper that had no citations', () => {
    expect(applyCitationResults({ a: 0 }, lookup(0)).problems).toEqual([]);
    expect(applyCitationResults({}, lookup(0)).problems).toEqual([]);
  });

  it('keeps the count and asks for a check when the lookup fails', () => {
    const update = applyCitationResults({ a: 5 }, lookup('error'));
    expect(update.counts).toEqual({ a: 5 });
    expect(update.changes).toEqual([]);
    expect(update.problems).toHaveLength(1);
  });

  it('asks for a check on a missing paper only if it had citations', () => {
    expect(applyCitationResults({ a: 5 }, lookup('missing')).problems).toHaveLength(1);
    expect(applyCitationResults({ a: 0 }, lookup('missing')).problems).toEqual([]);
    expect(applyCitationResults({}, lookup('missing'))).toEqual({
      counts: {},
      changes: [],
      problems: [],
    });
  });
});

describe('fetchCitationCount', () => {
  const run = (...responses: (Response | Error)[]) => {
    const mock = vi.fn<typeof fetch>();
    for (const r of responses) {
      if (r instanceof Error) mock.mockRejectedValueOnce(r);
      else mock.mockResolvedValueOnce(r);
    }
    vi.stubGlobal('fetch', mock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    return { mock, result: fetchCitationCount('10.1/x', 'test', [0, 0]) };
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns the count', async () => {
    expect(await run(Response.json({ cited_by_count: 12 })).result).toBe(12);
  });

  it('returns missing on 404 without retrying', async () => {
    const { mock, result } = run(new Response('', { status: 404 }));
    expect(await result).toBe('missing');
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('retries network and server errors', async () => {
    const { result } = run(
      new Error('offline'),
      new Response('', { status: 503 }),
      Response.json({ cited_by_count: 3 }),
    );
    expect(await result).toBe(3);
  });

  it('gives up after the last retry', async () => {
    const down = () => new Response('', { status: 429 });
    const { mock, result } = run(down(), down(), down());
    expect(await result).toBe('error');
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it('treats a response without a count as an error', async () => {
    expect(await run(Response.json({})).result).toBe('error');
  });
});
