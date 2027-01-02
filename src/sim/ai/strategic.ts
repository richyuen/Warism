/**
 * Strategic AI v1 (SPEC §7, PLAN 1.24). Daily at 00:00; each nation acts every STAGGER days
 * (day + id ≡ 0 mod STAGGER). Draws are hash32(seed, day, nation, salt), so runs are replayable.
 *
 * Neighbours: owners of adjacent provinces (province graph, centre cells).
 * Strength(n): men in the formations of n and its puppets. Both sides of a prospective war add
 * ALLY_WEIGHT of their partners: the attacker its alliance, the target its alliance and
 * guarantors (they join, PLAN 1.17). Partners count for less than their numbers because they
 * fight on their own fronts. (Critic B1, 2026-10-03: the target used to count its partners in
 * full and the attacker none, so after a few years of alliance-building nobody could attack.)
 *
 * Declare war (aggression ≥ PACIFIST_BELOW, not a puppet, not broke, in < MAX_WARS wars):
 *   utility(t) = aggression/100 × (min(RATIO_CAP, attack(n)/defence(t)) − 1) + OPPORTUNITY (t already at war, a rising's war aside)
 *              + CLAIM (n has a core on land t holds) − exhaustion/100 − WARS_PENALTY × wars
 *              + PARIAH_WAR × relationHit(n, t)  (the world's outrage at t's nuclear strikes, PLAN 6.5b)
 *              + RESTLESS × min(1, years n has been at peace / RESTLESS_YEARS)  (in no war; PLAN 7.14)
 * over neighbours t that are valid targets; the best t with utility > DECLARE_AT is attacked
 * with probability DECLARE_P × aggression/100. With no neighbour over the bar, the same over the
 * nations it could land on across the sea (`seaTargets`, PLAN 7.82d). A nation in no war that holds
 * land beside its target's does not declare at once: it brings its army to that border first and
 * declares when it stands there (ROADMAP R97b, ADR-1089; `massing.ts`).
 * Stalemate peace: a war older than STALEMATE_DAYS with |score| < STALEMATE_SCORE and both
 * sides' exhaustion > STALEMATE_EXHAUSTION ends in peace on its score; not before the day the draw has it go on to
 * (`War.stands`), nor a war of years (`Warfare.longWar`, ROADMAP R536), which ends with a side beaten or broke.
 * Alliances: an unaligned nation bordering an aggressive (≥ THREAT_AGGRESSION) neighbour more
 * than THREAT_RATIO × stronger joins the strongest alliance among its other neighbours, or
 * forms one with an unaligned neighbour of that threat (probability ALLY_P).
 * Coalition (monthly): against a nation earning > HEGEMON_SHARE of world gross income, its
 * unaligned neighbours (not its puppets) form or join a coalition alliance; and those of the nation
 * the world is most outraged at for its nuclear strikes (`worstPariah`, PLAN 6.5b) a league of
 * their own, 'alliance.pariah', that does not have it.
 * Rivals apart (monthly, PLAN 7.53b): the great powers of an alliance but its first lose loyalty while
 * they fight no great power together with it, and leave (`allianceSystem`); and a great power joins no
 * alliance that holds another (against a threat, or a coalition).
 * God Mode can switch the AI off globally (setting `aiEnabled`) or per nation (`setAi`).
 */
import { dayOfIso, isDayStart, isMonthStart } from '../../shared/calendar';
import { Refusal } from '../../shared/commands';
import { EventKind } from '../../shared/events';
import { hash32, hashToUnit } from '../core/hash';
import { callSides, declareWar, defenderOf, makePeace, whyNotWar } from '../systems/war';
import { levyFormation } from '../systems/production';
import { canJoin, LEAVE_LOYALTY, leaveAlliance, noWarAmong } from '../systems/alliances';
import { blocLeader, relationHit, worstPariah } from '../systems/nuclear';
import { transportGroupsAtPort } from '../systems/amphibious';
import { keyAt, seaKm, waterKeys } from '../systems/navalCombat';
import { fleetMen, forceMen, seaHolder } from '../systems/seaControl';
import { navOf, portSeaOf, seaOf, type World } from '../world';
import { cellKm2ByRow } from '../landCounts';
import { capitalCell } from '../systems/capitals';
import { fairGame, hasCause, nearsPeace, wantsOf } from '../systems/settlement';
import { leaveOf } from '../footing';
import { daresOf, friendsOf } from '../unions';
import { leagueCalled, leagueOf } from '../warfare';
import { ATTACKERS } from '../wars';
import { AiLayer, aiRuns } from './layers';
import { armyLands, beginMassing, borderOnLands, massStep, unprepared } from './massing';
import { LIFT_PROBE, noLift, sidesTouch, weakAtSea } from './seaLift';

export const STAGGER = 7;
/** Nations below this aggression never start wars (they still defend, ally and make peace). */
export const PACIFIST_BELOW = 15;
/** Cap on the strength ratio term (a target without an army is not infinitely attractive). */
export const RATIO_CAP = 3;
/** Weight of alliance partners and guarantors in the strength comparison. */
export const ALLY_WEIGHT = 0.4;
export const MAX_WARS = 2;
export const OPPORTUNITY = 0.3;
export const CLAIM = 0.3;
export const WARS_PENALTY = 0.4;
export const DECLARE_AT = 0.5;
export const DECLARE_P = 0.25;
export const STALEMATE_DAYS = 720;
export const STALEMATE_SCORE = 15;
export const STALEMATE_EXHAUSTION = 40;
export const THREAT_AGGRESSION = 50;
export const THREAT_RATIO = 1.5;
export const ALLY_P = 0.3;
export const HEGEMON_SHARE = 0.25;
/**
 * How far over the sea a nation that is not among the powers (`seaPowers`) lands (R74h, km from a transport group of its at its port): the
 * Mediterranean's length, the Bay of Bengal's crossing; not the Pacific or the Atlantic.
 */
export const SEA_REACH_KM = 4000;
/**
 * The cost of a war across the sea in utility for each 1,000 km of sea to its target (R78b; critic run 67, R67-N2): in
 * plain 1938's first 60 days Japan declared on a European state on 9 of 10 seeds (the Spanish Republic 12,739 km off),
 * every coast a target to a power and the weakest scoring best. Measured to the target realm's capital (`warTarget`):
 * 1.1 for Washington from Japan's ports; 0.2 for 2,000 km.
 */
export const SEA_KM_COST = 0.1;
/**
 * The most realms (nations that are no puppet, a colony counted with its ruler) the side against an AI's declaration
 * may have for each realm of its own (ROADMAP R82f, ADR-1042: critic run 68's bar, no war over 4 to 1, by realm).
 */
export const PILE_REALMS = 4;

/** The war utility's weight of a neighbour's nuclear outrage (PLAN 6.5b). */
export const PARIAH_WAR = 0.5;
/**
 * Restlessness (PLAN 7.14, ADR-481): a nation at peace grows readier for war, RESTLESS at most,
 * reached after RESTLESS_YEARS without a war of its own (`Wars.lastFought`). Measured before
 * (`tools/diag/warGates.ts`, seeds 1, 3, 5): the best war's utility of a turn stopped below
 * DECLARE_AT averaged 0.01 to 0.10 in every decade, most of it OPPORTUNITY (a target at war
 * already): wars came of wars, and a world at peace stayed so (declarations in years 41–50 about
 * half of years 1–10's, `tools/diag/warFronts.ts`).
 */
