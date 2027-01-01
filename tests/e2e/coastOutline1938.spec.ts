import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { borderWidthPx } from '../../src/render/map/MapRenderer';
import { zoomOf } from '../../src/render/sizeScale';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import coasts from '../fixtures/coastOutlines.json' with { type: 'json' };
import { lookAt, open1938 } from './mapView';

// ROADMAP R515: close in the drawn coast lies on the outline that the land mask is made from, not on the mask's pixels, 2.4 km wide. Three whole coasts, view by
// view: each half pixel of the outline (`tools/data/outlines.ts`), and whether the picture passes from land to sea within a pixel of it. As R438's rules
// have it, what the mask says surely stays: no such land is drawn as sea, nor such water as land.
//
// What is land in the picture the map's own pass says, and how much of the coast's ink lies on it: its shader is given three lines more, by which it draws the one in
// red and the other in green (`landAlone`). So the coast is the one a player sees, with the ground's noise on the shore, whatever colours lie on it.

const { w: W, h: H } = SIZE_1938;
/** Units of the fixture to a cell. */
const UNITS = (16384 / W) * coasts.unit;
const MPP = 600;

/** The map's passes draw land red, and as green as there is of the coast's ink on it, and water black from here on. */
async function landAlone(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const own = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
      const own1 = (s: string, a: string, b: string): string => {
        if (s.split(a).length !== 2) throw new Error(`the map's shader has not one ${a}`);
        return s.replace(a, b);
      };
      if (source.includes('uMaskPerCell') && source.includes('void main() {')) {
        source = own1(source, 'void main() {\n', 'void main() {\n  float coastInk = 0.0;\n');
        source = own1(source, '    col = mix(col, INK, min(1.0, a) * 0.9);\n', '    coastInk = min(1.0, a);\n');
        source = own1(source, '  outColor = vec4(col, 1.0);\n', '  outColor = vec4(landShare > 0.5 ? 1.0 : 0.0, landShare > 0.5 ? coastInk : 0.0, 0.0, 1.0);\n');
      }
      own.call(this, shader, source);
    };
  });
}

interface Coast {
  /** Points of the outline in the view, and those with the drawn coast within a pixel. */
  all: number;
  near: number;
  /** Pixels that the mask says surely are land or water, in the cells of a coast, and those drawn as the other. */
  sure: number;
  wrong: number;
  /** The coast's ink in the view, px of it, and as much as there would be by how far each land pixel is from the nearest of the sea. */
  ink: number;
  inkByRule: number;
}

/** The view at rest without what stands on the ground, by the finer bits or by the mask's pixels alone. */
function measure(page: Page, finer: boolean): Promise<Coast> {
  // (The ink is as deep as half a border's width, a pixel at the least, and soft over one.)
  const ink = Math.max(1, 0.5 * borderWidthPx(1.25, zoomOf((40_075_017 / W) / MPP)));
  return page.evaluate(({ W, H, UNITS, finer, ink }) => {
    const v = window.__warsim!.view!;
    const m = v.coast!;
    v.instances = false;
    v.sprites = false;
    v.fineShore = finer;
    v.draw(performance.now() + 1e6);
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const px = new Uint8Array(c.width * c.height * 4);
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    v.fineShore = true;
    v.instances = true;
    v.sprites = true;
    const [w, h] = [c.width, c.height];
    const sea = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = ((h - 1 - y) * w + x) * 4;
        if (px[i]! === 0) sea[y * w + x] = 1;
        else if (px[i]! !== 255) throw new Error(`a pixel of ${px[i]}`);
      }
    }
    const cam = v.controller.cam;
    const out = { all: 0, near: 0, sure: 0, wrong: 0, ink: 0, inkByRule: 0 };
    /** Whether the picture passes from land to sea within a pixel of (x, y). */
    const passes = (x: number, y: number): boolean => {
      const [ix, iy] = [Math.floor(x), Math.floor(y)];
      for (let j = iy - 2; j <= iy + 2; j++) {
        for (let i = ix - 2; i <= ix + 2; i++) {
          const a = sea[j * w + i];
          if (sea[j * w + i + 1] !== a && Math.hypot(i + 1 - x, Math.max(0, Math.abs(j + 0.5 - y) - 0.5)) <= 1) return true;
          if (sea[(j + 1) * w + i] !== a && Math.hypot(Math.max(0, Math.abs(i + 0.5 - x) - 0.5), j + 1 - y) <= 1) return true;
        }
      }
      return false;
    };
    const toX = (u: number): number => (u / UNITS - cam.cx) * cam.scale + w / 2;
    const toY = (u: number): number => (u / UNITS - cam.cy) * cam.scale + h / 2;
    for (const l of (window as unknown as { outline: number[][] }).outline) {
      let [ux, uy] = [l[0]!, l[1]!];
      for (let k = 2; k < l.length; k += 2) {
        const [x0, y0] = [toX(ux), toY(uy)];
        ux += l[k]!;
        uy += l[k + 1]!;
        const [x1, y1] = [toX(ux), toY(uy)];
        const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5));
        for (let s = 0; s < n; s++) {
          const [x, y] = [x0 + ((x1 - x0) * (s + 0.5)) / n, y0 + ((y1 - y0) * (s + 0.5)) / n];
          if (x < 4 || y < 4 || x > w - 5 || y > h - 5) continue;
          out.all++;
          if (passes(x, y)) out.near++;
        }
      }
    }
    for (let y = 3; y < h - 3; y++) {
      for (let x = 3; x < w - 3; x++) {
        if (sea[y * w + x]) continue;
        let far = 9;
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (sea[(y + j) * w + x + i]) far = Math.min(far, Math.hypot(i, j) - (0.5 * Math.max(Math.abs(i), Math.abs(j))) / Math.hypot(i, j));
        const t = Math.min(1, Math.max(0, far - ink + 0.5));
        out.inkByRule += 1 - t * t * (3 - 2 * t);
        out.ink += px[((h - 1 - y) * w + x) * 4 + 1]! / 255;
      }
    }
    const bit = (mx: number, my: number): number => (v.maskBit(((mx % m.w) + m.w) % m.w, my) ? 1 : 0);
    for (let y = 0; y < h; y++) {
      const my = ((cam.cy + (y + 0.5 - h / 2) / cam.scale) * m.h) / H - 0.5;
      const fy = Math.floor(my);
      for (let x = 0; x < w; x++) {
        const mx = ((cam.cx + (x + 0.5 - w / 2) / cam.scale) * m.w) / W - 0.5;
        const fx = Math.floor(mx);
        const [a, b, d, e] = [bit(fx, fy), bit(fx + 1, fy), bit(fx, fy + 1), bit(fx + 1, fy + 1)];
        if (a === b && b === d && d === e) continue;
        const bil = (a * (1 - mx + fx) + b * (mx - fx)) * (1 - my + fy) + (d * (1 - mx + fx) + e * (mx - fx)) * (my - fy);
        if (bil < 0.85 && bil > 0.15) continue;
        out.sure++;
        if ((sea[y * w + x] === 1) !== bil < 0.5) out.wrong++;
      }
    }
    return out;
  }, { W, H, UNITS, finer, ink });
}

