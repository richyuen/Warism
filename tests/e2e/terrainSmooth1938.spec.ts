import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { lookAt, open1938 } from './mapView';

// ROADMAP R444 (ADR-1371): the Terrain mode's colours were the four nearest cells' blended in straight lines, which
// creases along the lines through the cells' middles: squares. They are the sixteen cells' by the cubic B-spline
// the borders use, which has no crease.
//
// A crease is read as a second difference: along a row, how far a pixel is from the mean of its two neighbours.
// In a blend of straight lines it is large on the lines through the cells' middles and nought between; in the
// spline's it is small everywhere.

const { w: W, h: H } = SIZE_1938;
const [EX, EY] = cellOf(22.0, 47.0, W, H); // the Carpathians and the plains round them: no sea in the view

test('the Terrain mode has no creases along the cells’ lines', async ({ page }, info) => {
  test.setTimeout(180_000);
  await open1938(page);
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R444') : info.outputPath();
  mkdirSync(out, { recursive: true });
  const before = process.env['BEFORE'] ? 'before-' : '';
  await page.evaluate(() => window.__warsim!.hud.setMapMode('terrain'));
  // 1250 m/px: 16 px a cell, the far map (no ground, no fine coast's noise).
  await lookAt(page, EX, EY, 1250);
  const r = await page.evaluate(() => {
    const v = window.__warsim!.view!;
    v.instances = false;
    v.sprites = false;
    v.draw(performance.now() + 1e6);
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const px = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    v.instances = true;
    v.sprites = true;
    let creased = 0;
    let n = 0;
    const colours = new Set<number>();
    for (let y = 0; y < c.height; y++) {
      for (let x = 1; x < c.width - 1; x++) {
        const i = (y * c.width + x) * 4;
        let d = 0;
        for (let k = 0; k < 3; k++) d += Math.abs(px[i - 4 + k]! + px[i + 4 + k]! - 2 * px[i + k]!);
        n++;
        if (d >= 6) creased++;
        colours.add((px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!);
      }
    }
    return { creased: creased / n, colours: colours.size };
  });
  console.log(`the Terrain mode at 16 px a cell: ${(r.creased * 100).toFixed(2)}% of the pixels creased; ${r.colours} colours in the view`);
  await page.screenshot({ path: path.join(out, `${before}terrain-16px.png`) });
  await lookAt(page, EX, EY, 4000);
  await page.screenshot({ path: path.join(out, `${before}terrain-5px.png`) });
  await page.evaluate(() => window.__warsim!.hud.setMapMode('political'));
  if (before) return;
  // The terrain is told: many colours between the classes'.
  expect(r.colours).toBeGreaterThan(500);
  // The borders' lines and the towns' dots are creases too, in both pictures: 2.14 % of the view with the spline,
  // 3.11 % with the blend of straight lines, whose own creases were the rest.
  expect(r.creased, 'pixels on a crease').toBeLessThan(0.026);
});
