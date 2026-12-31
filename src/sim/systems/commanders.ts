/** The commanders' hour and day (ROADMAP R553; what they are: `src/sim/commanders.ts`). */
import { isDayStart } from '../../shared/calendar';
import { CommanderNews, EventKind } from '../../shared/events';
import { massesOf, mightOf } from '../ai/fieldArmies';
import { borderToHold } from '../ai/massing';
import { type Commander, ledBy, placeOf } from '../commanders';
import { sqrt } from '../core/dmath';
import { nearestCellWhere } from '../data/ownership';
import { navOf, seaOf, type World } from '../world';
import { cellDist, wrapDx } from './elements';
import { seaHolder } from './seaControl';

/** How far a commander rides in a day, as every length here in cells of the map's default size: some 140 km at 48° N, with fresh horses at every post. */
const RIDE = 10;
/** A formation of his own this near takes in one who has lost his. */
const TAKEN_IN = 2;
/** An enemy this near takes him prisoner. */
const CAUGHT = 5;
/** But not where there is water this near that no enemy's ships hold: a boat has him first. */
const SHORE = 5;
/** For so many days at the most. */
const PRISON = 120;
/** Each to a formation of his own: one that another leads is taken for so much farther off. */
const OTHERS = 5;
/** An army with an enemy on the same land, or a border it is to stand at, this near it is at the front, and one within NEARER on its way there; what they count beside one farther off. */
const FRONT = 16;
const NEARER = 40;
const [AT_FRONT, ON_ITS_WAY, AT_REST] = [1, 0.5, 0.1];
/** The army he is with is his but for one that is worth so much more: he does not ride to and fro between two of a size. */
const HIS = 1.5;

/** Whether formation `id` is one of nation `n`'s army: land troops, ashore or aboard. */
const ofArmy = (world: World, id: number, n: number): boolean => world.formations.cols.nation[id] === n && !world.isFleet(id) && !world.isWing(id);

/** What formation `id` is worth to a commander: its might whoever leads it now, or he who is there would hold himself and others to it. */
const worthTo = (world: World, id: number): number => mightOf(world, id) / ledBy(world, id);

/** The formations that have a commander, or that one is on his way to. */
function ledOnes(world: World): Set<number> {
  const led = new Set<number>();
  for (const c of world.commanders!) if (c.at !== 0 || c.to !== 0) led.add(c.at || c.to);
  return led;
}

/** Of the army of nation `n` the formation nearest (x, y), one that has a commander taken for OTHERS farther off; 0: it has none. With `within`, one no farther than that. */
function nearestOf(world: World, n: number, x: number, y: number, within = Infinity): number {
  const f = world.formations.cols;
  const led = ledOnes(world);
  let [best, bestD] = [0, Infinity];
  world.formations.forEach((id) => {
    if (!ofArmy(world, id, n)) return;
    const d = cellDist(world, f.x[id]!, f.y[id]!, x, y);
    if (d > within) return;
    const by = d + (led.has(id) ? world.atSize(OTHERS) : 0);
    if (by < bestD) [best, bestD] = [id, by];
  });
  return best;
}

const tell = (world: World, what: number, c: Commander, of = 0): void => {
  const [x, y] = placeOf(world, c);
  world.out.emit(world.tick, EventKind.CommanderNews, world.captains[c.row]!.nation, c.row + CommanderNews.each * (what + CommanderNews.kinds * of), x, y);
};

/** The days that a commander on his way still rides, as the one he rides to stands now; 0: he is with one. */
export function ridesFor(world: World, c: Commander): number {
  const f = world.formations.cols;
  return c.to === 0 || !world.formations.has(c.to) ? 0 : cellDist(world, c.x, c.y, f.x[c.to]!, f.y[c.to]!) / world.atSize(RIDE);
}

/** Puts the commanders of the scenario in a world that is to have them (the option `heroes`), each where its start has him. */
export function startCommanders(world: World): void {
  world.commanders = [];
  arrive(world, false);
}

