import { forEachCellInRing } from '../../src/sim/data/ownership';
import { kmPerCell, project } from '../../src/sim/data/projection';
import type { Admin1Meta } from '../../src/shared/admin1';
import { dayOfIso } from '../../src/shared/calendar';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { isLand } from '../../src/shared/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { groundReader, OP_PROBE, reachesOnLand } from '../../src/sim/ai/operational';
import { neighbours4 } from '../../src/sim/nav/grid';
import { Sim } from '../../src/sim/sim';
import { cellDist, CONTACT_CELLS, elementIndex } from '../../src/sim/systems/elements';
import { HOME_MARCH, passageOf, waitsForFront } from '../../src/sim/systems/movement';
import { spawnPoint } from '../../src/sim/systems/production';
import { frontierOf, frontNeighbours } from '../../src/sim/systems/territory';
import { FIGHT_BAND_KM, FIGHT_OUTNUMBERED, fightDaysOf } from '../../src/sim/track';
import { BorderAct, NOWHERE, Domain, PlayerOrderKind, type World } from '../../src/sim/world';
import { advancing } from '../../src/worker/advancing';
import { matchColumns, referenceHolders, referenceOwners } from '../../tools/diag/historyMatch';
import { Breaks, bondsOf, membersOf, silentExits, useTags, worldBreaks } from './diploInvariants';
import { assets1938 } from './earth';
import { neighbourPairs } from './neighbours';
import { deltaE } from '../../src/shared/color';

// ROADMAP R62k (ADR-947): the historical track's checker, on any seed, from its start to its end.
//   skip    no timeline event passed over but by rule: one that no longer applies on that seed (a party dead or not
//           born, a war already joined or over, nothing left to do); on the scenario's own seed none at all;
//   course  no war declared and no peace made while the track runs but in an hour of a timeline event, or with a
//           party's death in that hour (the fighting's own: a capital taken, a nation's last land lost);
//   exit, realm, held  the diplomatic rules of `diploInvariants` (ADR-803) through the track, `held` save the land
//           the timeline occupies at peace (an armistice's line, a zone of occupation): its holder is then the
//           timeline's, as its maps' `occupied`.
//   colours on the scenario's own seed, at the end: every two nations that share a land border on the world's map
//           differ by END_COLOUR_DE (ΔE CIE76) in the colours drawn (`nations.color`; ROADMAP R84d, critic run 69);
//   strays  on another seed than the scenario's: on each of the timeline's maps with `occupied`, land held by another
//           than history's where history had it unchanged from the start under STRAY_BAR (ADR-968; the scenario's own
//           seed is held to it by `historyMatch1938h`).
//   stand   no land formation waits STAND_DAYS with one order at a front the timeline holds (ROADMAP R236, ADR-1163):
//           its next step onto the land of a foe it holds a front with, no stage's days open between the two. Land
//           there is taken by no one: the march goes round by its own side's, or its order ends. From whatever
//           ground it stands on, since ROADMAP R239.
//   left    no land formation stands, or waits on a march, on the ground of a foe the timeline holds its front with
//           at two days' first hours running, in whatever cells (ROADMAP R239, ADR-1166; R243, ADR-1168), outside
//           the area of a stage whose days are open between the two (`World.closed` of its own cell): the track
//           sets it down behind the line at a day's first hour, and in the hour a cell is taken under it, or takes
//           it off. Not one on a march that goes by itself, unless the two hours find it in the one place (R252c: one a
//           fight holds up), nor one the timeline keeps where it arrived for its stage. Before R243 the bar was two
//           days in one cell, and a week in any (a guest on an ally's land that the held foe took cell by cell was set
//           down each morning and overrun again the same day: a German and a Romanian on Finland's in August 1944), and
//           a stage's days anywhere passed over every formation of its two nations.
//   guest   in a fight a land formation is held as the nation it stands for where it stands (ROADMAP R243, ADR-1168,
//           `World.standsFor`: on the land of an ally in its war with that foe, that ally). One that stands for
//           another nation than its own is not found at two days' first hours running in contact with a foe's
//           formation and out of the fight, the two not held off as they stand; nor in a fight, every foe's formation
//           in its contact held off from it as they stand.
//   stage   in a stage's days (its hold lifted in its area, R66d; not one ADR-977 keeps shut) a land formation in its area
//           of a nation at war with a foe of the stage's taker, and not with the taker, is not found at two days' first
//           hours running in contact with that foe's formation and out of the fight (ROADMAP R245, ADR-1174): the
//           taker's own, its allies in its war, and a nation that fights that foe in a war of its own. The stages, their
//           areas and whether one is shut are worked out here, apart from the track's; a foe's formation is taken for the
//           nation it stands for where it stands (R252a). Before R243 the Americans beside the British in the days of
//           France's stage of September 1944 stood so; before R245 the rule let in the taker's side of one war's record
//           alone.
//   arrows  no land formation is drawn advancing (the worker's `advancing`, `FormationFlag.advancing`: a bold arrow) onto
//           a cell that no holder beside it on its side may take, the timeline holding it (ROADMAP R244a, ADR-1171): as
//           the territory system takes a cell, for the holder of a cell beside it (`frontNeighbours`) at war with the
//           cell's holder and not held off from it there (`World.closed`), the formation's men counted for that
//           holder (its own nation, or one it fights beside, `Wars.together`); where no cell of its side touches the
//           one it presses on, asked of the holder of the cell its route comes to it from where that holder is of its
//           side (ROADMAP R244c, ADR-1172: a route that comes to it corner-wise), else of its own nation (R235: on the
//           foe's land, a landing). Before R244a the worker asked its own nation alone: South Africa's divisions on the
//           Sudan's land pressed on Italy's cells under bold arrows for months; before R244c, so did a march corner-wise
//           (Finland's divisions on German-held ground before the Soviet Union's in August 1944).
//   boats   no formation that is at sea in the hour a `withdraw` takes its nation's army out of a land, or goes aboard in
//           it (ROADMAP R253a), comes ashore from that voyage on that land (ROADMAP R246c, ADR-1178), read from
//           the landings (`FormationLanded`), its ring's land worked out here. Before R246c the American divisions bound
//           for Mindanao on 6 May 1942 landed on it after Corregidor had surrendered, and held a third of its stage's land
//           (251 of 785 cells) on 1 August 1942.
//   coasts  no formation comes ashore from its boats (`FormationLanded`) on a foe's cell that the timeline holds its nation
//           off from (ROADMAP R252b, ADR-1185): its holder read before the hour, the hold from the timeline's events
//           (`holdBetween`); but for the taker's side on the land of an open stage (its ring, an owner it names), and in
//           an hour of a timeline event. Before R252b, on seven seeds of sixteen, the ferries to France of 1940 landed
//           at Le Havre a week and more after Britain's front with Germany was frozen.
//   home    no land formation is sent home (`FormationSentHome`), or set on a march home (`HOME_MARCH`, read in a day's
//           first hour), from the ground of a nation that is at war with a foe of its own nation's, the two not at war
//           (ROADMAP R247, ADR-1179): read from the war records, whatever the sim makes of sides. Before R247 the
//           American army of France was sent home so in September 1944, and Americans from Italy and Morocco.
//   taken   no land a stage of a war has given its taker (an `occupy`, a `transfer` with a ring: the land of its ring the
//           taker holds in the hour it is applied) is found at a day's first hour in the hands of a nation of that war's
//           other side whose front with the taker the timeline holds (ROADMAP R248a, ADR-1182): between stages a held
//           front moves by the timeline alone, so it was lost again before the hold. Off it: what the timeline's own
//           events give another since; the days of a stage of the holder's side, in its area. Before R248a the British
//           and the Americans had back Borneo, Burma and Hong Kong by the hold of 22 July 1942, and to 1945 from it.
//   ships   no land formation goes aboard for its own side's land (`FormationEmbarked`, its target not a foe's: no landing)
//           while the timeline leaves its nation no front to be brought to (ROADMAP R253, ADR-1184): a cell of its own
//           beside a foe its front with is not frozen; or, with no cell of its own beside a foe, an ally's beside a foe of
//           both that the timeline does not hold the ally off from (nor by the one hold that is the nation's too, not a
//           frozen one), the nation's own front with that foe not frozen. The holds, and which of them freeze a war in
//           progress, are read here from the timeline's events, apart from the track's. Before R253 the Americans were
//           shipped to the Raj's frozen front in Burma, to Australia's in New Guinea and to their own.
//   raises  no land formation is raised (`FormationSpawned`) off its nation's home but for such a front, or for one of its
//           own that is frozen, which the place reaches by land and lies nearer than home (R253). Before R253 the British
//           were raised at Gibraltar for every held front of Europe, Asia and Africa.
//   strangers  a land formation on ground foreign to it (its holder of another realm, not at war with it, of no side of a war
//           with it, with no foe of both: read from the war records) is fed there and on its march home, and goes home at once
//           (ROADMAP R251, ADR-1188). Out of a fight, not on a retreat, with no order of the timeline's, its nation with a home
//           (`spawnPoint`), it is not found so at two days' first hours running but on its march home (`HOME_MARCH`), on a walk
//           back (`HOME_BACK`) or on a march that leads to its own land or its side's; nor on its way at HOMEWARD_DAYS days'
//           first hours running. And with a home or none it is not found at supply 0 at two. Before R251 the armies of a peace,
//           a birth or a transfer walked home unfed (the Americans of Germany lost 11 to 56 % of their men from 8 May to 15
//           June 1945 on five seeds of six), however far: the French army of Korea walked home from China for months.
//           Nor is one found at supply 0 at two on ground of its own realm, its nation in no war (R256, ADR-1202: the
//           Soviet divisions of Austria, 1947).
//   orders  no order of the operational AI's (`askMove`, read by `OP_PROBE.ask`) is onto the land of a foe whose front with
//           the formation's nation the timeline holds (ROADMAP R257a, ADR-1189): the holds read here from the timeline's
//           events (`holdBetween`), outside the days of a stage of either's side (`stagesDue`). Before R257a the planner
//           aimed its attacks there and 89 of 100 Soviet orders of January 1944 were refused, each formation standing where
//           the last stage had left it.
//   pocket  no nation has more than POCKET_MANY land formations at once that have stood unfed POCKET_DAYS days' first hours
//           running, in no fight and off any march, on its side's ground, while a front of its is frozen (`World.frozenFront`;
//           ROADMAP R260b, ADR-1190). Before R260 17 to 60 of one nation did, in the pockets the Soviet stages left behind
//           (four seeds); on the code of R260 at most 4 (six seeds to 1991: Japan's, west of the Dongting lake in 1944).
//   saved   the replay saved, loaded and played on is the one played on (ROADMAP R252a, ADR-1186): every SAVED_EVERY days
//           (SAVED_LATER from 1950) a save is taken, and SAVED_DAYS later a world loaded from it and played as far has this
//           one's hash. Before R252a 41 of 288 pairs of 15 days from the yearly starts had another (the own seed): what the
//           planner keeps of the fronts from tick to tick was as it was before a hold began or ended. Not with `meddle`,
//           which the world loaded does not have.

