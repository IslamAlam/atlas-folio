import { expect, test } from '@playwright/test';

test('project cards open the project page unless they redirect', async ({ page }) => {
  await page.goto('/projects/');
  const cards = await page
    .locator('.card[data-href]:not([data-external])')
    .evaluateAll((els) => els.map((el) => el.getAttribute('data-href')));
  expect(cards.filter((href) => !/^\/projects\/[^/]+\/$/.test(href ?? ''))).toEqual([]);
});
