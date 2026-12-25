/**
 * Land coverage for the renderer's coastline (PLAN 1.28b): the 1-bit land mask
 * (LSB-first, row-major, `maskW × maskH`) reduced by `factor` in each axis to a byte per texel
 * holding the land fraction of its factor × factor block (0…255). Sampled bilinearly and
 * thresholded at 0.5, it yields a smooth coastline at sub-texel precision.
 */
export interface LandCoverage {
  w: number;
  h: number;
  data: Uint8Array;
}

export function buildLandCoverage(bits: Uint8Array, maskW: number, maskH: number, factor: number): LandCoverage {
  const w = Math.floor(maskW / factor);
  const h = Math.floor(maskH / factor);
  const data = new Uint8Array(w * h);
  const area = factor * factor;
  if (factor === 4 && maskW % 8 === 0) return { w, h, data: byNibbles(bits, maskW / 8, data, w, h) };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let dy = 0; dy < factor; dy++) {
        const row = (y * factor + dy) * maskW;
        for (let dx = 0; dx < factor; dx++) {
          const i = row + x * factor + dx;
          n += (bits[i >> 3]! >> (i & 7)) & 1;
        }
      }
      data[y * w + x] = Math.round((n * 255) / area);
    }
  }
  return { w, h, data };
}

/** `buildLandCoverage` by 4: a byte of the mask is four pixels of each of two texels, counted from a table. */
function byNibbles(bits: Uint8Array, stride: number, data: Uint8Array, w: number, h: number): Uint8Array {
  const count = Uint8Array.from({ length: 16 }, (_, v) => (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1) + (v >> 3));
  const share = Uint8Array.from({ length: 17 }, (_, n) => Math.round((n * 255) / 16));
  for (let y = 0; y < h; y++) {
    const r0 = y * 4 * stride;
    const r1 = r0 + stride;
    const r2 = r1 + stride;
    const r3 = r2 + stride;
    let at = y * w;
    for (let b = 0; b < stride; b++, at += 2) {
      const p = bits[r0 + b]!;
      const q = bits[r1 + b]!;
      const r = bits[r2 + b]!;
      const s = bits[r3 + b]!;
      if ((p | q | r | s) === 0) continue;
      data[at] = share[count[p & 15]! + count[q & 15]! + count[r & 15]! + count[s & 15]!]!;
      data[at + 1] = share[count[p >> 4]! + count[q >> 4]! + count[r >> 4]! + count[s >> 4]!]!;
    }
  }
  return data;
}