/** Who comes into service: each man of the file whose time it is and who is not in it, his nation alive and with an army. */
function arrive(world: World, told: boolean): void {
  const list = world.commanders!;
  const there = new Set(list.map((c) => c.row));
  world.captains.forEach((m, row) => {
    if (there.has(row) || world.tick < m.from || world.tick >= m.until || world.nations.cols.living[m.nation] !== 1) return;
    const at = nearestOf(world, m.nation, m.x, m.y);
    if (at === 0) return;
    const c: Commander = { row, x: m.x, y: m.y, at, to: 0, captor: 0, free: 0, kept: 0 };
    list.push(c);
    // One whose army was gone for a while (his nation's end and return, a rising put down) comes again without a word: he is no news.
    if (told && world.tick === m.from) tell(world, CommanderNews.comes, c);
  });
  list.sort((a, b) => a.row - b.row);
}

/** Whether a boat has one of nation `n` off from (x, y): there is water within SHORE that no enemy's ships hold. */
function boatBy(world: World, n: number, x: number, y: number): boolean {
  const { zoneOf } = seaOf(world);
  const { w, h } = world.cells;
  const open = (cell: number): boolean => zoneOf[cell] !== 0 && !world.wars.atWar(n, seaHolder(world, zoneOf[cell]!));
  return nearestCellWhere(open, x, y, w, h, world.atSize(SHORE), world.settings.loopingMap) >= 0;
}

/** Where `c`, with no formation and bound for none, goes: false, his nation has no army. One whose formation is not beaten but another state's now (`over`) is nobody's prisoner. */
function without(world: World, c: Commander, over = false): boolean {
  const f = world.formations.cols;
  const n = world.captains[c.row]!.nation;
  c.at = nearestOf(world, n, c.x, c.y, world.atSize(TAKEN_IN));
  if (c.at !== 0) return true;
  let [by, bestD] = [0, over ? 0 : world.atSize(CAUGHT)];
  world.formations.forEach((id) => {
    if (world.isWing(id) || !world.wars.atWar(n, f.nation[id]!)) return;
    const d = cellDist(world, f.x[id]!, f.y[id]!, c.x, c.y);
    if (d < bestD) [by, bestD] = [f.nation[id]!, d];
  });
  if (by !== 0 && !boatBy(world, n, c.x, c.y)) {
    [c.captor, c.free] = [by, world.tick + PRISON * 24];
    tell(world, CommanderNews.taken, c, by);
    return true;
  }
  c.to = nearestOf(world, n, c.x, c.y);
  return c.to !== 0;
}

/** The hour of commander `c`; false: he is out of service, his nation's army being no more. */
function hour(world: World, c: Commander): boolean {
  const f = world.formations.cols;
  const m = world.captains[c.row]!;
  if (c.captor !== 0) {
    if (world.tick < c.free && world.wars.atWar(m.nation, c.captor)) return true;
    // Free, he comes to the formation nearest his nation's capital.
    const nc = world.nations.cols;
    c.at = nearestOf(world, m.nation, nc.capitalX[m.nation]!, nc.capitalY[m.nation]!);
    if (c.at === 0) return false;
    const by = c.captor;
    [c.captor, c.free] = [0, 0];
    tell(world, CommanderNews.free, c, by);
    return true;
  }
  // His formation another state's now (a vassal's army taken into its lord's, a garrison gone over to a rising).
  const over = c.at !== 0 && !ofArmy(world, c.at, m.nation);
  if (over) [c.x, c.y, c.at, c.kept] = [f.x[c.at]!, f.y[c.at]!, 0, 0];
  if (c.to !== 0 && !ofArmy(world, c.to, m.nation)) [c.to, c.kept] = [0, 0];
  if (c.at === 0 && c.to === 0) return without(world, c, over);
  if (c.to === 0) return true;
  const dx = wrapDx(world, c.x, f.x[c.to]!);
  const dy = f.y[c.to]! - c.y;
  const d = sqrt(dx * dx + dy * dy);
  const step = world.atSize(RIDE) / 24;
  if (d <= step) {
    [c.at, c.to] = [c.to, 0];
    return true;
  }
  const { w } = world.cells;
  c.x = c.x + (dx * step) / d;
  if (world.settings.loopingMap) c.x = c.x < 0 ? c.x + w : c.x >= w ? c.x - w : c.x;
  c.y += (dy * step) / d;
  return true;
}

