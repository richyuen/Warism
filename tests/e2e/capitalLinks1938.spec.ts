import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R283 (the user's request): a click on "Playing …" in the top bar, or on the name in a nation's panel, takes the
// camera to that nation's capital, clear of the panels, its panel open.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

/** The camera over the Pacific, away from both capitals. */
async function away(page: Page): Promise<void> {
  await page.evaluate(() => {
    const v = window.__warsim!.view!;
    v.controller.set({ cx: v.geo.w * 0.05, cy: v.geo.h * 0.6, scale: 4 });
  });
}
/** Waits for the camera at rest with `n`'s capital on the map, under no panel. */
async function atCapital(page: Page, n: number): Promise<void> {
  await expect.poll(() => page.evaluate((k) => {
    const v = window.__warsim!.view!;
    const c = v.capitalOf(k);
    if (!c || v.controller.animating) return 'no';
    const cam = v.controller.cam;
    const [x, y] = [(c[0] - cam.cx) * cam.scale + innerWidth / 2, (c[1] - cam.cy) * cam.scale + innerHeight / 2];
    return document.elementFromPoint(x, y)?.tagName ?? 'off';
  }, n), { timeout: 20_000 }).toBe('CANVAS');
}

for (const [name, w, h] of [['desk', 1400, 800], ['phone', 390, 844]] as const) {
  test(`${name}: "Playing Poland" and the name in a nation's panel go to the capital`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    const [POL, BRA] = [id('POL'), id('BRA')];
    await page.evaluate((p) => window.__warsim!.player!.take(p), POL);
    await page.waitForFunction((p) => window.__warsim!.hud.stats.value?.player === p, POL, { timeout: 20_000 });
    await away(page);
    await page.getByTestId('player-label').click();
    await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(POL));
    await atCapital(page, POL);
    // Another nation's panel, and its name.
    await page.evaluate((n) => window.__warsim!.hud.onSelectNation(n), BRA);
    await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(BRA));
    await away(page);
    await page.getByTestId('nation-name').click();
    await atCapital(page, BRA);
    await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(BRA));
    await page.screenshot({ path: test.info().outputPath(`capital-${name}.png`) });
    // The panel's own name again, from elsewhere.
    await away(page);
    await page.getByTestId('nation-name').click();
    await atCapital(page, BRA);
  });
}
