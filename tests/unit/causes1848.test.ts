import { describe, expect, it } from 'vitest';
import { EventKind, PledgeNews } from '../../src/shared/events';
import { AiLayer } from '../../src/sim/ai/layers';
import { DECLARE_AT, oddsOf, sides, strengths, tooMany, warUtility } from '../../src/sim/ai/strategic';
import { DiplomacyFile, WarfareFile } from '../../src/sim/data/schemas';
import { pledgeSystem, Pledges } from '../../src/sim/pledges';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { fairGame, hasCause } from '../../src/sim/systems/settlement';
import { callSides, declareWar, defenderOf, pledgesBack } from '../../src/sim/systems/war';
import { daresOf, daringOf, keepsApart, pull, unionSystem, type Union } from '../../src/sim/unions';
import { wantedBy, wants, Warfare } from '../../src/sim/warfare';
import { navOf, type World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { historyRows } from '../../src/worker/historyRows';
import { loadAssets } from '../../tools/headless/assets';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R555: the wars of 1848 to 1878 are not the same in every game. Which aims a state takes up, which pledges are given and how long they hold, who joins its
// people of itself and who has to be beaten, and what Sardinia dares is the seed's. The forty games by hand: `npx tsx tools/diag/warList.ts`.

const RULES = SCENARIO_1848.warfare!;
const world = (seed = 1): World => new Sim({ scenario: '1848', seed, assets: loadAssets('1848', 'S'), options: { size: 'S' } }).world;
const prov = (w: World, code: string): number => w.risings!.province(code);
/** A province of each country that an aim is for as a whole. */
const OF: Record<string, string> = { FIN: 'FIN-3190', LUX: 'LUX-908', BEL: 'BEL-2', PRT: 'PRT-746' };
/** The provinces of an aim, a country's by the one of it above. */
const landOf = (w: World, l: { provinces?: readonly string[] | undefined; countries?: readonly string[] | undefined }): number[] => [...(l.provinces ?? []), ...(l.countries ?? []).map((c) => OF[c] ?? c)].map((c) => prov(w, c));
/** The first hour of `year`, and of its `m`th month. */
const at = (w: World, year: number, m = 0): void => {
  (w as { tick: number }).tick = (Date.UTC(year, m, 1) - Date.UTC(1848, 0, 1)) / 3_600_000;
};
/** The same world as other seeds have it: the seed is read alone where something is drawn. */
const seeded = (w: World, seed: number): World => {
  (w as { seed: number }).seed = seed;
  return w;
};
const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);
/** In what share of the seeds `f` is so. */
const share = (w: World, f: () => boolean): number => {
  const was = w.seed;
  let n = 0;
  for (const s of SEEDS) if (f.call(seeded(w, s))) n++;
  seeded(w, was);
  return n / SEEDS.length;
};
/** A new year read by the aims' memory, whatever was asked before (`Warfare.aimsOf` keeps a year's). */
const fresh = (w: World): Warfare => Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { live: new Map(), year: -Infinity });
const names = (l: readonly number[]): string[] => l.map(tag1848).sort();
const union = (w: World, key: string): Union => w.unions!.list.find((u) => u.key === key)!;
const rows = (w: World, kind: number): number[][] => {
  const out: number[][] = [];
  for (let i = 0; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === kind) out.push(w.out.events.slice(i, i + 6));
  return out;
};
/** The way to a union open: its first keeper beaten, its pledges gone, as after a peace. */
function open(w: World, key: string): void {
  const u = union(w, key);
  const g = u.against[0]!;
  w.united = w.unions!.list.map((x) => ({ beaten: x === u ? [g] : [], friend: 0, until: 0 }));
  w.alliances.guarantees = w.alliances.guarantees.filter((x) => !(x.guarantor === g && u.states.includes(x.target)));
}

