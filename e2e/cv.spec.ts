import { expect, test } from '@playwright/test';

test('clicking a CV section marks it in the sidebar', async ({ page }) => {
  await page.goto('/cv/');
  const links = page.locator('.cv-sidebar-toc a');
  await expect(links.first()).toHaveAttribute('aria-current', 'true');

  for (const link of await links.all()) {
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'true');
    // Still marked once the page has stopped scrolling
    await page.waitForTimeout(700);
    await expect(link).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.cv-sidebar-toc a[aria-current]')).toHaveCount(1);
  }
});
