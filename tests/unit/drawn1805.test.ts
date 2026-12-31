import { describe, expect, it } from 'vitest';
import { dayOfIso } from '../../src/shared/calendar';
import { EventKind, JoinedBy } from '../../src/shared/events';
import { economicAi, REFILL_MONTH } from '../../src/sim/ai/economic';
import { AiLayer, PLAYER_AI_DEFAULT } from '../../src/sim/ai/layers';
import type { RisingDef } from '../../src/sim/data/schemas';
import { cellOf } from '../../src/sim/data/terrain';
import { worksOf } from '../../src/sim/fortresses';
import { ANSWERED, type DrawnRising, drawRisings, Risings, runRisings } from '../../src/sim/risings';
import { BUILD_MIX_1805, NATIONS_1805, SCENARIO_1805, TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { capitalCell } from '../../src/sim/systems/capitals';
import { bleedFormation, destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { MANPOWER_START_SHARE, monthlyAccounts, runEconomyMonth } from '../../src/sim/systems/economy';
import { releasePuppet } from '../../src/sim/systems/puppets';
import { makePeace, menIn, menOf } from '../../src/sim/systems/war';
import { Warfare } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';
import { FlipCause, navOf, type World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import en from '../../src/ui/i18n/en.json';
import { alertRows, tickerRows } from '../../src/worker/historyRows';
import { loadAssets } from '../../tools/headless/assets';
import { PeaceBook } from '../helpers/peaceInvariants';
import { checking, id1805 as id, keep, standBreaks, tag1805, warBreaks, type Was } from '../helpers/risingInvariants';

// ROADMAP R536, ADR-1427: what hung by a thread in Napoleon's Europe: Prussia in 1806, Spain in 1808, Austria in 1809, Russia in 1812 and the
// rising against France in 1813. No script: the seed draws which come, when and with whom, and the armies decide. Decades of ten seeds by hand:
// `npx tsx tools/diag/warList.ts --world 1805 --seeds 1 --years 10 --lines --lands`.

const DEFS = SCENARIO_1805.risings!;
const START = dayOfIso('1805-09-08');
const tickOf = (iso: string): number => (dayOfIso(iso) - START) * 24;
const drawn = (seed: number, defs = DEFS): ReturnType<typeof drawRisings> => drawRisings(defs, seed, START);
const world = (): Sim => new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'S'), options: { size: 'S' } });
/** The world with these drawn wars and risings and no others. */
function only(w: World, defs: RisingDef[]): void {
  const were = w.risings!;
  w.risings = new Risings(defs, { get: (t: string) => were.nation(t) } as ReadonlyMap<string, number>, { get: (c: string) => were.province(c) } as ReadonlyMap<string, number>);
}
type WarDef = RisingDef & { kind: 'war' };
/** On the third day of the start, for certain. */
const soon = { date: '1805-09-10', days: 0, chance: 1 } as const;
const PRUSSIA: WarDef = { id: 'prussia', kind: 'war', nation: 'PRE', on: 'FRA', ...soon, seat: 'DEU-1599', raises: { militia_brigade: 4 }, beside: [{ nation: 'SAX', chance: 1 }] };
const SPAIN: WarDef = { id: 'spain', kind: 'war', nation: 'ESP', on: 'FRA', people: true, ...soon, seat: 'ESP-5833', raises: { militia_brigade: 6 }, beside: [{ nation: 'ENG', chance: 1 }] };
const BAVARIA: WarDef = { id: 'bavaria', kind: 'war', nation: 'BAV', on: 'FRA', ...soon, joins: true, seat: 'DEU-1591', beside: [{ nation: 'HAB', chance: 1 }] };
const between = (w: World, a: string, b: string): War | undefined => w.wars.between(id(a), id(b))?.war;
const sideOf = (war: War, t: string): string[] => war.sides[war.sides[0].includes(id(t)) ? 0 : 1].map((n) => NATIONS_1805[n - 1]!.tag);
const allies = (w: World, a: string, b: string): boolean => w.alliances.allied(id(a), id(b));
const count = (w: World, t: string, template: string): number => {
  const k = TEMPLATES_1805.findIndex((q) => q.id === template);
  return w.formations.ids().filter((i) => w.formations.cols.nation[i] === id(t) && w.formations.cols.template[i] === k).length;
};
/** The world on the day its one war of the draw has come, and what it was before that hour. */
function come(def: RisingDef, before: (w: World, s: Sim) => void = () => {}): { s: Sim; w: World; was: Was; events: number[] } {
  const s = world();
  const w = s.world;
  only(w, [def]);
  before(w, s);
  s.step(48);
  const was = keep(w);
  let events: number[] = [];
  s.step(1, (x) => (events = [...x.out.events]));
  return { s, w, was, events };
}
const breaks = (w: World, was: Was, def: WarDef): string[] => {
  checking('1805');
  return warBreaks(w, was, w.risings!.of(w)[0]!, def);
};

describe('the draw (ROADMAP R536)', () => {
  it('each comes on some seeds and stays away on others, on one of its days; its friends of the file\'s, each by its own chance', () => {
    const n = new Map(DEFS.map((d) => [d.id, 0]));
    const beside = new Map<string, number>();
    for (let seed = 1; seed <= 400; seed++) {
      for (const x of drawn(seed)) {
        n.set(x.def.id, n.get(x.def.id)! + 1);
        expect(x.tick).toBeGreaterThanOrEqual(tickOf(x.def.date));
        expect(x.tick).toBeLessThanOrEqual(tickOf(x.def.date) + x.def.days * 24);
        expect(x.beside.filter((t) => !x.def.beside?.some((b) => b.nation === t))).toEqual([]);
        for (const t of x.beside) beside.set(`${x.def.id} ${t}`, (beside.get(`${x.def.id} ${t}`) ?? 0) + 1);
        for (const [t, k] of x.raises) {
          expect(k).toBeGreaterThanOrEqual(Math.floor(x.def.raises![t]! * ANSWERED[0]));
          expect(k).toBeLessThanOrEqual(Math.ceil(x.def.raises![t]! * ANSWERED[1]));
        }
      }
    }
    for (const [d, k] of n) expect([d, k > 40 && k < 392]).toEqual([d, true]);
    for (const d of DEFS) for (const b of d.beside ?? []) expect((beside.get(`${d.id} ${b.nation}`) ?? 0) / n.get(d.id)!).toBeCloseTo(b.chance, 0.5);
  });

  it('ten seeds: no two alike, and each of the four that decided it in history comes on some of them and not on all', () => {
    const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => drawn(s));
    expect(new Set(ten.map((l) => JSON.stringify(l.map((x) => [x.def.id, x.tick])))).size).toBe(10);
    for (const of of ['prussia_1806', 'spain_1808', 'austria_1809', 'russia_1812']) {
      const k = ten.filter((l) => l.some((x) => x.def.id === of)).length;
      expect([of, k > 0 && k < 10]).toEqual([of, true]);
    }
  });
});

