/**
 * Land navigation grid (PLAN 1.11, SPEC §4): true distances per cell row, terrain move costs
 * per mobility class, and cell-level A* (8-connected, no corner cutting past impassable cells).
 * Pure and deterministic: costs and heuristics use exact IEEE arithmetic only.
 */
import type { GroundParts } from './provinceGraph';
import terrainJson from '../../../data/terrain.json' with { type: 'json' };
import { cos, PI, sqrt } from '../core/dmath';
import { frameOf, millerLat, Y_TOP } from '../data/projection';

export const Mobility = { foot: 0, motor: 1, tracked: 2 } as const;
export type MobilityId = (typeof Mobility)[keyof typeof Mobility];
const MOBILITY_KEYS = ['foot', 'motor', 'tracked'] as const;

/** Move cost multiplier per [mobility][terrain]; Infinity = impassable (water). */
export const MOVE_COST: readonly Float64Array[] = MOBILITY_KEYS.map((m) =>
  Float64Array.from(terrainJson.terrain.map((t) => t.moveCost[m] ?? Infinity)),
);
/** Smallest finite cost per mobility (A* heuristic scale; keeps it admissible). */
export const MIN_COST: readonly number[] = MOVE_COST.map((row) => Math.min(...row.filter((v) => Number.isFinite(v))));

export const EARTH_R = 6371.0088;

export interface NavGrid {
  w: number;
  h: number;
  wrapX: boolean;
  terrain: Uint8Array;
  /** True km per cell step, horizontally and vertically, per row. */
  kx: Float64Array;
  ky: Float64Array;
  /** True km per diagonal step, per row: sqrt(kx² + ky²), as `stepKm` computes it. */
  kd: Float64Array;
  /**
   * Connected land component per cell (4-connected over passable cells; 0 = impassable). Cell A*
   * cannot cut corners, so two cells are mutually reachable iff they share a component.
   */
  component: Uint32Array;
  /**
   * True when kx and ky never increase away from the equator row (checked at build): the minimum
   * over a row range is then the smaller endpoint, so `boundKm` needs no loop (same value).
   */
  endpointMin: boolean;
  /**
   * A* scratch, reused across searches (derived; generation-stamped so it is never cleared).
   * `stamp` is 2·gen when a cell is seen by search `gen`, 2·gen + 1 once it is closed; `came` the step it was come to by (of `DIR_X`), `at`
   * where it stands in the queue (`OpenCells`).
   */
  scratch: { g: Float64Array; came: Uint8Array; at: Int32Array; stamp: Uint32Array; gen: number } | null;
  /** The last search in a corridor that found no way on closed ground (`findRoute`). */
  barred: BarredSearch | null;
  /**
   * The pockets found on one `Passage` (`pocketOf`; derived, never saved): `id[c]` is a cell's
   * mark, 0 for none (`markOf`); `walked` the cells marked, cleared when another passage asks.
   */
  pockets: { id: Int32Array; walked: number[]; pass: Passage | null } | null;
}

/** Row scales for a Miller w×h grid (cell height in radians of latitude × R, width × cos φ): of a window, those of the globe's rows it shows. */
export function rowScales(w: number, h: number): { kx: Float64Array; ky: Float64Array } {
  const kx = new Float64Array(h);
  const ky = new Float64Array(h);
  const frame = frameOf(w, h);
  // The globe of cells of this size, and the first of its rows that the map shows.
  const H = h / frame.dv;
  const top = frame.v * H;
  const dLon = (2 * PI) / (w / frame.du);
  for (let r = 0; r < h; r++) {
    const lat0 = millerLat(Y_TOP - ((top + r) / H) * PI);
    const lat1 = millerLat(Y_TOP - ((top + r + 1) / H) * PI);
    const mid = millerLat(Y_TOP - ((top + r + 0.5) / H) * PI);
    kx[r] = EARTH_R * dLon * cos(mid);
    ky[r] = EARTH_R * (lat0 - lat1);
  }
  return { kx, ky };
}

/** True area of one cell per row, km² (ADR-52): a Miller cell shrinks towards the poles. */
export function cellAreaByRow(w: number, h: number): Float64Array {
  const { kx, ky } = rowScales(w, h);
  return kx.map((x, r) => x * ky[r]!);
}

export function makeNavGrid(terrain: Uint8Array, w: number, h: number, wrapX: boolean): NavGrid {
  const { kx, ky } = rowScales(w, h);
  const kd = kx.map((x, r) => sqrt(x * x + ky[r]! * ky[r]!));
  return { w, h, wrapX, terrain, kx, ky, kd, component: labelComponents(terrain, w, h, wrapX), endpointMin: unimodal(kx) && unimodal(ky), scratch: null, barred: null, pockets: null };
}

/** Whether `a` rises to a single maximum and falls after it (non-strict): its range minima lie at the ends. */
function unimodal(a: Float64Array): boolean {
  let i = 1;
  while (i < a.length && a[i]! >= a[i - 1]!) i++;
  while (i < a.length && a[i]! <= a[i - 1]!) i++;
  return i >= a.length;
}

/**
 * The 4-neighbours of cell `c` on a w×h grid (north, south, west, east; x wraps when `wrapX`),
 * written into `out` (reused to avoid allocation) and returned.
 */
