import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// ROADMAP R447 (ADR-1373): on a phone upright the bottom bar was four rows (125 px of 812 at 375 px wide) and the
// map had 63 % of the height between the top's plates and the news. The bar is one row: the clock, God Mode, the
// map and More; Diplomacy, the director, Statistics, History, Relations, the Editor, Settings and the date are in
// More's drawer, which stands on the bar and moves nothing.

test.use({ hasTouch: true });

const IN_DRAWER = ['diplomacy-btn', 'director-btn', 'stats-btn', 'history-btn', 'relations-btn', 'editor-btn', 'settings-btn', 'date-label'];
const IN_ROW = ['pause-btn', 'speed-down', 'speed-label', 'speed-up', 'god-btn', 'mapmode-btn', 'more-btn'];

for (const [W, H] of [[375, 812], [390, 844]] as const) {
  test(`at ${W} × ${H} the bar is one row, the map has 70 % of the height, and More's drawer holds the rest`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: W, height: H });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    // Forty days: the wars' row and the ticker's two rows are there.
    await page.evaluate(() => window.__warsim!.sim.step(24 * 40));
    await expect(page.getByTestId('war-banners')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.querySelector('[data-testid=ticker]')?.getBoundingClientRect().height ?? 0)).toBeGreaterThan(30);
    const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R447') : info.outputPath();
    mkdirSync(out, { recursive: true });
    const look = () => page.evaluate((ids) => {
      const box = (id: string) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect() ?? null;
      // The map's own: from under the top's plates (the top bar, the folded legend and ranking) to the news' top.
      const top = Math.max(...['topbar', 'map-legend', 'stats-ranking'].map((id) => box(id)?.bottom ?? 0));
      const bottom = Math.min(...['ticker', 'war-banners', 'bottombar'].map((id) => box(id)?.top ?? innerHeight));
      const bar = box('bottombar')!;
      return {
        share: (bottom - top) / innerHeight,
        barTop: getComputedStyle(document.documentElement).getPropertyValue('--bar-top'),
        barH: bar.height,
        tops: ids.map((id) => Math.round(box(id)!.top + box(id)!.height / 2)),
        inView: ids.every((id) => box(id)!.left >= 0 && box(id)!.right <= innerWidth + 0.5),
        scrolls: document.querySelector('[data-testid=bottombar]')!.scrollWidth > document.querySelector('[data-testid=bottombar]')!.clientWidth,
      };
    }, IN_ROW);
    const shut = await look();
    console.log(`${W} × ${H}: the bar ${shut.barH.toFixed(0)} px high; the map ${(shut.share * 100).toFixed(1)} % of the height`);
    await page.screenshot({ path: path.join(out, `phone-bar-${W}x${H}.png`) });
    expect(new Set(shut.tops).size, 'the bar’s buttons on one row').toBe(1);
    expect(shut.inView).toBe(true);
    expect(shut.scrolls).toBe(false);
    expect(shut.share).toBeGreaterThanOrEqual(0.7);
    for (const id of IN_DRAWER) await expect(page.getByTestId(id), id).toHaveCount(0);

    // More: the rest, each whole, in view, the top thing at its middle; the bar and the map's share as they were.
    await page.getByTestId('more-btn').tap();
    await expect(page.getByTestId('bar-drawer')).toBeVisible();
    const inside = await page.evaluate((ids) => ids.map((id) => {
      const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { id, inView: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, hit: at !== null && (at === el || el.contains(at)), h: r.height, button: el.tagName === 'BUTTON', inDrawer: !!el.closest('[data-testid=bar-drawer]') };
    }), IN_DRAWER);
    for (const s of inside) {
      expect(s, s.id).toMatchObject({ inView: true, hit: true, inDrawer: true });
      if (s.button) expect(s.h, s.id).toBeGreaterThanOrEqual(28);
    }
    const open = await look();
    expect(open.barH).toBe(shut.barH);
    expect(open.barTop, 'what stands on the bar does not move').toBe(shut.barTop);
    expect(open.share).toBeGreaterThanOrEqual(0.7);
    await page.screenshot({ path: path.join(out, `phone-bar-more-${W}x${H}.png`) });

    // A panel opened from the drawer lights More, and More stays lit with the drawer shut; the same button closes it.
    await expect(page.getByTestId('more-btn')).toHaveAttribute('data-lit', '0');
    // Its look, not its class alone (ROADMAP R496; critic run 102: the class had no rule): shut with nothing on, then lit.
    const face = (id = 'more-btn'): Promise<string[]> => page.getByTestId(id).evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.backgroundImage, c.color, c.boxShadow, c.fontWeight]; });
    await page.getByTestId('more-btn').tap();
    await expect(page.getByTestId('bar-drawer')).toHaveCount(0);
    const plain = await face();
    await page.getByTestId('more-btn').tap();
    await page.getByTestId('history-btn').tap();
    await expect(page.getByTestId('history-panel')).toBeVisible();
    await expect(page.getByTestId('more-btn')).toHaveAttribute('data-lit', '1');
    await page.getByTestId('more-btn').tap();
    await expect(page.getByTestId('bar-drawer')).toHaveCount(0);
    await expect(page.getByTestId('more-btn')).toHaveAttribute('data-lit', '1');
    await expect(page.getByTestId('more-btn')).toHaveClass(/active/);
    const lit = await face();
    expect(lit, 'More lit is seen to be').not.toEqual(plain);
    await page.getByTestId('god-btn').tap();
    // Its shadow aside: the button just tapped has a hover's.
    expect((await face('god-btn')).slice(0, 3), 'in the gold of what is on').toEqual(lit.slice(0, 3));
    await page.getByTestId('god-btn').tap();
    await page.getByTestId('more-btn').tap();
    await page.getByTestId('history-btn').tap();
    await expect(page.getByTestId('history-panel')).toHaveCount(0);
    await expect(page.getByTestId('more-btn')).toHaveAttribute('data-lit', '0');
    // A press on the map shuts the drawer.
    await page.touchscreen.tap(W / 2, H * 0.4);
    await expect(page.getByTestId('bar-drawer')).toHaveCount(0);
  });
}

