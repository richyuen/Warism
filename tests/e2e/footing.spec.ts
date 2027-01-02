import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { id1805, id1848 } from '../helpers/risingInvariants';

// ROADMAP R589b: the player says in the Actions tab whether the army stands on a footing of peace or of war: in 1848 on a desk, in 1805 on a phone.

const OUT = 'docs/evidence/R589';
const [W, H] = [2104, 1568];
const CASES = [
  { name: 'desk', world: '1848', days: 70, viewport: { width: 1400, height: 800 }, touch: false },
  { name: 'phone', world: '1805', days: 60, viewport: { width: 390, height: 844 }, touch: true },
] as const;

for (const s of CASES) {
  test.describe(`${s.world} on a ${s.name}`, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? { hasTouch: true, isMobile: true } : {}) });

    test('the player sends the men home in a peace, and has them back in four weeks', async ({ page }) => {
      test.setTimeout(180_000);
      mkdirSync(OUT, { recursive: true });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const PRE = (s.world === '1848' ? id1848 : id1805)('PRE');
      await page.goto(`/?scenario=${s.world}&seed=1&paused=1&play=PRE`);
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
      // Twelve divisions more than its income keeps in peace; nobody else does anything.
      await page.evaluate(
        async ({ n, at }) => {
          const { hud, sim, view } = window.__warsim!;
          sim.command({ kind: 'setSetting', key: 'aiEnabled', value: false }, true);
          const template = hud.templates.value.findIndex((t) => t.nameKey === 'template.line_division');
          for (let i = 0; i < 12; i++) sim.command({ kind: 'spawnFormation', nation: n, x: at[0]! + 0.5 + (i % 4), y: at[1]! + 0.5 + Math.floor(i / 4), strength: 10_000, template }, true);
          await sim.step(1);
          view!.select(n);
        },
        { n: PRE, at: cellOf(13, 52.3, W, H).map(Math.floor) },
      );
      await page.getByTestId('tab-actions').click();
      const id = (t: string) => page.getByTestId(t);
      const note = id('act-footing-note');
      const men = (): Promise<number> => page.evaluate((n) => window.__warsim!.hud.stats.value!.nations.find((x) => x.id === n)!.men, PRE);
      await expect(id('act-footing-war')).toHaveAttribute('aria-pressed', 'true');
      await expect(note).toHaveText('All of its men are under arms.');
      const had = await men();
      await id('act-footing-peace').click();
      await expect(id('act-footing-peace')).toHaveAttribute('aria-pressed', 'true');
      await expect(id('act-footing-war')).toHaveAttribute('aria-pressed', 'false');
      await expect(note).toHaveText(/^Three months after a war the men begin to go home/);
      // (It fights nobody: they go from the first of the next month on.)
      await page.evaluate((d) => window.__warsim!.sim.step(24 * d), s.days);
      await expect(note).toHaveText(/^[\d,]+ men at home on leave\. A war has them back in four weeks\.$/, { timeout: 20_000 });
      await expect.poll(men, { timeout: 20_000 }).toBeLessThan(0.9 * had);
      await id('act-footing').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${OUT}/footing-${s.name}.png` });
      // Each of the two is whole in the panel, and high enough for a finger.
      const panel = (await id('panel-actions').boundingBox())!;
      for (const t of ['act-footing-war', 'act-footing-peace']) {
        const b = (await id(t).boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(panel.x - 1);
        expect(b.x + b.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
        if (s.touch) expect(b.height).toBeGreaterThanOrEqual(28);
      }
      await id('act-footing-war').click();
      await page.evaluate(() => window.__warsim!.sim.step(24 * 30));
      await expect(note).toHaveText('All of its men are under arms.', { timeout: 20_000 });
      await expect.poll(men, { timeout: 20_000 }).toBeGreaterThan(0.99 * had);
      expect(errors).toEqual([]);
    });
  });
}
