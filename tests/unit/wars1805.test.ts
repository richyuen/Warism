import { describe, expect, it } from 'vitest';
import { geometryOf } from '../../src/shared/scenarios';
import { Terrain } from '../../src/shared/terrain';
import { mightOf } from '../../src/sim/ai/fieldArmies';
import { FERRY_PROBE, invasionAi, LANDING_PROBE, type FerryTurn, type LandingPlan } from '../../src/sim/ai/invasion';
import { oddsOf, STAGGER, warsOf } from '../../src/sim/ai/strategic';
import { cellOf } from '../../src/sim/data/terrain';
import { holderOf, RING_CELLS, worksAt } from '../../src/sim/fortresses';
import { NATIONS_1805, SCENARIO_1805, TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { transportGroupsAtPort } from '../../src/sim/systems/amphibious';
import { capitalCell } from '../../src/sim/systems/capitals';
import { destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { musterPoint, spawnPoint } from '../../src/sim/systems/production';
import { seaControlOf } from '../../src/sim/systems/seaControl';
import { endsInPeace, nearsPeace, termsOf, wantsOf } from '../../src/sim/systems/settlement';
import { beforeAll, siegesNow, spentADay, STORES } from '../../src/sim/systems/sieges';
import { callSides, declareWar, FRONTLESS_DAYS, makePeace, MAX_WAR_DAYS, warSystem } from '../../src/sim/systems/war';
import { leagueOf, wantedBy, Warfare, wants } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';
import { navOf, portSeaOf, seaOf, type World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { OldEurope } from '../helpers/oldEurope';
import { PeaceBook } from '../helpers/peaceInvariants';
import { ShippingBook } from '../helpers/shippingInvariants';
import { SiegeBook } from '../helpers/siegeInvariants';

// ROADMAP R535, ADR-1425: how the wars of Napoleon's time went, beside 1848's rules. Decades of ten seeds by hand:
// `npx tsx tools/diag/warList.ts --world 1805 --seeds 1 --years 10 --lines --lands`.

const RULES = SCENARIO_1805.warfare!;
const { w: W, h: H } = geometryOf('1805', 'M');
const id = (tag: string): number => NATIONS_1805.findIndex((n) => n.tag === tag) + 1;
const tag = (n: number): string => NATIONS_1805[n - 1]!.tag;
const [ENG, FRA, HAB, RUE, SVE, BAV, ESP, PRE, OTT, SRB] = ['ENG', 'FRA', 'HAB', 'RUE', 'SVE', 'BAV', 'ESP', 'PRE', 'OTT', 'SRB'].map(id) as [number, number, number, number, number, number, number, number, number, number];
const start = (size: 'S' | 'M' = 'S'): Sim => {
  const sim = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', size), options: { size } });
  sim.world.settings.aiEnabled = false;
  return sim;
};
const world = (): World => start().world;
/** The world without an army in it, and without a warship but those of `fleets`. */
function empty(w: World, fleets = false): World {
  for (const f of w.formations.ids()) if (!fleets || !w.isFleet(f)) destroyFormation(w, f);
  return w;
}
/** Hours from the start to the first hour of a day. */
const hourOf = (day: string): number => (Date.parse(`${day}T00:00:00Z`) - Date.UTC(1805, 8, 8)) / 36e5;
const at = (w: World, day: string): void => {
  (w as { tick: number }).tick = hourOf(day);
};
const { provinces } = new OldEurope('1805', SCENARIO_1805, []).at('S');
const prov = (code: string): number => provinces.findIndex((p) => p.adm1 === code) + 1;
/** The world with other figures of war than the file's. */
function having(w: World, change: Partial<Pick<Warfare, 'peace' | 'battles' | 'landings'>>): void {
  w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, change);
}
/** Nation `n` stands on every cell of the provinces. */
function hold(w: World, n: number, provinces: readonly number[]): void {
  const of = new Set(provinces);
  for (let c = 0; c < w.cells.province.length; c++) if (of.has(w.cells.province[c]!) && w.cells.owner[c] !== 0) w.setController(c, n);
}
const warOf = (w: World, a: number, d: number): War => w.wars.list.find((x) => x.sides[0].includes(a) && x.sides[1].includes(d))!;
/** `count` formations of `template` of nation `n` in cell (x, y). */
function stand(w: World, n: number, count: number, x: number, y: number, template = 'line_division'): number[] {
  const t = TEMPLATES_1805.findIndex((q) => q.id === template);
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const c = w.formations.cols;
    [c.nation[f], c.template[f], c.x[f], c.y[f], c.supply[f], c.org[f]] = [n, t, x + 0.5, y + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}
const men = (w: World, ids: readonly number[]): number => ids.reduce((s, f) => s + (w.formations.has(f) ? w.formations.cols.strength[f]! : 0), 0);

describe('the wars that Britain leads', () => {
  it('tire France by a tenth of what another war does and Britain by less, and end neither by the calendar nor for want of a front', () => {
    const w = empty(world());
    const [long, other] = [warOf(w, ENG, FRA), warOf(w, HAB, FRA)];
    expect(w.warfare!.longWar(long)).toEqual(RULES.war);
    expect(w.warfare!.longWar(other)).toBeNull();
    at(w, '1805-12-17');
    warSystem(w);
    expect([...other.exhaustion].map((x) => Math.round(x * 10) / 10)).toEqual([10, 10]);
    expect(long.exhaustion[1]).toBeCloseTo(100 * RULES.war!.tires, 5);
    expect(long.exhaustion[0]).toBeCloseTo(100 * RULES.war!.tires * RULES.war!.holds.ENG!, 5);
    // A year without a front ends another war, and not Britain's.
    const far = w.wars.start([id('DEN')], [id('SRD')], w.tick, [false, false]);
    long.frontless = far.frontless = FRONTLESS_DAYS - 1;
    at(w, '1805-12-18');
    warSystem(w);
    expect(w.wars.list.includes(far)).toBe(false);
    expect(w.wars.list.includes(long)).toBe(true);
    // Nor does a season in which nobody does anything (ROADMAP R544).
    at(w, '1806-03-18');
    warSystem(w);
    expect([other, long].map((x) => w.wars.list.includes(x))).toEqual([false, true]);
    // Nor do ten years of it: the weariness of the days alone never has France sue for peace.
    at(w, '1815-09-08');
    warSystem(w);
    expect(w.wars.list.includes(long)).toBe(true);
    expect(RULES.war!.tires * RULES.war!.days).toBeLessThan(RULES.peace.worn);
  });

  it('end with a side beaten or broke, and not with one that is tired of it (ROADMAP R536)', () => {
    const w = empty(world());
    at(w, '1812-09-08');
    const none = [false, false] as const;
    const ends = (n: number, score: number, worn: number, broke: readonly [boolean, boolean] = none): boolean => {
      const war = warOf(w, n, FRA);
      war.score = score;
      war.exhaustion = [RULES.peace.yields, worn];
      return endsInPeace(w, war, broke);
    };
    // Ahead, or a little behind, and worn out: Austria's war is over, and Britain's is not.
    for (const score of [-40, 20]) expect([ends(HAB, score, 100), ends(ENG, score, 100)], String(score)).toEqual([true, false]);
    // Beaten, or broke, France asks Britain for peace as anybody.
    expect([ends(HAB, RULES.peace.sues, RULES.peace.yields), ends(ENG, RULES.peace.sues, RULES.peace.yields)]).toEqual([true, true]);
    expect([ends(ENG, -40, 0), ends(ENG, -40, 0, [false, true])]).toEqual([false, true]);
  });

  it('are counted on by who thinks of a war with the same enemy, however long nothing has happened in them (ROADMAP R550)', () => {
    const w = world();
    at(w, '1806-03-18');
    const [long, other] = [warOf(w, ENG, FRA), warOf(w, HAB, FRA)];
    long.stirred = other.stirred = w.tick;
    const odds = oddsOf(w, PRE, FRA);
    long.stirred = 0;
    expect([nearsPeace(w, long), oddsOf(w, PRE, FRA)]).toEqual([false, odds]);
    other.stirred = 0;
    expect(nearsPeace(w, other)).toBe(true);
    expect(oddsOf(w, PRE, FRA)).toBeLessThan(odds);
    // Nor does one end that is tired of it, as another war; who is as good as beaten ends it.
    for (const x of [long, other]) [x.score, x.exhaustion, x.stirred] = [-10, [0, 100], w.tick];
    expect([nearsPeace(w, long), nearsPeace(w, other)]).toEqual([false, true]);
    long.score = RULES.peace.sues;
    expect(nearsPeace(w, long)).toBe(true);
  });

  it('leave the hands of those in them free: they count for no war where another is thought of', () => {
    const w = world();
    expect(w.wars.list.filter((x) => x.sides.some((side) => side.includes(FRA)))).toHaveLength(2);
    expect(warsOf(w, FRA)).toBe(1);
    makePeace(w, warOf(w, HAB, FRA));
    expect(warsOf(w, FRA)).toBe(0);
    expect(w.wars.atWar(ENG, FRA)).toBe(true);
  });
});

describe('the peaces of Napoleon', () => {
  it('spoils: a state takes them at a peace and comes to its friend\'s war for them, and goes to none of its own', () => {
    const w = world();
    const [tyrol, nuremberg] = [prov('AUT-2329'), prov('05-nuremberg')];
    expect(wants(w, BAV, tyrol)).toBe(true);
    expect(wantsOf(w, BAV, HAB)).toBe(false);
    expect(wantsOf(w, BAV, HAB, true)).toBe(true);
    at(w, '1806-03-01');
    expect(w.warfare!.aimsOf(w, BAV)).toEqual(expect.arrayContaining([tyrol, nuremberg]));
    expect(w.warfare!.aimsOf(w, BAV, true)).toEqual([nuremberg]);
    // The Tyrol, held by France's side, is Bavaria's at the peace.
    hold(w, FRA, [tyrol]);
    expect(termsOf(w, [FRA, BAV], [HAB, RUE], 60).ceded.find((x) => x.p === tyrol)).toMatchObject({ from: HAB, to: BAV });
    // In a new war of France's on Austria Bavaria is beside it, and Spain, that wants nothing of Austria, is not.
    makePeace(w, warOf(w, HAB, FRA));
    w.wars.truces = [];
    const attackers = callSides(w, FRA, HAB)[0];
    expect(attackers).toContain(BAV);
    expect(attackers).not.toContain(ESP);
  });

  it('who followed the beaten and gave nothing up has half a year of truce; the leader, and who gave land, the years of it', () => {
    const w = world();
    const war = warOf(w, HAB, FRA);
    at(w, '1805-12-26');
    hold(w, BAV, [prov('AUT-2329')]);
    war.score = -60;
    makePeace(w, war);
    const truce = (b: number): number => Math.round((w.wars.truces.find((t) => (t.a === FRA && t.b === b) || (t.a === b && t.b === FRA))!.untilTick - w.tick) / 24);
    expect(w.cells.owner[navOf(w).graph.centre[prov('AUT-2329')]!]).toBe(BAV);
    expect(truce(HAB)).toBeGreaterThanOrEqual(365 * RULES.peace.years);
    for (const n of [RUE, SVE]) expect(truce(n)).toBe(RULES.peace.armistice);
  });

  it('a power that another guards is of no league: Prussia, whom Russia had promised help, has its own', () => {
    const w = world();
    expect(w.alliances.guarantorsOf(PRE)).toContain(RUE);
    expect(leagueOf(w, RUE)).not.toContain(PRE);
    expect(leagueOf(w, PRE).map(tag)).toEqual(expect.arrayContaining(['SAX', 'HEK', 'BRK']));
  });
});

describe('the checker of the peaces, on the file of 1805', () => {
  const kinds = (l: readonly string[]): string[] => [...new Set(l.map((x) => x.split(':')[0]!))];
  /** What it says of the peace of 1805, the Tyrol Bavaria's by it, in a world with other rules of peace. */
  const signed = (change: Partial<Warfare['peace']>): string[] => {
    const w = world();
    having(w, { peace: { ...RULES.peace, ...change } });
    at(w, '1805-12-26');
    hold(w, BAV, [prov('AUT-2329')]);
    const war = warOf(w, HAB, FRA);
    war.score = -60;
    const book = new PeaceBook(tag, '1805');
    book.open(w);
    w.out.events.length = 0;
    makePeace(w, war);
    (w as { tick: number }).tick += 1;
    return kinds(book.check(w, w.out.events));
  };
  it('lets a friend have its spoils, and wants the truces of the file', () => {
    expect(signed({})).toEqual([]);
    expect(signed({ armistice: 30 })).toEqual(['truce']);
    expect(signed({ years: 5 })).toEqual(['truce']);
    expect(signed({ armistice: undefined })).toEqual(['truce']);
  });

  it('has what a player asked for go to its nation and those bound to it, and nothing besides; its free friend\'s share is not in it (ROADMAP R587)', () => {
    const tyrol = prov('AUT-2329');
    /** Of France's peace of 1805: two provinces of Venetia for Italy, which is bound to it, and the Tyrol for Bavaria, which is not. */
    const lines = (asked: (venetia: readonly number[]) => readonly number[] | null): string[] => {
      const w = world();
      at(w, '1805-12-26');
      const venetia = wantedBy(w, id('ITK')).filter((p) => w.cells.owner[navOf(w).graph.centre[p]!] === HAB).slice(0, 2);
      hold(w, id('ITK'), venetia);
      hold(w, BAV, [tyrol]);
      const war = warOf(w, HAB, FRA);
      war.score = -60;
      const book = new PeaceBook(tag, '1805');
      book.asked = (k) => (k === war.id ? asked(venetia) : null);
      book.open(w);
      w.out.events.length = 0;
      makePeace(w, war);
      expect([...venetia, tyrol].map((p) => w.cells.owner[navOf(w).graph.centre[p]!])).toEqual([id('ITK'), id('ITK'), BAV]);
      (w as { tick: number }).tick += 1;
      return book.check(w, w.out.events);
    };
    expect(lines(() => null)).toEqual([]);
    expect(lines((v) => v)).toEqual([]);
    for (const wrong of [lines((v) => v.slice(1)), lines((v) => [...v, tyrol])]) expect([kinds(wrong), wrong.length]).toEqual([['asked'], 1]);
  });

  it('knows no cause in spoils, nor a war inside a truce', () => {
    const declared = (a: number, d: number, days: number): string[] => {
      const w = world();
      makePeace(w, warOf(w, HAB, FRA));
      // A truce that the world knows nothing of as it goes to war.
      w.wars.truces = days > 0 ? [{ a: d, b: a, untilTick: days * 24 }] : [];
      const book = new PeaceBook(tag, '1805');
      book.open(w);
      w.wars.truces = [];
      w.out.events.length = 0;
      declareWar(w, a, d);
      expect(w.wars.atWar(a, d)).toBe(true);
      (w as { tick: number }).tick += 1;
      return kinds(book.check(w, w.out.events));
    };
    expect(declared(HAB, BAV, 0)).not.toContain('cause');
    expect(declared(BAV, HAB, 0)).toContain('cause');
    expect(declared(HAB, BAV, 0)).not.toContain('truce');
    expect(declared(HAB, BAV, 2)).toContain('truce');
  });

  it('lets a war go on for the years of any other, and one that Britain leads for those of the file', () => {
    const after = (a: number, d: number, days: number): string[] => {
      const w = world();
      const book = new PeaceBook(tag, '1805');
      warOf(w, a, d).startTick = w.tick - 24 * days;
      book.open(w);
      return book.check(w, []).filter((l) => l.startsWith('long'));
    };
    expect(after(HAB, FRA, MAX_WAR_DAYS)).toEqual([]);
    expect(after(HAB, FRA, MAX_WAR_DAYS + 5)).toHaveLength(1);
    expect(after(ENG, FRA, RULES.war!.days)).toEqual([]);
    expect(after(ENG, FRA, RULES.war!.days + 5)).toHaveLength(1);
  });
});

describe('a man of the Grande Armée', () => {
  it('is worth more in a battle than another until 1814, by the year', () => {
    const w = world();
    const worth = (n: number, day: string): number => {
      at(w, day);
      return w.warfare!.worthOf(w, n);
    };
    const [[y0, v0], [y1, v1]] = RULES.battles.worth!.FRA as [[number, number], [number, number]];
    expect(worth(FRA, '1805-09-08')).toBe(v0);
    expect(worth(FRA, `${y0 + 1}-06-01`)).toBeCloseTo(v0 + (v1 - v0) / (y1 - y0), 9);
    expect(worth(FRA, `${y1}-06-01`)).toBeCloseTo(v1, 9);
    expect(worth(FRA, '1820-01-01')).toBe(1);
    for (const day of ['1805-09-08', '1813-01-01']) expect([worth(HAB, day), worth(OTT, day)]).toEqual([1, RULES.battles.worth!.OTT![0]![1]]);
    // And its general reckons so.
    at(w, '1805-09-08');
    const [french, austrian] = [stand(w, FRA, 1, 10, 10)[0]!, stand(w, HAB, 1, 10, 10)[0]!];
    expect(mightOf(w, french) / mightOf(w, austrian)).toBeCloseTo((v0 * men(w, [french])) / men(w, [austrian]), 9);
  });

  it('beats as many of another\'s, with the same luck, wherever it stands; without it nobody is the better', () => {
    const [x0, y0] = cellOf(10.6, 48.4, W, H).map(Math.floor) as [number, number];
    /** The men that `left` and `right` lost in a day's battle, four divisions of each. */
    const lost = (left: number, right: number, worth: boolean): [number, number] => {
      const sim = start('M');
      const w = empty(sim.world);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) w.cells.terrain[(y0 + dy) * W + x0 + dx] = Terrain.Plains;
      having(w, { battles: { ...w.warfare!.battles, luck: 0 } });
      if (!worth) Object.assign(w.warfare!, { worth: new Map() });
      const both = [stand(w, left, 4, x0, y0), stand(w, right, 4, x0 + 1, y0)] as const;
      const had = both.map((ids) => men(w, ids)) as [number, number];
      sim.step(12);
      return [had[0] - men(w, both[0]), had[1] - men(w, both[1])];
    };
    // Before Ulm the Austrians are on another's land, and lose the more for it: what the worth of the French adds is beside that.
    const [theirs, back] = [lost(FRA, HAB, true), lost(HAB, FRA, true)];
    const [even, evenBack] = [lost(FRA, HAB, false), lost(HAB, FRA, false)];
    const more = [theirs[1] / theirs[0] / (even[1] / even[0]), back[0] / back[1] / (evenBack[0] / evenBack[1])];
    for (const x of more) expect(x).toBeGreaterThan(RULES.battles.worth!.FRA![0]![1] * 0.9);
  });
});

describe('the landings of 1805', () => {
  /** The world at M with its fleets, but those of `gone`, no army, and the rock of Gibraltar Spain's: Britain has no front. */
  const seas = (gone: readonly number[] = []): World => {
    const w = empty(start('M').world, true);
    for (const f of w.formations.ids()) if (gone.includes(w.formations.cols.nation[f]!)) destroyFormation(w, f);
    const comp = navOf(w).grid.component;
    const mainland = comp[capitalCell(w, FRA)];
    for (let c = 0; c < comp.length; c++) if (comp[c] === mainland && w.cells.owner[c] === ENG) w.setController(c, ESP);
    return w;
  };
  const portOf = (w: World, name: string): number => w.ports.findIndex((p) => p.name === name);
  const ashore = (w: World, n: number, count: number, port: string): number[] => {
    const { cell } = w.ports[portOf(w, port)]!;
    return stand(w, n, count, cell % w.cells.w, Math.floor(cell / w.cells.w));
  };
  /** What the invasion AI of nation `n` has in mind on its next day, and the men it sent aboard. */
  const plans = (w: World, n: number): { plans: LandingPlan[]; aboard: number[] } => {
    const out: LandingPlan[] = [];
    let day = Math.floor(w.tick / 24) + 1;
    while ((day + n) % STAGGER !== 0) day++;
    (w as { tick: number }).tick = day * 24;
    LANDING_PROBE.plan = (p) => {
      if (p.nation === n) out.push(p);
    };
    LANDING_PROBE.watch = new Set(NATIONS_1805.map((_, i) => i + 1));
    w.settings.aiEnabled = true;
    try {
      invasionAi(w);
    } finally {
      delete LANDING_PROBE.plan;
      delete LANDING_PROBE.watch;
    }
    return { plans: out, aboard: [...w.embarked.keys()].filter((f) => w.formations.cols.nation[f] === n) };
  };
  const failed = (p: readonly LandingPlan[], n: number): string[] => p.flatMap((x) => Object.keys(x.watched?.[n]?.failed ?? {}));

  it('no more of an army goes over the sea than its share, those there already counted', () => {
    const shipped = (abroad: number, over = 0): number => {
      const w = seas([ESP]);
      having(w, { landings: { ...RULES.landings!, abroad } });
      const army = ashore(w, ENG, 4 - over, 'Portsmouth');
      if (over > 0) army.push(...ashore(w, ENG, over, 'Ajaccio'));
      const { aboard } = plans(w, ENG);
      expect(men(w, aboard)).toBeLessThanOrEqual(abroad * men(w, army));
      return aboard.length;
    };
    // Four divisions: one may go of them, or two, as many as a group of transports has room for; none with one on Corsica already.
    expect(shipped(0.3)).toBe(1);
    expect(shipped(1)).toBe(2);
    expect(shipped(0.3, 1)).toBe(0);
    expect(shipped(0.1)).toBe(0);
  });

  /** Britain beside Austria in its war (`Wars.fightBeside`), so that the front in Venetia is a friend's; Corsica Britain's. */
  const beside = (): World => {
    const w = seas([ESP]);
    w.wars.fightBeside(warOf(w, HAB, FRA), 0, warOf(w, ENG, FRA), 0);
    const comp = navOf(w).grid.component;
    const corsica = comp[w.ports[portOf(w, 'Ajaccio')]!.cell];
    for (let c = 0; c < comp.length; c++) if (comp[c] === corsica && w.cells.controller[c] === FRA) w.setController(c, ENG);
    return w;
  };
  /** Britain's transports of the harbour `from` lie at the harbour `to`. */
  const berth = (w: World, from: string, to: string): void => {
    const c = w.formations.cols;
    const water = portSeaOf(w)[portOf(w, to)]!;
    const { fleet } = transportGroupsAtPort(w, ENG).find((g) => g.port === portOf(w, from))!;
    [c.x[fleet], c.y[fleet]] = [(water % w.cells.w) + 0.5, Math.floor(water / w.cells.w) + 0.5];
  };
  /** Rules under which all of an army may go over the sea, and with one French division anywhere it lands nowhere: the ferry alone takes its men. */
  const byFerry = (enough: number): NonNullable<Warfare['landings']> => ({ ...RULES.landings!, abroad: 1, near: 1000, odds: 5, enough });
  /** The ferry's turn of nation `n`'s next day, by harbour, and where to its men went aboard. */
  const ferry = (w: World, n = ENG): { ways: string[]; to: string[]; aboard: number[] } => {
    const turns: FerryTurn[] = [];
    FERRY_PROBE.turn = (t) => void turns.push(t);
    try {
      const { aboard } = plans(w, n);
      return { ways: turns.flatMap((t) => t.tries.map((x) => `${w.ports[x.port]!.name} ${x.way}${x.acted ? '' : ' no'}`)), to: aboard.map((f) => w.ports.find((p) => p.cell === w.embarked.get(f)!.target)?.name ?? 'a beach'), aboard };
    } finally {
      delete FERRY_PROBE.turn;
    }
  };

  it('who is over the sea already is carried on to where a friend fights, though nobody more may go (ROADMAP R563)', () => {
    const w = beside();
    const there = ashore(w, ENG, 3, 'Ajaccio');
    ashore(w, ENG, 4, 'Portsmouth');
    // Three of seven divisions, and 30 % may go: the ships at Portsmouth and on Malta sail for Corsica, to fetch those.
    expect(ferry(w)).toMatchObject({ ways: ['Portsmouth sail', 'Portsmouth sail'], aboard: [] });
    // Two of them, as many as a group of transports has room for, to Venice, near the front; and nobody of those at home.
    const at = beside();
    berth(at, 'Valletta', 'Ajaccio');
    const men = ashore(at, ENG, 3, 'Ajaccio');
    ashore(at, ENG, 4, 'Portsmouth');
    const { to, aboard } = ferry(at);
    expect(to).toEqual(['Venice', 'Venice']);
    expect(men).toEqual(expect.arrayContaining(aboard));
    expect(there).toHaveLength(3);
    // On land of Britain's own they are at home: nobody goes from Malta when the share is over the sea.
    const malta = beside();
    ashore(malta, ENG, 3, 'Ajaccio');
    ashore(malta, ENG, 2, 'Valletta');
    ashore(malta, ENG, 2, 'Portsmouth');
    expect(ferry(malta).aboard).toEqual([]);
  });

  it('the ferry brings no more to a land than are a match for who stands there (ROADMAP R563)', () => {
    /** Six British divisions at Portsmouth and `mine` on the half of Corsica that is theirs; `foes` French ones on the other. */
    const corsica = (foes: number, mine = 0, rules = byFerry(RULES.landings!.enough)): World => {
      const w = seas([ESP]);
      having(w, { landings: rules });
      const { cell } = w.ports[portOf(w, 'Ajaccio')]!;
      const comp = navOf(w).grid.component;
      for (let c = 0; c < comp.length; c++) if (comp[c] === comp[cell] && w.cells.controller[c] === FRA && Math.floor(c / w.cells.w) >= Math.floor(cell / w.cells.w)) w.setController(c, ENG);
      ashore(w, FRA, foes, 'Bastia');
      ashore(w, FRA, 1, 'Brest');
      ashore(w, ENG, mine, 'Ajaccio');
      ashore(w, ENG, 6, 'Portsmouth');
      return w;
    };
    const sent = (...x: Parameters<typeof corsica>): number => ferry(corsica(...x)).to.filter((p) => p === 'Ajaccio').length;
    // Three for each enemy. With one French division there, two go in one group of transports and the next group takes nobody; with two of its own there, one; with three, or with no
    // enemy there, none; and without the rule as many as two groups take.
    expect(sent(1)).toBe(2);
    expect(sent(1, 2)).toBe(1);
    expect(sent(1, 3)).toBe(0);
    expect(sent(0)).toBe(0);
    expect(sent(1, 0, byFerry(100))).toBe(4);
    // Nor more than may go over the sea, to the mainland, where many are wanted: of six one, where 30 % may; and where half may, two, for the first group has had the share.
    const venice = (abroad: number): string[] => {
      const at = beside();
      having(at, { landings: { ...byFerry(RULES.landings!.enough), abroad } });
      ashore(at, FRA, 1, 'Brest');
      ashore(at, ENG, 6, 'Portsmouth');
      return ferry(at).to;
    };
    expect(venice(0.3)).toEqual(['Venice']);
    expect(venice(0.5)).toEqual(['Venice', 'Venice']);
    expect(venice(1)).toEqual(['Venice', 'Venice', 'Venice', 'Venice']);
    // A week later, with those two at sea, the third.
    const w = corsica(1);
    expect(ferry(w).to).toHaveLength(2);
    expect(ferry(w).to).toEqual(['Ajaccio', 'Ajaccio', 'Ajaccio']);
    // With enough on Corsica they go to a front farther off: to Cádiz, were that theirs too.
    const cadiz = (mine: number): Set<string> => {
      const at = corsica(1, mine);
      at.setController(at.ports[portOf(at, 'Cádiz')]!.cell, ENG);
      return new Set(ferry(at).to);
    };
    expect(cadiz(0)).toEqual(new Set(['Ajaccio', 'Cádiz']));
    expect(cadiz(3)).toEqual(new Set(['Cádiz']));
  });

  it('who holds a fortress counts for his garrison (ROADMAP R563)', () => {
    // The French at Chatham, more of them at Boulogne beside the transports that Napoleon had there, and of the British nobody in the land but the 11,000 in Portsmouth and Plymouth.
    const w = seas([ENG]);
    having(w, { landings: byFerry(RULES.landings!.enough) });
    w.wars.list.splice(0, w.wars.list.length, ...w.wars.list.filter((x) => x.sides[0].includes(ENG)));
    w.wars.changed();
    w.setController(w.ports[portOf(w, 'Chatham')]!.cell, FRA);
    ashore(w, ENG, 1, 'Valletta');
    ashore(w, FRA, 6, 'Boulogne');
    expect(ferry(w, FRA).to).toEqual(['Chatham', 'Chatham']);
  });

  it('the checker says so of an army left where nobody is to be fought, and of one that is not wanted where it goes (ROADMAP R563)', () => {
    const said = (days: number, change: (w: World) => void = () => {}): string[] => {
      const w = beside();
      ashore(w, ENG, 3, 'Ajaccio');
      change(w);
      const book = new ShippingBook(tag, '1805');
      const out: string[] = [];
      for (let day = 0; day <= days; day++, (w as { tick: number }).tick += 24) {
        book.open(w);
        out.push(...book.check(w));
      }
      return out.map((l) => l.split(':')[0]!);
    };
    expect(said(170)).toEqual([]);
    expect(said(400)).toEqual(['stranded']);
    // With a French division there, with a front of Britain's own, there or elsewhere, or with nobody of its side fighting, they are where they should be.
    expect(said(400, (w) => ashore(w, FRA, 1, 'Bastia'))).toEqual([]);
    for (const [port, n] of [['Bastia', FRA], ['Cádiz', ENG]] as const) expect(said(400, (w) => w.setController(w.ports[portOf(w, port)]!.cell, n))).toEqual([]);
    expect(said(400, (w) => w.wars.list.splice(0, w.wars.list.length, ...w.wars.list.filter((x) => x.sides[0].includes(ENG))) && w.wars.changed())).toEqual([]);
    // More to a land than the file has it.
    const crowd = (enough: number): string[] => {
      const w = beside();
      having(w, { landings: byFerry(enough) });
      w.setController(w.ports[portOf(w, 'Bastia')]!.cell, FRA);
      ashore(w, FRA, 1, 'Bastia');
      ashore(w, ENG, 2, 'Ajaccio');
      ashore(w, ENG, 20, 'Portsmouth');
      (w as { tick: number }).tick = 24 * (STAGGER * 2 - (ENG % STAGGER));
      const book = new ShippingBook(tag, '1805');
      book.open(w);
      expect(ferry(w).aboard.length).toBeGreaterThan(0);
      return book.check(w).map((l) => l.split(':')[0]!);
    };
    expect(crowd(RULES.landings!.enough)).toEqual([]);
    expect(crowd(100)).toEqual(['crowd']);
  });

  it('the checker says so where the world ships more than the file has it, or against the stronger fleet', () => {
    const said = (change: Partial<NonNullable<Warfare['landings']>>, gone: readonly number[]): string[] => {
      const w = seas(gone);
      having(w, { landings: { ...RULES.landings!, ...change } });
      ashore(w, ENG, 4, 'Portsmouth');
      const book = new ShippingBook(tag, '1805');
      for (let day = 0; day < 21; day++, (w as { tick: number }).tick += 24) book.open(w);
      expect(plans(w, ENG).aboard.length).toBeGreaterThan(0);
      return book.check(w).map((l) => l.split(':')[0]!);
    };
    expect(said({}, [ESP])).toEqual([]);
    expect(said({ abroad: 1 }, [ESP])).toEqual(['shipped']);
    expect(said({ fleet: 0 }, [])).toEqual(['weaker']);
  });

  it('nobody is shipped while the enemy is the stronger at sea, nor from a port he has shut', () => {
    const [why, sent] = [(w: World): string[] => plans(w, ENG).plans.map((p) => p.why), (w: World): number => plans(w, ENG).aboard.length];
    const with4 = (gone: readonly number[]): World => {
      const w = seas(gone);
      ashore(w, ENG, 4, 'Portsmouth');
      return w;
    };
    // France, Spain and Batavia have together somewhat more than Britain; without Spain less.
    expect(new Set(why(with4([])))).toEqual(new Set(['noTransports']));
    expect(sent(with4([ESP]))).toBe(1);
    const shut = with4([ESP]);
    seaControlOf(shut).holder[seaOf(shut).zoneOf[portSeaOf(shut)[portOf(shut, 'Portsmouth')]!]!] = FRA;
    expect(sent(shut)).toBe(0);
  });

  it('nobody lands where more stand than the transports\' men are a match for, nor alone on a land of more than may ever be sent', () => {
    /** Where four divisions at Portsmouth are sent, with others set down before. */
    const sent = (prepare: (w: World) => void = () => {}): { to: number; watched: LandingPlan[] } => {
      const w = seas([ESP]);
      ashore(w, ENG, 4, 'Portsmouth');
      prepare(w);
      const p = plans(w, ENG).plans;
      return { to: p.find((x) => x.why === 'order')!.target, watched: p };
    };
    const { to } = sent();
    // France's nearest port; with a division of hers there, another.
    const there = sent((w) => stand(w, FRA, 1, to % w.cells.w, Math.floor(to / w.cells.w)));
    expect(there.to).not.toBe(to);
    expect(failed(there.watched, FRA)).toContain('tooMany');
    // Twelve French divisions at Marseille, far from it: with Austria and Russia at war with France somebody else holds them, and alone Britain keeps to the islands.
    const south = (friends: boolean): number =>
      sent((x) => {
        ashore(x, FRA, 12, 'Marseille');
        if (friends) return;
        x.wars.list.splice(0, x.wars.list.length, ...x.wars.list.filter((war) => war.sides[0].includes(ENG)));
        x.wars.changed();
      }).to;
    expect(south(true)).toBe(to);
    const w = seas();
    const land = navOf(w).grid.component;
    expect(land[to]).toBe(land[capitalCell(w, FRA)]);
    expect(land[south(false)]).not.toBe(land[to]);
  });

  it('a regiment raised stands up at home, not on the enemy\'s land where its war is', () => {
    const w = empty(start('M').world, true);
    // Britain on the half of Corsica about Ajaccio, France on the other.
    const ajaccio = w.ports[portOf(w, 'Ajaccio')]!.cell;
    hold(w, ENG, [w.cells.province[ajaccio]!]);
    expect(w.cells.controller[ajaccio]).toBe(ENG);
    expect(musterPoint(w, ENG)).toEqual(spawnPoint(w, ENG));
    having(w, { landings: undefined });
    expect(musterPoint(w, ENG)).not.toEqual(spawnPoint(w, ENG));
  });
});

describe('an army over the water from a fortress', () => {
  it('is not before it, however near: Copenhagen from Malmö; who stands on Zealand is (ROADMAP R536)', () => {
    const w = empty(start('M').world);
    const DEN = id('DEN');
    const f = w.forts!.of(w).find((x) => x.name === 'Copenhagen')!;
    const [x0, y0] = [f.cell % W, Math.floor(f.cell / W)];
    const near = [...w.cells.owner.keys()].filter((c) => w.cells.owner[c] !== 0 && Math.sqrt(((c % W) - x0) ** 2 + (Math.floor(c / W) - y0) ** 2) <= RING_CELLS);
    const malmo = near.filter((c) => w.cells.owner[c] === SVE);
    const zealand = near.filter((c) => w.cells.owner[c] === DEN && worksAt(w, c) !== f);
    expect(malmo.length).toBeGreaterThan(0);
    expect(zealand.length).toBeGreaterThan(5);
    declareWar(w, SVE, DEN);
    const before = (c: number): number => {
      const army = stand(w, SVE, 2, c % W, Math.floor(c / W));
      const m = beforeAll(w).get(f)?.men ?? 0;
      for (const i of army) destroyFormation(w, i);
      return m;
    };
    for (const c of malmo) expect(before(c)).toBe(0);
    for (const c of zealand) expect(before(c), `cell ${c}`).toBe(2 * 8510);
  }, 60_000);

  it('at the size that is played, nobody besieges Ceuta from Gibraltar, nor Gibraltar from Tangier', () => {
    const w = new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'XL'), options: { size: 'XL' } }).world;
    const [ceuta, gibraltar] = ['Ceuta', 'Gibraltar'].map((n) => w.forts!.of(w).find((x) => x.name === n)!);
    const [cx, cy] = [ceuta!.cell % w.cells.w, Math.floor(ceuta!.cell / w.cells.w)];
    // Near enough, as the crow flies.
    expect(Math.sqrt(((gibraltar!.cell % w.cells.w) - cx) ** 2 + (Math.floor(gibraltar!.cell / w.cells.w) - cy) ** 2)).toBeLessThan(w.atSize(RING_CELLS));
    expect(w.forts!.before(w, gibraltar!.cell).map((f) => f.name)).toEqual(['Gibraltar']);
    expect(w.forts!.before(w, ceuta!.cell).map((f) => f.name)).toEqual(['Ceuta']);
    // Each still has land about it to stand on.
    for (const f of [ceuta!, gibraltar!]) expect([...w.cells.owner.keys()].filter((c) => w.forts!.before(w, c).includes(f)).length).toBeGreaterThan(50);
  }, 60_000);
});

