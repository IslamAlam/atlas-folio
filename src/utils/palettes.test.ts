import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { PALETTE_VARIABLES, PALETTES, resolvePalettes } from './palettes';

const css = readFileSync(resolve(__dirname, '../styles/_palettes.css'), 'utf8');
const baseCss = readFileSync(resolve(__dirname, '../styles/_colors.css'), 'utf8');

/** Text/background pairs that must reach WCAG AA (4.5:1) in every palette and mode. */
const CONTRAST_PAIRS: [string, string][] = [
  ['--global-text-color', '--global-bg-color'],
  ['--global-text-color-light', '--global-bg-color'],
  ['--global-theme-color', '--global-bg-color'],
  // Tag pills and the current pagination page
  ['--global-hover-text-color', '--global-theme-color'],
  // Category pills (PostMeta, category pages)
  ['--global-hover-text-color', '--global-text-color-light'],
  ['--global-footer-text-color', '--global-footer-bg-color'],
];

/**
 * The classic palette's variables from _colors.css: the light `:root` blocks, plus the dark
 * block on top for `dark`, with `var(--x)` references resolved.
 */
function classicValues(dark: boolean): Map<string, string> {
  const vars = new Map<string, string>();
  const read = (body: string) => {
    for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars.set(m[1], m[2].trim());
  };
  for (const m of baseCss.matchAll(/:root\s*\{([^}]*)\}/g)) read(m[1]);
  if (dark) {
    const start = baseCss.indexOf("html[data-theme='dark'] {");
    read(baseCss.slice(start, baseCss.indexOf('}', start)));
  }
  const resolveVar = (value: string, depth = 0): string => {
    const ref = /^var\((--[\w-]+)\)$/.exec(value);
    return ref && depth < 10 ? resolveVar(vars.get(ref[1]) ?? '', depth + 1) : value;
  };
  return new Map([...vars].map(([k, v]) => [k, resolveVar(v)]));
}

/** The variables (name → value) set by the block whose selector is exactly `selector`. */
function blockValues(selector: string): Map<string, string> | undefined {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) return undefined;
  const body = css.slice(start, css.indexOf('}', start));
  return new Map(
    Array.from(body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g), (m) => [m[1], m[2].trim()]),
  );
}

function block(selector: string): Set<string> | undefined {
  const values = blockValues(selector);
  return values && new Set(values.keys());
}

/** WCAG 2 contrast ratio of two #rrggbb colors. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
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

  for (const { id } of PALETTES.filter((p) => p.id !== 'classic')) {
    it(`${id} meets WCAG AA text contrast (4.5:1) in both modes`, () => {
      for (const selector of [
        `html[data-palette='${id}']`,
        `html[data-palette='${id}'][data-theme='dark']`,
      ]) {
        const v = blockValues(selector);
        for (const [fg, bg] of CONTRAST_PAIRS) {
          const ratio = contrast(v?.get(fg) ?? '', v?.get(bg) ?? '');
          expect(ratio, `${selector}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }

  it('classic meets WCAG AA text contrast (4.5:1) in both modes', () => {
    for (const dark of [false, true]) {
      const v = classicValues(dark);
      for (const [fg, bg] of CONTRAST_PAIRS) {
        const [a, b] = [v.get(fg) ?? '', v.get(bg) ?? ''];
        // Skip pairs whose value isn't a plain #rrggbb (e.g. color-mix); none of the pairs above are.
        expect(a, `classic ${dark ? 'dark' : 'light'}: ${fg}`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(b, `classic ${dark ? 'dark' : 'light'}: ${bg}`).toMatch(/^#[0-9a-f]{6}$/i);
        expect(
          contrast(a, b),
          `classic ${dark ? 'dark' : 'light'}: ${fg} on ${bg}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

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
