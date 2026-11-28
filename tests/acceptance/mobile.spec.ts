// Acceptance tests for the map on a phone: the findings M1 to M8 of the mobile
// review of 28 November 2026, and the two decisions taken on it:
//   D1 on a phone the explorer opens on "At a glance", with the whole map one
//      tap away; an explicit view or page in the address still wins;
//   D2 a wide screen is unchanged.
// A phone here is Playwright's iPhone 13 profile (390 by 664, touch, a mobile
// user agent) run in Chromium, as the review was.
import { devices, expect, test, type CDPSession, type Page } from '@playwright/test';
import { expectNoAxeViolations } from '../support/axe';

const MOD = 'CRM/organisations/mod/Ministry of Defence';
const FRAMEWORK = 'Intelligence/defence-landscape/Frameworks/Example Supplier Framework';

// The iPhone profile names WebKit as its browser; the review, and this suite, use Chromium.
const { defaultBrowserType: _browser, ...iPhone } = devices['iPhone 13'];
void _browser;

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator('#explorer')).toHaveAttribute('data-ready', 'true');
}

const switcher = (page: Page) => page.getByRole('group', { name: 'Views of the pack' });
const viewButton = (page: Page, name: string) => switcher(page).getByRole('button', { name, exact: true });
const fullScreen = (page: Page) => page.getByRole('dialog', { name: 'The whole map' });
const sheet = (page: Page) => page.getByRole('region', { name: 'Selected page' });
const drawing = (page: Page) => page.locator('#map-drawing');
const mark = (page: Page, id: string) => page.locator(`[data-view-pane="map"] .mk[data-id="${id}"]`);

/** Opens the whole map full screen from the view switcher. */
async function openFullScreen(page: Page) {
  await viewButton(page, 'The whole map').click();
  await expect(fullScreen(page)).toBeVisible();
  await expect(page.locator('#explorer')).toHaveAttribute('data-ready', 'true');
}

/** A mark's centre on screen. */
async function centreOf(page: Page, id: string) {
  const box = (await mark(page, id).locator('.sh').first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Every label the whole map shows, as boxes on screen. */
function shownLabels(page: Page) {
  return drawing(page).evaluate((svg) =>
    [...svg.querySelectorAll('.lb')]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent ?? '', left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      })
      .filter((b) => b.right - b.left > 0 && b.bottom - b.top > 0),
  );
}

