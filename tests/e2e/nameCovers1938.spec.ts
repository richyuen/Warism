import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { open1938 } from './mapView';
import { settle } from './settle';

// ROADMAP R441 (ADR-1369): "GERMANY" ran through Berlin's counters; a letter under a counter or a flag is drawn faint.

const { w: W, h: H } = SIZE_1938;
const [BX, BY] = cellOf(12.0, 51.5, W, H); // between Berlin and the name's middle

test('a nation’s name is faint where a counter or a flag stands on it, at 5 and 16 px a cell', async ({ page }, info) => {
  test.setTimeout(180_000);
  await open1938(page);
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R441') : info.outputPath();
  mkdirSync(out, { recursive: true });
  for (const scale of [5, 16]) {
    await page.evaluate(({ cx, cy, scale }) => window.__warsim!.view!.controller.set({ cx, cy, scale }), { cx: BX, cy: BY, scale });
    await settle(page);
    const r = await page.evaluate(() => {
      const v = window.__warsim!.view!;
      // The 2D canvases of the page: the names are on one of them.
      const read = (on: boolean): Uint8ClampedArray[] => {
        v.nameCovers = on;
        v.draw(performance.now() + 1e6);
        v.draw(performance.now() + 1e6);
        const px: Uint8ClampedArray[] = [];
        for (const c of document.querySelectorAll('canvas')) {
          if (c.id === 'map' || c.width === 0 || c.height === 0) continue;
          const g = c.getContext('2d');
          if (g) px.push(g.getImageData(0, 0, c.width, c.height).data);
        }
        return px;
      };
      const off = read(false);
      const on = read(true);
      let fainter = 0;
      let stronger = 0;
      on.forEach((px, k) => {
        const was = off[k]!;
        for (let i = 3; i < px.length; i += 4) {
          if (px[i]! < was[i]! - 40) fainter++;
          else if (px[i]! > was[i]! + 40) stronger++;
        }
      });
      return { fainter, stronger };
    });
    console.log(`${scale} px a cell: ${r.fainter} pixels of the names fainter under what stands on them, ${r.stronger} stronger`);
    await page.screenshot({ path: path.join(out, `names-${scale}px.png`) });
    expect(r.fainter, `${scale} px a cell: letters under counters`).toBeGreaterThan(150);
    expect(r.stronger, `${scale} px a cell: and nothing more of a name than there was`).toBe(0);
  }
});
