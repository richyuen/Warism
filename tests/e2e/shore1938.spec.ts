import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { PRINTED_SEA } from '../../src/shared/printedSea';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { lookAt, open1938 } from './mapView';

// ROADMAP R438 (ADR-1365) and R439 (ADR-1366): the drawn coast is the cubic spline of the fine mask held to what the
// mask says surely, and at T2 and T3 the political map's shore has a wash and a line of foam.
//
// The coast is read where nothing but the mask draws it: without the ground (no shore noise, no foam), without the
// shades of T0 and T1 (the sea one colour), where a mask pixel is some four screen pixels. There the picture's water
// is the spline's field at a half or under, at a pixel's middle, and the field is worked out here from the mask's bits.

const { w: W, h: H } = SIZE_1938;
// The printed sea (R456, ADR-1383; the navy [0x1d, 0x35, 0x57] until then).
const SEA = [(PRINTED_SEA >> 16) & 255, (PRINTED_SEA >> 8) & 255, PRINTED_SEA & 255] as const;

interface Curve {
  /** Pixels whose field is clear of a half by 0.03, in the cells of a coast; those the picture draws as the field says. */
  judged: number;
  agree: number;
  /** Of them, where the four pixels' straight blend says the other of land and water; and the picture with the spline there. */
  moved: number;
  movedAgree: number;
}

/** The picture of the view at rest, without the ground, against the spline's field and the old blend's. */
function curve(page: Page): Promise<Curve> {
  return page.evaluate(({ W, H, SEA }) => {
    const v = window.__warsim!.view!;
    const m = v.coast!;
    v.instances = false;
    v.sprites = false;
    v.farShades = false;
    v.relief = false;
    v.draw(performance.now() + 1e6);
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const px = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    v.relief = true;
    v.farShades = true;
    v.instances = true;
    v.sprites = true;
    const bit = (mx: number, my: number): number => (my < 0 || my >= m.h ? 0 : v.maskBit(((mx % m.w) + m.w) % m.w, my) ? 1 : 0);
    const cam = v.controller.cam;
    const dpr = c.width / c.clientWidth;
    const out = { judged: 0, agree: 0, moved: 0, movedAgree: 0 };
    const b = new Float64Array(16);
    for (let py = 0; py < c.height; py++) {
      for (let pxl = 0; pxl < c.width; pxl++) {
        // The pixel's middle, in mask pixels less a half (the shader's `m`).
        const mx = ((cam.cx + ((pxl + 0.5) / dpr - c.clientWidth / 2) / cam.scale) * m.w) / W - 0.5;
        const my = ((cam.cy + ((py + 0.5) / dpr - c.clientHeight / 2) / cam.scale) * m.h) / H - 0.5;
        const [fx, fy] = [Math.floor(mx), Math.floor(my)];
        const [tx, ty] = [mx - fx, my - fy];
        let any = 0;
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) any += b[j * 4 + i] = bit(fx + i - 1, fy + j - 1);
        if (any === 0 || any === 16) continue;
        const w = (t: number): number[] => [(1 - 3 * t + 3 * t * t - t * t * t) / 6, (4 - 6 * t * t + 3 * t * t * t) / 6, (1 + 3 * t + 3 * t * t - 3 * t * t * t) / 6, (t * t * t) / 6];
        const [wx, wy] = [w(tx), w(ty)];
        let cubic = 0;
        for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) cubic += wy[j]! * wx[i]! * b[j * 4 + i]!;
        const bil = (b[5]! * (1 - tx) + b[6]! * tx) * (1 - ty) + (b[9]! * (1 - tx) + b[10]! * tx) * ty;
        const f = Math.min(Math.max(cubic, (bil - 0.84) * 3 + 0.5), (bil - 0.16) * 3 + 0.5);
        if (Math.abs(f - 0.5) < 0.03) continue;
        const i = ((c.height - 1 - py) * c.width + pxl) * 4;
        const sea = Math.abs(px[i]! - SEA[0]) + Math.abs(px[i + 1]! - SEA[1]) + Math.abs(px[i + 2]! - SEA[2]) <= 3;
        const right = sea === f < 0.5;
        out.judged++;
        if (right) out.agree++;
        if (bil > 0.5 !== f > 0.5 && Math.abs(bil - 0.5) > 0.03) {
          out.moved++;
          if (right) out.movedAgree++;
        }
      }
    }
    return out;
  }, { W, H, SEA });
}

