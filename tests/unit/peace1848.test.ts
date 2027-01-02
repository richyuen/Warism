import { describe, expect, it } from 'vitest';
import risingsJson from '../../data/scenarios/1848/risings.json' with { type: 'json' };
import { EventKind, JoinedBy } from '../../src/shared/events';
import type { FromWorker } from '../../src/shared/protocol';
import { weakAtSea } from '../../src/sim/ai/seaLift';
import { byLand, firstNotOutnumbered, neighbourMap, oddsOf, tooMany, warTarget } from '../../src/sim/ai/strategic';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { capitalCell, capitalsSystem } from '../../src/sim/systems/capitals';
import { destroyFormation } from '../../src/sim/systems/elements';
import { worksAt, worksOf } from '../../src/sim/fortresses';
import { annexNation, AUTONOMY_DRIFT, breakFree, FREE_ABOVE, INTEGRATE_BELOW, makePuppet, puppetSystem, releasePuppet } from '../../src/sim/systems/puppets';
import { reviveNation } from '../../src/sim/systems/revival';
import { passageOf } from '../../src/sim/systems/movement';
import { backAfter, content, COUNTED_DAYS, endsInPeace, fairGame, hasCause, nearsPeace, payDues, settle, termsOf, wantsOf } from '../../src/sim/systems/settlement';
import { callSides, declareWar, FRONTLESS_DAYS, makePeace, warSystem } from '../../src/sim/systems/war';
import { crossable, leagueOf, quietDays, Warfare, wantedBy, wants } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';
import { navOf, type World } from '../../src/sim/world';
import { askedText, historyText } from '../../src/ui/historyText';
import { peaceNowText, quietText } from '../../src/ui/standing';
import { historyRows } from '../../src/worker/historyRows';
import { SimServer } from '../../src/worker/server';
import { loadAssets } from '../../tools/headless/assets';
import { PeaceBook } from '../helpers/peaceInvariants';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R526, ADR-1416: the peaces of 1848. A beaten state gives up a province or money, a small one alone is ended; a state goes to war for
// land it wants, with its league, and not against the odds. Decades of ten seeds by hand: `npx tsx tools/diag/warList.ts --seeds 1 --lines`.

const RULES = SCENARIO_1848.warfare!;
const YEAR = 24 * 365;
const world = (seed = 1): World => new Sim({ scenario: '1848', seed, assets: loadAssets('1848', 'S'), options: { size: 'S' } }).world;
const prov = (w: World, code: string): number => w.risings!.province(code);
const PALATINATE = '48-palatinate';
const DUCHIES = ['48-schleswig', 'DEU-1579'];

/** The world with other figures for its peace than the file's. */
function withPeace(w: World, change: Partial<Warfare['peace']>): void {
  w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { peace: { ...w.warfare!.peace, ...change } });
}
/** Nation `n` stands on every cell of the provinces. */
function hold(w: World, n: number, provinces: readonly number[]): void {
  const of = new Set(provinces);
  for (let c = 0; c < w.cells.province.length; c++) if (of.has(w.cells.province[c]!) && w.cells.owner[c] !== 0) w.setController(c, n);
}
/** All the provinces whose centre `n` owns. */
const landOf = (w: World, n: number): number[] => [...navOf(w).graph.centre].slice(0, w.provinces.count).flatMap((c, p) => (p > 0 && c >= 0 && w.cells.owner[c] === n ? [p] : []));
const seatOf = (w: World, n: number): number => navOf(w).graph.nodeOf[capitalCell(w, n)]!;
const war = (w: World, a: string, d: string): War => {
  const x = declareWar(w, id(a), id(d));
  expect(x).not.toBeNull();
  return x!;
};
const at = (w: World, days: number): void => {
  (w as { tick: number }).tick = days * 24;
};
/** The first day of the last year in which France takes up the Palatinate and the Saar (`aims`): by then every state has taken up all of its, on every seed (`whole`). */
const RHINE = Math.round((Date.UTC((RULES.aims.FRA![0]!.from as [number, number])[1], 0, 1) - Date.UTC(1848, 0, 1)) / 864e5);
/** Every state takes up all that the file has it want, whatever the seed (`ever`, ROADMAP R555: `causes1848.test.ts`). */
function whole(w: World): World {
  const { aims } = w.warfare as unknown as { aims: ReadonlyMap<number, readonly object[]> };
  w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { aims: new Map([...aims].map(([n, l]) => [n, l.map((a) => ({ ...a, ever: 1 }))])), live: new Map(), year: -Infinity });
  return w;
}
const worldRhine = (): World => {
  const w = whole(world());
  at(w, RHINE);
  return w;
};
/** Nobody guards nation `d` any more: it leads its own wars (`defenderOf`, ROADMAP R529). */
const unguarded = (w: World, d: string): void => {
  w.alliances.guarantees = w.alliances.guarantees.filter((g) => g.target !== id(d));
};
const ceded = (w: World, a: string, d: string, lead: number): number[] => termsOf(w, [id(a)], [id(d)], lead).ceded.map((x) => x.p).sort((a1, b1) => a1 - b1);

