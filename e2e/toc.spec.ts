import { expect, test } from '@playwright/test';

test('the table of contents marks the section being read, scrolling down and back up', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  const posts = page.locator('main a.post-title');
  const links = page.locator('.toc-link');
  const marked = page.locator('.toc-link[aria-current]');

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
