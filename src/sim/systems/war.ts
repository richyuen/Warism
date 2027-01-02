/**
 * Wars v1 (SPEC §3.5, §7 Peace; PLAN 1.16): declaration, war score, exhaustion, peace.
 *
 * Declaration (`declareWar`): rejected for dead nations, self, an existing war, a truce, an
 * overlord–puppet pair, allies, two puppets of one overlord, a nation and the puppet of its
 * ally (`bond`, PLAN 3.8), or when one of the two that would lead the sides is overrun (see
 * Capitulation; PLAN 3.12Rr1). Each leader brings its puppets and its alliance (PLAN 1.17);
 * the defender also gains its guarantors (each with its puppets). A puppet, of either side, and an
 * ally of the attacker join only within WAR_REACH_KM of the other leader's realm (`inReach`, ROADMAP
 * R53l, ADR-887): the defender's allies and guarantors keep their pact wherever they are; the
 * colonies of either an ocean away stay at peace (critic run 54: "United Kingdom +35 ⚔ Brazil", 31
 * of the 35 puppets). Of those, a nation with a bond
 * to a nation of the other side stays out, with its puppets (PLAN 3.8c). A side fights to the death when its
 * leader's (its first nation's) flag is set (God Mode can change it per war with `setWarFightToDeath`).
 *
 * Daily (00:00), when any war exists, the day's land tallies (`LandCounts`) give the land owned
 * per nation and the land occupied per (owner, controller) pair. Land is km², not cells (ADR-57):
 * a Miller cell in the far north covers a quarter of the ground of one at the equator, and by
 * cells Siberia weighed twice its land in every share below. Per war, with side A = attackers,
 * D = defenders:
 *   held(X→Y)  = km² owned by Y's side and controlled by X's side
 *   occ(X→Y)   = held(X→Y) ÷ min(land(Y), REL_CAP × land(X)), at most 1
 *   share(X→Y) = held(X→Y) ÷ land(Y), the true share
 *   score = clamp(200 × (occ(A→D) − occ(D→A)) + capitalBonus, −100, 100)
 *   exhaustion(X) = min(100, 0.1·days + 80·(1 − men/startMen) + 60·share(other→X))
 * The score is relative to the smaller party (critic B1, 2026-10-03): against a victim much
 * larger than the occupiers, a conquest the size of the occupiers' own land counts like half of
 * an equal's. With the true share alone, no war against a large nation scored above a white
 * peace, so the largest nations never lost land.
 * A side sues for peace when its leader is broke (gold < 0 or bankrupt), its exhaustion is
 * ≥ EXHAUSTED, or its score is ≤ −CRUSHED, unless either side fights to the death. A suit by
 * exhaustion alone is refused by a winner not itself worn (exhaustion ≤ PEACE_ACCEPT_EXHAUSTION)
 * that still gains ground (a new most of the other's land held within GAIN_DAYS; `refusesSuit`,
 * PLAN 7.27c, ADR-521), unless a nuclear shock is on the suing side (the strike's peace response,
 * PLAN 6.5a): until then a defender that lost a token army sued at once, and a winner
 * gaining ground at its fastest kept a fifth of the land (seed 732, Germany v the Soviet Union). The side
 * with the higher score (the attackers on a tie) wins and the terms follow |score|:
 *   < WHITE_PEACE: white peace, every occupation between the sides reverts;
 *   otherwise the winner annexes every cell of the losers that it occupies (critic B1, ADR-51:
 *   until 2026-10-03 only round(|score|/100 × occupied), so a war worth score 20 kept a fifth of
 *   a conquest that was small to begin with, and the map hardly changed at a peace); the losers'
 *   occupations of the winners revert; then the settlement's pockets go with the land round them
 *   (`settlePockets`, PLAN 7.80b, ADR-644): a piece of a loser's of at most POCKET_CELLS left
 *   wholly inside the winners' land goes to a winner, a piece of just-annexed land so inside the
 *   losers' back to a loser; never a capital's piece nor a nation's largest;
 *   ≥ PUPPET_SCORE: when the annexed land is at least PUPPET_SHARE of the losers' land, the
 *   loser's leader also becomes a puppet of the winner's leader, and leaves the wars it fights
 *   against its new realm and that realm's allies (`leaveBondedWars`, PLAN 3.8d);
 *   a losing leader left with less than SMALL_STATE_KM2 is annexed whole instead, and its puppets,
 *   now the winner's, leave their wars in the same way (PLAN 3.8d2); so is one founded in play
 *   (`isFounded`) left with less than STATELET_KM2 (PLAN 7.3d2).
 * Capitulation: a side with share(other→side) ≥ CAPITULATE, or whose leader has lost that share
 * of its own land to occupiers of any war, has lost, fight to the death or not: peace at ±100 on
 * the spot. (An overrun fight-to-the-death nation used to stay at war for good and kept its
 * occupiers' war slots and exhaustion pinned.) A people that rose neither capitulates nor sues
 * while a fortress of its own stands (`holdsOut`, ROADMAP R528), a free state's in arms while one does in the land that hangs together with its capital's (`inArms`, R536); and in a war between states of a time of small peaces, a small one whose capital is wanted
 * and is a fortress that stands does not capitulate (`forItsLife`).
 * Deadlock: a war older than MAX_WAR_DAYS ends on its score, fight to the death or not, and so does
 * one with no land front between its sides for FRONTLESS_DAYS running (PLAN 7.14); in a time of small peaces also one in which
 * for a season nobody fights, besieges or takes land (`quietDays`, ROADMAP R544). Other
 * wars end long before (exhaustion grows 0.1 a day); a fight to the death is five years of
 * total war at most (ADR-47).
 * A peace starts a TRUCE_TICKS truce between the leaders. Capital captures add ±CAPITAL_SCORE,
 * at most ±CAPITAL_BONUS_MAX per war (field capitals fall again and again).
 */
import { traitMod } from '../traits';
import { isDayStart } from '../../shared/calendar';
import { Refusal } from '../../shared/commands';
import { Bond, EventKind, JoinedBy, PEACE_BY_TRACK_END } from '../../shared/events';
import { PEACE_ACCEPT_EXHAUSTION, peaceVerdict } from '../../shared/peace';
import { Terrain } from '../../shared/terrain';
import { annexNation, boundAt, makePuppet, releasePuppet } from './puppets';
import { leaveAlliance } from './alliances';
import { forceMen } from './seaControl';
import { capitalCell } from './capitals';
import { holdsOut } from '../fortresses';
import { destroyFormation } from './elements';
import { endsInPeace, forItsLife, hadOf, hasCause, seatStands, settle, wantsOf, wouldSign } from './settlement';
import { friendsOf, peaceOfUnions, pledgeVoid } from '../unions';
import { leaveOf } from '../footing';
import { fitsOut, leagueCalled, quietDays, smallPeace } from '../warfare';
import { warsWithFront } from './warFront';
import { ATTACKERS, DEFENDERS, type War } from '../wars';
import type { Guarantee } from '../alliances';
import type { LandCounts } from '../landCounts';
import { FlipCause, navOf, type World } from '../world';
import { kmPerCell } from '../data/projection';
import { blocsOf, neighbourMap, strengths } from '../ai/strategic';

export const WHITE_PEACE = 10;
/** The most the battles of a war weigh in its score (ROADMAP R527), as its capitals do. */
export const BATTLE_BONUS_MAX = 50;
const NO_ROUTS: readonly [number, number] = [0, 0];
export const PUPPET_SCORE = 90;
export const EXHAUSTED = 80;
export const CRUSHED = 90;
export const CAPITAL_SCORE = 25;
export const CAPITAL_BONUS_MAX = 2 * CAPITAL_SCORE;
/** A victim side's land counts as at most REL_CAP × the occupiers' own land in the score. */
export const REL_CAP = 2;
/** True share of the losers' land the winners must hold to make the loser's leader a puppet. */
export const PUPPET_SHARE = 0.3;
/** True share of a side's land under enemy occupation at which it capitulates. */
export const CAPITULATE = 0.75;
export const MAX_WAR_DAYS = 5 * 365;
/**
 * A war with no land front between its sides this many days running ends on its score, fight to
 * the death or not (PLAN 7.14, ADR-480; critic run 7: "in the late game wars are few and endless").
 * Measured before (`tools/diag/warFronts.ts`, seeds 1–10 × 50 years, 3,717 wars): 95 % never went
 * 120 days without a front; the 89 that went a year or more were stalemates that ran to the 720 days
 * of the stalemate peace, or fights to the death to 1,767 days, nobody fighting anybody.
 */
export const FRONTLESS_DAYS = 365;
export const TRUCE_TICKS = 24 * 730;
/** The days a ruler fights on for the land or the vassal that rose from it, however it goes, unless broke or overrun (ROADMAP R521, ADR-1411). */
export const RULER_HOLDS_DAYS = 730;
/**
 * A losing leader smaller than this (km² owned after the terms) is annexed by a decisive winner.
 * Until ADR-57 it was 40 cells: 40 cells of the mean area of an owned cell in 1938 (212 km²).
 */
export const SMALL_STATE_KM2 = 8500;
/**
 * A losing leader founded in play (a rebel state, not a nation of the scenario or a revived one)
 * smaller than this after the terms is annexed by a decisive winner too (PLAN 7.3d2, ADR-432):
 * statelets come together again instead of living on as rumps.
 */
