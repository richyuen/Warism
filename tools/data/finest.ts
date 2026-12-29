// The heights and the ground of a window at its finest cells, half as wide as the globe's finest (ROADMAP R541, ADR-1434): out of the sources
// themselves, ETOPO's heights and Natural Earth's land cover, both in pixels of a minute of arc (`PX_PER_DEG`), some four or five to a cell at 48° N.
//
// So few are not counted whole: a cell takes of each the part it covers (`spans`), or a plain slope would ripple by the cells that got two and those that got three.
//    - heights: the mean over the cell (`cellHeights`);
//    - ground: by the globe's rule (`groundOf`), asked of the land about each cell as wide as a cell of the globe's finest (`ABOUT`): the land cover is
//      dithered, and by its own few pixels every other cell of a wood would be none. A cell lower than that land is a valley's: hills and
//      mountains are told there by its own relief, so that a valley's floor is open between them.
import { fromFile, type GeoTIFFImage } from 'geotiff';
import { quantizeOcean } from '../../src/shared/elevation';
import { Terrain } from '../../src/shared/terrain';
import { frameOf, latOf, unproject } from '../../src/sim/data/projection';
import { exemplarsOf, fillUnset, forestPixel, groundOf, wetCells, type Exemplar, type Sources } from './terrain';

/** The pixels of the two sources to a degree, from 180° W and from 90° N. */
export const PX_PER_DEG = 60;
/** The width of the land about a cell that its ground is told by, in cells: one of the globe's finest. */
export const ABOUT = 2;
/** The deviations (m) within a cell itself that tell hills and mountains in a valley: as much of Europe's land has them as has the globe's (`HILLS_STD_M`, `MOUNTAIN_STD_M`) within `ABOUT` cells. */
export const VALLEY_HILLS_STD_M = 75;
export const VALLEY_MOUNTAIN_STD_M = 200;
/** Heights of land are told to so many metres: the source is no truer, and the file is a fifth smaller than to the metre. */
export const LAND_QUANTUM_M = 5;

/** The pixels of a line that each of some spans along it covers, and what part of the span each is: those of span `i` from `at[i]` to `at[i + 1]`. */
export interface Spans {
  at: Int32Array;
  px: Int32Array;
  part: Float64Array;
}

/** A span `cells` cells wide about the middle of each of `n` cells; `edge`: where on the line (in pixels) the edge before a cell is. */
export function spans(n: number, cells: number, edge: (cell: number) => number): Spans {
  const at = new Int32Array(n + 1);
  const px: number[] = [];
  const part: number[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [edge(i + 0.5 - cells / 2), edge(i + 0.5 + cells / 2)];
    for (let p = Math.floor(a); p < b; p++) {
      px.push(p);
      part.push((Math.min(b, p + 1) - Math.max(a, p)) / (b - a));
    }
    at[i + 1] = px.length;
  }
  return { at, px: Int32Array.from(px), part: Float64Array.from(part) };
}

/** For each cell, row by row, the sum of `value` over the pixels of its spans by their parts: its mean over the cell. The raster is `pw` across. */
export function overCells(across: Spans, down: Spans, pw: number, value: (pixel: number) => number): Float64Array {
  const [w, h] = [across.at.length - 1, down.at.length - 1];
  const out = new Float64Array(w * h);
  const rows = new Map<number, Float64Array>();
  const rowOf = (p: number): Float64Array => {
    let row = rows.get(p);
    if (row) return row;
    row = new Float64Array(w);
    for (let x = 0; x < w; x++) for (let j = across.at[x]!; j < across.at[x + 1]!; j++) row[x]! += value(p * pw + across.px[j]!) * across.part[j]!;
    rows.set(p, row);
    return row;
  };
  for (let y = 0; y < h; y++) {
    for (let j = down.at[y]!; j < down.at[y + 1]!; j++) {
      const row = rowOf(down.px[j]!);
      const part = down.part[j]!;
      for (let x = 0; x < w; x++) out[y * w + x]! += row[x]! * part;
    }
    // The rows above the next cell's are done with.
    for (const p of rows.keys()) if (y + 1 < h && p < down.px[down.at[y + 1]!]!) rows.delete(p);
  }
  return out;
}

/**
 * The height of each cell (m): of one of land (`land`) that of its land, the sea in it as level, else a cliff would be a slope down to the sea's floor; of one of the
 * sea the depth of its water, without the land in it; of a lake, whose surface the source has, and of land that is all under the sea's level, the mean.
 */
export function cellHeights(land: Uint8Array, across: Spans, down: Spans, pw: number, height: (pixel: number) => number): Int16Array {
  const mean = overCells(across, down, pw, height);
  const above = overCells(across, down, pw, (i) => Math.max(0, height(i)));
  const wet = overCells(across, down, pw, (i) => (height(i) < 0 ? 1 : 0));
  return Int16Array.from(mean, (m, c) => {
    const v = land[c] ? (above[c]! > 0 ? above[c]! : m) : wet[c]! >= 0.5 ? (m - above[c]!) / wet[c]! : m;
    return v < 0 ? quantizeOcean(Math.round(v)) : Math.round(v / LAND_QUANTUM_M) * LAND_QUANTUM_M;
  });
}

