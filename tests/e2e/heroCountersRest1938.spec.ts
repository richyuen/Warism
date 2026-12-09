import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R338 (seen at R290): a hero's counter on its way to its place (`Counters`' lifts, R152) when the counters
// faded out at the change to T1 kept the view drawing for ever: its lift was eased only in a frame that drew the
// counters, so the flag that it was moving was never cleared. Now the lifts are let go in a frame that draws none,
// as the markers' are (the next counters take their places at once).
// The counter on its way is set by the test: each hero's counter's last place 1000 px off its own (as one set beside a
// panel is), eased at 6 px a frame, some 170 frames, longer than the counters' fade.

for (const [look, seed] of [['classic', 3739], ['balls', 1938]] as const) {
  test(`${look}: after a zoom from T0 to T1 with a hero's counter on its way, the page stops drawing`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1400, height: 800 });
    await page.addInitScript((look) => localStorage.setItem('warsim.unitLook', look), look);
    for (const heroes of ['on', 'off'] as const) {
      await page.goto(`/?scenario=1938&paused=1&seed=${seed}&heroes=${heroes}`);
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
      // At rest at the world's zoom, its counters drawn.
      await page.waitForTimeout(1500);
      const out = await page.evaluate(async () => {
        const v = window.__warsim!.view!;
        interface Lifts {
          was: Map<number, { lift: number; at: number }>;
          animating(): boolean;
        }
        const counters = v.counters as unknown as { heroX: Lifts; heroY: Lifts; draw(...args: unknown[]): void };
        // Each frame the counters are drawn in: their alpha, and whether a hero's counter is still on its way.
        const drawn: [number, boolean][] = [];
        const draw = counters.draw.bind(counters);
        counters.draw = (...args: unknown[]) => {
          draw(...args);
          drawn.push([args[6] as number, counters.heroX.animating() || counters.heroY.animating()]);
        };
        const world = { ...v.controller.cam };
        const maus = v.heroFormations().find((f) => v.formationTitle(f)?.name === 'Maus');
        const [x, y] = maus ? v.formationPos(maus)! : [v.geo.w * 0.53, v.geo.h * 0.3];
        const sleep = (ms: number): Promise<unknown> => new Promise((done) => setTimeout(done, ms));
        // A counter's ease is dropped after a frame 500 ms late (`HeroLifts.lift`), which eight pages at a time can
        // give: up to three tries, from the world's zoom at rest, for one with a counter on its way to the end.
        let out = { heroes: 0, frames: -1, m: 0, onItsWay: false, tries: 0 };
        for (let tries = 1; tries <= 3 && !out.onItsWay; tries++) {
          if (tries > 1) {
            v.controller.set(world);
            await sleep(1500);
          }
          drawn.length = 0;
          // Each hero's counter 1000 px from its place in the last frame: on its way back from there.
          const now = performance.now();
          for (const w of counters.heroX.was.values()) [w.lift, w.at] = [w.lift + 1000, now];
          const heroes = counters.heroX.was.size;
          // To the Maus at 700 m/px (T1) at once: the counters fade out on their clock.
          v.controller.set({ cx: x, cy: y, scale: (world.scale * v.metresPerPx) / 700 });
          v.requestDraw();
          // At rest within 2 s: no frame in the 2 s after.
          await sleep(2000);
          const f0 = v.frames;
          await sleep(2000);
          const last = drawn.filter(([alpha]) => alpha > 0.01).at(-1);
          out = { heroes, frames: v.frames - f0, m: v.metresPerPx, onItsWay: last?.[1] ?? false, tries };
          // With no heroes there is nothing to wait for.
          if (heroes === 0) break;
        }
        return out;
      });
      expect(out.m, 'at T1').toBeCloseTo(700, 0);
      if (heroes === 'on') {
        expect(out.heroes, 'hero counters drawn at the world’s zoom').toBeGreaterThan(5);
        expect(out.onItsWay, 'a hero’s counter still on its way in the last frame the counters were drawn').toBe(true);
      }
      expect(out.frames, `heroes ${heroes}: frames drawn 2 to 4 s after the zoom, at rest`).toBe(0);
    }
  });
}

// ROADMAP R344 (seen at R338): a time-lapse draws the map alone and skips the counters' draw, so a hero's counter on its
// way when it opened kept `Counters.animating` true, and the view drew, until it closed. Now the lifts are let go in a
// frame of a time-lapse too; when it closes the counters stand at their places at once.
test('a time-lapse opened with a hero counter on its way: the page stops drawing, and the counters stand at their places when it closes', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.addInitScript(() => localStorage.setItem('warsim.unitLook', 'classic'));
  await page.goto('/?scenario=1938&paused=1&seed=3739&heroes=on');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  const out = await page.evaluate(async () => {
    const v = window.__warsim!.view!;
    interface Lifts {
      was: Map<number, { lift: number; at: number }>;
      animating(): boolean;
    }
    const counters = v.counters as unknown as { heroX: Lifts; heroY: Lifts };
    const sleep = (ms: number): Promise<unknown> => new Promise((done) => setTimeout(done, ms));
    const frame = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const places = (): string[] => v.counters.drawn.filter((d) => d.hero !== undefined).map((d) => `${d.hero}@${Math.round(d.x)},${Math.round(d.y)}`).sort();
    const before = places();
    // Each hero's counter 1000 px from its place: on its way back; a frame drawn so. A frame 500 ms late drops an ease
    // (`HeroLifts.lift`), which eight pages at a time can give: up to three tries, as R338's.
    let onItsWay = false;
    for (let tries = 1; tries <= 3 && !onItsWay; tries++) {
      if (tries > 1) await sleep(1500);
      // Set 100 ms back: a frame's clock is its start, which can come before this (`lift` eases from a time before it).
      const now = performance.now() - 100;
      for (const w of counters.heroX.was.values()) [w.lift, w.at] = [w.lift + 1000, now];
      v.requestDraw();
      await frame();
      onItsWay = counters.heroX.animating();
    }
    // The time-lapse's map: the owners as they are.
    const grid = (v as unknown as { ownerGrid: Uint16Array }).ownerGrid.slice();
    v.showTimeLapse(grid);
    await sleep(2000);
    const f0 = v.frames;
    await sleep(2000);
    const during = v.frames - f0;
    v.showTimeLapse(null);
    await sleep(2000);
    const f1 = v.frames;
    await sleep(2000);
    return { heroes: before.length, onItsWay, during, after: v.frames - f1, same: JSON.stringify(places()) === JSON.stringify(before), before, now: places() };
  });
  expect(out.heroes, 'hero counters drawn').toBeGreaterThan(5);
  expect(out.onItsWay, 'a hero counter on its way as the time-lapse opened').toBe(true);
  expect(out.during, 'frames drawn 2 to 4 s into the time-lapse').toBe(0);
  expect(out.after, 'frames drawn 2 to 4 s after it closed').toBe(0);
  expect(out.now, 'the hero counters at their places after it closed').toEqual(out.before);
});
