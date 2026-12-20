import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { easeTension, layerLevels, MUSIC_LAYERS, playerTension, tensionOf } from '../../src/shared/music';
import { NATIONS_1938 } from '../../src/sim/scenario1938';
import { openMore } from './more';

// ROADMAP R297 (ADR-1220): the music. On by default (R298, ADR-1221; off at first in R297): once the page may sound its
// notes reach the audio context and its mix is the world's tension, read from the statistics' wars; at 0 % (R307: its
// switch is gone), nothing more is scheduled; its volume is kept over a reload, where it waits for the first press as every
// sound; at a main volume of 0, no note more. The settings' rows on a desk and a phone.

const URL = '/?scenario=1938&paused=1&seed=2203';

interface Heard {
  on: boolean;
  notes: number;
  volume: number;
  tension: number;
  levels: { peace: number; crisis: number; war: number } | null;
  /** The tension of the last statistics as `tensionOf` reads them: paused, the sound's is the same. */
  stats: number;
}

async function heard(page: Page): Promise<Heard> {
  const r = await page.evaluate(() => {
    const w = window.__warsim!;
    const s = w.hud.stats.value!;
    return {
      on: w.sound.musicOn,
      notes: w.sound.musicNotes,
      volume: w.sound.musicVolume,
      tension: w.sound.tension,
      levels: w.sound.musicLevels,
      nations: s.nations.map((n) => ({ id: n.id, landShare: n.landShare, men: n.men })),
      wars: s.wars.map((x) => ({ attackers: x.attackers, defenders: x.defenders, fought: x.fought })),
      player: s.player,
      fronts: (s.fronts ?? []).map((f) => ({ mine: f.mine })),
    };
  });
  const world = tensionOf(r.nations, r.wars);
  const stats = playerTension(r.player, r.nations, r.wars, r.fronts, world) ?? world;
  return { on: r.on, notes: r.notes, volume: r.volume, tension: r.tension, levels: r.levels, stats };
}

async function open(page: Page): Promise<void> {
  await page.goto(URL);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
}

test('music: on by default; it plays at the world tension; at 0 %, no note more; kept over a reload; silent at a main volume of 0 (R297, R298, R307)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.evaluate(() => window.__warsim!.settings.setVolume(0.5));
  await openMore(page);
  await page.getByTestId('settings-btn').click();
  const volume = page.getByTestId('settings-music-volume');
  // On by default (R298): presses happened (the audio is unlocked), and its notes come. No switch (R307).
  await expect(page.getByTestId('settings-music')).toHaveCount(0);
  await expect(volume).toBeEnabled();
  await expect(volume).toHaveValue('1');
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });

  // At 0 %: no note more (what was given ahead is at most 0.4 s of it).
  await volume.selectOption('0');
  await page.waitForTimeout(600);
  let h = await heard(page);
  expect(h.on).toBe(false);
  const off = h.notes;
  await page.waitForTimeout(1500);
  expect((await heard(page)).notes).toBe(off);

  // Up again: the main volume (50 % at first) over it sets how loud.
  await volume.selectOption('0.5');
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });
  h = await heard(page);
  expect(h.on).toBe(true);
  expect(h.volume).toBe(0.5);
  // The sound's tension is the statistics' own (paused: no game time to ease over).
  expect(h.tension).toBeGreaterThanOrEqual(0);
  expect(h.tension).toBeLessThanOrEqual(1);
  expect(h.tension).toBeCloseTo(h.stats, 6);
  const sum = h.levels!.peace + h.levels!.crisis + h.levels!.war;
  expect(sum).toBeGreaterThan(0);
  process.stderr.write(`R297 1938 start: tension ${h.tension.toFixed(3)}, levels ${JSON.stringify(h.levels)}\n`);

  // The main volume at 0: no note more, the music's own row waits.
  await page.getByTestId('settings-volume').selectOption('0');
  await expect(volume).toBeDisabled();
  await page.waitForTimeout(600);
  const muted = (await heard(page)).notes;
  await page.waitForTimeout(1500);
  expect((await heard(page)).notes).toBe(muted);
  await page.getByTestId('settings-volume').selectOption('0.5');
  await expect(volume).toBeEnabled();

  // A reload: the volume kept; nothing before the first press, notes after it.
  await page.reload();
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  h = await heard(page);
  expect(h.on).toBe(true);
  expect(h.volume).toBe(0.5);
  expect(h.notes).toBe(0);
  await openMore(page);
  await page.getByTestId('settings-btn').click();
  await expect(page.getByTestId('settings-music-volume')).toHaveValue('0.5');
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });

  // At 0 % and reloaded: kept off, nothing after a press.
  await page.getByTestId('settings-music-volume').selectOption('0');
  await page.reload();
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.keyboard.press('Shift');
  await page.waitForTimeout(1000);
  h = await heard(page);
  expect(h.on).toBe(false);
  expect(h.notes).toBe(0);
  await openMore(page);
  await page.getByTestId('settings-btn').click();
  await expect(page.getByTestId('settings-music-volume')).toHaveValue('0');
});

