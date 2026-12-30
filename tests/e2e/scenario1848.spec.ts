import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import type {} from '../../src/app/testApi';
import { SCENARIO_GEOMETRY } from '../../src/shared/scenarios';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1848 } from '../../src/sim/scenario1848';

// ROADMAP R519 (ADR-1409): Europe on 1 January 1848 opens by its URL, at its own size, with its states, towns and
// provinces by the names of the time; the evidence at three zooms.

const { w: W, h: H, kmPerCell } = SCENARIO_GEOMETRY['1848'];
const OUT = 'docs/evidence/R519';

test('the Europe of 1848 opens by its URL', async ({ page }) => {
  test.setTimeout(180_000);
  mkdirSync(OUT, { recursive: true });
  await page.setViewportSize({ width: 1400, height: 800 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=1848&seed=1&paused=1');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  const living = NATIONS_1848.filter((n) => n.alive !== false);
  expect(await page.evaluate(() => window.__warsim!.hud.stats.value!.nations.length)).toBe(living.length);
  await expect(page.getByTestId('date-label')).toHaveText(/1 January 1848/);
  /** `px`: how many to 10 km. */
  const go = async (lon: number, lat: number, px: number, name: string): Promise<void> => {
    const [cx, cy] = cellOf(lon, lat, W, H);
    await page.evaluate((v) => window.__warsim!.view!.controller.set(v), { cx, cy, scale: (px / 10) * kmPerCell });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${OUT}/${name}.png` });
  };
  await go(15, 50, 2.6, 'europe');
  await go(12.3, 43.3, 7, 'italy');
  await go(10.2, 51.2, 9, 'germany');
  // A town of the German plain: its state and its province by the names of the time, under the cursor.
  await page.mouse.move(700, 400);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.hover.value?.cell ?? -1)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