test('on the replay the bar upright is its row and the track’s next event, a line under it; the date in More', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/?scenario=1938h&paused=1');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  const line = page.getByTestId('bottombar').getByTestId('track-next');
  await expect(line).toBeVisible();
  await expect(page.getByTestId('date-label')).toHaveCount(0);
  const r = await page.evaluate(() => {
    const bar = document.querySelector('[data-testid=bottombar]')!.getBoundingClientRect();
    const e = document.querySelector<HTMLElement>('[data-testid=track-next]')!;
    const b = e.getBoundingClientRect();
    return { bar: bar.height, whole: e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight, px: parseFloat(getComputedStyle(e).fontSize), inBar: b.left >= bar.left && b.right <= bar.right && b.bottom <= bar.bottom + 0.5, under: b.top > document.querySelector('[data-testid=more-btn]')!.getBoundingClientRect().bottom - 1 };
  });
  console.log(`the replay at 375 × 812: the bar ${r.bar.toFixed(0)} px high`);
  // A row of buttons was 29 px more (the date over the line, 78 px in all).
  expect(r.bar).toBeLessThan(60);
  expect(r).toMatchObject({ whole: true, inBar: true, under: true });
  expect(r.px).toBeGreaterThanOrEqual(11);
  await page.getByTestId('more-btn').tap();
  await expect(page.getByTestId('bar-drawer').getByTestId('date-label')).toBeVisible();
  await expect(page.getByTestId('bar-drawer').getByTestId('track-next')).toHaveCount(0);
});

test('a phone on its side and a desk have no More: the bar’s buttons are all in it', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [W, H] of [[844, 390], [1400, 800]] as const) {
    await page.setViewportSize({ width: W, height: H });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    await expect(page.getByTestId('more-btn')).toHaveCount(0);
    for (const id of ['stats-btn', 'history-btn', 'relations-btn', 'editor-btn', 'settings-btn', 'date-label']) await expect(page.getByTestId(id), `${id} at ${W}`).toBeVisible();
    await expect(page.getByTestId('mapmode-btn')).toHaveText('Map: Political');
    await expect(page.getByTestId('god-btn')).toHaveText('God Mode');
  }
});
