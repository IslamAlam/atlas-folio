import { describe, expect, it } from 'vitest';

import { formatTalkDate, TALK_DATE, talkLinks, talksByYear } from './talks';

const paper = {
  type: 'inproceedings',
  key: 'doe2024',
  fields: { slides: 'https://example.com/slides.pdf', poster: '2024-poster.pdf' },
};

describe('talkLinks', () => {
  it("reuses the paper's slides, poster and video", () => {
    expect(talkLinks({}, paper, '/assets/pdf/')).toEqual([
      { label: 'Slides', href: 'https://example.com/slides.pdf' },
      { label: 'Poster', href: '/assets/pdf/2024-poster.pdf' },
    ]);
  });

  it("prefers the talk's own links", () => {
    expect(talkLinks({ slides: 'talk.pdf' }, paper, '/base/pdf/')[0]).toEqual({
      label: 'Slides',
      href: '/base/pdf/talk.pdf',
    });
  });

  it('returns nothing for a talk without material', () => {
    expect(talkLinks({}, undefined, '/assets/pdf/')).toEqual([]);
  });
});

describe('formatTalkDate', () => {
  it.each([
    ['2023', '2023'],
    ['2023-06', 'Jun 2023'],
    ['2023-01-05', '5 Jan 2023'],
  ])('%s → %s', (date, shown) => {
    expect(formatTalkDate(date)).toBe(shown);
  });
});

describe('TALK_DATE', () => {
  it('accepts a year, month or day and rejects anything else', () => {
    expect(['2023', '2023-06', '2023-06-19'].every((d) => TALK_DATE.test(d))).toBe(true);
    expect(['2023-13', '2023-6', 'June 2023', '2023-06-32'].some((d) => TALK_DATE.test(d))).toBe(
      false,
    );
  });
});

describe('talksByYear', () => {
  it('sorts newest first and groups by year', () => {
    const talks = ['2022-05', '2023', '2023-06-19', '2023-06'].map((date) => ({ date }));
    expect(talksByYear(talks)).toEqual([
      ['2023', [{ date: '2023-06-19' }, { date: '2023-06' }, { date: '2023' }]],
      ['2022', [{ date: '2022-05' }]],
    ]);
  });
});
