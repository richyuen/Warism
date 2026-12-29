/**
 * The armies of a time of battles (ROADMAP R527, ADR-1417, SPEC §7.8): in a world with rules of war of its own (`World.warfare`) this commands the AI's
 * formations on land, in the place of the front's allotment (`planAll` of `operational.ts`). A state of the time had no line from sea to sea: it had an army, or a
 * few, that marched apart and fought together.
 *
 * Once a day (four times while its side is in a battle, and the day after it lost one) a nation at war looks at its enemies' armies, the formations that stand within LINK cells of one another, and at
 * the might of each: its men, by the order they have left (`mightOf`). One within FIELD cells of the front is in the field. The places its own go to, no two of
 * them within SPAN cells of each other and PLACES of them at the most, are in this order:
 *  - each enemy army in the field, the strongest first, one that stands on the side's own land as if it had twice its might: with NEED times the might there. But before them all one at hand,
 *    within ABOUT cells of those of its own that have as much, and that though a stronger one is within SPAN cells of it, but not within half as much (ROADMAP R547: 43,000 lay before
 *    Fredericia on their way to the Danes' first army and starved for a month, 8,000 of theirs at their back across the road their bread came by).
 *    Who is inside a fortress is no army with those outside it, and those a siege of the side's holds in there are seen to by it: what that does not take goes for who stands
 *    outside as if they were not there (ROADMAP R549: 22,000 English stood for weeks by the 171,000 French before Cádiz, taken for a part of its garrison);
 *  - then the land the war is for: the provinces the side has lost or wants, the nearest the front first, and last the capital of the enemy's leader: with TAKES
 *    men (three times as many for a capital), or NEED times what stands there. A fortress of the enemy's in such a province is a place of its own (ROADMAP R528),
 *    as is a capital that is one, and for a ruler each in the land that rose from it: with men enough to besiege it (GUNS_AT times its garrison). Nobody goes there with
 *    fewer than are in it. After all of these, what an enemy holds of the side's own land by the front, though the middle of its province is the side's: the nearest who may go there
 *    first, one in each square of 2 ABOUT cells, with TAKES men (ROADMAP R546: with half of a province lost and its middle not, no army had anywhere to go). Whoever besieges one of these goes on with it, as many as that takes (GUNS_AT times the men in it), whatever else there is to do, until an
 *    enemy's army as strong as the side's there comes within BACK cells of it from outside.
 * One that nobody it may send has a way to, over a strait or behind a land at peace, is none, and stands before no other; who has no way to a place, of either side, does not count there; and those with
 * no way to one another are no army together (ROADMAP R542). A way is told by the provinces with open ground; where the march itself is refused to all who were to go to a place (its cell shut in by a
 * land at peace), the day is planned again without it, until SHUT_MOST such places are known.
 * Its free formations that have the order to fight (`battles.fit`) go to these, the nearest to each first, until it has what it needs (none from over JOIN cells off
 * where its friends stand with as much as the enemy); of what is left over whoever is within JOIN cells of a place goes there too, to twice its need. The share RESERVE of its army stays at home, the farthest off; of a ruler's whose
 * own people rose the share `risen.home`, where the unrest is.
 *
 * The armies of a side that are sent against the same enemy (`command`'s end) are one: they gather on the strongest of them, whoever's it is, and what of the
 * side stands within NEAR cells of its middle is at hand. But an army with the odds at hand where it stands goes from there, and waits for no friend's: of two that each took the
 * other's, which nobody sent, for the one to gather on neither went (ROADMAP R545). With `attack` times the enemy's might about the place, or more, those at hand march on the enemy and
 * the rest to the gathering place, BACK cells off it on the way to that middle and out of its reach (`gatherFor`). With less, all go to the gathering place and
 * wait there for one another. Once a fight with that enemy has begun, those at hand go into it from STAKE of its might on: nobody stands by while the others
 * are beaten. Outnumbered (FLEE), and all of them near it, they go back toward their capital, BACK cells off the enemy (`backFrom`). The side that began the war
 * attacks at even odds; and what a general takes the odds for is drawn anew each week, a share LUCK more or less, so that two that are equal do not stand facing
 * each other for good.
 *
 * A people in arms (`War.rising.arms`, ROADMAP R536), and who came to it, fights on their own land and for no other: the front is their own, the enemy's armies are those that stand on that land, and
 * what the war is for is what is lost of it, whatever their friends fight for elsewhere. Its enemy is no ruler of theirs: his army is free to march on them.
 *
 * Who sends a corps to its wars (`War.corps`, R536: Austria and Prussia against Russia in 1812) sends that share of its army, unless an enemy stands on its own land.
 *
 * Nobody goes into a fortress of its own but in its capital. Who is in one that is besieged stays there, but to fight those before it: at the odds of any attack, or once
 * friends have begun it.
 *
 * Formations without the order to fight rest where they are, and go back so from an enemy army that comes near. One in a fight fights on. The player's front orders hold
 * (R282): no army of its goes for a nation it holds against, and one goes whatever the odds for a nation it attacks.
 */
