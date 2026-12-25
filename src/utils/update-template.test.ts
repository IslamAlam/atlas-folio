// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { mergePackage, starterData } from '../../scripts/update-template';

const SCRIPT = resolve('scripts/update-template.ts');

/** Git sets GIT_DIR and friends in hooks; they would point these tests at the real repository. */
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.org',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.org',
};

const lines = (...changes: [number, string][]): string =>
  Array.from({ length: 20 }, (_, i) => changes.find(([n]) => n === i)?.[1] ?? `line ${i}`).join(
    '\n',
  ) + '\n';

const pkg = (name: string, version: string, dependencies: Record<string, string>): string =>
  `${JSON.stringify({ name, version, dependencies }, null, 2)}\n`;

let root: string;
let template: string;
let site: string;

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim();

function write(folder: string, files: Record<string, string | null>): void {
  for (const [path, text] of Object.entries(files)) {
    const file = join(folder, path);
    mkdirSync(dirname(file), { recursive: true });
    if (text === null) rmSync(file);
    else writeFileSync(file, text);
  }
}

function commit(folder: string, message: string, files: Record<string, string | null>): void {
  write(folder, files);
  git(folder, 'add', '-A');
  git(folder, 'commit', '-q', '-m', message);
}

const read = (path: string): string => readFileSync(join(site, path), 'utf8');

function update(...args: string[]) {
  const result = spawnSync(
    process.execPath,
    [SCRIPT, '--no-install', '--repo', template, ...args],
    { cwd: site, env, encoding: 'utf8' },
  );
  return { status: result.status, output: result.stdout + result.stderr };
}

const V1 = {
  'package.json': pkg('atlas-folio', '1.0.0', { astro: '^7.0.0' }),
  'src/config/site.ts': lines([2, "name: 'Einstein'"]),
  'src/pages/books.astro': 'books v1\n',
  'src/pages/index.astro': 'index v1\n',
  'src/content/posts/demo.md': 'demo\n',
  'src/data/papers.bib': 'demo papers\n',
  'src/data/content.test.ts': 'test v1\n',
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'update-template-test-'));
  template = join(root, 'template');
  site = join(root, 'site');
  mkdirSync(template);
  mkdirSync(site);
  git(template, 'init', '-q', '-b', 'main');
  commit(template, 'v1', V1);
  git(template, 'tag', 'v1.0.0');
  commit(template, 'v1.1', {
    'package.json': pkg('atlas-folio', '1.1.0', { astro: '^7.1.0', leaflet: '^1.0.0' }),
    'src/config/site.ts': lines([2, "name: 'Einstein'"], [15, 'talks: true']),
    'src/pages/books.astro': 'books v2\n',
    'src/pages/index.astro': 'index v2\n',
    'src/pages/talks.astro': 'talks\n',
    'src/content/posts/demo-2.md': 'more demo\n',
    'src/data/papers.bib': 'demo papers 2\n',
    'src/data/content.test.ts': 'test v2\n',
    'src/data/talks.yml': '# Talks\n\n- id: demo\n',
  });
  git(template, 'tag', 'v1.1.0');
  commit(template, 'unreleased', { 'src/pages/index.astro': 'index v3\n' });

  // "Use this template": the same files in a new history.
  git(site, 'init', '-q', '-b', 'main');
  commit(site, 'Initial commit', V1);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