describe('an aim that a state takes up in some games alone', () => {
  it('in the share of them that the file says, for good, and the others in all', () => {
    const w = world();
    at(w, 1878, 11);
    for (const [t, lists] of Object.entries(RULES.aims))
      for (const l of lists) {
        const its = landOf(w, l);
        const got = share(w, () => {
          const has = new Set(fresh(w).aimsOf(w, id(t)));
          return its.some((p) => has.has(p));
        });
        const want = l.ever ?? 1;
        expect(Math.abs(got - want), `${t} ${l.note}: ${got}`).toBeLessThan(want === 1 ? 1e-9 : 0.08);
      }
  });

  it('and land of its people that such an aim names is no cause of war where it is not taken up, though its own at a peace', () => {
    const w = world();
    open(w, 'germany');
    at(w, 1865);
    const [PRE, DEN] = [id('PRE'), id('DEN')];
    const holstein = prov(w, 'DEU-1579');
    expect(w.unions!.ledBy(PRE)!.land).toContain(holstein);
    expect(w.cells.owner[navOf(w).graph.centre[holstein]!]).toBe(DEN);
    // (Its aims' memory is of one seed: each has its own.)
    const its = (f: () => boolean): number => share(w, () => ((w as { warfare: Warfare }).warfare = fresh(w)) !== null && f());
    const duchies = RULES.aims['PRE']!.find((l) => l.provinces?.includes('DEU-1579'))!;
    expect(its(() => hasCause(w, PRE, DEN))).toBeGreaterThan(duchies.ever! - 0.07);
    expect(its(() => hasCause(w, PRE, DEN))).toBeLessThan(duchies.ever! + 0.07);
    expect(its(() => wants(w, PRE, holstein))).toBe(1);
    expect(its(() => wantedBy(w, PRE).includes(holstein))).toBe(1);
    // Before the first year of the aim's span nobody goes for it; and the land of its people that no aim names is a cause as before.
    expect(its(() => wantedBy(w, PRE, true).includes(holstein) === w.warfare!.aimsOf(w, PRE, true).includes(holstein))).toBe(1);
    const others = w.unions!.ledBy(PRE)!.land.filter((p) => !duchies.provinces!.map((c) => prov(w, c)).includes(p));
    expect(its(() => others.every((p) => wantedBy(w, PRE, true).includes(p)))).toBe(1);
    // An aim of what it takes at a peace alone (`spoils`), taken up, on land that is its people's too: a cause as its people's land is.
    const spoils = { from: [-Infinity, -Infinity], ever: 1, dares: undefined, alone: false, spoils: true, provinces: [holstein] };
    w.warfare = Object.assign(fresh(w), { aims: new Map([[PRE, [spoils]]]) });
    expect(w.warfare!.aimsOf(w, PRE, true)).toEqual([]);
    expect(wantedBy(w, PRE, true)).toContain(holstein);
  });

  it('every one of them, and every pledge, says what of the time it stands for, and each cause the page it is from', () => {
    const used = new Set<string>();
    for (const [t, lists] of Object.entries(RULES.aims))
      for (const l of lists) {
        expect(l.note ?? '', t).toMatch(/\w{3}/);
        expect(RULES.sources?.[l.source ?? ''] ?? '', `${t} ${l.note}`).toMatch(/^https:\/\//);
        used.add(l.source!);
      }
    expect(Object.keys(RULES.sources!).filter((k) => !used.has(k))).toEqual([]);
    for (const g of SCENARIO_1848.diplomacy.guarantees) expect(g.note ?? '', `${g.guarantor} ${g.target}`).toMatch(/1[78]\d\d/);
  });

  it('Spain dares a war for Portugal that it would find too many against for any other land', () => {
    const w = world(SEEDS.find((s) => {
      const v = seeded(world(), s);
      at(v, 1875);
      return fresh(v).daresFor(v, id('ESP'), id('PTG')) !== undefined;
    })!);
    at(w, 1875);
    const [ESP, PTG, FRA] = ['ESP', 'PTG', 'FRA'].map(id) as [number, number, number];
    const dares = RULES.aims.ESP!.find((l) => l.dares !== undefined)!.dares!;
    expect(w.warfare!.daresFor(w, ESP, PTG)).toBe(dares);
    expect(w.warfare!.daresFor(w, ESP, FRA)).toBeUndefined();
    expect(w.warfare!.daresFor(w, FRA, PTG)).toBeUndefined();
    // Not before the year in which it takes it up.
    at(w, 1867);
    expect(w.warfare!.daresFor(w, ESP, PTG)).toBeUndefined();
    at(w, 1875);
    // As strong as makes the odds what the file dares, and not what it asks for else.
    const odds = oddsOf(w, ESP, PTG);
    const scale = (x: number): void => void (w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { odds: (odds / dares) * x, daresFor: () => odds * x }));
    scale(0.99);
    expect(tooMany(w, ESP, PTG)).toBe(false);
    scale(1.01);
    expect(tooMany(w, ESP, PTG)).toBe(true);
  });
});

