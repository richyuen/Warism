/**
 * The risings of a scenario's start (ROADMAP R521, SPEC §7.8, ADR-1411): what hung by a thread on its first day, from its file
 * (`risings.json`). No script: which of them come, on which day, and who goes to help and when is the seed's draw, and what
 * comes of them is the armies'.
 *
 * The draw (`drawRisings`) is a function of the file and the world's seed alone, so nothing of it is saved: a loaded game draws
 * the same. A rising that answers others (`after`) has `without` times its chance when none of them has come; how many take up
 * arms for it is the seed's too (ANSWERED). On its day it comes
 * if the world still allows it (`come`): a people that is not alive, on land its ruler holds and stands on; a state that lives;
 * a vassal that has an overlord. Then:
 *  - A people rises (`rise`): it returns as a revival does (`reviveNation`), on its provinces the ruler holds, and its war of
 *    independence begins. `over` of the ruler's formations on that land go over to it, the others leave it for the nearest land
 *    of their own; what it `raises` stands in its towns, the largest first.
 *  - A government falls (`fall`): its state and those of `also` have DISORDER for `months`; with `as` it takes that identity.
 *  - A vassal breaks from its overlord, by the rule a puppet does (`breakFree`).
 *  - A power goes to war (ROADMAP R536, `goesToWar`), those who stand beside it with it. It is a war like any other of its time (`warfare.ts`), its peace too; but
 *    where a whole people takes up arms (`people`) it is a rising's: no land changes hands, and beaten it is the other's vassal.
 *
 * Its war (`War.rising`) is between the risen and the one they rose from. Help comes on its own day: beside the risen, or against
 * them; never the player's nation unless its AI has its diplomacy, nor one a bond or a truce ties to those it would fight; and the
 * first to come against a government has a border with it, or the ships. Who
 * comes to help takes nothing and loses nothing at the peace (`makePeace`), and goes home on its day, or when the people it came
 * for is gone (`settle`), with a truce; when the last has gone home the risen fall back to their own land (`fallBack`). A people beaten goes back whole to its ruler and keeps its land for its core. A fallen
 * government whose capital is taken by those who came against it, or that loses the war to them, is put back: its old name and
 * flag, and with `garrison` it is their vassal.
 */
import { worksOf } from './fortresses';
import { dayOfIso, isDayStart, isMonthStart } from '../shared/calendar';
import { Refusal } from '../shared/commands';
import { EventKind, JoinedBy, RISING_HELP } from '../shared/events';
import { AiLayer, aiRuns } from './ai/layers';
import { noLift, weakAtSea } from './ai/seaLift';
import { streamFor } from './core/rng';
import type { Guarantee } from './alliances';
import type { RisingDef, RisingHelp } from './data/schemas';
import type { BuffKind } from './buffs';
import { capitalCell } from './systems/capitals';
import { equipFormation } from './systems/elements';
import { cityStand, refillable, refillFormation } from './systems/production';
import { breakFree, makePuppet } from './systems/puppets';
import { canRevive, reviveNation } from './systems/revival';
import { callSides, declareWar, helperGoesHome, lapsePledges, layDown, makePeace, menIn, menOf, overrun, turnOn, WHITE_PEACE, whyNotWar, withPuppets } from './systems/war';
import { setDownBehind } from './track';
import { smallPeace } from './warfare';
import type { War } from './wars';
import { Domain, FlipCause, navOf, type World } from './world';

/** What a fallen government costs its state while the disorder lasts, by the buffs' kinds (`buffs.ts`). */
export const DISORDER: readonly (readonly [BuffKind, number])[] = [['income', -0.25], ['attack', -0.2], ['unrest', 0.2]];
/** Its name in the panels. */
const DISORDER_KEY = 'buff.revolution';
const MONTH_TICKS = 730;

export interface DrawnHelp {
  readonly def: RisingHelp;
  readonly tick: number;
  /** The tick it goes home at (Infinity: with the war). */
  readonly until: number;
}
/** A rising that comes in this world, with the help that comes to it. */
export interface DrawnRising {
  /** Its row in the file. */
  readonly index: number;
  readonly def: RisingDef;
  readonly tick: number;
  readonly help: readonly DrawnHelp[];
  /** Its friends of the first hour (`beside`), by tag. */
  readonly beside: readonly string[];
  /** The tick its state takes its old name again (Infinity: never by itself). */
  readonly ends: number;
  /** What it puts in the field: the file's count of each template, times how many answered the call (ANSWERED). */
  readonly raises: readonly (readonly [string, number])[];
}
/** The least and the most of what the file has it raise that a rising puts in the field: as many as answer the call. */
export const ANSWERED: readonly [number, number] = [0.6, 1.4];

