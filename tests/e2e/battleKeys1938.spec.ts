import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R408 (critic run 101, R101-N4): under the clouds of a battle on its way the keys still reached the map:
// Escape closed the formation's panel behind them, and the battle came all the same. Now no key reaches the map, its
// panels or the clock while a battle has the page, and under the clouds Escape leaves the battle as their button does.

const ID = 392;

test('under the clouds no key reaches the map, and Escape leaves the battle', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=5381');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 120_000 });
  await page.evaluate(async (n) => {
    const w = window.__warsim!;
    w.settings.nukePause.value = false;
    const target = w.view!.lastTick + n;
    await w.sim.step(n);
    await new Promise<void>((done) => {
      const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
      wait();
    });
  }, 21 * 24);
  const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
  await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
  await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
  const state = (): Promise<{ cx: number; cy: number; scale: number; mode: string; paused: boolean; speed: number; formation: number; flies: boolean }> => page.evaluate(() => {
    const w = window.__warsim!;
    const c = w.view!.camera;
    return { cx: c.cx, cy: c.cy, scale: c.scale, mode: w.hud.mapMode.value, paused: w.hud.paused.value, speed: w.hud.speedLevel.value, formation: w.hud.formation.value, flies: w.view!.controller.flies };
  });
  const before = await state();

  // The battle's answer is held: its clouds stay closed over the map for as long as the test looks.
  await page.evaluate(() => {
    const hud = window.__warsim!.hud;
    const ready = hud.dioramaReady.bind(hud);
    hud.dioramaReady = () => new Promise<void>(() => void ready);
  });
  await page.getByTestId('formation-diorama').click();
  await expect(page.getByTestId('battle-clouds')).toHaveAttribute('data-clouds', 'closed', { timeout: 120_000 });
  await expect.poll(async () => (await state()).flies, { timeout: 30_000 }).toBe(false);
  const under = await state();

  // The camera's keys, a map mode's, the clock's: held a while each, as a hand holds them.
  for (const key of ['ArrowLeft', 'KeyW', 'KeyD', 'Equal', 'Minus', 'Digit3', 'Space', 'Period', 'Comma']) {
    await page.keyboard.down(key);
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await page.keyboard.up(key);
  }
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const after = await state();
  expect(after, 'the map, its mode and the clock as they were under the clouds').toEqual(under);

  // Escape leaves, as "Leave the battle" does: the panel stays, the map goes back.
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.diorama.value === null), { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await state()).flies, { timeout: 30_000 }).toBe(false);
  const left = await state();
  expect(left.formation, 'the formation\'s panel still open').toBe(ID);
  expect(left.cx).toBeCloseTo(before.cx, 2);
  expect(left.cy).toBeCloseTo(before.cy, 2);
  expect(left.scale).toBeCloseTo(before.scale, 2);
  expect(left.paused).toBe(true);
  // And the keys are the map's again.
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state()).formation).toBe(0);
});
