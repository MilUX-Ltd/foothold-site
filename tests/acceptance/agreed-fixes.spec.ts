// Three fixes approved by the maintainer on 2 December 2026, against the fixture
// build (FOOTHOLD_DATA_SOURCE=fixture).
//
// 1. The home page's fact strip counts the readable reference pages, the same
//    number the Pages and Connect pages give, under "Reference pages".
// 3. On the home page a plain mouse wheel over the map scrolls the page; Ctrl or
//    Command with the wheel zooms the map, and the first plain wheel shows a short
//    hint. The map page still zooms with a plain wheel.
//
// Fix 2, ceased clusters, has no ceased page in the fixture to show; it is
// tested in tests/unit/ceased.test.ts.
import { expect, test, type Page } from '@playwright/test';

const HINT = 'Hold Ctrl or ⌘ and scroll to zoom.';

async function openMap(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('#explorer')).toHaveAttribute('data-ready', 'true');
}

/** The whole map's viewBox: it changes when, and only when, the map zooms or moves. */
const viewBox = (page: Page) => page.locator('#map-drawing').getAttribute('viewBox');

/** Puts the pointer over the middle of the visible part of the map, clear of the headline. */
async function pointAtMap(page: Page) {
  const box = (await page.locator('#map-drawing').boundingBox())!;
  const x = box.x + box.width * 0.8;
  const y = box.y + Math.min(box.height, page.viewportSize()!.height) * 0.5;
  await page.mouse.move(x, y);
}

test.describe('1. the home page counts the reference pages', () => {
  test('the fact strip says "Reference pages" with the same number as the Pages and Connect pages', async ({ page }) => {
    await page.goto('/');
    const labels = page.locator('dl.facts dt');
    await expect(labels).toHaveText(['Reference pages', 'Skills', 'Folders', 'Jobs', 'Pack version']);
    await expect(page.locator('dl.facts')).not.toContainText('Defence pages');
    const home = (await page.locator('dl.facts div', { hasText: 'Reference pages' }).locator('dd').textContent())!.trim();
    // The fixture serves seven of its eight defence pages; one is withheld.
    expect(home).toBe('7');

    await page.goto('/pages/');
    await expect(page.locator('.lede')).toContainText(`${home} pages, from Foothold`);
    await expect(page.locator('.ref-index li')).toHaveCount(Number(home));

    await page.goto('/connect/');
    await expect(page.locator('main')).toContainText(`the ${home} reference pages on this site`);
  });
});

test.describe('3. the wheel over the home page map', () => {
  test('a plain wheel scrolls the page and leaves the map alone', async ({ page }) => {
    await openMap(page, '/');
    await pointAtMap(page);
    const before = await viewBox(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect(await viewBox(page)).toBe(before);
  });

  test('the first plain wheel shows the hint once, announced politely, and it does not block clicks', async ({ page }) => {
    await openMap(page, '/');
    const hint = page.locator('#wheel-hint');
    await expect(hint).toHaveAttribute('aria-live', 'polite');
    await expect(hint).toBeEmpty();
    await pointAtMap(page);
    await page.mouse.wheel(0, 120);
    await expect(hint).toHaveText(HINT);
    await expect(hint).toBeVisible();
    expect(await hint.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    // It goes after a few seconds and is not set again.
    await expect(hint).toBeHidden({ timeout: 8000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await pointAtMap(page);
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(300);
    await expect(hint).toBeHidden();
  });

  test('Ctrl and the wheel zoom the map, and the page does not scroll', async ({ page }) => {
    await openMap(page, '/');
    await pointAtMap(page);
    const before = await viewBox(page);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -300);
    await page.keyboard.up('Control');
    await expect.poll(() => viewBox(page)).not.toBe(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('#wheel-hint')).toBeEmpty();
  });

  test('Command and the wheel zoom the map too', async ({ page }) => {
    await openMap(page, '/');
    await pointAtMap(page);
    const before = await viewBox(page);
    await page.keyboard.down('Meta');
    await page.mouse.wheel(0, -300);
    await page.keyboard.up('Meta');
    await expect.poll(() => viewBox(page)).not.toBe(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('the help on the home page says how the wheel works there', async ({ page }) => {
    await openMap(page, '/');
    await expect(page.locator('#map-howto')).toContainText('hold Ctrl or ⌘ and scroll');
    await expect(page.locator('#map-howto')).not.toContainText('scroll or pinch to zoom');
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the hint appears and goes without a transition', async ({ page }) => {
      await openMap(page, '/');
      await pointAtMap(page);
      await page.mouse.wheel(0, 120);
      const hint = page.locator('#wheel-hint');
      await expect(hint).toHaveText(HINT);
      expect(await hint.evaluate((el) => getComputedStyle(el).transitionDuration)).toMatch(/^0s(, 0s)*$/);
    });
  });
});

test.describe('3. the map page is unchanged', () => {
  test('a plain wheel zooms the map and shows no hint', async ({ page }) => {
    await openMap(page, '/map/');
    await pointAtMap(page);
    const before = await viewBox(page);
    await page.mouse.wheel(0, -300);
    await expect.poll(() => viewBox(page)).not.toBe(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('#wheel-hint')).toHaveCount(0);
  });
});