export function neighbours4(c: number, w: number, h: number, wrapX: boolean, out: number[]): number[] {
  const x = c % w;
  const y = (c - x) / w;
  // Written in place: an array emptied first gives its store back, and is given a new one (ROADMAP R536).
  let n = 0;
  if (y > 0) out[n++] = c - w;
  if (y < h - 1) out[n++] = c + w;
  if (x > 0) out[n++] = c - 1;
  else if (wrapX) out[n++] = c + w - 1;
  if (x < w - 1) out[n++] = c + 1;
  else if (wrapX) out[n++] = c - w + 1;
  if (out.length !== n) out.length = n;
  return out;
}

/** Labels 4-connected components of land + crossing cells (water is impassable to every mobility). */
function labelComponents(terrain: Uint8Array, w: number, h: number, wrapX: boolean): Uint32Array {
  const n = w * h;
  const walkable = Uint8Array.from(MOVE_COST[0]!, (v) => (Number.isFinite(v) ? 1 : 0));
  const comp = new Uint32Array(n);
  // Walkable cells no component has yet.
  const free = new Uint8Array(n);
  for (let c = 0; c < n; c++) free[c] = walkable[terrain[c]!]!;
  let next = 1;
  const stack = new Int32Array(n);
  /** Cell `c` into the component at hand and onto the stack of `size`, if it is free; the stack's size after it. */
  const take = (c: number, size: number): number => {
    if (free[c] === 0) return size;
    free[c] = 0;
    comp[c] = next;
    stack[size] = c;
    return size + 1;
  };
  for (let s = 0; s < n; s++) {
    if (free[s] === 0) continue;
    let size = take(s, 0);
    while (size > 0) {
      const c = stack[--size]!;
      const x = c % w;
      if (c >= w) size = take(c - w, size);
      if (c + w < n) size = take(c + w, size);
      if (x > 0) size = take(c - 1, size);
      else if (wrapX) size = take(c + w - 1, size);
      if (x < w - 1) size = take(c + 1, size);
      else if (wrapX) size = take(c - w + 1, size);
    }
    next++;
  }
  return comp;
}

/** True km between the centres of two neighbouring cells (dx, dy ∈ {-1, 0, 1}). */
export function stepKm(g: NavGrid, row: number, dx: number, dy: number): number {
  const ax = dx === 0 ? 0 : g.kx[row]!;
  const ay = dy === 0 ? 0 : g.ky[row]!;
  return dx !== 0 && dy !== 0 ? sqrt(ax * ax + ay * ay) : ax + ay;
}

/** Straight-line lower bound (km) between two cells, used by A*. */
export function boundKm(g: NavGrid, a: number, b: number): number {
  const ax = a % g.w;
  const ay = (a - ax) / g.w;
  const bx = b % g.w;
  const by = (b - bx) / g.w;
  let dx = Math.abs(ax - bx);
  if (g.wrapX && dx > g.w / 2) dx = g.w - dx;
  const dy = Math.abs(ay - by);
  // Smallest row scales on the way bound the true distance from below.
  const r0 = Math.min(ay, by);
  const r1 = Math.max(ay, by);
  let kx = Infinity;
  let ky = Infinity;
  if (g.endpointMin) {
    kx = Math.min(g.kx[r0]!, g.kx[r1]!);
    ky = Math.min(g.ky[r0]!, g.ky[r1]!);
  } else {
    for (let r = r0; r <= r1; r++) {
      if (g.kx[r]! < kx) kx = g.kx[r]!;
      if (g.ky[r]! < ky) ky = g.ky[r]!;
    }
  }
  const ex = dx * kx;
  const ey = dy * ky;
  return sqrt(ex * ex + ey * ey);
}

/**
 * Octile lower bound (km) between two cells: the cheapest 8-neighbour walk with `boundKm`'s row
 * scales, min(dx, dy) diagonal steps and the rest straight. Never below `boundKm` (a diagonal
 * step of √(kx² + ky²) against the straight line's share), so A* expands fewer ties; the A*
 * heuristic only (ADR-56). `boundKm` stays the distance of the province graph.
 */
export function octileKm(g: NavGrid, a: number, b: number): number {
  const ax = a % g.w;
  const ay = (a - ax) / g.w;
  const bx = b % g.w;
  const by = (b - bx) / g.w;
  let dx = Math.abs(ax - bx);
  if (g.wrapX && dx > g.w / 2) dx = g.w - dx;
  const dy = Math.abs(ay - by);
  const r0 = Math.min(ay, by);
  const r1 = Math.max(ay, by);
  let kx = Infinity;
  let ky = Infinity;
  if (g.endpointMin) {
    kx = Math.min(g.kx[r0]!, g.kx[r1]!);
    ky = Math.min(g.ky[r0]!, g.ky[r1]!);
  } else {
    for (let r = r0; r <= r1; r++) {
      if (g.kx[r]! < kx) kx = g.kx[r]!;
      if (g.ky[r]! < ky) ky = g.ky[r]!;
    }
  }
  const d = dx < dy ? dx : dy;
  return d * sqrt(kx * kx + ky * ky) + (dx - d) * kx + (dy - d) * ky;
}

/**
 * Binary min-heap keyed by f64, tie-broken by insertion order (deterministic: keys with their
 * sequence numbers are a total order, so the pop order does not depend on the heap's layout).
 * Typed arrays, reused across searches (PLAN 1.42a: the array-of-numbers heap and its swaps were
 * half of a search).
 */
