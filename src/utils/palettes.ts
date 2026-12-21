/**
 * Color palettes a visitor can pick from the navbar.
 *
 * Each palette is a full theme: background, cards, text, accent, dividers, code blocks and
 * footer, with its own light and dark variant. The CSS lives in `src/styles/_palettes.css`
 * (one `html[data-palette='<id>']` block per mode); this list is the metadata the picker
 * shows. `classic` has no CSS block: it is the base look from `_colors.css`, with the accent
 * from `site.theme.color`.
 *
 * To add a palette, add an entry here and both CSS blocks in `_palettes.css`.
 * `palettes.test.ts` checks that the two stay in step.
 */

export interface Palette {
  id: string;
  label: string;
  /** Accent colors shown in the picker's swatch, for light and dark mode. */
  swatch: { light: string; dark: string };
}

export const PALETTES = [
  // Swatch = _colors.css defaults; the picker shows site.theme.color instead when it is set.
  {
    id: 'classic',
    label: 'Classic',
    swatch: { light: 'var(--color-purple)', dark: 'var(--color-cyan)' },
  },
  { id: 'ocean', label: 'Ocean', swatch: { light: '#0369a1', dark: '#38bdf8' } },
  { id: 'forest', label: 'Forest', swatch: { light: '#2f7d32', dark: '#81c784' } },
  { id: 'paper', label: 'Paper', swatch: { light: '#a0522d', dark: '#e0a370' } },
  { id: 'slate', label: 'Slate', swatch: { light: '#5e81ac', dark: '#88c0d0' } },
  { id: 'plum', label: 'Plum', swatch: { light: '#8e3b8a', dark: '#d8a4d4' } },
] as const satisfies readonly Palette[];

export type PaletteId = (typeof PALETTES)[number]['id'];

/** CSS variables every palette block in `_palettes.css` must set, in both modes. */
export const PALETTE_VARIABLES = [
  '--global-bg-color',
  '--global-card-bg-color',
  '--global-code-bg-color',
  '--global-text-color',
  '--global-text-color-light',
  '--global-theme-color',
  '--global-hover-color',
  '--global-hover-text-color',
  '--global-divider-color',
  '--global-footer-bg-color',
  '--global-footer-text-color',
  '--global-footer-link-color',
] as const;

/** The palettes to offer, in the configured order, dropping unknown ids. */
export function resolvePalettes(ids: readonly string[]): Palette[] {
  return ids.flatMap((id) => PALETTES.find((p) => p.id === id) ?? []);
}
