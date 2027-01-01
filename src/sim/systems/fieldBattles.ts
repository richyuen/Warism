/**
 * The battles of a time of battles (ROADMAP R527, ADR-1417, SPEC §7.8): in a world with rules of war of its own (`World.warfare`, `battles`) this stands in the
 * place of `updateMajorBattles`. A battle there has two armies, and an end that one of them goes home from.
 *
 * It begins where a group of formations in contact (`findBattles`) has `men` men or more, `each` of them or more on either side, and has the name of the nearest
 * town. All that come into contact within MATCH_CELLS of it fight in it (`MajorBattle.fought`: who, for which camp, and with how many men it came). Its fire is
 * `fire` times a skirmish's; of the stronger camp only so many find room on the field to fire as √(its men × the other's); and each camp's fire is as much more or less as its
 * fortune that day (`luck`), and as its men are worth (`worth`, R535: the Grande Armée's of 1805): the stronger wins the most of them, and not all.
 *
 * It is decided when of the men that came for a camp the share `breaks` is of formations that broke or are no more (of two such camps the one with the greater
 * share, then the one with fewer men left in it). The beaten army goes back together (`goBack`): each formation of the camp within END_CELLS of the field, whether
 * it fought or stood behind, is ordered to one place of its side, `back` cells off and away from the winners, and is in no battle for `hours` hours
 * (`formations.retreat`). It leaves the share `taken` of its men behind, stragglers and prisoners, and has `order` of its org at the most. Where no way leads
 * there a formation falls back by itself (`breakOff`), and with none at all it stands and fights on.
 *
 * While a camp has others near that stand in order, they are of its army: it is not beaten by the share that broke of those in the fire alone. A lull of
 * MAJOR_END_HOURS ends that: they did not come. The field is then the enemy's of a camp whose fighters broke by that share, and those who fought go back, not those who
 * stood by; with neither side's broken, nobody has won. A nation that is out of the war (its own peace, a helper gone home, its end) is out of the battle the hour
 * after, with its formations; with one camp gone so it is broken off, and nobody has won it.
 *
 * Out of the fight org comes back slowly there (`regain` hours for all of it, `supply.ts`), and the AI sends no formation to a front that has less than `fit`
 * (`ai/operational.ts`). A battle lost weighs in the war's score and in the side's weariness (`War.routs`, `war.ts`): `score` and `weary` for one that the whole
 * army of the side was beaten in, and by the share of it that was; in each of the wars that the two camps fight there. And the smallest fight is a day on which something
 * was done in its war (`Wars.stir`, ROADMAP R544).
 *
 * Told: the battle's end by its winner (`MajorBattleEnded`), and in the row after it who was beaten and the men each camp lost (`BattleToll`).
 */
import { ledAt } from '../commanders';
import { shelterOf } from '../fortresses';
import { EventKind } from '../../shared/events';
import type { MajorBattle } from '../battles';
import { sqrt } from '../core/dmath';
import { hash32, hashToUnit } from '../core/hash';
import { nearestCellWhere } from '../data/ownership';
import { navOf, type World } from '../world';
import { bleedFormation, cellDist, CONTACT_CELLS, wrapDx } from './elements';
import { END_CELLS, MAJOR_END_HOURS, MATCH_CELLS, nearestCity, strongest } from './majorBattles';
import { orderMove } from './movement';
import { breakOff, RETREAT_ORG, standFast } from './retreat';
import { blocOf } from './supply';

const SALT_LUCK = 0x1c4;

/** The camp of battle `mb` that nation `n` fights for: its own, or the one whose enemies are its enemies. */
function campOf(world: World, mb: MajorBattle, n: number): 0 | 1 {
  if (mb.camps[0].includes(n)) return 0;
  if (mb.camps[1].includes(n)) return 1;
  return mb.camps[1].some((m) => world.wars.atWar(n, m)) ? 0 : 1;
}