export class Heap {
  private keys = new Float64Array(1024);
  private vals = new Int32Array(1024);
  private seqs = new Float64Array(1024);
  private seq = 0;
  size = 0;
  clear(): void {
    this.size = 0;
    this.seq = 0;
  }
  push(key: number, val: number): void {
    if (this.size === this.vals.length) this.grow();
    const { keys, vals, seqs } = this;
    const seq = this.seq++;
    // Sift the hole up; a new entry has the largest sequence, so it stops at an equal key.
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p]! <= key) break;
      keys[i] = keys[p]!;
      vals[i] = vals[p]!;
      seqs[i] = seqs[p]!;
      i = p;
    }
    keys[i] = key;
    vals[i] = val;
    seqs[i] = seq;
  }
  pop(): number {
    const { keys, vals, seqs } = this;
    const top = vals[0]!;
    const n = --this.size;
    if (n === 0) return top;
    const key = keys[n]!;
    const val = vals[n]!;
    const seq = seqs[n]!;
    let i = 0;
    for (;;) {
      let m = 2 * i + 1;
      if (m >= n) break;
      const r = m + 1;
      if (r < n && (keys[r]! < keys[m]! || (keys[r] === keys[m] && seqs[r]! < seqs[m]!))) m = r;
      if (!(keys[m]! < key || (keys[m] === key && seqs[m]! < seq))) break;
      keys[i] = keys[m]!;
      vals[i] = vals[m]!;
      seqs[i] = seqs[m]!;
      i = m;
    }
    keys[i] = key;
    vals[i] = val;
    seqs[i] = seq;
    return top;
  }
  private grow(): void {
    const n = this.vals.length * 2;
    const keys = new Float64Array(n);
    const vals = new Int32Array(n);
    const seqs = new Float64Array(n);
    keys.set(this.keys);
    vals.set(this.vals);
    seqs.set(this.seqs);
    this.keys = keys;
    this.vals = vals;
    this.seqs = seqs;
  }
}

/**
 * The open cells of a search (ROADMAP R552): as `Heap`, but a cell has one entry, and `at` where it stands. A cell come to by a shorter way has
 * its entry moved up (`lower`) where `Heap` took a second and gave the first out later, for nothing: two in five of a search's. The cells come out
 * in the order they first came out of a `Heap` in: the entry that is moved is the one that would have come later. What `pop` takes from the
 * top is filled by the push that follows it (nearly always one does), and only else by the last entry.
 */
class OpenCells {
  private keys = new Float64Array(1024);
  private vals = new Int32Array(1024);
  private seqs = new Float64Array(1024);
  private seq = 0;
  /** Where each open cell's entry stands: the search's own (`NavGrid.scratch`), read of a cell that is open alone. */
  private at: Int32Array = new Int32Array(0);
  /** Whether the top is taken and not filled: its key is then under every other. */
  private gap = false;
  size = 0;
  clear(at: Int32Array): void {
    this.at = at;
    this.size = 0;
    this.seq = 0;
    this.gap = false;
  }
  /** A cell that is not open. */
  push(key: number, cell: number): void {
    const seq = this.seq++;
    if (this.gap) {
      this.gap = false;
      this.sink(key, cell, seq, ++this.size);
      return;
    }
    if (this.size === this.vals.length) this.grow();
    this.rise(key, cell, seq, this.size++);
  }
  /** An open cell, by a way that is shorter: with a key that is no less for it (two that round to one), its entry stays before those of that key that came after it. */
  lower(key: number, cell: number): void {
    const i = this.at[cell]!;
    if (key < this.keys[i]!) this.rise(key, cell, this.seq++, i);
  }
  pop(): number {
    const { keys, vals } = this;
    if (this.gap) {
      const n = this.size;
      this.sink(keys[n]!, vals[n]!, this.seqs[n]!, n);
    }
    this.gap = true;
    this.size--;
    keys[0] = -Infinity;
    return vals[0]!;
  }
  /** Puts an entry in at `i` or above: a new one has the largest sequence, so it stops at an equal key. */
  private rise(key: number, cell: number, seq: number, i: number): void {
    const { keys, vals, seqs, at } = this;
    while (i > 0) {
      const p = (i - 1) >> 1;
      const kp = keys[p]!;
      if (kp <= key) break;
      const v = vals[p]!;
      keys[i] = kp;
      vals[i] = v;
      seqs[i] = seqs[p]!;
      at[v] = i;
      i = p;
    }
    keys[i] = key;
    vals[i] = cell;
    seqs[i] = seq;
    at[cell] = i;
  }
  /** Puts an entry in at the top of the `n` there are with it, or below. */
  private sink(key: number, cell: number, seq: number, n: number): void {
    const { keys, vals, seqs, at } = this;
    let i = 0;
    for (;;) {
      let m = 2 * i + 1;
      if (m >= n) break;
      let km = keys[m]!;
      const r = m + 1;
      if (r < n) {
        const kr = keys[r]!;
        if (kr < km || (kr === km && seqs[r]! < seqs[m]!)) {
          m = r;
          km = kr;
        }
      }
      if (!(km < key || (km === key && seqs[m]! < seq))) break;
      const v = vals[m]!;
      keys[i] = km;
      vals[i] = v;
      seqs[i] = seqs[m]!;
      at[v] = i;
      i = m;
    }
    keys[i] = key;
    vals[i] = cell;
    seqs[i] = seq;
    at[cell] = i;
  }
  private grow(): void {
    const n = this.vals.length * 2;
    const [keys, vals, seqs] = [new Float64Array(n), new Int32Array(n), new Float64Array(n)];
    keys.set(this.keys);
    vals.set(this.vals);
    seqs.set(this.seqs);
    [this.keys, this.vals, this.seqs] = [keys, vals, seqs];
  }
}
const OPEN = new OpenCells();

