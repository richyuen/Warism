/**
 * The peace of a time of small peaces (ROADMAP R526, ADR-1416, SPEC §7.8): `makePeace` in a world with rules of war of its own
 * (`World.warfare`), a rising's war and one inside a realm apart (`smallPeace`).
 *
 * What a beaten state gives up (`termsOf`) is what the winners may ask, not what they stand on: whole provinces that they hold (their centre):
 *  - from a lead of WHITE_PEACE those a winner wants (`wants`: a core, a claim, an aim of its time, land it lost before), to the one that holds
 *    it if it wants it, else to the first of its side that does; those joined to its land first, then the nearest its capital;
 *  - from one of TERMS_FROM then those that the winners' leader holds and that touch its land, the nearest its capital first (ROADMAP R530: the Papal States,
 *    come to France's war, kept Venetia and South Tyrol);
 *  - never the province of the beaten's capital;
 * for as long as what a state gives up by all its peaces of `years` years together (`Wars.losses`) stays within `claimed` of the land it had
 * before the first of them (for land a winner wants), or `share` of it and `km2` (for any other). Every other place goes back to its owner.
 * From TERMS_FROM the side's leader pays the winner's by the month, a share of its income for the years its lead asks (`Wars.dues`, `payDues`).
 * A leader of at most `small` km², beaten to ENDED_AT, or by `sues` with its capital taken in the war, is annexed by a winner that wants most of its
 * land (`wantsState`), but bound to it as a vassal again where it was one as the scenario started; one beaten to ENDED_AT by a winner that does not want it is
 * bound to it too. Neither while its capital, not taken yet, is a
 * fortress that stands (`seatStands`, ROADMAP R528). And such a state gives up all the land wanted of it. The vassals of the beaten are the freer for it (`loosen`), and in a time that has it so free at once where its capital was taken (`fall`, R536). A larger one never is ended, whatever is
 * held of it, but a state of the people that the winner leads (`takenWhole`, R529): beaten by `sues` with its capital taken it is annexed too, and
 * fights for its life as a small one does.
 * Between any two of the two sides there is a truce of `years` years.
 *
 * When it is made (`endsInPeace`, daily, from the war's `least`th day): a side asks when it is broke, worn to `worn` (but in a war of years, `Warfare.longWar`), or worn to `yields`, or
 * without an army (`unarmed`, ROADMAP R548: Salzburg, which had none to lose, was never worn, and Austria's war on it went on for a season after it held all it could come at), and
 * either behind by `sues` or facing winners that hold all the land they want of it (`content`: Bavaria without the Palatinate, Denmark without
 * the duchies). The other side grants it when it leads by `sues`, is worn to `yields` itself, is behind, or has no land to win of the asking
 * side that it does not hold. A capital counts in the score where it is the leader's of its side (`noteCapitalCaptured`). A small state whose very
 * capital the other side's leader wants fights for its life: it asks for nothing before it has lost it, unless it is broke (`forItsLife`, R528:
 * Venetia with 61,000 men in Venice, and Lombardy with 54,000 before Milan, were annexed on the 14th day without a battle).
 *
 * Whom a state of the time goes to war with (`fairGame`, the AI's rule and no player's): one it has a cause against, and nobody else: that one holds land it
 * wants, or keeps the people apart that it is to unite (`hasCause`; ROADMAP R530: before, anybody at peace, and a free Hungary made war on Wallachia four
 * times for money). Not one that will join it of itself (`comesItself`), nor for what it gave up at a peace before the years are over that the seed draws (`backAfter`).
 */
import { EventKind } from '../../shared/events';
import { hypot } from '../core/dmath';
import { hash32, hashToUnit } from '../core/hash';
import { navOf, FlipCause, type World } from '../world';
import { holderOf, worksAt } from '../fortresses';
import { ATTACKERS, DEFENDERS, type War } from '../wars';
import { comesItself, keepsApart, peaceOfUnions, takenWhole } from '../unions';
import { quietDays, smallPeace, wantedBy, wants } from '../warfare';
import { capitalCell } from './capitals';
import { annexNation, boundAt, loosen, makePuppet, releasePuppet } from './puppets';
import { leaveWarsBeside, WHITE_PEACE } from './war';

