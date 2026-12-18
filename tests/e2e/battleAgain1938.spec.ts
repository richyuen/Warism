import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R406 (critic run 101, R101-N2): "Fight this battle" pressed again while the map was still rising from the
// battle just left took "where the camera was" from a camera in flight: left a second time, the map stood elsewhere
// (at 852 × 393 at a scale of 6.27 where it had been at 11.12). The second press here is made while the rise flies,
// whatever the machine's pace: the test waits for the flight, not for a time.

const ID = 392;

for (const size of [{ width: 852, height: 393 }, { width: 1600, height: 900 }] as const) {
  test(`pressed again while the map rises, the map comes back to where it was, at ${size.width} × ${size.height}`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.setViewportSize(size);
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
    const camera = (): Promise<{ cx: number; cy: number; scale: number }> => page.evaluate(() => {
      const c = window.__warsim!.view!.camera;
      return { cx: c.cx, cy: c.cy, scale: c.scale };
    });
    const flies = (): Promise<boolean> => page.evaluate(() => window.__warsim!.view!.controller.flies);
    const before = await camera();

    // Pressed, and left once the map has come down and the clouds have closed over it.
    expect(await page.evaluate((id) => window.__warsim!.hud.fightInDiorama(id), ID)).toBe(true);
    await expect(page.getByTestId('battle-clouds')).toHaveAttribute('data-clouds', 'closed', { timeout: 120_000 });
    const down = await camera();
    expect(Math.abs(Math.log(down.scale / before.scale)), 'the dive went somewhere').toBeGreaterThan(0.2);
    await page.evaluate(() => window.__warsim!.hud.closeDiorama());
    // The battle is gone from the page and the map is on its way up: pressed again now.
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.diorama.value === null && window.__warsim!.view!.controller.flies), { timeout: 30_000, intervals: [5] }).toBe(true);
    const again = await page.evaluate(async (id) => {
      const w = window.__warsim!;
      const rising = w.view!.controller.flies;
      const c = w.view!.camera;
      return { rising, scale: c.scale, pressed: await w.hud.fightInDiorama(id) };
    }, ID);
    expect(again.rising, 'the second press is made while the map rises').toBe(true);
    expect(again.pressed).toBe(true);
    expect(Math.abs(Math.log(again.scale / before.scale)), 'and not yet back').toBeGreaterThan(0.02);
    await expect(page.getByTestId('battle-clouds')).toHaveAttribute('data-clouds', 'closed', { timeout: 120_000 });
    await page.evaluate(() => window.__warsim!.hud.closeDiorama());
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.diorama.value === null), { timeout: 30_000 }).toBe(true);
    await expect.poll(flies, { timeout: 30_000 }).toBe(false);
    const after = await camera();
    console.log(`R406 ${size.width}x${size.height}: before ${before.cx.toFixed(2)}, ${before.cy.toFixed(2)} at ${before.scale.toFixed(2)}; pressed again at ${again.scale.toFixed(2)}; after ${after.cx.toFixed(2)}, ${after.cy.toFixed(2)} at ${after.scale.toFixed(2)}`);
    expect(after.cx).toBeCloseTo(before.cx, 2);
    expect(after.cy).toBeCloseTo(before.cy, 2);
    expect(after.scale).toBeCloseTo(before.scale, 2);
  });
}
