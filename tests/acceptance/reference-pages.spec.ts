// Acceptance tests for the reference pages (ADR 0010, the site pages card), against the
// fixture build. The fixture's Ministry of Defence page carries markup that must stay text.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from '../support/axe';

const pages = JSON.parse(readFileSync(new URL('../fixtures/foothold-pages.json', import.meta.url), 'utf8')) as {
  pages: { id: string; slug: string; title: string }[];
};
const MOD = '/pages/crm-organisations-mod-ministry-of-defence/';

test('1. every served page has a built page with its title', async ({ page }) => {
  for (const p of pages.pages) {
    const response = await page.goto(`/pages/${p.slug}/`);
    expect(response?.status(), p.slug).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.title);
  }
});

test('1. no other page address exists', async ({ page }) => {
  const response = await page.goto('/pages/not-a-served-page/');
  expect(response?.status()).toBe(404);
});

test('2. markup in the pack text is shown as text, not run', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); void d.dismiss(); });
  await page.goto(MOD);
  await expect(page.locator('.ref-body')).toContainText('<script>alert(1)</script>');
  expect(await page.locator('.ref-body script').count()).toBe(0);
  expect(await page.locator('.ref-body [onclick]').count()).toBe(0);
  expect(dialogs).toEqual([]);
});

test('3. links go to served pages or out, and nothing else is a link', async ({ page }) => {
  await page.goto(MOD);
  const body = page.locator('.ref-body');
  await expect(body.getByRole('link', { name: 'Find a Tender' })).toHaveAttribute('href', '/pages/intelligence-defence-landscape-portals-find-a-tender/');
  await expect(body.getByRole('link', { name: 'GOV.UK' })).toHaveAttribute('rel', 'noopener nofollow');
  await expect(body.getByRole('link', { name: 'Example Agency' })).toHaveCount(0);
});

test('4. the page links to its place on the map, and the map links back', async ({ page }) => {
  await page.goto(MOD);
  await expect(page.getByRole('link', { name: 'See it on the map' })).toHaveAttribute('href', /\/map\/\?node=/);
  await page.goto('/map/');
  const toggle = page.getByRole('button', { name: 'Every page on the map', exact: true });
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  const list = page.getByRole('region', { name: 'Every page on the map' });
  await expect(list.getByRole('link', { name: 'Read Ministry of Defence' })).toHaveAttribute('href', MOD);
  await list.getByRole('button', { name: 'Ministry of Defence', exact: true }).click();
  const read = page.locator('#selection-body').getByRole('link', { name: 'Read the page' });
  await expect(read).toHaveAttribute('href', MOD);
  // The link sits in a row of buttons, so its label is centred the way theirs are.
  await expect(read).toHaveCSS('align-items', 'center');
  const [link, button] = await Promise.all([read.boundingBox(), page.locator('#selection-body').getByRole('button', { name: 'Path from here' }).boundingBox()]);
  expect(Math.abs(link!.height - button!.height)).toBeLessThanOrEqual(1);
});

test('5. the list of pages links to every page, and the top bar links to the list', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Pages' }).click();
  await expect(page).toHaveURL(/\/pages\/$/);
  for (const p of pages.pages) {
    await expect(page.getByRole('main').getByRole('link', { name: p.title, exact: true })).toHaveAttribute('href', `/pages/${p.slug}/`);
  }
});

test('6. the pages meet accessibility checks', async ({ page }) => {
  for (const path of [MOD, '/pages/']) {
    await page.goto(path);
    await expectNoAxeViolations(page);
  }
});
