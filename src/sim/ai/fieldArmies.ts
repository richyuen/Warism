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
 *    enemy's army as strong as the side's there comes within BACK cells of it from outside;
 *  - and beside all of these, LANDS places more for what is lost of its own country's land, with TAKES men or NEED times what stands there (ROADMAP R566: all 110 formations of France stood before one army that they
 *    were too few for, or six armies were all the places of a plan, and nobody took back a third of the country).
 * One that nobody it may send has a way to, over a strait or behind a land at peace, is none, and stands before no other; who has no way to a place, of either side, does not count there; and those with
 * no way to one another are no army together (ROADMAP R542). A way is told to the cell (`piecesOf`, ROADMAP R565: by the provinces with open ground fifty divisions in the north of Germany were booked for
 * the front by Narbonne); where the march itself is refused to all who were to go to a place, as too long a way round, the day is planned again without it, until SHUT_MOST such places are known.
 * Its free formations that have the order to fight (`battles.fit`) go to these: first those within JOIN cells of a place, then those within twice as far, and so on, each time in the places' order and the nearest
 * to each first, until it has what it needs (ROADMAP R566: all of Russia's were for the strongest French army, before Cádiz, wherever they stood, and nobody was left for the Poles next door); none from over JOIN
 * cells off where its friends stand with as much as the enemy. Of what is left over whoever is within JOIN cells of a place goes there too, to twice its need. The share RESERVE of its army stays at home, the farthest off; of a ruler's whose
 * own people rose the share `risen.home`, where the unrest is. But to land of its own country's that nobody stands on, where others do not suffice, the share BESIDE of its formations goes at the most: the nearest
 * of those at home, and with too few of them, of those before an army that all who may go do not suffice for (of 157 French a border that was prepared held 85, and the rest stood by Toulouse).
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
 * A nation in a war of years may prepare another beside it, or be the one it is prepared on (`massing.ts`): whoever is in none of its armies goes to that border then, and
 * does not halt on the way (ROADMAP R561).
 *
 * Formations without the order to fight rest where they are, and go back so from an enemy army that comes near. One in a fight fights on. The player's front orders hold
 * (R282): no army of its goes for a nation it holds against, and one goes whatever the odds for a nation it attacks.
 *
 * What it costs (ROADMAP R552): in a war of all Europe some twenty nations plan in an hour, each over every formation and the whole front of its side. What does not change while they
 * give their orders is worked out once for all of them (`Field`): no cell changes hands, no army loses a man, and a march that begins sets a formation on the middle of the
 * cell it stands on, no farther. But an order over the sea may put one aboard at once: what is kept of that one is then read anew (`march` in `command`). None of it is another
 * answer: the sums are taken in the same order, over the same formations (`sameAnswers1805.test.ts`).
 */
import { FrontStance } from '../../shared/commands';
import { hash32, hashToUnit } from '../core/hash';
import { sqrt } from '../core/dmath';
import { nearestCellWhere } from '../data/ownership';
import { piecesOf } from '../nav/pieces';
import { holderOf, shelterOf, worksAt, type Fortress } from '../fortresses';
import { ledBy } from '../commanders';
import { Rails } from '../railways';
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
import { leavingOf } from './backToShips';
import { borderToHold, sendToBorder } from './massing';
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
/** So many places more has what is lost of its own country's land; and the share of its formations that goes there at the most of those at home and before an army they are too few for. */
const LANDS = 6;
const BESIDE = 0.1;
/** The share of its army that stays at home (a ruler's whose own people rose: `risen.home`). */
const RESERVE = 0.15;
/** Farther than any place: whom a border holds is taken for one after all others (`turn`). */
const AFTER = 1e6;
/** The share of its formations that a nation has for the war at hand, but on its own land, while a border beside it is manned: the others are for that (`MASS_READY` of its men are to stand there). */
const AT_HAND = 0.4;
/** How much more or less than they are a general takes the odds for. */
const LUCK = 0.2;

/** What formation `id` is worth in a fight: its men, as many of them as its order leaves to fight (as its fire, `ORG_FIRE`), and what one of its nation's is worth there (`Warfare.worthOf`), and under who leads it (`ledBy`). */
export function mightOf(world: World, id: number): number {
  const f = world.formations.cols;
  return f.strength[id]! * (ORG_FIRE + (1 - ORG_FIRE) * f.org[id]!) * (world.warfare?.worthOf(world, f.nation[id]!) ?? 1) * ledBy(world, id);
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
/** The cells between two points (`apart`), for `backToShips.ts`. */
export const apartOf = (world: World, ax: number, ay: number, bx: number, by: number): number => apart(world, ax, ay, bx, by);
const apart = (world: World, ax: number, ay: number, bx: number, by: number): number => {
  const dx = wrapDx(world, ax, bx);
  return sqrt(dx * dx + (by - ay) * (by - ay));
};

/** By square of the map, for `massesOf`: -1 between its calls. */
const SQUARES = { first: new Int32Array(0) };

/**
 * The armies the formations `ids` make: those within LINK cells of one another, one with the next, where `linked` says the two can come together; by the strongest first.
 * `known`: their cells and what they are worth, where a plan has them.
 */
export function massesOf(world: World, ids: readonly number[], linked: (a: number, b: number) => boolean = () => true, known?: Pick<Field, 'cell' | 'might'>): Mass[] {
  const f = world.formations.cols;
  const link = world.atSize(LINK);
  const loop = world.settings.loopingMap;
  const bw = Math.ceil(world.cells.w / link);
  const bh = Math.ceil(world.cells.h / link);
  // By squares of LINK cells: in each the first of it in `ids`, and after each the next.
  if (SQUARES.first.length < bw * bh) SQUARES.first = new Int32Array(bw * bh).fill(-1);
  const { first: heads } = SQUARES;
  const square = new Int32Array(ids.length);
  const next = new Int32Array(ids.length);
  for (let i = ids.length - 1; i >= 0; i--) {
    const k = Math.floor(f.y[ids[i]!]! / link) * bw + Math.floor(f.x[ids[i]!]! / link);
    square[i] = k;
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
      const k = square[places[i]!]!;
      const bx = k % bw;
      const by = (k - bx) / bw;
      for (let y = Math.max(0, by - 1); y <= by + 1 && y < bh; y++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = loop ? (((bx + dx) % bw) + bw) % bw : bx + dx;
          if (x < 0 || x >= bw) continue;
          for (let j = heads[y * bw + x]!; j >= 0; j = next[j]!) {
            const b = ids[j]!;
            if (seen[j] === 1 || apart(world, f.x[a]!, f.y[a]!, f.x[b]!, f.y[b]!) > link || !linked(a, b)) continue;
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
      const m = known ? known.might[id]! : mightOf(world, id);
      const c = known ? known.cell[id]! : cellOf(world, id);
      might += m;
      on.set(c, (on.get(c) ?? 0) + m);
      sx += wrapDx(world, f.x[first]!, f.x[id]!) * m;
      sy += f.y[id]! * m;
    }
    out.push({ ids: group, might, x: f.x[first]! + sx / Math.max(1, might), y: sy / Math.max(1, might), cell: mostOf(on) });
  }
  for (let i = 0; i < ids.length; i++) heads[square[i]!] = -1;
  return out.sort((a, b) => b.might - a.might || a.cell - b.cell);
}

/** The key of `by` with the most; of two alike the lowest. */
function mostOf(by: ReadonlyMap<number, number>): number {
  let [best, most] = [-1, -Infinity];
  for (const [k, m] of by) if (m > most || (m === most && k < best)) [best, most] = [k, m];
  return best;
}

/** A place on the map an army might be sent to: an enemy's army (`foe`, the nation the most of it is of), or land (0). */
interface Spot {
  x: number;
  y: number;
  cell: number;
  foe: number;
  /** Land of its own country's that nobody to speak of stands on. */
  idle: boolean;
}

/** One it is sent to: the garrison of the fortress it is (`walls`, 0 for none), what it needs, and who is sent. */
interface Place extends Spot {
  walls: number;
  need: number;
  have: number;
  army: number[];
}

/**
 * What all of a tick's plans read: the formations by nation, and those of them on land; each nation's front (`Stretch`), a side's with its enemies (`lineOf`) and the land its war is for
 * (`goalsOf`).
 */
interface Field {
  all: Map<number, number[]>;
  land: Map<number, number[]>;
  /** By nation and foe. */
  fronts: Map<number, Map<number, Stretch>>;
  lines: Map<string, Line>;
  goals: Map<string, Goals>;
  /** By nation, the provinces it wants (`wantedBy`), and by province who owns its middle: read once for all of a side's plans. */
  wanted: Map<number, number[]>;
  owners: Uint16Array;
  passages: Map<string, Passage>;
  /** By formation on land: its cell, the land that is on (`NavGrid.component`), what it is worth in a fight (`mightOf`) and the fortress in whose works it stands. No order of the hour changes them, but one that puts it aboard a ship. */
  cell: Int32Array;
  isle: Uint32Array;
  might: Float64Array;
  works: (Fortress | undefined)[];
  /** By passage, the pieces of land of who marches by it (`piecesOf`; -1: closed ground), the one that each of them stands on, and the armies of a set of foes with how often orders had moved one of theirs by then (`moves`). */
  grounds: Map<Passage, { at: (c: number) => number; piece: Int32Array; masses: Map<string, { of: readonly Mass[]; moves: number }> }>;
  /** By nation, how many of its formations its orders have set on their cells' middles, or aboard. */
  moves: Map<number, number>;
}

/** The cells of a nation beside those of one at war with it, in squares, and the enemy's beside them. */
interface Stretch {
  squares: Map<number, Square>;
  beside: number[];
}

/** A side's cells beside its enemies': how far the nearest is from a point and from the middle of a cell, and whether one is within `r` cells; and of the enemies' beside them that are the side's own land, no fortress's works, one of each enemy's a square of 2 ABOUT cells. */
interface Line extends Distance {
  empty: boolean;
  lost: () => readonly number[];
  toCell: (c: number) => number;
}

/** By province, who owns its middle (0 for one with none). */
function ownersOf(world: World): Uint16Array {
  const { centre } = navOf(world).graph;
  const { owner } = world.cells;
  const out = new Uint16Array(world.provinces.count);
  for (let p = 1; p < out.length; p++) {
    const c = centre[p] ?? -1;
    if (c >= 0) out[p] = owner[c]!;
  }
  return out;
}

/** The front of the nations `side` with `foes`: the same for all of a side that plan in this hour, for no cell changes hands meanwhile. */
function lineOf(world: World, field: Field, side: readonly number[], foes: readonly number[]): Line {
  const key = `${side.join()}|${foes.join()}`;
  let line = field.lines.get(key);
  if (line) PLAN_PROBE.again?.(line, lineFrom(world, field, side, foes));
  else field.lines.set(key, (line = lineFrom(world, field, side, foes)));
  return line;
}

function lineFrom(world: World, field: Field, side: readonly number[], foes: readonly number[]): Line {
  const stretches = side.flatMap((m) => foes.flatMap((foe) => field.fronts.get(m)?.get(foe) ?? []));
  const near = nearestOf(world, stretches.flatMap((s) => [...s.squares.values()]));
  const known = new Map<number, number>();
  const toCell = (c: number): number => {
    let d = known.get(c);
    if (d === undefined) known.set(c, (d = near.to(...middleOf(world, c))));
    return d;
  };
  let lost: number[] | undefined;
  return { ...near, empty: stretches.length === 0, lost: () => (lost ??= lostOf(world, side, stretches)), toCell };
}

/** What an enemy holds of the land of `side` beside its front, no fortress's works: of each enemy's the first in a square of 2 ABOUT cells. */
function lostOf(world: World, side: readonly number[], stretches: readonly Stretch[]): number[] {
  const { w, owner, controller } = world.cells;
  const square = 2 * world.atSize(ABOUT);
  const lost = new Map<number, number>();
  for (const { beside } of stretches) {
    for (const c of beside) {
      if (!side.includes(owner[c]!) || (world.forts && worksAt(world, c))) continue;
      const at = (controller[c]! * 1000 + Math.floor((c % w) / square)) * 1000 + Math.floor(c / w / square);
      lost.set(at, Math.min(lost.get(at) ?? Infinity, c));
    }
  }
  return [...lost.values()];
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
  // By the telegraph along its railways a state's orders are with its armies the same day: it plans twice in one (ROADMAP R559).
  const rails = new Rails(world);
  const wired = (n: number): boolean => rails.has(n) && (step + n) % STAGGER === STAGGER / 2;
  const actors = fighting.filter((n) => nc.living[n] === 1 && aiRuns(world, n, AiLayer.army) && ((step + n) % STAGGER === 0 || pressed(n) || wired(n)));
  if (actors.length === 0) return;
  const field = fieldOf(world, fighting);
  for (const n of actors) {
    const read = PLAN_PROBE.alone ? fieldOf(world, fighting) : field;
    command(world, n, fighting, read);
    PLAN_PROBE.after?.(read);
  }
}

/** What a plan may have of another's: a front, the land of a war, the enemy's armies. */
type Kept = Line | Goals | readonly Mass[];
/** The tests' switches: each nation plans on what it reads itself, with nothing worked out for another's plan before it (`alone`); what is had of another's plan is told, with the same made anew (`again`); and what the plans read, as each is made (`after`). */
export const PLAN_PROBE: { alone: boolean; again?: (kept: Kept, anew: Kept) => void; after?: (field: Field) => void } = { alone: false };

/** What the plans of this hour read. */
function fieldOf(world: World, fighting: readonly number[]): Field {
  const f = world.formations.cols;
  const { w, controller } = world.cells;
  const rows = world.formations.highWater;
  const field: Field = {
    all: new Map(fighting.map((n) => [n, []])),
    land: new Map(fighting.map((n) => [n, []])),
    fronts: new Map(fighting.map((n) => [n, new Map()])),
    lines: new Map(),
    goals: new Map(),
    wanted: new Map(),
    owners: ownersOf(world),
    passages: new Map(),
    cell: new Int32Array(rows),
    isle: new Uint32Array(rows),
    might: new Float64Array(rows),
    works: new Array<Fortress | undefined>(rows).fill(undefined),
    grounds: new Map(),
    moves: new Map(),
  };
  const { component } = navOf(world).grid;
  world.formations.forEach((id) => {
    const l = field.all.get(f.nation[id]!);
    if (!l) return;
    l.push(id);
    if (world.offLand(id)) return;
    field.land.get(f.nation[id]!)!.push(id);
    const c = cellOf(world, id);
    field.cell[id] = c;
    field.isle[id] = component[c]!;
    field.might[id] = mightOf(world, id);
    if (world.forts) field.works[id] = worksAt(world, c);
  });
  const nb: number[] = [];
  for (const c of frontierOf(world)) {
    const n = controller[c]!;
    for (const k of frontNeighbours(world, c, nb)) {
      const foe = controller[k]!;
      if (foe === n || !world.wars.atWar(n, foe)) continue;
      const of = field.fronts.get(n)!;
      let s = of.get(foe);
      if (!s) of.set(foe, (s = { squares: new Map(), beside: [] }));
      putInSquare(s.squares, w, c);
      s.beside.push(k);
    }
  }
  return field;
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
  // The border of a war that it prepares beside this one, or that is prepared on it.
  const border = borderToHold(world, n);
  if (front.empty && !border) return;
  const own = field.land.get(n)!;
  const pass = passageOf(world, n, field.passages);
  const ports = transportPorts(world, field.all.get(n)!);
  const mine = own.filter((id) => f.engaged[id] !== 1 && f.retreat[id] === 0 && f.home[id] === 0 && !playerHeld(world, id) && (ports.length === 0 || !marchingToPort(world, id, ports)));
  /** Orders a march there; whether it goes. */
  const march = (id: number, to: number): boolean => {
    const [x, y] = [f.x[id]!, f.y[id]!];
    const goes = askMove(world, id, to, pass) === 'ok';
    if (f.x[id] === x && f.y[id] === y) return goes;
    field.moves.set(n, (field.moves.get(n) ?? 0) + 1);
    // Aboard at once (`tryLanding`): out on the water it has a way to no place, and counts at none.
    const c = cellOf(world, id);
    if (c !== field.cell[id]) {
      [field.cell[id], field.isle[id], field.works[id]] = [c, navOf(world).grid.component[c]!, world.forts ? worksAt(world, c) : undefined];
      for (const ground of field.grounds.values()) ground.piece[id] = ground.at(c);
    }
    return goes;
  };
  if (front.empty) return sendToBorder(world, n, border!, new Set(mine), march);
  const commanded = hasFrontOrders(world, n);
  if (commanded && fallsBack(world, n)) pullBack(world, n, mine, own, march);
  if (mine.length === 0) return;
  // An army over the sea that is outmatched goes to its ships, all of it, and to no other place (`backToShips.ts`, ROADMAP R572).
  const leaves = new Map((commanded ? [] : leavingOf(world, n)).flatMap((l) => l.ids.map((id): [number, number] => [id, world.ports[l.port]!.cell])));

  const { fit } = world.warfare!.battles;
  const { cell, isle, might, works } = field;
  const theirs = foes.flatMap((m) => field.land.get(m)!);
  const ours = side.flatMap((m) => field.land.get(m)!);
  // Who can go where: on the same land, and with ground open all the way, to the cell (ROADMAP R565). Who has no way to a place is not met there, a friend no more
  // than an enemy.
  const { grid, graph } = navOf(world);
  const land = grid.component;
  let ground = field.grounds.get(pass);
  if (!ground) {
    ground = { at: piecesOf(grid, graph, pass), piece: new Int32Array(cell.length), masses: new Map() };
    for (const ids of field.land.values()) for (const id of ids) ground.piece[id] = ground.at(cell[id]!);
    field.grounds.set(pass, ground);
  }
  const { at: pieceAt, piece } = ground;
  const linked = (a: number, b: number): boolean => isle[a] === isle[b] && (piece[a]! < 0 || piece[b]! < 0 || piece[a] === piece[b]);
  const reaches = (id: number, to: number): boolean => {
    if (isle[id] !== land[to]) return false;
    const g = pieceAt(to);
    return g < 0 || piece[id]! < 0 || piece[id] === g;
  };
  /** The might of those of `ids` within `r` cells (of the default size) of a point that have a way to cell `on` by it and are not on the way back from a battle. */
  const mightAt = (ids: readonly number[], x: number, y: number, r: number, on: number): number => {
    const reach = world.atSize(r);
    let sum = 0;
    for (const id of ids) {
      // (By their rows first: most are far off.)
      const dy = f.y[id]! - y;
      if (dy <= reach && dy >= -reach && f.retreat[id] === 0 && apart(world, x, y, f.x[id]!, f.y[id]!) <= reach && reaches(id, on)) sum += might[id]!;
    }
    return sum;
  };
  /** The fortress of a foe's that one of theirs stands in. */
  const inside = (id: number): Fortress | undefined => {
    const x = works[id];
    return x && foes.includes(holderOf(world, x)) ? x : undefined;
  };
  // Their armies are the same for every friend that marches by the same ways, until an order has moved one of theirs.
  const moves = foes.reduce((sum, m) => sum + (field.moves.get(m) ?? 0), 0);
  const told = ground.masses.get(foes.join());
  const anew = (): Mass[] => massesOf(world, theirs, (a, b) => linked(a, b) && inside(a) === inside(b), field);
  const masses = told?.moves === moves ? told.of : anew();
  if (told?.of === masses) PLAN_PROBE.again?.(masses, anew());
  ground.masses.set(foes.join(), { of: masses, moves });
  // All of theirs but those whom a siege of the side's holds in a fortress.
  const held = world.sieges.flatMap((s) => (side.includes(s.by) ? [s.fort] : []));
  const afield = held.length === 0 ? theirs : theirs.filter((id) => !held.includes(inside(id)?.id ?? -1));
  const there = (x: number, y: number, on: number, ids: readonly number[] = theirs): number => mightAt(ids, x, y, SPAN / 2, on);
  const away = (id: number, p: Spot): number => apart(world, f.x[id]!, f.y[id]!, p.x, p.y);
  // Who is in a fortress that is besieged: it goes nowhere but at those before it.
  const besieged = new Set(world.sieges.map((s) => s.fort));
  const shut = new Set(besieged.size === 0 ? [] : mine.filter((id) => works[id] && besieged.has(shelterOf(world, id)?.id ?? -1)));
  // Who stands at the border beside this war leaves it for what is within FIELD cells of him, who is on the way to it for what is within ABOUT, and either for what is within BACK of his
  // capital; for no other, nor for land that nobody stands on (ROADMAP R566). Called to every army that a far front had anew, to every landing at home, or to all that he passed, he walked to and fro between two wars and came to neither.
  const bound = (id: number, p: Spot): boolean => border !== null && border.held.has(id) && (p.idle || away(id, p) > world.atSize(f.moving[id] === 1 ? ABOUT : FIELD));
  const seat = border ? capitalCell(world, n) : -1;
  const [seatX, seatY] = middleOf(world, Math.max(0, seat));
  const atTheGates = (p: Spot): boolean => seat >= 0 && apart(world, seatX, seatY, p.x, p.y) <= world.atSize(BACK);
  const may = (id: number, p: Spot): boolean => reaches(id, p.cell) && (!shut.has(id) || (p.foe !== 0 && away(id, p) <= world.atSize(ABOUT))) && (!bound(id, p) || atTheGates(p));
  /**
   * How early it is taken for a place, the least first: by how far off it is; who is on the way to the border after those within JOIN cells who are not. (Who is called from it goes to where the army gathers, and is
   * farther from the enemy then than who is on the way still: of two in Andalusia now the one and now the other was called, and each sent back to that way three times in a week. ROADMAP R566.)
   */
  const turn = (id: number, p: Spot): number => away(id, p) + (bound(id, p) ? AFTER : f.moving[id] === 1 && border?.held.has(id) ? world.atSize(JOIN) : 0);

  const free = mine.filter((id) => f.org[id]! >= fit && !leaves.has(id));
  const goals = goalsOf(world, field, n, side, foes, home, front);
  const inReach = home ? masses.filter((m) => home.includes(world.cells.owner[m.cell]!)) : masses;
  // Who goes on with a siege, by the cell of its fortress.
  const corps = new Map<number, number>();
  for (const s of world.sieges) {
    const x = foes.includes(s.of) ? world.forts!.byId(world, s.fort) : undefined;
    if (!x || !(goals.land.has(x.cell) || goals.seats.includes(x.cell))) continue;
    const [fx, fy] = middleOf(world, x.cell);
    const before = free.filter((id) => !shut.has(id) && !corps.has(id) && world.forts!.before(world, cell[id]!).includes(x));
    if (before.length === 0) continue;
    const within = theirs.filter((id) => works[id] === x && shelterOf(world, id) === x);
    // Who comes to relieve it comes to those before it, wherever its own cell lies (Gibraltar's is in the sea by itself).
    const on = cell[before[0]!]!;
    if (mightAt(theirs.filter((id) => !within.includes(id)), fx, fy, BACK, on) >= mightAt(ours, fx, fy, ABOUT, on)) continue;
    let left = GUNS_AT * within.reduce((m, id) => m + f.strength[id]!, x.garrison);
    for (const id of before.sort((a, b) => apart(world, fx, fy, f.x[a]!, f.y[a]!) - apart(world, fx, fy, f.x[b]!, f.y[b]!) || a - b)) {
      if (left <= 0) break;
      corps.set(id, x.cell);
      left -= f.strength[id]!;
    }
  }
  // Who besieges nothing may be sent elsewhere; the might of those about a place.
  const able = corps.size === 0 ? free : free.filter((id) => !corps.has(id));
  const hand = (x: number, y: number, on: number): number => mightAt(able, x, y, ABOUT, on);
  /** How far off the nearest is that may go to a place (Infinity: nobody). */
  const nearestTo = (p: Spot): number => {
    let least = Infinity;
    if (shutOff.includes(p.cell)) return least;
    for (const id of free) {
      const d = away(id, p);
      if (d < least && may(id, p)) least = d;
    }
    return least;
  };
  const places = placesOf(world, n, side, foes, inReach, front, there, afield, hand, goals, (p) => !shutOff.includes(p.cell) && free.some((id) => may(id, p)), nearestTo);
  // Land that nobody stands on last: who marches there from home stays one of those at home, whom no army's place has a use for, and is not called off to one the next day.
  const nearest = new Map<number, number>();
  for (const id of able) {
    let least = Infinity;
    for (const p of places) {
      const d = turn(id, p) + (p.idle ? 2 * AFTER : 0);
      if (d < least && may(id, p)) least = d;
    }
    if (least < Infinity) nearest.set(id, least);
  }
  const ranked = [...nearest.keys()].sort((a, b) => nearest.get(a)! - nearest.get(b)! || a - b);
  // A ruler whose own people rose keeps a share of its army where unrest is, any other RESERVE. A vassal that broke away has an army, as a free people in arms has, and is no unrest at home
  // (ROADMAP R566: the Dutch held a third of France in 1814, and 85 in 100 of its army stood still). Who is in the field already is of what may go.
  const ruler = world.wars.list.some((war) => rulerSide(war) >= 0 && war.rising!.end !== 'vassal' && war.sides[rulerSide(war) as 0 | 1][0] === n);
  const inField = own.filter((id) => f.engaged[id] === 1 || f.retreat[id]! > 0).length + corps.size;
  const out = Math.floor(own.length * Math.min(1 - (ruler ? world.warfare!.risen.home : RESERVE), sentBy(world, n, theirs, cell))) - inField;
  const spare = new Set(ranked.slice(0, Math.max(0, out)));
  // And while a border is manned no more than AT_HAND abroad of those who have a way to that border: the others are not kept for it, nor counted (ROADMAP R565).
  const kept = (id: number, p: Spot): boolean => border !== null && border.army.has(id) && world.cells.owner[p.cell] !== n;
  const abroad = border ? Math.floor(border.army.size * AT_HAND) - own.filter((id) => border.army.has(id) && (f.engaged[id] === 1 || f.retreat[id]! > 0 || corps.has(id))).length : Infinity;
  const enough = (): boolean => places.reduce((k, p) => k + p.army.filter((id) => kept(id, p)).length, 0) >= abroad;
  const take = (p: Place, id: number): void => {
    spare.delete(id);
    p.army.push(id);
    p.have += might[id]!;
  };
  const others = ours.filter((id) => f.nation[id] !== n);
  /** Who of them may be sent to a place, in their turn. */
  const whoOf = (ids: Iterable<number>, p: Place): { id: number; turn: number }[] => {
    const seen = mightAt(others, p.x, p.y, FIELD + BACK, p.cell) >= p.need / NEED;
    const from = [...ids].filter((id) => may(id, p) && !(seen && away(id, p) > world.atSize(JOIN))).map((id) => ({ id, turn: turn(id, p) }));
    return from.sort((a, b) => a.turn - b.turn || a.id - b.id);
  };
  /** Sends them there until it has what it needs, those of `from` alone. */
  const fill = (p: Place, who: readonly { id: number }[], from: ReadonlySet<number>): void => {
    for (const { id } of who) {
      if (p.have >= p.need) break;
      if (from.has(id) && (!kept(id, p) || !enough())) take(p, id);
    }
  };
  // Who fights there already, and at a fortress who besieges it; for a fight in the field those stay where they are.
  for (const p of places) for (const id of own) if ((f.engaged[id] === 1 || (corps.has(id) && (p.foe === 0 || p.walls > 0))) && away(id, p) <= world.atSize(ABOUT) && reaches(id, p.cell)) p.have += might[id]!;
  // The nearer first, whatever the place: with the last of them, however far, whom a border holds too.
  const asked = places.map((p) => whoOf(spare, p));
  const farthest = asked.reduce((m, who) => who.reduce((k, x) => (x.turn < AFTER ? Math.max(k, x.turn) : k), m), 0);
  for (let far = world.atSize(JOIN), last = false; !last; far *= 2) {
    last = far >= farthest;
    for (const [k, p] of places.entries()) {
      if (p.have < p.need) fill(p, last ? asked[k]! : asked[k]!.filter((x) => x.turn <= far), spare);
      // Too few to besiege it, with those of its friends that are there: they are for what comes after it.
      if (p.foe !== 0 || p.walls === 0 || p.have + mightAt(others, p.x, p.y, ABOUT, p.cell) >= p.walls + there(p.x, p.y, p.cell)) continue;
      for (const id of p.army) {
        spare.add(id);
        p.have -= might[id]!;
      }
      p.army = [];
      if (last) [p.have, p.need] = [0, 0];
    }
  }
  // To what is left of such land that nobody stands on goes who stays at home; and as that may be nobody, who is before an enemy's army that all of them are too few for. Before any other who is
  // on the way there: given out anew each day, to whatever land was the first of that day, the few turned round before they came to any (ROADMAP R568). But who is less than half as far from it goes in
  // his stead: the two sent from Vienna when he who stood before Tarnopol was called off were a month on the way, and he stood by it again the next day.
  const stay = new Set(ranked.slice(Math.max(0, out)));
  let few = Math.ceil(own.length * BESIDE);
  const underWay = (id: number, p: Spot): boolean => f.moving[id] === 1 && apart(world, ...middleOf(world, f.targetCell[id]!), p.x, p.y) < 2 * world.atSize(ABOUT);
  for (const first of [true, false]) {
    for (const p of places) {
      if (!p.idle || p.have >= p.need) continue;
      const had = p.army.length;
      const short = places.filter((q) => q.foe !== 0 && q.have < q.need);
      const before = new Set(short.flatMap((q) => q.army));
      const going = [...stay, ...before].filter((id) => underWay(id, p) && may(id, p));
      const send = (ids: ReadonlySet<number>, most: number): void => {
        const who = whoOf(ids, p).map((x) => ({ id: x.id, turn: underWay(x.id, p) ? x.turn / 2 : x.turn }));
        fill(p, who.sort((a, b) => a.turn - b.turn || a.id - b.id).slice(0, most), ids);
      };
      if (first) send(new Set([...stay, ...going]), Math.min(few, going.length));
      else for (const ids of [stay, before]) send(ids, few - (p.army.length - had));
      for (const id of p.army.slice(had)) {
        few--;
        stay.delete(id);
        const q = short.find((x) => x.army.includes(id));
        if (!q) continue;
        q.army = q.army.filter((x) => x !== id);
        q.have -= might[id]!;
      }
    }
  }
  // Who is left over goes along with an army at hand; or to the border, while there is one that he has a way to.
  for (const id of [...spare]) {
    if (border?.army.has(id)) continue;
    let to: Place | undefined;
    let least = Infinity;
    for (const p of places) {
      const d = away(id, p);
      if (p.have >= 2 * p.need || d > world.atSize(JOIN) || d > least || (d === least && p.cell >= to!.cell) || !may(id, p)) continue;
      [to, least] = [p, d];
    }
    if (to) take(to, id);
  }

  const same = world.atSize(2);
  /** Sends it there; whether it is there, is on its way or goes. */
  const go = (id: number, to: number): boolean => {
    if (cell[id] === to || (f.moving[id] === 1 && apart(world, ...middleOf(world, f.targetCell[id]!), ...middleOf(world, to)) <= same)) return true;
    return march(id, to);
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
    const far = reach * 1.5 + clear;
    const near = theirs.filter((id) => Math.abs(f.y[id]! - y) <= far && f.retreat[id] === 0 && apart(world, x, y, f.x[id]!, f.y[id]!) <= far && reaches(id, on));
    const threatened = (c: number): boolean => {
      const cx = c % w;
      const cy = (c - cx) / w + 0.5;
      for (const id of near) if (Math.abs(f.y[id]! - cy) <= clear && apart(world, cx + 0.5, cy, f.x[id]!, f.y[id]!) <= clear) return true;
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

  for (const [id, to] of corps) go(id, to);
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
    let mid = massesOf(world, about.length > 0 ? about : p.army, linked, field)[0]!;
    // Its own, where that is not the strongest but has the odds by itself, with what stands by it.
    const gone = about.filter((id) => f.nation[id] === n);
    if (gone.length < about.length) {
      const own = massesOf(world, gone.length > 0 ? gone : p.army, linked, field)[0]!;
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
  // Who is in no army today goes to that border, or halts, whatever it was sent on before: a march of yesterday's plan came to the enemy alone.
  const sent = new Set([...corps.keys(), ...places.flatMap((p) => p.army)]);
  const idle = new Set(free.filter((id) => !sent.has(id)));
  if (border) {
    // But for who has a beaten one of the enemy's by him, who goes back and so is no place to send anybody to: as soon as that one stood again he was called back to it, three times in a week
    // (ROADMAP R564: the last French in Andalusia, after some thousands of Spaniards).
    const by = world.atSize(ABOUT);
    const beaten = theirs.filter((e) => f.retreat[e]! > 0);
    const chases = (id: number): boolean => beaten.some((e) => Math.abs(f.y[e]! - f.y[id]!) <= by && apart(world, f.x[id]!, f.y[id]!, f.x[e]!, f.y[e]!) <= by && reaches(e, cell[id]!));
    sendToBorder(world, n, border, beaten.length === 0 ? idle : new Set([...idle].filter((id) => !chases(id))), march);
  }
  for (const id of idle) {
    if (f.moving[id] !== 1 || border?.points.includes(f.targetCell[id]!)) continue;
    f.moving[id] = 0;
    world.paths.delete(id);
    world.seaBound.delete(id);
  }
  for (const [id, to] of leaves) if (mine.includes(id)) go(id, to);
  // Those with no order left to fight go back from an enemy that comes near.
  const danger = world.atSize(CLEAR + 1);
  for (const id of mine) {
    if (leaves.has(id) || f.org[id]! >= fit || (works[id] && shelterOf(world, id))) continue;
    const m = masses.find((x) => x.ids.some((e) => Math.abs(f.y[e]! - f.y[id]!) <= danger && f.retreat[e] === 0 && apart(world, f.x[id]!, f.y[id]!, f.x[e]!, f.y[e]!) <= danger && reaches(e, cell[id]!)));
    if (!m) continue;
    const to = backFrom(m.x, m.y, cell[id]!);
    if (to >= 0) go(id, to);
  }
}

/** The share of its army that nation `n` sends to its wars, `theirs` its enemies' formations: all of it, but where it sends a corps to each of them (`War.corps`) and none of those stands on its own land. */
function sentBy(world: World, n: number, theirs: readonly number[], cell: Int32Array): number {
  let most = 0;
  for (const war of world.wars.list) if (war.sides[0].includes(n) || war.sides[1].includes(n)) most = Math.max(most, war.corps?.find(([m]) => m === n)?.[1] ?? 1);
  return most < 1 && theirs.some((id) => world.cells.owner[cell[id]!] === n) ? 1 : most;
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

/** The land the war is for (the module's comment): the middles of the provinces and the fortresses in them, the nearest the front first in `by`, and the seats of the enemies' leaders. */
interface Goals {
  land: Set<number>;
  by: number[];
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

function goalsOf(world: World, field: Field, n: number, side: readonly number[], foes: readonly number[], home: readonly number[] | null, front: Line): Goals {
  // The same for all of a side that are in the same wars, but for the player's own, whose orders may hold back.
  const key = hasFrontOrders(world, n) ? '' : `${home ? home.join() : ''}|${side.join()}|${foes.join()}|${world.wars.list.flatMap((war) => (war.sides[0].includes(n) || war.sides[1].includes(n) ? [war.id] : [])).join()}`;
  let goals = field.goals.get(key);
  if (goals) PLAN_PROBE.again?.(goals, goalsFor(world, field, n, side, foes, home, front));
  else goals = goalsFor(world, field, n, side, foes, home, front);
  if (key !== '') field.goals.set(key, goals);
  return goals;
}

function goalsFor(world: World, field: Field, n: number, side: readonly number[], foes: readonly number[], home: readonly number[] | null, front: Line): Goals {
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
  const byFront = (): number[] => [...land].map((c) => [c, front.toCell(c)] as const).sort((a, b) => a[1] - b[1] || a[0] - b[0]).map(([c]) => c);
  if (home) return { land, by: byFront(), seats };
  for (const war of world.wars.list) {
    const s = war.sides[ATTACKERS].includes(n) ? DEFENDERS : war.sides[DEFENDERS].includes(n) ? ATTACKERS : -1;
    if (s < 0) continue;
    const seat = capitalCell(world, war.sides[s as 0 | 1][0]!);
    if (seat >= 0 && open(seat)) seats.push(seat);
    // What rose from a ruler is lost to it: the fortresses there.
    if (rulerSide(war) === 1 - s) for (const l of strong.values()) for (const x of l) if (owner[x.cell] === war.rising!.of) land.add(x.cell);
  }
  return { land, by: byFront(), seats };
}

/** The side of the squares that a front's cells are sorted into, and one of them: the columns and rows of its cells, and the bounds of their middles. */
const SQUARE = 32;
interface Square {
  xs: number[];
  ys: number[];
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Puts cell `c` of a map `w` cells wide into its square of `squares` (by their places on the map). */
function putInSquare(squares: Map<number, Square>, w: number, c: number): void {
  const x = c % w;
  const y = (c - x) / w;
  const key = Math.floor(y / SQUARE) * Math.ceil(w / SQUARE) + Math.floor(x / SQUARE);
  const s = squares.get(key);
  if (!s) {
    squares.set(key, { xs: [x], ys: [y], x0: x + 0.5, x1: x + 0.5, y0: y + 0.5, y1: y + 0.5 });
    return;
  }
  s.xs.push(x);
  s.ys.push(y);
  if (x + 0.5 < s.x0) s.x0 = x + 0.5;
  else if (x + 0.5 > s.x1) s.x1 = x + 0.5;
  if (y + 0.5 < s.y0) s.y0 = y + 0.5;
  else if (y + 0.5 > s.y1) s.y1 = y + 0.5;
}

/** How far the nearest of some cells is from a point, of their middles (`apart`; Infinity for none), and whether that is `r` or less. */
interface Distance {
  to: (x: number, y: number) => number;
  within: (x: number, y: number, r: number) => boolean;
}

/**
 * Of the cells in `squares`. It is asked for each army and town of a plan, and a front has some thousand cells: a square whose cells' bounds are no nearer than what is
 * found is passed over. The number is that of a walk over them all (`sameAnswers1805.test.ts`).
 */
function nearestOf(world: World, squares: readonly Square[]): Distance {
  const loop = world.settings.loopingMap;
  // (Over the seam of a map that loops the columns bound nothing.)
  const boundOf = (s: Square, x: number, y: number): number => {
    const dx = loop ? 0 : Math.max(s.x0 - x, x - s.x1, 0);
    const dy = Math.max(s.y0 - y, y - s.y1, 0);
    return dx * dx + dy * dy;
  };
  /** The least square of a distance to a cell of `s`, or `least` where that is less. */
  const walk = (s: Square, x: number, y: number, least: number): number => {
    const { xs, ys } = s;
    for (let i = 0; i < xs.length; i++) {
      const dx = loop ? wrapDx(world, x, xs[i]! + 0.5) : xs[i]! + 0.5 - x;
      const dy = ys[i]! + 0.5 - y;
      const d = dx * dx + dy * dy;
      if (d < least) least = d;
    }
    return least;
  };
  const bounds = new Float64Array(squares.length);
  const to = (x: number, y: number): number => {
    let first = -1;
    for (let i = 0; i < squares.length; i++) {
      bounds[i] = boundOf(squares[i]!, x, y);
      if (first < 0 || bounds[i]! < bounds[first]!) first = i;
    }
    if (first < 0) return Infinity;
    let least = walk(squares[first]!, x, y, Infinity);
    for (let i = 0; i < squares.length; i++) if (i !== first && bounds[i]! < least) least = walk(squares[i]!, x, y, least);
    return sqrt(least);
  };
  const within = (x: number, y: number, r: number): boolean => squares.some((s) => sqrt(boundOf(s, x, y)) <= r && sqrt(walk(s, x, y, Infinity)) <= r);
  return { to, within };
}

/** The same of `cells`. */
export function distanceTo(world: World, cells: readonly number[]): Distance {
  const squares = new Map<number, Square>();
  for (const c of cells) putInSquare(squares, world.cells.w, c);
  return nearestOf(world, [...squares.values()]);
}

/** The fortress of one of `foes` whose works cell `c` is of. */
function worksOfFoe(world: World, foes: readonly number[], c: number): Fortress | undefined {
  const x = world.forts ? worksAt(world, c) : undefined;
  return x && foes.includes(holderOf(world, x)) ? x : undefined;
}

/** The places the armies of `n` go to today, in their order (the module's comment). `there`: the enemy's might about a place, of all of them or of `afield`, whom no siege holds; `hand`: its own that is free to go and at hand there; `goes`: whether it may send anybody there who has a way to it, and `off` how far the nearest of those is (Infinity: nobody). */
function placesOf(world: World, n: number, side: readonly number[], foes: readonly number[], masses: readonly Mass[], front: Line, there: (x: number, y: number, on: number, ids?: readonly number[]) => number, afield: readonly number[], hand: (x: number, y: number, on: number) => number, goals: Goals, goes: (p: Spot) => boolean, off: (p: Spot) => number): Place[] {
  const { owner, controller } = world.cells;
  const f = world.formations.cols;
  // (Whose an enemy's army is matters before it is a place only to who has orders of the player's.)
  const commanded = hasFrontOrders(world, n);
  const stance = (m: number): FrontStance => (commanded ? stanceOf(world, m) : FrontStance.auto);
  const stanceAt = (m: Mass): FrontStance => (commanded ? stance(leadOf(m)) : FrontStance.auto);
  const places: Place[] = [];
  const span = world.atSize(SPAN);
  /** `besides`: though one inside a fortress is as near. */
  const add = (x: number, y: number, cell: number, foe: number, walls: number, need: () => number, clear: number, most = PLACES, besides = false): Place | null => {
    if (places.length >= most || places.some((p) => !(besides && p.walls > 0) && apart(world, x, y, p.x, p.y) < clear)) return null;
    const men = need();
    const idle = foe === 0 && walls === 0 && men <= TAKES && owner[cell] === n;
    // (An army of theirs that is all on its way back from a battle needs nobody: it is no place.)
    if (men === 0 || !goes({ x, y, cell, foe, idle })) return null;
    const place: Place = { x, y, cell, foe, idle, walls, need: men, have: 0, army: [] };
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
  const weight = (m: Mass): number => m.might * (side.includes(owner[m.cell]!) ? 2 : 1) * (stanceAt(m) === FrontStance.attack ? 4 : 1);
  const inField = masses.filter((m) => stanceAt(m) !== FrontStance.back && front.within(m.x, m.y, world.atSize(FIELD))).map((m) => ({ m, weight: weight(m) }));
  const first = new Set<Place>();
  for (const { m } of inField.sort((a, b) => b.weight - a.weight || a.m.cell - b.m.cell)) {
    const [foe, walls] = [leadOf(m), wallsAt(m.cell)];
    const need = NEED * there(m.x, m.y, m.cell, walls > 0 ? undefined : afield);
    const near = walls === 0 && hand(m.x, m.y, m.cell) >= need;
    const p = add(m.x, m.y, m.cell, foe, walls, () => GUNS_AT * walls + need, near ? span / 2 : span, Infinity, near);
    if (p && near) first.add(p);
  }
  places.sort((a, b) => Number(first.has(b)) - Number(first.has(a)));
  places.splice(PLACES);

  // The land, the nearest the front first; then the seat of the enemy's leader.
  const clear = 2 * world.atSize(ABOUT);
  /** Land, that takes `takes` men or what stands there does. */
  const addLand = (c: number, takes: number): void => {
    if (places.length >= PLACES) return;
    const [x, y] = middleOf(world, c);
    const walls = wallsAt(c);
    add(x, y, c, 0, walls, () => Math.max(takes, GUNS_AT * walls + NEED * there(x, y, c)), clear);
  };
  for (const c of goals.by) addLand(c, TAKES);
  for (const seat of goals.seats) addLand(seat, 3 * TAKES);
  // What is lost besides, the nearest who may go there first.
  if (places.length < PLACES) {
    const rest = front.lost().filter((c) => stance(controller[c]!) < FrontStance.hold).map((c) => {
      const [x, y] = middleOf(world, c);
      return { c, x, y, d: off({ x, y, cell: c, foe: 0, idle: false }) };
    });
    for (const { c, x, y } of rest.sort((a, b) => a.d - b.d || a.c - b.c)) add(x, y, c, 0, 0, () => Math.max(TAKES, NEED * there(x, y, c)), clear);
  }
  // And, beside all these, what is lost of its own country's (ROADMAP R566); by a fortress of theirs too, which may be more than it can besiege (R568).
  for (const c of goals.by) {
    if (places.length >= PLACES + LANDS) break;
    if (owner[c] !== n || wallsAt(c) > 0) continue;
    const [x, y] = middleOf(world, c);
    add(x, y, c, 0, 0, () => Math.max(TAKES, NEED * there(x, y, c)), clear, PLACES + LANDS, true);
  }
  return places;
}
