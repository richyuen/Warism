import { isMonthStart } from '../../src/shared/calendar';
import { EventKind, JoinedBy, RISING_HELP } from '../../src/shared/events';
import { neighbourMap, strengths } from '../../src/sim/ai/strategic';
import { holderOf, worksOf } from '../../src/sim/fortresses';
import { capitalCell } from '../../src/sim/systems/capitals';
import { fleetMen } from '../../src/sim/systems/seaControl';
import { FREE_ABOVE } from '../../src/sim/systems/puppets';
import { daringOf } from '../../src/sim/unions';
import { MAX_WAR_DAYS } from '../../src/sim/systems/war';
import type { War } from '../../src/sim/wars';
import { navOf, type World } from '../../src/sim/world';
import { EUROPE, type OldWorld } from './europeFiles';

// ROADMAP R526, ADR-1416 (as ADR-804 asks of every feature that brings rules): the peaces and the declarations of a world with rules of
// war of its own (`World.warfare`), held against the scenario's file and not against the world's copy of it. A rising's war, and one inside a
// realm, keep 1938's rules and are not looked at.
//   cap      what a state gives up by all its peaces of `years` years stays within `claimed` of the land it had before the first of them; a
//            state of at most `small` km² may lose all, and so may one taken whole by who leads its people (`end`);
//   end      none of more than `small` km² is annexed or bound at a peace, but a state of a people by the one that leads it, the way to their union open and its
//            capital taken (R529); and none that had not lost its capital in the war and had it in a fortress that stood as the day began (R528). None is annexed
//            by one that wants less than half its land, nor by one whose vassal it was as the scenario started: that one has it back for a vassal (R530);
//   bond     a state bound at a peace has the file's autonomy (`vassals.bound`), and a vassal's grows by no more than the file's `drift` in a month, and by its
//            `loosened` in the hour its overlord gives something up at a peace (R530); where the file has them `fall`, all of a leader's are free in the hour it gives something
//            up with its capital taken, itself or a friend beside it, and none is let go by a peace that did not take it (R536), but for whom that very peace made free enough to go on the first of the month (R555);
//   given    a peace gives the winners no land but whole provinces, each wanted by who gets it or, their leader's, beside its land, never that of the old
//            owner's capital (but a small vassal's of the beaten that the winners' leader wants most of, its capital taken, where the file has `peace.unheld`), and the losers none at all; and, where the file has it so (`peace.unheld`), none that nobody of the winners held but of a state whose capital was taken in the war;
//   short    such a state gives up, by a peace of a lead of TERMS or more, all that a winner wants of it, held or not, for which its `claimed` has room (R555);
//   asked    of a peace that a player signs by hand its nation, and the states bound to it, get the provinces it asked for and no others;
//   dues     nobody pays more than 30 % of its income by its peaces, none of them for longer than the file's years, nobody to itself;
//   cause    every war the sim declares in its own hours is for land that somebody on the other side holds and the declarer wants, or for its people's union that the
//            other's leader keeps it from (R529: `unions.json`'s `against`, not beaten yet); not for land it gave up at a peace less than `back`'s first year before (R530).
//            A vassal's war on its overlord and one of a state that rose in that hour are their own cause, and so is one the scenario's draw brings (`risings.json`, R536), told
//            by its headline in that hour: of that one neither the cause nor the odds are asked, all else is;
//   sea      none is fought over the sea alone by the side with the weaker fleet;
//   odds     none finds more against it than the file's `odds` allow (for its people's union, or for land that it wants, their `dares`: of a span what the seed drew), who already fights the target counted beside the declarer, and
//            the friend who came for the union's sake whole; not who is out of his war within COUNTED days by its lead and what wears its sides alone, grown on as they have (R550);
//   truce    a peace leaves each of its two sides at truce with each of the other: for the file's `years`, but where the file has an `armistice` for that long alone with one of
//            the beaten that neither led them nor gave land up (R535); and no war is declared in a truce of the two that lead it;
//   long     a war goes on for MAX_WAR_DAYS at the most, and for the file's `war.days` where one of its `war.holds` leads a side (R535): and that one ends before with a side
//            beaten (`peace.sues`), broke, or with nothing left to win for who won some, not because one is tired of it (R536);
//   unarmed  from the file's `peace.least`th day none goes on with a side that has nobody under arms on land, is beaten (`peace.sues`) and whose leader lost its capital in it (R548).

