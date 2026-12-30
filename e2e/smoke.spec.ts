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

test('blog categories are linked from the listing and can be sorted by name', async ({ page }) => {
  await page.goto('/blog/');
  await page.getByRole('link', { name: 'all categories' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Categories' })).toBeVisible();

  const links = page.locator('.category-list a');
  const names = await links.allTextContents();
  // The sort controls are only rendered when there is something to sort.
  if (names.length < 2) return;
  await page.getByRole('button', { name: 'Name', exact: true }).click();
  await expect(links).toHaveText([...names].sort((a, b) => a.localeCompare(b)));
});

test('reading progress bar follows the scroll in every post opened from the blog list', async ({
  page,
}) => {
  const bar = page.locator('#reading-progress');
  const post = page.locator('main a.post-title').first();
  await page.setViewportSize({ width: 1280, height: 300 }); // so even a short post scrolls

  await page.goto('/blog/');
  // The second visit is the one that matters: the bar's script has already run by then, and
  // the View Transition has replaced the element it first found.
  for (let visit = 0; visit < 2; visit++) {
    await post.click();
    await expect(page).toHaveURL(/\/blog\/.+/); // the blog list has a bar at 0 too
    await expect(bar).toHaveAttribute('aria-valuenow', '0');
    // Lazy images can make the page taller after a scroll, so scroll until the end is reached.
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(bar).toHaveAttribute('aria-valuenow', '100', { timeout: 500 });
    }).toPass({ timeout: 10_000 });
    await page.goBack();
    await expect(post).toBeVisible();
  }
});

test('reading progress bar updates when the page grows without a scroll', async ({ page }) => {
  const bar = page.locator('#reading-progress');
  // The bar's own value is compared with the real position, whatever images are still loading.
  const position = () =>
    page.evaluate(() => {
      const { scrollHeight } = document.documentElement;
      return String(Math.round((window.scrollY / (scrollHeight - window.innerHeight)) * 100));
    });
  await page.setViewportSize({ width: 1280, height: 300 }); // so even a short post scrolls

  await page.goto('/blog/');
  await page.locator('main a.post-title').first().click();
  await expect(bar).toHaveAttribute('aria-valuenow', '0');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(bar).not.toHaveAttribute('aria-valuenow', '0');

  await page.evaluate(() => {
    const block = document.createElement('div');
    block.style.height = '5000px';
    document.querySelector('main')?.append(block);
  });
  await expect(async () => {
    expect(Number(await position())).toBeLessThan(100);
    expect(await bar.getAttribute('aria-valuenow')).toBe(await position());
  }).toPass({ timeout: 5000 });
});

for (const path of ['/', '/cv/', '/publications/']) {
  test(`reading progress bar fills on ${path}`, async ({ page }) => {
    const bar = page.locator('#reading-progress');
    await page.setViewportSize({ width: 1280, height: 300 });
    await page.goto(path);
    await expect(bar).toHaveCount(1);
    await expect(bar).toHaveAttribute('aria-valuenow', '0');
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(bar).toHaveAttribute('aria-valuenow', '100', { timeout: 500 });
    }).toPass({ timeout: 10_000 });
  });
}

test('reading progress bar sits on the bottom edge of the navbar, below open menus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 300 });
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const bar = page.locator('#reading-progress');
  await expect(bar).not.toHaveAttribute('aria-valuenow', '0');
  const bottom = (selector: string) =>
    page.locator(selector).evaluate((el) => el.getBoundingClientRect().bottom);
  expect(await bottom('#reading-progress')).toBe(await bottom('nav.navbar'));

  await page.locator('.nav-dropdown').first().hover();
  const menu = page.locator('.nav-dropdown-menu').first();
  await expect(menu).toHaveCSS('opacity', '1');
  const onTop = await bar.evaluate((el) => {
    const open = document.querySelector('.nav-dropdown-menu')!.getBoundingClientRect();
    const { top } = el.getBoundingClientRect();
    return document.elementFromPoint(open.left + open.width / 2, top + 1)?.id;
  });
  expect(onTop).not.toBe('reading-progress');
});