export const STATELET_KM2 = 50_000;
// Player peace offers (PLAN 1.33b): accepted by `peaceVerdict` (shared, the menu's rule too: PLAN 7.175c).
export { PEACE_ACCEPT_EXHAUSTION, PEACE_ACCEPT_SCORE } from '../../shared/peace';
/**
 * A side gains ground while it has held more of the other's land than ever before within this many
 * days (PLAN 7.27c): a winner that gains, not worn, refuses a suit by exhaustion.
 */
export const GAIN_DAYS = 30;

/**
 * Whether n was founded in play (PLAN 7.3d2): a rebel state has the people of the land it rose on
 * (PLAN 7.3c); a nation of the scenario has none, and a revived one is its own.
 */
export function isFounded(world: World, n: number): boolean {
  const p = world.nations.cols.people[n]!;
  return p !== 0 && p !== n;
}

/**
 * How far from the other leader's realm (the land it and its puppets control, km) a puppet of either side, or an ally of
 * the attacker, still joins a war (ROADMAP R53l, ADR-887): a border, or a short sea (an airfield's island reach,
 * ISLAND_REACH_KM 450, and some). Farther, it stays at peace.
 */
export const WAR_REACH_KM = 500;

let reachScratch: Int16Array | null = null;
let reachQueue: Int32Array | null = null;

/**
 * Whether nation `x` controls land within WAR_REACH_KM of land the nations `of` control: a breadth-first spread from
 * theirs over land and sea alike, east-west over the seam where the map loops, WAR_REACH_KM / km a cell steps out. In typed arrays, one
 * queue, the nations by id (ROADMAP R220, critic run 90's R90-N3: two `callSides` of a declaration took 90 ms of one
 * 167 ms day of the strategic AI on 7019's year 20, a `Set` asked and a four-cell array made at each of 2 M cells); the
 * cells reached, and so the answer, as before.
 */
export function inReach(world: World, of: readonly number[]): (x: number) => boolean {
  const { controller } = world.cells;
  const W = world.cells.w;
  const N = controller.length;
  const H = N / W;
  const loops = world.settings.loopingMap;
  const R = Math.max(1, Math.round(WAR_REACH_KM / kmPerCell(W, H)));
  if (!reachScratch || reachScratch.length !== N) reachScratch = new Int16Array(N);
  if (!reachQueue || reachQueue.length !== N) reachQueue = new Int32Array(N);
  const dist = reachScratch;
  const queue = reachQueue;
  dist.fill(-1);
  let top = 0;
  for (const n of of) top = Math.max(top, n);
  const mine = new Uint8Array(Math.max(top, world.nations.highWater) + 1);
  for (const n of of) mine[n] = 1;
  let tail = 0;
  for (let c = 0; c < N; c++) {
    if (mine[controller[c]!] !== 1) continue;
    dist[c] = 0;
    queue[tail++] = c;
  }
  let head = 0;
  for (let d = 1; d <= R && head < tail; d++) {
    const end = tail;
    for (; head < end; head++) {
      const c = queue[head]!;
      const x = c % W;
      const y = (c - x) / W;
      // Off the edge of a map that does not loop: the cell itself, which is reached already.
      const l = x > 0 ? c - 1 : loops ? c + W - 1 : c;
      const r = x < W - 1 ? c + 1 : loops ? c - W + 1 : c;
      if (dist[l] === -1) {
        dist[l] = d;
        queue[tail++] = l;
      }
      if (dist[r] === -1) {
        dist[r] = d;
        queue[tail++] = r;
      }
      if (y > 0 && dist[c - W] === -1) {
        dist[c - W] = d;
        queue[tail++] = c - W;
      }
      if (y < H - 1 && dist[c + W] === -1) {
        dist[c + W] = d;
        queue[tail++] = c + W;
      }
    }
  }
  const near = new Uint8Array(mine.length);
  for (let i = 0; i < tail; i++) {
    const o = controller[queue[i]!]!;
    if (o < near.length) near[o] = 1;
  }
  return (x: number): boolean => x >= 0 && x < near.length && near[x] === 1;
}

/** Leaders' puppets join their side. */
export function withPuppets(world: World, leader: number): number[] {
  const out = [leader];
  world.nations.forEach((n) => {
    if (n !== leader && world.nations.cols.overlord[n] === leader && world.nations.cols.living[n] === 1) out.push(n);
  });
  return out;
}

/**
 * Whether a nation of a's realm (a and its puppets) is at war with one of b's. An alliance of
 * a and b would tie each of the one to each of the other (`bond`), so they do not ally then
 * (PLAN 3.8d3).
 */
export function realmsAtWar(world: World, a: number, b: number): boolean {
  const rb = withPuppets(world, b);
  return withPuppets(world, a).some((x) => rb.some((y) => world.wars.atWar(x, y)));
}

/**
 * Why `attacker` may not declare war on `defender`; `Refusal.None` when it may (PLAN 2.17a).
 * War on a puppet is war on its overlord (PLAN 3.8e), so what refuses the one refuses the other; and so it is with a small state and the power that
 * guards it, in a time of small peaces (`defenderOf`: the truce with Austria covers Modena). `alone`: a war that calls nobody (`declareWar`).
 */
export function whyNotWar(world: World, attacker: number, defender: number, alone = false): Refusal {
  const why = whyNotWarOn(world, attacker, defender);
  if (why !== Refusal.None) return why;
  const head = headOf(world, attacker, defender, alone);
  const whyO = head !== defender ? whyNotWarOn(world, attacker, head) : Refusal.None;
  if (whyO !== Refusal.None) return whyO;
  // The two that would lead the sides (PLAN 3.12Rr1, ADR-229): the day's war pass ends at once
  // a war one of whose leaders is overrun, and the other took a truce, or a small state, for
  // a war of no hours.
  const land = world.landCounts();
  return overrun(land, attacker) || overrun(land, head) ? Refusal.Overrun : Refusal.None;
}

/**
 * The player's and God's war (PLAN 7.175a, ADR-780, the user's decision): the bonds in its way
 * are broken, then war is declared. What `whyNotWar` names is broken, until it has nothing more:
 * a truce of the attacker with the defender or its overlord ends; an attacker that is a puppet in
 * the way (of the defender's realm, or one overlord's with the defender) goes free, and a defender
 * that is the attacker's puppet; an attacker allied to the defender or its realm leaves its
 * alliance (it goes on without it). A war refused for anything else (no such nation, the same,
 * a dead one, already at war, overrun) is refused as `declareWar` refuses it, nothing broken.
 * The bonds broken are a `BondsBroken` row before the `WarDeclared`.
 * A partner in a war (`Refusal.Beside`, PLAN 7.189) is refused, unless a bond ties the two (PLAN
 * 7.191, R26-B1): then the bond's break wins, and the attacker first leaves the wars it fights
 * beside the defender or its overlord in (`leaveWarsBeside`; the new war is the cost).
 */
export function forceWar(world: World, attacker: number, defender: number): Refusal {
  const nc = world.nations.cols;
  const known = world.nations.has(attacker) && world.nations.has(defender);
  const head = known ? defenderOf(world, attacker, defender) : defender;
  const partners = head !== defender ? [defender, head] : [defender];
  const bonded = known && partners.some((p) => bond(world, attacker, p) !== Refusal.None);
  const side = known && partners.some((p) => beside(world, attacker, p));
  const hard = (why: Refusal): boolean => why !== Refusal.None && why !== Refusal.Truce && why !== Refusal.Subject && why !== Refusal.Allied && why !== Refusal.SameOverlord && why !== Refusal.AlliedRealm && !(why === Refusal.Beside && bonded);
  // A partner with no bond: refused before anything (a truce among them) is broken.
  const first = side && !bonded && whyNotWar(world, attacker, defender) === Refusal.Truce ? Refusal.Beside : whyNotWar(world, attacker, defender);
  // Overrun is judged only once the bonds pass: asked first of the leaders as they will stand.
  const lead = head === attacker ? defender : head;
  const land = world.landCounts();
  const overrunNow = world.nations.has(attacker) && world.nations.has(lead) && (overrun(land, attacker) || overrun(land, lead));
  if (hard(first) || overrunNow || (lead !== defender && hard(whyNotWarOn(world, attacker, lead)))) {
    declareWar(world, attacker, defender); // refused: its `WarRejected`
    return hard(first) ? first : overrunNow ? Refusal.Overrun : whyNotWarOn(world, attacker, lead);
  }
  if (side && bonded) leaveWarsBeside(world, attacker, partners);
  let broke = 0;
  const al = world.alliances;
  for (let step = 0; step < 8; step++) {
    const why = whyNotWar(world, attacker, defender);
    if (why === Refusal.None || hard(why)) break;
    const o = defenderOf(world, attacker, defender);
    if (why === Refusal.Truce) {
      const before = world.wars.truces.length;
      world.wars.truces = world.wars.truces.filter((t) => !((t.a === attacker || t.b === attacker) && [defender, o].includes(t.a === attacker ? t.b : t.a) && t.untilTick > world.tick));
      if (world.wars.truces.length === before) break;
      broke |= Bond.truce;
    } else if (why === Refusal.Subject || why === Refusal.SameOverlord || (why === Refusal.AlliedRealm && nc.overlord[attacker] !== 0 && !al.allied(attacker, o) && !al.allied(attacker, defender))) {
      // The attacker a puppet in the way goes free; else the defender, the attacker's puppet.
      if (nc.overlord[attacker] !== 0) releasePuppet(world, attacker);
      else if (o === attacker) releasePuppet(world, defender);
      else break;
      broke |= Bond.puppet;
    } else {
      // Allied, or an ally of the defender's realm: the attacker leaves its alliance.
      if (al.allianceOf(attacker) === undefined) break;
      leaveAlliance(world, attacker);
      broke |= Bond.alliance;
    }
  }
  const why = whyNotWar(world, attacker, defender);
  if (broke !== 0) world.out.emit(world.tick, EventKind.BondsBroken, attacker, defender, NaN, broke);
  declareWar(world, attacker, defender);
  return why;
}

