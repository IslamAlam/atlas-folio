/**
 * new-publication.ts
 *
 * Adds a publication to src/data/papers.bib in the format the content checks expect.
 *
 * Usage:
 *   yarn new:pub 10.1109/TGRS.2024.3520387     # DOI, or a https://doi.org/ link
 *   yarn new:pub 2504.08909                    # arXiv ID, or an arxiv.org link
 *   yarn new:pub                               # no DOI: asks for the details
 *
 * Options:
 *   --abbr TGRS    venue badge (guessed when omitted)
 *   --selected     also show it under Selected Publications on the home page
 *   --dry-run      print the entry without changing papers.bib
 *
 * Metadata comes from doi.org, which covers Crossref, DataCite and arXiv.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

import { parseBibtex } from '../src/utils/bibtex.ts';
import {
  type CslWork,
  findDuplicate,
  formatEntry,
  insertEntry,
  parsePublicationId,
  type Publication,
  publicationFromCsl,
  type PublicationId,
} from '../src/utils/new-publication.ts';

const BIB_PATH = join(process.cwd(), 'src/data/papers.bib');
const TIMEOUT_MS = 20_000;

const USAGE = `Usage: yarn new:pub [DOI or arXiv ID] [--abbr BADGE] [--selected] [--dry-run]
Leave out the DOI to type the details in.`;

async function fetchWork(id: PublicationId): Promise<CslWork> {
  const res = await fetch(`https://doi.org/${encodeURI(id.doi)}`, {
    headers: { Accept: 'application/vnd.citationstyles.csl+json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) throw new Error(`doi.org doesn't know ${id.doi}. Check for a typo.`);
  if (!res.ok)
    throw new Error(`doi.org answered HTTP ${res.status} for ${id.doi}. Try again later.`);
  return (await res.json()) as CslWork;
}

async function askForDetails(): Promise<Publication> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.on('SIGINT', () => process.exit(130));
  const ask = async (label: string, valid = /\S/): Promise<string> => {
    for (;;) {
      const answer = (await rl.question(`${label}: `)).trim();
      if (valid.test(answer)) return answer;
      console.log('  Please try again.');
    }
  };
  try {
    const types: Record<string, string> = {
      1: 'article',
      2: 'inproceedings',
      3: 'phdthesis',
      4: 'mastersthesis',
      5: 'techreport',
      6: 'misc',
    };
    const type = await ask(
      'Type (1 journal, 2 conference, 3 PhD thesis, 4 MSc thesis, 5 report, 6 other)',
      /^[1-6]$/,
    );
    return {
      type: types[type],
      title: await ask('Title'),
      author: await ask('Authors ("Last, First and Last, First")'),
      year: await ask('Year', /^\d{4}$/),
      venue: await ask('Journal, conference or institution'),
      pages: await ask('Pages (optional)', /^/),
      html: await ask('Link to the paper (optional)', /^$|^https?:\/\/\S+$/),
      abstract: await ask('Abstract (optional)', /^/),
    };
  } finally {
    rl.close();
  }
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      abbr: { type: 'string' },
      selected: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  if (positionals.length > 1) throw new Error(`Add one publication at a time.\n${USAGE}`);

  const bib = readFileSync(BIB_PATH, 'utf8');
  const entries = parseBibtex(bib);

  let pub: Publication;
  if (positionals.length === 1) {
    const id = parsePublicationId(positionals[0]);
    if (!id) throw new Error(`"${positionals[0]}" isn't a DOI or arXiv ID.\n${USAGE}`);
    const duplicate = findDuplicate(id, entries);
    if (duplicate) throw new Error(`Already in papers.bib as ${duplicate.key}.`);
    pub = publicationFromCsl(await fetchWork(id), id);
    const missing = (['title', 'author', 'year'] as const).filter((field) => !pub[field]);
    if (missing.length > 0) {
      throw new Error(
        `doi.org has no ${missing.join(', ')} for this DOI. Run yarn new:pub without it.`,
      );
    }
  } else {
    pub = await askForDetails();
  }

  const { key, text } = formatEntry(
    { ...pub, abbr: values.abbr, selected: values.selected },
    entries,
  );
  console.log(`\n${text}`);
  if (values['dry-run']) return;

  writeFileSync(BIB_PATH, insertEntry(bib, text), 'utf8');
  console.log(`Added ${key} to src/data/papers.bib.

Next:
  1. Check the entry, above all the "abbr" badge.
  2. Optional: save a thumbnail (JPEG, about 640 px wide) as
     public/assets/img/publication_preview/${pub.year}-venue-topic.jpg and add
     preview = {${pub.year}-venue-topic.jpg}.
  3. Run yarn check:content.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
