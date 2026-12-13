/**
 * The diorama's ground (ADR-1266): one piece of country, sculpted in Blender (`tools/diorama/build_assets.py`),
 * with no tile to it. The script writes the ground twice from the same figures: the mesh the page draws
 * (`models/land-*.glb`) and this, its account of it (`models/land-*.json`): the height of the ground and its
 * kind (the game's terrain classes) at each point of a grid, the bridge, the trees and rocks that stand in the
 * way, and where each side forms up. A ball stands on what is drawn, and the battle is fought on what is seen.
 *
 * The field's middle is at 0, 0: x runs east, y south (the page's x and z), heights up from the water at 0.
 * Pure: no page, no model.
 */
import { enterHours, Terrain, type UnitRule } from './rules';

/** A map's sidecar, as the script writes it. */
export interface LandFile {
  name: string;
  /** The field: across and deep. */
  size: readonly number[];
  /** The grid: `cols` by `rows` points `cell` apart from `origin`, its north-west corner, row by row from the north. */
  cell: number;
  cols: number;
  rows: number;
  origin: readonly number[];
  /** The ground's height at each point: `min` + `step` × a number of 16 bits (base64, the low byte first). */
  heights: { min: number; step: number; data: string };
  /** The ground's kind at each point: a `Terrain` code a byte (base64). */
  kinds: string;
  /** The bridge, along x: its middle, half its length and its width, the height of its ends and its rise between them. */
  bridge: { at: readonly number[]; half: readonly number[]; ends: number; hump: number } | null;
  /** Where each side forms up: the middle of its line. */
  deploy: readonly (readonly number[])[];
  /** Where the town's flag flies. */
  town: readonly number[];
  /** The mill: where it stands and how it is turned (radians), for the page. */
  mill?: readonly number[];
  /** Trees: x, y, the ground's height there, which, size, turn (radians), six numbers a tree. */
  trees: readonly number[];
  /** The names of the trees' models, by `which`. */
  treeKinds: readonly string[];
  /** What stands in a ball's way: x, y, radius, three numbers each (trunks and rocks). */
  solids: readonly number[];
}

export interface Point {
  x: number;
  y: number;
}

export interface Bridge {
  x: number;
  y: number;
  halfLength: number;
  halfWidth: number;
  ends: number;
  hump: number;
}

export interface Solid {
  x: number;
  y: number;
  r: number;
}

/** The grid a march is found on: points `step` apart over the field. */
export interface Nav {
  step: number;
  cols: number;
  rows: number;
  x0: number;
  y0: number;
  /** By unit: hours to cross a unit of ground at each point, Infinity where it cannot stand. */
  costs: Map<string, Float32Array>;
}

export interface Land {
  name: string;
  /** The field: across (x from −w/2) and deep (y from −d/2). */
  w: number;
  d: number;
  cell: number;
  cols: number;
  rows: number;
  x0: number;
  y0: number;
  ground: Float32Array;
  kinds: Uint8Array;
  bridge: Bridge | null;
  deploy: readonly [Point, Point];
  town: Point;
  mill: { x: number; y: number; turn: number } | null;
  /** Trees, on the field and about it: where each stands (`h`: the ground's height there), which, how big, how turned. */
  trees: readonly { x: number; y: number; h: number; kind: string; size: number; turn: number }[];
  solids: readonly Solid[];
  /** The solids by cell of a coarse grid, for those about a point. */
  solidCells: Map<number, Solid[]>;
  nav: Nav;
}