describe('a power goes to war as the seed drew it (ROADMAP R536)', () => {
  it('with its friend, for no league of its own; what it raised is in its towns, and its headline stands for the war', () => {
    const { w, was } = come(PRUSSIA);
    const war = between(w, 'PRE', 'FRA')!;
    expect(war.rising).toBeUndefined();
    // Two that Prussia keeps come too, as to any war of its (`leagueOf`).
    expect(sideOf(war, 'PRE')).toEqual(['PRE', 'HEK', 'BRK', 'SAX']);
    expect(count(w, 'PRE', 'militia_brigade')).toBe(w.risings!.of(w)[0]!.raises[0]![1]);
    expect(breaks(w, was, PRUSSIA)).toEqual([]);
    const name = (n: number): string => `nation.${NATIONS_1805[n - 1]!.tag}`;
    expect(alertRows(w, 0, id('PRE'), name).map((r) => r.kind)).toContain(EventKind.Rising);
    expect(tickerRows(w, name).map((r) => r.kind)).toContain(EventKind.Rising);
  }, 60_000);

  it('into the war of a friend that fights its foe already, whose side began it with so many men more', () => {
    const before = { men: 0 };
    const def: WarDef = { ...PRUSSIA, beside: [{ nation: 'HAB', chance: 1 }] };
    const { w, was } = come(def, (x) => (before.men = between(x, 'HAB', 'FRA')!.startMen[0]!));
    const war = between(w, 'PRE', 'FRA')!;
    expect(between(w, 'HAB', 'FRA')).toBe(war);
    expect(sideOf(war, 'PRE')).toEqual(['HAB', 'RUE', 'SVE', 'PRE']);
    expect(war.startMen[0]!).toBeGreaterThan(before.men * 1.25);
    expect(breaks(w, was, def)).toEqual([]);
  }, 60_000);

  it('it leaves the war and the alliance it was in with its foe: Bavaria comes over to Austria; with no friend in a war it comes to nobody', () => {
    const { w, was, events } = come(BAVARIA);
    const war = between(w, 'BAV', 'FRA')!;
    expect(between(w, 'HAB', 'FRA')).toBe(war);
    expect(sideOf(war, 'BAV')).toContain('HAB');
    expect(allies(w, 'BAV', 'FRA')).toBe(false);
    expect(allies(w, 'WUR', 'FRA')).toBe(true);
    expect(breaks(w, was, BAVARIA)).toEqual([]);
    const kinds = (k: number): number[][] => Array.from({ length: events.length / 6 }, (_, i) => events.slice(6 * i, 6 * i + 6)).filter((e) => e[1] === k);
    expect(kinds(EventKind.BondsBroken).map((e) => e.slice(2, 4))).toEqual([[id('BAV'), id('FRA')]]);
    expect(kinds(EventKind.WarJoined).map((e) => [e[2], e[3], e[5]])).toEqual([[id('BAV'), id('HAB'), JoinedBy.rising]]);
    // Austria at peace: nobody to come over to.
    const alone = come(BAVARIA, (x) => makePeace(x, between(x, 'HAB', 'FRA')!)).w;
    expect(between(alone, 'BAV', 'FRA')).toBeUndefined();
    expect(allies(alone, 'BAV', 'FRA')).toBe(true);
    expect(tickerRows(alone, () => 'x').map((r) => r.kind)).not.toContain(EventKind.Rising);
  }, 90_000);

  it('a people in arms: Spain turns on France in the midst of their war on Britain, which fights beside it from that hour', () => {
    const { w, was } = come(SPAIN);
    const war = between(w, 'ESP', 'FRA')!;
    expect(war.rising).toEqual({ of: id('ESP'), friends: [], end: 'vassal', lapsed: [], arms: true });
    expect(sideOf(war, 'ESP')).toEqual(['ESP']);
    expect(allies(w, 'ESP', 'FRA')).toBe(false);
    expect(w.wars.atWar(id('ENG'), id('ESP'))).toBe(false);
    expect(w.wars.atWar(id('ENG'), id('FRA'))).toBe(true);
    expect(w.wars.sameSide(id('ENG'), id('ESP'))).toBe(true);
    expect(breaks(w, was, SPAIN)).toEqual([]);
  }, 60_000);

  it('who fought it until that hour leaves its islands by sea, and not its mainland: the British on Majorca', () => {
    const [palma, line] = [SCENARIO_1805.cities.findIndex((c) => c.name === 'Palma'), TEMPLATES_1805.findIndex((t) => t.id === 'line_division')];
    let [there, ashore, own, seat] = [0, 0, 0, -1];
    const { w } = come(SPAIN, (x, s) => {
      s.step(24);
      const f = x.formations.cols;
      const put = (t: string, c: number): number => {
        const i = x.formations.create();
        [f.nation[i], f.template[i], f.x[i], f.y[i], f.supply[i], f.org[i]] = [id(t), line, (c % x.cells.w) + 0.5, Math.floor(c / x.cells.w) + 0.5, 1, 1];
        equipFormation(x, i, line);
        return i;
      };
      const isle = x.cities.cols.cell[x.cities.ids().find((k) => x.cities.cols.def[k] === palma)!]!;
      seat = capitalCell(x, id('ESP'));
      [there, ashore, own] = [put('ENG', isle), put('ENG', seat), put('ESP', isle)];
    });
    const { component } = navOf(w).grid;
    const cell = (i: number): number => Math.floor(w.formations.cols.y[i]!) * w.cells.w + Math.floor(w.formations.cols.x[i]!);
    expect(w.wars.sameSide(id('ENG'), id('ESP'))).toBe(true);
    expect([w.cells.owner[cell(there)], component[cell(there)]]).not.toEqual([id('ESP'), component[cell(own)]]);
    expect(w.cells.owner[cell(there)]).toBe(id('ENG'));
    expect(component[cell(own)]).not.toBe(component[seat]);
    expect(w.cells.owner[cell(own)]).toBe(id('ESP'));
    // Who stood on the mainland fights there now.
    if (w.formations.has(ashore)) expect(component[cell(ashore)]).toBe(component[seat]);
  }, 60_000);

  it('nothing comes of it in a truce, at war already, with its seat another\'s, for a vassal, or for a nation whose player keeps its wars in hand', () => {
    const none = (before: (w: World, s: Sim) => void, def: RisingDef = PRUSSIA): boolean => {
      const { w, events } = come(def, before);
      return !Array.from({ length: events.length / 6 }, (_, i) => events[6 * i + 1]).includes(EventKind.Rising) && (between(w, 'PRE', 'FRA') === undefined || w.wars.list.some((x) => x.id === 9999));
    };
    expect(none(() => {})).toBe(false);
    expect(none((w) => void w.wars.truces.push({ a: id('FRA'), b: id('PRE'), untilTick: 24 * 100 }))).toBe(true);
    expect(none((w) => void w.wars.truces.push({ a: id('FRA'), b: id('PRE'), untilTick: 24 }))).toBe(false);
    expect(none((w) => void (w.wars.start([id('PRE')], [id('FRA')], w.tick, [false, false]).id = 9999))).toBe(true);
    expect(none((w) => w.setController(navOf(w).graph.centre[w.risings!.province('DEU-1599')]!, id('SVE'), false, FlipCause.other))).toBe(true);
    expect(none((w) => void (w.nations.cols.overlord[id('PRE')] = id('RUE')))).toBe(true);
    for (const [layers, no] of [[PLAYER_AI_DEFAULT & ~AiLayer.diplomacy, true], [PLAYER_AI_DEFAULT, false]] as const) {
      expect(
        none((_, s) => {
          s.command({ kind: 'setPlayer', nation: id('PRE') });
          s.command({ kind: 'setPlayerAi', layers });
        }),
      ).toBe(no);
    }
  }, 120_000);

  it('a friend in a truce, at war with it, or whose player keeps its wars in hand does not stand by it', () => {
    const comes = (before: (w: World, s: Sim) => void): boolean => {
      const { w, was } = come(PRUSSIA, before);
      expect(breaks(w, was, PRUSSIA)).toEqual([]);
      return sideOf(between(w, 'PRE', 'FRA')!, 'PRE').includes('SAX');
    };
    expect(comes(() => {})).toBe(true);
    expect(comes((w) => void w.wars.truces.push({ a: id('FRA'), b: id('SAX'), untilTick: 24 * 100 }))).toBe(false);
    expect(comes((w) => void w.wars.start([id('SAX')], [id('PRE')], w.tick, [false, false]))).toBe(false);
    expect(
      comes((_, s) => {
        s.command({ kind: 'setPlayer', nation: id('SAX') });
        s.command({ kind: 'setPlayerAi', layers: PLAYER_AI_DEFAULT & ~AiLayer.diplomacy });
      }),
    ).toBe(false);
  }, 90_000);
});

