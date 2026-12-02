import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from '../support/axe';

// The connect page (/connect/): the connector's address, how to add it in more than
// one AI assistant, what it answers and what it never returns. Linked from the footer
// on every page. It adds no script of its own.

test('the footer links to the connect page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Use Foothold from your AI assistant' }).click();
  await expect(page).toHaveURL(/\/connect\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Use Foothold from your AI assistant.');
});

test('the connect page gives the address, three ways in and what is never returned', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'script') scripts.push(r.url());
  });
  await page.goto('/connect/');
  const main = page.getByRole('main');
  await expect(main.getByText('https://foothold.milux.co.uk/mcp', { exact: true })).toBeVisible();
  for (const name of ['Claude.', 'ChatGPT.', 'Any other assistant that supports MCP.']) await expect(main.getByText(name, { exact: true })).toBeVisible();
  for (const tool of ['search', 'get_node', 'follow', 'list_jobs', 'get_job', 'get_page']) await expect(main.locator('dt code', { hasText: new RegExp(`^${tool}$`) })).toHaveCount(1);
  const never = main.getByRole('heading', { name: 'What it never returns' });
  await expect(never).toBeVisible();
  await expect(main).toContainText('The skills themselves');
  await expect(main).toContainText('Contact pages');
  await expect(main).toContainText('Anything about you');
  // Only the site-wide visit counter (record 0009) may load; the page itself adds no script.
  expect(scripts.filter((u) => !u.includes('cloudflareinsights') && !u.includes('/_astro/VisitCounter'))).toEqual([]);
  await expectNoAxeViolations(page);
});