export const RESTLESS = 0.3;
export const RESTLESS_YEARS = 10;
/**
 * The great powers (PLAN 7.53, ADR-585, the user's decision): the GREAT_POWERS strongest living
 * nations that are no puppet (`strengths`, lowest id on ties).
 */
export const GREAT_POWERS = 6;
/**
 * Rivals apart (PLAN 7.53b): monthly, in an alliance that holds two or more great powers, each of
 * them but its first (the leader if it is one, else the strongest of them) loses this much loyalty
 * while it fights no great power together with the first (the two on one side of a war whose other
 * side has a great power: a war of theirs on a small nation does not keep them, as their alliance
 * draws them into one most months), and leaves once under LEAVE_LOYALTY (`allianceSystem`'s pull to
 * the unity lifts a loyalty of 0 to 25 at a unity of 100, so there it would never go). From 100 it
 * goes in the third month, from 60 (a new member's) in the second. Measured before (PLAN 7.53a): Germany's alliance of 1938
 * held 3 to 5 of the 6 great powers from year 2, and they never fought one another.
 */
export const RIVAL_LOYALTY = 30;
/**
 * The years from the scenario's start before rivals part (PLAN 7.53b): the alliances a scenario
 * sets (1938's Anti-Comintern pact of Germany, Italy and Japan, three of its six great powers) have
 * their war first; without it they parted in the second month, before any war of theirs.
 */
export const RIVAL_GRACE_YEARS = 3;

/** Whether rivals part yet (PLAN 7.53b): RIVAL_GRACE_YEARS after the scenario's start. */
export function rivalsPart(world: World): boolean {
  return world.tick >= 24 * 365 * RIVAL_GRACE_YEARS;
}
const SALT_WAR = 0xa101;
const SALT_ALLY = 0xa102;

/** Neighbour sets of living nations (owners of adjacent provinces). */
export function neighbourMap(world: World): Map<number, Set<number>> {
  const g = navOf(world).graph;
  const owner = world.cells.owner;
  const out = new Map<number, Set<number>>();
  const ownerOf = (node: number): number => {
    const c = g.centre[node] ?? -1;
    return c >= 0 ? owner[c]! : 0;
  };
  for (let a = 1; a < g.nodeCount; a++) {
    const oa = ownerOf(a);
    if (oa === 0) continue;
    for (const b of g.adj[a] ?? []) {
      const ob = ownerOf(b);
      if (ob === 0 || ob === oa) continue;
      if (!out.has(oa)) out.set(oa, new Set());
      out.get(oa)!.add(ob);
    }
  }
  return out;
}

/**
 * A piece of a nation's land not joined to its capital's that is at least this large (km²) is home, not a colony (R84h,
 * ADR-1065): critic run 69's R69-N5, a three-nation random world whose nations' land lies on several continents in
 * pieces of millions of km², every land border priced as a war across the sea. French Guiana is 84,000 km².
 */
export const HOME_KM2 = 500_000;

/**
 * The nations bordering `n`'s home (R82d): its land joined over its own land (the coarse graph's provinces) to its
 * capital's (its capital city's cell, `capitalCell`; R218), and each other piece of its own of HOME_KM2 or more (R84h).
 * A land neighbour of `n`'s that is not one borders it only by a colony (France and Brazil by French Guiana). Null
 * (every neighbour) when its capital's province is another's by its centre.
 */
export function homeNeighbours(world: World, n: number): Set<number> | null {
  const g = navOf(world).graph;
  const owner = world.cells.owner;
  const { w, h } = world.cells;
  // The capital city's cell (`capitalCell`), not the coordinates': a shore city's lie in the sea (ROADMAP R218: Rio's,
  // Tallinn's, 10 of seed 7's random 60), and such a nation had no home, every neighbour taken as one.
  const cap = capitalCell(world, n);
  const start = g.nodeOf[cap]!;
  const ownerOf = (node: number): number => {
    const c = g.centre[node] ?? -1;
    return c >= 0 ? owner[c]! : 0;
  };
  if (start === 0 || ownerOf(start) !== n) return null;
  const out = new Set<number>();
  const seen = new Set<number>();
  const rowKm2 = cellKm2ByRow(w, h);
  /** The piece of `n`'s land from `from`: its km² and the nations bordering it. */
  const piece = (from: number): { km2: number; borders: Set<number> } => {
    const borders = new Set<number>();
    let km2 = 0;
    seen.add(from);
    const queue = [from];
    while (queue.length > 0) {
      const a = queue.pop()!;
      km2 += g.cells[a]! * rowKm2[Math.floor(g.centre[a]! / w)]!;
      for (const b of g.adj[a] ?? []) {
        const ob = ownerOf(b);
        if (ob === n) {
          if (!seen.has(b)) {
            seen.add(b);
            queue.push(b);
          }
        } else if (ob !== 0) borders.add(ob);
      }
    }
    return { km2, borders };
  };
  for (const b of piece(start).borders) out.add(b);
  for (let node = 1; node < g.nodeCount; node++) {
    if (seen.has(node) || ownerOf(node) !== n) continue;
    const p = piece(node);
    if (p.km2 >= HOME_KM2) for (const b of p.borders) out.add(b);
  }
  return out;
}

/** A probe's switch (R217's A/B): `areaOnly`, home is `homeNeighbours`' alone and a touch by land any, as before R217. Never set by the game. */
export const HOME_PROBE: { areaOnly?: boolean } = {};

/**
 * The neighbours `n` may walk to war on (ROADMAP R217): those of its home (`homeNeighbours`) at whose border with it
 * (`massPoints`) some of its land men stand on that border's land (`armyLands`). The one definition of a war across the
 * sea for the strategic AI (`warTarget`'s cost, `acrossSea`'s lift, `beginMassing`), the landings' (`landlessPowers`)
 * and the page (`peaceWhy`). Found on 89404 (three nations): nation 2's whole army on its capital's continent, its
 * borders all on a northern land its piece of which is home by its area (R84h); it began a massing there nine times in
 * ten years, each never ready (0 % of its men on the border's lands) and barred a year. A nation whose capital is in
 * a province another holds by its centre (`homeNeighbours` null: every neighbour home; Danzig, the Chinese Communists
 * and Mengjiang in 1938) has those of its neighbours (`neighbourMap`) at whose border its men stand (89413's nation 3,
 * its capital read in the sea until R218, began a massing on day 32 with none there).
 */
export function homeByLand(world: World, n: number): Set<number> | null {
  const home = homeNeighbours(world, n);
  if (HOME_PROBE.areaOnly || home?.size === 0) return home;
  const lands = armyLands(world, [n]);
  const out = new Set<number>();
  for (const t of home ?? neighbourMap(world).get(n) ?? []) if (borderOnLands(world, n, t, lands)) out.add(t);
  return out;
}

/** Per nation (an overlord with its puppets): its army's men, those on leave too, whom a war calls back (ROADMAP R589), and its navy's weight in men (PLAN 4.6e2). */
export function strengths(world: World): Float64Array {
  const s = new Float64Array(world.nations.highWater + 1);
  const f = world.formations.cols;
  const nc = world.nations.cols;
  world.formations.forEach((id) => {
    // The army's men (an embarked one counts, PLAN 4.5a) and the navy's weight in men (PLAN 4.6e2: it lands armies and wins the sea).
    const n = f.nation[id]!;
    const o = nc.overlord[n]!;
    s[o !== 0 ? o : n]! += forceMen(world, id);
  });
  for (const n of world.footing.keys()) if (nc.living[n] === 1) s[nc.overlord[n]! !== 0 ? nc.overlord[n]! : n]! += leaveOf(world, n);
  return s;
}