/** Which risings of the file come in the world of `seed`, when, and with whose help (the module's comment). */
export function drawRisings(defs: readonly RisingDef[], seed: number, startDay: number): DrawnRising[] {
  const out: DrawnRising[] = [];
  const came = new Map<string, number>();
  const tickOf = (iso: string, days: number): number => (dayOfIso(iso) - startDay + days) * 24;
  defs.forEach((def, index) => {
    // A stream of its own for each, and for each help: one more in the file moves none of the others.
    const rng = streamFor(seed, `rising/${def.id}`);
    const lot = rng.nextFloat();
    const tick = tickOf(def.date, rng.nextInt(def.days + 1));
    const led = def.after === undefined || def.after.some((a) => (came.get(a) ?? Infinity) <= tick);
    if (lot >= def.chance * (led ? 1 : (def.without ?? 1))) return;
    came.set(def.id, tick);
    const own = def.kind === 'government' ? def.ends : undefined;
    const ends = own && rng.nextFloat() < own.chance ? tickOf(own.date, rng.nextInt(own.days + 1)) : Infinity;
    const help = (def.help ?? []).flatMap((h) => {
      const r = streamFor(seed, `rising/${def.id}/${h.nation}`);
      const comes = r.nextFloat() < h.chance;
      const at = tick + 24 * r.range(h.days[0], h.days[1]);
      const until = h.until ? tick + 24 * r.range(h.until[0], h.until[1]) : Infinity;
      return comes ? [{ def: h, tick: at, until }] : [];
    });
    const beside = (def.beside ?? []).filter((b) => streamFor(seed, `rising/${def.id}/${b.nation}`).nextFloat() < b.chance).map((b) => b.nation);
    const answered = ANSWERED[0] + (ANSWERED[1] - ANSWERED[0]) * rng.nextFloat();
    // Between two whole numbers by lot, so that a call for one or two is answered by more or fewer too.
    const raises = Object.entries(def.raises ?? {}).map(([t, k]) => [t, Math.floor(k * answered + rng.nextFloat())] as const);
    out.push({ index, def, tick, help, beside, ends, raises });
  });
  return out;
}

/** A scenario's risings bound to a world's nations and provinces. Not state: the scenario's, and the seed's draw of it. */
export class Risings {
  private drawn: readonly DrawnRising[] = [];
  private seed = -1;

  constructor(
    readonly defs: readonly RisingDef[],
    private readonly nations: ReadonlyMap<string, number>,
    private readonly provinces: ReadonlyMap<string, number>,
  ) {}

  /** Those that come in the world, in the file's order. */
  of(world: World): readonly DrawnRising[] {
    if (this.seed !== world.seed) {
      this.drawn = drawRisings(this.defs, world.seed, world.startDay);
      this.seed = world.seed;
    }
    return this.drawn;
  }

  nation(tag: string): number {
    return this.nations.get(tag) ?? 0;
  }

  province(code: string): number {
    return this.provinces.get(code) ?? 0;
  }
}

/** Step 1c of §2.5 in a world with risings, at a day's first hour: the wars of those that came are looked to, then the day's own come. */
export function runRisings(world: World): void {
  const r = world.risings;
  if (!r || !isDayStart(world.tick)) return;
  levy(world);
  let changed = settle(world, r);
  for (const x of r.of(world)) {
    if (x.tick === world.tick && come(world, r, x)) changed = true;
    if (x.tick >= world.tick) continue;
    for (const h of x.help) {
      if (h.tick === world.tick && helpComes(world, r, x, h.def)) changed = true;
      if (h.until === world.tick && goesHome(world, r, x, h.def)) changed = true;
    }
    if (x.ends === world.tick && end(world, r, x)) changed = true;
  }
  if (changed) landChanged(world);
}

