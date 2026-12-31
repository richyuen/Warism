/**
 * The pieces of land of who marches by a passage, to the cell (ROADMAP R565, ADR-1453): two cells are of one piece where a march over open ground leads
 * from the one to the other.
 *
 * A passage's groups (`Passage.group`) tell it by provinces: two that touch and have open ground somewhere are one group, though a neutral state's strip
 * lies between the open grounds of the two. So they are an upper bound, and so is what `wideLinked` tells of provinces of open ground alone, which walks the cells between
 * them but takes each for one land: in the patchwork of 1805 a province may lie in two parts with other states between (271 such parts on the map at its finest). By both, 50 French
 * divisions in the north of Germany had a way to France. `pocketOf` walks no more than POCKET_CELLS cells, and at that size a land of so many is a small one.
 *
 * Here `wideLinked` walks a finer graph, whose nodes are the parts of the provinces that hang together by steps of a march (`finerOf`): outwards from the smaller of two lands,
 * until it comes to the other or has no more to walk.
 */
import type { NavGrid, Passage } from './grid';
import { adjacent8, wideLinked, type NodeGraph, type ProvinceGraph } from './provinceGraph';

const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1];
const STEP_Y = [0, 0, 1, -1, 1, -1, 1, -1];

/** The cell that step `d` leads to from cell `c`, or -1: off the map, water, or a corner cut (as in `findPath`: by the terrain, whoever holds the two cells). */
function stepTo(g: NavGrid, c: number, d: number): number {
  const { w, h, wrapX, component } = g;
  const cx = c % w;
  const cy = (c - cx) / w;
  const ny = cy + STEP_Y[d]!;
  let nx = cx + STEP_X[d]!;
  if (ny < 0 || ny >= h) return -1;
  if (nx < 0 || nx >= w) {
    if (!wrapX) return -1;
    nx = (nx + w) % w;
  }
  const n = ny * w + nx;
  return component[n] === 0 || (d >= 4 && (component[cy * w + nx] === 0 || component[ny * w + cx] === 0)) ? -1 : n;
}

/** The parts of a graph's nodes, as a graph of their own: `nodeOf` by cell, and of each part the node it is of (`whole`). */
export interface FinerGraph extends NodeGraph {
  whole: Int32Array;
}

const FINER = new WeakMap<ProvinceGraph, FinerGraph>();

/** The finer graph of `pg`: its nodes' parts that hang together by steps. Of static layers alone, built once (`buildMapCaches`). */
export function finerOf(g: NavGrid, pg: ProvinceGraph): FinerGraph {
  let made = FINER.get(pg);
  if (made) return made;
  const n = g.w * g.h;
  const nodeOf = new Uint32Array(n);
  const whole = [0];
  const near: Set<number>[] = [new Set()];
  const stack: number[] = [];
  for (let first = 0; first < n; first++) {
    const node = pg.nodeOf[first]!;
    if (node === 0 || nodeOf[first] !== 0) continue;
    const part = whole.push(node) - 1;
    near.push(new Set());
    nodeOf[first] = part;
    stack.push(first);
    while (stack.length > 0) {
      const c = stack.pop()!;
      for (let d = 0; d < 8; d++) {
        const to = stepTo(g, c, d);
        if (to < 0) continue;
        if (pg.nodeOf[to] === node) {
          if (nodeOf[to] !== 0) continue;
          nodeOf[to] = part;
          stack.push(to);
        } else if (nodeOf[to] !== 0) {
          near[part]!.add(nodeOf[to]!);
          near[nodeOf[to]!]!.add(part);
        }
      }
    }
  }
  FINER.set(pg, (made = { nodeOf, nodeCount: whole.length, adj: near.map((s) => [...s].sort((a, b) => a - b)), whole: Int32Array.from(whole) }));
  // What `wideLinked` reads of it, now and not in the first plan.
  adjacent8(g, made);
  return made;
}

