import { expect, type Page, test } from '@playwright/test';

// ── Page load smoke tests ─────────────────────────────────────────────────────

// `src/config/site.ts` can't be imported here (it reads Astro's `import.meta.env`), so the
// author name is taken from the `<meta name="author">` tag that Base.astro renders from
// `site.author.name` on every page.
async function authorName(page: Page): Promise<string> {
  const name = await page.locator('meta[name="author"]').getAttribute('content');
  expect(name, 'meta[name="author"] should be set from site.author.name').toBeTruthy();
  return name ?? '';
}

test('homepage title is the author name', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(await authorName(page));
  await expect(page.locator('main')).toBeVisible();
});

test('inner page titles end with the author name', async ({ page }) => {
  await page.goto('/publications/');
  const name = await authorName(page);
  expect(await page.title()).toBe(`Publications | ${name}`);
});

test('blog listing page loads', async ({ page }) => {
  await page.goto('/blog/');
  await expect(page.locator('main')).toBeVisible();
  await expect(page).toHaveTitle(/blog/i);
});

test('publications page loads', async ({ page }) => {
  await page.goto('/publications/');
  await expect(page.locator('main')).toBeVisible();
  await expect(page).toHaveTitle(/publications/i);
});

test('projects page loads', async ({ page }) => {
  await page.goto('/projects/');
  await expect(page.locator('main')).toBeVisible();
  await expect(page).toHaveTitle(/projects/i);
});

test('cv page loads', async ({ page }) => {
  await page.goto('/cv/');
  await expect(page.locator('main')).toBeVisible();
  await expect(page).toHaveTitle(/cv/i);
});

// ── Dark mode ─────────────────────────────────────────────────────────────────

test('dark mode preference persists after navigation', async ({ page }) => {
  await page.goto('/');

  // Set dark mode via localStorage (simulates user toggling to dark)
  await page.evaluate(() => {
    localStorage.setItem('theme', 'dark');
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  // Navigate away and back — theme should be restored by the inline script
  await page.goto('/blog/');
  const theme = await page.locator('html').getAttribute('data-theme');
  expect(theme).toBe('dark');
});

test('light mode preference persists after navigation', async ({ page }) => {
  await page.goto('/');

  await page.evaluate(() => {
    localStorage.setItem('theme', 'light');
    document.documentElement.setAttribute('data-theme', 'light');
  });

  await page.goto('/publications/');
  const theme = await page.locator('html').getAttribute('data-theme');
  expect(theme).toBe('light');
});

// ── Navigation ────────────────────────────────────────────────────────────────

test('navbar links are present on homepage', async ({ page }) => {
  await page.goto('/');
  const nav = page.locator('nav');
  await expect(nav).toBeVisible();
});

test('404 page returns not-found response', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist/');
  expect(response?.status()).toBe(404);
});