async function touchDrag(cdp: CDPSession, from: { x: number; y: number }, by: { x: number; y: number }, steps = 10) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (by.x * i) / steps, y: from.y + (by.y * i) / steps }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('on a phone', () => {
  test.use({ ...iPhone });

  test.describe('D1: where the explorer opens', () => {
    test('the map page opens on "At a glance", and the address says nothing extra', async ({ page }) => {
      await open(page, '/map/');
      await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'glance');
      await expect(viewButton(page, 'At a glance')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-view-pane="glance"]')).toBeVisible();
      expect(new URL(page.url()).search).toBe('');
    });

    test('the home page keeps its headline and opens on "At a glance" beneath it', async ({ page }) => {
      await open(page, '/');
      await expect(page.locator('#explorer')).toHaveAttribute('data-state', 'landing');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'glance');
      expect(new URL(page.url()).search).toBe('');
    });

    test('the whole map is one tap away, full screen', async ({ page }) => {
      await open(page, '/map/');
      await viewButton(page, 'The whole map').tap();
      await expect(fullScreen(page)).toBeVisible();
      await expect(drawing(page)).toBeVisible();
    });

    test('"Explore the map" on the home page opens the whole map full screen', async ({ page }) => {
      await open(page, '/');
      await page.getByRole('button', { name: 'Explore the map', exact: true }).tap();
      await expect(fullScreen(page)).toBeVisible();
    });

    test('an explicit view in the address wins', async ({ page }) => {
      await open(page, '/map/?view=buyers');
      await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'buyers');
      await open(page, '/map/?view=map');
      await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'map');
      await expect(fullScreen(page)).toHaveCount(0);
    });

    test('an explicit page in the address wins: the whole map, with that page selected', async ({ page }) => {
      await open(page, `/map/?node=${encodeURIComponent(MOD)}`);
      await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'map');
      await expect(sheet(page)).toBeVisible();
      await expect(sheet(page)).toContainText('Ministry of Defence');
    });

    test('a page chosen at a glance is written with its view, so the address reopens what it names', async ({ page }) => {
      await open(page, '/map/');
      await page.locator(`[data-view-pane="glance"] .mk[data-id="${FRAMEWORK}"]`).first().tap();
      await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('glance');
      await expect.poll(() => new URL(page.url()).searchParams.get('node')).toBe(FRAMEWORK);
    });
  });

  test.describe('the full-screen map', () => {
    test('moves focus in, keeps the page behind still, and closes with Close and with Escape, returning focus', async ({ page }) => {
      await open(page, '/map/');
      const opener = viewButton(page, 'The whole map');
      await opener.click();
      await expect(fullScreen(page)).toBeVisible();
      expect(await fullScreen(page).evaluate((el) => el.contains(document.activeElement))).toBe(true);
      // The page behind neither scrolls nor takes focus.
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
      expect(await page.locator('.site-footer').evaluate((el) => el.closest('[inert]') !== null)).toBe(true);
      await fullScreen(page).getByRole('button', { name: 'Close', exact: true }).click();
      await expect(fullScreen(page)).toHaveCount(0);
      await expect(opener).toBeFocused();
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe('hidden');

      await opener.click();
      await expect(fullScreen(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(fullScreen(page)).toHaveCount(0);
      await expect(opener).toBeFocused();
      await expect(page.locator('.site-footer')).not.toHaveAttribute('inert', /.*/);
    });

    test('closing returns to the view the visitor came from', async ({ page }) => {
      await open(page, '/map/');
      await openFullScreen(page);
      await fullScreen(page).getByRole('button', { name: 'Close', exact: true }).click();
      await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'glance');
    });

    test('has no automated accessibility violations, with and without a page selected', async ({ page }) => {
      await open(page, '/map/');
      await expectNoAxeViolations(page);
      await openFullScreen(page);
      await expectNoAxeViolations(page);
      await mark(page, MOD).tap();
      await expect(sheet(page)).toBeVisible();
      await expectNoAxeViolations(page);
    });
  });

  test.describe('M1: a tap shows its result where the finger is', () => {
    test('tapping a dot full screen opens its details in a sheet in view, over the map but not covering it, and the sheet closes', async ({ page }) => {
      await open(page, '/map/');
      await openFullScreen(page);
      const before = await page.evaluate(() => window.scrollY);
      const c = await centreOf(page, MOD);
      await page.touchscreen.tap(c.x, c.y);
      await expect(sheet(page)).toBeVisible();
      await expect(sheet(page)).toContainText('Ministry of Defence');
      const vh = page.viewportSize()!.height;
      const box = (await sheet(page).boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(vh + 1);
      // Never the whole map: at least two fifths of the screen stays map.
      expect(box.height).toBeLessThanOrEqual(vh * 0.6);
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
      await sheet(page).getByRole('button', { name: 'Close Selected page', exact: true }).tap();
      await expect(sheet(page)).toBeHidden();
      expect(new URL(page.url()).searchParams.get('node')).toBeNull();
    });

    test('choosing a page at a glance also opens the sheet in view', async ({ page }) => {
      await open(page, '/map/');
      await page.locator(`[data-view-pane="glance"] .mk[data-id="${FRAMEWORK}"]`).first().scrollIntoViewIfNeeded();
      await page.locator(`[data-view-pane="glance"] .mk[data-id="${FRAMEWORK}"]`).first().tap();
      await expect(sheet(page)).toBeVisible();
      await expect(sheet(page)).toBeInViewport({ ratio: 0.99 });
    });
  });

  test.describe('M2: the controls sit with the map', () => {
    test('full screen, every map control is on screen', async ({ page }) => {
      await open(page, '/map/');
      await openFullScreen(page);
      for (const name of ['Zoom in', 'Zoom out', 'Reset view', 'Jobs', 'Key', 'Find a path', 'How to use the map', 'Close']) {
        const button = fullScreen(page).getByRole('button', { name, exact: true });
        await expect(button, name).toBeVisible();
        await expect(button, name).toBeInViewport({ ratio: 1 });
      }
    });

    test('on the page, the controls sit on the edge of the map, above the business structure', async ({ page }) => {
      await open(page, '/map/?view=map');
      const stage = (await page.locator('#mv-stage').boundingBox())!;
      const tools = (await page.locator('.map-tools').boundingBox())!;
      const tree = (await page.getByRole('button', { name: 'Your business structure', exact: true }).boundingBox())!;
      expect(tools.y).toBeGreaterThanOrEqual(stage.y + stage.height - 60);
      expect(tools.y).toBeLessThanOrEqual(stage.y + stage.height + 24);
      expect(tools.y + tools.height).toBeLessThanOrEqual(tree.y);
      await expect(page.getByRole('button', { name: 'Open full screen', exact: true })).toBeVisible();
    });
  });

  test.describe('M3: the map has room and its dots can be tapped', () => {
    test('full screen, the drawing fills the width and most of the height', async ({ page }) => {
      await open(page, '/map/');
      await openFullScreen(page);
      const vp = page.viewportSize()!;
      const box = (await drawing(page).boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(vp.width - 1);
      expect(box.height).toBeGreaterThanOrEqual(vp.height * 0.7);
    });

    test('a tap near a dot, inside a finger’s width, chooses it', async ({ page }) => {
      await open(page, '/map/');
      await openFullScreen(page);
      // The dot with the most room round it, and a point 16 pixels from its centre where nothing else is drawn.
      const target = await drawing(page).evaluate((svg) => {
        const marks = [...svg.querySelectorAll<SVGGElement>('.mk[data-id][data-x]')].filter((m) => m.getClientRects().length > 0);
        const centres = marks.map((m) => {
          const r = m.querySelector('.sh')!.getBoundingClientRect();
          return { id: m.dataset.id!, x: r.left + r.width / 2, y: r.top + r.height / 2, r: Math.max(r.width, r.height) / 2 };
        });
        const room = (c: (typeof centres)[number]) => Math.min(...centres.filter((o) => o !== c).map((o) => Math.hypot(o.x - c.x, o.y - c.y)));
        const best = centres.filter((c) => c.y > 120 && c.y < window.innerHeight - 120 && c.x > 40 && c.x < window.innerWidth - 40).sort((a, b) => room(b) - room(a))[0];
        return { id: best.id, x: best.x + best.r + 10, y: best.y, room: room(best) };
      });
      expect(target.room).toBeGreaterThan(40);
      await page.touchscreen.tap(target.x, target.y);
      await expect(sheet(page)).toBeVisible();
      await expect.poll(() => new URL(page.url()).searchParams.get('node')).toBe(target.id);
    });
  });

  test.describe('M4: labels never run off the screen or sit on one another', () => {
    for (const when of ['on opening', 'after choosing the best-connected page']) {
      test(`full screen, ${when}`, async ({ page }) => {
        await open(page, '/map/');
        await openFullScreen(page);
        if (when !== 'on opening') {
          await mark(page, MOD).tap();
          await expect(sheet(page)).toBeVisible();
        }
        await page.waitForTimeout(100);
        const vp = page.viewportSize()!;
        const labels = await shownLabels(page);
        expect(labels.length).toBeGreaterThan(0);
        for (const l of labels) {
          expect(l.left, l.text).toBeGreaterThanOrEqual(0);
          expect(l.right, l.text).toBeLessThanOrEqual(vp.width);
          expect(l.top, l.text).toBeGreaterThanOrEqual(0);
          expect(l.bottom, l.text).toBeLessThanOrEqual(vp.height);
        }
        for (let i = 0; i < labels.length; i++) {
          for (let j = i + 1; j < labels.length; j++) {
            const a = labels[i];
            const b = labels[j];
            const overlap = a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
            expect(overlap, `${a.text} and ${b.text}`).toBe(false);
          }
        }
      });
    }

    test('on the page, the preview cuts no label at its edge', async ({ page }) => {
      await open(page, '/map/?view=map');
      await page.waitForTimeout(100);
      const box = (await drawing(page).boundingBox())!;
      for (const l of await shownLabels(page)) {
        expect(l.left, l.text).toBeGreaterThanOrEqual(box.x);
        expect(l.right, l.text).toBeLessThanOrEqual(box.x + box.width);
        expect(l.top, l.text).toBeGreaterThanOrEqual(box.y);
        expect(l.bottom, l.text).toBeLessThanOrEqual(box.y + box.height);
      }
    });

    test('zooming in brings more labels in', async ({ page }) => {
      await open(page, '/map/');
      await openFullScreen(page);
      await page.waitForTimeout(100);
      const named = async () => (await shownLabels(page)).some((l) => l.text.includes('Example Supplier Framework'));
      // At the fitted size only the busiest pages are named; pinching in on a smaller one names it.
      expect(await named()).toBe(false);
      const c = await centreOf(page, FRAMEWORK);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x - 10, y: c.y, id: 1 }, { x: c.x + 10, y: c.y, id: 2 }] });
      for (let i = 1; i <= 10; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x - 10 - i * 4, y: c.y, id: 1 }, { x: c.x + 10 + i * 4, y: c.y, id: 2 }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(named).toBe(true);
    });
  });

  test.describe('M5: one finger scrolls the page; full screen, one finger pans and two pinch', () => {
    test('a swipe that starts on the map on the page scrolls the page', async ({ page }) => {
      await open(page, '/map/?view=map');
      const cdp = await page.context().newCDPSession(page);
      const box = (await drawing(page).boundingBox())!;
      const start = { x: box.x + box.width / 2, y: Math.min(box.y + box.height - 20, page.viewportSize()!.height - 40) };
      await touchDrag(cdp, start, { x: 0, y: -200 });
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
      await expect(fullScreen(page)).toHaveCount(0);
    });

    test('full screen, one finger moves the map and two fingers zoom it, and the page does not move', async ({ page }) => {
      await open(page, '/map/');
      await openFullScreen(page);
      expect(await drawing(page).evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
      const cdp = await page.context().newCDPSession(page);
      const vp = page.viewportSize()!;
      const viewBox = () => drawing(page).getAttribute('viewBox');
      const before = await viewBox();
      await touchDrag(cdp, { x: vp.width / 2, y: vp.height / 2 }, { x: 80, y: 60 });
      await expect.poll(viewBox).not.toBe(before);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      const scale = Number(await drawing(page).getAttribute('data-scale'));
      const cx = vp.width / 2;
      const cy = vp.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 30, y: cy, id: 1 }, { x: cx + 30, y: cy, id: 2 }] });
      for (let i = 1; i <= 10; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - 30 - i * 8, y: cy, id: 1 }, { x: cx + 30 + i * 8, y: cy, id: 2 }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(async () => Number(await drawing(page).getAttribute('data-scale'))).toBeGreaterThan(scale * 1.3);
    });
  });

  test.describe('M6: every view button can be reached', () => {
    test('all five view buttons are wholly on screen, with no hidden overflow', async ({ page }) => {
      await open(page, '/map/');
      const width = await page.evaluate(() => document.documentElement.clientWidth);
      for (const name of ['The whole map', 'Who buys', 'How a job runs', 'At a glance', 'More']) {
        const box = (await viewButton(page, name).boundingBox())!;
        expect(box.x, name).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, name).toBeLessThanOrEqual(width);
      }
      const row = page.locator('.switch-row');
      expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    });
  });

  test.describe('M7: the long lists start folded and stay available', () => {
    test('the business structure and the list of every page start folded and open on request', async ({ page }) => {
      await open(page, '/map/?view=map');
      const tree = page.getByRole('button', { name: 'Your business structure', exact: true });
      await expect(tree).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('.mv-narrow')).toBeHidden();
      const list = page.getByRole('button', { name: 'Every page on the map', exact: true });
      await expect(list).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByLabel('Find a page on the map')).toBeHidden();
      const folded = await page.evaluate(() => document.documentElement.scrollHeight);
      await tree.tap();
      await expect(tree).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('.mv-narrow')).toBeVisible();
      await list.tap();
      await expect(list).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByLabel('Find a page on the map')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(folded);
    });

    test('the list is folded on the home page too', async ({ page }) => {
      await open(page, '/');
      await expect(page.getByRole('button', { name: 'Every page on the map', exact: true })).toHaveAttribute('aria-expanded', 'false');
    });
  });

  test.describe('M8: links are big enough to tap', () => {
    for (const path of ['/install/', '/no-such-page/', '/map/']) {
      test(`the top bar's links and the standalone links on ${path} are at least 44 by 44`, async ({ page }) => {
        await page.goto(path);
        const sizes = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
            .filter((a) => a.getClientRects().length > 0 && !a.classList.contains('skip-link'))
            // Standalone: the link is all the text of the block it sits in, not a link inside a sentence.
            .filter((a) => a.closest('.topbar') !== null || (a.parentElement?.textContent ?? '').trim() === (a.textContent ?? '').trim())
            .map((a) => {
              const r = a.getBoundingClientRect();
              return { name: (a.textContent ?? '').trim() || a.getAttribute('aria-label'), width: r.width, height: r.height };
            }),
        );
        expect(sizes.length).toBeGreaterThan(1);
        for (const s of sizes) {
          expect(s.width, String(s.name)).toBeGreaterThanOrEqual(44);
          expect(s.height, String(s.name)).toBeGreaterThanOrEqual(44);
        }
      });
    }
  });

  test('no page scrolls sideways', async ({ page }) => {
    for (const path of ['/', '/map/', '/map/?view=map', '/install/']) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), path).toBe(true);
    }
  });
});

