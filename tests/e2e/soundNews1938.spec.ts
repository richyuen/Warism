import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { MUSIC_DUCK } from '../../src/app/music';
import { LOUD_BURST, LOUD_EVERY, NUCLEAR_CUES, SOFT_CUES, SOFT_GAP, type Cue } from '../../src/shared/sound';

// ROADMAP R311 (ADR-1225 (2) and (3)): the news at speed, in the running game. Before it, watched for 90 s a speed, the
// replay sounded 37 cues at four days a second and 57 at Max, a free game at war 50 and 76, and the music was down under
// them half the time to all of it. Now of the soft cues (a town's knock, the air's drone) at most one sounds in 6 s and
// the music stays up under them; of the loud ones three with no wait, then one in 5 s; the nuclear news always (the nuke,
// and the alarm of R317, whose events were the nuke's). A test cannot hear: it reads the cues the game asked for over 20 s
// at each speed (`__warsim.sound.asked`: those let through) and the music's duck.

const SECONDS = 20;
/** The speed's levels of ×1, the default (a day a second), four days a second and Max. */
const LEVELS: readonly (readonly [string, number])[] = [['×1', 0], ['×5', 4], ['×7', 6], ['Max', 8]];
const WORLDS: readonly (readonly [string, string])[] = [
  ['the replay', '/?scenario=1938h&paused=1'],
  ['1938, seed 99', '/?scenario=1938&seed=99&paused=1'],
];

interface Heard {
  /** The cues let through in the window, and how many the pace held. */
  asked: Cue[];
  held: number;
  /** Its length on the page's clock (seconds), and the game's hours gone by. */
  seconds: number;
  hours: number;
}

/** Runs the game at speed `level` (null: paused) for `SECONDS`, and pauses it again. */
async function run(page: Page, level: number | null): Promise<Heard> {
  const start = await page.evaluate((l) => {
    const w = window.__warsim!;
    w.sound.asked.length = 0;
    if (l !== null) {
      w.hud.setSpeedLevel(l);
      if (w.hud.paused.value) w.hud.togglePause();
    }
    return { t: performance.now(), tick: w.hud.tick.value, held: w.sound.held };
  }, level);
  await page.waitForTimeout(SECONDS * 1000);
  const end = await page.evaluate(() => {
    const w = window.__warsim!;
    if (!w.hud.paused.value) w.hud.togglePause();
    return performance.now();
  });
  // The step under way when the pause came arrives a moment later, and its news with the statistics, which the worker
  // sends once a second at most: they are this window's. Settled when neither has moved for longer than that.
  await page.waitForFunction(
    () => {
      const w = window.__warsim!;
      const g = window as unknown as { settled?: { tick: number; stats: number; at: number } };
      const [tick, stats] = [w.hud.tick.value, w.hud.stats.value?.tick ?? -1];
      if (g.settled?.tick !== tick || g.settled.stats !== stats) g.settled = { tick, stats, at: performance.now() };
      return performance.now() - g.settled.at > 1200;
    },
    null,
    { timeout: 30_000, polling: 100 },
  );
  return page.evaluate(({ a, t }) => {
    const w = window.__warsim!;
    return { asked: [...w.sound.asked], held: w.sound.held - a.held, seconds: (t - a.t) / 1000, hours: w.hud.tick.value - a.tick };
  }, { a: start, t: end });
}

for (const [world, url] of WORLDS) {
  test(`sound: the news at speed in ${world}: soft cues one in six seconds, loud ones three and then one in five (R311)`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 1400, height: 800 });
    await page.goto(url);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 120_000 });
    // A press: the page may sound, and the music's notes come.
    await page.getByTestId('settings-btn').click();
    await page.getByTestId('settings-close').click();
    await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });

    const rows: string[] = [];
    let all = 0;
    for (const [name, level] of LEVELS) {
      const w = await run(page, level);
      const soft = w.asked.filter((c) => SOFT_CUES.has(c)).length;
      const nukes = w.asked.filter((c) => NUCLEAR_CUES.has(c)).length;
      const loud = w.asked.length - soft - nukes;
      rows.push(`${world} at ${name}: ${(w.hours / 24).toFixed(1)} days in ${w.seconds.toFixed(1)} s; soft ${soft}, loud ${loud}, nuclear ${nukes}, held ${w.held}: ${w.asked.join(' ')}`);
      expect(w.hours, `${name}: the game ran`).toBeGreaterThan(0);
      // One soft cue at the window's start and one each `SOFT_GAP` after it (4 in 20 s); the loud ones the bucket's and what
      // came back in the window (7 in 20 s).
      expect(soft, `soft cues at ${name}`).toBeLessThanOrEqual(1 + Math.floor(w.seconds / SOFT_GAP));
      expect(loud, `loud cues at ${name}`).toBeLessThanOrEqual(LOUD_BURST + Math.floor(w.seconds / LOUD_EVERY));
      all += w.asked.length;
    }
    // Paused, no news comes and none sounds.
    const paused = await run(page, null);
    rows.push(`${world} paused: ${paused.asked.length} cues in ${paused.seconds.toFixed(1)} s`);
    process.stderr.write(rows.join('\n') + '\n');
    expect(paused.hours).toBe(0);
    expect(paused.asked).toEqual([]);
    // The news is still heard: the windows had cues.
    expect(all, 'cues over the four speeds').toBeGreaterThan(0);

    // A soft cue leaves the music as it is; a war lowers it for its length, and it comes back.
    const duck = (): Promise<number | null> => page.evaluate(() => window.__warsim!.sound.musicDuck);
    expect(await duck()).toBeCloseTo(1, 2);
    for (const cue of ['town', 'air'] as const) {
      await page.evaluate((c) => window.__warsim!.sound.play(c), cue);
      await page.waitForTimeout(300);
      expect(await duck(), `the music under the ${cue}'s cue`).toBeCloseTo(1, 2);
    }
    await page.evaluate(() => window.__warsim!.sound.play('war'));
    await page.waitForTimeout(300);
    expect(await duck(), "the music under the war's cue").toBeLessThan((1 + MUSIC_DUCK) / 2);
    await page.waitForTimeout(3000);
    expect(await duck()).toBeGreaterThan(0.95);
  });
}
