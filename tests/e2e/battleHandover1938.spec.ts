import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R395 (the user: "it zooms in really close to the countryball sprites on the main map so they're really big,
// and then it switches to diorama and goes back to a large height again and zooms in"). The map went to 1 m per pixel,
// a ball some 450 px wide, and the diorama opened with one 2 to 4 px wide. Now the map stops, and the diorama takes
// over, where a ball is as wide in both; the diorama comes down from there and never goes back out; the enemy is on the
// same side in both; left, it goes up to the same view and the map to where it was. From the whole world; from a zoom
// between, where the map stays; and from as close as the map goes ("what happens when the map camera is already zoomed
// in all the way?"), where the map goes back out to the diorama's own view once.

const ID = 392;
type Over = { tookOver: { bearing: number; ballPx: number } | null; camera: { distance: number } };
type Frame = { __diorama?: { ready: boolean; state(): Over } };

for (const size of [{ width: 393, height: 852, between: 8 }, { width: 1600, height: 900, between: 20 }] as const) {
  test(`the map hands a battle over to the diorama at the same size, from any zoom, at ${size.width} × ${size.height}`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.addInitScript(() => localStorage.setItem('warsim.unitLook', 'balls'));
    await page.setViewportSize({ width: size.width, height: size.height });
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
    const overlay = page.getByTestId('battle-overlay');
    for (const start of ['far', 'between', 'close'] as const) {
      const from = await page.evaluate(
        ({ start, between }) => {
          const { view, hud } = window.__warsim!;
          const f = hud.formationInfo.value!;
          const scale = start === 'close' ? Infinity : (view!.camera.scale / view!.ballPx) * between;
          if (start !== 'far') view!.controller.set({ cx: f.x, cy: f.y, scale });
          return { scale: view!.controller.cam.scale, ball: view!.ballPx };
        },
        { start, between: size.between },
      );
      await page.getByTestId('formation-diorama').click();
      await expect(overlay).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
      const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
      await inner.waitForFunction(() => Boolean((window as unknown as Frame).__diorama?.state().tookOver), null, { timeout: 30_000 });
      const over = (await inner.evaluate(() => (window as unknown as Frame).__diorama!.state().tookOver))!;
      const map = await page.evaluate(() => {
        const { view, hud } = window.__warsim!;
        const b = hud.diorama.value!.battle as { facing?: [number, number] };
        return { ball: view!.ballPx, elements: view!.elementCount, facing: b.facing! };
      });
      console.log(`R395 ${size.width}x${size.height} ${start}: from a ball of ${from.ball.toFixed(1)} px the map stops at ${map.ball.toFixed(1)} px, the diorama takes over at ${over.ballPx.toFixed(1)} px`);
      expect(Math.abs(Math.log(over.ballPx / map.ball)), `${start}: a ball's width in the two views`).toBeLessThan(0.15);
      expect(map.elements, `${start}: the map draws its balls, not one figure a formation`).toBeGreaterThan(0);
      // The map moves one way: down from afar, back out from close by; from between it stays but for a slow closing in.
      if (start === 'far') expect(map.ball).toBeGreaterThan(from.ball);
      if (start === 'close') expect(map.ball).toBeLessThan(from.ball);
      if (start === 'between') {
        expect(map.ball / from.ball).toBeGreaterThan(0.95);
        expect(map.ball / from.ball).toBeLessThan(1.55);
      }
      // The field's east, the enemy's side, points on the page as the way to the enemy does on the map: right, and down.
      const way = Math.hypot(map.facing[0], map.facing[1]);
      expect(way, 'the two sides apart on the map (the case)').toBeGreaterThan(0);
      expect(Math.cos(over.bearing) * (map.facing[0] / way) + Math.sin(over.bearing) * (map.facing[1] / way), `${start}: the enemy on the same side`).toBeGreaterThan(0.99);
      // From there it only comes closer.
      const seen = await inner.evaluate(async () => {
        const d = (window as unknown as Frame).__diorama!;
        const out: number[] = [];
        for (let i = 0; i < 40; i++) {
          out.push(d.state().camera.distance);
          await new Promise((r) => setTimeout(r, 60));
        }
        return out;
      });
      const back = Math.max(...seen.slice(1).map((v, i) => v / seen[i]!));
      expect(back, `${start}: the diorama goes no farther off again`).toBeLessThan(1.01);
      // Left: the map is back where it was.
      await page.getByTestId('battle-overlay-leave').click();
      await expect(overlay).toHaveCount(0);
      await expect.poll(async () => Math.abs((await page.evaluate(() => window.__warsim!.view!.camera.scale)) / from.scale - 1), { timeout: 15_000 }).toBeLessThan(0.01);
    }
  });
}