describe('a quarrel of two states alone', () => {
  /** A world in which Prussia wants Neuchâtel, and nothing else of Switzerland's. */
  const neuchatel = (): World => {
    const base = world();
    at(base, 1858);
    const w = world(SEEDS.find((s) => fresh(seeded(base, s)).aimsOf(base, id('PRE')).includes(prov(base, 'CHE-161')))!);
    at(w, 1858);
    return w;
  };

  it('Prussia\'s for Neuchâtel: none of the powers that answer for Switzerland comes, nor is counted', () => {
    const w = neuchatel();
    const [PRE, SWI, FRA] = ['PRE', 'SWI', 'FRA'].map(id) as [number, number, number];
    expect(names(w.alliances.guarantorsOf(SWI))).toEqual(['ENG', 'FRA', 'HAB', 'PRE', 'RUE']);
    expect(fairGame(w, PRE, SWI)).toBe(true);
    expect(w.warfare!.alone(w, PRE, SWI)).toBe(true);
    expect(defenderOf(w, PRE, SWI)).toBe(SWI);
    expect(names(callSides(w, PRE, SWI)[1])).toEqual(['SWI']);
    const str = strengths(w);
    const { defence } = sides(w, str);
    expect(defence(SWI, PRE)).toBeCloseTo(str[SWI]!, 6);
    // Against anybody else they all come.
    expect(w.warfare!.alone(w, FRA, SWI)).toBe(false);
    expect(callSides(w, FRA, SWI)[1].length).toBeGreaterThan(3);
    expect(defence(SWI, FRA)).toBeGreaterThan(3 * str[SWI]!);
    expect(defence(SWI) - defence(SWI, FRA)).toBeCloseTo(0.4 * str[FRA]!, 6); // but its own guarantee, which its war ends
    // Were it as small a state as those whose war the strongest of its guarantors leads, it would lead its own all the same.
    const { warfare } = w;
    w.warfare = Object.assign(fresh(w), { peace: { ...warfare!.peace, small: 50_000 } });
    expect(defenderOf(w, id('HAB'), SWI)).not.toBe(SWI);
    expect(defenderOf(w, PRE, SWI)).toBe(SWI);
    w.warfare = warfare;
    // The war itself is with nobody else.
    w.nations.cols.gold[PRE] = 1e6;
    const war = declareWar(w, PRE, SWI)!;
    expect(names(war.sides[1])).toEqual(['SWI']);
    expect(war.inner).not.toBe(true);
  });

  it('Austria\'s for Bosnia: none of the powers that answer for the Porte comes, and it dares it against more men than its own, whom the Porte has far off', () => {
    const base = world();
    at(base, 1877);
    const [HAB, OTT, ENG, RUE] = ['HAB', 'OTT', 'ENG', 'RUE'].map(id) as [number, number, number, number];
    const w = world(SEEDS.find((s) => fresh(seeded(base, s)).aimsOf(base, HAB).includes(prov(base, 'BIH-4802')))!);
    at(w, 1877);
    expect(w.alliances.guarantorsOf(OTT)).toContain(ENG);
    expect(callSides(w, HAB, OTT)[1]).not.toContain(ENG);
    expect(callSides(w, RUE, OTT)[1]).toContain(ENG);
    const dares = RULES.aims.HAB!.find((l) => l.dares !== undefined)!.dares!;
    expect(dares).toBeLessThan(1);
    expect(w.warfare!.daresFor(w, HAB, OTT)).toBe(dares);
    expect(w.warfare!.daresFor(w, RUE, OTT)).toBeUndefined();
  });

  it('is one no more once it wants other land of it as well', () => {
    const w = neuchatel();
    const [PRE, SWI] = ['PRE', 'SWI'].map(id) as [number, number];
    // Basel once Prussia's, and lost.
    w.wars.lost.push([prov(w, 'CHE-3423'), PRE]);
    expect(w.warfare!.alone(w, PRE, SWI)).toBe(false);
    expect(names(callSides(w, PRE, SWI)[1])).toContain('ENG');
  });

  it('who guarantees a state is not counted beside it in a war of his own on it', () => {
    const w = world();
    const str = strengths(w);
    const [FRA, BEL] = [id('FRA'), id('BEL')];
    expect(names(w.alliances.guarantorsOf(BEL))).toContain('FRA');
    const { defence } = sides(w, str);
    expect(defence(BEL) - defence(BEL, FRA)).toBeCloseTo(0.4 * str[FRA]!, 6);
    expect(defence(BEL, id('NED'))).toBe(defence(BEL));
    // Where the world has no rules of war of its own, as 1938, it is counted as it always was.
    w.warfare = null;
    expect(defence(BEL, FRA)).toBe(defence(BEL));
  });

  it('and none before the year it is taken up, nor where the land is not the other\'s', () => {
    const w = neuchatel();
    const [PRE, SWI, HAB] = ['PRE', 'SWI', 'HAB'].map(id) as [number, number, number];
    expect(w.warfare!.alone(w, PRE, HAB)).toBe(false);
    at(w, 1848);
    expect(fresh(w).alone(w, PRE, SWI)).toBe(false);
    // Nor where it wants it before that year for another cause: as land it lost.
    w.wars.lost.push([prov(w, 'CHE-161'), PRE]);
    expect(fresh(w).alone(w, PRE, SWI)).toBe(false);
    at(w, 1858);
    expect(fresh(w).alone(w, PRE, SWI)).toBe(true);
  });
});