/** Whether `nations` fight each other as the camps of `mb` do: an enemy of each camp is among them. */
const ofIt = (world: World, mb: MajorBattle, nations: readonly number[]): boolean => mb.camps.every((camp) => nations.some((n) => camp.some((m) => world.wars.atWar(n, m))));

/** The day's fortune of camp `k` of battle `mb`: what its fire is worth there, 1 less or more the share `luck`, drawn by the battle's number. */
const fortune = (world: World, mb: MajorBattle, k: 0 | 1): number => 1 + world.warfare!.battles.luck * (2 * hashToUnit(hash32(world.seed, mb.id, k, SALT_LUCK)) - 1);

/** The nations of camp `k` of `mb` that are at war with none of the other. */
export const outOf = (world: World, mb: MajorBattle, k: 0 | 1): number[] => mb.camps[k].filter((n) => !mb.camps[1 - k]!.some((m) => world.wars.atWar(n, m)));

/** Whoever is out of the war between the camps of `mb` is out of it, and its formations with it: they did not break. */
function leave(world: World, mb: MajorBattle): void {
  if (!mb.fought) return;
  const left = [outOf(world, mb, 0), outOf(world, mb, 1)] as const;
  if (left[0].length + left[1].length === 0) return;
  const f = world.formations.cols;
  mb.camps = [mb.camps[0].filter((n) => !left[0].includes(n)), mb.camps[1].filter((n) => !left[1].includes(n))];
  mb.fought = mb.fought.filter(([id, k]) => id === 0 || !world.formations.has(id) || !left[k].includes(f.nation[id]!));
}

/** Before the hour's fire: its battles, from its groups in contact; the formations in one, by number, with what their fire is worth there: their camp's fortune, and its room. */
export function fieldBattles(world: World, groups: readonly number[][]): Map<number, number> {
  const rules = world.warfare!.battles;
  const f = world.formations.cols;
  const majors = world.battles.majors;
  for (const mb of majors) leave(world, mb);
  const inBattle = new Map<number, number>();
  const of: [id: number, mb: MajorBattle, k: 0 | 1][] = [];
  const match = world.atSize(MATCH_CELLS);
  const sums = new Map<MajorBattle, { men: [number, number]; x: [number, number]; y: [number, number] }>();
  for (const g of groups) {
    let [sx, sy, total] = [0, 0, 0];
    for (const id of g) {
      sx += f.x[id]! * f.strength[id]!;
      sy += f.y[id]! * f.strength[id]!;
      total += f.strength[id]!;
    }
    const [cx, cy] = [sx / Math.max(1, total), sy / Math.max(1, total)];
    const nations = [...new Set(g.map((id) => f.nation[id]!))];
    world.wars.stir(nations, world.tick);
    let mb = majors.find((m) => m.fought !== undefined && cellDist(world, m.x, m.y, cx, cy) <= match && ofIt(world, m, nations));
    if (!mb) {
      const lead = f.nation[g[0]!]!;
      const camps: [number[], number[]] = [[], []];
      for (const n of nations) camps[n === lead || !world.wars.atWar(n, lead) ? 0 : 1].push(n);
      const men: [number, number] = [0, 0];
      // Who has little order left (beaten a few days before, or with no way back) begins none: it is overrun, or goes back by itself.
      for (const id of g) if (f.org[id]! >= rules.stands) men[camps[0].includes(f.nation[id]!) ? 0 : 1] += f.strength[id]!;
      if (total < rules.men || Math.min(...men) < rules.each) continue;
      mb = { id: world.battles.nextId++, city: nearestCity(world, cx, cy), x: cx, y: cy, startTick: world.tick, lastTick: world.tick, camps, men, centroid: [[cx, cy], [cx, cy]], fought: [] };
      majors.push(mb);
      tell(world, EventKind.MajorBattleStarted, mb.id, mb.city, cx, cy);
    }
    let sum = sums.get(mb);
    if (!sum) sums.set(mb, (sum = { men: [0, 0], x: [0, 0], y: [0, 0] }));
    for (const id of g) {
      const k = campOf(world, mb, f.nation[id]!);
      if (!mb.camps[k].includes(f.nation[id]!)) mb.camps[k].push(f.nation[id]!);
      if (!mb.fought!.some((x) => x[0] === id)) mb.fought!.push([id, k, f.strength[id]!, 0]);
      sum.men[k] += f.strength[id]!;
      sum.x[k] += f.x[id]! * f.strength[id]!;
      sum.y[k] += f.y[id]! * f.strength[id]!;
      of.push([id, mb, k]);
    }
  }
  for (const [mb, sum] of sums) {
    mb.lastTick = world.tick;
    mb.men = sum.men;
    mb.centroid = [0, 1].map((k) => (sum.men[k]! > 0 ? [sum.x[k]! / sum.men[k]!, sum.y[k]! / sum.men[k]!] : mb.centroid[k]!)) as MajorBattle['centroid'];
  }
  // A field has room for so many: of the stronger camp as many fire as √(its men × the other's). And a man of one army is worth more than another's, and under one commander more than under another (ROADMAP R553).
  const led = new Map<MajorBattle, readonly [number, number]>();
  if (world.commanders) for (const mb of sums.keys()) led.set(mb, [ledAt(world, mb.camps[0], mb.x, mb.y), ledAt(world, mb.camps[1], mb.x, mb.y)]);
  for (const [id, mb, k] of of) inBattle.set(id, fortune(world, mb, k) * (mb.men[k] > mb.men[1 - k]! ? sqrt(mb.men[1 - k]! / mb.men[k]) : 1) * world.warfare!.worthOf(world, f.nation[id]!) * (led.get(mb)?.[k] ?? 1));
  return inBattle;
}

