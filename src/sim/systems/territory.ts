/**
 * Territory pressure, frontier-set flips and the connectivity rule (SPEC §4, PLAN 1.14).
 *
 * Frontier set (derived, never saved): cells whose controller is at war with the controller of
 * a 4-neighbour. It is rebuilt by one grid scan only when invalidated (load, a war declared or
 * ended, a controller change outside this system); flips update it locally, so the hourly loop
 * never scans the grid. `World.frontierMask` holds the same set as a byte per cell, for the
 * membership tests of the pressure loop (PLAN 1.42a).
 *
 * Pressure (hourly): every formation of a nation at war projects
 *   strength/1000 × (0.5 + 0.5 supply) × (1 − d/(R+1))
 * into the cells within R cells of it (over the east and west edges only on a map that loops,
 * PLAN 3.12Rsc). A frontier cell C controlled by D is contested by each
 * nation A at war with D that controls a 4-neighbour of C (the connectivity rule: control spreads
 * cell by cell from held land and can never jump past a line). On the shore of a crossing (a
 * strait's walkable lane, of no province and no holder) the other shores of it count as
 * 4-neighbours (`frontNeighbours`, PLAN 7.49b1, ADR-588): the front steps over the strait. A's pressure on C, divided by C's
 * terrain defence, must exceed D's bloc pressure + GARRISON for HOLD_TICKS consecutive hours
 * (`cells.flip`, saved); C then flips to the strongest such A (lowest id on ties).
 *
 * Partners (PLAN 1.42b, critic B1): A's pressure on C includes that of the nations fighting D
 * on A's side (`Wars.together`), and D's defence that of the nations on D's side against any of
 * the attackers. A coalition's armies count on the front of whichever member holds it, and the
 * ground they take goes to that member. Before, only the armies of the nation that held the
 * neighbouring cell counted, so an alliance fought with its border states alone.
 *
 * Decisions use start-of-tick control and are applied together, so the order of the frontier
 * cannot matter and a front advances at most one cell per HOLD_TICKS: a wave.
 *
 * Liberation (PLAN 3.4Rj, ADR-147): a cell taken by a nation that is not at war with its owner
 * is the owner's again, partner, puppet or stranger. Nothing but a war holds another's land:
 * before, such a cell stayed the taker's, and no peace gave it back (`makePeace` returns what
 * the two sides own).
 */
import { worksAt } from '../fortresses';
import { traitMod } from '../traits';
import terrainJson from '../../../data/terrain.json' with { type: 'json' };
import { neighbours4 } from '../nav/grid';
import { CORRIDOR_PRESSURE, CORRIDOR_RATE, inCorridor } from './majorBattles';
import { BorderAct, FlipCause, type FlipCauseId, navOf, NOWHERE, type World } from '../world';
import { heroHealth } from './heroes';
import { blocOf } from './supply';

export const PRESSURE_RADIUS = 2;
/** Abstract province garrison, in the same units as formation pressure (≈ 1,000 men at d = 0). */
export const GARRISON = 1;
export const HOLD_TICKS = 16;
/**
 * The men a land hero presses on the front as, at its full health (ROADMAP R104a, ADR-1095, the user's decision): a
 * division's. A hero is one element (the Char 2C: one tank, a strength of a few men), and by its men alone it took
 * no cell: ordered over a border it stood before it until other formations took the ground. `HERO_PRESSURE_PROBE`:
 * a test's switch, the men counted as before.
 */
export const HERO_PRESSURE_MEN = 10_000;
export const HERO_PRESSURE_PROBE: { off?: boolean } = {};

/**
 * The hours a cell is held under pressure before it flips, in `world` (PLAN 7.1b4): `HOLD_TICKS`
 * at the map's default size, as many fewer as its cells are narrower, so that a front moves as
 * many km a day at every size (one cell a hold: 16 h at M, 8 at L, 32 at S).
 */
