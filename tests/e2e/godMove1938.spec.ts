import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';

// ROADMAP R289 (ADR-1216): God Mode's Set down. With a nation played and troops of its army selected, the tool's click
// puts them on the land clicked at once, across any sea; one act, undone by the bar's Undo. Japan, its divisions nearest
// Tokyo: to Seoul (its own land over the sea), refused on a neutral's land with why, to an enemy's ground in China.

const { w: W, h: H } = SIZE_1938;
const JAP = NATIONS_1938.findIndex((n) => n.tag === 'JAP') + 1;
const CHI = NATIONS_1938.findIndex((n) => n.tag === 'CHI') + 1;
const TOKYO = cellOf(139.69, 35.69, W, H);
const SEOUL = [126.98, 37.57] as const;
const KANSAS = [-98.0, 38.5] as const;
const CHONGQING = [106.55, 29.56] as const;
const cellAt = (p: readonly [number, number]): [number, number] => cellOf(p[0], p[1], W, H).map(Math.floor) as [number, number];

async function lookAt(page: Page, lon: number, lat: number, scale = 8): Promise<void> {
  const [x, y] = cellOf(lon, lat, W, H);
  await page.evaluate(({ x, y, scale }) => window.__warsim!.view!.controller.set({ cx: x, cy: y, scale }), { x, y, scale });
  await page.waitForTimeout(200);
}

/** Where the formations `ids` stand, by cell, once the page has the sim's next snapshot. */
const cellsOf = (page: Page, ids: number[]): Promise<[number, number][]> =>
  page.evaluate((ids) => ids.map((id) => (window.__warsim!.view!.formationPos(id) ?? [-1, -1]).map(Math.floor) as [number, number]), ids);

/** How far the formations `ids` stand from place `p`, in cells, the farthest; 0 only with all in one cell (the click's: a pixel's rounding may make it the cell beside the place's). */
const farFrom = async (page: Page, ids: number[], p: readonly [number, number]): Promise<number> => {
  const at = await cellsOf(page, ids);
  const [cx, cy] = cellAt(p);
  const together = at.every((c) => c[0] === at[0]![0] && c[1] === at[0]![1]);
  return together ? Math.max(...at.map((c) => Math.max(Math.abs(c[0] - cx), Math.abs(c[1] - cy)))) : 999;
};

