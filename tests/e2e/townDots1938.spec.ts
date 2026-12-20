import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { open1938 } from './mapView';
import { settle } from './settle';

// ROADMAP R446 (ADR-1372): at 16 px a cell Germany was some thirty white dots and nine names. A dot whose name is
// not drawn is smaller and fainter than one whose name is, and has its name under the pointer.

const { w: W, h: H } = SIZE_1938;
const [GX, GY] = cellOf(10.5, 51.0, W, H);

test('a town’s dot without its name is smaller and fainter than one with, and is named under the pointer', async ({ page }, info) => {
  test.setTimeout(180_000);
  await open1938(page);
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R446') : info.outputPath();
  mkdirSync(out, { recursive: true });
  await page.evaluate(({ cx, cy }) => window.__warsim!.view!.controller.set({ cx, cy, scale: 16 }), { cx: GX, cy: GY });
  await settle(page);
  const dots = await page.evaluate(() => {
    const v = window.__warsim!.view!;
    v.draw(performance.now() + 1e6);
    return v.cityLabels.lastPlaced.filter((l) => !l.ghost && l.dotAlpha > 0.99 && l.sx > 0 && l.sy > 60 && l.sx < 1400 && l.sy < 700).map((l) => {
      const c = v.cityLabels.city(l.index);
      return { name: c.name, capital: c.capital, size: c.size, named: l.nameAlpha > 0.99, bare: l.nameAlpha < 0.01, r: l.drawnR!, alpha: l.drawnAlpha!, full: l.dotR, sx: l.sx, sy: l.sy };
    });
  });
  const named = dots.filter((d) => d.named);
  const bare = dots.filter((d) => d.bare && !d.capital);
  console.log(`Germany at 16 px a cell: ${named.length} dots with their names, ${bare.length} without`);
  await page.screenshot({ path: path.join(out, 'town-dots-16px.png') });
  expect(named.length).toBeGreaterThan(5);
  expect(bare.length).toBeGreaterThan(5);
  for (const d of named) {
    expect(d.r, d.name).toBeCloseTo(d.full, 6);
    expect(d.alpha, d.name).toBeCloseTo(1, 6);
  }
  for (const d of bare) {
    expect(d.r, d.name).toBeLessThan(d.full * 0.75);
    expect(d.alpha, d.name).toBeLessThan(0.6);
  }
  // A town of one size without its name against one with: smaller.
  const pair = bare.map((b) => [b, named.find((n) => n.size === b.size && !n.capital)] as const).find(([, n]) => n);
  if (pair) expect(pair[0].r).toBeLessThan(pair[1]!.r);
  // Its name under the pointer, on the dot and a pixel off its drawn edge.
  const one = bare.find((d) => d.sx > 100 && d.sx < 1000 && d.sy > 150 && d.sy < 600)!;
  await page.mouse.move(one.sx + one.r + 1, one.sy);
  await expect(page.getByTestId('tooltip-city')).toContainText(one.name);
});
