import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { FIRE_STRIDE, FireField } from '../../src/shared/events';
import { BATTLE_VOICES_A_SECOND, VOLUME_DEFAULT } from '../../src/shared/sound';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { assets1938 } from '../helpers/earth';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { measure, wav } from './soundMeasure';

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
    window.__warsim!.settings.setVolume(0.5);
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
  // What the sound takes is kept (R292d), and the view's hand-over to it is timed: its cost a snapshot.
  await page.evaluate(() => {
    const w = window.__warsim!;
    w.sound.battleLog = [];
    const v = w.view!;
    const to = v.onBattle!;
    const t: number[] = [];
    (window as unknown as { __battleMs: number[] }).__battleMs = t;
    const own = (v as unknown as { battleHeard: (...a: unknown[]) => unknown }).battleHeard.bind(v);
    (v as unknown as { battleHeard: (...a: unknown[]) => unknown }).battleHeard = (...a: unknown[]) => {
      const t0 = performance.now();
      const r = own(...a);
      t.push(performance.now() - t0);
      return r;
    };
    v.onBattle = (b) => {
      const t0 = performance.now();
      to(b);
      t.push(performance.now() - t0);
    };
    w.hud.setSpeedLevel(4);
    if (w.hud.paused.value) w.hud.togglePause();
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

  // The cost: the view's `battleHeard` and the sound's `battle` a snapshot, summed.
  const ms = await page.evaluate(() => {
    const t = (window as unknown as { __battleMs: number[] }).__battleMs;
    const pairs: number[] = [];
    for (let i = 0; i + 1 < t.length; i += 2) pairs.push(t[i]! + t[i + 1]!);
    pairs.sort((a, b) => a - b);
    return { n: pairs.length, p50: pairs[Math.floor(pairs.length / 2)] ?? 0, max: pairs.at(-1) ?? 0 };
  });
  process.stderr.write(`R292d: ${ms.n} snapshots, battleHeard and battle together p50 ${ms.p50.toFixed(3)} ms, max ${ms.max.toFixed(3)} ms
`);
  expect(ms.n).toBeGreaterThan(10);
  expect(ms.p50).toBeLessThan(1);

  // The whole mix of those seconds, at full volume, a nuke over it a second in: no clipping (R292d).
  const log = await page.evaluate(() => {
    const s = window.__warsim!.sound;
    const l = s.battleLog!;
    s.battleLog = null;
    return l;
  });
  expect(log.length).toBeGreaterThan(10);
  const mix = await page.evaluate((l) => window.__warsim!.sound.renderBattleMix(l, 'nuke', 1), log);
  const m = measure(mix, mix.left.length / mix.sampleRate);
  process.stderr.write(`R292d mix of ${log.length} snapshots with a nuke: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}
`);
  if (process.env['SOUND_WAVS']) writeFileSync(path.join(process.env['SOUND_WAVS'], 'battle-mix-120m-nuke.wav'), wav(mix));
  expect(m.peak).toBeLessThan(0.99);
  expect(m.rms).toBeGreaterThan(0.02);

  // At T1 (1,000 m/px), the game running: no voice, the rumble of the formations in contact (R292d).
  await zoom(1000);
  await page.waitForTimeout(1200);
  const t10 = await heard();
  await page.waitForTimeout(1500);
  const t1 = await heard();
  process.stderr.write(`R292d at 1,000 m/px: rumble ${t1.rumble.toFixed(2)}
`);
  expect(t1.voices).toBe(t10.voices);
  expect(t1.rumble).toBeGreaterThan(0.05);
  expect(t1.rumble).toBeLessThanOrEqual(0.5);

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

// ROADMAP R312 AT (ADR-1225 (1)): the front far off. The same world and day with the camera where a cut of the director
// puts it, 1,500 km across the view (`PLACE_VIEW_KM`), the game running: in a window 1280 px wide (1,172 m/px) and on a
// phone held upright (390 px, 3,846 m/px, over the 2,000 m/px where R292c had nothing) the far guns sound, with no shot's
// voice; with the whole theatre in view (6,000 km across or more) and paused, none. The view's hand-over to the sound
// costs under a millisecond a snapshot still.
interface Far {
  far: number;
  level: number;
  voices: number;
  rumble: number;
}

test("sound: a front far off is heard at the director's cut, in a window and on a phone; not with the whole theatre in view or paused (R312)", async ({ page }) => {
  test.setTimeout(240_000);
  const [cx, cy] = busiest();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.setVolume(0.5);
    window.__warsim!.settings.setBattleSounds(true);
  });
  // A press: the page may sound.
  await page.getByTestId('history-btn').click();
  await page.getByTestId('history-btn').click();
  for (let left = START; left > 0; left -= 48) await page.evaluate((n) => window.__warsim!.sim.step(n), Math.min(48, left));
  await page.waitForFunction((t) => window.__warsim!.view!.lastTick >= t, START, { timeout: 60_000 });
  const heard = (): Promise<Far> =>
    page.evaluate(() => {
      const s = window.__warsim!.sound;
      return { far: s.farVoices, level: s.farLevel, voices: s.battleVoices, rumble: s.rumbleLevel };
    });
  /** The camera on the fight with `km` across the view; what it is then, read from the view. */
  const across = (km: number): Promise<{ m: number; px: number }> =>
    page.evaluate(
      ({ cx, cy, km }) => {
        const v = window.__warsim!.view!;
        const px = (v as unknown as { canvas: HTMLCanvasElement }).canvas.clientWidth;
        v.controller.set({ cx, cy, scale: (v.metresPerPx * v.controller.cam.scale) / ((km * 1000) / px) });
        return { m: v.metresPerPx, px };
      },
      { cx, cy, km },
    );
  const run = (on: boolean): Promise<void> =>
    page.evaluate((on) => {
      const hud = window.__warsim!.hud;
      hud.setSpeedLevel(4);
      if (hud.paused.value === on) hud.togglePause();
    }, on);

  // A window 1280 px wide at the cut, the game running: what the sound takes is kept, and the hand-over timed.
  const desk = await across(1500);
  expect(desk.px).toBe(1280);
  expect(desk.m).toBeCloseTo(1500000 / 1280, 0);
  await page.evaluate(() => {
    const w = window.__warsim!;
    w.sound.battleLog = [];
    const v = w.view!;
    const to = v.onBattle!;
    const t: number[] = [];
    (window as unknown as { __battleMs: number[] }).__battleMs = t;
    const own = (v as unknown as { battleHeard: (...a: unknown[]) => unknown }).battleHeard.bind(v);
    (v as unknown as { battleHeard: (...a: unknown[]) => unknown }).battleHeard = (...a: unknown[]) => {
      const t0 = performance.now();
      const r = own(...a);
      t.push(performance.now() - t0);
      return r;
    };
    v.onBattle = (b) => {
      const t0 = performance.now();
      to(b);
      t.push(performance.now() - t0);
    };
  });
  const d0 = await heard();
  await run(true);
  await page.waitForTimeout(5000);
  const d1 = await heard();
  const log = await page.evaluate(() => {
    const s = window.__warsim!.sound;
    const l = s.battleLog!;
    s.battleLog = null;
    return l;
  });
  const inContact = log.map((b) => b.engaged).sort((a, b) => a - b);
  const ms = await page.evaluate(() => {
    const t = (window as unknown as { __battleMs: number[] }).__battleMs;
    const pairs: number[] = [];
    for (let i = 0; i + 1 < t.length; i += 2) pairs.push(t[i]! + t[i + 1]!);
    pairs.sort((a, b) => a - b);
    return { n: pairs.length, p50: pairs[Math.floor(pairs.length / 2)] ?? 0, max: pairs.at(-1) ?? 0 };
  });
  process.stderr.write(
    `R312 at the cut, 1280 px (${desk.m.toFixed(0)} m/px): ${d1.far - d0.far} far guns in 5 s, level ${d1.level.toFixed(2)}, rumble ${d1.rumble.toFixed(2)}; in contact in view ${inContact[0]} to ${inContact.at(-1)}, median ${inContact[Math.floor(inContact.length / 2)]}; ` +
      `${ms.n} snapshots, battleHeard and battle together p50 ${ms.p50.toFixed(3)} ms, max ${ms.max.toFixed(3)} ms\n`,
  );
  expect(d1.far - d0.far).toBeGreaterThan(0);
  expect(d1.voices).toBe(d0.voices);
  expect(log.every((b) => b.kmAcross !== undefined && Math.abs(b.kmAcross - 1500) < 1 && b.contacts?.length === b.engaged)).toBe(true);
  expect(ms.n).toBeGreaterThan(10);
  expect(ms.p50).toBeLessThan(1);
  // Those seconds as they were heard: far guns, nowhere near a clip. At the default volume since R316 (ADR-1225's
  // addendum), where the game is what it was: each bar half of what it was at 100 % (a peak of 0.3, 0.001).
  const mix = await page.evaluate(([l, v]) => window.__warsim!.sound.renderBattleMix(l, null, 1, 0, false, v), [log, VOLUME_DEFAULT] as const);
  const m = measure(mix, mix.left.length / mix.sampleRate);
  process.stderr.write(`R312 mix of those ${log.length} snapshots: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}\n`);
  if (process.env['SOUND_WAVS']) writeFileSync(path.join(process.env['SOUND_WAVS'], 'far-front-cut-1280.wav'), wav(mix));
  expect(m.peak).toBeLessThan(0.15);
  expect(m.rms).toBeGreaterThan(0.0005);

  // A phone held upright, the same cut: 3,846 m/px, where nothing sounded before; the guns all the same.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => (window.__warsim!.view as unknown as { canvas: HTMLCanvasElement }).canvas.clientWidth === 390);
  const phone = await across(1500);
  expect(phone.m).toBeCloseTo(1500000 / 390, 0);
  await page.waitForTimeout(500);
  const p0 = await heard();
  await page.waitForTimeout(5000);
  const p1 = await heard();
  process.stderr.write(`R312 at the cut, 390 px (${phone.m.toFixed(0)} m/px): ${p1.far - p0.far} far guns in 5 s, level ${p1.level.toFixed(2)}, rumble ${p1.rumble.toFixed(2)}\n`);
  expect(p1.far - p0.far).toBeGreaterThan(0);
  expect(p1.level).toBeGreaterThan(0);
  expect(p1.rumble).toBe(0);
  expect(p1.voices).toBe(d0.voices);

  // The whole theatre in view (6,500 km across): no gun.
  const world = await across(6500);
  expect((world.m * world.px) / 1000).toBeGreaterThanOrEqual(6000);
  await page.waitForTimeout(800);
  const w0 = await heard();
  await page.waitForTimeout(2000);
  const w1 = await heard();
  expect(w1.far).toBe(w0.far);
  expect(w1.level).toBe(0);

  // Back at the cut: heard again; then paused: none.
  await across(1500);
  await page.waitForTimeout(2500);
  const b1 = await heard();
  expect(b1.far).toBeGreaterThan(w1.far);
  await run(false);
  await page.waitForTimeout(800);
  const q0 = await heard();
  await page.waitForTimeout(1500);
  const q1 = await heard();
  expect(q1.far).toBe(q0.far);
  expect(q1.level).toBe(0);
});
