import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PALETTE_VARIABLES, PALETTES, resolvePalettes } from './palettes';

const css = readFileSync(resolve(__dirname, '../styles/_palettes.css'), 'utf8');

/** The variables set by the block whose selector is exactly `selector`. */
function block(selector: string): Set<string> | undefined {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) return undefined;
  const body = css.slice(start, css.indexOf('}', start));
  return new Set(Array.from(body.matchAll(/(--[\w-]+)\s*:/g), (m) => m[1]));
}

describe('palettes', () => {
  it('have unique ids and labels', () => {
    expect(new Set(PALETTES.map((p) => p.id)).size).toBe(PALETTES.length);
    expect(new Set(PALETTES.map((p) => p.label)).size).toBe(PALETTES.length);
  });

  for (const { id } of PALETTES.filter((p) => p.id !== 'classic')) {
    it(`${id} sets every variable in both light and dark mode`, () => {
      for (const selector of [
        `html[data-palette='${id}']`,
        `html[data-palette='${id}'][data-theme='dark']`,
      ]) {
        const vars = block(selector);
        expect(vars, `${selector} block in _palettes.css`).toBeDefined();
        expect(
          [...PALETTE_VARIABLES].filter((v) => !vars?.has(v)),
          selector,
        ).toEqual([]);
      }
    });
  }

  it('has no CSS block for a palette that is not in PALETTES', () => {
    const ids = new Set<string>(PALETTES.map((p) => p.id));
    const inCss = Array.from(css.matchAll(/data-palette='([\w-]+)'/g), (m) => m[1]);
    expect(inCss.filter((id) => !ids.has(id))).toEqual([]);
  });

  it('classic has no CSS block (it is the base look from _colors.css)', () => {
    expect(block("html[data-palette='classic']")).toBeUndefined();
  });

  it('resolvePalettes keeps the configured order and drops unknown ids', () => {
    expect(resolvePalettes(['paper', 'nope', 'ocean']).map((p) => p.id)).toEqual([
      'paper',
      'ocean',
    ]);
  });
});