/** Land and formations have changed hands: what stands in contact is worked out again from the state, as after a command. */
function landChanged(world: World): void {
  world.contacts = null;
  world.deployed = null;
  world.deployedBefore = null;
}

/** After the hour's systems: the war of those who rose and are no more ends with them (ROADMAP R527). Those who came for them go home, each with its own. */
export function risenGone(world: World): void {
  let changed = false;
  for (const war of [...world.wars.list]) {
    if (!war.rising || living(world, war.rising.of) || !world.wars.list.includes(war)) continue;
    war.score = 0;
    makePeace(world, war);
    changed = true;
  }
  if (changed) landChanged(world);
}

/**
 * The first of the month in a world with rules of war of its own (ROADMAP R527): those who rose, while their war lasts, answer the call again. Each formation of
 * theirs that may be brought up to strength (`refillable`: out of the fight, supplied, on ground they hold) has `levy` of its men more, for no gold and from no pool.
 */
function levy(world: World): void {
  const share = world.warfare?.risen.levy ?? 0;
  if (share === 0 || !world.rules || !isMonthStart(world.startDay, world.tick)) return;
  const risen = new Set(world.wars.list.flatMap((war) => (war.rising ? [war.rising.of] : [])));
  if (risen.size === 0) return;
  // A free state's people in arms (`arms`) comes to those who fight on its own land.
  const home = new Set(world.wars.list.flatMap((war) => (war.rising?.arms ? [war.rising.of] : [])));
  const f = world.formations.cols;
  const abroad = (id: number): boolean => home.has(f.nation[id]!) && world.cells.owner[cellUnder(world, id)] !== f.nation[id];
  for (const id of world.formations.ids()) if (risen.has(f.nation[id]!) && refillable(world, id) && !abroad(id)) refillFormation(world, id, share * world.rules.templates[f.template[id]!]!.manpower);
}

/** The middle of the province of the town rising `def` breaks out in; -1: the map has none. */
const seatCell = (world: World, r: Risings, def: RisingDef): number => navOf(world).graph.centre[r.province(def.seat)] ?? -1;
/** Whether `n` owns cell `c` and stands on it. */
const holds = (world: World, n: number, c: number): boolean => c >= 0 && world.cells.owner[c] === n && world.cells.controller[c] === n;

/** Told in the history by its headline, at its seat: `rising.<id>`; `.over` for its end; `.<nation>` for a power that comes (`help`). */
function tell(world: World, r: Risings, x: DrawnRising, n: number, over: boolean, help?: RisingHelp): void {
  const cell = seatCell(world, r, x.def);
  const [px, py] = cell >= 0 ? world.cellPoint(cell) : [NaN, NaN];
  const h = help ? RISING_HELP * (x.def.help!.indexOf(help) + 1) : 0;
  world.out.emit(world.tick, EventKind.Rising, 1 + 2 * x.index + (over ? 1 : 0) + h, n, px, py);
}

function come(world: World, r: Risings, x: DrawnRising): boolean {
  if (x.def.joins && !theirWar(world, foeOf(world, r, x.def), x.beside.map((t) => r.nation(t)))) return false;
  switch (x.def.kind) {
    case 'people':
      return rise(world, r, x, x.def);
    case 'government':
      return fall(world, r, x, x.def);
    case 'vassal':
      return breakAway(world, r, x);
    case 'war':
      return goesToWar(world, r, x, x.def);
  }
}

/** Whom a rising is against: a people's ruler, a vassal's overlord, whom a power goes to war with; 0 where a government falls. */
const foeOf = (world: World, r: Risings, def: RisingDef): number =>
  def.kind === 'people' ? r.nation(def.from) : def.kind === 'war' ? r.nation(def.on) : def.kind === 'vassal' ? world.nations.cols.overlord[r.nation(def.nation)]! : 0;
const living = (world: World, n: number): boolean => n !== 0 && world.nations.cols.living[n] === 1;
const cellUnder = (world: World, id: number): number => {
  const { w } = world.cells;
  const f = world.formations.cols;
  return Math.floor(f.y[id]!) * w + (((Math.floor(f.x[id]!) % w) + w) % w);
};

