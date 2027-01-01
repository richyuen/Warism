import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { SCENARIO_GEOMETRY } from '../../src/shared/scenarios';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1848 } from '../../src/sim/scenario1848';

// ROADMAP R559 (ADR-1464): a division of a state with railways is on its way by rail, its panel says so, and it is across France in a week; its nation's panel has whether its railways carry an army.

const OUT = 'docs/evidence/R559';
const { w: W, h: H } = SCENARIO_GEOMETRY['1848'];
const FRA = NATIONS_1848.findIndex((n) => n.tag === 'FRA') + 1;
const SCREENS = [
  { name: 'desk', viewport: { width: 1400, height: 800 }, touch: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, touch: true },
];

async function open(page: Page): Promise<void> {
  await page.goto('/?scenario=1848&seed=1&paused=1');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}

for (const s of SCREENS) {
  test.describe(s.name, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? { hasTouch: true, isMobile: true } : {}) });

    test('a division goes by rail once its state has railways: its panel says so, and it is across France in a week', async ({ page }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await open(page);
      const [nantes, strasbourg] = [cellOf(-1.55, 47.22, W, H), cellOf(7.6, 48.58, W, H)].map((p) => p.map(Math.floor)) as [[number, number], [number, number]];
      const id = await page.evaluate(
        async ({ n, from, to }) => {
          const { hud, sim, view } = window.__warsim!;
          sim.command({ kind: 'setSetting', key: 'aiEnabled', value: false }, true);
          const had = new Set(view!.formationsOf(n));
          sim.command({ kind: 'spawnFormation', nation: n, x: from[0] + 0.5, y: from[1] + 0.5, strength: 10_000, template: hud.templates.value.findIndex((t) => t.nameKey === 'template.line_division') }, true);
          await sim.step(1);
          for (let i = 0; i < 100 && view!.formationsOf(n).every((f) => had.has(f)); i++) await new Promise((r) => setTimeout(r, 50));
          const made = view!.formationsOf(n).find((f) => !had.has(f))!;
          sim.command({ kind: 'moveFormation', id: made, x: to[0] + 0.5, y: to[1] + 0.5, nation: n }, true);
          hud.selectFormation(made);
          return made;
        },
        { n: FRA, from: nantes, to: strasbourg },
      );
      const status = page.getByTestId('formation-status');
      await expect(status).toHaveText('On the march', { timeout: 20_000 });
      // (The panel is told anew with the next hour.)
      await page.evaluate(async (n) => {
        window.__warsim!.sim.command({ kind: 'grantTech', nation: n, tech: 'railways' }, true);
        await window.__warsim!.sim.step(1);
      }, FRA);
      await expect(status).toHaveText('On its way, by rail', { timeout: 20_000 });
      await page.screenshot({ path: `${OUT}/rail-${s.name}.png` });
      await page.evaluate(() => window.__warsim!.sim.step(24 * 8));
      await expect(status).toHaveText('Holding', { timeout: 20_000 });
      const at = await page.evaluate((f) => window.__warsim!.view!.formationPos(f), id);
      expect(Math.hypot(at![0] - strasbourg[0], at![1] - strasbourg[1])).toBeLessThan(4);
      // And its nation's panel.
      await page.getByTestId('formation-close').click();
      await page.evaluate((n) => window.__warsim!.view!.select(n), FRA);
      await page.getByTestId('tab-economy').click();
      await expect(page.getByTestId('arms-rail')).toHaveText('Carry its army', { timeout: 20_000 });
      await page.evaluate((n) => window.__warsim!.view!.select(n), NATIONS_1848.findIndex((n) => n.tag === 'RUE') + 1);
      await expect(page.getByTestId('arms-rail')).toHaveText('Too few to carry an army', { timeout: 20_000 });
      expect(errors).toEqual([]);
    });
  });
}