const YEAR_TICKS = 24 * 365;
/** For the roundings of land to whole km². */
const SLACK = 0.001;
/** What a day's fighting may take from the strengths between the hour the war was chosen and the hour's end. */
const ODDS_SLACK = 0.9;
/** The weight of who comes from afar (`ALLY_WEIGHT` of the strategic AI). */
const FAR = 0.4;
/** For how many days to come who goes to war counts on another's war with the same enemy. */
const COUNTED = 60;
/** The lead from which every rule of what is given up holds. */
const TERMS = 25;

/** The men of the fleets of nations `side`. */
function fleetOf(w: World, side: readonly number[]): number {
  let s = 0;
  w.formations.forEach((i) => {
    if (w.isFleet(i) && side.includes(w.formations.cols.nation[i]!)) s += fleetMen(w, i);
  });
  return s;
}

interface Was {
  owner: Uint16Array;
  controller: Uint16Array;
  /** Land in km² by nation. */
  land: Float64Array;
  /** `asked`: the share of the land of each side's leader that the other's wants (an annexed state's cores are its annexer's after). */
  wars: { id: number; asks: boolean; sides: [number[], number[]]; own: boolean; rising: boolean; asked: [number, number]; from: number }[];
  /** Whose treasury is empty. */
  broke: Set<number>;
  lost: [number, number][];
  overlord: number[];
  autonomy: number[];
  /** Whose capital is a fortress, and its own, and none was lost in the war. */
  stands: Set<number>;
  /** By war (`<id> <nation>`), whose capital its other side holds, or took in it. */
  seatless: Set<string>;
  /** By war, the leader of a beaten side of it with nobody under arms on land. */
  unarmed: Map<number, number>;
  /** The wars that are as good as over (`closes`). */
  closing: Set<number>;
  /** By union of the world's, who was beaten that kept it apart (`World.united`). */
  beaten: number[][];
  truces: { a: number; b: number; untilTick: number }[];
  /** Whether this hour is the first of a month, in which a vassal with enough autonomy is let go (`puppetSystem`). */
  first: boolean;
}

export class PeaceBook {
  private was: Was | null = null;
  /** What each beaten state gave up, by peace: the land it had before it, what it lost, and until when it counts. */
  private readonly book: { n: number; of: number; km2: number; until: number }[] = [];
  /** The hour of the peace at which a nation last gave a province up, by `${province} ${nation}`. */
  private readonly gave = new Map<string, number>();
  /** Whether a player has offered peace in a war for this hour (ROADMAP R554): it may end one of years at any lead, as "Offer peace" always could. */
  byHand: (war: number) => boolean = () => false;
  /** The provinces that player asks for in it, null where it has offered none: its nation and those bound to it get these and no others, its free friends none of them (ROADMAP R587). */
  asked: (war: number) => readonly number[] | null = () => null;
  /** The file's figures: what the checker judges by, whatever the world has. */
  private readonly rules: (typeof EUROPE)[OldWorld]['warfare'];
  private readonly lords: ReadonlyMap<string, string>;
  constructor(
    private readonly tag: (n: number) => string,
    start: OldWorld = '1848',
  ) {
    ({ warfare: this.rules, lords: this.lords } = EUROPE[start]);
  }

  /** Before a day's first hour, when peaces are signed and wars declared. */
  open(w: World): void {
    if (!w.warfare) return;
    const armed = w.formations.ids().filter((id) => !w.isFleet(id) && !w.isWing(id)).map((id) => w.formations.cols.nation[id]!);
    this.was = {
      owner: w.wars.list.length > 0 ? w.cells.owner.slice() : new Uint16Array(0),
      controller: w.wars.list.length > 0 ? w.cells.controller.slice() : new Uint16Array(0),
      land: Float64Array.from(w.landCounts().owned),
      wars: w.wars.list.map((x) => ({ id: x.id, asks: x.asks !== undefined, sides: [[...x.sides[0]], [...x.sides[1]]], own: x.rising === undefined && x.inner !== true, rising: x.rising !== undefined, asked: [0, 0], from: x.startTick })),
      broke: new Set(w.nations.ids().filter((n) => w.nations.cols.gold[n]! < 0 || w.nations.cols.bankrupt[n] === 1)),
      lost: w.wars.lost.map(([p, n]) => [p, n]),
      overlord: Array.from(w.nations.cols.overlord),
      autonomy: Array.from(w.nations.cols.autonomy),
      seatless: new Set(w.wars.list.flatMap((x) => [0, 1].flatMap((s) => x.sides[s]!.filter((n) => (x.capitalsLost ?? []).includes(n) || x.sides[1 - s]!.includes(w.cells.controller[capitalCell(w, n)]!)).map((n) => `${x.id} ${n}`)))),
      unarmed: new Map(w.wars.list.flatMap((x) => [0, 1].flatMap((s) => (this.beaten(x, s) && !armed.some((n) => x.sides[s]!.includes(n)) ? [[x.id, x.sides[s]![0]!] as const] : [])))),
      closing: new Set<number>(),
      beaten: w.united.map((u) => [...u.beaten]),
      truces: w.wars.truces.filter((t) => t.untilTick > w.tick).map((t) => ({ ...t })),
      first: isMonthStart(w.startDay, w.tick),
      stands: new Set(w.wars.list.flatMap((x) => x.sides.map((s) => s[0]!).filter((n) => !(x.capitalsLost ?? []).includes(n))).filter((n) => (w.forts?.of(w) ?? []).some((f) => worksOf(w, f).includes(capitalCell(w, n)) && holderOf(w, f) === n))),
    };
    const { was } = this;
    for (const x of was.wars) if (x.own) x.asked = [this.wantedShare(w, was, x.sides[1][0]!, x.sides[0][0]!), this.wantedShare(w, was, x.sides[0][0]!, x.sides[1][0]!)];
    for (const x of w.wars.list) if (this.closes(w, was, x)) was.closing.add(x.id);
  }