/** The provinces a people rises in now: those of its file (or all its own) whose centre its ruler holds and stands on; none without its seat. */
export function risingLand(world: World, r: Risings, def: RisingDef & { kind: 'people' }): number[] {
  const [n, h] = [r.nation(def.nation), r.nation(def.from)];
  if (!holds(world, h, seatCell(world, r, def))) return [];
  const { centre } = navOf(world).graph;
  const own: number[] = [];
  if (def.provinces) own.push(...def.provinces.map((c) => r.province(c)));
  else for (let p = 1; p < world.provinces.count; p++) if (world.provinces.core[p] === n) own.push(p);
  return own.filter((p) => p !== 0 && holds(world, h, centre[p] ?? -1));
}

function rise(world: World, r: Risings, x: DrawnRising, def: RisingDef & { kind: 'people' }): boolean {
  const [n, h] = [r.nation(def.nation), r.nation(def.from)];
  if (!living(world, h) || !canRevive(world, n)) return false;
  const area = risingLand(world, r, def);
  if (area.length === 0) return false;
  // The garrison, by where it stands before the land changes hands.
  const land = new Set(area);
  const { owner, province, controller } = world.cells;
  const stood: number[] = [];
  world.formations.forEach((i) => {
    if (world.formations.cols.nation[i] !== h || world.heroes.has(i) || world.offLand(i)) return;
    if (world.rules?.templates[world.formations.cols.template[i]!]?.domain !== Domain.land) return;
    const c = cellUnder(world, i);
    if (owner[c] === h && land.has(province[c]!)) stood.push(i);
  });
  // The fortresses there that its ruler holds and that do not go over (ROADMAP R528): they stay his, in land that is another's now, but for the town the risen take for their capital.
  const loyal = (world.forts?.of(world) ?? []).filter((t) => !t.rises && land.has(province[t.cell]!) && holds(world, h, t.cell)).map((t) => ({ city: t.city, works: worksOf(world, t) }));
  tell(world, r, x, n, false);
  if (!reviveNation(world, n, area)) return false;
  for (const t of loyal) if (world.cities.cols.capitalOf[t.city] !== n) for (const c of t.works) if (owner[c] === n) world.setController(c, h, false, FlipCause.revival);
  const at = world.wars.between(n, h);
  if (at) at.war.rising = { of: n, friends: [], end: 'land', lapsed: [] };
  // Whoever goes over is drawn by lot: the same share of the garrison wherever it stands, but who is in a fortress that stays its ruler's: he stays in it.
  const f = world.formations.cols;
  const rng = streamFor(world.seed, `rising/${def.id}/over`);
  const asked = stood.filter((i) => controller[cellUnder(world, i)] !== h);
  const lots = new Map(asked.map((i) => [i, rng.nextFloat()]));
  const over = [...asked].sort((a, b) => lots.get(a)! - lots.get(b)! || a - b).slice(0, Math.round(def.over * asked.length));
  for (const i of over) {
    standDown(world, i);
    f.nation[i] = n;
  }
  const lost = new Set<number>();
  for (let c = 0; c < owner.length; c++) if (owner[c] === n && controller[c] === n) lost.add(c);
  const placed = new Map<number, number>();
  for (const i of asked) if (f.nation[i] === h && !setDownBehind(world, i, lost, placed, null)) shipHome(world, i, h);
  stoodBy(world, r, x, n, h);
  raise(world, n, x.raises);
  world.supplyDirty = true;
  return true;
}

/** A formation off whatever it was doing. */
function standDown(world: World, i: number): void {
  const f = world.formations.cols;
  f.home[i] = 0;
  f.moving[i] = 0;
  f.retreat[i] = 0;
  f.engaged[i] = 0;
  world.paths.delete(i);
  world.playerOrders.delete(i);
}

/** With no land of its own within reach (an island's garrison): to the town of its own nearest it, over the sea. */
function shipHome(world: World, i: number, n: number): void {
  const f = world.formations.cols;
  const cc = world.cities.cols;
  let best = 0;
  let bestD = Infinity;
  world.cities.forEach((ci) => {
    if (world.cells.owner[cc.cell[ci]!] !== n || world.cells.controller[cc.cell[ci]!] !== n) return;
    let dx = Math.abs(cc.x[ci]! - f.x[i]!);
    if (world.settings.loopingMap) dx = Math.min(dx, world.cells.w - dx);
    const dy = cc.y[ci]! - f.y[i]!;
    const d = dx * dx + dy * dy;
    if (d < bestD) [best, bestD] = [ci, d];
  });
  if (best === 0) return;
  standDown(world, i);
  [f.x[i], f.y[i]] = cityStand(world, best);
}

