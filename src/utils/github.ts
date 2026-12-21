/**
 * Build-time GitHub data for the /repositories/ page.
 *
 * Replaces the third-party SVG card services (github-readme-stats,
 * github-profile-trophy), which kept going down or getting rate-limited.
 * Everything here runs during `astro build` / `astro dev` on the server, so
 * visitors' browsers never contact GitHub or Vercel, and the cards are plain
 * HTML styled with the site's own theme (light + dark).
 *
 * Auth: set GITHUB_TOKEN to raise the API limit from 60 to 5,000 requests
 * per hour. In GitHub Actions the built-in `secrets.GITHUB_TOKEN` is enough
 * (public data only). A build without a token needs ~2 + N requests
 * (N = pinned repos), so it works locally too.
 *
 * Resilience: responses are cached in memory (per process) and on disk
 * (node_modules/.cache, ignored by git). If GitHub is unreachable, the last
 * good disk copy is used; if there is none, the page renders without the
 * card instead of failing the build.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.github.com';
const CACHE_DIR = path.resolve('node_modules/.cache/github-data');
/** Fresh-enough window for the disk cache (dev restarts, repeated builds). */
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;

// ─── Types ──────────────────────────────────────────────────────────────────

/** Subset of the REST `GET /repos/{owner}/{repo}` payload we use. */
export interface GitHubRepoApi {
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  topics?: string[];
  homepage?: string | null;
  fork: boolean;
  archived: boolean;
  pushed_at: string;
  owner: { login: string };
}

/** Subset of the REST `GET /users/{username}` payload we use. */
export interface GitHubUserApi {
  login: string;
  name: string | null;
  html_url: string;
  bio: string | null;
  public_repos: number;
  followers: number;
  created_at: string;
}

export interface LanguageShare {
  name: string;
  count: number;
  /** 0–100, rounded to one decimal. */
  percent: number;
  color: string;
}

export interface GitHubProfileSummary {
  login: string;
  name: string;
  url: string;
  bio: string | null;
  publicRepos: number;
  followers: number;
  /** Stars on the user's own (non-fork) repositories. */
  stars: number;
  memberSince: number;
  languages: LanguageShare[];
}

export interface GitHubRepoSummary {
  fullName: string;
  name: string;
  owner: string;
  url: string;
  description: string | null;
  language: string | null;
  languageColor: string | null;
  stars: number;
  forks: number;
  topics: string[];
  homepage: string | null;
  archived: boolean;
  pushedAt: string;
}

// ─── Language colours (subset of github-linguist) ──────────────────────────

const LANGUAGE_COLORS: Record<string, string> = {
  Astro: '#ff5a03',
  C: '#555555',
  'C#': '#178600',
  'C++': '#f34b7d',
  CSS: '#663399',
  Cuda: '#3a4e3a',
  Dockerfile: '#384d54',
  Fortran: '#4d41b1',
  Go: '#00add8',
  HTML: '#e34c26',
  Java: '#b07219',
  JavaScript: '#f1e05a',
  Julia: '#a270ba',
  'Jupyter Notebook': '#da5b0b',
  Kotlin: '#a97bff',
  Lua: '#000080',
  MATLAB: '#e16737',
  Makefile: '#427819',
  Python: '#3572a5',
  R: '#198ce7',
  Ruby: '#701516',
  Rust: '#dea584',
  Shell: '#89e051',
  Svelte: '#ff3e00',
  Swift: '#f05138',
  TeX: '#3d6117',
  TypeScript: '#3178c6',
  Vue: '#41b883',
};
const FALLBACK_LANGUAGE_COLOR = '#8b949e';

export function languageColor(language: string | null | undefined): string | null {
  if (!language) return null;
  return LANGUAGE_COLORS[language] ?? FALLBACK_LANGUAGE_COLOR;
}

// ─── Pure helpers (unit-tested) ─────────────────────────────────────────────

/**
 * Top languages across a user's own repositories, weighted by repository
 * count (one primary language per repo). Forks and repos without a detected
 * language are ignored. The tail beyond `limit` is folded into "Other".
 */
