/**
 * Roads between neighbouring towns (ROADMAP R440c, ADR-1368): drawn close in, of no effect on the game. The sim
 * has no roads; these are the picture's, made on the page from the towns' places and the coast.
 *
 * **Which towns a road joins:** two towns within `ROAD_REACH` with no third in the circle between them (the
 * Gabriel graph: a town's roads go to its neighbours and not past them, and no two roads cross), where the straight line between them is over land.
 *
 * **Its line** is bent a little to one side by a hash of its two towns, the same at every zoom and after a reload.
 */
import { worldToScreen, type Camera } from '../camera';
import { sizeScale } from '../sizeScale';

/** How far apart two towns a road joins may be, in cells of the map's default size: as many kilometres at each of its sizes. */
export const ROAD_REACH = 12;
/** How far a road's middle is bent from the straight line, of its length, at the most. */
export const ROAD_BEND = 0.12;
/** Floats to a road: its ends (the second's x unfolded from the first's), and its bend (-1..1). */
export const ROAD_FLOATS = 5;

/**
 * The roads of `towns` on a map `w` cells wide, as `ROAD_FLOATS` numbers each. `land(x, y)`: whether a place (x
 * folded onto the map) is land; a road is looked at every eighth of a cell. `reach`: cells of this map.
 */
export function roadNet(towns: readonly { x: number; y: number }[], w: number, wrapX: boolean, land: (x: number, y: number) => boolean, reach = Math.round(ROAD_REACH * sizeScale)): Float32Array {
  // The towns by cell, in the order of the map: those of cell c are `at[start[c]]` to before `at[start[c + 1]]`.
  const rows = towns.reduce((m, t) => Math.max(m, Math.floor(t.y) + 1), 0);
  const start = new Int32Array(rows * w + 1);
  const cellOf = towns.map((t) => Math.floor(t.y) * w + Math.floor(t.x));
  for (const c of cellOf) start[c + 1]!++;
  for (let c = 0; c < rows * w; c++) start[c + 1]! += start[c]!;
  const next = start.slice();
  const at = new Int32Array(towns.length);
  cellOf.forEach((c, i) => (at[next[c]!++] = i));
  /** j's x as seen from i: the short way round on a looping map. */
  const dxOf = (i: number, j: number): number => {
    let dx = towns[j]!.x - towns[i]!.x;
    if (wrapX) dx -= Math.round(dx / w) * w;
    return dx;
  };
  const out: number[] = [];
  const near: number[] = [];
  for (let i = 0; i < towns.length; i++) {
    const a = towns[i]!;
    near.length = 0;
    const [x0, x1] = [Math.floor(a.x) - reach, Math.floor(a.x) + reach];
    // The towns of a run of cells of one row, near enough.
    const look = (row: number, from: number, to: number): void => {
      for (let k = start[row * w + from]!; k < start[row * w + to + 1]!; k++) {
        const j = at[k]!;
        if (j !== i && Math.hypot(dxOf(i, j), towns[j]!.y - a.y) <= reach) near.push(j);
      }
    };
    for (let cy = Math.max(0, Math.floor(a.y) - reach); cy <= Math.min(rows - 1, Math.floor(a.y) + reach); cy++) {
      if (wrapX && x0 < 0) look(cy, w + x0, w - 1);
      look(cy, Math.max(0, x0), Math.min(w - 1, x1));
      if (wrapX && x1 >= w) look(cy, 0, x1 - w);
    }
    for (const j of near) {
      // Each road once, from its lower town.
      if (j < i) continue;
      const dx = dxOf(i, j);
      const dy = towns[j]!.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0) continue;
      let between = false;
      for (const k of near) {
        if (k === j) continue;
        const ix = dxOf(i, k);
        const iy = towns[k]!.y - a.y;
        const jx = dxOf(j, k);
        const jy = towns[k]!.y - towns[j]!.y;
        if (ix * ix + iy * iy + jx * jx + jy * jy < dx * dx + dy * dy) {
          between = true;
          break;
        }
      }
      if (between) continue;
      const steps = Math.ceil(d * 8);
      let dry = true;
      for (let s = 0; s <= steps && dry; s++) {
        const x = a.x + (dx * s) / steps;
        dry = land(wrapX ? ((x % w) + w) % w : x, a.y + (dy * s) / steps);
      }
      if (!dry) continue;
      // A hash of the two towns, whole numbers: the same bend in every engine.
      let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(j + 1, 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
      h ^= h >>> 12;
      out.push(a.x, a.y, a.x + dx, a.y + dy, (h >>> 0) / 0x80000000 - 1);
    }
  }
  return Float32Array.from(out);
}

/**
 * The net of the towns as they stand, kept until a town comes, goes or moves, or the coast is another (ROADMAP R497): a
 * capital that moves sends the cities again and changes no road, and the net of the Earth's 5,758 towns takes 0.2 s.
 */
export class RoadNet {
  roads: Float32Array = new Float32Array(0);
  /** How many times the net was made (tests). */
  made = 0;
  private places: Float64Array | null = null;
  private coast: unknown = null;

  /** The roads of `towns` over `coast`, whose land `land` reads. */
  of(towns: readonly { x: number; y: number }[], w: number, wrapX: boolean, coast: object, land: (x: number, y: number) => boolean): Float32Array {
    const kept = this.places;
    if (kept && this.coast === coast && kept.length === towns.length * 2 && towns.every((t, i) => t.x === kept[2 * i] && t.y === kept[2 * i + 1])) return this.roads;
    this.places = Float64Array.from(towns.flatMap((t) => [t.x, t.y]));
    this.coast = coast;
    this.made++;
    return (this.roads = roadNet(towns, w, wrapX, land));
  }
}

/**
 * Draws the roads in the view (in the CSS-px transform of `ctx`), each copy of the world in `offs`, at `share`
 * of their full strength (the ground's share: they come in with it); how many were drawn.
 */
export function drawRoads(ctx: CanvasRenderingContext2D, roads: Float32Array, cam: Camera, vw: number, vh: number, share: number, offs: readonly number[]): number {
  if (share <= 0 || roads.length === 0) return 0;
  // A path a road: all of them in one path was drawn by the processor and sent over anew each frame, 48 frames a
  // second of 60 at 600 m/px on a large desk (ROADMAP R498).
  const paths: Path2D[] = [];
  const pad = 8;
  for (const off of offs) {
    for (let i = 0; i < roads.length; i += ROAD_FLOATS) {
      const [x0, y0] = worldToScreen(cam, roads[i]! + off, roads[i + 1]!, vw, vh);
      const [x1, y1] = worldToScreen(cam, roads[i + 2]! + off, roads[i + 3]!, vw, vh);
      if (Math.max(x0, x1) < -pad || Math.min(x0, x1) > vw + pad || Math.max(y0, y1) < -pad || Math.min(y0, y1) > vh + pad) continue;
      const bend = roads[i + 4]! * ROAD_BEND;
      const path = new Path2D();
      path.moveTo(x0, y0);
      path.quadraticCurveTo((x0 + x1) / 2 - (y1 - y0) * bend, (y0 + y1) / 2 + (x1 - x0) * bend, x1, y1);
      paths.push(path);
    }
  }
  if (paths.length === 0) return 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = share;
  ctx.strokeStyle = 'rgba(58, 48, 34, 0.6)';
  ctx.lineWidth = 3.4;
  for (const path of paths) ctx.stroke(path);
  ctx.strokeStyle = 'rgba(219, 203, 160, 0.92)';
  ctx.lineWidth = 1.8;
  for (const path of paths) ctx.stroke(path);
  ctx.restore();
  return paths.length;
}
