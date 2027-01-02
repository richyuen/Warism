import { isMonthStart } from '../../src/shared/calendar';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { BACK_CELLS, callUp } from '../../src/sim/ai/frontOrders';
import { blocsOf, homeByLand, neighbourMap, PILE_REALMS, strengths } from '../../src/sim/ai/strategic';
import { armyLands, borderOnLands } from '../../src/sim/ai/massing';
import { Sim } from '../../src/sim/sim';
import { FREE_ABOVE, PROTEST_FROM, puppetSystem, REVOLT_LOYALTY } from '../../src/sim/systems/puppets';
import { declareWar, forceWar, menOf, whyNotWar } from '../../src/sim/systems/war';
import { seaLift, sidesTouch } from '../../src/sim/ai/seaLift';
import { transportGroupsAtPort } from '../../src/sim/systems/amphibious';
import { navOf, PlayerOrderKind, type World } from '../../src/sim/world';
import { battleTables } from '../../src/worker/server';
import { loadAssets, tagsOf } from '../../tools/headless/assets';
import { ArmsBook } from './armsInvariants';
import { FootingBook } from './footingInvariants';
import { BattleBook } from './battleInvariants';
import { SiegeBook } from './siegeInvariants';
import { UnionBook } from './unionInvariants';
import { PeaceBook } from './peaceInvariants';
import { RailBook } from './railInvariants';
import { RandomHands } from './randomHands';
import { RandomPeaces } from './randomPeaces';
import { ShippingBook } from './shippingInvariants';
import { europeOf, type OldWorld } from './europeFiles';
import { realmWars } from './realmWars';

// ADR-803: the rules of war and peace that critic runs 24–26 each found broken by the fix before,
// checked together on every day of a run and on the wars a player or God could declare on it.
//   held    no land held by a nation at peace with its owner (R24-B1);
//   exit    no nation out of a war, and no war over, without a row that says so: a peace, `WarEnded`,
//           `WarLeft`, or the nation's death (R25-B1);
//   realm   no war inside one realm or alliance, and no nation at war with one it fights beside
//           (PLAN 3.8, 7.188);
//   bond    a puppet's or ally's Force war on its partner, and a puppet's revolt, never refused
//           because the two fight beside each other (ADR-780, R26-B1);
//   rise    a puppet rises (`PuppetRevolt`) only at a month's start, with a voice (autonomy ≥
//           PROTEST_FROM) and loyalty under REVOLT_LOYALTY the hour before, and is then at war with
//           its old overlord; and every puppet so placed at a month's start rises, is freed or
//           ends in that hour (ROADMAP R2, ADR-807). None has more men and more income than its overlord for more than
//           OUTGROWN_MOST months on end (R513). A vassal the scenario's draw has rise (ROADMAP R521) does on its
//           own day, at any loyalty, and is then at war with its old overlord as any is (R523).
//   pile    no war the sim declares in its own hours (the AI's; God's and a player's are acts) sets over PILE_REALMS
//           realms (nations that are no puppet) against each of the declarer's (ROADMAP R82f, ADR-1042).
//           In a world with rules of war of its own (`World.warfare`, ROADMAP R526) the odds stand in its place, and the peaces are
//           looked at with them (`peaceInvariants.ts`: `cap`, `end`, `given`, `dues`, `cause`, `sea`, `odds`, `truce`, `long`), its battles, its sieges and its unions,
//           and what is shipped where it has rules for that (`shippingInvariants.ts`, R535).
//   lift    no war the sim declares in its own hours on a nation that is no land neighbour of the declarer's home (by the
//           provinces and its men, `neighbourMap`, `homeByLand`), between sides that touch nowhere by land where a man of
//           the declaring side stands (`armyLands`, ROADMAP R217), unless the declarer had,
//           at the end of the hour before, as many free men that may march to its transports as its largest group at a
//           port holds (`seaLift`; ROADMAP R139). Not a revolt's war (a `PuppetRevolt` of the two in the hour, or the
//           holder's on a nation a revolt made or revived, `RevoltSpawned`, `NationRevived`): no choice of target
//           (ROADMAP R145, ADR-1125). Nor, for `pile` and `lift`, a war the game began with (the scenario's or the seed's,
//           told in the first hour's events; ROADMAP R360).
//   mass    no massing begins with no man of its nation on its border's lands (`armyLands`, `massPoints`; ROADMAP R217:
//           89404's nation 2 began nine in ten years on a land none of its men stood on, none ever ready). Asked of the
//           hour's end and, where that says no, of the day's first hour as it opened, when the strategic AI chose: the one
//           cell of a border may be a third nation's by the hour's end (R268, critic run 94's 94003).
//   bloc    where the blocs are (`blocsOf`), at most two; once an `allianceEnd` has been applied, at most one, and none
//           led by a leader whose bloc ended; no `BlocAid` in an hour with fewer than two blocs (ROADMAP R80b, ADR-1045).
//   kept    in a war made by hand (`War.byHand`: the seed's draw at the start, and those tried here) no garrison of a nation with no war of
//           another making, nor any beside its front: once it is declared, and as a day's first hour ends, by the line the day opened with
//           (ROADMAP R539, ADR-1433).

