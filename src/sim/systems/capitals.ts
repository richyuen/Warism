/**
 * Capitals, capture, relocation and elimination (SPEC §4, PLAN 1.15).
 *
 * Occupation: territory flips change only `controller`. `owner` changes only through peace
 * terms, annexation, integration or God Mode, so occupied land (controller ≠ owner) is tinted
 * by the renderer and pays the occupier OCCUPIED_SHARE of its income (economy).
 *
 * Capital capture (hourly, after territory): when an enemy at war controls a living nation's
 * capital city, `CapitalCaptured` is emitted. Then:
 * - with `winnerTakesAll`, the capturer annexes everything the loser controls (owner and
 *   controller) and the loser's land it already occupies, and the loser is eliminated;
 * - in a war of a time of small peaces (`outlasts`, ROADMAP R526; R536: a people in arms too) a nation left without any land of its own is not ended by it, as
 *   it is in every other world: it has no seat (`waits`) and stays in the war, and the peace says what becomes of it;
 * - otherwise the capital moves to the loser's largest city that it both owns and controls on the
 *   landmass where it owns and controls the most cells (`relocateCapital`, PLAN 7.68) with
 *   `CapitalMoved`. Without such a city, it moves to the loser's
 *   controlled cell nearest the old capital (a field capital). A field capital is lost by any
 *   change of control and relocates the same way; a nation with no cell left is eliminated.
 *
 * A capital given away (ADR-145, PLAN 3.4Rh): a capital city on a cell its nation no longer owns
 * (the editor's paint, the God brush, an import, land ceded) moves the same way, with
 * `CapitalMoved` alone: no `CapitalCaptured`, and no annexation under either setting. A nation
 * painted away whole is eliminated by it. Occupation with no war (controller ≠ owner) is not that.
 *
 * Home (ROADMAP R87a, ADR-1071; critic run 72, R72-N1: the Soviet Union sat at Tashkent from 1941 to 1991, France at
 * Cayenne): once a day (00:00), a nation whose seat a capture or a loss moved goes back to its home city (`homeCity`,
 * the seat its scenario, the timeline, the editor or its founding set) when it owns and controls it, no other nation's
 * capital stands there, and no land of a nation at war with it lies within CAPITAL_SAFE_STEPS (`CapitalMoved`).
 *
 * Elimination: `living` = 0, its formations, production orders and research lines are removed, its wars end,
 * it leaves its alliance (`AllianceLeft`, and `AllianceDissolved` when one member is left), the land it occupied goes back to its owners and its land that others occupy becomes theirs
 * (`leaveLand`), `NationEliminated` is emitted.
 */
import { EventKind } from '../../shared/events';
import { endLeave } from '../footing';
import { nearestCellWhere } from '../data/ownership';
import type { War } from '../wars';
import { FlipCause, navOf, type World } from '../world';
import { leaveAlliance } from './alliances';
import { destroyFormation } from './elements';
import { releasePuppet } from './puppets';
import { holdsCore, REVIVAL_COOLDOWN } from './revival';
import { helperGoesHome, noteCapitalCaptured, pledgesBack, rulerSide } from './war';
import { outlasts } from '../warfare';

export function capitalsSystem(world: World): void {
  const cc = world.cities.cols;
  const nc = world.nations.cols;
  const { w, owner, controller } = world.cells;
  const hasCity = new Uint8Array(world.nations.highWater);
  // The cities in ascending id, as `forEach` visits them, without a call for each of the many that
  // are no capital (PLAN 7.83d). `alive` is read anew for each id, as `forEach` does.
  const cities = world.cities;
  const hw = cities.highWater;
  for (let city = 1; city < hw; city++) {
    const n = cc.capitalOf[city]!;
    if (n === 0 || cities.alive[city] !== 1 || nc.living[n] !== 1) continue;
    hasCity[n] = 1;
    const cell = cc.cell[city]!;
    const holder = controller[cell]!;
    if (holder !== n && holder !== 0 && world.wars.atWar(holder, n)) {
      captureCapital(world, n, holder, city);
      continue;
    }
    if (owner[cell] === n) continue;
    // Given away (ADR-145): nobody took it in a war, so no capture and no annexation.
    cc.capitalOf[city] = 0;
    relocateCapital(world, n);
  }
  // Field capitals (no city left): lost by any change of control; relocate or eliminate.
  world.nations.forEach((n) => {
    if (nc.living[n] !== 1 || hasCity[n]) return;
    const cell = Math.floor(nc.capitalY[n]!) * w + Math.floor(nc.capitalX[n]!);
    if (controller[cell] !== n && !waits(world, n)) relocateToField(world, n);
  });
  if (world.tick % 24 === 0) returnHome(world);
}

