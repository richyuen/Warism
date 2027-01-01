import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { FIRE_STRIDE, FireField } from '../../src/shared/events';
import { BATTLE_SOUNDS, POWDER_SOUNDS, shotSound } from '../../src/shared/sound';
import { Frame, frameOf, Weapon, weaponOf } from '../../src/shared/unitLooks';
import { Sim } from '../../src/sim/sim';
import { loadAssets } from '../../tools/headless/assets';

// ROADMAP R556 AT: a month of each of the two worlds of black powder with its battles in view plays none of 1938's sounds. The month is run here first, to know where each day's fire is;
// then the page plays it day by day with the camera over the busiest of it, close enough that every shot in view is heard, and what the view asks the sound for is read.

const DAYS = 30;

/** Of each day the middle of the fire that is heard as the sound the month has heard least of so far, at its busiest square of six cells. */
function fireOf(scenario: '1805' | '1848'): { places: ([number, number] | null)[]; heard: Set<string> } {
  const sim = new Sim({ scenario, seed: 99, assets: loadAssets(scenario) });
  const w = sim.world;
  // The sim's record has the shooter's unit type where the worker's has its weapon (`FireField`).
  const soundOf = (unit: number): string => {
    const u = w.rules!.units[unit];
    return BATTLE_SOUNDS[shotSound(unit < 0 ? Weapon.torpedo : weaponOf(u?.cls ?? 'inf'), true, u !== undefined && frameOf(u.cls, u.look) === Frame.horse)]!;
  };
  const times = new Map<string, number>();
  const places = Array.from({ length: DAYS }, (): [number, number] | null => {
    const squares = new Map<string, { n: number; x: number; y: number; s: string }>();
    sim.step(24, () => {
      const raw = w.out.fires.slice();
      for (let i = 0; i < raw.length; i += FIRE_STRIDE) {
        const x = raw[i + FireField.x0]!;
        const y = raw[i + FireField.y0]!;
        const s = soundOf(raw[i + FireField.weapon]!);
        const k = `${s} ${Math.floor(x / 6)},${Math.floor(y / 6)}`;
        const at = squares.get(k) ?? { n: 0, x: 0, y: 0, s };
        squares.set(k, { n: at.n + 1, x: at.x + x, y: at.y + y, s });
      }
      w.out.fires.length = 0;
      w.out.events.length = 0;
    });
    const best = [...squares.values()].sort((a, b) => (times.get(a.s) ?? 0) - (times.get(b.s) ?? 0) || b.n - a.n)[0];
    if (!best) return null;
    times.set(best.s, (times.get(best.s) ?? 0) + 1);
    return [best.x / best.n, best.y / best.n];
  });
  return { places, heard: new Set(times.keys()) };
}

for (const scenario of ['1805', '1848'] as const) {
  test(`sound: a month of ${scenario} with its battles in view asks for the sounds of black powder and none of 1938's (R556)`, async ({ page }) => {
    test.setTimeout(300_000);
    const { places, heard } = fireOf(scenario);
    expect(places.filter((p) => p !== null).length, 'days with fire').toBeGreaterThan(5);
    await page.setViewportSize({ width: 1400, height: 800 });
    await page.goto(`/?scenario=${scenario}&paused=1&seed=99`);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
    await page.evaluate(() => {
      window.__warsim!.settings.setVolume(0.5);
      window.__warsim!.settings.setBattleSounds(true);
    });
    // A press: the page may sound. And what the sound takes is kept.
    await page.getByTestId('history-btn').click();
    await page.getByTestId('history-btn').click();
    await page.evaluate(() => (window.__warsim!.sound.battleLog = []));
    // The month runs (a paused game is silent), a day a second, the camera over each day's fire as the day comes.
    const kinds = await page.evaluate(
      async ({ places, days }) => {
        const w = window.__warsim!;
        const v = w.view!;
        const over = (day: number): void => {
          const at = places[Math.min(day, days - 1)];
          if (at) v.controller.set({ cx: at[0], cy: at[1], scale: (v.metresPerPx * v.controller.cam.scale) / 250 });
        };
        over(0);
        w.hud.setSpeedLevel(4);
        if (w.hud.paused.value) w.hud.togglePause();
        while (v.lastTick < days * 24) {
          over(Math.floor(v.lastTick / 24));
          await new Promise((ok) => setTimeout(ok, 50));
        }
        w.hud.togglePause();
        return { asked: w.sound.battleLog!.flatMap((b) => b.voices.map((x) => x.kind)), powder: w.sound.battleLog!.every((b) => b.powder === true), plays: [...(w.sound as unknown as { battlePlays: number[] }).battlePlays] };
      },
      { places, days: DAYS },
    );
    const count = (l: readonly number[]): Record<string, number> => l.reduce<Record<string, number>>((m, k) => ({ ...m, [BATTLE_SOUNDS[k]!]: (m[BATTLE_SOUNDS[k]!] ?? 0) + 1 }), {});
    const played = Object.fromEntries(kinds.plays.map((n, k) => [BATTLE_SOUNDS[k]!, n]).filter(([, n]) => n !== 0));
    process.stderr.write(`R556, a month of ${scenario}: the view asked for ${JSON.stringify(count(kinds.asked))}, played ${JSON.stringify(played)}; the month's fire, a day's loudest: ${[...heard].join(', ')}\n`);
    expect(kinds.powder).toBe(true);
    const old = (POWDER_SOUNDS as readonly string[]).map((s) => BATTLE_SOUNDS.indexOf(s as (typeof BATTLE_SOUNDS)[number]));
    expect(kinds.asked.filter((k) => !old.includes(k))).toEqual([]);
    // What was played, by the sound's own count: of 1938's eight none, of each kind that had its day in view one at least, and the month was not silent (111 to 237 plays in eight months of it).
    expect(kinds.plays.slice(0, 8)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    for (const s of heard) expect(Number(played[s] ?? 0), s).toBeGreaterThan(0);
    expect(kinds.plays.reduce((a, b) => a + b, 0)).toBeGreaterThan(40);
  });
}