/** What a rising puts in the field: its formations in the towns `n` holds, one to each, the largest first, and round again. */
function raise(world: World, n: number, what: DrawnRising['raises']): void {
  if (what.length === 0 || !world.rules) return;
  const cc = world.cities.cols;
  const towns: number[] = [];
  world.cities.forEach((ci) => {
    if (world.cells.owner[cc.cell[ci]!] === n && world.cells.controller[cc.cell[ci]!] === n) towns.push(ci);
  });
  if (towns.length === 0) return;
  towns.sort((a, b) => cc.size[b]! - cc.size[a]! || a - b);
  let k = 0;
  for (const [id, count] of what) {
    const template = world.rules.templates.findIndex((t) => t.id === id);
    if (template < 0) continue;
    for (let j = 0; j < count; j++) {
      const i = world.formations.create();
      const f = world.formations.cols;
      f.nation[i] = n;
      f.template[i] = template;
      [f.x[i], f.y[i]] = cityStand(world, towns[k++ % towns.length]!);
      f.supply[i] = 1;
      f.org[i] = 1;
      equipFormation(world, i, template);
    }
  }
}

function fall(world: World, r: Risings, x: DrawnRising, def: RisingDef & { kind: 'government' }): boolean {
  const n = r.nation(def.nation);
  if (!living(world, n) || !holds(world, n, seatCell(world, r, def))) return false;
  tell(world, r, x, n, false);
  const expiresTick = world.tick + def.months * MONTH_TICKS;
  for (const m of [n, ...(def.also ?? []).map((t) => r.nation(t))]) {
    if (!living(world, m)) continue;
    for (const [kind, magnitude] of DISORDER) world.buffs.add({ targetKind: 'nation', target: m, kind, magnitude, expiresTick, nameKey: DISORDER_KEY });
  }
  if (def.as) world.identities.set(n, def.as);
  if (def.as) renamed(world);
  raise(world, n, x.raises);
  return true;
}

function renamed(world: World): void {
  world.namesVersion++;
  world.flagsVersion++;
}

function breakAway(world: World, r: Risings, x: DrawnRising): boolean {
  const n = r.nation(x.def.nation);
  const o = living(world, n) ? world.nations.cols.overlord[n]! : 0;
  if (o === 0 || !holds(world, n, seatCell(world, r, x.def))) return false;
  tell(world, r, x, n, false);
  breakFree(world, n);
  const at = world.wars.between(n, o);
  if (at) at.war.rising = { of: n, friends: [], end: 'vassal', lapsed: [] };
  stoodBy(world, r, x, n, o);
  raise(world, n, x.raises);
  return true;
}

/** Whether `n` makes its own wars: it lives, is nobody's vassal, and its AI has its diplomacy. */
const itsOwn = (world: World, n: number): boolean => living(world, n) && world.nations.cols.overlord[n] === 0 && aiRuns(world, n, AiLayer.diplomacy);

/**
 * A power goes to war with `def.on` (ROADMAP R536): not one that is at war with it, or in a truce, nor with no way there by land or the ships for it, by the rules of the AI's
 * own wars. What bound the two is broken (`turnOn`: Spain fought at France's side). It joins the war of a friend that `on` fights already, where nothing keeps it out of that, else
 * makes one of its own; then its friends stand by it.
 */
