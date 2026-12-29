/**
 * Browser-only helpers for generating and presenting the CV PDF on click.
 *
 * Shared by every "open my CV as a PDF" entry point on the site (the /cv/
 * page's own download button, the homepage social-links icon, the Contact
 * page link) so there's exactly one implementation of the generate → open
 * (or fall back to download) dance, not several copies that can drift.
 */

import type { RenderCV } from './cv';
import type { RGBColor } from './cv-pdf';
import { buildCVPdfBytes } from './cv-pdf';

/** "Albert Einstein" → "cv-einstein.pdf": the last word of the name, lowercased and ASCII-only. */
function cvFileName(name: string): string {
  const last = name.trim().split(/\s+/).pop() ?? '';
  const slug = last
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9-]/g, '')
    .toLowerCase();
  return slug ? `cv-${slug}.pdf` : 'cv.pdf';
}

declare global {
  interface Window {
    __cvData?: RenderCV['cv'];
    __cvPhotoUrl?: string;
  }
}

/**
 * pdf-lib can only embed PNG/JPG, not the site's source WebP — decode it via
 * Canvas here (browser-only) rather than inside the isomorphic cv-pdf.ts
 * builder. Returns undefined (not a throw) on any failure, so a broken photo
 * never blocks generating the rest of the PDF.
 */
export async function loadPhotoAsPng(url: string): Promise<Uint8Array | undefined> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return undefined;
    const bitmap = await createImageBitmap(await resp.blob());

    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    ctx.drawImage(bitmap, 0, 0);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (!pngBlob) return undefined;
    return new Uint8Array(await pngBlob.arrayBuffer());
  } catch (err) {
    console.error('Failed to decode CV photo for PDF:', err);
    return undefined;
  }
}

/** Resolves any CSS color, including `var(--…)`, to the 0–1 RGB values pdf-lib takes. */
function resolveColor(color: string): RGBColor | undefined {
  const probe = document.createElement('span');
  probe.style.color = color;
  document.body.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();

  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return undefined;
  ctx.fillStyle = resolved;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/**
 * Generates the CV PDF and opens it in a new tab, falling back to a forced
 * download if the popup is blocked.
 *
 * Must be called from inside a click handler (not on page load) — window.open()
 * needs to still be inside the click's transient-activation window, even
 * though it runs after the async PDF generation completes.
 */
export async function openCVPdf(cvData: RenderCV['cv'], photoUrl?: string): Promise<void> {
  const photoPngBytes = photoUrl ? await loadPhotoAsPng(photoUrl) : undefined;
  const bytes = await buildCVPdfBytes(cvData, photoPngBytes, {
    layout: cvData.pdf?.layout,
    accent: cvData.pdf && resolveColor(cvData.pdf.accent),
  });
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  // Pass the blob URL directly as window.open's argument rather than opening a
  // blank tab first and navigating it afterwards — Chrome blocks that two-step
  // pattern (a window can't be cross-partition-navigated to a blob: URL created
  // after it was opened), even though the open() call itself is inside the
  // click's user-activation window.
  const newTab = window.open(url, '_blank');
  if (!newTab) {
    // Popup blocked — fall back to a download.
    const link = document.createElement('a');
    link.href = url;
    link.download = cvFileName(cvData.name);
    link.click();
  }
  // Revoke well after the new tab has had time to load the blob, not immediately.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/**
 * Wires every `[data-cv-pdf-trigger]` link on the page to generate and open
 * the CV PDF on click, instead of following its href. The href stays a real
 * link to /cv/ in the markup as a no-JS fallback (and as the fallback if
 * generation itself throws) — this only intercepts the click when
 * window.__cvData is actually available.
 *
 * Idempotent per element and safe to call repeatedly (e.g. after every
 * astro:page-load), and a no-op if no trigger elements or CV data exist.
 */
export function initCVPdfTriggers(): void {
  const triggers = document.querySelectorAll<HTMLAnchorElement>('[data-cv-pdf-trigger]');
  if (triggers.length === 0) return;

  const cvData = window.__cvData;
  if (!cvData) return;
  const photoUrl = window.__cvPhotoUrl;

  triggers.forEach((el) => {
    if (el.dataset.cvPdfWired) return;
    el.dataset.cvPdfWired = '1';

    el.addEventListener('click', (e) => {
      e.preventDefault();
      openCVPdf(cvData, photoUrl).catch((err) => {
        console.error('Failed to generate CV PDF, falling back to /cv/:', err);
        window.location.href = el.href;
      });
    });
  });
}