import { FrontStance } from '../../shared/commands';
import { hash32, hashToUnit } from '../core/hash';
import { sqrt } from '../core/dmath';
import { nearestCellWhere } from '../data/ownership';
import { holderOf, shelterOf, worksAt, type Fortress } from '../fortresses';
import type { Passage } from '../nav/grid';
import { marchingToPort, transportPorts } from '../systems/amphibious';
import { capitalCell } from '../systems/capitals';
import { ORG_FIRE } from '../systems/combat';
import { wrapDx } from '../systems/elements';
import { passageOf } from '../systems/movement';
import { GUNS_AT } from '../systems/sieges';
import { frontierOf, frontNeighbours } from '../systems/territory';
import { rulerSide } from '../systems/war';
import { wantedBy } from '../warfare';
import { ATTACKERS, DEFENDERS } from '../wars';
import { navOf, type World } from '../world';
import { fallsBack, hasFrontOrders, pullBack, stanceOf } from './frontOrders';
import { AiLayer, aiRuns, playerHeld } from './layers';
import { askMove, STAGGER } from './operational';

/** Formations this near each other are one army (cells of the map's default size, as every length here). */
const LINK = 4;
/** An enemy's army this near the front is in the field. */
const FIELD = 16;
/** Two places nearer each other than this are one army's. */
const SPAN = 16;
/** The most places a nation sends its armies to. */
const PLACES = 6;
/** What stands within this of an army's middle is at hand: a day's march. */
const NEAR = 2.5;
/** What is about an enemy's army: the might that is met there. */
const ABOUT = 5;
/** An army gathers this far from every enemy. */
const CLEAR = 3;
/** How far off the enemy an army gathers, and goes when it is outnumbered. */
const BACK = 10;
/** Of what is left over, who is this near a place goes there too; and who is farther from it goes to no place that the nation's friends see to. */
const JOIN = 40;
/** The might sent against an enemy's for each of its own, and the men sent where nobody stands. */
const NEED = 2;
const TAKES = 15_000;
/** With this many places found that every march to was refused, a nation's day is planned no more in that hour. */
const SHUT_MOST = 2;
/** The share of the enemy's might under which an army goes back from it. */
const FLEE = 0.7;
/** The share of the enemy's might from which an army whose fight has begun goes into it whole. */
const STAKE = 0.5;
/** The share of its army that stays at home (a ruler's whose own people rose: `risen.home`). */
const RESERVE = 0.15;
/** How much more or less than they are a general takes the odds for. */
const LUCK = 0.2;

/** What formation `id` is worth in a fight: its men, as many of them as its order leaves to fight (as its fire, `ORG_FIRE`), and what one of its nation's is worth there (`Warfare.worthOf`). */
export function mightOf(world: World, id: number): number {
  const f = world.formations.cols;
  return f.strength[id]! * (ORG_FIRE + (1 - ORG_FIRE) * f.org[id]!) * (world.warfare?.worthOf(world, f.nation[id]!) ?? 1);
}

/** Formations that stand together. */
interface Mass {
  ids: number[];
  might: number;
  /** Its middle, by might, and the cell with the most of it: not that of its one strongest formation, which may be a fresh one that comes up from days behind. */
  x: number;
  y: number;
  cell: number;
}

const cellOf = (world: World, id: number): number => Math.floor(world.formations.cols.y[id]!) * world.cells.w + Math.floor(world.formations.cols.x[id]!);
const middleOf = (world: World, c: number): [number, number] => [(c % world.cells.w) + 0.5, Math.floor(c / world.cells.w) + 0.5];
const apart = (world: World, ax: number, ay: number, bx: number, by: number): number => {
  const dx = wrapDx(world, ax, bx);
  return sqrt(dx * dx + (by - ay) * (by - ay));
};

/** By square of the map, for `massesOf`: -1 between its calls. */
const SQUARES = { first: new Int32Array(0) };

/** The armies the formations `ids` make: those within LINK cells of one another, one with the next, with a way from cell to cell (`linked`); by the strongest first. */
export function massesOf(world: World, ids: readonly number[], linked: (a: number, b: number) => boolean = () => true): Mass[] {
  const f = world.formations.cols;
  const link = world.atSize(LINK);
  const loop = world.settings.loopingMap;
  const bw = Math.ceil(world.cells.w / link);
  const bh = Math.ceil(world.cells.h / link);
  // By squares of LINK cells: in each the first of it in `ids`, and after each the next.
  if (SQUARES.first.length < bw * bh) SQUARES.first = new Int32Array(bw * bh).fill(-1);
  const { first: heads } = SQUARES;
  const square = (i: number): number => Math.floor(f.y[ids[i]!]! / link) * bw + Math.floor(f.x[ids[i]!]! / link);
  const next = new Int32Array(ids.length);
  for (let i = ids.length - 1; i >= 0; i--) {
    const k = square(i);
    next[i] = heads[k]!;
    heads[k] = i;
  }
  const seen = new Uint8Array(ids.length);
  const out: Mass[] = [];
  for (let s = 0; s < ids.length; s++) {
    if (seen[s] === 1) continue;
    seen[s] = 1;
    const first = ids[s]!;
    const group = [first];
    const places = [s];
    for (let i = 0; i < group.length; i++) {
      const a = group[i]!;
      const k = square(places[i]!);
      const bx = k % bw;
      const by = (k - bx) / bw;
      for (let y = Math.max(0, by - 1); y <= by + 1 && y < bh; y++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = loop ? (((bx + dx) % bw) + bw) % bw : bx + dx;
          if (x < 0 || x >= bw) continue;
          for (let j = heads[y * bw + x]!; j >= 0; j = next[j]!) {
            const b = ids[j]!;
            if (seen[j] === 1 || apart(world, f.x[a]!, f.y[a]!, f.x[b]!, f.y[b]!) > link || !linked(cellOf(world, a), cellOf(world, b))) continue;
            seen[j] = 1;
            group.push(b);
            places.push(j);
          }
        }
      }
    }
    let might = 0;
    let [sx, sy] = [0, 0];
    const on = new Map<number, number>();
    for (const id of group) {
      const m = mightOf(world, id);
      might += m;
      on.set(cellOf(world, id), (on.get(cellOf(world, id)) ?? 0) + m);
      sx += wrapDx(world, f.x[first]!, f.x[id]!) * m;
      sy += f.y[id]! * m;
    }
    out.push({ ids: group, might, x: f.x[first]! + sx / Math.max(1, might), y: sy / Math.max(1, might), cell: mostOf(on) });
  }
  for (let i = 0; i < ids.length; i++) heads[square(i)] = -1;
  return out.sort((a, b) => b.might - a.might || a.cell - b.cell);
}

