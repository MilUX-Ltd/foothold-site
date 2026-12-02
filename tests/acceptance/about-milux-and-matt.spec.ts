// Acceptance: About carries a section on MilUX and Matt Odell, with his photo,
// a button to book an intro call and a small LinkedIn button. Wording approved
// by Matt, 2 December 2026.
import { expect, test } from '@playwright/test';

test('About has a section on MilUX and Matt Odell with his photo and two buttons', async ({ page }) => {
  await page.goto('/about/');
  const section = page.locator('section[aria-labelledby="founder-heading"]');
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('About MilUX and Matt Odell');
  await expect(section).toContainText('Foothold is made by MilUX, a small design and delivery consultancy for defence and security that I started in 2019 after 16 years in the regular army, and I still serve in the Army Reserve.');
  await expect(section).toContainText('I lead every piece of work myself');

  const photo = section.getByRole('img', { name: 'Matt Odell, founder of MilUX' });
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

  await expect(section.getByRole('link', { name: 'Book an intro call' })).toHaveAttribute('href', 'https://calendly.com/milux-matt');
  await expect(section.getByRole('link', { name: 'LinkedIn', exact: true })).toHaveAttribute('href', 'https://www.linkedin.com/in/maodell/');
  await expect(section.getByRole('link', { name: 'our About page' })).toHaveAttribute('href', 'https://milux.co.uk/about/');
});

test('the section sits just before how Foothold fits with our other resources', async ({ page }) => {
  await page.goto('/about/');
  const headings = (await page.locator('main h2').allTextContents()).map((h) => h.trim());
  expect(headings.indexOf('About MilUX and Matt Odell')).toBe(headings.indexOf('How Foothold fits with our other resources') - 1);
});

test('How it was built no longer repeats who makes Foothold', async ({ page }) => {
  await page.goto('/about/');
  const built = page.locator('main p', { hasText: 'agentic engineering method' });
  await expect(built).toContainText('Foothold was built with AI, using our agentic engineering method');
  await expect(built).not.toContainText('built by MilUX');
});