function goesToWar(world: World, r: Risings, x: DrawnRising, def: RisingDef & { kind: 'war' }): boolean {
  const [n, on] = [r.nation(def.nation), r.nation(def.on)];
  if (!itsOwn(world, n) || !living(world, on) || world.nations.cols.overlord[on] !== 0 || !holds(world, n, seatCell(world, r, def))) return false;
  const land = world.landCounts();
  if (world.wars.atWar(n, on) || world.wars.inTruce(n, on, world.tick) || overrun(land, n) || overrun(land, on)) return false;
  const friends = friendsAt(world, r, x, n, on);
  const sides: [number[], number[]] = [[n, ...friends].flatMap((m) => withPuppets(world, m)), withPuppets(world, on)];
  if (noLift(world, n, sides) || weakAtSea(world, sides)) return false;
  tell(world, r, x, n, false);
  const fought = world.nations.ids().filter((m) => world.wars.atWar(n, m));
  turnOn(world, n, on);
  // They have one enemy from today: Britain was at war with the Prussia that had marched on Russia with Napoleon, and still when that rose against him (seed 10 at S).
  for (const m of friends) if (world.wars.atWar(n, m)) layDown(world, n, m);
  const theirs = def.people ? null : theirWar(world, on, friends, n);
  if (theirs) comesTo(world, theirs.war, theirs.side, n);
  else {
    const war = declareWar(world, n, on, def.people === true);
    if (war && def.people) war.rising = { of: n, friends: [], end: 'vassal', lapsed: [], arms: true };
    if (war && def.stands) war.stands = world.tick + def.stands * 24;
  }
  stoodBy(world, r, x, n, on);
  offItsIslands(world, n, fought.filter((m) => !world.wars.atWar(n, m)));
  raise(world, n, x.raises);
  return true;
}

/**
 * Those of `were`, who fought `n` until today, that stand on an island of its go home by sea as after any peace, though they fight beside it from now on: 61,000 British sat on
 * Majorca all through Spain's war, and were all that Britain may have over the sea (seed 5).
 */
function offItsIslands(world: World, n: number, were: readonly number[]): void {
  const { component } = navOf(world).grid;
  const mainland = component[capitalCell(world, n)];
  const { nation } = world.formations.cols;
  for (const i of world.formations.ids()) {
    if (!were.includes(nation[i]!) || world.offLand(i) || world.isFleet(i) || world.isWing(i) || world.heroes.has(i)) continue;
    const c = cellUnder(world, i);
    if (world.cells.owner[c] === n && component[c] !== mainland) shipHome(world, i, nation[i]!);
  }
}

/** Whether `n` fights `m` in a war it would not leave by turning on `foe` (Bavaria fought Austria at France's side until it came over). */
const fights = (world: World, n: number, m: number, foe: number): boolean =>
  world.wars.list.some((war) => [0, 1].some((s) => war.sides[s]!.includes(n) && !war.sides[s]!.includes(foe) && war.sides[1 - s]!.includes(m)));

/**
 * Those of rising `x`'s friends (`beside`) that can stand by `n` against `foe` today: at war with it already, whoever leads them, or free to go to war with it of their own will.
 * Not one that is at war with `n` itself; but where it fights `foe` too, and makes its own wars, the two lay theirs down (`goesToWar`).
 */
function friendsAt(world: World, r: Risings, x: DrawnRising, n: number, foe: number): number[] {
  return x.beside.map((t) => r.nation(t)).filter((m) => {
    if (!living(world, m)) return false;
    if (world.wars.atWar(m, foe)) return itsOwn(world, m) || !fights(world, n, m, foe);
    return itsOwn(world, m) && !fights(world, n, m, foe) && whyNotWar(world, m, foe, true) === Refusal.None;
  });
}

/** They come into the war of `n` and `foe`; one that fights `foe` in a war of its own fights that beside `n` from now on (`Wars.fightBeside`: Britain and Spain). */
function stoodBy(world: World, r: Risings, x: DrawnRising, n: number, foe: number): void {
  const at = world.wars.between(n, foe);
  if (!at) return;
  const { war, side } = at;
  for (const m of friendsAt(world, r, x, n, foe)) {
    const own = world.wars.between(m, foe);
    if (!own) for (const g of comesTo(world, war, side, m, x.def.beside?.find((b) => r.nation(b.nation) === m)?.sends)) war.rising?.lapsed.push([g.guarantor, g.target]);
    else if (own.war === war) continue;
    else if ((own.war.beside?.[own.side] ?? -1) < 0) world.wars.fightBeside(own.war, own.side, war, side);
    else if ((war.beside?.[side] ?? -1) < 0) world.wars.fightBeside(war, side, own.war, own.side);
  }
}