/** The key of `by` with the most; of two alike the lowest. */
function mostOf(by: ReadonlyMap<number, number>): number {
  let [best, most] = [-1, -Infinity];
  for (const [k, m] of by) if (m > most || (m === most && k < best)) [best, most] = [k, m];
  return best;
}

/** A place an army is sent to: an enemy's army (`foe`, the nation the most of it is of), or land (0); the garrison of the fortress it is (`walls`, 0 for none); what it needs, and who is sent. */
interface Place {
  x: number;
  y: number;
  cell: number;
  foe: number;
  walls: number;
  need: number;
  have: number;
  army: number[];
}

/** What all of a tick's plans read: the formations by nation, and those of them on land; the cells of each nation beside one at war with it, with that nation; a side's front with its enemies (`lineOf`). */
interface Field {
  all: Map<number, number[]>;
  land: Map<number, number[]>;
  fronts: Map<number, Front>;
  lines: Map<string, Line>;
  /** By nation, the provinces it wants (`wantedBy`), and by province who owns its middle: read once for all of a side's plans. */
  wanted: Map<number, number[]>;
  owners: Uint16Array;
  passages: Map<string, Passage>;
}

/** A nation's cells beside those of one at war with it, once for each such neighbour: whose that is, and which. */
interface Front {
  cells: number[];
  foes: number[];
  beside: number[];
}

/** A side's cells beside its enemies': how many, and how far the nearest is from a point and from the middle of a cell; and of the enemies' beside them that are the side's own land, no fortress's works, one of each enemy's a square of 2 ABOUT cells. */
interface Line {
  length: number;
  lost: number[];
  to: (x: number, y: number) => number;
  toCell: (c: number) => number;
}

/** By province, who owns its middle (0 for one with none). */
function ownersOf(world: World): Uint16Array {
  const { centre } = navOf(world).graph;
  const { owner } = world.cells;
  return Uint16Array.from({ length: world.provinces.count }, (_, p) => (p > 0 && (centre[p] ?? -1) >= 0 ? owner[centre[p]!]! : 0));
}

/** The front of the nations `side` with `foes`: the same for all of a side that plan in this hour, for no cell changes hands meanwhile. */
function lineOf(world: World, field: Field, side: readonly number[], foes: readonly number[]): Line {
  const key = `${side.join()}|${foes.join()}`;
  const made = field.lines.get(key);
  if (made) return made;
  const foe = new Uint8Array(world.nations.highWater + 1);
  for (const m of foes) foe[m] = 1;
  const ours = new Uint8Array(world.nations.highWater + 1);
  for (const m of side) ours[m] = 1;
  const { w, owner } = world.cells;
  const square = 2 * world.atSize(ABOUT);
  const lost = new Map<number, number>();
  const cells: number[] = [];
  for (const m of side) {
    const l = field.fronts.get(m);
    if (!l) continue;
    for (let i = 0; i < l.cells.length; i++) {
      if (foe[l.foes[i]!] !== 1) continue;
      cells.push(l.cells[i]!);
      const c = l.beside[i]!;
      if (ours[owner[c]!] !== 1 || (world.forts && worksAt(world, c))) continue;
      const at = (l.foes[i]! * 1000 + Math.floor((c % w) / square)) * 1000 + Math.floor(c / w / square);
      lost.set(at, Math.min(lost.get(at) ?? Infinity, c));
    }
  }
  const to = distanceTo(world, cells);
  const known = new Map<number, number>();
  const toCell = (c: number): number => {
    let d = known.get(c);
    if (d === undefined) known.set(c, (d = to(...middleOf(world, c))));
    return d;
  };
  const line = { length: cells.length, lost: [...lost.values()], to, toCell };
  field.lines.set(key, line);
  return line;
}

