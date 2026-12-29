/**
 * Builds the CV PDF directly from a RenderCV `cv` object using pdf-lib.
 *
 * Runs on demand in the browser when the download button on /cv/ (or the
 * cv_pdf social link) is clicked, so the PDF can never drift from what cv.yml
 * currently says. No PDF is stored in the repo.
 */

import type { PDFFont, PDFPage } from 'pdf-lib';
import {
  appendBezierCurve,
  clip,
  closePath,
  endPath,
  moveTo,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  StandardFonts,
} from 'pdf-lib';

import type { CVPdfLayout, RenderCV } from './cv.ts';
import { formatCVDate, formatDateRange } from './cv.ts';

// ─── Layout constants ───────────────────────────────────────────────────────

const PAGE_WIDTH = 595.28; // A4
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const COLOR_TEXT = rgb(0.13, 0.13, 0.15);
const COLOR_MUTED = rgb(0.4, 0.4, 0.43);
const COLOR_RULE = rgb(0.8, 0.8, 0.82);

const SIZE_NAME = 22;
const SIZE_CONTACT = 9.5;
const SIZE_SUMMARY = 10.5;
const SIZE_SECTION = 12.5;
const SIZE_ENTRY_TITLE = 10.5;
const SIZE_ENTRY_META = 9.5;
const SIZE_BODY = 9.5;
const SIZE_BADGE = 7;
const SIZE_LOCATION = 8;

/** 'timeline' layout: width of the date and location column. */
const TIMELINE_SIDE_WIDTH = 118;
/** 'timeline' layout: space an entry needs to start on the current page. */
const TIMELINE_MIN_HEIGHT = 44;

/** Font Awesome 5 "map-marker-alt" (384×512), the same pin as on the CV page. */
const PIN_PATH =
  'M172.268 501.67C26.97 291.031 0 269.413 0 192C0 85.961 85.961 0 192 0s192 85.961 192 192c0 77.413-26.97 99.031-172.268 309.67c-9.535 13.774-29.93 13.773-39.464 0M192 272c44.183 0 80-35.817 80-80s-35.817-80-80-80s-80 35.817-80 80s35.817 80 80 80';

/** Red, green and blue from 0 to 1. */
export type RGBColor = [number, number, number];

const DEFAULT_ACCENT: RGBColor = [0, 0.46, 0.87];

interface PDFEntry {
  title: string;
  subtitle?: string;
  location?: string;
  summary?: string;
  dateRange?: string;
  highlights?: string[];
}

// ─── PDF builder ────────────────────────────────────────────────────────────

class CVDocument {
  private doc!: PDFDocument;
  private page!: PDFPage;
  private y = PAGE_HEIGHT - MARGIN;
  private fontRegular!: PDFFont;
  private fontBold!: PDFFont;
  private fontItalic!: PDFFont;
  /** Bottom edge (y) of the header photo, if one was drawn — content must clear it. */
  private photoBottomY: number | null = null;
  private readonly layout: CVPdfLayout;
  private readonly accent: ReturnType<typeof rgb>;

  constructor(layout: CVPdfLayout, accent: RGBColor) {
    this.layout = layout;
    this.accent = rgb(...accent);
  }

  async init(): Promise<void> {
    this.doc = await PDFDocument.create();
    this.fontRegular = await this.doc.embedFont(StandardFonts.Helvetica);
    this.fontBold = await this.doc.embedFont(StandardFonts.HelveticaBold);
    this.fontItalic = await this.doc.embedFont(StandardFonts.HelveticaOblique);
    this.addPage();
  }