/** How many wars nation `n` is in; not one that goes on for years (`Warfare.longWar`, ROADMAP R535): Britain's kept Napoleon from no other. */
export function warsOf(world: World, n: number): number {
  return world.wars.list.filter((w) => (w.sides[0].includes(n) || w.sides[1].includes(n)) && !world.warfare?.longWar(w)).length;
}

function exhaustionOf(world: World, n: number): number {
  let e = 0;
  for (const w of world.wars.list) {
    if (world.warfare?.longWar(w)) continue;
    if (w.sides[0].includes(n)) e = Math.max(e, w.exhaustion[0]);
    if (w.sides[1].includes(n)) e = Math.max(e, w.exhaustion[1]);
  }
  return e;
}

/** How restless nation n is (PLAN 7.14): RESTLESS × its years since its last war ÷ RESTLESS_YEARS, at most RESTLESS. */
export function restlessOf(world: World, n: number): number {
  return RESTLESS * Math.min(1, (world.tick - (world.wars.lastFought.get(n) ?? 0)) / (24 * 365 * RESTLESS_YEARS));
}

/** Whether n holds a core (or claim) on a province whose centre t owns. */
function claimsOn(world: World, n: number, t: number): boolean {
  const g = navOf(world).graph;
  for (const p of world.provinces.provincesOf(n)) {
    const c = g.centre[p] ?? -1;
    if (c >= 0 && world.cells.owner[c] === t) return true;
  }
  return false;
}

/**
 * The strength of `n` with its allies, and the defence of a target `t` (PLAN 3.8e: a puppet is
 * defended by its overlord, whose strength holds the puppet's own, `strengths`): its realm, with the
 * allies and guarantors of both, but, in a time of small peaces (`World.warfare`, ROADMAP R555), in a quarrel with `by` alone (`Warfare.alone`), and never `by` itself: a
 * pledge of its own lapses with its war (France counted two fifths of its army on Belgium's side). `str` is `strengths(world)`.
 */
export function sides(world: World, str: Float64Array): { withAllies: (n: number) => number; defence: (t: number, by?: number) => number } {
  const nc = world.nations.cols;
  const al = world.alliances;
  const withAllies = (n: number): number => {
    let s = str[n]!;
    for (const m of al.allianceOf(n)?.members ?? []) if (m !== n) s += ALLY_WEIGHT * str[m]!;
    return s;
  };
  const defence = (t: number, by = 0): number => {
    const o = nc.overlord[t]!;
    const rules = by === 0 ? null : world.warfare;
    let s = 0;
    for (const x of o !== 0 ? [o, t] : [t]) {
      s += withAllies(x);
      if (!rules?.alone(world, by, x)) for (const g of al.guarantorsOf(x)) if (!rules || g !== by) s += ALLY_WEIGHT * str[g]!;
    }
    return Math.max(1, s);
  };
  return { withAllies, defence };
}

/**
 * Whether `t` is in a war that gives others their chance. A rising's gives none (ROADMAP R521, ADR-1411): the thrones held back
 * from one another while their own shook, and one that came to help did so on its own day (`risings.ts`).
 */
function hasItsHandsFull(world: World, t: number): boolean {
  return world.wars.list.some((w) => !w.rising && !world.warfare?.longWar(w) && (w.sides[0].includes(t) || w.sides[1].includes(t)));
}

/** A declaration's utility by its terms (the module's formula), and their sum `u`. */
export interface WarUtility {
  strength: number;
  opportunity: number;
  claim: number;
  exhaustion: number;
  wars: number;
  pariah: number;
  restless: number;
  u: number;
}

/**
 * The utility of `n`'s war on `t` (the module's formula): `attack` is `n`'s strength with its allies,
 * `defence` the target's (`sides`), `wars` how many wars `n` is in, `restless` its restlessness
 * (0 while at war). Summed in the formula's order.
 */
export function warUtility(world: World, n: number, t: number, attack: number, defence: number, wars: number, restless: number): WarUtility {
  const nc = world.nations.cols;
  const strength = (nc.aggression[n]! / 100) * (Math.min(RATIO_CAP, attack / defence) - 1);
  const opportunity = hasItsHandsFull(world, t) ? OPPORTUNITY : 0;
  const claim = (world.warfare ? hasCause(world, n, t) : claimsOn(world, n, t)) ? CLAIM : 0;
  const exhaustion = exhaustionOf(world, n) / 100;
  const warsTerm = WARS_PENALTY * wars;
  const pariah = PARIAH_WAR * relationHit(world, n, t);
  const u = strength + opportunity + claim - exhaustion - warsTerm + pariah + restless;
  return { strength, opportunity, claim, exhaustion, wars: warsTerm, pariah, restless, u };
}

/** How many powers of the world and of the sea land across any sea (R76c), as the start card names (R75b): 1938's seven. */
export const WORLD_POWERS = 7;

/**
 * The world's powers (R75b's card, R76c's sea reach): the `k` living nations that are no puppet with the highest share
 * of the world's strength (`str`, `strengths`) plus their share of its income and of its warheads, strongest first,
 * lowest id on ties. Unlike `greatPowers` (strength alone), it keeps the United States in 1938 and leaves out a large
 * army at peace with no economy behind it.
 */
export function worldPowers(world: World, str: Float64Array, k = WORLD_POWERS): number[] {
  const nc = world.nations.cols;
  const live: number[] = [];
  world.nations.forEach((n) => {
    if (nc.living[n] === 1 && nc.overlord[n] === 0) live.push(n);
  });
  let s = 0;
  let inc = 0;
  let heads = 0;
  for (const n of live) {
    s += str[n]!;
    inc += Math.max(0, nc.income[n]!);
  }
  for (const [, v] of world.warheads) heads += v.stock;
  const score = (n: number): number => (s > 0 ? str[n]! / s : 0) + (inc > 0 ? Math.max(0, nc.income[n]!) / inc : 0) + (heads > 0 ? (world.warheads.get(n)?.stock ?? 0) / heads : 0);
  const scored = live.map((n) => ({ n, v: score(n) }));
  scored.sort((a, b) => b.v - a.v || a.n - b.n);
  return scored.slice(0, k).map(({ n }) => n);
}

/**
 * Who lands across any sea (R76c; critic run 66, R66-N3): the WORLD_POWERS of `worldPowers` and the WORLD_POWERS with
 * the largest navies (`fleetMen`, a puppet's to its overlord). By `greatPowers` (R74h) the United States was out of
 * plain 1938's first year and Japan out of years 1-3; by the world's measure alone, Japan out in years 1-2 on most
 * seeds, its navy third in the world.
 */
export function seaPowers(world: World, str: Float64Array): Set<number> {
  const nc = world.nations.cols;
  const navy = new Float64Array(world.nations.highWater + 1);
  world.formations.forEach((id) => {
    if (!world.isFleet(id)) return;
    const n = world.formations.cols.nation[id]!;
    navy[nc.overlord[n] || n]! += fleetMen(world, id);
  });
  const fleets: number[] = [];
  world.nations.forEach((n) => {
    if (nc.living[n] === 1 && nc.overlord[n] === 0 && navy[n]! > 0) fleets.push(n);
  });
  fleets.sort((a, b) => navy[b]! - navy[a]! || a - b);
  return new Set([...worldPowers(world, str), ...fleets.slice(0, WORLD_POWERS)]);
}