/**
 * Pixels of the picture as light as foam, lighter than any of the sea, with the ground and without what stands on it. (On
 * the navy sea, R439: light and bluer than any land; the printed sea's shelves are that, R456, ADR-1383.)
 */
function foam(page: Page): Promise<{ foam: number; far: number }> {
  return page.evaluate(({ W, H }) => {
    const v = window.__warsim!.view!;
    const m = v.coast!;
    v.instances = false;
    v.sprites = false;
    v.draw(performance.now() + 1e6);
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const px = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    v.instances = true;
    v.sprites = true;
    const bit = (mx: number, my: number): boolean => my >= 0 && my < m.h && v.maskBit(((mx % m.w) + m.w) % m.w, my);
    const cam = v.controller.cam;
    const dpr = c.width / c.clientWidth;
    const out = { foam: 0, far: 0 };
    for (let py = 0; py < c.height; py++) {
      for (let pxl = 0; pxl < c.width; pxl++) {
        const i = ((c.height - 1 - py) * c.width + pxl) * 4;
        if (!(px[i]! > 228 && px[i + 1]! > 236 && px[i + 2]! > 232)) continue;
        out.foam++;
        // Foam lies within a mask pixel of land: one of the nine about its place is land.
        const mx = Math.floor(((cam.cx + ((pxl + 0.5) / dpr - c.clientWidth / 2) / cam.scale) * m.w) / W);
        const my = Math.floor(((cam.cy + ((py + 0.5) / dpr - c.clientHeight / 2) / cam.scale) * m.h) / H);
        let land = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) land ||= bit(mx + dx, my + dy);
        if (!land) out.far++;
      }
    }
    return out;
  }, { W, H });
}

test('the coast is the mask’s spline, a curve where the four pixels’ blend had steps; the shore of T2 has foam, in the political mode alone', async ({ page }, info) => {
  test.setTimeout(240_000);
  await open1938(page);
  await page.waitForFunction(() => window.__warsim!.view!.coast !== null, null, { timeout: 60_000 });
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R438') : info.outputPath();
  mkdirSync(out, { recursive: true });
  // The Dutch coast and the Frisian islands.
  const [x, y] = cellOf(5.0, 53.0, W, H);

  // 700 m/px: a mask pixel is 3.6 px, and the ground's noise has no octave yet.
  await lookAt(page, x, y, 700);
  const c = await curve(page);
  console.log(`the Dutch coast at 700 m/px, without the ground: ${c.judged} pixels judged, ${c.agree} as the spline's field says; where the old blend says otherwise ${c.moved}, ${c.movedAgree} of them with the spline`);
  expect(c.judged).toBeGreaterThan(20_000);
  expect(c.agree / c.judged).toBeGreaterThan(0.995);
  expect(c.moved).toBeGreaterThan(300);
  expect(c.movedAgree / c.moved).toBeGreaterThan(0.97);

  // 150 m/px: the ground in full.
  await lookAt(page, x, y, 150);
  const political = await foam(page);
  await page.screenshot({ path: path.join(out, 'a-shore-150m.png') });
  await page.evaluate(() => window.__warsim!.hud.setMapMode('terrain'));
  await lookAt(page, x, y, 150);
  const terrain = await foam(page);
  await page.evaluate(() => window.__warsim!.hud.setMapMode('political'));
  console.log(`the same at 150 m/px: ${political.foam} pixels of foam (${political.far} further than a mask pixel from land); in the terrain mode ${terrain.foam}`);
  expect(political.foam).toBeGreaterThan(2000);
  expect(political.far).toBe(0);
  expect(terrain.foam).toBe(0);

  await lookAt(page, x, y, 400);
  await page.screenshot({ path: path.join(out, 'b-shore-400m.png') });
});
