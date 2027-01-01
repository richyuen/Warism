import { describe, expect, it } from 'vitest';
import { byCoast, FINER, fineBit, fineShore, spread, TILE_ROWS, WORD } from '../../src/shared/fineShore';
import { maskBit, type LandMask } from '../../src/shared/landMask';

// ROADMAP R515: the coast's finer bits, by which the map draws its coast close in.

/** A mask of `w` × `h` pixels, land where `f` says. */
const maskOf = (w: number, h: number, f: (x: number, y: number) => boolean): LandMask => {
  const bits = new Uint8Array((w * h) / 8);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f(x, y)) bits[(y * w + x) >> 3]! |= 1 << (x & 7);
  return { w, h, bits };
};
/** The pixels by a coast, the plain way: the pixel and its eight are not all one; on a globe the row goes round, elsewhere the edge's pixel stands for what is beyond. */
const plain = (m: LandMask): number[] => {
  const out: number[] = [];
  const at = (x: number, y: number): boolean => maskBit(m, m.w === 2 * m.h ? (x + m.w) % m.w : Math.min(m.w - 1, Math.max(0, x)), Math.min(m.h - 1, Math.max(0, y)));
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j)) n++;
      if (n > 0 && n < 9) out.push(y * m.w + x);
    }
  return out;
};
const found = (m: LandMask): number[] => {
  const out: number[] = [];
  byCoast(m, (first, are) => {
    for (let b = 0; b < WORD; b++) if ((are >> b) & 1) out.push(first + b);
  });
  return out;
};
/** Land by a rule of whole numbers, as speckled as a coast is. */
const speckled = (x: number, y: number): boolean => ((x * 7919 + y * 104_729 + ((x * y) % 13) * 31) % 97 < 30) !== (Math.hypot(x - 40, y - 30) < 22);
const MASKS: [string, LandMask][] = [
  ['a globe', maskOf(128, 64, speckled)],
  ['a window', maskOf(96, 64, speckled)],
  ['a window of no whole number of tiles\' pairs', maskOf(80, 56, speckled)],
  ['a globe with land over its seam', maskOf(128, 64, (x, y) => (x < 5 || x > 120) && y > 20 && y < 40)],
  ['a window with land over its edges', maskOf(64, 64, (x, y) => x < 3 || y > 60 || x === 63)],
  // A pixel by the seam whose corner over it is all that differs; and land with no coast near it.
  ['a globe of land but for a pixel at its seam', maskOf(128, 64, (x, y) => x !== 127 || y !== 30)],
  ['a globe of sea but for a pixel at its seam', maskOf(128, 64, (x, y) => x === 0 && y === 30)],
  ['all sea', maskOf(64, 32, () => false)],
  ['all land', maskOf(64, 32, () => true)],
];

describe('the pixels by a coast', () => {
  it.each(MASKS)('are those that with their eight neighbours are not all one, in row order: %s', (_, m) => {
    expect(found(m)).toEqual(plain(m));
  });

  it('are none where the map is all of a kind', () => {
    for (const [name, m] of MASKS.filter(([name]) => name.startsWith('all'))) expect(found(m).length, name).toBe(0);
    expect(found(MASKS[0]![1]).length).toBeGreaterThan(1000);
  });
});

describe('the finer bits', () => {
  /** A finer coast of `m`: a rule of its own by a coast. */
  const finer = (x: number, y: number): number => ((x * 31 + y * 17 + ((x * y) % 7)) % 5 < 2 ? 1 : 0);
  const patches = (m: LandMask): Uint16Array =>
    Uint16Array.from(plain(m), (c) => {
      const [x, y] = [c % m.w, Math.floor(c / m.w)];
      let v = 0;
      for (let j = 0; j < FINER; j++) for (let i = 0; i < FINER; i++) v |= finer(x * FINER + i, y * FINER + j) << (j * FINER + i);
      return v;
    });

  it('are the file\'s by a coast and the mask\'s everywhere else', () => {
    for (const [name, m] of MASKS) {
      const s = fineShore(m, patches(m));
      const by = new Set(plain(m));
      let wrong = 0;
      for (let y = 0; y < m.h * FINER; y++)
        for (let x = 0; x < m.w * FINER; x++) {
          const c = (y >> 2) * m.w + (x >> 2);
          if (fineBit(m, s, x, y) !== (by.has(c) ? finer(x, y) : maskBit(m, x >> 2, y >> 2) ? 1 : 0)) wrong++;
        }
      expect(wrong, name).toBe(0);
      expect(s.rows.length % TILE_ROWS, name).toBe(0);
      // A tile for each eight by eight that has one by a coast, and for no other.
      expect(new Set([...by].map((c) => (Math.floor(c / m.w) >> 3) * s.tw + ((c % m.w) >> 3))).size, name).toBe(s.rows.length / TILE_ROWS);
      expect([fineBit(m, s, 5, -1), fineBit(m, s, 5, m.h * FINER)], name).toEqual([0, 0]);
      expect(fineBit(m, s, -3, 90), name).toBe(fineBit(m, s, m.w * FINER - 3, 90));
    }
  });

  it('are refused where they are another mask\'s', () => {
    const [, m] = MASKS[0]!;
    const p = patches(m);
    expect(() => fineShore(m, p.subarray(1))).toThrow(/finer pixels for/);
    expect(() => fineShore(m, Uint16Array.from([...p, 0]))).toThrow(/finer pixels for/);
  });

  it('a byte of the mask is a row of a tile, each bit four times', () => {
    for (let b = 0; b < 256; b++) {
      let want = 0;
      for (let i = 0; i < 8; i++) if ((b >> i) & 1) want += 15 * 2 ** (4 * i);
      expect(spread(b)).toBe(want);
    }
  });
});
