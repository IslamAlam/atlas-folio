/**
 * update-template.ts
 *
 * Brings a newer atlas-folio release into a site made from the template.
 *
 * Usage:
 *   yarn update:template             update to the latest release
 *   yarn update:template v1.11.0     update to that release (or main, for unreleased changes)
 *
 * Options:
 *   --dry-run       show what would change without changing anything
 *   --from <ref>    the release your copy started from, when it can't be worked out
 *   --no-install    don't run yarn install afterwards
 *   --repo <url>    take updates from a fork of the template
 *
 * "Use this template" gives a copy no shared history with the template, so a plain git merge can't
 * work. This finds the template version the copy started from (the first commit has exactly the
 * same files), then applies only what the template changed since, as a three-way merge. The version
 * is saved in .atlas-folio.json for the next update.
 *
 * Your content (OWNED below) is never touched. The result is staged, not committed, and it only runs
 * with no uncommitted changes, so `git reset --hard` undoes it.
 *
 * Keep this file free of imports other than Node's: sites older than this command run it on its own.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const DEFAULT_REPO = 'https://github.com/IslamAlam/atlas-folio.git';
const STATE_FILE = '.atlas-folio.json';
/** The template's branches and tags go here, away from the site's own tags. */
const REFS = 'refs/atlas-folio';

/** Paths that belong to the site. Folders end with a slash. */
const OWNED = [
  'src/content/',
  'src/data/',
  'src/assets/img/gallery/',
  'public/assets/img/',
  'public/assets/pdf/',
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  '.release-please-manifest.json',
  '.github/FUNDING.yml',
  '.github/assets/',
  '.github/ISSUE_TEMPLATE/',
  STATE_FILE,
];

/** Merged by key below instead of by line. */
const PACKAGE_FILES = ['package.json', 'yarn.lock'];

/** package.json fields that describe the site, not the template. */
const PACKAGE_IDENTITY = [
  'name',
  'description',
  'version',
  'author',
  'homepage',
  'repository',
  'bugs',
  'keywords',
  'license',
  'private',
];

const USAGE = `Usage: yarn update:template [version] [options]

Brings a newer atlas-folio release into your site and leaves your content alone.

  version         a release such as v1.11.0, or main; the latest release if left out
  --dry-run       show what would change without changing anything
  --from <ref>    the release your copy started from, when it can't be worked out
  --no-install    don't run yarn install afterwards
  --repo <url>    take updates from a fork of the template`;

type Json = Record<string, unknown>;

interface State {
  version: string;
  commit: string;
}

interface TreeFile {
  mode: string;
  sha: string;
  path: string;
}

function run(args: string[], options: { input?: string; env?: Record<string, string> } = {}) {
  const result = spawnSync('git', args, {
    encoding: 'utf8',
    input: options.input,
    env: { ...process.env, ...options.env },
    maxBuffer: 1024 ** 3,
  });
  if (result.error) throw new Error(`Could not run git: ${result.error.message}`);
  return result;
}

/** Runs git and returns what it printed; throws when it fails. */
function git(args: string[], options?: Parameters<typeof run>[1]): string {
  const result = run(args, options);
  if (result.status !== 0) throw new Error(`git ${args[0]} failed:\n${result.stderr.trim()}`);
  return result.stdout.trim();
}

/** The commit a ref points to, or null when there is none. */
function commitOf(ref: string): string | null {
  const result = run(['rev-parse', '--quiet', '--verify', '--end-of-options', `${ref}^{commit}`]);
  return result.status === 0 ? result.stdout.trim() : null;
}

/** The commit of a template release (with or without the v), its main branch, or a commit id. */
function templateCommit(name: string): string {
  const commit =
    commitOf(`${REFS}/tags/${name}`) ??
    commitOf(`${REFS}/tags/v${name}`) ??
    commitOf(`${REFS}/heads/${name}`) ??
    (/^[0-9a-f]{7,40}$/.test(name) ? commitOf(name) : null);
  if (!commit) throw new Error(`There is no atlas-folio version "${name}".`);
  return commit;
}