/** A seeded stream of numbers in [0, 1) (mulberry32). */
export function stream(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [0, 1) from three: the same everywhere, no state (murmur3's finalizer, as `flagPixels.ts` mixes). */
export function hash01(a: number, b: number, c: number): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ (b | 0);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) ^ (c | 0);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function bytes(base64: string): Uint8Array {
  const text = atob(base64);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

/** The step of the grid a march is found on, and the side of a cell of the solids' grid. */
const NAV_STEP = 0.5;
const SOLID_CELL = 2;
const solidKey = (x: number, y: number): number => (Math.floor(x / SOLID_CELL) + 512) * 1024 + Math.floor(y / SOLID_CELL) + 512;

export function decodeLand(file: LandFile): Land {
  const n = file.cols * file.rows;
  const raw = bytes(file.heights.data);
  const kinds = bytes(file.kinds);
  if (raw.length !== n * 2 || kinds.length !== n) throw new Error(`land ${file.name}: a grid of ${file.cols} by ${file.rows} with ${raw.length} bytes of heights and ${kinds.length} of kinds`);
  const ground = new Float32Array(n);
  for (let i = 0; i < n; i++) ground[i] = file.heights.min + file.heights.step * (raw[i * 2]! | (raw[i * 2 + 1]! << 8));
  const [w, d] = file.size as [number, number];
  const point = (p: readonly number[]): Point => ({ x: p[0]!, y: p[1]! });
  const trees: Land['trees'][number][] = [];
  for (let i = 0; i + 5 < file.trees.length; i += 6) {
    trees.push({ x: file.trees[i]!, y: file.trees[i + 1]!, h: file.trees[i + 2]!, kind: file.treeKinds[file.trees[i + 3]!] ?? '', size: file.trees[i + 4]!, turn: file.trees[i + 5]! });
  }
  const solids: Solid[] = [];
  const solidCells = new Map<number, Solid[]>();
  for (let i = 0; i + 2 < file.solids.length; i += 3) {
    const s: Solid = { x: file.solids[i]!, y: file.solids[i + 1]!, r: file.solids[i + 2]! };
    solids.push(s);
    const key = solidKey(s.x, s.y);
    const list = solidCells.get(key);
    if (list) list.push(s);
    else solidCells.set(key, [s]);
  }
  const b = file.bridge;
  return {
    name: file.name,
    w,
    d,
    cell: file.cell,
    cols: file.cols,
    rows: file.rows,
    x0: file.origin[0]!,
    y0: file.origin[1]!,
    ground,
    kinds,
    bridge: b ? { x: b.at[0]!, y: b.at[1]!, halfLength: b.half[0]!, halfWidth: b.half[1]!, ends: b.ends, hump: b.hump } : null,
    deploy: [point(file.deploy[0]!), point(file.deploy[1]!)],
    town: point(file.town),
    mill: file.mill ? { x: file.mill[0]!, y: file.mill[1]!, turn: file.mill[2] ?? 0 } : null,
    trees,
    solids,
    solidCells,
    nav: {
      step: NAV_STEP,
      cols: Math.round(w / NAV_STEP) + 1,
      rows: Math.round(d / NAV_STEP) + 1,
      x0: -w / 2,
      y0: -d / 2,
      costs: new Map(),
    },
  };
}

/**
 * The ground's height at a point, as the mesh has it: each square of the grid is two triangles, cut from its
 * north-west corner to its south-east. Past the grid's edge, the edge's.
 */
export function groundAt(land: Land, x: number, y: number): number {
  const fx = Math.min(land.cols - 1, Math.max(0, (x - land.x0) / land.cell));
  const fy = Math.min(land.rows - 1, Math.max(0, (y - land.y0) / land.cell));
  const i = Math.min(land.cols - 2, Math.floor(fx));
  const j = Math.min(land.rows - 2, Math.floor(fy));
  const u = fx - i;
  const v = fy - j;
  const k = j * land.cols + i;
  const a = land.ground[k]!;
  const b = land.ground[k + 1]!;
  const c = land.ground[k + land.cols]!;
  const e = land.ground[k + land.cols + 1]!;
  return v >= u ? a + (c - a) * v + (e - c) * u : a + (b - a) * u + (e - b) * v;
}

/** The height of the bridge's deck over a point, or null off the bridge. */
export function deckAt(land: Land, x: number, y: number): number | null {
  const b = land.bridge;
  if (!b || Math.abs(y - b.y) > b.halfWidth || Math.abs(x - b.x) > b.halfLength) return null;
  const t = (x - b.x + b.halfLength) / (2 * b.halfLength);
  return b.ends + b.hump * Math.sin(Math.PI * t);
}

/** The height a ball stands at: the ground's, or the bridge's deck over it. */
export function heightAt(land: Land, x: number, y: number): number {
  const g = groundAt(land, x, y);
  const deck = deckAt(land, x, y);
  return deck === null ? g : Math.max(g, deck);
}

/** The ground's kind at a point (a `Terrain` code): that of the grid's nearest point; the bridge is firm ground. */
export function kindAt(land: Land, x: number, y: number): number {
  if (deckAt(land, x, y) !== null) return Terrain.plains;
  const i = Math.min(land.cols - 1, Math.max(0, Math.round((x - land.x0) / land.cell)));
  const j = Math.min(land.rows - 1, Math.max(0, Math.round((y - land.y0) / land.cell)));
  return land.kinds[j * land.cols + i]!;
}

/** Whether a point is on the field. */
export const onField = (land: Land, x: number, y: number): boolean => Math.abs(x) <= land.w / 2 && Math.abs(y) <= land.d / 2;

/** Whether a unit can stand at a point: on the field, on ground it can enter. */
export function canStand(land: Land, rule: UnitRule, x: number, y: number): boolean {
  return onField(land, x, y) && enterHours(rule, kindAt(land, x, y)) !== Infinity;
}

/** The solids within `reach` of a point. */
export function solidsNear(land: Land, x: number, y: number, reach: number, out: Solid[] = []): Solid[] {
  out.length = 0;
  const i0 = Math.floor((x - reach) / SOLID_CELL);
  const i1 = Math.floor((x + reach) / SOLID_CELL);
  const j0 = Math.floor((y - reach) / SOLID_CELL);
  const j1 = Math.floor((y + reach) / SOLID_CELL);
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) {
      const list = land.solidCells.get((i + 512) * 1024 + j + 512);
      if (list) for (const s of list) out.push(s);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Marches: a grid of points over the field, a way found on it and pulled straight
// ---------------------------------------------------------------------------------------------------

export const navX = (nav: Nav, node: number): number => nav.x0 + (node % nav.cols) * nav.step;
export const navY = (nav: Nav, node: number): number => nav.y0 + Math.floor(node / nav.cols) * nav.step;

/** The grid's point nearest a place. */
export function navNode(nav: Nav, x: number, y: number): number {
  const i = Math.min(nav.cols - 1, Math.max(0, Math.round((x - nav.x0) / nav.step)));
  const j = Math.min(nav.rows - 1, Math.max(0, Math.round((y - nav.y0) / nav.step)));
  return j * nav.cols + i;
}

/** How far about a point of the grid the ground must be open for a unit to march by it. */
const CLEAR = 0.2;
/** The share of its footprint an element keeps from a trunk or a rock: a ball brushes by a tree. */
export const SOLID_SHARE = 0.6;

/**
 * Hours a unit takes to cross a unit of ground at each point of the grid; Infinity where it cannot stand, or
 * where ground it cannot enter is within `CLEAR`: a march keeps off the water's edge and a wall's corner; and
 * where a trunk or a rock would not let it stand: a march goes round a tree, and round three stooks in a row.
 */
export function navCost(land: Land, rule: UnitRule): Float32Array {
  const had = land.nav.costs.get(rule.id);
  if (had) return had;
  const { nav } = land;
  const cost = new Float32Array(nav.cols * nav.rows);
  for (let n = 0; n < cost.length; n++) {
    const x = navX(nav, n);
    const y = navY(nav, n);
    let c = enterHours(rule, kindAt(land, x, y));
    for (const [dx, dy] of [[CLEAR, CLEAR], [CLEAR, -CLEAR], [-CLEAR, CLEAR], [-CLEAR, -CLEAR]] as const) {
      // The field's edge is open: only ground that cannot be entered closes a point.
      const px = Math.min(land.w / 2, Math.max(-land.w / 2, x + dx));
      const py = Math.min(land.d / 2, Math.max(-land.d / 2, y + dy));
      if (enterHours(rule, kindAt(land, px, py)) === Infinity) c = Infinity;
    }
    cost[n] = c;
  }
  for (const s of land.solids) {
    const r = s.r + rule.radius * SOLID_SHARE + 0.03;
    const i0 = Math.max(0, Math.ceil((s.x - r - nav.x0) / nav.step));
    const i1 = Math.min(nav.cols - 1, Math.floor((s.x + r - nav.x0) / nav.step));
    const j0 = Math.max(0, Math.ceil((s.y - r - nav.y0) / nav.step));
    const j1 = Math.min(nav.rows - 1, Math.floor((s.y + r - nav.y0) / nav.step));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        if (Math.hypot(nav.x0 + i * nav.step - s.x, nav.y0 + j * nav.step - s.y) < r) cost[j * nav.cols + i] = Infinity;
      }
    }
  }
  land.nav.costs.set(rule.id, cost);
  return cost;
}

const NEIGHBOURS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

export interface Reach {
  /** Hours to each point of the grid from the start (Infinity: no way, or past the limit), and the point before it. */
  hours: Float32Array;
  prev: Int32Array;
  /** The point the march starts from, or -1 where the unit stands on none it can leave by. */
  start: number;
}

/** The open point of the grid nearest a place, within `within` of it, or -1. */
export function openNode(land: Land, cost: Float32Array, x: number, y: number, within = 1.6): number {
  const { nav } = land;
  const near = navNode(nav, x, y);
  if (cost[near]! < Infinity) return near;
  let best = -1;
  let bestD = within * within;
  const span = Math.ceil(within / nav.step);
  const ci = near % nav.cols;
  const cj = Math.floor(near / nav.cols);
  for (let j = Math.max(0, cj - span); j <= Math.min(nav.rows - 1, cj + span); j++) {
    for (let i = Math.max(0, ci - span); i <= Math.min(nav.cols - 1, ci + span); i++) {
      const n = j * nav.cols + i;
      if (cost[n] === Infinity) continue;
      const d = (navX(nav, n) - x) ** 2 + (navY(nav, n) - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
  }
  return best;
}

/**
 * Hours from a place to each point of the grid a unit can march to (Dijkstra over the eight neighbours, no
 * corner cut past a closed point), up to `limit` hours. `shut`: points no way goes by (an enemy stands there).
 */
export function reachFrom(land: Land, rule: UnitRule, x: number, y: number, limit = Infinity, shut?: Uint8Array): Reach {
  const { nav } = land;
  const cost = navCost(land, rule);
  const n = cost.length;
  const hours = new Float32Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const start = openNode(land, cost, x, y);
  if (start < 0) return { hours, prev, start };
  // A heap of points by their hours: a point may be in it more than once, and counts the first time it comes out.
  const heapNode: number[] = [start];
  const heapKey: number[] = [0];
  const done = new Uint8Array(n);
  hours[start] = 0;
  const push = (node: number, key: number): void => {
    let i = heapNode.length;
    heapNode.push(node);
    heapKey.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapKey[p]! <= key) break;
      heapNode[i] = heapNode[p]!;
      heapKey[i] = heapKey[p]!;
      i = p;
    }
    heapNode[i] = node;
    heapKey[i] = key;
  };
  const pop = (): number => {
    const top = heapNode[0]!;
    const node = heapNode.pop()!;
    const key = heapKey.pop()!;
    const size = heapNode.length;
    if (size > 0) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= size) break;
        if (c + 1 < size && heapKey[c + 1]! < heapKey[c]!) c++;
        if (heapKey[c]! >= key) break;
        heapNode[i] = heapNode[c]!;
        heapKey[i] = heapKey[c]!;
        i = c;
      }
      heapNode[i] = node;
      heapKey[i] = key;
    }
    return top;
  };
  while (heapNode.length > 0) {
    const c = pop();
    if (done[c]) continue;
    done[c] = 1;
    const hc = hours[c]!;
    if (hc > limit) break;
    const ci = c % nav.cols;
    const cj = (c - ci) / nav.cols;
    for (const [dx, dy, len] of NEIGHBOURS) {
      const ni = ci + dx;
      const nj = cj + dy;
      if (ni < 0 || nj < 0 || ni >= nav.cols || nj >= nav.rows) continue;
      const t = nj * nav.cols + ni;
      if (done[t] || cost[t] === Infinity || shut?.[t]) continue;
      if (dx !== 0 && dy !== 0 && (cost[cj * nav.cols + ni] === Infinity || cost[nj * nav.cols + ci] === Infinity)) continue;
      const h = hc + len * nav.step * 0.5 * (cost[c]! + cost[t]!);
      if (h < hours[t]!) {
        hours[t] = h;
        prev[t] = c;
        push(t, h);
      }
    }
  }
  return { hours, prev, start };
}