/** How often a save is taken (days), from 1950 on, and how long it is played on (`saved`, R252a). */
export const SAVED_EVERY = 120;
export const SAVED_LATER = 720;
export const SAVED_DAYS = 5;
/** The days' first hours running at which a formation may be found on its way home over foreign ground (`strangers`, R251). */
export const HOMEWARD_DAYS = 150;
/** The days' first hours running a formation stands unfed before it counts, and how many of a nation's may at once (`pocket`, R260b). */
export const POCKET_DAYS = 30;
export const POCKET_MANY = 6;
/** The least ΔE of two land neighbours' colours on the world's map at the track's end (R84d; the critic's bar). */
export const END_COLOUR_DE = 30;

/** The share of land held astray at a map's date (`MatchColumns.strayShare`) a seed is held to (ADR-968). */
export const STRAY_BAR = 0.01;
/** The days a march may wait at a front the timeline holds, its order the same, before it is one that stands (R236). */
export const STAND_DAYS = 7;
/**
 * A place the timeline gives a nation by a date, read at noon on the scenario's own seed: [date, holder, lon, lat]. R84j
 * (critic run 69: Kuwait still Kuwait's on 3 August 1990, overrun in two days): Kuwait City Iraq's on 3 August.
 */
export const HELD_BY: readonly [string, string, number, number][] = [['1990-08-03', 'IRQ', 47.98, 29.37]];

const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
/** The refusals of an event that no longer applies on a seed (`TrackSkipped`'s why). */
export const BY_RULE: ReadonlySet<number> = new Set([Refusal.DeadNation, Refusal.NoNation, Refusal.AtWar, Refusal.NoEffect, Refusal.Alive]);
const COURSE_KINDS: ReadonlySet<number> = new Set([EventKind.WarDeclared, EventKind.PeaceSigned, EventKind.WarEnded]);
const DEATH_KINDS: ReadonlySet<number> = new Set([EventKind.NationEliminated, EventKind.NationAnnexed, EventKind.NationCollapsed]);

export interface TrackRun {
  /** The broken lines, each kind once (its first hour). */
  lines: string[];
  /** Each event passed over: [its number from 1, why]. */
  skipped: [number, number][];
  /** The hour the track ended (or the last stepped). */
  end: number;
  sim: Sim;
  /**
   * The alliances the track hands over, each its leader's tag to its members' tags, sorted: read before the hour that
   * ends it, since the free AI's first day runs in that hour (R71b, ADR-993: on 31 December 1975 it made India a
   * member of NATO). Empty when the run stops before the end.
   */
  handover: Map<string, string[]>;
}

/**
 * The marches that have waited STAND_DAYS today with one order at a front the timeline holds (`stand`, R236): asked
 * once a day, the days of each counted in `days` (by formation: its order's target, the days so far).
 */
function standing(w: World, days: Map<number, { target: number; n: number }>): string[] {
  const c = w.formations.cols;
  const out: string[] = [];
  const waiting = new Set<number>();
  w.formations.forEach((f) => {
    if (!waitsForFront(w, f)) return;
    const nation = c.nation[f]!;
    const path = w.paths.get(f)!;
    const to = path[c.pathStep[f]! + 1]!;
    const holder = w.cells.controller[to]!;
    // As it stands (R265b): on an ally's land that ally's front, held or free.
    if (!w.closed(nation, path[c.pathStep[f]!]!, holder, to, BorderAct.plan)) return;
    waiting.add(f);
    const d = days.get(f);
    const n = d && d.target === c.targetCell[f] ? d.n + 1 : 1;
    days.set(f, { target: c.targetCell[f]!, n });
    if (n === STAND_DAYS) out.push(`stand: a formation of ${tag(nation)} has waited ${STAND_DAYS} days with one order at the front the timeline holds against ${tag(holder)}`);
  });
  for (const f of [...days.keys()]) if (!waiting.has(f)) days.delete(f);
  return out;
}

/**
 * A formation found on a held foe's ground (`left`): whose ground, its place, whether it was on a march that does not wait;
 * whether it has left that ground since.
 */
interface Found {
  holder: number;
  place: number;
  goes: boolean;
  off: boolean;
}

