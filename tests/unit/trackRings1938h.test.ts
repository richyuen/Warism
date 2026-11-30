import { expect, it } from 'vitest';
import { TIMELINE_1938H } from '../../src/sim/scenario1938h';

// ROADMAP R266 (found by R265b's proof). Of a ring that crosses itself the land between the crossings is outside
// (`forEachCellInRing` counts the sides a row meets): 22 rings of the Eastern Front, from 10 July 1941 to 31 May 1944,
// had their first two corners the wrong way round, and a wedge of the German rear, from the Baltic to the lower
// Dniester, was no stage's. What the fighting had left there (a Soviet pocket, Romanian cells off their network beside
// it) the hold of 1 December 1941 froze: on seed 3 Romania's army of 1942 was sent to it and starved.

type Point = readonly [number, number];
const side = (p: Point, q: Point, r: Point): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
const cross = (a: Point, b: Point, c: Point, d: Point): boolean => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

it('no ring of the timeline crosses itself', () => {
  const bad: string[] = [];
  let rings = 0;
  for (const e of TIMELINE_1938H.events) {
    for (const [key, value] of Object.entries(e)) {
      // A `to` is places to march to, no ring.
      if (key === 'to' || !Array.isArray(value) || !Array.isArray(value[0]) || value.length < 3 || !value.every((p) => Array.isArray(p) && p.length === 2 && p.every((x: unknown) => typeof x === 'number'))) continue;
      const r = value as unknown as Point[];
      rings++;
      const n = r.length;
      for (let i = 0; i < n; i++) {
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          if (cross(r[i]!, r[(i + 1) % n]!, r[j]!, r[(j + 1) % n]!)) bad.push(`${e.date} ${e.kind} ${key}: sides ${i} and ${j}`);
        }
      }
    }
  }
  expect(rings).toBeGreaterThan(100);
  expect(bad).toEqual([]);
});
