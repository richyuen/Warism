import { expect, test, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// Critic runs 94 and 95 on a phone: ROADMAP R271 (at 734 × 343 the chart opened from the ranking lay under it, its close
// button too), R272 (there the replay with God Mode on left a nation's panel none of its content) and R273 (the bottom bar's
// buttons 22 px high, the rows 25 px apart).

const GER = NATIONS_1938.findIndex((n) => n.tag === 'GER') + 1;
const SIZES = [[393, 659], [393, 852], [734, 343], [852, 393]] as const;

async function world(page: Page, width: number, height: number, query: string): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(`/?${query}&paused=1`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}

test('734 × 343: the chart opened from the ranking is under nothing, and its close button closes it (R271)', async ({ page }) => {
  test.setTimeout(120_000);
  await world(page, 734, 343, 'scenario=1938&seed=94955');
  await page.getByTestId('ranking-toggle').click();
  await page.getByTestId('ranking-charts').click();
  const chart = page.getByTestId('stats-chart');
  await expect(chart).toBeVisible();
  const covered = await chart.evaluate((c) => {
    const r = c.getBoundingClientRect();
    let n = 0;
    for (let x = r.left + 6; x < r.right - 6; x += 6) {
      for (let y = r.top + 6; y < r.bottom - 6; y += 6) {
        const e = document.elementFromPoint(x, y);
        if (e && !c.contains(e)) n++;
      }
    }
    return n;
  });
  expect(covered).toBe(0);
  await page.getByTestId('chart-close').click();
  await expect(chart).toHaveCount(0);
  // The ranking is back, opened as it was.
  await expect(page.getByTestId('rank-metric')).toBeVisible();
});

for (const tab of ['overview', 'economy', 'god'] as const) {
  test(`734 × 343, the replay with God Mode on: at least 60 px of a nation's ${tab} tab (R272)`, async ({ page }) => {
    test.setTimeout(120_000);
    await world(page, 734, 343, 'scenario=1938h&mode=replay');
    await page.evaluate((n) => window.__warsim!.view!.select(n), GER);
    await page.getByTestId('nation-panel').waitFor();
    await page.getByTestId('god-btn').click();
    await page.getByTestId('god-tools').waitFor();
    await page.getByTestId(`tab-${tab}`).click();
    // The red line is there, and every tool.
    await expect(page.getByTestId('take-ends-track')).toBeVisible();
    await expect(page.getByTestId('god-tool-raze')).toBeVisible();
    const px = await page.getByTestId('nation-panel').evaluate((p) => {
      const r = p.getBoundingClientRect();
      const tabs = p.querySelector('.panel-tabs')!.getBoundingClientRect();
      const bar = document.querySelector('.bottombar')!.getBoundingClientRect();
      const border = parseFloat(getComputedStyle(p).borderBottomWidth);
      return { seen: Math.min(r.bottom - border, bar.top) - tabs.bottom, scrolled: p.scrollTop };
    });
    await page.screenshot({ path: `test-results/phoneTaps-god-${tab}.png` });
    expect(px.scrolled).toBe(0);
    expect(px.seen).toBeGreaterThanOrEqual(60);
  });
}

for (const [width, height] of SIZES) {
  test(`${width} × ${height}: each row of the bottom bar answers taps over at least 28 px (R273)`, async ({ page }) => {
    test.setTimeout(120_000);
    await world(page, width, height, 'scenario=1938&seed=95961');
    await page.getByTestId('god-btn').click();
    await page.getByTestId('god-tools').waitFor();
    // Every button's, by the points down its middle that are its own.
    const low = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-testid=bottombar] button')]
        .filter((e) => e.getClientRects().length > 0)
        .map((e) => {
          const r = e.getBoundingClientRect();
          const x = r.left + r.width / 2;
          let n = 0;
          for (let y = Math.floor(r.top) - 15; y < r.bottom + 15; y++) {
            const at = document.elementFromPoint(x, y + 0.5);
            if (at && e.contains(at)) n++;
          }
          return { id: e.dataset.testid, n };
        })
        .filter((b) => b.n < 28),
    );
    expect(low).toEqual([]);
  });

  test(`${width} × ${height}: the title's Replay, Play free and year answer taps over at least 28 px (R273)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => localStorage.setItem('warsim.titleAdvanced', '1'));
    await page.goto('/');
    // The year slider is there only with the replay's yearly starts built (`npm run saves`, gitignored; the Pages build
    // has them), as directorFights1938's replay cases skip without them.
    const years = existsSync('public/data/scenarios/1938h/start');
    if (!years) test.info().annotations.push({ type: 'skip', description: 'title-start-year: the yearly starts, npm run saves' });
    for (const id of [...(years ? ['title-start-year'] : []), 'title-mode-replay', 'title-mode-free']) {
      expect((await page.getByTestId(id).boundingBox())!.height, id).toBeGreaterThanOrEqual(28);
    }
  });
}

// ROADMAP R368 (critic runs 96 and 98, the walk): at 734 × 343 the editor's panel and its import button lay over the
// bottom bar's Map, Statistics, History and Relations. With the editor open each is on top at its middle and takes a tap.
for (const [width, height] of [[734, 343], [852, 393]] as const) {
  test.describe(`${width} × ${height}, touch, the editor open`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });
    test('the bar\'s Map, Statistics, History and Relations are on top and take a tap (R368)', async ({ page }) => {
      test.setTimeout(120_000);
      await world(page, width, height, 'scenario=1938&seed=95961');
      await page.getByTestId('editor-btn').tap();
      await expect(page.locator('.editor-panel')).toBeVisible();
      const ids = ['mapmode-btn', 'stats-btn', 'history-btn', 'relations-btn'];
      const covered = await page.evaluate((ids) => ids.flatMap((id) => {
        const e = document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
        const r = e.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return at && e.contains(at) ? [] : [`${id}: ${at?.closest('[data-testid]')?.getAttribute('data-testid') ?? at?.className ?? 'nothing'}`];
      }), ids);
      expect(covered).toEqual([]);
      for (const id of ids) {
        await page.evaluate((id) => {
          const w = window as unknown as { tapped: string[] };
          w.tapped = [];
          document.querySelector(`[data-testid="${id}"]`)!.addEventListener('click', () => w.tapped.push(id), { once: true });
        }, id);
        const r = (await page.getByTestId(id).boundingBox())!;
        await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
        expect(await page.evaluate(() => (window as unknown as { tapped: string[] }).tapped), `${id} tapped`).toEqual([id]);
        await page.keyboard.press('Escape');
        if (!(await page.locator('.editor-panel').isVisible())) await page.getByTestId('editor-btn').tap();
      }
    });
  });
}