describe('two enemies of one enemy (ROADMAP R536)', () => {
  /** Prussia goes to war with a France that Saxony fights already; Saxony and Prussia are at war too, and Saxony holds a cell of Prussia's in that hour. */
  const comes = (before: (w: World, s: Sim) => void = () => {}): { w: World; cell: number; told: number } => {
    const s = world();
    const w = s.world;
    only(w, [PRUSSIA]);
    before(w, s);
    w.wars.start([id('SAX')], [id('FRA')], w.tick, [false, false]);
    w.wars.start([id('SAX')], [id('PRE')], w.tick, [false, false]);
    s.step(48);
    const cell = w.cells.owner.findIndex((o, c) => o === id('PRE') && w.cells.owner[c + 1] === id('SAX'));
    w.setController(cell, id('SAX'));
    const was = keep(w);
    let events: number[] = [];
    s.step(1, (x) => (events = [...x.out.events]));
    expect(breaks(w, was, PRUSSIA)).toEqual([]);
    const told = events.filter((_, i) => i % 6 === 1 && events[i] === EventKind.WarEnded && [events[i + 1], events[i + 2]].every((n) => n === id('SAX') || n === id('PRE'))).length;
    return { w, cell, told };
  };
  it('lay down their own war in the hour one of them goes to war with him, each its land again, and fight on one side', () => {
    const { w, cell, told } = comes();
    expect(w.wars.atWar(id('SAX'), id('PRE'))).toBe(false);
    expect(w.wars.inTruce(id('SAX'), id('PRE'), w.tick)).toBe(true);
    expect(w.wars.together(id('SAX'), id('PRE'), id('FRA'))).toBe(true);
    expect(w.cells.controller[cell]).toBe(id('PRE'));
    expect(told).toBe(1);
  }, 60_000);
  it('but not where a player leads the other and keeps its wars in hand: that peace is the player\'s to make', () => {
    const { w, cell, told } = comes((_, s) => {
      s.command({ kind: 'setPlayer', nation: id('SAX') });
      s.command({ kind: 'setPlayerAi', layers: PLAYER_AI_DEFAULT & ~AiLayer.diplomacy });
    });
    expect(w.wars.atWar(id('SAX'), id('PRE'))).toBe(true);
    expect(w.wars.atWar(id('PRE'), id('FRA'))).toBe(true);
    expect(w.wars.together(id('SAX'), id('PRE'), id('FRA'))).toBe(false);
    expect(w.cells.controller[cell]).toBe(id('SAX'));
    expect(told).toBe(0);
  }, 60_000);
});