export function holdHours(world: World): number {
  return Math.max(1, Math.round(HOLD_TICKS / world.sizeScale));
}
/**
 * The frontier's cells by blocks of 8 × 8 (`World.frontierBits`): two words a block, its upper four rows in the first, eight cells of a row to a byte. What a formation presses
 * is read off them, a block with none passed over at a glance and only the front's cells looked at (ROADMAP R552; before it each cell within a formation's reach was, 289 on the
 * map of Europe).
 */
const BLOCK_SHIFT = 3;
const blocksAcross = (w: number): number => (w + (1 << BLOCK_SHIFT) - 1) >> BLOCK_SHIFT;
/** By four rows of a block (a bit each), the bits of their cells. */
const ROWS = Uint32Array.from({ length: 16 }, (_, rows) => [0, 1, 2, 3].reduce((bits, y) => (((rows >> y) & 1) === 1 ? bits | (0xff << (8 * y)) : bits), 0));

/** Puts cell `c` on the frontier or off it, in its mask and in its block's bits. */
function setFrontier(world: World, c: number, on: boolean): void {
  const { w } = world.cells;
  const x = c % w;
  const y = (c - x) / w;
  const word = 2 * ((y >> BLOCK_SHIFT) * blocksAcross(w) + (x >> BLOCK_SHIFT)) + ((y >> 2) & 1);
  const bit = 1 << (((y & 3) << 3) | (x & 7));
  const bits = world.frontierBits!;
  bits[word] = on ? bits[word]! | bit : bits[word]! & ~bit;
  world.frontierMask![c] = on ? 1 : 0;
}
const TERRAIN_DEF = terrainJson.terrain.map((t) => t.defense);
/** What the ground of cell `c` multiplies its defence by. */
export const defenceOf = (world: World, c: number): number => TERRAIN_DEF[world.cells.terrain[c]!] ?? 1;

/**
 * The cells that touch `c` for the fronts (PLAN 7.49b1, ADR-588): its 4-neighbours, and on the
 * shore of a crossing the other shores of it (`Nav.across`), after them in ascending order.
 */
export function frontNeighbours(world: World, c: number, out: number[]): number[] {
  neighbours4(c, world.cells.w, world.cells.h, world.settings.loopingMap, out);
  const over = navOf(world).across.get(c);
  if (over) {
    const four = out.length;
    for (const k of over) {
      let dup = false;
      for (let i = 0; i < four; i++) if (out[i] === k) dup = true;
      if (!dup) out.push(k);
    }
  }
  return out;
}
const neighbours = frontNeighbours;

const scratch: number[] = [];
function onFrontier(world: World, c: number): boolean {
  const ctl = world.cells.controller;
  const a = ctl[c]!;
  if (a === 0) return false;
  for (const n of neighbours(world, c, scratch)) if (ctl[n] !== 0 && world.wars.atWar(a, ctl[n]!)) return true;
  return false;
}

/**
 * The cells being taken (ROADMAP R105): each with hold progress, as `cell · 256 + progress`, progress 1 to 255 of the
 * hold (`holdHours`); ascending. For the map's glow of ground being taken; read, never state.
 */
export function takingCells(world: World): number[] {
  const flip = world.cells.flip;
  const hold = holdHours(world);
  const out: number[] = [];
  for (const c of flippingOf(world)) {
    const p = flip[c]!;
    if (p > 0) out.push(c * 256 + Math.max(1, Math.min(255, Math.round((255 * p) / hold))));
  }
  return out.sort((x, y) => x - y);
}
/** Cells with non-zero hold progress (derived from `cells.flip`; rebuilt by a scan when null). */
function flippingOf(world: World): Set<number> {
  if (world.flipping) return world.flipping;
  const s = new Set<number>();
  const flip = world.cells.flip;
  for (let c = 0; c < flip.length; c++) if (flip[c] !== 0) s.add(c);
  world.flipping = s;
  return s;
}

