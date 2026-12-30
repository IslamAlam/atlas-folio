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
  PDFString,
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
const SIZE_FOOTER = 8;
const SIZE_LOCATION = 8;

/** 'timeline' layout: width of the date and location column. */
const TIMELINE_SIDE_WIDTH = 118;
/** Space an entry needs to start on the current page, so its title never ends a page alone. */
const ENTRY_MIN_HEIGHT = 58;

/** Profile addresses shown in the header, by RenderCV network name. */
const PROFILE_URLS: Record<string, string> = {
  GitHub: 'https://github.com/',
  LinkedIn: 'https://www.linkedin.com/in/',
  ORCID: 'https://orcid.org/',
};

/** Font Awesome 5 "map-marker-alt" (384×512), the same pin as on the CV page. */
const PIN_PATH =
  'M172.268 501.67C26.97 291.031 0 269.413 0 192C0 85.961 85.961 0 192 0s192 85.961 192 192c0 77.413-26.97 99.031-172.268 309.67c-9.535 13.774-29.93 13.773-39.464 0M192 272c44.183 0 80-35.817 80-80s-35.817-80-80-80s-80 35.817-80 80s35.817 80 80 80';

/** Red, green and blue from 0 to 1. */
export type RGBColor = [number, number, number];

/** A piece of a paragraph in one font. */
interface TextRun {
  text: string;
  font: PDFFont;
}

const DEFAULT_ACCENT: RGBColor = [0, 0.46, 0.87];

interface PDFEntry {
  title: string;
  /** Opened by a click on the title. */
  url?: string;
  /** Authors of a publication, shown before the subtitle with the CV's owner in bold. */
  authors?: string[];
  subtitle?: string;
  location?: string;
  summary?: string;
  dateRange?: string;
  highlights?: string[];
}

// ─── PDF builder ────────────────────────────────────────────────────────────

/**
 * Width of `text` as drawText() draws it. pdf-lib's own measure subtracts kerning, which it
 * then doesn't draw, so right-aligned text would pass the margin. One character has no kerning.
 */
export function textWidth(font: PDFFont, text: string, size: number): number {
  return Array.from(text).reduce((sum, char) => sum + font.widthOfTextAtSize(char, size), 0);
}

class CVDocument {
  private doc!: PDFDocument;
  private page!: PDFPage;
  private y = PAGE_HEIGHT - MARGIN;
  private fontRegular!: PDFFont;
  private fontBold!: PDFFont;
  private fontItalic!: PDFFont;
  /** Bottom edge (y) of the header photo, if one was drawn — content must clear it. */
  private photoBottomY: number | null = null;
  private ownerName = '';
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
      if (textWidth(font, candidate, size) > maxWidth && current) {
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
    const width = textWidth(font, text, size);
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

  private drawBullets(items: { text: string; url?: string }[], x: number, maxWidth: number): void {
    // Bullet and text are one string, so software that reads the PDF keeps them together.
    const bullet = '•  ';
    const indent = textWidth(this.fontRegular, bullet, SIZE_BODY);
    for (const { text, url } of items) {
      const lines = this.wrapText(text, this.fontRegular, SIZE_BODY, maxWidth - indent);
      this.ensureSpace(Math.min(lines.length, 3) * SIZE_BODY * 1.4);
      lines.forEach((line, i) => {
        this.drawLine(i === 0 ? bullet + line : line, {
          x: i === 0 ? x : x + indent,
          size: SIZE_BODY,
          font: this.fontRegular,
        });
        if (url) this.linkLastLine(line, x + indent, SIZE_BODY, this.fontRegular, url);
      });
    }
  }

  /** Wrapped paragraph that mixes fonts, e.g. one bold name in a list of authors. */
  private drawRuns(
    runs: TextRun[],
    opts: { x: number; maxWidth: number; size: number; color?: ReturnType<typeof rgb> },
  ): void {
    // A little over one space: PDF viewers that swap in a similar font would close the gap.
    const space = textWidth(this.fontRegular, ' ', opts.size) + 1;
    const words = runs.flatMap(({ text, font }) =>
      text
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => ({ text: word, font })),
    );

    let line: TextRun[] = [];
    let lineWidth = 0;
    const flush = () => {
      this.ensureSpace(opts.size * 1.4);
      const y = this.y - opts.size;
      let { x } = opts;
      for (const run of line) {
        this.page.drawText(run.text, {
          x,
          y,
          size: opts.size,
          font: run.font,
          color: opts.color ?? COLOR_TEXT,
        });
        x += textWidth(run.font, run.text, opts.size) + space;
      }
      this.lastBaselineY = y;
      this.y -= opts.size * 1.4;
      line = [];
      lineWidth = 0;
    };

    for (const word of words) {
      const width = textWidth(word.font, word.text, opts.size);
      if (line.length > 0 && lineWidth + space + width > opts.maxWidth) flush();
      lineWidth += (line.length > 0 ? space : 0) + width;
      const last = line[line.length - 1];
      if (last?.font === word.font) last.text += ` ${word.text}`;
      else line.push({ ...word });
    }
    if (line.length > 0) flush();
  }