/** The names in the lines: the tags of the scenario's nations, or the ids of a random world's (set per case). */
let tag: (n: number) => string = tagsOf('1938');
/** The start whose files the rules of war of the world's own are judged by (set per case). */
let start: OldWorld = '1848';
/** The names in the lines of a world of other tags (the historical track's, ROADMAP R62k). */
export function useTags(f: (n: number) => string): void {
  tag = f;
}
/** Whether a and b fight on one side in a war (as `beside` in the war system, kept here so the checker runs on builds before it). */
const beside = (w: World, a: number, b: number): boolean => w.wars.list.some((war) => war.sides.some((side) => side.includes(a) && side.includes(b)));

/** The members of each war, by its id. */
export function membersOf(w: World): Map<number, number[]> {
  return new Map(w.wars.list.map((war) => [war.id, [...war.sides[0], ...war.sides[1]]]));
}

/** What a day's rows and the world may show of the wars before: the lines of each `exit` broken. */
export function silentExits(w: World, before: Map<number, number[]>, overlordBefore: Int32Array | number[], events: number[]): string[] {
  const out: string[] = [];
  const nc = w.nations.cols;
  const dead = (n: number): boolean => !w.nations.has(n) || nc.living[n] !== 1;
  const named = new Set<string>();
  for (let i = 0; i < events.length; i += 6) named.add(`${events[i + 1]}:${events[i + 2]}`).add(`${events[i + 1]}:b${events[i + 3]}`);
  const has = (kind: number, n: number, asB = false): boolean => named.has(`${kind}:${asB ? 'b' : ''}${n}`);
  const now = membersOf(w);
  for (const [id, was] of before) {
    const is = now.get(id);
    if (is === undefined) {
      const told = was.some((m) => dead(m) || has(EventKind.PeaceSigned, m) || has(EventKind.PeaceSigned, m, true) || has(EventKind.WarEnded, m) || has(EventKind.WarEnded, m, true));
      if (!told) out.push(`exit: war ${id} (${was.map(tag).join(' ')}) over with no row`);
      continue;
    }
    for (const m of was) {
      if (is.includes(m) || dead(m)) continue;
      const heads = [m, overlordBefore[m] ?? 0, nc.overlord[m] ?? 0].filter((n) => n !== 0);
      if (!heads.some((h) => has(EventKind.WarLeft, h) || has(EventKind.WarEnded, h, true))) out.push(`exit: ${tag(m)} out of war ${id} with no row`);
    }
  }
  return out;
}

/** A puppet's bond, voice and loyalty, as they were the hour before. */
export interface Bonds {
  overlord: number[];
  autonomy: number[];
  loyalty: number[];
}
export const bondsOf = (w: World): Bonds => ({ overlord: Array.from(w.nations.cols.overlord), autonomy: Array.from(w.nations.cols.autonomy), loyalty: Array.from(w.nations.cols.loyalty) });

/** The lines of `rise` an hour broke: `was` the bonds before it, `events` its rows (the tick has moved on). */
export function riseBreaks(w: World, was: Bonds, events: number[]): string[] {
  const out: string[] = [];
  const nc = w.nations.cols;
  const alive = (n: number): boolean => w.nations.has(n) && nc.living[n] === 1;
  const monthStart = isMonthStart(w.startDay, w.tick - 1);
  const rose = new Set<number>();
  // The vassals the scenario's draw has rise in this hour (ADR-1411): on their own day, and out of no disloyalty.
  const drawn = new Set(w.risings?.of(w).flatMap((x) => (x.def.kind === 'vassal' && x.tick === w.tick - 1 ? [w.risings!.nation(x.def.nation)] : [])));
  for (let i = 0; i < events.length; i += 6) {
    if (events[i + 1] !== EventKind.PuppetRevolt) continue;
    const p = events[i + 2]!;
    const o = events[i + 3]!;
    rose.add(p);
    if (was.overlord[p] !== o) out.push(`rise: ${tag(p)} rose on ${tag(o)}, not its overlord`);
    if (alive(p) && alive(o) && !w.wars.atWar(p, o)) out.push(`rise: ${tag(p)} rose on ${tag(o)} and is not at war with it`);
    if (drawn.has(p)) continue;
    if (!monthStart) out.push(`rise: ${tag(p)} rose on ${tag(o)} outside a month's start`);
    if ((was.autonomy[p] ?? 0) < PROTEST_FROM) out.push(`rise: ${tag(p)} rose on ${tag(o)} with no voice (autonomy ${was.autonomy[p]})`);
    if ((was.loyalty[p] ?? 100) >= REVOLT_LOYALTY) out.push(`rise: ${tag(p)} rose on ${tag(o)} at loyalty ${was.loyalty[p]?.toFixed(1)}`);
  }
  if (!monthStart) return out;
  for (let p = 1; p < was.overlord.length; p++) {
    const o = was.overlord[p]!;
    if (o === 0 || rose.has(p) || (was.autonomy[p] ?? 0) < PROTEST_FROM || (was.loyalty[p] ?? 100) >= REVOLT_LOYALTY) continue;
    // Freed (above autonomy 90, its overlord gone), integrated, or dead in the hour: no rising owed.
    if (!alive(p) || !alive(o) || nc.overlord[p] !== o) continue;
    out.push(`rise: ${tag(p)} under ${tag(o)} at loyalty ${was.loyalty[p]!.toFixed(1)} with a voice and did not rise`);
  }
  return out;
}

