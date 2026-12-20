import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { speedPitch } from '../../src/shared/sound';
import { DEFAULT_SPEED_LEVEL, SPEED_LEVELS } from '../../src/shared/speed';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { openMore } from './more';

// ROADMAP R292b AT: the interface answers. A press of a control of the bar is one click; a formation selected is the
// select; an order sent is the order; a refusal told (God Mode's Breakthrough for a nation at peace, PLAN 7.165) is
// the refusal. None of them is the news's (`asked`, `sounded`); the settings' "Interface sounds" turns them off.

const { w: W, h: H } = SIZE_1938;
const GER = NATIONS_1938.findIndex((n) => n.tag === 'GER') + 1;
const POL = NATIONS_1938.findIndex((n) => n.tag === 'POL') + 1;

interface Heard {
  ui: string[];
  uiSounded: number;
  asked: string[];
  sounded: number;
}
const heard = (page: Page): Promise<Heard> =>
  page.evaluate(() => {
    const s = window.__warsim!.sound;
    return { ui: [...s.uiAsked], uiSounded: s.uiSounded, asked: [...s.asked], sounded: s.sounded };
  });

/** Presses `id` and waits past the gap of two interface sounds. */
async function press(page: Page, id: string): Promise<void> {
  await page.getByTestId(id).click();
  await page.waitForTimeout(120);
}

test('sound: a press, a selection, an order and a refusal each sound once, apart from the news, and can be turned off (R292b)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=2203');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.setVolume(0.5);
    window.__warsim!.settings.setUiSounds(true);
    window.__warsim!.sound.uiAsked.length = 0;
  });
  const news = await heard(page);

  // The bar: each press one click, and each reached the audio context (the first press unlocked it).
  for (const id of ['history-btn', 'history-btn', 'stats-btn', 'stats-btn', 'relations-btn', 'relations-btn']) await press(page, id);
  let h = await heard(page);
  expect(h.ui).toEqual(Array(6).fill('click'));
  expect(h.uiSounded).toBe(6);

  // A formation selected: the select.
  const formation = await page.evaluate(() => window.__warsim!.sim.inspect(true).then((i) => i.formations.find((f) => f.nation > 0 && !f.wing)!.id));
  await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), formation);
  await page.waitForTimeout(120);
  h = await heard(page);
  expect(h.ui.at(-1)).toBe('select');

  // An order sent: the order (`hud.commands`, as the player's click on the map sends it).
  await page.evaluate((id) => window.__warsim!.hud.commands([{ kind: 'moveFormation', id, x: 10.5, y: 10.5 }]), formation);
  await page.waitForTimeout(120);
  h = await heard(page);
  expect(h.ui.at(-1)).toBe('order');
  await page.evaluate(() => window.__warsim!.hud.selectFormation(0));

  // A refusal: Breakthrough for Germany at peace (the two clicks on the map are not presses of a control).
  await press(page, 'god-btn');
  await page.evaluate((n) => window.__warsim!.view!.select(n), GER);
  await press(page, 'tab-god');
  await press(page, 'god-tool-battle');
  const [x, y] = cellOf(17, 52.4, W, H);
  await page.evaluate(([cx, cy]) => window.__warsim!.view!.controller.set({ cx, cy, scale: 8 }), [x, y] as const);
  await page.waitForTimeout(150);
  const before = (await heard(page)).ui.length;
  await page.mouse.click(600, 400);
  await page.mouse.click(800, 400);
  await expect(page.getByTestId('god-refusal')).toBeVisible();
  await page.waitForTimeout(120);
  h = await heard(page);
  expect(h.ui.slice(before)).toEqual(['refused']);

  // None of it was the news's.
  expect(h.asked).toEqual(news.asked);
  expect(h.sounded).toBe(news.sounded);

  // Turned off in the settings: a press is silent; on again, it sounds.
  await press(page, 'settings-btn');
  const off = page.getByTestId('settings-ui-sounds');
  await expect(off).toBeChecked();
  await off.uncheck();
  await page.waitForTimeout(120);
  const quiet = (await heard(page)).ui.length;
  await press(page, 'settings-close');
  await press(page, 'history-btn');
  await press(page, 'history-btn');
  expect((await heard(page)).ui.length).toBe(quiet);
  await page.evaluate(() => window.__warsim!.settings.setUiSounds(true));
  await press(page, 'history-btn');
  expect((await heard(page)).ui.slice(quiet)).toEqual(['click']);
  await press(page, 'history-btn');
});

// ROADMAP R321a AT (ADR-1225 (10)): pause and the speed heard. Before, Space, the speed's keys and the bar's three
// buttons had no sound of their own (the buttons the click of any control, the keys none). Now the game going on is
// the go and the game paused the pause, and a change of the speed is the tick at its level's pitch: by key as by
// button, one sound a press, and none with "Interface sounds" off.