  private addPage(): void {
    this.page = this.doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  /** Ensure `height` points of vertical space remain, starting a new page if not. */
  private ensureSpace(height: number): void {
    if (this.y - height < MARGIN) this.addPage();
  }

  private wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  /** Baseline y of the text drawn by the most recent drawLine() call. */
  private lastBaselineY = 0;

  private drawLine(
    text: string,
    opts: { x: number; size: number; font: PDFFont; color?: ReturnType<typeof rgb> },
  ): void {
    this.ensureSpace(opts.size * 1.4);
    const baselineY = this.y - opts.size;
    this.page.drawText(text, {
      x: opts.x,
      y: baselineY,
      size: opts.size,
      font: opts.font,
      color: opts.color ?? COLOR_TEXT,
    });
    this.lastBaselineY = baselineY;
    this.y -= opts.size * 1.4;
  }

  /** Draws right-aligned text on the same baseline as the most recently drawn line. */
  private drawRightAligned(text: string, size: number, font: PDFFont): void {
    const width = font.widthOfTextAtSize(text, size);
    this.page.drawText(text, {
      x: MARGIN + CONTENT_WIDTH - width,
      y: this.lastBaselineY,
      size,
      font,
      color: COLOR_MUTED,
    });
  }

  private drawWrappedParagraph(
    text: string,
    opts: {
      x: number;
      maxWidth: number;
      size: number;
      font: PDFFont;
      color?: ReturnType<typeof rgb>;
    },
  ): void {
    for (const line of this.wrapText(text, opts.font, opts.size, opts.maxWidth)) {
      this.drawLine(line, { x: opts.x, size: opts.size, font: opts.font, color: opts.color });
    }
  }

  private drawBullets(items: string[], x: number, maxWidth: number): void {
    for (const item of items) {
      const lines = this.wrapText(item, this.fontRegular, SIZE_BODY, maxWidth - 12);
      lines.forEach((line, i) => {
        this.drawLine(i === 0 ? `•  ${line}` : `   ${line}`, {
          x,
          size: SIZE_BODY,
          font: this.fontRegular,
          color: COLOR_TEXT,
        });
      });
    }
  }

  spacer(height: number): void {
    this.ensureSpace(height);
    this.y -= height;
  }

  drawRule(): void {
    this.ensureSpace(6);
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: MARGIN + CONTENT_WIDTH, y: this.y },
      thickness: 0.75,
      color: COLOR_RULE,
    });
    this.y -= 10;
  }

  /** Points for a circular clip path approximated with 4 Bezier arcs (standard 0.5523 magic-number technique). */
  private circleClipOps(cx: number, cy: number, r: number) {
    const k = r * 0.5522847498;
    return [
      moveTo(cx + r, cy),
      appendBezierCurve(cx + r, cy + k, cx + k, cy + r, cx, cy + r),
      appendBezierCurve(cx - k, cy + r, cx - r, cy + k, cx - r, cy),
      appendBezierCurve(cx - r, cy - k, cx - k, cy - r, cx, cy - r),
      appendBezierCurve(cx + k, cy - r, cx + r, cy - k, cx + r, cy),
      closePath(),
    ];
  }

  /** Draws a circular, ring-bordered photo top-right and returns the width to reserve for wrapping text beside it. */
  private async drawPhoto(pngBytes: Uint8Array, diameter: number): Promise<number> {
    const r = diameter / 2;
    const cx = MARGIN + CONTENT_WIDTH - r - 3;
    const cy = PAGE_HEIGHT - MARGIN - r;

    const image = await this.doc.embedPng(pngBytes);

    // Ring border, drawn first so the clipped photo sits on top of it.
    this.page.drawCircle({ x: cx, y: cy, size: r + 3, borderColor: COLOR_RULE, borderWidth: 1.5 });

    this.page.pushOperators(
      pushGraphicsState(),
      ...this.circleClipOps(cx, cy, r),
      clip(),
      endPath(),
    );
    this.page.drawImage(image, { x: cx - r, y: cy - r, width: diameter, height: diameter });
    this.page.pushOperators(popGraphicsState());

    this.photoBottomY = cy - r - 8;
    return diameter + 24; // photo + ring + gap before wrapped text
  }

  async drawHeader(cv: RenderCV['cv'], photoPngBytes?: Uint8Array): Promise<void> {
    const reserved = photoPngBytes ? await this.drawPhoto(photoPngBytes, 72) : 0;
    const textWidth = CONTENT_WIDTH - reserved;

    this.drawLine(cv.name, { x: MARGIN, size: SIZE_NAME, font: this.fontBold });
    this.y -= 2;

    const contactParts = [cv.location, cv.email, cv.website].filter(Boolean) as string[];
    if (contactParts.length > 0) {
      this.drawLine(contactParts.join('   ·   '), {
        x: MARGIN,
        size: SIZE_CONTACT,
        font: this.fontRegular,
        color: COLOR_MUTED,
      });
    }
    this.y -= 4;

    if (cv.summary) {
      this.drawWrappedParagraph(cv.summary, {
        x: MARGIN,
        maxWidth: textWidth,
        size: SIZE_SUMMARY,
        font: this.fontRegular,
      });
    }
    this.spacer(10);

    // If the header text block is shorter than the photo, don't let the next
    // section start beside it — drop below the photo's bottom edge instead.
    if (this.photoBottomY !== null) this.y = Math.min(this.y, this.photoBottomY);
  }

  drawSectionHeader(title: string): void {
    this.spacer(4);
    this.drawLine(title, { x: MARGIN, size: SIZE_SECTION, font: this.fontBold });
    this.drawRule();
  }

  /** One dated entry, in the chosen layout. */
  drawEntry(entry: PDFEntry): void {
    if (this.layout === 'timeline') this.drawTimelineEntry(entry);
    else this.drawClassicEntry(entry);
  }

  /** Bold title (left) + date (right), then italic organization and location, bullets. */
  private drawClassicEntry(entry: PDFEntry): void {
    this.ensureSpace(SIZE_ENTRY_TITLE * 1.4 + 2);

    // Reserve room on the first title line for the right-aligned date so long
    // titles wrap instead of overlapping it.
    const dateWidth = entry.dateRange
      ? this.fontRegular.widthOfTextAtSize(entry.dateRange, SIZE_ENTRY_META) + 16
      : 0;
    const titleLines = this.wrapText(
      entry.title,
      this.fontBold,
      SIZE_ENTRY_TITLE,
      CONTENT_WIDTH - dateWidth,
    );
    titleLines.forEach((line, i) => {
      this.drawLine(line, { x: MARGIN, size: SIZE_ENTRY_TITLE, font: this.fontBold });
      if (i === 0 && entry.dateRange)
        this.drawRightAligned(entry.dateRange, SIZE_ENTRY_META, this.fontRegular);
    });

    const subtitle = [entry.subtitle, entry.location].filter(Boolean).join(', ');
    if (subtitle) {
      this.drawWrappedParagraph(subtitle, {
        x: MARGIN,
        maxWidth: CONTENT_WIDTH,
        size: SIZE_ENTRY_META,
        font: this.fontItalic,
        color: COLOR_MUTED,
      });
    }
    this.drawEntryBody(entry, MARGIN, CONTENT_WIDTH);
    this.spacer(6);
  }

  /** Date badge and location in a left column, everything else to its right, like /cv/. */
  private drawTimelineEntry(entry: PDFEntry): void {
    // Keep the left column together with the first lines of the entry.
    this.ensureSpace(TIMELINE_MIN_HEIGHT);
    const startPage = this.page;
    const startY = this.y;

    const hasSide = Boolean(entry.dateRange || entry.location);
    const x = hasSide ? MARGIN + TIMELINE_SIDE_WIDTH : MARGIN;
    const maxWidth = MARGIN + CONTENT_WIDTH - x;

    if (entry.dateRange) this.drawBadge(entry.dateRange);
    if (entry.location) this.drawLocation(entry.location);
    const sideBottom = this.y;
    this.y = startY;

    this.drawWrappedParagraph(entry.title, {
      x,
      maxWidth,
      size: SIZE_ENTRY_TITLE,
      font: this.fontBold,
    });
    if (entry.subtitle) {
      this.drawWrappedParagraph(entry.subtitle, {
        x,
        maxWidth,
        size: SIZE_ENTRY_META,
        font: this.fontRegular,
      });
    }
    this.drawEntryBody(entry, x, maxWidth);

    if (this.page === startPage) this.y = Math.min(this.y, sideBottom);
    this.spacer(8);
  }

  /** Italic summary line and bullets, shared by both layouts. */
  private drawEntryBody(entry: PDFEntry, x: number, maxWidth: number): void {
    if (entry.summary) {
      this.drawWrappedParagraph(entry.summary, {
        x,
        maxWidth,
        size: SIZE_BODY,
        font: this.fontItalic,
        color: COLOR_MUTED,
      });
    }
    if (entry.highlights && entry.highlights.length > 0) {
      this.y -= 1;
      this.drawBullets(entry.highlights, x + 10, maxWidth - 10);
    }
  }

  /** Date in white on a rounded rectangle in the accent color. */
  private drawBadge(text: string): void {
    const label = text.toUpperCase();
    const width = this.fontBold.widthOfTextAtSize(label, SIZE_BADGE) + 9;
    const height = SIZE_BADGE + 5.5;
    const r = 2.5;
    this.page.drawSvgPath(
      `M${r},0 H${width - r} Q${width},0 ${width},${r} V${height - r} Q${width},${height} ${width - r},${height} H${r} Q0,${height} 0,${height - r} V${r} Q0,0 ${r},0 Z`,
      { x: MARGIN, y: this.y, color: this.accent },
    );
    this.page.drawText(label, {
      x: MARGIN + 4.5,
      y: this.y - height + 3.6,
      size: SIZE_BADGE,
      font: this.fontBold,
      color: rgb(1, 1, 1),
    });
    this.y -= height + 3;
  }

  /** Map pin in the accent color, then the place, wrapped inside the left column. */
  private drawLocation(location: string): void {
    this.page.drawSvgPath(PIN_PATH, {
      x: MARGIN + 1,
      y: this.y - 1.5,
      scale: SIZE_LOCATION / 512,
      color: this.accent,
    });
    this.drawWrappedParagraph(location, {
      x: MARGIN + 11,
      maxWidth: TIMELINE_SIDE_WIDTH - 11 - 8,
      size: SIZE_LOCATION,
      font: this.fontRegular,
    });
  }

  /** Compact single-line entry: "**label:** details", wrapped as a paragraph. */
  drawLabelLine(label: string, details: string): void {
    if (!label && !details) return;
    // First line: bold label prefix, rest of text regular (approximate by drawing bold label then regular remainder).
    this.ensureSpace(SIZE_BODY * 1.4);
    this.page.drawText(`${label}:`, {
      x: MARGIN,
      y: this.y - SIZE_BODY,
      size: SIZE_BODY,
      font: this.fontBold,
      color: COLOR_TEXT,
    });
    // A single space glyph reads as merged next to some letterforms (e.g. "r:T") at this
    // size — pad the gutter explicitly instead of relying on it alone.
    const labelWidth = this.fontBold.widthOfTextAtSize(`${label}:`, SIZE_BODY) + 5;
    const [firstLine = ''] = this.wrapText(
      details,
      this.fontRegular,
      SIZE_BODY,
      CONTENT_WIDTH - labelWidth,
    );
    this.page.drawText(firstLine, {
      x: MARGIN + labelWidth,
      y: this.y - SIZE_BODY,
      size: SIZE_BODY,
      font: this.fontRegular,
      color: COLOR_TEXT,
    });
    this.y -= SIZE_BODY * 1.4;

    // Only the first line shares its row with the label; the rest get the full width.
    const rest = details.split(/\s+/).slice(firstLine.split(' ').length).join(' ');
    if (rest) {
      this.drawWrappedParagraph(rest, {
        x: MARGIN,
        maxWidth: CONTENT_WIDTH,
        size: SIZE_BODY,
        font: this.fontRegular,
      });
    }
  }

  /**
   * Replace characters the PDF's built-in fonts can't draw (pdf-lib throws on them) in every
   * string of `value`: accents are dropped ("Š" stays, "ş" → "s"), anything else becomes "?".
   */
  drawable<T>(value: T): T {
    const supported = new Set(this.fontRegular.getCharacterSet());
    const inFont = (char: string) => supported.has(char.codePointAt(0) ?? 0) || /\s/.test(char);
    const convert = (item: unknown): unknown => {
      if (typeof item === 'string') {
        return Array.from(item.normalize('NFC'), (char) => {
          if (inFont(char)) return char;
          const base = char.normalize('NFKD').replace(/\p{M}/gu, '');
          return base && Array.from(base).every(inFont) ? base : '?';
        }).join('');
      }
      if (Array.isArray(item)) return item.map(convert);
      if (item && typeof item === 'object') {
        return Object.fromEntries(Object.entries(item).map(([key, v]) => [key, convert(v)]));
      }
      return item;
    };
    return convert(value) as T;
  }

  async save(): Promise<Uint8Array> {
    return this.doc.save();
  }
}

