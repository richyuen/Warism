import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R335 (seen at R331): on a touch screen the map acts on the finger's lift (`pointerup`), and the browser's click
// that follows the tap is sent to whatever stands at that point by then: the nation panel the tap has just opened. A tap
// on Germany where its panel puts the "At war with" chip opened France's menu. Here each button the panel puts over the
// map, at five heights or fewer, is tapped from beneath, on Germany's land: the panel opens, and nothing else happens.
// R393 (ADR-1314): the panel a tap opens on a phone is folded to its head, so its buttons are the name (which would
// unfold it) and the close: the click after the tap unfolds nothing, and a tap on the name after it unfolds the panel.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const [GER, POL] = [id('GER'), id('POL')];

for (const size of [
  { width: 393, height: 852 },
  { width: 852, height: 393 },
]) {
  test.describe(`a tap that opens a panel, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });
    test('presses nothing the panel puts under the finger; a second tap there does', async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto('/?scenario=1938&paused=1&seed=1938');
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
      const ber = await page.evaluate(async (g) => (await window.__warsim!.sim.inspect(true)).cities.find((c) => c.capitalOf === g)!, GER);
      await page.evaluate(({ g, p }) => {
        window.__warsim!.sim.command({ kind: 'setSetting', key: 'aiEnabled', value: false });
        window.__warsim!.sim.command({ kind: 'declareWar', attacker: g, defender: p });
      }, { g: GER, p: POL });
      const tick = await page.evaluate(async () => (await window.__warsim!.sim.step(1)).tick);
      await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t, tick);
      // The panel's buttons over the map, Germany's panel open as a tap on the map opens it (folded, R393): one a
      // height, five at most, from the top.
      await page.evaluate((g) => {
        const w = window.__warsim!;
        w.hud.mapTap(true);
        w.view!.select(g);
        w.hud.mapTap(false);
      }, GER);
      await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-compact', '1', { timeout: 10_000 });
      const targets = await page.evaluate(() => {
        const out: { x: number; y: number; what: string }[] = [];
        for (const b of document.querySelectorAll<HTMLElement>('[data-testid="nation-panel"] button')) {
          const r = b.getBoundingClientRect();
          const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
          if (r.width < 8 || r.height < 8 || y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue;
          if (document.elementFromPoint(x, y) !== b && !b.contains(document.elementFromPoint(x, y))) continue;
          if (out.some((o) => Math.abs(o.y - y) < 20)) continue;
          out.push({ x, y, what: b.dataset.testid ?? b.textContent ?? '' });
        }
        return out.slice(0, 5);
      });
      const tapped: string[] = [];
      let last: [number, number] | null = null;
      for (const t of targets) {
        // Germany's land under the point, the panel closed: the camera moved till the cell there is Berlin's or beside it.
        // A point the bar covers with the panel closed is no tap on the map: passed over.
        await page.evaluate(() => window.__warsim!.view!.select(0));
        await expect(page.getByTestId('nation-panel')).toHaveCount(0);
        const placed = await page.evaluate(
          ({ t, b, g }) => {
            const v = window.__warsim!.view!;
            let [cx, cy] = [b.x, b.y];
            for (let k = 0; k < 4; k++) {
              v.controller.set({ ...v.controller.cam, cx, cy, scale: 6 });
              const c = v.cellAt(t.x, t.y);
              if (!c) return false;
              cx += b.x + 0.5 - (c[0] + 0.5);
              cy += b.y + 0.5 - (c[1] + 0.5);
            }
            // A step off Berlin's dot and any counter, on Germany's land.
            for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12], [12, 12], [-12, -12]] as [number, number][]) {
              const [x, y] = [t.x + dx, t.y + dy];
              if (v.formationPick(x, y) === 0 && v.nationAt(x, y) === g && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y];
            }
            return false;
          },
          { t, b: ber, g: GER },
        );
        if (placed === false) continue;
        tapped.push(t.what);
        const [x, y] = placed as [number, number];
        last = [x, y];
        const f0 = await page.evaluate(() => window.__warsim!.view!.frames);
        await page.waitForFunction((f) => {
          window.__warsim!.view!.requestDraw();
          return window.__warsim!.view!.frames > f + 2;
        }, f0);
        const cam0 = await page.evaluate(() => ({ ...window.__warsim!.view!.controller.cam }));
        await page.touchscreen.tap(x, y);
        await expect.soft(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(GER), { timeout: 10_000 });
        await page.waitForTimeout(800);
        // Nothing pressed: no menu, the same nation and the same view.
        await expect.soft(page.getByTestId('nation-menu'), `a menu opened by the tap at ${t.what}, y ${Math.round(y)}`).toHaveCount(0);
        await expect.soft(page.getByTestId('nation-panel'), `the panel unfolded by the tap at ${t.what}`).toHaveAttribute('data-compact', '1');
        await expect.soft(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(GER));
        const cam1 = await page.evaluate(() => ({ ...window.__warsim!.view!.controller.cam }));
        expect.soft(cam1, `the view moved by the tap at ${t.what}`).toEqual(cam0);
      }
      // The name among them (it stands over the map at the top, both ways up).
      expect(tapped.length).toBeGreaterThan(0);
      expect(tapped).toContain('nation-name');
      console.log(`${size.width} × ${size.height}: tapped ${tapped.join(', ')}`);
      // The last point tapped again with the panel closed, and the name tapped at once after it (no wait): it unfolds, and
      // a chip of the whole panel tapped then: its menu.
      await page.evaluate(() => window.__warsim!.view!.select(0));
      await expect(page.getByTestId('nation-panel')).toHaveCount(0);
      await page.touchscreen.tap(last![0], last![1]);
      await page.getByTestId('nation-name').tap();
      await expect(page.getByTestId('nation-panel')).not.toHaveAttribute('data-compact', '1', { timeout: 10_000 });
      await page.getByTestId('nation-chip').first().tap();
      await expect(page.getByTestId('nation-menu')).toBeVisible({ timeout: 10_000 });
    });
  });
}
