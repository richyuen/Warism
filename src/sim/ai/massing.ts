/**
 * Massing (ROADMAP R97b, ADR-1089, the user's choice: "mass, then declare"): a nation at peace that has chosen a war
 * on a land neighbour first brings its army to that border, and declares when enough of it stands there.
 *
 * Found (R97a): the operational AI allots formations to a front that has an enemy on it, so as a war was declared
 * the attacker's army stood where its last war or the start had left it: in 118 of 221 of the AI's wars between
 * leaders with a land border the attacker had no man within 300 km of the border, and there the defender was ahead
 * in land after a month more often than the attacker.
 *
 * The strategic AI's choice of a war (`strategicAi`, as before: its utility, its draw, `firstNotOutnumbered`) begins a
 * massing where it declared (`beginMassing`), when the chooser is in no war, its army is the AI's to order, and it
 * holds land beside land the target holds, on a land some of its men stand on (ROADMAP R217, the strategic AI's
 * `homeByLand`). Else it declares at once, as before: a nation at war has its army on its fronts by the operational AI,
 * and a war over the sea is the landings'.
 *
 * Each day (`massStep`) for each nation massing, in the order of their numbers:
 * - It is given up when the nation or the target is dead, the nation is at war (its army is wanted there), the
 *   diplomacy's or the army's layer of its AI is off, the war may no longer be declared (`whyNotWar`), it no longer
 *   holds land beside the target's, or MASS_DAYS have passed.
 * - The border: its cells beside the target's, in sectors of MASS_SECTOR_CELLS; a sector's point is its cell nearest
 *   its middle. A formation is at the border within MASS_NEAR_CELLS of a point.
 * - It declares (`declareWar`) when MASS_READY of its men on the border's land (its land formations' there; those
 *   over a sea are not counted, nor in a time of battles those with no way there: R565) are at the border, if the strategic AI would still declare it (`still`); else it
 *   is given up. Where its men were at home on leave it waits until they are back (`calledUp`; ROADMAP R589).
 * - Else MASS_SHARE of its formations are to be at the border or on the march to a point: the nearest of the others
 *   are ordered to their nearest point (`askMove`), one refused left where it is.
 *
 * A massing given up after MASS_DAYS bars its target to that nation for MASS_BAR_DAYS (`World.massBarred`), and so does one
 * told and called off before then (R154): a border
 * its army does not come to (Brazil's with Colombia, over the Amazon) is not tried again each week.
 * A nation in a war prepares none, and declares a second war on a land neighbour only where MASS_SECOND of its men
 * already stand at that border (`unprepared`): its army is on its fronts, and a war begun where none of it stands
 * was the same empty front.
 *
 * A war that goes on for years (`Warfare.longWar`) is no such war (ROADMAP R535): Napoleon, at war with Britain, prepares
 * one on Austria. But the armies of a nation at war are its generals' (`fieldArmies.ts`), who plan them each day, and it is
 * they who send to the border whoever is in none of those (`borderToHold`, `sendToBorder`; ROADMAP R561, ADR-1446); the
 * day's step orders none of its men. While both gave orders the step sent them on each morning, and the generals, who knew
 * of no such war, halted them or took them back: the army did not come, and the war was given up.
 *
 * The target's answer (ROADMAP R103, ADR-1093): a nation that sees an army gathered at its border brings its own
 * there. Seen: MASS_SEEN of the massing nation's men on the border's land stand at the border. The target then, each
 * day while it is so, orders its formations to its own points of that border as the massing nation does its own
 * (MASS_SHARE of them, the nearest first), if it is in no war (its army is on its fronts), prepares no war of its
 * own, and its army is its AI's. Massed on by two, it answers the one with the more men at its border (the lower
 * number on a tie). It does nothing else: no alliance asked, no war of its own. A massing given up leaves its army
 * where it stands. No state: read from `World.massing` each day. A target in a war of years answers by its generals as
 * well, for as long as the massing it was told of goes on (`World.massTold`).
 *
 * State: `World.massing` and `World.massBarred`, saved while not empty.
 */
import { Refusal } from '../../shared/commands';
import { calledUp } from '../footing';
import { EventKind } from '../../shared/events';
import { hypot } from '../core/dmath';
import { piecesOf } from '../nav/pieces';
import { keepRegions } from '../nav/provinceGraph';
import { passageOf } from '../systems/movement';
import { declareWar, whyNotWar } from '../systems/war';
import { navOf, type World } from '../world';
import { AiLayer, aiRuns, playerHeld } from './layers';
import { askMove } from './operational';