/** The war one of `friends` fights with `foe`, and their side: one of states (`smallPeace`) that is no war of years (`longWar`), which `n` may join if it is named. */
function theirWar(world: World, foe: number, friends: readonly number[], n = 0): { war: War; side: number } | null {
  for (const war of world.wars.list) {
    if (!smallPeace(world, war) || world.warfare?.longWar(war)) continue;
    const side: number = war.sides[0].includes(foe) ? 1 : war.sides[1].includes(foe) ? 0 : -1;
    if (side >= 0 && war.sides[side]!.some((m) => friends.includes(m)) && (n === 0 || company(world, war, side, n).length > 0)) return { war, side };
  }
  return null;
}

/** Who comes with `p` to side `s` of `war`: itself and its puppets; nobody where it is there, or a bond, a truce or a war keeps one of them out. */
function company(world: World, war: War, s: number, p: number): number[] {
  const [own, foes] = [war.sides[s]!, war.sides[1 - s]!];
  if (own.includes(p) || foes.some((y) => whyNotWar(world, p, y, true) !== Refusal.None)) return [];
  const joining = withPuppets(world, p).filter((m) => !own.includes(m) && !foes.includes(m));
  return joining.some((m) => own.some((y) => world.wars.atWar(m, y)) || foes.some((y) => world.wars.atWar(m, y))) ? [] : joining;
}

/**
 * `p` comes to side `s` of `war` with its puppets, where nothing keeps it out (`company`); `sends`: with that share of its army (`War.corps`). Returns the pledges that lapsed with
 * it, those between it and whom it fights now.
 */
function comesTo(world: World, war: War, s: number, p: number, sends?: number): Guarantee[] {
  const joining = company(world, war, s, p);
  if (joining.length === 0) return [];
  if (sends !== undefined) (war.corps ??= []).push(...joining.map((m): [number, number] => [m, sends]));
  const beside = war.sides[s]![0]!;
  // What a side of a war of states has lost is told by the men it began with: with those who come it began with more.
  if (!war.rising && war.startMen[s]! > 0) {
    const men = menOf(world);
    const had = menIn(war, war.sides[s]!, men);
    if (had > 0) war.startMen[s] = war.startMen[s]! * (1 + menIn(war, joining, men) / had);
  }
  war.sides[s]!.push(...joining);
  war.rising?.friends.push(...joining);
  world.wars.changed();
  world.out.emit(world.tick, EventKind.WarJoined, p, beside, NaN, JoinedBy.rising);
  const lapsed = lapsePledges(world, joining, war.sides[1 - s]!);
  for (const g of lapsed) world.out.emit(world.tick, EventKind.GuaranteeLapsed, g.guarantor, g.target, NaN, NaN);
  return lapsed;
}

/** The war of rising `x` while it goes on, and the side the risen are on. */
function warOf(world: World, n: number): { war: War; side: number } | null {
  for (const war of world.wars.list) if (war.rising?.of === n) return { war, side: war.sides[0].includes(n) ? 0 : 1 };
  return null;
}

/** Help comes: into the rising's war; to put a fallen government back, the first to come declares it. */
function helpComes(world: World, r: Risings, x: DrawnRising, h: RisingHelp): boolean {
  const [n, p] = [r.nation(x.def.nation), r.nation(h.nation)];
  if (!living(world, n) || !living(world, p) || world.nations.cols.overlord[p] !== 0 || !aiRuns(world, p, AiLayer.diplomacy)) return false;
  const on = warOf(world, n);
  if (!on) {
    if (x.def.kind !== 'government' || !h.against || x.def.as === undefined || world.identities.get(n) !== x.def.as) return false;
    if (whyNotWar(world, p, n, true) !== Refusal.None) return false;
    // Nor one with no way there, by the rule of the AI's own wars (ROADMAP R523): Prussia, which has no border with Baden, comes with one who has.
    if (noLift(world, p, callSides(world, p, n, true))) return false;
    const pledged = world.alliances.guarantees;
    if (h.tell) tell(world, r, x, p, false, h);
    const war = declareWar(world, p, n, true);
    if (!war) return false;
    const lapsed = pledged.filter((g) => !world.alliances.guarantees.includes(g)).map((g): [number, number] => [g.guarantor, g.target]);
    war.rising = { of: n, friends: war.sides[0].slice(), end: 'restored', lapsed };
    return takes(world, p, h);
  }
  const { war } = on;
  const s = h.against ? 1 - on.side : on.side;
  if (company(world, war, s, p).length === 0) return false;
  if (h.tell) tell(world, r, x, p, false, h);
  // A pledge between it and those it fights now lapses, as at any declaration, until the peace.
  for (const g of comesTo(world, war, s, p)) war.rising!.lapsed.push([g.guarantor, g.target]);
  return takes(world, p, h);
}

