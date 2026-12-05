import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { FIRE_STRIDE, FireField } from '../../src/shared/events';
import { BATTLE_VOICES_A_SECOND } from '../../src/shared/sound';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { assets1938 } from '../helpers/earth';

// ROADMAP R292c AT: the battles in view are heard. Seed 1938 at day 14 (fire1938's case: the busiest square of the
// fire of that hour), the game running at a day a second: at 120 m/px the fire is heard, never more than the cap of a
// second, a rumble under it; at world zoom nothing new and the rumble at 0; paused, the rumble at 0; turned off in the
// settings, nothing. The news's `asked` and `sounded` are not touched.

const { w: W } = SIZE_1938;
const START = 24 * 14;

/** Centre of the 4-cell square with the most shooters in the hour after START. */
function busiest(): [number, number] {
  const sim = new Sim({ scenario: '1938', seed: 1938, assets: assets1938(W) });
  sim.step(START);
  let raw: number[] = [];
  sim.step(1, (w) => {
    raw = w.out.fires.slice();
    w.out.fires.length = 0;
    w.out.events.length = 0;
  });
  const squares = new Map<string, { n: number; x: number; y: number }>();
  for (let i = 0; i < raw.length; i += FIRE_STRIDE) {
    const x = raw[i + FireField.x0]!;
    const y = raw[i + FireField.y0]!;
    const k = `${Math.floor(x / 4)},${Math.floor(y / 4)}`;
    const s = squares.get(k) ?? { n: 0, x: 0, y: 0 };
    s.n++;
    s.x += x;
    s.y += y;
    squares.set(k, s);
  }
  const best = [...squares.values()].sort((a, b) => b.n - a.n)[0]!;
  return [best.x / best.n, best.y / best.n];
}

interface Heard {
  voices: number;
  rumble: number;
  asked: number;
  sounded: number;
}

test('sound: the fire in view is heard, capped, louder close, silent at world zoom, paused and turned off (R292c)', async ({ page }) => {
  test.setTimeout(240_000);
  const [cx, cy] = busiest();
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.setMuted(false);
    window.__warsim!.settings.setBattleSounds(true);
  });
  // A press: the page may sound.
  await page.getByTestId('history-btn').click();
  await page.getByTestId('history-btn').click();
  for (let left = START; left > 0; left -= 48) await page.evaluate((n) => window.__warsim!.sim.step(n), Math.min(48, left));
  await page.waitForFunction((t) => window.__warsim!.view!.lastTick >= t, START, { timeout: 60_000 });
  const heard = (): Promise<Heard> =>
    page.evaluate(() => {
      const s = window.__warsim!.sound;
      return { voices: s.battleVoices, rumble: s.rumbleLevel, asked: s.asked.length, sounded: s.sounded };
    });
  const zoom = (m: number): Promise<void> =>
    page.evaluate(
      ({ cx, cy, m }) => {
        const v = window.__warsim!.view!;
        v.controller.set({ cx, cy, scale: (v.metresPerPx * v.controller.cam.scale) / m });
      },
      { cx, cy, m },
    );
  const news = await heard();

  // Close, the game running: the fire heard, a second at a time no more than the cap.
  await zoom(120);
  await page.evaluate(() => {
    const hud = window.__warsim!.hud;
    hud.setSpeedLevel(4);
    if (hud.paused.value) hud.togglePause();
  });
  const seconds: number[] = [];
  let last = (await heard()).voices;
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(1000);
    const now = (await heard()).voices;
    seconds.push(now - last);
    last = now;
  }
  const close = await heard();
  process.stderr.write(`R292c at 120 m/px: voices a second ${seconds.join(', ')}; rumble ${close.rumble.toFixed(2)}\n`);
  expect(close.voices).toBeGreaterThan(10);
  // The cap is of a second of the shots' own times: a wall second may hold some of two.
  for (const n of seconds) expect(n).toBeLessThanOrEqual(BATTLE_VOICES_A_SECOND * 1.5);
  expect(close.rumble).toBeGreaterThan(0.1);

  // At world zoom: nothing new, the rumble gone.
  await zoom(5000);
  await page.waitForTimeout(800);
  const far0 = await heard();
  await page.waitForTimeout(2000);
  const far = await heard();
  expect(far.voices).toBe(far0.voices);
  expect(far.rumble).toBe(0);

  // Back close and paused: the rumble gone, no voice.
  await zoom(120);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const hud = window.__warsim!.hud;
    if (!hud.paused.value) hud.togglePause();
  });
  await page.waitForTimeout(800);
  const paused0 = await heard();
  await page.waitForTimeout(1500);
  const paused = await heard();
  expect(paused.voices).toBe(paused0.voices);
  expect(paused.rumble).toBe(0);

  // Running again, the battles turned off in the settings: nothing.
  await page.evaluate(() => {
    window.__warsim!.settings.setBattleSounds(false);
    window.__warsim!.hud.togglePause();
  });
  await page.waitForTimeout(800);
  const off0 = await heard();
  await page.waitForTimeout(2000);
  const off = await heard();
  expect(off.voices).toBe(off0.voices);
  await page.evaluate(() => {
    const w = window.__warsim!;
    if (!w.hud.paused.value) w.hud.togglePause();
    w.settings.setBattleSounds(true);
  });

  // The news's own record was not the battles'.
  expect(off.sounded - news.sounded).toBeLessThanOrEqual(off.asked - news.asked);
});