describe('the allies of 1813 (ROADMAP R562)', () => {
  it('each in a war of its own on France, are of one side in the hour Prussia rises, and Austria with them; and the others still when the war is over that the first was fought beside', () => {
    const s = world();
    const w = s.world;
    const [FRA, SAX, PRE, RUE, HAB, ENG, ESP] = ['FRA', 'SAX', 'PRE', 'RUE', 'HAB', 'ENG', 'ESP'].map(id) as [number, number, number, number, number, number, number];
    for (const x of [...w.wars.list]) w.wars.end(x);
    w.alliances.list = [];
    // As it was that spring: Britain in arms beside Spain, and Russia for itself against France and Saxony. Prussia is Saxony's ally, and so comes not into that war: it makes its own.
    w.alliances.create(PRE, [PRE, SAX], '', 60);
    const spain = w.wars.start([ESP], [FRA], w.tick);
    w.wars.fightBeside(w.wars.start([ENG], [FRA], w.tick), 0, spain, 0);
    w.wars.start([FRA, SAX], [RUE], w.tick);
    only(w, [
      { ...PRUSSIA, beside: [{ nation: 'RUE', chance: 1 }, { nation: 'ENG', chance: 1 }] },
      { ...PRUSSIA, id: 'austria', nation: 'HAB', date: '1805-09-11', seat: 'AUT-2331', beside: [{ nation: 'PRE', chance: 1 }, { nation: 'RUE', chance: 1 }, { nation: 'ENG', chance: 1 }] },
    ]);
    /** Which two of `all` do not fight France together. */
    const apart = (...all: number[]): string[] => all.flatMap((a, i) => all.slice(i + 1).filter((b) => !w.wars.together(a, b, FRA)).map((b) => `${tag1805(a)} and ${tag1805(b)}`));
    checking('1805');
    s.step(48);
    expect(apart(RUE, ENG, ESP)).toEqual(['RUE and ENG', 'RUE and ESP']);
    let was = keep(w);
    s.step(1);
    const [prussia, austria] = w.risings!.of(w) as [DrawnRising, DrawnRising];
    expect(warBreaks(w, was, prussia, prussia.def as WarDef)).toEqual([]);
    expect(apart(PRE, RUE, ENG, ESP)).toEqual([]);
    expect(new Set([PRE, RUE, ENG, ESP].map((n) => w.wars.between(n, FRA)!.war.id)).size, 'four wars').toBe(4);
    s.step(23);
    was = keep(w);
    s.step(1);
    expect(warBreaks(w, was, austria, austria.def as WarDef)).toEqual([]);
    expect(apart(HAB, PRE, RUE, ENG, ESP)).toEqual([]);
    w.wars.end(spain);
    expect(apart(HAB, PRE, RUE, ENG)).toEqual([]);
    expect(w.wars.sameSide(ESP, ENG)).toBe(false);
  }, 60_000);
});

describe('a people in arms against a power that never ruled it (ROADMAP R536)', () => {
  it('beaten it is that power\'s vassal with all its land; the power beaten gives nothing up', () => {
    for (const lead of [95, -95]) {
      const { w } = come(SPAIN);
      const owner = w.cells.owner.slice();
      const war = between(w, 'ESP', 'FRA')!;
      // No fortress of its own holds out.
      if (lead > 0) overrunBy(w, 'FRA', 'ESP');
      const spain = war.sides[0].includes(id('ESP')) ? 0 : 1;
      war.score = spain === 0 ? -lead : lead;
      makePeace(w, war);
      expect(w.wars.list).not.toContain(war);
      expect(w.nations.cols.overlord[id('ESP')]).toBe(lead > 0 ? id('FRA') : 0);
      if (lead > 0) expect(w.nations.cols.autonomy[id('ESP')]).toBe(SCENARIO_1805.warfare!.vassals.bound);
      expect(w.cells.owner.every((o, c) => o === owner[c])).toBe(true);
    }
  }, 60_000);

  it('answers the call again each month on its own land, and not abroad', () => {
    const { s, w } = come(SPAIN);
    const f = w.formations.cols;
    for (const i of w.formations.ids()) if (f.nation[i] === id('ESP') && !w.isFleet(i)) destroyFormation(w, i);
    const k = TEMPLATES_1805.findIndex((t) => t.id === 'line_division');
    const [madrid, paris] = [capitalCell(w, id('ESP')), capitalCell(w, id('FRA'))];
    const [at, off] = [madrid, paris].map((c) => {
      const i = w.formations.create();
      [f.nation[i], f.template[i], f.x[i], f.y[i], f.supply[i], f.org[i]] = [id('ESP'), k, (c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5, 1, 1];
      equipFormation(w, i, k);
      return i;
    }) as [number, number];
    // It stands on ground it holds in both places, and both are short of men.
    w.setController(paris, id('ESP'), false, FlipCause.other);
    w.settings.aiEnabled = false;
    const half = w.rules!.templates[k]!.manpower / 2;
    const e = w.elements.cols;
    w.elements.forEach((i) => {
      if (e.formation[i] === at || e.formation[i] === off) e.strength[i] = e.strength[i]! / 2;
    });
    [f.strength[at], f.strength[off]] = [half, half];
    (w as { tick: number }).tick = tickOf('1805-10-01');
    runRisings(w);
    expect(f.strength[at]! - half).toBeCloseTo(SCENARIO_1805.warfare!.risen.levy * 2 * half, -1);
    expect(f.strength[off]).toBe(half);
    expect(s.world).toBe(w);
  }, 60_000);

  it('its enemy has his army free to march on it, where a ruler keeps most of his at home for a rising of his own', () => {
    /** The share of France's formations that stand in Spain after twenty days of the generals' orders. */
    const inSpain = (arms: boolean): number => {
      const { s, w } = come(SPAIN);
      const war = between(w, 'ESP', 'FRA')!;
      // (Without its arms, and of a people of the ruler's own: a vassal that broke away keeps nobody at home either, ROADMAP R566.)
      if (!arms) {
        delete war.rising!.arms;
        war.rising!.end = 'land';
      }
      const f = w.formations.cols;
      // Every other war of France's over, and twenty-eight divisions of its at the foot of the Pyrenees: fewer than Spain's army and fortresses ask for, so that as many go as may.
      for (const x of [...w.wars.list]) if (x !== war) w.wars.end(x);
      const bayonne = w.forts!.of(w).find((t) => t.name === 'Bayonne')!.cell;
      let k = 0;
      const mine = w.formations.ids().filter((i) => f.nation[i] === id('FRA') && !w.offLand(i) && !w.isFleet(i));
      for (const i of mine.splice(28)) destroyFormation(w, i);
      for (const i of mine) {
        [f.x[i], f.y[i], f.moving[i]] = [(bayonne % w.cells.w) + 0.5 - (k % 3), Math.floor(bayonne / w.cells.w) + 0.5 - ((k >> 2) % 2), 0];
        w.paths.delete(i);
        k++;
      }
      w.playerOrders.clear();
      s.step(24 * 20);
      const all = mine.filter((i) => w.formations.has(i));
      const there = all.filter((i) => w.cells.owner[Math.floor(f.y[i]!) * w.cells.w + Math.floor(f.x[i]!)] === id('ESP'));
      return there.length / all.length;
    };
    const [free, held] = [inSpain(true), inSpain(false)];
    expect(held).toBeLessThan(0.3);
    expect(free).toBeGreaterThan(held + 0.2);
  }, 120_000);
});

/** Nation `t` stands on every cell of `of`'s land but those of `but`. */
function overrunBy(w: World, t: string, of: string, but: (c: number) => boolean = () => false): void {
  for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.owner[c] === id(of) && !but(c)) w.setController(c, id(t), false, FlipCause.other);
}