describe('a pledge with a date', () => {
  const timed = SCENARIO_1848.diplomacy.guarantees.filter((g) => g.from || g.until);
  /** The months go by, with nothing but the pledges' system; the rows it told. */
  function run(w: World, from = 1848, to = 1879): { m: number; g: number; t: number; y: number }[] {
    const out: { m: number; g: number; t: number; y: number }[] = [];
    for (let m = 0; m < (to - from) * 12; m++) {
      at(w, from, m);
      w.out.events.length = 0;
      pledgeSystem(w);
      for (const r of rows(w, EventKind.PledgeNews)) out.push({ m: from * 12 + m, g: r[2]!, t: r[3]!, y: r[5]! });
    }
    return out;
  }
  const holds = (w: World, g: string, t: string): boolean => w.alliances.guarantees.some((x) => x.guarantor === id(g) && x.target === id(t));

  it('is given in a month of its first years, and runs out in one of its last; told; the same on the same seed', () => {
    expect(timed.length).toBeGreaterThan(6);
    const w = world(7);
    for (const g of timed) expect(holds(w, g.guarantor, g.target), `${g.guarantor} ${g.target}`).toBe(g.from === undefined);
    const told = run(w);
    for (const g of timed) {
      const mine = told.filter((r) => r.g === id(g.guarantor) && r.t === id(g.target));
      const within = (m: number, [a, b]: readonly [number, number]): boolean => m >= 12 * a && m < 12 * (b + 1);
      const given = mine.find((r) => r.y === PledgeNews.given);
      const ends = mine.find((r) => r.y === PledgeNews.ends);
      if (g.from) expect(given === undefined || within(given.m, g.from), JSON.stringify([g, given])).toBe(true);
      if (g.from && !g.ever) expect(given).toBeDefined();
      // What was never given does not run out.
      if (g.until) expect(ends === undefined ? g.from !== undefined && !given : within(ends.m, g.until), JSON.stringify([g, ends])).toBe(true);
      expect(holds(w, g.guarantor, g.target)).toBe((given !== undefined || !g.from) && !ends);
    }
    expect(run(world(7))).toEqual(told);
    expect(run(world(8))).not.toEqual(told);
  });

  it('is given in any month of those years, by the seed', () => {
    const w = world();
    for (const g of timed.filter((x) => x.from)) {
      const p = w.pledges!.list.find((x) => x.guarantor === id(g.guarantor) && x.target === id(g.target))!;
      const [a, b] = g.from!;
      const months = SEEDS.map((s) => w.pledges!.datesOf(seeded(w, s), p).given).filter(Number.isFinite);
      expect(new Set(months).size, g.target).toBeGreaterThan(((b - a + 1) * 12) / 2);
      expect([Math.floor(Math.min(...months) / 12), Math.floor(Math.max(...months) / 12)], g.target).toEqual([a, b]);
    }
  });

  it('is not given where its giver, beaten, answers for that people no more', () => {
    const defs = [{ guarantor: 'HAB', target: 'BAV', from: [1860, 1860] as [number, number] }];
    const given = (beaten: boolean): boolean => {
      const w = world();
      w.pledges = new Pledges(defs, new Map([['HAB', id('HAB')], ['BAV', id('BAV')]]));
      open(w, 'germany');
      w.united = w.united!.map((x) => (beaten ? x : { ...x, beaten: [] }));
      expect(holds(w, 'HAB', 'BAV')).toBe(false);
      return run(w, 1860, 1861).length > 0;
    };
    expect(given(false)).toBe(true);
    expect(given(true)).toBe(false);
  });

  it('waits until the state it is for is free: Russia\'s for Serbia, and an older save has what its dates say', () => {
    const base = world();
    const [RUE, SRB, OTT] = [id('RUE'), id('SRB'), id('OTT')];
    const p = base.pledges!.list.find((x) => x.guarantor === RUE && x.target === SRB)!;
    const comes = (yes: boolean): number => SEEDS.find((s) => Number.isFinite(base.pledges!.datesOf(seeded(base, s), p).given) === yes)!;
    const w = world(comes(true));
    expect(w.nations.cols.overlord[SRB]).toBe(OTT);
    expect(run(w, 1848, 1866).filter((r) => r.t === SRB)).toEqual([]);
    w.nations.cols.overlord[SRB] = 0;
    // The first month that it is free in is the one it is given in, once.
    expect(run(w, 1866, 1870).filter((r) => r.t === SRB)).toEqual([{ m: 1866 * 12, g: RUE, t: SRB, y: PledgeNews.given }]);
    expect(holds(w, 'RUE', 'SRB')).toBe(true);
    const never = world(comes(false));
    never.nations.cols.overlord[SRB] = 0;
    expect(run(never, 1856, 1870).filter((r) => r.t === SRB)).toEqual([]);
    // A world taken up long after a month of its pledges (a save from before they had dates): what has come is given at the next one, what ran out ends.
    const late = world(comes(true));
    late.nations.cols.overlord[SRB] = 0;
    const told = run(late, 1884, 1885);
    expect(told.every((r) => r.m === 1884 * 12)).toBe(true);
    for (const g of timed) expect(holds(late, g.guarantor, g.target), `${g.guarantor} ${g.target}`).toBe(!g.until && Number.isFinite(late.pledges!.datesOf(late, late.pledges!.list.find((x) => x.guarantor === id(g.guarantor) && x.target === id(g.target))!).given));
  });

  it('Russia\'s for Serbia: the Porte does not march to have it back, and Serbia comes with Russia against the Porte (December 1877)', () => {
    const w = world();
    const [RUE, SRB, OTT] = [id('RUE'), id('SRB'), id('OTT')];
    w.nations.cols.overlord[SRB] = 0;
    const mind = (): { claim: number; u: number; odds: number } => {
      const { withAllies, defence } = sides(w, strengths(w));
      const { claim, u } = warUtility(w, OTT, SRB, withAllies(OTT), defence(SRB, OTT), 0, 0);
      return { claim, u, odds: oddsOf(w, OTT, SRB) };
    };
    const before = mind();
    // Its land is by right the Porte's too: always a cause, and an army of many times its own.
    expect(before.claim).toBeGreaterThan(0);
    expect(before.odds).toBeGreaterThan(3);
    expect(before.u).toBeGreaterThanOrEqual(DECLARE_AT);
    expect(names(callSides(w, RUE, OTT)[0])).not.toContain('SRB');
    w.alliances.guarantees.push({ guarantor: RUE, target: SRB });
    const after = mind();
    expect(after.claim).toBe(before.claim);
    expect(after.odds).toBeLessThan(1);
    expect(after.u).toBeLessThan(DECLARE_AT);
    expect(names(callSides(w, RUE, OTT)[0])).toContain('SRB');
  });

  it('that is to come in some games alone comes in as many as the file says', () => {
    const w = world();
    for (const g of timed.filter((x) => x.ever)) {
      const p = w.pledges!.list.find((x) => x.guarantor === id(g.guarantor) && x.target === id(g.target))!;
      const got = share(w, () => Number.isFinite(w.pledges!.datesOf(w, p).given));
      expect(Math.abs(got - g.ever!), `${g.guarantor} ${g.target}: ${got}`).toBeLessThan(0.08);
    }
  });

  it('is not given to an enemy, nor by one that is another\'s, nor by the player\'s nation; nor does the player\'s run out', () => {
    // France stands by the Sultan (1854) on this seed.
    const base = world();
    const p = base.pledges!.list.find((x) => x.guarantor === id('FRA') && x.target === id('OTT'))!;
    const seed = SEEDS.find((s) => Number.isFinite(base.pledges!.datesOf(seeded(base, s), p).given))!;
    const given = (w: World): boolean => run(w, 1853, 1858).some((r) => r.g === id('FRA') && r.t === id('OTT') && r.y === PledgeNews.given);
    expect(given(world(seed))).toBe(true);
    const foe = world(seed);
    foe.nations.cols.gold[id('FRA')] = 1e6;
    foe.wars.start([id('FRA')], [id('OTT')], foe.tick, [false, false]);
    expect(given(foe)).toBe(false);
    const his = world(seed);
    his.nations.cols.overlord[id('FRA')] = id('ENG');
    expect(given(his)).toBe(false);
    const mine = world(seed);
    mine.settings.player = id('FRA');
    mine.playerAi &= ~AiLayer.diplomacy;
    expect(given(mine)).toBe(false);
    const eng = world(seed);
    eng.settings.player = id('ENG');
    eng.playerAi &= ~AiLayer.diplomacy;
    run(eng);
    expect(holds(eng, 'ENG', 'OTT')).toBe(true);
  });

  it('that ran out does not come back with the peace of a rising', () => {
    const w = world(3);
    const { pledges } = w;
    at(w, 1849);
    expect(pledges!.over(w, id('ENG'), id('OTT'))).toBe(false);
    expect(pledges!.over(w, id('SVE'), id('DEN'))).toBe(pledges!.datesOf(w, pledges!.list.find((x) => x.guarantor === id('SVE') && x.target === id('DEN'))!).given > 1849 * 12);
    at(w, 1878);
    expect(pledges!.over(w, id('ENG'), id('OTT'))).toBe(true);
    const back = (year: number): boolean => {
      at(w, year);
      w.alliances.guarantees = w.alliances.guarantees.filter((x) => x.target !== id('OTT'));
      pledgesBack(w, [[id('ENG'), id('OTT')]]);
      return holds(w, 'ENG', 'OTT');
    };
    expect([back(1849), back(1878)]).toEqual([true, false]);
    // One with no date is never over.
    expect(pledges!.over(w, id('ENG'), id('SWI'))).toBe(false);
    expect(pledges!.over(w, id('HAB'), id('BAV'))).toBe(false);
  });

  it('is said in the news as given or run out', () => {
    const w = world(7);
    const lines = new Set<string>();
    for (let m = 0; m < 12 * 31; m++) {
      at(w, 1848, m);
      w.out.events.length = 0;
      pledgeSystem(w);
      for (let i = 0; i < w.out.events.length; i += 6) w.history.record(...(w.out.events.slice(i, i + 6) as [number, number, number, number, number, number]));
    }
    for (const row of historyRows(w, (n) => `=${tag1848(n)}`, () => '')) lines.add(historyText(row));
    const text = [...lines].join('\n');
    expect(text).toMatch(/^ENG guarantees OTT no longer$/m);
    expect(text).toMatch(/^(FRA gave OTT|SVE gave DEN|ENG gave DEN) its guarantee$/m);
  });

  it('has its years in order, and a chance only if it is to come', () => {
    const one = (g: object): boolean => DiplomacyFile.safeParse({ alliances: [], wars: [], guarantees: [{ guarantor: 'ENG', target: 'DEN', ...g }] }).success;
    expect(one({ from: [1850, 1855], until: [1860, 1870], ever: 0.5 })).toBe(true);
    expect(one({ from: [1850, 1862], until: [1860, 1870] })).toBe(false);
    expect(one({ until: [1860, 1870], ever: 0.5 })).toBe(false);
    expect(one({ from: [1855, 1850] })).toBe(false);
    expect(new Pledges([{ guarantor: 'ENG', target: 'DEN' }], new Map([['ENG', 1], ['DEN', 2]])).list).toEqual([]);
  });
});

