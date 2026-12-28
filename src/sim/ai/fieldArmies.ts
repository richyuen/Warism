/**
 * The armies of a time of battles (ROADMAP R527, ADR-1417, SPEC §7.8): in a world with rules of war of its own (`World.warfare`) this commands the AI's
 * formations on land, in the place of the front's allotment (`planAll` of `operational.ts`). A state of the time had no line from sea to sea: it had an army, or a
 * few, that marched apart and fought together.
 *
 * Once a day (four times while its side is in a battle, and the day after it lost one) a nation at war looks at its enemies' armies, the formations that stand within LINK cells of one another, and at
 * the might of each: its men, by the order they have left (`mightOf`). One within FIELD cells of the front is in the field. The places its own go to, no two of
 * them within SPAN cells of each other and PLACES of them at the most, are in this order:
 *  - each enemy army in the field, the strongest first, one that stands on the side's own land as if it had twice its might: with NEED times the might there;
 *  - then the land the war is for: the provinces the side has lost or wants, the nearest the front first, and last the capital of the enemy's leader: with TAKES
 *    men (three times as many for a capital), or NEED times what stands there.
 * Its free formations that have the order to fight (`battles.fit`) go to these, the nearest to each first, until it has what it needs (none from over JOIN cells off
 * where its friends stand with as much as the enemy); of what is left over whoever is within JOIN cells of a place goes there too, to twice its need. The share RESERVE of its army stays at home, the farthest off; of a ruler's whose
 * own people rose the share `risen.home`, where the unrest is.
 *
 * The armies of a side that are sent against the same enemy (`command`'s end) are one: they gather on the strongest of them, whoever's it is, and what of the
 * side stands within NEAR cells of its middle is at hand. With `attack` times the enemy's might about the place, or more, those at hand march on the enemy and
 * the rest to the gathering place, BACK cells off it on the way to that middle and out of its reach (`gatherFor`). With less, all go to the gathering place and
 * wait there for one another. Once a fight with that enemy has begun, those at hand go into it from STAKE of its might on: nobody stands by while the others
 * are beaten. Outnumbered (FLEE), and all of them near it, they go back toward their capital, BACK cells off the enemy (`backFrom`). The side that began the war
 * attacks at even odds; and what a general takes the odds for is drawn anew each week, a share LUCK more or less, so that two that are equal do not stand facing
 * each other for good.
 *
 * Formations without the order to fight rest where they are, and go back so from an enemy army that comes near. One in a fight fights on. The player's front orders hold
 * (R282): no army of its goes for a nation it holds against, and one goes whatever the odds for a nation it attacks.
 */
import { FrontStance } from '../../shared/commands';
import { hash32, hashToUnit } from '../core/hash';
import { sqrt } from '../core/dmath';
import { nearestCellWhere } from '../data/ownership';
import type { Passage } from '../nav/grid';
import { marchingToPort, transportPorts } from '../systems/amphibious';
import { capitalCell } from '../systems/capitals';
import { ORG_FIRE } from '../systems/combat';
import { wrapDx } from '../systems/elements';
import { passageOf } from '../systems/movement';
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
/** The share of the enemy's might under which an army goes back from it. */
const FLEE = 0.7;
/** The share of the enemy's might from which an army whose fight has begun goes into it whole. */
const STAKE = 0.5;
/** The share of its army that stays at home (a ruler's whose own people rose: `risen.home`). */
const RESERVE = 0.15;
/** How much more or less than they are a general takes the odds for. */
const LUCK = 0.2;