  /**
   * Whether `war` is over within COUNTED days by its lead and what wears its sides alone, grown on as they have since it began. Not one that fights for years or for its life, nor one
   * that is to last longer; a small state's or one's that the other wants most of, for which it fights to its capital, is not judged.
   */
  private closes(w: World, was: Was, war: War): boolean {
    const { sues, worn, yields, least, small } = this.rules.peace;
    const x = was.wars.find((y) => y.id === war.id)!;
    if (!x.own || war.fightToDeath.includes(true) || w.tick + 24 * COUNTED < (war.stands ?? 0) || war.sides.some((s) => (this.rules.war?.holds ?? {})[this.tag(s[0]!)] !== undefined)) return false;
    const on = 1 + COUNTED / Math.max(least, (w.tick - war.startTick) / 24);
    return [0, 1].some((s) => {
      if (was.land[war.sides[s]![0]!]! <= small * (1 + SLACK) || x.asked[s]! > 0.5) return false;
      const behind = on * (s === 0 ? -war.score : war.score);
      const [mine, theirs] = [on * war.exhaustion[s]!, on * war.exhaustion[1 - s]!];
      return (mine >= worn || (mine >= yields && behind >= sues)) && (behind >= sues || behind < 0 || theirs >= yields);
    });
  }

  /** Whether side `s` of `war` is beaten, by the file. */
  private beaten(war: War, s: number): boolean {
    return (s === 0 ? -war.score : war.score) >= this.rules.peace.sues;
  }

  /** The share of the land of state `s` that nation `n` wants, by its provinces. */
  private wantedShare(w: World, was: Was, n: number, s: number): number {
    const { centre, cells } = navOf(w).graph;
    const { rowKm2 } = w.landCounts();
    let [all, wanted] = [0, 0];
    for (let p = 1; p < w.provinces.count; p++) {
      const c = centre[p] ?? -1;
      if (c < 0 || w.cells.owner[c] !== s) continue;
      const km2 = cells[p]! * rowKm2[Math.floor(c / w.cells.w)]!;
      all += km2;
      if (this.wanted(w, was, n, p)) wanted += km2;
    }
    return all > 0 ? wanted / all : 0;
  }

  /** The union of nation `n`'s people that it leads (`unions.json`, read in `unions1848.test.ts`), and whether the way to it was open as the hour began. */
  private leads(w: World, was: Was, n: number): { u: NonNullable<World['unions']>['list'][number]; open: boolean } | undefined {
    const u = w.unions?.ledBy(n);
    return u && { u, open: u.against.some((g) => was.beaten[u.id - 1]?.includes(g)) || !u.against.some((g) => w.nations.cols.living[g] === 1) };
  }

