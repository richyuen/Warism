import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';
import en from '../../src/ui/i18n/en.json' with { type: 'json' };

// ROADMAP R513: a puppet with more men under arms and more income than its overlord goes free in some years and is less loyal; its panel says so, and the panel of any other puppet does not.
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

test('the panel of a puppet that has outgrown its overlord says what that does to it', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  const [GER, LIT, ALB] = ['GER', 'LIT', 'ALB'].map(id) as [number, number, number];
  // God makes Germany Lithuania's; an hour later both have their month's income.
  await page.evaluate(([l, g]) => window.__warsim!.sim.command({ kind: 'createPuppet', overlord: l!, subject: g!, autonomy: 40 }, true), [LIT, GER]);
  await page.evaluate(() => window.__warsim!.sim.step(2));
  const at = await page.evaluate(() => window.__warsim!.view!.lastTick ?? 0);
  await page.waitForFunction((n) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= n, at);
  const outgrown = (n: number): Promise<boolean | undefined> => page.evaluate((k) => window.__warsim!.hud.stats.value!.nations.find((x) => x.id === k)!.outgrown, n);
  await expect.poll(() => outgrown(GER)).toBe(true);
  expect(await outgrown(ALB)).toBeUndefined();

  await page.evaluate((n) => window.__warsim!.view!.select(n), GER);
  await expect(page.getByTestId('panel-outgrown')).toHaveText(en['panel.outgrown']);
  await page.getByTestId('panel-outgrown').scrollIntoViewIfNeeded();
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R513') : info.outputPath();
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, 'outgrown.png') });

  await page.evaluate((n) => window.__warsim!.view!.select(n), ALB);
  await expect(page.getByTestId('panel-outgrown')).toHaveCount(0);
});
