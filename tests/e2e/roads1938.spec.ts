import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { lookAt, open1938 } from './mapView';

// ROADMAP R440c (ADR-1368): close in, roads run between neighbouring towns; the picture's alone.

const { w: W, h: H } = SIZE_1938;
const [BX, BY] = cellOf(13.4, 52.52, W, H); // Berlin

test('roads between towns are drawn with the ground, and not far out; they change the overlay and nothing of the world', async ({ page }, info) => {
  test.setTimeout(180_000);
  await open1938(page);
  await page.waitForFunction(() => window.__warsim!.view!.coast !== null, null, { timeout: 60_000 });
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R440') : info.outputPath();
  mkdirSync(out, { recursive: true });
  const before = process.env['BEFORE'] ? 'before-' : '';
  const hash = await page.evaluate(() => window.__warsim!.sim.hash());

  const count = await page.evaluate(() => window.__warsim!.view!.roadCount);
  console.log(`${count} roads between the 1938 world's towns`);
  expect(count).toBeGreaterThan(3000);

  /** The overlay's pixels that differ with the roads and without them. */
  const changed = (): Promise<{ drawn: number; changed: number }> => page.evaluate(() => {
    const v = window.__warsim!.view!;
    // Every 2D canvas of the page (the roads are on the one of the names and the cities).
    const read = (on: boolean): Uint8ClampedArray[] => {
      v.roads = on;
      v.draw(performance.now() + 1e6);
      const out: Uint8ClampedArray[] = [];
      for (const c of document.querySelectorAll('canvas')) {
        if (c.id === 'map' || c.width === 0 || c.height === 0) continue;
        const g = c.getContext('2d');
        if (g) out.push(g.getImageData(0, 0, c.width, c.height).data);
      }
      return out;
    };
    const off = read(false);
    const on = read(true);
    let n = 0;
    on.forEach((px, k) => {
      const was = off[k]!;
      for (let i = 0; i < px.length; i += 4) if (px[i] !== was[i] || px[i + 1] !== was[i + 1] || px[i + 2] !== was[i + 2] || px[i + 3] !== was[i + 3]) n++;
    });
    return { drawn: v.roadsDrawn, changed: n };
  });

  for (const m of [400, 125]) {
    await lookAt(page, BX, BY, m);
    const r = await changed();
    console.log(`Berlin at ${m} m/px: ${r.drawn} roads in the view, ${r.changed} pixels of the overlay theirs`);
    await page.screenshot({ path: path.join(out, `${before}roads-berlin-${m}m.png`) });
    expect(r.drawn, `${m} m/px: roads in the view`).toBeGreaterThan(0);
    expect(r.changed, `${m} m/px: and seen`).toBeGreaterThan(1000);
  }
  await lookAt(page, BX, BY, 1000);
  const far = await changed();
  expect(far.drawn, 'none at 1000 m/px').toBe(0);
  expect(await page.evaluate(() => window.__warsim!.sim.hash()), 'the world is as it was').toEqual(hash);
});