/**
 * The land formations found on a held foe's ground at this day's first hour (`left`, R239), no stage's days open between
 * the two; asked once a day, those seen kept in `seen` (by formation: the holder of its ground, its place, whether it was
 * on a march that does not wait). One read may find a formation there: the track's own look comes in the tick after it.
 * Two running may not: standing, or waiting on a march, in whatever cells (the look did not take it, or it was set down
 * and overrun again, R243); and whatever its order, in the one place (R252c: a march that gets no further in a day goes
 * nowhere, whatever holds it up. Before, such were passed over here as in the rule itself, and one in a fight stood five
 * days on Germany's ground. By the place, not the cell (R252a): a retreat that ends in the cell has gone on in it), not
 * having left that ground between (`off`, R257: a march between two cells of its own nation's over a corner of Finland's,
 * turned round and back over the corner a day later to the hour, was in the one place at both).
 */
function leftBehind(w: World, seen: Map<number, Found>): string[] {
  const c = w.formations.cols;
  const W = w.cells.w;
  const out: string[] = [];
  const now = new Map<number, Found>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const nation = c.nation[f]!;
    const cell = Math.floor(c.y[f]!) * W + ((Math.floor(c.x[f]!) % W) + W) % W;
    const holder = w.cells.controller[cell]!;
    // Held off where it stands (`World.closed` of its own cell): a stage's days lift the hold in the stage's area alone.
    if (holder === 0 || holder === nation || !w.wars.atWar(nation, holder) || !w.closed(nation, cell, holder, cell, BorderAct.stand)) return;
    if (w.playerOrders.get(f)?.kind === PlayerOrderKind.kept) return;
    // A beaten one is under way to the end of its retreat, its steps done or not.
    const goes = c.retreat[f]! > 0 || (c.moving[f] === 1 && !waitsForFront(w, f));
    const place = c.y[f]! * W + c.x[f]!;
    const was = seen.get(f);
    now.set(f, { holder, place, goes, off: false });
    if (was?.holder === holder && ((was.place === place && !was.off) || (!goes && !was.goes))) out.push(`left: a formation of ${tag(nation)} is found a second day on the ground of ${tag(holder)}, whose front the timeline holds`);
  });
  seen.clear();
  for (const [f, found] of now) seen.set(f, found);
  return out;
}

/** Notes those of `seen` that have left the ground they were found on (`left`), asked every hour. */
function leftIt(w: World, seen: ReadonlyMap<number, Found>): void {
  const c = w.formations.cols;
  for (const [f, found] of seen) if (!w.formations.has(f) || w.cells.controller[Math.floor(c.y[f]!) * w.cells.w + (((Math.floor(c.x[f]!) % w.cells.w) + w.cells.w) % w.cells.w)] !== found.holder) found.off = true;
}

/**
 * Every two land formations in contact whose nations are at war (the lower id first) with the cells they stand in, as
 * `findBattles` takes them: with men, not aboard, not on the retreat.
 */
function inContact(w: World, visit: (a: number, b: number, ca: number, cb: number) => void): void {
  const c = w.formations.cols;
  const W = w.cells.w;
  const idx = elementIndex(w);
  const contact = w.atSize(CONTACT_CELLS);
  const side = Math.max(1, Math.ceil(contact));
  const bw = Math.ceil(W / side);
  const fighting = w.wars.nations();
  const cellOf = (f: number): number => Math.floor(c.y[f]!) * W + ((Math.floor(c.x[f]!) % W) + W) % W;
  const fighters: number[] = [];
  const buckets = new Map<number, number[]>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f) || c.retreat[f]! > 0 || !idx.has(f) || !fighting.has(c.nation[f]!)) return;
    fighters.push(f);
    const k = Math.floor(c.y[f]! / side) * bw + Math.floor(cellOf(f) % W / side);
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = []));
    b.push(f);
  });
  for (const a of fighters) {
    const bx = Math.floor(cellOf(a) % W / side);
    const by = Math.floor(c.y[a]! / side);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const b of buckets.get((by + dy) * bw + ((bx + dx + bw) % bw)) ?? []) {
          if (b <= a || !w.wars.atWar(c.nation[a]!, c.nation[b]!) || cellDist(w, c.x[a]!, c.y[a]!, c.x[b]!, c.y[b]!) > contact) continue;
          visit(a, b, cellOf(a), cellOf(b));
        }
      }
    }
  }
}

/**
 * The land formations that are not held as the nation they stand for (`guest`, R243), at this day's first hour: each
 * that stands for another nation than its own against a foe's formation in its contact (`World.standsFor`), and is
 * out of the fight though one such pair is not held off as the two stand (`World.closed`), or in a fight though
 * every one is. Asked once a day, those found kept in `seen` (by formation: which of the two). One read may find a
 * formation so (the hour's ground was taken, or its foe fell, after the hour's fight); two running may not.
 */
function guests(w: World, seen: Map<number, string>): string[] {
  const c = w.formations.cols;
  // By formation off its own land: whether it stands for another nation against a foe in contact, and whether a pair
  // of its contact is not held off as the two stand.
  const guest = new Map<number, number>();
  const open = new Set<number>();
  inContact(w, (a, b, ca, cb) => {
    const [ma, mb] = [c.nation[a]!, c.nation[b]!];
    if (w.cells.controller[ca] === ma && w.cells.controller[cb] === mb) return;
    if (!w.closed(ma, ca, mb, cb, BorderAct.fight)) {
      open.add(a);
      open.add(b);
    }
    const sa = w.standsFor(ma, ca, mb);
    const sb = w.standsFor(mb, cb, ma);
    if (sa !== ma && !guest.has(a)) guest.set(a, sa * 65536 + mb);
    if (sb !== mb && !guest.has(b)) guest.set(b, sb * 65536 + ma);
  });
  const out: string[] = [];
  const now = new Map<number, string>();
  for (const [f, key] of guest) {
    const fights = c.engaged[f] === 1;
    const kind = open.has(f) && !fights ? 'idle' : !open.has(f) && fights ? 'fights' : '';
    if (kind === '') continue;
    now.set(f, kind);
    if (seen.get(f) !== kind) continue;
    const [host, foe] = [Math.floor(key / 65536), key % 65536];
    out.push(
      kind === 'idle'
        ? `guest: a formation of ${tag(c.nation[f]!)} of the front of ${tag(host)} stands a second day in contact with ${tag(foe)}'s, out of the fight, the two not held off there`
        : `guest: a formation of ${tag(c.nation[f]!)} of the front of ${tag(host)} is a second day in a fight, every foe in its contact held off from it there (${tag(foe)}'s)`,
    );
  }
  seen.clear();
  for (const [f, kind] of now) seen.set(f, kind);
  return out;
}

/**
 * The stages whose days are running at this hour and that are open (`stage`, R245): each by its number, its taker and its
 * area. Worked out from the timeline and the armies, apart from the track's own (`openStages`): an `occupy` or a
 * `transfer` with a ring not yet applied, within its window of fighting; its area its ring's box grown by FIGHT_BAND_KM;
 * shut while the taker's side has under FIGHT_OUTNUMBERED of its foes' men on land in it (ADR-977).
 */
function stagesOpen(w: World): StageArea[] {
  const W = w.cells.w;
  const c = w.formations.cols;
  return stagesDue(w).filter(({ by, inArea }) => {
    let [mine, theirs] = [0, 0];
    w.formations.forEach((f) => {
      if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
      const n = c.nation[f]!;
      const its = n === by || inOneWar(w, n, by);
      if ((!its && !w.wars.atWar(n, by)) || !inArea(Math.floor(c.y[f]!) * W + ((Math.floor(c.x[f]!) % W) + W) % W)) return;
      if (its) mine += c.strength[f]!;
      else theirs += c.strength[f]!;
    });
    return mine >= theirs * FIGHT_OUTNUMBERED;
  });
}