// R307 (the user's: "I'm trying to listen to just the music", the cues overpowering it even at a sound volume of 25 %): the
// event sounds off, a war declared asks for no cue while the music plays on; the sounds' volume at 0, no cue and no
// interface sound, the music on; a game kept before R307, muted or with its music off, opens silent or without music.
test('sound: the music alone, the event sounds off or the sounds at 0 % (R307)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.evaluate(() => window.__warsim!.settings.setVolume(0.5));
  await openMore(page);
  await page.getByTestId('settings-btn').click();
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });
  const cues = page.getByTestId('settings-cues');
  await expect(cues).toBeChecked();
  await cues.uncheck();
  await page.evaluate(() => {
    window.__warsim!.sound.asked.length = 0;
    window.__warsim!.sound.uiAsked.length = 0;
  });
  const [GER, POL, FRA] = [id('GER'), id('POL'), id('FRA')];
  await step(page, [{ kind: 'declareWar', attacker: GER, defender: POL }], 1);
  const notes = (await heard(page)).notes;
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__warsim!.sound.asked.length)).toBe(0);
  expect((await heard(page)).notes).toBeGreaterThan(notes);

  // The event sounds on, the sounds' volume at 0: no cue, no interface sound; the event sounds' row waits; the music on.
  await cues.check();
  const sounds = page.getByTestId('settings-sound-volume');
  await sounds.selectOption('0');
  await expect(cues).toBeDisabled();
  await expect(page.getByTestId('settings-ui-sounds')).toBeDisabled();
  await expect(page.getByTestId('settings-music-volume')).toBeEnabled();
  await page.evaluate(() => {
    window.__warsim!.sound.asked.length = 0;
    window.__warsim!.sound.uiAsked.length = 0;
  });
  await step(page, [{ kind: 'declareWar', attacker: GER, defender: FRA }], 1);
  await page.getByTestId('settings-close').click();
  const after = (await heard(page)).notes;
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => [window.__warsim!.sound.asked.length, window.__warsim!.sound.uiAsked.length])).toEqual([0, 0]);
  expect((await heard(page)).notes).toBeGreaterThan(after);

  // Kept over a reload.
  await page.reload();
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await openMore(page);
  await page.getByTestId('settings-btn').click();
  await expect(page.getByTestId('settings-sound-volume')).toHaveValue('0');
  await page.getByTestId('settings-sound-volume').selectOption('1');
  await expect(page.getByTestId('settings-cues')).toBeChecked();
});

test('sound: a game kept before R307, muted and its music off, opens at a main volume and a music volume of 0 (R307)', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('warsim.volume', '0.75');
    localStorage.setItem('warsim.muted', '1');
    localStorage.setItem('warsim.music', '0');
  });
  await open(page);
  await openMore(page);
  await page.getByTestId('settings-btn').click();
  await expect(page.getByTestId('settings-volume')).toHaveValue('0');
  await expect(page.getByTestId('settings-music-volume')).toHaveValue('0');
  expect(await page.evaluate(() => [localStorage.getItem('warsim.muted'), localStorage.getItem('warsim.music')])).toEqual([null, null]);
  expect(await page.evaluate(() => [window.__warsim!.sound.muted, window.__warsim!.sound.musicOn])).toEqual([true, false]);
});