/** Hours along the straight line between two places, by the grid's points nearest it; Infinity where it is closed. */
function lineHours(land: Land, cost: Float32Array, ax: number, ay: number, bx: number, by: number): number {
  const len = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(len / (land.nav.step * 0.5)));
  let sum = 0;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const c = cost[navNode(land.nav, ax + (bx - ax) * t, ay + (by - ay) * t)]!;
    if (c === Infinity) return Infinity;
    sum += c * (k === 0 || k === steps ? 0.5 : 1);
  }
  return (sum * len) / steps;
}

/**
 * The way from where a reach started to a place: the points of the grid on it, pulled straight wherever the
 * straight line is open and costs no more, and the place itself last where the unit can stand on it. Null
 * where there is no way.
 */
export function routeTo(land: Land, rule: UnitRule, from: Point, reach: Reach, x: number, y: number): Point[] | null {
  const { nav } = land;
  const cost = navCost(land, rule);
  if (reach.start < 0) return null;
  const goal = openNode(land, cost, x, y);
  if (goal < 0 || reach.hours[goal] === Infinity) return null;
  const nodes: number[] = [];
  for (let t = goal; t !== reach.start; t = reach.prev[t]!) {
    if (t < 0 || reach.prev[t] === -1) return null;
    nodes.push(t);
  }
  nodes.push(reach.start);
  nodes.reverse();
  const way: (Point & { hours: number })[] = nodes.map((t) => ({ x: navX(nav, t), y: navY(nav, t), hours: reach.hours[t]! }));
  // The place itself, where it is the grid's point's own ground.
  const exact = canStand(land, rule, x, y) && navNode(nav, x, y) === goal;
  if (exact) way.push({ x, y, hours: way[way.length - 1]!.hours + Math.hypot(x - navX(nav, goal), y - navY(nav, goal)) * cost[goal]! });
  const out: Point[] = [];
  let at: Point & { hours: number } = { x: from.x, y: from.y, hours: -Math.hypot(from.x - way[0]!.x, from.y - way[0]!.y) * cost[reach.start]! };
  let i = 0;
  while (i < way.length) {
    // The farthest point ahead that the straight line reaches for no more than the way round.
    let far = i;
    for (let k = way.length - 1; k > i; k--) {
      const line = lineHours(land, cost, at.x, at.y, way[k]!.x, way[k]!.y);
      if (line <= (way[k]!.hours - at.hours) * 1.02 + 1e-6) {
        far = k;
        break;
      }
    }
    at = way[far]!;
    out.push({ x: at.x, y: at.y });
    i = far + 1;
  }
  return out;
}
