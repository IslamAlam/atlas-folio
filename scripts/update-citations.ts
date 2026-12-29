/**
 * update-citations.ts
 *
 * Fetches up-to-date citation counts for every publication that has a
 * `google_scholar_id` and a `doi` (or else an `arxiv` ID) in papers.bib, then writes the results
 * to src/data/citations.yml.
 *
 * Citation counts come from the OpenAlex API (https://openalex.org) — a fully
 * open, no-auth scholarly graph. The counts can differ from Google Scholar's,
 * which has no public API.
 *
 * Usage:
 *   yarn citations:update
 *   yarn citations:update --report report.md   # also write what changed as Markdown
 *
 * Run weekly by the "Update Citations" GitHub Actions workflow, which reads the `review` step output:
 * `true` when a count dropped to zero or could not be fetched, so a person should check it.
 */

import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import * as yaml from 'js-yaml';

import { getCitationDoi, parseBibtex } from '../src/utils/bibtex.ts';
import {
  applyCitationResults,
  type CitationLookup,
  fetchCitationCount,
} from '../src/utils/citations.ts';

// ─── Config ───────────────────────────────────────────────────────────────────

/** Delay (ms) between API requests — stays well within OpenAlex's rate limits. */
const REQUEST_DELAY_MS = 500;

/**
 * Contact email for OpenAlex's "polite pool" (higher rate limits, lower
 * chance of throttling). Replace with your own address before deploying.
 */
const POLITE_POOL_EMAIL = 'hello@example.com';

// ─── Paths ────────────────────────────────────────────────────────────────────

const root = process.cwd();
const bibPath = join(root, 'src/data/papers.bib');
const citationsPath = join(root, 'src/data/citations.yml');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Sleep for `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const { values: args } = parseArgs({ options: { report: { type: 'string' } } });

  // Parse BibTeX
  const bibRaw = readFileSync(bibPath, 'utf8');
  const entries = parseBibtex(bibRaw);

  // Find entries that have a google_scholar_id and a DOI or arXiv ID
  const targets = entries.filter((e) => e.fields.google_scholar_id && getCitationDoi(e));

  if (targets.length === 0) {
    console.log(
      'No entries with a google_scholar_id and a doi or arxiv found in papers.bib — nothing to update.',
    );
    return;
  }

  // Load existing citations.yml to preserve any manually-set entries
  let existing: Record<string, number> = {};
  try {
    const raw = readFileSync(citationsPath, 'utf8');
    const parsed = yaml.load(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      existing = parsed as Record<string, number>;
    }
  } catch {
    // File may not exist yet — start fresh
  }

  const lookups: CitationLookup[] = [];

  console.log(`\nFetching citation counts for ${targets.length} publication(s) via OpenAlex…\n`);

  for (const [i, entry] of targets.entries()) {
    if (i > 0) await sleep(REQUEST_DELAY_MS);
    const doi = getCitationDoi(entry);
    process.stdout.write(`  [${entry.key}] DOI: ${doi} … `);
    const result = await fetchCitationCount(doi, `atlas-folio/1.0 (mailto:${POLITE_POOL_EMAIL})`);
    console.log(typeof result === 'number' ? `${result.toLocaleString()} citations` : result);
    lookups.push({ key: entry.key, id: entry.fields.google_scholar_id!, result });
  }

  const { counts, changes, problems } = applyCitationResults(existing, lookups);

  const list = (title: string, lines: string[]) =>
    lines.length ? `${title}\n\n${lines.map((line) => `- ${line}`).join('\n')}\n` : '';
  const report = [list('**Please check:**', problems), list('**New counts:**', changes)]
    .filter(Boolean)
    .join('\n');
  console.log(`\n${report || 'No counts changed.'}`);
  if (args.report) writeFileSync(args.report, report, 'utf8');
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `review=${problems.length > 0}\n`);
  }

  // Leave the file alone when only its date would change
  if (changes.length === 0) return;

  // Write updated citations.yml
  const header = [
    '# Citation counts for the "Cited by" badges on the publications page.',
    '#',
    '# Keys are google_scholar_id values from papers.bib.',
    '# Counts come from OpenAlex (https://openalex.org) and can differ from Google Scholar.',
    '#',
    `# Last updated: ${new Date().toISOString().split('T')[0]}`,
    '# To refresh: yarn citations:update',
    '',
  ].join('\n');

  const body = yaml.dump(counts, { lineWidth: -1, sortKeys: true });
  writeFileSync(citationsPath, header + body, 'utf8');

  console.log(`✓ Updated ${citationsPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