describe('what a beaten state gives up', () => {
  it('the land the winner wants of what it holds, from a lead of 10; money from 25, for a year at the least and four at the most', () => {
    const w = worldRhine();
    war(w, 'FRA', 'BAV');
    hold(w, id('FRA'), landOf(w, id('BAV')));
    const palatinate = prov(w, PALATINATE);
    expect(ceded(w, 'FRA', 'BAV', 9)).toEqual([]);
    expect(ceded(w, 'FRA', 'BAV', 10)).toEqual([palatinate]);
    expect(termsOf(w, [id('FRA')], [id('BAV')], 24).pays).toBeNull();
    // Bavaria has two provinces: its capital's stays, whatever is held of it.
    for (const lead of [25, 60, 100]) expect(ceded(w, 'FRA', 'BAV', lead)).toEqual([palatinate]);
    const months = [25, 50, 75, 100].map((l) => termsOf(w, [id('FRA')], [id('BAV')], l).pays!.months);
    expect(months).toEqual([12, 24, 36, 48]);
    expect(termsOf(w, [id('FRA')], [id('BAV')], 60)).toMatchObject({ end: null, pays: { share: RULES.peace.indemnity.income } });
  });

  it('of land nobody of the winners wants, what touches the winner\'s, at most a twentieth and 30,000 km², never the capital\'s', () => {
    const w = worldRhine();
    war(w, 'FRA', 'PRE');
    const [FRA, PRE] = [id('FRA'), id('PRE')];
    hold(w, FRA, landOf(w, PRE));
    const g = navOf(w).graph;
    const had = w.landCounts().owned[PRE]!;
    const terms = termsOf(w, [FRA], [PRE], 60);
    const taken = new Set(terms.ceded.map((x) => x.p));
    expect(taken.has(prov(w, 'DEU-1581'))).toBe(true); // the Saar, which France wants
    expect(taken.has(seatOf(w, PRE))).toBe(false);
    const other = terms.ceded.filter((x) => !wants(w, FRA, x.p));
    expect(terms.ceded.reduce((s, x) => s + x.km2, 0)).toBeLessThanOrEqual(RULES.peace.share * had);
    for (const x of other) expect((g.adj[x.p] ?? []).some((q) => w.cells.owner[g.centre[q] ?? -1] === FRA || taken.has(q))).toBe(true);
    // Below 25 the Saar alone; with more allowed, more of it.
    expect(ceded(w, 'FRA', 'PRE', 24)).toEqual([prov(w, 'DEU-1581')]);
    withPeace(w, { share: 0.2, km2: 60_000 });
    const more = termsOf(w, [FRA], [PRE], 60).ceded.reduce((s, x) => s + x.km2, 0);
    expect(more).toBeGreaterThan(RULES.peace.share * had);
    expect(more).toBeLessThanOrEqual(60_000);
  });

  it('what is wanted of a state whose capital was taken, whether anybody stands there or not: Neuchâtel by the fall of Bern (ROADMAP R555)', () => {
    const w = worldRhine();
    const [PRE, SWI, neuchatel] = [id('PRE'), id('SWI'), prov(w, 'CHE-161')];
    unguarded(w, 'SWI');
    const x = war(w, 'PRE', 'SWI');
    // Not while its capital is its own, whatever the lead.
    expect(ceded(w, 'PRE', 'SWI', 95)).toEqual([]);
    // Prussia in Bern, and nowhere else: from a lead of 10, as what it holds.
    hold(w, PRE, [seatOf(w, SWI)]);
    expect(ceded(w, 'PRE', 'SWI', 9)).toEqual([]);
    expect(ceded(w, 'PRE', 'SWI', 10)).toEqual([neuchatel]);
    // No other land that it does not hold.
    expect(ceded(w, 'PRE', 'SWI', 95)).toEqual([neuchatel]);
    // Nor what a third has of it, at war with Switzerland on its own account.
    hold(w, id('FRA'), [neuchatel]);
    expect(ceded(w, 'PRE', 'SWI', 95)).toEqual([]);
    hold(w, SWI, [neuchatel]);
    // A capital that fell in the war and was won back is one that was taken.
    hold(w, SWI, [seatOf(w, SWI)]);
    x.capitalsLost = [SWI];
    expect(ceded(w, 'PRE', 'SWI', 60)).toEqual([neuchatel]);
    // Signed, it is Prussia's, with those who stood in it gone from it; and there is no cause for another war.
    x.score = 60;
    settle(w, x);
    const c = navOf(w).graph.centre[neuchatel]!;
    expect([w.cells.owner[c], w.cells.controller[c]]).toEqual([PRE, PRE]);
    expect(hasCause(w, PRE, SWI)).toBe(false);
    // Where the time has no such rule it is not given up.
    const v = worldRhine();
    withPeace(v, { unheld: false });
    unguarded(v, 'SWI');
    war(v, 'PRE', 'SWI');
    hold(v, PRE, [seatOf(v, SWI)]);
    expect(ceded(v, 'PRE', 'SWI', 95)).toEqual([]);
  });

  it('a small vassal of the beaten whole, its capital taken, by who wants it: Luxembourg (ROADMAP R555)', () => {
    const w = worldRhine();
    const [FRA, NED, LUX] = ['FRA', 'NED', 'LUX'].map(id) as [number, number, number];
    for (const d of ['NED', 'LUX']) unguarded(w, d);
    const x = war(w, 'FRA', 'NED');
    expect(x.sides[1]).toEqual([NED, LUX]);
    const its = landOf(w, LUX);
    expect(its).toEqual([seatOf(w, LUX)]);
    const given = (lead: number, W = [FRA]): number[] => termsOf(w, W, [NED, LUX], lead).ceded.map((c) => c.p);
    // Not while it stands; then from a lead of 10 as all that is wanted.
    expect(given(60)).toEqual([]);
    hold(w, FRA, its);
    expect([given(9), given(10)]).toEqual([[], its]);
    // Nor to one that does not want it, nor by one that is not its lord's side, nor where the time has no such rule.
    expect(given(60, [id('SRD')])).toEqual([]);
    expect(termsOf(w, [FRA], [LUX], 9).ceded).toEqual([]);
    w.nations.cols.overlord[LUX] = 0;
    expect(given(60)).toEqual([]);
    w.nations.cols.overlord[LUX] = NED;
    const { warfare } = w;
    withPeace(w, { unheld: false });
    expect(given(60)).toEqual([]);
    w.warfare = warfare;
    // One of which no more is wanted than its seat keeps it: Belgrade, had Austria lost it once.
    const [HAB, OTT, SRB] = ['HAB', 'OTT', 'SRB'].map(id) as [number, number, number];
    const belgrade = seatOf(w, SRB);
    expect(landOf(w, SRB).length).toBeGreaterThan(2);
    w.wars.lost.push([belgrade, HAB]);
    hold(w, HAB, [belgrade]);
    expect(termsOf(w, [HAB], [OTT, SRB], 60).ceded.map((c) => c.p)).toEqual([]);
    w.wars.lost.push(...landOf(w, SRB).filter((p) => p !== belgrade).map((p): [number, number] => [p, HAB]));
    expect(termsOf(w, [HAB], [OTT, SRB], 60).ceded.map((c) => c.p)).toContain(belgrade);
    // Signed: France's, the state no more by the next day, and no cause left.
    x.score = 60;
    const book = new PeaceBook(tag1848);
    book.open(w);
    w.out.events.length = 0;
    settle(w, x);
    expect(book.check(w, w.out.events)).toEqual([]);
    capitalsSystem(w);
    expect([w.cells.owner[navOf(w).graph.centre[its[0]!]!], w.nations.cols.living[LUX], hasCause(w, FRA, NED)]).toEqual([FRA, 0, false]);
  });

  it('no more by all its peaces of five years than a fifth of the land it had before the first', () => {
    const w = worldRhine();
    withPeace(w, { claimed: 0.08 });
    const PRE = id('PRE');
    const first = war(w, 'PRE', 'DEN');
    hold(w, PRE, DUCHIES.map((c) => prov(w, c)));
    first.score = 40;
    const one = ceded(w, 'PRE', 'DEN', 40);
    expect(one).toHaveLength(1); // both together are an eighth of its land, Iceland counted
    makePeace(w, first);
    expect(w.cells.owner[navOf(w).graph.centre[one[0]!]!]).toBe(PRE);
    const rest = DUCHIES.map((c) => prov(w, c)).filter((p) => p !== one[0]);
    // A year later it has nothing more to give; once the five years are over, it has.
    at(w, RHINE + 400);
    w.wars.truces = [];
    war(w, 'PRE', 'DEN');
    hold(w, PRE, rest);
    expect(ceded(w, 'PRE', 'DEN', 40)).toEqual([]);
    w.wars.losses = [];
    expect(ceded(w, 'PRE', 'DEN', 40)).toEqual(rest);
  });

  it('a small state is annexed by who wants most of its land, bound by who does not; a larger one never', () => {
    const w = world();
    const end = (a: string, d: string, lead: number): string | null => termsOf(w, [id(a)], [id(d)], lead).end;
    unguarded(w, 'MOD');
    war(w, 'SRD', 'MOD');
    expect(end('SRD', 'MOD', 60)).toBeNull();
    expect(end('SRD', 'MOD', 90)).toBe('annexed');
    hold(w, id('SRD'), landOf(w, id('MOD')));
    expect(end('SRD', 'MOD', 49)).toBeNull();
    expect(end('SRD', 'MOD', 50)).toBe('annexed');
    expect(end('FRA', 'BAD', 89)).toBeNull();
    expect(end('FRA', 'BAD', 90)).toBe('bound');
    for (const big of ['DEN', 'NAP', 'BAV', 'SRD', 'PAP', 'OTT']) {
      expect(w.landCounts().owned[id(big)]!).toBeGreaterThan(RULES.peace.small);
      expect(end('FRA', big, 100)).toBeNull();
    }
  });

  it('not for the province it governs from since its capital fell: Montenegro, gone to the Sultan\'s Nikšić (R530, seed 10 in 1870)', () => {
    const w = world();
    const [OTT, MTN] = [id('OTT'), id('MTN')];
    const x = war(w, 'MTN', 'OTT');
    const niksic = wantedBy(w, MTN).filter((p) => w.cells.owner[navOf(w).graph.centre[p]!] === OTT);
    hold(w, MTN, niksic);
    hold(w, OTT, [seatOf(w, MTN)]);
    x.capitalsLost = [MTN];
    const city = [...w.cities.ids()].find((c) => w.cities.cols.capitalOf[c] === MTN)!;
    w.cities.cols.cell[city] = navOf(w).graph.centre[niksic.at(-1)!]!;
    expect(w.cells.owner[capitalCell(w, MTN)]).toBe(OTT);
    expect(wants(w, OTT, seatOf(w, MTN))).toBe(true);
    // Beaten in its own war it stays a state; at the last it has him for its overlord.
    expect([50, 89, 90].map((l) => termsOf(w, [OTT], [MTN], l).end)).toEqual([null, null, 'bound']);
  });
});