/** Whether `n` has CAPITULATE of its own land under occupiers, of whatever war (the capitulation's rule). */
export function overrun(land: LandCounts, n: number): boolean {
  return (land.owned[n] ?? 0) > 0 && land.lost[n]! >= CAPITULATE * land.owned[n]!;
}

function whyNotWarOn(world: World, attacker: number, defender: number): Refusal {
  const nc = world.nations.cols;
  if (!world.nations.has(attacker) || !world.nations.has(defender)) return Refusal.NoNation;
  if (attacker === defender) return Refusal.SameNation;
  if (nc.living[attacker] !== 1 || nc.living[defender] !== 1) return Refusal.DeadNation;
  if (world.wars.atWar(attacker, defender)) return Refusal.AtWar;
  if (world.wars.inTruce(attacker, defender, world.tick)) return Refusal.Truce;
  // A bond first: `forceWar` breaks it, and leaves the wars fought beside (PLAN 7.191, R26-B1). A
  // partner with none is refused, nothing broken (PLAN 7.189, R25-B1: the attacker would be out of
  // its war with no peace).
  const tie = bond(world, attacker, defender);
  if (tie !== Refusal.None) return tie;
  return beside(world, attacker, defender) ? Refusal.Beside : Refusal.None;
}

/** Whether `a` and `b` fight on one side in a war (PLAN 7.189). */
export function beside(world: World, a: number, b: number): boolean {
  return world.wars.list.some((w) => w.sides.some((side) => side.includes(a) && side.includes(b)));
}

/**
 * What ties a and b so that they do not go to war (PLAN 3.8, the critic's R3-B4), or
 * `Refusal.None`: one is the other's puppet, they are allies, both are puppets of one overlord,
 * or one of them or its overlord is the ally of the other or of its overlord. (Until then only
 * the first two: the United Kingdom declared war on a puppet of its ally France, and France's
 * other puppets came with it.) An overlord's own overlord is not looked at.
 */
export function bond(world: World, a: number, b: number): Refusal {
  const nc = world.nations.cols;
  const al = world.alliances;
  if (nc.overlord[a] === b || nc.overlord[b] === a) return Refusal.Subject;
  if (al.allied(a, b)) return Refusal.Allied;
  const ra = nc.overlord[a] || a;
  const rb = nc.overlord[b] || b;
  if (ra === rb) return Refusal.SameOverlord;
  return al.allied(ra, rb) || al.allied(a, rb) || al.allied(ra, b) ? Refusal.AlliedRealm : Refusal.None;
}

/**
 * `n` has got a bond while at war (PLAN 3.8d: an overlord at a peace, or a new one when its
 * overlord is annexed). It leaves every war in
 * which a nation of the other side now has a `bond` with it, and its puppets of that side leave
 * with it. Such a war goes on without them, or ends when their side is left empty; nothing is
 * signed and no truce begins (the bond keeps the peace); a war that ends so has its row
 * (`WarEnded`, PLAN 3.12Rn). Between each that left and each nation
 * it is no longer at war with, the land held goes back to its owner, as at a white peace. The
 * side's men at the start are scaled to those who stay, so its losses read as before.
 */
export function leaveBondedWars(world: World, n: number): void {
  leaveWars(world, n, (_own, enemies) => enemies.some((o) => bond(world, n, o) !== Refusal.None));
}

/**
 * `n` breaks a bond with a partner in its wars (PLAN 7.191, R26-B1: a puppet's Force war on its
 * overlord, an ally's on its ally, a rebel's war of independence): it leaves, as `leaveBondedWars`
 * leaves, every war in which one of `partners` fights on its side.
 */
export function leaveWarsBeside(world: World, n: number, partners: readonly number[]): void {
  leaveWars(world, n, (own) => partners.some((p) => p !== n && own.includes(p)));
}

/** `n` turns on `foe` (ROADMAP R536, `risings.ts`): it leaves the wars it fights at its side and the alliance they share, told as the bonds a forced war breaks are (`forceWar`). */
export function turnOn(world: World, n: number, foe: number): void {
  if (beside(world, n, foe)) leaveWarsBeside(world, n, [foe]);
  if (!world.alliances.allied(n, foe)) return;
  leaveAlliance(world, n);
  world.out.emit(world.tick, EventKind.BondsBroken, n, foe, NaN, Bond.alliance);
}

/**
 * `n` and its puppets of its side leave every war in which `foe` fights on the other side (ROADMAP R62g1: the historical
 * track's armistices), as `leaveBondedWars` leaves.
 */
export function leaveWarsAgainst(world: World, n: number, foe: number): void {
  leaveWars(world, n, (_own, enemies) => enemies.includes(foe));
}

/**
 * One that came to help in a rising's war goes home (ROADMAP R521, ADR-1411): out of the war against `foe` with its realm, its
 * land its own again, and a truce. False: it is no such helper. On its day, or when its capital falls (`captureCapital`).
 */
export function helperGoesHome(world: World, n: number, foe: number): boolean {
  if (world.wars.between(n, foe)?.war.rising?.friends.includes(n) !== true) return false;
  layDown(world, n, foe);
  return true;
}

/** `n` lays down its war with `m` (ROADMAP R536: they have one enemy from today): out of it with its realm, the land each held of the other's its own again, and a truce. */
export function layDown(world: World, n: number, m: number): void {
  leaveWarsAgainst(world, n, m);
  world.wars.truces.push({ a: n, b: m, untilTick: world.tick + TRUCE_TICKS });
}

/** `n` and its puppets of a side leave each war `leaves(its side, the enemies)` names (`leaveBondedWars`). */
function leaveWars(world: World, n: number, leaves: (own: readonly number[], enemies: readonly number[]) => boolean): void {
  const realm = withPuppets(world, n);
  const parted: [number, number][] = [];
  let men: Map<number, number> | null = null;
  for (const war of [...world.wars.list]) {
    const s: number = war.sides[ATTACKERS].includes(n) ? ATTACKERS : war.sides[DEFENDERS].includes(n) ? DEFENDERS : -1;
    if (s < 0) continue;
    const enemies = war.sides[1 - s]!;
    if (!leaves(war.sides[s]!, enemies)) continue;
    const leaving = war.sides[s]!.filter((m) => realm.includes(m));
    men ??= menOf(world);
    const of = (side: number[]): number => menIn(war, side, men!);
    const before = of(war.sides[s]!);
    world.wars.leave(war, leaving);
    // The war is over when they were the last of their side: the log says so (PLAN 3.12Rn: it
    // declared the war and never ended it).
    if (!world.wars.list.includes(war)) world.out.emit(world.tick, EventKind.WarEnded, enemies[0]!, n, NaN, NaN);
    // A war that goes on without it: the log says it left (PLAN 7.190, critic run 25's 1).
    else world.out.emit(world.tick, EventKind.WarLeft, n, enemies[0]!, NaN, NaN);
    if (before > 0) war.startMen[s] = war.startMen[s]! * (of(war.sides[s]!) / before);
    for (const m of leaving) for (const o of enemies) parted.push([m, o]);
  }
  const free = parted.filter(([m, o]) => !world.wars.atWar(m, o));
  if (free.length === 0) return;
  const key = (a: number, b: number): number => a * 65536 + b;
  const back = new Set<number>();
  for (const [m, o] of free) back.add(key(m, o)).add(key(o, m));
  const { owner, controller } = world.cells;
  for (let c = 0; c < owner.length; c++) {
    const o = owner[c]!;
    if (controller[c] !== o && back.has(key(o, controller[c]!))) world.setController(c, o, false, FlipCause.peace);
  }
}

/** The pledges between the two sides lapse, and which they were: to be told (`GuaranteeLapsed`) after the war they lapse by. */
export function lapsePledges(world: World, a: readonly number[], d: readonly number[]): Guarantee[] {
  const al = world.alliances;
  const lapsed = al.guarantees.filter((g) => (a.includes(g.guarantor) && d.includes(g.target)) || (d.includes(g.guarantor) && a.includes(g.target)));
  if (lapsed.length > 0) {
    al.guarantees = al.guarantees.filter((g) => !lapsed.includes(g));
    al.changed();
  }
  return lapsed;
}

/** The pledges a rising's war broke stand again with its peace, between nations that live and are free (ROADMAP R521); not one that is void since (ROADMAP R529), nor one that ran out (ROADMAP R555). */
export function pledgesBack(world: World, lapsed: readonly (readonly [number, number])[]): void {
  const al = world.alliances;
  const nc = world.nations.cols;
  for (const [guarantor, target] of lapsed) {
    if ([guarantor, target].some((n) => nc.living[n] !== 1 || nc.overlord[n] !== 0) || pledgeVoid(world, guarantor, target) || world.pledges?.over(world, guarantor, target) || al.guarantees.some((g) => g.guarantor === guarantor && g.target === target)) continue;
    al.guarantees.push({ guarantor, target });
    al.changed();
  }
}

