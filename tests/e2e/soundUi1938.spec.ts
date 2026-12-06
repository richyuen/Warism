import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';

// ROADMAP R292b AT: the interface answers. A press of a control of the bar is one click; a formation selected is the
// select; an order sent is the order; a refusal told (God Mode's Breakthrough for a nation at peace, PLAN 7.165) is
// the refusal. None of them is the news's (`asked`, `sounded`); the settings' "Interface sounds" turns them off.

const { w: W, h: H } = SIZE_1938;
const GER = NATIONS_1938.findIndex((n) => n.tag === 'GER') + 1;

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
