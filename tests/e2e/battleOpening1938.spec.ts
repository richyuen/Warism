import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R404 (critic run 100, R100-N5: "the diorama opens on the player's line with the enemy out of view"; ADR-1310
// left "an opening that shows both deployments before it settles" to the user, who took it, ADR-1320). The page of its
// own opens from where the whole field is in view. A battle from the game's map took over looking down on the
// player's line: at a desk 23 of the enemy's 35 units in view at the first frame and none half a second later. Now it
// takes over looking down on the middle of the two armies where that shows more of them, and looks at its home before
// it is close. It goes no farther off for it (R395, `battleHandover1938.spec.ts`).

/** The battle of formation 392 on seed 5381 after 21 days (34 against 35); and critic run 101's at 734 × 343: one division against five (seed 97405, 25 days). */
const OURS = { seed: 5381, days: 21, id: 392, with: '' };
const LOPSIDED = { seed: 97405, days: 25, id: 377, with: '&heroes=on' };
type Ball = { id: number; side: number; out: boolean };
type Hook = { state(): { balls: Ball[]; camera: { distance: number }; tookOver: unknown }; screenOf(w: { ball: number }): [number, number] };
type Sample = { distance: number; mine: number; enemy: number; ofMine: number; ofEnemy: number };
type Frame = { __diorama?: Hook; __opening?: Sample[] };

for (const { battle, ...size } of [{ width: 1600, height: 900, battle: OURS }, { width: 852, height: 393, battle: OURS }, { width: 734, height: 343, battle: OURS }, { width: 734, height: 343, battle: LOPSIDED }, { width: 393, height: 852, battle: OURS }] as const) {
  const ID = battle.id;
  test(`a battle from the map opens on both armies before it settles behind the player's, at ${size.width} × ${size.height}${battle === LOPSIDED ? ', one division against five' : ''}`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.addInitScript(() => localStorage.setItem('warsim.unitLook', 'balls'));
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`/?scenario=1938&paused=1&seed=${battle.seed}${battle.with}`);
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
    }, battle.days * 24);
    const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
    await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
    await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
    await page.getByTestId('formation-diorama').click();
    await expect.poll(() => page.frames().some((f) => f.url().includes('diorama.html')), { timeout: 120_000 }).toBe(true);
    const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
    await inner.waitForFunction(() => Boolean((window as unknown as Frame).__diorama), null, { timeout: 120_000 });
    // Every frame from the takeover: how far off the camera is, and how many of each side are in view between the bars.
    await inner.evaluate(({ w, h }) => {
      const win = window as unknown as Frame;
      const samples: Sample[] = (win.__opening = []);
      const frame = (): void => {
        const d = win.__diorama!;
        const s = d.state();
        if (s.tookOver) {
          const count = (side: number): [number, number] => {
            const of = s.balls.filter((b) => b.side === side && !b.out);
            return [of.filter((b) => {
              const [x, y] = d.screenOf({ ball: b.id });
              return x >= 0 && x <= w && y >= 60 && y <= h - 100;
            }).length, of.length];
          };
          const [mine, ofMine] = count(0);
          const [enemy, ofEnemy] = count(1);
          samples.push({ distance: s.camera.distance, mine, enemy, ofMine, ofEnemy });
        }
        if (samples.length < 2 || Math.abs(samples[samples.length - 1]!.distance - samples[samples.length - 30 < 0 ? 0 : samples.length - 30]!.distance) > 0.01 || samples.length < 40) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }, { w: size.width, h: size.height });
    await expect(page.getByTestId('battle-overlay')).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
    // Until the camera stands: thirty frames with the distance as it was.
    await expect.poll(() => inner.evaluate(() => {
      const s = (window as unknown as Frame).__opening!;
      return s.length >= 40 && Math.abs(s[s.length - 1]!.distance - s[s.length - 30]!.distance) <= 0.01;
    }), { timeout: 60_000 }).toBe(true);
    const samples = await inner.evaluate(() => (window as unknown as Frame).__opening!);
    const first = samples[0]!;
    const last = samples[samples.length - 1]!;
    console.log(`R404 ${size.width}x${size.height}: takes over ${first.distance.toFixed(1)} off with ${first.mine}/${first.ofMine} of the player's and ${first.enemy}/${first.ofEnemy} of the enemy's in view; settles ${last.distance.toFixed(1)} off with ${last.mine}/${last.ofMine} and ${last.enemy}/${last.ofEnemy}`);
    // Never farther off than where it took over (R395).
    for (let i = 1; i < samples.length; i++) expect(samples[i]!.distance, `frame ${i}`).toBeLessThanOrEqual(samples[i - 1]!.distance + 0.01);
    // It settles with the player's line whole (R389).
    expect(last.mine).toBe(last.ofMine);
    // The enemy's line is seen on the way: whole where the takeover is far enough off for both (a desk), and while the
    // camera has come under a tenth of its way; most of it on a phone held sideways, where a ball as wide as the map's
    // leaves no room for both; upright the home view itself has both.
    const early = samples.filter((s) => Math.log(first.distance / s.distance) <= 0.1 * Math.log(first.distance / last.distance));
    if (size.width === 1600) {
      for (const s of early) {
        expect(s.enemy, 'the enemy whole as it takes over').toBe(s.ofEnemy);
        expect(s.mine, 'the player\'s whole as it takes over').toBe(s.ofMine);
      }
    } else if (size.width > size.height) {
      expect(first.enemy, 'most of the enemy as it takes over').toBeGreaterThan(first.ofEnemy * 0.6);
      // One division among five (R409; critic run 101: 7 of 30 of the enemy's at the first frame): from as close as
      // the map's balls are wide a view 343 px high shows a strip a dozen units deep, and the two lines are farther
      // apart. It takes over on the enemy's, and the player's is whole where it settles (above).
      if (battle !== LOPSIDED) expect(first.mine, 'and most of the player\'s').toBeGreaterThan(first.ofMine * 0.6);
    } else expect(last.enemy, 'upright, the home view has the enemy too').toBe(last.ofEnemy);
  });
}