/** The 8 steps in search order (it decides ties between equal routes: do not reorder). */
const DIR_X = [1, -1, 0, 0, 1, 1, -1, -1];
const DIR_Y = [0, 0, 1, -1, 1, -1, 1, -1];

export interface PathResult {
  /** Cells from start to goal inclusive. */
  cells: number[];
  /** Total cost in km × terrain cost (divide by speed for hours). */
  cost: number;
}

/**
 * A search that found no way closed every cell its start reaches, and their stamps say so until
 * a later search writes over them. A start with that stamp reaches no more than the first did:
 * the same goal by the same corridor (`from`, its first node) on the same ground (`ok`, the
 * `Passage` array itself, made for one hour) is refused to it with no search. A front that an
 * army cannot reach is asked for by each of its formations in turn (PLAN 3.4Rl).
 */
export interface BarredSearch {
  closed: number;
  from: number;
  goal: number;
  mobility: MobilityId;
  ok: Uint8Array;
}

/** Restricts a search to the cells whose node (`nodeOf`) is marked in `on` (a province corridor). */
export interface Corridor {
  nodeOf: Uint32Array;
  on: Uint8Array;
}

/** Works closed to who asks for a way (`Passage.works`): a bit for each cell near a fortress; by such a cell the works that stand on it (0 for none); and the numbers of those closed. */
export interface ClosedWorks {
  bits: Uint8Array;
  of(cell: number): number;
  shut: ReadonlySet<number>;
}

/**
 * Whose ground a route may enter (PLAN 3.4Rl, ADR-149): `ok[n]` is 1 for a holder whose cells
 * are open (index 0, nobody, included). A cell of any other holder is entered only from a cell
 * of that same holder: who stands on such ground may walk on it and out of it, and nobody
 * walks in.
 */
export interface Passage {
  ok: Uint8Array;
  holder: Uint16Array;
  /**
   * The borders no route crosses though the ground beyond is open (ROADMAP R265b): 1 at `from * ok.length + to` for a
   * step from a cell `from` holds to one `to` holds. Asked by `findPath` and by the route over the provinces
   * (`coarseByHolder`); what the groups and the pockets answer is then an upper bound of where a route leads.
   * undefined in any world but one the historical track steers.
   */
  borders?: Uint8Array;
  /**
   * The works of its enemies' fortresses (ROADMAP R528): no route enters them but one that begins or ends in them, though their holder's ground is open.
   * Where no way leads round them the route is the one by the holders alone, and leads through: the march stops before them.
   */
  works?: ClosedWorks;
  /** With `borders`: the open holders of each node, read as first asked; the ground part by part (nav/provinceGraph.ts); the routes over the nodes asked, by mobility and ends. */
  holdersOf?: (node: number) => readonly number[];
  parts?: GroundParts;
  ways?: Map<number, number[] | null>;
  /**
   * By node of the province graph, for a start on open ground: whether the node has open
   * ground, and the group of such nodes it is joined to by neighbours (0 = none). A route runs
   * inside one group; `findRoute` asks this before any search, and plans a long route over
   * such nodes.
   */
  open?: Uint8Array;
  group?: Int32Array;
  /** By node: whether it has closed ground. */
  shut?: Uint8Array;
  /**
   * By node, what `wideNode` (nav/provinceGraph.ts) has answered: the number of the node's wide
   * ground, -1 for a node in none, 0 not asked.
   */
  wide?: Int32Array;
  /** By node of a wide ground, the wide grounds the cells join it to (`wideJoined`), once asked. */
  joined?: Int32Array;
  /**
   * Where `joined`, once worked out, is kept for the passages after this one while it holds
   * (`passageOf`, PLAN 7.1i): until the nodes' parts change, or a cell's flip between an open and
   * a closed holder that the runs of its walk (`runs`) cannot rule out changing it (PLAN 7.30c2).
   */
  keep?: { joined?: Int32Array | undefined; runs?: JoinRuns | undefined; coarse?: Map<number, number[] | null>; link?: WideLinks | undefined; finer?: Passage | undefined };
  /**
   * The routes `findRoute` has answered on this passage, by mobility and ends (PLAN 7.1l3): the
   * formations of a stack sent to one cell asked for the same search each, 18 of 3 ms in one plan
   * of seed 5303. A passage is made for one hour's orders, and no cell changes hands while they
   * are given; the answer is not written to (its callers copy the cells).
   */
  routes?: Map<number, PathResult | null>;
  /**
   * What `wideLinked` (nav/provinceGraph.ts) has walked of `joined`'s answer on this passage, pair
   * by pair (PLAN 7.129): made at its first ask, read by those after it in the passage's hour, and
   * by the passages after it on the same parts while no cell's open or closed ground changed
   * (`Passage.keep`, PLAN 7.157).
   */
  link?: WideLinks;
}

/** `wideLinked`'s walk so far on a passage: the groups of `joinWide`, joined as far as walked. */
export interface WideLinks {
  /** By node, its group of nodes with open ground and no closed ground (`nodeGroups`), 0 none. */
  group: Int32Array;
  /** The nodes of each group: those of group k from `start[k]` to `start[k + 1]`. */
  start: Int32Array;
  nodes: Int32Array;
  /** Union-find over the groups. */
  parent: Int32Array;
  /** By a set's root, its groups whose neighbouring nodes have not been walked yet. */
  pending: (number[] | undefined)[];
  /** By node of open and closed ground: 1 once its open cells have been walked. */
  walked: Uint8Array;
  /** The cells walked carry `gen` in the grid's stamps of `wideLinked`, while `epoch` is theirs. */
  gen: number;
  epoch: number;
}

