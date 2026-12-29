/**
 * Map projection (ADR-7): Miller cylindrical, cropped to 80°N … 64.165°S so the projected
 * extent is exactly 2:1 (width 2π, height π in Miller units). Every size of the globe is W×H with
 * W = 2H and square cells in projected space.
 *
 * A map can be a window on it (ROADMAP R531, ADR-1422): a part of the same projection with cells of its own size (`WINDOWS`). Its width and
 * height say which part it is (`frameOf`): twice as wide as high is the whole globe, and each window has a shape of its own.
 *
 * Uses dmath, so the offline data tools and the in-worker rasterizer produce identical bits.
 */
import { atan, cos, exp, log, PI, tan } from '../core/dmath';

const DEG = PI / 180;
const QUARTER_PI = PI / 4;

/** Miller y for latitude φ (radians). */
export function millerY(phi: number): number {
  return 1.25 * log(tan(QUARTER_PI + 0.4 * phi));
}

/** Latitude (radians) for Miller y. */
export function millerLat(y: number): number {
  return (atan(exp(y / 1.25)) - QUARTER_PI) / 0.4;
}

export const LAT_TOP_DEG = 80;
/** Miller y of the top edge. */
export const Y_TOP = millerY(LAT_TOP_DEG * DEG);
/** Miller y of the bottom edge (height π below the top). */
export const Y_BOTTOM = Y_TOP - PI;
/** ≈ −64.165°. */
export const LAT_BOTTOM_DEG = millerLat(Y_BOTTOM) / DEG;

/** The part of the projection that a map shows, in its normalised coordinates: its west and its north edge, and what it is across and down. */
export interface Frame {
  readonly u: number;
  readonly v: number;
  readonly du: number;
  readonly dv: number;
}

export const GLOBE: Frame = { u: 0, v: 0, du: 1, dv: 1 };

/** The cells across the globe that the windows are cut by: their edges are edges of its cells, and of those of the globe's own sizes. */
export const CUT_W = 8192;

/**
 * The windows that are maps of their own (`data/maps/<name>/map.json`, held to it by a test), in cells of a globe CUT_W across: west, north, across, down.
 * Europe: 26° W to 66.4° E and 72.5° to 20.3° N, from the easternmost Azores to beyond the Urals, from the North Cape into the Sahara: all the land the
 * states of 1848 hold but the islands of the ice, and south of it as much as the bar at the foot of the page covers (ADR-1412, ADR-1422).
 */
export const WINDOWS = { europe: [3504, 352, 2104, 1568] } as const;

export type WindowId = keyof typeof WINDOWS;

const FRAMES = (Object.entries(WINDOWS) as [WindowId, (typeof WINDOWS)[WindowId]][]).map(([id, [x, y, w, h]]) => ({ id, w, h, frame: { u: x / CUT_W, v: (2 * y) / CUT_W, du: w / CUT_W, dv: (2 * h) / CUT_W } as Frame }));

/** The window a map of `w` × `h` cells is, by its shape; null for the whole globe. */
export function windowOf(w: number, h: number): WindowId | null {
  for (const f of FRAMES) if (w * f.h === h * f.w) return f.id;
  return null;
}

/** What a map of `w` × `h` cells shows: the window of that shape; every other map is the whole globe. */
export function frameOf(w: number, h: number): Frame {
  for (const f of FRAMES) if (w * f.h === h * f.w) return f.frame;
  return GLOBE;
}

/** Whether a map of `w` × `h` cells can go round: the whole globe. A window has edges. */
export const goesRound = (w: number, h: number): boolean => frameOf(w, h) === GLOBE;

/**
 * Projects lon/lat (degrees) to normalised map coordinates u ∈ [0, 1) (west → east from
 * −180°) and v ∈ [0, 1] (north → south); of the map `frame`, under 0 or over 1 where the place is not on it. Multiply by W / H for cell units.
 */
export function project(lonDeg: number, latDeg: number, frame: Frame = GLOBE): [number, number] {
  const u = (lonDeg + 180) / 360;
  const v = (Y_TOP - millerY(latDeg * DEG)) / PI;
  return [(u - frame.u) / frame.du, (v - frame.v) / frame.dv];
}

/** Inverse of `project`: normalised (u, v) → [lonDeg, latDeg]. */
export function unproject(u: number, v: number, frame: Frame = GLOBE): [number, number] {
  return [(frame.u + u * frame.du) * 360 - 180, latOf(v, frame) / DEG];
}

/** The latitude (radians) at the normalised `v` of the map `frame`. */
export function latOf(v: number, frame: Frame = GLOBE): number {
  return millerLat(Y_TOP - (frame.v + v * frame.dv) * PI);
}

/** The earth map's default width (M), cells: the size the data's reaches are given at (ADR-416; `map.json`'s `defaultSize`, held to it by a test). */
export const DEFAULT_W = 2048;

/** The cells of a map of `w` × `h` cells to one of the globe's default size (`World.sizeScale`). */
export function scaleOf(w: number, h: number): number {
  return w / (DEFAULT_W * frameOf(w, h).du);
}

/** A reach of `cells` cells of the default size, on a map of `w` × `h` cells (`World.atSize` before there is a world). */
export function atWidth(w: number, h: number, cells: number): number {
  return cells * scaleOf(w, h);
}

/** A snap of `cells` default cells onto the raster from a point in degrees, on a map of `w` × `h`: the larger of its cells and its km (`World.atSizeSnap`). */
export function atWidthSnap(w: number, h: number, cells: number): number {
  return cells * Math.max(1, scaleOf(w, h));
}

/** Equatorial km per cell for a map of `w` × `h` cells; the globe's, where only its width is given. */
export function kmPerCell(w: number, h: number = w / 2): number {
  return (40075.017 * frameOf(w, h).du) / w;
}

/**
 * Per-row true-scale factors (SPEC §3.1): true km per projected km. Miller stretches x by
 * sec φ and y by dY/dφ = 1 / cos(0.8φ), so kx = cos φ and ky = cos(0.8φ) at the row centre.
 */
export function rowScales(h: number, frame: Frame = GLOBE): { kx: Float64Array; ky: Float64Array } {
  const kx = new Float64Array(h);
  const ky = new Float64Array(h);
  for (let r = 0; r < h; r++) {
    const phi = latOf((r + 0.5) / h, frame);
    kx[r] = cos(phi);
    ky[r] = cos(0.8 * phi);
  }
  return { kx, ky };
}
