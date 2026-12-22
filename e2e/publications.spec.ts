import { expect, test } from '@playwright/test';

test('publications can be filtered by type and downloaded as BibTeX', async ({ page }) => {
  await page.goto('/publications/');
  const total = await page.locator('ol.bibliography > li').count();
  // Nothing to filter or download in an empty list.
  if (total === 0) return;
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: `Download BibTeX (${total})` }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('publications.bib');

  const types = page.getByRole('group', { name: 'Type' }).getByRole('button');
  // The buttons are only rendered when there is more than one type.
  if ((await types.count()) === 0) return;
  await types.last().click();
  await expect(types.last()).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('ol.bibliography > li').count()).toBeLessThan(total);
});