/** A stage in its days: its event's number, its taker, its area. */
interface StageArea {
  i: number;
  by: number;
  inArea: (cell: number) => boolean;
}

/** The stages whose days are running at this hour, open or shut. */
function stagesDue(w: World): StageArea[] {
  const t = w.track!;
  const { w: W, h: H } = w.cells;
  const band = FIGHT_BAND_KM / kmPerCell(W);
  const out: StageArea[] = [];
  for (let i = t.next; i < t.events.length; i++) {
    const e = t.events[i]!;
    if ((e.kind !== 'occupy' && e.kind !== 'transfer') || !e.ring || t.ticks[i]! - w.tick > fightDaysOf(e) * 24) continue;
    const by = TAGS_1938H.indexOf(e.kind === 'occupy' ? e.by : e.to) + 1;
    const us = e.ring.map(([lon, lat]) => project(lon, lat));
    const [x0, x1] = [Math.min(...us.map((p) => p[0])) * W - band, Math.max(...us.map((p) => p[0])) * W + band];
    const [y0, y1] = [Math.min(...us.map((p) => p[1])) * H - band, Math.max(...us.map((p) => p[1])) * H + band];
    const inArea = (cell: number): boolean => {
      const [x, y] = [(cell % W) + 0.5, Math.floor(cell / W) + 0.5];
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    };
    out.push({ i, by, inArea });
  }
  return out;
}

/**
 * The land formations a stage's days leave out of its fight (`stage`, R245), at this day's first hour: in the area of an
 * open stage, in contact with a formation there of a nation at war with the stage's taker, their own nation not at war
 * with the taker, and in no fight. A foe's formation is asked for the nation it stands for where it stands (R243, R252a:
 * a German division on the Social Republic's land, in the area of a Soviet stage of January 1945, is of the Italian front,
 * the republic not at war with the Soviet Union). Asked once a day, those found kept in `seen` (the formation and the
 * stage). One read may find a formation so (its stage's days begin in this hour, or its foe came up after the hour's
 * fight); two running may not.
 */
function leftOut(w: World, seen: Set<number>): string[] {
  const c = w.formations.cols;
  const out: string[] = [];
  const now = new Set<number>();
  const stages = stagesOpen(w);
  if (stages.length > 0) {
    inContact(w, (a, b, ca, cb) => {
      for (const s of stages) {
        if (!s.inArea(ca) || !s.inArea(cb)) continue;
        for (const [f, g, cg] of [[a, b, cb], [b, a, ca]] as const) {
          const n = c.nation[f]!;
          const foe = w.standsFor(c.nation[g]!, cg, n);
          const key = f * 65536 + s.i;
          if (!w.wars.atWar(foe, s.by) || w.wars.atWar(n, s.by) || c.engaged[f] === 1 || now.has(key)) continue;
          now.add(key);
          if (seen.has(key)) out.push(`stage: a formation of ${tag(n)} stands a second day in contact with ${tag(foe)}'s, in the area and the days of ${tag(s.by)}'s stage, out of the fight`);
        }
      }
    });
  }
  seen.clear();
  for (const key of now) seen.add(key);
  return out;
}

/**
 * The land formations drawn advancing onto a cell no holder beside it on their side may take (`arrows`, R244a; with
 * none beside it, the holder of the cell its route comes to it from, R244c), at this day's first hour: each march the
 * worker calls an advance (`advancing`, of every formation on the march), and the cell it presses on asked as the
 * territory system takes a cell, apart from the worker's own question (the cell come from found in the route from the
 * march's step on). A bold arrow is drawn from the flag of every snapshot, so one read is a break.
 */
function boldArrows(w: World): string[] {
  const c = w.formations.cols;
  const ctl = w.cells.controller;
  const ids: number[] = [];
  w.formations.forEach((f) => {
    if (c.moving[f] === 1) ids.push(f);
  });
  const out: string[] = [];
  const nb: number[] = [];
  for (const [f, pressed] of advancing(w, ids, kmPerCell(w.cells.w))) {
    const n = c.nation[f]!;
    const path = w.paths.get(f)!;
    // Over a foe's land already and on to its side's or nobody's: asked of the cell it has come to (R252b: before, of the
    // next, no foe's: a Romanian's in Karelia in August 1944, from Finland's land to the Soviet Union's).
    const cell = w.wars.atWar(n, ctl[pressed]!) ? pressed : path[c.pathStep[f]!]!;
    const d = ctl[cell]!;
    // The holders beside the cell that the formation's men count for, at war with its holder (`territorySystem`).
    let side = false;
    let open = false;
    for (const a of frontNeighbours(w, cell, nb)) {
      const an = ctl[a]!;
      if (an === 0 || !w.wars.atWar(an, d) || (an !== n && !w.wars.together(n, an, d))) continue;
      side = true;
      if (!w.closed(an, NOWHERE, d, cell, BorderAct.take)) open = true;
    }
    // None of them (R244c): the holder of the cell its route comes to it from, where of its side (a march corner-wise
    // from a host's land); else its own nation (on the foe's land, a landing; the cell it stands on, come from none).
    let by = n;
    if (!side) {
      let k = -1;
      for (let i = c.pathStep[f]! + 1; i < path.length && k < 0; i++) if (path[i] === cell) k = i;
      const p = k > 0 ? ctl[path[k - 1]!]! : 0;
      if (p !== 0 && p !== n && w.wars.atWar(p, d) && w.wars.together(n, p, d)) by = p;
    }
    if (side ? !open : w.closed(by, NOWHERE, d, cell, BorderAct.take))
      out.push(`arrows: a formation of ${tag(n)} is drawn advancing onto a cell of ${tag(d)} that no holder beside it on its side, or with none the holder of the cell it comes from, may take, the timeline holding it`);
  }
  return out;
}

/** A withdraw a formation was at sea in the hour of (`boats`, R246c): the event's number, and the land of its ring. */
interface Left {
  i: number;
  land: ReadonlySet<number>;
}

/**
 * The formations at sea of each nation that a `withdraw` of the timeline's events from number `from` to before `to` takes
 * out of a land, noted in `seen`: before the hour of those events, and after it those that went aboard in it (R253a).
 */
function atSea(w: World, seen: Map<number, Left[]>, from: number, to: number): void {
  for (let i = from; i < to; i++) {
    const e = w.track!.events[i]!;
    if (e.kind !== 'withdraw') continue;
    const n = TAGS_1938H.indexOf(e.nation) + 1;
    const land = new Set<number>();
    for (const f of w.embarked.keys()) {
      if (w.formations.cols.nation[f] !== n) continue;
      if (land.size === 0) {
        forEachCellInRing(e.ring, w.cells.w, w.cells.h, (c) => {
          if (isLand(w.cells.terrain[c]!)) land.add(c);
        });
      }
      const l = seen.get(f) ?? [];
      if (!l.some((x) => x.i === i)) l.push({ i, land });
      seen.set(f, l);
    }
  }
}

/** After an hour: those of `seen` that came ashore in it on the land they were to leave (`ev`: the hour's events); those off the sea are out of it. */
function landedOnIt(w: World, seen: Map<number, Left[]>, ev: ArrayLike<number>): string[] {
  const out: string[] = [];
  for (let k = 0; k < ev.length; k += 6) {
    if (ev[k + 1] !== EventKind.FormationLanded) continue;
    const cell = Math.floor(ev[k + 5]!) * w.cells.w + Math.floor(ev[k + 4]!);
    for (const { i, land } of seen.get(ev[k + 2]!) ?? []) {
      const e = w.track!.events[i]!;
      if (land.has(cell)) out.push(`boats: a formation of ${tag(ev[k + 3]!)} at sea in the hour of event ${i + 1} (${e.date}${e.note ? `, ${e.note}` : ''}) comes ashore on the land it was withdrawn from`);
    }
    seen.delete(ev[k + 2]!);
  }
  for (const f of [...seen.keys()]) if (!w.embarked.has(f)) seen.delete(f);
  return out;
}

