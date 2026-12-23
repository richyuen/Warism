import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { lookAt, open1938 } from './mapView';

// ROADMAP R498 (critic run 102, R102-N5): the counters, turned on the table since R457, were painted anew each frame,
// letters and round corners at an angle: 45 frames a second of 60 at 3,000 m/px on a large desk. Each is a picture now,
// copied; the frames themselves are the bench's and the critic's to judge.

test('a counter is painted once and copied after, the camera still or moving', async ({ page }) => {
  test.setTimeout(120_000);
  await open1938(page);
  await lookAt(page, 1100, 267, 3000);
  const r = await page.evaluate(() => {
    const v = window.__warsim!.view!;
    const t = performance.now() + 1e6;
    v.draw(t);
    const drawn = v.counters.drawn.length;
    const made = v.counters.picturesMade;
    for (let i = 1; i <= 5; i++) v.draw(t + i);
    const still = v.counters.picturesMade - made;
    const c = v.controller.cam;
    v.controller.set({ cx: c.cx + 0.4, cy: c.cy, scale: c.scale });
    v.draw(t + 10);
    return { drawn, made, still, panned: v.counters.picturesMade - made };
  });
  console.log(`R498: ${r.drawn} counters, ${r.made} pictures; ${r.still} more on five frames, ${r.panned} after a pan`);
  expect(r.drawn).toBeGreaterThan(20);
  expect(r.made).toBeGreaterThanOrEqual(r.drawn);
  expect(r.still).toBe(0);
  // Only what came into the view at its edge.
  expect(r.panned).toBeLessThan(r.drawn / 4);
});

test('a counter painted before its typeface came is painted again when it has', async ({ page }) => {
  test.setTimeout(120_000);
  let release = (): void => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(/\.woff2?(\?|$)/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/?scenario=1938&paused=1&seed=1938', { waitUntil: 'commit' });
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.view!.counters.drawn.length > 0, null, { timeout: 90_000 });
  const before = await page.evaluate(() => ({ made: window.__warsim!.view!.counters.picturesMade, drawn: window.__warsim!.view!.counters.drawn.length, there: document.fonts.check('700 12px Barlow') }));
  expect(before.there, 'the face is held back').toBe(false);
  release();
  await page.waitForFunction(() => document.fonts.check('700 12px Barlow'), null, { timeout: 30_000 });
  // The game is paused and the camera still: nothing else asks for a picture.
  await expect.poll(() => page.evaluate(() => window.__warsim!.view!.counters.picturesMade), { timeout: 15_000 }).toBeGreaterThanOrEqual(before.made + before.drawn);
});
