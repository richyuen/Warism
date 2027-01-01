import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R406 (critic run 101, R101-N2): "Fight this battle" pressed again while the map was still rising from the
// battle just left took "where the camera was" from a camera in flight: left a second time, the map stood elsewhere
// (at 852 × 393 at a scale of 6.27 where it had been at 11.12). The second press here is made while the rise flies,
// whatever the machine's pace: the page itself waits for the flight, frame by frame, and presses in the first of it
// (ROADMAP R516: asked for from outside, the press came after the map had risen on a machine with 80 specs to run).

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
    // Left; and the battle gone from the page and the map on its way up, pressed again in that frame.
    const again = await page.evaluate(async (id) => {
      const w = window.__warsim!;
      w.hud.closeDiorama();
      const until = performance.now() + 60_000;
      while (!(w.hud.diorama.value === null && w.view!.controller.flies) && performance.now() < until) await new Promise((next) => requestAnimationFrame(next));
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

    // Another flight is not the rise: the map moved elsewhere and pressed while it flies there, "where it was" is
    // where it is at the press, not where the last battle's rise went.
    const elsewhere = { cx: before.cx - 300, cy: before.cy - 100, scale: before.scale * 3 };
    await page.evaluate((to) => window.__warsim!.view!.controller.flyTo(to), elsewhere);
    await expect.poll(flies, { timeout: 30_000 }).toBe(false);
    const pressed = await page.evaluate(async ({ to, id }) => {
      const w = window.__warsim!;
      w.view!.controller.flyTo({ cx: to.cx + 40, cy: to.cy, scale: to.scale });
      const c = w.view!.camera;
      const at = { cx: c.cx, cy: c.cy, scale: c.scale, flies: w.view!.controller.flies };
      return { at, pressed: await w.hud.fightInDiorama(id) };
    }, { to: elsewhere, id: ID });
    expect(pressed.at.flies).toBe(true);
    expect(pressed.pressed).toBe(true);
    await expect(page.getByTestId('battle-clouds')).toHaveAttribute('data-clouds', 'closed', { timeout: 120_000 });
    await page.evaluate(() => window.__warsim!.hud.closeDiorama());
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.diorama.value === null), { timeout: 30_000 }).toBe(true);
    await expect.poll(flies, { timeout: 30_000 }).toBe(false);
    const third = await camera();
    console.log(`R406 ${size.width}x${size.height}: pressed on another flight at ${pressed.at.cx.toFixed(2)}, ${pressed.at.cy.toFixed(2)} at ${pressed.at.scale.toFixed(2)}; after ${third.cx.toFixed(2)}, ${third.cy.toFixed(2)} at ${third.scale.toFixed(2)}`);
    // Somewhere on that flight's 40 cells (the worker's answer takes a moment of it), and not where the rise went.
    expect(third.cx).toBeGreaterThanOrEqual(pressed.at.cx - 0.01);
    expect(third.cx).toBeLessThanOrEqual(pressed.at.cx + 40.01);
    expect(third.cy).toBeCloseTo(pressed.at.cy, 2);
    expect(third.scale).toBeCloseTo(pressed.at.scale, 2);
  });
}