describe('vassals of the time (ROADMAP R530)', () => {
  const autonomy = (w: World, n: string): number => w.nations.cols.autonomy[id(n)]!;
  const VASSALS = ['SRB', 'WLC', 'MLV', 'MIS', 'TNS', 'NRW', 'LUX'];

  it('one that was the winner\'s as the scenario started is its vassal again, not a part of it, though it wants its land', () => {
    const w = world();
    const [OTT, SRB] = [id('OTT'), id('SRB')];
    releasePuppet(w, SRB);
    const x = war(w, 'OTT', 'SRB');
    hold(w, OTT, landOf(w, SRB));
    expect(wants(w, OTT, seatOf(w, SRB))).toBe(true);
    expect(termsOf(w, [OTT], [SRB], RULES.peace.sues).end).toBe('bound');
    x.score = 60;
    settle(w, x);
    expect([w.nations.cols.living[SRB], w.nations.cols.overlord[SRB], autonomy(w, 'SRB')]).toEqual([1, OTT, RULES.vassals.bound]);
    // To Austria, whose it never was, it is a small state as any other: its vassal at the last, for it does not want it.
    const v = world();
    releasePuppet(v, SRB);
    war(v, 'HAB', 'SRB');
    hold(v, id('HAB'), landOf(v, SRB));
    expect([60, 90].map((l) => termsOf(v, [id('HAB')], [SRB], l).end)).toEqual([null, 'bound']);
  });

  it('their autonomy grows by the file\'s drift a month, none of itself to freedom in the years of a game; 1938\'s in every other world', () => {
    const w = world();
    const start = VASSALS.map((t) => autonomy(w, t));
    for (let m = 1; m <= 12; m++) {
      (w as { tick: number }).tick = (Date.UTC(1848, m, 1) - Date.UTC(1848, 0, 1)) / 36e5;
      puppetSystem(w);
    }
    VASSALS.forEach((t, i) => expect(autonomy(w, t), t).toBeCloseTo(start[i]! + 12 * RULES.vassals.drift, 3));
    for (const s of start) expect(s + 40 * 12 * RULES.vassals.drift).toBeLessThan(FREE_ABOVE);
    // And none is so little its own master that its overlord makes it a part of itself.
    for (const s of [...start, RULES.vassals.bound]) expect(s).toBeGreaterThanOrEqual(INTEGRATE_BELOW);
    w.warfare = null;
    (w as { tick: number }).tick = (Date.UTC(1849, 1, 1) - Date.UTC(1848, 0, 1)) / 36e5;
    const before = autonomy(w, 'SRB');
    puppetSystem(w);
    expect(autonomy(w, 'SRB')).toBeCloseTo(before + AUTONOMY_DRIFT, 3);
  });

  it('and by a step when their overlord gives something up at a peace, the greater the worse it was beaten; let go on the first of a month', () => {
    const beaten = (lead: number, score = lead): World => {
      const w = world();
      unguarded(w, 'OTT');
      const x = war(w, 'RUE', 'OTT');
      hold(w, id('RUE'), wantedBy(w, id('RUE')).filter((p) => w.cells.owner[navOf(w).graph.centre[p]!] === id('OTT')));
      x.score = score;
      settle(w, x);
      return w;
    };
    const start = world();
    for (const lead of [30, 60, 100]) {
      const w = beaten(lead);
      for (const t of ['SRB', 'WLC', 'MLV', 'MIS', 'TNS']) expect(autonomy(w, t), `${t} ${lead}`).toBeCloseTo(Math.min(100, autonomy(start, t) + (RULES.vassals.loosened * lead) / 100), 3);
      // The vassals of others are as they were.
      for (const t of ['NRW', 'LUX']) expect(autonomy(w, t), t).toBe(autonomy(start, t));
    }
    // A war drawn frees nobody the sooner.
    const drawn = beaten(5);
    for (const t of VASSALS) expect(autonomy(drawn, t), t).toBe(autonomy(start, t));
    const w = beaten(100);
    (w as { tick: number }).tick = (Date.UTC(1848, 1, 1) - Date.UTC(1848, 0, 1)) / 36e5;
    puppetSystem(w);
    const free = VASSALS.filter((t) => w.nations.cols.overlord[id(t)] === 0);
    expect(free).toEqual(VASSALS.filter((t) => autonomy(start, t) + RULES.vassals.loosened > FREE_ABOVE && !['NRW', 'LUX'].includes(t)));
    expect(free).toContain('SRB');
  });
});

describe('a small state whose capital is wanted fights for its life (ROADMAP R528)', () => {
  /** Nation `n` has taken the capital of `d`, with all of its province. */
  const takeSeat = (w: World, n: number, d: string): void => hold(w, n, [seatOf(w, id(d))]);

  it('it asks for no peace while it has its capital, unless it is broke; who is not after its capital has one as ever', () => {
    const asks = (a: string, d: string, broke = false, taken = false): boolean => {
      const w = world();
      unguarded(w, d);
      const x = war(w, a, d);
      at(w, 20);
      if (taken) takeSeat(w, id(a), d);
      x.score = 60;
      x.exhaustion = [5, 60];
      return endsInPeace(w, x, [false, broke]);
    };
    // Sardinia wants Modena for itself, France no more of Baden than its bank of the Rhine; Denmark is no small state.
    expect([asks('SRD', 'MOD'), asks('SRD', 'MOD', true), asks('SRD', 'MOD', false, true)]).toEqual([false, true, true]);
    expect([asks('FRA', 'BAD'), asks('PRE', 'DEN')]).toEqual([true, true]);
  });

  it('nor does it once its capital was lost in this war and the government sits elsewhere: that is a beaten state', () => {
    const w = world();
    unguarded(w, 'MOD');
    const x = war(w, 'SRD', 'MOD');
    at(w, 20);
    [x.score, x.exhaustion] = [60, [5, 60]];
    x.capitalsLost = [id('MOD')];
    expect(endsInPeace(w, x, [false, false])).toBe(true);
    // And one without an army that is not worn: until then it is no more beaten than with one (ROADMAP R548).
    x.exhaustion = [0, 0];
    expect(endsInPeace(w, x, [false, false])).toBe(false);
    for (const i of w.formations.ids()) if (w.formations.cols.nation[i] === id('MOD')) destroyFormation(w, i);
    expect(endsInPeace(w, x, [false, false])).toBe(true);
    x.capitalsLost = [];
    expect(endsInPeace(w, x, [false, false])).toBe(false);
    x.capitalsLost = [id('MOD')];
    expect(termsOf(w, [id('SRD')], [id('MOD')], 50).end).toBe('annexed');
    expect(termsOf(w, [id('SRD')], [id('MOD')], 49).end).toBeNull();
  });

  it('a capital that is a fortress has to fall: until then the state is neither ended nor bound, and lays down no arms however much of its land is held', () => {
    // Venetia and Lombardy, free and at war with Austria, which wants both: all of their land lost but the capital.
    for (const [rising, d, fortress] of [['venice', 'VNE', 'Venice'], ['milan', 'LOM', null]] as const) {
      const w = world();
      const [HAB, n] = [id('HAB'), id(d)];
      expect(reviveNation(w, n, risingsJson.risings.find((r) => r.id === rising)!.provinces!.map((c) => prov(w, c)), false)).toBe(true);
      const x = war(w, 'HAB', d);
      const end = (lead: number): string | null => termsOf(w, [HAB], [n], lead).end;
      const seat = capitalCell(w, n);
      const f = w.forts!.of(w).find((q) => q.name === fortress);
      const last = new Set(f ? worksOf(w, f) : [seat]);
      expect(last.has(seat)).toBe(true);
      expect(end(100)).toBe(fortress ? null : 'annexed');
      for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.controller[c] === n && !last.has(c)) w.setController(c, HAB);
      at(w, 30);
      warSystem(w);
      expect([w.wars.list.includes(x), w.nations.cols.living[n]]).toEqual(fortress ? [true, 1] : [false, 0]);
      if (!fortress) continue;
      expect(end(100)).toBeNull();
      // One whose capital fell is beaten, whatever fortress its government sits in since.
      x.capitalsLost = [n];
      expect([end(49), end(50)]).toEqual([null, 'annexed']);
      x.capitalsLost = [];
      for (const c of last) w.setController(c, HAB);
      expect([end(49), end(50)]).toEqual([null, 'annexed']);
    }
  });
});

