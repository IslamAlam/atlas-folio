/**
 * import-orcid.ts
 *
 * Adds every publication on an ORCID record that src/data/papers.bib doesn't have yet.
 *
 * Usage:
 *   yarn import:orcid 0000-0002-1825-0097   # ORCID iD, or an https://orcid.org/ link
 *   yarn import:orcid                       # uses socials.orcid_id from src/config/site.ts
 *
 * Options:
 *   --dry-run      print the entries without changing papers.bib
 *
 * The list comes from ORCID's public API and each paper's metadata from doi.org.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { parseBibtex } from '../src/utils/bibtex.ts';
import { formatEntry, insertEntry, publicationFromCsl } from '../src/utils/new-publication.ts';
import {
  type OrcidWorks,
  parseOrcid,
  pickTitle,
  planImport,
  readWorks,
} from '../src/utils/orcid.ts';
import { fetchWork } from './fetch-work.ts';

const BIB_PATH = join(process.cwd(), 'src/data/papers.bib');
const SITE_PATH = join(process.cwd(), 'src/config/site.ts');
const TIMEOUT_MS = 20_000;

const USAGE = `Usage: yarn import:orcid [ORCID iD] [--dry-run]
Leave out the iD to use socials.orcid_id from src/config/site.ts.`;

async function fetchRecord(orcid: string): Promise<OrcidWorks> {
  const res = await fetch(`https://pub.orcid.org/v3.0/${orcid}/works`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 404) throw new Error(`ORCID has no record ${orcid}. Check for a typo.`);
  if (!res.ok) throw new Error(`ORCID answered HTTP ${res.status}. Try again later.`);
  return (await res.json()) as OrcidWorks;
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { 'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  const input =
    positionals[0] ?? /^\s*orcid_id:\s*'([^']+)'/m.exec(readFileSync(SITE_PATH, 'utf8'))?.[1];
  if (!input || positionals.length > 1) throw new Error(USAGE);
  const orcid = parseOrcid(input);
  if (!orcid) throw new Error(`"${input}" isn't a valid ORCID iD.\n${USAGE}`);

  let bib = readFileSync(BIB_PATH, 'utf8');
  const entries = parseBibtex(bib);
  const works = readWorks(await fetchRecord(orcid));
  if (works.length === 0) {
    console.log(`The ORCID record ${orcid} has no public works.`);
    return;
  }
  const { known, toAdd, noId } = planImport(works, entries);
  console.log(`${known.length} already in papers.bib, ${toAdd.length} to add.\n`);

  let added = 0;
  const failed: string[] = [];
  for (const { id, title } of toAdd) {
    try {
      const pub = publicationFromCsl(
        await fetchWork(id),
        // With both IDs, the DOI leads to the published version and arXiv is only a link.
        id.doi.toLowerCase().startsWith('10.48550/') ? id : { doi: id.doi },
      );
      const missing = (['title', 'author', 'year'] as const).filter((field) => !pub[field]);
      if (missing.length > 0) throw new Error(`doi.org has no ${missing.join(', ')} for it.`);
      const { key, text } = formatEntry(
        { ...pub, title: pickTitle(title, pub.title), arxiv: id.arxiv },
        entries,
      );
      entries.push(...parseBibtex(text));
      bib = insertEntry(bib, text);
      added++;
      console.log(values['dry-run'] ? text : `  + ${key}`);
    } catch (err) {
      failed.push(`${title}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (added > 0 && !values['dry-run']) writeFileSync(BIB_PATH, bib, 'utf8');

  console.log(
    values['dry-run']
      ? `\nDry run: ${added} entries not saved.`
      : `\nAdded ${added} to src/data/papers.bib.`,
  );
  if (noId.length > 0) {
    console.log('\nNo DOI or arXiv ID on ORCID. Add these with yarn new:pub:');
    for (const work of noId) console.log(`  - ${work.title}${work.year && ` (${work.year})`}`);
  }
  if (failed.length > 0) {
    console.log('\nCould not be added. Run the command again to retry only these:');
    for (const line of failed) console.log(`  - ${line}`);
    process.exitCode = 1;
  }
  if (added > 0 && !values['dry-run']) {
    console.log(`
Next:
  1. Check the new entries, above all the "abbr" badges and the abstracts.
  2. Mark the papers for your home page with selected = {true}.
  3. Run yarn check:content.`);
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