test.describe('D2: on a wide screen nothing changes', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('the map page opens on the whole map, not full screen, with its controls and the list folded beside it', async ({ page }) => {
    await open(page, '/map/');
    await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'map');
    await expect(viewButton(page, 'The whole map')).toHaveAttribute('aria-pressed', 'true');
    await expect(drawing(page)).toBeVisible();
    await viewButton(page, 'The whole map').click();
    await expect(fullScreen(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Open full screen', exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Zoom in', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Every page on the map', exact: true })).toHaveAttribute('aria-expanded', 'false');
    // The switcher is still one row.
    const tops = await switcher(page).getByRole('button').evaluateAll((els) => [...new Set(els.map((el) => Math.round(el.getBoundingClientRect().top)))]);
    expect(tops).toHaveLength(1);
  });

  test('the home page opens on the whole map with the headline over it', async ({ page }) => {
    await open(page, '/');
    await expect(page.locator('#explorer')).toHaveAttribute('data-state', 'landing');
    await expect(page.locator('#explorer')).toHaveAttribute('data-view', 'map');
    expect(new URL(page.url()).search).toBe('');
  });

  test('choosing a page opens the selected page panel beside the map, with no close button added', async ({ page }) => {
    await open(page, `/map/?node=${encodeURIComponent(MOD)}`);
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByRole('button', { name: 'Close Selected page', exact: true })).toBeHidden();
    const box = (await sheet(page).boundingBox())!;
    // Beside the map on the right, as before.
    expect(box.x).toBeGreaterThan(640);
  });
});