  /** After it: the lines the hour's `events` broke. `start`: the wars the game began with. */
  check(w: World, events: readonly number[], start: ReadonlySet<number> = new Set()): string[] {
    const was = this.was;
    this.was = null;
    if (!was || !w.warfare) return [];
    const out: string[] = [];
    const rows = (kind: number): [number, number][] => {
      const l: [number, number][] = [];
      for (let i = 0; i < events.length; i += 6) if (events[i + 1] === kind) l.push([events[i + 2]!, events[i + 3]!]);
      return l;
    };
    const friends = new Set<number>();
    for (let i = 0; i < events.length; i += 6) if (events[i + 1] === EventKind.WarJoined && events[i + 5] === JoinedBy.friend) friends.add(events[i + 2]!);
    // The wars the scenario's draw brought in this hour, by its own table's rows.
    const drawn = new Set<string>();
    for (const [a, b] of rows(EventKind.Rising)) {
      const def = a <= RISING_HELP && ((a - 1) & 1) === 0 ? w.risings?.defs[(a - 1) >> 1] : undefined;
      if (def?.kind === 'war' && w.risings!.nation(def.nation) === b) drawn.add(`${b} ${w.risings!.nation(def.on)}`);
    }
    out.push(...this.warBreaks(w, was, rows(EventKind.WarDeclared), start, friends, drawn));
    // A capital that fell to the other side in this very hour, before the peace of it (Venice, seed 3, 1853).
    for (const [n, by] of rows(EventKind.CapitalCaptured))
      for (const x of was.wars) {
        if (![0, 1].some((s) => x.sides[s]!.includes(n) && x.sides[1 - s]!.includes(by))) continue;
        was.stands.delete(n);
        was.seatless.add(`${x.id} ${n}`);
      }
    /** How many peaces of this hour each nation was on the losing side of. */
    const beaten = new Map<number, number>();
    for (const [a, b] of rows(EventKind.PeaceSigned)) {
      const war = was.wars.find((x) => (x.sides[0][0] === a && x.sides[1][0] === b) || (x.sides[1][0] === a && x.sides[0][0] === b));
      if (!war?.own || w.wars.list.some((x) => x.id === war.id)) continue;
      const l = war.sides[0][0] === a ? 1 : 0;
      const lost = war.sides[l]!;
      // Its capital taken in this war, not in another: Holland, risen, stood in Paris as France made its peace with Bavaria (1805, seed 8).
      const taken = was.seatless.has(`${war.id} ${b}`);
      out.push(...this.peaceBreaks(w, was, war.sides[1 - l]!, lost, war.asked[l]!, taken, (n) => this.sold(w, was, war, l, n)), ...this.unheldBreaks(w, was, war, l));
      out.push(...this.fallBreaks(w, was, a, lost, taken, rows(EventKind.PuppetReleased)), ...this.tiredBreaks(w, was, war, l), ...this.askedBreaks(w, was, war, l));
      for (const n of lost) beaten.set(n, (beaten.get(n) ?? 0) + 1);
    }
    const { overlord, autonomy, living } = w.nations.cols;
    for (const n of w.nations.ids()) {
      const o = overlord[n]!;
      if (o === 0 || living[n] !== 1 || was.overlord[n] !== o) continue;
      const grew = autonomy[n]! - was.autonomy[n]!;
      if (grew > this.rules.vassals.drift + this.rules.vassals.loosened * (beaten.get(o) ?? 0) + SLACK) out.push(`bond: ${this.tag(n)}'s autonomy under ${this.tag(o)} grew by ${grew.toFixed(2)} in a day`);
    }
    const paid = new Map<number, number>();
    for (const d of w.wars.dues) {
      paid.set(d.from, (paid.get(d.from) ?? 0) + d.share);
      if (d.from === d.to) out.push(`dues: ${this.tag(d.from)} pays itself`);
      if (d.untilTick - w.tick > (this.rules.peace.indemnity.years[1]! + 0.1) * YEAR_TICKS) out.push(`dues: ${this.tag(d.from)} pays ${this.tag(d.to)} for over ${this.rules.peace.indemnity.years[1]} years`);
    }
    for (const [n, s] of paid) if (s > 0.3 + 1e-9) out.push(`dues: ${this.tag(n)} pays ${(100 * s).toFixed(0)} % of its income`);
    for (const x of w.wars.list) {
      if (x.rising || x.inner) continue;
      const [days, holds] = [(w.tick - x.startTick) / 24, x.sides.some((side) => (this.rules.war?.holds ?? {})[this.tag(side[0]!)] !== undefined)];
      const most = holds ? this.rules.war!.days : MAX_WAR_DAYS;
      const bare = was.unarmed.get(x.id);
      const s = x.sides.findIndex((side) => side[0] === bare);
      if (s >= 0 && this.beaten(x, s) && was.seatless.has(`${x.id} ${bare}`) && days > this.rules.peace.least + 1 && w.tick > (x.stands ?? 0) && !x.fightToDeath.some(Boolean)) out.push(`unarmed: the war of ${this.tag(x.sides[0][0]!)} on ${this.tag(x.sides[1][0]!)} goes on after ${Math.round(days)} days with ${this.tag(bare!)} beaten, its capital lost and nobody of its under arms`);
      if (days > most + 1) out.push(`long: the war of ${this.tag(x.sides[0][0]!)} on ${this.tag(x.sides[1][0]!)} goes on after ${Math.round(days)} days, over ${most}`);
    }
    return out;
  }