/** The cell each formation at sea is to land at, and its holder (`coasts`, R252b): read before an hour. */
function boundFor(w: World): Map<number, { land: number; holder: number }> {
  const out = new Map<number, { land: number; holder: number }>();
  for (const [f, e] of w.embarked) if (e.land >= 0) out.set(f, { land: e.land, holder: w.cells.controller[e.land]! });
  return out;
}

/**
 * Those that came ashore in an hour of no timeline event (`ev`: its events; `was`: `boundFor` before it) on a foe's cell that
 * a hold of the timeline's keeps their nation off, in the days of no stage of their side's whose land it is (`coasts`, R252b).
 */
function landedOnShut(w: World, was: Map<number, { land: number; holder: number }>, ev: ArrayLike<number>): string[] {
  const out: string[] = [];
  for (let k = 0; k < ev.length; k += 6) {
    if (ev[k + 1] !== EventKind.FormationLanded) continue;
    const n = ev[k + 3]!;
    const cell = Math.floor(ev[k + 5]!) * w.cells.w + Math.floor(ev[k + 4]!);
    const b = was.get(ev[k + 2]!);
    if (b?.land !== cell || b.holder === 0 || !w.wars.atWar(n, b.holder)) continue;
    const hold = holdBetween(w, n, b.holder);
    if (hold.i < 0) continue;
    const open = stagesOpen(w).some(({ i, by }) => {
      const e = w.track!.events[i]!;
      if ((e.kind !== 'occupy' && e.kind !== 'transfer') || !e.ring || (by !== n && !inOneWar(w, n, by)) || !w.wars.atWar(b.holder, by)) return false;
      if (!(e.kind === 'occupy' ? e.of : e.from).includes(tag(w.cells.owner[cell]!))) return false;
      let its = false;
      forEachCellInRing(e.ring, w.cells.w, w.cells.h, (c) => {
        if (c === cell) its = true;
      });
      return its;
    });
    if (open) continue;
    const h = w.track!.events[hold.i]!;
    out.push(`coasts: a formation of ${tag(n)} comes ashore on ${tag(b.holder)}'s coast, held off from it by the hold of ${h.date}${h.note ? ` (${h.note})` : ''}`);
  }
  return out;
}

/**
 * Whether two nations are on one side of one war, by its records, and not at war: a stage's taker's side (R66d). A war
 * fought beside another (R247) makes none.
 */
function inOneWar(w: World, a: number, b: number): boolean {
  return !w.wars.atWar(a, b) && w.wars.list.some((x) => x.sides.some((s) => s.includes(a) && s.includes(b)));
}

/** A nation both `a` and `b`, not at war, are at war with, by the records (0: none). */
function foeOfBoth(w: World, a: number, b: number): number {
  const foes = (n: number): number[] => w.wars.list.flatMap((x) => x.sides.flatMap((s, k) => (s.includes(n) ? x.sides[1 - k]! : [])));
  const of = foes(a);
  if (of.includes(b)) return 0;
  const its = new Set(foes(b));
  return of.find((d) => its.has(d)) ?? 0;
}

/**
 * The land formations sent home in this hour (`ev`), and in a day's first hour those newly on a march home (`marching`: those
 * on one before), from the ground of a nation with a foe of their own (`home`, R247).
 */
function sentHome(w: World, ev: ArrayLike<number>, marching: Set<number>): string[] {
  const out: string[] = [];
  const c = w.formations.cols;
  const at = (x: number, y: number): number => w.cells.controller[Math.floor(y) * w.cells.w + (((Math.floor(x) % w.cells.w) + w.cells.w) % w.cells.w)]!;
  const check = (n: number, holder: number, how: string): void => {
    if (holder === 0 || holder === n) return;
    const d = foeOfBoth(w, n, holder);
    if (d !== 0) out.push(`home: a formation of ${tag(n)} ${how} from ${tag(holder)}'s ground, both at war with ${tag(d)}`);
  };
  for (let k = 0; k < ev.length; k += 6) if (ev[k + 1] === EventKind.FormationSentHome) check(ev[k + 3]!, at(ev[k + 4]!, ev[k + 5]!), 'is sent home');
  if (w.tick % 24 === 1) {
    const now = new Set<number>();
    w.formations.forEach((f) => {
      if (c.home[f] !== HOME_MARCH) return;
      now.add(f);
      if (!marching.has(f)) check(c.nation[f]!, at(c.x[f]!, c.y[f]!), 'marches home');
    });
    marching.clear();
    for (const f of now) marching.add(f);
  }
  return out;
}

/** A formation found on foreign ground or on its march home (`strangers`, R251): its nation, and the days' first hours running. */
interface Stranger {
  nation: number;
  /** On foreign ground or on its march home, out of a fight. */
  days: number;
  /** At supply 0 besides. */
  dry: number;
  /** On foreign ground with no march home. */
  idle: number;
}

/**
 * The land formations on ground foreign to them that are unfed, or do not go home, or never come there (`strangers`, R251),
 * at this day's first hour, those found kept in `seen`.
 */
function strangers(w: World, seen: Map<number, Stranger>): string[] {
  const c = w.formations.cols;
  const W = w.cells.w;
  const lord = w.nations.cols.overlord;
  const realm = (n: number): number => lord[n] || n;
  const asked = new Map<number, boolean>();
  const foreign = (n: number, h: number): boolean => {
    if (h === 0 || h === n || realm(h) === realm(n)) return false;
    const key = n * 65536 + h;
    const now = asked.get(key) ?? (!w.wars.atWar(n, h) && !inOneWar(w, n, h) && foeOfBoth(w, n, h) === 0);
    asked.set(key, now);
    return now;
  };
  const atWar = new Set<number>(w.wars.list.flatMap((x) => [...x.sides[0], ...x.sides[1]]));
  const homes = new Map<number, boolean>();
  const homeOf = (n: number): boolean => {
    const now = homes.get(n) ?? spawnPoint(w, n) !== null;
    homes.set(n, now);
    return now;
  };
  const out: string[] = [];
  const now = new Map<number, Stranger>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f) || c.engaged[f] === 1) return;
    const n = c.nation[f]!;
    const march = c.home[f] === HOME_MARCH;
    // On a march the cell of its path: its place may be over a cell beside it.
    const onPath = c.moving[f] === 1 ? w.paths.get(f)?.[c.pathStep[f]!] : undefined;
    const holder = w.cells.controller[onPath ?? Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W)]!;
    const on = foreign(n, holder);
    // (A march home that a war has caught on a foe's ground walks out of it, unfed: ADR-222.)
    const rest = !on && holder !== 0 && realm(holder) === realm(n) && !atWar.has(n);
    if (!on && !rest && (!march || w.wars.atWar(n, holder))) return;
    const was = seen.get(f);
    const s: Stranger = was?.nation === n ? was : { nation: n, days: 0, dry: 0, idle: 0 };
    s.days = rest && !march ? 0 : s.days + 1;
    s.dry = c.supply[f] === 0 ? s.dry + 1 : 0;
    // A march that leads off that ground, to its own or its side's, is its way home.
    // So is one whose next step is (R257d, R275): an Italian division of seed 5 an hour from Italy's ground, bound over it for France.
    const onto = c.moving[f] === 1 ? (w.cells.controller[w.paths.get(f)?.[c.pathStep[f]! + 1] ?? -1] ?? 0) : 0;
    const off = c.moving[f] === 1 && (c.home[f] !== 0 || !foreign(n, w.cells.controller[c.targetCell[f]!]!) || (onto !== 0 && !foreign(n, onto) && !w.wars.atWar(n, onto)));
    s.idle = on && !off && c.retreat[f] === 0 && !w.playerOrders.has(f) && homeOf(n) ? s.idle + 1 : 0;
    now.set(f, s);
    if (s.dry === 2 && rest) out.push(`strangers: a formation of ${tag(n)}, in no war, is unfed on ${tag(holder)}'s ground`);
    else if (s.dry === 2) out.push(`strangers: a formation of ${tag(n)} is unfed on ${tag(holder)}'s ground, foreign to it${march ? ', on its march home' : ''}`);
    if (s.idle === 2) out.push(`strangers: a formation of ${tag(n)} on ${tag(holder)}'s ground, foreign to it, does not go home`);
    if (s.days === HOMEWARD_DAYS && homeOf(n)) out.push(`strangers: a formation of ${tag(n)} on ${tag(holder)}'s ground has been ${HOMEWARD_DAYS} days on its way home`);
  });
  seen.clear();
  for (const [f, s] of now) seen.set(f, s);
  return out;
}

