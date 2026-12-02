import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R284 (the user's report): a played nation's panel with God Mode on has five tabs (Overview, Economy, Actions, Build,
// God); "God" ran out of the panel. Every tab inside the panel and its words whole, at each width.

const GER = NATIONS_1938.findIndex((n) => n.tag === 'GER') + 1;

for (const [w, h] of [[1400, 800], [700, 800], [390, 844], [844, 390]] as const) {
  test(`${w} × ${h}: the five tabs of a played nation in God Mode, each whole inside the panel`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    await page.evaluate((g) => window.__warsim!.player!.take(g), GER);
    await page.waitForFunction((g) => window.__warsim!.hud.stats.value?.player === g, GER, { timeout: 20_000 });
    await page.getByTestId('god-btn').click();
    await page.evaluate((g) => window.__warsim!.hud.onSelectNation(g), GER);
    await expect(page.getByTestId('tab-god')).toBeVisible();
    const r = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid=nation-panel]')!.getBoundingClientRect();
      return [...document.querySelectorAll<HTMLElement>('.panel-tabs .tab')].map((t) => {
        const b = t.getBoundingClientRect();
        return { tab: t.textContent, inside: b.left >= panel.left && b.right <= panel.right + 0.5, whole: t.scrollWidth <= t.clientWidth };
      });
    });
    expect(r.map((x) => x.tab)).toEqual(['Overview', 'Economy', 'Actions', 'Build', 'God']);
    for (const x of r) expect(x, x.tab ?? '').toMatchObject({ inside: true, whole: true });
    await page.getByTestId('tab-god').click();
    await expect(page.getByTestId('tab-god')).toHaveClass(/active/);
    await page.screenshot({ path: test.info().outputPath(`tabs-${w}.png`) });
  });
}
