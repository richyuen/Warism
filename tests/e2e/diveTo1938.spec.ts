import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R394 (the user, after release-2026-12-17: "it seems to move the camera to the northeast of the formation
// before zooming in"): "Fight this battle" brings the map down to the battle while the diorama loads. It went to the
// battle's cell, the middle of one side's men, up to 1.5 cells from the formation pressed (seed 5381, day 21); the
// closest view of a phone is 0.02 cells wide. Now to the formation: when the diorama is shown, the formation's block
// is inside the view, upright on a phone and at a desk. Formation 392 stands 1.3 cells from its battle's cell.

const ID = 392;

for (const size of [{ width: 393, height: 852 }, { width: 1600, height: 900 }] as const) {
  test(`"Fight this battle" at ${size.width} × ${size.height}: the map comes down onto the formation pressed`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize(size);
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
    const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
    await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
    await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
    const block = await page.evaluate(() => ({ x: window.__warsim!.hud.formationInfo.value!.x, y: window.__warsim!.hud.formationInfo.value!.y }));
    const cell = await page.evaluate((id) => window.__warsim!.sim.gameBattle(id), ID);
    expect(cell, 'formation 392 in a land battle').not.toBeNull();
    const apart = Math.hypot(cell!.x + 0.5 - block.x, cell!.y + 0.5 - block.y);
    expect(apart, "the battle's cell apart from the formation (the case)").toBeGreaterThan(0.5);
    await page.getByTestId('formation-diorama').click();
    await expect(page.getByTestId('battle-overlay')).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
    // The map all the way down (the overlay may show a little before it is, on a loaded machine).
    await expect.poll(() => page.evaluate(() => window.__warsim!.view!.camera.scale), { timeout: 15_000 }).toBeGreaterThan(1000);
    await page.waitForTimeout(1500);
    const cam = await page.evaluate(() => ({ ...window.__warsim!.view!.camera }));
    const sx = size.width / 2 + (block.x - cam.cx) * cam.scale;
    const sy = size.height / 2 + (block.y - cam.cy) * cam.scale;
    console.log(`R394 ${size.width}x${size.height}: battle's cell ${apart.toFixed(2)} cells off the block; the block at ${sx.toFixed(0)}, ${sy.toFixed(0)} px of the view, scale ${cam.scale.toFixed(0)}`);
    expect(sx, "the formation's block inside the view, across").toBeGreaterThanOrEqual(0);
    expect(sx).toBeLessThanOrEqual(size.width);
    expect(sy, "the formation's block inside the view, down").toBeGreaterThanOrEqual(0);
    expect(sy).toBeLessThanOrEqual(size.height);
  });
}