/** The day's marches of the nations whose turn it is (`STAGGER`). */
export function planArmies(world: World): void {
  const step = world.tick / 6;
  const nc = world.nations.cols;
  const fighting = [...world.wars.nations()].sort((a, b) => a - b);
  const f = world.formations.cols;
  // While one of a side is in a battle, and for a day after it lost one, the generals of the whole side send their orders four times a day: who stood by
  // until their next day's orders came when it was over, and were beaten alone.
  const inBattle = new Set(world.battles.majors.flatMap((m) => (m.fought ? m.camps.flat() : [])));
  const lately = world.warfare!.battles.hours - 24;
  world.formations.forEach((id) => {
    if (f.retreat[id]! > lately) inBattle.add(f.nation[id]!);
  });
  const pressed = (n: number): boolean => inBattle.has(n) || [...inBattle].some((m) => world.wars.sameSide(n, m));
  const actors = fighting.filter((n) => nc.living[n] === 1 && aiRuns(world, n, AiLayer.army) && ((step + n) % STAGGER === 0 || pressed(n)));
  if (actors.length === 0) return;
  const field: Field = { all: new Map(fighting.map((n) => [n, []])), land: new Map(fighting.map((n) => [n, []])), fronts: new Map(fighting.map((n) => [n, { cells: [], foes: [], beside: [] }])), lines: new Map(), wanted: new Map(), owners: ownersOf(world), passages: new Map() };
  world.formations.forEach((id) => {
    const l = field.all.get(f.nation[id]!);
    if (!l) return;
    l.push(id);
    if (!world.offLand(id)) field.land.get(f.nation[id]!)!.push(id);
  });
  const { controller } = world.cells;
  const nb: number[] = [];
  for (const c of frontierOf(world)) {
    const n = controller[c]!;
    for (const k of frontNeighbours(world, c, nb)) {
      if (controller[k] === n || !world.wars.atWar(n, controller[k]!)) continue;
      const l = field.fronts.get(n);
      l?.cells.push(c);
      l?.foes.push(controller[k]!);
      l?.beside.push(k);
    }
  }
  for (const n of actors) command(world, n, fighting, field);
}