/** Whether nation `n` holds no land at all and is in a war of a time of small peaces: it waits for the peace without a seat (ROADMAP R526). */
function waits(world: World, n: number): boolean {
  if (!world.warfare) return false;
  const { owned, lost, occupied } = world.landCounts();
  if (owned[n]! > lost[n]!) return false;
  for (const k of occupied.keys()) if (k % 65536 === n) return false;
  return owned[n]! > 0 && world.wars.list.some((war) => war.sides.some((s) => s.includes(n)) && outlasts(world, war));
}

/** The seats moved by capture or loss go back to their home cities, held in safety (R87a; the header's "Home"). */
function returnHome(world: World): void {
  const cc = world.cities.cols;
  const nc = world.nations.cols;
  const { owner, controller } = world.cells;
  const cities = world.cities;
  let safe = -1;
  world.nations.forEach((n) => {
    const home = nc.homeCity[n]!;
    if (home === 0 || nc.living[n] !== 1 || cities.alive[home] !== 1 || cc.capitalOf[home] !== 0) return;
    const cell = cc.cell[home]!;
    if (owner[cell] !== n || controller[cell] !== n) return;
    const enemy = enemiesOf(world, n);
    if (enemy) {
      if (safe < 0) safe = world.atSize(CAPITAL_SAFE_STEPS);
      if (enemyWithin(world, enemy, cell, safe) < safe) return;
    }
    world.cities.forEach((ci) => {
      if (cc.capitalOf[ci] === n) cc.capitalOf[ci] = 0;
    });
    cc.capitalOf[home] = n;
    nc.capitalX[n] = cc.x[home]!;
    nc.capitalY[n] = cc.y[home]!;
    world.supplyDirty = true;
    world.citiesVersion++;
    world.out.emit(world.tick, EventKind.CapitalMoved, n, home, cc.x[home]!, cc.y[home]!);
  });
}

/**
 * The cell of n's capital: its capital city's, else (a field capital) the one its coordinates
 * are in. Not the coordinates' cell for a city: those of a city on the shore are in a sea cell
 * of the coarse grid or in the next province (PLAN 2.15e3, 2.16Rh).
 */
export function capitalCell(world: World, n: number): number {
  const cc = world.cities.cols;
  const nc = world.nations.cols;
  const { alive, highWater } = world.cities;
  let city = 0;
  for (let ci = 1; ci < highWater && city === 0; ci++) if (cc.capitalOf[ci] === n && alive[ci] === 1) city = ci;
  return city !== 0 ? cc.cell[city]! : Math.floor(nc.capitalY[n]!) * world.cells.w + Math.floor(nc.capitalX[n]!);
}

/**
 * Every nation's capital cell (`capitalCell`) by id, in one pass over the cities; -1 for a nation with none (dead, or
 * no coordinates). ROADMAP R218: a shore capital's coordinates lie in a sea cell (13 of 1938's nations, Rio among them;
 * 10 of seed 7's random 60), and the readers that took the coordinates' cell found no land of the nation there.
 */
export function capitalCells(world: World): Int32Array {
  const cc = world.cities.cols;
  const nc = world.nations.cols;
  const out = new Int32Array(world.nations.highWater + 1).fill(-1);
  world.cities.forEach((ci) => {
    const n = cc.capitalOf[ci]!;
    if (n !== 0 && n < out.length && out[n] === -1) out[n] = cc.cell[ci]!;
  });
  world.nations.forEach((n) => {
    if (out[n] === -1 && Number.isFinite(nc.capitalX[n]!) && Number.isFinite(nc.capitalY[n]!)) out[n] = Math.floor(nc.capitalY[n]!) * world.cells.w + Math.floor(nc.capitalX[n]!);
  });
  return out;
}

/** The nations at war with `n` (1 by id); null when there is none. */
function enemiesOf(world: World, n: number): Uint8Array | null {
  const enemy = new Uint8Array(world.nations.highWater);
  let any = false;
  for (const war of world.wars.list) {
    const them = war.sides[0].includes(n) ? war.sides[1] : war.sides[1].includes(n) ? war.sides[0] : null;
    if (!them) continue;
    for (const m of them) {
      if (!world.wars.atWar(n, m)) continue;
      enemy[m] = 1;
      any = true;
    }
  }
  return any ? enemy : null;
}