describe('a people in arms holds out (ROADMAP R536)', () => {
  it('while a fortress of its own stands in the land about its capital, whatever else is lost; with the last of them it is beaten', () => {
    const { s, w } = come(SPAIN);
    w.settings.aiEnabled = false;
    for (const i of w.formations.ids()) destroyFormation(w, i);
    const war = between(w, 'ESP', 'FRA')!;
    const works = (name: string): Set<number> => new Set(worksOf(w, w.forts!.of(w).find((f) => f.name === name)!));
    // Melilla is over the sea (Ceuta too, on the maps fine enough to have the strait).
    const [cadiz, melilla] = [works('Cádiz'), works('Melilla')];
    // Madrid and all of its land but these two.
    overrunBy(w, 'FRA', 'ESP', (c) => cadiz.has(c) || melilla.has(c));
    s.step(24 * 3);
    expect(w.wars.list).toContain(war);
    overrunBy(w, 'FRA', 'ESP', (c) => melilla.has(c));
    s.step(24);
    expect(w.wars.list).not.toContain(war);
    expect(w.nations.cols.overlord[id('ESP')]).toBe(id('FRA'));
  }, 60_000);

  it('for years: its war wears as Britain\'s does, and is counted as none by a power that thinks of another', () => {
    const { w } = come(SPAIN);
    const war = between(w, 'ESP', 'FRA')!;
    expect(w.warfare!.longWar(war)).toEqual(SCENARIO_1805.warfare!.war);
    const other = between(w, 'HAB', 'FRA')!;
    expect(w.warfare!.longWar(other)).toBeNull();
  }, 60_000);
});

describe('France and a people in arms (ROADMAP R536)', () => {
  it('fights on for the years of the file, whatever it costs it, and then lets go of a Spain that still holds out', () => {
    const { s, w } = come({ ...SPAIN, stands: 1000 });
    w.settings.aiEnabled = false;
    for (const i of w.formations.ids()) destroyFormation(w, i);
    const war = between(w, 'ESP', 'FRA')!;
    expect(war.stands).toBe(w.tick - 1 + 1000 * 24);
    const cadiz = new Set(worksOf(w, w.forts!.of(w).find((f) => f.name === 'Cádiz')!));
    overrunBy(w, 'FRA', 'ESP', (c) => cadiz.has(c));
    /** So many days later; France has lost all its men in it. */
    const later = (days: number): boolean => {
      war.startTick -= days * 24;
      war.stands! -= days * 24;
      war.startMen = [1, 1e9];
      s.step(24);
      return w.wars.list.includes(war);
    };
    expect(later(900)).toBe(true);
    expect(war.score).toBe(-100);
    expect(war.exhaustion[1]).toBeGreaterThan(75);
    expect(later(150)).toBe(false);
    expect(w.nations.cols.overlord[id('ESP')]).toBe(0);
    expect(w.nations.cols.living[id('ESP')]).toBe(1);
    expect(w.cells.controller[capitalCell(w, id('ESP'))]).toBe(id('ESP'));
  }, 60_000);

  it('is not let off sooner by its own defeat elsewhere: Austria\'s peace is not Spain\'s', () => {
    const { w } = come(SPAIN);
    const war = between(w, 'HAB', 'FRA')!;
    war.score = 60;
    makePeace(w, war);
    expect(between(w, 'HAB', 'FRA')).toBeUndefined();
    expect(between(w, 'ESP', 'FRA')).toBeDefined();
  }, 60_000);
});

describe('France beaten with Paris taken (ROADMAP R536)', () => {
  const STATES = ['ITK', 'ETR', 'LUC', 'VAL', 'BAT'];
  /** The world after Austria's peace with France at a lead of 60, Austria's in Paris or not. */
  const after = (paris: boolean): { w: World; were: number[]; told: number[] } => {
    const w = world().world;
    const were = STATES.map((t) => w.nations.cols.autonomy[id(t)]!);
    const war = between(w, 'HAB', 'FRA')!;
    if (paris) w.setController(capitalCell(w, id('FRA')), id('HAB'), false, FlipCause.other);
    war.score = 60;
    w.out.events.length = 0;
    makePeace(w, war);
    const told: number[] = [];
    for (let i = 0; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === EventKind.PuppetReleased) told.push(w.out.events[i + 2]!);
    return { w, were, told };
  };

  it('its vassals are free, are told so, and are out of the war it fights with Britain', () => {
    const { w, told } = after(true);
    for (const t of STATES) expect([t, w.nations.cols.overlord[id(t)], w.nations.cols.living[id(t)]]).toEqual([t, 0, 1]);
    expect(told.map((n) => tag1805(n)).sort()).toEqual([...STATES].sort());
    expect(sideOf(between(w, 'ENG', 'FRA')!, 'FRA').sort()).toEqual(['ESP', 'FRA']);
    expect(w.nations.cols.overlord[id('ION')]).toBe(id('RUE'));
    expect(w.cells.controller[capitalCell(w, id('FRA'))]).toBe(id('FRA'));
  }, 60_000);

  it('with Paris its own they are only the freer for its defeat; and in a time without that rule so they are with Paris taken', () => {
    const { w, were, told } = after(false);
    const loosened = SCENARIO_1805.warfare!.vassals.loosened * 0.6;
    STATES.forEach((t, i) => expect([w.nations.cols.overlord[id(t)], w.nations.cols.autonomy[id(t)]!]).toEqual([id('FRA'), expect.closeTo(Math.min(100, were[i]! + loosened), 3)]));
    expect(told).toEqual([]);
    expect(sideOf(between(w, 'ENG', 'FRA')!, 'FRA')).toEqual(expect.arrayContaining(['BAT', 'ITK']));
  }, 60_000);
});