/** A massing is given up after this many days (45 tried: the Soviet Union on Finland or Turkey, France on Germany did not arrive; 90: a fifth more wars prepared, the defender ahead after a month in 8 % where 16 %). */
export const MASS_DAYS = 90;
/** A formation is at the border within this many cells of one of its points (300 km), of the map's default size (`World.atSize`; ROADMAP R531: 75 km on the map of finest cells). */
export const MASS_NEAR_CELLS = 15;
/** The side of a sector of the border, cells of the default size (`World.atSizeWhole`): one point a sector. */
export const MASS_SECTOR_CELLS = 4;
/** The share of its land formations a nation brings to the border. */
export const MASS_SHARE = 0.7;
/** It declares when this share of its men are at the border. */
export const MASS_READY = 0.5;
/** A target whose massing was given up after MASS_DAYS is not chosen again by that nation for this many days. */
export const MASS_BAR_DAYS = 365;
/** A nation in a war declares on a land neighbour only with this share of its men at that border. */
export const MASS_SECOND = 0.15;
/** A massing is seen by its target when this share of the massing nation's men stand at the border (ROADMAP R103). */
export const MASS_SEEN = 0.25;

/** A probe's switch (`tools/diag/warOpening.ts --no-massing`; a test): off, wars are declared as before R97b; `noAnswer`, the target does nothing of a massing, as before R103. Never set by the game. */
export const MASS_PROBE: { off: boolean; days?: number; second?: number; noAnswer?: boolean; alone?: boolean; againOff?: boolean; nearestOnly?: boolean } = { off: false };

/** Whether the army of `n` is its generals' to order (`planArmies`): it is in a war, if in one of years alone. */
const byGenerals = (world: World, n: number): boolean => world.warfare !== null && world.wars.fights(n);

/** Whether `n` is in a war, but one that goes on for years (`Warfare.longWar`, ROADMAP R535). */
function inWar(world: World, n: number): boolean {
  return world.wars.list.some((w) => (w.sides[0].includes(n) || w.sides[1].includes(n)) && !world.warfare?.longWar(w));
}

/**
 * The border's cells (`World.borderBits`) by holder, ascending: kept while no cell changes hands. The strategic AI asks for the points of
 * one pair of neighbours after another, and each ask read the border of the whole map (ROADMAP R536). Not state.
 */
const BORDER = new WeakMap<World, { bits: Uint32Array; flips: number; of: Map<number, number[]> }>();

function borderCells(world: World, n: number): readonly number[] {
  const bits = world.borderBits();
  const flips = world.flipLogBase + world.flipLog.length;
  let kept = BORDER.get(world);
  if (kept?.bits !== bits || kept.flips !== flips) {
    const { controller } = world.cells;
    const of = new Map<number, number[]>();
    for (let word = 0; word < bits.length; word++) {
      let b = bits[word]!;
      while (b !== 0) {
        const low = b & -b;
        const c = (word << 5) + (31 - Math.clz32(low));
        b ^= low;
        const list = of.get(controller[c]!);
        if (list) list.push(c);
        else of.set(controller[c]!, [c]);
      }
    }
    BORDER.set(world, (kept = { bits, flips, of }));
  }
  return kept.of.get(n) ?? [];
}

/**
 * The points of `n`'s border with `t`: of its cells that have a neighbour (of four) held by `t`, one a sector of
 * MASS_SECTOR_CELLS, the cell nearest the sector's cells' middle (the least cell of those as near); ascending.
 */