// `enemyDistance`'s buffers, kept between calls (PLAN 7.83d: two 2M-cell arrays made and filled at
// each field capital's move); every cell it writes is in the queue's prefix, put back after.
let distBuf = new Int32Array(0);
let queueBuf = new Int32Array(0);
let targetBuf = new Uint8Array(0);

/**
 * Steps (4-neighbour, over land and sea) from the cells held by the nations in `enemy` to each of
 * `targets` (distinct cells none of them holds), in the order given; null when none of them holds a
 * cell. Breadth first from every enemy cell at once, stopped once every target has its steps: the
 * queue is in order of steps, so a cell's steps are final when it is reached. A rare event's grid
 * pass (a field capital moving), not the hourly hot loop.
 */
export function enemyDistance(world: World, enemy: Uint8Array, targets: readonly number[]): Int32Array | null {
  const { w, h, controller } = world.cells;
  const size = controller.length;
  if (distBuf.length !== size) {
    distBuf = new Int32Array(size).fill(-1);
    queueBuf = new Int32Array(size);
    targetBuf = new Uint8Array(size);
  }
  const dist = distBuf;
  const queue = queueBuf;
  const isTarget = targetBuf;
  let tail = 0;
  for (let c = 0; c < size; c++) {
    if (enemy[controller[c]!] === 1) {
      dist[c] = 0;
      queue[tail++] = c;
    }
  }
  const out = tail === 0 ? null : new Int32Array(targets.length);
  if (out) {
    for (const t of targets) isTarget[t] = 1;
    let left = targets.length;
    // The four neighbours inline (the order of `neighbours4`), as the pass is over the grid. No closure writes
    // `tail` or `left` (R209, critic run 88, R88-B1; ADR-1143): the loop's own bounds are written in the loop. With a
    // `reach` closure doing it, a page's world left the headless one in Chromium 153 (seed 88901, hour 4,983: a field
    // capital on the cell nearest the lost one), by Maglev's code for this function alone; read as the compiled loop,
    // entered by on-stack replacement, losing the closure's writes.
    const wrap = world.settings.loopingMap;
    const last = w * h - w;
    for (let head = 0; head < tail && left > 0; head++) {
      const c = queue[head]!;
      const d = dist[c]! + 1;
      const x = c % w;
      const up = c >= w ? c - w : -1;
      if (up >= 0 && dist[up] === -1) {
        dist[up] = d;
        queue[tail++] = up;
        if (isTarget[up] === 1) left--;
      }
      const down = c < last ? c + w : -1;
      if (down >= 0 && dist[down] === -1) {
        dist[down] = d;
        queue[tail++] = down;
        if (isTarget[down] === 1) left--;
      }
      const l = x > 0 ? c - 1 : wrap ? c + w - 1 : -1;
      if (l >= 0 && dist[l] === -1) {
        dist[l] = d;
        queue[tail++] = l;
        if (isTarget[l] === 1) left--;
      }
      const r = x < w - 1 ? c + 1 : wrap ? c - w + 1 : -1;
      if (r >= 0 && dist[r] === -1) {
        dist[r] = d;
        queue[tail++] = r;
        if (isTarget[r] === 1) left--;
      }
    }
    for (let i = 0; i < targets.length; i++) {
      out[i] = dist[targets[i]!]!;
      isTarget[targets[i]!] = 0;
    }
  }
  for (let i = 0; i < tail; i++) dist[queue[i]!] = -1;
  return out;
}

/**
 * Steps (4-neighbour, over land and sea) from `cell` to the nearest cell held by a nation in `enemy`,
 * at most `cap`: the rings of the diamond around it, nearest first. The steps of an open grid are
 * |dx| + |dy| (dx the shorter way round on a looping map), as `enemyDistance`'s search counts them.
 */
export function enemyWithin(world: World, enemy: Uint8Array, cell: number, cap: number): number {
  const { w, h, controller } = world.cells;
  const wrap = world.settings.loopingMap;
  const cx = cell % w;
  const cy = (cell - cx) / w;
  for (let d = 0; d <= cap; d++) {
    for (let dy = -d; dy <= d; dy++) {
      const y = cy + dy;
      if (y < 0 || y >= h) continue;
      const ax = d - Math.abs(dy);
      for (let dx = -ax; dx <= ax; dx += ax === 0 ? 1 : 2 * ax) {
        let x = cx + dx;
        if (x < 0 || x >= w) {
          if (!wrap) continue;
          x = ((x % w) + w) % w;
        }
        if (enemy[controller[y * w + x]!] === 1) return d;
      }
    }
  }
  return cap;
}