/**
 * Whether cell `c` of nation `n`'s lies on a front the historical track has frozen, and on no other (ROADMAP R253): beside a
 * foe, over a crossing too (`frontNeighbours`), every one of them held off from `n` by a frozen front (`World.frozenFront`).
 * False in every other world.
 */
export function onFrozenFront(world: World, n: number, c: number): boolean {
  if (!world.steered) return false;
  const { controller } = world.cells;
  let on = false;
  for (const q of frontNeighbours(world, c, [])) {
    const m = controller[q]!;
    if (m === 0 || m === n || !world.wars.atWar(n, m)) continue;
    if (!world.frozenFront(n, m)) return false;
    on = true;
  }
  return on;
}

/**
 * The frontier set, rebuilt only when invalidated: from the cells of the border index in ascending
 * order (PLAN 7.1l1: it scanned the grid, about 12 ms a rebuild on the 1938 map). Four AIs read the
 * set in its order, so a rebuild adds its cells in that order, as the scan did.
 */
export function frontierOf(world: World): Set<number> {
  if (world.frontier && world.frontierWars === world.wars.version) return world.frontier;
  const f = new Set<number>();
  const { w, h, controller: ctl, flip } = world.cells;
  const n = w * h;
  let mask = world.frontierMask;
  if (!mask || mask.length !== n) mask = world.frontierMask = new Uint8Array(n);
  else mask.fill(0);
  const words = 2 * blocksAcross(w) * blocksAcross(h);
  if (world.frontierBits?.length !== words) world.frontierBits = new Uint32Array(words);
  else world.frontierBits.fill(0);
  // The cells with hold progress before the rebuild (all of them, `flippingOf`'s invariant).
  const before = flippingOf(world);
  if (world.wars.size > 0) {
    // The same test as onFrontier, inlined (PLAN 1.42a): cells of nations at peace are skipped,
    // and a neighbour held by the same nation cannot be hostile.
    const wars = world.wars;
    const wrap = world.settings.loopingMap;
    const hostile = (a: number, k: number): boolean => {
      const b = ctl[k]!;
      return b !== a && b !== 0 && wars.atWar(a, b);
    };
    // A shore's other shores (PLAN 7.49b1, ADR-588). A shore whose hostile neighbour is over the
    // crossing alone is not on the border index: the shores are walked beside its cells, so that
    // the set is in ascending order still.
    const { across } = navOf(world);
    const shores = [...across.keys()];
    let si = 0;
    const overHostile = (a: number, c: number): boolean => {
      const over = across.get(c);
      if (over) for (const k of over) if (hostile(a, k)) return true;
      return false;
    };
    const add = (c: number): void => {
      f.add(c);
      setFrontier(world, c, true);
    };
    /** The shores before `c` that are off the border index (a cell off it has no hostile 4-neighbour). */
    const shoresBefore = (c: number): void => {
      for (; si < shores.length && shores[si]! < c; si++) {
        const k = shores[si]!;
        const a = ctl[k]!;
        if (wars.fights(a) && overHostile(a, k)) add(k);
      }
      if (si < shores.length && shores[si] === c) si++;
    };
    const bits = world.borderBits();
    for (let i = 0; i < bits.length; i++) {
      // The word's cells in ascending order: its lowest set bit first.
      for (let word = bits[i]!; word !== 0; ) {
        const low = word & -word;
        word ^= low;
        const c = (i << 5) + 31 - Math.clz32(low);
        if (si < shores.length && shores[si]! <= c) shoresBefore(c);
        const a = ctl[c]!;
        if (!wars.fights(a)) continue;
        const x = c % w;
        if (
          (c >= w && hostile(a, c - w)) ||
          (c < n - w && hostile(a, c + w)) ||
          (x > 0 ? hostile(a, c - 1) : wrap && hostile(a, c + w - 1)) ||
          (x < w - 1 ? hostile(a, c + 1) : wrap && hostile(a, c - w + 1)) ||
          overHostile(a, c)
        )
          add(c);
      }
    }
    shoresBefore(n);
  }
  // Uncontested cells carry no hold progress; what is left is on the frontier, in ascending order
  // as the scan gathered it (PLAN 7.1h: gathered here, not by another scan of the grid).
  const kept: number[] = [];
  for (const c of before) {
    if (mask[c] === 1) kept.push(c);
    else flip[c] = 0;
  }
  kept.sort((a, b) => a - b);
  world.frontier = f;
  world.frontierWars = world.wars.version;
  world.flipping = new Set(kept);
  return f;
}