/** The great powers: the GREAT_POWERS strongest living nations that are no puppet, by `str` (`strengths`), lowest id on ties. */
export function greatPowers(world: World, str: Float64Array): Set<number> {
  const nc = world.nations.cols;
  const living: number[] = [];
  world.nations.forEach((n) => {
    if (nc.living[n] === 1 && nc.overlord[n] === 0) living.push(n);
  });
  return new Set(living.sort((a, b) => str[b]! - str[a]! || a - b).slice(0, GREAT_POWERS));
}

/** Whether a and b fight on one side of a war against a great power (`greats`). */
function peerWarInCommon(world: World, a: number, b: number, greats: Set<number>): boolean {
  return world.wars.list.some((w) => w.sides.some((side, i) => side.includes(a) && side.includes(b) && w.sides[1 - i]!.some((m) => greats.has(m))));
}

/** Monthly (PLAN 7.53b): the great powers of an alliance but its first lose RIVAL_LOYALTY while they fight no great power together with it. */
export function rivalsApart(world: World, str: Float64Array, greats: Set<number>, blocs: ReadonlySet<number> = new Set()): void {
  if (!rivalsPart(world)) return;
  for (const a of [...world.alliances.list]) {
    const mine = a.members.filter((m) => greats.has(m));
    if (mine.length < 2) continue;
    // One of the two blocs (R67c, ADR-981) keeps its great powers.
    if (!BLOC_PROBE.lastingOff && blocs.has(a.id)) continue;
    const first = greats.has(a.leader) ? a.leader : mine.sort((x, y) => str[y]! - str[x]! || x - y)[0]!;
    const leaving: number[] = [];
    for (let i = 0; i < a.members.length; i++) {
      const m = a.members[i]!;
      if (m === first || !greats.has(m) || !aiRuns(world, m, AiLayer.diplomacy) || peerWarInCommon(world, m, first, greats)) continue;
      a.loyalty[i] = Math.max(0, a.loyalty[i]! - RIVAL_LOYALTY);
      if (a.loyalty[i]! < LEAVE_LOYALTY) leaving.push(m);
    }
    for (const m of leaving) leaveAlliance(world, m);
  }
}

/**
 * The nations `n` could land on (PLAN 7.82d, ADR-670): those holding a port on a water where a
 * transport group of `n`'s stands at a port of its own (`transportGroupsAtPort`), as `planLanding`
 * reaches them: the same water (`waterKeys`), not a sea ice closes, not one an enemy of `n` holds.
 * Ascending, `n` left out; none without such a group. With `reach` (R74h), only ports within `reach` km of such a
 * group.
 */
export function seaTargets(world: World, n: number, reach = Infinity): number[] {
  return [...seaTargetKm(world, n, reach).keys()].sort((a, b) => a - b);
}

/**
 * `seaTargets` with each one's distance (R78b): the km over the sea from the nearest of `n`'s transport groups at port to
 * the nearest of its ports they reach.
 */
export function seaTargetKm(world: World, n: number, reach = Infinity): Map<number, number> {
  const groups = transportGroupsAtPort(world, n);
  const out = new Map<number, number>();
  if (groups.length === 0) return out;
  const c = world.formations.cols;
  const keys = waterKeys(world, n);
  const lift = new Set(groups.map((g) => keyAt(world, keys, c.x[g.fleet]!, c.y[g.fleet]!)));
  const z = seaOf(world);
  const water = portSeaOf(world);
  const ctl = world.cells.controller;
  world.ports.forEach((p, i) => {
    const holder = ctl[p.cell]!;
    const at = water[i]!;
    if (holder === 0 || holder === n || at < 0) return;
    const zone = z.zoneOf[at]!;
    if (zone === 0 || z.closed[zone] === 1 || !lift.has(keys[zone]!)) return;
    const sea = seaHolder(world, zone);
    if (sea !== 0 && world.wars.atWar(sea, n)) return;
    const [px, py] = [(p.cell % world.cells.w) + 0.5, Math.floor(p.cell / world.cells.w) + 0.5];
    let km = Infinity;
    for (const g of groups) km = Math.min(km, seaKm(world, c.x[g.fleet]!, c.y[g.fleet]!, px, py));
    if (km > reach) return;
    if (km < (out.get(holder) ?? Infinity)) out.set(holder, km);
  });
  return out;
}

/**
 * Whom `n` declares on this turn, or 0 (the module's formula): the land neighbour (`neighbours`,
 * ascending) of the highest utility over DECLARE_AT that it may declare on (`whyNotWar`; PLAN 3.8:
 * not a puppet of its ally either); with none, the nation across the sea it could land on
 * (`seaTargets`) of the highest utility over DECLARE_AT (PLAN 7.82d, ADR-670). Read before (seed 845,
 * years 8–26, `tools/diag/warChoice.ts`): the United States, its puppet Canada and Denmark's Greenland
 * had no land neighbour over the bar for 19 years, and held their cells to 2 % at peace; the Soviet
 * Union, its transports at its ports on their water, scored 1.0–1.7 on them and had no land target
 * over the bar on 77–84 of its turns. Land wars come first: the sea's targets only on a turn none is.
 * `attack` is `n`'s strength with its allies, `defence` a target's (`sides`). R74h: a nation that is not among the
 * powers (`powers`, `seaPowers` since R76c) lands only within SEA_REACH_KM of its transports (critic run 65: the
 * Republic of China on Taiwan declaring on the Ivory Coast and Liberia, 13,000 km off; People's China on Panama).
 */
export function warTarget(world: World, n: number, neighbours: readonly number[], attack: number | ((t: number) => number), defence: (t: number) => number, wars: number, restless: number, blocs: ReadonlySet<number> = new Set(), powers?: ReadonlySet<number>, refused: ReadonlySet<number> = new Set()): number {
  const pick = (among: readonly number[], skip?: ReadonlySet<number>, cost: (t: number) => number = () => 0): number => {
    let best = 0;
    let bestU = DECLARE_AT;
    for (const t of among) {
      if (skip?.has(t) || refused.has(t) || whyNotWar(world, n, t) !== Refusal.None) continue;
      // In a time of small peaces for a cause alone (ROADMAP R526, R530).
      if (world.warfare && !fairGame(world, n, t)) continue;
      // Deterrence (R67d, ADR-981): no war between the two blocs.
      if (!BLOC_PROBE.deterrenceOff && deterred(world, n, t, blocs)) continue;
      const u = warUtility(world, n, t, typeof attack === 'number' ? attack : attack(t), defence(t), wars, restless).u - cost(t);
      if (u > bestU) [bestU, best] = [u, t];
    }
    return best;
  };
  // A land neighbour by a colony only (R82d, critic run 68's R68-N2: France on Brazil by French Guiana, taking Rio on 4
  // of 5 seeds of plain 1938) costs as a war across the sea: SEA_KM_COST for each 1,000 km between the two capitals.
  const home = homeByLand(world, n);
  const colony = (t: number): number => (home === null || home.has(t) ? 0 : colonyWarCost(world, n, t));
  const reach = (): Map<number, number> => seaTargetKm(world, n, powers === undefined || powers.has(n) ? Infinity : SEA_REACH_KM);
  // A nation whose home borders no nation (R85e, ADR-1068; R86c, critic run 71, R71-N3: two-nation worlds whose
  // continents meet only on an island, by pieces of 155,000 km² and less, every target dear): its nearest target, by a
  // colony or across the sea, is its neighbour, and each pays only the cost beyond it.
  let far: Map<number, number> | undefined;
  let base = 0;
  if (neighbours.length === 0 || home?.size === 0) {
    far = reach();
    const costs = [...neighbours.map(colony), ...[...far].filter(([t]) => !neighbours.includes(t)).map(([t, km]) => seaWarCost(world, n, t, km))];
    if (costs.length > 0) base = Math.min(...costs);
  }
  const land = pick(neighbours, undefined, (t) => colony(t) - base);
  if (land !== 0) return land;
  // Across the sea (R78b; critic run 67, R67-N2: Japan on the Spanish Republic, 12,739 km off, on its second day): a
  // target's utility less SEA_KM_COST for each 1,000 km to the capital of its realm (its overlord's for a puppet) from
  // the nearest of `n`'s transport groups, or to its nearest port if that is further. The war is with the nation, not
  // the port: by its ports Japan's next best were the United States by Guam (2,503 km) and the Netherlands by the
  // Indies, every target weaker than it scoring alike (the strength term capped).
  far ??= reach();
  const km = far;
  const targets = [...km.keys()].sort((a, b) => a - b);
  return pick(targets, new Set(neighbours), (t) => seaWarCost(world, n, t, km.get(t)!) - base);
}