/**
 * Who leads the defenders of a war that `attacker` declares on `target`: the overlord of a puppet (PLAN 3.8e). In a time of small peaces, of a small
 * state (`peace.small`), the strongest of the powers that guarantee it, before any other one that borders on either, if its army is
 * the larger (ROADMAP R529): a war on Modena is one on Austria, and its peace Austria's to make. Before, the small state led the powers that came to its
 * help, and as its one town fell they gave land up with it (seed 2, 1869: Austria, unbeaten, Lombardy on the sixth day); and one in a truce with the
 * attacker let it be taken (seed 1: Modena and Parma, 1848 and 1850). Nor in a quarrel of those two alone (`Warfare.alone`, ROADMAP R555). None that is at war with the attacker already, that guarantees it or is
 * guaranteed by it, or is overrun. Else `target` itself. `known`: the strengths and the borders, where many are asked for at once.
 */
export function defenderOf(world: World, attacker: number, target: number, known?: { str: Float64Array; borders: ReadonlyMap<number, ReadonlySet<number>> }): number {
  const nc = world.nations.cols;
  if (nc.overlord[target] !== 0) return nc.overlord[target]!;
  const al = world.alliances;
  if (!world.warfare || al.guarantorsOf(target).length === 0 || hadOf(world, target) > world.warfare.peace.small || world.warfare.alone(world, attacker, target)) return target;
  const { str, borders } = known ?? { str: strengths(world), borders: neighbourMap(world) };
  const land = world.landCounts();
  const near = (g: number): boolean => borders.get(g)?.has(target) === true || borders.get(g)?.has(attacker) === true;
  const pledged = (g: number): boolean => al.guarantees.some((x) => (x.guarantor === g && x.target === attacker) || (x.guarantor === attacker && x.target === g));
  let best = target;
  for (const g of al.guarantorsOf(target)) {
    if (g === attacker || nc.living[g] !== 1 || nc.overlord[g] !== 0 || str[g]! <= str[target]! || pledged(g) || world.wars.atWar(attacker, g) || overrun(land, g)) continue;
    if (best === target || (near(g) && !near(best)) || (near(g) === near(best) && str[g]! > str[best]!)) best = g;
  }
  return best;
}

/** Who leads the defenders of the war; `alone`: nobody but an overlord, for that calls no guarantor. */
const headOf = (world: World, attacker: number, target: number, alone: boolean): number => (alone ? world.nations.cols.overlord[target] || target : defenderOf(world, attacker, target));

/**
 * The two sides a declaration of `attacker` on `target` calls (`declareWar`, the rules at its head), with no change to
 * the world: the attackers, then the defenders, each leader first. Asked by the AI before it declares (ROADMAP R82f,
 * ADR-1042: the sides it would face, not its guess of them). `whyNotWar` is not asked.
 */
export function callSides(world: World, attacker: number, target: number, alone = false): [number[], number[]] {
  const nc = world.nations.cols;
  const defender = headOf(world, attacker, target, alone);
  // Each side: leader + puppets, then its alliance (+ their puppets); defenders also gain their
  // guarantors. Nobody joins against a truce partner or twice.
  const al = world.alliances;
  const allies = (n: number): number[] => al.allianceOf(n)?.members.filter((m) => m !== n) ?? [];
  const live = (m: number): boolean => world.nations.has(m) && nc.living[m] === 1;
  const called: [number[], number[]] = [[], []];
  const order: number[] = [];
  const add = (s: number, enemyLeader: number, m: number): void => {
    for (const x of withPuppets(world, m)) {
      if (!live(x) || called[0].includes(x) || called[1].includes(x)) continue;
      if (x !== attacker && x !== defender && world.wars.inTruce(x, enemyLeader, world.tick)) continue;
      called[s]!.push(x);
      order.push(x);
    }
  };
  // Where the blocs are (the track's games after it, ADR-981), a bloc is a defensive pact (ROADMAP R81a, ADR-1033): none
  // of it is called to a member's war of its own making; to a member's defence the leader at any distance, the others
  // within reach (below). Before, NATO's members followed Turkey on Egypt and Iraq and Greece on Algeria, and took
  // capitals 4,000-14,000 km from home.
  const blocs = world.track?.ended && world.warheads.size > 0 ? blocsOf(world, strengths(world)) : null;
  const bloc = (n: number): boolean => blocs !== null && blocs.has(al.allianceOf(n)?.id ?? -1);
  add(ATTACKERS, defender, attacker);
  add(DEFENDERS, attacker, defender);
  if (target !== defender) add(DEFENDERS, attacker, target);
  if (!alone) {
    // Not in a quarrel of the two alone, in a time that knows such (`Warfare.alone`, ROADMAP R555).
    const guards = (t: number): number[] => (world.warfare?.alone(world, attacker, t) ? [] : al.guarantorsOf(t));
    for (const m of allies(defender)) add(DEFENDERS, attacker, m);
    for (const g of guards(defender)) add(DEFENDERS, attacker, g);
    if (target !== defender) {
      for (const m of allies(target)) add(DEFENDERS, attacker, m);
      for (const g of guards(target)) add(DEFENDERS, attacker, g);
    }
    // In a time of small peaces an ally comes to a war of its friend's making for land it wants itself (ROADMAP R526), its spoils with it (R535).
    const comes = (m: number, t: number): boolean => hasCause(world, m, t) || wantsOf(world, m, t, true);
    if (!bloc(attacker)) for (const m of allies(attacker)) if (!world.warfare || comes(m, defender) || comes(m, target)) add(ATTACKERS, defender, m);
    // And those of a power's league that border the other side's leader come with it (`leagueCalled`).
    if (world.warfare) {
      const borders = neighbourMap(world);
      for (const m of leagueCalled(world, called[DEFENDERS], [attacker], borders)) add(DEFENDERS, attacker, m);
      for (const m of leagueCalled(world, [attacker], target === defender ? [defender] : [defender, target], borders)) add(ATTACKERS, defender, m);
      // Who stands by the lead of a people against one of the other side (ROADMAP R529).
      for (const m of friendsOf(world, attacker, called[DEFENDERS])) add(ATTACKERS, defender, m);
      for (const m of friendsOf(world, defender, called[ATTACKERS])) add(DEFENDERS, attacker, m);
    }
  }
  // Within reach (ROADMAP R53l, ADR-887; R53k, ADR-889): an ally of the attacker, and a puppet of either side, join only
  // near the other side: its leader's realm, or any nation already on it, round by round until neither side grows (a
  // colony beside an enemy's ally joins; one an ocean from every enemy does not). A puppet only beside its overlord.
  // The leaders, the puppet the war is about, and the defenders' allies and guarantors stand whatever the distance.
  // Asked before the bonds below (a far nation tears nobody) and again after them, of those left standing: a colony
  // near only a guarantor that stays out, as the attacker's ally, stays out too (seed 5, the United Kingdom on Poland:
  // its colonies by France's).
  const realm = (l: number): number[] => withPuppets(world, l).concat(l === defender && target !== defender ? [target] : []);
  const seeds: [number[], number[]] = [realm(attacker), realm(defender)];
  // A bloc's member called to the defenders joins within reach, as an attacker's ally does; its leader at any distance,
  // a guarantor as before (ROADMAP R81a, ADR-1033).
  const farBloc = (x: number): boolean => {
    if (x === defender || x === target || !bloc(x) || al.allianceOf(x)!.leader === x) return false;
    return !al.guarantorsOf(defender).includes(x) && !(target !== defender && al.guarantorsOf(target).includes(x));
  };
  const reach = (sides: [number[], number[]]): [number[], number[]] => {
    const keep: [Set<number>, Set<number>] = [new Set([attacker]), new Set([defender, ...sides[DEFENDERS].filter((x) => nc.overlord[x] === 0 && !farBloc(x))])];
    if (sides[DEFENDERS].includes(target)) keep[DEFENDERS].add(target);
    const placed = (x: number, s: number): boolean => nc.overlord[x] === 0 || x === target || keep[s]!.has(nc.overlord[x]!);
    for (let grew = true; grew; ) {
      grew = false;
      for (const s of [ATTACKERS, DEFENDERS]) {
        const o = s === ATTACKERS ? DEFENDERS : ATTACKERS;
        const near = inReach(world, [...new Set([...seeds[o]!.filter((x) => sides[o]!.includes(x) || x === (o === ATTACKERS ? attacker : defender)), ...keep[o]!])]);
        for (const x of sides[s]!) {
          if (keep[s]!.has(x) || !placed(x, s) || !near(x)) continue;
          keep[s]!.add(x);
          grew = true;
        }
      }
    }
    return [sides[ATTACKERS].filter((x) => keep[ATTACKERS].has(x)), sides[DEFENDERS].filter((x) => keep[DEFENDERS].has(x))];
  };
  [called[ATTACKERS], called[DEFENDERS]] = reach(called);
  // Nobody but the two leaders stands against a nation it has a bond with (PLAN 3.8c), or is at
  // war with: a nation torn between the sides stays out, with its puppets. In three steps, each on what the one
  // before left: who has a bond with the enemy's leader (a guarantor of the defender that is the
  // attacker's ally); then, of the puppets, each that has one with a nation of the other side
  // (a puppet in another alliance than its overlord does not fight its overlord's side, and does
  // not keep its overlord out of the war); then the same of the nations that are no puppets.
  // Within a step the nations are asked in the order of the call, each against those of the
  // other side that the step has let stand: of two that are torn by each other alone, the one
  // called first fights.
  // A nation at war already with one of the other side stays out as one with a bond does (PLAN
  // 3.12Rr2, ADR-230): no pair is at war in two wars. What it held of the enemy in the first
  // war was scored in the second on its first day, and the second's peace handed it over.
  // The puppet a declaration names stands as the leaders do: the war is about it (PLAN 3.8e1).
  const leader = (x: number): boolean => x === attacker || x === defender || x === target;
  // A pledge binds as a bond does (PLAN 7.188, critic run 24's 9): a nation called against one it
  // guarantees, or that guarantees it, stays out (the Soviet Union on Romania called in
  // Czechoslovakia, its own pledge, against it).
  const pledged = (x: number, o: number): boolean => al.guarantees.some((g) => (g.guarantor === x && g.target === o) || (g.guarantor === o && g.target === x));
  // Nor one called against a nation it fights beside in another war (PLAN 7.189, R25-B1): it stays
  // out of the new war, and fights on in the old.
  const bound = (x: number, enemies: number[]): boolean => enemies.some((o) => world.wars.atWar(x, o) || bond(world, x, o) !== Refusal.None || pledged(x, o) || beside(world, x, o));
  // Nor one called beside a nation it is at war with in another war (ROADMAP R3, R27-N2): seed
  // 1009, Czechoslovakia, at war with Turkey and Iran, was called to Turkey's side as a guarantor.
  const foe = (x: number, friends: number[]): boolean => friends.some((o) => world.wars.atWar(x, o));
  // `enemiesOf(s, stand)`: the nations of side `s` a nation is judged against (its enemies, of the
  // other side; and, for `foe`, those it would stand beside, of its own).
  const without = (sides: [number[], number[]], asked: (x: number) => boolean, enemiesOf: (s: number, stand: Set<number>) => number[]): [number[], number[]] => {
    const out = new Set<number>();
    const stand = new Set<number>();
    for (const side of sides) for (const x of side) if (leader(x) || !asked(x)) stand.add(x);
    for (const x of order) {
      const s = sides[ATTACKERS].includes(x) ? ATTACKERS : sides[DEFENDERS].includes(x) ? DEFENDERS : -1;
      if (s < 0 || stand.has(x)) continue;
      if (bound(x, enemiesOf(1 - s, stand)) || foe(x, enemiesOf(s, stand))) out.add(x);
      else stand.add(x);
    }
    const keep = (x: number): boolean => leader(x) || (!out.has(x) && !out.has(nc.overlord[x]!));
    return [sides[0].filter(keep), sides[1].filter(keep)];
  };
  const step1 = without(called, () => true, (s) => [s === ATTACKERS ? attacker : defender]);
  const step2 = without(step1, (x) => nc.overlord[x] !== 0, (s, stand) => step1[s]!.filter((o) => stand.has(o)));
  const [a, d] = reach(without(step2, (x) => nc.overlord[x] === 0, (s, stand) => step2[s]!.filter((o) => stand.has(o))));
  return [a, d];
}