describe('the peace signed', () => {
  it('gives every other place back, pays by the month, and leaves a truce of five years between any two of the two sides', () => {
    const w = worldRhine();
    const [FRA, BAV] = [id('FRA'), id('BAV')];
    const x = war(w, 'FRA', 'BAV');
    const sides = x.sides.map((s) => [...s]);
    expect(sides[1]!.length).toBeGreaterThan(1);
    hold(w, FRA, landOf(w, BAV));
    const before = w.cells.owner.slice();
    x.score = 50;
    w.out.events.length = 0;
    settle(w, x);
    const palatinate = prov(w, PALATINATE);
    let wrong = 0;
    for (let c = 0; c < before.length; c++) {
      const want = before[c] === BAV && w.cells.province[c] === palatinate ? FRA : before[c]!;
      if (w.cells.owner[c] !== want || (want === BAV && w.cells.controller[c] !== BAV)) wrong++;
    }
    expect(wrong).toBe(0);
    for (const a of sides[0]!) for (const b of sides[1]!) expect(w.wars.truces.some((t) => ((t.a === a && t.b === b) || (t.a === b && t.b === a)) && t.untilTick === w.tick + RULES.peace.years * YEAR)).toBe(true);
    // What it lost it wants back, and it is counted against its next peace.
    expect(wants(w, BAV, palatinate)).toBe(true);
    expect(wantsOf(w, BAV, FRA)).toBe(false); // and goes to no war for it yet (R530)
    expect(w.wars.losses.map((l) => l.n).sort((a, b) => a - b)).toEqual([...sides[1]!].sort((a, b) => a - b));
    expect(w.wars.losses.find((l) => l.n === BAV)!.km2 / w.wars.losses.find((l) => l.n === BAV)!.of).toBeCloseTo(0.08, 1);
    // Two years' payments, 15 % of a month's income each.
    expect(w.wars.dues).toEqual([{ from: BAV, to: FRA, share: 0.15, untilTick: w.tick + 24 * 730 }]);
    const nc = w.nations.cols;
    nc.income[BAV] = 100;
    nc.gold[BAV] = 20;
    const purse = nc.gold[FRA]!;
    payDues(w);
    expect([nc.gold[BAV], nc.gold[FRA]! - purse]).toEqual([5, 15]);
    payDues(w); // never below nothing
    expect([nc.gold[BAV], nc.gold[FRA]! - purse]).toEqual([0, 20]);
    at(w, RHINE + 731);
    payDues(w);
    expect(w.wars.dues).toEqual([]);
  });

  it('is told with what it asked, in the history, the news and the panel', () => {
    const w = worldRhine();
    const x = war(w, 'FRA', 'BAV');
    hold(w, id('FRA'), landOf(w, id('BAV')));
    x.score = 50;
    settle(w, x);
    for (let i = 0; i < w.out.events.length; i += 6) w.history.record(...(w.out.events.slice(i, i + 6) as [number, number, number, number, number, number]));
    const rows = historyRows(w, (n) => `=${tag1848(n)}`, () => '', () => '', (p) => `=province ${p === prov(w, PALATINATE) ? 'Palatinate' : p}`);
    const peace = rows.find((r) => r.kind === EventKind.PeaceSigned)!;
    expect(historyText(peace)).toBe('FRA made peace with BAV, which gives up province Palatinate and pays for 2 years');
    expect(rows.some((r) => r.kind === EventKind.PeaceTerms)).toBe(false);
    expect(askedText({ land: '=Lombardy', more: 2, months: 0 })).toEqual({ key: 'land', land: 'Lombardy and 2 more provinces', time: 'a year' });
    const none = { of: 1, land: '', more: 0, months: 0, end: null };
    expect(peaceNowText(none, 'Bavaria')).toBe('A peace today: everything as before the war.');
    expect(peaceNowText({ ...none, land: '=Lombardy', more: 1, months: 12 }, 'Austria')).toBe('A peace today: Austria gives up Lombardy and one more province and pays for a year.');
    expect(peaceNowText({ ...none, end: 'bound' }, 'Baden')).toBe('A peace today: Baden becomes a vassal.');
    expect(quietText([45, 90])).toBe("Nothing has happened in this war for 45 days. After 90 it ends by itself, on that day's terms, unless you are building troopships.");
  });

  it('and for how long nothing has happened in a war of the player\'s, from a third of the days on after which it ends; of nobody else\'s war, of none that lasts to its day, nor a rising\'s (ROADMAP R544)', () => {
    const { still } = RULES.peace;
    /** Of Sardinia's war on Naples with nothing done for `days` days: what the worker tells the page of it, `player` playing; `change`: the war before. */
    const told = (days: number, player: string, change: (x: War) => void = () => {}): unknown[] => {
      const got: FromWorker[] = [];
      const server = new SimServer((m) => got.push(m));
      server.handle({ type: 'init', reqId: 1, init: { scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } } }, 0);
      const w = server.sim!.world;
      w.settings.aiEnabled = false;
      w.settings.player = id(player);
      const x = war(w, 'SRD', 'NAP');
      change(x);
      at(w, 200);
      [x.stirred, x.held] = [24 * (200 - days), [0, 0]];
      server.handle({ type: 'step', reqId: 2, n: 1 }, 5000);
      const row = got.flatMap((m) => (m.type === 'nationStats' ? [m] : [])).at(-1)!.wars.find((y) => y.id === x.id)!;
      return [row.terms !== undefined, row.quiet];
    };
    expect(told(still / 3, 'SRD')).toEqual([true, [still / 3, still]]);
    expect(told(still - 1, 'NAP')).toEqual([true, [still - 1, still]]);
    expect(told(still / 3 - 1, 'SRD')).toEqual([true, undefined]);
    expect(told(still - 1, 'FRA')).toEqual([false, undefined]);
    expect(told(still - 1, 'SRD', (x) => void (x.stands = 24 * 300))).toEqual([true, undefined]);
    expect(told(still - 1, 'SRD', (x) => void (x.inner = true))).toEqual([false, undefined]);
  }, 60_000);

  it('what was given up, is owed and is wanted back survives a save, and since when nothing has happened in a war', () => {
    const s = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    at(whole(s.world), RHINE);
    const x = war(s.world, 'FRA', 'BAV');
    hold(s.world, id('FRA'), landOf(s.world, id('BAV')));
    x.score = 50;
    settle(s.world, x);
    const y = war(s.world, 'SRD', 'NAP');
    warSystem(s.world);
    at(s.world, RHINE + 40);
    expect([y.stirred, y.held, quietDays(s.world, y)]).toEqual([24 * RHINE, [0, 0], 40]);
    const t = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    t.load(s.save());
    for (const k of ['losses', 'dues', 'lost'] as const) {
      expect(s.world.wars[k].length).toBeGreaterThan(0);
      expect(t.world.wars[k]).toEqual(s.world.wars[k]);
    }
    expect(quietDays(t.world, t.world.wars.list.find((z) => z.id === y.id)!)).toBe(40);
    expect(t.hash()).toBe(s.hash());
  });
});

describe('a state overrun', () => {
  it('is not ended before the peace: it has no seat and waits, and the peace gives it its land or ends it', () => {
    for (const [years, end] of [[0, 'bound'], [RHINE / 365, 'annexed']] as const) {
      const w = world();
      at(w, Math.round(years * 365));
      const [RUE, IMA] = [id('RUE'), id('IMA')];
      const x = war(w, 'RUE', 'IMA');
      const land = landOf(w, IMA);
      hold(w, RUE, land);
      for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.controller[c] === IMA) w.setController(c, RUE);
      w.out.events.length = 0;
      const told = (kind: number): number => w.out.events.filter((v, i) => i % 6 === 1 && v === kind).length;
      for (let h = 0; h < 3; h++) capitalsSystem(w);
      expect([told(EventKind.CapitalCaptured), told(EventKind.CapitalMoved), told(EventKind.NationEliminated)]).toEqual([1, 0, 0]);
      expect(w.nations.cols.living[IMA]).toBe(1);
      expect(w.wars.atWar(RUE, IMA)).toBe(true);
      x.score = 100;
      makePeace(w, x);
      expect([w.nations.cols.living[IMA], w.nations.cols.overlord[IMA]]).toEqual(end === 'bound' ? [1, RUE] : [0, 0]);
      expect(told(EventKind.PeaceSigned)).toBe(1);
      expect(w.cells.owner[navOf(w).graph.centre[land[0]!]!]).toBe(end === 'bound' ? IMA : RUE);
      capitalsSystem(w);
      if (end === 'bound') expect(w.cells.controller[capitalCell(w, IMA)]).toBe(IMA);
    }
  });

  it('is ended the hour its last town falls where the war is inside a realm, as in every other world', () => {
    const w = world();
    const x = war(w, 'RUE', 'IMA');
    x.inner = true;
    for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.controller[c] === id('IMA')) w.setController(c, id('RUE'));
    capitalsSystem(w);
    expect(w.nations.cols.living[id('IMA')]).toBe(0);
  });
});