/**
 * What `joinWide` (nav/provinceGraph.ts) saw of the open cells of the nodes with open and closed
 * ground, kept with its answer (`Passage.keep`) to judge the flips after it (`joinedKept`; PLAN
 * 7.30c2, ADR-524): such a cell is in a run of open cells, and a run joins the groups it meets.
 */
export interface JoinRuns {
  /** The open cells of those nodes at the walk, ascending. */
  cells: Int32Array;
  /** By index in `cells`: its run. */
  run: Int32Array;
  /** By node: its group of clear nodes (`nodeGroups` of the walk), 0 for a node that is not clear. */
  group: Int32Array;
  /** By cell, what is known of it since the walk: -1 closed, else its element of `parent`. */
  since: Map<number, number>;
  /**
   * The runs and, after them, the cells opened since the walk, joined as the openings join them.
   * By root: `cls`, the class (`joined`'s number) of the groups the set has met, 0 none; `met`,
   * one group it has met, 0 none; `two`, 1 if it has met two groups or more (its cells may then
   * be what joins them).
   */
  parent: number[];
  cls: number[];
  met: number[];
  two: number[];
  /** Past the most kept by a grid (`JOIN_RUNS_KEPT`), or undone: no longer judges a flip. */
  dropped: boolean;
}

/** The most cells of open ground that are a pocket (`pocketOf`). */
export const POCKET_CELLS = 4096;
/** `pocketOf`'s mark of a cell of the walk in hand (no pocket and no wide ground has the number). */
const IN_HAND = -0x7fffffff;
/** `pocketOf`'s mark of a cell whose answer is 0 (0 is no mark). */
const MARK_ZERO = -0x7ffffffe;

/**
 * What `pocketOf` has done since a tool last read it (PLAN 7.112's measure; never read by the
 * game): its calls, the walks and the cells they walked.
 */
export const POCKET_PROBE = { calls: 0, walks: 0, cells: 0 };

/**
 * The pocket a cell of open ground lies in (PLAN 3.10c2b, ADR-192): when the cells a route may
 * come to from it (`findPath`'s steps, over ground open in `pass`; by the terrain a formation on
 * foot enters) are no more than POCKET_CELLS, the pocket's number (that of the cell it was
 * first asked for, and 1). Below 0: wider ground whose cells come to a wide ground (PLAN
 * 3.10c2b3a, ADR-193), minus that ground's number. 0: wider ground that was not walked to its
 * end and came to none, or a cell of closed ground. A pocket
 * is walked once a passage: every cell of it is marked, and so are the cells walked of wider
 * ground. `wide`: by cell, the number of the wide ground it is known to lie in (`wideNode`; 0:
 * none), where the walk ends.
 */
export function pocketOf(g: NavGrid, pass: Passage, start: number, wide?: (cell: number) => number): number {
  const { w, h, wrapX, component } = g;
  const { ok, holder } = pass;
  POCKET_PROBE.calls++;
  if (component[start] === 0 || ok[holder[start]!] !== 1) return 0;
  // The marks in one array (PLAN 7.1i: a stamp beside them was a second read of each cell).
  if (!g.pockets || g.pockets.id.length !== w * h) g.pockets = { id: new Int32Array(w * h), walked: [], pass: null };
  const p = g.pockets;
  const { id, walked } = p;
  if (p.pass !== pass) {
    p.pass = pass;
    for (const c of walked) id[c] = 0;
    walked.length = 0;
  }
  if (id[start] !== 0) return id[start] === MARK_ZERO ? 0 : id[start]!;
  // In hand: marked. Ground that an earlier walk found wider is wider from here too, and comes
  // to the wide ground that walk came to.
  const first = walked.length;
  walked.push(start);
  id[start] = IN_HAND;
  let far = false;
  let ground = 0;
  for (let at = first; at < walked.length && !far; at++) {
    const c = walked[at]!;
    const cx = c % w;
    const cy = (c - cx) / w;
    // Away from the map's edges (most cells): the neighbours by their offsets (PLAN 7.1i).
    const inner = cx > 0 && cx < w - 1 && cy > 0 && cy < h - 1;
    for (let k = 0; k < 8; k++) {
      const dx = DIR_X[k]!;
      const dy = DIR_Y[k]!;
      let n: number;
      if (inner) n = c + dy * w + dx;
      else {
        const ny = cy + dy;
        if (ny < 0 || ny >= h) continue;
        let nx = cx + dx;
        if (nx < 0 || nx >= w) {
          if (!wrapX) continue;
          nx = (nx + w) % w;
        }
        n = ny * w + nx;
      }
      if (component[n] === 0 || ok[holder[n]!] !== 1) continue;
      // No corner cutting, as in `findPath`: by the terrain, whoever holds the two cells (the
      // one of c's row and n's column, and the one of n's row and c's column).
      if (k >= 4 && (component[n - dy * w] === 0 || component[inner ? c + dy * w : n - (n % w) + cx] === 0)) continue;
      const was = id[n]!;
      if (was !== 0) {
        if (was < 0 && was !== IN_HAND) {
          far = true;
          if (ground === 0) ground = was === MARK_ZERO ? 0 : was;
        }
        continue;
      }
      id[n] = IN_HAND;
      walked.push(n);
      const met = wide === undefined ? 0 : wide(n);
      if (met !== 0) {
        far = true;
        if (ground === 0) ground = -met;
      }
    }
    if (walked.length - first > POCKET_CELLS) far = true;
  }
  POCKET_PROBE.walks++;
  POCKET_PROBE.cells += walked.length - first;
  const pocket = far ? ground : start + 1;
  const mark = pocket === 0 ? MARK_ZERO : pocket;
  for (let k = first; k < walked.length; k++) id[walked[k]!] = mark;
  return pocket;
}

