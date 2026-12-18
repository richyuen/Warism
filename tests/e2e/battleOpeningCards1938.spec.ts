import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R405 (critic run 101, R101-N1): on a phone held upright a big battle from the game opened with the enemy's
// line under the title and the two sides' cards: at 393 × 659 9 of 36 of the enemy's balls where a player could see
// them, though 35 of 36 stood inside the band `battleOpening1938.spec.ts` counts (which knows nothing of the cards).
// Here a ball is seen only where the field itself is on top at its point: not under a card, a bar or a button.

const ID = 392;
type Ball = { id: number; side: number; out: boolean };
type Hook = { state(): { balls: Ball[]; camera: { distance: number }; tookOver: unknown }; screenOf(w: { ball: number }): [number, number] };
type Frame = { __diorama?: Hook };

for (const size of [{ width: 393, height: 659 }, { width: 393, height: 852 }] as const) {
  test(`upright, a big battle opens with the enemy's line clear of the cards, at ${size.width} × ${size.height}`, async ({ page }) => {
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
    await page.getByTestId('formation-diorama').click();
    await expect.poll(() => page.frames().some((f) => f.url().includes('diorama.html')), { timeout: 120_000 }).toBe(true);
    const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
    await inner.waitForFunction(() => Boolean((window as unknown as Frame).__diorama?.state().tookOver), null, { timeout: 120_000 });
    await expect(page.getByTestId('battle-overlay')).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
    // Until the camera stands: the distance as it was a second before, three times running.
    let before = -1;
    let still = 0;
    await expect.poll(async () => {
      const d = await inner.evaluate(() => (window as unknown as Frame).__diorama!.state().camera.distance);
      still = Math.abs(d - before) <= 0.01 ? still + 1 : 0;
      before = d;
      return still;
    }, { timeout: 60_000, intervals: [1000] }).toBeGreaterThanOrEqual(3);
    const seen = await inner.evaluate(() => {
      const d = (window as unknown as Frame).__diorama!;
      const s = d.state();
      const canvas = document.querySelector('canvas');
      const count = (side: number): { clear: number; of: number; widest: number } => {
        const of = s.balls.filter((b) => b.side === side && !b.out);
        const at = of.map((b) => d.screenOf({ ball: b.id }));
        return { clear: at.filter(([x, y]) => document.elementFromPoint(x, y) === canvas).length, of: of.length, widest: Math.max(...at.map(([x]) => x)) - Math.min(...at.map(([x]) => x)) };
      };
      const top = document.querySelector('#hud .top')!.getBoundingClientRect();
      return { mine: count(0), enemy: count(1), distance: s.camera.distance, top: top.bottom };
    });
    console.log(`R405 ${size.width}x${size.height}: the camera stands ${seen.distance.toFixed(1)} off; clear of the page's cards ${seen.mine.clear}/${seen.mine.of} of the player's and ${seen.enemy.clear}/${seen.enemy.of} of the enemy's; the cards end ${Math.round(seen.top)} px down`);
    expect(seen.mine.clear, 'the player\'s line clear').toBe(seen.mine.of);
    expect(seen.enemy.clear, 'most of the enemy\'s line clear').toBeGreaterThan(seen.enemy.of * 0.8);
  });
}