/** How long a puppet may have more men under arms and more income than its overlord, month after month, in months (ROADMAP R513). */
export const OUTGROWN_MOST = 60;

/** The months on end that each bond of a world has had the puppet ahead, over the parts its run is stepped in. */
const AHEAD = new WeakMap<World, Map<string, number>>();

/** The line of `rise` of each puppet ahead of its overlord in both at one month's start more than it may be: `runs`, the months on end of each bond, kept by the caller (asked for in the first hour of a month, before its pass). */
export function outgrownBreaks(w: World, runs: Map<string, number>): string[] {
  const out: string[] = [];
  const nc = w.nations.cols;
  const men = menOf(w);
  const now = new Map<string, number>();
  w.nations.forEach((p) => {
    const o = nc.overlord[p]!;
    if (nc.living[p] !== 1 || o === 0) return;
    const key = `${p}<${o}`;
    const ahead = nc.income[p]! > nc.income[o]! && (men.get(p) ?? 0) > (men.get(o) ?? 0);
    const run = ahead ? (runs.get(key) ?? 0) + 1 : 0;
    now.set(key, run);
    if (run === OUTGROWN_MOST + 1) out.push(`rise: ${tag(p)} has had more men and income than ${tag(o)}, its overlord, for ${run} months on end`);
  });
  runs.clear();
  for (const [k, v] of now) runs.set(k, v);
  return out;
}

/** The lines of `held` and `realm` the world breaks now. */
export function worldBreaks(w: World): string[] {
  const out: string[] = [];
  const { owner, controller } = w.cells;
  const pairs = new Map<string, number>();
  for (let c = 0; c < owner.length; c++) {
    const o = owner[c]!;
    const k = controller[c]!;
    if (o === 0 || k === 0 || k === o || w.wars.atWar(o, k)) continue;
    const key = `${tag(k)} on ${tag(o)}`;
    pairs.set(key, (pairs.get(key) ?? 0) + 1);
  }
  for (const [k, v] of pairs) out.push(`held: ${k}, ${v} cells at peace`);
  for (const l of realmWars(w, tag)) out.push(`realm: ${l}`);
  for (const war of w.wars.list)
    for (const side of war.sides)
      for (const a of side) for (const b of side) if (a < b && w.wars.atWar(a, b)) out.push(`realm: ${tag(a)} and ${tag(b)} beside each other in war ${war.id} and at war`);
  return out;
}

