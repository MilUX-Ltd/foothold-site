// Acceptance tests for the plainer labels and the footer that says who made
// the site, against the fixture builds. Written before the change, so they
// fail until it is built.
//
// - The home page: no line above the headline; one plain sentence under it.
// - Every page and every view: no kicker, no " · " separator in the visible
//   text, and the mono labels in sentence case, at 12 pixels or more.
// - The drawings' headings are no longer set in capitals.
// - The footer names MilUX and its founder, and links to the other resources.
// - The install page says who makes Foothold and what each resource is for,
//   and gives the zip's size and checksum without a dot separator.
import { expect, test, type Page } from '@playwright/test';
import release from '../fixtures/release.json' with { type: 'json' };

const RELEASE_SERVER = 'http://127.0.0.1:4342';
const FRAMEWORK = 'Intelligence/defence-landscape/Frameworks/Example Supplier Framework';

/** Opens a page and, if it holds the map, waits until the viewer is ready. */
async function open(page: Page, path: string) {
  await page.goto(path);
  if (await page.locator('#explorer').count()) await expect(page.locator('#explorer')).toHaveAttribute('data-ready', 'true');
}

/** The page's visible text, leaving out script and its data. */
const pageText = (page: Page) =>
  page.evaluate(() => {
    const copy = document.body.cloneNode(true) as HTMLElement;
    for (const s of Array.from(copy.querySelectorAll('script, template'))) s.remove();
    return copy.textContent ?? '';
  });

test.describe('the home page opening', () => {
  test('says it is free and needs no account in a plain sentence under the headline, with no kicker', async ({ page }) => {
    await open(page, '/');
    await expect(page.locator('.kicker')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('A defence business, ready to run.');
    await expect(page.locator('h1 + p')).toHaveText('It is free to use and needs no account.');
    await expect(page.locator('main')).not.toContainText('public sources');
    await expect(page.locator('.lead-purpose')).toContainText('Foothold gives a small UK defence business its folders');
  });

  test('the fact labels read in sentence case', async ({ page }) => {
    await open(page, '/');
    await expect(page.locator('dl.facts dt')).toHaveText(['Reference pages', 'Skills', 'Folders', 'Jobs', 'Pack version']);
    for (const t of await page.locator('dl.facts dt').evaluateAll((els) => els.map((e) => getComputedStyle(e).textTransform))) expect(t).toBe('none');
  });
});

test.describe('plainer labels', () => {
  const PAGES = ['/', '/map/', '/map/?view=buyers', '/map/?view=jobs', '/map/?view=glance', '/map/?view=network', `/map/?node=${encodeURIComponent(FRAMEWORK)}`, '/install/', '/no-such-page/'];

  for (const path of PAGES) {
    test(`${path} has no kicker, no dot separators and no capitalised labels`, async ({ page }) => {
      await open(page, path);
      await expect(page.locator('.kicker')).toHaveCount(0);
      expect(await pageText(page)).not.toContain(' · ');
      const labels = await page.locator('.mono, .vl-rel, .gl-thin').evaluateAll((els) =>
        els.map((e) => {
          const s = getComputedStyle(e);
          return { text: e.textContent, transform: s.textTransform, size: parseFloat(s.fontSize) };
        }),
      );
      for (const l of labels) {
        expect(l.transform, l.text ?? '').toBe('none');
        expect(l.size, l.text ?? '').toBeGreaterThanOrEqual(12);
      }
      const drawn = await page.locator('svg text').evaluateAll((els) => els.map((e) => getComputedStyle(e).textTransform));
      for (const t of drawn) expect(t).toBe('none');
    });
  }

  test("the drawings' headings are in sentence case, with counts in brackets", async ({ page }) => {
    await open(page, '/map/?view=buyers');
    const heads = await page.locator('[data-view-pane="buyers"] .col-head').allTextContents();
    expect(heads.length).toBeGreaterThan(0);
    expect(heads[0]).toMatch(/^Programmes \(\d+\)$/);
    for (const t of heads) expect(t).not.toBe(t.toUpperCase());
    await open(page, '/map/?view=jobs');
    await expect(page.locator('[data-view-pane="jobs"] .col-head').first()).toHaveText('The job');
    await expect(page.locator('[data-view-pane="jobs"] .step-no').first()).toHaveText('Step 1');
    await open(page, '/map/');
    await expect(page.locator('[data-view-pane="map"] .layer-title')).toHaveText('Defence reference');
  });

  test('the selected page says its kind, layer and connections without a dot separator', async ({ page }) => {
    await open(page, `/map/?node=${encodeURIComponent(FRAMEWORK)}`);
    const meta = page.getByRole('region', { name: 'Selected page' }).locator('.selected-meta');
    await expect(meta).toHaveText(/^Framework, defence reference, \d+ connections?$/);
  });

  test('the views name what they show without a kicker', async ({ page }) => {
    for (const view of ['buyers', 'jobs', 'glance']) {
      await open(page, `/map/?view=${view}`);
      const head = page.locator(`[data-view-pane="${view}"] .view-head`);
      await expect(head.locator('.kicker')).toHaveCount(0);
      await expect(head.getByRole('heading', { level: 2 })).toBeVisible();
    }
  });
});

test.describe('who made it', () => {
  for (const path of ['/', '/map/', '/install/']) {
    test(`the footer on ${path} names MilUX and its founder, and links to the other resources`, async ({ page }) => {
      await page.goto(path);
      const footer = page.getByRole('contentinfo');
      const built = footer.locator('.footer-built');
      await expect(built).toContainText('Built by MilUX, founded by Matt Odell, using AI-assisted engineering.');
      await expect(built.getByRole('link', { name: 'MilUX', exact: true })).toHaveAttribute('href', 'https://milux.co.uk/');
      await expect(built.getByRole('link', { name: 'Matt Odell', exact: true })).toHaveAttribute('href', 'https://milux.co.uk/about/');
      await expect(footer).toContainText('How Foothold is built.');
      const family = footer.locator('.footer-family');
      await expect(family).toHaveText('Also from MilUX: Tally, Alexandria and synoia.');
      await expect(family.getByRole('link', { name: 'Tally', exact: true })).toHaveAttribute('href', 'https://tally.milux.co.uk/');
      await expect(family.getByRole('link', { name: 'Alexandria', exact: true })).toHaveAttribute('href', 'https://alexandria.milux.co.uk/');
      await expect(family.getByRole('link', { name: 'synoia', exact: true })).toHaveAttribute('href', 'https://www.synoia.app/');
      await expect(footer.getByRole('link', { name: 'Foothold pack on GitHub' })).toHaveAttribute('href', 'https://github.com/MilUX-Ltd/foothold');
    });
  }
});

test.describe('the install page', () => {
  test('says who makes Foothold, where MilUX is first mentioned, and what each resource is for', async ({ page }) => {
    await page.goto('/install/');
    const main = page.getByRole('main');
    const first = main.locator('p', { hasText: 'MilUX' }).first();
    await expect(first).toHaveText('Foothold is made by MilUX, a small design and delivery consultancy for defence and security.');
    await expect(main).toContainText('Tally helps you find companies. Foothold helps you understand the sector and run your company in it. Alexandria helps you do the work.');
  });

  test("gives the zip's size and checksum without a dot separator", async ({ page }) => {
    await page.goto(`${RELEASE_SERVER}/install/`);
    await expect(page.locator('#install-zip-note')).toHaveText(`1.8 MB, SHA-256 ${release.sha256}`);
    expect(await pageText(page)).not.toContain(' · ');
  });
});