export function massPoints(world: World, n: number, t: number): number[] {
  const { w, h, controller } = world.cells;
  const side = world.atSizeWhole(MASS_SECTOR_CELLS);
  const sectors = new Map<number, number[]>();
  for (const c of borderCells(world, n)) {
    if (controller[c] !== n) continue;
    const x = c % w;
    const beside = (c >= w && controller[c - w] === t) || (c < (h - 1) * w && controller[c + w] === t) || controller[x > 0 ? c - 1 : c + w - 1] === t || controller[x < w - 1 ? c + 1 : c - w + 1] === t;
    if (!beside) continue;
    const key = Math.floor(Math.floor(c / w) / side) * 65536 + Math.floor(x / side);
    const list = sectors.get(key);
    if (list) list.push(c);
    else sectors.set(key, [c]);
  }
  const points: number[] = [];
  for (const key of [...sectors.keys()].sort((a, b) => a - b)) {
    const cells = sectors.get(key)!;
    let [mx, my] = [0, 0];
    for (const c of cells) {
      mx += c % w;
      my += Math.floor(c / w);
    }
    mx /= cells.length;
    my /= cells.length;
    let best = cells[0]!;
    let bestD = Infinity;
    for (const c of cells) {
      const d = hypot((c % w) - mx, Math.floor(c / w) - my);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    points.push(best);
  }
  return points.sort((a, b) => a - b);
}

/**
 * Begins `n`'s massing against `t` on `day` (tick / 24), where the strategic AI would declare. False when it is to
 * declare at once, as before: it is in a war, its army is not its AI's, it holds no land beside `t`'s, or `t` is its
 * neighbour by a colony only or on lands none of its men stand on (`atHome` false, the strategic AI's `homeByLand`;
 * Britain and the Netherlands on Borneo, France and they in Guiana; R217). True when it masses (or masses already,
 * against whomever: one war is prepared at a time).
 */
export function beginMassing(world: World, n: number, t: number, day: number, atHome = true): boolean {
  if (MASS_PROBE.off) return false;
  if (world.massing.has(n)) return true;
  // A neighbour by a colony only, or on lands no man of its stands on (`homeByLand`): a war across the sea to the
  // strategic AI, and the landings'.
  if (!atHome) return false;
  if (inWar(world, n) || !aiRuns(world, n, AiLayer.army)) return false;
  if (massPoints(world, n, t).length === 0) return false;
  world.massing.set(n, { target: t, since: day });
  return true;
}

/** How far cell `c` is from point (x, y), cells; over the seam where the map loops. */
function away(world: World, x: number, y: number, c: number): number {
  const w = world.cells.w;
  let dx = Math.abs((c % w) + 0.5 - x);
  if (world.settings.loopingMap && dx > w / 2) dx = w - dx;
  return hypot(dx, Math.floor(c / w) + 0.5 - y);
}

/**
 * The lands (`NavGrid.component`) on which a land formation of one of `nations` stands, as `standing` counts its men: no
 * fleet, wing or formation aboard (ROADMAP R217: a border on a land none of them stands on is across the sea).
 */
export function armyLands(world: World, nations: readonly number[]): Set<number> {
  const f = world.formations.cols;
  const w = world.cells.w;
  const comp = navOf(world).grid.component;
  const of = new Set(nations);
  const out = new Set<number>();
  world.formations.forEach((id) => {
    if (!of.has(f.nation[id]!) || world.isFleet(id) || world.isWing(id) || world.embarked.has(id)) return;
    out.add(comp[Math.floor(f.y[id]!) * w + Math.floor(f.x[id]!)]!);
  });
  return out;
}

/** Whether a point of `n`'s border with `t` (`massPoints`) lies on one of `lands` (`armyLands`): its army may walk there. */
export function borderOnLands(world: World, n: number, t: number, lands: ReadonlySet<number>): boolean {
  const comp = navOf(world).grid.component;
  return massPoints(world, n, t).some((p) => lands.has(comp[p]!));
}

interface Standing {
  /** Its land formations: how far each is from its nearest point, which point, and whether it marches to a point. */
  mine: { id: number; near: number; point: number; marching: boolean }[];
  men: number;
  /** The men of those within MASS_NEAR_CELLS of a point. */
  menNear: number;
}

/**
 * Where `n`'s land formations stand against the border's `points` (not empty): those on the land of a point
 * (`NavGrid.component`). Its men over a sea, in a colony or at home, are not this border's army: they could not
 * walk to it, and counted they kept a nation with an army elsewhere from ever being ready. Nor, in a world with rules of
 * war of its own, are those who have no way to it by land for the states at peace between (`piecesOf`; ROADMAP R565): each
 * is measured by the nearest point that it can walk to.
 */
function standing(world: World, n: number, points: readonly number[]): Standing {
  const f = world.formations.cols;
  const w = world.cells.w;
  const comp = navOf(world).grid.component;
  const lands = new Set(points.map((p) => comp[p]!));
  const within = world.atSize(MASS_NEAR_CELLS);
  const mine: Standing['mine'] = [];
  const pointSet = new Set(points);
  const pieceAt = world.warfare ? piecesOf(navOf(world).grid, navOf(world).graph, passageOf(world, n)) : undefined;
  const pieces = pieceAt ? points.map(pieceAt) : [];
  let men = 0;
  let menNear = 0;
  world.formations.forEach((id) => {
    if (f.nation[id] !== n || world.isFleet(id) || world.isWing(id) || world.embarked.has(id)) return;
    const cell = Math.floor(f.y[id]!) * w + Math.floor(f.x[id]!);
    if (!lands.has(comp[cell]!)) return;
    // (On closed ground, on its way home over it: it has a way from there.)
    const piece = pieceAt ? pieceAt(cell) : -1;
    let near = Infinity;
    let point = points[0]!;
    for (let k = 0; k < points.length; k++) {
      if (piece >= 0 && pieces[k] !== piece) continue;
      const d = away(world, f.x[id]!, f.y[id]!, points[k]!);
      if (d < near) {
        near = d;
        point = points[k]!;
      }
    }
    if (near === Infinity) return;
    men += f.strength[id]!;
    if (near <= within) menNear += f.strength[id]!;
    mine.push({ id, near, point, marching: f.moving[id] === 1 && pointSet.has(f.targetCell[id]!) });
  });
  return { mine, men, menNear };
}

/**
 * The neighbours `n` is not to choose for a war on `day` (the module's head): those barred after a massing given up,
 * and, when it is in `wars` wars already, those at whose border it has under MASS_SECOND of its men. A neighbour it
 * holds no land beside, or only a colony's (`atHome`, the strategic AI's `homeNeighbours`), is not one: that war is
 * the landings'.
 */
export function unprepared(world: World, n: number, neighbours: readonly number[], day: number, wars: number, atHome: (t: number) => boolean = () => true): Set<number> {
  const out = new Set<number>();
  if (MASS_PROBE.off) return out;
  for (const t of neighbours) {
    const key = n * 65536 + t;
    const until = world.massBarred.get(key);
    if (until !== undefined) {
      if (day < until) {
        out.add(t);
        continue;
      }
      world.massBarred.delete(key);
    }
    if (wars === 0 || !atHome(t)) continue;
    const points = massPoints(world, n, t);
    if (points.length === 0) continue;
    const s = standing(world, n, points);
    if (s.menNear < (MASS_PROBE.second ?? MASS_SECOND) * s.men) out.add(t);
  }
  return out;
}

/**
 * The day's step of every massing (the module's head); `day`: tick / 24. `still(n, t)`: whether the strategic AI
 * would still declare `n`'s war on `t` today by its rules that `whyNotWar` does not hold (its gold, the pile of
 * realms of ADR-1042, the blocs' deterrence of ADR-981), asked as the war is to be declared: weeks have passed
 * since it was chosen, and alliances are made in them. A war it would not is given up. `alone(n, t)`: whether `t`
 * is the only neighbour `n` has (ROADMAP R123): its massing past its days is then a declaration, not a bar.
 */
/**
 * The tick's call-offs (`World.massOff`), told after every system of the tick (ROADMAP R134): those whose nation is not
 * at war with the target by then, both living.
 */
export function tellMassingsOff(world: World): void {
  if (world.massOff.length === 0) return;
  const nc = world.nations.cols;
  for (const { n, t, x, y } of world.massOff) if (!world.wars.atWar(n, t) && nc.living[n] === 1 && nc.living[t] === 1) world.out.emit(world.tick, EventKind.MassingCalledOff, n, t, x, y);
  world.massOff = [];
}

export function massStep(world: World, day: number, still: (n: number, t: number) => boolean, alone: (n: number, t: number) => boolean = () => false): void {
  const nc = world.nations.cols;
  // The bars past their day or of a nation that is no more, once a month.
  if (world.massBarred.size > 0 && day % 30 === 0) {
    for (const [key, until] of [...world.massBarred]) if (day >= until || nc.living[key >>> 16] !== 1 || nc.living[key & 65535] !== 1) world.massBarred.delete(key);
  }
  // Told of once a massing (ROADMAP R122): those of massings no longer there are forgotten (ended by another hand: a
  // load of a save without them, a nation's end).
  for (const n of [...world.massTold]) if (!world.massing.has(n)) world.massTold.delete(n);
  /**
   * A massing that was told of ends with no war on its target: called off, in a row of its own (ROADMAP R129), told at
   * the tick's end (`tellMassingsOff`; R134: France's ended at hour 0 and France went to war with Germany in that hour by
   * another door, under one date).
   */
  const over = (n: number, t: number): void => {
    if (!world.massTold.delete(n) || world.wars.atWar(n, t) || nc.living[n] !== 1 || nc.living[t] !== 1) return;
    const p = massPoints(world, n, t)[0];
    world.massOff.push({ n, t, x: p === undefined ? NaN : (p % world.cells.w) + 0.5, y: p === undefined ? NaN : Math.floor(p / world.cells.w) + 0.5 });
  };
  if (world.massing.size === 0) return;
  /** The massings seen today, by target: the massing nation with the most men at that border. */
  const seen = new Map<number, { by: number; menNear: number }>();
  for (const [n, m] of [...world.massing].sort((a, b) => a[0] - b[0])) {
    const t = m.target;
    const ended =
      nc.living[n] !== 1 ||
      nc.living[t] !== 1 ||
      !aiRuns(world, n, AiLayer.diplomacy) ||
      !aiRuns(world, n, AiLayer.army) ||
      inWar(world, n) ||
      whyNotWar(world, n, t) !== Refusal.None;
    const late = day - m.since > (MASS_PROBE.days ?? MASS_DAYS);
    const points = ended || late ? [] : massPoints(world, n, t);
    if (points.length === 0) {
      world.massing.delete(n);
      // Given up for its time: its army did not come to that border. Not tried again for MASS_BAR_DAYS. But a nation
      // with no other neighbour (`alone`; ROADMAP R123, ADR-1106, the user's decision) declares all the same, if it
      // still would: barred from its one neighbour it had no war at all (critic run 73, R73-N3: worlds of two nations
      // with a war in their first month had none in ten years), and a war begun with its army away is a war.
      if (late && !ended) {
        if (MASS_PROBE.alone !== false && alone(n, t) && still(n, t)) declareWar(world, n, t);
        else world.massBarred.set(n * 65536 + t, day + MASS_BAR_DAYS);
      }
      // One told and called off before its time is barred as long (R154, critic run 76: Britain's on Mozambique, 57613,
      // ended by a day's refusal (Overrun) on day 764, was told again on day 814): it was called off in the ticker, and
      // one taken up again within weeks was told as a second false alarm.
      else if (ended && !MASS_PROBE.againOff && world.massTold.has(n) && nc.living[n] === 1 && nc.living[t] === 1 && !world.wars.atWar(n, t)) world.massBarred.set(n * 65536 + t, day + MASS_BAR_DAYS);
      over(n, t);
      continue;
    }
    const { mine, men, menNear } = standing(world, n, points);
    if (men > 0 && menNear >= MASS_READY * men && calledUp(world, n, day - m.since)) {
      world.massing.delete(n);
      if (still(n, t)) declareWar(world, n, t);
      over(n, t);
      continue;
    }
    if (!byGenerals(world, n)) gather(world, n, mine, points);
    // Seen: told of, once (ROADMAP R122).
    if (men > 0 && menNear >= MASS_SEEN * men && !world.massTold.has(n)) {
      world.massTold.add(n);
      const p = points[Math.floor(points.length / 2)]!;
      world.out.emit(world.tick, EventKind.MassingSeen, n, t, (p % world.cells.w) + 0.5, Math.floor(p / world.cells.w) + 0.5);
    }
    // Seen by its target (ROADMAP R103): of those massing on one nation, the one with the more men at its border.
    if (MASS_PROBE.noAnswer !== true && men > 0 && menNear >= MASS_SEEN * men) {
      const was = seen.get(t);
      if (was === undefined || menNear > was.menNear) seen.set(t, { by: n, menNear });
    }
  }
  for (const [t, { by }] of [...seen].sort((a, b) => a[0] - b[0])) {
    // By now `by` may have declared on another, or `t` been declared on: a nation at war has its fronts.
    if (!world.massing.has(by) || world.massing.has(t) || nc.living[t] !== 1 || inWar(world, t) || byGenerals(world, t) || !aiRuns(world, t, AiLayer.army)) continue;
    const points = massPoints(world, t, by);
    if (points.length > 0) gather(world, t, standing(world, t, points).mine, points);
  }
}

/** A border to which a nation's army is brought: its points, who of its formations stands there or is on the march there, and who could be: those with a way to it. */
export interface Border {
  points: readonly number[];
  held: ReadonlySet<number>;
  army: ReadonlySet<number>;
}

/**
 * The border to which the generals of `n`, in a war of years, are to bring its army today (the module's head; ROADMAP R561): of the war it
 * prepares; else of one prepared on it that it was told of, of several the one with the most men there. Null: there is no such border.
 */
export function borderToHold(world: World, n: number): Border | null {
  if (world.massing.size === 0 || inWar(world, n)) return null;
  const t = world.massing.get(n)?.target ?? massedOnBy(world, n);
  const points = t === 0 ? [] : massPoints(world, n, t);
  if (points.length === 0) return null;
  const within = world.atSize(MASS_NEAR_CELLS);
  const { moving } = world.formations.cols;
  const { mine } = standing(world, n, points);
  return { points, held: new Set(mine.filter((x) => x.marching || (x.near <= within && moving[x.id] !== 1)).map((x) => x.id)), army: new Set(mine.map((x) => x.id)) };
}

/** Who prepares a war on `n` that it was told of (`World.massTold`), of several the one with the most men at the border; 0 for nobody. */
function massedOnBy(world: World, n: number): number {
  if (MASS_PROBE.noAnswer === true) return 0;
  let [by, most] = [0, -1];
  for (const [m, { target }] of [...world.massing].sort((a, b) => a[0] - b[0])) {
    const points = target === n && world.massTold.has(m) ? massPoints(world, m, n) : [];
    if (points.length === 0) continue;
    const { menNear } = standing(world, m, points);
    if (menNear > most) [by, most] = [m, menNear];
  }
  return by;
}

/** Has those of `idle`, who are in none of the armies of `n`'s generals, go to its border's `points` by `march`, as many as are wanted there (`gather`). */
export function sendToBorder(world: World, n: number, { points }: Border, idle: ReadonlySet<number>, march: (id: number, to: number) => boolean): void {
  gather(world, n, standing(world, n, points).mine, points, idle, march);
}

/**
 * MASS_SHARE of `n`'s formations of a border (`mine`, of `standing`) at the border or on the march to it: the nearest
 * of the rest (of `idle`, if given) are ordered to their nearest points (`march`: `askMove`); one refused, in a fight, on
 * the player's order or going home is left where it is.
 */
function gather(world: World, n: number, mine: Standing['mine'], allPoints: readonly number[], idle?: ReadonlySet<number>, march?: (id: number, to: number) => boolean): void {
  const f = world.formations.cols;
  const want = Math.ceil(MASS_SHARE * mine.length);
  const within = world.atSize(MASS_NEAR_CELLS);
  let have = mine.filter((x) => x.near <= within || x.marching).length;
  if (have >= want) return;
  const pass = march ? undefined : passageOf(world, n);
  const go = march ?? ((id: number, to: number): boolean => askMove(world, id, to, pass!) === 'ok');
  const rest = mine.filter((x) => x.near > within && !x.marching && (!idle || idle.has(x.id)) && f.retreat[x.id] === 0 && f.home[x.id] === 0 && f.engaged[x.id] !== 1 && !playerHeld(world, x.id)).sort((a, b) => a.near - b.near || a.id - b.id);
  // A point its nearest refused: the next one asked is a point some formation was sent to today, or, of none yet, a point
  // not yet asked today, each once (ROADMAP R224, critic run 91's R91-N2: 91415's nation 3, its nearest points over the
  // water or in pockets of its land shut in by its target's, sent none of 169 formations in fifteen years, its massing
  // given up eleven times; one point of eleven took them).
  const reached: number[] = [];
  const asked = new Set<number>();
  const refused: Standing['mine'] = [];
  // The day's asks keep the regions their refused searches found no way out of (`keepRegions`, PLAN 7.124, as the
  // operational AI's plan does; ROADMAP R225): no cell changes hands in here, and a formation on the march, which
  // keeps no refusal of its own (`askMove`), is refused from a region another's search has walked, with no search.
  keepRegions(true);
  try {
    for (const x of rest) {
      if (have >= want) break;
      asked.add(x.point);
      if (go(x.id, x.point)) {
        have++;
        if (!reached.includes(x.point)) reached.push(x.point);
      } else refused.push(x);
    }
    if (MASS_PROBE.nearestOnly === true) return;
    for (const x of refused) {
      if (have >= want) break;
      const ok = reached.length > 0 ? reached : undefined;
      const tryAt = ok ?? allPoints.filter((p) => !asked.has(p));
      if (tryAt.length === 0) break;
      const to = tryAt.reduce((b, p) => (away(world, f.x[x.id]!, f.y[x.id]!, p) < away(world, f.x[x.id]!, f.y[x.id]!, b) ? p : b));
      asked.add(to);
      if (go(x.id, to)) {
        have++;
        if (!reached.includes(to)) reached.push(to);
      }
    }
  } finally {
    keepRegions(false);
  }
}