/**
 * Applies a declaration; returns the war or null (with a `WarRejected` event). A declaration on
 * a puppet is one on its overlord (PLAN 3.8e: the puppet used to stand alone): the overlord
 * leads the defenders, the event names it, and the peace is made with it (and so does the power that guarantees a small state, in a time
 * of small peaces: `defenderOf`). The puppet's own
 * allies and guarantors are called as before. An overlord's own overlord is not looked at.
 * `alone`: a war of independence (a holder on its rebels, a puppet that rises on its overlord)
 * is the two realms', and no alliance or guarantor is called (PLAN 3.8f: an alliance of 30 went
 * to war with one rebel province).
 */
export function declareWar(world: World, attacker: number, target: number, alone = false): War | null {
  const nc = world.nations.cols;
  if (whyNotWar(world, attacker, target, alone) !== Refusal.None) {
    world.out.emit(world.tick, EventKind.WarRejected, attacker, target, NaN, NaN);
    return null;
  }
  const defender = headOf(world, attacker, target, alone);
  const [a, d] = callSides(world, attacker, target, alone);
  const al = world.alliances;
  const allies = (n: number): number[] => al.allianceOf(n)?.members.filter((m) => m !== n) ?? [];
  const leader = (x: number): boolean => x === attacker || x === defender || x === target;
  // A side fights to the death when its leader does (PLAN 1.40 tuning: any member used to pass it
  // on, so whole alliance blocs fought every later war forever and fronts froze).
  const ftd = (side: number[]): boolean => nc.fightToDeath[side[0]!] === 1;
  const friends = [...friendsOf(world, attacker, d), ...friendsOf(world, defender, a)];
  const war = world.wars.start(a, d, world.tick, [ftd(a), ftd(d)]);
  if (alone && world.warfare) war.inner = true;
  // A pledge between the two sides lapses (only the leaders' can be left): a guarantor that
  // declares on the nation it guarantees, or is declared on by it, is its guarantor no more.
  // The lapse is a row of the history after the declaration (PLAN 7.190).
  const lapsed = lapsePledges(world, a, d);
  world.out.emit(world.tick, EventKind.WarDeclared, attacker, defender, NaN, NaN);
  // Those its bonds called in (ROADMAP R55i): an ally beside its side's leader; a guarantor beside the nation it
  // guarantees (the defender, or the puppet the war is about). Not the leaders, nor puppets (they go with their overlord).
  if (!alone) {
    if (target !== defender && nc.overlord[target] === 0) world.out.emit(world.tick, EventKind.WarJoined, target, defender, NaN, JoinedBy.league);
    for (const x of d) {
      if (leader(x) || nc.overlord[x] !== 0) continue;
      const by = al.guarantorsOf(defender).includes(x) ? defender : target !== defender && al.guarantorsOf(target).includes(x) ? target : 0;
      const ally = by === 0 ? (allies(defender).includes(x) ? defender : target !== defender && allies(target).includes(x) ? target : 0) : 0;
      if (by !== 0) world.out.emit(world.tick, EventKind.WarJoined, x, by, NaN, JoinedBy.guarantee);
      else if (ally !== 0) world.out.emit(world.tick, EventKind.WarJoined, x, ally, NaN, JoinedBy.alliance);
      else if (friends.includes(x)) world.out.emit(world.tick, EventKind.WarJoined, x, defender, NaN, JoinedBy.friend);
      else if (world.warfare) world.out.emit(world.tick, EventKind.WarJoined, x, al.guarantorsOf(x).find((g) => d.includes(g)) ?? defender, NaN, JoinedBy.league);
    }
    for (const x of a) {
      if (leader(x) || nc.overlord[x] !== 0) continue;
      if (allies(attacker).includes(x)) world.out.emit(world.tick, EventKind.WarJoined, x, attacker, NaN, JoinedBy.alliance);
      else if (friends.includes(x)) world.out.emit(world.tick, EventKind.WarJoined, x, attacker, NaN, JoinedBy.friend);
      else if (world.warfare) world.out.emit(world.tick, EventKind.WarJoined, x, attacker, NaN, JoinedBy.league);
    }
  }
  for (const g of lapsed) world.out.emit(world.tick, EventKind.GuaranteeLapsed, g.guarantor, g.target, NaN, NaN);
  return war;
}

/** Records a capital capture in the war between capturer and loser (score swing). */
export function noteCapitalCaptured(world: World, capturer: number, loser: number): void {
  const w = world.wars.between(capturer, loser);
  if (!w) return;
  // In a time of small peaces only the capital of the side's leader weighs (ROADMAP R526: Austria asked for peace as Parma, Modena and Florence fell).
  if (!smallPeace(world, w.war) || w.war.sides[1 - w.side]![0] === loser) w.war.capitalBonus = Math.max(-CAPITAL_BONUS_MAX, Math.min(CAPITAL_BONUS_MAX, w.war.capitalBonus + (w.side === ATTACKERS ? CAPITAL_SCORE : -CAPITAL_SCORE)));
  // Who lost it (PLAN 7.18a: a nation that lost its capital in a war is in its extreme desperation).
  if (!(w.war.capitalsLost ?? []).includes(loser)) w.war.capitalsLost = [...(w.war.capitalsLost ?? []), loser];
}

function landOf(land: LandCounts, side: number[]): number {
  let own = 0;
  for (const n of side) own += land.owned[n] ?? 0;
  return own;
}

/** `victims`' land held by `occupiers`: km², the true share, and the share relative to the smaller party. */
function occShare(land: LandCounts, occupiers: number[], victims: number[]): { km2: number; share: number; rel: number } {
  const own = landOf(land, victims);
  let occ = 0;
  for (const v of victims) for (const o of occupiers) occ += land.occupied.get(v * 65536 + o) ?? 0;
  if (own <= 0) return { km2: occ, share: 0, rel: 0 };
  return { km2: occ, share: occ / own, rel: Math.min(1, occ / Math.max(1, Math.min(own, REL_CAP * landOf(land, occupiers)))) };
}

/**
 * Notes the km² side `s` of `war` holds of the other's land today (PLAN 7.27c): a new most is
 * kept with its tick.
 */
function notePeak(war: War, s: number, km2: number, tick: number): void {
  const peak = (war.peakHeld ??= [0, 0]);
  const at = (war.peakTick ??= [0, 0]);
  if (km2 > peak[s]!) {
    peak[s] = km2;
    at[s] = tick;
  }
}