/**
 * The nations with more than POCKET_MANY land formations unfed POCKET_DAYS days' first hours running (`pocket`, R260b), those
 * found unfed kept in `dry` (by formation: its nation, the days).
 */
function pockets(w: World, dry: Map<number, { nation: number; days: number }>): string[] {
  const c = w.formations.cols;
  const W = w.cells.w;
  const frozen = new Map<number, boolean>();
  const held = (n: number): boolean => {
    let now = frozen.get(n);
    if (now === undefined) {
      now = TAGS_1938H.some((_, i) => i + 1 !== n && w.wars.atWar(n, i + 1) && w.frozenFront(n, i + 1));
      frozen.set(n, now);
    }
    return now;
  };
  const now = new Set<number>();
  const many = new Map<number, number>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const n = c.nation[f]!;
    if (c.supply[f]! >= 0.05 || c.engaged[f] === 1 || c.moving[f] === 1 || !held(n)) return;
    const holder = w.cells.controller[Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W)]!;
    if (holder !== n && !w.wars.sameSide(n, holder)) return;
    now.add(f);
    const was = dry.get(f);
    const days = was?.nation === n ? was.days + 1 : 1;
    dry.set(f, { nation: n, days });
    if (days > POCKET_DAYS) many.set(n, (many.get(n) ?? 0) + 1);
  });
  for (const f of [...dry.keys()]) if (!now.has(f)) dry.delete(f);
  return [...many].filter(([, k]) => k > POCKET_MANY).map(([n]) => `pocket: more than ${POCKET_MANY} formations of ${tag(n)} have stood unfed ${POCKET_DAYS} days, a front of its frozen`);
}

/** Land a stage has given its taker (`taken`, R248a): the taker, the event's number and its hour. */
interface Taken {
  by: number;
  i: number;
  tick: number;
}

/**
 * After an hour in which the timeline's events from number `from` were applied (`taken`, R248a): the land its stages have
 * given their takers noted in `note`, by cell. Off it, the cells that hour's events gave another (`was`: the holders and
 * the owners before the hour): gone from its taker to a nation it is not at war with after it, with a new owner, or in a
 * ring of one of them (else lost in a fight of that hour: it stays on).
 */
function noteTaken(w: World, from: number, was: { holder: ArrayLike<number>; owner: ArrayLike<number> }, note: Map<number, Taken>): void {
  const t = w.track!;
  const { controller, owner, terrain, w: W, h: H } = w.cells;
  const inRing = new Set<number>();
  for (let i = from; i < t.next; i++) {
    const e = t.events[i]!;
    if ('ring' in e && e.ring) forEachCellInRing(e.ring, W, H, (c) => inRing.add(c));
  }
  for (const [c, n] of note) {
    const h = controller[c]!;
    if (h === n.by || was.holder[c] !== n.by) continue;
    if (inRing.has(c) || was.owner[c] !== owner[c] || !w.wars.atWar(h, n.by)) note.delete(c);
  }
  for (let i = from; i < t.next; i++) {
    const e = t.events[i]!;
    if ((e.kind !== 'occupy' && e.kind !== 'transfer') || !e.ring) continue;
    const by = t.id(e.kind === 'occupy' ? e.by : e.to);
    const of = new Set([by, ...(e.kind === 'occupy' ? e.of.map((n) => t.id(n)) : [])]);
    forEachCellInRing(e.ring, W, H, (c) => {
      if (!isLand(terrain[c]!) || !of.has(owner[c]!)) return;
      if (controller[c] === by) note.set(c, { by, i, tick: t.ticks[i]! });
      else note.delete(c);
    });
  }
}

/** The stages' land found with a held foe of their war's at this day's first hour (`taken`, R248a), by stage and holder. */
function lostAgain(w: World, note: Map<number, Taken>): string[] {
  // By nation: its foes it is held off from, each with the hour its war began.
  const heldFoes = new Map<number, Map<number, number>>();
  for (const x of w.wars.list) {
    for (const a of x.sides[0]) {
      for (const b of x.sides[1]) {
        if (!w.holds(a, b)) continue;
        for (const [n, d] of [[a, b], [b, a]] as const) {
          const m = heldFoes.get(n) ?? heldFoes.set(n, new Map()).get(n)!;
          m.set(d, Math.min(x.startTick, m.get(d) ?? Infinity));
        }
      }
    }
  }
  if (heldFoes.size === 0) return [];
  const stages = stagesDue(w);
  const by = new Map<string, number>();
  for (const [c, n] of note) {
    const h = w.cells.controller[c]!;
    if (h === n.by || (heldFoes.get(n.by)?.get(h) ?? Infinity) > n.tick) continue;
    if (stages.some((s) => (s.by === h || inOneWar(w, s.by, h)) && s.inArea(c))) continue;
    const e = w.track!.events[n.i]!;
    const key = `${tag(n.by)}'s by its stage of ${e.date}${e.note ? ` (${e.note})` : ''} held by ${tag(h)}`;
    by.set(key, (by.get(key) ?? 0) + 1);
  }
  return [...by].map(([key, k]) => `taken: ${k} cells ${key}, the front between the two held by the timeline`);
}

/**
 * The first hold of the timeline's standing between `a` and `b`, or their overlords, by its events (`ships`, R253): its
 * number, and whether it freezes a war in progress (no `war` or `join` of its date names both its sides). -1 for none.
 */
function holdBetween(w: World, a: number, b: number): { i: number; frozen: boolean } {
  const t = w.track!;
  const lord = w.nations.cols.overlord;
  const on = (tags: readonly string[], n: number): boolean => tags.some((g) => t.id(g) === n || (lord[n] !== 0 && t.id(g) === lord[n]));
  for (let i = 0; i < t.next; i++) {
    const e = t.events[i]!;
    if (e.kind !== 'hold' || (dayOfIso(e.until) - dayOfIso('1938-01-01')) * 24 <= w.tick) continue;
    if (!(on(e.sides[0], a) && on(e.sides[1], b)) && !(on(e.sides[0], b) && on(e.sides[1], a))) continue;
    const begun = t.events.some((x) => {
      if (x.date !== e.date) return false;
      const named = x.kind === 'war' ? [...x.attackers, ...x.defenders] : x.kind === 'join' ? [x.nation, x.beside, x.against] : [];
      return e.sides[0].some((g) => named.includes(g)) && e.sides[1].some((g) => named.includes(g));
    });
    return { i, frozen: !begun };
  }
  return { i: -1, frozen: false };
}

/**
 * Whether the timeline leaves nation `n` a front to bring an army to (`ships`, `raises`, R253). `place`: the cell a
 * formation of its is raised in, whose way by land to a frozen front of its own counts, nearer it than `home`; -1 for a
 * voyage, that a frozen front of its own is no reason for, and bars its allies' too.
 */