/**
 * Moves the capital to a field capital, or eliminates the nation without a cell. At war (PLAN 7.81b1,
 * ADR-640): the controlled cell farthest from the cells its enemies hold (`enemyDistance`), on the
 * landmass where it controls the most cells; ties to the one nearest the old capital, then the lower
 * cell. The nearest controlled cell to a lost capital is a front cell, so the field capital fell with
 * each day's advance (the Netherlands' moved 26 times in a year). With no enemy holding land, the
 * controlled cell nearest the old capital, as before.
 */
function relocateToField(world: World, n: number): void {
  const nc = world.nations.cols;
  const { w, h, controller } = world.cells;
  const enemy = enemiesOf(world, n);
  const cell =
    (enemy && farthestFieldCell(world, n, enemy)) ??
    nearestCellWhere((c) => controller[c] === n, nc.capitalX[n]!, nc.capitalY[n]!, w, h, Math.max(w, h), world.settings.loopingMap);
  if (cell < 0) {
    eliminateNation(world, n);
    return;
  }
  const x = cell % w;
  nc.capitalX[n] = x + 0.5;
  nc.capitalY[n] = (cell - x) / w + 0.5;
  world.out.emit(world.tick, EventKind.CapitalMoved, n, 0, nc.capitalX[n]!, nc.capitalY[n]!);
}

/**
 * `relocateToField`'s pick at war: -1 when `n` controls no cell, null when none of its enemies holds
 * one (then the nearest cell, as with no enemy).
 */
function farthestFieldCell(world: World, n: number, enemy: Uint8Array): number | null {
  const nc = world.nations.cols;
  const { w, controller } = world.cells;
  const comp = navOf(world).grid.component;
  // n's cells, in ascending order (one pass over the grid; PLAN 7.83d).
  const mine: number[] = [];
  for (let c = 0; c < controller.length; c++) if (controller[c] === n) mine.push(c);
  if (mine.length === 0) return -1;
  // The landmass where n controls the most cells (lowest id on ties; a cell of none counts for none).
  const count = new Map<number, number>();
  for (const c of mine) if (comp[c] !== 0) count.set(comp[c]!, (count.get(comp[c]!) ?? 0) + 1);
  let land = 0;
  let landCells = 0;
  for (const [l, k] of count) if (k > landCells || (k === landCells && l < land)) [land, landCells] = [l, k];
  const targets = land === 0 ? mine : mine.filter((c) => comp[c] === land);
  const dist = enemyDistance(world, enemy, targets);
  if (!dist) return null;
  const x0 = nc.capitalX[n]!;
  const y0 = nc.capitalY[n]!;
  const wrap = world.settings.loopingMap;
  let best = -1;
  let bestDist = -1;
  let bestNear = Infinity;
  for (let i = 0; i < targets.length; i++) {
    const c = targets[i]!;
    const d = dist[i]!;
    if (d < bestDist) continue;
    const x = c % w;
    let dx = Math.abs(x + 0.5 - x0);
    if (wrap && dx > w / 2) dx = w - dx;
    const dy = (c - x) / w + 0.5 - y0;
    const near = dx * dx + dy * dy;
    if (d > bestDist || near < bestNear) [best, bestDist, bestNear] = [c, d, near];
  }
  return best;
}

export function captureCapital(world: World, loser: number, capturer: number, city: number): void {
  const cc = world.cities.cols;
  const { owner, controller } = world.cells;
  world.out.emit(world.tick, EventKind.CapitalCaptured, loser, capturer, cc.x[city]!, cc.y[city]!);
  // Who came to help in a rising is out of its war, its land its own again (ROADMAP R521).
  if (helperGoesHome(world, loser, capturer)) return;
  noteCapitalCaptured(world, capturer, loser);
  cc.capitalOf[city] = 0;
  // AoC's death rule (PLAN 1.20): without any core land left, losing the capital is death.
  if (waits(world, loser) && !world.settings.winnerTakesAll) return;
  const war = world.warfare ? world.wars.between(capturer, loser)?.war : undefined;
  if (world.settings.winnerTakesAll || (!holdsCore(world, loser) && !(war && outlasts(world, war)))) {
    // A rare event: one grid pass is acceptable here (not the hourly hot loop).
    const heir = heirs(risingOf(world, loser))(capturer);
    for (let c = 0; c < controller.length; c++) {
      if (controller[c] === loser) {
        world.setOwner(c, heir);
        world.setController(c, heir, false, FlipCause.capital);
      } else if (owner[c] === loser && controller[c] === capturer) {
        world.setOwner(c, heir); // the capturer's own occupation of the loser becomes its land
        if (heir !== capturer) world.setController(c, heir, false, FlipCause.capital);
      }
    }
    eliminateNation(world, loser);
    return;
  }
  relocateCapital(world, loser);
}

