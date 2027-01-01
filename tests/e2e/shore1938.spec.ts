import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { fineBit, FINER } from '../../src/shared/fineShore';
import { PRINTED_SEA } from '../../src/shared/printedSea';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { landMaskFile, mapFineShore } from '../../tools/headless/assets';
import { lookAt, open1938 } from './mapView';

// ROADMAP R438 (ADR-1365) and R439 (ADR-1366): the drawn coast is the cubic spline of the fine mask held to what the
// mask says surely, and at T2 and T3 the political map's shore has a wash and a line of foam.
//
// The coast is read where nothing but the mask draws it: without the ground (no shore noise, no foam), without the
// shades of T0 and T1 (the sea one colour), where a mask pixel is some four screen pixels. There the picture's water
// is the spline's field at a half or under, at a pixel's middle, and the field is worked out here from the mask's bits.
//
// Close in the coast's finer bits draw it since R515, by a curve of their own that the mask's four pixels hold as they hold the mask's: both are judged here, the
// mask's (from afar, and where the finer bits have not come) with the finer ones put aside.

const { w: W, h: H } = SIZE_1938;
// The printed sea (R456, ADR-1383; the navy [0x1d, 0x35, 0x57] until then).
const SEA = [(PRINTED_SEA >> 16) & 255, (PRINTED_SEA >> 8) & 255, PRINTED_SEA & 255] as const;

interface Curve {
  /** Pixels whose field is clear of a half by 0.03, in the cells of a coast; those the picture draws as the field says. */
  judged: number;
  agree: number;
  /** Of them, where the coast was otherwise before: by the four pixels' straight blend, or for the finer bits' curve by the mask's; and the picture with the new one there. */
  moved: number;
  movedAgree: number;
}

/** The coast's finer bits in a rectangle that holds the view, the first the lowest of its byte. */
interface Finer {
  x0: number;
  y0: number;
  w: number;
  h: number;
  bits: string;
}

async function finerBits(page: Page): Promise<Finer> {
  const [mask, shore] = [landMaskFile('earth'), mapFineShore('earth')];
  const [cx, cy, across, down] = await page.evaluate(() => {
    const { cam } = window.__warsim!.view!.controller;
    const c = document.getElementById('map')!;
    return [cam.cx, cam.cy, c.clientWidth / cam.scale, c.clientHeight / cam.scale] as const;
  });
  const per = (mask.w * FINER) / W;
  const [x0, y0] = [Math.floor((cx - across / 2) * per) - 4, Math.floor((cy - down / 2) * per) - 4];
  const [w, h] = [Math.ceil(across * per) + 9, Math.ceil(down * per) + 9];
  const bits = new Uint8Array(Math.ceil((w * h) / 8));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fineBit(mask, shore, x0 + x, y0 + y)) bits[(y * w + x) >> 3]! |= 1 << ((y * w + x) & 7);
  return { x0, y0, w, h, bits: Buffer.from(bits).toString('base64') };
}

