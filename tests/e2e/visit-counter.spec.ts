import { expect, test } from '@playwright/test';

// The visit counter (record 0009): pages carry its config and say so in the
// footer, and nothing is loaded from Cloudflare off the live address.

for (const path of ['/', '/map/', '/install/']) {
  test(`${path} carries the counter's config and the footer says visits are counted`, async ({ page }) => {
    const other: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith('http://127.0.0.1')) other.push(r.url());
    });
    await page.goto(path);
    await expect(page.locator('meta[name="cf-beacon"]')).toHaveAttribute('content', /^\{"token":"[a-f0-9]{32}"\}$/);
    await expect(page.locator('footer .footer-counted')).toHaveText(
      'This site sets no cookies. Visits are counted with Cloudflare Web Analytics, which uses no cookies.',
    );
    await expect(page.locator('script[src*="cloudflareinsights"]')).toHaveCount(0);
    expect(other).toEqual([]);
  });
}

test('the 404 page is not counted', async ({ page }) => {
  await page.goto('/no-such-page/');
  await expect(page.locator('meta[name="cf-beacon"]')).toHaveCount(0);
});