describe('who joins its people of itself, and who has to be beaten', () => {
  it('Naples and the Pope in as many games as the file says; in the others some years after the way is open, but not with more land than the lead', () => {
    const w = world();
    open(w, 'italy');
    at(w, 1860);
    const u = union(w, 'italy');
    const [SRD, NAP, PAP, TUS] = ['SRD', 'NAP', 'PAP', 'TUS'].map(id) as [number, number, number, number];
    const owned = w.landCounts().owned;
    expect(owned[NAP]!).toBeGreaterThan(owned[SRD]!);
    // More land than the lead's: on no seed.
    expect(share(w, () => pull(w, u, NAP) > 0)).toBe(0);
    // With Lombardy, Venetia, the duchies and Tuscany the lead's, it has less.
    for (const c of w.cells.owner.keys()) if ([TUS, id('MOD'), id('PMA')].includes(w.cells.owner[c]!) || (w.cells.owner[c] === id('HAB') && u.land.includes(w.cells.province[c]!))) w.setOwner(c, SRD);
    expect(w.landCounts().owned[NAP]!).toBeLessThan(w.landCounts().owned[SRD]!);
    for (const [s, t] of [[NAP, 'NAP'], [PAP, 'PAP']] as const) {
      const stands = u.stands.get(s)!;
      expect(Math.abs(share(w, () => pull(w, u, s) === 0) - stands), t).toBeLessThan(0.08);
    }
    // It comes late, and one with little land and not named in the file as before: on every seed, the sooner the smaller.
    const comes = SEEDS.find((s) => pull(seeded(w, s), u, NAP) > 0)!;
    seeded(w, comes);
    expect(pull(w, u, NAP)).toBeGreaterThanOrEqual(0.3 * u.pace - 1e-12);
    expect(pull(w, u, NAP)).toBeLessThan(0.5 * u.pace);
  });

  it('Germany\'s: Bavaria, Hanover and Saxony; and nobody the file does not name', () => {
    const w = world();
    open(w, 'germany');
    at(w, 1867);
    const u = union(w, 'germany');
    expect(names([...u.stands.keys()])).toEqual(['BAV', 'HAN', 'SAX']);
    for (const [s, stands] of u.stands) expect(Math.abs(share(w, () => pull(w, u, s) === 0) - stands), tag1848(s)).toBeLessThan(0.08);
    for (const t of ['WUR', 'BAD', 'HEK', 'NAS', 'MES']) expect(share(w, () => pull(w, u, id(t)) > 0), t).toBe(1);
  });

  it('and one that has to be beaten is fair game to the lead, the others not', () => {
    const w = world();
    open(w, 'italy');
    at(w, 1860);
    const PAP = id('PAP');
    const SRD = id('SRD');
    const stands = SEEDS.find((s) => pull(seeded(w, s), union(w, 'italy'), PAP) === 0)!;
    const comes = SEEDS.find((s) => pull(seeded(w, s), union(w, 'italy'), PAP) > 0)!;
    seeded(w, stands);
    expect(fairGame(w, SRD, PAP)).toBe(true);
    seeded(w, comes);
    expect(fairGame(w, SRD, PAP)).toBe(false);
  });
});