/**
 * The hour's pressure (PLAN 7.1h), kept between calls: per frontier cell a chain of (nation,
 * pressure) entries from `head`, in the order the nations first pressed it, so that the sums over
 * a chain are those over a `Map` of the cell's nations. `head` is -1 off the hour's cells, which
 * `touched` lists and the call resets.
 */
let head = new Int32Array(0);
let entryNation = new Int32Array(1024);
let entryP = new Float64Array(1024);
let entryNext = new Int32Array(1024);
let touched = new Int32Array(1024);

function growEntries(): void {
  const n = entryNation.length * 2;
  const nation = new Int32Array(n);
  nation.set(entryNation);
  const p = new Float64Array(n);
  p.set(entryP);
  const next = new Int32Array(n);
  next.set(entryNext);
  entryNation = nation;
  entryP = p;
  entryNext = next;
}

function growTouched(): void {
  const t = new Int32Array(touched.length * 2);
  t.set(touched);
  touched = t;
}

/** Who has cell `c` once `n` has taken it in a war: its owner, freed, or `n`. */
export function takerOf(world: World, n: number, c: number): number {
  const { owner, controller } = world.cells;
  const living = world.nations.cols.living;
  const o = owner[c]!;
  // Freed to its owner at peace with the taker, but a stage's land in its window, which goes to the taker as the stage
  // will give it (R82b: Normandy's cells, Vichy's, taken from the Germans by the Allies in D-Day's window). An owner on
  // the taker's side has its land back as before (ADR-1049: North Korea's, retaken by China's volunteers in 1950, was
  // China's at peace with its owner); on its side of one war, as the stage's taker's side is (R247).
  const freed = o !== 0 && o !== n && living[o] === 1 && !world.wars.atWar(n, o) && (world.wars.inOneWar(n, o) || !(world.track?.takeOpen(world, n, controller[c]!, c) ?? false));
  return freed ? o : n;
}

