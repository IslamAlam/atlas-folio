/**
 * setup.ts
 *
 * Turns a fresh copy of the template into your site: asks for your details, writes them to the
 * config, and removes the demo content.
 *
 * Usage:
 *   yarn setup
 *
 * Options:
 *   --dry-run        show what would change without changing anything
 *   --keep-demo      only fill in your details
 *   --yes            don't ask; take the answers from the options below
 *   --name, --email, --url, --job-title, --affiliation, --location, --summary,
 *   --github, --scholar, --orcid, --linkedin
 *   --hide "Books,Teaching"    pages to leave out of the menu
 *
 * It only runs with no uncommitted changes, so `git checkout .` undoes it.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

import prettier from 'prettier';

import {
  type Answers,
  hideFromMenu,
  leadingComment,
  menuLabels,
  setSiteValues,
  siteValues,
  starterCv,
  starterResume,
} from '../src/utils/setup.ts';

const SITE = 'src/config/site.ts';
const ASTRO_CONFIG = 'astro.config.mjs';
const DEMO_URL = 'https://example.com';

/** Folders whose files are all demo content. A .gitkeep keeps the folder itself. */
const DEMO_FOLDERS = [
  'src/content/posts',
  'src/content/projects',
  'src/content/people',
  'src/content/teaching',
  'src/content/announcements',
  'src/content/books',
  'src/content/gallery',
  'src/assets/img/gallery',
  'public/assets/img/book_covers',
  'public/assets/img/publication_preview',
  'public/assets/pdf',
];

const DEMO_FILES = [
  ...Array.from({ length: 12 }, (_, i) => `public/assets/img/${i + 1}.jpg`),
  ...['bohr', 'curie', 'heisenberg', 'planck', 'atlas-folio-card'].map(
    (name) => `public/assets/img/${name}.jpg`,
  ),
  // The Sponsor button would otherwise point at the theme maintainer.
  '.github/FUNDING.yml',
];

interface Question {
  key: keyof Answers;
  option: string;
  label: string;
  valid?: RegExp;
}

const OPTIONAL = /^/;
const QUESTIONS: Question[] = [
  { key: 'name', option: 'name', label: 'Your name' },
  { key: 'email', option: 'email', label: 'Email shown on the site', valid: /^\S+@\S+\.\S+$|^$/ },
  {
    key: 'url',
    option: 'url',
    label: 'Address of the site, e.g. https://jane-doe.org',
    valid: /^https?:\/\/[^\s/]+\/?$|^$/,
  },
  { key: 'jobTitle', option: 'job-title', label: 'Job title', valid: OPTIONAL },
  { key: 'affiliation', option: 'affiliation', label: 'University or company', valid: OPTIONAL },
  { key: 'location', option: 'location', label: 'City and country', valid: OPTIONAL },
  {
    key: 'researchSummary',
    option: 'summary',
    label: 'What you work on, in one sentence',
    valid: OPTIONAL,
  },
  { key: 'github', option: 'github', label: 'GitHub username', valid: /^[\w-]*$/ },
  {
    key: 'scholar',
    option: 'scholar',
    label: 'Google Scholar ID (after user= in your profile link)',
    valid: /^[\w-]*$/,
  },
  { key: 'orcid', option: 'orcid', label: 'ORCID iD', valid: /^(\d{4}-){3}\d{3}[\dX]$|^$/ },
  {
    key: 'linkedin',
    option: 'linkedin',
    label: 'LinkedIn username (after linkedin.com/in/)',
    valid: /^[^\s/]*$/,
  },
];

const read = (path: string): string => readFileSync(path, 'utf8');

/** Every file under a folder, as paths from the project root. */
const filesIn = (folder: string): string[] =>
  existsSync(folder)
    ? readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== '.gitkeep')
        .map((entry) => join(entry.parentPath, entry.name))
    : [];

/** A YAML data file with its documentation but no entries. */
const emptyYaml = (path: string, empty: '{}' | '[]'): string =>
  `${leadingComment(read(path), '#')}\n\n# Nothing here yet. Replace the ${empty} with your first entry.\n${empty}\n`;