describe('the men that a state at war calls up (ROADMAP R536)', () => {
  /** A French division at home at half its strength, on the first of October, with so much gold in the treasury, and the men and the gold a month later. */
  const month = (gold: number, before: (w: World) => void = () => {}, then: (w: World, i: number) => void = () => {}): { share: number; paid: number; from: number } => {
    const s = world();
    const w = s.world;
    before(w);
    const f = w.formations.cols;
    const n = id('FRA');
    const i = w.formations.ids().find((k) => f.nation[k] === n && TEMPLATES_1805[f.template[k]!]!.id === 'line_division' && w.cells.owner[Math.floor(f.y[k]!) * w.cells.w + Math.floor(f.x[k]!)] === n)!;
    for (const k of w.formations.ids()) if (k !== i && f.nation[k] === n) destroyFormation(w, k);
    bleedFormation(w, i, 0.5);
    f.supply[i] = 1;
    then(w, i);
    [w.nations.cols.gold[n], w.nations.cols.manpower[n]] = [gold, 1e6];
    // Nobody orders anything: a nation's own hand, whose refills are a rule of the world's.
    w.settings.aiEnabled = false;
    (w as { tick: number }).tick = tickOf('1805-10-01');
    const full = w.rules!.templates[f.template[i]!]!;
    const had = f.strength[i]!;
    economicAi(w.rules!.tables, BUILD_MIX_1805)(w);
    const got = f.strength[i]! - had;
    expect(1e6 - w.nations.cols.manpower[n]!).toBeCloseTo(got, 0);
    return { share: got / full.manpower, paid: gold - w.nations.cols.gold[n]!, from: (got * full.gold) / full.manpower };
  };
  const { muster } = SCENARIO_1805.warfare!;

  it('cost it no gold: a share of a formation\'s men a month, with an empty treasury too', () => {
    const { share, paid } = month(0);
    expect(share).toBeGreaterThan(0.95 * muster!);
    expect(share).toBeLessThanOrEqual(muster! + 1e-9);
    expect(paid).toBe(0);
  }, 60_000);

  it('come to those in their own country: on Italian land a division has what the treasury pays for alone', () => {
    // Milan, French by the day's fortunes.
    const abroad = (w: World, i: number): void => {
      const c = capitalCell(w, id('ITK'));
      w.setController(c, id('FRA'), false, FlipCause.other);
      [w.formations.cols.x[i], w.formations.cols.y[i]] = [(c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5];
    };
    expect(month(0, undefined, abroad)).toEqual({ share: 0, paid: 0, from: 0 });
    const { share, paid, from } = month(1e6, undefined, abroad);
    expect(share).toBeGreaterThan(muster!);
    expect(paid).toBeCloseTo(from, 3);
  }, 60_000);

  it('are the first of those a full treasury pays for, which are no more for them', () => {
    const { share, paid, from } = month(1e6);
    expect(share).toBeGreaterThan(0.95 * REFILL_MONTH);
    expect(share).toBeLessThanOrEqual(REFILL_MONTH + 1e-9);
    expect(paid).toBeCloseTo((from * (share - muster!)) / share, 0);
  }, 60_000);

  it('Britain calls nobody up by law: its pool has the file\'s share of another\'s men, at the start and by the month', () => {
    const w = world().world;
    const { population } = monthlyAccounts(w, w.rules!.tables);
    const share = (t: string): number => w.nations.cols.manpower[id(t)]! / (MANPOWER_START_SHARE * population[id(t)]!);
    expect(share('ENG')).toBeCloseTo(SCENARIO_1805.warfare!.recruits!.ENG!, 6);
    for (const t of ['FRA', 'HAB', 'RUE', 'PRE', 'ESP']) expect(share(t), t).toBeCloseTo(1, 6);
    const had = new Map(['ENG', 'ESP'].map((t) => [t, w.nations.cols.manpower[id(t)]!]));
    (w as { tick: number }).tick = tickOf('1805-10-01');
    runEconomyMonth(w, w.rules!.tables);
    // Neither has a trait that says more of its men.
    const grew = (t: string): number => (w.nations.cols.manpower[id(t)]! - had.get(t)!) / population[id(t)]!;
    expect(grew('ENG') / w.nations.cols.manpowerMult[id('ENG')]!).toBeCloseTo((SCENARIO_1805.warfare!.recruits!.ENG! * grew('ESP')) / w.nations.cols.manpowerMult[id('ESP')]!, 9);
    expect(grew('ESP')).toBeGreaterThan(0);
  }, 60_000);

  it('come to no nation at peace, nor in a time that does not call them up', () => {
    const peace = (w: World): void => {
      for (const x of [...w.wars.list]) if (x.sides.some((side) => side.includes(id('FRA')))) w.wars.end(x);
    };
    expect(month(0, peace)).toMatchObject({ share: 0, paid: 0 });
    const none = (w: World): void => {
      w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { muster: 0 });
    };
    expect(month(0, none)).toMatchObject({ share: 0, paid: 0 });
  }, 60_000);
});

