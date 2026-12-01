import { expect, test } from '@playwright/test';

// The four MilUX resources link to each other: the footer on every page, and
// the About page's section on how they fit together. The wording follows the
// Tally site: "AI assistant" and "no account".

const OTHERS = [
  ['Tally', 'https://tally.milux.co.uk/'],
  ['Alexandria', 'https://alexandria.milux.co.uk/'],
  ['synoia', 'https://www.synoia.app/'],
] as const;

for (const path of ['/', '/map/', '/install/', '/about/']) {
  test(`the footer on ${path} says who built it and links to the other three resources`, async ({ page }) => {
    await page.goto(path);
    const built = page.locator('footer .footer-built');
    await expect(built).toHaveText('Built by MilUX, founded by Matt Odell, using AI-assisted engineering. How Foothold is built.');
    await expect(built.getByRole('link', { name: 'MilUX' })).toHaveAttribute('href', 'https://milux.co.uk/');
    await expect(built.getByRole('link', { name: 'How Foothold is built.' })).toHaveAttribute('href', '/about/#built');
    const row = page.locator('footer .footer-family');
    await expect(row).toContainText('Also from MilUX:');
    for (const [name, href] of OTHERS) await expect(row.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
    await expect(row.getByRole('link')).toHaveCount(3);
  });
}

test('About is in the top bar and says how Foothold fits with the other resources', async ({ page }) => {
  await page.goto('/');
  await page.locator('.site-nav').getByRole('link', { name: 'About' }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(page).toHaveTitle('About: Foothold');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About Foothold.');
  await expect(page.getByRole('heading', { level: 2, name: 'How Foothold fits with our other resources' })).toBeVisible();
  const main = page.locator('main');
  for (const [name, href] of OTHERS) await expect(main.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
  await expect(main.getByRole('link', { name: 'See how they fit together.' })).toHaveAttribute('href', 'https://milux.co.uk/resources/');
  await expect(page.locator('#built')).toHaveText('How it was built');
});

test('the pages use the shared terms', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1 + p')).toHaveText('It is free to use and needs no account.');
  await expect(page.locator('.kicker')).toHaveCount(0);
  for (const path of ['/', '/install/', '/about/']) {
    await page.goto(path);
    await expect(page.locator('main')).not.toContainText('AI tool');
    await expect(page.locator('main')).not.toContainText('sign-up');
  }
});