/** A search between two cells further apart than this (the larger of dx and dy) is a long one. */
export const LONG_SEARCH_CELLS = 120;
/** And further apart than this, a far one. */
export const FAR_SEARCH_CELLS = 300;
export const LONG_SEARCH_WEIGHT = 1.5;
export const FAR_SEARCH_WEIGHT = 2;

/**
 * What `findPath` multiplies its bound by, from how far apart the two ends are in cells (PLAN
 * 3.10c2d1b, ADR-195). 1 is the cheapest way. Above it the search runs at the goal and closes
 * fewer cells, and the way it finds costs at most that many times the cheapest way there is in
 * the ground searched (the corridor, if there is one): on the map 1.04 times in the mean over
 * 120 cells and 1.10 over 300, 1.24 at the most (PLAN 3.10c2d1a). A search between two ends
 * 530 to 595 cells apart closed 57,000 to 85,500 cells unscaled, 12 to 17 ms each.
 */
export function boundWeight(cells: number): number {
  return cells > FAR_SEARCH_CELLS ? FAR_SEARCH_WEIGHT : cells > LONG_SEARCH_CELLS ? LONG_SEARCH_WEIGHT : 1;
}

/**
 * Cell A* from `start` to `goal` for a mobility class. `corridor` further restricts the search,
 * and `pass` the ground by its holder. Returns null when the goal is unreachable. The bound is
 * scaled by `boundWeight` of the distance between the two ends, or by `weight` when one is given
 * (the tests ask for 1, the cheapest way). `closedOut`, given, gets every cell the search closes: of a
 * search that finds no way, every cell it reaches (PLAN 7.124, `searchRoute`'s refused regions).
 */
export function findPath(g: NavGrid, mobility: MobilityId, start: number, goal: number, corridor?: Corridor, pass?: Passage, weight?: number, closedOut?: number[]): PathResult | null {
  const works = pass?.works;
  if (works !== undefined) {
    BEHIND.length = 0;
    const round = search(g, mobility, start, goal, corridor, pass, weight, closedOut, works);
    // No way round the works it met: the way by the holders alone, and what is refused is refused by them.
    if (round !== null || BEHIND.length === 0) return round;
    THROUGH_WORKS.n++;
    if (!liesBehind(g, mobility, goal, corridor, pass!, closedOut)) return null;
    if (closedOut !== undefined) closedOut.length = 0;
  }
  return search(g, mobility, start, goal, corridor, pass, weight, closedOut, undefined);
}

/** The cells the last search would have entered but for closed works, some more than once. Not state. */
const BEHIND: number[] = [];

/**
 * Whether `goal` is come to through the works that the last search met and found no way round (`BEHIND`; ROADMAP R535).
 * What that search closed, and what is come to from the cells behind those works by `search`'s steps with the works
 * left out, is all that a search by the holders alone would close: a goal outside it is refused with no such search. Its
 * cells are closed as the search's own are (the stamps, `closedOut`).
 */
function liesBehind(g: NavGrid, mobility: MobilityId, goal: number, corridor: Corridor | undefined, pass: Passage, closedOut: number[] | undefined): boolean {
  const costRow = MOVE_COST[mobility]!;
  const { w, h, wrapX, terrain } = g;
  const nodeOf = corridor?.nodeOf;
  const on = corridor?.on;
  const { ok, holder, borders } = pass;
  const { stamp, gen } = g.scratch!;
  const CLOSED = 2 * gen + 1;
  const shut = (c: number): boolean => costRow[terrain[c]!]! === Infinity || (on !== undefined && on[nodeOf![c]!] !== 1);
  for (let i = 0; i < BEHIND.length; i++) {
    const c = BEHIND[i]!;
    if (stamp[c] === CLOSED) continue;
    stamp[c] = CLOSED;
    closedOut?.push(c);
    if (c === goal) return true;
    const cx = c % w;
    const cy = (c - cx) / w;
    const hc = holder[c]!;
    for (let k = 0; k < 8; k++) {
      const ny = cy + DIR_Y[k]!;
      if (ny < 0 || ny >= h) continue;
      let nx = cx + DIR_X[k]!;
      if (nx < 0 || nx >= w) {
        if (!wrapX) continue;
        nx = (nx + w) % w;
      }
      const n = ny * w + nx;
      if (stamp[n] === CLOSED || shut(n)) continue;
      if (ok[holder[n]!] !== 1 && holder[n] !== hc) continue;
      if (borders !== undefined && borders[hc * ok.length + holder[n]!] === 1) continue;
      if (k >= 4 && (shut(cy * w + nx) || shut(ny * w + cx))) continue;
      BEHIND.push(n);
    }
  }
  return false;
}
/** The searches made again because no way led round closed works, for the tools. Not state. */
export const THROUGH_WORKS = { n: 0 };

/** The most cells `shutOff` walks before it leaves the answer to the search. */
export const SHUT_OFF_CELLS = 16384;
const BACK = new Int32Array(SHUT_OFF_CELLS + 8);