describe('the campaign in Russia (ROADMAP R536)', () => {
  const RUSSIA: WarDef = { id: 'russia', kind: 'war', nation: 'FRA', on: 'RUE', ...soon, stands: 100, seat: '48-seine', beside: [{ nation: 'PRE', chance: 1, sends: 0.1 }, { nation: 'BAV', chance: 1 }] };
  /** France at peace with all of the coalition, and its war on Russia on the third day. */
  const inRussia = (def: WarDef = RUSSIA): ReturnType<typeof come> =>
    come(def, (w) => {
      for (const x of [...w.wars.list]) if (x.sides.some((side) => side.includes(id('HAB')))) w.wars.end(x);
    });

  it('an enemy\'s army loses a day\'s share of its men on Russian land, fed or not, and no other does, nor anywhere else', () => {
    const { s, w } = inRussia();
    w.settings.aiEnabled = false;
    const f = w.formations.cols;
    const k = TEMPLATES_1805.findIndex((t) => t.id === 'line_division');
    const { centre } = navOf(w).graph;
    const at = (n: string, code: string): number => {
      const c = centre[w.risings!.province(code)]!;
      const i = w.formations.create();
      [f.nation[i], f.template[i], f.x[i], f.y[i], f.supply[i], f.org[i]] = [id(n), k, (c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5, 1, 1];
      equipFormation(w, i, k);
      return i;
    };
    const [french, home, own, guest] = [at('FRA', '48-kishinev'), at('FRA', '48-seine'), at('RUE', 'POL-3150'), at('SVE', 'POL-3150')] as [number, number, number, number];
    // On a cell of Russia's: the middle of its land.
    const rue = centre[[...centre.keys()].find((p) => p > 0 && w.cells.owner[centre[p]!] === id('RUE') && w.cells.controller[centre[p]!] === id('RUE'))!]!;
    for (const i of [french, own, guest]) [f.x[i], f.y[i]] = [(rue % w.cells.w) + 0.5, Math.floor(rue / w.cells.w) + 0.5];
    const men = (): number[] => [french, home, own, guest].map((i) => (w.formations.has(i) ? f.strength[i]! : 0));
    const before = men();
    w.setController(rue, id('FRA'), false, FlipCause.other);
    // The day's first hour: no fight has begun in it.
    s.step(24 - (w.tick % 24));
    w.wars.list.forEach((x) => x);
    const full = men();
    s.step(1);
    const after = men();
    const share = SCENARIO_1805.warfare!.toll!.RUE!;
    expect(before[1]).toBe(full[1]);
    expect(after[1]).toBe(full[1]);
    expect(after[3]).toBe(full[3]);
    expect((full[0]! - after[0]!) / full[0]!).toBeGreaterThan(share * 0.8);
    expect((full[0]! - after[0]!) / full[0]!).toBeLessThan(share * 3);
  }, 60_000);

  it('nobody in it asks for peace before its days are over, but who is crushed', () => {
    const ends = (days: number, score: number): boolean => {
      const { s, w } = inRussia();
      w.settings.aiEnabled = false;
      for (const i of w.formations.ids()) if (!w.isFleet(i)) destroyFormation(w, i);
      const war = between(w, 'FRA', 'RUE')!;
      expect(war.stands).toBe(w.tick - 1 + 100 * 24);
      const age = days * 24;
      war.startTick -= age;
      war.stands! -= age;
      war.startMen = [1e7, 1e7];
      // The score by what is held: the capital counts, and the battles won.
      war.routs = [0, 0];
      war.capitalBonus = score;
      s.step(24);
      return !w.wars.list.includes(war);
    };
    expect(ends(50, -60)).toBe(false);
    expect(ends(50, -95)).toBe(true);
    expect(ends(101, -60)).toBe(true);
  }, 90_000);

  it('Prussia sends a corps to it: that share of its army marches and is counted, unless an enemy stands on its land', () => {
    const { s, w, was } = inRussia();
    expect(breaks(w, was, RUSSIA)).toEqual([]);
    const war = between(w, 'PRE', 'RUE')!;
    expect(between(w, 'FRA', 'RUE')).toBe(war);
    expect(war.corps).toEqual([[id('PRE'), 0.1]]);
    const men = menOf(w);
    const all = war.sides[0].reduce((sum, n) => sum + (men.get(n) ?? 0), 0);
    expect(menIn(war, war.sides[0], men)).toBeCloseTo(all - 0.9 * men.get(id('PRE'))!, 0);
    const f = w.formations.cols;
    const abroad = (): number => {
      const l = w.formations.ids().filter((i) => f.nation[i] === id('PRE') && !w.isFleet(i));
      return l.filter((i) => w.cells.owner[Math.floor(f.y[i]!) * w.cells.w + Math.floor(f.x[i]!)] !== id('PRE')).length / l.length;
    };
    const before = abroad();
    s.step(24 * 25);
    expect(abroad() - before).toBeLessThanOrEqual(0.11);
  }, 90_000);
});

describe('the checkers know the wars the seed draws, and no others (ROADMAP R536)', () => {
  it('the risings\' checker: each rule on a world that breaks it', () => {
    const { w, was } = come(PRUSSIA);
    const war = between(w, 'PRE', 'FRA')!;
    const told = (change: () => void, back: () => void, by: Was = was): string[] => {
      change();
      const l = breaks(w, by, PRUSSIA);
      back();
      return l.map((x) => x.replace('war: prussia: ', ''));
    };
    const side = war.sides[0].includes(id('PRE')) ? 0 : 1;
    const none = (): void => {};
    expect(told(none, none)).toEqual([]);
    expect(told(() => war.sides[side].push(id('SVE')), () => war.sides[side].pop())).toEqual(['SVE is at PRE\'s side, whom the draw does not name']);
    expect(told(none, none, { ...was, truces: [{ a: id('PRE'), b: id('FRA'), untilTick: w.tick + 24 }] })).toEqual(['PRE was in a truce with FRA']);
    expect(told(none, none, { ...was, all: new Map([...was.all, [77, { sides: [[id('PRE')], [id('FRA')]], short: true, stands: 0, frontless: 0, arms: 0 }]]) })).toEqual(['PRE was at war with FRA already']);
    expect(told(none, none, { ...was, overlord: was.overlord.map((o, n) => (n === id('PRE') ? id('RUE') : o)) })).toEqual(['PRE was a vassal']);
    expect(told(none, none, { ...was, men: new Map([...was.men].filter(([i]) => w.formations.cols.nation[i] !== id('PRE'))) }).length).toBeGreaterThan(0);
    expect(told(() => (war.rising = { of: id('PRE'), friends: [], end: 'vassal', lapsed: [], arms: true }), () => delete war.rising)).toEqual(['a people in arms, and the file has none']);
    w.wars.end(war);
    expect(breaks(w, was, PRUSSIA)).toEqual(['war: prussia: PRE is not at war with FRA']);
  }, 60_000);

  it('the checker of war and peace: a war of the draw asks no cause and no odds in the hour it is told of; any other does', () => {
    // Saxony on Prussia: nobody would.
    const lines = (keepIt: boolean, truce = 0): string[] => {
      const s = world();
      const w = s.world;
      only(w, [{ id: 'saxony', kind: 'war', nation: 'SAX', on: 'PRE', ...soon, seat: 'DEU-1601' }]);
      s.step(48);
      const book = new PeaceBook(tag1805, '1805');
      // A truce the book knew of and the world has forgotten.
      const t = { a: id('SAX'), b: id('PRE'), untilTick: w.tick + truce };
      if (truce > 0) w.wars.truces.push(t);
      book.open(w);
      w.wars.truces = w.wars.truces.filter((x) => x !== t);
      let l: string[] = [];
      s.step(1, (x) => {
        const e = [...x.out.events];
        // Without its headline it is a war like another.
        if (!keepIt) for (let i = 0; i < e.length; i += 6) if (e[i + 1] === EventKind.Rising) e[i + 1] = EventKind.WarJoined;
        l = book.check(x, e);
      });
      return l.map((x) => x.slice(0, x.indexOf(':')));
    };
    expect(lines(true)).toEqual([]);
    expect(lines(false)).toEqual(['cause', 'odds']);
    expect(lines(true, 24 * 60)).toEqual(['truce']);
  }, 90_000);

  it('the risings\' checker: a war that ends before its day, but by who is crushed; and a people in arms bound though it held out', () => {
    checking('1805');
    /** What it says where the war of `def` is signed away at a lead of `score` for the first of its sides' leaders. */
    const signed = (def: WarDef, score: number, change: (w: World, war: War, was: Was) => void = () => {}, then: (w: World) => void = () => {}): string[] => {
      const { w } = come(def);
      const war = between(w, def.nation, def.on)!;
      expect(war.stands).toBe(48 + 24 * 100);
      const was = keep(w);
      change(w, war, was);
      war.score = score;
      makePeace(w, war);
      then(w);
      return standBreaks(w, was, w.peaces);
    };
    const RUSSIA: WarDef = { id: 'russia', kind: 'war', nation: 'PRE', on: 'FRA', ...soon, seat: 'DEU-1599', stands: 100 };
    const ARMS: WarDef = { ...SPAIN, stands: 100 };
    expect(signed(RUSSIA, 30)).toEqual(['stands: the war of PRE and FRA ended 100 days before its day at a lead of 30']);
    expect(signed(RUSSIA, 95)).toEqual([]);
    expect(signed(RUSSIA, -95)).toEqual([]);
    expect(signed(RUSSIA, 30, (_, war, was) => (was.all.get(war.id)!.stands = 0))).toEqual([]);
    expect(signed(RUSSIA, 30, (_, war, was) => (was.all.get(war.id)!.frontless = 364))).toEqual([]);
    // Spain, its fortresses its own: crushed, it goes on; let go in its time it is free.
    expect(signed(ARMS, -95)).toEqual(['stands: ESP\'s war ended 100 days before its day, and it held out']);
    expect(signed(ARMS, 95)).toEqual([]);
    const late = (_: World, war: War, was: Was): void => void (was.all.get(war.id)!.stands = 0);
    expect(signed(ARMS, -95, late)).toEqual([]);
    expect(signed(ARMS, -95, late, (w) => (w.nations.cols.overlord[id('ESP')] = id('FRA')))).toEqual(['arms: ESP, which held out, is FRA\'s vassal by the peace of its war']);
    // With none of them left it is beaten, and is France's.
    const lost = (w: World, war: War, was: Was): void => {
      overrunBy(w, 'FRA', 'ESP');
      was.out = keep(w).out;
      late(w, war, was);
    };
    expect(signed(ARMS, -95, lost, (w) => expect(w.nations.cols.overlord[id('ESP')]).toBe(id('FRA')))).toEqual([]);
  }, 120_000);

  it('the checker of war and peace: vassals that go with the capital and not without it, and a war of years that ends by a side beaten or broke', () => {
    const lines = (a: string, score: number, before: (w: World) => void, after: (w: World) => void = () => {}, byHand = false): string[] => {
      const w = world().world;
      before(w);
      const war = between(w, a, 'FRA')!;
      const book = new PeaceBook(tag1805, '1805');
      book.byHand = (k) => byHand && k === war.id;
      book.open(w);
      war.score = score;
      w.out.events.length = 0;
      makePeace(w, war);
      after(w);
      const events = [...w.out.events];
      (w as { tick: number }).tick += 1;
      return book.check(w, events).filter((l) => /^bond|^long/.test(l));
    };
    const paris = (w: World): void => w.setController(capitalCell(w, id('FRA')), id('HAB'), false, FlipCause.other);
    const none = (): void => {};
    expect(lines('HAB', 60, paris)).toEqual([]);
    expect(lines('HAB', 60, paris, (w) => (w.nations.cols.overlord[id('BAT')] = id('FRA')))).toEqual(['bond: BAT is FRA\'s still, whose capital was taken']);
    // Taken in another war it is no matter of this one's: Holland, risen, stood in Paris as France made its peace with Bavaria (seed 8).
    expect(lines('HAB', 60, (w) => w.setController(capitalCell(w, id('FRA')), id('ENG'), false, FlipCause.other), (w) => expect(w.nations.cols.overlord[id('BAT')]).toBe(id('FRA')))).toEqual([]);
    // It pays the most that a state does already and loses no land. What its Italy gives up is given up by its side (Austria in Paris in 1810, seed 10; ROADMAP R568); with nothing given up at all nobody goes.
    const paid = (w: World): void => {
      paris(w);
      w.wars.dues.push({ from: id('FRA'), to: id('ENG'), share: 0.3, untilTick: w.tick + 1e5 });
    };
    const brescia = (w: World): void => {
      paid(w);
      const [x, y] = cellOf(10.2, 45.55, w.cells.w, w.cells.h).map(Math.floor) as [number, number];
      const p = w.cells.province[y * w.cells.w + x]!;
      expect(w.cells.owner[y * w.cells.w + x]).toBe(id('ITK'));
      w.cells.province.forEach((q, c) => void (q === p && w.setController(c, id('HAB'), false, FlipCause.other)));
    };
    const land = (w: World, t: string): number => w.landCounts().owned[id(t)]!;
    const had = { FRA: land(world().world, 'FRA'), ITK: land(world().world, 'ITK') };
    expect(lines('HAB', 60, brescia, (w) => expect([w.nations.cols.overlord[id('BAT')], land(w, 'FRA') === had.FRA, land(w, 'ITK') < had.ITK]).toEqual([0, true, true]))).toEqual([]);
    expect(lines('HAB', 60, paid, (w) => expect(w.nations.cols.overlord[id('BAT')]).toBe(id('FRA')))).toEqual([]);
    expect(lines('HAB', 60, paid, (w) => releasePuppet(w, id('BAT'), false, true))).toEqual(['bond: BAT was let go by FRA, which gave nothing up']);
    expect(lines('HAB', 60, none)).toEqual([]);
    expect(lines('HAB', 60, none, (w) => releasePuppet(w, id('BAT'), false, true))).toEqual(['bond: BAT was let go by FRA, whose capital stood']);
    expect(lines('ENG', 60, none)).toEqual([]);
    expect(lines('ENG', 30, none)).toEqual(['long: the war of ENG and FRA ended after 0 days at a lead of 30, neither beaten nor broke']);
    expect(lines('ENG', 30, (w) => (w.nations.cols.gold[id('FRA')] = -1))).toEqual([]);
    // So may one that a player ends by an offer (ROADMAP R554).
    expect(lines('ENG', 30, none, none, true)).toEqual([]);
    // One that no such state leads may end so.
    expect(lines('HAB', 30, none)).toEqual([]);
  }, 120_000);

  it('its headlines are the file\'s: each war and rising has one, told of the nation it befalls', () => {
    for (const d of DEFS) expect([d.id, (en as Record<string, string>)[`rising.${d.id}`] !== undefined]).toEqual([d.id, true]);
    const { w } = come({ ...PRUSSIA, id: 'prussia_1806' });
    const name = (n: number): string => `nation.${NATIONS_1805[n - 1]!.tag}`;
    expect(tickerRows(w, name).map(historyText)).toContain(en['rising.prussia_1806']);
  }, 60_000);
});