// Each run starts Node and many git processes, which is slow on a busy machine.
describe('update:template', { timeout: 30_000 }, () => {
  it('updates the code to the latest release and leaves content alone', () => {
    commit(site, 'my site', {
      'package.json': pkg('jane-site', '3.0.0', { astro: '^7.0.0', mine: '^1.0.0' }),
      'src/config/site.ts': lines([2, "name: 'Jane'"]),
      'src/pages/books.astro': null,
      'src/content/posts/demo.md': null,
      'src/content/posts/mine.md': 'mine\n',
      'src/data/papers.bib': 'my papers\n',
    });
    // The site's own release has the same name as the template's.
    git(site, 'tag', 'v1.1.0');

    const { status, output } = update();
    expect(output).toContain('v1.0.0 → v1.1.0');
    expect(status).toBe(0);

    expect(read('src/config/site.ts')).toBe(lines([2, "name: 'Jane'"], [15, 'talks: true']));
    expect(read('src/pages/index.astro')).toBe('index v2\n');
    expect(read('src/pages/talks.astro')).toBe('talks\n');
    expect(read('src/data/content.test.ts')).toBe('test v2\n');
    expect(JSON.parse(read('package.json'))).toEqual({
      name: 'jane-site',
      version: '3.0.0',
      dependencies: { astro: '^7.1.0', leaflet: '^1.0.0', mine: '^1.0.0' },
    });

    expect(read('src/data/papers.bib')).toBe('my papers\n');
    expect(read('src/content/posts/mine.md')).toBe('mine\n');
    expect(existsSync(join(site, 'src/content/posts/demo.md'))).toBe(false);
    expect(existsSync(join(site, 'src/content/posts/demo-2.md'))).toBe(false);
    expect(existsSync(join(site, 'src/pages/books.astro'))).toBe(false);
    expect(read('src/data/talks.yml')).toMatch(/^# Talks\n[^-]*\n\[\]\n$/);

    // Everything is staged, and undoing it leaves nothing behind.
    expect(git(site, 'diff', '--name-only')).toBe('');
    git(site, 'reset', '-q', '--hard');
    expect(git(site, 'status', '--porcelain')).toBe('');
  });

  it('starts the next update from the saved version', () => {
    update();
    git(site, 'commit', '-q', '-m', 'update');
    expect(update().output).toContain('Already up to date');

    const { output } = update('main');
    expect(output).toContain('v1.1.0 → v1.1.0+');
    expect(read('src/pages/index.astro')).toBe('index v3\n');
  });

  it('marks and lists the lines that both sides changed', () => {
    commit(site, 'my site', { 'src/config/site.ts': lines([15, 'mine: true']) });
    const { output } = update();
    expect(output).toMatch(/both changed[^\n]*\n {2}src\/config\/site\.ts/);
    expect(read('src/config/site.ts')).toContain('<<<<<<<');
    expect(git(site, 'diff', '--name-only', '--diff-filter=U')).toBe('src/config/site.ts');
  });

  it('works for a clone that shares the template history', () => {
    rmSync(site, { recursive: true });
    git(root, 'clone', '-q', '--no-tags', template, site);
    git(site, 'reset', '-q', '--hard', 'HEAD~2');
    commit(site, 'my site', { 'src/data/papers.bib': 'my papers\n' });
    expect(update().output).toContain('v1.0.0 → v1.1.0');
    expect(read('src/data/papers.bib')).toBe('my papers\n');
  });

  it('asks for the version when the first commit is not an exact copy', () => {
    rmSync(join(site, '.git'), { recursive: true });
    git(site, 'init', '-q', '-b', 'main');
    commit(site, 'start', { 'src/pages/index.astro': 'index v1, edited\n' });
    const failed = update();
    expect(failed.status).toBe(1);
    expect(failed.output).toContain('--from');
    expect(update('--from', 'v1.0.0').output).toContain('v1.0.0 → v1.1.0');
  });

  it('changes nothing with --dry-run or when there are uncommitted changes', () => {
    expect(update('--dry-run').output).toContain('src/pages/talks.astro');
    expect(git(site, 'status', '--porcelain')).toBe('');

    write(site, { 'src/data/papers.bib': 'unsaved\n' });
    const refused = update();
    expect(refused.status).toBe(1);
    expect(refused.output).toContain('Commit or stash');
    expect(read('src/data/papers.bib')).toBe('unsaved\n');
  });
});

describe('mergePackage', () => {
  it('keeps the newer dependency version and values the site changed', () => {
    const { merged, kept } = mergePackage(
      {
        version: '1.0.0',
        scripts: { build: 'a', old: 'x' },
        dependencies: { b: '^1.9.0', c: '1' },
      },
      { version: '9.0.0', scripts: { build: 'z', old: 'x' }, dependencies: { b: '^1.10.0' } },
      { version: '1.1.0', scripts: { build: 'b' }, dependencies: { a: '1', b: '^1.9.5', c: '1' } },
    );
    expect(merged).toEqual({
      version: '9.0.0',
      scripts: { build: 'z' },
      dependencies: { a: '1', b: '^1.10.0' },
    });
    expect(kept).toEqual(['scripts.build']);
  });
});

describe('starterData', () => {
  it('empties YAML lists only', () => {
    expect(starterData('a.yml', '# Help\n\n- id: x\n')).toContain('# Help\n');
    expect(starterData('a.yml', '# Help\n\n- id: x\n')).toMatch(/\n\[\]\n$/);
    expect(starterData('a.yml', 'key: value\n')).toBe('key: value\n');
    expect(starterData('a.json', '[1]')).toBe('[1]');
  });
});
