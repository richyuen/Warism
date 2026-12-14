import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import type { GameBattle } from '../../src/shared/gameBattle';

// ADR-1280: a formation of the player's in a land fight has "Fight it" in its panel. The press pauses the game and
// opens the battle diorama, in a tab of its own, on that battle as the sim has it: the player's side from the
// west, the forces the game holds. Another nation's formation has no such button (the player fights its own).
// Seed 5381 on day 21, as `fightCamera1938.spec.ts`: formation 386 is in contact.

const ID = 386;

test('"Fight it": the game pauses and the diorama opens on the battle of the player\'s formation', async ({ page, context }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/?scenario=1938&paused=1&seed=5381');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 120_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.nukePause.value = false;
  });
  await page.evaluate(async (n) => {
    const w = window.__warsim!;
    const target = w.view!.lastTick + n;
    await w.sim.step(n);
    await new Promise<void>((done) => {
      const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
      wait();
    });
  }, 21 * 24);
  await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
  await expect(page.getByTestId('formation-fight')).toBeVisible();
  // Not the player's: no button.
  await expect(page.getByTestId('formation-diorama')).toHaveCount(0);
  const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
  await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
  const button = page.getByTestId('formation-diorama');
  await expect(button).toBeVisible();
  // The game runs; the press stops it.
  await page.evaluate(() => {
    const { hud } = window.__warsim!;
    hud.paused.value = false;
    hud.apply();
  });
  const [diorama] = await Promise.all([context.waitForEvent('page'), button.click()]);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  const address = await page.evaluate(() => window.__warsim!.hud.dioramaAddress);
  expect(address.startsWith('diorama.html#game=')).toBe(true);
  const battle = JSON.parse(decodeURIComponent(address.slice('diorama.html#game='.length))) as GameBattle;
  expect(battle.sides[0].formations.map((f) => f.id)).toContain(ID);
  expect(battle.sides[1].formations.length).toBeGreaterThan(0);
  // The other tab: the diorama, on that battle.
  await diorama.waitForFunction(() => (window as unknown as { __diorama?: { ready: boolean } }).__diorama?.ready === true, null, { timeout: 120_000 });
  expect(new URL(diorama.url()).pathname.endsWith('/diorama.html')).toBe(true);
  const state = await diorama.evaluate(() => {
    const s = (window as unknown as { __diorama: { state(): { seed: number; balls: { side: number }[] } } }).__diorama.state();
    return { seed: s.seed, west: s.balls.filter((b) => b.side === 0).length, east: s.balls.filter((b) => b.side === 1).length };
  });
  expect(state.seed).toBe(battle.seed);
  expect(state.west).toBeGreaterThan(0);
  expect(state.east).toBeGreaterThan(0);
});
