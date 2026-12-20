import { expect, test } from '@playwright/test';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// ROADMAP R423 (ADR-1350; the user: "a new feature to main map god mode that spawns a giant pancake, similar to our
// Cities project"): God Mode's Pancake tool sets the giant pancake down where the map is clicked. It comes down from
// the sky, walks to the most people near it, leaps and lies flat on them, and sinks away; the ticker tells its coming
// and its toll. One at a time, said when a second is refused.

type Shown = { x: number; y: number; r: number; lift: number; flat: boolean } | null;
type View = { pancake: { phase: number; to: [number, number]; reach: { rx: number; ry: number } } | null; pancakeShown: Shown; pancakeReachShown: { x: number; y: number; rx: number; ry: number; flat: boolean } | null; overlay: HTMLCanvasElement };

test('God Mode: the Pancake tool sets a giant pancake down; it walks, flops and is gone, and the ticker tells it', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.nukePause.value = false;
    // West of Berlin, 14 px a cell: the pancake is 43 px across its half.
    window.__warsim!.view!.controller.set({ cx: 1098, cy: 268, scale: 14 });
  });
  const view = <T>(read: (v: View) => T): Promise<T> => page.evaluate(`(${read.toString()})(window.__warsim.view)`) as Promise<T>;
  const step = (hours: number): Promise<void> =>
    page.evaluate(async (n) => {
      const w = window.__warsim!;
      const target = w.view!.lastTick + n;
      await w.sim.step(n);
      await new Promise<void>((done) => {
        const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
        wait();
      });
    }, hours);

  // The tool, its hint, the click.
  await page.getByTestId('god-btn').click();
  await page.getByTestId('god-tool-pancake').click();
  await expect(page.getByTestId('god-tool-hint')).toContainText('a giant pancake comes down there');
  expect(await view((v) => v.pancake)).toBeNull();
  await page.mouse.click(660, 450);
  await expect.poll(() => view((v) => v.pancake !== null)).toBe(true);
  await expect(page.getByTestId('god-tool-pancake')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('ticker')).toContainText('A giant pancake came down from the heavens near');
  // It comes down from the sky where the map was clicked: off the ground at first, then standing there.
  await expect.poll(() => view((v) => v.pancakeShown !== null)).toBe(true);
  const falling = await view((v) => v.pancakeShown);
  expect(Math.abs(falling!.x - 660)).toBeLessThan(10);
  expect(Math.abs(falling!.y - 450)).toBeLessThan(10);
  await expect.poll(() => view((v) => v.pancakeShown?.lift ?? -1), { timeout: 10_000 }).toBe(0);
  const standing = (await view((v) => v.pancakeShown))!;
  expect(standing.flat).toBe(false);
  // Far out it is one size on the screen (ROADMAP R425), 44 px; close in it is as large as the ground it flattens
  // (ROADMAP R433), as here at the map's 14.
  // The ground its flop flattens is a ring about it (ROADMAP R432), which grows with the map: under the figure far
  // out, wider than it close in, in the sim's cells at its row (some 4 down at Berlin's, more across).
  const reach = (await view((v) => v.pancake!.reach))!;
  expect(reach.ry).toBeGreaterThan(3);
  expect(reach.ry).toBeLessThan(5);
  expect(reach.rx).toBeGreaterThan(reach.ry);
  expect(standing.r).toBeCloseTo(reach.ry * 14, 6);
  expect(standing.r).toBeGreaterThan(44);
  for (const scale of [2, 60]) {
    await page.evaluate((s) => window.__warsim!.view!.controller.set({ cx: 1098, cy: 268, scale: s }), scale);
    await expect.poll(async () => Math.abs(((await view((v) => v.pancakeShown))?.r ?? 0) - Math.max(44, reach.ry * scale))).toBeLessThan(0.01);
    await expect.poll(async () => Math.abs(((await view((v) => v.pancakeReachShown))?.rx ?? 0) - reach.rx * scale)).toBeLessThan(0.01);
    const ring = (await view((v) => v.pancakeReachShown))!;
    expect(Math.abs(ring.ry - reach.ry * scale)).toBeLessThan(0.01);
    expect(ring.flat).toBe(false);
    expect(ring.rx > 44).toBe(scale === 60);
    await page.screenshot({ path: path.resolve(scale === 60 ? 'docs/evidence/R433/b-close.png' : 'docs/evidence/R433/a-far.png') });
  }
  await page.evaluate(() => window.__warsim!.view!.controller.set({ cx: 1098, cy: 268, scale: 14 }));
  await expect.poll(async () => Math.abs(((await view((v) => v.pancakeShown))?.x ?? 0) - standing.x)).toBeLessThan(1);
  // Its face is on the overlay where it stands: batter's gold over its legs, not the map's grey.
  const gold = (at: { x: number; y: number }): Promise<number[]> =>
    page.evaluate(({ x, y }) => {
      const o = (window.__warsim!.view as unknown as View).overlay;
      const k = o.width / o.clientWidth;
      return [...o.getContext('2d')!.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data];
    }, at);
  const batter = await gold({ x: standing.x - standing.r * 0.75, y: standing.y - standing.r * 1.5 - standing.r * 0.55 });
  expect(batter[3], `the overlay at its cheek: ${batter.join(',')}`).toBe(255);
  expect(batter[0]! > 170 && batter[1]! > 110 && batter[2]! < 150, `batter's gold: ${batter.join(',')}`).toBe(true);
  await page.screenshot({ path: path.resolve('docs/evidence/R423/a-standing.png') });

  // One at a time: a second is refused, with why.
  await page.getByTestId('god-tool-pancake').click();
  await page.mouse.click(900, 300);
  await expect(page.getByTestId('god-tool-refusal')).toContainText('one pancake is about already');

  // It walks east, toward Berlin.
  await step(6);
  await expect.poll(() => view((v) => v.pancakeShown?.x ?? 0)).toBeGreaterThan(standing.x + 40);
  await page.screenshot({ path: path.resolve('docs/evidence/R423/b-walking.png') });
  // The leap, off the ground, and the flop: flat, the disc of the sim's radius, where it walked to.
  let hours = 6;
  while ((await view((v) => v.pancake?.phase)) !== 2 && hours < 60) {
    await step(1);
    hours++;
  }
  await step(4);
  await expect.poll(() => view((v) => v.pancakeShown?.lift ?? 0)).toBeGreaterThan(standing.r * 2);
  await page.screenshot({ path: path.resolve('docs/evidence/R423/c-leaping.png') });
  await step(5);
  await expect.poll(() => view((v) => v.pancakeShown?.flat ?? false)).toBe(true);
  // Its sounds, at the frames that drew them (ROADMAP R436): a footfall as it came down and as it walked, the spring
  // of its leap, then the flop, the last of them.
  const heard = await page.evaluate(() => [...window.__warsim!.sound.actAsked]);
  expect(heard[0]).toBe('step');
  expect(heard.filter((s) => s === 'step').length).toBeGreaterThanOrEqual(2);
  expect(heard.filter((s) => s === 'leap')).toEqual(['leap']);
  expect(heard.filter((s) => s === 'flop')).toEqual(['flop']);
  expect(heard.indexOf('leap')).toBeLessThan(heard.indexOf('flop'));
  expect(heard[heard.length - 1]).toBe('flop');
  // Where its feet came down on men or people a stomp was heard (ROADMAP R437): it walked through Germany's army.
  expect(heard.filter((s) => s === 'stomp').length).toBeGreaterThanOrEqual(1);
  expect(heard.indexOf('stomp')).toBeLessThan(heard.indexOf('leap'));
  const lying = (await view((v) => v.pancakeShown))!;
  expect(lying.r).toBeCloseTo((await view((v) => v.pancake!.reach.ry)) * 14, 6);
  const middle = await gold({ x: lying.x - lying.r * 0.75, y: lying.y + lying.r * 0.4 });
  expect(middle[0]! > 170 && middle[1]! > 110 && middle[2]! < 150, `batter's gold: ${middle.join(',')}`).toBe(true);
  expect((await view((v) => v.pancakeReachShown))?.flat).toBe(true);
  await page.screenshot({ path: path.resolve('docs/evidence/R423/d-flat.png') });

  // It sinks away: nothing is drawn, and the ticker has its toll.
  // A few hours at a time, so that frames are drawn of its lying and of its sinking.
  for (let h = 0; h < 62; h += 2) await step(2);
  await expect.poll(() => view((v) => v.pancake === null && v.pancakeShown === null)).toBe(true);
  // Its sinking was heard as it began (ROADMAP R437), once, after the flop.
  const after = await page.evaluate(() => [...window.__warsim!.sound.actAsked]);
  expect(after.filter((s) => s === 'sink')).toEqual(['sink']);
  expect(after.lastIndexOf('flop')).toBeLessThan(after.indexOf('sink'));
  await expect(page.getByTestId('ticker')).toContainText(/The giant pancake near .+ has sunk away: [\d,]+ civilians and [\d,]+ soldiers flattened/);
  const clear = await gold({ x: lying.x - lying.r * 0.75, y: lying.y + lying.r * 0.4 });
  expect(clear[0]! > 170 && clear[1]! > 110 && clear[2]! < 150, `no batter left: ${clear.join(',')}`).toBe(false);
});