/** The side of a rising's war that fights for the land or the vassal that rose from it (ROADMAP R521); -1 in any other war. */
export function rulerSide(war: War): number {
  const r = war.rising;
  if (!r || r.end === 'restored') return -1;
  return war.sides[ATTACKERS].includes(r.of) ? DEFENDERS : ATTACKERS;
}

/**
 * Whether side `s` of `war` would refuse the other side's suit by exhaustion today (PLAN 7.27c,
 * ADR-521): it leads the score, is itself not worn (exhaustion at most PEACE_ACCEPT_EXHAUSTION,
 * the bar at which it would take a player's offer) and still gains ground (held more of the
 * other's land than ever before within the last GAIN_DAYS). A ruler ahead of those who rose from it refuses, gaining or not
 * (ROADMAP R521).
 */
export function refusesSuit(war: War, s: number, tick: number): boolean {
  const lead = s === ATTACKERS ? war.score : -war.score;
  if (lead <= 0 || war.exhaustion[s]! > PEACE_ACCEPT_EXHAUSTION) return false;
  if (s === rulerSide(war)) return true;
  const held = war.peakHeld?.[s] ?? 0;
  return held > 0 && tick - war.peakTick![s]! <= GAIN_DAYS * 24;
}

/**
 * The men of each nation's forces: its army's, and its navy's weight in men (`fleetMen`, PLAN
 * 4.6e2: ships lost at sea weigh in a war's exhaustion; before, a fleet's crews were not of it,
 * PLAN 4.2b). Those on leave are of them (ROADMAP R589): a war calls them back in its first month, and with them left
 * out of what its sides began with (`startMen`) the losses of that month and the next would tire nobody.
 */
export function menOf(world: World): Map<number, number> {
  const m = new Map<number, number>();
  const f = world.formations.cols;
  world.formations.forEach((id) => {
    const men = forceMen(world, id);
    if (men > 0) m.set(f.nation[id]!, (m.get(f.nation[id]!) ?? 0) + men);
  });
  for (const n of world.footing.keys()) if (leaveOf(world, n) > 0) m.set(n, (m.get(n) ?? 0) + leaveOf(world, n));
  return m;
}

/**
 * The share of its men side `s` of `war` has lost since the war was first assessed (`startMen`, the
 * exhaustion's `lost`), 0 to 1; 0 before then. `men`: the day's `menOf`.
 */
export function menLost(world: World, war: War, s: number, men: Map<number, number> = menOf(world)): number {
  const start = war.startMen[s]!;
  if (start <= 0) return 0;
  return Math.max(0, 1 - menIn(war, war.sides[s]!, men) / start);
}

/** The men of the nations `side` in `war`, by the day's `men` (`menOf`): of one that sends a corps to it (`War.corps`, ROADMAP R536) as many as that is. */
export function menIn(war: War, side: readonly number[], men: ReadonlyMap<number, number>): number {
  return side.reduce((sum, n) => sum + (men.get(n) ?? 0) * (war.corps?.find(([m]) => m === n)?.[1] ?? 1), 0);
}

/**
 * The nations on a side that a war has worn down to `from` or more (PLAN 7.3d3, ADR-433): its
 * exhaustion without the 0.1 a day, 80·lost + 60·share(other→side) and a nuclear shock, so a
 * phoney war wears no side down however long it lasts. Before, France with 140 formations and
 * 5,000 gold, an ally in Portugal's war of 1,100 days that cost it nothing, counted as worn and
 * its far core land rose in 29 states in two years (seed 5, years 22–23).
 */
export function wornNations(world: World, from: number): Set<number> {
  const worn = new Set<number>();
  if (world.wars.list.length === 0) return worn;
  const land = world.landCounts();
  const men = menOf(world);
  for (const war of world.wars.list) {
    const [A, D] = war.sides;
    for (const s of [ATTACKERS, DEFENDERS]) {
      const side = war.sides[s]!;
      const m = menIn(war, side, men);
      const lost = war.startMen[s]! > 0 ? Math.max(0, 1 - m / war.startMen[s]!) : 0;
      const occ = s === ATTACKERS ? occShare(land, D, A).share : occShare(land, A, D).share;
      const shock = world.nukeShock.size > 0 ? Math.max(0, ...side.map((n) => world.nukeShock.get(n) ?? 0)) : 0;
      if (80 * lost + 60 * occ + shock >= from) for (const n of side) worn.add(n);
    }
  }
  return worn;
}

/**
 * Whether the people of nation `n`, in arms, holds out (ROADMAP R536): a fortress of its own stands in the provinces of its own that hang together with its home city's (Cádiz;
 * Ceuta, over the strait, is not enough).
 */
function inArms(world: World, n: number): boolean {
  const { nodeOf, centre, adj } = navOf(world).graph;
  const home = world.nations.cols.homeCity[n]!;
  const land = new Set([nodeOf[world.cities.alive[home] === 1 ? world.cities.cols.cell[home]! : capitalCell(world, n)]!]);
  // A set goes on to what is added while it is read.
  for (const p of land) for (const q of adj[p] ?? []) if (world.cells.owner[centre[q]!] === n) land.add(q);
  return holdsOut(world, n, (c) => land.has(nodeOf[c]!));
}

export function warSystem(world: World): void {
  if (!isDayStart(world.tick)) return;
  if (world.wars.truces.some((t) => t.untilTick <= world.tick)) world.wars.truces = world.wars.truces.filter((t) => t.untilTick > world.tick);
  if (world.wars.losses.some((x) => x.untilTick <= world.tick)) world.wars.losses = world.wars.losses.filter((x) => x.untilTick > world.tick);
  if (world.wars.list.length === 0) return;
  // The day's tallies as of its start: peace terms below change the map, and every war of the
  // day is judged on the same counts (as the daily scan did before PLAN 1.42f).
  const land = world.landCounts().snapshot();
  const men = menOf(world);
  const nc = world.nations.cols;
  // Who fought today (PLAN 7.14: a nation's years at peace), and which wars have a land front.
  for (const war of world.wars.list) for (const side of war.sides) for (const n of side) world.wars.lastFought.set(n, world.tick);
  const fronts = warsWithFront(world);
  for (const war of [...world.wars.list]) {
    // A peace earlier in the day may have ended this one: its terms annexed the last member of a
    // side (`Wars.endAllOf`). It has no leader to sue or to sign (PLAN 3.5f).
    if (!world.wars.list.includes(war)) continue;
    // How long it goes on: for years where a state that holds out leads a side of it (ROADMAP R535, `warfare.json`'s `war`).
    const { tires, days: longest, frontless } = world.warfare?.longWar(war) ?? { tires: 0.1, days: MAX_WAR_DAYS, frontless: FRONTLESS_DAYS };
    const [A, D] = war.sides;
    const oAD = occShare(land, A, D);
    const oDA = occShare(land, D, A);
    // Counted from the score at the replay's end for a war it held (R85b, `scoreFrom`), the ground's score unclamped
    // until then (R86b; critic run 71, R71-N2: clamped first, a side ahead by 61 at the end stopped at 39 for months).
    // And the battles lost, in a time of battles (ROADMAP R527, `systems/fieldBattles.ts`).
    const lostBattles = world.warfare && war.routs ? war.routs : NO_ROUTS;
    const battles = world.warfare ? Math.max(-BATTLE_BONUS_MAX, Math.min(BATTLE_BONUS_MAX, world.warfare.battles.score * (lostBattles[DEFENDERS]! - lostBattles[ATTACKERS]!))) : 0;
    war.score = Math.max(-100, Math.min(100, Math.round(200 * (oAD.rel - oDA.rel) + war.capitalBonus + battles) - (war.scoreFrom ?? 0)));
    notePeak(war, ATTACKERS, oAD.km2, world.tick);
    notePeak(war, DEFENDERS, oDA.km2, world.tick);
    const days = (world.tick - war.startTick) / 24;
    const shocked = [false, false];
    for (const s of [ATTACKERS, DEFENDERS]) {
      const m = menIn(war, war.sides[s]!, men);
      if (war.startMen[s] === 0) war.startMen[s] = m;
      const lost = war.startMen[s]! > 0 ? Math.max(0, 1 - m / war.startMen[s]!) : 0;
      const occ = s === ATTACKERS ? oDA.share : oAD.share;
      // × the side leader's war weariness (ROADMAP R16b): a pacifist tires sooner, an expansionist later.
      war.exhaustion[s] = Math.min(100, (tires * days + 80 * lost + 60 * occ + (world.warfare ? world.warfare.battles.weary * lostBattles[s]! : 0)) * Math.max(0, 1 + traitMod(world, war.sides[s]![0]!, 'warExhaustion')) * (world.warfare?.tiredOf(war.sides[s]![0]!) ?? 1));
      // A nuclear strike's shock on a nation of the side (PLAN 6.5a), the most of them.
      const shock = world.nukeShock.size > 0 ? Math.max(0, ...war.sides[s]!.map((m) => world.nukeShock.get(m) ?? 0)) : 0;
      if (shock > 0) {
        war.exhaustion[s] = Math.min(100, war.exhaustion[s]! + shock);
        shocked[s] = true;
      }
    }
    // The historical track's peaces are its timeline's (ROADMAP R62e): the score and exhaustion go on, told.
    if (world.steered) continue;
    // A people that rose, and holds a fortress in its own land: it is not beaten yet (ROADMAP R528). Nor is a small state that fights for its life in a capital that is one.
    const stands = (s: number): boolean =>
      war.rising ? s === 1 - rulerSide(war) && (war.rising.arms ? inArms(world, war.rising.of) : war.rising.end === 'land' && holdsOut(world, war.rising.of)) : smallPeace(world, war) && seatStands(world, war.sides[s]![0]!) && forItsLife(world, war, s);
    // Capitulation: an overrun side has lost, whatever its stance.
    const dDown = (oAD.share >= CAPITULATE || overrun(land, D[0]!)) && !stands(DEFENDERS);
    const aDown = (oDA.share >= CAPITULATE || overrun(land, A[0]!)) && !stands(ATTACKERS);
    if (dDown || aDown) {
      war.score = dDown && aDown ? (oAD.share >= oDA.share ? 100 : -100) : dDown ? 100 : -100;
      makePeace(world, war);
      continue;
    }
    if (days >= longest) {
      makePeace(world, war);
      continue;
    }
    // No land front for FRONTLESS_DAYS running: nothing is fought over, the war ends on its score.
    war.frontless = fronts.has(war.id) ? 0 : (war.frontless ?? 0) + 1;
    if (war.frontless >= frontless) {
      makePeace(world, war);
      continue;
    }
    // Nor is anything done in one in which for a season nobody fights, besieges or takes land, whatever front it has (ROADMAP R544: three cells left on Sicily; a corps in Cagliari
    // with nobody before it). Fights and sieges are told where they happen (`Wars.stir`), land here, and the troopships a player has in the yards.
    if (smallPeace(world, war)) {
      if (war.stirred === undefined || war.held?.[ATTACKERS] !== oAD.km2 || war.held[DEFENDERS] !== oDA.km2 || fitsOut(world, war)) war.stirred = world.tick;
      war.held = [oAD.km2, oDA.km2];
      if (quietDays(world, war) >= world.warfare!.peace.still) {
        makePeace(world, war);
        continue;
      }
    }
    if (war.fightToDeath[0] || war.fightToDeath[1]) continue;
    if (world.tick < (war.stands ?? 0) && (Math.abs(war.score) < CRUSHED || (war.rising?.arms && inArms(world, war.rising.of)))) continue;
    const isBroke = (s: number): boolean => nc.gold[war.sides[s]![0]!]! < 0 || nc.bankrupt[war.sides[s]![0]!] === 1;
    // Where a beaten state gives up little, peace is asked for and granted sooner (ROADMAP R526).
    if (smallPeace(world, war)) {
      if (endsInPeace(world, war, [isBroke(ATTACKERS), isBroke(DEFENDERS)])) makePeace(world, war);
      continue;
    }
    const holds = days < RULER_HOLDS_DAYS;
    const sues = [ATTACKERS, DEFENDERS].map((s) => {
      if (stands(s)) return false;
      const broke = isBroke(s);
      const own = s === ATTACKERS ? war.score : -war.score;
      // A ruler gives up nothing that rose from it in the first two years, nor leaves the risen a part of it while it is ahead and not
      // worn: it fights them down (ROADMAP R521, ADR-1411).
      if (!broke && s === rulerSide(war) && holds) return false;
      if (1 - s === rulerSide(war) && refusesSuit(war, 1 - s, world.tick)) return false;
      // Nor does it take their suit in those years before they are crushed, unless broke (ROADMAP R523, ADR-1413): Hungary, worn out and ahead,
      // had its peace the week the Russians came, and beaten but not down it was left half its land.
      if (1 - s === rulerSide(war) && holds && own > -CRUSHED && !isBroke(1 - s)) return false;
      if (broke || own <= -CRUSHED) return true;
      // Exhausted, it sues; the other side, winning, not worn and still gaining, fights on (PLAN
      // 7.27c), unless a nuclear shock is on the suing side: the peace response is the shock's
      // purpose (PLAN 6.5a).
      return war.exhaustion[s]! >= EXHAUSTED && (shocked[s]! || !refusesSuit(war, 1 - s, world.tick));
    });
    if (sues[0] || sues[1]) makePeace(world, war);
  }
}

