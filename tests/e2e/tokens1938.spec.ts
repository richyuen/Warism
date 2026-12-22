import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { kmPerCell } from '../../src/sim/data/projection';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { settle } from './settle';

// ROADMAP R457 (the war-room table, ADR-1380; ADR-1384): the army counters were dark plates with gold figures. Each is
// a cream token with its nation's colour as a strip and its number in ink, turned between −3° and 3° by its key, the
// same turn on every frame; its place and its click as they were (`counters1938`, `foldClick1938` and the others).

const PER = kmPerCell(SIZE_1938.w) * 1000;

for (const look of ['classic', 'balls'] as const) {
  test(`the counters are cream tokens with ink figures, still from frame to frame (${look})`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.addInitScript((l) => localStorage.setItem('warsim.unitLook', l), look);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?scenario=1938&paused=1&seed=99');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 120_000 });
    // Every nation's counters, as before ROADMAP R108 (the quiet ones have their own layer and spec).
    await page.evaluate(() => {
      window.__warsim!.view!.quietCountersKept = true;
    });
    const [x, y] = cellOf(12, 48, SIZE_1938.w, SIZE_1938.h);
    await page.evaluate(({ x, y, s }) => window.__warsim!.view!.controller.set({ cx: x, cy: y, scale: s }), { x, y, s: PER / 9000 });
    await settle(page);
    await page.waitForTimeout(1200);
    const read = (): Promise<{ boxes: number; cream: number[]; ink: number[]; pixels: string[] }> =>
      page.evaluate(() => {
        const v = window.__warsim!.view!;
        const c = document.querySelector<HTMLCanvasElement>('canvas.map-nations')!;
        const g = c.getContext('2d')!;
        const k = c.width / c.clientWidth;
        const drawn = v.counters.drawn.filter((d) => d.hero === undefined && d.alpha > 0.95 && d.x > 0 && d.y > 0 && d.x + d.w < c.clientWidth && d.y + d.h < c.clientHeight);
        const cream: number[] = [];
        const ink: number[] = [];
        const pixels: string[] = [];
        for (const d of drawn) {
          // The token right of its flag or ball and over the strip at a ball's token's foot: its figures and its card, wherever the
          // figures begin (R472: its right half until then, of which a number 3 px clear of the ball fills more).
          const chip = (17 * d.h) / 14;
          const [x0, y0, w, h] = [Math.round((d.x + chip) * k), Math.round((d.y + 2) * k), Math.round((d.w - chip - 2) * k), Math.round(((d.h * 9) / 14) * k)];
          const px = g.getImageData(x0, y0, w, h).data;
          let [n, light, dark] = [0, 0, 0];
          for (let i = 0; i < px.length; i += 4) {
            if (px[i + 3]! < 200) continue;
            n++;
            const lum = 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;
            if (lum > 205) light++;
            if (lum < 110) dark++;
          }
          cream.push(light / Math.max(1, n));
          ink.push(dark);
          pixels.push(Array.from(px).join(','));
        }
        return { boxes: drawn.length, cream, ink, pixels };
      });
    const a = await read();
    console.log(`R457 ${look}: ${a.boxes} tokens; cream share beside their flags ${Math.min(...a.cream).toFixed(2)} at the least, ink pixels ${Math.min(...a.ink)} at the least`);
    expect(a.boxes, 'tokens in the view').toBeGreaterThan(20);
    for (let i = 0; i < a.boxes; i++) {
      expect(a.cream[i], `token ${i}: a light card`).toBeGreaterThan(0.35);
      expect(a.ink[i], `token ${i}: figures in ink`).toBeGreaterThan(4);
    }
    // Frames later, at rest: every token as it was, turned the same.
    await page.evaluate(() => window.__warsim!.view!.requestDraw());
    await page.waitForTimeout(600);
    const b = await read();
    expect(b.boxes).toBe(a.boxes);
    expect(b.pixels.filter((p, i) => p !== a.pixels[i]).length, 'tokens drawn otherwise on a later frame').toBe(0);
  });
}