describe('when it is signed', () => {
  const setup = (): { w: World; x: War } => {
    const w = worldRhine();
    const x = war(w, 'PRE', 'DEN');
    at(w, RHINE + 20);
    return { w, x };
  };
  const ends = (w: World, x: War, score: number, worn: [number, number], broke: [boolean, boolean] = [false, false]): boolean => {
    x.score = score;
    x.exhaustion = worn;
    return endsInPeace(w, x, broke);
  };

  it('Denmark without the duchies has it once a little worn; with them, once beaten or worn out', () => {
    const { w, x } = setup();
    expect(ends(w, x, 20, [5, 35])).toBe(false);
    hold(w, id('PRE'), DUCHIES.map((c) => prov(w, c)));
    expect(content(w, [id('PRE')], [id('DEN')])).toBe(true);
    expect(ends(w, x, 20, [5, 29])).toBe(false);
    expect(ends(w, x, 20, [5, 30])).toBe(true);
    // Nobody asks in the first two weeks.
    at(w, RHINE + 13);
    expect(ends(w, x, 20, [5, 30])).toBe(false);
  });

  it('a side with nobody under arms on land asks for it once beaten, however little it is worn (ROADMAP R548)', () => {
    const { w, x } = setup();
    const [PRE, DEN, SVE] = [id('PRE'), id('DEN'), id('SVE')];
    const f = w.formations.cols;
    const land = (n: number): number[] => w.formations.ids().filter((i) => f.nation[i] === n && !w.isFleet(i));
    expect(land(DEN).length).toBeGreaterThan(0);
    expect(ends(w, x, 100, [0, 0])).toBe(false);
    for (const i of land(DEN)) destroyFormation(w, i);
    // Its fleet is no army.
    expect(w.formations.ids().some((i) => f.nation[i] === DEN)).toBe(true);
    expect([49, 50].map((score) => ends(w, x, score, [0, 0]))).toEqual([false, true]);
    // Nor is it the winner's to ask.
    expect(ends(w, x, -50, [0, 0])).toBe(false);
    // Without the duchies, that is all Prussia wants, as soon as it is behind.
    hold(w, PRE, DUCHIES.map((c) => prov(w, c)));
    expect([9, 10].map((score) => ends(w, x, score, [0, 0]))).toEqual([false, true]);
    // Friends with an army fight on.
    x.sides[1].push(SVE);
    expect(land(SVE).length).toBeGreaterThan(0);
    expect(ends(w, x, 100, [0, 0])).toBe(false);
  });

  it('worn out, a side has it when the other has no more to win, is worn itself, is behind, or leads by half', () => {
    const { w, x } = setup();
    expect(ends(w, x, 20, [5, 55])).toBe(false); // Prussia, ahead and fresh, does not have the duchies yet
    expect(ends(w, x, 20, [30, 55])).toBe(true);
    expect(ends(w, x, 50, [5, 55])).toBe(true);
    expect(ends(w, x, -5, [5, 55])).toBe(true);
    expect(ends(w, x, 20, [5, 10], [false, true])).toBe(false);
    expect(ends(w, x, 55, [5, 10], [false, true])).toBe(true); // broke and beaten
    expect(ends(w, x, 5, [49, 49])).toBe(false);
  });

  it('when for a season nobody in it fights, besieges or takes land, as it stands, whatever front it has; one that is to last to its day no sooner, none inside a realm, and one of a player who builds troopships a season after they are built (ROADMAP R544)', () => {
    /** The day a war of Sardinia's on Naples is over (0: not in 400) in which nobody asks for peace, and whether the beaten pays; `each`: the world and the war before each day. */
    const over = (each: (w: World, x: War, day: number) => void = () => {}): [day: number, pays: boolean] => {
      const w = world();
      withPeace(w, { least: 10_000 });
      const x = war(w, 'SRD', 'NAP');
      for (let d = 1; d <= 400; d++) {
        at(w, d);
        each(w, x, d);
        warSystem(w);
        if (!w.wars.list.includes(x)) return [d, w.wars.dues.some((y) => y.from === id('NAP') && y.to === id('SRD'))];
      }
      return [0, false];
    };
    const season = RULES.peace.still;
    expect(season).toBeLessThan(FRONTLESS_DAYS / 2);
    // Looked at from its first day on.
    expect(over()).toEqual([1 + season, false]);
    expect(over((_, x) => void (x.routs = [0, 1]))).toEqual([1 + season, true]);
    const takes = (day: number) => (w: World, _: War, d: number): void => void (d === day && hold(w, id('SRD'), [landOf(w, id('NAP')).find((p) => p !== seatOf(w, id('NAP')))!]));
    // Land that is held is no more than land that is taken: from the day it was.
    expect(over(takes(1))[0]).toBe(1 + season);
    expect(over(takes(50))[0]).toBe(50 + season);
    expect(over((w, _, d) => void (d === 70 && w.wars.stir([id('NAP'), id('SRD')], w.tick)))[0]).toBe(70 + season);
    expect(over((w, _, d) => void (d === 70 && w.wars.stir([id('SRD'), id('HAB')], w.tick)))[0]).toBe(1 + season);
    expect(over((_, x) => void (x.stands = 24 * 2 * season))[0]).toBe(2 * season);
    // Ships laid down on day 30, and built when their time is up: a player's troopships, in a war of its own.
    let built = 0;
    const orders = (player: string, by: string, kind: string) => (w: World, _: War, d: number): void => {
      w.settings.player = id(player);
      const yards = w.production;
      if (d === 30) {
        const [q, t] = [yards.create(), w.rules!.templates.findIndex((x) => x.id === kind)];
        built = d + w.rules!.templates[t]!.days;
        [yards.cols.nation[q], yards.cols.template[q], yards.cols.readyDay[q]] = [id(by), t, built];
      }
      if (d === built) for (const q of yards.ids()) yards.remove(q);
    };
    expect(over(orders('NAP', 'NAP', 'troopship_group'))[0]).toBe(built - 1 + season);
    // (Hired merchantmen, there in weeks: ROADMAP R571. The war would be over as long after its first day as after they are, but for them.)
    expect(built - 30).toBeLessThan(season / 2);
    expect(built - 1 + season).toBeGreaterThan(1 + season);
    for (const [player, by, kind] of [['NAP', 'NAP', 'steam_squadron'], ['NAP', 'SRD', 'troopship_group'], ['FRA', 'FRA', 'troopship_group']] as const) expect(over(orders(player, by, kind))[0]).toBe(1 + season);
    // And the year without a front ends any, as in every world.
    for (const change of [(x: War): void => void (x.stands = 24 * 2 * FRONTLESS_DAYS), (x: War): void => void (x.inner = true)]) expect(over((_, x) => change(x))[0]).toBe(FRONTLESS_DAYS);
  });
});

describe('leagues', () => {
  it('a power\'s league comes with it where it borders the other side, and never Belgium or Switzerland', () => {
    const w = world();
    const [PRE, HAB] = [id('PRE'), id('HAB')];
    expect(leagueOf(w, PRE)).toEqual(expect.arrayContaining(['HAN', 'BAV', 'SAX'].map(id)));
    for (const n of ['SWI', 'BEL']) for (const g of [PRE, HAB]) expect(leagueOf(w, g)).not.toContain(id(n));
    const side = callSides(w, PRE, id('DEN'))[0];
    expect(side[0]).toBe(PRE);
    expect(side).toContain(id('HAN'));
    expect(side).not.toContain(id('BAV')); // no border with Denmark
    expect(side).not.toContain(HAB); // its ally wants nothing of it
    // Nor who has no army: the free towns.
    for (const t of ['HAM', 'LUB']) expect(side).not.toContain(id(t));
    // Not against one of the same league.
    leaveBonds(w);
    expect(callSides(w, PRE, id('BAV'))[0]).toEqual([PRE]);
  });

  it('its members join by name in the news', () => {
    const w = world();
    w.out.events.length = 0;
    war(w, 'PRE', 'DEN');
    const joined: [number, number, number][] = [];
    for (let i = 0; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === EventKind.WarJoined) joined.push([w.out.events[i + 2]!, w.out.events[i + 3]!, w.out.events[i + 5]!]);
    expect(joined).toContainEqual([id('HAN'), id('PRE'), JoinedBy.league]);
  });

  it('the armies of its side cross the land of the rest in a war between states, and in no other', () => {
    const w = world();
    const PRE = id('PRE');
    expect(crossable(w, PRE).size).toBe(0);
    const x = war(w, 'PRE', 'DEN');
    const quiet = leagueOf(w, PRE).filter((m) => !x.sides[0].includes(m));
    expect(quiet.length).toBeGreaterThan(10);
    expect([...crossable(w, PRE)].sort((a, b) => a - b)).toEqual(leagueOf(w, PRE));
    expect(quiet.filter((m) => passageOf(w, PRE).ok[m] !== 1)).toEqual([]);
    expect(passageOf(w, PRE).ok[id('BEL')]).toBe(0);
    expect(crossable(w, id('DEN')).size).toBe(0);
    x.inner = true;
    expect(crossable(w, PRE).size).toBe(0);
  });

  it('an ally comes to its friend\'s war for land it wants alone: Austria on the Ottoman Empire beside Russia, Prussia not', () => {
    const w = worldRhine();
    const side = callSides(w, id('RUE'), id('OTT'))[0];
    expect(side).toContain(id('HAB'));
    expect(side).not.toContain(id('PRE'));
  });
});