/**
 * Steps from the enemy's land beyond which a city is as safe a capital as any (PLAN 7.81b2, ADR-641),
 * in cells of the map's default size: about two weeks of a land formation's march (1.4–2.1 cells a
 * day). Beyond it the largest city wins, as before.
 */
export const CAPITAL_SAFE_STEPS = 20;

/**
 * Moves `n`'s capital to a city it owns and controls on the landmass where it owns and controls the
 * most cells (PLAN 7.68, ADR-620; of the landmasses with such a city, lowest landmass id on ties);
 * there the city farthest from the land of the nations at war with it, up to CAPITAL_SAFE_STEPS
 * (PLAN 7.81b2, ADR-641: the largest city fell days later, and the next), then the largest, then the
 * lowest id; else to a field capital; eliminates it without land. Used after capture, a capital given
 * away, and when rebels take it. A cell of no landmass (0) counts for none.
 */
export function relocateCapital(world: World, n: number): void {
  // The city the capital leaves, and the one it goes to, change: the page's dots and tooltips follow (ROADMAP R372; a
  // city tooltip over Berlin read "capital" when Frankfurt was).
  world.citiesVersion++;
  const cc = world.cities.cols;
  const nc = world.nations.cols;
  const { owner, controller } = world.cells;
  const comp = navOf(world).grid.component;
  // The cities to choose from, in ascending id.
  const free: number[] = [];
  world.cities.forEach((id) => {
    const cell = cc.cell[id]!;
    if (owner[cell] === n && controller[cell] === n && cc.capitalOf[id] === 0) free.push(id);
  });
  // The cells n holds on each landmass weigh only between landmasses: with the cities on one, the
  // grid pass is not made (PLAN 7.83d). A rare event: one pass is acceptable (not the hourly loop).
  const held = new Map<number, number>();
  if (free.some((id) => comp[cc.cell[id]!] !== comp[cc.cell[free[0]!]!])) {
    for (let c = 0; c < owner.length; c++) {
      if (owner[c] === n && controller[c] === n && comp[c] !== 0) held.set(comp[c]!, (held.get(comp[c]!) ?? 0) + 1);
    }
  }
  const safe = world.atSize(CAPITAL_SAFE_STEPS);
  let enemy: Uint8Array | null | undefined; // read once, when there is a city to choose from
  const safety = (cell: number): number => {
    if (enemy === undefined) enemy = enemiesOf(world, n);
    return enemy === null ? safe : enemyWithin(world, enemy, cell, safe);
  };
  let best = 0;
  let bestHeld = -1;
  let bestSafety = -1;
  free.forEach((id) => {
    const cell = cc.cell[id]!;
    const k = held.get(comp[cell]!) ?? 0;
    const land = comp[cell]!;
    if (best !== 0 && (k < bestHeld || (k === bestHeld && land > comp[cc.cell[best]!]!))) return;
    const sameLand = best !== 0 && k === bestHeld && land === comp[cc.cell[best]!]!;
    const sf = safety(cell);
    const better = !sameLand || sf > bestSafety || (sf === bestSafety && cc.size[id]! > cc.size[best]!);
    if (better) [best, bestHeld, bestSafety] = [id, k, sf];
  });
  if (best !== 0) {
    cc.capitalOf[best] = n;
    nc.capitalX[n] = cc.x[best]!;
    nc.capitalY[n] = cc.y[best]!;
    world.out.emit(world.tick, EventKind.CapitalMoved, n, best, cc.x[best]!, cc.y[best]!);
    return;
  }
  relocateToField(world, n);
}

/** The war in which `n` rose for its land or from its overlord, if that is not over. */
const risingOf = (world: World, n: number): War | undefined => world.wars.list.find((war) => rulerSide(war) >= 0 && war.rising!.of === n);