/** `pass` as one over the finer graph, kept with what it has walked while the passage's own walks are (`Passage.keep`). */
function finerPass(finer: FinerGraph, pass: Passage): Passage {
  const kept = pass.keep?.finer;
  if (kept) return kept;
  const { ok, holder } = pass;
  const { nodeCount, whole } = finer;
  const open = new Uint8Array(nodeCount);
  const shut = new Uint8Array(nodeCount);
  for (let k = 1; k < nodeCount; k++) [open[k], shut[k]] = [pass.open![whole[k]!]!, pass.shut![whole[k]!]!];
  const made: Passage = { ok, holder, open, shut };
  if (pass.keep) pass.keep.finer = made;
  return made;
}

/** By grid, the cells walked by `piecesOf`, each with the number of its walk. Not state. */
const WALKED = new WeakMap<NavGrid, { stamp: Uint32Array; walks: number }>();

/**
 * By cell, the number of its piece of land for who marches by `pass` (`passageOf`'s): two cells have the same one if a way over open ground leads from the one to the other, and
 * only then; -1: closed ground, or water. It keeps what it has answered, so it is for the asks of one hour, as the passage is.
 */
export function piecesOf(g: NavGrid, pg: ProvinceGraph, pass: Passage): (c: number) => number {
  const { component } = g;
  const { ok, holder } = pass;
  const finer = finerOf(g, pg);
  const over = finerPass(finer, pass);
  const known = new Map<number, number>();
  /** Of each piece told so far one of its parts of open ground alone; 0 for one that has none. */
  const seats: number[] = [];
  const bySeat = new Map<number, number>();
  /** By walk of this reader's, the piece it was in. */
  const walks = new Map<number, number>();
  const isOpen = (c: number): boolean => component[c] !== 0 && ok[holder[c]!] === 1;
  const pieceOf = (seat: number): number => {
    let piece = bySeat.get(seat) ?? -1;
    for (let k = 0; piece < 0 && k < seats.length; k++) if (seats[k] !== 0 && wideLinked(g, finer, over, seats[k]!, seat)) piece = k;
    if (piece < 0) piece = seats.push(seat) - 1;
    bySeat.set(seat, piece);
    return piece;
  };
  /** The piece of open cell `start`: that of the first part of open ground alone that the open cells lead to, or of a cell walked before; with neither it is a piece of its own. */
  const walkFrom = (start: number): number => {
    const alone = (c: number): number => (over.open![finer.nodeOf[c]!] === 1 && over.shut![finer.nodeOf[c]!] !== 1 ? finer.nodeOf[c]! : 0);
    if (alone(start) !== 0) return pieceOf(alone(start));
    let on = WALKED.get(g);
    if (!on || on.walks === 0xffffffff) WALKED.set(g, (on = { stamp: new Uint32Array(g.w * g.h), walks: 0 }));
    const { stamp } = on;
    const met = walks.get(stamp[start]!);
    if (met !== undefined) return met;
    const walk = ++on.walks;
    const cells = [start];
    stamp[start] = walk;
    let piece = -1;
    for (let k = 0; piece < 0 && k < cells.length; k++) {
      for (let d = 0; piece < 0 && d < 8; d++) {
        const c = stepTo(g, cells[k]!, d);
        if (c < 0 || stamp[c] === walk || !isOpen(c)) continue;
        if (alone(c) !== 0) piece = pieceOf(alone(c));
        else {
          piece = walks.get(stamp[c]!) ?? -1;
          stamp[c] = walk;
          cells.push(c);
        }
      }
    }
    if (piece < 0) {
      // Every cell of it was walked: kept by the cell, as another reader of this hour may walk over them and take their stamps.
      piece = seats.push(0) - 1;
      for (const c of cells) known.set(c, piece);
    }
    walks.set(walk, piece);
    return piece;
  };
  return (c) => {
    let piece = known.get(c);
    if (piece === undefined) known.set(c, (piece = isOpen(c) ? walkFrom(c) : -1));
    return piece;
  };
}