/** The heights of the land under some spans: the share of land in each, its mean height and its deviation (m), the sea's level at the least. */
export function reliefOf(across: Spans, down: Spans, pw: number, isLand: (pixel: number) => boolean, height: (pixel: number) => number): { land: Float64Array; mean: Float64Array; std: Float64Array } {
  const up = (i: number): number => (isLand(i) ? Math.max(0, height(i)) : 0);
  const land = overCells(across, down, pw, (i) => (isLand(i) ? 1 : 0));
  const mean = overCells(across, down, pw, up).map((s, c) => (land[c]! > 0 ? s / land[c]! : 0));
  const std = overCells(across, down, pw, (i) => up(i) ** 2).map((s, c) => (land[c]! > 0 ? Math.sqrt(Math.max(0, s / land[c]! - mean[c]! ** 2)) : 0));
  return { land, mean, std };
}

/** A piece of the sources, `pw` pixels across, and where the cells of a map lie on it: the spans of those `cells` cells wide, across and down. */
export interface Piece {
  pw: number;
  /** The land cover, three colours to a pixel; the sea is pure white. */
  rgb: Uint8Array;
  metres: Float32Array;
  lines: (cells: number) => [Spans, Spans];
}

const UNSET = 255;

/** The heights and the ground of the cells of a map, `w` across, whose land is `land` (1 a cell of land). `marsh`: those in a wetland's outline; `absLat`: a row's degrees from the equator. */
export function finestOf(w: number, land: Uint8Array, piece: Piece, exemplars: readonly Exemplar[], marsh: Uint8Array, absLat: (row: number) => number): { heights: Int16Array; ground: Uint8Array } {
  const { pw, rgb, metres, lines } = piece;
  const height = (i: number): number => metres[i]!;
  const isLand = (i: number): boolean => !(rgb[3 * i] === 255 && rgb[3 * i + 1] === 255 && rgb[3 * i + 2] === 255);
  const [across, down] = lines(1);
  const heights = cellHeights(land, across, down, pw, height);
  const own = reliefOf(across, down, pw, isLand, height);
  const wide = lines(ABOUT);
  const about = reliefOf(...wide, pw, isLand, height);
  const isForest = forestPixel(exemplars);
  const share = (value: (i: number) => number): Float64Array => overCells(...wide, pw, (i) => (isLand(i) ? value(i) : 0)).map((s, c) => (about.land[c]! > 0 ? s / about.land[c]! : 0));
  const [r, g, b] = [0, 1, 2].map((k) => share((i) => rgb[3 * i + k]!)) as [Float64Array, Float64Array, Float64Array];
  const forest = share((i) => (isForest(rgb[3 * i]!, rgb[3 * i + 1]!, rgb[3 * i + 2]!) ? 1 : 0));
  const ground = Uint8Array.from(land, (l, c) => {
    if (!l) return Terrain.Water;
    if (about.land[c] === 0) return UNSET;
    const cell = { r: r[c]!, g: g[c]!, b: b[c]!, forest: forest[c]!, mean: about.mean[c]!, std: about.std[c]!, marsh: marsh[c] === 1, absLat: absLat(Math.floor(c / w)) };
    const valley = own.land[c]! > 0 && own.mean[c]! < about.mean[c]!;
    return valley ? groundOf(cell, exemplars, own.std[c]!, VALLEY_HILLS_STD_M, VALLEY_MOUNTAIN_STD_M) : groundOf(cell, exemplars);
  });
  fillUnset(ground, w, land.length / w, UNSET, false);
  return { heights, ground };
}

/** `finestOf` of the map of `w` × `h` cells, out of the sources' files. */
export async function buildFinest(w: number, h: number, land: Uint8Array, src: Sources): Promise<{ heights: Int16Array; ground: Uint8Array }> {
  const open = async (path: string): Promise<GeoTIFFImage> => {
    const img = await (await fromFile(path)).getImage();
    if (img.getWidth() !== 360 * PX_PER_DEG || img.getHeight() !== 180 * PX_PER_DEG) throw new Error(`${path} is not in pixels of a minute of arc`);
    return img;
  };
  const [cover, relief] = [await open(src.ne1Path), await open(src.etopoPath)];
  const frame = frameOf(w, h);
  const west = (c: number): number => (unproject(c / w, 0, frame)[0] + 180) * PX_PER_DEG;
  const north = (r: number): number => (90 - unproject(0, r / h, frame)[1]) * PX_PER_DEG;
  // The part of the sources that the spans of the outermost cells reach.
  const [x0, x1] = [Math.floor(west(0.5 - ABOUT / 2)), Math.ceil(west(w - 0.5 + ABOUT / 2))];
  const [y0, y1] = [Math.floor(north(0.5 - ABOUT / 2)), Math.ceil(north(h - 0.5 + ABOUT / 2))];
  const window = [x0, y0, x1, y1];
  const piece: Piece = {
    pw: x1 - x0,
    rgb: (await cover.readRasters({ window, interleave: true })) as unknown as Uint8Array,
    metres: (await relief.readRasters({ window, samples: [0], interleave: true })) as unknown as Float32Array,
    lines: (cells) => [spans(w, cells, (c) => west(c) - x0), spans(h, cells, (r) => north(r) - y0)],
  };
  return finestOf(w, land, piece, await exemplarsOf(cover), wetCells(src.wetlands, w, h), (row) => Math.abs((latOf((row + 0.5) / h, frame) * 180) / Math.PI));
}
