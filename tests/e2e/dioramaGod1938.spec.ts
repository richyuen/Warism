import path from 'node:path';
import { expect, test, type Frame, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R431 (the user, 19 December 2026: "Can we add god mode to main game diorama battles?"): a battle of the
// game's fought in the diorama offers the diorama's God Mode (troops, or ships, set down for either side) when the
// map's God Mode is on, and not otherwise.

const ID = 392;
interface Ball { id: number; side: number; unit: string }
interface Land { ready?: boolean; state(): { balls: Ball[] } }
interface Ship { id: number; side: number; unit: string; fleet: number }
interface Sea { ready?: boolean; state(): { ships: Ship[] }; pause(on: boolean): void }

/** The game at war, the player the nation of formation 392, which is in a battle; the diorama opened on it. */
async function fight(page: Page, god: boolean): Promise<Frame> {
  await page.setViewportSize({ width: 1600, height: 900 });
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
  if (god) await page.evaluate(() => window.__warsim!.hud.toggleGod());
  expect(await page.evaluate(() => window.__warsim!.hud.godMode.value)).toBe(god);
  await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
  await page.getByTestId('formation-diorama').click();
  await expect(page.getByTestId('battle-clouds')).toHaveAttribute('data-clouds', 'away', { timeout: 120_000 });
  const frame = await (await page.getByTestId('battle-overlay-frame').elementHandle())!.contentFrame();
  expect(frame).not.toBeNull();
  await frame!.waitForFunction(() => (window as unknown as { __diorama?: Land }).__diorama?.ready === true, undefined, { timeout: 120_000 });
  return frame!;
}

test('a battle of the game\'s with the map\'s God Mode on: the diorama\'s God Mode sets down troops for either side', async ({ page }) => {
  test.setTimeout(400_000);
  const frame = await fight(page, true);
  const balls = (): Promise<Ball[]> => frame.evaluate(() => (window as unknown as { __diorama: Land }).__diorama.state().balls);
  const before = await balls();
  const button = frame.locator('button.god-switch');
  await expect(button).toBeVisible();
  // What else would change the battle stays away (ADR-1281).
  await expect(frame.locator('#hud .controls select').first()).toBeHidden();
  await button.click();
  const panel = frame.locator('#hud .panel.god');
  await expect(panel).toBeVisible();
  const box = (await frame.locator('canvas').first().boundingBox())!;
  // Light tanks for the player's side, infantry for the other: each a ball more, of no formation.
  for (const [side, unit, dx] of [[0, 'tank_light', -0.12], [1, 'infantry', 0.12]] as const) {
    await panel.locator('button.side-pick').nth(side).click();
    await panel.locator(`button[data-unit="${unit}"]`).click();
    const n = (await balls()).length;
    await page.mouse.click(box.x + box.width * (0.5 + dx), box.y + box.height * 0.5);
    await expect.poll(async () => (await balls()).length).toBe(n + 1);
    const last = (await balls()).at(-1)!;
    expect([last.side, last.unit]).toEqual([side, unit]);
  }
  expect((await balls()).length).toBe(before.length + 2);
  await page.screenshot({ path: path.resolve('docs/evidence/R431/a-land.png') });
});

test('a battle of the game\'s with the map\'s God Mode off offers none', async ({ page }) => {
  test.setTimeout(400_000);
  const frame = await fight(page, false);
  await expect(frame.locator('button.god-switch')).toBeHidden();
  const n = await frame.evaluate(() => (window as unknown as { __diorama: Land }).__diorama.state().balls.length);
  // Nor by its key.
  await frame.locator('canvas').first().focus().catch(() => undefined);
  await page.keyboard.press('g');
  await expect(frame.locator('#hud .panel.god')).toBeHidden();
  expect(await frame.evaluate(() => (window as unknown as { __diorama: Land }).__diorama.state().balls.length)).toBe(n);
});

test('a sea battle\'s God Mode sets down a ship for either side, in no fleet of the game\'s', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/diorama.html?sea=1&seed=7&paused=1');
  await page.waitForFunction(() => (window as unknown as { __sea?: Sea }).__sea?.ready === true, undefined, { timeout: 120_000 });
  const ships = (): Promise<Ship[]> => page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state().ships);
  const before = await ships();
  await page.getByTestId('sea-god').click();
  await expect(page.getByTestId('sea-god-panel')).toBeVisible();
  for (const [side, unit, dy] of [[0, 'battleship', 0.08], [1, 'submarine', -0.08]] as const) {
    await page.getByTestId(`sea-god-side-${side}`).click();
    await page.getByTestId(`sea-god-${unit}`).click();
    const n = (await ships()).length;
    await page.mouse.click(640, 400 + 800 * dy);
    await expect.poll(async () => (await ships()).length).toBe(n + 1);
    const last = (await ships()).at(-1)!;
    expect([last.side, last.unit, last.fleet]).toEqual([side, unit, -1 - side]);
    // The side's panel counts it.
    await expect(page.getByTestId(`sea-side-${side}`).locator('.pip')).toHaveCount((await ships()).filter((s) => s.side === side).length);
  }
  expect((await ships()).length).toBe(before.length + 2);
  // Out of God Mode a click sets nothing down.
  await page.getByTestId('sea-god').click();
  await expect(page.getByTestId('sea-god-panel')).toBeHidden();
  await page.mouse.click(700, 420);
  expect((await ships()).length).toBe(before.length + 2);
  await page.screenshot({ path: path.resolve('docs/evidence/R431/b-sea.png') });
  expect(errors).toEqual([]);
});