/**
 * Whether no way in `corridor` over the ground open in `pass` leads from `start` to `goal`, told from the goal's side (ROADMAP R536):
 * `search`'s steps walked back from the goal come to an end without the start. They are the same steps back as forth between open cells,
 * and closed works are left out as `findPath` leaves them out where no way leads round them, so `findPath` from a start on open ground
 * answers null of the two. False: the start was come to, or SHUT_OFF_CELLS cells were not enough to tell. Not for a passage with closed borders.
 */
export function shutOff(g: NavGrid, mobility: MobilityId, start: number, goal: number, corridor: Corridor, pass: Passage): boolean {
  const costRow = MOVE_COST[mobility]!;
  const { w, h, wrapX, terrain } = g;
  const { nodeOf, on } = corridor;
  const { ok, holder } = pass;
  const shut = (c: number): boolean => costRow[terrain[c]!]! === Infinity || on[nodeOf[c]!] !== 1;
  // (The search refuses such a goal at once.)
  if (start === goal || shut(goal) || ok[holder[goal]!] !== 1) return false;
  const { stamp, gen } = newSearch(g);
  const SEEN = 2 * gen;
  let n0 = 1;
  BACK[0] = goal;
  stamp[goal] = SEEN;
  for (let i = 0; i < n0; i++) {
    const c = BACK[i]!;
    const cx = c % w;
    const cy = (c - cx) / w;
    for (let k = 0; k < 8; k++) {
      const ny = cy + DIR_Y[k]!;
      if (ny < 0 || ny >= h) continue;
      let nx = cx + DIR_X[k]!;
      if (nx < 0 || nx >= w) {
        if (!wrapX) continue;
        nx = (nx + w) % w;
      }
      const n = ny * w + nx;
      if (stamp[n] === SEEN || shut(n) || ok[holder[n]!] !== 1) continue;
      if (k >= 4 && (shut(cy * w + nx) || shut(ny * w + cx))) continue;
      if (n === start || n0 === SHUT_OFF_CELLS) return false;
      stamp[n] = SEEN;
      BACK[n0++] = n;
    }
  }
  return true;
}

/** The grid's scratch at a new generation: no cell seen or closed. */
function newSearch(g: NavGrid): NonNullable<NavGrid['scratch']> {
  const n = g.w * g.h;
  if (!g.scratch || g.scratch.g.length !== n) g.scratch = { g: new Float64Array(n), came: new Uint8Array(n), at: new Int32Array(n), stamp: new Uint32Array(n), gen: 0 };
  const sc = g.scratch;
  if (++sc.gen === 0x7fffffff) {
    sc.stamp.fill(0);
    sc.gen = 1;
  }
  return sc;
}

/**
 * What `octileKm` to a goal in row `gy` takes from the other end's row, by row (ROADMAP R552): the least of the two rows' steps across and
 * down, and of the diagonal of those. Made again for a goal in another row; the armies of a plan go to a few.
 */
const TO_ROW = { g: null as NavGrid | null, gy: -1, across: new Float64Array(0), down: new Float64Array(0), aslant: new Float64Array(0) };
function toRow(g: NavGrid, gy: number): typeof TO_ROW {
  const t = TO_ROW;
  if (t.g === g && t.gy === gy) return t;
  if (t.across.length !== g.h) [t.across, t.down, t.aslant] = [new Float64Array(g.h), new Float64Array(g.h), new Float64Array(g.h)];
  const [kx, ky] = [g.kx[gy]!, g.ky[gy]!];
  for (let r = 0; r < g.h; r++) {
    const ax = g.kx[r]! < kx ? g.kx[r]! : kx;
    const ay = g.ky[r]! < ky ? g.ky[r]! : ky;
    t.across[r] = ax;
    t.down[r] = ay;
    t.aslant[r] = sqrt(ax * ax + ay * ay);
  }
  t.g = g;
  t.gy = gy;
  return t;
}

/** By diagonal step of `DIR_X` and `DIR_Y`, the two straight steps it cuts between: a bit each, that of its number there. */
const CORNER = [0, 0, 0, 0, 0b0101, 0b1001, 0b0110, 0b1010];
/** The offsets of the 8 steps on a map of the width last asked for. */
const STEPS = new Int32Array(8);