/** The lead from which the beaten gives up anything: the one at which it takes a player's offer (`PEACE_ACCEPT_SCORE`). */
export const TERMS_FROM = 25;
/** The lead at which a small state is ended or bound. */
export const ENDED_AT = 90;
/** The most of its income a state pays in all. */
export const DUES_MOST = 0.3;
const YEAR_TICKS = 24 * 365;
const SALT_BACK = 0x1859;
const MONTH_TICKS = 730;

export interface Cession {
  p: number;
  from: number;
  to: number;
  /** Its land, islands and all (`provinceKm2`). */
  km2: number;
}
export interface Terms {
  ceded: Cession[];
  /** What becomes of the losing leader. */
  end: 'annexed' | 'bound' | null;
  /** What it pays the winning leader. */
  pays: { share: number; months: number } | null;
}

/** The land of each province in km², by a raster of provinces: it does not change. */
const areas = new WeakMap<ArrayLike<number> & object, Float64Array>();
export function provinceKm2(world: World): Float64Array {
  const { province, w } = world.cells;
  let km2 = areas.get(province);
  if (!km2) {
    const { rowKm2 } = world.landCounts();
    km2 = new Float64Array(world.provinces.count);
    for (let c = 0; c < province.length; c++) if (province[c] !== 0) km2[province[c]!]! += rowKm2[Math.floor(c / w)]!;
    areas.set(province, km2);
  }
  return km2;
}

/** The land nation `n` had before the first of the peaces it gave land up at that still count, in km². */
export const hadOf = (world: World, n: number): number => world.wars.losses.find((x) => x.n === n)?.of ?? world.landCounts().owned[n]!;

/** Whether nation `n`'s capital is a fortress, and its own still. */
export function seatStands(world: World, n: number): boolean {
  const x = world.forts ? worksAt(world, capitalCell(world, n)) : undefined;
  return x !== undefined && holderOf(world, x) === n;
}

/** Whether nation `n` has lost its capital to the nations `W`, in their war or as things stand. */
function seatTaken(world: World, W: readonly number[], n: number): boolean {
  return W.includes(world.cells.controller[capitalCell(world, n)]!) || (world.wars.between(W[0]!, n)?.war.capitalsLost ?? []).includes(n);
}

/**
 * Whether nation `n` wants the state `s` for its own: most of its land. Not the province it governs from (R530): its capital taken, that is one it holds of another's,
 * and Montenegro, gone to the Sultan's Nikšić, was annexed by him for his own land.
 */
export function wantsState(world: World, n: number, s: number): boolean {
  const { centre } = navOf(world).graph;
  const { owner } = world.cells;
  const area = provinceKm2(world);
  const its = new Set(wantedBy(world, n));
  let [all, wanted] = [0, 0];
  for (let p = 1; p < world.provinces.count; p++) {
    if (owner[centre[p] ?? -1] !== s) continue;
    all += area[p]!;
    if (its.has(p)) wanted += area[p]!;
  }
  return 2 * wanted > all;
}

/** Whether the leader of side `s` of `war` fights for its life: a state that a peace would end (small, or of the people the other side's leader unites) and that has its capital still, and that one wants it. */
export function forItsLife(world: World, war: War, s: number): boolean {
  const [n, foe] = [war.sides[s]![0]!, war.sides[1 - s]![0]!];
  return (hadOf(world, n) <= world.warfare!.peace.small || takenWhole(world, foe, n)) && !seatTaken(world, war.sides[1 - s]!, n) && wantsState(world, foe, n);
}