export function territorySystem(world: World): void {
  const pressureRadius = world.atSizeWhole(PRESSURE_RADIUS);
  const hold = holdHours(world);
  const frontier = frontierOf(world);
  const { w, h, controller, terrain, flip } = world.cells;
  if (frontier.size === 0) return;
  const mask = world.frontierMask!;
  if (head.length !== w * h) head = new Int32Array(w * h).fill(-1);
  const bits = world.frontierBits!;
  const bw = blocksAcross(w);

  // Pressure per cell per nation, from formations of nations at war (ascending ids).
  const { wars } = world;
  let entries = 0;
  let cells = 0;
  const f = world.formations.cols;
  const wrap = world.settings.loopingMap;
  /** What a formation's pressure falls to by the distance in cells. */
  const fall = Float64Array.from({ length: pressureRadius + 1 }, (_, d) => 1 - d / (pressureRadius + 1));
  /**
   * The pressure `base` of a formation of `nation` in (cx, cy) on the frontier cells of columns x0 to x1 within its reach: only those can flip
   * (PLAN 7.1h), and they are read off their blocks' bits (`World.frontierBits`). In what order cells are pressed changes nothing: what each is pressed with is
   * summed in the order of the formations.
   */
  const press = (nation: number, base: number, cx: number, cy: number, x0: number, x1: number): void => {
    const y0 = Math.max(0, cy - pressureRadius);
    const y1 = Math.min(h - 1, cy + pressureRadius);
    for (let by = y0 >> BLOCK_SHIFT; by <= y1 >> BLOCK_SHIFT; by++) {
      const top = by << BLOCK_SHIFT;
      const rows = (0xff << Math.max(0, y0 - top)) & (0xff >> Math.max(0, top + 7 - y1));
      const upper = ROWS[rows & 15]!;
      const lower = ROWS[rows >> 4]!;
      for (let bx = x0 >> BLOCK_SHIFT; bx <= x1 >> BLOCK_SHIFT; bx++) {
        const at = 2 * (by * bw + bx);
        if ((bits[at]! | bits[at + 1]!) === 0) continue;
        const left = bx << BLOCK_SHIFT;
        const columns = Math.imul((0xff << Math.max(0, x0 - left)) & (0xff >> Math.max(0, left + 7 - x1)), 0x01010101);
        for (let half = 0; half < 2; half++) {
          for (let word = bits[at + half]! & (half === 0 ? upper : lower) & columns; word !== 0; word &= word - 1) {
            const bit = 31 - Math.clz32(word & -word);
            const x = left + (bit & 7);
            const y = top + 4 * half + (bit >> 3);
            const c = y * w + x;
            // (Over the seam of a map that loops: the way round.)
            const dx = Math.abs(x - cx);
            const p = base * fall[Math.max(dx > pressureRadius ? w - dx : dx, Math.abs(y - cy))]!;
            let e = head[c]!;
            if (e === -1) {
              if (cells === touched.length) growTouched();
              touched[cells++] = c;
            } else {
              // The cell's chain: this nation's entry, or the last one, to append after.
              for (;;) {
                if (entryNation[e] === nation) break;
                const next = entryNext[e]!;
                if (next === -1) break;
                e = next;
              }
              if (entryNation[e] === nation) {
                entryP[e] = entryP[e]! + p;
                continue;
              }
            }
            if (entries === entryNation.length) growEntries();
            entryNation[entries] = nation;
            entryP[entries] = p;
            entryNext[entries] = -1;
            if (e === -1) head[c] = entries;
            else entryNext[e] = entries;
            entries++;
          }
        }
      }
    }
  };
  world.formations.forEach((id) => {
    const nation = f.nation[id]!;
    // On the retreat it holds no ground (PLAN 3.5a), and a fleet none (PLAN 4.2b).
    if (!wars.fights(nation) || f.retreat[id]! > 0 || world.offLand(id)) return;
    // A hero as a division's men, by its health (ROADMAP R104a).
    const men = world.heroes.has(id) && HERO_PRESSURE_PROBE.off !== true ? Math.max(f.strength[id]!, HERO_PRESSURE_MEN * heroHealth(world, id)) : f.strength[id]!;
    const base = (men / 1000) * (0.5 + 0.5 * f.supply[id]!);
    const cx = Math.floor(f.x[id]!);
    const cy = Math.floor(f.y[id]!);
    press(nation, base, cx, cy, Math.max(0, cx - pressureRadius), Math.min(w - 1, cx + pressureRadius));
    // Beyond an edge of a map that does not loop there is no cell (PLAN 3.12Rsc).
    if (wrap && cx < pressureRadius) press(nation, base, cx, cy, cx - pressureRadius + w, w - 1);
    if (wrap && cx + pressureRadius >= w) press(nation, base, cx, cy, 0, cx + pressureRadius - w);
  });

  // Decide on start-of-tick control; apply afterwards.
  const flips: [number, number, FlipCauseId][] = [];
  const nb: number[] = [];
  // Candidates: frontier cells under pressure, plus cells holding progress (which may reset).
  // Every other frontier cell would compute best = 0 with flip already 0: a no-op.
  const flipping = flippingOf(world);
  let count = cells;
  for (const c of flipping) {
    if (head[c] !== -1) continue;
    if (count === touched.length) growTouched();
    touched[count++] = c;
  }
  let fortified = 0;
  let fortStrength = 0;
  // Each is judged by itself: their order is that of the cells only where some have fallen.
  for (let i = 0; i < count; i++) {
    const c = touched[i]!;
    const d = controller[c]!;
    const first = head[c]!;
    let defence = GARRISON;
    let best = 0;
    let bestNation = 0;
    let bestMine = 0;
    // Pressed by nobody at war with its holder (most of a front, by its own army alone), it holds. And the works of a fortress fall by a siege, not by who presses them (ROADMAP R528).
    let pressed = false;
    for (let e = first; e !== -1 && !pressed; e = entryNext[e]!) pressed = wars.atWar(entryNation[e]!, d);
    if (pressed && mask[c] === 1 && !(world.forts && worksAt(world, c))) {
      const dBloc = blocOf(world, d);
      for (let e = first; e !== -1; e = entryNext[e]!) {
        const n = entryNation[e]!;
        if (blocOf(world, n) === dBloc || wars.sameSide(n, d)) defence += entryP[e]!;
      }
      for (const a of neighbours(world, c, nb)) {
        const an = controller[a]!;
        // A held front (ROADMAP R62f2): no land taken across it, but the stage's own land in its window, by its taker's
        // side (R66d).
        if (an === 0 || an === bestNation || !wars.atWar(an, d) || world.closed(an, NOWHERE, d, c, BorderAct.take)) continue;
        let own = 0;
        let mine = 0;
        for (let e = first; e !== -1; e = entryNext[e]!) {
          const n = entryNation[e]!;
          if (n === an) mine = entryP[e]!;
          if (n === an || wars.together(n, an, d)) own += entryP[e]!;
        }
        const corridor = inCorridor(world, an, c) ? CORRIDOR_PRESSURE : 1; // PLAN 1.23 breakthrough
        const p = (own * corridor) / (TERRAIN_DEF[terrain[c]!] ?? 1);
        if (p > best || (p === best && (mine > bestMine || (mine === bestMine && an < bestNation)))) {
          best = p;
          bestMine = mine;
          bestNation = an;
        }
      }
      if (d !== fortified) [fortified, fortStrength] = [d, traitMod(world, d, 'fortStrength')];
    }
    // A fortifier's land (ROADMAP R16b): its holder's defence × (1 + fortStrength), the garrison's too.
    if (bestNation !== 0 && best > defence * (1 + fortStrength)) {
      flip[c] = Math.min(255, flip[c]! + (inCorridor(world, bestNation, c) ? CORRIDOR_RATE : 1));
      flipping.add(c);
      if (flip[c]! >= hold) flips.push([c, bestNation, defence > GARRISON ? FlipCause.battle : FlipCause.walkIn]);
    } else if (flip[c] !== 0) {
      flip[c] = 0;
      flipping.delete(c);
    }
  }
  for (let i = 0; i < count; i++) head[touched[i]!] = -1;
  flips.sort((a, b) => a[0] - b[0]);
  for (const [c, n, why] of flips) {
    flip[c] = 0;
    flipping.delete(c);
    world.setController(c, takerOf(world, n, c), true, why);
  }
  // Local frontier upkeep around flipped cells.
  for (const [c] of flips) {
    for (const k of [c, ...neighbours(world, c, nb)]) {
      if (onFrontier(world, k)) {
        frontier.add(k);
        setFrontier(world, k, true);
      } else if (frontier.delete(k)) {
        setFrontier(world, k, false);
        flip[k] = 0;
        flipping.delete(k);
      }
    }
  }
  // In the historical replay (ROADMAP R243): a formation on a cell taken this hour, held off from its taker by a
  // hold of the timeline's, is set down behind the line now (`Track.groundTaken`), not left beside the foe until the
  // day's first hour.
  if (flips.length > 0 && world.steered) world.track!.groundTaken(world, flips.map(([c]) => c));
}