/** Hourly, after the org that went with the hour's losses: ends the battles that are decided or over, and sends the beaten back. */
export function fieldBattleSystem(world: World): void {
  if (!world.warfare || world.battles.majors.length === 0) return;
  for (const mb of [...world.battles.majors]) {
    const on = mb.camps.every((camp) => camp.length > 0);
    const lull = world.tick - mb.lastTick >= MAJOR_END_HOURS;
    const lost = on ? beatenCamp(world, mb, lull) : -1;
    if (lost >= 0) decided(world, mb, lost as 0 | 1, lull);
    else if (!on || lull) {
      over(world, mb);
      tell(world, EventKind.MajorBattleEnded, mb.id, 0, mb.x, mb.y);
    }
  }
}

const over = (world: World, mb: MajorBattle): void => void (world.battles.majors = world.battles.majors.filter((m) => m !== mb));

/** The camp of `mb` that is beaten; -1 for none. Marks who has broken, and strikes out who is no more (the number may be another's in an hour). At a `lull`'s end those who stood by do not count. */
function beatenCamp(world: World, mb: MajorBattle, lull: boolean): 0 | 1 | -1 {
  const f = world.formations.cols;
  const all = [0, 0];
  const out = [0, 0];
  for (const x of mb.fought ?? []) {
    const [id, k, men] = x;
    if (id !== 0 && (!world.formations.has(id) || !mb.camps[k].includes(f.nation[id]!))) x[0] = 0;
    if (x[0] === 0 || f.retreat[id]! > 0 || f.org[id]! < RETREAT_ORG) x[3] = 1;
    all[k]! += men;
    if (x[3] === 1) out[k]! += men;
  }
  // Those of a camp that stand by with order enough to fight are of its army too: it is not beaten while they are the more.
  const { stands } = world.warfare!.battles;
  const reach = world.atSize(END_CELLS);
  const fought = new Set((mb.fought ?? []).map((x) => x[0]));
  if (!lull) world.formations.forEach((id) => {
    if (fought.has(id) || f.retreat[id]! > 0 || f.org[id]! < stands || world.offLand(id) || (world.forts && shelterOf(world, id))) return;
    const k = mb.camps[0].includes(f.nation[id]!) ? 0 : mb.camps[1].includes(f.nation[id]!) ? 1 : -1;
    if (k >= 0 && cellDist(world, f.x[id]!, f.y[id]!, mb.x, mb.y) <= reach) all[k]! += f.strength[id]!;
  });
  const share = [0, 1].map((k) => out[k]! / Math.max(1, all[k]!));
  if (Math.max(...share) < world.warfare!.battles.breaks) return -1;
  if (share[0] !== share[1]) return share[0]! > share[1]! ? 0 : 1;
  return mb.men[0] <= mb.men[1] ? 0 : 1;
}