/**
 * A war it would fight outnumbered (ROADMAP R82f, ADR-1042, the user's choice (a); critic run 68's R68-N5): the realms
 * (nations that are no puppet) of the side `declareWar` would call against `n` over PILE_REALMS times its own side's.
 * The AI weighs the target's allies at ALLY_WEIGHT, and they join whole: Nationalist Spain declared on France (and
 * Britain, the Netherlands, Switzerland and Belgium), Hungary on Austria and its five allies.
 */
export function outnumbered(world: World, n: number, t: number): boolean {
  const nc = world.nations.cols;
  // The most realms the defence can have: of `declareWar`'s callers only the defender, the target, their allies and
  // their guarantors are no puppet. At most PILE_REALMS, against the attacker's one at least: not asked further (the
  // sides' reach is the dearest part of the AI's turn; seed 99's strategic AI +37 % asked at every declaration).
  const al = world.alliances;
  const d0 = nc.overlord[t] || t;
  const could = new Set<number>([d0, t]);
  for (const x of [d0, t]) {
    for (const m of al.allianceOf(x)?.members ?? []) could.add(m);
    for (const g of al.guarantorsOf(x)) could.add(g);
  }
  let free = 0;
  for (const x of could) if (nc.overlord[x] === 0) free++;
  if (free <= PILE_REALMS) return false;
  const [a, d] = callSides(world, n, t);
  const realms = (side: readonly number[]): number => side.filter((x) => nc.overlord[x] === 0).length;
  return realms(d) > PILE_REALMS * Math.max(1, realms(a));
}

/**
 * What the side a declaration of `n` on `t` would call has for each of the other side's (`callSides`), those at war with `t`'s realm already
 * counted with the first (ROADMAP R526: Sardinia went to war with Austria beside France, and never alone). A side's leader counts whole, and so
 * does who holds land beside the other's leader, and the friend who comes for a union's sake (ROADMAP R529); the others, who come from afar, ALLY_WEIGHT.
 */
export function oddsOf(world: World, n: number, t: number): number {
  const nc = world.nations.cols;
  const str = strengths(world);
  const beside = neighbourMap(world);
  const [a, d] = callSides(world, n, t);
  const friends = new Set([...friendsOf(world, n, d), ...friendsOf(world, d[0]!, a)]);
  const weigh = (side: Iterable<number>, lead: number, foe: number): number => {
    let s = 0;
    for (const x of side) if (nc.overlord[x] === 0) s += (x === lead || friends.has(x) || beside.get(x)?.has(foe) ? 1 : ALLY_WEIGHT) * str[x]!;
    return s;
  };
  const mine = new Set([...a, ...foesOf(world, n, d[0]!)]);
  return weigh(mine, n, d[0]!) / Math.max(1, weigh(d.filter((x) => !mine.has(x)), d[0]!, n));
}

/** The nations at war with `t` or who would lead its war with `n` (`defenderOf`), ascending; a rising's war aside, and one that is as good as over (`nearsPeace`, ROADMAP R550). */
function foesOf(world: World, n: number, t: number): number[] {
  const o = defenderOf(world, n, t);
  const out = new Set<number>();
  for (const war of world.wars.list) {
    if (war.rising) continue;
    for (const s of [0, 1] as const) if ((war.sides[s].includes(t) || war.sides[s].includes(o)) && !nearsPeace(world, war)) for (const x of war.sides[1 - s]!) out.add(x);
  }
  return [...out].sort((x, y) => x - y);
}

/**
 * Whether `n`'s war on `t` would find too much against it: the pile of realms (`outnumbered`), or, in a time of small peaces, the odds (`oddsOf`): fewer than it dares for its people's union against who would
 * lead the defence (ROADMAP R555: it was asked of the state it goes for alone, so that Sardinia, going for Modena, for which Austria answers, never asked what it dares Austria), than for an aim of its, or
 * than for any war.
 */
export function tooMany(world: World, n: number, t: number): boolean {
  return world.warfare ? oddsOf(world, n, t) < (daresOf(world, n, defenderOf(world, n, t)) ?? world.warfare.daresFor(world, n, t) ?? world.warfare.odds) : outnumbered(world, n, t);
}

/**
 * The states `n` may walk to war on: its neighbours (`nb`, `neighbourMap`), and, in a time of leagues, those whose land it wants that one of its
 * league borders which would come with it (`leagueCalled`, and no truce between the two; ROADMAP R526: Prussia came to Holstein by Hanover and
 * Mecklenburg). Ascending.
 */