/** Dissolves every alliance. */
function leaveBonds(w: World): void {
  w.alliances.list = [];
}

describe('whom a state goes to war with', () => {
  it('the aims of the file name provinces of the map, each by the year it is taken up', () => {
    const w = world();
    const all = Object.entries(RULES.aims).flatMap(([t, lists]) => lists.flatMap((l) => (l.provinces ?? []).map((p) => [t, p] as const)));
    expect(all.filter(([, p]) => !(prov(w, p) > 0))).toEqual([]);
    // Finland is Sweden's to want, as a whole land, from the start.
    expect(wantedBy(w, id('SVE')).length).toBeGreaterThan(3);
    expect(wantsOf(w, id('SVE'), id('RUE'))).toBe(true);
  });

  it('each aim in a year of its span, the seed\'s own, for good; and not on every seed the same (R530)', () => {
    const years = (seed: number): Map<string, number> => {
      const w = world(seed);
      const out = new Map<string, number>();
      for (let y = 1848; y <= 1878; y++) {
        at(w, Math.round((Date.UTC(y, 0, 2) - Date.UTC(1848, 0, 1)) / 864e5));
        for (const [t, lists] of Object.entries(RULES.aims)) {
          const has = new Set(w.warfare!.aimsOf(w, id(t)));
          lists.forEach((l, i) => {
            const p = l.provinces?.[0];
            if (p === undefined) return;
            const key = `${t} ${i}`;
            if (has.has(prov(w, p))) out.set(key, out.get(key) ?? y);
            else expect(out.has(key), `${key} given up in ${y}`).toBe(false);
          });
        }
      }
      return out;
    };
    const all = [1, 2, 3, 4, 5, 6].map(years);
    for (const [t, lists] of Object.entries(RULES.aims))
      lists.forEach((l, i) => {
        if (!l.provinces) return;
        // One that is taken up in some games alone (`ever`, ROADMAP R555) has no year in the others.
        const got = all.flatMap((m) => m.get(`${t} ${i}`) ?? (l.ever ? [] : [NaN]));
        const [from, to] = typeof l.from === 'object' ? l.from : [l.from ?? 1848, l.from ?? 1848];
        for (const y of got) expect(y >= from! && y <= to!, `${t} ${i}: ${got.join(' ')}`).toBe(true);
        if (to! > from! && !l.ever) expect(new Set(got).size, `${t} ${i}: ${got.join(' ')}`).toBeGreaterThan(2);
      });
  });

  it('for land it lost in a year of its own, not the same on every seed (R530)', () => {
    const drawn = new Set<number>();
    for (let seed = 1; seed <= 6; seed++) {
      const w = world(seed);
      const y = backAfter(w, id('HAB'));
      expect(y >= RULES.peace.back[0]! && y <= RULES.peace.back[1]!, String(y)).toBe(true);
      drawn.add(Math.round(y));
    }
    expect(drawn.size).toBeGreaterThan(3);
  });

  it('for a cause alone, whatever its foe is at, and for nothing else (R530)', () => {
    const w = worldRhine();
    const [FRA, DEN, PRE, ESP, NED] = ['FRA', 'DEN', 'PRE', 'ESP', 'NED'].map(id) as [number, number, number, number, number];
    expect(fairGame(w, FRA, DEN)).toBe(false);
    expect(fairGame(w, FRA, ESP)).toBe(false);
    expect(fairGame(w, FRA, PRE)).toBe(true); // the Saar
    const x = war(w, 'PRE', 'DEN');
    expect(fairGame(w, FRA, PRE)).toBe(true);
    hold(w, PRE, DUCHIES.map((c) => prov(w, c)));
    x.score = 30;
    settle(w, x);
    // The duchies back: wanted at once, at any peace that may give them, and gone to war for from a year of the file's span on.
    const from = w.wars.lost.map((l) => l[2]!);
    expect(from).toHaveLength(2);
    const years = from.map((t) => (t - w.tick) / (365 * 24));
    for (const y of years) expect(y >= RULES.peace.back[0]! && y <= RULES.peace.back[1]! && y === years[0], years.join(' ')).toBe(true);
    expect(wants(w, DEN, prov(w, DUCHIES[0]!))).toBe(true);
    const goes = (tick: number): boolean => ((w as { tick: number }).tick = tick, fairGame(w, DEN, PRE));
    expect([goes(from[0]! - 1), goes(from[0]!)]).toEqual([false, true]);
    // A save from before R530 names no year: at once, as it was.
    w.wars.lost = w.wars.lost.map(([p, n]) => [p, n]);
    expect(goes(RHINE * 24)).toBe(true);
    // The Netherlands, a thousand times as strong as they and long at peace, have none against their two neighbours.
    expect(warTarget(w, NED, [id('BEL'), PRE], 1e9, () => 1e6, 0, 0.3)).toBe(0);
  });

  it('nor against the odds: Sardinia on Austria beside France, and never alone', () => {
    const w = world();
    leaveBonds(w);
    const [SRD, HAB] = [id('SRD'), id('HAB')];
    const alone = oddsOf(w, SRD, HAB);
    expect(alone).toBeLessThan(RULES.odds);
    expect(tooMany(w, SRD, HAB)).toBe(true);
    war(w, 'FRA', 'HAB');
    expect(oddsOf(w, SRD, HAB)).toBeGreaterThan(3 * alone);
  });

  it('nor counting on one whose war with the same enemy is as good as over (ROADMAP R550)', () => {
    const { still, sues, yields } = RULES.peace;
    /**
     * Whether `n` counts on `friend`, `days` days at war with `foe`, which it leads by `score` and has worn to `worn`, and which goes on today; `change`: the war before; `all`: its side
     * stands on all it wants of the foe's land.
     */
    const counts = (days: number, score: number, worn: number, { n = 'SRD', friend = 'FRA', foe = 'HAB', all = false, change = () => {} }: { n?: string; friend?: string; foe?: string; all?: boolean; change?: (x: War, w: World) => void } = {}): boolean => {
      const w = worldRhine();
      leaveBonds(w);
      const x = war(w, friend, foe);
      const beside = oddsOf(w, id(n), id(foe));
      at(w, RHINE + days);
      if (all) for (const m of x.sides[0]) hold(w, m, x.sides[1].flatMap((o) => landOf(w, o)).filter((p) => wants(w, m, p)));
      [x.score, x.exhaustion, x.stirred] = [score, [0, worn], w.tick];
      change(x, w);
      expect(endsInPeace(w, x, [false, false])).toBe(false);
      const now = oddsOf(w, id(n), id(foe));
      expect(nearsPeace(w, x)).toBe(now < beside);
      expect(now === beside || now < beside / 3).toBe(true);
      return now === beside;
    };
    // Sixty days, and half of the way to a peace: there in sixty more.
    const [lead, wear] = [sues, yields].map((x) => Math.ceil((x * 60) / (60 + COUNTED_DAYS))) as [number, number];
    expect(counts(60, lead, wear)).toBe(false);
    expect(counts(60, lead - 1, wear)).toBe(true);
    expect(counts(60, lead, wear - 1)).toBe(true);
    // Montenegro on the Ottomans beside Russia, which has all it wants of them and nothing left to win.
    const montenegro = { n: 'MTN', friend: 'RUE', foe: 'OTT' };
    expect(counts(60, 12, wear, montenegro)).toBe(true);
    expect(counts(60, 12, wear, { ...montenegro, all: true })).toBe(false);
    // Of one of a few days not more is told than of one of a fortnight.
    expect(counts(1, 8, 4)).toBe(true);
    expect(counts(5, 10, 6)).toBe(false);
    // One that is to last to its day, and one to the death, go on.
    expect(counts(60, lead, wear, { change: (x) => void (x.stands = 24 * (RHINE + 61 + COUNTED_DAYS)) })).toBe(true);
    expect(counts(60, lead, wear, { change: (x) => void (x.stands = 24 * (RHINE + 61)) })).toBe(false);
    expect(counts(60, lead, wear, { change: (x) => void (x.fightToDeath = [true, false]) })).toBe(true);
    // One in which nothing has happened for so long that it ends of that within those days.
    const quiet = (x: War, w: World): void => void (x.stirred = w.tick - 24 * (still - COUNTED_DAYS));
    expect(counts(100, 0, 0, { change: quiet })).toBe(false);
    expect(counts(100, 0, 0, { change: (x, w) => (quiet(x, w), void (x.fightToDeath = [true, false])) })).toBe(false);
    expect(counts(100, 0, 0, { change: (x, w) => void (x.stirred = w.tick - 24 * (still - COUNTED_DAYS - 1)) })).toBe(true);
  });

  it('nor over the sea with the weaker fleet: Prussia not on Denmark while Hanover and Mecklenburg stay out', () => {
    const w = world();
    const [PRE, DEN] = [id('PRE'), id('DEN')];
    expect(weakAtSea(w, callSides(w, PRE, DEN))).toBe(false); // by land, with them
    expect(weakAtSea(w, [[PRE], [DEN]])).toBe(true);
    expect(weakAtSea(w, [[id('ENG')], [DEN]])).toBe(false);
    const first = (over: boolean): number => firstNotOutnumbered(w, PRE, (refused) => (refused.has(DEN) ? 0 : DEN), () => over);
    expect(first(true)).toBe(DEN);
    for (const m of callSides(w, PRE, DEN)[0]) if (m !== PRE) w.wars.truces.push({ a: DEN, b: m, untilTick: w.tick + YEAR });
    expect(first(true)).toBe(0);
  });

  it('by the land of its league to what it wants, and across the sea for nothing', () => {
    const w = worldRhine();
    const nb = neighbourMap(w);
    const [PRE, DEN] = [id('PRE'), id('DEN')];
    expect(nb.get(PRE)!.has(DEN)).toBe(false);
    expect(byLand(w, PRE, nb)).toContain(DEN);
    // Not while those who border it have a truce with it.
    const come = callSides(w, PRE, DEN)[0].filter((m) => m !== PRE);
    expect(come.length).toBeGreaterThan(0);
    for (const m of come) w.wars.truces.push({ a: DEN, b: m, untilTick: w.tick + YEAR });
    expect(byLand(w, PRE, nb)).not.toContain(DEN);
    w.wars.truces = [];
    // Hanover borders the Netherlands, of which Prussia wants nothing.
    const HAN = id('HAN');
    for (const t of nb.get(HAN)!) if (t !== PRE && !nb.get(PRE)!.has(t)) expect(byLand(w, PRE, nb).includes(t)).toBe(wantsOf(w, PRE, t));
    expect(warTarget(w, id('ENG'), [], 1e9, () => 1, 0, 50)).toBe(0);
  });
});