// ─── Public API ─────────────────────────────────────────────────────────────

/**
 * Builds the CV PDF from a parsed RenderCV `cv` object and returns its bytes.
 *
 * `photoPngBytes` is optional and must already be PNG-encoded — pdf-lib can
 * only embed PNG/JPG, not the site's source WebP, so decoding is left to the
 * caller (Canvas in the browser) rather than baked in here, keeping this
 * module itself environment-agnostic.
 *
 * `options` picks the look (`site.cv.pdfLayout`) and the accent color of the 'timeline' look.
 */
export async function buildCVPdfBytes(
  cvData: RenderCV['cv'],
  photoPngBytes?: Uint8Array,
  options: { layout?: CVPdfLayout; accent?: RGBColor } = {},
): Promise<Uint8Array> {
  const doc = new CVDocument(options.layout ?? 'timeline', options.accent ?? DEFAULT_ACCENT);
  await doc.init();
  const cv = doc.drawable(cvData);
  const s = cv.sections ?? {};

  await doc.drawHeader(cv, photoPngBytes);

  if (s.education?.length) {
    doc.drawSectionHeader('Education');
    for (const e of s.education) {
      doc.drawEntry({
        title: e.degree ?? e.area ?? '',
        subtitle: e.institution,
        location: e.location,
        summary: e.degree ? e.area : undefined,
        dateRange: formatDateRange(e.start_date, e.end_date),
        highlights: e.highlights,
      });
    }
  }

  if (s.experience?.length) {
    doc.drawSectionHeader('Experience');
    for (const e of s.experience) {
      doc.drawEntry({
        title: e.position ?? '',
        subtitle: e.company,
        location: e.location,
        summary: e.summary,
        dateRange: formatDateRange(e.start_date, e.end_date),
        highlights: e.highlights,
      });
    }
  }

  if (s.publications?.length) {
    doc.drawSectionHeader(cv.publications_title ?? 'Selected Publications');
    for (const e of s.publications) {
      doc.drawEntry({
        title: e.title ?? '',
        subtitle: [e.authors?.join(', '), e.journal].filter(Boolean).join(' — '),
        dateRange: formatCVDate(e.date),
      });
    }
  }

  if (s.awards?.length) {
    doc.drawSectionHeader('Honors & Awards');
    for (const e of s.awards) {
      doc.drawEntry({
        title: e.name ?? '',
        subtitle: e.issuer,
        dateRange: formatCVDate(e.date),
        highlights: e.highlights,
      });
    }
  }

  if (s.memberships?.length) {
    doc.drawSectionHeader('Memberships');
    for (const e of s.memberships) {
      doc.drawEntry({
        title: e.name ?? '',
        subtitle: e.url,
      });
    }
  }

  if (s.peer_review?.length) {
    doc.drawSectionHeader('Peer Review');
    for (const e of s.peer_review) {
      doc.drawEntry({ title: e.name ?? '' });
    }
  }

  if (s.skills?.length) {
    doc.drawSectionHeader('Skills');
    for (const e of s.skills) {
      doc.drawLabelLine(e.label ?? '', e.details ?? '');
      doc.spacer(4);
    }
  }

  if (s.languages?.length) {
    doc.drawSectionHeader('Languages');
    for (const e of s.languages) {
      doc.drawLabelLine(e.label ?? '', e.details ?? '');
      doc.spacer(4);
    }
  }

  if (s.interests?.length) {
    doc.drawSectionHeader('Interests');
    for (const e of s.interests) {
      doc.drawLabelLine(e.label ?? '', e.details ?? '');
      doc.spacer(4);
    }
  }

  return doc.save();
}
