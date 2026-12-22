// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { getOgImageSize } from './og-image';

describe('getOgImageSize', () => {
  let dir: string;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'og-'));
    await sharp({ create: { width: 40, height: 20, channels: 3, background: '#000' } })
      .jpeg()
      .toFile(join(dir, 'a.jpg'));
  });
  afterAll(() => rmSync(dir, { recursive: true }));

  it('knows the size of generated cards, with and without a base path', async () => {
    expect(await getOgImageSize('/og/site.png')).toEqual({ width: 1200, height: 630 });
    expect(await getOgImageSize('/repo/og/blog/x.png', '/repo')).toEqual({
      width: 1200,
      height: 630,
    });
  });

  it('reads the size of files in public/', async () => {
    expect(await getOgImageSize('/a.jpg', '', dir)).toEqual({ width: 40, height: 20 });
    expect(await getOgImageSize('/repo/a.jpg', '/repo', dir)).toEqual({ width: 40, height: 20 });
  });

  it('returns undefined for remote and missing images', async () => {
    expect(await getOgImageSize('https://example.com/a.jpg', '', dir)).toBeUndefined();
    expect(await getOgImageSize('/missing.jpg', '', dir)).toBeUndefined();
  });
});
