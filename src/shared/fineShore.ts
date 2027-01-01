/**
 * The coast's finer bits (SPEC §3.1, ROADMAP R515): sixteen to a pixel of the land mask (`landMask.ts`), four by four, for the pixels by a coast, so that close in
 * the drawn coast follows the outline the mask was made from and not the mask's steps of 2.5 km. They are the picture's alone: what stands on land or on water is the
 * mask's to say, and the shader holds the finer line to what the mask says surely (`sureClamp`, `mapShader.ts`; ADR-1365).
 *
 * **The file** has one 16-bit number (little-endian) for each of those pixels, in the mask's row order: its four rows from the top, four bits each, the westernmost the
 * lowest. Which pixels those are (`byCoast`: the pixel and the eight round it are not all one) the mask itself tells, as its own file has it: before the islets that a
 * world adds to it (`addIslet`), which have no finer coast.
 *
 * **In use** the bits are in tiles of eight by eight of the mask's pixels, one number of 32 bits to a row of a tile: a row of a tile is a byte of the mask.
 */
import type { LandMask } from './landMask';

/** Finer bits to a side of the mask's pixel. */
export const FINER = 4;
/** The mask's pixels to a side of a tile. */
export const TILE_PIXELS = 8;
/** Rows of finer bits in a tile, and finer bits in a row. */
export const TILE_ROWS = TILE_PIXELS * FINER;

export interface FineShore {
  /** Tiles across and down the mask. */
  tw: number;
  th: number;
  /** By tile of the mask: one more than its number in `rows`; 0 where it has no coast, and the mask's own pixels are all there is to know. */
  which: Uint32Array;
  /** The tiles' rows, `TILE_ROWS` to a tile, the westernmost bit the lowest. */
  rows: Uint32Array;
}

/** Whether a map of this mask goes round: the whole globe's is twice as wide as high (`frameOf`, `projection.ts`); a window has edges. */
const round = (mask: LandMask): boolean => mask.w === 2 * mask.h;

/** Pixels to a word of the mask as it is gone through. */
export const WORD = 16;

/**
 * Calls `f` for each `WORD` pixels of the mask that have one by a coast among them, in row order: the first's number (row by row), and which of them are (the lowest bit
 * the first). Beyond the edge of a window, and above and below the map, a pixel's neighbour is taken for what the pixel at the edge is.
 */
export function byCoast(mask: LandMask, f: (first: number, are: number) => void): void {
  const { w, h } = mask;
  if (w % WORD !== 0 || mask.bits.byteOffset % 2 !== 0) throw new Error(`a mask of ${w} pixels across`);
  const words = new Uint16Array(mask.bits.buffer, mask.bits.byteOffset, (w * h) / WORD);
  const n = w / WORD;
  const wraps = round(mask);
  for (let y = 0; y < h; y++) {
    const me = y * n;
    const up = y > 0 ? me - n : me;
    const down = y < h - 1 ? me + n : me;
    // What the three rows' words have in common (`all`) and what any of them has, of the word before, the word and the word after it.
    let all = words[up]! & words[me]! & words[down]!;
    let any = words[up]! | words[me]! | words[down]!;
    const last = n - 1;
    let wa = wraps ? (words[up + last]! & words[me + last]! & words[down + last]!) >> 15 : all & 1;
    let wo = wraps ? (words[up + last]! | words[me + last]! | words[down + last]!) >> 15 : any & 1;
    const [firstAll, firstAny] = [all, any];
    for (let i = 0; i < n; i++) {
      const e = i + 1;
      const ea = e < n ? words[up + e]! & words[me + e]! & words[down + e]! : wraps ? firstAll : all >> 15;
      const eo = e < n ? words[up + e]! | words[me + e]! | words[down + e]! : wraps ? firstAny : any >> 15;
      // Most of the map is all sea or all land.
      if (!(any === 0 && wo === 0 && (eo & 1) === 0) && !(all === 0xffff && wa === 1 && (ea & 1) === 1)) {
        const are = (any | (any << 1) | wo | (any >> 1) | (eo << 15)) & ~(all & ((all << 1) | wa) & ((all >> 1) | (ea << 15))) & 0xffff;
        if (are !== 0) f((me + i) * WORD, are);
      }
      wa = all >> 15;
      wo = any >> 15;
      all = ea;
      any = eo;
    }
  }
}

