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

test('metric badges share one size and order, and hide when empty', async ({ page }) => {
  // Stand-ins for the external widgets: they fill placeholders only when asked to, build
  // the same elements at the same native sizes, and leave the last placeholder empty.
  await page.route(/d1bxh8uas1mnw7\.cloudfront\.net|badge\.dimensions\.ai/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: route.request().url().includes('dimensions')
        ? `window.__dimensions_embed = { addBadges() {
            const css = '.__dimensions_Badge_style_large_rectangle .__dimensions_Badge_Image{position:relative;width:110px;height:22px}';
            document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
            [...document.querySelectorAll('.__dimensions_badge_embed__')].slice(0, -1).forEach((el) => {
              el.innerHTML = '<a><div class="__dimensions_Badge_style_large_rectangle"><div class="__dimensions_Badge_Image"><svg viewBox="0 0 440 90"></svg><div class="__db_score">1</div></div></div></a>';
            });
          } };`
        : `window.Altmetric = { init() {
            [...document.querySelectorAll('.altmetric-embed')].slice(0, -1).forEach((el) => {
              el.innerHTML = '<a><img alt="" width="88" height="18"></a>';
            });
          } };`,
    }),
  );
  await page.goto('/publications/');
  const altmetric = page.locator('.altmetric-embed');
  const dimensions = page.locator('.__dimensions_badge_embed__');
  // Nothing to compare when papers.bib turns on fewer than two of each.
  if ((await altmetric.count()) < 2 || (await dimensions.count()) < 2) return;

  const size = async (selector: string) => {
    const box = await page.locator(selector).first().boundingBox();
    return { width: box?.width, height: box?.height };
  };
  const expected = { width: 110, height: 20 };
  await expect(page.locator('.__dimensions_Badge_Image').first()).toBeVisible();
  expect(await size('.count-badge')).toEqual(expected);
  expect(await size('.altmetric-embed img')).toEqual(expected);
  expect(await size('.__dimensions_Badge_Image')).toEqual(expected);

  await expect(altmetric.last()).toBeHidden();
  await expect(dimensions.last()).toBeHidden();

  const row = page.locator('.badges').filter({ has: page.locator('.__dimensions_Badge_Image') });
  const order = await row
    .first()
    .locator('.count-badge, .altmetric-embed, .__dimensions_badge_embed__')
    .evaluateAll((els) => els.map((el) => el.className));
  const rank = ['count-badge', 'altmetric-embed', '__dimensions_badge_embed__'];
  const ranks = order.slice(0, 3).map((name) => rank.indexOf(name));
  expect(ranks).toEqual([...ranks].sort());
});

test('Scholar badges show an icon, and "cite" instead of a zero count', async ({ page }) => {
  await page.goto('/publications/');
  const badges = page.locator('.count-badge[href*="scholar.google.com"]');
  for (const badge of await badges.all()) {
    await expect(badge.locator('svg path')).toHaveCount(1);
    await expect(badge).toHaveText(/^(Cited by[1-9][\d.]*K?|Scholarcite)$/);
  }
});