export function byLand(world: World, n: number, nb: ReadonlyMap<number, ReadonlySet<number>>): number[] {
  const out = new Set(nb.get(n) ?? []);
  if (!world.warfare) return [...out].sort((a, b) => a - b);
  for (const t of new Set(leagueOf(world, n).flatMap((m) => [...(nb.get(m) ?? [])]))) {
    if (t === n || out.has(t) || !wantsOf(world, n, t)) continue;
    if (leagueCalled(world, [n], [t], nb).some((m) => !world.wars.inTruce(m, t, world.tick))) out.add(t);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * The target `n` declares on (R82f): `pick`'s (`warTarget`'s), or, while it is one `n` would fight `outnumbered`, its
 * pick with those refused; 0 for none. Asked once a declaration is to be made (the sides' rules are the dearest part of
 * the turn: asked of every candidate over the bar, the tick of seed 99 was 37 % slower).
 * R139: one across the sea (`overSea(t)`: no land neighbour at home) is refused too while `n` has no lift for it
 * (`noLift`: the two sides do not touch by land, and fewer of its free men may march to its transports than they hold).
 */
export function firstNotOutnumbered(world: World, n: number, pick: (refused: ReadonlySet<number>) => number, overSea: (t: number) => boolean = () => false): number {
  const refused = new Set<number>();
  // R147 (critic run 76, R76-N5): once a target across the sea is refused for want of a lift, so is every one after it
  // across the sea. Japan, refused Siam, went down its list to Iraq, Iran or Finland, whose sides touched its own
  // somewhere by land through their allies, 9,000 km away.
  let liftless = false;
  const refuse = (t: number): boolean => {
    if (!PILE_PROBE.off && tooMany(world, n, t)) return true;
    if (!overSea(t)) return false;
    if (world.warfare && weakAtSea(world, callSides(world, n, t))) return true;
    if (liftless && !LIFT_PROBE.far) return true;
    const no = noLift(world, n, callSides(world, n, t));
    liftless ||= no;
    return no;
  };
  let t = pick(refused);
  while (t !== 0 && refuse(t)) {
    refused.add(t);
    t = pick(refused);
  }
  return t;
}

/** What a war on `t`, a neighbour of `n`'s by a colony only, costs `n` (R82d): SEA_KM_COST a 1,000 km from capital to capital of `t`'s realm. */
export function colonyWarCost(world: World, n: number, t: number): number {
  const nc = world.nations.cols;
  const r = nc.overlord[t] !== 0 ? nc.overlord[t]! : t;
  return (SEA_KM_COST * seaKm(world, nc.capitalX[n]!, nc.capitalY[n]!, nc.capitalX[r]!, nc.capitalY[r]!)) / 1000;
}

/**
 * What a war across the sea on `t` costs `n` in utility (R78b): SEA_KM_COST for each 1,000 km to the capital of `t`'s
 * realm from the nearest of `n`'s transport groups at port, or to its nearest port (`portKm`) if that is further.
 */
export function seaWarCost(world: World, n: number, t: number, portKm: number): number {
  const nc = world.nations.cols;
  const c = world.formations.cols;
  const r = nc.overlord[t] !== 0 ? nc.overlord[t]! : t;
  let km = portKm;
  let cap = Infinity;
  for (const g of transportGroupsAtPort(world, n)) cap = Math.min(cap, seaKm(world, c.x[g.fleet]!, c.y[g.fleet]!, nc.capitalX[r]!, nc.capitalY[r]!));
  if (Number.isFinite(cap)) km = Math.max(km, cap);
  return (SEA_KM_COST * km) / 1000;
}

/**
 * The blocs (R67c-d, ADR-981; the user's choices of 2026-11-12: two only, in the historical track's games only): of
 * the alliances led by a nation with an
 * assured second strike (`blocLeader`), the two strongest (their members' men, `strengths`; the lower id on ties).
 * Their ids; one or none while fewer are so led.
 */
export function blocsOf(world: World, str: Float64Array): Set<number> {
  // A bloc that ended (R80b, ADR-1045; ADR-1031's answer 3): none led by its leader is a bloc again, and the blocs are
  // one, the strongest of the rest: after the Warsaw Pact NATO, Russia's pact outside deterrence and aid.
  const ended = world.track?.blocsEnded() ?? new Set<number>();
  const led = world.alliances.list.filter((a) => blocLeader(world, a.leader) && !ended.has(a.leader));
  const men = (a: (typeof led)[number]): number => a.members.reduce((t, m) => t + (str[m] ?? 0), 0);
  return new Set(led.sort((a, b) => men(b) - men(a) || a.id - b.id).slice(0, ended.size > 0 ? 1 : 2).map((a) => a.id));
}

/**
 * Whether a war of `n` on `t` would set the two blocs against each other (R67d, ADR-981): `n` of one, and of `t`'s
 * side (`t`, the overlord that would lead its defence, their alliances and guarantors: `declareWar`'s callers) one of
 * the other.
 */
export function deterred(world: World, n: number, t: number, blocs: ReadonlySet<number>): boolean {
  if (blocs.size < 2) return false;
  const al = world.alliances;
  const mine = al.allianceOf(n);
  if (!mine || !blocs.has(mine.id)) return false;
  const d = world.nations.cols.overlord[t] || t;
  const other = (x: number): boolean => {
    const a = al.allianceOf(x);
    return a !== undefined && a.id !== mine.id && blocs.has(a.id);
  };
  for (const x of [t, d]) if (other(x) || al.guarantorsOf(x).some(other)) return true;
  return false;
}

/** The years of the historical focus after the track (R74e-f, R75a; `focusAfterTrack`). */
export const FOCUS_YEARS = 3;
/** The share of its declarations a nation makes on the focus's second day, rising from it to all at its end. */
export const FOCUS_FLOOR = 0.4;
/**
 * The first day of the bloc era (R76a; critic run 66, R66-N1): a track that ends before it held back no blocs and no
 * years of wars, and history's alignment there is the world at war, so it has no focus after it.
 */
export const FOCUS_FROM_DAY = dayOfIso('1946-01-01');

/**
 * The historical focus after the track (ROADMAP R75a, as Hearts of Iron IV's; critic run 65, R65-N2 and N3): the
 * share of its usual declarations the AI makes, 1 in a game that has no track or has not ended it. None on the day the
 * track ends (R65-N2: NATO's war on Yugoslavia in the end hour), then FOCUS_FLOOR, rising to 1 over FOCUS_YEARS: the
 * wars 38 years of the track held back come by degrees, not at once (R65-N3). While it is under 1 the blocs are closed
 * (`strategicAi`): no nation joins or founds an alliance a bloc's leader leads, so the world keeps the alignment the
 * track gave it (R65-N2: India and Austria in the blocs within the hour). Only for an end from FOCUS_FROM_DAY on
 * (R76a, R66-N1): a replay left in 1938-45 goes on as plain 1938 would.
 */
export function focusAfterTrack(world: World): number {
  const t = world.track;
  if (!t?.ended || !Number.isFinite(t.endedAt)) return 1;
  if (world.startDay + Math.floor(t.endedAt / 24) < FOCUS_FROM_DAY) return 1;
  const since = world.tick - t.endedAt;
  if (since < 24) return 0;
  return Math.min(1, FOCUS_FLOOR + ((1 - FOCUS_FLOOR) * since) / (FOCUS_YEARS * 8760));
}

/** Switches for measurement (R67c-d): the blocs' rules off. Never set in the game. */
export const BLOC_PROBE: { lastingOff?: boolean; deterrenceOff?: boolean } = {};
/** Diagnostics only (`tools/diag/pileSides.ts`): `off` declares as before R82f, the sides not asked. */
export const PILE_PROBE: { off?: boolean } = {};

/**
 * Whether a war of `n` on `t` is across the sea, asked of the war's defender (`t`'s overlord, R145): not a land neighbour,
 * not one at home (`atHome`), or one `n` touches nowhere by control (R167, critic run 79's R79-B1: Argentina on a rebel of
 * Brazil's whose border Brazil held, a neighbour by ownership, declared with no lift on 64015).
 */
export function acrossSea(world: World, n: number, t: number, isNeighbour: (d: number) => boolean, atHome: (d: number) => boolean): boolean {
  const d = world.nations.cols.overlord[t] || t;
  return !isNeighbour(d) || !atHome(d) || !sidesTouch(world, [n], [d]);
}

/**
 * Whether `n`, its army at the border of the war on `t` it chose weeks ago (ROADMAP R97b, `massStep`), would still
 * declare it by the rules of the choice that `whyNotWar` does not hold: its gold, the blocs' deterrence (ADR-981) and
 * the pile of realms (ADR-1042).
 */
export function stillDeclares(world: World, n: number, t: number, blocs: ReadonlySet<number>): boolean {
  const nc = world.nations.cols;
  if (nc.gold[n]! < 0 || nc.bankrupt[n] === 1) return false;
  if (!BLOC_PROBE.deterrenceOff && deterred(world, n, t, blocs)) return false;
  if (world.warfare && !fairGame(world, n, t)) return false;
  // Nor across the sea with no lift for it (R145, critic run 76's R76-B1): a massing's target may be a puppet whose
  // overlord, the war's defender, is no neighbour at home.
  const home = homeByLand(world, n);
  const across = acrossSea(world, n, t, (d) => neighbourMap(world).get(n)?.has(d) === true, (d) => home === null || home.has(d));
  if (across && (noLift(world, n, callSides(world, n, t)) || (world.warfare !== null && weakAtSea(world, callSides(world, n, t))))) return false;
  return PILE_PROBE.off === true || !tooMany(world, n, t);
}

export function strategicAi(world: World): void {
  // The historical track's wars, peaces and pacts are its timeline's (ROADMAP R62e).
  if (!world.settings.aiEnabled || !isDayStart(world.tick) || world.steered) return;
  const day = world.tick / 24;
  const nc = world.nations.cols;
  // Stalemates end (all wars, daily).
  for (const w of [...world.wars.list]) {
    if (w.fightToDeath[0] || w.fightToDeath[1]) continue;
    if ((world.tick - w.startTick) / 24 < STALEMATE_DAYS || Math.abs(w.score) >= STALEMATE_SCORE) continue;
    if (world.tick < (w.stands ?? 0) || world.warfare?.longWar(w)) continue;
    if (w.exhaustion[0] > STALEMATE_EXHAUSTION && w.exhaustion[1] > STALEMATE_EXHAUSTION) makePeace(world, w);
  }
  // The wars being prepared (ROADMAP R97b): each day, their armies to their borders, and the declarations.
  let massBlocs: ReadonlySet<number> | undefined;
  let aloneMap: Map<number, Set<number>> | undefined;
  massStep(world, day, (n, t) => {
    massBlocs ??= world.track?.ended && world.warheads.size > 0 ? blocsOf(world, strengths(world)) : new Set<number>();
    return stillDeclares(world, n, t, massBlocs);
  }, (n, t) => {
    // Whether `t` is `n`'s one living neighbour (ROADMAP R123): asked as a massing runs out, rarely.
    aloneMap ??= neighbourMap(world);
    return [...(aloneMap.get(n) ?? [])].every((m) => m === t || world.nations.cols.living[m] !== 1);
  });
  const actors: number[] = [];
  world.nations.forEach((n) => {
    // The diplomacy's layer of the AI (ADR-759).
    if (nc.living[n] === 1 && aiRuns(world, n, AiLayer.diplomacy) && nc.overlord[n] === 0 && (day + n) % STAGGER === 0) actors.push(n);
  });
  if (actors.length === 0 && !isMonthStart(world.startDay, world.tick)) return;
  const nb = neighbourMap(world);
  const str = strengths(world);
  const al = world.alliances;
  const { withAllies, defence } = sides(world, str);
  // The two blocs (R67c-d): in a game of the historical track only (the user's decision of 2026-11-12, ADR-981: in
  // every game the two blocs, never at war with each other, took the rest of the world: one nation over 40 % of the
  // world's income on 5 of the sweep's 10 seeds), once it has ended or been left; none before any nation holds an arsenal.
  const blocs = world.track?.ended && world.warheads.size > 0 ? blocsOf(world, str) : new Set<number>();
  // The great powers, once rivals part (PLAN 7.53b; none before: no join is refused for them).
  const greats = rivalsPart(world) ? greatPowers(world, str) : new Set<number>();
  // The historical focus (R75a): declarations eased in, the blocs closed while it lasts.
  const focus = focusAfterTrack(world);
  const open = (a: { leader: number }): boolean => focus >= 1 || !blocLeader(world, a.leader);
  // The powers of the world and the sea, who land across any sea (R74h, R76c): made at the first declaration weighed.
  let powers: ReadonlySet<number> | undefined;
  for (const n of actors) {
    const neighbours = [...(nb.get(n) ?? [])].sort((a, b) => a - b);
    // War.
    const wars = warsOf(world, n);
    // Not while it prepares one (R97b): one war is prepared at a time.
    // The day's draw first (R97b): it reads the seed, the day and the nation alone, and the targets are weighed (the
    // dearest part of the turn, and the borders' armies since R97b) only on a day it would declare.
    const draws = hashToUnit(hash32(world.seed, day, n, SALT_WAR)) < (focus * (world.warfare?.declares ?? DECLARE_P) * nc.aggression[n]!) / 100;
    if (draws && wars < MAX_WARS && !world.massing.has(n) && nc.aggression[n]! >= PACIFIST_BELOW && nc.gold[n]! >= 0 && nc.bankrupt[n] !== 1) {
      powers ??= seaPowers(world, str);
      // Not a neighbour barred after a massing given up, nor, in a war already, one at whose border its army is not (R97b).
      let home: Set<number> | null | undefined;
      const atHome = (t: number): boolean => {
        if (home === undefined) home = homeByLand(world, n);
        return home === null || home.has(t);
      };
      const beside = world.warfare ? byLand(world, n, nb) : neighbours;
      const never = unprepared(world, n, beside, day, wars, atHome);
      // Who fights the target already fights beside it, in a time of small peaces (R526), and the friend who stands by it against the target or who guards that (R529).
      const others = (t: number): number[] => [...new Set([...foesOf(world, n, t), ...friendsOf(world, n, [t, ...al.guarantorsOf(t)])])];
      const attack = world.warfare ? (t: number): number => withAllies(n) + others(t).reduce((s, x) => s + str[x]!, 0) : withAllies(n);
      const target = (refused: ReadonlySet<number>): number => warTarget(world, n, beside, attack, (t) => defence(t, n), wars, wars === 0 ? restlessOf(world, n) : 0, blocs, powers, never.size === 0 ? refused : new Set([...never, ...refused]));
      const best = target(new Set());
      if (best !== 0) {
        // Not one it would fight outnumbered over PILE_REALMS realms to 1 (R82f, ADR-1042): its next best, if any.
        // Nor one across the sea it has no lift for (R139, `noLift`).
        // Over the sea is asked of the war's defender (R145, R76-B1): a puppet beside `n` brings its overlord, from
        // across the sea, as the war's head (`declareWar`).
        const overSea = (x: number): boolean => acrossSea(world, n, x, (d) => beside.includes(d), atHome);
        const t = firstNotOutnumbered(world, n, (refused) => (refused.size === 0 ? best : target(refused)), overSea);
        // A nation at peace with a border to its target brings its army there first (R97b, `beginMassing`).
        if (t !== 0 && !beginMassing(world, n, t, day, atHome(t))) declareWar(world, n, t);
      }
    }
    // Alliances against a threat.
    if (!al.allianceOf(n)) {
      const threat = neighbours.find((t) => nc.aggression[t]! >= THREAT_AGGRESSION && str[t]! > THREAT_RATIO * Math.max(1, str[n]!) && !world.wars.atWar(n, t));
      if (threat !== undefined && hashToUnit(hash32(world.seed, day, n, SALT_ALLY)) < ALLY_P) {
        // A great power does not join one that holds another (PLAN 7.53b: rivals apart).
        const options = neighbours.map((m) => al.allianceOf(m)).filter((a) => a && open(a) && !a.members.includes(threat) && canJoin(world, n, a) && !(greats.has(n) && a.members.some((m) => greats.has(m))));
        const join = options.sort((a, b) => b!.members.reduce((s, m) => s + str[m]!, 0) - a!.members.reduce((s, m) => s + str[m]!, 0) || a!.id - b!.id)[0];
        if (join && al.join(n, join)) world.out.emit(world.tick, EventKind.AllianceJoined, n, join.id, NaN, NaN);
        else {
          const partner = [...(nb.get(threat) ?? [])].sort((a, b) => a - b).find((m) => m !== n && nc.living[m] === 1 && !al.allianceOf(m) && nc.overlord[m] === 0 && !(greats.has(n) && greats.has(m)) && noWarAmong(world, [n, m]) && open({ leader: n }));
          const a = partner !== undefined ? al.create(n, [partner], 'alliance.defensive', 40) : null;
          if (a) for (const m of a.members) world.out.emit(world.tick, EventKind.AllianceJoined, m, a.id, NaN, NaN);
        }
      }
    }
  }
  if (isMonthStart(world.startDay, world.tick)) {
    coalition(world, nb, str, greats, open);
    rivalsApart(world, str, greats, blocs);
    if (blocs.size === 2) blocAid(world, blocs);
  }
}

/** The share of its income a bloc's leader gives a month to each war it aids (R67e, ADR-990). */
export const AID_SHARE = 0.05;
/** The most wars a bloc's leader aids in a month. */
export const AID_WARS = 3;
/** The template of the volunteers, raised from the giver's men and gold for the aided. */
const VOLUNTEERS = 'infantry_div';

/**
 * Rivalry by proxies (R67e, ADR-990; the user's choice of 2026-11-12): monthly, in a war where a side of nations of
 * neither bloc faces a member of one, the other bloc's leader aids that side's first nation (its leader, else the
 * first free one): AID_SHARE of its income in gold, and while the side is losing (its score) a division of
 * volunteers, its men and price the giver's, queued for the aided. At most AID_WARS wars a giver a month, by war id; a
 * giver at war with the aided, or not living, gives nothing. A `BlocAid` row each month it gives.
 */
export function blocAid(world: World, blocs: ReadonlySet<number>): void {
  const nc = world.nations.cols;
  const al = world.alliances;
  const blocOf = (n: number): number => {
    const a = al.allianceOf(n);
    return a && blocs.has(a.id) ? a.id : 0;
  };
  const leader = new Map([...blocs].map((id) => [id, al.list.find((a) => a.id === id)!.leader]));
  const given = new Map<number, number>();
  for (const war of [...world.wars.list].sort((a, b) => a.id - b.id)) {
    for (const s of [0, 1] as const) {
      const [mine, theirs] = [war.sides[s], war.sides[1 - s]!];
      const foe = theirs.map(blocOf).find((b) => b !== 0) ?? 0;
      if (foe === 0 || mine.some((n) => blocOf(n) !== 0)) continue;
      const aided = mine.find((n) => nc.living[n] === 1 && nc.overlord[n] === 0);
      const giver = leader.get([...blocs].find((b) => b !== foe)!)!;
      if (aided === undefined || nc.living[giver] !== 1 || world.wars.atWar(giver, aided) || (given.get(giver) ?? 0) >= AID_WARS) continue;
      const gold = Math.min(AID_SHARE * Math.max(0, nc.income[giver]!), Math.max(0, nc.gold[giver]!));
      if (gold <= 0) continue;
      given.set(giver, (given.get(giver) ?? 0) + 1);
      nc.gold[giver] = nc.gold[giver]! - gold;
      nc.gold[aided] = nc.gold[aided]! + gold;
      const losing = (s === ATTACKERS ? war.score : -war.score) < 0;
      if (losing) volunteers(world, giver, aided);
      world.out.emit(world.tick, EventKind.BlocAid, giver, aided, nc.capitalX[aided]!, nc.capitalY[aided]!);
    }
  }
}

/** A division of VOLUNTEERS for `aided`, its men and gold `giver`'s, queued as a levy is; false when it cannot pay. */
function volunteers(world: World, giver: number, aided: number): boolean {
  const rules = world.rules;
  // By the track's ids (aid comes only in its games).
  const t = world.track?.templates.get(VOLUNTEERS) ?? -1;
  const rule = t >= 0 ? rules!.templates[t]! : undefined;
  const nc = world.nations.cols;
  if (!rule || nc.manpower[giver]! < rule.manpower || nc.gold[giver]! < rule.gold) return false;
  nc.manpower[giver] = nc.manpower[giver]! - rule.manpower;
  nc.gold[giver] = nc.gold[giver]! - rule.gold;
  // Queued for the aided with its own men put back: the giver's men stand in for them.
  nc.manpower[aided] = nc.manpower[aided]! + rule.manpower;
  return levyFormation(world, aided, t) !== 0;
}

/** Monthly: unaligned neighbours of a hegemon (> HEGEMON_SHARE of world income) ally; and of the worst nuclear pariah (PLAN 6.5b). */
function coalition(world: World, nb: Map<number, Set<number>>, str: Float64Array, greats: Set<number>, open: (a: { leader: number }) => boolean): void {
  const nc = world.nations.cols;
  let total = 0;
  let top = 0;
  world.nations.forEach((n) => {
    if (nc.living[n] !== 1) return;
    total += Math.max(0, nc.income[n]!);
    if (top === 0 || nc.income[n]! > nc.income[top]!) top = n;
  });
  const hegemon = top !== 0 && total > 0 && nc.income[top]! / total > HEGEMON_SHARE ? top : 0;
  if (hegemon !== 0) coalitionAbout(world, nb, str, greats, open, hegemon);
  const pariah = worstPariah(world);
  if (pariah !== 0 && pariah !== hegemon) coalitionAbout(world, nb, str, greats, open, pariah, 'alliance.pariah');
}

/**
 * The unaligned neighbours of `top` form or join an alliance named `nameKey`: a coalition about a
 * hegemon, the first of its name; a league about a pariah (PLAN 6.5b), one that does not have it.
 */
function coalitionAbout(world: World, nb: Map<number, Set<number>>, str: Float64Array, greats: Set<number>, open: (a: { leader: number }) => boolean, top: number, nameKey = 'alliance.coalition'): void {
  const nc = world.nations.cols;
  const al = world.alliances;
  const members = [...(nb.get(top) ?? [])]
    .filter((m) => nc.living[m] === 1 && nc.overlord[m] !== top && nc.overlord[m] === 0 && !al.allied(m, top))
    .sort((a, b) => str[b]! - str[a]! || a - b);
  const existing = al.list.find((a) => a.nameKey === nameKey && (nameKey === 'alliance.coalition' || !a.members.includes(top)));
  for (const m of members) {
    if (al.allianceOf(m)) continue;
    if (existing) {
      // A great power does not join one that holds another (PLAN 7.53b).
      if (greats.has(m) && existing.members.some((x) => greats.has(x))) continue;
      if (open(existing) && canJoin(world, m, existing) && al.join(m, existing)) world.out.emit(world.tick, EventKind.AllianceJoined, m, existing.id, NaN, NaN);
    }
  }
  if (!existing) {
    // One great power at most among its founders (PLAN 7.53b), the strongest.
    let great = false;
    const free = members.filter((m) => {
      if (al.allianceOf(m)) return false;
      if (!greats.has(m)) return true;
      if (great) return false;
      return (great = true);
    });
    if (free.length >= 2 && noWarAmong(world, free) && open({ leader: free[0]! })) {
      const a = al.create(free[0]!, free.slice(1), nameKey, 50);
      if (a) for (const m of a.members) world.out.emit(world.tick, EventKind.AllianceJoined, m, a.id, NaN, NaN);
    }
  }
}
