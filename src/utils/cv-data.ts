/**
 * Server/build-time-only loader for the RenderCV `cv` object.
 *
 * Astro-frontmatter-only — imports `cv.yml` as raw text and `site.ts`, both
 * of which would be unwanted bloat if this ever ended up in a client bundle.
 * Only call this from `.astro` frontmatter, never from a `<script>` block.
 */

import { site } from '@config/site';
import * as yaml from 'js-yaml';

import cvRaw from '../data/cv.yml?raw';
import type { RenderCV } from './cv';

/** Returns the parsed RenderCV `cv` object, or null when site.cv.format isn't 'rendercv'. */
export function getRenderCVData(): RenderCV['cv'] | null {
  if (site.cv.format !== 'rendercv') return null;
  return (yaml.load(cvRaw) as RenderCV).cv;
}