for (const size of [
  { name: 'a desk', width: 1600, height: 900 },
  { name: 'a narrow desk', width: 1024, height: 768 },
  { name: 'a phone', width: 390, height: 844 },
]) {
  test(`Set down on ${size.name}: the selected troops stand where clicked, across the sea; refused with why; undone`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto('/?scenario=1938&paused=1&seed=3517');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
    await page.waitForFunction((n) => window.__warsim!.view!.formationsOf(n).length > 3, JAP, { timeout: 60_000 });
    const mid: [number, number] = [size.width / 2, Math.round(size.height * 0.4)];
    const aim = async (p: readonly [number, number]): Promise<void> => {
      await lookAt(page, p[0], p[1]);
      // The cell under the click is the place looked at, whatever the bars take of the screen.
      const [cx, cy] = cellAt(p);
      await page.evaluate(({ cx, cy, mx, my }) => {
        const v = window.__warsim!.view!;
        const at = v.controller.cam;
        const under = v.cellAt(mx, my)!;
        v.controller.set({ scale: at.scale, cx: at.cx + (cx + 0.5 - under[0]), cy: at.cy + (cy + 0.5 - under[1]) });
      }, { cx, cy, mx: mid[0], my: mid[1] });
      await page.waitForTimeout(200);
    };
    const click = async (p: readonly [number, number]): Promise<void> => {
      await aim(p);
      await page.mouse.click(mid[0], mid[1]);
    };
    const bySea = (): Promise<number> => page.evaluate(() => window.__warsim!.hud.hoverBySea.value);

    // God Mode on, no nation played: the tool is on the bar, inside the view, and says what it needs.
    await page.getByTestId('god-btn').click();
    const tool = page.getByTestId('god-tool-move');
    await expect(tool).toBeVisible();
    await expect(tool).toHaveText('Set down');
    const b = (await tool.boundingBox())!;
    expect(b.x, 'inside the view').toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, 'inside the view').toBeLessThanOrEqual(size.width);
    expect(b.y + b.height, 'inside the view').toBeLessThanOrEqual(size.height);
    expect(b.height, 'a button to press').toBeGreaterThanOrEqual(24);
    await tool.click();
    await expect(page.getByTestId('god-tool-hint')).toContainText('Play a nation and select troops of its army first');
    await tool.click();
    await expect(page.getByTestId('god-tool-hint')).toHaveCount(0);

    // Japan played, at war with China; its two divisions nearest Tokyo selected.
    await page.evaluate(({ a, d }) => window.__warsim!.hud.command({ kind: 'declareWar', attacker: a, defender: d }), { a: JAP, d: CHI });
    await page.evaluate(() => window.__warsim!.sim.step(1));
    await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), JAP);
    await page.waitForFunction((n) => window.__warsim!.player!.nation.value === n, JAP, { timeout: 15_000 });
    const two = await page.evaluate(({ n, x, y }) => {
      const v = window.__warsim!.view!;
      const ids = v
        .formationsOf(n)
        .filter((id) => !v.formationAfloat(id))
        .map((id) => [id, Math.hypot(v.formationPos(id)![0] - x, v.formationPos(id)![1] - y)] as const)
        .sort((a, b) => a[1] - b[1])
        .slice(0, 2)
        .map((d) => d[0]);
      window.__warsim!.player!.boxSelect(ids, false);
      return ids;
    }, { n: JAP, x: TOKYO[0], y: TOKYO[1] });
    expect(two.length).toBe(2);
    const home = await cellsOf(page, two);

    // Armed: the hint counts them; the map's hover says nothing of a landing while it is.
    await tool.click();
    await expect(page.getByTestId('god-tool-hint')).toContainText('the selected troops (2) stand there at once');
    // Escape disarms the tool and keeps the selection it is for.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('god-tool-hint')).toHaveCount(0);
    expect(await page.evaluate(() => window.__warsim!.player!.selectedCount.value), 'the selection kept').toBe(2);

    // To Seoul, over the Sea of Japan: both there at once, the game still paused; one act, with its Undo.
    // Over Seoul with the tool armed the hover says nothing of an order by sea; disarmed, it does (the click would be one).
    await tool.click();
    await aim(SEOUL);
    await page.mouse.move(mid[0] + 2, mid[1]);
    await page.mouse.move(mid[0], mid[1]);
    await page.waitForTimeout(800);
    expect(await bySea(), 'armed: no order by sea shown').toBe(-1);
    await page.keyboard.press('Escape');
    await expect.poll(bySea, { timeout: 15_000 }).toBeGreaterThanOrEqual(0);
    await tool.click();
    await expect.poll(bySea, { timeout: 15_000 }).toBe(-1);
    await page.mouse.click(mid[0], mid[1]);
    await expect.poll(() => farFrom(page, two, SEOUL), { timeout: 15_000 }).toBeLessThanOrEqual(1);
    const seoul = await cellsOf(page, two);
    await expect(page.getByTestId('god-tool-refusal')).toHaveCount(0);
    await expect(page.getByTestId('god-tool-hint')).toHaveCount(0);
    expect(await page.evaluate(() => window.__warsim!.hud.paused.value), 'paused still').toBe(true);
    expect(await page.evaluate(() => window.__warsim!.player!.selectedCount.value), 'the selection kept').toBe(2);
    await expect(page.getByTestId('god-undo')).toBeVisible({ timeout: 15_000 });
    if (size.width === 1600) await page.screenshot({ path: path.resolve('docs/evidence/R289/a-seoul.png') });

    // A neutral's land: refused, and why; they stand where they stood.
    await tool.click();
    await click(KANSAS);
    await expect(page.getByTestId('god-tool-refusal')).toContainText('that land is held by a nation they are not at war with', { timeout: 15_000 });
    expect(await cellsOf(page, two)).toEqual(seoul);
    if (size.width === 1600) await page.screenshot({ path: path.resolve('docs/evidence/R289/b-refused.png') });
    await page.keyboard.press('Escape');

    // The Undo of the bar: the world before the set-down, both back on Honshu.
    await page.getByTestId('god-undo').click();
    await expect.poll(() => cellsOf(page, two), { timeout: 30_000 }).toEqual(home);

    // An enemy's ground far inland, with no coast near: there at once, the cell theirs.
    await page.evaluate((ids) => window.__warsim!.player!.boxSelect(ids, false), two);
    await expect.poll(() => page.evaluate(() => window.__warsim!.player!.selectedCount.value)).toBe(2);
    await tool.click();
    await click(CHONGQING);
    await expect.poll(() => farFrom(page, two, CHONGQING), { timeout: 15_000 }).toBeLessThanOrEqual(1);
    if (size.width === 1600) {
      await page.screenshot({ path: path.resolve('docs/evidence/R289/c-chongqing.png') });
      // Close in with the game running through a set-down: they are drawn where they stand, nothing drawn across the sea.
      await page.getByTestId('pause-btn').click();
      await page.waitForTimeout(1500);
      await page.evaluate((ids) => window.__warsim!.player!.boxSelect(ids, false), two);
      await tool.click();
      // Set down, they are no longer held by an order (ADR-1216) and Japan's own command marches them off to its
      // war: beside seven other workers the first look came after they had left (R417, ADR-1344: 14 to 17 cells
      // off by the poll's end, the set-down itself at Seoul). The page watches from before the click, every frame:
      // the nearest to Seoul the two have stood together.
      await page.evaluate(({ ids, cx, cy }) => {
        const w = window as unknown as { __nearest: number };
        w.__nearest = 999;
        const look = (): void => {
          const at = ids.map((id) => (window.__warsim!.view!.formationPos(id) ?? [-1, -1]).map(Math.floor));
          if (at.every((c) => c[0] === at[0]![0] && c[1] === at[0]![1])) w.__nearest = Math.min(w.__nearest, ...at.map((c) => Math.max(Math.abs(c[0]! - cx), Math.abs(c[1]! - cy))));
          requestAnimationFrame(look);
        };
        look();
      }, { ids: two, cx: cellAt(SEOUL)[0], cy: cellAt(SEOUL)[1] });
      await click(SEOUL);
      await expect.poll(() => page.evaluate(() => (window as unknown as { __nearest: number }).__nearest), { timeout: 15_000 }).toBeLessThanOrEqual(1);
      await page.evaluate(({ x, y }) => window.__warsim!.view!.controller.set({ cx: x, cy: y, scale: 90 }), { x: cellAt(SEOUL)[0] + 0.5, y: cellAt(SEOUL)[1] + 0.5 });
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.resolve('docs/evidence/R289/d-seoul-close-running.png') });
      await page.evaluate(({ x, y }) => window.__warsim!.view!.controller.set({ cx: x, cy: y, scale: 6 }), { x: (cellAt(SEOUL)[0] + cellAt(CHONGQING)[0]) / 2, y: (cellAt(SEOUL)[1] + cellAt(CHONGQING)[1]) / 2 });
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.resolve('docs/evidence/R289/e-between-running.png') });
    }
  });
}
