import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// PLAN 1.8: the bottom bar shows the sim date and controls pause/speed; the speed setting (and
// pause) persist across a reload, and the worker really runs at the persisted speed.

const workerState = (page: Page) => page.evaluate(() => window.__warsim!.hud.worker.value);

test('speed and pause persist across reload; the date advances from 1 January 1938', async ({ page }, info) => {
  // Two page boots under SwiftShader: 21 s alone on a 4-core machine, over the default 30 s while
  // other specs render (2026-10-03). The assertions and their poll windows are unchanged.
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=toy');
  await page.waitForFunction(() => (window.__warsim?.hud.worker.value ?? null) !== null);
  const label = page.getByTestId('speed-label');
  await expect(label).toHaveAttribute('data-level', '4'); // default: ×5 = 24 h/s
  await expect(page.getByTestId('date-label')).toContainText('1938');

  // Two steps faster (×7 = 96 h/s) via the buttons, one slower via the keyboard, then pause.
  await page.getByTestId('speed-up').click();
  await page.getByTestId('speed-up').click();
  await page.keyboard.press('Comma');
  await expect(label).toHaveAttribute('data-level', '5');
  await expect(label).toHaveText('Speed ×6');
  await expect.poll(async () => (await workerState(page))?.speed).toBe(48);
  await page.getByTestId('pause-btn').click();
  await expect.poll(async () => (await workerState(page))?.paused).toBe(true);
  const dateAtPause = await page.getByTestId('date-label').textContent();

  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/1.8') : info.outputPath();
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, 'bottom-bar-paused.png') });

  await page.reload();
  await page.waitForFunction(() => (window.__warsim?.hud.worker.value ?? null) !== null);
  await expect(page.getByTestId('speed-label')).toHaveAttribute('data-level', '5');
  await expect.poll(async () => await workerState(page)).toEqual({ speed: 48, paused: true });
  await expect(page.getByTestId('pause-btn')).toHaveAttribute('aria-pressed', 'true');

  // Resume with Space: the date moves on (48 h/s ≈ two days per second).
  await page.keyboard.press('Space');
  await expect.poll(async () => (await workerState(page))?.paused).toBe(false);
  await expect.poll(async () => page.getByTestId('date-label').textContent(), { timeout: 10_000 }).not.toBe(dateAtPause);
  expect(errors).toEqual([]);
});

// ROADMAP R322: a key held is one press of Space. Before, each repeat of the held key was taken as a press: the pause
// went on and off at the keyboard's rate (31 times in 1.8 s) and the game was left in either state. The speed's keys
// repeat as they did, to run along the range.
test('a held Space changes the pause once; a held speed key runs along the range (R322)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?scenario=toy');
  await page.waitForFunction(() => (window.__warsim?.hud.worker.value ?? null) !== null);
  const state = () => page.evaluate(() => [window.__warsim!.hud.paused.value, window.__warsim!.hud.speedLevel.value]);
  const [paused0, level0] = (await state()) as [boolean, number];
  /** A key held: the press, then `repeats` repeats of it as a keyboard sends them, then let go. */
  const held = async (code: string, repeats: number): Promise<void> => {
    for (let i = 0; i <= repeats; i++) {
      await page.keyboard.down(code);
      await page.waitForTimeout(33);
    }
    await page.keyboard.up(code);
  };
  // An even and an odd number of repeats: either way one change.
  await held('Space', 8);
  expect(await state()).toEqual([!paused0, level0]);
  await expect.poll(async () => (await workerState(page))?.paused).toBe(!paused0);
  await held('Space', 7);
  expect(await state()).toEqual([paused0, level0]);
  // Pressed again after it was let go, it is a press again.
  await page.keyboard.press('Space');
  expect(await state()).toEqual([!paused0, level0]);
  await page.keyboard.press('Space');
  // The speed's keys repeat: a press and two repeats are three levels.
  await held('Comma', 2);
  expect(await state()).toEqual([paused0, level0 - 3]);
  await held('Period', 2);
  expect(await state()).toEqual([paused0, level0]);
});