/** The picture of the view at rest, without the ground, against the spline's field and the old blend's; with `finer` against the finer bits' and the mask's. */
function curve(page: Page, finer: Finer | null): Promise<Curve> {
  return page.evaluate(({ W, H, SEA, finer }) => {
    const v = window.__warsim!.view!;
    const m = v.coast!;
    v.instances = false;
    v.sprites = false;
    v.farShades = false;
    v.relief = false;
    v.fineShore = finer !== null;
    v.draw(performance.now() + 1e6);
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const px = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    v.fineShore = true;
    v.relief = true;
    v.farShades = true;
    v.instances = true;
    v.sprites = true;
    const bit = (mx: number, my: number): number => (my < 0 || my >= m.h ? 0 : v.maskBit(((mx % m.w) + m.w) % m.w, my) ? 1 : 0);
    const cam = v.controller.cam;
    const dpr = c.width / c.clientWidth;
    const out = { judged: 0, agree: 0, moved: 0, movedAgree: 0 };
    const b = new Float64Array(16);
    const fine = finer && { ...finer, bytes: Uint8Array.from(atob(finer.bits), (c) => c.charCodeAt(0)) };
    const fineAt = (x: number, y: number): number => {
      const i = (y - fine!.y0) * fine!.w + x - fine!.x0;
      return (fine!.bytes[i >> 3]! >> (i & 7)) & 1;
    };
    // Mitchell and Netravali's cubic at 0.7 and 0.15, by which the finer bits are read.
    const read = (d: number): number => {
      const a = Math.abs(d);
      return a < 1 ? (4.8 * a ** 3 - 8.7 * a ** 2 + 4.6) / 6 : a < 2 ? (-1.6 * a ** 3 + 8.7 * a ** 2 - 15.6 * a + 9.2) / 6 : 0;
    };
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
        const held = (v: number): number => Math.min(Math.max(v, (bil - 0.845) * 3 + 0.5), (bil - 0.155) * 3 + 0.5);
        let [f, was] = [held(cubic), bil];
        if (fine) {
          was = f;
          f = bil;
          if (b[5]! + b[6]! + b[9]! + b[10]! !== 0 && b[5]! + b[6]! + b[9]! + b[10]! !== 4) {
            const [sx, sy] = [(mx + 0.5) * 4 - 0.5, (my + 0.5) * 4 - 0.5];
            const [gx, gy] = [Math.floor(sx) - 1, Math.floor(sy) - 1];
            let sum = 0;
            for (let j = gy; j < gy + 4; j++) for (let i = gx; i < gx + 4; i++) sum += read(i - sx) * read(j - sy) * fineAt(i, j);
            f = held(sum);
          }
        }
        if (Math.abs(f - 0.5) < 0.03) continue;
        const i = ((c.height - 1 - py) * c.width + pxl) * 4;
        const sea = Math.abs(px[i]! - SEA[0]) + Math.abs(px[i + 1]! - SEA[1]) + Math.abs(px[i + 2]! - SEA[2]) <= 3;
        const right = sea === f < 0.5;
        out.judged++;
        if (right) out.agree++;
        if (was > 0.5 !== f > 0.5 && Math.abs(was - 0.5) > 0.03) {
          out.moved++;
          if (right) out.movedAgree++;
        }
      }
    }
    return out;
  }, { W, H, SEA, finer });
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

/**
 * The sea's pale shallows by the finer bits and by the mask's pixels (R515): of the pixels that the mask says surely are water, with land beside them and no foam
 * on them, how many there are and how many have one colour in both pictures.
 */