describe('what a lead dares, and a friend', () => {
  it('is anything between the two figures of the file, by the seed: Sardinia even odds or up to a third better, Prussia from nine to ten up to a quarter better', () => {
    const w = world();
    expect([union(w, 'italy').dares, union(w, 'germany').dares]).toEqual([[1, 1.3], [0.9, 1.25]]);
    for (const [key, foe] of [['italy', 'HAB'], ['germany', 'HAB']] as const) {
      const u = union(w, key);
      const [least, most] = u.dares!;
      const l = SEEDS.map((s) => daringOf(seeded(w, s), u)!);
      const near = (most - least) / 20;
      expect([Math.min(...l) >= least, Math.min(...l) < least + near, Math.max(...l) > most - near, Math.max(...l) < most], key).toEqual([true, true, true, true]);
      seeded(w, 1);
      expect(daresOf(w, u.lead, id(foe))).toBe(daringOf(w, u));
      expect(daresOf(w, u.lead, id('FRA'))).toBeUndefined();
    }
  });

  it('is asked of who would lead the defence: for Modena, which Austria answers for, what Sardinia dares against Austria', () => {
    const w = world();
    const u = union(w, 'italy');
    const [SRD, HAB, MOD] = ['SRD', 'HAB', 'MOD'].map(id) as [number, number, number];
    for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
    w.united = w.unions!.list.map((x) => ({ beaten: [], friend: x === u ? 1 : 0, until: x === u ? Infinity : 0 }));
    expect([defenderOf(w, SRD, MOD), daresOf(w, SRD, MOD)]).toEqual([HAB, undefined]);
    expect(names(callSides(w, SRD, MOD)[0])).toEqual(['FRA', 'SRD']);
    // With France it has more for each of theirs than any war asks for; and what the seed has it dare is more, or less.
    const odds = oddsOf(w, SRD, MOD);
    expect(odds).toBeGreaterThan(RULES.odds + 0.1);
    const dares = (x: number): Union => Object.assign(u, { dares: [x, x] });
    dares(odds + 0.05);
    expect([tooMany(w, SRD, MOD), tooMany(w, SRD, HAB)]).toEqual([true, true]);
    dares(odds - 0.05);
    expect(tooMany(w, SRD, MOD)).toBe(false);
    // Whom nobody answers for, it goes to war with as with any state.
    w.alliances.guarantees = w.alliances.guarantees.filter((x) => x.target !== MOD);
    dares(1000);
    expect([defenderOf(w, SRD, MOD), tooMany(w, SRD, MOD)]).toEqual([MOD, false]);
  });

  it('France never stands by Sardinia in some games, by the seed, whatever the years', () => {
    const w = world();
    for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
    const offers = (seed: number): boolean => {
      seeded(w, seed);
      w.united = w.unions!.list.map(() => ({ beaten: [], friend: 0, until: 0 }));
      for (let m = 0; m < 12 * 60; m++) {
        at(w, 1848, m);
        w.out.events.length = 0;
        unionSystem(w);
        if (rows(w, EventKind.FriendStands).some((r) => r[2] === id('FRA') && r[3] === id('SRD'))) return true;
      }
      return false;
    };
    const n = SEEDS.slice(0, 60).filter(offers).length;
    // As many of them as the file says, and all of those within sixty years.
    expect(Math.abs(n / 60 - union(w, 'italy').friends[0]!.ever)).toBeLessThan(0.15);
  });

  it('the way to Italy opens by anybody\'s victory over Austria, and Sardinia goes to war for it all the same', () => {
    const w = world();
    const u = union(w, 'italy');
    expect([u.opens, u.fights]).toEqual(['any', true]);
    expect(keepsApart(w, id('SRD'), id('HAB'))).toBe(true);
    const r = union(w, 'romania');
    expect([r.opens, r.fights]).toEqual(['any', false]);
    expect(union(w, 'germany').fights).toBe(true);
  });
});

describe('the file', () => {
  it('has no aim with a chance of none or of all, and its spans in order', () => {
    const one = (l: object): boolean => WarfareFile.safeParse({ ...RULES, aims: { PRE: [{ provinces: ['CHE-161'], ...l }] } }).success;
    expect(one({ ever: 0.5, dares: 0.8, alone: true, from: [1849, 1857], note: 'x' })).toBe(true);
    for (const l of [{ ever: 0 }, { ever: 1 }, { dares: 0 }, { alone: false }, { from: [1857, 1849] }]) expect(one(l), JSON.stringify(l)).toBe(false);
  });

  it('names states and provinces that are there', () => {
    // On the map of the default size: the least has no room for Venetia's smallest.
    const w = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'M'), options: { size: 'M' } }).world;
    const { graph } = navOf(w);
    for (const [t, lists] of Object.entries(RULES.aims)) {
      expect(id(t), t).toBeGreaterThan(0);
      for (const l of lists) for (const p of landOf(w, l)) expect(p > 0 && (graph.centre[p] ?? -1) >= 0, `${t} ${l.note}`).toBe(true);
    }
  });
});
