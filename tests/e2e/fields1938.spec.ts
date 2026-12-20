import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { lookAt, open1938 } from './mapView';

// ROADMAP R440b (ADR-1367): close in, the plains and the grassland of the political map are a patchwork of fields,
// strips of three crops with a hedge between; the mountains, the far map and the other modes are as they were.
//
// The map canvas is read without what stands on the ground, with the fields and without them (`view.fields`).

const { w: W, h: H } = SIZE_1938;
const [AX, AY] = cellOf(10.5, 46.6, W, H); // the central Alps: mountains
const [PX, PY] = cellOf(20.5, 47.0, W, H); // the Hungarian plain
const [BX, BY] = cellOf(13.4, 52.52, W, H); // Berlin

interface Fields {
  /** The share of the picture's pixels that the fields change, and by how much on the mean (0–255, the three channels' sum). */
  changed: number;
  by: number;
  /** The mean brightness with the fields against without them. */
  light: number;
}

function fields(page: Page): Promise<Fields> {
  return page.evaluate(() => {
    const v = window.__warsim!.view!;
    v.instances = false;
    v.sprites = false;
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    const read = (on: boolean): Uint8Array => {
      v.fields = on;
      v.draw(performance.now() + 1e6);
      const px = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    const off = read(false);
    const on = read(true);
    v.instances = true;
    v.sprites = true;
    let changed = 0;
    let by = 0;
    let [sumOn, sumOff] = [0, 0];
    for (let i = 0; i < on.length; i += 4) {
      const d = Math.abs(on[i]! - off[i]!) + Math.abs(on[i + 1]! - off[i + 1]!) + Math.abs(on[i + 2]! - off[i + 2]!);
      if (d > 0) changed++;
      by += d;
      sumOn += on[i]! + on[i + 1]! + on[i + 2]!;
      sumOff += off[i]! + off[i + 1]! + off[i + 2]!;
    }
    return { changed: changed / (on.length / 4), by: changed ? by / changed : 0, light: sumOn / sumOff };
  });
}

test('close in the plains are fields; the mountains, the far map and the terrain mode are as they were', async ({ page }, info) => {
  test.setTimeout(240_000);
  await open1938(page);
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R440') : info.outputPath();
  mkdirSync(out, { recursive: true });
  const before = process.env['BEFORE'] ? 'before-' : '';
  for (const [name, x, y] of [['berlin', BX, BY], ['plain', PX, PY]] as const) {
    for (const m of [400, 125, 30]) {
      await lookAt(page, x, y, m);
      await page.screenshot({ path: path.join(out, `${before}${name}-${m}m.png`) });
    }
  }
  if (before) return;

  for (const m of [125, 30]) {
    await lookAt(page, PX, PY, m);
    const f = await fields(page);
    console.log(`the Hungarian plain at ${m} m/px: the fields change ${(f.changed * 100).toFixed(1)}% of the picture, by ${f.by.toFixed(1)} on the mean; its light ${f.light.toFixed(3)} of what it was`);
    expect(f.changed, `${m} m/px: the plain is fields`).toBeGreaterThan(0.6);
    expect(f.by, `${m} m/px: fields to be seen`).toBeGreaterThan(6);
    expect(f.by, `${m} m/px: and no louder than a cast`).toBeLessThan(60);
    // The land is no lighter or darker for them on the whole.
    expect(Math.abs(f.light - 1), `${m} m/px: the plain's light`).toBeLessThan(0.05);
  }
  await lookAt(page, AX, AY, 125);
  const alps = await fields(page);
  console.log(`the Alps at 125 m/px: the fields change ${(alps.changed * 100).toFixed(1)}% of the picture`);
  expect(alps.changed, 'no fields in the mountains').toBeLessThan(0.05);

  await lookAt(page, PX, PY, 800);
  expect((await fields(page)).changed, 'none at 800 m/px').toBe(0);

  await page.evaluate(() => window.__warsim!.hud.setMapMode('terrain'));
  await lookAt(page, PX, PY, 125);
  expect((await fields(page)).changed, 'none in the terrain mode').toBe(0);
  await page.evaluate(() => window.__warsim!.hud.setMapMode('political'));
});