describe('the checker of it all, red with each rule out', () => {
  /** What the checker says of a peace of `a` over `d` at `score` with the world's figures changed, `a` standing on `on`. */
  const peace = (a: string, d: string, score: number, change: Partial<Warfare['peace']>, on?: string[], after?: (w: World) => void): string[] => {
    const w = worldRhine();
    withPeace(w, change);
    unguarded(w, 'MOD');
    const x = war(w, a, d);
    hold(w, id(a), on ? on.map((c) => prov(w, c)) : landOf(w, id(d)));
    x.score = score;
    const book = new PeaceBook(tag1848);
    book.open(w);
    w.out.events.length = 0;
    settle(w, x);
    after?.(w);
    return book.check(w, w.out.events).map((l) => l.split(':')[0]!);
  };
  it('the peaces', () => {
    expect(peace('FRA', 'BAV', 60, {})).toEqual([]);
    expect(peace('PRE', 'DEN', 60, {})).toEqual([]);
    expect(peace('SRD', 'MOD', 100, {})).toEqual([]);
    // Bern taken, and Neuchâtel not given up; and given up with Bern untaken.
    const bern = (change: Partial<Warfare['peace']>, taken: boolean, score = 60, after?: (w: World) => void): string[] => {
      const w = worldRhine();
      withPeace(w, change);
      unguarded(w, 'SWI');
      const x = war(w, 'PRE', 'SWI');
      hold(w, id('PRE'), [taken ? seatOf(w, id('SWI')) : prov(w, 'CHE-3423')]);
      x.score = score;
      const book = new PeaceBook(tag1848);
      book.open(w);
      w.out.events.length = 0;
      settle(w, x);
      after?.(w);
      return book.check(w, w.out.events).map((l) => l.split(':')[0]!);
    };
    const handed = (w: World): void => w.cells.province.forEach((p, c) => void (p === prov(w, 'CHE-161') && w.setOwner(c, id('PRE'))));
    expect([bern({}, true), bern({}, false), bern({ unheld: false }, true), bern({ unheld: false }, true, 15)]).toEqual([[], [], ['short'], []]);
    expect(bern({}, false, 60, handed)).toEqual(['given']);
    // A state of more than that taken whole by the one that leads its people: with the way to their union open and its capital taken, and by no other.
    const naples = (lead: string, open: boolean, seat: boolean): string[] => {
      const w = worldRhine();
      if (open) w.united = [{ beaten: [id('HAB')], friend: 0, until: 0 }];
      const x = war(w, lead, 'NAP');
      hold(w, id(lead), landOf(w, id('NAP')).filter((p) => seat || p !== seatOf(w, id('NAP'))));
      x.score = 95;
      const book = new PeaceBook(tag1848);
      book.open(w);
      w.out.events.length = 0;
      settle(w, x);
      const gone = w.nations.cols.living[id('NAP')] !== 1;
      if (!gone) annexNation(w, id(lead), id('NAP'));
      return [String(gone), ...book.check(w, w.out.events).map((l) => l.split(':')[0]!)];
    };
    expect(naples('SRD', true, true)).toEqual(['true']);
    for (const [lead, open, seat] of [['SRD', false, true], ['SRD', true, false], ['FRA', true, true]] as const) expect(naples(lead, open, seat).slice(0, 2), `${lead} ${open} ${seat}`).toEqual(['false', 'end']);
    expect(peace('FRA', 'ESP', 60, { share: 0.6, claimed: 0.6, km2: 1e9 })).toContain('cap');
    expect(peace('FRA', 'BAV', 100, { small: 1e9 })).toContain('end');
    expect(peace('FRA', 'BAV', 60, { indemnity: { income: 0.5, years: [9, 9] } })).toContain('dues');
    // Venetia ended though its capital, a fortress, stands.
    const w = world();
    const n = id('VNE');
    expect(reviveNation(w, n, risingsJson.risings.find((r) => r.id === 'venice')!.provinces!.map((c) => prov(w, c)), false)).toBe(true);
    const x = war(w, 'HAB', 'VNE');
    for (const c of w.cells.controller.keys()) if (w.cells.controller[c] === n && !worksAt(w, c)) w.setController(c, id('HAB'));
    x.score = 95;
    const [stood, fell, elsewhere] = [0, 1, 2].map(() => new PeaceBook(tag1848)) as [PeaceBook, PeaceBook, PeaceBook];
    for (const book of [stood, fell, elsewhere]) book.open(w);
    w.out.events.length = 0;
    w.forts = null;
    settle(w, x);
    expect(w.nations.cols.living[n]).toBe(0);
    expect(stood.check(w, w.out.events).map((l) => l.split(':')[0]!)).toContain('end');
    // It fell to Austria in that hour, before the peace; or to somebody who is not in the war.
    const taken = (by: string): number[] => [w.tick, EventKind.CapitalCaptured, n, id(by), 0, 0, ...w.out.events];
    expect(fell.check(w, taken('HAB'))).toEqual([]);
    expect(elsewhere.check(w, taken('SRD')).map((l) => l.split(':')[0]!)).toContain('end');
    // A vassal of the winner's once, and a state it wants little of, annexed; one bound too loosely, and the vassals of the beaten freed at a stroke.
    const vassal = (then: (w: World, x: War) => void, change: Partial<Warfare['vassals']> = {}): string[] => {
      const v = world();
      v.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, v.warfare, { vassals: { ...v.warfare!.vassals, ...change } });
      releasePuppet(v, id('SRB'));
      unguarded(v, 'OTT');
      const y = war(v, 'OTT', 'SRB');
      hold(v, id('OTT'), landOf(v, id('SRB')));
      y.score = 95;
      const book = new PeaceBook(tag1848);
      book.open(v);
      v.out.events.length = 0;
      then(v, y);
      return book.check(v, v.out.events).map((l) => l.split(':')[0]!);
    };
    expect(vassal(settle)).toEqual([]);
    expect(vassal((v, y) => (settle(v, y), annexNation(v, id('OTT'), id('SRB'))))).toContain('end');
    expect(vassal(settle, { bound: 30 })).toEqual(['bond']);
    expect(peace('HAB', 'MTN', 60, {}, [], (v) => annexNation(v, id('HAB'), id('MTN')))).toContain('end');
    for (const [loosened, says] of [[RULES.vassals.loosened, []], [2.5 * RULES.vassals.loosened, ['bond']]] as const) {
      const v = worldRhine();
      unguarded(v, 'OTT');
      const z = war(v, 'RUE', 'OTT');
      hold(v, id('RUE'), landOf(v, id('OTT')).filter((p) => wants(v, id('RUE'), p)));
      z.score = 90;
      v.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, v.warfare, { vassals: { ...RULES.vassals, loosened } });
      const book = new PeaceBook(tag1848);
      book.open(v);
      v.out.events.length = 0;
      settle(v, z);
      expect([...new Set(book.check(v, v.out.events).map((l) => l.split(':')[0]!))], String(loosened)).toEqual(says);
    }
    // A capital's province given up, and one far from all land of its new owner.
    const give = (code: (w: World) => number, to: string) => (w: World) => {
      const p = code(w);
      for (let c = 0; c < w.cells.province.length; c++) if (w.cells.province[c] === p && w.cells.owner[c] !== 0) w.setOwner(c, id(to));
    };
    expect(peace('FRA', 'BAV', 60, {}, [PALATINATE], give((w) => seatOf(w, id('BAV')), 'FRA'))).toContain('given');
    expect(peace('FRA', 'PRE', 30, {}, ['DEU-1581'], give((w) => landOf(w, id('PRE')).findLast((p) => p !== seatOf(w, id('PRE')) && !navOf(w).graph.adj[p]!.some((q) => w.cells.owner[navOf(w).graph.centre[q] ?? -1] === id('FRA')))!, 'FRA'))).toContain('given');
  });
  it('a vassal let go in the hour of the peace: by its autonomy, where that very peace raised it far enough and the month begins (ROADMAP R555), and not else', () => {
    /** The checker's lines of the peace of Russia with the Porte at a lead of `lead`, `days` after the first of a month, Serbia as free as `autonomy` before it; `byHand`: let go whatever the rule says. */
    const lines = (lead: number, autonomy: number, days = 0, byHand = false): [boolean, string[]] => {
      const v = worldRhine();
      at(v, RHINE + days);
      unguarded(v, 'OTT');
      const x = war(v, 'RUE', 'OTT');
      hold(v, id('RUE'), landOf(v, id('OTT')).filter((p) => wants(v, id('RUE'), p)));
      x.score = lead;
      v.nations.forEach((n) => void (v.nations.cols.overlord[n] === id('OTT') && (v.nations.cols.autonomy[n] = 40)));
      v.nations.cols.autonomy[id('SRB')] = autonomy;
      const book = new PeaceBook(tag1848);
      book.open(v);
      v.out.events.length = 0;
      settle(v, x);
      puppetSystem(v);
      const free = v.nations.cols.overlord[id('SRB')] === 0;
      if (byHand) releasePuppet(v, id('SRB'));
      return [free, book.check(v, v.out.events).filter((l) => l.startsWith('bond'))];
    };
    const wrong = ['bond: SRB was let go by OTT, whose capital stood'];
    // At a lead of 50 it is freer by 20.
    expect(lines(50, 75)).toEqual([true, []]);
    expect(lines(50, 60)).toEqual([false, []]);
    expect(lines(50, 60, 0, true)).toEqual([false, wrong]);
    // On another day it goes with the next month; and a peace that takes nothing makes none freer.
    expect(lines(50, 75, 1)).toEqual([false, []]);
    expect(lines(50, 75, 1, true)).toEqual([false, wrong]);
    expect(lines(5, 75, 0, true)).toEqual([false, wrong]);
  });
  it('a war that goes on with a beaten state whose capital is lost and that has nobody under arms (ROADMAP R548)', () => {
    /** The checker's lines of the day's first hour of Sardinia's war on Modena, all of that but a province taken and its army gone; `change`: the world's figures, `before`: the war before that hour. */
    const lines = (change: Partial<Warfare['peace']>, before: (w: World, x: War) => void = () => {}): string[] => {
      const w = world();
      withPeace(w, change);
      unguarded(w, 'MOD');
      const [SRD, MOD] = [id('SRD'), id('MOD')];
      const x = war(w, 'SRD', 'MOD');
      at(w, 20);
      for (const i of w.formations.ids()) if (w.formations.cols.nation[i] === MOD) destroyFormation(w, i);
      hold(w, SRD, landOf(w, MOD).filter((p, _, l) => p !== l.find((q) => q !== seatOf(w, MOD))));
      [x.score, x.capitalsLost] = [60, [MOD]];
      before(w, x);
      const book = new PeaceBook(tag1848);
      book.open(w);
      w.out.events.length = 0;
      warSystem(w);
      return [String(w.wars.list.includes(x)), ...book.check(w, w.out.events).map((l) => l.split(':')[0]!)];
    };
    expect(lines({})).toEqual(['false']);
    // The world's rule out, by a lead that none has.
    const out = { sues: 101 };
    expect(lines(out)).toEqual(['true', 'unarmed']);
    // With an army; with its capital; in the first two weeks.
    expect(lines(out, (w) => {
      const f = w.formations.cols;
      f.nation[w.formations.ids().find((i) => !w.isFleet(i) && f.nation[i] === id('TUS'))!] = id('MOD');
    })).toEqual(['true']);
    expect(lines(out, (w, x) => {
      x.capitalsLost = [];
      for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.province[c] === seatOf(w, id('MOD')) && w.cells.owner[c] === id('MOD')) w.setController(c, id('MOD'));
    })).toEqual(['true']);
    expect(lines(out, (w) => at(w, 13))).toEqual(['true']);
  });
  it('the declarations', () => {
    const declared = (a: string, d: string, before?: (w: World, book: PeaceBook) => void): string[] => {
      const w = worldRhine();
      const book = new PeaceBook(tag1848);
      before?.(w, book);
      book.open(w);
      w.out.events.length = 0;
      war(w, a, d);
      return book.check(w, w.out.events).map((l) => l.split(':')[0]!);
    };
    expect(declared('PRE', 'DEN')).toEqual([]);
    expect(declared('SRD', 'HAB')).toEqual(['odds']);
    // Montenegro beside Russia: in its war, not in one that is as good as over (ROADMAP R550).
    expect(declared('MTN', 'OTT')).toEqual(['odds']);
    const beside = (lead: number, wear: number, days: number): string[] => declared('MTN', 'OTT', (w) => {
      const x = war(w, 'RUE', 'OTT');
      at(w, RHINE + days);
      [x.score, x.exhaustion] = [lead, [0, wear]];
    });
    const near = [RULES.peace.sues, RULES.peace.yields].map((x) => Math.ceil((x * 60) / (60 + COUNTED_DAYS))) as [number, number];
    expect(beside(...near, 60)).toEqual(['odds']);
    expect(beside(near[0] - 1, near[1], 60)).toEqual([]);
    expect(beside(near[0], near[1] - 1, 60)).toEqual([]);
    expect(declared('FRA', 'DEN')).toContain('cause');
    expect(declared('FRA', 'BAV')).not.toContain('cause');
    // For what it gave up at a peace not before the first of the file's years after it.
    const again = (years: number): string[] => declared('DEN', 'PRE', (w, book) => {
      const x = war(w, 'PRE', 'DEN');
      hold(w, id('PRE'), DUCHIES.map((c) => prov(w, c)));
      x.score = 60;
      book.open(w);
      w.out.events.length = 0;
      settle(w, x);
      expect(book.check(w, w.out.events)).toEqual([]);
      w.wars.truces = [];
      at(w, RHINE + years * 365);
    });
    expect(again(RULES.peace.back[0]! - 1)).toContain('cause');
    expect(again(RULES.peace.back[0]! + 1)).not.toContain('cause');
    expect(declared('PRE', 'SVE', leaveBonds)).toContain('sea');
    // Austria in another's war: a cause for the one whose people it keeps apart, until it is beaten; none for another.
    const busy = (w: World): void => {
      for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
      war(w, 'OTT', 'HAB');
    };
    expect(declared('PRE', 'HAB', busy)).not.toContain('cause');
    expect(declared('ESP', 'HAB', busy)).toContain('cause');
    expect(declared('PRE', 'HAB', (w) => (busy(w), (w.united = w.unions!.list.map(() => ({ beaten: [id('HAB')], friend: 0, until: 0 })))))).toContain('cause');
    // A vassal's rising against its overlord needs none.
    const v = worldRhine();
    makePuppet(v, id('SVE'), id('NRW'), 50);
    const book = new PeaceBook(tag1848);
    book.open(v);
    v.out.events.length = 0;
    breakFree(v, id('NRW'));
    expect(v.wars.atWar(id('NRW'), id('SVE'))).toBe(true);
    expect(book.check(v, v.out.events).filter((l) => l.startsWith('cause'))).toEqual([]);
  });
});