/** A byte of the mask as a row of a tile: each of its bits four times. */
export function spread(b: number): number {
  let x = (b | (b << 12)) & 0x000f000f;
  x = (x | (x << 6)) & 0x03030303;
  x = (x | (x << 3)) & 0x11111111;
  return (x * 15) >>> 0;
}

/** The finer bits of `mask` out of the file's numbers; throws where they are not one to each pixel by a coast of this mask. */
export function fineShore(mask: LandMask, patches: Uint16Array): FineShore {
  const [tw, th] = [mask.w / TILE_PIXELS, mask.h / TILE_PIXELS];
  if (!Number.isInteger(tw) || !Number.isInteger(th)) throw new Error(`a mask of ${mask.w} × ${mask.h} in tiles of ${TILE_PIXELS}`);
  const which = new Uint32Array(tw * th);
  const firsts: number[] = [];
  const ares: number[] = [];
  let tiles = 0;
  byCoast(mask, (first, are) => {
    firsts.push(first);
    ares.push(are);
    const y = Math.floor(first / mask.w);
    const t = (y >> 3) * tw + ((first - y * mask.w) >> 3);
    for (let k = 0; k < WORD / TILE_PIXELS; k++) if (((are >> (8 * k)) & 255) !== 0 && which[t + k] === 0) which[t + k] = ++tiles;
  });
  const rows = new Uint32Array(tiles * TILE_ROWS);
  // What the mask says, and over it what the file does.
  for (let t = 0; t < which.length; t++) {
    const k = which[t]!;
    if (k === 0) continue;
    const at = Math.floor(t / tw) * TILE_PIXELS * tw + (t % tw);
    for (let y = 0; y < TILE_PIXELS; y++) rows.fill(spread(mask.bits[at + y * tw]!), (k - 1) * TILE_ROWS + y * FINER, (k - 1) * TILE_ROWS + (y + 1) * FINER);
  }
  let p = 0;
  for (let i = 0; i < firsts.length; i++) {
    const y = Math.floor(firsts[i]! / mask.w);
    const x = firsts[i]! - y * mask.w;
    let left = ares[i]!;
    while (left !== 0) {
      const b = 31 - Math.clz32(left & -left);
      left &= left - 1;
      const v = patches[p++] ?? 0;
      const at = (which[(y >> 3) * tw + ((x + b) >> 3)]! - 1) * TILE_ROWS + (y & 7) * FINER;
      const s = ((x + b) & 7) * FINER;
      for (let j = 0; j < FINER; j++) rows[at + j] = (rows[at + j]! & ~(15 << s)) | (((v >> (4 * j)) & 15) << s);
    }
  }
  if (p !== patches.length) throw new Error(`${patches.length} finer pixels for ${p} by a coast`);
  return { tw, th, which, rows };
}

/** The finer bit (`x`, `y`) of the coast, 1 land: the file's by a coast, else its mask pixel's; `x` goes round the globe, above and below the map there is no land. */
export function fineBit(mask: LandMask, shore: FineShore, x: number, y: number): number {
  const w = mask.w * FINER;
  if (y < 0 || y >= mask.h * FINER) return 0;
  x = ((x % w) + w) % w;
  const k = shore.which[(y >> 5) * shore.tw + (x >> 5)]!;
  const row = k > 0 ? shore.rows[(k - 1) * TILE_ROWS + (y & 31)]! : spread(mask.bits[(y >> 2) * shore.tw + (x >> 5)]!);
  return (row >>> (x & 31)) & 1;
}