export function aggregateLanguages(repos: GitHubRepoApi[], limit = 6): LanguageShare[] {
  const counts = new Map<string, number>();
  for (const repo of repos) {
    if (repo.fork || !repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  if (total === 0) return [];

  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const top = sorted.slice(0, limit);
  const otherCount = sorted.slice(limit).reduce((sum, [, n]) => sum + n, 0);

  const toShare = (name: string, count: number, color: string): LanguageShare => ({
    name,
    count,
    percent: Math.round((count / total) * 1000) / 10,
    color,
  });

  const shares = top.map(([name, count]) => toShare(name, count, languageColor(name)!));
  if (otherCount > 0) shares.push(toShare('Other', otherCount, FALLBACK_LANGUAGE_COLOR));
  return shares;
}

export function summarizeProfile(
  user: GitHubUserApi,
  repos: GitHubRepoApi[],
): GitHubProfileSummary {
  return {
    login: user.login,
    name: user.name ?? user.login,
    url: user.html_url,
    bio: user.bio,
    publicRepos: user.public_repos,
    followers: user.followers,
    stars: repos.filter((r) => !r.fork).reduce((sum, r) => sum + r.stargazers_count, 0),
    memberSince: new Date(user.created_at).getUTCFullYear(),
    languages: aggregateLanguages(repos),
  };
}

export function summarizeRepo(repo: GitHubRepoApi): GitHubRepoSummary {
  return {
    fullName: repo.full_name,
    name: repo.name,
    owner: repo.owner.login,
    url: repo.html_url,
    description: repo.description,
    language: repo.language,
    languageColor: languageColor(repo.language),
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    topics: repo.topics ?? [],
    homepage: repo.homepage || null,
    archived: repo.archived,
    pushedAt: repo.pushed_at,
  };
}

/** 1234 → "1.2k" */
export function compactNumber(n: number): string {
  if (n < 1000) return String(n);
  return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0).replace(/\.0$/, '')}k`;
}

// ─── Fetching with memory + disk cache ─────────────────────────────────────

const memoryCache = new Map<string, Promise<unknown>>();

function cacheFile(endpoint: string): string {
  return path.join(CACHE_DIR, `${endpoint.replace(/[^a-z0-9]+/gi, '_')}.json`);
}

async function readDiskCache<T>(endpoint: string): Promise<{ savedAt: number; data: T } | null> {
  try {
    return JSON.parse(await readFile(cacheFile(endpoint), 'utf8'));
  } catch {
    return null;
  }
}

async function writeDiskCache(endpoint: string, data: unknown): Promise<void> {
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(cacheFile(endpoint), JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Cache is best-effort.
  }
}

class GitHubNotFoundError extends Error {}

async function fetchFromApi<T>(endpoint: string): Promise<T> {
  const token = process.env.GITHUB_TOKEN || import.meta.env?.GITHUB_TOKEN;
  const res = await fetch(`${API}${endpoint}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'atlas-folio-build',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (res.status === 404) throw new GitHubNotFoundError(`GitHub: ${endpoint} not found`);
  if (!res.ok) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    throw new Error(
      `GitHub ${res.status} for ${endpoint}${remaining === '0' ? ' (rate limit reached; set GITHUB_TOKEN)' : ''}`,
    );
  }
  return (await res.json()) as T;
}

/**
 * GET a GitHub endpoint: fresh disk cache → API → stale disk cache.
 * Returns null (and logs a warning) when nothing is available, so a
 * GitHub outage never breaks the site build.
 */
async function getJson<T>(endpoint: string): Promise<T | null> {
  if (!memoryCache.has(endpoint)) {
    memoryCache.set(
      endpoint,
      (async () => {
        const cached = await readDiskCache<T>(endpoint);
        if (cached && Date.now() - cached.savedAt < CACHE_TTL_MS) return cached.data;
        try {
          const data = await fetchFromApi<T>(endpoint);
          await writeDiskCache(endpoint, data);
          return data;
        } catch (err) {
          if (err instanceof GitHubNotFoundError) {
            console.warn(`[github] ${err.message}: is it private, renamed or misspelled?`);
            return null;
          }
          if (cached) {
            console.warn(`[github] ${(err as Error).message}; using cached copy.`);
            return cached.data;
          }
          console.warn(`[github] ${(err as Error).message}; skipping.`);
          return null;
        }
      })(),
    );
  }
  return memoryCache.get(endpoint) as Promise<T | null>;
}

/** All public repos owned by `username` (follows pagination, max 1,000). */
async function getOwnedRepos(username: string): Promise<GitHubRepoApi[] | null> {
  const all: GitHubRepoApi[] = [];
  for (let page = 1; page <= 10; page++) {
    const batch = await getJson<GitHubRepoApi[]>(
      `/users/${username}/repos?type=owner&per_page=100&page=${page}`,
    );
    if (batch === null) return page === 1 ? null : all;
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

export async function getGitHubProfile(username: string): Promise<GitHubProfileSummary | null> {
  const [user, repos] = await Promise.all([
    getJson<GitHubUserApi>(`/users/${username}`),
    getOwnedRepos(username),
  ]);
  if (!user) return null;
  return summarizeProfile(user, repos ?? []);
}

export async function getGitHubRepo(fullName: string): Promise<GitHubRepoSummary | null> {
  const repo = await getJson<GitHubRepoApi>(`/repos/${fullName}`);
  return repo ? summarizeRepo(repo) : null;
}
