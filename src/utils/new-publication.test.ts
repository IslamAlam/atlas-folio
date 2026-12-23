import { describe, expect, it } from 'vitest';

import { parseBibtex } from './bibtex';
import {
  findDuplicate,
  formatEntry,
  guessAbbr,
  insertEntry,
  makeKey,
  parsePublicationId,
  type Publication,
  publicationFromCsl,
} from './new-publication';

const bib = `% header

% Journal articles

@article{bohr1913atom,
  abbr    = {Phil. Mag.},
  title   = {On the Constitution of Atoms},
  author  = {Bohr, Niels},
  journal = {Philosophical Magazine},
  year    = {1913},
  doi     = {10.1080/14786441308634955}
}

% Conference papers

@inproceedings{bohr1927quantum,
  abbr      = {Como},
  title     = {The Quantum Postulate},
  author    = {Bohr, Niels},
  booktitle = {Como Conference},
  year      = {1927},
  arxiv     = {2501.12345v2}
}
`;
const entries = parseBibtex(bib);

const pub: Publication = {
  type: 'article',
  title: 'On the Quantum Theory',
  author: 'Müller-Lüdenscheidt, Karl and Bohr, Niels',
  year: '1920',
  venue: 'Philosophical Magazine',
};

describe('parsePublicationId', () => {
  it.each(['10.1109/X.2024.1', 'doi:10.1109/X.2024.1', 'https://doi.org/10.1109/X.2024.1'])(
    'reads the DOI in %s',
    (input) => expect(parsePublicationId(input)).toEqual({ doi: '10.1109/X.2024.1' }),
  );

  it.each([
    '2504.08909',
    'arXiv:2504.08909v2',
    'https://arxiv.org/abs/2504.08909',
    'https://arxiv.org/pdf/2504.08909v1.pdf',
    'https://doi.org/10.48550/arXiv.2504.08909',
    'https://dx.doi.org/10.48550/arXiv.2504.08909',
    'doi:10.48550/arXiv.2504.08909',
  ])('reads the arXiv ID in %s', (input) =>
    expect(parsePublicationId(input)).toEqual({
      doi: '10.48550/arXiv.2504.08909',
      arxiv: '2504.08909',
    }),
  );

  it('decodes DOI links but takes a bare DOI literally', () => {
    expect(parsePublicationId('https://doi.org/10.1000/a%28b%29')?.doi).toBe('10.1000/a(b)');
    expect(parsePublicationId('https://doi.org/10.1000/a%b')?.doi).toBe('10.1000/a%b');
    expect(parsePublicationId('10.1000/a%28b')?.doi).toBe('10.1000/a%28b');
  });

  it.each(['', 'hello', 'https://example.com/paper'])('rejects "%s"', (input) =>
    expect(parsePublicationId(input)).toBeNull(),
  );
});

describe('publicationFromCsl', () => {
  it('maps the fields and strips markup', () => {
    const result = publicationFromCsl(
      {
        type: 'article-journal',
        title: 'Heat &amp; <i>Motion</i> in We&#x00DF;ling',
        author: [{ family: 'Bohr', given: 'Niels' }, { literal: 'The Team' }],
        issued: { 'date-parts': [[1920, 5]] },
        'container-title': 'Annalen',
        page: '1-11',
        abstract: '<jats:title>Abstract</jats:title><jats:p>Up 5% here.</jats:p>',
      },
      { doi: '10.1000/x' },
    );
    expect(result).toMatchObject({
      type: 'article',
      title: 'Heat & Motion in Weßling',
      author: 'Bohr, Niels and The Team',
      year: '1920',
      venue: 'Annalen',
      doi: '10.1000/x',
      html: 'https://doi.org/10.1000/x',
      abstract: 'Up 5% here.',
    });
  });

  it('drops Markdown badges from the abstract', () => {
    const abstract = '[![DOI](https://a.org/b.svg)](https://a.org) See [the site](https://b.org).';
    expect(publicationFromCsl({ title: 'T', abstract }, { doi: '10.1000/x' }).abstract).toBe(
      'See the site.',
    );
  });

  it("links to the publisher's page when Crossref names it", () => {
    const work = { resource: { primary: { URL: 'https://ieeexplore.ieee.org/document/1/' } } };
    expect(publicationFromCsl(work, { doi: '10.1109/x' }).html).toBe(
      'https://ieeexplore.ieee.org/document/1/',
    );
  });

  it('stores an arXiv paper under arxiv, not doi', () => {
    const result = publicationFromCsl(
      { type: 'article', title: 'T', publisher: 'arXiv' },
      { doi: '10.48550/arXiv.2504.08909', arxiv: '2504.08909' },
    );
    expect(result).toMatchObject({ type: 'misc', arxiv: '2504.08909', doi: undefined });
  });
});