/** The identity a helper takes as it comes. */
function takes(world: World, p: number, h: RisingHelp): boolean {
  if (h.as && world.identities.get(p) !== h.as) {
    world.identities.set(p, h.as);
    renamed(world);
  }
  return true;
}

/** Help goes home: out of the rising's war with its puppets, each side's land its own again, and a truce with those it fought. */
function goesHome(world: World, r: Risings, x: DrawnRising, h: RisingHelp): boolean {
  const [n, p] = [r.nation(x.def.nation), r.nation(h.nation)];
  const on = warOf(world, n);
  if (!on || !on.war.rising!.friends.includes(p)) return false;
  const foe = on.war.sides.find((side) => !side.includes(p))?.[0];
  if (foe === undefined || !helperGoesHome(world, p, foe)) return false;
  // The last of those beside the risen: what they hold beyond their own land was taken with its arms, and goes back with it.
  if (!h.against && on.war.sides[on.side]!.length === 1) fallBack(world, n, foe);
  return true;
}

/** The risen `n` leave the land of `foe` that is not their own: it is `foe`'s again, and their formations on it stand behind their line. */
function fallBack(world: World, n: number, foe: number): void {
  const { owner, controller, province } = world.cells;
  const own = new Set(world.provinces.provincesOf(n));
  const left = new Set<number>();
  for (let c = 0; c < owner.length; c++) if (owner[c] === foe && controller[c] === n && !own.has(province[c]!)) left.add(c);
  if (left.size === 0) return;
  const f = world.formations.cols;
  const placed = new Map<number, number>();
  const stood: number[] = [];
  world.formations.forEach((i) => {
    if (f.nation[i] === n && !world.offLand(i) && left.has(cellUnder(world, i))) stood.push(i);
  });
  for (const c of left) world.setController(c, foe, false, FlipCause.peace);
  for (const i of stood) if (!setDownBehind(world, i, left, placed, null)) shipHome(world, i, n);
}

/** The wars of the risings, each day before the war rules judge them: a cause that is lost, a government to be put back. */
function settle(world: World, r: Risings): boolean {
  let changed = false;
  for (const war of [...world.wars.list]) {
    const c = war.rising;
    if (c?.end !== 'restored' || !world.wars.list.includes(war)) continue;
    const by = world.cells.controller[capitalCell(world, c.of)]!;
    if (!c.friends.includes(by)) continue;
    war.score = 0;
    makePeace(world, war);
    changed = putBack(world, r, c.of, by) || changed;
  }
  // Beaten at the table since yesterday's first hour, its capital its own still.
  for (const p of world.peaces) if (p.tick >= world.tick - 24 && p.lead >= WHITE_PEACE && living(world, p.b)) changed = putBack(world, r, p.b, p.a) || changed;
  return changed;
}

/** The government of `n` that fell in a rising is put back by `by`, one of those who came against it. */
function putBack(world: World, r: Risings, n: number, by: number): boolean {
  for (const x of r.of(world)) {
    const { def } = x;
    if (def.kind !== 'government' || r.nation(def.nation) !== n || def.as === undefined || world.identities.get(n) !== def.as) continue;
    if (!(def.help ?? []).some((h) => h.against && r.nation(h.nation) === by)) continue;
    world.identities.delete(n);
    renamed(world);
    for (const b of [...world.buffs.list]) if (b.nameKey === DISORDER_KEY && b.targetKind === 'nation' && b.target === n) world.buffs.remove(b.id);
    tell(world, r, x, n, true);
    if (def.garrison !== undefined) makePuppet(world, by, n, def.garrison);
    return true;
  }
  return false;
}

/** A fallen government's own end: its state has its old name and flag again. */
function end(world: World, r: Risings, x: DrawnRising): boolean {
  const n = r.nation(x.def.nation);
  if (x.def.kind !== 'government' || !living(world, n) || world.identities.get(n) !== x.def.as) return false;
  world.identities.delete(n);
  renamed(world);
  tell(world, r, x, n, true);
  return true;
}