describe('a fortress that stands in the sea (ROADMAP R536)', () => {
  it('is not brought down by guns while ships come to it, however many are before it; without them it is, or by hunger', () => {
    const rock = { holds: 200, garrison: 6000, sea: true as const };
    for (const m of [6000, 18_000, 300_000]) expect(spentADay(rock, m, 6000, true)).toBe(0);
    expect(spentADay(rock, 6000, 6000, false)).toBeCloseTo(1 / (STORES * 200));
    expect(spentADay(rock, 18_000, 6000, false)).toBeCloseTo(1 / 200);
    expect(spentADay({ holds: 200, garrison: 6000 }, 18_000, 6000, true)).toBeCloseTo(1 / 200);
    // Two of them, that stood a siege of years so.
    expect(SCENARIO_1805.fortresses!.filter((f) => f.sea).map((f) => f.name)).toEqual(['Cádiz', 'Gibraltar']);
  });

  /** Gibraltar with its garrison alone, and eight divisions of Spain's before it on land. */
  const rock = (): { sim: Sim; w: World; f: ReturnType<NonNullable<World['forts']>['of']>[number]; book: SiegeBook; days: (n: number) => string[] } => {
    const sim = start('M');
    const w = empty(sim.world);
    const f = w.forts!.of(w).find((x) => x.name === 'Gibraltar')!;
    const c = [...w.cells.owner.keys()].find((k) => w.cells.owner[k] === ESP && w.forts!.before(w, k).includes(f))!;
    stand(w, ESP, 8, c % W, Math.floor(c / W));
    const book = new SiegeBook(tag, '1805');
    book.open(w);
    const days = (n: number): string[] => {
      const said: string[] = [];
      sim.step(24 * n, (x) => {
        said.push(...book.check(x, x.out.events));
        x.out.events.length = 0;
        x.out.fires.length = 0;
        book.open(x);
      });
      return said;
    };
    return { sim, w, f, book, days };
  };
  const ports = (w: World, f: ReturnType<typeof rock>['f']): number[] => w.ports.flatMap((p, i) => (worksAt(w, p.cell) === f ? [i] : []));

  it('Gibraltar stands while the sea is open, and it is told that ships feed it; with Spain\'s ships before it, it falls in its days', () => {
    const { w, f, days } = rock();
    expect(days(300)).toEqual([]);
    expect(w.sieges).toMatchObject([{ fort: f.id, of: ENG, by: ESP, spent: 0, told: true }]);
    expect(siegesNow(w)[0]!.left).toBe(-3);
    const water = portSeaOf(w);
    for (const p of ports(w, f)) stand(w, ESP, 2, water[p]! % W, Math.floor(water[p]! / W), 'line_squadron');
    expect(days(3)).toEqual([]);
    const { left } = siegesNow(w)[0]!;
    expect(left).toBeGreaterThan(190);
    expect(left).toBeLessThanOrEqual(200);
    expect(days(Math.ceil(left) - 5)).toEqual([]);
    expect(holderOf(w, f)).toBe(ENG);
    expect(days(10)).toEqual([]);
    expect(holderOf(w, f)).toBe(ESP);
  }, 120_000);

  it('and the checker says so of a world where the guns bring it down with ships coming to it', () => {
    const { w, f, days } = rock();
    delete f.sea;
    const said = days(210);
    expect(holderOf(w, f)).toBe(ESP);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain('quick: Gibraltar fell after 0.0 days with no ship coming to it');
  }, 120_000);
});

describe('the war of the Serbs', () => {
  it('is a rising of the start: theirs against their ruler, whose garrisons have days of their own', () => {
    const w = world();
    const rising = w.wars.list.find((x) => x.rising)!;
    expect(rising.rising).toMatchObject({ of: SRB, friends: [], end: 'land' });
    expect(rising.sides).toEqual([[SRB], [OTT]]);
    const file = SCENARIO_1805.oob.flatMap((g, i) => (g.garrison ? [{ i, g }] : []));
    const days = new Set(file.map(({ g }) => (g.garrison === true ? SCENARIO_1805.garrisonsUntil! : (g.garrison as string))));
    expect(days.size).toBeGreaterThan(2);
    const kept = new Set([...w.playerOrders].flatMap(([, o]) => ('until' in o ? [o.until] : [])));
    expect([...kept].sort((a, b) => a! - b!)).toEqual([...days].map(hourOf).sort((a, b) => a - b));
  });
});