describe('makeKey', () => {
  it('uses the ASCII last name, the year and the first meaningful title word', () => {
    expect(makeKey(pub, [])).toBe('mullerludenscheidt1920quantum');
  });

  it('avoids keys that are taken', () => {
    const base = 'mullerludenscheidt1920quantum';
    expect(makeKey(pub, [base, `${base}-2`])).toBe(`${base}-3`);
  });
});

describe('guessAbbr', () => {
  it('reuses the badge of an earlier paper in the same venue', () => {
    expect(guessAbbr(pub, entries)).toBe('Phil. Mag.');
  });

  it.each([
    ['16th European Conference on Synthetic Aperture Radar (EUSAR)', 'EUSAR'],
    ['IGARSS 2024 - 2024 IEEE International Symposium', 'IGARSS'],
    ['Annalen der Physik', 'Ann. Phys.'],
  ])('shortens %s', (venue, abbr) => {
    expect(guessAbbr({ ...pub, venue, shortVenue: 'Ann. Phys.' }, [])).toBe(abbr);
  });
});

describe('formatEntry', () => {
  it('survives a round trip through the parser', () => {
    const { key, text } = formatEntry(
      { ...pub, pages: '1-11', abstract: 'Up 5% in {all} cases', selected: true },
      entries,
    );
    const [parsed] = parseBibtex(text);
    expect(parsed.key).toBe(key);
    expect(parsed.fields).toEqual({
      abbr: 'Phil. Mag.',
      title: 'On the Quantum Theory',
      author: pub.author,
      journal: 'Philosophical Magazine',
      pages: '1--11',
      year: '1920',
      abstract: 'Up 5\\% in all cases',
      selected: 'true',
      bibtex_show: 'true',
    });
  });
});

describe('citation badges', () => {
  it('turns on both badges for a DOI, only Altmetric for an arXiv ID', () => {
    const withDoi = parseBibtex(formatEntry({ ...pub, doi: '10.1000/x' }, entries).text)[0].fields;
    expect(withDoi).toMatchObject({ altmetric: 'true', dimensions: 'true' });
    const withArxiv = parseBibtex(formatEntry({ ...pub, arxiv: '2504.08909' }, entries).text)[0];
    expect(withArxiv.fields.altmetric).toBe('true');
    expect(withArxiv.fields.dimensions).toBeUndefined();
  });
});

describe('links with special characters', () => {
  it('escapes # and ? in the DOI and keeps the link intact through papers.bib', () => {
    const html = publicationFromCsl({}, { doi: '10.1000/a#b?c' }).html;
    expect(html).toBe('https://doi.org/10.1000/a%23b%3Fc');
    const { text } = formatEntry({ ...pub, html }, entries);
    expect(parseBibtex(text)[0].fields.html).toBe(html);
  });
});

describe('findDuplicate', () => {
  it('matches DOIs in any case and arXiv IDs in any version', () => {
    expect(findDuplicate({ doi: '10.1080/14786441308634955' }, entries)?.key).toBe('bohr1913atom');
    expect(findDuplicate({ doi: 'x', arxiv: '2501.12345' }, entries)?.key).toBe('bohr1927quantum');
    expect(findDuplicate({ doi: '10.1000/new' }, entries)).toBeUndefined();
  });
});

describe('insertEntry', () => {
  it('puts the entry first in its section and keeps everything else', () => {
    const { key, text } = formatEntry({ ...pub, type: 'inproceedings' }, entries);
    const result = insertEntry(bib, text);
    expect(parseBibtex(result).map((e) => e.key)).toEqual(['bohr1913atom', key, 'bohr1927quantum']);
    expect(result.replace(`${text}\n`, '')).toBe(bib);
  });

  it('appends a type the file does not have yet', () => {
    const { text } = formatEntry({ ...pub, type: 'techreport' }, entries);
    expect(insertEntry(bib, text).endsWith(`}\n\n${text}`)).toBe(true);
  });
});
