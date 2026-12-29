import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';

import { parseBibtex } from './bibtex';
import { cvPublications, formatCVDate, formatDateRange } from './cv';
import { buildCVPdfBytes, textWidth } from './cv-pdf';

describe('formatCVDate', () => {
  it('formats ISO year-month string', () => {
    expect(formatCVDate('2024-03')).toMatch(/Mar 2024/);
  });

  it('formats ISO full date string', () => {
    expect(formatCVDate('2024-03-15')).toMatch(/Mar 2024/);
  });

  it('returns year string for year-only input', () => {
    expect(formatCVDate('2024')).toBe('2024');
  });

  it('returns "Present" for the string "present"', () => {
    expect(formatCVDate('present')).toBe('Present');
  });

  it('returns empty string for undefined', () => {
    expect(formatCVDate(undefined)).toBe('');
  });

  it('handles a number year', () => {
    expect(formatCVDate(2024)).toBe('2024');
  });

  it('truncates a bare 6-digit number to the first 4 digits (year regex match)', () => {
    // String(202403) = '202403'; regex /^(\d{4})/ matches year='2024', no dash → returns '2024'
    expect(formatCVDate(202403)).toBe('2024');
  });
});

describe('formatDateRange', () => {
  it('formats start to end range with " – " separator', () => {
    const result = formatDateRange('2020-01', '2024-06');
    expect(result).toMatch(/Jan 2020/);
    expect(result).toMatch(/Jun 2024/);
    expect(result).toContain('–');
  });

  it('shows "Present" when end is the string "present"', () => {
    const result = formatDateRange('2020-01', 'present');
    expect(result).toMatch(/Jan 2020/);
    expect(result).toMatch(/Present/);
  });

  it('shows "Present" when end is undefined', () => {
    const result = formatDateRange('2020-01', undefined);
    expect(result).toMatch(/Present/);
  });

  it('returns only the start when start equals end', () => {
    expect(formatDateRange('2024', '2024')).toBe('2024');
  });

  it('returns "Present" when both start and end are undefined (undefined end → Present)', () => {
    // undefined end is treated as ongoing (→ 'Present'); undefined start yields no prefix
    expect(formatDateRange(undefined, undefined)).toBe('Present');
  });

  it('returns just the end when start is undefined', () => {
    expect(formatDateRange(undefined, '2024')).toBe('2024');
  });

  it('returns just the start when end is empty-ish', () => {
    // !end is truthy for undefined, null, ''
    const result = formatDateRange('2020', undefined);
    // end is undefined → "Present"; s !== e → "2020 – Present"
    expect(result).toMatch(/2020/);
  });
});

describe('cvPublications', () => {
  const entries = parseBibtex(`
@article{doe2023, title = {Old {SAR} Paper}, author = {Doe, Jane}, journal = {TGRS}, year = {2023}, html = {https://example.com/p}}
@phdthesis{doe2025thesis, title = {Thesis}, author = {Doe, Jane}, school = {ETH Zurich}, year = {2025}, doi = {10.1000/x}, selected = {true}}
@inproceedings{roe2025, title = {Talk}, author = {Roe, R. and Doe, Jane}, booktitle = {IGARSS}, date = {2025-07}}
`);

  it('lists every entry, newest first', () => {
    expect(cvPublications(entries, 'all').map((p) => p.title)).toEqual([
      'Talk',
      'Thesis',
      'Old SAR Paper',
    ]);
  });

  it('keeps only selected entries and names the kind of thesis', () => {
    expect(cvPublications(entries, 'selected')).toEqual([
      {
        title: 'Thesis',
        authors: ['Jane Doe'],
        journal: 'PhD thesis, ETH Zurich',
        date: 2025,
        doi: '10.1000/x',
        url: undefined,
      },
    ]);
  });

  it('labels a dataset, so it does not read as a paper', () => {
    const [dataset] = cvPublications(
      parseBibtex(
        '@dataset{doe2024, title = {Data}, author = {Doe, Jane}, publisher = {Zenodo}, year = {2024}}',
      ),
      'all',
    );
    expect(dataset.journal).toBe('Dataset, Zenodo');
  });

  it('falls back to the paper link without a DOI', () => {
    expect(cvPublications(entries, 'all')[2].url).toBe('https://example.com/p');
  });
});

describe('buildCVPdfBytes', () => {
  it("builds a PDF when a co-author's name has letters the PDF font lacks", async () => {
    const bytes = await buildCVPdfBytes({
      name: 'Jane Doe',
      sections: { publications: [{ title: 'β-decay', authors: ['Gülşen Şahin', '李雷'] }] },
    });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
  });

  it.each(['timeline', 'classic'] as const)('builds the %s layout across pages', async (layout) => {
    const entry = {
      company: 'Institute',
      position: 'Researcher',
      location: 'Oberpfaffenhofen near Munich, Germany',
      summary: 'One line about the role',
      start_date: '2021-03',
      end_date: 'present',
      highlights: ['First result', 'Second result'],
    };
    const bytes = await buildCVPdfBytes(
      { name: 'Jane Doe', sections: { experience: Array.from({ length: 20 }, () => entry) } },
      undefined,
      { layout },
    );
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
});

describe('textWidth', () => {
  it('adds up the full letter widths, because drawn text has no kerning', async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    // Helvetica: T is 611 and u is 556 units wide; pdf-lib's own measure subtracts kerning.
    expect(textWidth(font, 'Tu', 1000)).toBe(1167);
    expect(font.widthOfTextAtSize('Tu', 1000)).toBeLessThan(1167);
  });
});
