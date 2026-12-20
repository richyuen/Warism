import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { open1938 } from './mapView';
import { settle } from './settle';

// ROADMAP R442: western Europe at 5 px a cell is some forty counters. What the item asked is measured here, at the
// start and three weeks in: no two counters (armies' and fleets') over one another by more than a quarter of the
// smaller, and no city's name under one (its letters: a name's box has padding round them).

const { w: W, h: H } = SIZE_1938;
/** The padding of a name's box each side of its letters (`cityLabels.ts`). */
const NAME_PAD = 2;
const [EX, EY] = cellOf(8.0, 49.0, W, H);

test('at 5 px a cell no two counters of western Europe overlap by more than a quarter, and no city’s name is under one', async ({ page }, info) => {
  test.setTimeout(240_000);
  await open1938(page);
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R442') : info.outputPath();
  mkdirSync(out, { recursive: true });
  for (const [name, hours] of [['start', 0], ['three-weeks', 504]] as const) {
    if (hours > 0) await page.evaluate((n) => window.__warsim!.sim.step(n), hours);
    await page.evaluate(({ cx, cy }) => window.__warsim!.view!.controller.set({ cx, cy, scale: 5 }), { cx: EX, cy: EY });
    await settle(page);
    // A counter that the game's three weeks moved onto another folds into it over some frames: until none is on its way.
    await page.waitForFunction(() => {
      const v = window.__warsim!.view!;
      v.draw(performance.now());
      return [...v.counters.boxes, ...v.quietCounters.boxes].every((b) => b.own <= 0.01 || b.own >= 0.99);
    }, null, { timeout: 30_000, polling: 100 });
    const r = await page.evaluate((PAD) => {
      const v = window.__warsim!.view!;
      const boxes = [...v.counters.boxes.map((b) => ({ ...b, kind: 'busy' })), ...v.quietCounters.boxes.map((b) => ({ ...b, kind: 'quiet' }))].filter((b) => b.alpha > 0.5).map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, kind: b.kind }));
      const touchingPairs: string[] = [];
      const over = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      let worst = 0;
      let pairs = 0;
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const share = over(boxes[i]!, boxes[j]!) / Math.min(boxes[i]!.w * boxes[i]!.h, boxes[j]!.w * boxes[j]!.h);
          if (share > 0) {
            pairs++;
            touchingPairs.push(`${boxes[i]!.kind} and ${boxes[j]!.kind} by ${(share * 100).toFixed(0)}%`);
          }
          worst = Math.max(worst, share);
        }
      // A name's letters, inside its box (`nameTextBox`: the box has the padding that keeps two names apart).
      const letters = (b: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } => ({ x: b.x + PAD, y: b.y + b.h / 6, w: b.w - PAD * 2, h: (b.h * 2) / 3 });
      const names = v.cityLabels.lastPlaced.filter((l) => l.nameAlpha > 0.5 && l.box && !l.ghost).map((l) => letters(l.box!));
      let under = 0;
      const which: string[] = [];
      const quiet = v.quietCounters.boxes.filter((b) => b.alpha > 0.5);
      for (const l of v.cityLabels.lastPlaced) {
        if (!(l.nameAlpha > 0.5 && l.box && !l.ghost)) continue;
        const hit = boxes.find((b) => over(letters(l.box!), b) > 0);
        if (!hit) continue;
        under++;
        which.push(`${v.cityLabels.city(l.index).name} by ${Math.round(over(letters(l.box), hit))} px², ${quiet.some((q) => q.x === hit.x && q.y === hit.y) ? 'a fleet' : 'an army'}`);
      }
      return { counters: boxes.length, pairs, worst, names: names.length, under, which, touchingPairs };
    }, NAME_PAD);
    console.log(`${name}: ${r.counters} counters in the view, ${r.pairs} pairs touching (${r.touchingPairs.join('; ')}), the worst over by ${(r.worst * 100).toFixed(0)}% of the smaller; ${r.names} city names, ${r.under} under a counter: ${r.which.join('; ')}`);
    await page.screenshot({ path: path.join(out, `counters-${name}.png`) });
    expect(r.counters, `${name}: counters in the view`).toBeGreaterThan(20);
    expect(r.worst, `${name}: two counters over one another`).toBeLessThanOrEqual(0.25);
    expect(r.under, `${name}: city names under a counter`).toBe(0);
  }
});