/**
 * Whose the land of `n` is that another holds at its death: his who holds it. Of the land of those who rose (`risen`, their war while it
 * stands) it is their ruler's, whoever of that war holds it, for the risen or against them (ROADMAP R527: Hanover came for Holstein and was
 * left with half of it; R567: Russia came against Hungary and was left with a county of it).
 */
function heirs(risen: War | undefined): (by: number) => number {
  if (!risen) return (by) => by;
  const ruler = risen.sides[rulerSide(risen) as 0 | 1][0]!;
  const fought = risen.sides.flat();
  return (by) => (fought.includes(by) ? ruler : by);
}

/**
 * The dead hold no land (PLAN 2.16Rf): what `n` occupied goes back to its owner, and what a
 * living nation occupied of `n`'s becomes that nation's (`LandCeded`, one for each of them, the
 * lowest id first). Cells `n` both owns and controls stay, but those of a people that rose, which are its ruler's: whoever ends
 * a nation that still holds land hands it over first (annexation, the God Mode Kill). `heir`: whose is what each holds of it (`heirs`).
 */
function leaveLand(world: World, n: number, heir: (by: number) => number): void {
  const nc = world.nations.cols;
  const { owner, controller, w } = world.cells;
  const got = new Map<number, { cells: number; sx: number; sy: number }>();
  // A rare event: one grid pass is acceptable here (not the hourly hot loop).
  for (let c = 0; c < owner.length; c++) {
    const o = owner[c]!;
    const by = controller[c]!;
    const k = heir(by);
    if (by === n && o !== n) world.setController(c, o, false, FlipCause.capital);
    else if (o === n && k !== n && k !== 0 && nc.living[k] === 1) {
      world.setOwner(c, k);
      if (k !== by) world.setController(c, k, false, FlipCause.peace);
      const g = got.get(k) ?? { cells: 0, sx: 0, sy: 0 };
      g.cells++;
      g.sx += (c % w) + 0.5;
      g.sy += Math.floor(c / w) + 0.5;
      got.set(k, g);
    }
  }
  for (const [to, g] of [...got].sort((a, b) => a[0] - b[0])) world.out.emit(world.tick, EventKind.LandCeded, to, n, g.sx / g.cells, g.sy / g.cells);
}

export function eliminateNation(world: World, n: number): void {
  const nc = world.nations.cols;
  if (nc.living[n] !== 1) return;
  nc.living[n] = 0;
  nc.revivalAt[n] = world.tick + REVIVAL_COOLDOWN; // PLAN 1.20: no revival before the cooldown
  endLeave(world, n);
  world.formations.forEach((id) => {
    if (world.formations.cols.nation[id] === n) destroyFormation(world, id);
  });
  world.production.forEach((id) => {
    if (world.production.cols.nation[id] === n) world.production.remove(id);
  });
  world.research.forEach((id) => {
    if (world.research.cols.nation[id] === n) world.research.remove(id);
  });
  world.cities.forEach((id) => {
    if (world.cities.cols.capitalOf[id] === n) world.cities.cols.capitalOf[id] = 0;
  });
  const risen = risingOf(world, n); // before its wars end with it
  const heir = heirs(risen);
  world.wars.endAllOf(n);
  // A rising's war that nobody fights on for the risen has no peace: what it broke of the pledges stands again from here (ROADMAP R567).
  if (risen && !world.wars.list.includes(risen)) pledgesBack(world, risen.rising!.lapsed);
  // It leaves its alliance as a member that walks out does, with the rows of it (PLAN 3.12Rf): an
  // alliance that a death left with one member was gone from the log without a word.
  leaveAlliance(world, n);
  world.alliances.removeNation(n);
  // Nor is it anybody's puppet (PLAN 3.4Rk, ADR-148): it would return as one, and the war of a
  // revival on its overlord's land was refused. Its autonomy and loyalty are read of a puppet only.
  if (nc.overlord[n] !== 0) {
    nc.overlord[n] = 0;
    nc.integration[n] = 0;
    world.supplyDirty = true; // the blocs changed
  }
  // And its puppets are free at its death (PLAN 3.7i, ADR-174), lowest id first: until the month's
  // first hour they had a dead nation's supply bloc. A collapse and an annexation have ended or
  // moved the ties before they come here.
  world.nations.forEach((p) => {
    if (nc.overlord[p] === n && nc.living[p] === 1) releasePuppet(world, p);
  });
  leaveLand(world, n, heir);
  world.out.emit(world.tick, EventKind.NationEliminated, n, 0, NaN, NaN);
}