  /** Makes a rectangle on the current page open `url`. */
  private addLink(x: number, y: number, width: number, height: number, url: string): void {
    const { context } = this.doc;
    const annotation = context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [x, y, x + width, y + height],
      Border: [0, 0, 0],
      A: { Type: 'Action', S: 'URI', URI: PDFString.of(url) },
    });
    this.page.node.addAnnot(context.register(annotation));
  }

  /** Makes the most recently drawn line of text open `url`. */
  private linkLastLine(text: string, x: number, size: number, font: PDFFont, url: string): void {
    this.addLink(x, this.lastBaselineY - 2, textWidth(font, text, size), size + 2, url);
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
    this.y -= 7;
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

  /** One muted line of contact details, separated by dots. */
  private drawContactLine(parts: { text?: string; url?: string }[]): void {
    const shown = parts.filter((part) => part.text);
    if (shown.length === 0) return;
    const separator = '   ·   ';
    const width = (text: string) => textWidth(this.fontRegular, text, SIZE_CONTACT);
    this.drawLine(shown.map((part) => part.text).join(separator), {
      x: MARGIN,
      size: SIZE_CONTACT,
      font: this.fontRegular,
      color: COLOR_MUTED,
    });
    let x = MARGIN;
    for (const { text = '', url } of shown) {
      if (url) this.linkLastLine(text, x, SIZE_CONTACT, this.fontRegular, url);
      x += width(text + separator);
    }
  }

  async drawHeader(cv: RenderCV['cv'], photoPngBytes?: Uint8Array): Promise<void> {
    const reserved = photoPngBytes ? await this.drawPhoto(photoPngBytes, 72) : 0;
    const textWidth = CONTENT_WIDTH - reserved;

    this.drawLine(cv.name, { x: MARGIN, size: SIZE_NAME, font: this.fontBold });
    this.y -= 2;

    this.ownerName = cv.name;
    this.drawContactLine([
      { text: cv.location },
      { text: cv.email, url: `mailto:${cv.email}` },
      { text: cv.website?.replace(/^https?:\/\//, ''), url: cv.website },
    ]);
    this.drawContactLine(
      (cv.social_networks ?? [])
        .filter(({ network }) => network in PROFILE_URLS)
        .map(({ network, username }) => {
          const url = `${PROFILE_URLS[network]}${username}`;
          return { text: url.replace(/^https:\/\/(www\.)?/, ''), url };
        }),
    );
    this.y -= 7;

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
    // Never leave a heading at the bottom of a page without its first entry.
    this.ensureSpace(SIZE_SECTION * 1.4 + 10 + ENTRY_MIN_HEIGHT);
    this.drawLine(title, {
      x: MARGIN,
      size: SIZE_SECTION,
      font: this.fontBold,
      color: this.accent,
    });
    this.drawRule();
  }

  /** One dated entry, in the chosen layout. */
  drawEntry(entry: PDFEntry): void {
    if (this.layout === 'timeline') this.drawTimelineEntry(entry);
    else this.drawClassicEntry(entry);
  }

  /** Title and organization on the left, date and location on the right, then the details. */
  private drawClassicEntry(entry: PDFEntry): void {
    this.ensureSpace(ENTRY_MIN_HEIGHT);

    // Reserve room for the right-aligned text so long lines wrap instead of overlapping it.
    const reserve = (text?: string) =>
      text ? textWidth(this.fontRegular, text, SIZE_ENTRY_META) + 16 : 0;

    this.drawEntryTitle(entry, MARGIN, CONTENT_WIDTH - reserve(entry.dateRange), () => {
      if (entry.dateRange)
        this.drawRightAligned(entry.dateRange, SIZE_ENTRY_META, this.fontRegular);
    });
    this.drawEntrySubtitle(entry, MARGIN, CONTENT_WIDTH - reserve(entry.location));
    if (entry.location) this.drawRightAligned(entry.location, SIZE_ENTRY_META, this.fontRegular);
    this.drawEntryBody(entry, MARGIN, CONTENT_WIDTH);
    this.spacer(5);
  }

  /** Date badge and location in a left column, everything else to its right, like /cv/. */
  private drawTimelineEntry(entry: PDFEntry): void {
    // Keep the left column together with the first lines of the entry.
    this.ensureSpace(ENTRY_MIN_HEIGHT);
    const startPage = this.page;
    const startY = this.y;

    const hasSide = Boolean(entry.dateRange || entry.location);
    const x = hasSide ? MARGIN + TIMELINE_SIDE_WIDTH : MARGIN;
    const maxWidth = MARGIN + CONTENT_WIDTH - x;

    if (entry.dateRange) this.drawBadge(entry.dateRange);
    if (entry.location) this.drawLocation(entry.location);
    const sideBottom = this.y;
    this.y = startY;

    this.drawEntryTitle(entry, x, maxWidth);
    this.drawEntrySubtitle(entry, x, maxWidth);
    this.drawEntryBody(entry, x, maxWidth);

    if (this.page === startPage) this.y = Math.min(this.y, sideBottom);
    this.spacer(8);
  }

  /** Bold title, clickable if the entry has a URL. `afterFirstLine` can add to its first line. */
  private drawEntryTitle(
    entry: PDFEntry,
    x: number,
    maxWidth: number,
    afterFirstLine?: () => void,
  ): void {
    const lines = this.wrapText(entry.title, this.fontBold, SIZE_ENTRY_TITLE, maxWidth);
    lines.forEach((line, i) => {
      this.drawLine(line, { x, size: SIZE_ENTRY_TITLE, font: this.fontBold });
      if (entry.url) this.linkLastLine(line, x, SIZE_ENTRY_TITLE, this.fontBold, entry.url);
      if (i === 0) afterFirstLine?.();
    });
  }

  /** Organization, or a publication's authors (the CV's owner in bold) and venue in italics. */
  private drawEntrySubtitle(entry: PDFEntry, x: number, maxWidth: number): void {
    const opts = { x, maxWidth, size: SIZE_ENTRY_META };
    if (!entry.authors?.length) {
      if (entry.subtitle) {
        this.drawWrappedParagraph(entry.subtitle, { ...opts, font: this.fontRegular });
      }
      return;
    }
    const last = entry.authors.length - 1;
    const runs = entry.authors.map((author, i) => ({
      text: author + (i < last ? ',' : entry.subtitle ? '.' : ''),
      font: this.isOwner(author) ? this.fontBold : this.fontRegular,
    }));
    if (entry.subtitle) runs.push({ text: entry.subtitle, font: this.fontItalic });
    this.drawRuns(runs, opts);
  }

  /** Same last name and first initial as the CV's owner, e.g. "I. Mansour". */
  private isOwner(author: string): boolean {
    const key = (name: string) => {
      const words = name.trim().split(/\s+/);
      return `${words[0]?.[0]} ${words[words.length - 1]}`.toLowerCase();
    };
    return key(author) === key(this.ownerName);
  }

  /** Compact list of names, each optionally clickable. */
  drawNameList(items: { text: string; url?: string }[]): void {
    this.drawBullets(items, MARGIN, CONTENT_WIDTH);
    this.spacer(4);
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
      this.drawBullets(
        entry.highlights.map((text) => ({ text })),
        x + 8,
        maxWidth - 8,
      );
    }
  }

  /** Date in white on a rounded rectangle in the accent color. */
  private drawBadge(text: string): void {
    const label = text.toUpperCase();
    const width = textWidth(this.fontBold, label, SIZE_BADGE) + 9;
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

  /** "**label:** details", wrapped as a paragraph. */
  drawLabelLine(label: string, details: string): void {
    if (!label && !details) return;
    this.drawRuns(
      [
        { text: `${label}:`, font: this.fontBold },
        { text: details, font: this.fontRegular },
      ],
      { x: MARGIN, maxWidth: CONTENT_WIDTH, size: SIZE_BODY },
    );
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

  /** Name and page number at the bottom of every page of a longer CV. */
  private drawFooters(): void {
    const pages = this.doc.getPages();
    if (pages.length < 2) return;
    pages.forEach((page, i) => {
      const style = { y: 28, size: SIZE_FOOTER, font: this.fontRegular, color: COLOR_MUTED };
      const number = `Page ${i + 1} of ${pages.length}`;
      const width = textWidth(this.fontRegular, number, SIZE_FOOTER);
      page.drawText(this.ownerName, { x: MARGIN, ...style });
      page.drawText(number, { x: MARGIN + CONTENT_WIDTH - width, ...style });
    });
  }

  async save(): Promise<Uint8Array> {
    this.drawFooters();
    this.doc.setTitle(`${this.ownerName} - Curriculum Vitae`, { showInWindowTitleBar: true });
    this.doc.setAuthor(this.ownerName);
    this.doc.setLanguage('en');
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
        url: e.doi ? `https://doi.org/${e.doi}` : e.url,
        authors: e.authors,
        subtitle: e.journal,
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
    doc.drawNameList(s.memberships.map((e) => ({ text: e.name ?? '', url: e.url })));
  }

  if (s.peer_review?.length) {
    doc.drawSectionHeader('Peer Review');
    doc.drawNameList(s.peer_review.map((e) => ({ text: e.name ?? '', url: e.url })));
  }

  if (s.skills?.length) {
    doc.drawSectionHeader('Skills');
    for (const e of s.skills) {
      doc.drawLabelLine(e.label ?? '', e.details ?? '');
      doc.spacer(3);
    }
  }

  if (s.languages?.length) {
    doc.drawSectionHeader('Languages');
    for (const e of s.languages) {
      doc.drawLabelLine(e.label ?? '', e.details ?? '');
      doc.spacer(3);
    }
  }

  if (s.interests?.length) {
    doc.drawSectionHeader('Interests');
    for (const e of s.interests) {
      doc.drawLabelLine(e.label ?? '', e.details ?? '');
      doc.spacer(3);
    }
  }

  return doc.save();
}