/** `findPath`'s search, off the cells of `works`. */
function search(g: NavGrid, mobility: MobilityId, start: number, goal: number, corridor: Corridor | undefined, pass: Passage | undefined, weight: number | undefined, closedOut: number[] | undefined, works: ClosedWorks | undefined): PathResult | null {
  const costRow = MOVE_COST[mobility]!;
  const { w, h, wrapX, terrain, kx, ky, kd } = g;
  // The corridor as two typed arrays read in the loop (PLAN 1.42f: a callback per neighbour and
  // two more per diagonal step were a share of every long search). Same test as before.
  const nodeOf = corridor?.nodeOf;
  const on = corridor?.on;
  const passable = (c: number): boolean => Number.isFinite(costRow[terrain[c]!]!) && (on === undefined || on[nodeOf![c]!] === 1);
  if (!passable(start) || !passable(goal) || g.component[start] !== g.component[goal]) return null;
  const ok = pass?.ok;
  const holder = pass?.holder;
  const borders = pass?.borders;
  const holders = ok === undefined ? 0 : ok.length;
  const [from, to] = works === undefined ? [0, 0] : [works.of(start), works.of(goal)];
  const bits = works?.bits;
  /** Whether cell `c`, one of those near a fortress (`bits`), is of closed works that the way neither begins nor ends in. */
  const walled = (c: number): boolean => {
    const at = works!.of(c);
    return at !== 0 && at !== from && at !== to && works!.shut.has(at);
  };
  // Closed ground is entered from its own holder's cells only, so a route that ends on it began
  // on it: no search for a goal on another's.
  if (ok !== undefined && ok[holder![goal]!] !== 1 && holder![goal] !== holder![start]) return null;
  // The bound, scaled for a long search: the way is then at most the weight times the cheapest
  // in the ground searched, as far as the bound is a lower one (a closed cell is not opened
  // again; the octile walk is no strict lower bound where a way swings poleward, ADR-56).
  let far = Math.abs((start % w) - (goal % w));
  if (wrapX && far > w / 2) far = w - far;
  far = Math.max(far, Math.abs(Math.floor(start / w) - Math.floor(goal / w)));
  const hScale = MIN_COST[mobility]! * (weight ?? boundWeight(far));
  // Typed scratch with generation stamps instead of Maps (review after PLAN 1.25: pathfinding
  // was a quarter of the tick); the search and its tie-breaking are unchanged.
  // One stamp array for seen and closed (PLAN 1.42f: one fewer random read per neighbour in a
  // 2 M-cell grid).
  const sc = newSearch(g);
  const SEEN = 2 * sc.gen;
  const CLOSED = SEEN + 1;
  const { g: gs, came, at, stamp } = sc;
  const open = OPEN;
  open.clear(at);
  // octileKm to the goal, inlined for the common grid (row scales shrinking away from the equator).
  const gx = goal % w;
  const gy = (goal - gx) / w;
  const fast = g.endpointMin;
  const { across, down, aslant } = toRow(g, gy);
  const half = w / 2;
  for (let k = 0; k < 8; k++) STEPS[k] = DIR_Y[k]! * w + DIR_X[k]!;
  gs[start] = 0;
  stamp[start] = SEEN;
  open.push(octileKm(g, start, goal) * hScale, start);
  while (open.size > 0) {
    const c = open.pop();
    if (c === goal) break;
    stamp[c] = CLOSED;
    closedOut?.push(c);
    const cy = Math.floor(c / w);
    const cx = c - cy * w;
    const gc = gs[c]!;
    const hc = holder === undefined ? 0 : holder[c]!;
    // Away from the map's edges (most cells): the neighbours by their offsets (PLAN 7.158, as `pocketOf`).
    const inner = cx > 0 && cx < w - 1 && cy > 0 && cy < h - 1;
    // stepKm by the way of the step: the row scales of the upper of the two rows.
    const upper = cy > 0 ? cy - 1 : 0;
    const side = kx[cy]!;
    const south = ky[cy]!;
    const north = ky[upper]!;
    const southward = kd[cy]!;
    const northward = kd[upper]!;
    // Of the four cells beside it, by the number of the step to each: those no diagonal step may cut past, and those of closed works (ROADMAP R552:
    // read once, where each diagonal step read its two again).
    let shut = 0;
    let wall = 0;
    for (let k = 0; k < 8; k++) {
      // No corner cutting: a diagonal step needs both cells beside it passable.
      if ((shut & CORNER[k]!) !== 0) continue;
      let n = c + STEPS[k]!;
      if (!inner) {
        const y = cy + DIR_Y[k]!;
        const x = cx + DIR_X[k]!;
        if (y < 0 || y >= h) continue;
        if (x < 0 || x >= w) {
          if (!wrapX) continue;
          n += x < 0 ? w : -w;
        }
      }
      const sn = stamp[n]!;
      // (A closed cell is one that was entered: passable, and of no closed works.)
      if (sn === CLOSED) continue;
      const cost = costRow[terrain[n]!]!;
      if (cost === Infinity || (on !== undefined && on[nodeOf![n]!] !== 1)) {
        shut |= 1 << k;
        continue;
      }
      if (bits !== undefined && ((bits[n >> 3]! >> (n & 7)) & 1) === 1 && walled(n)) wall |= 1 << k;
      if (ok !== undefined && ok[holder![n]!] !== 1 && holder![n] !== hc) continue;
      if (borders !== undefined && borders[hc * holders + holder![n]!] === 1) continue;
      if (wall !== 0 && (wall & (CORNER[k]! | (1 << k))) !== 0) {
        BEHIND.push(n);
        continue;
      }
      const t = gc + (k < 2 ? side : k === 2 ? south : k === 3 ? north : (k & 1) === 0 ? southward : northward) * cost;
      if (sn !== SEEN || t < gs[n]!) {
        gs[n] = t;
        stamp[n] = SEEN;
        came[n] = k;
        let bound: number;
        if (fast) {
          const ny = cy + DIR_Y[k]!;
          const nx = n - ny * w;
          let ex = nx > gx ? nx - gx : gx - nx;
          if (wrapX && ex > half) ex = w - ex;
          const ey = ny > gy ? ny - gy : gy - ny;
          const d = ex < ey ? ex : ey;
          bound = d * aslant[ny]! + (ex - d) * across[ny]! + (ey - d) * down[ny]!;
        } else bound = octileKm(g, n, goal);
        if (sn === SEEN) open.lower(t + bound * hScale, n);
        else open.push(t + bound * hScale, n);
      }
    }
  }
  if (stamp[goal]! < SEEN) return null;
  const total = gs[goal]!;
  const cells = [goal];
  for (let c = goal; c !== start; ) {
    const k = came[c]!;
    // (Back over the seam of a map that loops: the column the way round.)
    const x = (c % w) - DIR_X[k]!;
    c += (x < 0 ? w : x >= w ? -w : 0) - STEPS[k]!;
    cells.push(c);
  }
  cells.reverse();
  return { cells, cost: total };
}
