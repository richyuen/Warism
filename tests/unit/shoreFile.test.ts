import { describe, expect, it } from 'vitest';
import { byCoast, fineBit, FINER, fineShore, WORD, type FineShore } from '../../src/shared/fineShore';
import { maskBit, type LandMask } from '../../src/shared/landMask';
import { clearBits, rasterizePolygon, setBits } from '../../src/shared/rasterize';
import { buildShore, cutShore, type Outline } from '../../tools/data/shore';

// ROADMAP R515: the file of the coast's finer bits, made out of outlines (here made up; the shipped one: `data-manifest.test.ts`, `europeMap.test.ts`).

/** Two bands of 512 rows, as the file is made. */
const [W, H] = [128, 1024];
const ring = (...xy: number[]): Float64Array => Float64Array.from(xy);
/** A many-sided island about (x, y). */
const round = (x: number, y: number, rx: number, ry: number, n: number, turn = 0.3): Float64Array =>
  Float64Array.from({ length: 2 * n }, (_, i) => {
    const a = turn + ((i >> 1) * 2 * Math.PI) / n;
    return i % 2 === 0 ? x + rx * Math.cos(a) : y + ry * Math.sin(a);
  });
const OUTLINES: Outline[] = [
  // Over the border of the two bands, a lake in it with an island left in the lake, and a later island in the same lake.
  { rings: [round(60.3, 511.7, 41.2, 57.9, 37)], water: false },
  { rings: [round(58.1, 509.3, 17.7, 23.1, 23), round(53.9, 513.2, 5.3, 6.1, 9)], water: true },
  { rings: [ring(66.13, 500.21, 71.77, 507.43, 64.29, 511.87)], water: false },
  // Over the west edge and the foot of the map, and one that ends at the border of the bands from above.
  { rings: [ring(-9.3, 880.1, 23.7, 931.9, -4.1, 977.3)], water: false },
  { rings: [ring(40.9, 1001.3, 101.1, 990.7, 88.3, 1031.2, 31.7, 1029.9)], water: false },
  { rings: [ring(100.7, 401.3, 121.9, 430.1, 109.3, 511.9)], water: false },
  // Narrower than a pixel of the mask: a spit, and a canal that the mask has in pieces alone.
  { rings: [ring(10.2, 100.4, 96.6, 131.2, 96.5, 131.9, 10.1, 101.3)], water: false },
  { rings: [round(70.4, 250.6, 31.3, 22.9, 31)], water: false },
  { rings: [ring(30.3, 247.7, 110.2, 250.1, 110.1, 250.6, 30.2, 248.2)], water: true },
];

/** Whether (x, y) lies in the rings: a way to the west crosses them an odd number of times. */
const within = (rings: readonly Float64Array[], x: number, y: number): boolean => {
  let n = 0;
  for (const r of rings)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if (r[j + 1]! > y !== r[i + 1]! > y && x > r[j]! + ((y - r[j + 1]!) * (r[i]! - r[j]!)) / (r[i + 1]! - r[j + 1]!)) n++;
  return n % 2 === 1;
};
/** Land at a place of the outlines: the last of them that it lies in says. */
const land = (x: number, y: number): boolean => OUTLINES.reduce((is, o) => (within(o.rings, x, y) ? !o.water : is), false);

const mask: LandMask = { w: W, h: H, bits: new Uint8Array((W * H) / 8) };
for (const o of OUTLINES) rasterizePolygon(o.rings, W, H, (y, x0, x1) => (o.water ? clearBits : setBits)(mask.bits, W, y, x0, x1));

/** The pixels of `m` by a coast. */
const coast = (m: LandMask): [number, number][] => {
  const out: [number, number][] = [];
  byCoast(m, (first, are) => {
    for (let b = 0; b < WORD; b++) if ((are >> b) & 1) out.push([(first % m.w) + b, Math.floor(first / m.w)]);
  });
  return out;
};
/** Finer bits of `m`'s pixels by a coast that are not the outlines' at their middles, `m` standing at (`x0`, `y0`) on them. */
const wrong = (m: LandMask, s: FineShore, x0: number, y0: number): number => {
  let n = 0;
  for (const [x, y] of coast(m))
    for (let j = 0; j < FINER; j++)
      for (let i = 0; i < FINER; i++) if ((fineBit(m, s, x * FINER + i, y * FINER + j) === 1) !== land(x0 + x + (i + 0.5) / FINER, y0 + y + (j + 0.5) / FINER)) n++;
  return n;
};

describe('the file of the coast\'s finer bits', () => {
  const shore = fineShore(mask, buildShore(mask, OUTLINES));

  it('says of each finer pixel by a coast whether its middle lies on the outlines\' land, over the border of two bands too', () => {
    // The mask itself is the outlines' at its pixels' middles.
    let off = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (maskBit(mask, x, y) !== land(x + 0.5, y + 0.5)) off++;
    expect(off).toBe(0);
    expect(coast(mask).length).toBeGreaterThan(1500);
    expect(wrong(mask, shore, 0, 0)).toBe(0);
    // The spit is whole by them, in pieces by the mask's own pixels.
    const spit = Array.from({ length: 85 }, (_, i) => [11 + i, 101.15 + i * 0.356] as const);
    expect(spit.filter(([x, y]) => fineBit(mask, shore, Math.floor(x * FINER), Math.floor(y * FINER)) === 1).length).toBe(85);
    expect(spit.filter(([x, y]) => maskBit(mask, Math.floor(x), Math.floor(y))).length).toBeLessThan(80);
  });

  it('cut for a window it is the same there, wherever the window stands', () => {
    for (const [x0, y0] of [[0, 0], [37, 259], [64, 512], [61, 503]] as const) {
      const part: LandMask = { w: 48, h: 512, bits: new Uint8Array((48 * 512) / 8) };
      for (let y = 0; y < part.h; y++) for (let x = 0; x < part.w; x++) if (maskBit(mask, x0 + x, y0 + y)) setBits(part.bits, part.w, y, x, x + 1);
      const cut = fineShore(part, cutShore(mask, shore, part, x0, y0));
      expect(coast(part).length, `${x0}, ${y0}`).toBeGreaterThan(300);
      // A pixel at the window's edge has its coast beyond it or not: what is in the window by a coast is by a coast on the whole.
      expect(wrong(part, cut, x0, y0), `${x0}, ${y0}`).toBe(0);
    }
  });

  it('is made of a mask in whole bands alone', () => {
    expect(() => buildShore({ w: 128, h: 500, bits: new Uint8Array((128 * 500) / 8) }, OUTLINES)).toThrow(/whole bands/);
  });
});