/** Concludes `war` on its current score (see the module comment for the terms). */
/**
 * A peace offer by `from` in war `warId` (player diplomacy, PLAN 1.33b). The other side accepts
 * when the offering side leads the score by PEACE_ACCEPT_SCORE or its own exhaustion exceeds
 * PEACE_ACCEPT_EXHAUSTION, and never while it fights to the death; peace follows `makePeace` on
 * the current score. Otherwise `PeaceRejected`. Nor does it sign more than it would give, where the player asks for terms of its own (`War.asks`, ROADMAP R554).
 */
export function offerPeace(world: World, warId: number, from: number): boolean {
  const war = world.wars.list.find((w) => w.id === warId);
  if (!war) return false;
  const side = war.sides[ATTACKERS]!.includes(from) ? ATTACKERS : war.sides[DEFENDERS]!.includes(from) ? DEFENDERS : -1;
  if (side < 0) return false;
  if (!peaceVerdict(war.score, war.exhaustion, war.fightToDeath, side === ATTACKERS ? 0 : 1).accepted || (smallPeace(world, war) && !wouldSign(world, war))) {
    world.out.emit(world.tick, EventKind.PeaceRejected, war.id, from, NaN, NaN);
    return false;
  }
  makePeace(world, war);
  return true;
}

/** `byTrackEnd`: the historical track's end signs it (R86a), as its event says. */
export function makePeace(world: World, war: War, byTrackEnd = false): void {
  // A time of small peaces has terms of its own (ROADMAP R526, ADR-1416, SPEC §7.8); a rising's war, and one inside a realm, those below in every world.
  if (smallPeace(world, war)) return settle(world, war);
  const winner = war.score >= 0 ? ATTACKERS : DEFENDERS;
  const W = war.sides[winner]!;
  const L = war.sides[1 - winner]!;
  const s = Math.abs(war.score);
  const { owner, controller, w, h } = world.cells;
  const inW = new Set(W);
  const inL = new Set(L);
  const rowKm2 = world.landCounts().rowKm2;
  // One pass: the winner's occupation of the loser (candidates) and the reverse (reverts), with
  // the losers' land and the occupied part of it in km².
  const candidates: number[] = [];
  let loserLand = 0;
  let occupied = 0;
  for (let y = 0, c = 0; y < h; y++) {
    const km2 = rowKm2[y]!;
    for (let x = 0; x < w; x++, c++) {
      const o = owner[c]!;
      const k = controller[c]!;
      if (inL.has(o)) {
        loserLand += km2;
        if (inW.has(k)) {
          candidates.push(c);
          occupied += km2;
        }
      } else if (inW.has(o) && inL.has(k)) world.setController(c, o, false, FlipCause.peace);
    }
  }
  const wl = W[0]!;
  const ll = L[0]!;
  const nc = world.nations.cols;
  // A rising's war is between the risen and the one they rose from (ROADMAP R521, ADR-1411): who came to help loses nothing and
  // takes nothing, its friend has what it holds of the foe's; the risen win their own land and no more; no land changes hands
  // where a government is put back or a vassal broke away (R523: beaten, Wallachia was left a quarter of its land, and Serbia and
  // Moldavia, in that war as the Ottomans' own vassals, the rest), nor with the risen gone.
  const rising = war.rising;
  const friends = rising?.friends ?? [];
  // A people in arms that holds out is let go (ROADMAP R536), as things stand before the land goes back.
  const letGo = rising?.arms === true && ll === rising.of && inArms(world, ll);
  const white = s < WHITE_PEACE || (rising !== undefined && (rising.end !== 'land' || nc.living[rising.of] !== 1));
  const theirs = rising && W.includes(rising.of) ? new Set(world.provinces.provincesOf(rising.of)) : null;
  for (const c of candidates) {
    const holder = controller[c]!;
    if (white || friends.includes(owner[c]!) || (theirs && !theirs.has(world.cells.province[c]!))) world.setController(c, owner[c]!, false, FlipCause.peace);
    else if (holder !== wl && friends.includes(holder)) {
      world.setOwner(c, wl);
      world.setController(c, wl, false, FlipCause.peace);
    } else world.setOwner(c, holder);
  }
  const principals = (side: number[]): number[] => (friends.length > 0 ? side.filter((n) => !friends.includes(n)) : side);
  if (!white) settlePockets(world, principals(W), principals(L), candidates, theirs);
  world.signed({ tick: world.tick, a: wl, b: ll, lead: s, won: [...W], lost: [...L] });
  world.wars.end(war);
  // The peace before its terms (PLAN 3.12Rg2): the log read "annexed", "destroyed" and then a
  // peace with the dead.
  world.out.emit(world.tick, EventKind.PeaceSigned, wl, ll, byTrackEnd ? PEACE_BY_TRACK_END : NaN, NaN);
  // A small losing leader is annexed outright by a decisive winner (PLAN 1.40 tuning: losing
  // rebels otherwise survived as rump states or puppets, and 50 years ended with 300–600 nations).
  // So is a statelet founded in play under STATELET_KM2 (PLAN 7.3d2, ADR-432): founded nations
  // lived through a third of the peaces they lost with 8,500 to 50,000 km², and the world broke up.
  const left = world.landCounts().owned[ll]!;
  if (rising) {
    // The risen beaten: a people goes back whole, a vassal under its overlord. Their ruler beaten loses the land they hold alone. Crushed they are beaten, whatever they
    // still hold (ROADMAP R528: Lombardy, its army broken in the field, was left free on half its land).
    const mastered = !letGo && (s >= CRUSHED || (s >= PUPPET_SCORE && occupied >= PUPPET_SHARE * loserLand));
    if (ll === rising.of && nc.living[ll] === 1 && nc.living[wl] === 1) {
      if (rising.end === 'land' && !white && (mastered || left < SMALL_STATE_KM2)) takeBack(world, wl, ll, friends);
      else if (rising.end === 'vassal' && mastered) makePuppet(world, wl, ll, boundAt(world));
    }
    // The ruler beaten beside those who came to help (ROADMAP R529: Austria by Lombardy and Sardinia).
    if (rising.end === 'land' && ll !== rising.of) peaceOfUnions(world, W, L, [], !white);
    for (const f of friends) {
      if (f === wl || f === ll || !(inW.has(f) || inL.has(f))) continue;
      const [lead, foes] = inW.has(f) ? [ll, L] : [wl, W];
      // A truce with the leader of those it fought; and that one gone by this peace, as a people put down is, with each of the others (ROADMAP R538: Sweden and Prussia, that
      // fought over Holstein).
      const others = nc.living[lead] === 1 ? [] : foes.filter((m) => m !== lead && nc.living[m] === 1 && !world.wars.atWar(f, m));
      for (const b of [lead, ...others]) world.wars.truces.push({ a: f, b, untilTick: world.tick + TRUCE_TICKS });
    }
    pledgesBack(world, rising.lapsed);
  } else if (s >= WHITE_PEACE && nc.living[ll] === 1 && nc.living[wl] === 1 && (left < SMALL_STATE_KM2 || (left < STATELET_KM2 && isFounded(world, ll)))) annexNation(world, wl, ll);
  else if (s >= PUPPET_SCORE && nc.living[ll] === 1 && occupied >= PUPPET_SHARE * loserLand) makePuppet(world, wl, ll, boundAt(world));
  world.wars.truces.push({ a: wl, b: ll, untilTick: world.tick + TRUCE_TICKS });
}