/** Of the pixels at the drawn coast, as many as the ground's noise on the shore moves: the view with the ground against the view without it. */
function swayed(page: Page): Promise<number> {
  return page.evaluate(() => {
    const v = window.__warsim!.view!;
    v.instances = false;
    v.sprites = false;
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const read = (relief: boolean): Uint8Array => {
      v.relief = relief;
      v.draw(performance.now() + 1e6);
      const px = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    const [flat, ground] = [read(false), read(true)];
    v.instances = true;
    v.sprites = true;
    let [moved, edge] = [0, 0];
    for (let i = 0; i < flat.length - 4; i += 4) {
      if (ground[i] !== flat[i]) moved++;
      if (flat[i] !== flat[i + 4]) edge++;
    }
    return moved / edge;
  });
}

test('at 600 m to a pixel the drawn coast lies on the outline of the Netherlands, of Norway and of Greece', async ({ page }) => {
  test.setTimeout(420_000);
  await landAlone(page);
  await open1938(page);
  await page.waitForFunction(() => window.__warsim!.view!.coast !== null && window.__warsim!.view!.hasFineShore, null, { timeout: 60_000 });
  const cells = (px: number): number => (px * MPP) / (40_075_017 / W);
  const view = page.viewportSize()!;
  const [stepX, stepY] = [cells(view.width - 10), cells(view.height - 10)];
  for (const name of ['netherlands', 'norway', 'greece'] as const) {
    const none = (): Coast => ({ all: 0, near: 0, sure: 0, wrong: 0, ink: 0, inkByRule: 0 });
    const by = { finer: none(), mask: none() };
    let shown = 0;
    for (const { box, lines } of coasts[name]) {
      await page.evaluate((l) => {
        (window as unknown as { outline: number[][] }).outline = l;
      }, lines);
      const [x0, y0, x1, y1] = box.map((u) => u / UNITS) as [number, number, number, number];
      for (let y = y0 + stepY / 2; y < y1 + stepY / 2; y += stepY) {
        for (let x = x0 + stepX / 2; x < x1 + stepX / 2; x += stepX) {
          await lookAt(page, x, y, MPP);
          expect(await page.evaluate(() => window.__warsim!.view!.groundShare), 'with the ground, its noise on the shore').toBeGreaterThan(0);
          for (const [k, finer] of [['mask', false], ['finer', true]] as const) {
            const c = await measure(page, finer);
            for (const f of ['all', 'near', 'sure', 'wrong', 'ink', 'inkByRule'] as const) by[k][f] += c[f];
          }
          shown++;
          // The ground only begins here, at a quarter of its strength, and its noise on the shore with it (at once it would move 0.13 of the coast's pixels).
          if (name === 'netherlands') {
            const s = await swayed(page);
            expect(s).toBeGreaterThan(0);
            expect(s).toBeLessThan(0.06);
          }
        }
      }
    }
    const share = (c: Coast): number => c.near / c.all;
    console.log(`${name}: ${by.finer.all} points of the outline in ${shown} views; the drawn coast within a pixel of ${(100 * share(by.mask)).toFixed(1)} % by the mask's pixels, of ${(100 * share(by.finer)).toFixed(1)} % by the finer bits; ${by.finer.sure} pixels surely land or water, ${by.finer.wrong} drawn as the other`);
    // The coast's ink is as deep as its rule has it, or a little less: the water is looked for down the mask's slope, and the nearest may lie beside that way.
    for (const [k, what, least, most] of [['mask', "the mask's pixels", 0.88, 1], ['finer', 'the finer bits', 0.82, 0.95]] as const) {
      const ink = by[k].ink / by[k].inkByRule;
      console.log(`  the ink by ${what}: ${Math.round(by[k].ink)} px, ${ink.toFixed(3)} of what the way to the nearest water makes it`);
      expect(ink, `${name}, the ink by ${what}`).toBeGreaterThan(least);
      expect(ink, `${name}, the ink by ${what}`).toBeLessThan(most);
    }
    expect(by.finer.all, name).toBeGreaterThan(5000);
    expect(share(by.finer), name).toBeGreaterThanOrEqual(0.95);
    expect(share(by.mask), name).toBeLessThan(0.8);
    expect(by.finer.sure, name).toBeGreaterThan(5000);
    expect(by.finer.wrong, name).toBe(0);
  }
});