/** The day's marches of nation `n`; `shutOff`: the cells of places that no march goes to, found in this hour. */
function command(world: World, n: number, fighting: readonly number[], field: Field, shutOff: readonly number[] = []): void {
  const f = world.formations.cols;
  const { w, h, controller } = world.cells;
  const wrap = world.settings.loopingMap;
  const foes = fighting.filter((m) => world.wars.atWar(n, m));
  const side = fighting.filter((m) => m === n || world.wars.sameSide(n, m));
  const home = homeOf(world, n);
  const front = lineOf(world, field, home ?? side, foes);
  if (front.length === 0) return;
  const own = field.land.get(n)!;
  const pass = passageOf(world, n, field.passages);
  const ports = transportPorts(world, field.all.get(n)!);
  const mine = own.filter((id) => f.engaged[id] !== 1 && f.retreat[id] === 0 && f.home[id] === 0 && !playerHeld(world, id) && (ports.length === 0 || !marchingToPort(world, id, ports)));
  const commanded = hasFrontOrders(world, n);
  if (commanded && fallsBack(world, n)) pullBack(world, n, mine, own, (id, to) => askMove(world, id, to, pass) === 'ok');
  if (mine.length === 0) return;

  const { fit } = world.warfare!.battles;
  const theirs = foes.flatMap((m) => field.land.get(m)!);
  const ours = side.flatMap((m) => field.land.get(m)!);
  // Who can go where: on the same land, and with ground open all the way as far as its provinces tell. Who has no way to a place is not met there, a friend no more
  // than an enemy.
  const nav = navOf(world);
  const land = nav.grid.component;
  const { nodeOf } = nav.graph;
  const group = pass.group!;
  const groupAt = (c: number): number => (nodeOf[c] !== 0 && pass.ok[controller[c]!] === 1 ? group[nodeOf[c]!]! : -1);
  const linked = (a: number, b: number): boolean => land[a] === land[b] && (groupAt(a) < 0 || groupAt(b) < 0 || groupAt(a) === groupAt(b));
  const reaches = (id: number, to: number): boolean => linked(cellOf(world, id), to);
  /** The might of those of `ids` within `r` cells (of the default size) of a point that have a way to cell `on` by it and are not on the way back from a battle. */
  const mightAt = (ids: readonly number[], x: number, y: number, r: number, on: number): number => {
    const reach = world.atSize(r);
    let sum = 0;
    for (const id of ids) if (f.retreat[id] === 0 && apart(world, x, y, f.x[id]!, f.y[id]!) <= reach && reaches(id, on)) sum += mightOf(world, id);
    return sum;
  };
  const masses = massesOf(world, theirs, (a, b) => linked(a, b) && worksOfFoe(world, foes, a) === worksOfFoe(world, foes, b));
  // All of theirs but those whom a siege of the side's holds in a fortress.
  const held = world.sieges.flatMap((s) => (side.includes(s.by) ? [s.fort] : []));
  const afield = held.length === 0 ? theirs : theirs.filter((id) => !held.includes(worksOfFoe(world, foes, cellOf(world, id))?.id ?? -1));
  const there = (x: number, y: number, on: number, ids: readonly number[] = theirs): number => mightAt(ids, x, y, SPAN / 2, on);
  const away = (id: number, p: Place): number => apart(world, f.x[id]!, f.y[id]!, p.x, p.y);
  // Who is in a fortress that is besieged: it goes nowhere but at those before it.
  const shut = new Set(world.sieges.length === 0 ? [] : mine.filter((id) => world.sieges.some((s) => s.fort === shelterOf(world, id)?.id)));
  const may = (id: number, p: Place): boolean => reaches(id, p.cell) && (!shut.has(id) || (p.foe !== 0 && away(id, p) <= world.atSize(ABOUT)));

  const free = mine.filter((id) => f.org[id]! >= fit);
  const goals = goalsOf(world, field, n, side, foes, home);
  const inReach = home ? masses.filter((m) => home.includes(world.cells.owner[m.cell]!)) : masses;
  // Who goes on with a siege, by the cell of its fortress.
  const corps = new Map<number, number>();
  for (const s of world.sieges) {
    const x = foes.includes(s.of) ? world.forts!.byId(world, s.fort) : undefined;
    if (!x || !(goals.land.has(x.cell) || goals.seats.includes(x.cell))) continue;
    const [fx, fy] = middleOf(world, x.cell);
    const before = free.filter((id) => !shut.has(id) && !corps.has(id) && world.forts!.before(world, cellOf(world, id)).includes(x));
    if (before.length === 0) continue;
    const within = theirs.filter((id) => shelterOf(world, id) === x);
    // Who comes to relieve it comes to those before it, wherever its own cell lies (Gibraltar's is in the sea by itself).
    const on = cellOf(world, before[0]!);
    if (mightAt(theirs.filter((id) => !within.includes(id)), fx, fy, BACK, on) >= mightAt(ours, fx, fy, ABOUT, on)) continue;
    let left = GUNS_AT * within.reduce((m, id) => m + f.strength[id]!, x.garrison);
    for (const id of before.sort((a, b) => apart(world, fx, fy, f.x[a]!, f.y[a]!) - apart(world, fx, fy, f.x[b]!, f.y[b]!) || a - b)) {
      if (left <= 0) break;
      corps.set(id, x.cell);
      left -= f.strength[id]!;
    }
  }
  // Who besieges nothing may be sent elsewhere; the might of those about a place.
  const able = free.filter((id) => !corps.has(id));
  const hand = (x: number, y: number, on: number): number => mightAt(able, x, y, ABOUT, on);
  const places = placesOf(world, n, side, foes, inReach, front, there, afield, hand, goals, (p) => (shutOff.includes(p.cell) ? Infinity : free.reduce((d, id) => (may(id, p) ? Math.min(d, away(id, p)) : d), Infinity)));
  const nearest = new Map(able.map((id) => [id, Math.min(...places.map((p) => (may(id, p) ? away(id, p) : Infinity)))]));
  const ranked = [...nearest.keys()].filter((id) => nearest.get(id)! < Infinity).sort((a, b) => nearest.get(a)! - nearest.get(b)! || a - b);
  // A ruler whose own people rose keeps half its army where unrest is; any other a part of it. Who is in the field already is of what may go.
  const ruler = world.wars.list.some((war) => rulerSide(war) >= 0 && !war.rising!.arms && war.sides[rulerSide(war) as 0 | 1][0] === n);
  const out = Math.floor(own.length * Math.min(1 - (ruler ? world.warfare!.risen.home : RESERVE), sentBy(world, n, theirs))) - own.filter((id) => f.engaged[id] === 1 || f.retreat[id]! > 0).length - corps.size;
  const spare = new Set(ranked.slice(0, Math.max(0, out)));
  const take = (p: Place, id: number): void => {
    spare.delete(id);
    p.army.push(id);
    p.have += mightOf(world, id);
  };
  const others = ours.filter((id) => f.nation[id] !== n);
  for (const p of places) {
    // Who fights there already, and at a fortress who besieges it; for a fight in the field those stay where they are.
    for (const id of own) if ((f.engaged[id] === 1 || (corps.has(id) && (p.foe === 0 || p.walls > 0))) && away(id, p) <= world.atSize(ABOUT) && reaches(id, p.cell)) p.have += mightOf(world, id);
    const seen = mightAt(others, p.x, p.y, FIELD + BACK, p.cell) >= p.need / NEED;
    for (const id of [...spare].filter((i) => may(i, p) && !(seen && away(i, p) > world.atSize(JOIN))).sort((a, b) => away(a, p) - away(b, p) || a - b)) {
      if (p.have >= p.need) break;
      take(p, id);
    }
    // Too few to besiege it, with those of its friends that are there: they are for what comes after it.
    if (p.foe === 0 && p.walls > 0 && p.have + mightAt(others, p.x, p.y, ABOUT, p.cell) < p.walls + there(p.x, p.y, p.cell)) {
      for (const id of p.army) spare.add(id);
      [p.army, p.have, p.need] = [[], 0, 0];
    }
  }
  for (const id of [...spare]) {
    const p = places.filter((q) => q.have < 2 * q.need && away(id, q) <= world.atSize(JOIN) && may(id, q)).sort((a, b) => away(id, a) - away(id, b) || a.cell - b.cell)[0];
    if (p) take(p, id);
  }

  const same = world.atSize(2);
  /** Sends it there; whether it is there, is on its way or goes. */
  const go = (id: number, to: number): boolean => {
    const here = cellOf(world, id);
    if (here === to || (f.moving[id] === 1 && apart(world, ...middleOf(world, f.targetCell[id]!), ...middleOf(world, to)) <= same)) return true;
    return askMove(world, id, to, pass) === 'ok';
  };
  /** The places that somebody was sent to and nobody can go to. */
  const refused: number[] = [];
  const all = (p: Place, ids: readonly number[]): void => {
    if (ids.length > 0 && ids.filter((id) => go(id, p.cell)).length === 0) refused.push(p.cell);
  };
  /** The side's ground nearest (x, y) that is out of every enemy's reach, within `r` cells; -1 for none. */
  const gatherAt = (x: number, y: number, r: number, on: number): number => {
    const reach = world.atSize(r);
    const clear = world.atSize(CLEAR);
    const near = theirs.filter((id) => f.retreat[id] === 0 && apart(world, x, y, f.x[id]!, f.y[id]!) <= reach * 1.5 + clear && reaches(id, on));
    const threatened = (c: number): boolean => {
      const cx = c % w;
      for (const id of near) if (apart(world, cx + 0.5, (c - cx) / w + 0.5, f.x[id]!, f.y[id]!) <= clear) return true;
      return false;
    };
    return nearestCellWhere(
      (c) => land[c] === land[on] && side.includes(controller[c]!) && !(world.forts && worksAt(world, c)) && !threatened(c),
      x,
      y,
      w,
      h,
      Math.ceil(reach),
      wrap,
    );
  };
  /** Where an army of `n`'s goes back to from an enemy at (x, y): BACK cells off it toward the capital, and no farther than that. */
  const backFrom = (x: number, y: number, on: number): number => {
    const seat = capitalCell(world, n);
    if (seat < 0 || land[seat] !== land[on] || !side.includes(controller[seat]!)) return gatherAt(x, y, FIELD + BACK, on);
    const [sx, sy] = middleOf(world, seat);
    const d = apart(world, x, y, sx, sy);
    const far = world.atSize(BACK);
    if (d <= far) return seat;
    const to = gatherAt(x + (wrapDx(world, x, sx) * far) / d, y + ((sy - y) * far) / d, BACK, on);
    return to >= 0 ? to : seat;
  };

  /** Where an army with its middle at `mid` gathers against the enemy at `p`: BACK cells off it on the way to that middle, or there if it is nearer. */
  const gatherFor = (p: Place, mid: Mass): number => {
    const d = apart(world, p.x, p.y, mid.x, mid.y);
    const t = Math.min(1, world.atSize(BACK) / Math.max(1, d));
    return gatherAt(p.x + wrapDx(world, p.x, mid.x) * t, p.y + (mid.y - p.y) * t, BACK, p.cell);
  };

  for (const [id, cell] of corps) go(id, cell);
  for (const p of places) {
    if (p.army.length === 0) continue;
    if (p.foe === 0) {
      all(p, p.army);
      continue;
    }
    // The side's armies about the place gather on the strongest of them, whoever's it is; with none there, on the strongest of its own. Not on those of its own that
    // stay at home: who had marched was called back to them, and went again the next day (ROADMAP R528: Sardinia before Parma, a year long).
    const sent = new Set(p.army);
    const about = ours.filter((id) => (f.nation[id] !== n || sent.has(id) || f.engaged[id] === 1) && f.retreat[id] === 0 && f.org[id]! >= fit && away(id, p) <= world.atSize(FIELD + BACK) && reaches(id, p.cell));
    const against = mightAt(p.walls > 0 ? theirs : afield, p.x, p.y, ABOUT, p.cell) + p.walls;
    const odds = against * oddsFor(world, n, p.foe);
    const handOf = (m: Mass): number => mightAt(ours, m.x, m.y, NEAR, p.cell);
    let mid = massesOf(world, about.length > 0 ? about : p.army, linked)[0]!;
    // Its own, where that is not the strongest but has the odds by itself, with what stands by it.
    const gone = about.filter((id) => f.nation[id] === n);
    if (gone.length < about.length) {
      const own = massesOf(world, gone.length > 0 ? gone : p.army, linked)[0]!;
      if (handOf(own) >= odds) mid = own;
    }
    const hand = handOf(mid);
    const stance = commanded ? stanceOf(world, p.foe) : FrontStance.auto;
    // Once some of the side's are in a fight with it, those at hand go to them (whatever the odds, but for two to one and a half and worse).
    const joined = ours.some((id) => f.engaged[id] === 1 && f.retreat[id] === 0 && away(id, p) <= world.atSize(ABOUT) && reaches(id, p.cell)) && hand >= STAKE * against;
    // An army shut up in a fortress, before which some of its own sit already: they go to them.
    const sits = p.walls > 0 && [...corps.keys()].some((id) => away(id, p) <= world.atSize(ABOUT));
    const strikes = stance === FrontStance.attack || joined || sits || (stance !== FrontStance.hold && hand >= odds);
    if (strikes) {
      const gather = gatherFor(p, mid);
      const strikers = p.army.filter((id) => gather < 0 || apart(world, mid.x, mid.y, f.x[id]!, f.y[id]!) <= world.atSize(NEAR));
      all(p, strikers);
      for (const id of p.army) if (!strikers.includes(id) && !shut.has(id)) go(id, gather);
    } else {
      const to = hand < FLEE * against && p.army.every((id) => away(id, p) <= world.atSize(2 * BACK)) ? backFrom(p.x, p.y, p.cell) : gatherFor(p, mid);
      if (to >= 0) for (const id of p.army) if (!shut.has(id)) go(id, to);
    }
  }
  if (refused.length > 0 && shutOff.length < SHUT_MOST) return command(world, n, fighting, field, [...shutOff, ...refused]);
  // Who is in no army today halts, whatever it was sent on before: a march of yesterday's plan came to the enemy alone.
  const sent = new Set([...corps.keys(), ...places.flatMap((p) => p.army)]);
  for (const id of free) {
    if (sent.has(id) || f.moving[id] !== 1) continue;
    f.moving[id] = 0;
    world.paths.delete(id);
    world.seaBound.delete(id);
  }
  // Those with no order left to fight go back from an enemy that comes near.
  const danger = world.atSize(CLEAR + 1);
  for (const id of mine) {
    if (f.org[id]! >= fit || (world.forts && shelterOf(world, id))) continue;
    const m = masses.find((x) => x.ids.some((e) => f.retreat[e] === 0 && apart(world, f.x[id]!, f.y[id]!, f.x[e]!, f.y[e]!) <= danger && reaches(e, cellOf(world, id))));
    if (!m) continue;
    const to = backFrom(m.x, m.y, cellOf(world, id));
    if (to >= 0) go(id, to);
  }
}

