import { describe, expect, it } from 'vitest';
import risingsJson from '../../data/scenarios/1848/risings.json' with { type: 'json' };
import { EventKind, JoinedBy } from '../../src/shared/events';
import { weakAtSea } from '../../src/sim/ai/seaLift';
import { byLand, firstNotOutnumbered, neighbourMap, oddsOf, tooMany, warTarget } from '../../src/sim/ai/strategic';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { capitalCell, capitalsSystem } from '../../src/sim/systems/capitals';
import { worksAt, worksOf } from '../../src/sim/fortresses';
import { annexNation } from '../../src/sim/systems/puppets';
import { reviveNation } from '../../src/sim/systems/revival';
import { passageOf } from '../../src/sim/systems/movement';
import { content, endsInPeace, fairGame, payDues, settle, termsOf, wantsOf } from '../../src/sim/systems/settlement';
import { callSides, declareWar, makePeace, warSystem } from '../../src/sim/systems/war';
import { crossable, leagueOf, Warfare, wantedBy, wants } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';
import { navOf, type World } from '../../src/sim/world';
import { askedText, historyText } from '../../src/ui/historyText';
import { peaceNowText } from '../../src/ui/standing';
import { historyRows } from '../../src/worker/historyRows';
import { assets1938 } from '../helpers/earth';
import { PeaceBook } from '../helpers/peaceInvariants';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R526, ADR-1416: the peaces of 1848. A beaten state gives up a province or money, a small one alone is ended; a state goes to war for
// land it wants, with its league, and not against the odds. Decades of ten seeds by hand: `npx tsx tools/diag/warList.ts --seeds 1 --lines`.

const RULES = SCENARIO_1848.warfare!;
const YEAR = 24 * 365;
const world = (seed = 1): World => new Sim({ scenario: '1848', seed, assets: assets1938(1024), options: { size: 'S' } }).world;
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
/** The year in which France takes up the Palatinate and the Saar (`aims`), 1861, from its first day on. */
const RHINE = Math.round((Date.UTC(1861, 0, 1) - Date.UTC(1848, 0, 1)) / 864e5);
const world1861 = (): World => {
  const w = world();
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
    const w = world1861();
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
    const w = world1861();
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

  it('no more by all its peaces of five years than a fifth of the land it had before the first', () => {
    const w = world();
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
    at(w, 400);
    w.wars.truces = [];
    war(w, 'PRE', 'DEN');
    hold(w, PRE, rest);
    expect(ceded(w, 'PRE', 'DEN', 40)).toEqual([]);
    w.wars.losses = [];
    expect(ceded(w, 'PRE', 'DEN', 40)).toEqual(rest);
  });

  it('a small state is annexed by who wants its capital and holds it, bound by who does not want it; a larger one never', () => {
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
    const w = world1861();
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
    expect(wantsOf(w, BAV, FRA)).toBe(true);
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
    const w = world1861();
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
  });

  it('what was given up, is owed and is wanted back survives a save', () => {
    const s = new Sim({ scenario: '1848', seed: 1, assets: assets1938(1024), options: { size: 'S' } });
    at(s.world, RHINE);
    const x = war(s.world, 'FRA', 'BAV');
    hold(s.world, id('FRA'), landOf(s.world, id('BAV')));
    x.score = 50;
    settle(s.world, x);
    const t = new Sim({ scenario: '1848', seed: 1, assets: assets1938(1024), options: { size: 'S' } });
    t.load(s.save());
    for (const k of ['losses', 'dues', 'lost'] as const) {
      expect(s.world.wars[k].length).toBeGreaterThan(0);
      expect(t.world.wars[k]).toEqual(s.world.wars[k]);
    }
    expect(t.hash()).toBe(s.hash());
  });
});

