import { expect, test } from '@playwright/test';

test('the table of contents marks the section being read, scrolling down and back up', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  const posts = page.locator('main a.post-title');
  const links = page.locator('.toc a');
  const marked = page.locator('.toc a[aria-current]');

  // The second post is the one that matters: the script has already run by then, and the
  // View Transition has replaced the list it first found.
  await page.goto('/blog/');
  for (const index of [0, 1]) {
    await posts.nth(index).click();
    await expect(links.nth(1)).toBeVisible();
    await expect(marked).toHaveCount(0); // still in the introduction

    // Puts the heading of the second section this far from the top of the window
    const placeHeading = (distance: number) =>
      expect(async () => {
        const top = await links.nth(1).evaluate((link, distance) => {
          const id = decodeURIComponent((link as HTMLAnchorElement).hash.slice(1));
          const heading = document.getElementById(id)!;
          window.scrollBy(0, heading.getBoundingClientRect().top - distance);
          return heading.getBoundingClientRect().top;
        }, distance);
        expect(Math.abs(top - distance)).toBeLessThan(2);
      }).toPass({ timeout: 5000 });

    await placeHeading(66);
    await expect(links.nth(1)).toHaveAttribute('aria-current', 'true');
    await placeHeading(100);
    await expect(links.nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(marked).toHaveCount(1);

    // Clicking a link marks it
    await links.nth(1).click();
    await expect(links.nth(1)).toHaveAttribute('aria-current', 'true');

    await page.locator('nav.navbar a[href$="/blog/"]').first().click();
    await expect(posts.first()).toBeVisible();
  }
});

test('a long table of contents scrolls on its own to keep the current section in view', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.goto('/blog/');
  await page.locator('main a.post-title').first().click();
  const list = page.locator('.toc');
  await expect(list).toBeVisible();
  // Tall links, so that the list of any post is too long for the window
  await page.addStyleTag({ content: '.toc a { padding-block: 2.5rem !important; }' });
  const overflow = await list.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(overflow).toBeGreaterThan(0);

  const last = page.locator('.toc a').last();
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(last).toHaveAttribute('aria-current', 'true', { timeout: 500 });
  }).toPass({ timeout: 5000 });
  await expect(last).toBeInViewport({ ratio: 0.9 });
});

test('phones get a collapsed table of contents instead of the sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/blog/');
  await page.locator('main a.post-title').first().click();

  const link = page.locator('.toc-inline a').nth(1);
  await expect(page.locator('.toc-inline summary')).toBeVisible();
  await expect(page.locator('.toc')).toBeHidden();
  await expect(link).toBeHidden();
  await page.locator('.toc-inline summary').click();
  await link.click();
  const id = decodeURIComponent((await link.getAttribute('href'))!.slice(1));
  await expect(page.locator(`[id="${id}"]`)).toBeInViewport();
});

// Demo posts: one with two headings, one with `toc: false`
for (const post of ['jupyter-notebook', 'welcome']) {
  test(`the ${post} post has no table of contents`, async ({ page }) => {
    const response = await page.goto(`/blog/${post}/`);
    test.skip(response?.status() === 404, 'this site does not have the demo post');
    await expect(page.locator('#post-content')).toBeVisible();
    await expect(page.locator('.toc, .toc-inline')).toHaveCount(0);
  });
}
