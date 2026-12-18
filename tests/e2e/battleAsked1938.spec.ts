import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R407 (critic run 101, R101-N3): in a running game "Fight this battle" said "Preparing the battle…" only when
// the worker had told the battle, up to 0.4 s after the press (the worker was in its hour). The words are the press's.
// The worker's answer is held here until the page has been read: an order of things, no bar on the clock.

const ID = 392;
type Held = { __release?: () => void };

test('"Fight this battle" says it is preparing before the worker has told the battle', async ({ page }) => {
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
  const button = page.getByTestId('formation-diorama');
  await expect(button).toContainText('Fight this battle');

  // The worker's answer to "which battle?" waits for the test's word.
  await page.evaluate(() => {
    const sim = window.__warsim!.sim;
    const ask = sim.gameBattle.bind(sim);
    const held = new Promise<void>((go) => ((window as unknown as Held).__release = go));
    sim.gameBattle = async (id: number) => {
      const battle = await ask(id);
      await held;
      return battle;
    };
  });
  await button.click();
  await expect(button).toContainText('Preparing the battle');
  await expect(button).toHaveAttribute('aria-busy', 'true');
  expect(await page.evaluate(() => window.__warsim!.hud.diorama.value), 'the battle not told yet').toBeNull();
  // A second press meanwhile asks nothing more.
  expect(await page.evaluate((id) => window.__warsim!.hud.fightInDiorama(id), ID)).toBe(false);
  await page.evaluate(() => (window as unknown as Held).__release!());
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.diorama.value !== null)).toBe(true);
  await expect(button).toContainText('Preparing the battle');
  // Left, the button is the press's again.
  await page.evaluate(() => window.__warsim!.hud.closeDiorama());
  await expect(button).toContainText('Fight this battle', { timeout: 30_000 });
});
