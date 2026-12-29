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
 * It only runs with no uncommitted changes, so `git checkout .` undoes it. Once the demo is gone it
 * refuses to clear content again, because that content is now yours.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';

import prettier from 'prettier';

import { parseOrcid } from '../src/utils/orcid.ts';
import {
  type Answers,
  cleanUrl,
  hideFromMenu,
  leadingComment,
  menuLabels,
  setSiteValues,
  siteValues,
  starterCv,
  starterResume,
  usernameFrom,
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

/** The theme's own issue forms, which make no sense on a personal site. */
const ISSUE_FORMS = '.github/ISSUE_TEMPLATE';

interface Question {
  key: keyof Answers;
  option: string;
  label: string;
  required?: boolean;
  /** Tidies an answer that isn't empty; null when it can't be right. */
  clean?: (answer: string) => string | null;
}

const QUESTIONS: Question[] = [
  { key: 'name', option: 'name', label: 'Your name', required: true },
  {
    key: 'email',
    option: 'email',
    label: 'Email shown on the site',
    clean: (answer) => (/^\S+@\S+\.\S+$/.test(answer) ? answer : null),
  },
  {
    key: 'url',
    option: 'url',
    label: 'Address of the site, e.g. https://jane-doe.org',
    clean: cleanUrl,
  },
  { key: 'jobTitle', option: 'job-title', label: 'Job title' },
  { key: 'affiliation', option: 'affiliation', label: 'University or company' },
  { key: 'location', option: 'location', label: 'City and country' },
  { key: 'researchSummary', option: 'summary', label: 'What you work on, in one sentence' },
  {
    key: 'github',
    option: 'github',
    label: 'GitHub username',
    clean: (answer) => usernameFrom(answer, 'github.com/'),
  },
  {
    key: 'scholar',
    option: 'scholar',
    label: 'Google Scholar ID (after user= in your profile link)',
    clean: (answer) => usernameFrom(answer, 'user='),
  },
  { key: 'orcid', option: 'orcid', label: 'ORCID iD', clean: parseOrcid },
  {
    key: 'linkedin',
    option: 'linkedin',
    label: 'LinkedIn username (after linkedin.com/in/)',
    clean: (answer) => usernameFrom(answer, 'linkedin.com/in/'),
  },
];

const USAGE = `Usage: yarn setup [options]

Asks for your details, writes them to the config and removes the demo content.

  --dry-run        show what would change without changing anything
  --keep-demo      only fill in your details
  --yes            don't ask; take the answers from the options below
  --hide "Books,Teaching"    pages to leave out of the menu
  ${QUESTIONS.map((q) => `--${q.option}`).join(', ')}`;

/** The cleaned answer, or null when it can't be used. */
function check({ required, clean }: Question, input: string): string | null {
  const answer = input.trim();
  if (!answer) return required ? null : '';
  return clean ? clean(answer) : answer;
}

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
      help: { type: 'boolean', short: 'h' },
      hide: { type: 'string' },
      ...Object.fromEntries(QUESTIONS.map((q) => [q.option, { type: 'string' as const }])),
    },
  });
  const given = values as Record<string, string | boolean | undefined>;

  if (given.help) {
    console.log(USAGE);
    return;
  }

  const status = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' });
  if (!given['dry-run'] && status.status !== 0) {
    throw new Error(
      'This folder is not a git repository, so the setup could not be undone. First run:\n' +
        '  git init && git add -A && git commit -m "Start from atlas-folio"',
    );
  }
  if (!given['dry-run'] && status.stdout.trim()) {
    throw new Error(
      'Commit or stash your changes first (git status must be clean), so you can undo the setup.',
    );
  }

  if (!given['keep-demo'] && !DEMO_FILES.some((file) => existsSync(file))) {
    throw new Error(
      `The demo content is already gone, so this would clear your own content. Edit ${SITE},\n` +
        'or run yarn setup --keep-demo to fill in your details again.',
    );
  }

  const siteSource = read(SITE);
  const pages = menuLabels(siteSource);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  rl.on('SIGINT', () => process.exit(130));

  const ask = async (question: Question): Promise<string> => {
    const { option, label, required } = question;
    const preset = given[option];
    if (typeof preset === 'string') {
      const answer = check(question, preset);
      if (answer === null) throw new Error(`--${option} "${preset}" doesn't look right.`);
      return answer;
    }
    if (given.yes) {
      if (required) throw new Error(`--${option} is needed with --yes.`);
      return '';
    }
    for (;;) {
      const answer = check(
        question,
        await rl.question(`${label}${required ? '' : ' (optional)'}: `),
      );
      if (answer !== null) return answer;
      console.log("  That doesn't look right. Please try again.");
    }
  };

  let hidden: string[];
  const answers = {} as Answers;
  try {
    for (const question of QUESTIONS) answers[question.key] = await ask(question);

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
      : [...DEMO_FOLDERS, ISSUE_FORMS]
          .flatMap(filesIn)
          .concat(DEMO_FILES.filter((file) => existsSync(file)));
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
  3. Add your papers: ${answers.orcid ? 'yarn import:orcid' : 'yarn import:orcid <your ORCID iD>'} adds all on your ORCID record,
     yarn new:pub <DOI> adds one.
  4. Run yarn dev, look around, then commit. To undo everything: git checkout . && git clean -fd src public`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