function frontFor(w: World, n: number, place = -1, home = -1): boolean {
  const { w: W, h: H, controller } = w.cells;
  const asked = new Map<number, { i: number; frozen: boolean }>();
  const hold = (a: number, b: number): { i: number; frozen: boolean } => {
    const key = a * 65536 + b;
    const now = asked.get(key) ?? holdBetween(w, a, b);
    asked.set(key, now);
    return now;
  };
  const cells = [...frontierOf(w)];
  const foesAt = (c: number, at: (m: number) => boolean, over = false): number[] =>
    (over ? frontNeighbours(w, c, []) : neighbours4(c, W, H, w.settings.loopingMap, [])).map((q) => controller[q]!).filter((m) => m !== 0 && m !== controller[c] && at(m));
  const frozen: number[] = [];
  for (const c of cells) {
    if (controller[c] !== n) continue;
    // The raising's front is over a strait too (Hainan's in 1949); the ferry's is not.
    const foes = foesAt(c, (m) => w.wars.atWar(n, m), place >= 0);
    if (foes.some((m) => !hold(n, m).frozen)) return true;
    if (foes.length > 0) frozen.push(c);
  }
  if (frozen.length > 0) {
    if (place < 0) return false;
    const pass = passageOf(w, n);
    const ground = groundReader(w, pass);
    const far = (a: number, b: number): number => {
      let dx = Math.abs((a % W) - (b % W));
      if (w.settings.loopingMap && dx > W / 2) dx = W - dx;
      return Math.hypot(dx, Math.floor(a / W) - Math.floor(b / W));
    };
    // A city's place and its cell's middle may be a cell apart.
    if (frozen.some((c) => far(place, c) <= far(home, c) + 2 && reachesOnLand(w, pass, ground, place, c))) return true;
  }
  return cells.some((c) => {
    const a = controller[c]!;
    if (a === 0 || a === n || !w.wars.sameSide(n, a)) return false;
    return foesAt(c, (m) => w.wars.together(n, a, m)).some((m) => {
      const its = hold(a, m);
      const mine = hold(n, m);
      return !mine.frozen && (its.i < 0 || (!its.frozen && its.i === mine.i));
    });
  });
}

/**
 * The land formations gone aboard in this hour for their own side's land (`ships`, R253), and those raised off their home
 * (`raises`), with no front left to bring them to (`ev`: the hour's events).
 */
function broughtTo(w: World, ev: ArrayLike<number>): string[] {
  const out: string[] = [];
  const W = w.cells.w;
  const cellAt = (x: number, y: number): number => Math.floor(y) * W + (((Math.floor(x) % W) + W) % W);
  const left = new Map<number, boolean>();
  for (let k = 0; k < ev.length; k += 6) {
    const [kind, f, n] = [ev[k + 1]!, ev[k + 2]!, ev[k + 3]!];
    if (kind === EventKind.FormationEmbarked) {
      const target = w.embarked.get(f)?.target ?? -1;
      const holder = target >= 0 ? w.cells.controller[target]! : 0;
      if (holder === 0 || w.wars.atWar(n, holder)) continue;
      if (!left.has(n)) left.set(n, frontFor(w, n));
      if (!left.get(n)) out.push(`ships: a formation of ${tag(n)} goes aboard for ${tag(holder)}'s land, the timeline leaving it no front`);
    } else if (kind === EventKind.FormationSpawned) {
      if (!w.formations.has(f) || w.isFleet(f) || w.isWing(f)) continue;
      const home = spawnPoint(w, n);
      const place = cellAt(ev[k + 4]!, ev[k + 5]!);
      if (!home || place === cellAt(home[0], home[1]) || frontFor(w, n, place, cellAt(home[0], home[1]))) continue;
      out.push(`raises: a formation of ${tag(n)} is raised off its home, the timeline leaving it no front`);
    }
  }
  return out;
}

/**
 * The operational AI's orders of this hour (`asked`: the nation, the holder of the cell asked) onto the land of a foe whose
 * front with the nation the timeline holds (`orders`, R257a): not in the days of a stage whose taker is of either's side.
 */
function ordered(w: World, asked: ReadonlySet<number>): string[] {
  const out: string[] = [];
  let stages: StageArea[] | null = null;
  for (const key of asked) {
    const [n, h] = [Math.floor(key / 65536), key % 65536];
    if (h === 0 || !w.wars.atWar(n, h) || holdBetween(w, n, h).i < 0) continue;
    stages ??= stagesDue(w);
    if (stages.some((s) => s.by === n || s.by === h || inOneWar(w, n, s.by) || inOneWar(w, h, s.by))) continue;
    out.push(`orders: the planner of ${tag(n)} orders a formation onto the land of ${tag(h)}, whose front the timeline holds`);
  }
  return out;
}

/** The nations holding warheads (R69f, ADR-989), by tag, sorted. */
export function arsenals(w: World): string[] {
  return [...w.warheads.entries()].filter(([, s]) => s.stock > 0).map(([n]) => TAGS_1938H[n - 1]!).sort();
}

const SAVED_FROM = (dayOfIso('1950-01-01') - dayOfIso('1938-01-01')) * 24;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

/**
 * The land cells of no province whose owner owns none of the land about them, and other land is (`lone`, R249): the single
 * cells of the coast a birth or a handover by code passed by.
 */
function loneCellsOf(w: World): number[] {
  const { owner, province, terrain, w: cw, h: ch } = w.cells;
  const out: number[] = [];
  for (let c = 0; c < owner.length; c++) {
    if (!isLand(terrain[c]!) || province[c] !== 0 || owner[c] === 0) continue;
    let beside = 0;
    let own = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const y = Math.floor(c / cw) + dy;
        const k = y * cw + (((c % cw) + dx + cw) % cw);
        if (k === c || y < 0 || y >= ch || !isLand(terrain[k]!)) continue;
        beside++;
        if (owner[k] === owner[c]) own = true;
      }
    }
    if (beside > 0 && !own) out.push(c);
  }
  return out;
}

/**
 * Runs 1938h on `seed` to the track's end (or `hours`), checked hour by hour; held and realm each day. `meddle` acts on
 * the world before each hour, not by a command (a test of the checker itself: a command would end the track).
 */