  /**
   * Whether the vassals of the first of `lost`, beaten by `a`, went free with its capital (`taken` in their war), and not without (`released`: who was let go in this hour, and by whom).
   * What only those with it give up is given up too: in 1810 Austria, in Paris, took land of Italy's and Bavaria's, and France could give no more (seed 10, ROADMAP R568); and
   * the least province, for which a player may ask alone (R554), is as much as the greatest. Nor is one let go by it that the peace itself made free enough, in the hour in which such
   * a one goes: the Porte's four on 1 January 1870 (seed 3 of 1848, ROADMAP R555).
   */
  private fallBreaks(w: World, was: Was, a: number, lost: readonly number[], taken: boolean, released: readonly [number, number][]): string[] {
    const { overlord, living } = w.nations.cols;
    const { owned } = w.landCounts();
    const b = lost[0]!;
    const gave = lost.some((n) => owned[n]! < was.land[n]! - 1) || w.wars.dues.some((d) => d.from === b && d.to === a) || living[b] !== 1 || overlord[b] !== 0;
    const falls = this.rules.vassals.fall === true && taken && gave;
    const freer = was.first && gave ? (this.rules.vassals.loosened * Math.min(100, w.peaces.findLast((x) => x.a === a && x.b === b)?.lead ?? 0)) / 100 : 0;
    const out: string[] = [];
    for (const n of w.nations.ids()) {
      if (was.overlord[n] !== b || living[n] !== 1) continue;
      if (falls && overlord[n] === b) out.push(`bond: ${this.tag(n)} is ${this.tag(b)}'s still, whose capital was taken`);
      if (!falls && was.autonomy[n]! + freer < FREE_ABOVE && released.some(([x, o]) => x === n && o === b)) out.push(`bond: ${this.tag(n)} was let go by ${this.tag(b)}, ${taken ? 'which gave nothing up' : 'whose capital stood'}`);
    }
    return out;
  }

  /** Whether the peace that a player signed by hand gave its nation, and those bound to it, what it asked for and nothing else; not where the beaten's leader ended by it or was bound. */
  private askedBreaks(w: World, was: Was, war: Was['wars'][number], l: number): string[] {
    const asked = this.asked(war.id);
    const [W, L] = [war.sides[1 - l]!, war.sides[l]!];
    if (!asked || w.nations.cols.living[L[0]!] !== 1 || W.includes(w.nations.cols.overlord[L[0]!]!)) return [];
    const { centre } = navOf(w).graph;
    const out: string[] = [];
    for (let p = 1; p < w.provinces.count; p++) {
      const from = was.owner[centre[p] ?? -1] ?? 0;
      if (!L.includes(from)) continue;
      const to = w.cells.owner[centre[p]!]!;
      const its = to === W[0] || (W.includes(to) && was.overlord[to] === W[0]);
      if (its !== asked.includes(p)) out.push(`asked: province ${p} of ${this.tag(from)} ${its ? `went to ${this.tag(to)}, for which nobody asked` : 'was asked for, and not given'}`);
    }
    return out;
  }

  /** Whether the war of years `war` was ended by a side that was only tired of it; `l`: the beaten side. */
  private tiredBreaks(w: World, was: Was, war: Was['wars'][number], l: number): string[] {
    if (this.byHand(war.id)) return [];
    const { holds, days } = this.rules.war ?? { holds: {}, days: 0 };
    const [a, b] = [war.sides[1 - l]![0]!, war.sides[l]![0]!];
    if (![a, b].some((n) => (holds as Record<string, number>)[this.tag(n)] !== undefined)) return [];
    const lead = w.peaces.filter((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a)).at(-1)?.lead ?? 0;
    const lasted = (w.tick - war.from) / 24;
    if (lead >= this.rules.peace.sues || lasted >= days - 1 || was.broke.has(a) || was.broke.has(b)) return [];
    const { centre } = navOf(w).graph;
    const { owner } = w.cells;
    let [won, left] = [false, false];
    for (let p = 1; p < w.provinces.count; p++) {
      const c = centre[p] ?? -1;
      if (c < 0 || !war.sides[l]!.includes(was.owner[c]!)) continue;
      if (war.sides[1 - l]!.includes(owner[c]!)) won = true;
      else if (war.sides[1 - l]!.some((n) => this.wanted(w, was, n, p))) left = true;
    }
    return won && !left ? [] : [`long: the war of ${this.tag(a)} and ${this.tag(b)} ended after ${Math.round(lasted)} days at a lead of ${lead}, neither beaten nor broke`];
  }