/** The share of its army that nation `n` sends to its wars, `theirs` its enemies' formations: all of it, but where it sends a corps to each of them (`War.corps`) and none of those stands on its own land. */
function sentBy(world: World, n: number, theirs: readonly number[]): number {
  let most = 0;
  for (const war of world.wars.list) if (war.sides[0].includes(n) || war.sides[1].includes(n)) most = Math.max(most, war.corps?.find(([m]) => m === n)?.[1] ?? 1);
  return most < 1 && theirs.some((id) => world.cells.owner[cellOf(world, id)] === n) ? 1 : most;
}

/** At what odds nation `n` attacks an army of `foe`'s this week. */
function oddsFor(world: World, n: number, foe: number): number {
  const between = world.wars.between(n, foe);
  const even = between?.side === ATTACKERS ? 1 : world.warfare!.battles.attack;
  const week = Math.floor(world.tick / 168);
  return even * (1 + LUCK * (2 * hashToUnit(hash32(world.seed, between?.war.id ?? 0, n, week)) - 1));
}

/** Whether the armies of `n` go for what nation `m` holds, by the player's orders. */
const stanceTo = (world: World, n: number, m: number): FrontStance => (hasFrontOrders(world, n) ? stanceOf(world, m) : FrontStance.auto);

/** The land the war is for (the module's comment): the middles of the provinces and the fortresses in them, and the seats of the enemies' leaders. */
interface Goals {
  land: Set<number>;
  seats: number[];
}