export function historyTrack(seed: number = SEED_1938H, hours = Infinity, meddle?: (w: World) => void): TrackRun {
  useTags(tag);
  const assets = assets1938(SIZE_1938.w);
  const sim = new Sim({ scenario: '1938h', seed, assets });
  const t = sim.world.track!;
  const own = seed === SEED_1938H;
  // The strays (ADR-968): each map with `occupied`, at noon of its date.
  const meta = JSON.parse(new TextDecoder().decode(assets.admin1Meta)) as Admin1Meta[];
  const maps = TIMELINE_1938H.maps ?? [];
  const mapAt = new Map(maps.flatMap((m, k) => (m.occupied && !own ? [[(dayOfIso(m.date) - dayOfIso('1938-01-01')) * 24 + 12, k] as const] : [])));
  const startOwner = sim.world.cells.owner.slice();
  const startLone = new Set(loneCellsOf(sim.world));
  const startHeld = sim.world.cells.controller.slice();
  const due = new Set(t.ticks);
  const breaks = new Breaks();
  const skipped: [number, number][] = [];
  let before = membersOf(sim.world);
  let bonds = bondsOf(sim.world);
  const label = `seed ${seed}`;
  breaks.add(`${label} day 0`, worldBreaks(sim.world).filter((l) => !l.startsWith('held')));
  let handover = new Map<string, string[]>();
  const waited = new Map<number, { target: number; n: number }>();
  const behind = new Map<number, Found>();
  const hosted = new Map<number, string>();
  const leftOutOf = new Set<number>();
  const boats = new Map<number, Left[]>();
  const marching = new Set<number>();
  const away = new Map<number, Stranger>();
  const dry = new Map<number, { nation: number; days: number }>();
  const taken = new Map<number, Taken>();
  let saved: { tick: number; bytes: Uint8Array } | null = null;
  let again: Sim | null = null;
  const asked = new Set<number>();
  const heldAt = new Map(own ? HELD_BY.map((h) => [(dayOfIso(h[0]) - dayOfIso('1938-01-01')) * 24 + 12, h] as const) : []);
  while (!t.ended && sim.tick < hours) {
    meddle?.(sim.world);
    if (saved !== null && sim.tick === saved.tick + SAVED_DAYS * 24) {
      again ??= new Sim({ scenario: '1938h', seed, assets });
      again.load(saved.bytes);
      again.step(SAVED_DAYS * 24, quiet);
      if (again.hash() !== sim.hash()) breaks.add(`${label} day ${saved.tick / 24}`, ['saved: the replay saved and loaded is another than the one played on']);
      saved = null;
    }
    // Off a day's first hour: a save may be taken in any.
    const every = (sim.tick < SAVED_FROM ? SAVED_EVERY : SAVED_LATER) * 24;
    if (!meddle && sim.tick % every === 12 * 24 + (Math.floor(sim.tick / every) * 7) % 24) saved = { tick: sim.tick, bytes: new Uint8Array(sim.save()) };
    if (sim.tick >= t.endTick) handover = new Map(sim.world.alliances.list.map((a) => [tag(a.leader), a.members.map(tag).sort()]));
    const next = t.next;
    let dueTo = next;
    while (dueTo < t.events.length && t.ticks[dueTo]! <= sim.tick) dueTo++;
    atSea(sim.world, boats, next, dueTo);
    const { controller, owner } = sim.world.cells;
    const was = next < t.events.length && t.ticks[next]! <= sim.tick ? { holder: controller.slice(), owner: owner.slice() } : null;
    const bound = boundFor(sim.world);
    asked.clear();
    OP_PROBE.now = () => 0;
    OP_PROBE.ask = ({ id, to }) => asked.add(sim.world.formations.cols.nation[id]! * 65536 + sim.world.cells.controller[to]!);
    sim.step(1, (w: World) => {
      const ev = w.out.events;
      const where = `${label} day ${Math.floor((w.tick - 1) / 24)}`;
      const dead = new Set<number>();
      for (let i = 0; i < ev.length; i += 6) if (DEATH_KINDS.has(ev[i + 1]!)) dead.add(ev[i + 2]!);
      for (let i = 0; i < ev.length; i += 6) {
        const [tick, kind, a, b] = [ev[i]!, ev[i + 1]!, ev[i + 2]!, ev[i + 3]!];
        if (kind === EventKind.TrackSkipped) {
          const why = ev[i + 5]!;
          skipped.push([b, why]);
          const e = t.events[b - 1]!;
          if (own || !BY_RULE.has(why)) breaks.add(where, [`skip: event ${b} (${e.date} ${e.kind}${e.note ? `, ${e.note}` : ''}) passed over, why ${why}`]);
        }
        if (COURSE_KINDS.has(kind) && !t.ended && !due.has(tick) && !dead.has(a) && !dead.has(b))
          breaks.add(where, [`course: ${kind === EventKind.WarDeclared ? 'war' : 'peace'} ${tag(a)} and ${tag(b)} (kind ${kind}) in an hour of no timeline event`]);
      }
      breaks.add(where, silentExits(w, before, bonds.overlord, ev));
      if (boats.size > 0) breaks.add(where, landedOnIt(w, boats, ev));
      atSea(w, boats, next, t.next);
      if (bound.size > 0 && !was) breaks.add(where, landedOnShut(w, bound, ev));
      breaks.add(where, sentHome(w, ev, marching));
      breaks.add(where, broughtTo(w, ev));
      breaks.add(where, ordered(w, asked));
      leftIt(w, behind);
      if (was) noteTaken(w, next, was, taken);
      if (w.tick % 24 === 0) breaks.add(where, lostAgain(w, taken));
      if (w.tick % (24 * 90) === 0) breaks.add(where, loneCellsOf(w).filter((c) => !startLone.has(c)).map((c) => `lone: a coast cell of no province is ${tag(w.cells.owner[c]!)}'s among others' land`));
      if (w.tick % 24 === 0) breaks.add(where, worldBreaks(w).filter((l) => !l.startsWith('held') || !heldByTimeline(w, l)));
      if (w.tick % 24 === 0) breaks.add(where, [...standing(w, waited), ...leftBehind(w, behind), ...guests(w, hosted), ...leftOut(w, leftOutOf), ...boldArrows(w), ...strangers(w, away), ...pockets(w, dry)]);
      const hb = heldAt.get(w.tick);
      if (hb) {
        const [date, by, lon, lat] = hb;
        const [u, v] = project(lon, lat);
        const c = Math.floor(v * w.cells.h) * w.cells.w + Math.floor(u * w.cells.w);
        const [o, h] = [w.cells.owner[c]!, w.cells.controller[c]!];
        if (h !== TAGS_1938H.indexOf(by) + 1) breaks.add(`${label} ${date}`, [`held by: ${lon}° ${lat}° is ${tag(o)}'s, held by ${tag(h)}, not ${by}`]);
      }
      const k = mapAt.get(w.tick);
      if (k !== undefined) {
        const { province, terrain, w: cw, h: ch } = w.cells;
        const ref = referenceOwners(startOwner, province, terrain, meta, maps, k, TAGS_1938H, cw, ch);
        const held = referenceHolders(ref, province, terrain, meta, maps[k]!, TAGS_1938H, cw, ch);
        const c = matchColumns(w.cells.controller, held, startHeld, terrain);
        if (c.strayShare >= STRAY_BAR) breaks.add(`${label} ${maps[k]!.date}`, [`strays: ${(100 * c.strayShare).toFixed(2)} % of land held astray (bar ${100 * STRAY_BAR} %)`]);
      }
      ev.length = 0;
      w.out.fires.length = 0;
      before = membersOf(w);
      bonds = bondsOf(w);
    });
    delete OP_PROBE.now;
    delete OP_PROBE.ask;
  }
  if (own && t.ended && sim.tick >= t.endTick) {
    const nc = sim.world.nations.cols;
    const { owner, w: cw, h: ch } = sim.world.cells;
    for (const [a, b] of neighbourPairs(owner, cw, ch)) {
      const d = deltaE(nc.color[a]!, nc.color[b]!);
      if (d < END_COLOUR_DE) breaks.add(`${label} end`, [`colours: ${tag(a)} and ${tag(b)} share a border, ΔE ${d.toFixed(1)}`]);
    }
  }
  return { lines: breaks.lines, skipped, end: sim.tick, sim, handover };
}

/**
 * Whether a `held` line ("held: K on O, n cells at peace") is of land the timeline occupies: an `occupy` of O's by K,
 * or by a nation K fights beside (R82b, ADR-1040: a stage's land taken in its window goes to its taker's side, so the
 * Americans hold Normandy's Vichy cells for the British stage; ADR-1049).
 */
function heldByTimeline(w: World, line: string): boolean {
  const m = /^held: (\S+) on (\S+),/.exec(line);
  if (!m) return false;
  const k = TAGS_1938H.indexOf(m[1]!) + 1;
  return w.track!.events.some((e) => e.kind === 'occupy' && e.of.includes(m[2]!) && (e.by === m[1] || inOneWar(w, k, TAGS_1938H.indexOf(e.by) + 1)));
}