/** Once a day: the commanders of each nation at war, or before a war, go where they are of the most use. */
function choose(world: World): void {
  const of = new Map<number, Commander[]>();
  for (const c of world.commanders!) {
    const n = world.captains[c.row]!.nation;
    if (c.captor !== 0 || c.kept !== 0) continue;
    const l = of.get(n);
    if (l) l.push(c);
    else of.set(n, [c]);
  }
  const f = world.formations.cols;
  const { w } = world.cells;
  const { component } = navOf(world).grid;
  for (const [n, men] of [...of].sort((a, b) => a[0] - b[0])) {
    const border = borderToHold(world, n);
    if (!world.wars.fights(n) && !border) continue;
    const own: number[] = [];
    const foes: number[] = [];
    world.formations.forEach((id) => {
      if (world.isFleet(id) || world.isWing(id) || world.embarked.has(id)) return;
      if (f.nation[id] === n) own.push(id);
      else if (world.wars.atWar(n, f.nation[id]!)) foes.push(id);
    });
    const fronts: (readonly [x: number, y: number, land: number])[] = massesOf(world, foes).map((m) => [m.x, m.y, component[m.cell]!]);
    for (const p of border?.points ?? []) fronts.push([(p % w) + 0.5, Math.floor(p / w) + 0.5, component[p]!]);
    const armies = massesOf(world, own).map((m) => {
      let near = Infinity;
      // Over the water is no front: with the French at Calais "before" the army in Kent, Wellington sat there for years, and Britain's in Spain fought without him.
      for (const [x, y, land] of fronts) if (land === component[m.cell]) near = Math.min(near, cellDist(world, m.x, m.y, x, y));
      let might = 0;
      for (const id of m.ids) might += worthTo(world, id);
      return { ids: new Set(m.ids), use: might * (near <= world.atSize(FRONT) ? AT_FRONT : near <= world.atSize(NEARER) ? ON_ITS_WAY : AT_REST), led: 0 };
    });
    men.sort((a, b) => world.captains[b.row]!.worth - world.captains[a.row]!.worth || a.row - b.row);
    for (const c of men) {
      const bound = c.at !== 0 ? c.at : c.to;
      // Aboard ship with his men he stays with them.
      if (world.embarked.has(bound)) continue;
      let best: (typeof armies)[number] | null = null;
      let most = 0;
      for (const a of armies) {
        const use = (a.use * (a.ids.has(bound) ? HIS : 1)) / (1 + a.led);
        if (use > most) [best, most] = [a, use];
      }
      if (!best) continue;
      best.led++;
      if (best.ids.has(bound) || (c.at !== 0 && f.engaged[c.at] === 1)) continue;
      [c.x, c.y] = placeOf(world, c);
      [c.at, c.to] = [0, 0];
      c.to = strongestOf(world, best.ids, ledOnes(world));
    }
  }
}

/** Of the formations `ids` that with the most might and no commander (`led`; with one, where all have one), of two alike the first. */
function strongestOf(world: World, ids: Iterable<number>, led: ReadonlySet<number>): number {
  let [best, most, free] = [0, -1, false];
  for (const id of ids) {
    const [m, alone] = [worthTo(world, id), !led.has(id)];
    if (alone === free ? m > most || (m === most && id < best) : alone) [best, most, free] = [id, m, alone];
  }
  return best;
}

/**
 * The player's order (ROADMAP R553b): commander `row` of nation `n` to its formation `id`, where he stays (`Commander.kept`), out of a fight too; with `id` 0 he goes where he is of the
 * most use again. False: no such man in its service, or a prisoner, or no such formation of its army.
 */
export function sendCommander(world: World, n: number, row: number, id: number): boolean {
  const c = world.commanders?.find((m) => m.row === row);
  if (!c || c.captor !== 0 || world.captains[row]!.nation !== n) return false;
  if (id === 0) {
    c.kept = 0;
    return true;
  }
  if (!world.formations.has(id) || !ofArmy(world, id, n)) return false;
  c.kept = 1;
  if (c.at === id || c.to === id) return true;
  [c.x, c.y] = placeOf(world, c);
  [c.at, c.to] = [0, id];
  return true;
}

/** The commanders' hour (the head of this file). */
export function commanderSystem(world: World): void {
  if (!world.commanders) return;
  const day = isDayStart(world.tick);
  if (day) {
    world.commanders = world.commanders.filter((c) => {
      const m = world.captains[c.row]!;
      const goes = world.tick >= m.until;
      if (goes) tell(world, m.dies ? CommanderNews.dies : CommanderNews.leaves, c);
      return !goes && world.nations.cols.living[m.nation] === 1;
    });
    arrive(world, true);
  }
  world.commanders = world.commanders.filter((c) => hour(world, c));
  if (day) choose(world);
}

