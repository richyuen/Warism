import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R494 (ADR-1399): the open editor lay on the clock's date in a window under 1,304 px, or a wider one with a larger
// interface; so did the ranking in a narrow one, and the name plate while a nation of a long name was played (30 px at 1024).
// What stands beside the clock keeps clear of it, and stands at the top where there is room. The ranking under the clock's line
// would come down on the map key in a low window (36 px at 1366 × 768 and 130 % on the replay; the seas' key reached it before,
// 141 px at 1280 × 580): it ends above the key, its rows scrolled.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
/** From the narrowest desk to a wide one (a phone has no clock at the top), at the interface's own size and at its largest. */
const WINDOWS = [[620, 700], [744, 1133], [820, 640], [1024, 700], [1280, 800], [1366, 768], [1440, 900], [1600, 900], [1920, 1080]] as const;
const SCALES = [1, 1.3] as const;

/** The view at a size and an interface's size, laid out. */
async function view(page: Page, w: number, h: number, scale: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate((s) => window.__warsim!.settings.setUiScale(s), scale);
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
}
/** The room between `sel` and the clock, px, beside it or under it, whichever is more; and how far down it stands, rem. */
const beside = (page: Page, sel: string): Promise<{ gap: number; top: number }> =>
  page.evaluate((sel) => {
    const c = document.querySelector('.topclock')!.getBoundingClientRect();
    const e = document.querySelector(sel)!.getBoundingClientRect();
    return {
      gap: Math.max(c.left - e.right, e.left - c.right, e.top - c.bottom),
      top: Math.round((e.top / parseFloat(getComputedStyle(document.documentElement).fontSize)) * 10) / 10,
    };
  }, sel);
/** Low windows, a browser's bars taken off a laptop's screen among them. */
const LOW = [[820, 640], [1024, 600], [1280, 580], [1366, 650], [1366, 768]] as const;
/** The keys as they come, and the tallest: the terrain's, Diplomacy's, and the seas' with more holders than it lists. */
const KEYS = ['political', 'terrain', 'diplomacy', 'seaControl'] as const;
/** The sizes and modes in which the ranking's foot is nearer the map key under it than 2 px, or its last row is out of reach. */
async function onKey(page: Page): Promise<string[]> {
  const out: string[] = [];
  for (const scale of SCALES) {
    for (const [w, h] of LOW) {
      await view(page, w, h, scale);
      for (const mode of KEYS) {
        await page.evaluate((m) => {
          const hud = window.__warsim!.hud;
          hud.setMapMode(m);
          if (m === 'seaControl') hud.seaHolders.value = hud.stats.value!.nations.slice(0, 10).map((n, i) => ({ id: n.id, zones: 20 - i }));
        }, mode);
        await view(page, w, h, scale);
        const { gap, last } = await page.evaluate(() => {
          const rank = document.querySelector('.stats-ranking')!;
          rank.scrollTop = 9999;
          const r = rank.getBoundingClientRect();
          const k = document.querySelector('.map-legend')!.getBoundingClientRect();
          const last = [...rank.querySelectorAll('.rank-row')].at(-1)!.getBoundingClientRect();
          rank.scrollTop = 0;
          return { gap: k.top - r.bottom, last: r.bottom - last.bottom };
        });
        if (gap < 2) out.push(`${w} × ${h}, ${scale * 100} %, ${mode}: ${gap.toFixed(0)} px`);
        if (last < 0) out.push(`${w} × ${h}, ${scale * 100} %, ${mode}: the last row ${last.toFixed(0)} px past its foot`);
      }
    }
  }
  await page.evaluate(() => window.__warsim!.hud.setMapMode('political'));
  return out;
}
/** The sizes at which `sel` is nearer the clock than 4 px. */
async function near(page: Page, what: string, sel: string): Promise<string[]> {
  const out: string[] = [];
  for (const scale of SCALES) {
    for (const [w, h] of WINDOWS) {
      await view(page, w, h, scale);
      const { gap } = await beside(page, sel);
      if (gap < 4) out.push(`${what} at ${w} px, ${scale * 100} %: ${gap.toFixed(0)} px`);
    }
  }
  return out;
}

for (const scenario of ['1938', '1938h'] as const) {
  test(`${scenario === '1938' ? 'a game' : 'the replay, whose clock names its next event'}: the editor, the ranking and the name plate clear of the clock at every size, at the top where there is room; the ranking clear of the map key`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/?scenario=${scenario}&paused=1&seed=1938`);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId('topclock').getByTestId('track-next')).toHaveCount(scenario === '1938h' ? 1 : 0);
    const on = await near(page, 'the name plate', '.topbar');

    // A window with room for the two side by side: the replay's clock is half as wide again as a game's.
    const [roomW, roomH] = scenario === '1938' ? [1600, 900] : [1920, 1080];
    await view(page, roomW!, roomH!, 1);
    await page.getByTestId('editor-btn').click();
    await expect(page.getByTestId('editor-panel')).toBeVisible();
    expect((await beside(page, '.editor-panel')).top, `the editor at ${roomW} px, rem from the top`).toBe(0.5);
    await view(page, 1280, 800, 1);
    expect((await beside(page, '.editor-panel')).top, "the editor at 1280 px, on the middle's panels' line").toBe(3.4);
    on.push(...(await near(page, 'the editor', '.editor-panel')));
    await view(page, 1280, 800, 1);
    await page.getByTestId('editor-btn').click();

    await page.getByTestId('stats-btn').click();
    await expect(page.getByTestId('rank-row')).toHaveCount(15);
    expect((await beside(page, '.stats-ranking')).top, 'the ranking at 1280 px').toBe(0.5);
    on.push(...(await near(page, 'the ranking', '.stats-ranking')));
    expect(await onKey(page), 'the ranking over the map key').toEqual([]);
    await view(page, 1280, 800, 1);
    expect(await page.locator('.stats-ranking').evaluate((e) => e.scrollHeight - e.clientHeight), 'the fifteen rows whole at 1280 × 800').toBe(0);
    // At its widest (20 rem): a name longer than any.
    await page.evaluate(() => void (document.querySelector('.rank-name')!.textContent = 'The Most Serene Republic of San Marino and all its lands beyond the sea'));
    on.push(...(await near(page, 'the ranking at its widest', '.stats-ranking')));
    await view(page, 1280, 800, 1);
    await page.getByTestId('stats-btn').click();

    if (scenario === '1938') {
      // A nation of a long name played (in a game alone: taking one ends the replay).
      await page.evaluate((n) => window.__warsim!.view!.select(n), id('DOM'));
      await page.getByTestId('take-control').click();
      const label = page.getByTestId('player-label');
      await expect(label).toContainText('Dominican Republic');
      expect(await label.evaluate((e) => e.scrollWidth <= e.clientWidth), 'the name whole at 1280 px').toBe(true);
      on.push(...(await near(page, 'the name plate, a nation played', '.topbar')));
    } else {
      // The tagline is there whole, or gone where the plate has no room for it.
      for (const [w, h, scale, whole] of [[1280, 800, 1, true], [1366, 768, 1.3, false]] as const) {
        await view(page, w, h, scale);
        const shown = await page.locator('.topbar-tagline').evaluate((e) => ({ w: e.clientWidth, whole: e.scrollWidth <= e.clientWidth }));
        expect(whole ? shown.whole : shown.w, `the tagline at ${w} px, ${scale * 100} %`).toBe(whole ? true : 0);
      }
    }
    expect(on, 'nearer the clock than 4 px').toEqual([]);
  });
}