describe('a state overrun', () => {
  it('is not ended before the peace: it has no seat and waits, and the peace gives it its land or ends it', () => {
    for (const [years, end] of [[0, 'bound'], [9.1, 'annexed']] as const) {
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
    const w = world();
    const x = war(w, 'PRE', 'DEN');
    at(w, 20);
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
    at(w, 13);
    expect(ends(w, x, 20, [5, 30])).toBe(false);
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
    const w = world();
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
    const RUE = id('RUE');
    const [imamate, circassia] = ['48-imamate', '48-circassia'].map((c) => prov(w, c)) as [number, number];
    const has = (): boolean[] => [imamate, circassia, prov(w, 'TUR-3040')].map((p) => wants(w, RUE, p));
    // The Rhine from 1860 on, on either bank (ROADMAP R529): Austria is alone in 1859 and 1866.
    const rhine = (): boolean[] => [wants(w, id('FRA'), prov(w, PALATINATE)), wants(w, id('FRA'), prov(w, 'DEU-1581')), wants(w, id('PRE'), prov(w, 'FRA-5273')), wants(w, id('PRE'), prov(w, 'DEU-1579'))];
    expect([has(), rhine()]).toEqual([[false, false, true], [false, false, false, true]]);
    at(w, 9 * 365 + 10);
    expect([has(), rhine()]).toEqual([[true, false, true], [false, false, false, true]]);
    at(w, 12 * 365 + 10);
    expect([has(), rhine()]).toEqual([[true, true, true], [true, true, true, true]]);
    // Finland is Sweden's to want, as a whole land.
    expect(wantedBy(w, id('SVE')).length).toBeGreaterThan(3);
    expect(wantsOf(w, id('SVE'), RUE)).toBe(true);
  });

  it('not on one in a war of others, or beaten a short time before, but for land it wants', () => {
    const w = world1861();
    const [FRA, DEN, PRE] = ['FRA', 'DEN', 'PRE'].map(id) as [number, number, number];
    expect(fairGame(w, FRA, DEN)).toBe(true);
    const x = war(w, 'PRE', 'DEN');
    expect(fairGame(w, FRA, DEN)).toBe(false);
    expect(fairGame(w, FRA, PRE)).toBe(true); // the Saar
    hold(w, PRE, DUCHIES.map((c) => prov(w, c)));
    x.score = 30;
    settle(w, x);
    expect(fairGame(w, FRA, DEN)).toBe(false); // beaten
    expect(fairGame(w, DEN, PRE)).toBe(true); // the duchies back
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
    const w = world();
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
    const w = world1861();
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
    // A state of more than that taken whole by the one that leads its people: with the way to their union open and its capital taken, and by no other.
    const naples = (lead: string, open: boolean, seat: boolean): string[] => {
      const w = world1861();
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
    // A capital's province given up, and one far from all land of its new owner.
    const give = (code: (w: World) => number, to: string) => (w: World) => {
      const p = code(w);
      for (let c = 0; c < w.cells.province.length; c++) if (w.cells.province[c] === p && w.cells.owner[c] !== 0) w.setOwner(c, id(to));
    };
    expect(peace('FRA', 'BAV', 60, {}, [PALATINATE], give((w) => seatOf(w, id('BAV')), 'FRA'))).toContain('given');
    expect(peace('FRA', 'PRE', 30, {}, ['DEU-1581'], give((w) => landOf(w, id('PRE')).findLast((p) => p !== seatOf(w, id('PRE')) && !navOf(w).graph.adj[p]!.some((q) => w.cells.owner[navOf(w).graph.centre[q] ?? -1] === id('FRA')))!, 'FRA'))).toContain('given');
  });
  it('the declarations', () => {
    const declared = (a: string, d: string, before?: (w: World) => void): string[] => {
      const w = world();
      before?.(w);
      const book = new PeaceBook(tag1848);
      book.open(w);
      w.out.events.length = 0;
      war(w, a, d);
      return book.check(w, w.out.events).map((l) => l.split(':')[0]!);
    };
    expect(declared('PRE', 'DEN')).toEqual([]);
    expect(declared('SRD', 'HAB')).toEqual(['odds']);
    expect(declared('FRA', 'DEN', (w) => void war(w, 'PRE', 'DEN'))).toContain('respite');
    expect(declared('PRE', 'SVE', leaveBonds)).toContain('sea');
    // Austria in another's war: a cause for the one whose people it keeps apart, until it is beaten; none for another.
    const busy = (w: World): void => {
      for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
      war(w, 'OTT', 'HAB');
    };
    expect(declared('PRE', 'HAB', busy)).not.toContain('respite');
    expect(declared('FRA', 'HAB', busy)).toContain('respite');
    expect(declared('PRE', 'HAB', (w) => (busy(w), (w.united = w.unions!.list.map(() => ({ beaten: [id('HAB')], friend: 0, until: 0 })))))).toContain('respite');
  });
});
