import { expect, test } from '@playwright/test';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// ROADMAP R429 (ADR-1356; the user, 19 December 2026: "snap 50% of the people/armies out of existence ... it should
// have some kind of art though when it happens"): God Mode's Halve tool opens its own button; pressed, a great gloved
// hand comes up over the map and snaps its fingers, half of every nation's men are gone, the ticker tells it, and
// Undo brings them back.

type Shown = { t: number; snapped: boolean; hand: number; dust: number; apart: number; whip: number; burst: number } | null;
type View = { halvingShown: Shown; overlay: HTMLCanvasElement };

test('God Mode: the Halve tool asks once more, the hand snaps, half of the forces are gone, and Undo brings them back', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
  const view = <T>(read: (v: View) => T): Promise<T> => page.evaluate(`(${read.toString()})(window.__warsim.view)`) as Promise<T>;
  const men = (): Promise<number> => page.evaluate(() => window.__warsim!.hud.stats.value!.nations.reduce((n, s) => n + s.men, 0));
  const pool = (): Promise<number> => page.evaluate(() => window.__warsim!.hud.stats.value!.nations.reduce((n, s) => n + s.manpower, 0));
  const before = { men: await men(), pool: await pool() };
  expect(before.men).toBeGreaterThan(1_000_000);

  // The tool: its words and its own button; the map's click with it does nothing.
  await page.getByTestId('god-btn').click();
  await expect(page.getByTestId('god-halve-do')).toHaveCount(0);
  await page.getByTestId('god-tool-halve').click();
  await expect(page.getByTestId('god-tool-hint')).toContainText('Half of the world');
  await page.mouse.click(660, 450);
  expect(await view((v) => v.halvingShown)).toBeNull();
  expect(await men()).toBe(before.men);

  // The button: the hand comes up, snaps and goes to dust. Its course is read frame by frame in the page (a poll from
  // here misses a half second of it on a loaded machine): the glove whole before the snap and its white on the overlay
  // in the middle of the map, the men all there until the snap, the dust after.
  await page.evaluate(() => {
    const w = window.__warsim!;
    const v = w.view as unknown as View;
    const seen = { whole: false, palm: [] as number[], menAtSnap: -1, dust: 0, over: false, pressed: false, whipped: false, burst: 0 };
    (window as unknown as { halveSeen: typeof seen }).halveSeen = seen;
    let begun = false;
    const read = (): void => {
      const shown = v.halvingShown;
      if (shown) {
        begun = true;
        if (!shown.snapped && shown.hand === 1 && !seen.whole) {
          seen.whole = true;
          const o = v.overlay;
          const k = o.width / o.clientWidth;
          seen.palm = [...o.getContext('2d')!.getImageData(Math.round((o.clientWidth / 2) * k), Math.round((o.clientHeight / 2 + 30) * k), 1, 1).data];
        }
        if (!shown.snapped && shown.apart === 0) seen.pressed = true;
        if (shown.snapped && shown.whip === 1 && shown.hand === 1) seen.whipped = true;
        seen.burst = Math.max(seen.burst, shown.burst);
        if (!shown.snapped) seen.menAtSnap = w.hud.stats.value!.nations.reduce((n, s) => n + s.men, 0);
        seen.dust = Math.max(seen.dust, shown.dust);
      } else if (begun) return void (seen.over = true);
      requestAnimationFrame(read);
    };
    requestAnimationFrame(read);
  });
  const seen = <T>(read: (s: { whole: boolean; palm: number[]; menAtSnap: number; dust: number; over: boolean; pressed: boolean; whipped: boolean; burst: number }) => T): Promise<T> => page.evaluate(`(${read.toString()})(window.halveSeen)`) as Promise<T>;
  await page.getByTestId('god-halve-do').click();
  await expect(page.getByTestId('god-tool-halve')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => [...window.__warsim!.sound.actAsked])).toEqual([]);
  await expect.poll(() => seen((x) => x.whole)).toBe(true);
  await page.screenshot({ path: path.resolve('docs/evidence/R429/a-hand.png') });
  await expect.poll(() => seen((x) => x.burst)).toBeGreaterThan(0);
  await page.screenshot({ path: path.resolve('docs/evidence/R435/a-snap.png') });
  await expect.poll(() => seen((x) => x.dust)).toBeGreaterThan(0.5);
  await page.screenshot({ path: path.resolve('docs/evidence/R429/b-dust.png') });
  // The art ends by itself.
  await expect.poll(() => seen((x) => x.over), { timeout: 15_000 }).toBe(true);
  expect(await view((v) => v.halvingShown)).toBeNull();
  const palm = await seen((x) => x.palm);
  expect(palm[0]! > 150 && palm[0]! < 200 && palm[2]! > palm[0]! && palm[2]! < 215, `the gauntlet's steel: ${palm.join(',')}`).toBe(true);
  // The snap read as one (ROADMAP R434): the fingers were pressed tip to tip before it, the middle finger was seen down
  // on the heel of the hand with the hand still whole, and the burst was seen there.
  expect(await seen((x) => [x.pressed, x.whipped])).toEqual([true, true]);
  expect(await seen((x) => x.burst)).toBeGreaterThan(0.3);
  // And heard as one (ROADMAP R436): the snap's own sound, once, at the frame that drew it.
  expect(await page.evaluate(() => [...window.__warsim!.sound.actAsked])).toEqual(['snap']);
  expect(await seen((x) => x.menAtSnap)).toBe(before.men);

  // Half of the forces and of the pools, and the ticker's word.
  await expect.poll(async () => (await men()) / before.men, { timeout: 20_000 }).toBeLessThan(0.52);
  expect((await men()) / before.men).toBeGreaterThan(0.48);
  expect((await pool()) / before.pool).toBeCloseTo(0.5, 2);
  await expect(page.getByTestId('ticker')).toContainText(/Half of the world turned to dust at the snap of a hand: [\d,]+ civilians and [\d,]+ of the forces gone/);

  // Undo: the world as it was.
  await page.getByTestId('god-undo').click();
  await expect.poll(() => men(), { timeout: 30_000 }).toBe(before.men);
  expect(await pool()).toBeCloseTo(before.pool, 0);
});