for (const [w, h] of [
  [1400, 800],
  [390, 844],
] as const) {
  test(`music: the settings' music rows at ${w} × ${h} (R297)`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await openMore(page);
    await page.getByTestId('settings-btn').click();
    const panel = page.getByTestId('settings-panel');
    const boxes = [];
    for (const id of ['settings-ui-sounds', 'settings-battle-sounds', 'settings-music-volume']) {
      const box = page.getByTestId(id);
      await box.scrollIntoViewIfNeeded();
      await expect(box).toBeVisible();
      await expect(box).toBeEnabled();
      boxes.push((await box.boundingBox())!);
    }
    const p = (await panel.boundingBox())!;
    for (const b of boxes) {
      expect(b.x).toBeGreaterThanOrEqual(p.x);
      expect(b.x + b.width).toBeLessThanOrEqual(Math.min(p.x + p.width, w) + 0.5);
    }
    expect(boxes[1]!.y - boxes[0]!.y).toBeGreaterThanOrEqual(boxes[0]!.height);
    expect(boxes[2]!.y - boxes[1]!.y).toBeGreaterThanOrEqual(boxes[1]!.height);
    const ev = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R297') : info.outputPath();
    mkdirSync(ev, { recursive: true });
    await panel.screenshot({ path: path.join(ev, `settings-music-${w}.png`) });
  });
}

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

/** Sends `cmds`, steps `hours` and waits for the statistics of the tick reached. */
async function step(page: Page, cmds: unknown[], hours: number): Promise<void> {
  const tick = await page.evaluate(async ({ cmds, hours }) => {
    for (const c of cmds) window.__warsim!.sim.command(c as never);
    return (await window.__warsim!.sim.step(hours)).tick;
  }, { cmds, hours });
  await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t, tick, { timeout: 60_000 });
}

// R298 (ADR-1221): a nation chosen to play moves the tension to its own at once: Germany at war with Poland (declared, by God
// Mode, and not yet fought) the crisis; Sweden, out of it, half the world's; watching again, the world's.
test('music: the nation played is heard, its war the crisis, a neutral the peace (R298)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.evaluate(() => {
    window.__warsim!.settings.setVolume(0.5);
    window.__warsim!.settings.setMusicVolume(1);
  });
  const [GER, POL, SWE] = [id('GER'), id('POL'), id('SWE')];
  const before = await heard(page);
  await step(page, [{ kind: 'declareWar', attacker: GER, defender: POL }], 1);
  // Watching: the world's, eased over the hour toward the statistics' own.
  const watching = await heard(page);
  expect(watching.tension).toBeCloseTo(easeTension(before.tension, watching.stats, 1), 4);

  await step(page, [{ kind: 'setPlayer', nation: GER }], 1);
  const ger = await heard(page);
  expect(ger.tension).toBeCloseTo(ger.stats, 6);
  expect(ger.tension).toBeGreaterThanOrEqual(0.5);

  await step(page, [{ kind: 'setPlayer', nation: SWE }], 1);
  const swe = await heard(page);
  expect(swe.tension).toBeCloseTo(swe.stats, 6);
  expect(swe.tension).toBeLessThanOrEqual(0.5);
  expect(swe.tension).toBeLessThan(ger.tension);
  process.stderr.write(`R298 1938 hour 3: watching ${watching.tension.toFixed(3)}, Germany ${ger.tension.toFixed(3)}, Sweden ${swe.tension.toFixed(3)}
`);
});

// R319 (ADR-1225 (4), the user's "Music answers sooner"): with a nation played the tension eases over seconds of the clock,
// paused too, when no statistics come. Sweden played and at peace is half the world's; Germany's war on it (declared by God
// Mode, not fought) is 0.5 and half the world's for it. The game stands paused after the hour that brought the war: no
// statistics more, and the tension goes on to what they said, the music's layers with it (its timer tells it). No bar of
// seconds here (a machine's): `music.test.ts` has those by a clock given.
test('music: played, its war is heard with the game paused and no statistics more (R319)', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page);
  await page.evaluate(() => {
    window.__warsim!.settings.setVolume(0.5);
    window.__warsim!.settings.setMusicVolume(1);
  });
  await page.keyboard.press('Shift');
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
  const [GER, SWE] = [id('GER'), id('SWE')];
  await step(page, [{ kind: 'setPlayer', nation: SWE }], 1);
  const peace = await heard(page);
  expect(peace.tension).toBeCloseTo(peace.stats, 6);
  expect(peace.tension).toBeLessThan(0.29);
  // The statistics from here on, counted (a listener is given the last at once: 1).
  await page.evaluate(() => {
    const w = window as unknown as { __stats: number };
    w.__stats = 0;
    window.__warsim!.sim.onStats(() => w.__stats++);
  });
  const messages = (): Promise<number> => page.evaluate(() => (window as unknown as { __stats: number }).__stats);
  await step(page, [{ kind: 'declareWar', attacker: GER, defender: SWE }], 1);
  const war = await heard(page);
  const said = await messages();
  expect(said).toBeGreaterThanOrEqual(2);
  expect(war.stats).toBeGreaterThanOrEqual(0.5);
  // On its way: over where it was, and not yet what the statistics say.
  expect(war.tension).toBeGreaterThanOrEqual(peace.tension - 1e-9);
  expect(war.tension).toBeLessThan(war.stats);
  // Paused, no hour more: the tension comes to the statistics' own, and the music's levels are the tension's.
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  const want = layerLevels(war.stats);
  await page.waitForFunction(
    ({ want, layers }) => {
      const l = window.__warsim!.sound.musicLevels;
      return l !== null && layers.every((k) => Math.abs(l[k] - want[k]) < 0.05);
    },
    { want, layers: [...MUSIC_LAYERS] },
    { timeout: 90_000 },
  );
  const after = await heard(page);
  expect(Math.abs(after.tension - war.stats)).toBeLessThan(0.05);
  expect(after.stats).toBeCloseTo(war.stats, 9);
  expect(await messages()).toBe(said);
  process.stderr.write(`R319 1938, Sweden played: at peace ${peace.tension.toFixed(3)}, at the war's message ${war.tension.toFixed(3)} of ${war.stats.toFixed(3)}, paused after it ${after.tension.toFixed(3)}, levels ${JSON.stringify(after.levels)}\n`);
});

