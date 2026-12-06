import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { easeTension, playerTension, tensionOf } from '../../src/shared/music';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R297 (ADR-1220): the music. On by default (R298, ADR-1221; off at first in R297): once the page may sound its
// notes reach the audio context and its mix is the world's tension, read from the statistics' wars; turned off, nothing
// more is scheduled; its volume and its switch are kept over a reload, where it waits for the first press as every sound;
// muted, no note more. The settings' two rows on a desk and a phone.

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

test('music: on by default; it plays at the world tension; off, no note more; kept over a reload; silent when muted (R297, R298)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.evaluate(() => window.__warsim!.settings.setMuted(false));
  await page.getByTestId('settings-btn').click();
  const music = page.getByTestId('settings-music');
  const volume = page.getByTestId('settings-music-volume');
  // On by default (R298): presses happened (the audio is unlocked), and its notes come.
  await expect(music).toBeChecked();
  await expect(volume).toBeEnabled();
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });
  expect(await page.evaluate(() => localStorage.getItem('warsim.music'))).toBeNull();

  // Turned off: no note more (what was given ahead is at most 0.4 s of it).
  await music.uncheck();
  await expect(volume).toBeDisabled();
  await page.waitForTimeout(600);
  let h = await heard(page);
  expect(h.on).toBe(false);
  const off = h.notes;
  await page.waitForTimeout(1500);
  expect((await heard(page)).notes).toBe(off);

  await music.check();
  await expect(volume).toBeEnabled();
  // Full at first: the sound's own volume (50 % at first) sets how loud.
  await expect(volume).toHaveValue('1');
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

  // Muted: no note more (what was given ahead is at most 0.4 s of it).
  await page.evaluate(() => window.__warsim!.settings.setMuted(true));
  await page.waitForTimeout(600);
  const muted = (await heard(page)).notes;
  await page.waitForTimeout(1500);
  expect((await heard(page)).notes).toBe(muted);
  await page.evaluate(() => window.__warsim!.settings.setMuted(false));

  // A reload: the switch and the volume kept; nothing before the first press, notes after it.
  await page.reload();
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  h = await heard(page);
  expect(h.on).toBe(true);
  expect(h.volume).toBe(0.5);
  expect(h.notes).toBe(0);
  await page.getByTestId('settings-btn').click();
  await expect(page.getByTestId('settings-music')).toBeChecked();
  await expect(page.getByTestId('settings-music-volume')).toHaveValue('0.5');
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });

  // Turned off and reloaded: kept off, nothing after a press.
  await page.getByTestId('settings-music').uncheck();
  await page.reload();
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.keyboard.press('Shift');
  await page.waitForTimeout(1000);
  h = await heard(page);
  expect(h.on).toBe(false);
  expect(h.notes).toBe(0);
  await page.getByTestId('settings-btn').click();
  await expect(page.getByTestId('settings-music')).not.toBeChecked();
});

for (const [w, h] of [
  [1400, 800],
  [390, 844],
] as const) {
  test(`music: the settings' music rows at ${w} × ${h} (R297)`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript(() => localStorage.setItem('warsim.music', '1'));
    await open(page);
    await page.getByTestId('settings-btn').click();
    const panel = page.getByTestId('settings-panel');
    const boxes = [];
    for (const id of ['settings-battle-sounds', 'settings-music', 'settings-music-volume']) {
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
    window.__warsim!.settings.setMuted(false);
    window.__warsim!.settings.setMusic(true);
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

test('music: from the title screen, the press that started the game lets it sound with no press in the game (R298)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem('warsim.muted', '0'));
  await page.goto('/');
  await page.getByTestId('start-play-go').click();
  await page.waitForURL(/scenario=/);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  // No press since the page opened: Chromium counts the title screen's, so the audio runs and the music is scheduled.
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 10_000 });
  expect((await heard(page)).on).toBe(true);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('music: a phone is known, its music voiced for its speaker, and a tap lets it play (R298)', async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => localStorage.setItem('warsim.muted', '0'));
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