function shallows(page: Page): Promise<{ all: number; same: number }> {
  return page.evaluate(({ W, H }) => {
    const v = window.__warsim!.view!;
    const m = v.coast!;
    v.instances = false;
    v.sprites = false;
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const read = (finer: boolean): Uint8Array => {
      v.fineShore = finer;
      v.draw(performance.now() + 1e6);
      const px = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    const [own, a] = [read(false), read(true)];
    v.instances = true;
    v.sprites = true;
    const foam = (px: Uint8Array, i: number): boolean => px[i]! > 228 && px[i + 1]! > 236 && px[i + 2]! > 232;
    const bit = (mx: number, my: number): number => (v.maskBit(mx, my) ? 1 : 0);
    const cam = v.controller.cam;
    const out = { all: 0, same: 0 };
    for (let py = 0; py < c.height; py++) {
      const my = ((cam.cy + (py + 0.5 - c.height / 2) / cam.scale) * m.h) / H - 0.5;
      const fy = Math.floor(my);
      for (let pxl = 0; pxl < c.width; pxl++) {
        const mx = ((cam.cx + (pxl + 0.5 - c.width / 2) / cam.scale) * m.w) / W - 0.5;
        const fx = Math.floor(mx);
        const bil = (bit(fx, fy) * (1 - mx + fx) + bit(fx + 1, fy) * (mx - fx)) * (1 - my + fy) + (bit(fx, fy + 1) * (1 - mx + fx) + bit(fx + 1, fy + 1) * (mx - fx)) * (my - fy);
        const i = ((c.height - 1 - py) * c.width + pxl) * 4;
        if (bil < 0.05 || bil > 0.15 || foam(a, i) || foam(own, i)) continue;
        out.all++;
        if (Math.abs(a[i]! - own[i]!) + Math.abs(a[i + 1]! - own[i + 1]!) + Math.abs(a[i + 2]! - own[i + 2]!) <= 3) out.same++;
      }
    }
    return out;
  }, { W, H });
}

test('the coast is the mask’s spline, a curve where the four pixels’ blend had steps; the shore of T2 has foam, in the political mode alone', async ({ page }, info) => {
  test.setTimeout(240_000);
  await open1938(page);
  await page.waitForFunction(() => window.__warsim!.view!.coast !== null && window.__warsim!.view!.hasFineShore, null, { timeout: 60_000 });
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R438') : info.outputPath();
  mkdirSync(out, { recursive: true });
  // The Dutch coast and the Frisian islands.
  const [x, y] = cellOf(5.0, 53.0, W, H);

  // 700 m/px: a mask pixel is 3.6 px, and the ground's noise has no octave yet.
  await lookAt(page, x, y, 700);
  const c = await curve(page, null);
  console.log(`the Dutch coast at 700 m/px, without the ground: ${c.judged} pixels judged, ${c.agree} as the spline's field says; where the old blend says otherwise ${c.moved}, ${c.movedAgree} of them with the spline`);
  expect(c.judged).toBeGreaterThan(20_000);
  // Every one (until R515 two in four hundred were let be: a few coasts of one pixel drawn otherwise went unseen).
  expect(c.agree).toBe(c.judged);
  expect(c.moved).toBeGreaterThan(300);
  expect(c.movedAgree / c.moved).toBeGreaterThan(0.97);
  const f = await curve(page, await finerBits(page));
  console.log(`the same by the coast's finer bits: ${f.judged} pixels judged, ${f.agree} as their curve's field says; where the mask's own says otherwise ${f.moved}, ${f.movedAgree} of them with theirs`);
  expect(f.judged).toBeGreaterThan(20_000);
  expect(f.agree).toBe(f.judged);
  expect(f.moved).toBeGreaterThan(1000);
  expect(f.movedAgree / f.moved).toBeGreaterThan(0.97);

  // And where the map's first column meets its last, 180° E: Wrangel Island lies across it, and Chukotka's shore.
  await lookAt(page, 0, cellOf(180, 70.4, W, H)[1], 700);
  for (const [what, by] of [["the mask's pixels", null], ['the finer bits', await finerBits(page)]] as const) {
    const s = await curve(page, by);
    console.log(`over the map's seam at 700 m/px by ${what}: ${s.judged} pixels judged, ${s.agree} as the curve's field says`);
    expect(s.judged, what).toBeGreaterThan(5000);
    expect(s.agree, what).toBe(s.judged);
  }

  // 150 m/px: the ground in full.
  await lookAt(page, x, y, 150);
  const political = await foam(page);
  // The shallows are as wide as they were: the finer bits' own field is through in a quarter of the way.
  const pale = await shallows(page);
  console.log(`the shallows at 150 m/px: ${pale.same} of ${pale.all} pixels the same by the finer bits and by the mask's`);
  expect(pale.all).toBeGreaterThan(5000);
  expect(pale.same / pale.all).toBeGreaterThan(0.8);
  await page.screenshot({ path: path.join(out, 'a-shore-150m.png') });
  await page.evaluate(() => window.__warsim!.hud.setMapMode('terrain'));
  await lookAt(page, x, y, 150);
  const terrain = await foam(page);
  await page.evaluate(() => window.__warsim!.hud.setMapMode('political'));
  console.log(`the same at 150 m/px: ${political.foam} pixels of foam (${political.far} further than a mask pixel from land); in the terrain mode ${terrain.foam}`);
  expect(political.foam).toBeGreaterThan(2000);
  expect(political.foam).toBeLessThan(6000);
  expect(political.far).toBe(0);
  expect(terrain.foam).toBe(0);

  await lookAt(page, x, y, 400);
  await page.screenshot({ path: path.join(out, 'b-shore-400m.png') });
});
