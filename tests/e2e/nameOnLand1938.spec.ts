import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { settle } from './settle';

// ROADMAP R465 (ADR-1391; the user: "Norway looks drawn on the wrong place?"): "NORWAY" lay across Sweden.

const out = path.resolve(import.meta.dirname, '../../docs/evidence/R465');
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

for (const [w, h, mPerPx] of [[1280, 800, 3400], [390, 844, 5000]] as const) {
  test(`Norway's name is on Norway and Sweden's on Sweden, at ${w} × ${h}`, async ({ page }) => {
    test.setTimeout(120_000);
    mkdirSync(out, { recursive: true });
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
    const [x, y] = cellOf(16, 65, SIZE_1938.w, SIZE_1938.h);
    await page.evaluate(({ x, y, m }) => {
      const v = window.__warsim!.view!;
      v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / m });
    }, { x, y, m: mPerPx });
    await settle(page);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(out, `scandinavia-${w}.png`) });
    const names = await page.evaluate(() => window.__warsim!.view!.nationLabels.filter((l) => l.alpha > 0.5).map((l) => ({ id: l.id, text: l.text, px: l.fontPx, at: l.glyphs.map((g) => [g.x, g.y]) })));
    console.log(names.map((n) => `${n.text} ${n.px.toFixed(0)}px`).join(', '));
    for (const tag of ['NOR', 'SWE']) {
      const name = names.find((n) => n.id === id(tag));
      expect(name, `${tag}'s name is shown`).toBeTruthy();
      const under = await page.evaluate((at) => at.map(([gx, gy]) => window.__warsim!.view!.nationAt(gx!, gy!)), name!.at);
      console.log(`${tag}: its letters stand on ${under.join(' ')}`);
      expect(under.filter((n) => n !== 0 && n !== id(tag)).length, `${tag}: letters on another's land`).toBeLessThanOrEqual(1);
    }
  });
}