/** The files that replace the demo's data, by path. */
function starterFiles(answers: Answers, today: string): Record<string, string> {
  const files: Record<string, string> = {
    'src/data/papers.bib': `${leadingComment(read('src/data/papers.bib'), '%')}\n`,
    'src/data/coauthors.yml': emptyYaml('src/data/coauthors.yml', '{}'),
    'src/data/citations.yml': emptyYaml('src/data/citations.yml', '{}'),
    'src/data/cv.yml': starterCv(answers),
    'src/data/resume.json': starterResume(answers),
    'src/data/travel-cities.json': '[]\n',
    'src/data/travel-countries.json': '[]\n',
    'src/data/travel-countries-geo.json': '{"type":"FeatureCollection","features":[]}',
    'src/data/repositories.yml': answers.github
      ? `github_users:\n  - ${answers.github}\n\ngithub_repos: []\n`
      : 'github_users: []\n\ngithub_repos: []\n',
    'src/data/about-short.mdx':
      'Write one or two paragraphs here, in `src/data/about-short.mdx`: what you work on and where you trained.\n',
    'src/data/about.mdx':
      'Tell the longer story here, in `src/data/about.mdx`: how you got into your field, what you work on and why.\n',
    'src/content/posts/hello-world.md': `---
title: Hello, world
date: ${today}
description: The first post on this site.
tags: [site]
categories: [general]
---

Edit or replace this post in \`src/content/posts/hello-world.md\`.
`,
  };
  // Pages whose data is a commented YAML list start empty.
  for (const path of ['src/data/talks.yml', 'src/data/study-areas.yml']) {
    if (existsSync(path)) files[path] = emptyYaml(path, '[]');
  }
  return files;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean' },
      'keep-demo': { type: 'boolean' },
      yes: { type: 'boolean', short: 'y' },
      hide: { type: 'string' },
      ...Object.fromEntries(QUESTIONS.map((q) => [q.option, { type: 'string' as const }])),
    },
  });
  const given = values as Record<string, string | boolean | undefined>;

  const status = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' });
  if (!given['dry-run'] && (status.status !== 0 || status.stdout.trim())) {
    throw new Error(
      'Commit or stash your changes first (git status must be clean), so you can undo the setup.',
    );
  }

  const siteSource = read(SITE);
  const pages = menuLabels(siteSource);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.on('SIGINT', () => process.exit(130));

  const ask = async ({ option, label, valid = /\S/ }: Question): Promise<string> => {
    const preset = given[option];
    if (typeof preset === 'string') {
      if (!valid.test(preset.trim()))
        throw new Error(`--${option} "${preset}" doesn't look right.`);
      return preset.trim();
    }
    if (given.yes) {
      if (!valid.test('')) throw new Error(`--${option} is needed with --yes.`);
      return '';
    }
    for (;;) {
      const answer = (await rl.question(`${label}${valid.test('') ? ' (optional)' : ''}: `)).trim();
      if (valid.test(answer)) return answer;
      console.log("  That doesn't look right. Please try again.");
    }
  };

  let hidden: string[];
  const answers = {} as Answers;
  try {
    for (const question of QUESTIONS) answers[question.key] = await ask(question);
    answers.url = answers.url.replace(/\/$/, '');

    const known = new Map(pages.map((page) => [page.toLowerCase(), page]));
    if (!given.yes && given.hide === undefined)
      console.log(`\nPages in the menu: ${pages.join(', ')}`);
    for (;;) {
      const text =
        typeof given.hide === 'string' || given.yes
          ? String(given.hide ?? '')
          : await rl.question('Pages to leave out, separated by commas (optional): ');
      const names = text.split(',').flatMap((name) => name.trim().toLowerCase() || []);
      const unknown = names.filter((name) => !known.has(name));
      hidden = names.flatMap((name) => known.get(name) ?? []);
      if (unknown.length === 0) break;
      const message = `Not in the menu: ${unknown.join(', ')}`;
      if (typeof given.hide === 'string') throw new Error(message);
      console.log(`  ${message}`);
    }

    const removed = given['keep-demo']
      ? []
      : [...DEMO_FOLDERS.flatMap(filesIn), ...DEMO_FILES.filter((file) => existsSync(file))];
    const today = new Date().toISOString().slice(0, 10);
    const written: Record<string, string> = given['keep-demo'] ? {} : starterFiles(answers, today);

    const site = hideFromMenu(setSiteValues(siteSource, siteValues(answers)), hidden);
    written[SITE] = await prettier.format(site, {
      ...(await prettier.resolveConfig(SITE)),
      filepath: SITE,
    });
    if (answers.url) written[ASTRO_CONFIG] = read(ASTRO_CONFIG).replace(DEMO_URL, answers.url);

    console.log(
      `\nWill write:\n${Object.keys(written)
        .map((file) => `  ${file}`)
        .join('\n')}`,
    );
    if (removed.length > 0) {
      console.log(`\nWill delete all ${removed.length} files in these places:`);
      for (const folder of new Set(removed.map((file) => dirname(file)))) {
        const names = removed.filter((file) => dirname(file) === folder);
        console.log(`  ${folder}/ (${names.length})`);
      }
    }
    if (given['dry-run']) {
      console.log('\nDry run: nothing changed.');
      return;
    }
    if (!given.yes && !/^y(es)?$/i.test((await rl.question('\nGo ahead? (y/N) ')).trim())) {
      console.log('Nothing changed.');
      return;
    }

    for (const file of removed) rmSync(file);
    if (!given['keep-demo']) {
      for (const folder of DEMO_FOLDERS) {
        rmSync(folder, { recursive: true, force: true });
        mkdirSync(folder, { recursive: true });
        writeFileSync(join(folder, '.gitkeep'), '');
      }
    }
    for (const [file, text] of Object.entries(written)) writeFileSync(file, text);
  } finally {
    rl.close();
  }

  console.log(`
Done. Next:
  1. Replace public/assets/img/prof_pic.webp with your photo (it still shows Einstein).
  2. Write src/data/about-short.mdx and src/data/about.mdx, and fill in src/data/cv.yml.
  3. Add papers with yarn new:pub <DOI>.
  4. Run yarn dev, look around, then commit. To undo everything: git checkout . && git clean -fd src public`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