  /**
   * Whether `n` wanted province `p` as the hour opened: its core, an aim of its time (the file's, each read in `peace1848.test.ts`), land it had lost, or its people's, the way to their union
   * open. `war`: enough to go to war for it, so not one of its spoils (R535).
   */
  private wanted(w: World, was: Was, n: number, p: number, war = false): boolean {
    const l = this.leads(w, was, n);
    return w.provinces.coresOf(p).includes(n) || w.warfare!.aimsOf(w, n, war).includes(p) || was.lost.some(([q, m]) => q === p && m === n) || (l !== undefined && l.open && l.u.land.includes(p));
  }

  /** Whether nation `n`, on the losing side `l` of `war`, is a small vassal of one of the others there that lost its capital in it and that the winners' leader wants most of. */
  private sold(w: World, was: Was, war: Was['wars'][number], l: number, n: number): boolean {
    const { unheld, small } = this.rules.peace;
    const of = this.book.find((x) => x.n === n && x.until > w.tick)?.of ?? was.land[n]!;
    if (!unheld || !war.sides[l]!.includes(was.overlord[n]!) || of > small * (1 + SLACK) || !was.seatless.has(`${war.id} ${n}`)) return false;
    const { centre, cells } = navOf(w).graph;
    let [all, its] = [0, 0];
    for (let p = 1; p < w.provinces.count; p++) {
      if (was.owner[centre[p] ?? -1] !== n) continue;
      all += cells[p]!;
      if (this.wanted(w, was, war.sides[1 - l]![0]!, p)) its += cells[p]!;
    }
    return 2 * its > all;
  }

