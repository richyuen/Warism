import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { buildLandCoverage } from '../../src/shared/landCoverage';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { assets1938, earthAsset } from '../helpers/earth';
import { FAR_SEA_DEEP, SEA_DEEP, SEA_SHALLOW } from '../../src/render/map/ground';
import { PRINTED_SEA } from '../../src/shared/printedSea';

// PLAN 1.28b: the coastline comes from the fine land mask (16384 × 8192 → 4096 × 2048 coverage),
// not the 2048 × 1024 cell grid; and the terrain map mode. Where mask and cells disagree, the
// pixel follows the mask.

const { w: W, h: H } = SIZE_1938;
const SEA = [(PRINTED_SEA >> 16) & 255, (PRINTED_SEA >> 8) & 255, PRINTED_SEA & 255];
const dist = (a: number[], b: number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

async function pixelAt(page: Page, x: number, y: number, scale: number): Promise<number[]> {
  return page.evaluate(
    ({ x, y, scale }) => {
      const v = window.__warsim!.view!;
      v.controller.set({ cx: x, cy: y, scale });
      v.draw();
      const c = document.getElementById('map') as HTMLCanvasElement;
      const gl = c.getContext('webgl2')!;
      const p = new Uint8Array(4);
      gl.readPixels(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return [p[0]!, p[1]!, p[2]!];
    },
    { x, y, scale },
  );
}

/** How many pixels within `n` of the middle of the view, at (x, y), are the ink of a coast. */
async function inkAbout(page: Page, x: number, y: number, scale: number, n: number): Promise<number> {
  return page.evaluate(
    ({ x, y, scale, n }) => {
      const v = window.__warsim!.view!;
      v.controller.set({ cx: x, cy: y, scale });
      v.draw();
      const c = document.getElementById('map') as HTMLCanvasElement;
      const gl = c.getContext('webgl2')!;
      const p = new Uint8Array(4 * (2 * n + 1) ** 2);
      gl.readPixels(Math.floor(c.width / 2) - n, Math.floor(c.height / 2) - n, 2 * n + 1, 2 * n + 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      let ink = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.max(p[i]!, p[i + 1]!, p[i + 2]!) < 110) ink++;
      return ink;
    },
    { x, y, scale, n },
  );
}

test('the fine land mask draws the coast; terrain mode shows terrain', async ({ page }, info) => {
  test.setTimeout(150_000);
  const node = new Sim({ scenario: '1938', seed: 1938, assets: assets1938(W) });
  const { terrain, owner } = node.world.cells;
  const mask = earthAsset('landmask');
  const cov = buildLandCoverage(new Uint8Array(mask), 16384, 8192, 4); // 4096 × 2048: 2 texels per cell
  // Disagreements between a coverage texel (half a cell) and its cell, sampled at the texel
  // centre, where bilinear filtering returns exactly the texel's value.
  const fineLand: [number, number][] = [];
  const fineWater: [number, number][] = [];
  for (let ty = 600; ty < 1400 && (fineLand.length < 12 || fineWater.length < 12); ty++) {
    for (let tx = 1800; tx < 2600; tx++) {
      const c = cov.data[ty * cov.w + tx]! / 255;
      const cell = Math.floor(ty / 2) * W + Math.floor(tx / 2);
      const at: [number, number] = [(tx + 0.5) / 2, (ty + 0.5) / 2];
      if (c > 0.95 && terrain[cell] === 0 && fineLand.length < 12) fineLand.push(at);
      if (c < 0.05 && terrain[cell] !== 0 && owner[cell] !== 0 && fineWater.length < 12) fineWater.push(at);
    }
  }
  expect(fineLand.length).toBeGreaterThan(5);
  expect(fineWater.length).toBeGreaterThan(5);

  await page.setViewportSize({ width: 1200, height: 700 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.view!.lastTick === 0, null, { timeout: 60_000 });
  // Flat fills (ROADMAP R91): this test tells water and land by their one colour; the shades of T0 and T1 have farShade.test.ts and seaDepth1938.
  await page.evaluate(() => void (window.__warsim!.view!.farShades = false));
  await page.waitForFunction(() => window.__warsim!.view!.hasFineCoast, null, { timeout: 60_000 });
  const sea = SEA; // the printed sea (R456, ADR-1383; the navy [0x1d, 0x35, 0x57] until then)
  // At T1 beyond the ground's band, where the sea is one colour: 800 m/px (40 px to a cell, 489
  // m/px, until PLAN 7.34a, ADR-532: there the ground's share is now 0.47, and the sea's shade by
  // its depth lightens the shallows, [33, 61, 100] by every coast).
  const t1 = await page.evaluate(() => (window.__warsim!.view!.geo.kmPerCell * 1000) / 800);
  for (const [x, y] of fineLand) expect(dist(await pixelAt(page, x, y, t1), sea), `fine land at ${x},${y}`).toBeGreaterThan(40);
  for (const [x, y] of fineWater) expect(dist(await pixelAt(page, x, y, t1), sea), `fine water at ${x},${y}`).toBeLessThan(12);

  // Terrain mode: the Sahara is desert-coloured.
  await page.evaluate(() => window.__warsim!.hud.setMapMode('terrain'));
  const [sx, sy] = cellOf(10, 24, W, H);
  expect(dist(await pixelAt(page, sx, sy, 8), [0xdc, 0xc5, 0x8a])).toBeLessThan(30);

  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/1.28') : info.outputPath();
  mkdirSync(out, { recursive: true });
  const shots: [string, string, number, number, number][] = [
    ['terrain-world', 'terrain', 30, 25, 0.75],
    ['coast-world', 'political', 30, 25, 0.75],
    ['coast-norway', 'political', 7, 61, 12],
    ['coast-greece', 'political', 23.5, 38.5, 10],
  ];
  for (const [name, mode, lon, lat, scale] of shots) {
    const [cx, cy] = cellOf(lon, lat, W, H);
    await page.evaluate(({ m, cx, cy, scale }) => {
      window.__warsim!.hud.setMapMode(m as 'political');
      window.__warsim!.view!.controller.set({ cx, cy, scale });
    }, { m: mode, cx, cy, scale });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
  }
});

// Review after PLAN 1.31: fully zoomed out, the map is shorter than the viewport and bands of
// off-map rows show above and below it. They are plain sea; clamped land coverage used to
// stretch the polar rows into grey vertical stripes there.
test('off-map rows above and below the map render as sea, without stripes', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.view!.hasFineCoast, null, { timeout: 60_000 });
  const bands = await page.evaluate(
    ({ W, H }) => {
      const v = window.__warsim!.view!;
      v.controller.set({ cx: W / 2, cy: H / 2, scale: 0.01 }); // clamped to the minimum zoom
      v.draw();
      const c = document.getElementById('map') as HTMLCanvasElement;
      const mapPx = H * v.controller.cam.scale * (c.width / c.clientWidth);
      const gap = (c.height - mapPx) / 2; // device px of off-map band at top and bottom
      const gl = c.getContext('webgl2')!;
      const p = new Uint8Array(4);
      const row = (y: number): number[][] => {
        const out: number[][] = [];
        for (let i = 1; i < 60; i++) {
          gl.readPixels(Math.floor((c.width * i) / 60), Math.floor(y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
          out.push([p[0]!, p[1]!, p[2]!]);
        }
        return out;
      };
      return { gap, rows: [row(gap / 2), row(c.height - gap / 2)] };
    },
    { W, H },
  );
  expect(bands.gap).toBeGreaterThan(8); // the bands exist at this viewport
  for (const pixels of bands.rows) {
    const sea = pixels[0]!;
    for (const p of pixels) expect(Math.hypot(p[0]! - sea[0]!, p[1]! - sea[1]!, p[2]! - sea[2]!), `${p} vs ${sea}`).toBeLessThan(6);
    // The printed sea, flat or at the deep's shade (R214), not grey land (R456, ADR-1383: on the navy, blue by 20 over
    // its red).
    expect(Math.min(dist(sea, SEA), dist(sea, SEA.map((c) => c * FAR_SEA_DEEP))), `${sea}: the printed sea`).toBeLessThan(8);
  }
});

// PLAN 2.15e2b (ADR-105): eight atolls of the 1938 start are land cells of the game that the
// fine mask had no pixel for. The map drew open sea there at every zoom, and whatever stood in
// the cell stood in it. The world gives each an islet, in the mask the coasts are drawn from.
test('an atoll smaller than a pixel of the mask is land in the picture, zoomed out and zoomed in', async ({ page }, info) => {
  // 1.4 to 1.5 min alone in a container's software rasteriser; over 2.5 beside five other specs.
  test.setTimeout(300_000);
  const atolls: [string, number, number][] = [
    ['Pitcairn', 283, 742], ['Ralik Chain', 1985, 553], ['Johnston', 59, 501], ['Chagos', 1432, 627],
    ['Tuvalu', 2047, 650], ['Coral Sea Islands', 1868, 698], ['Clipperton', 402, 538], ['Ashmore and Cartier', 1727, 668],
  ];
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.view!.lastTick === 0, null, { timeout: 60_000 });
  await page.waitForFunction(() => window.__warsim!.view!.hasFineCoast && window.__warsim!.view!.coast !== null, null, { timeout: 60_000 });
  const sea = SEA; // the printed sea (R456, ADR-1383; the navy [0x1d, 0x35, 0x57] until then)
  // The measure itself: on open sea the sea's colour, and no ink.
  for (const [x, y] of [[120, 700], [330, 640], [1500, 760]] as const) {
    expect(dist(await pixelAt(page, x + 0.5, y + 0.5, 40), sea), `the open sea at ${x}, ${y}`).toBeLessThan(24);
    expect(await inkAbout(page, x + 0.5, y + 0.5, 40, 32), `ink on the open sea at ${x}, ${y}`).toBe(0);
  }
  for (const [name, cx, cy] of atolls) {
    // 40 px to a cell: the coverage's coast (T1): another colour than the sea, twice as far from it as the sea itself varies,
    // and the ink of a coast about it. (R482: "over 40 from the sea", as on the navy: Japan's cream is 33 from the printed sea
    // once the land's shades are in, 43 before, and the printed sea's own shallows are up to 47.)
    expect(dist(await pixelAt(page, cx + 0.5, cy + 0.5, 40), sea), `${name} at 40 px to a cell`).toBeGreaterThan(24);
    const ink = await inkAbout(page, cx + 0.5, cy + 0.5, 40, 32);
    console.log(`${name}: ${ink} px of its coast's ink at 40 px to a cell`);
    expect(ink, `the ink of ${name}'s coast`).toBeGreaterThan(40);
    // 400 and 1,600: the mask's (T2, T3), the ground's colours.
    for (const scale of [400, 1600]) expect(dist(await pixelAt(page, cx + 0.5, cy + 0.5, scale), sea), `${name} at ${scale} px to a cell`).toBeGreaterThan(40);
    // And as far as it goes: the coast's finer bits (R515) are the file's, which knows of no islet; there its own pixels count. A quarter of one within its shore.
    for (const y of [0.25 / 8, 1 - 0.25 / 8]) expect(dist(await pixelAt(page, cx + 4.5 / 8, cy + y, 400), sea), `${name} by its shore, ${y}`).toBeGreaterThan(40);
    // And the sea is still there: two cells to the west (at T2 the sea's colour by its depth, PLAN 4.7f).
    const west = await pixelAt(page, cx - 1.5, cy + 0.5, 400);
    const k = Math.min(SEA_SHALLOW, Math.max(SEA_DEEP, (west[0]! + west[1]! + west[2]!) / (sea[0]! + sea[1]! + sea[2]!)));
    expect(dist(west, sea.map((c) => c * k)), `the sea west of ${name}`).toBeLessThan(12);
  }
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/2.15') : info.outputPath();
  mkdirSync(out, { recursive: true });
  for (const [name, scale] of [['atoll-clipperton-t1', 40], ['atoll-clipperton-t2', 250]] as const) {
    await page.evaluate(({ scale }) => window.__warsim!.view!.controller.set({ cx: 402.5, cy: 538.5, scale }), { scale });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
  }
});