/** Whose land a nation fights on that has taken up arms for its own, or come to one that has: theirs together; null for any other (the module's comment). */
function homeOf(world: World, n: number): number[] | null {
  for (const war of world.wars.list) {
    if (!war.rising?.arms) continue;
    const { of, friends } = war.rising;
    const theirs = war.sides[war.sides[0].includes(of) ? 0 : 1];
    if (n === of || (friends.includes(n) && theirs.includes(n))) return theirs;
  }
  return null;
}

function goalsOf(world: World, field: Field, n: number, side: readonly number[], foes: readonly number[], home: readonly number[] | null): Goals {
  const { owner, controller, province } = world.cells;
  const { centre } = navOf(world).graph;
  const open = (c: number): boolean => foes.includes(controller[c]!) && stanceTo(world, n, controller[c]!) < FrontStance.hold;
  const land = new Set<number>();
  const strong = new Map<number, Fortress[]>();
  for (const x of world.forts?.of(world) ?? []) if (open(x.cell)) strong.set(province[x.cell]!, [...(strong.get(province[x.cell]!) ?? []), x]);
  const walled = (c: number): boolean => world.forts !== null && worksAt(world, c) !== undefined;
  const want = (p: number): void => {
    for (const x of strong.get(p) ?? []) land.add(x.cell);
    const c = centre[p] ?? -1;
    if (c >= 0 && open(c) && !walled(c)) land.add(c);
  };
  if (!home) {
    for (const m of side) {
      let wanted = field.wanted.get(m);
      if (!wanted) field.wanted.set(m, (wanted = wantedBy(world, m)));
      for (const p of wanted) want(p);
    }
  }
  const ours = new Uint8Array(world.nations.highWater + 1);
  for (const m of home ?? side) ours[m] = 1;
  for (let p = 1; p < field.owners.length; p++) if (ours[field.owners[p]!] === 1) want(p);
  const seats: number[] = [];
  if (home) return { land, seats };
  for (const war of world.wars.list) {
    const s = war.sides[ATTACKERS].includes(n) ? DEFENDERS : war.sides[DEFENDERS].includes(n) ? ATTACKERS : -1;
    if (s < 0) continue;
    const seat = capitalCell(world, war.sides[s as 0 | 1][0]!);
    if (seat >= 0 && open(seat)) seats.push(seat);
    // What rose from a ruler is lost to it: the fortresses there.
    if (rulerSide(war) === 1 - s) for (const l of strong.values()) for (const x of l) if (owner[x.cell] === war.rising!.of) land.add(x.cell);
  }
  return { land, seats };
}