/**
 * A people beaten in its rising goes back whole to its ruler; its land is its core still (an annexation hands the cores over). What those who
 * came for it (`friends`) stand on is the ruler's too, and its army lays down its arms: the men go home, and none of it fights for the ruler
 * (ROADMAP R527: Venice's 52,000 marched on Milan for Austria the day after, and so Lombardy fell within six weeks).
 */
function takeBack(world: World, ruler: number, people: number, friends: readonly number[]): void {
  const { core } = world.provinces;
  const { owner, controller } = world.cells;
  const own: number[] = [];
  for (let p = 1; p < world.provinces.count; p++) if (core[p] === people) own.push(p);
  if (friends.length > 0) for (let c = 0; c < owner.length; c++) if (owner[c] === people && friends.includes(controller[c]!)) world.setController(c, ruler, false, FlipCause.peace);
  const f = world.formations.cols;
  world.formations.forEach((id) => {
    if (f.nation[id] !== people || world.heroes.has(id)) return;
    world.nations.cols.manpower[ruler] = world.nations.cols.manpower[ruler]! + f.strength[id]!;
    destroyFormation(world, id);
  });
  annexNation(world, ruler, people);
  for (const p of own) core[p] = people;
}

/**
 * A piece (4-connected cells of one holder) of at most this many cells of the map's default size (`World.atSizeArea`,
 * ROADMAP R531) that a decisive peace leaves wholly inside the other side's land goes with that land (PLAN 7.80b, ADR-644).
 */
export const POCKET_CELLS = 400;

/** Scratch for `settlePockets`: piece labels and the cells of each piece, reused across peaces. */
let pocketScratch: { label: Int32Array; cells: Int32Array; annexed: Uint8Array } | null = null;

/**
 * The settlement's pockets (PLAN 7.80b, the user's ADR-639 a; ADR-644). After a decisive peace's
 * terms, a piece of a loser's own land (held and owned by it) of at most POCKET_CELLS whose land rim
 * (water aside) is held, and owned, by the winners alone goes to the winner holding most of that
 * rim; a piece of a winner's made wholly of land this peace annexed, so inside the losers' land,
 * goes back to the loser holding most of its rim (ties to the lower id). Never a piece with the
 * nation's capital, nor its largest (or one tied for it). Until then the treaty kept the
 * occupation's pattern cell by cell (ADR-51), and the late map was cut into enclaves at peace (critic
 * run 12, R12-B2: 358 of year 20's 1,174 small pieces).
 * `within` (a rising the risen won, ADR-1411): of these provinces alone; Jutland, its one land neighbour Holstein, was a pocket.
 * One pass over the grid: the pieces of the two sides' holders labelled by a flood fill.
 */
function settlePockets(world: World, W: number[], L: number[], annexed: number[], within: ReadonlySet<number> | null = null): void {
  const { w, h, owner, controller, terrain, province } = world.cells;
  const N = w * h;
  if (!pocketScratch || pocketScratch.label.length !== N) pocketScratch = { label: new Int32Array(N), cells: new Int32Array(N), annexed: new Uint8Array(N) };
  const { label, cells, annexed: fresh } = pocketScratch;
  label.fill(0);
  fresh.fill(0);
  for (const c of annexed) fresh[c] = 1;
  const side = new Int8Array(world.nations.highWater); // 1 a winner, 2 a loser
  for (const n of W) side[n] = 1;
  for (const n of L) side[n] = 2;
  const capital = new Map<number, number>();
  for (const n of [...W, ...L]) capital.set(n, capitalCell(world, n));
  const wrap = world.settings.loopingMap;
  const last = N - w;
  const most = world.atSizeArea(POCKET_CELLS);
  // Each piece: its holder, its cells (`cells[start, start + size)`), and the one it would go to (0: none).
  const pHolder: number[] = [];
  const pStart: number[] = [];
  const pSize: number[] = [];
  const pTo: number[] = [];
  const largest = new Map<number, number>();
  const rim = new Map<number, number>();
  let top = 0;
  for (let c0 = 0; c0 < N; c0++) {
    const k = controller[c0]!;
    if (side[k] === 0 || label[c0] !== 0) continue;
    const id = pHolder.length + 1;
    const start = top;
    const other = 3 - side[k]!;
    let ok = true;
    label[c0] = id;
    cells[top++] = c0;
    rim.clear();
    for (let i = start; i < top; i++) {
      const c = cells[i]!;
      if (owner[c] !== k || (side[k] === 1 && fresh[c] === 0) || capital.get(k) === c || (within && !within.has(province[c]!))) ok = false;
      const x = c % w;
      for (let j = 0; j < 4; j++) {
        const n = j === 0 ? (c >= w ? c - w : -1) : j === 1 ? (c < last ? c + w : -1) : j === 2 ? (x > 0 ? c - 1 : wrap ? c + w - 1 : -1) : x < w - 1 ? c + 1 : wrap ? c - w + 1 : -1;
        if (n < 0) continue;
        const kn = controller[n]!;
        if (kn === k) {
          if (label[n] === 0) {
            label[n] = id;
            cells[top++] = n;
          }
          continue;
        }
        const t = terrain[n]!;
        if (t === Terrain.Water || t === Terrain.Crossing) continue;
        if (side[kn] !== other || owner[n] !== kn) ok = false;
        else rim.set(kn, (rim.get(kn) ?? 0) + 1);
      }
    }
    const size = top - start;
    let to = 0;
    if (ok && size <= most) {
      let longest = 0;
      for (const [m, count] of rim) if (count > longest || (count === longest && m < to)) [to, longest] = [m, count];
    }
    pHolder.push(k);
    pStart.push(start);
    pSize.push(size);
    pTo.push(to);
    largest.set(k, Math.max(largest.get(k) ?? 0, size));
  }
  for (let p = 0; p < pHolder.length; p++) if (pTo[p]! !== 0 && pSize[p]! >= largest.get(pHolder[p]!)!) pTo[p] = 0;
  // A winner's piece that touches a loser's pocket the winners take stays: handing both over at
  // once swapped them and left two pockets (a strip won at the map's seam and the sliver beyond it).
  for (let p = 0; p < pHolder.length; p++) {
    if (pTo[p]! === 0 || side[pHolder[p]!] !== 1) continue;
    for (let i = pStart[p]!; i < pStart[p]! + pSize[p]! && pTo[p]! !== 0; i++) {
      const c = cells[i]!;
      const x = c % w;
      for (let j = 0; j < 4; j++) {
        const n = j === 0 ? (c >= w ? c - w : -1) : j === 1 ? (c < last ? c + w : -1) : j === 2 ? (x > 0 ? c - 1 : wrap ? c + w - 1 : -1) : x < w - 1 ? c + 1 : wrap ? c - w + 1 : -1;
        const q = n < 0 ? 0 : label[n]!;
        if (q !== 0 && side[pHolder[q - 1]!] === 2 && pTo[q - 1]! !== 0) {
          pTo[p] = 0;
          break;
        }
      }
    }
  }
  for (let p = 0; p < pHolder.length; p++) {
    const to = pTo[p]!;
    if (to === 0) continue;
    for (let i = pStart[p]!; i < pStart[p]! + pSize[p]!; i++) {
      const c = cells[i]!;
      world.setOwner(c, to);
      world.setController(c, to, false, FlipCause.peace);
    }
  }
}