interface Clock {
  ui: string[];
  uiSounded: number;
  pitch: number;
  paused: boolean;
  level: number;
}
const clock = (page: Page): Promise<Clock> =>
  page.evaluate(() => {
    const w = window.__warsim!;
    return { ui: [...w.sound.uiAsked], uiSounded: w.sound.uiSounded, pitch: w.sound.uiPitch, paused: w.hud.paused.value, level: w.hud.speedLevel.value };
  });
/** The record of the interface's sounds emptied (it keeps the last 32), and the state then. */
async function emptied(page: Page): Promise<Clock> {
  await page.evaluate(() => {
    window.__warsim!.sound.uiAsked.length = 0;
  });
  return clock(page);
}
/** A key pressed (the control last pressed in focus, as after a player's press), and the state past the gap of two interface sounds. */
async function key(page: Page, code: string): Promise<Clock> {
  await page.keyboard.press(code);
  await page.waitForTimeout(120);
  return clock(page);
}

test('sound: Space is the go and the pause, a speed key or button the tick, higher at each of the nine levels; one sound a press, none turned off (R321a)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=2203');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
  // As it opens, paused and at its stored speed, the game asks for no sound of the clock's: its state is set, not changed.
  expect(await page.evaluate(() => [window.__warsim!.sound.uiOn, [...window.__warsim!.sound.uiAsked]])).toEqual([true, []]);
  await page.evaluate(() => {
    window.__warsim!.settings.setVolume(0.5);
    window.__warsim!.settings.setUiSounds(true);
  });
  // A press first: the page may sound (the first press unlocks the audio context).
  await press(page, 'history-btn');
  await press(page, 'history-btn');
  let c = await emptied(page);
  const sounded0 = c.uiSounded;
  const top = SPEED_LEVELS.length - 1;
  expect([c.paused, c.level]).toEqual([true, DEFAULT_SPEED_LEVEL]);

  // Space: the game opened paused, so the first is the go and the second the pause.
  c = await key(page, 'Space');
  expect([c.paused, c.ui]).toEqual([false, ['go']]);
  c = await key(page, 'Space');
  expect([c.paused, c.ui]).toEqual([true, ['go', 'pause']]);
  // The bar's button: the same two, and no click beside them.
  await press(page, 'pause-btn');
  c = await clock(page);
  expect([c.paused, c.ui]).toEqual([false, ['go', 'pause', 'go']]);
  await press(page, 'pause-btn');
  c = await clock(page);
  expect([c.paused, c.ui]).toEqual([true, ['go', 'pause', 'go', 'pause']]);
  expect(c.pitch).toBe(1);
  // Space held is one press and one sound (R322): before, a pause at every other repeat, 16 in 1.8 s.
  await emptied(page);
  for (let i = 0; i < 9; i++) {
    await page.keyboard.down('Space');
    await page.waitForTimeout(33);
  }
  await page.keyboard.up('Space');
  await page.waitForTimeout(120);
  c = await clock(page);
  expect([c.paused, c.ui]).toEqual([false, ['go']]);
  c = await key(page, 'Space');
  expect([c.paused, c.ui]).toEqual([true, ['go', 'pause']]);

  // The speed by key. `,` down to the slowest: a tick each, at the pitch of the level reached; at the slowest another
  // `,` changes nothing and makes no sound.
  c = await emptied(page);
  const down: number[] = [];
  for (let l = DEFAULT_SPEED_LEVEL - 1; l >= 0; l--) {
    c = await key(page, 'Comma');
    expect(c.level).toBe(l);
    down.push(c.pitch);
  }
  expect(c.ui).toEqual(Array(DEFAULT_SPEED_LEVEL).fill('speed'));
  c = await key(page, 'Comma');
  expect([c.level, c.ui.length]).toEqual([0, DEFAULT_SPEED_LEVEL]);
  // `.` up the nine levels: eight ticks, each higher than the one before; at Max another `.` none.
  const byKey = [c.pitch];
  c = await emptied(page);
  for (let l = 1; l <= top; l++) {
    c = await key(page, 'Period');
    expect(c.level).toBe(l);
    byKey.push(c.pitch);
  }
  expect(c.ui).toEqual(Array(top).fill('speed'));
  c = await key(page, 'Period');
  expect([c.level, c.ui.length]).toEqual([top, top]);
  expect(byKey.length).toBe(SPEED_LEVELS.length);
  expect(byKey[0]).toBe(1);
  for (let l = 1; l <= top; l++) expect(byKey[l]!, `level ${l}`).toBeGreaterThan(byKey[l - 1]! * 1.05);
  expect(byKey).toEqual(SPEED_LEVELS.map((_, l) => speedPitch(l)));
  expect(down).toEqual(byKey.slice(0, DEFAULT_SPEED_LEVEL).reverse());

  // The bar's buttons: the same tick at the same pitch, one sound a press (no click beside it); at an end of the range
  // the button takes no press.
  await expect(page.getByTestId('speed-up')).toBeDisabled();
  c = await emptied(page);
  const byButton: number[] = [];
  for (let l = top - 1; l >= 0; l--) {
    await press(page, 'speed-down');
    c = await clock(page);
    expect(c.level).toBe(l);
    byButton.unshift(c.pitch);
  }
  expect(c.ui).toEqual(Array(top).fill('speed'));
  expect(byButton).toEqual(byKey.slice(0, top));
  await expect(page.getByTestId('speed-down')).toBeDisabled();
  c = await emptied(page);
  for (let l = 1; l <= top; l++) {
    await press(page, 'speed-up');
    c = await clock(page);
    expect(c.level).toBe(l);
    expect(c.pitch, `level ${l}`).toBe(byKey[l]);
  }
  expect(c.ui).toEqual(Array(top).fill('speed'));
  // Each of them reached the audio context.
  expect(c.uiSounded - sounded0).toBe(6 + DEFAULT_SPEED_LEVEL + 3 * top);

  // The pause of the played nation's alert: the same sounds, and no click beside them.
  await page.evaluate(async (cmds) => {
    const w = window.__warsim!;
    w.hud.setSpeedLevel(0);
    for (const cmd of cmds) w.sim.command(cmd as never);
    await w.sim.step(2);
  }, [{ kind: 'setPlayer', nation: POL }, { kind: 'declareWar', attacker: GER, defender: POL }]);
  const pause = page.getByTestId('player-alert-pause').first();
  await expect(pause).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(120);
  c = await emptied(page);
  expect(c.paused).toBe(true);
  await pause.click();
  await page.waitForTimeout(120);
  c = await clock(page);
  expect([c.paused, c.ui]).toEqual([false, ['go']]);
  await pause.click();
  await page.waitForTimeout(120);
  c = await clock(page);
  expect([c.paused, c.ui]).toEqual([true, ['go', 'pause']]);

  // Whoever pauses, the pause: the time-lapse opening pauses a running game (its button's click, and the pause with
  // it). With it open Space plays and stops the time-lapse, not the game: no sound of the clock's.
  c = await key(page, 'Space');
  expect(c.paused).toBe(false);
  await press(page, 'history-btn');
  await emptied(page);
  await press(page, 'history-timelapse');
  await expect(page.getByTestId('time-lapse')).toBeVisible({ timeout: 20_000 });
  c = await clock(page);
  expect([c.paused, c.ui]).toEqual([true, ['click', 'pause']]);
  await key(page, 'Space');
  c = await key(page, 'Space');
  expect([c.paused, c.ui]).toEqual([true, ['click', 'pause']]);
  await press(page, 'time-lapse-close');
  await expect(page.getByTestId('time-lapse')).toBeHidden();

  // "Interface sounds" off: none of them, by key or by button; on again, the tick.
  await page.evaluate(() => window.__warsim!.settings.setUiSounds(false));
  c = await emptied(page);
  const silent = c.uiSounded;
  for (const code of ['Space', 'Space', 'Period', 'Comma']) await key(page, code);
  for (const id of ['pause-btn', 'pause-btn', 'speed-up', 'speed-down']) await press(page, id);
  c = await clock(page);
  expect([c.ui, c.uiSounded, c.paused, c.level]).toEqual([[], silent, true, 0]);
  await page.evaluate(() => window.__warsim!.settings.setUiSounds(true));
  c = await key(page, 'Period');
  expect([c.ui, c.level, c.pitch]).toEqual([['speed'], 1, byKey[1]]);
});

// R292d: the settings' rows of sound (R307: the event sounds, the interface's, the battles') on a desk and a phone: each in the
// panel and the view, its box its own height apart from the next.
for (const [w, h] of [
  [1400, 800],
  [390, 844],
] as const) {
  test(`sound: the settings' sound rows at ${w} × ${h} (R292d)`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=2203');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    await openMore(page);
    await page.getByTestId('settings-btn').click();
    const panel = page.getByTestId('settings-panel');
    const boxes = [];
    for (const id of ['settings-cues', 'settings-ui-sounds', 'settings-battle-sounds']) {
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
    const ev = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R292') : info.outputPath();
    mkdirSync(ev, { recursive: true });
    await panel.screenshot({ path: path.join(ev, `settings-sound-${w}.png`) });
  });
}