/** What the losers `L` give up to the winners `W` at a lead of `lead` (the module's comment). */
export function termsOf(world: World, W: readonly number[], L: readonly number[], lead: number): Terms {
  const rules = world.warfare!.peace;
  if (lead < WHITE_PEACE) return { ceded: [], end: null, pays: null };
  const g = navOf(world).graph;
  const { owner, controller, w } = world.cells;
  const nc = world.nations.cols;
  const area = provinceKm2(world);
  const [wl, ll] = [W[0]!, L[0]!];
  const caps = new Map<number, number>();
  const cap = (n: number): number => {
    let c = caps.get(n);
    if (c === undefined) caps.set(n, (c = capitalCell(world, n)));
    return c;
  };
  const seat = (n: number): number => world.cells.province[cap(n)] ?? 0;
  const losses = (n: number): { of: number; km2: number }[] => world.wars.losses.filter((x) => x.n === n);
  const had = (n: number): number => hadOf(world, n);
  const alive = nc.living[ll] === 1 && nc.living[wl] === 1;
  const small = (n: number): boolean => had(n) <= rules.small;
  const taken = seatTaken(world, W, ll);
  const down = alive && small(ll) && (taken ? lead >= rules.sues : lead >= ENDED_AT && !seatStands(world, ll));
  const whole = alive && taken && lead >= rules.sues && takenWhole(world, wl, ll);
  // Its vassal once, it has it back for a vassal, and does not make it a part of itself (R530: Serbia, free, and beaten by the Sultan).
  const again = world.warfare!.lordOf(ll) === wl;
  const asked = down && (again || wantsState(world, wl, ll));
  const end = whole || (asked && !again) ? 'annexed' : asked || (down && lead >= ENDED_AT) ? 'bound' : null;

  // The provinces the winners hold of each loser, with who asks for it.
  interface Held extends Cession {
    wanted: boolean;
    near: number;
  }
  const held: Held[] = [];
  const seats = new Set(L.map(seat));
  for (let p = 1; p < world.provinces.count; p++) {
    const c = g.centre[p] ?? -1;
    if (c < 0 || seats.has(p)) continue;
    const [from, by] = [owner[c]!, controller[c]!];
    if (!L.includes(from) || !W.includes(by) || (end !== null && from === ll)) continue;
    const wanting = wants(world, by, p) ? by : (W.find((n) => wants(world, n, p)) ?? 0);
    if (wanting === 0 && by !== wl) continue;
    const to = wanting || by;
    const near = hypot((c % w) - (cap(to) % w), Math.floor(c / w) - Math.floor(cap(to) / w));
    held.push({ p, from, to, km2: area[p]!, wanted: wanting !== 0, near });
  }
  held.sort((a, b) => a.near - b.near || a.p - b.p);

  const ceded: Cession[] = [];
  const now = new Map<number, number>();
  const joined = (x: Held): boolean =>
    (g.adj[x.p] ?? []).some((q) => {
      const c = g.centre[q] ?? -1;
      return c >= 0 && (now.get(q) ?? owner[c]!) === x.to;
    });
  const gone = new Map(L.map((n) => [n, losses(n).reduce((s, x) => s + x.km2, 0)]));
  const fits = (x: Held): boolean => gone.get(x.from)! + x.km2 <= (x.wanted ? (small(x.from) ? 1 : rules.claimed) * had(x.from) : Math.min(rules.share * had(x.from), rules.km2));
  const take = (x: Held): void => {
    gone.set(x.from, gone.get(x.from)! + x.km2);
    now.set(x.p, x.to);
    ceded.push({ p: x.p, from: x.from, to: x.to, km2: x.km2 });
  };
  for (const wanted of lead < TERMS_FROM ? [true] : [true, false]) {
    let left = held.filter((x) => x.wanted === wanted);
    while (left.length > 0) {
      const x = left.find(joined) ?? (wanted ? left[0] : undefined);
      if (!x) break;
      left = left.filter((y) => y !== x);
      if (fits(x)) take(x);
    }
  }

  const due = Math.min(rules.indemnity.income, DUES_MOST - world.wars.dues.reduce((s, d) => s + (d.from === ll ? d.share : 0), 0));
  const [least, most] = rules.indemnity.years;
  const months = 12 * Math.round(least + ((most - least) * (Math.min(100, lead) - TERMS_FROM)) / (100 - TERMS_FROM));
  const pays = lead >= TERMS_FROM && alive && end === null && nc.overlord[ll] === 0 && due > 0 && months > 0 ? { share: due, months } : null;
  return { ceded, end, pays };
}