/** The garrisons that a war made by hand calls up, as the world stands now, by id, each with the line to say of it if it does not (`kept`, R539). */
export function garrisonsDue(w: World): Map<number, string> {
  const out = new Map<number, string>();
  const hand = w.wars.list.filter((war) => war.byHand);
  if (hand.length === 0) return out;
  const { nation, x, y } = w.formations.cols;
  const { controller, w: wide, h } = w.cells;
  const near = w.atSize(BACK_CELLS);
  const elsewhere = new Set(w.wars.list.filter((war) => !war.byHand).flatMap((war) => war.sides.flat()));
  const holder = (px: number, py: number): number => (px < 0 || py < 0 || px >= wide || py >= h ? 0 : controller[py * wide + px]!);
  for (const [id, o] of w.playerOrders) {
    if (o.kind !== PlayerOrderKind.kept) continue;
    const n = nation[id]!;
    for (const war of hand) {
      const side = war.sides.findIndex((one) => one.includes(n));
      if (side < 0) continue;
      if (!elsewhere.has(n)) out.set(id, `kept: ${tag(n)} keeps a garrison in war ${war.id}, made by hand, and has no other`);
      const [cx, cy] = [Math.floor(x[id]!), Math.floor(y[id]!)];
      for (let py = cy - near; py <= cy + near && !out.has(id); py++) {
        for (let px = cx - near; px <= cx + near && !out.has(id); px++) {
          if (Math.hypot(px + 0.5 - x[id]!, py + 0.5 - y[id]!) > near || !war.sides[side]!.includes(holder(px, py))) continue;
          if (([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([ex, ey]) => war.sides[1 - side]!.includes(holder(px + ex, py + ey)))) out.set(id, `kept: ${tag(n)} keeps a garrison beside the front of war ${war.id}, made by hand`);
        }
      }
    }
  }
  return out;
}

/** The blocs the last `blocBreaks` saw: of its world, as its hour ended (R85a). */
let lastBlocs: { w: World; tick: number; size: number } | null = null;

/**
 * The lines of `bloc` the world and the hour's `events` break (R80b): the blocs as `blocsOf` gives them now. Aid is paid
 * at the month's start, before the hour's alliance pass (R85a; critic run 70, R70-B2: 1991 free, 51507, Russia's
 * alliance dissolved in the hour it paid): judged by the blocs at the hour's start, those the call of the hour before
 * saw; with no such call, by the blocs now.
 */
export function blocBreaks(w: World, events: number[]): string[] {
  const out: string[] = [];
  const blocs = blocsOf(w, strengths(w));
  const atStart = lastBlocs && lastBlocs.w === w && lastBlocs.tick === w.tick - 1 ? lastBlocs.size : blocs.size;
  lastBlocs = { w, tick: w.tick, size: blocs.size };
  const ended = w.track?.blocsEnded() ?? new Set<number>();
  if (blocs.size > (ended.size > 0 ? 1 : 2)) out.push(`bloc: ${blocs.size} blocs${ended.size > 0 ? ' after a bloc ended' : ''}`);
  for (const id of blocs) {
    const a = w.alliances.list.find((x) => x.id === id);
    if (a && ended.has(a.leader)) out.push(`bloc: alliance ${id} led by ${tag(a.leader)}, whose bloc ended, is a bloc`);
  }
  if (atStart < 2) for (let i = 0; i < events.length; i += 6) if (events[i + 1] === EventKind.BlocAid) out.push(`bloc: aid by ${tag(events[i + 2]!)} with ${atStart} bloc(s)`);
  return out;
}

/** At most this many broken lines are kept; the rest are counted. */
const MAX_LINES = 20;

/** Collects broken lines, each line once per case (the first day it breaks). */
export class Breaks {
  private readonly kept: string[] = [];
  private more = 0;
  private readonly seen = new Set<string>();
  add(where: string, found: readonly string[]): void {
    for (const l of found) {
      const kind = l.replace(/\d+/g, '#');
      if (this.seen.has(kind)) continue;
      this.seen.add(kind);
      if (this.kept.length < MAX_LINES) this.kept.push(`${where}: ${l}`);
      else this.more++;
    }
  }
  get lines(): string[] {
    return this.more > 0 ? [...this.kept, `… and ${this.more} more`] : [...this.kept];
  }
}

/** The wars declared in the hour's `events` (`WarDeclared`, attacker and defender) that set over PILE_REALMS realms against the declarer's (R82f). */
export function pileBreaks(w: World, events: number[], start: ReadonlySet<number> = new Set()): string[] {
  const out: string[] = [];
  const nc = w.nations.cols;
  const realms = (side: readonly number[]): number => side.filter((x) => nc.overlord[x] === 0).length;
  for (let i = 0; i < events.length; i += 6) {
    if (events[i + 1] !== EventKind.WarDeclared) continue;
    const [a, d] = [events[i + 2]!, events[i + 3]!];
    const war = w.wars.list.find((x) => x.sides[0][0] === a && x.sides[1][0] === d);
    if (!war || start.has(war.id)) continue;
    const [ra, rd] = [realms(war.sides[0]), realms(war.sides[1])];
    if (rd > PILE_REALMS * Math.max(1, ra)) out.push(`pile: ${tag(a)} declared on ${tag(d)}, ${ra} realms against ${rd}`);
  }
  return out;
}

/**
 * The wars declared in the hour's `events` (`WarDeclared`) on a nation that is no land neighbour of the declarer's home
 * (the strategic AI's test: `neighbourMap`, `homeByLand`), between sides that touch nowhere by land where a man of the
 * declaring side stands (`armyLands`, R217), whose declarer had,
 * by `before` (its `seaLift` at the end of the hour before), fewer free men that may march to its transports than its
 * largest group at a port holds (R139). A declarer not in `before` had no transport group at a port then. Not one of
 * `start`, the wars the game began with (ROADMAP R360), nor one whose sides lost a partner in the same hour (`bound`, who was
 * tied to whom as it opened; ROADMAP R523: Sardinia declared by the land of its vassal Venetia, which Austria annexed before the hour was out).
 */
export function liftBreaks(w: World, events: number[], before: ReadonlyMap<number, { men: number; room: number }>, start: ReadonlySet<number> = new Set(), bound: (a: number, b: number) => boolean = () => false): string[] {
  const out: string[] = [];
  const revolts = new Set<number>();
  const gone: number[] = [];
  for (let i = 0; i < events.length; i += 6) {
    const k = events[i + 1];
    if (k === EventKind.NationEliminated) gone.push(events[i + 2]!);
    if (k === EventKind.PuppetRevolt) revolts.add(events[i + 2]! * 65536 + events[i + 3]!);
    // The revolt's nation, then its holder: the holder's war of independence on it.
    else if (k === EventKind.RevoltSpawned || k === EventKind.NationRevived) revolts.add(events[i + 3]! * 65536 + events[i + 2]!);
  }
  for (let i = 0; i < events.length; i += 6) {
    if (events[i + 1] !== EventKind.WarDeclared) continue;
    const [a, d] = [events[i + 2]!, events[i + 3]!];
    if (revolts.has(a * 65536 + d) || gone.some((x) => bound(a, x) || bound(d, x))) continue;
    const war = w.wars.list.find((x) => x.sides[0][0] === a && x.sides[1][0] === d);
    if (!war || start.has(war.id) || sidesTouch(w, war.sides[0], war.sides[1], armyLands(w, war.sides[0]))) continue;
    const home = homeByLand(w, a);
    if (neighbourMap(w).get(a)?.has(d) && (home === null || home.has(d))) continue;
    const l = before.get(a) ?? { men: 0, room: 0 };
    if (l.room === 0 || l.men < l.room) out.push(`lift: ${tag(a)} declared on ${tag(d)} over the sea, ${l.men} men to lift for a room of ${l.room}`);
  }
  return out;
}

/** Whether two nations are of one realm or one alliance, as the world stands now: a war on one calls the other. */
export function boundOf(w: World): (a: number, b: number) => boolean {
  const overlord = Array.from(w.nations.cols.overlord);
  const alliance = new Map(w.alliances.list.flatMap((al) => al.members.map((m) => [m, al.id] as const)));
  const head = (n: number): number => overlord[n] || n;
  return (a, b) => head(a) === head(b) || (alliance.has(head(a)) && alliance.get(head(a)) === alliance.get(head(b)));
}

/** The `seaLift` of each living nation with a transport group at a port. */
function liftsOf(w: World): Map<number, { men: number; room: number }> {
  const out = new Map<number, { men: number; room: number }>();
  w.nations.forEach((n) => {
    if (w.nations.cols.living[n] === 1 && transportGroupsAtPort(w, n).length > 0) out.set(n, seaLift(w, n));
  });
  return out;
}

/**
 * A massing called off (`MassingCalledOff`, ROADMAP R129) in the hour's `events` whose nation is at war with its target
 * at the hour's end, or one of the two dead (R134; critic run 75, R75-N3: France's call-off on Germany and its war with
 * Germany by an alliance's call under one date; France's on Switzerland a row above Switzerland's annexation).
 */
export function massOffBreaks(w: World, events: number[]): string[] {
  const out: string[] = [];
  const nc = w.nations.cols;
  for (let i = 0; i < events.length; i += 6) {
    if (events[i + 1] !== EventKind.MassingCalledOff) continue;
    const [n, t] = [events[i + 2]!, events[i + 3]!];
    if (w.wars.atWar(n, t)) out.push(`massing: ${tag(n)}'s on ${tag(t)} called off, and at war with it at the hour's end`);
    if (nc.living[n] !== 1 || nc.living[t] !== 1) out.push(`massing: ${tag(n)}'s on ${tag(t)} called off, one of the two dead`);
  }
  return out;
}

/** The holders of the cells and the lands each nation's men stand on as a day's first hour opens (`mass`, R268). */
export interface Opening {
  controller: Uint16Array;
  lands: Map<number, Set<number>>;
}
export function openingOf(w: World): Opening {
  const lands = new Map<number, Set<number>>();
  w.nations.forEach((n) => {
    if (w.nations.cols.living[n] === 1) lands.set(n, armyLands(w, [n]));
  });
  return { controller: w.cells.controller.slice(), lands };
}

/** Whether `n` had, as the hour opened, a cell beside one of `t`'s (of four) on a land its men stood on. */
function borderAtOpening(w: World, o: Opening, n: number, t: number): boolean {
  const { w: width, h } = w.cells;
  const { controller } = o;
  const lands = o.lands.get(n);
  if (!lands) return false;
  const comp = navOf(w).grid.component;
  for (let c = 0; c < controller.length; c++) {
    if (controller[c] !== n || !lands.has(comp[c]!)) continue;
    const x = c % width;
    if ((c >= width && controller[c - width] === t) || (c < (h - 1) * width && controller[c + width] === t) || controller[x > 0 ? c - 1 : c + width - 1] === t || controller[x < width - 1 ? c + 1 : c - width + 1] === t) return true;
  }
  return false;
}

/**
 * The massings begun since `was` (each nation's `since` the hour before) whose nation has no man on its border's lands
 * (ROADMAP R217), now nor (a day's first hour) as the hour opened (`opening`, R268). Updates `was` to the world's.
 */
export function massBreaks(w: World, was: Map<number, number>, opening: Opening | null = null): string[] {
  const out: string[] = [];
  for (const [n, m] of w.massing) {
    if (was.get(n) === m.since) continue;
    if (!borderOnLands(w, n, m.target, armyLands(w, [n])) && !(opening && borderAtOpening(w, opening, n, m.target))) out.push(`mass: ${tag(n)} began a massing on ${tag(m.target)} with no man on its border's lands`);
  }
  was.clear();
  for (const [n, m] of w.massing) was.set(n, m.since);
  return out;
}

/**
 * Steps `s` by `ticks` hours, checking `exit`, `rise`, `pile`, `lift` and `mass` every hour and `held` and `realm` each day.
 * `book`: what the peaces of the run gave before, of a world with rules of war of its own; a copy begins one of its own. There its battles are checked too, every hour. `player`: who makes
 * peace at random there. `hands`: who fights its battles by hand.
 */
function stepChecked(s: Sim, ticks: number, breaks: Breaks, label: string, book = new PeaceBook(tag, start), player: RandomPeaces | null = null, hands: RandomHands | null = null): void {
  let before = membersOf(s.world);
  let bonds = bondsOf(s.world);
  // The lifts before a day's first hour, when the strategic AI declares; none known before the run's first hour.
  let lifts = new Map<number, { men: number; room: number }>();
  let bound: (a: number, b: number) => boolean = () => false;
  if (s.world.tick % 24 === 0) [lifts, bound] = [liftsOf(s.world), boundOf(s.world)];
  let opening: Opening | null = s.world.tick % 24 === 0 ? openingOf(s.world) : null;
  if (s.world.tick % 24 === 0) book.open(s.world);
  const battles = new BattleBook(tag, start);
  battles.open(s.world);
  const sieges = new SiegeBook(tag, start);
  sieges.open(s.world);
  const unions = new UnionBook(tag);
  unions.open(s.world);
  const ships = new ShippingBook(tag, start);
  ships.open(s.world);
  const arms = new ArmsBook(tag, start);
  arms.open(s.world);
  const rail = new RailBook(tag);
  rail.open(s.world);
  const footing = s.world.warfare ? new FootingBook(tag, start, s.world) : null;
  const massings = new Map<number, number>([...s.world.massing].map(([n, m]) => [n, m.since]));
  let due = s.world.tick % 24 === 0 ? garrisonsDue(s.world) : new Map<number, string>();
  // The wars the game began with (the scenario's, or those the seed drew, `randomDiplomacy`): told in the first hour's
  // events, they are no war the sim declares in its own hours (ROADMAP R360: 97003's NED on BRA, "0 men to lift").
  const first = new Set<number>(s.world.tick === 0 ? s.world.wars.list.map((x) => x.id) : []);
  s.step(ticks, (w) => {
    const where = `${label} day ${Math.floor(w.tick / 24)}`;
    breaks.add(where, silentExits(w, before, bonds.overlord, w.out.events));
    breaks.add(where, riseBreaks(w, bonds, w.out.events));
    const began = w.tick === 1 ? first : undefined;
    if (w.warfare) breaks.add(where, [...book.check(w, w.out.events, began), ...battles.check(w, w.out.events), ...sieges.check(w, w.out.events), ...unions.check(w, w.out.events), ...ships.check(w), ...arms.check(w, w.out.events), ...rail.check(w), ...(footing?.check(w) ?? [])]);
    else breaks.add(where, pileBreaks(w, w.out.events, began));
    breaks.add(where, massOffBreaks(w, w.out.events));
    if (w.massing.size > 0 || massings.size > 0) breaks.add(where, massBreaks(w, massings, opening));
    opening = null;
    if (w.tick % 24 === 1) breaks.add(where, [...liftBreaks(w, w.out.events, lifts, began, bound), ...[...due].filter(([id]) => w.playerOrders.get(id)?.kind === PlayerOrderKind.kept).map(([, line]) => line)]);
    if (w.tick % 24 === 0) {
      breaks.add(where, worldBreaks(w));
      [lifts, bound] = [liftsOf(w), boundOf(w)];
      opening = openingOf(w);
      due = garrisonsDue(w);
      book.open(w);
      if (isMonthStart(w.startDay, w.tick)) {
        const runs = AHEAD.get(w) ?? new Map<string, number>();
        AHEAD.set(w, runs);
        breaks.add(where, outgrownBreaks(w, runs));
      }
      player?.morning();
    }
    battles.open(w);
    sieges.open(w);
    unions.open(w);
    ships.open(w);
    arms.open(w);
    rail.open(w);
    footing?.open(w);
    w.out.events.length = 0;
    w.out.fires.length = 0;
    before = membersOf(w);
    bonds = bondsOf(w);
    if (hands) {
      breaks.add(where, hands.hour(w));
      // Its battle's end is looked at as it is told: an hour on the beaten have begun to rest.
      if (w.out.events.length > 0) {
        breaks.add(where, battles.check(w, w.out.events, true));
        battles.open(w);
      }
    }
  });
}

/** Runs `act` on `s`'s world and checks `exit` and `realm` on what it did. */
function actChecked(s: Sim, act: (w: World) => void, breaks: Breaks, where: string): void {
  const w = s.world;
  w.out.events.length = 0;
  const before = membersOf(w);
  const overlords = Array.from(w.nations.cols.overlord);
  act(w);
  breaks.add(where, silentExits(w, before, overlords, w.out.events));
  breaks.add(where, [...worldBreaks(w).filter((l) => l.startsWith('realm')), ...garrisonsDue(w).values()]);
  w.out.events.length = 0;
}

/** A small seeded generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Runs the puppet pass as at the first hour of the month (it acts only then). */
function puppetPassNow(w: World): void {
  const tick = w.tick;
  const day = Math.floor(tick / 24);
  let back = 0;
  while (back <= 31 && !isMonthStart(w.startDay, (day - back) * 24)) back++;
  (w as { tick: number }).tick = (day - back) * 24;
  puppetSystem(w);
  (w as { tick: number }).tick = tick;
}

/** The worlds the checkers know. */
export type CheckedWorld = '1938' | '1848' | '1805' | 'random';

export interface DiploCase {
  seed: number;
  diplomacy: 'scenario' | 'random';
  /** The 1938 world (the default), Europe in 1848 (ROADMAP R523) or in 1805 (R535), or the random world of `nations` nations (ADR-108). */
  world?: CheckedWorld;
  nations?: number;
  /** The map's size, one of the scenario's (`mapSizes`); its own when not given. */
  size?: string;
  /** The heroes new-game option (PLAN 7.184). */
  heroes?: boolean;
  days: number;
  /** The days on which the wars a player or God could declare are tried, each on a copy. */
  probeDays: number[];
  /** At most this many pairs of each kind are tried on a probe day. */
  perKind: number;
  /** A war made by hand in the run itself (`forceWar`), by two tags and the day it begins, before the first of `probeDays` (ROADMAP R539). */
  hand?: { attacker: string; defender: string; day: number };
  /** A player makes peace at random in the run itself, on terms of its own (ROADMAP R554); `told`: gets what came of it. */
  peaces?: { told?: RandomPeaces['told'] };
  /** A player fights battles by hand in the run itself, in a world with rules of war of its own (ROADMAP R560); `told`: gets what came of it. */
  battles?: { told?: RandomHands['told'] };
}

/** The world of a case in its lines, with a comma after it: nothing of 1938 at its own size. */
export function worldName(c: { world?: CheckedWorld; nations?: number; size?: string }): string {
  const { world = '1938', nations = 60, size } = c;
  const name = `${world === '1938' ? '' : world === 'random' ? `random world ${nations}` : world}${size ? ` at ${size}` : ''}`.trim();
  return name ? `${name}, ` : '';
}

/**
 * The broken lines of one run: the world stepped `days` days, checked as it goes; on each probe
 * day, on copies of that day's world, pairs who fight beside each other, bonded pairs and random
 * pairs go to war by `declareWar` and by `forceWar`, each copy then stepped a day, checked; and
 * puppets beside their overlords revolt.
 */
export function diploBreaks(c: DiploCase): string[] {
  const breaks = new Breaks();
  const scenario = c.world ?? '1938';
  tag = tagsOf(scenario);
  start = europeOf(scenario);
  const label = `${c.seed} ${worldName(c)}${c.diplomacy}${c.heroes ? ', heroes' : ''}`;
  const init = {
    scenario,
    seed: c.seed,
    assets: loadAssets(scenario, c.size),
    options: { diplomacy: c.diplomacy, ...(c.size ? { size: c.size } : {}), ...(scenario === 'random' ? { nations: c.nations ?? 60 } : {}), ...(c.heroes ? { heroes: 'on' as const } : {}) },
  };
  const s = new Sim(init);
  breaks.add(`${label} day 0`, worldBreaks(s.world));
  // The copies are loaded from the run's saves: built as the run was, for the same tables.
  const copy = new Sim(init);
  let day = 0;
  const book = new PeaceBook(tag, start);
  const player = c.peaces ? new RandomPeaces(s, rng(c.seed * 7919 + 554)) : null;
  if (c.peaces && player) c.peaces.told = player.told;
  const hands = c.battles ? new RandomHands({ tagOf: tag, ...battleTables(s.world)! }, rng(c.seed * 104_729 + 560)) : null;
  if (c.battles && hands) c.battles.told = hands.told;
  if (player) {
    book.byHand = (war) => player.offers === war;
    book.asked = (war) => (player.offers === war ? player.asked : null);
  }
  if (c.hand) {
    const { attacker, defender } = c.hand;
    day = c.hand.day;
    stepChecked(s, 24 * day, breaks, label, book, player, hands);
    const [a, b] = [attacker, defender].map((t) => s.world.nations.ids().find((n) => tag(n) === t));
    if (!a || !b) throw new Error(`no ${attacker} or no ${defender} to go to war`);
    actChecked(s, (w) => void (forceWar(w, a, b) === Refusal.None && callUp(w, w.wars.between(a, b)?.war)), breaks, `${label} day ${day}`);
    if (!s.world.wars.atWar(a, b)) throw new Error(`${attacker} may not go to war with ${defender} on day ${day}`);
  }
  for (const probe of [...c.probeDays, c.days]) {
    stepChecked(s, 24 * (probe - day), breaks, label, book, player, hands);
    day = probe;
    if (probe === c.days && !c.probeDays.includes(probe)) break;
    const bytes = s.save();
    const w = s.world;
    const nc = w.nations.cols;
    const living: number[] = [];
    w.nations.forEach((n) => {
      if (nc.living[n] === 1) living.push(n);
    });
    const next = rng(c.seed * 1000 + probe);
    const pick = <T>(xs: T[]): T[] => {
      const a = [...xs];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j]!, a[i]!];
      }
      return a.slice(0, c.perKind);
    };
    const besidePairs: [number, number][] = [];
    for (const war of w.wars.list) for (const side of war.sides) for (const a of side) for (const b of side) if (a !== b && nc.living[a] === 1 && nc.living[b] === 1) besidePairs.push([a, b]);
    const bonded: [number, number][] = [];
    for (const [a, b] of besidePairs) if (nc.overlord[a] === b || (nc.overlord[a] === 0 && nc.overlord[b] === 0 && w.alliances.allied(a, b))) bonded.push([a, b]);
    const random: [number, number][] = [];
    for (let i = 0; i < c.perKind; i++) random.push([living[Math.floor(next() * living.length)]!, living[Math.floor(next() * living.length)]!]);
    const tries: [string, number, number][] = [
      ...pick(besidePairs).map(([a, b]): [string, number, number] => ['beside', a, b]),
      ...pick(bonded).map(([a, b]): [string, number, number] => ['bonded', a, b]),
      ...random.map(([a, b]): [string, number, number] => ['random', a, b]),
    ];
    for (const [kind, a, b] of tries) {
      for (const how of ['declareWar', 'forceWar'] as const) {
        const where = `${label} day ${probe}, ${kind} ${tag(a)} ${how} on ${tag(b)}`;
        copy.load(bytes);
        let why = Refusal.None as Refusal;
        actChecked(
          copy,
          (cw) => {
            // As the commands do (`applyCommand`).
            if (how === 'declareWar') callUp(cw, declareWar(cw, a, b));
            else if ((why = forceWar(cw, a, b)) === Refusal.None) callUp(cw, cw.wars.between(a, b)?.war);
          },
          breaks,
          where,
        );
        if (how === 'forceWar' && kind === 'bonded' && why === Refusal.Beside) breaks.add(where, ['bond: refused for Beside']);
        if (how === 'forceWar' && kind === 'bonded' && why === Refusal.None && !copy.world.wars.atWar(a, b)) breaks.add(where, ['bond: declared but not at war']);
        stepChecked(copy, 24, breaks, where);
      }
    }
    // A puppet above FREE_ABOVE is released in peace, not risen (puppetSystem's first branch): no rebel to judge.
    for (const [p, o] of pick(bonded.filter(([a, b]) => nc.overlord[a] === b && nc.autonomy[a]! >= PROTEST_FROM && nc.autonomy[a]! <= FREE_ABOVE))) {
      const where = `${label} day ${probe}, ${tag(p)} revolts on ${tag(o)}`;
      copy.load(bytes);
      const cc = copy.world.nations.cols;
      for (let n = 1; n < cc.loyalty.length; n++) if (n !== p && cc.overlord[n] !== 0) cc.loyalty[n] = 100;
      cc.loyalty[p] = REVOLT_LOYALTY - 20;
      actChecked(copy, puppetPassNow, breaks, where);
      if (cc.overlord[p] === 0 && !copy.world.wars.atWar(p, o) && beside(copy.world, p, o) && whyNotWar(copy.world, p, o) === Refusal.Beside) breaks.add(where, ['bond: the rebel freed and refused for Beside']);
      stepChecked(copy, 24, breaks, where);
    }
  }
  return breaks.lines;
}
