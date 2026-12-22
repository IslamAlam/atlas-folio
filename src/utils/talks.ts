/** Talks page helpers: links inherited from papers.bib, dates and ordering. */
import type { BibEntry } from './bibtex';

export const TALK_TYPES = {
  talk: 'Talk',
  invited: 'Invited talk',
  keynote: 'Keynote',
  poster: 'Poster',
  lecture: 'Lecture',
} as const;

export type TalkType = keyof typeof TALK_TYPES;

/** "YYYY", "YYYY-MM" or "YYYY-MM-DD". */
export const TALK_DATE = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;

export interface TalkMaterial {
  slides?: string;
  poster?: string;
  video?: string;
}

const MATERIAL = [
  ['slides', 'Slides'],
  ['poster', 'Poster'],
  ['video', 'Video'],
] as const;

/**
 * Links for a talk's slides, poster and video. Whatever the talk doesn't set comes from its
 * paper in papers.bib. File names are resolved against `pdfDir`.
 */
export function talkLinks(
  talk: TalkMaterial,
  paper: BibEntry | undefined,
  pdfDir: string,
): { label: string; href: string }[] {
  return MATERIAL.flatMap(([field, label]) => {
    const value = talk[field] ?? paper?.fields[field];
    if (!value) return [];
    return [{ label, href: /^https?:\/\//.test(value) ? value : `${pdfDir}${value}` }];
  });
}

/** "2023-06" → "Jun 2023", "2023-06-19" → "19 Jun 2023", "2023" → "2023". */
export function formatTalkDate(date: string): string {
  const [year, month, day] = date.split('-');
  if (!month) return year;
  const name = new Date(Date.UTC(Number(year), Number(month) - 1)).toLocaleDateString('en-US', {
    month: 'short',
    timeZone: 'UTC',
  });
  return [day && Number(day), name, year].filter(Boolean).join(' ');
}

/** Group talks by year, newest first; talks without a month go last in their year. */
export function talksByYear<T extends { date: string }>(talks: T[]): [string, T[]][] {
  const years = new Map<string, T[]>();
  for (const talk of [...talks].sort((a, b) => b.date.localeCompare(a.date))) {
    const year = talk.date.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), talk]);
  }
  return [...years];
}