/** `mb` is won: its camp `lost` goes back (after a `lull` those of it who fought), and the war and the news have it. */
function decided(world: World, mb: MajorBattle, lost: 0 | 1, lull: boolean): void {
  over(world, mb);
  const fought = new Set((mb.fought ?? []).map((x) => x[0]));
  const f = world.formations.cols;
  const [winner, loser] = [strongest(world, mb.camps[1 - lost]!), strongest(world, mb.camps[lost]!)];
  const reach = world.atSize(END_CELLS);
  // The wars the two camps fight each other in, each with what the beaten side has under arms and how much of it is here (ROADMAP R530: Venice's war with
  // Austria is not Hungary's, and its men, beaten beside Hungary's, stayed on the field; seed 4, December 1849).
  const wars = world.wars.list.flatMap((war) =>
    ([0, 1] as const).filter((s) => war.sides[s].some((n) => mb.camps[lost].includes(n)) && war.sides[1 - s]!.some((n) => mb.camps[1 - lost]!.includes(n))).map((side) => ({ war, side, army: 0, here: 0 })),
  );
  const beaten: number[] = [];
  world.formations.forEach((id) => {
    if (world.offLand(id)) return;
    const n = f.nation[id]!;
    // In a fortress of its side it stays (ROADMAP R528).
    const goes = mb.camps[lost].includes(n) && (!lull || fought.has(id)) && cellDist(world, f.x[id]!, f.y[id]!, mb.x, mb.y) <= reach && !(world.forts && shelterOf(world, id));
    if (goes) beaten.push(id);
    for (const x of wars) {
      if (!x.war.sides[x.side].includes(n)) continue;
      x.army += f.strength[id]!;
      if (goes) x.here += f.strength[id]!;
    }
  });
  goBack(world, mb, lost, beaten, loser);
  for (const { war, side, army, here } of wars) if (army > 0) (war.routs ??= [0, 0])[side]! += here / army;
  const toll = [0, 0];
  for (const [id, k, men] of mb.fought ?? []) toll[k]! += Math.max(0, men - (id !== 0 && world.formations.has(id) ? f.strength[id]! : 0));
  tell(world, EventKind.MajorBattleEnded, mb.id, winner, mb.x, mb.y);
  if (winner !== 0 && loser !== 0) world.out.emit(world.tick, EventKind.BattleToll, winner, loser, toll[1 - lost]!, toll[lost]!);
}

/**
 * The formations `ids` were fought to an end by hand (ROADMAP R560, `battleResult.ts`), and `beaten` of them are to fall back: they broke. Where their camp of the
 * battle they are in is beaten with that, by the measure of every hour (`beatenCamp`), the battle is decided as the game decides it: the army goes back together
 * and leaves its stragglers, and the war and the news have it. False: it is not (a skirmish; or others of the army stand beside them and fight on), or this is a world without.
 */
export function decidedByHand(world: World, ids: readonly number[], beaten: readonly number[]): boolean {
  if (!world.warfare) return false;
  const mb = world.battles.majors.find((m) => m.fought?.some(([id]) => ids.includes(id)));
  const first = beaten.find((id) => world.formations.has(id));
  if (!mb || first === undefined || mb.camps.some((camp) => camp.length === 0)) return false;
  for (const x of mb.fought ?? []) if (beaten.includes(x[0])) x[3] = 1;
  const lost = beatenCamp(world, mb, false);
  if (lost < 0 || lost !== campOf(world, mb, world.formations.cols.nation[first]!)) return false;
  decided(world, mb, lost, false);
  return true;
}

