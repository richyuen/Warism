// The coast's finer bits (ROADMAP R515; `src/shared/fineShore.ts` says what the file is): out of the outlines the land mask is made from, at four times its size,
// for its pixels by a coast alone. The whole globe at that size would be 268 MB of bits: it is made a band of rows at a time.
import { byCoast, FINER, fineBit, WORD, type FineShore } from '../../src/shared/fineShore';
import type { LandMask } from '../../src/shared/landMask';
import { clearBits, rasterizePolygon, setBits } from '../../src/shared/rasterize';

/** Rows of the mask to a band. */
const BAND = 512;

/** The polygons of an outline, each its rings in the mask's pixels; `water`: a lake, cut out of the land. */
export interface Outline {
  rings: readonly Float64Array[];
  water: boolean;
}

/** One number for each pixel of `mask` by a coast, in its row order: its sixteen finer pixels by whether their middles lie on the land of `outlines` (a later one over those before it). */
export function buildShore(mask: LandMask, outlines: readonly Outline[]): Uint16Array {
  const { w, h } = mask;
  if (h % BAND !== 0) throw new Error(`a mask of ${h} rows is not in whole bands of ${BAND}`);
  const span = outlines.map(({ rings }) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (const r of rings) for (let i = 1; i < r.length; i += 2) [lo, hi] = [Math.min(lo, r[i]!), Math.max(hi, r[i]!)];
    return [lo, hi] as const;
  });
  const out: number[] = [];
  const fw = w * FINER;
  const bits = new Uint8Array((fw * BAND * FINER) / 8);
  let band = -1;
  const make = (b: number): void => {
    band = b;
    bits.fill(0);
    const top = b * BAND;
    outlines.forEach((o, i) => {
      if (span[i]![1] < top || span[i]![0] > top + BAND) return;
      const rings = o.rings.map((r) => r.map((v, k) => (k % 2 === 0 ? v : v - top) * FINER));
      rasterizePolygon(rings, fw, BAND * FINER, (y, x0, x1) => (o.water ? clearBits : setBits)(bits, fw, y, x0, x1));
    });
  };
  byCoast(mask, (first, are) => {
    const y = Math.floor(first / w);
    if (Math.floor(y / BAND) !== band) make(Math.floor(y / BAND));
    for (let b = 0; b < WORD; b++) {
      if (((are >>> b) & 1) === 0) continue;
      const x = first - y * w + b;
      let v = 0;
      for (let j = 0; j < FINER; j++) {
        const at = ((y - band * BAND) * FINER + j) * fw + x * FINER;
        v |= ((bits[at >> 3]! >> (at & 7)) & 15) << (j * FINER);
      }
      out.push(v);
    }
  });
  return Uint16Array.from(out);
}

/** The same for `part`, a window cut from `mask` at (`x0`, `y0`), out of the globe's: what a pixel by its coast is there. */
export function cutShore(mask: LandMask, shore: FineShore, part: LandMask, x0: number, y0: number): Uint16Array {
  const out: number[] = [];
  byCoast(part, (first, are) => {
    const y = Math.floor(first / part.w);
    for (let b = 0; b < WORD; b++) {
      if (((are >>> b) & 1) === 0) continue;
      const x = first - y * part.w + b;
      let v = 0;
      for (let j = 0; j < FINER; j++) for (let i = 0; i < FINER; i++) v |= fineBit(mask, shore, (x0 + x) * FINER + i, (y0 + y) * FINER + j) << (j * FINER + i);
      out.push(v);
    }
  });
  return Uint16Array.from(out);
}