/** Ends `war` by the terms of its time (`termsOf`): the map, what is to be paid, the truces, and the news. */
export function settle(world: World, war: War): void {
  const winner = war.score >= 0 ? ATTACKERS : DEFENDERS;
  const W = [...war.sides[winner]!];
  const L = [...war.sides[1 - winner]!];
  const [wl, ll] = [W[0]!, L[0]!];
  const lead = Math.abs(war.score);
  const rules = world.warfare!.peace;
  const { tick } = world;
  const { ceded, end, pays } = termsOf(world, W, L, lead);
  const fallen = world.warfare!.vassals.fall ? L.filter((n) => seatTaken(world, W, n)) : [];
  const owned = world.landCounts().owned;
  const before = new Map(L.map((n) => [n, owned[n]!]));
  const { owner, controller, province } = world.cells;
  const goes = new Map(ceded.map((x) => [x.p, x]));
  const side = new Uint8Array(world.nations.highWater + 1); // 1 a winner, 2 a loser
  for (const n of W) side[n] = 1;
  for (const n of L) side[n] = 2;
  world.wars.end(war);
  for (let c = 0; c < owner.length; c++) {
    const o = owner[c]!;
    if (side[o] === 0) continue;
    const k = controller[c]!;
    const x = goes.size > 0 && side[o] === 2 ? goes.get(province[c]!) : undefined;
    if (x && x.from === o) {
      world.setOwner(c, x.to);
      // Whoever else holds a part of it goes on holding it only at war with its new owner.
      if (k !== x.to && !world.wars.atWar(k, x.to)) world.setController(c, x.to, false, FlipCause.peace);
    } else if (k !== o && side[k]! === 3 - side[o]!) world.setController(c, o, false, FlipCause.peace);
  }
  const untilTick = tick + rules.years * YEAR_TICKS;
  const took = ceded.length > 0 || end !== null || pays !== null;
  if (took) for (const n of L) world.wars.losses.push({ n, of: before.get(n)!, km2: Math.max(0, before.get(n)! - owned[n]!), untilTick });
  for (const x of ceded) {
    world.wars.lost = world.wars.lost.filter(([p, n]) => p !== x.p || (n !== x.to && n !== x.from));
    world.wars.lost.push([x.p, x.from, tick + Math.round(backAfter(world, x.from) * YEAR_TICKS)]);
  }
  if (pays) world.wars.dues.push({ from: ll, to: wl, share: pays.share, untilTick: tick + pays.months * MONTH_TICKS });
  world.signed({ tick, a: wl, b: ll, lead, won: W, lost: L, took });
  world.out.emit(tick, EventKind.PeaceSigned, wl, ll, NaN, NaN);
  if (ceded.length > 0 || pays) {
    world.out.emit(tick, EventKind.PeaceTerms, chiefOf(world, ceded), ceded.length, pays ? pays.share * Math.max(0, world.nations.cols.income[ll]!) : 0, pays?.months ?? 0);
  }
  peaceOfUnions(world, W, L, ceded, took);
  // Whoever gave something up is the weaker master for it (R530: Serbia and Rumania went free by the Sultan's defeat of 1878).
  if (took) for (const n of L) if (n === ll || ceded.some((x) => x.from === n)) (fallen.includes(n) ? fall : loosen)(world, n, lead);
  if (end === 'annexed') annexNation(world, wl, ll);
  else if (end === 'bound') makePuppet(world, wl, ll, boundAt(world));
  // With who followed the beaten and gave nothing up, only for as long as it takes to go home where the time has it so (ROADMAP R535).
  const until = (b: number): number => (rules.armistice === undefined || b === ll || ceded.some((x) => x.from === b) ? untilTick : tick + rules.armistice * 24);
  for (const a of W) for (const b of L) if (world.nations.cols.living[a] === 1 && world.nations.cols.living[b] === 1) world.wars.truces.push({ a, b, untilTick: until(b) });
}