/** The side of the squares `distanceTo` sorts its cells into, and one of them: its cells, and the bounds of their middles. */
const SQUARE = 32;
interface Square {
  cells: number[];
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * How far the nearest of `cells` is from a point (x, y), of their middles (`apart`; Infinity for none). It is asked for each army and
 * town of a plan, and a front has some thousand cells: they lie sorted into squares, and a square whose cells' bounds are no nearer than
 * what is found is passed over. The number is that of a walk over them all (`sameAnswers1805.test.ts`).
 */
export function distanceTo(world: World, cells: readonly number[]): (x: number, y: number) => number {
  const { w } = world.cells;
  const loop = world.settings.loopingMap;
  const wide = Math.ceil(w / SQUARE);
  const at = new Map<number, Square>();
  const squares: Square[] = [];
  let last = -1;
  let s: Square | undefined;
  for (const c of cells) {
    const x = c % w;
    const y = (c - x) / w;
    const key = Math.floor(y / SQUARE) * wide + Math.floor(x / SQUARE);
    if (key !== last) {
      last = key;
      s = at.get(key);
      if (!s) {
        s = { cells: [], x0: x + 0.5, x1: x + 0.5, y0: y + 0.5, y1: y + 0.5 };
        at.set(key, s);
        squares.push(s);
      }
    }
    s!.cells.push(c);
    if (x + 0.5 < s!.x0) s!.x0 = x + 0.5;
    else if (x + 0.5 > s!.x1) s!.x1 = x + 0.5;
    if (y + 0.5 < s!.y0) s!.y0 = y + 0.5;
    else if (y + 0.5 > s!.y1) s!.y1 = y + 0.5;
  }
  const bounds = new Float64Array(squares.length);
  return (x, y) => {
    let first = -1;
    for (let i = 0; i < squares.length; i++) {
      const s = squares[i]!;
      // Over the seam of a map that loops the columns bound nothing.
      const dx = loop ? 0 : Math.max(s.x0 - x, x - s.x1, 0);
      const dy = Math.max(s.y0 - y, y - s.y1, 0);
      bounds[i] = dx * dx + dy * dy;
      if (first < 0 || bounds[i]! < bounds[first]!) first = i;
    }
    let least = Infinity;
    const walk = (i: number): void => {
      for (const c of squares[i]!.cells) {
        const cx = c % w;
        const dx = wrapDx(world, x, cx + 0.5);
        const dy = (c - cx) / w + 0.5 - y;
        const d = dx * dx + dy * dy;
        if (d < least) least = d;
      }
    };
    if (first >= 0) walk(first);
    for (let i = 0; i < squares.length; i++) if (i !== first && bounds[i]! < least) walk(i);
    return sqrt(least);
  };
}

/** The fortress of one of `foes` whose works cell `c` is of. */
function worksOfFoe(world: World, foes: readonly number[], c: number): Fortress | undefined {
  const x = world.forts ? worksAt(world, c) : undefined;
  return x && foes.includes(holderOf(world, x)) ? x : undefined;
}

/** The places the armies of `n` go to today, in their order (the module's comment). `there`: the enemy's might about a place, of all of them or of `afield`, whom no siege holds; `hand`: its own that is free to go and at hand there; `off`: how far the nearest is that it may send there and has a way to it (Infinity: nobody). */
function placesOf(world: World, n: number, side: readonly number[], foes: readonly number[], masses: readonly Mass[], front: Line, there: (x: number, y: number, on: number, ids?: readonly number[]) => number, afield: readonly number[], hand: (x: number, y: number, on: number) => number, goals: Goals, off: (p: Place) => number): Place[] {
  const { owner, controller } = world.cells;
  const f = world.formations.cols;
  const stance = (m: number): FrontStance => stanceTo(world, n, m);
  const places: Place[] = [];
  const span = world.atSize(SPAN);
  /** `besides`: though one inside a fortress is as near. */
  const add = (x: number, y: number, cell: number, foe: number, walls: number, need: number, clear: number, most = PLACES, besides = false): Place | null => {
    if (places.length >= most || places.some((p) => !(besides && p.walls > 0) && apart(world, x, y, p.x, p.y) < clear)) return null;
    const place: Place = { x, y, cell, foe, walls, need, have: 0, army: [] };
    if (off(place) === Infinity) return null;
    places.push(place);
    return place;
  };
  /** The garrison of the enemy's fortress whose works cell `c` is of. */
  const wallsAt = (c: number): number => worksOfFoe(world, foes, c)?.garrison ?? 0;

  const leadOf = (m: Mass): number => {
    const of = new Map<number, number>();
    for (const id of m.ids) of.set(f.nation[id]!, (of.get(f.nation[id]!) ?? 0) + mightOf(world, id));
    return mostOf(of);
  };
  const weight = (m: Mass): number => m.might * (side.includes(owner[m.cell]!) ? 2 : 1) * (stance(leadOf(m)) === FrontStance.attack ? 4 : 1);
  const inField = masses.filter((m) => stance(leadOf(m)) !== FrontStance.back && front.to(m.x, m.y) <= world.atSize(FIELD));
  const first = new Set<Place>();
  for (const m of inField.sort((a, b) => weight(b) - weight(a) || a.cell - b.cell)) {
    const [foe, walls] = [leadOf(m), wallsAt(m.cell)];
    const need = NEED * there(m.x, m.y, m.cell, walls > 0 ? undefined : afield);
    const near = walls === 0 && hand(m.x, m.y, m.cell) >= need;
    const p = add(m.x, m.y, m.cell, foe, walls, GUNS_AT * walls + need, near ? span / 2 : span, Infinity, near);
    if (p && near) first.add(p);
  }
  places.sort((a, b) => Number(first.has(b)) - Number(first.has(a)));
  places.splice(PLACES);

  // The land, the nearest the front first; then the seat of the enemy's leader.
  const by = [...goals.land].map((c) => [c, front.toCell(c)] as const).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [c] of by) {
    const [x, y] = middleOf(world, c);
    add(x, y, c, 0, wallsAt(c), Math.max(TAKES, GUNS_AT * wallsAt(c) + NEED * there(x, y, c)), 2 * world.atSize(ABOUT));
  }
  for (const seat of goals.seats) {
    const [x, y] = middleOf(world, seat);
    add(x, y, seat, 0, wallsAt(seat), Math.max(3 * TAKES, GUNS_AT * wallsAt(seat) + NEED * there(x, y, seat)), 2 * world.atSize(ABOUT));
  }
  // What is lost besides, the nearest who may go there first.
  if (places.length >= PLACES) return places;
  const rest = front.lost.filter((c) => stance(controller[c]!) < FrontStance.hold).map((c) => {
    const [x, y] = middleOf(world, c);
    return { c, x, y, d: off({ x, y, cell: c, foe: 0, walls: 0, need: 0, have: 0, army: [] }) };
  });
  for (const { c, x, y } of rest.sort((a, b) => a.d - b.d || a.c - b.c)) add(x, y, c, 0, 0, Math.max(TAKES, NEED * there(x, y, c)), 2 * world.atSize(ABOUT));
  return places;
}
