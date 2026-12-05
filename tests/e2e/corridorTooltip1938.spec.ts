import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R286 (the user's question of 4 December 2026, "What do these dashed rectangles mean?"): a breakthrough corridor named
// on the map, its nation and its days left under the cursor, and its line in the legend while one is in force.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const [GER, POL] = [id('GER'), id('POL')];

async function step(page: Page, hours: number): Promise<void> {
  const tick = await page.evaluate(async (h) => (await window.__warsim!.sim.step(h)).tick, hours);
  await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t, tick, { timeout: 60_000 });
}

test('a corridor: its nation and days left under the cursor, counted down; its line in the legend; both gone with it', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  const legend = page.getByTestId('legend-corridor');
  const label = page.getByTestId('tooltip-corridor');
  await expect(page.getByTestId('map-legend')).toBeVisible();
  await expect(legend).toHaveCount(0);
  // Germany's corridor from Berlin toward Warsaw, at war.
  const [ber, war] = await page.evaluate(async ([g, p]) => {
    const cities = (await window.__warsim!.sim.inspect(true)).cities;
    return [cities.find((c) => c.capitalOf === g)!, cities.find((c) => c.capitalOf === p)!];
  }, [GER, POL]);
  await page.evaluate(({ g, p, ber, war }) => {
    window.__warsim!.sim.command({ kind: 'setSetting', key: 'aiEnabled', value: false });
    window.__warsim!.sim.command({ kind: 'declareWar', attacker: g, defender: p });
    window.__warsim!.sim.command({ kind: 'forceBreakthrough', nation: g, x: ber.x, y: ber.y, toX: war.x, toY: war.y });
    window.__warsim!.view!.controller.set({ cx: ber.x + 3, cy: ber.y, scale: 6 });
  }, { g: GER, p: POL, ber, war });
  await step(page, 1);
  await expect(legend).toBeVisible({ timeout: 10_000 });
  await expect(legend).toContainText('Breakthrough');
  // ROADMAP R293: the line's swatch is dashed, and only it: its rule stood in the list of the swatches' and flags' own, and
  // since R286 a nation's flag in its panel was drawn dashed and square, the war row's names cut early on a phone.
  const look = (sel: string) => page.locator(sel).first().evaluate((e) => ({ border: getComputedStyle(e).borderTopStyle, radius: getComputedStyle(e).borderTopLeftRadius }));
  expect(await look('[data-testid="legend-corridor"] .legend-swatch')).toMatchObject({ border: 'dashed' });
  await page.evaluate((g) => window.__warsim!.view!.select(g), GER);
  await expect(page.getByTestId('nation-flag')).toBeVisible();
  // The flag's own thin solid frame (PLAN 1.37b) and the swatches' round corners; before R293 dashed and square.
  expect(await look('[data-testid="nation-flag"]')).toEqual({ border: 'solid', radius: '3px' });
  await page.evaluate(() => window.__warsim!.view!.select(0));
  // Its middle on the screen, as drawn.
  await page.waitForFunction(() => window.__warsim!.view!.corridorMarks.length > 0, null, { timeout: 10_000 });
  const mid = await page.evaluate(() => {
    const m = window.__warsim!.view!.corridorMarks[0]!;
    return [(m.ax + m.bx) / 2, (m.ay + m.by) / 2] as [number, number];
  });
  await page.mouse.move(mid[0], mid[1]);
  await expect(label).toHaveText("Germany's breakthrough: 10 days left", { timeout: 10_000 });
  await page.screenshot({ path: test.info().outputPath('corridor-tooltip.png') });
  // Counted down with the mouse still: on its last day, said so.
  await step(page, 24 * 9);
  await expect(label).toHaveText("Germany's breakthrough: its last day", { timeout: 10_000 });
  // Away from it: no line.
  await page.mouse.move(20, 400);
  await expect(label).toHaveCount(0);
  // Over: the legend's line goes, and the tooltip's.
  await page.mouse.move(mid[0], mid[1]);
  await step(page, 24);
  await expect(legend).toHaveCount(0, { timeout: 10_000 });
  await expect(label).toHaveCount(0);
});
