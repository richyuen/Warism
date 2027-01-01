import { afterEach, describe, expect, it } from 'vitest';
import century from '../../data/tech/century.json' with { type: 'json' };
import { ARMS, setWithout } from '../../src/shared/arms';
import { isMonthStart } from '../../src/shared/calendar';
import { EventKind, NewArms } from '../../src/shared/events';
import { TechFile } from '../../src/sim/data/schemas';
import { cellOf } from '../../src/sim/data/terrain';
import { Terrain } from '../../src/shared/terrain';
import { TRAITS } from '../../src/shared/traits';
import { HISTORY_STRIDE } from '../../src/sim/history';
import { RULES_1848, TEMPLATES_1848 } from '../../src/sim/scenario1848';
import { RULES_1938 } from '../../src/sim/scenario1938';
import { RULES_1805, SCENARIO_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { reviveNation } from '../../src/sim/systems/revival';
import { budgetFor, burdenOf, hasResearch, nextTech, researchSystem, soldiersOf, yearFor } from '../../src/sim/systems/research';
import { spentADay, STORES } from '../../src/sim/systems/sieges';
import { menOf } from '../../src/sim/systems/war';
import { grantTechs, knowsTechs, techMask } from '../../src/sim/tech';
import { traitMod } from '../../src/sim/traits';
import type { World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { traitText } from '../../src/ui/traitText';
import { historyRows } from '../../src/worker/historyRows';
import { techInfo } from '../../src/worker/server';
import { loadAssets } from '../../tools/headless/assets';
import { ArmsBook } from '../helpers/armsInvariants';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R559: an army of 1878 has not the muskets of 1848. The rifled musket, the breech-loader, rifled guns and guns of steel: from when a state may have them, what they cost it, what they
// are worth in a battle and before a fortress. Who has them when, over games of thirty years: `npx tsx tools/diag/inventions.ts`.

const tech = (t: string): number => RULES_1848.techs.findIndex((x) => x.id === t);
const sim = (size: 'S' | 'M' = 'S'): Sim => new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', size), options: { size } });
const world = (): World => sim().world;
const [PRE, FRA, HAB, RUE, SWI] = ['PRE', 'FRA', 'HAB', 'RUE', 'SWI'].map(id) as [number, number, number, number, number];
const knows = (w: World, n: number, t: string): boolean => knowsTechs(w, n, techMask([tech(t)]));
/** The first hour of `year`. */
const at = (w: World, year: number): void => {
  (w as { tick: number }).tick = (Date.UTC(year, 0, 1) - Date.UTC(1848, 0, 1)) / 3_600_000;
};
/** The days until each of `nations` has tech `t`, paid for with `gold` a day each; Infinity: not within `most`. */
function untilKnown(w: World, nations: readonly number[], t: string, gold: number, most = 6000): number[] {
  const c = w.nations.cols;
  const out = nations.map(() => Infinity);
  for (let d = 1; d <= most && out.some((x) => x === Infinity); d++) {
    for (const n of nations) [c.research[n], c.gold[n]] = [gold, 1e6];
    researchSystem(w);
    (w as { tick: number }).tick += 24;
    nations.forEach((n, i) => {
      if (out[i] === Infinity && knows(w, n, t)) out[i] = d;
    });
  }
  return out;
}

describe('the inventions of the century (ROADMAP R559)', () => {
  afterEach(() => setWithout([]));

  it('stand in a table of their own, each after the one that it is built on, and one state\'s own year is before the others\'', () => {
    expect(TechFile.safeParse(century).success).toBe(true);
    expect(RULES_1848.techs.map((t) => t.id)).toEqual(['rifled_musket', 'breech_loader', 'rifled_guns', 'steel_guns', 'railways', 'ironclads']);
    for (const t of RULES_1848.techs) {
      for (const p of t.prereqs) expect(RULES_1848.techs[p]!.year).toBeLessThan(t.year);
      for (const y of t.early?.values() ?? []) expect(y).toBeLessThan(t.year);
    }
    // Prussia's needle gun, and France's rifled guns of 1859.
    expect(yearFor(RULES_1848.techs[tech('breech_loader')]!, PRE)).toBeLessThan(yearFor(RULES_1848.techs[tech('breech_loader')]!, FRA));
    expect(yearFor(RULES_1848.techs[tech('rifled_guns')]!, FRA)).toBeLessThan(yearFor(RULES_1848.techs[tech('rifled_guns')]!, HAB));
    const late = { ...century, techs: [{ ...century.techs[1]!, early: { PRE: 1870 } }] };
    expect(TechFile.safeParse(late).success).toBe(false);
    // The world of 1805 has none: its ten years changed no arm.
    expect(SCENARIO_1805.rules.techs).toEqual([]);
  });

  it('are nobody\'s at the start, and until the first of them may be had the world is the same as without them', () => {
    const [s, bare] = [sim(), sim()];
    (bare.world as { rules: unknown }).rules = { ...RULES_1848, techs: [] };
    s.world.nations.forEach((n) => {
      expect(s.world.nations.cols.tech0[n]).toBe(0);
      expect(hasResearch(s.world, n)).toBe(false);
    });
    s.step(24 * 40);
    bare.step(24 * 40);
    expect(s.hash()).toBe(bare.hash());
    // From the first year that one may be had, a budget is set aside for it.
    at(s.world, Math.min(...RULES_1848.techs.map((t) => t.year)));
    expect(hasResearch(s.world, FRA)).toBe(true);
    s.world.nations.cols.gold[FRA] = 1000;
    expect(budgetFor(s.world, FRA, 1000, 100, 0, 3, () => soldiersOf(s.world))).toBeGreaterThan(0);
  });

  it('the page knows of each what it is the arm of and what it adds to a man\'s fire, and nothing of the kind of 1938\'s techs', () => {
    const told = (t: string): unknown => techInfo(RULES_1848.techs[tech(t)]!);
    for (const [t, arm] of [['rifled_musket', 'foot'], ['breech_loader', 'foot'], ['rifled_guns', 'guns'], ['steel_guns', 'guns']] as const) {
      const { gold, days, arms } = RULES_1848.techs[tech(t)]!;
      expect(told(t)).toEqual({ nameKey: `tech.${t}`, gold, days, arm, adds: arms });
      expect(arms).toBeGreaterThan(0);
    }
    const { arm: _, arms: __, ...other } = RULES_1848.techs[0]!;
    expect(Object.keys(techInfo(other))).toEqual(['nameKey', 'gold', 'days']);
  });

  it('what a nation\'s trait does to research it does to its new arms: its panel says so where there are any', () => {
    const said = (trait: string, rules: typeof RULES_1848): string => traitText(TRAITS.find((x) => x.id === trait)!, rules.techs.map(techInfo));
    expect(said('authoritarian', RULES_1938)).toBe('Suppression calms unrest 20% more; research 5% slower.');
    setWithout([...ARMS]);
    expect(said('authoritarian', RULES_1848)).toBe('Suppression calms unrest 20% more; new arms come 5% slower.');
    expect(said('authoritarian', RULES_1805)).toBe('Suppression calms unrest 20% more.');
    expect(said('democratic', RULES_1848)).toBe('Unrest at home −1 a month and new arms come 5% faster, but its wars weary it 15% faster.');
    // Every trait that bears on research has such words, and no other.
    for (const x of TRAITS) expect(/new arms/.test(said(x.id, RULES_1848)), x.id).toBe('research' in x.modifiers);
  });

  it('are paid for by the man: twice the army on the same gold has them in twice the time', () => {
    const w = world();
    at(w, 1851);
    const rule = RULES_1848.techs[tech('rifled_musket')]!;
    const men = soldiersOf(w);
    // Its soldiers alone: a fleet's weight in a reckoning of forces needs no rifles.
    const ENG = id('ENG');
    const ashore = w.formations.ids().filter((f) => w.formations.cols.nation[f] === ENG && !w.isFleet(f));
    expect(men.get(ENG)).toBeCloseTo(ashore.reduce((s, f) => s + w.formations.cols.strength[f]!, 0), 3);
    expect(men.get(ENG)).toBeLessThan(0.9 * menOf(w).get(ENG)!);
    expect(burdenOf(w, RUE, rule, men)).toBeCloseTo(men.get(RUE)! / 100_000, 9);
    // Railways by its land, whatever its army: more than one line across it, less than a net over all of it.
    expect(burdenOf(w, RUE, RULES_1848.techs[tech('railways')]!, men)).toBeCloseTo((w.landCounts().owned[RUE]! / 100_000) ** 0.75, 9);
    const { per: _, ...once } = rule;
    expect(burdenOf(w, RUE, once, men)).toBe(1);
    // Who has more to pay for may set more aside for it: no state of whatever income more than three lines of its dearest cost by the day.
    const most = (n: number): number => budgetFor(w, n, 1e7, 1, 0, 3, () => men);
    for (const n of [RUE, PRE]) w.nations.cols.gold[n] = 1000;
    for (const n of [RUE, PRE]) expect(most(n)).toBeCloseTo(3 * Math.max(...RULES_1848.techs.map((t) => (t.gold * burdenOf(w, n, t, men)) / t.days)), 6);
    expect(most(RUE)).toBeGreaterThan(3 * most(PRE));
    // On so little gold that the smaller army too takes longer than the least days of the table: by its men, and by how good each state is at it (its traits).
    const [large, small] = untilKnown(w, [RUE, PRE], 'rifled_musket', 0.8, 12_000) as [number, number];
    expect(small).toBeGreaterThan(rule.days);
    expect(large).toBeLessThan(12_000);
    const each = (n: number): number => men.get(n)! / (1 + traitMod(w, n, 'research'));
    expect(large / small).toBeCloseTo(each(RUE) / each(PRE), 2);
    // On all the gold there is it still takes those days.
    const v = world();
    at(v, 1851);
    expect(untilKnown(v, [PRE], 'rifled_musket', 1000)).toEqual([Math.ceil(rule.days / (1 + traitMod(v, PRE, 'research')))]);
  });

  it('come to each from its year on and no sooner: the needle gun to Prussia first, and to nobody before the rifle', () => {
    const w = world();
    const next = (n: number, year: number, ...busy: string[]): string | undefined => RULES_1848.techs[nextTech(w, n, year, busy.map(tech))]?.id;
    // The railways before any arm may be had, and after each that may.
    expect(next(PRE, 1849)).toBeUndefined();
    expect(next(PRE, 1850)).toBe('railways');
    expect(next(PRE, 1850, 'railways')).toBeUndefined();
    expect(next(PRE, 1851)).toBe('rifled_musket');
    expect(next(PRE, 1851, 'rifled_musket')).toBe('railways');
    for (const n of [PRE, FRA]) grantTechs(w, n, techMask([tech('railways')]));
    expect(next(PRE, 1850)).toBeUndefined();
    expect(next(PRE, 1860, 'rifled_musket')).toBe('rifled_guns');
    grantTechs(w, PRE, techMask([tech('rifled_musket')]));
    grantTechs(w, FRA, techMask([tech('rifled_musket')]));
    const needle = yearFor(RULES_1848.techs[tech('breech_loader')]!, PRE);
    expect(next(PRE, needle - 1)).toBeUndefined();
    expect(next(PRE, needle)).toBe('breech_loader');
    // Of two that it may have, that whose year comes first for it: its breech-loader before the rifled guns of everybody.
    expect(next(PRE, RULES_1848.techs[tech('rifled_guns')]!.year)).toBe('breech_loader');
    // (France's yards have their ironclads' plans by then: a line of their own.)
    expect(next(FRA, needle, 'ironclads')).toBeUndefined();
    expect(next(FRA, yearFor(RULES_1848.techs[tech('rifled_guns')]!, FRA), 'ironclads')).toBe('rifled_guns');
    expect(next(FRA, 1865, 'rifled_guns', 'ironclads')).toBeUndefined();
    expect(next(FRA, 1866, 'rifled_guns', 'ironclads')).toBe('breech_loader');
  });

  it('an army\'s arms are paid for before its state\'s railways, which have what those leave', () => {
    const w = world();
    const r = w.research.cols;
    const paid = (t: string): number => w.research.ids().reduce((s, k) => s + (r.nation[k] === RUE && r.tech[k] === tech(t) ? r.paid[k]! : 0), 0);
    const day = (gold: number): void => {
      [w.nations.cols.research[RUE], w.nations.cols.gold[RUE]] = [gold, 1000];
      researchSystem(w);
      (w as { tick: number }).tick += 24;
    };
    // In 1850 there is nothing else to pay for.
    at(w, 1850);
    day(5);
    const before = paid('railways');
    expect(before).toBeGreaterThan(0);
    // From 1851 on the rifle, though their line was open before its: while it takes all there is they stand still.
    at(w, 1851);
    const costs = (t: string): number => burdenOf(w, RUE, RULES_1848.techs[tech(t)]!, soldiersOf(w));
    const rifle = RULES_1848.techs[tech('rifled_musket')]!;
    const all = (rifle.gold * costs('rifled_musket')) / rifle.days;
    day(0.9 * all);
    expect(paid('rifled_musket')).toBeGreaterThan(0);
    expect(paid('railways')).toBe(before);
    day(all + 1);
    expect(((paid('railways') - before) * costs('railways')) / (1 + traitMod(w, RUE, 'research'))).toBeCloseTo(1, 6);
  });
});

describe('what they are worth', () => {
  /** What the two armies lost in twelve hours of battle on a plain, eight divisions each, by what each knows; no luck in it. */
  const lost = (left: readonly string[], right: readonly string[]): [number, number] => {
    const s = sim('M');
    const w = s.world;
    w.settings.aiEnabled = false;
    w.risings = null;
    for (const f of w.formations.ids()) destroyFormation(w, f);
    for (const x of [...w.wars.list]) w.wars.end(x);
    w.wars.start([FRA], [HAB], 0);
    Object.assign(w.warfare!, { battles: { ...w.warfare!.battles, luck: 0 }, worth: new Map() });
    grantTechs(w, FRA, techMask(left.map(tech)));
    grantTechs(w, HAB, techMask(right.map(tech)));
    const [x0, y0] = cellOf(10, 48.4, w.cells.w, w.cells.h).map(Math.floor) as [number, number];
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) w.cells.terrain[(y0 + dy) * w.cells.w + x0 + dx] = Terrain.Plains;
    const c = w.formations.cols;
    const t = TEMPLATES_1848.findIndex((q) => q.id === 'line_division');
    const both = [FRA, HAB].map((n, k) =>
      Array.from({ length: 8 }, () => {
        const f = w.formations.create();
        [c.nation[f], c.template[f], c.x[f], c.y[f], c.supply[f], c.org[f]] = [n, t, x0 + k + 0.5, y0 + 0.5, 1, 1];
        equipFormation(w, f, t);
        return f;
      }),
    );
    const men = (l: readonly number[]): number => l.reduce((sum, f) => sum + (w.formations.has(f) ? c.strength[f]! : 0), 0);
    const had = both.map(men);
    s.step(12);
    return both.map((l, i) => had[i]! - men(l)) as [number, number];
  };

  it('is so much more fire of each man in a battle, the one on the other, and nothing to who has them too', () => {
    const w = world();
    const was = w.warfare!.worthOf(w, PRE);
    grantTechs(w, PRE, techMask([tech('rifled_musket'), tech('rifled_guns')]));
    const [rifle, guns] = [RULES_1848.techs[tech('rifled_musket')]!.arms!, RULES_1848.techs[tech('rifled_guns')]!.arms!];
    expect(w.warfare!.worthOf(w, PRE)).toBeCloseTo(was * (1 + rifle) * (1 + guns), 9);
    expect(w.warfare!.worthOf(w, FRA)).toBe(1);
    const even = lost([], []);
    const ahead = lost(['rifled_musket'], []);
    const both = lost(['rifled_musket'], ['rifled_musket']);
    expect(both[1] / both[0]).toBeCloseTo(even[1] / even[0], 1);
    const more = ahead[1] / ahead[0] / (even[1] / even[0]);
    expect(more).toBeGreaterThan(1 + rifle * 0.9);
    expect(more).toBeLessThan(1 + rifle * 1.6);
  });

  it('before a fortress it is that much less time by the guns, and none by hunger', () => {
    const w = world();
    expect(w.warfare!.siegeOf(w, HAB)).toBe(1);
    grantTechs(w, HAB, techMask([tech('rifled_guns')]));
    const faster = w.warfare!.siegeOf(w, HAB);
    expect(faster).toBeCloseTo(1 + RULES_1848.techs[tech('rifled_guns')]!.siege!, 9);
    const f = { holds: 90, garrison: 8000 };
    expect(spentADay(f, 24_000, 8000, false, faster)).toBeCloseTo(faster / 90, 9);
    expect(spentADay(f, 8000, 8000, false, faster)).toBeCloseTo(1 / (STORES * 90), 9);
    expect(spentADay({ ...f, sea: true }, 80_000, 8000, true, faster)).toBe(0);
  });
});

describe('their news', () => {
  it('is told of the first army that has one, of the great states and of the player\'s own, not of every small one', () => {
    const w = world();
    at(w, 1870);
    /** What is told of a day on which each of `nations` has tech `t` ready. */
    const toldOf = (nations: readonly number[], t: string): string[] => {
      for (const id of w.research.ids()) w.research.remove(id);
      for (const n of nations) {
        const r = w.research.create();
        [w.research.cols.nation[r], w.research.cols.tech[r], w.research.cols.paid[r]] = [n, tech(t), RULES_1848.techs[tech(t)]!.gold - 1e-6];
        // (Gold for its other lines too: the railways have what the arms leave.)
        [w.nations.cols.research[n], w.nations.cols.gold[n]] = [1000, 1e5];
      }
      const had = w.history.rows.length;
      researchSystem(w);
      for (const n of nations) w.nations.cols.research[n] = 0;
      expect(nations.every((n) => knows(w, n, t))).toBe(true);
      // One row of each at the most: that a tech was made ready is no news here.
      const more = (w.history.rows.length - had) / HISTORY_STRIDE;
      expect(more).toBeLessThanOrEqual(nations.length);
      return more === 0 ? [] : historyRows(w, (m) => `=${tag1848(m)}`, () => '').slice(-more).map(historyText);
    };
    const told = (n: number, t: string): string[] => toldOf([n], t);
    expect(told(SWI, 'rifled_musket')).toEqual(["SWI's infantry has the rifled musket, the first of any army"]);
    expect(told(FRA, 'rifled_musket')).toEqual(["FRA's infantry has the rifled musket"]);
    expect(told(id('PMA'), 'rifled_musket')).toEqual([]);
    w.settings.player = id('TUS');
    expect(told(id('TUS'), 'rifled_musket')).toEqual(["TUS's infantry has the rifled musket"]);
    w.settings.player = 0;
    expect(told(PRE, 'breech_loader')).toEqual(["PRE's infantry has the breech-loading rifle, the first of any army"]);
    // One that is no more had it before the others all the same.
    w.nations.cols.living[PRE] = 0;
    expect(told(FRA, 'breech_loader')).toEqual(["FRA's infantry has the breech-loading rifle"]);
    w.nations.cols.living[PRE] = 1;
    expect(told(FRA, 'steel_guns')).toEqual(["FRA's artillery has breech-loading guns of steel, the first of any army"]);
    expect(told(FRA, 'railways')).toEqual(["FRA's army can go by rail, the first of any army"]);
    expect(told(id('PMA'), 'railways')).toEqual([]);
    // Two that have it on one day: neither is the first.
    expect(toldOf([HAB, RUE], 'rifled_guns').sort()).toEqual(['HAB\'s artillery has rifled guns', 'RUE\'s artillery has rifled guns']);
    // The player's own is the newest of a day's, which the page shows before the others.
    w.settings.player = HAB;
    w.nations.cols.tech0[HAB] = w.nations.cols.tech0[RUE] = techMask([tech('rifled_musket')])[0];
    expect(toldOf([HAB, RUE], 'rifled_guns').at(-1)).toBe("HAB's artillery has rifled guns");
    w.nations.cols.tech0[HAB] = w.nations.cols.tech0[RUE] = techMask([tech('rifled_musket')])[0];
    w.settings.player = RUE;
    expect(toldOf([HAB, RUE], 'rifled_guns').at(-1)).toBe("RUE's artillery has rifled guns");
    expect(NewArms.each).toBeGreaterThan(NewArms.first);
  });

  it('a state that comes back is armed out of the arsenals of the one it leaves, and keeps what it had', () => {
    const w = world();
    at(w, 1870);
    const HUN = id('HUN');
    grantTechs(w, HAB, techMask(['rifled_musket', 'breech_loader'].map(tech)));
    grantTechs(w, HUN, techMask([tech('rifled_guns')]));
    expect(w.nations.cols.living[HUN]).toBe(0);
    expect(reviveNation(w, HUN, w.provinces.provincesOf(HUN))).toBe(true);
    expect(['rifled_musket', 'breech_loader', 'rifled_guns', 'steel_guns'].map((t) => knows(w, HUN, t))).toEqual([true, true, true, false]);
  });
});

describe('the checker of the arms, red with each rule out', () => {
  /** What the checker says of `days` days from 1 December `year`, `each` after an hour's step, before the checker reads it; and how many rows of news there were. */
  const said = (year: number, days: number, each: (w: World) => void = () => {}, prepare: (w: World) => void = () => {}): [lines: string[], rows: number] => {
    const s = sim();
    const w = s.world;
    (w as { tick: number }).tick = (Date.UTC(year, 11, 1) - Date.UTC(1848, 0, 1)) / 3_600_000;
    prepare(w);
    const book = new ArmsBook(tag1848);
    const out = new Set<string>();
    let rows = 0;
    book.open(w);
    s.step(days * 24, (x) => {
      each(x);
      const e = x.out.events;
      for (let i = 0; i < e.length; i += 6) if (e[i + 1] === EventKind.NewArms) rows++;
      for (const l of book.check(x, e)) out.add(l.split(':')[0]!);
      e.length = 0;
      x.out.fires.length = 0;
      book.open(x);
    });
    return [[...out].sort(), rows];
  };
  /** `nations` with a line on `t` that wants one day's gold more. */
  const ready = (t: string, ...nations: number[]) => (w: World): void => {
    for (const n of nations) {
      const r = w.research.create();
      [w.research.cols.nation[r], w.research.cols.tech[r], w.research.cols.paid[r]] = [n, tech(t), RULES_1848.techs[tech(t)]!.gold - 1e-4];
      [w.nations.cols.research[n], w.nations.cols.gold[n]] = [1, 1000];
    }
  };
  const PMA = id('PMA');
  const news = (w: World): number[] => w.out.events.flatMap((k, i) => (i % 6 === 1 && k === EventKind.NewArms ? [i - 1] : []));

  it('the turn of the year from which they may be had, and the day on which two great armies and a small one have one, have nothing said of them', () => {
    expect(said(1850, 40)).toEqual([[], 0]);
    expect(said(1854, 2, undefined, ready('rifled_musket', PRE, FRA, PMA))).toEqual([[], 2]);
    expect(said(1854, 2, undefined, ready('rifled_musket', PMA))).toEqual([[], 1]);
    // Prussia's needle gun, in its own year.
    expect(said(1856, 2, undefined, (w) => { grantTechs(w, PRE, techMask([tech('rifled_musket')])); ready('breech_loader', PRE)(w); })).toEqual([[], 1]);
  });
  it('one had before its year, before the one it is built on, or with no line; one lost; one that comes to life with what nobody has', () => {
    const once = (day: number, act: (w: World) => void) => (w: World): void => void (w.tick % 24 === 1 && Math.round(w.tick / 24) % 31 === day && act(w));
    expect(said(1850, 31, once(5, (w) => grantTechs(w, PRE, techMask([tech('rifled_musket')]))))[0]).toEqual(['early', 'line']);
    expect(said(1870, 2, undefined, ready('steel_guns', FRA))[0]).toEqual(['early']);
    expect(said(1870, 31, once(5, (w) => void (w.nations.cols.tech0[PRE] = 0)), (w) => grantTechs(w, PRE, techMask([tech('rifled_musket')])))[0]).toEqual(['line']);
    const HUN = id('HUN');
    expect(said(1870, 31, once(5, (w) => void ([w.nations.cols.living[HUN], w.nations.cols.tech0[HUN]] = [1, 1 << tech('steel_guns')])))[0]).toEqual(['line']);
  });
  it('a line that goes on faster than its days, or than its state pays for; gold set aside for nothing', () => {
    const more = (by: number) => (w: World): void => {
      if (w.tick % 24 === 1) for (const r of w.research.ids()) if (w.research.cols.nation[r] === RUE) w.research.cols.paid[r] = w.research.cols.paid[r]! + by;
    };
    expect(said(1851, 3, more(2))[0]).toEqual(['paid']);
    // However much it has set aside.
    expect(said(1851, 3, (w) => { more(2)(w); w.nations.cols.research[RUE] = 1000; })[0]).toEqual(['paid']);
    expect(said(1851, 40, more(0.2))[0]).toEqual(['paid']);
    expect(said(1848, 31, (w) => void (isMonthStart(w.startDay, w.tick - 1) && (w.nations.cols.research[SWI] = 1)))[0]).toEqual(['idle']);
  });
  it('railways that go on while an arm that the army may have stands still, or has no line', () => {
    const line = (w: World, t: string, by: number): void => {
      const c = w.research.cols;
      let r = w.research.ids().find((k) => c.nation[k] === RUE && c.tech[k] === tech(t));
      if (r === undefined) [c.nation[(r = w.research.create())], c.tech[r], c.paid[r]] = [RUE, tech(t), 0];
      c.paid[r] = c.paid[r]! + by;
    };
    const rifle = (w: World): number => w.research.ids().reduce((s, k) => s + (w.research.cols.nation[k] === RUE && w.research.cols.tech[k] === tech('rifled_musket') ? w.research.cols.paid[k]! : 0), 0);
    let was = 0;
    // A day's gold for the rifle goes to the railways.
    expect(said(1851, 4, (w) => {
      if (w.tick % 24 === 1 && was > 0 && rifle(w) > was) { line(w, 'rifled_musket', was - rifle(w)); line(w, 'railways', 0.05); }
      was = rifle(w);
    })[0]).toEqual(['first']);
    expect(said(1851, 4, (w) => {
      const r = w.research.ids().find((k) => w.research.cols.nation[k] === RUE && w.research.cols.tech[k] === tech('rifled_musket'));
      if (w.tick % 24 === 1 && r !== undefined) { w.research.remove(r); line(w, 'railways', 0.05); }
    })[0]).toEqual(['first']);
  });
  it('an arm that nobody is told of, or twice, or as the first when it is not; a small army\'s; one that no army has', () => {
    const both = ready('rifled_musket', PRE, FRA, PMA);
    const cut = (w: World): void => { for (const i of news(w).reverse()) w.out.events.splice(i, 6); };
    expect(said(1854, 2, cut, both)[0]).toEqual(['told']);
    expect(said(1854, 2, (w) => void (news(w).length > 0 && w.out.events.push(...w.out.events.slice(news(w)[0]!, news(w)[0]! + 6))), both)[0]).toEqual(['told']);
    expect(said(1854, 2, (w) => { for (const i of news(w)) w.out.events[i + 3] = w.out.events[i + 3]! ^ NewArms.first; }, both)[0]).toEqual(['told']);
    expect(said(1854, 2, (w) => void (news(w).length > 0 && w.out.emit(w.tick, EventKind.NewArms, PMA, tech('rifled_musket') * NewArms.each, 0, 0)), both)[0]).toEqual(['told']);
    expect(said(1854, 2, (w) => void (w.tick % 24 === 5 && w.out.emit(w.tick, EventKind.NewArms, SWI, tech('steel_guns') * NewArms.each, 0, 0)))[0]).toEqual(['told']);
  });
  it('a squadron of ironclads in the yards of who cannot build one, and none in the yards of who can; one of the line laid down there, but for a player', () => {
    const lay = (kind: string) => (w: World): void => {
      if (w.production.ids().some((i) => w.production.cols.nation[i] === FRA && w.production.cols.readyDay[i] === 1e6)) return;
      const r = w.production.create();
      [w.production.cols.nation[r], w.production.cols.template[r], w.production.cols.readyDay[r]] = [FRA, w.rules!.templates.findIndex((t) => t.id === kind), 1e6];
    };
    const order = lay('ironclad_squadron');
    const plans = (w: World): void => grantTechs(w, FRA, techMask([tech('ironclads')]));
    expect(said(1860, 2, order)[0]).toEqual(['yards']);
    expect(said(1860, 2, order, plans)).toEqual([[], 0]);
    expect(said(1860, 2, lay('line_squadron'))[0]).toEqual([]);
    expect(said(1860, 2, lay('line_squadron'), plans)[0]).toEqual(['wood']);
    expect(said(1860, 2, lay('line_squadron'), (w) => void (plans(w), (w.settings.player = FRA)))[0]).toEqual([]);
  });
});