test('publications page loads', async ({ page }) => {
  await page.goto('/publications/');
  await expect(page.locator('main')).toBeVisible();
  await expect(page).toHaveTitle(/publications/i);
});

test('research map lists every area and its pins open a popup', async ({ page }) => {
  await page.goto('/research-map/');
  const areas = page.locator('.area');
  // Without study areas the page only shows a placeholder.
  if ((await areas.count()) === 0) return;
  await expect(page.locator('.research-map-pin')).toHaveCount(await areas.count());

  await areas
    .first()
    .getByRole('button', { name: /show .* on the map/i })
    .click();
  const name = (await areas.first().locator('h2').textContent())?.trim() ?? '';
  await expect(page.locator('.leaflet-popup-content')).toContainText(name);
});

test('projects page loads', async ({ page }) => {
  await page.goto('/projects/');
  await expect(page.locator('main')).toBeVisible();
  await expect(page).toHaveTitle(/projects/i);
});

test('talks page loads', async ({ page }) => {
  await page.goto('/talks/');
  await expect(page.getByRole('heading', { level: 1, name: 'Talks' })).toBeVisible();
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

test('palette picker switches the color theme and remembers it', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.locator('[data-palette-button]:visible').click();
  const menu = page.locator('[data-palette-menu]:visible');
  await expect(menu).toBeVisible();
  await menu.locator('[data-palette-option="ocean"]').click();

  await expect(html).toHaveAttribute('data-palette', 'ocean');
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(
    before,
  );

  // Restored by the inline script on the next page, alongside dark mode
  await page.goto('/blog/');
  await expect(html).toHaveAttribute('data-palette', 'ocean');
  await expect(page.locator('[data-palette-option="ocean"]').first()).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('navbar links are present on homepage', async ({ page }) => {
  await page.goto('/');
  const nav = page.locator('nav');
  await expect(nav).toBeVisible();
});

test('404 page returns not-found response', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist/');
  expect(response?.status()).toBe(404);
});

test('footer year follows the current date, also after in-site navigation', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2031-06-15T12:00:00Z'));
  await page.goto('/');
  const footer = page.locator('#site-footer');
  await expect(footer).toContainText('© Copyright 2031');
  await page.locator('nav a[href$="/cv/"]').first().click();
  await expect(page).toHaveURL(/\/cv\/$/);
  await expect(footer).toContainText('© Copyright 2031');
});

test('footer stays on screen and never covers the end of the page', async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 375, height: 700 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/publications/');
    const footer = page.locator('#site-footer');
    await expect(footer).toBeInViewport({ ratio: 1 });
    // `sticky` would move with the page during the macOS/iOS overscroll bounce
    await expect(footer).toHaveCSS('position', 'fixed');
    // Late images and badges can still make the page longer, so scroll again until it settles.
    // Allow under 1px for scroll positions that round.
    await expect
      .poll(() =>
        page.evaluate(() => {
          window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
          const box = (id: string) => document.getElementById(id)!.getBoundingClientRect();
          return box('site-footer').top - box('main-content').bottom;
        }),
      )
      .toBeGreaterThan(-1);
    await expect(footer).toBeInViewport({ ratio: 1 });
  }
});

// ── Readability ───────────────────────────────────────────────────────────────

test('homepage shows each contact link once', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page
    .locator('main .social-link, .identity-rail .social-link')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThan(0);
  expect(new Set(hrefs).size).toBe(hrefs.length);
});

test('lists in posts have markers', async ({ page }) => {
  await page.goto('/blog/');
  await page.locator('main a.post-title').first().click();
  const styles = await page.locator('#post-content').evaluate((post) =>
    ['ul', 'ol'].map((tag) => {
      const list = post.appendChild(document.createElement(tag));
      return getComputedStyle(list).listStyleType;
    }),
  );
  expect(styles).toEqual(['disc', 'decimal']);
});