test('music: from the title screen, the press that started the game lets it sound with no press in the game (R298)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByTestId('start-play-go').click();
  await page.waitForURL(/scenario=/);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  // No press since the page opened: Chromium counts the title screen's, so the audio runs and the music is scheduled.
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
  expect((await heard(page)).on).toBe(true);
});

// ROADMAP R321b (ADR-1225 (10), the user's pick): music on the title screen. The peace layer, once the browser lets the
// page sound: by a press on the title that starts no game (its Advanced), or at once where it lets it (back from a game
// by Main menu, in Chromium). At the settings' volumes: none at a music volume of 0, none at a main volume of 0. A start
// pressed as the first press sounds no note here (the audio is asked for after the start's own handler, which has said
// the page is leaving), and the game sounds with no press in it, as R298's case above has it.
const titleMusic = (page: Page): Promise<{ notes: number; on: boolean; tension: number; levels: { peace: number; crisis: number; war: number } | null }> =>
  page.evaluate(() => {
    const s = window.__title!.sound;
    return { notes: s.musicNotes, on: s.musicOn, tension: s.tension, levels: s.musicLevels };
  });

test('music: the title plays the peace after a press that starts no game, at the settings\' volumes (R321b)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  // No press yet: the page may not sound, and no note is given.
  await page.waitForTimeout(600);
  expect((await titleMusic(page)).notes).toBe(0);
  await page.getByTestId('title-advanced').click();
  await page.waitForFunction(() => window.__title!.sound.musicNotes > 0, null, { timeout: 5000 });
  const t = await titleMusic(page);
  expect(t.on).toBe(true);
  expect(t.tension).toBe(0);
  expect(t.levels).toEqual({ peace: 1, crisis: 0, war: 0 });
  expect(await page.evaluate(() => window.__warsim)).toBeUndefined();
  // The music's volume 0: none, whatever is pressed. The main volume 0: none.
  for (const key of ['warsim.musicVolume', 'warsim.volume']) {
    await page.evaluate((k) => {
      localStorage.removeItem('warsim.musicVolume');
      localStorage.removeItem('warsim.volume');
      localStorage.setItem(k, '0');
    }, key);
    await page.reload();
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.getByTestId('title-advanced').click();
    await page.getByTestId('title-advanced').click();
    await page.waitForTimeout(1200);
    expect((await titleMusic(page)).notes, key).toBe(0);
  }
});

// A key on the page, not on a control, asks as a press does: the first input of a page with no press before it.
test('music: a key on the title, its first input, lets it play (R321b)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.waitForTimeout(600);
  expect((await titleMusic(page)).notes).toBe(0);
  await page.keyboard.press('m');
  await page.waitForFunction(() => window.__title!.sound.musicNotes > 0, null, { timeout: 5000 });
});