/** The vassals of nation `o`, beaten with its capital taken, are free, and out of the wars they fight beside it (ROADMAP R536: Napoleon's states when Paris fell). */
function fall(world: World, o: number): void {
  const nc = world.nations.cols;
  world.nations.forEach((n) => {
    if (nc.overlord[n] !== o || nc.living[n] !== 1) return;
    releasePuppet(world, n);
    leaveWarsBeside(world, n, [o]);
  });
}

/** How many provinces the nations `W` want of `L`'s, and how many of those they hold. */
function aimedAt(world: World, W: readonly number[], L: readonly number[]): { wanted: number; held: number } {
  const g = navOf(world).graph;
  const { owner, controller } = world.cells;
  const out = { wanted: 0, held: 0 };
  for (const p of new Set(W.flatMap((n) => wantedBy(world, n)))) {
    const c = g.centre[p] ?? -1;
    if (c < 0 || !L.includes(owner[c]!)) continue;
    out.wanted++;
    if (W.includes(controller[c]!)) out.held++;
  }
  return out;
}

/** Whether the winners hold all the land they want of the losers, and there is any: they ask for no more. */
export function content(world: World, W: readonly number[], L: readonly number[]): boolean {
  const { wanted, held } = aimedAt(world, W, L);
  return wanted > 0 && held === wanted;
}

/** Whether the nations `W` want land of `L`'s that they do not hold. */
function hopes(world: World, W: readonly number[], L: readonly number[]): boolean {
  const { wanted, held } = aimedAt(world, W, L);
  return held < wanted;
}

/** Whether nobody of the nations `side` is under arms on land, nor aboard. */
function unarmed(world: World, side: readonly number[]): boolean {
  const { nation } = world.formations.cols;
  return !world.formations.ids().some((id) => side.includes(nation[id]!) && !world.isFleet(id) && !world.isWing(id));
}

/**
 * Whether `war` ends today by a peace one side asks for and the other grants (the module's comment); `broke`: whether each side's leader is. With `ahead`, whether it would so many
 * days from now, its lead and what wears its sides grown on as they have since its first day (`nearsPeace`); the first fortnight's fights say little of how it goes on.
 */
export function endsInPeace(world: World, war: War, broke: readonly [boolean, boolean], ahead = 0): boolean {
  const rules = world.warfare!.peace;
  const days = (world.tick - war.startTick) / 24;
  if (days + ahead < rules.least) return false;
  const on = 1 + ahead / Math.max(rules.least, days);
  // A war of years ends with a side beaten or broke, not with one that is tired of it (ROADMAP R536: Britain, never beaten, paid France for a peace in 1813).
  const long = world.warfare!.longWar(war) !== null;
  return [ATTACKERS, DEFENDERS].some((s) => {
    const o = 1 - s;
    const behind = on * (s === ATTACKERS ? -war.score : war.score);
    const [mine, theirs] = [war.sides[s]!, war.sides[o]!];
    const worn = on * war.exhaustion[s]!;
    const beaten = (behind >= rules.sues || (behind >= WHITE_PEACE && content(world, theirs, mine))) && (worn >= rules.yields || unarmed(world, mine));
    if (!broke[s] && ((!beaten && (long || worn < rules.worn)) || forItsLife(world, war, s))) return false;
    return behind >= rules.sues || behind < 0 || on * war.exhaustion[o]! >= rules.yields || !hopes(world, theirs, mine);
  });
}

/** For how many days to come a state that goes to war counts on another's war with the same enemy (ROADMAP R550): about as many as a war of the time takes. */
export const COUNTED_DAYS = 60;

/**
 * Whether a small peace is near in `war`: it has stood still so long that it ends of that within COUNTED_DAYS days (`quietDays`: a war of years never does), or as it has gone so far
 * it is signed by then (`endsInPeace`): in the order in which the day asks (`warSystem`).
 * Who is about to make peace is not counted on: Montenegro went to war with the Ottomans beside Russia in the hour in which Russia made its peace with them. Of 38 wars begun
 * beside another's in forty games that other was over within a month in 16, and this says so of 14 of them, and of one that went on.
 */
