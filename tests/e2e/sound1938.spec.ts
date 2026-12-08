import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// PLAN 3.12d AT (critic R3-B6): a cue is asked for on a declaration of war; the settings have a
// volume (R307: the main volume, 0 % for the mute that was), and it is kept. A test cannot hear: it reads the cues the game asked
// for (`__warsim.sound.asked`) and how many of them reached the audio context (`sounded`).

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

async function open(page: Page, query = ''): Promise<void> {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto(`/?scenario=1938&paused=1&seed=1938${query}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
}

const sound = (page: Page): Promise<{ asked: string[]; sounded: number; volume: number; muted: boolean }> =>
  page.evaluate(() => {
    const s = window.__warsim!.sound;
    return { asked: [...s.asked], sounded: s.sounded, volume: s.volume, muted: s.muted };
  });

test('sound: a war declared is a cue, the main volume kept, at 0 silent, a loaded game is silent about its past', async ({ page }, info) => {
  test.setTimeout(240_000);
  // The news opened, as a player who asked for the earlier rows has it (ROADMAP R94b: on a desk the latest alone until then).
  await page.addInitScript(() => localStorage.setItem('warsim.newsOpen', '1'));
  await open(page);
  await page.evaluate(() => {
    window.__warsim!.settings.setVolume(0.5);
    window.__warsim!.sound.asked.length = 0;
  });
  const [GER, POL] = [id('GER'), id('POL')];

  // The settings: the main volume (R307: no mute, a 0 % instead). A volume chosen is heard at once, as the peace cue.
  await page.getByTestId('settings-btn').click();
  const volume = page.getByTestId('settings-volume');
  const sounds = page.getByTestId('settings-sound-volume');
  await expect(volume).toHaveValue('0.5');
  await expect(page.getByTestId('settings-mute')).toHaveCount(0);
  await volume.selectOption('1');
  expect(await sound(page)).toMatchObject({ asked: ['peace'], volume: 1, muted: false });
  const ev = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/3.12') : info.outputPath();
  mkdirSync(ev, { recursive: true });
  await page.getByTestId('settings-panel').screenshot({ path: path.join(ev, 'd-settings-sound.png') });
  await page.getByTestId('settings-close').click();

  // War on Poland from the God tab, the game paused: the war cue, once, and it reaches the
  // audio context (the presses before it allowed the page to sound).
  await page.getByTestId('god-btn').click();
  await page.evaluate((n) => window.__warsim!.hud.onSelectNation(n), GER);
  await page.getByTestId('tab-god').click();
  await page.getByTestId('god-target').selectOption(String(POL));
  const before = (await sound(page)).sounded;
  await page.getByTestId('god-war').click();
  await expect(page.getByTestId('ticker-row')).toHaveCount(1);
  expect((await sound(page)).asked).toEqual(['peace', 'war']);
  expect((await sound(page)).sounded).toBe(before + 1);

  // At 0: the peace is told in the ticker and asks for no cue. The sounds' volume waits.
  await page.getByTestId('settings-btn').click();
  await volume.selectOption('0');
  await expect(sounds).toBeDisabled();
  expect(await sound(page)).toMatchObject({ asked: ['peace', 'war'], volume: 0, muted: true });
  await page.getByTestId('settings-close').click();
  const war = (await page.evaluate(() => window.__warsim!.sim.inspect())).wars.find((w) => w.attackers.includes(GER) && w.defenders.includes(POL))!;
  await page.getByTestId(`god-peace-${war.id}`).click();
  await expect(page.getByTestId('ticker-row')).toHaveCount(2);
  expect(await sound(page)).toMatchObject({ asked: ['peace', 'war'], sounded: before + 1 });

  // Kept: the game loaded again, with its two rows, is silent. And it is silent about them once the volume is up: they
  // are its past (the volume chosen is heard, as the peace cue, and nothing more).
  await page.evaluate(() => window.__warsim!.autosave.saveNow());
  await open(page, '&continue=1');
  await expect(page.getByTestId('ticker-row')).toHaveCount(2);
  expect(await sound(page)).toMatchObject({ asked: [], volume: 0, muted: true });
  await page.getByTestId('settings-btn').click();
  await expect(volume).toHaveValue('0');
  await expect(sounds).toBeDisabled();
  await volume.selectOption('1');
  await expect(sounds).toBeEnabled();
  await page.getByTestId('settings-close').click();
  expect(await sound(page)).toMatchObject({ asked: ['peace'], muted: false });
  await page.evaluate(() => (window.__warsim!.sound.asked.length = 0));

  // News of the loaded game sounds (a war on France: Germany and Poland have a truce); the game
  // loaded over it, with that news gone, does not.
  await page.getByTestId('god-btn').click();
  await page.evaluate((n) => window.__warsim!.hud.onSelectNation(n), GER);
  await page.getByTestId('tab-god').click();
  await page.getByTestId('god-target').selectOption(String(id('FRA')));
  await page.getByTestId('god-war').click();
  // Under the panel the ticker shows two rows before and after: the message is known by its third.
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value!.ticker.length)).toBe(3);
  expect((await sound(page)).asked).toEqual(['war']);
  const world = await page.evaluate(() => window.__warsim!.hud.stats.value!.world);
  await page.evaluate(() => window.__warsim!.autosave.restore());
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value!.world)).toBe(world + 1);
  expect(await page.evaluate(() => window.__warsim!.hud.stats.value!.ticker.length)).toBe(2);
  expect((await sound(page)).asked).toEqual(['war']);

  // Back to the defaults for the other tests (settings persist per origin).
  await page.evaluate(() => {
    window.__warsim!.settings.setVolume(0.5);
  });
});

// ROADMAP R320 (ADR-1225 (9), the user's "No news in a hidden tab"): the music and the battles stopped on a hidden page
// and the news's cues went on (the review: 8 and 17 cues in 20 s at Max with the page's hidden flag forced). Hidden, no cue
// and no interface sound; shown again, the news sounds from the next new row. A test's page is never hidden by itself: the
// flag is forced as the browser gives it (`document.hidden`, `visibilityState`, the `visibilitychange` event), and that the
// game reads it so is seen by its music, whose notes stop (ADR-1220 (5)).
const HIDDEN_SECONDS = 20;
const HIDDEN_WORLDS: readonly (readonly [string, string])[] = [
  ['the replay', '/?scenario=1938h&paused=1'],
  ['1938, seed 99', '/?scenario=1938&seed=99&paused=1'],
];

const setHidden = (page: Page, hidden: boolean): Promise<void> =>
  page.evaluate((h) => {
    const d = document as unknown as Record<string, unknown>;
    if (h) {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    } else {
      delete d['hidden'];
      delete d['visibilityState'];
    }
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

interface Counts {
  asked: string[];
  sounded: number;
  held: number;
  called: number;
  uiAsked: number;
  uiSounded: number;
  musicNotes: number;
  /** The game's hour, and the number of the last row of its news (rows are numbered as they come). */
  tick: number;
  row: number;
  hidden: boolean;
}
const counts = (page: Page): Promise<Counts> =>
  page.evaluate(() => {
    const w = window.__warsim!;
    const s = w.sound;
    const rows = w.hud.stats.value?.ticker ?? [];
    return {
      asked: [...s.asked],
      sounded: s.sounded,
      held: s.held,
      called: s.called,
      uiAsked: s.uiAsked.length,
      uiSounded: s.uiSounded,
      musicNotes: s.musicNotes,
      tick: w.hud.tick.value,
      row: rows.reduce((m, r) => Math.max(m, r.i), -1),
      hidden: document.hidden,
    };
  });

/** The game run at the speed's `level` for `seconds` (left running). */
async function runAt(page: Page, level: number, seconds: number): Promise<void> {
  await page.evaluate((l) => {
    const w = window.__warsim!;
    w.hud.setSpeedLevel(l);
    if (w.hud.paused.value) w.hud.togglePause();
  }, level);
  await page.waitForTimeout(seconds * 1000);
}

/** Paused, and what was under way has arrived: neither the hour nor the statistics has moved for over a second (they come once a second at most). */
async function pauseAndSettle(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window.__warsim!;
    if (!w.hud.paused.value) w.hud.togglePause();
  });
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
}

for (const [world, url] of HIDDEN_WORLDS) {
  test(`sound: from a hidden page no cue and no interface sound in ${world}; shown again, a cue (R320)`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 1400, height: 800 });
    await page.goto(url);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 120_000 });
    // A press: the page may sound, and the music's notes come.
    await page.getByTestId('settings-btn').click();
    await page.getByTestId('settings-close').click();
    await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
    await page.evaluate(() => {
      window.__warsim!.settings.setVolume(0.5);
      window.__warsim!.sound.asked.length = 0;
    });

    // Hidden. The music's notes are given 0.4 s ahead: a second on none more comes, which is the game reading the flag.
    await setHidden(page, true);
    await page.waitForTimeout(1000);
    const before = await counts(page);
    expect(before.hidden).toBe(true);
    // The default speed (a day a second), then Max.
    await runAt(page, 4, HIDDEN_SECONDS);
    const mid = await counts(page);
    await runAt(page, 8, HIDDEN_SECONDS);
    // An interface sound and a cue asked for outright (the settings' volume chosen), hidden: nothing.
    await page.evaluate(() => {
      const s = window.__warsim!.sound;
      s.ui('click');
      s.ui('order');
      s.play('war');
    });
    await pauseAndSettle(page);
    const after = await counts(page);
    // The game ran and its news came: there was something to be silent about.
    expect(mid.tick - before.tick, 'hours at the default speed').toBeGreaterThan(0);
    expect(after.tick - mid.tick, 'hours at Max').toBeGreaterThan(0);
    expect(after.row - before.row, 'rows of news while hidden').toBeGreaterThan(0);
    // And nothing was asked for, sounded, held by the pace or called; no interface sound; no note of the music.
    expect(after.asked).toEqual([]);
    expect({ ...after, asked: 0, tick: 0, row: 0 }).toEqual({ ...before, asked: 0, tick: 0, row: 0 });

    // Shown again, the game paused: the page is silent about what it missed.
    await setHidden(page, false);
    await page.waitForTimeout(1500);
    const shown = await counts(page);
    expect(shown.hidden).toBe(false);
    expect(shown.asked).toEqual([]);
    expect(shown.sounded).toBe(after.sounded);
    expect(shown.musicNotes, "the music's notes come again").toBeGreaterThan(after.musicNotes);
    // An interface sound again; and the game run on, a cue of its news again.
    await page.evaluate(() => window.__warsim!.sound.ui('click'));
    expect((await counts(page)).uiSounded).toBe(after.uiSounded + 1);
    const t0 = Date.now();
    await runAt(page, 8, 0);
    await page.waitForFunction((n) => window.__warsim!.sound.sounded > n, after.sounded, { timeout: 120_000, polling: 100 });
    const waited = (Date.now() - t0) / 1000;
    await pauseAndSettle(page);
    const end = await counts(page);
    expect(end.asked.length).toBeGreaterThan(0);
    process.stderr.write(
      `R320 ${world}: hidden ${((mid.tick - before.tick) / 24).toFixed(1)} days at the default speed and ${((after.tick - mid.tick) / 24).toFixed(1)} at Max, ` +
        `${after.row - before.row} rows of news, ${after.asked.length} cues asked for, ${after.sounded - before.sounded} sounded; shown, a cue (${end.asked[0]}) after ${waited.toFixed(1)} s at Max\n`,
    );
  });
}