// A title left for a game and brought back as it was by the browser's Back (its back-forward cache, which the test's
// browser does not keep: the leaving and the page's return are given by hand): it is the title again, and a press plays.
test("music: a title left and shown again from the browser's cache plays again (R321b)", async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.evaluate(() => {
    window.__title!.leave();
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  expect((await titleMusic(page)).on).toBe(true);
  await page.getByTestId('title-advanced').click();
  await page.waitForFunction(() => window.__title!.sound.musicNotes > 0, null, { timeout: 5000 });
  // A page shown anew, not from the cache, is not un-left by it: left, a press plays nothing.
  await page.reload();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.evaluate(() => {
    window.__title!.leave();
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
  });
  expect((await titleMusic(page)).on).toBe(false);
});

test('music: a start pressed first sounds no note on the title, and the game sounds with no press in it (R321b)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  const go = page.getByTestId('start-play-go');
  await go.scrollIntoViewIfNeeded();
  const box = (await go.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // The button held down: the page has had its press, and no note is given while it is held.
  await page.mouse.down();
  await page.waitForTimeout(700);
  expect((await titleMusic(page)).notes).toBe(0);
  // Let go: the start's handler says the page is leaving before the audio is asked for. Read in the click itself,
  // after every listener of the page: no note, the music off.
  await page.evaluate(() => {
    window.addEventListener('click', () => sessionStorage.setItem('r321b', JSON.stringify({ notes: window.__title!.sound.musicNotes, on: window.__title!.sound.musicOn })));
  });
  await page.mouse.up();
  await page.waitForURL(/scenario=/);
  expect(JSON.parse((await page.evaluate(() => sessionStorage.getItem('r321b')))!)).toEqual({ notes: 0, on: false });
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
});

test('music: back from a game by Main menu the title sounds with no press there (R321b)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await openMore(page);
  await page.getByTestId('settings-btn').click();
  await page.getByTestId('settings-menu').click();
  await Promise.all([page.waitForURL((u) => u.search === ''), page.getByTestId('settings-menu-yes').click()]);
  await expect(page.getByTestId('title-screen')).toBeVisible();
  // No press since the title opened: Chromium counts the game's, as it counts the title's for a game (R298).
  await page.waitForFunction(() => window.__title!.sound.musicNotes > 0, null, { timeout: 10_000 });
  expect((await titleMusic(page)).levels).toEqual({ peace: 1, crisis: 0, war: 0 });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('music: a phone is known, its music voiced for its speaker, and a tap lets it play (R298)', async ({ page }) => {
    test.setTimeout(120_000);
      await open(page);
    expect(await page.evaluate(() => window.__warsim!.sound.phone)).toBe(true);
    await page.touchscreen.tap(195, 420);
    await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
  });
});

test('music: a desk is not a phone (R298)', async ({ page }) => {
  await open(page);
  expect(await page.evaluate(() => window.__warsim!.sound.phone)).toBe(false);
});

// ROADMAP R333 (critic run 96, R96-N5): a direct link made the audio before any press, and the console warned ("The
// AudioContext was not allowed to start"). Now a page makes it at once only when a press on this site opened it (R298's
// case above, and the Main menu's); a direct link, a reload or a link typed after a press waits for its own press.
test('music: a direct link, a reload and a typed link make no audio before a press, and warn of none; a press plays (R333)', async ({ page }) => {
  test.setTimeout(180_000);
  const warned: string[] = [];
  page.on('console', (m) => {
    if (m.text().includes('AudioContext was not allowed')) warned.push(`${page.url()}: ${m.text().slice(0, 80)}`);
  });
  const up = (): Promise<unknown> => page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__title!.sound.musicNotes)).toBe(0);
  await page.goto('/?scenario=1938');
  await up();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__warsim!.sound.musicNotes)).toBe(0);
  // A press in the game: the music plays.
  await page.mouse.click(5, 300);
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
  // Reloaded after that press (the tab marked): no audio before a press again.
  await page.reload();
  await up();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__warsim!.sound.musicNotes)).toBe(0);
  // Pressed again (the tab marked), then a link typed: no referrer, so no audio before a press there either.
  await page.mouse.click(5, 300);
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
  await page.goto('/?scenario=1938&seed=5');
  await up();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__warsim!.sound.musicNotes)).toBe(0);
  // A game the title's start opened (its referrer this site), pressed in, then reloaded: a reload waits for a press.
  await page.goto('/');
  await page.getByTestId('start-play-go').click();
  await page.waitForURL(/scenario=/);
  await up();
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
  await page.mouse.click(5, 300);
  await page.reload();
  await up();
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__warsim!.sound.musicNotes)).toBe(0);
  expect(warned).toEqual([]);
});