const isAncestor = (older: string, newer: string): boolean =>
  run(['merge-base', '--is-ancestor', older, newer]).status === 0;

const nulList = (text: string): string[] => text.split('\0').filter(Boolean);

function filesOf(commit: string): Map<string, TreeFile> {
  const files = new Map<string, TreeFile>();
  for (const line of nulList(git(['ls-tree', '-r', '-z', commit]))) {
    const [info = '', path = ''] = line.split('\t');
    const [mode = '', , sha = ''] = info.split(' ');
    files.set(path, { mode, sha, path });
  }
  return files;
}

/** Tests live next to the data they check, but they are template code. */
const isOwned = (path: string): boolean =>
  !/\.test\.tsx?$/.test(path) &&
  OWNED.some((owned) => (owned.endsWith('/') ? path.startsWith(owned) : path === owned));

/** A commit holding only the files that this command merges. Nothing points to it. */
function codeCommit(files: Map<string, TreeFile>, message: string, parent?: string): string {
  const folder = mkdtempSync(join(tmpdir(), 'atlas-folio-'));
  const env = { GIT_INDEX_FILE: join(folder, 'index') };
  try {
    const input = [...files.values()]
      .filter(({ path }) => !isOwned(path) && !PACKAGE_FILES.includes(path))
      .map(({ mode, sha, path }) => `${mode} ${sha}\t${path}\0`)
      .join('');
    git(['update-index', '-z', '--index-info'], { env, input });
    const tree = git(['write-tree'], { env });
    const who = { NAME: 'atlas-folio', EMAIL: 'atlas-folio@localhost' };
    return git(['commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', message], {
      env: Object.fromEntries(
        ['AUTHOR', 'COMMITTER'].flatMap((role) =>
          Object.entries(who).map(([key, value]) => [`GIT_${role}_${key}`, value]),
        ),
      ),
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Sort order of two version numbers or ranges such as v1.10.0 and ^1.9.2. */
function compareVersions(a: string, b: string): number {
  const numbers = (text: string) => (/\d+(\.\d+)*/.exec(text)?.[0] ?? '0').split('.').map(Number);
  const [left, right] = [numbers(a), numbers(b)];
  for (let i = 0; i < 3; i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Applies what the template changed in package.json to the site's own. A value that both changed
 * stays as the site has it and is listed in `kept`, except that the newer of two dependency versions
 * wins: Dependabot may have moved either side ahead.
 */
export function mergePackage(
  base: Json,
  ours: Json,
  theirs: Json,
): { merged: Json; kept: string[] } {
  const kept: string[] = [];
  const merge = (from: Json, own: Json, to: Json, path: string[]): Json => {
    const result: Json = { ...own };
    let added = false;
    for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
      if (path.length === 0 && PACKAGE_IDENTITY.includes(key)) continue;
      const [was, mine, now] = [from[key], own[key], to[key]];
      if (same(was, now) || same(mine, now)) continue;
      if (path.length === 0 && isObject(mine) && isObject(now)) {
        result[key] = merge(isObject(was) ? was : {}, mine, now, [key]);
      } else if (same(was, mine)) {
        if (now === undefined) delete result[key];
        else result[key] = now;
        added ||= mine === undefined;
      } else if (
        /dependencies$/i.test(path[0] ?? '') &&
        typeof mine === 'string' &&
        typeof now === 'string'
      ) {
        if (compareVersions(now, mine) > 0) result[key] = now;
      } else {
        kept.push([...path, key].join('.'));
      }
    }
    // Yarn keeps dependencies in alphabetical order.
    return added && /dependencies$/i.test(path[0] ?? '')
      ? Object.fromEntries(Object.entries(result).sort(([a], [b]) => (a < b ? -1 : 1)))
      : result;
  };
  return { merged: merge(base, ours, theirs, []), kept };
}

/** A new demo data file for the site: a YAML list keeps its documentation but loses its entries. */
export function starterData(path: string, text: string): string {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.trim() && !line.startsWith('#'));
  if (!/\.ya?ml$/.test(path) || !lines[start]?.startsWith('- ')) return text;
  const header = lines.slice(0, start).join('\n').trimEnd();
  return `${header}${header ? '\n\n' : ''}# Nothing here yet. Replace the [] with your first entry.\n[]\n`;
}

/** The template commit this site was last level with. */
function findBase(from: string | undefined): string {
  if (from) return templateCommit(from);
  if (existsSync(STATE_FILE)) {
    const { commit } = JSON.parse(readFileSync(STATE_FILE, 'utf8')) as Partial<State>;
    const found = typeof commit === 'string' ? commitOf(commit) : null;
    if (!found) throw new Error(`${STATE_FILE} names a commit that atlas-folio doesn't have.`);
    return found;
  }
  // A fork or clone shares the template's history.
  const shared = run(['merge-base', 'HEAD', `${REFS}/heads/main`]);
  if (shared.status === 0) return shared.stdout.trim();

  // A copy starts with a commit whose files are the template's, so their tree ids match.
  const known = new Map<string, string>();
  const format = '--format=%T %H';
  // Releases come last, so they win over other commits with the same files.
  for (const line of [
    ...git(['log', format, `--glob=${REFS}/*`]).split('\n'),
    ...git(['log', format, '--no-walk', `--glob=${REFS}/tags/*`]).split('\n'),
  ]) {
    const [tree = '', commit = ''] = line.split(' ');
    if (commit) known.set(tree, commit);
  }
  for (const tree of git(['log', '--format=%T', 'HEAD']).split('\n')) {
    const commit = known.get(tree);
    if (commit) return commit;
  }

  if (git(['rev-parse', '--is-shallow-repository']) === 'true') {
    throw new Error(
      "This clone doesn't have the full history. Run git fetch --unshallow, then try again.",
    );
  }
  throw new Error(
    "Couldn't work out which atlas-folio version this site started from. Look at the first entry of\n" +
      'CHANGELOG.md in your first commit, then name it, for example:\n' +
      '  yarn update:template --from v1.8.0',
  );
}

const showJson = (commit: string): Json =>
  JSON.parse(git(['show', `${commit}:package.json`])) as Json;

const list = (title: string, items: string[]): void => {
  if (items.length > 0) console.log(`\n${title}\n${items.map((item) => `  ${item}`).join('\n')}`);
};

function main(): void {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean' },
      from: { type: 'string' },
      'no-install': { type: 'boolean' },
      repo: { type: 'string', default: DEFAULT_REPO },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }

  process.chdir(git(['rev-parse', '--show-toplevel']));
  if (!values['dry-run'] && git(['status', '--porcelain'])) {
    throw new Error(
      'Commit or stash your changes first (git status must be clean), so you can undo the update.',
    );
  }

  console.log('Looking for new versions of atlas-folio…');
  git([
    'fetch',
    '--quiet',
    '--no-tags',
    '--prune',
    values.repo,
    `+refs/heads/main:${REFS}/heads/main`,
    `+refs/tags/*:${REFS}/tags/*`,
  ]);

  const releases = git(['for-each-ref', '--format=%(refname:lstrip=3)', `${REFS}/tags`])
    .split('\n')
    .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag))
    .sort(compareVersions);
  const target = templateCommit(positionals[0] ?? releases.at(-1) ?? 'main');
  const base = findBase(values.from);
  /** v1.10.1, or v1.10.1+abc1234 for a commit after that release. */
  const nameOf = (commit: string): string => {
    const version = `v${String(showJson(commit).version)}`;
    return commitOf(`${REFS}/tags/${version}`) === commit
      ? version
      : `${version}+${commit.slice(0, 7)}`;
  };
  const [oldName, newName] = [nameOf(base), nameOf(target)];
  if (isAncestor(target, base)) {
    console.log(`Already up to date: this site has atlas-folio ${oldName}.`);
    return;
  }

  const [baseFiles, targetFiles, siteFiles] = [base, target, 'HEAD'].map(filesOf) as [
    Map<string, TreeFile>,
    Map<string, TreeFile>,
    Map<string, TreeFile>,
  ];
  const isChanged = (path: string): boolean =>
    baseFiles.get(path)?.sha !== targetFiles.get(path)?.sha;
  // Pages import their data files, so a page that is new needs its file to exist.
  const newData = [...targetFiles.keys()].filter(
    (path) =>
      path.startsWith('src/data/') && isOwned(path) && !baseFiles.has(path) && !siteFiles.has(path),
  );

  console.log(`\nUpdating atlas-folio ${oldName} → ${newName}`);
  const web = values.repo.replace(/\.git$/, '');
  if (web.startsWith('https://')) console.log(`What changed: ${web}/compare/${base}...${target}`);

  if (values['dry-run']) {
    const changed = [...new Set([...baseFiles.keys(), ...targetFiles.keys()])]
      .filter((path) => isChanged(path) && !isOwned(path))
      .sort();
    list('Template files that changed:', changed);
    list('New data files:', newData);
    console.log('\nDry run: nothing changed.');
    return;
  }

  // Apply the template's changes to the code.
  const from = codeCommit(baseFiles, `atlas-folio ${oldName}`);
  const to = codeCommit(targetFiles, `atlas-folio ${newName}`, from);
  // Directory renames are off so that git never moves the site's own files.
  const pick = run([
    ...['-c', 'merge.directoryRenames=false'],
    ...['cherry-pick', '--no-commit', '--allow-empty', to],
  ]);
  const unmerged = () => nulList(git(['diff', '--name-only', '--diff-filter=U', '-z']));
  if (pick.status !== 0 && unmerged().length === 0) {
    throw new Error(`git could not apply the update:\n${pick.stderr.trim()}`);
  }

  // A file the site deleted stays deleted, even if the template went on changing it.
  const leftOut = unmerged().filter((path) => !siteFiles.has(path) && baseFiles.has(path));
  if (leftOut.length > 0) git(['rm', '--quiet', '--force', '--', ...leftOut]);

  for (const path of newData) {
    const text = run(['show', `${target}:${path}`]).stdout;
    writeFileSync(path, starterData(path, text));
  }

  const ownPackage = JSON.parse(readFileSync('package.json', 'utf8')) as Json;
  const { merged, kept } = mergePackage(showJson(base), ownPackage, showJson(target));
  const packageChanged = !same(ownPackage, merged);
  if (packageChanged) writeFileSync('package.json', `${JSON.stringify(merged, null, 2)}\n`);
  // With no packages of its own, the site can take the versions the template was tested with.
  const lock = 'yarn.lock';
  if (siteFiles.get(lock)?.sha === baseFiles.get(lock)?.sha && targetFiles.has(lock)) {
    writeFileSync(lock, run(['show', `${target}:${lock}`]).stdout);
  }

  const state: State = { version: newName, commit: target };
  writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
  git(['add', '--', STATE_FILE, 'package.json', ...newData]);
  if (existsSync(lock)) git(['add', '--', lock]);

  let installFailed = false;
  if (!values['no-install']) {
    console.log('\nInstalling packages…');
    const install = spawnSync('yarn', ['install'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    installFailed = install.status !== 0;
    if (existsSync(lock)) git(['add', '--', lock]);
  }

  const conflicts = unmerged();
  list('New data files, for you to fill in:', newData);
  list('Files you had deleted, left out:', leftOut);
  list('package.json values you had changed, left as they were:', kept);
  list(
    'You and the template both changed the same lines here. Edit each file, then git add it:',
    conflicts,
  );
  if (installFailed) console.log('\nyarn install failed (see above). Fix that before you commit.');

  console.log(`
${conflicts.length > 0 ? 'Almost done.' : 'Done.'} Nothing is committed yet. Next:
  1. ${conflicts.length > 0 ? "Fix the files listed above. Look for <<<<<<<: your lines come first, the template's after =======." : 'Look through the changes: git diff --cached'}
  2. Check the site: yarn test && yarn build, then yarn dev
  3. Commit: git commit -m "chore: update to atlas-folio ${newName}"
To undo the update instead: git reset --hard`);
}

// Only when run as a command, so the tests can import the functions above.
if (import.meta.main) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }
}