export function nearsPeace(world: World, war: War): boolean {
  if (!smallPeace(world, war)) return false;
  if (quietDays(world, war) + COUNTED_DAYS >= world.warfare!.peace.still) return true;
  if (war.fightToDeath[0] || war.fightToDeath[1] || world.tick + 24 * COUNTED_DAYS < (war.stands ?? 0)) return false;
  const { gold, bankrupt } = world.nations.cols;
  const broke = (s: number): boolean => gold[war.sides[s]![0]!]! < 0 || bankrupt[war.sides[s]![0]!] === 1;
  return endsInPeace(world, war, [broke(ATTACKERS), broke(DEFENDERS)], COUNTED_DAYS);
}

/** The province a peace is named after, of those given up: the one of the most town people; 0 for none. */
export function chiefOf(world: World, ceded: readonly Cession[]): number {
  let [best, most] = [0, -1];
  for (const { p } of ceded) {
    const s = townsIn(world, p);
    if (s > most) [best, most] = [p, s];
  }
  return best;
}

/** The people of the towns of province `p`. */
function townsIn(world: World, p: number): number {
  const cc = world.cities.cols;
  let s = 0;
  world.cities.forEach((ci) => {
    if (world.cells.province[cc.cell[ci]!] === p) s += cc.size[ci]!;
  });
  return s;
}

/** The share of its income nation `n` pays by its peaces. */
export function duesOf(world: World, n: number): number {
  let s = 0;
  for (const d of world.wars.dues) if (d.from === n) s += d.share;
  return s;
}

/** Monthly: what the beaten pay (`Wars.dues`), of last month's gross income and never more than they have. Ends with its months, a new war between the two, the bond of one to the other, or either's end. */
export function payDues(world: World): void {
  const nc = world.nations.cols;
  world.wars.dues = world.wars.dues.filter(({ from, to, untilTick }) => untilTick > world.tick && nc.living[from] === 1 && nc.living[to] === 1 && nc.overlord[from] !== to && nc.overlord[to] !== from && !world.wars.atWar(from, to));
  for (const { from, to, share } of world.wars.dues) {
    const gold = Math.min(share * Math.max(0, nc.income[from]!), Math.max(0, nc.gold[from]!));
    nc.gold[from] = nc.gold[from]! - gold;
    nc.gold[to] = nc.gold[to]! + gold;
  }
}

/**
 * The years for which nation `n`, beaten today, goes to no war for what it gives up (`peace.back`, the seed's draw; ROADMAP R530: Austria was at war for
 * Lombardy again five to nine years after it gave it up, on half the seeds; of the states of Europe that gave land up to another between 1815 and 1871 Russia
 * alone went to war for it within thirty years, after twenty-one).
 */
export function backAfter(world: World, n: number): number {
  const [from, to] = world.warfare!.peace.back;
  return from + hashToUnit(hash32(world.seed, n, world.tick, SALT_BACK)) * (to - from);
}

/** Whether nation `n` wants land that `t` holds enough to go to war for it: not yet what it gave up at a peace of the last years (`backAfter`), nor its spoils (`Warfare.aimsOf`), but `asAlly`: it comes to another's war for them. */
export function wantsOf(world: World, n: number, t: number, asAlly = false): boolean {
  const g = navOf(world).graph;
  const bides = (p: number): boolean => world.wars.lost.some(([q, m, from = 0]) => q === p && m === n && from > world.tick);
  return wantedBy(world, n, !asAlly).some((p) => world.cells.owner[g.centre[p] ?? -1] === t && !bides(p));
}

/** Whether nation `n` has a cause of war on `t`: land it holds that `n` wants, or the states of `n`'s people that it keeps from uniting (ROADMAP R529, `unions.ts`). */
export function hasCause(world: World, n: number, t: number): boolean {
  return wantsOf(world, n, t) || keepsApart(world, n, t);
}

/** Whether a state of the time goes to war on `t` (the module's last rule). */
export function fairGame(world: World, n: number, t: number): boolean {
  return hasCause(world, n, t) && !comesItself(world, n, t);
}