/** What formation `id` is worth in a fight: its men, as many of them as its order leaves to fight (as its fire, `ORG_FIRE`). */
export function mightOf(world: World, id: number): number {
  const f = world.formations.cols;
  return f.strength[id]! * (ORG_FIRE + (1 - ORG_FIRE) * f.org[id]!);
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

/** The armies the formations `ids` make: those within LINK cells of one another, one with the next; by the strongest first. */
export function massesOf(world: World, ids: readonly number[]): Mass[] {
  const f = world.formations.cols;
  const link = world.atSize(LINK);
  const by = new Map<string, number[]>();
  const key = (x: number, y: number): string => `${x},${y}`;
  const bw = Math.ceil(world.cells.w / link);
  const at = (id: number): [number, number] => [Math.floor(f.x[id]! / link), Math.floor(f.y[id]! / link)];
  for (const id of ids) {
    const k = key(...at(id));
    const l = by.get(k);
    if (l) l.push(id);
    else by.set(k, [id]);
  }
  const seen = new Set<number>();
  const out: Mass[] = [];
  for (const first of ids) {
    if (seen.has(first)) continue;
    seen.add(first);
    const group = [first];
    for (let i = 0; i < group.length; i++) {
      const a = group[i]!;
      const [bx, bY] = at(a);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = world.settings.loopingMap ? (((bx + dx) % bw) + bw) % bw : bx + dx;
          for (const b of by.get(key(x, bY + dy)) ?? []) {
            if (seen.has(b) || apart(world, f.x[a]!, f.y[a]!, f.x[b]!, f.y[b]!) > link) continue;
            seen.add(b);
            group.push(b);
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
  return out.sort((a, b) => b.might - a.might || a.cell - b.cell);
}

/** The key of `by` with the most; of two alike the lowest. */
function mostOf(by: ReadonlyMap<number, number>): number {
  let [best, most] = [-1, -Infinity];
  for (const [k, m] of by) if (m > most || (m === most && k < best)) [best, most] = [k, m];
  return best;
}

/** A place an army is sent to: an enemy's army (`foe`, the nation the most of it is of), or land (0); what it needs, and who is sent. */
interface Place {
  x: number;
  y: number;
  cell: number;
  foe: number;
  need: number;
  have: number;
  army: number[];
}

/** What all of a tick's plans read: the formations by nation, and those of them on land; the cells of each nation beside one at war with it, with that nation. */
interface Field {
  all: Map<number, number[]>;
  land: Map<number, number[]>;
  fronts: Map<number, [cell: number, foe: number][]>;
  passages: Map<string, Passage>;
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
  const field: Field = { all: new Map(fighting.map((n) => [n, []])), land: new Map(fighting.map((n) => [n, []])), fronts: new Map(fighting.map((n) => [n, []])), passages: new Map() };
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
    for (const k of frontNeighbours(world, c, nb)) if (world.wars.atWar(n, controller[k]!)) field.fronts.get(n)?.push([c, controller[k]!]);
  }
  for (const n of actors) command(world, n, fighting, field);
}

/** The day's marches of nation `n`. */
function command(world: World, n: number, fighting: readonly number[], field: Field): void {
  const f = world.formations.cols;
  const { w, h, controller } = world.cells;
  const wrap = world.settings.loopingMap;
  const foes = fighting.filter((m) => world.wars.atWar(n, m));
  const side = fighting.filter((m) => m === n || world.wars.sameSide(n, m));
  const front = side.flatMap((m) => field.fronts.get(m)!.filter(([, foe]) => foes.includes(foe)).map(([c]) => c));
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
  /** The might of those of `ids` within `r` cells (of the default size) of a place that are not on the way back from a battle. */
  const mightAt = (ids: readonly number[], x: number, y: number, r: number): number => {
    let sum = 0;
    for (const id of ids) if (f.retreat[id] === 0 && apart(world, x, y, f.x[id]!, f.y[id]!) <= world.atSize(r)) sum += mightOf(world, id);
    return sum;
  };
  const masses = massesOf(world, theirs);
  const places = placesOf(world, n, side, foes, masses, front, (x, y) => mightAt(theirs, x, y, SPAN / 2));
  if (places.length === 0) return;

  // Who can go where: on the same land, and with ground open all the way as far as its provinces tell.
  const nav = navOf(world);
  const land = nav.grid.component;
  const { nodeOf } = nav.graph;
  const group = pass.group!;
  const groupAt = (c: number): number => (nodeOf[c] !== 0 && pass.ok[controller[c]!] === 1 ? group[nodeOf[c]!]! : -1);
  const reaches = (id: number, to: number): boolean => {
    const c = cellOf(world, id);
    return land[c] === land[to] && (groupAt(c) < 0 || groupAt(to) < 0 || groupAt(c) === groupAt(to));
  };
  const away = (id: number, p: Place): number => apart(world, f.x[id]!, f.y[id]!, p.x, p.y);

  const free = mine.filter((id) => f.org[id]! >= fit);
  const nearest = new Map(free.map((id) => [id, Math.min(...places.map((p) => (reaches(id, p.cell) ? away(id, p) : Infinity)))]));
  const ranked = free.filter((id) => nearest.get(id)! < Infinity).sort((a, b) => nearest.get(a)! - nearest.get(b)! || a - b);
  // A ruler whose own people rose keeps half its army where unrest is; any other a part of it. Who is in the field already is of what may go.
  const ruler = world.wars.list.some((war) => rulerSide(war) >= 0 && war.sides[rulerSide(war) as 0 | 1][0] === n);
  const out = Math.floor(own.length * (1 - (ruler ? world.warfare!.risen.home : RESERVE))) - own.filter((id) => f.engaged[id] === 1 || f.retreat[id]! > 0).length;
  const spare = new Set(ranked.slice(0, Math.max(0, out)));
  const take = (p: Place, id: number): void => {
    spare.delete(id);
    p.army.push(id);
    p.have += mightOf(world, id);
  };
  const others = ours.filter((id) => f.nation[id] !== n);
  for (const p of places) {
    for (const id of own) if (f.engaged[id] === 1 && away(id, p) <= world.atSize(ABOUT)) p.have += mightOf(world, id);
    const seen = mightAt(others, p.x, p.y, FIELD + BACK) >= p.need / NEED;
    for (const id of [...spare].filter((i) => reaches(i, p.cell) && !(seen && away(i, p) > world.atSize(JOIN))).sort((a, b) => away(a, p) - away(b, p) || a - b)) {
      if (p.have >= p.need) break;
      take(p, id);
    }
  }
  for (const id of [...spare]) {
    const p = places.filter((q) => q.have < 2 * q.need && away(id, q) <= world.atSize(JOIN) && reaches(id, q.cell)).sort((a, b) => away(id, a) - away(id, b) || a.cell - b.cell)[0];
    if (p) take(p, id);
  }

  const same = world.atSize(2);
  const go = (id: number, to: number): void => {
    const here = cellOf(world, id);
    if (here === to || (f.moving[id] === 1 && apart(world, ...middleOf(world, f.targetCell[id]!), ...middleOf(world, to)) <= same)) return;
    askMove(world, id, to, pass);
  };
  /** The side's ground nearest (x, y) that is out of every enemy's reach, within `r` cells; -1 for none. */
  const gatherAt = (x: number, y: number, r: number, on: number): number => {
    const reach = world.atSize(r);
    const clear = world.atSize(CLEAR);
    const near = theirs.filter((id) => f.retreat[id] === 0 && apart(world, x, y, f.x[id]!, f.y[id]!) <= reach * 1.5 + clear);
    return nearestCellWhere(
      (c) => land[c] === land[on] && side.includes(controller[c]!) && !near.some((id) => apart(world, ...middleOf(world, c), f.x[id]!, f.y[id]!) <= clear),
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

  for (const p of places) {
    if (p.army.length === 0) continue;
    if (p.foe === 0) {
      for (const id of p.army) go(id, p.cell);
      continue;
    }
    // The side's armies about the place gather on the strongest of them, whoever's it is; with none there, on the strongest of its own.
    const about = ours.filter((id) => f.retreat[id] === 0 && f.org[id]! >= fit && away(id, p) <= world.atSize(FIELD + BACK));
    const mid = massesOf(world, about.length > 0 ? about : p.army)[0]!;
    const hand = mightAt(ours, mid.x, mid.y, NEAR);
    const against = mightAt(theirs, p.x, p.y, ABOUT);
    const stance = commanded ? stanceOf(world, p.foe) : FrontStance.auto;
    // Once some of the side's are in a fight with it, those at hand go to them (whatever the odds, but for two to one and a half and worse).
    const joined = ours.some((id) => f.engaged[id] === 1 && f.retreat[id] === 0 && away(id, p) <= world.atSize(ABOUT)) && hand >= STAKE * against;
    const strikes = stance === FrontStance.attack || joined || (stance !== FrontStance.hold && hand >= against * oddsFor(world, n, p.foe));
    if (strikes) {
      const gather = gatherFor(p, mid);
      for (const id of p.army) go(id, apart(world, mid.x, mid.y, f.x[id]!, f.y[id]!) <= world.atSize(NEAR) || gather < 0 ? p.cell : gather);
    } else {
      const to = hand < FLEE * against && p.army.every((id) => away(id, p) <= world.atSize(2 * BACK)) ? backFrom(p.x, p.y, p.cell) : gatherFor(p, mid);
      if (to >= 0) for (const id of p.army) go(id, to);
    }
  }
  // Who is in no army today halts, whatever it was sent on before: a march of yesterday's plan came to the enemy alone.
  const sent = new Set(places.flatMap((p) => p.army));
  for (const id of free) {
    if (sent.has(id) || f.moving[id] !== 1) continue;
    f.moving[id] = 0;
    world.paths.delete(id);
    world.seaBound.delete(id);
  }
  // Those with no order left to fight go back from an enemy that comes near.
  const danger = world.atSize(CLEAR + 1);
  for (const id of mine) {
    if (f.org[id]! >= fit) continue;
    const m = masses.find((x) => x.ids.some((e) => f.retreat[e] === 0 && apart(world, f.x[id]!, f.y[id]!, f.x[e]!, f.y[e]!) <= danger));
    if (!m) continue;
    const to = backFrom(m.x, m.y, cellOf(world, id));
    if (to >= 0) go(id, to);
  }
}

/** At what odds nation `n` attacks an army of `foe`'s this week. */
function oddsFor(world: World, n: number, foe: number): number {
  const between = world.wars.between(n, foe);
  const even = between?.side === ATTACKERS ? 1 : world.warfare!.battles.attack;
  const week = Math.floor(world.tick / 168);
  return even * (1 + LUCK * (2 * hashToUnit(hash32(world.seed, between?.war.id ?? 0, n, week)) - 1));
}

/** The places the armies of `n` go to today, in their order (the module's comment). `there`: the enemy's might about a place. */
function placesOf(world: World, n: number, side: readonly number[], foes: readonly number[], masses: readonly Mass[], front: readonly number[], there: (x: number, y: number) => number): Place[] {
  const { owner, controller } = world.cells;
  const f = world.formations.cols;
  const commanded = hasFrontOrders(world, n);
  const stance = (m: number): FrontStance => (commanded ? stanceOf(world, m) : FrontStance.auto);
  const toFront = (x: number, y: number): number => front.reduce((d, c) => Math.min(d, apart(world, x, y, ...middleOf(world, c))), Infinity);
  const places: Place[] = [];
  const span = world.atSize(SPAN);
  const add = (x: number, y: number, cell: number, foe: number, need: number, clear: number): void => {
    if (places.length >= PLACES || places.some((p) => apart(world, x, y, p.x, p.y) < clear)) return;
    places.push({ x, y, cell, foe, need, have: 0, army: [] });
  };

  const leadOf = (m: Mass): number => {
    const of = new Map<number, number>();
    for (const id of m.ids) of.set(f.nation[id]!, (of.get(f.nation[id]!) ?? 0) + mightOf(world, id));
    return mostOf(of);
  };
  const weight = (m: Mass): number => m.might * (side.includes(owner[m.cell]!) ? 2 : 1) * (stance(leadOf(m)) === FrontStance.attack ? 4 : 1);
  const inField = masses.filter((m) => stance(leadOf(m)) !== FrontStance.back && toFront(m.x, m.y) <= world.atSize(FIELD));
  for (const m of inField.sort((a, b) => weight(b) - weight(a) || a.cell - b.cell)) add(m.x, m.y, m.cell, leadOf(m), NEED * there(m.x, m.y), span);

  // The land: what the side has lost, and what it wants; then the seat of the enemy's leader.
  const g = navOf(world).graph;
  const goals = new Set<number>();
  const open = (c: number): boolean => foes.includes(controller[c]!) && stance(controller[c]!) < FrontStance.hold;
  for (const m of side) for (const p of wantedBy(world, m)) if ((g.centre[p] ?? -1) >= 0 && open(g.centre[p]!)) goals.add(g.centre[p]!);
  for (let p = 1; p < world.provinces.count; p++) {
    const c = g.centre[p] ?? -1;
    if (c >= 0 && side.includes(owner[c]!) && open(c)) goals.add(c);
  }
  const by = [...goals].map((c) => [c, toFront(...middleOf(world, c))] as const).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [c] of by) {
    const [x, y] = middleOf(world, c);
    add(x, y, c, 0, Math.max(TAKES, NEED * there(x, y)), 2 * world.atSize(ABOUT));
  }
  for (const war of world.wars.list) {
    const s = war.sides[ATTACKERS].includes(n) ? DEFENDERS : war.sides[DEFENDERS].includes(n) ? ATTACKERS : -1;
    if (s < 0) continue;
    const seat = capitalCell(world, war.sides[s as 0 | 1][0]!);
    if (seat < 0 || !open(seat)) continue;
    const [x, y] = middleOf(world, seat);
    add(x, y, seat, 0, Math.max(3 * TAKES, NEED * there(x, y)), 2 * world.atSize(ABOUT));
  }
  return places;
}
