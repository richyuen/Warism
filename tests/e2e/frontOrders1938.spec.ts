import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R282 (ADR-1213): the Actions tab's fronts of the nation played, each with its order and its place.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const [GER, POL] = [id('GER'), id('POL')];

for (const [name, w, h] of [['desk', 1400, 800], ['phone', 390, 844], ['landscape', 844, 390]] as const) {
  test(`the fronts in the Actions tab (${name}): an order given, shown and taken back; a click shows the front`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    await page.evaluate((p) => window.__warsim!.player!.take(p), POL);
    await page.waitForFunction((p) => window.__warsim!.hud.stats.value?.player === p, POL, { timeout: 20_000 });
    await page.evaluate((p) => window.__warsim!.hud.onSelectNation(p), POL);
    await page.getByTestId('tab-actions').click();
    // At peace: no front.
    await expect(page.getByTestId('panel-actions')).toBeVisible();
    await expect(page.getByTestId('act-fronts')).toHaveCount(0);
    await page.evaluate(async ({ g, p }) => {
      window.__warsim!.sim.command({ kind: 'declareWar', attacker: g, defender: p });
      await window.__warsim!.sim.step(2);
    }, { g: GER, p: POL });
    const front = page.getByTestId(`act-front-${GER}`);
    await expect(front).toBeVisible({ timeout: 15_000 });
    await expect(front).toHaveAttribute('data-stance', '0');
    await expect(front).toContainText(/Germany/);
    await expect(front).toContainText(/\d against \d/);
    for (const [key, stance] of [['hold', 2], ['attack', 1], ['back', 3], ['auto', 0]] as const) {
      const b = page.getByTestId(`act-front-${GER}-${key}`);
      await b.click();
      await page.evaluate(() => window.__warsim!.sim.step(1));
      await expect(front).toHaveAttribute('data-stance', String(stance), { timeout: 10_000 });
      await expect(b).toHaveAttribute('aria-pressed', 'true');
      const box = (await b.boundingBox())!;
      expect(box.height, key).toBeGreaterThanOrEqual(24);
      expect(box.x + box.width, key).toBeLessThanOrEqual(w);
    }
    await page.getByTestId(`act-front-${GER}-hold`).click();
    await page.evaluate(() => window.__warsim!.sim.step(1));
    await expect(front).toHaveAttribute('data-stance', '2', { timeout: 10_000 });
    await front.scrollIntoViewIfNeeded();
    // The alert of the war stands beside the panel's tabs, not on them.
    const tab = (await page.getByTestId('tab-actions').boundingBox())!;
    expect(await page.evaluate(([x, y]) => (document.elementFromPoint(x!, y!) as HTMLElement | null)?.dataset['testid'], [tab.x + tab.width / 2, tab.y + tab.height / 2])).toBe('tab-actions');
    await expect(page.getByTestId('player-alert').first()).toBeInViewport();
    await page.screenshot({ path: test.info().outputPath(`fronts-${name}.png`) });
    // Its army's AI off: no order can be given, and why.
    await page.getByTestId('act-assist-army').uncheck();
    await page.evaluate(() => window.__warsim!.sim.step(1));
    await expect(page.getByTestId('act-fronts-why')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId(`act-front-${GER}-hold`)).toBeDisabled();
    await page.getByTestId(`act-front-${GER}-show`).click();
    await page.waitForFunction(() => !window.__warsim!.view!.controller.animating && window.__warsim!.view!.metresPerPx < 4200, null, { timeout: 20_000 });
    const off = await page.evaluate((g) => {
      const f = window.__warsim!.hud.stats.value!.fronts!.find((x) => x.enemy === g)!;
      const cam = window.__warsim!.view!.controller.cam;
      return Math.hypot(cam.cx - f.x, cam.cy - f.y);
    }, GER);
    expect(off).toBeLessThan(40);
  });
}