/** Orders the formations `ids` of the camp `lost` of `mb` back together (the head of this file). */
function goBack(world: World, mb: MajorBattle, lost: 0 | 1, ids: readonly number[], loser: number): void {
  if (ids.length === 0) return;
  const rules = world.warfare!.battles;
  const f = world.formations.cols;
  const { w, h, controller } = world.cells;
  const wrap = world.settings.loopingMap;
  const comp = navOf(world).grid.component;
  const land = comp[Math.floor(mb.y) * w + Math.floor(mb.x)]!;
  const bloc = blocOf(world, loser);
  const back = world.atSize(rules.back);
  const clear = 2 * world.atSize(CONTACT_CELLS);
  // The winners about the field: the place is out of the reach of them all.
  const enemies: number[] = [];
  world.formations.forEach((o) => {
    if (!world.offLand(o) && world.wars.atWar(loser, f.nation[o]!) && cellDist(world, f.x[o]!, f.y[o]!, mb.x, mb.y) <= 3 * back) enemies.push(o);
  });
  const middle = (c: number): [number, number] => [(c % w) + 0.5, Math.floor(c / w) + 0.5];
  const safe = (c: number): boolean => {
    const holder = controller[c]!;
    if (holder === 0 || comp[c] !== land) return false;
    if (holder !== loser && blocOf(world, holder) !== bloc && !world.wars.sameSide(holder, loser)) return false;
    const [x, y] = middle(c);
    return !enemies.some((o) => cellDist(world, x, y, f.x[o]!, f.y[o]!) <= clear);
  };
  /** The ground nearest the place `far` cells off the field along (dx, dy); -1 for none. */
  const along = (dx: number, dy: number, far: number): number => {
    const d = sqrt(dx * dx + dy * dy);
    return d === 0 ? -1 : nearestCellWhere(safe, mb.x + (dx / d) * far, mb.y + (dy / d) * far, w, h, back / 2, wrap);
  };
  const [ex, ey] = mb.centroid[1 - lost]!;
  const [mx, my] = mb.centroid[lost]!;
  // Straight away from the winners; else toward the capital, no farther than it; else the nearest there is.
  let rally = along(wrapDx(world, ex, mx), my - ey, back);
  if (rally < 0) {
    const [sx, sy] = [world.nations.cols.capitalX[loser]!, world.nations.cols.capitalY[loser]!];
    if (Number.isFinite(sx)) rally = along(wrapDx(world, mb.x, sx), sy - mb.y, Math.min(back, cellDist(world, mb.x, mb.y, sx, sy)));
  }
  if (rally < 0) rally = nearestCellWhere(safe, mb.x, mb.y, w, h, 2 * back, wrap);
  const step = world.atSizeWhole(1);
  ids.forEach((id, i) => {
    let went = false;
    if (rally >= 0) {
      // Round the place, one beside the other.
      const [ox, oy] = CAMP[i % CAMP.length]!;
      const [x, y] = middle(rally);
      const to = nearestCellWhere(safe, x + ox * step, y + oy * step, w, h, back / 2, wrap);
      went = to >= 0 && orderMove(world, id, ...middle(to));
    }
    if (went) f.retreat[id] = rules.hours;
    else if (f.retreat[id] === 0 && !breakOff(world, id)) {
      standFast(world, id);
      return;
    }
    f.org[id] = Math.min(f.org[id]!, rules.order);
    bleedFormation(world, id, rules.taken);
  });
}

/** Where the formations of an army that went back stand about its place, in cells of the default size. */
const CAMP: readonly (readonly [number, number])[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [-2, 0], [0, 2], [0, -2]];

function tell(world: World, kind: EventKind, a: number, b: number, x: number, y: number): void {
  world.battles.history.push({ tick: world.tick, kind, a, b, x, y });
  world.out.emit(world.tick, kind, a, b, x, y);
}