  /**
   * Of the losers of `war`, its side `l` (`peace.unheld`, ROADMAP R555): whether one that had its capital gave up a province that nobody of the winners held, and whether one that lost it
   * kept what a winner wants of it though its `claimed` had room for it. Asked before this peace is in the book's sums.
   */
  private unheldBreaks(w: World, was: Was, war: Was['wars'][number], l: number): string[] {
    const { unheld, claimed, small, years } = this.rules.peace;
    const { centre, nodeOf } = navOf(w).graph;
    const { owner, province, w: width } = w.cells;
    const { rowKm2 } = w.landCounts();
    const [W, L] = [war.sides[1 - l]!, war.sides[l]!];
    const lead = w.peaces.findLast((x) => x.a === W[0] && x.b === L[0])?.lead ?? 0;
    const out: string[] = [];
    // Who came to a province's middle in this very hour stood beside it before.
    const held = (c: number): boolean => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => W.includes(was.controller[c + dy * width + dx] ?? 0)));
    const km2 = new Map<number, number>();
    for (let c = 0; c < province.length; c++) if (province[c] !== 0) km2.set(province[c]!, (km2.get(province[c]!) ?? 0) + rowKm2[Math.floor(c / width)]!);
    for (const n of L) {
      const open = unheld === true && was.seatless.has(`${war.id} ${n}`);
      const of = this.book.find((x) => x.n === n && x.until > w.tick)?.of ?? was.land[n]!;
      let gone = this.book.reduce((s, x) => s + (x.n === n && x.until > w.tick ? x.km2 : 0), 0);
      const kept: number[] = [];
      for (let p = 1; p < w.provinces.count; p++) {
        const c = centre[p] ?? -1;
        if (c < 0 || was.owner[c] !== n) continue;
        if (owner[c] !== n) {
          gone += km2.get(p)!;
          if (W.includes(owner[c]!) && !open && !held(c) && w.nations.cols.living[n] === 1) out.push(`given: province ${p} of ${this.tag(n)}, which has its capital, to ${this.tag(owner[c]!)}, and nobody of the winners held it`);
        } else if ((p !== nodeOf[capitalCell(w, n)] || this.sold(w, was, war, l, n)) && (L.includes(was.controller[c]!) || W.includes(was.controller[c]!)) && W.some((m) => this.wanted(w, was, m, p))) kept.push(p);
      }
      if (!open || war.asks || lead < TERMS || w.nations.cols.living[n] !== 1 || (n === L[0] && w.nations.cols.overlord[n] !== 0 && was.overlord[n] === 0)) continue;
      for (const p of kept) if (gone + km2.get(p)! < (of <= small ? 1 : claimed) * of * (1 - SLACK)) out.push(`short: province ${p} stays ${this.tag(n)}'s, whose capital was taken, by a peace of ${Math.round(lead)} with ${this.tag(W[0]!)} that has room for it in ${years} years`);
    }
    return out;
  }

  /** `asked`: the share of the beaten leader's land that the winners' leader wanted; `taken`: whether that one lost its capital in their war. */
  private peaceBreaks(w: World, was: Was, W: readonly number[], L: readonly number[], asked: number, taken: boolean, sold: (n: number) => boolean): string[] {
    const out: string[] = [];
    const { tag } = this;
    const nc = w.nations.cols;
    const g = navOf(w).graph;
    const { owner, province, w: width } = w.cells;
    const { rowKm2 } = w.landCounts();
    const before = (n: number): number => this.book.find((x) => x.n === n && x.until > w.tick)?.of ?? was.land[n]!;
    const ll = L[0]!;
    const ended = nc.living[ll] !== 1;
    const bound = !ended && was.overlord[ll] === 0 && W.includes(nc.overlord[ll]!);
    const lead = this.leads(w, was, W[0]!);
    const its = lead !== undefined && lead.open && lead.u.states.includes(ll) && taken && ended;
    if ((ended || bound) && !its && before(ll) > this.rules.peace.small * (1 + SLACK)) out.push(`end: ${tag(ll)} of ${Math.round(before(ll) / 1000)}k km² ${ended ? 'annexed' : 'bound'} by ${tag(W[0]!)}`);
    if (ended && !its && this.lords.get(tag(ll)) === tag(W[0]!)) out.push(`end: ${tag(ll)}, ${tag(W[0]!)}'s vassal once, was annexed by it`);
    if (ended && !its && asked < 0.45) out.push(`end: ${tag(ll)} annexed by ${tag(W[0]!)}, which wants the lesser part of its land`);
    if (bound && Math.abs(nc.autonomy[ll]! - this.rules.vassals.bound) > SLACK) out.push(`bond: ${tag(ll)} bound to ${tag(nc.overlord[ll]!)} with an autonomy of ${nc.autonomy[ll]}`);
    if ((ended || bound) && was.stands.has(ll)) out.push(`end: ${tag(ll)} ${ended ? 'annexed' : 'bound'} by ${tag(W[0]!)}, and its capital, a fortress, stood`);
    // What went from the losers to the winners, by province, and what stayed of it with its owner.
    const gone = new Map<number, { from: number; to: number; km2: number; stays: number }>();
    for (let c = 0; c < owner.length; c++) {
      const [from, to] = [was.owner[c]!, owner[c]!];
      if (from === to || !L.includes(from) || !W.includes(to)) {
        if (from !== to && W.includes(from) && L.includes(to)) out.push(`given: ${tag(to)}, beaten, was given land of ${tag(from)}`);
        continue;
      }
      const p = province[c]!;
      const x = gone.get(p);
      if (x) x.km2 += rowKm2[Math.floor(c / width)]!;
      else gone.set(p, { from, to, km2: rowKm2[Math.floor(c / width)]!, stays: 0 });
    }
    for (let c = 0; c < owner.length; c++) if (gone.size > 0 && owner[c] === was.owner[c] && gone.get(province[c]!)?.from === owner[c]) gone.get(province[c]!)!.stays++;
    const lost = new Map<number, number>();
    for (const [p, x] of gone) this.gave.set(`${p} ${x.from}`, w.tick);
    for (const [p, x] of gone) {
      lost.set(x.from, (lost.get(x.from) ?? 0) + x.km2);
      if (ended && x.from === ll) continue;
      if (x.stays > 0) out.push(`given: a part of province ${p} of ${tag(x.from)} to ${tag(x.to)}`);
      if (p === g.nodeOf[capitalCell(w, x.from)] && !sold(x.from)) out.push(`given: ${tag(x.from)}'s capital to ${tag(x.to)}`);
      const beside = (g.adj[p] ?? []).some((q) => owner[g.centre[q] ?? -1] === x.to);
      if (!(beside && x.to === W[0]) && !this.wanted(w, was, x.to, p)) out.push(`given: province ${p} of ${tag(x.from)} to ${tag(x.to)}, which does not want it and ${beside ? 'does not lead its side' : 'has no land beside it'}`);
    }
    for (const n of L) {
      const km2 = lost.get(n) ?? 0;
      const of = before(n);
      const all = km2 + this.book.reduce((s, x) => s + (x.n === n && x.until > w.tick ? x.km2 : 0), 0);
      if (of > this.rules.peace.small * (1 + SLACK) && !(its && n === ll) && km2 > 0 && all > (this.rules.peace.claimed + SLACK) * of) out.push(`cap: ${tag(n)} gave up ${Math.round((100 * all) / of)} % of its land in ${this.rules.peace.years} years`);
      this.book.push({ n, of: was.land[n]!, km2, until: w.tick + this.rules.peace.years * YEAR_TICKS });
      // The hour of the peace is the one before (`w.tick`).
      const { armistice, years } = this.rules.peace;
      const long = armistice === undefined || n === ll || km2 > 0 ? years * YEAR_TICKS : armistice * 24;
      for (const m of W) {
        if (nc.living[n] !== 1 || nc.living[m] !== 1) continue;
        const left = Math.max(0, ...w.wars.truces.filter((t) => (t.a === n && t.b === m) || (t.a === m && t.b === n)).map((t) => t.untilTick - w.tick + 1));
        if (Math.abs(left - long) > 1) out.push(`truce: of ${tag(n)}, beaten, with ${tag(m)} for ${Math.round(left / 24)} days and not ${Math.round(long / 24)}`);
      }
    }
    return out;
  }

  private warBreaks(w: World, was: Was, declared: readonly [number, number][], start: ReadonlySet<number>, friends: ReadonlySet<number>, drawn: ReadonlySet<string>): string[] {
    const out: string[] = [];
    const { tag } = this;
    const nc = w.nations.cols;
    const g = navOf(w).graph;
    for (const [a, d] of declared) {
      const war = w.wars.list.find((x) => x.sides[0][0] === a && x.sides[1][0] === d);
      if (!war || war.rising || war.inner || start.has(war.id)) continue;
      const realm = war.sides[1].filter((x) => x === d || nc.overlord[x] === d);
      // Its people's union to win from it: the powers that keep them apart, none of them beaten yet.
      const lead = this.leads(w, was, a);
      const union = lead !== undefined && !lead.open && lead.u.fights && lead.u.against.includes(d) ? lead.u : undefined;
      const its = drawn.has(`${a} ${d}`);
      let cause = its || union !== undefined || was.overlord[a] === d || was.land[a] === 0;
      const bides = (p: number): boolean => (this.gave.get(`${p} ${a}`) ?? -Infinity) > w.tick - this.rules.peace.back[0]! * YEAR_TICKS;
      for (let p = 1; p < w.provinces.count && !cause; p++) cause = war.sides[1].includes(w.cells.owner[g.centre[p] ?? -1]!) && this.wanted(w, was, a, p, true) && !bides(p);
      if (!cause) out.push(`cause: ${tag(a)} declared on ${tag(d)}, and wants none of the other side's land, or gave it up a short time before`);
      const truce = Math.max(0, ...was.truces.filter((t) => (t.a === a && t.b === d) || (t.a === d && t.b === a)).map((t) => t.untilTick - w.tick + 1));
      if (truce > 0) out.push(`truce: ${tag(a)} declared on ${tag(d)}, ${Math.ceil(truce / 24)} days before their truce ends`);
      const near = neighbourMap(w);
      if (!war.sides[0].some((x) => war.sides[1].some((y) => near.get(x)?.has(y)))) {
        const [ours, others] = war.sides.map((side) => fleetOf(w, side)) as [number, number];
        if (ours < others) out.push(`sea: ${tag(a)} declared on ${tag(d)} over the sea with ${Math.round(ours)} men afloat against ${Math.round(others)}`);
      }
      if (its) continue;
      const str = strengths(w);
      const weigh = (side: readonly number[], lead: number, foe: number): number => side.reduce((s, x) => s + (nc.overlord[x] !== 0 ? 0 : (x === lead || friends.has(x) || near.get(x)?.has(foe) ? 1 : FAR) * str[x]!), 0);
      const beside = new Set(w.wars.list.flatMap((x) => (x === war || x.rising || was.closing.has(x.id) ? [] : x.sides[0].some((m) => realm.includes(m)) ? x.sides[1] : x.sides[1].some((m) => realm.includes(m)) ? x.sides[0] : [])));
      const mine = weigh([...new Set([...war.sides[0], ...beside])], a, d);
      const theirs = weigh(war.sides[1].filter((x) => !beside.has(x)), d, a);
      const dares = (union && daringOf(w, union)) ?? w.warfare!.daresFor(w, a, d) ?? this.rules.odds;
      if (mine < ODDS_SLACK * dares * theirs) out.push(`odds: ${tag(a)} declared on ${tag(d)} with ${(mine / theirs).toFixed(2)} for each of the strength against it`);
    }
    return out;
  }
}
