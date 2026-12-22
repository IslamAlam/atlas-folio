import { describe, expect, it } from 'vitest';

import { parseBibtex } from './bibtex';
import { type OrcidWorks, parseOrcid, pickTitle, planImport, readWorks } from './orcid';

const work = (title: string, year: string, ids: [string, string, string?][]) => ({
  'work-summary': [
    {
      title: { title: { value: title } },
      'publication-date': { year: { value: year } },
      'external-ids': {
        'external-id': ids.map(([type, value, relationship = 'self']) => ({
          'external-id-type': type,
          'external-id-value': value,
          'external-id-relationship': relationship,
        })),
      },
    },
  ],
});

const record: OrcidWorks = {
  group: [
    work('Forest Height from Radar', '2025', [['doi', '10.1000/abc']]),
    work('Forest height from radar.', '2024', [['arxiv', 'arXiv:2401.01234']]),
    work('A Chapter', '2023', [['doi', '10.1000/book', 'part-of']]),
    work('Older Paper', '2020', [['doi', 'https://doi.org/10.1000/old']]),
    { 'work-summary': [{ title: null, 'publication-date': null, 'external-ids': null }] },
  ],
};

describe('parseOrcid', () => {
  it('reads a bare iD or a link', () => {
    expect(parseOrcid('0000-0002-1825-0097')).toBe('0000-0002-1825-0097');
    expect(parseOrcid(' https://orcid.org/0000-0002-1694-233x ')).toBe('0000-0002-1694-233X');
  });

  it('rejects typos and other text', () => {
    expect(parseOrcid('0000-0002-1825-0098')).toBeNull();
    expect(parseOrcid('10.1000/abc')).toBeNull();
  });
});

describe('readWorks', () => {
  it('merges a preprint into its published version, in either order', () => {
    const merged = {
      year: '2025',
      id: { doi: '10.1000/abc', arxiv: '2401.01234' },
    };
    expect(readWorks(record)[0]).toMatchObject(merged);
    const [published, preprint] = record.group ?? [];
    expect(readWorks({ group: [preprint, published] })).toEqual([
      { title: 'Forest Height from Radar', ...merged },
    ]);
  });

  it('ignores the DOI of the book a work is part of, and works without a title', () => {
    const works = readWorks(record);
    expect(works).toHaveLength(3);
    expect(works[1]).toEqual({ title: 'A Chapter', year: '2023', id: undefined });
  });

  it('accepts an empty record', () => {
    expect(readWorks({})).toEqual([]);
  });
});

describe('planImport', () => {
  it('takes the ORCID title when the DOI title is the same or shorter, but not in capitals', () => {
    const orcid = 'Bias in InSAR DEMs: A Greenland Case Study';
    expect(pickTitle(orcid, 'Bias in Insar Dems')).toBe(orcid);
    expect(pickTitle(orcid.toUpperCase(), 'Bias in InSAR DEMs')).toBe('Bias in InSAR DEMs');
    expect(pickTitle('Another title', 'Bias in InSAR DEMs')).toBe('Bias in InSAR DEMs');
  });

  it('skips known papers by ID or title and adds the oldest first', () => {
    const works = readWorks(record);
    const plan = planImport(works, []);
    expect(plan.toAdd.map((w) => w.title)).toEqual(['Older Paper', 'Forest Height from Radar']);
    expect(plan.noId.map((w) => w.title)).toEqual(['A Chapter']);

    const entries = parseBibtex(`
@article{a2020, title = {Renamed}, doi = {10.1000/OLD}}
@article{b2025, title = {{Forest} Height from {Radar}}}`);
    const next = planImport(works, entries);
    expect(next.known).toHaveLength(2);
    expect(next.toAdd).toEqual([]);
  });
});
