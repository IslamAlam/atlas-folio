/**
 * Server/build-time-only loader for the RenderCV `cv` object.
 *
 * Astro-frontmatter-only — imports `cv.yml` and `papers.bib` as raw text and `site.ts`, all
 * of which would be unwanted bloat if this ever ended up in a client bundle.
 * Only call this from `.astro` frontmatter, never from a `<script>` block.
 */

import { site } from '@config/site';
import * as yaml from 'js-yaml';

import cvRaw from '../data/cv.yml?raw';
import bibRaw from '../data/papers.bib?raw';
import { parseBibtex } from './bibtex';
import type { RenderCV } from './cv';
import { cvPublications } from './cv';

/**
 * Returns the parsed RenderCV `cv` object, or null when site.cv.format isn't 'rendercv'.
 * Unless `site.cv.publications` is 'cv.yml', its publications come from papers.bib.
 */
export function getRenderCVData(): RenderCV['cv'] | null {
  if (site.cv.format !== 'rendercv') return null;
  const color = site.theme.color.light;
  const cv = {
    ...(yaml.load(cvRaw) as RenderCV).cv,
    pdf: {
      layout: site.cv.pdfLayout,
      accent: color === 'auto' ? 'var(--color-purple)' : color,
    },
  };
  const source = site.cv.publications;
  if (source === 'cv.yml') return cv;
  const publications = cvPublications(parseBibtex(bibRaw), source);
  return {
    ...cv,
    publications_title: source === 'all' ? 'Publications' : undefined,
    sections: { ...cv.sections, publications },
  };
}
