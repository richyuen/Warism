import { afterEach, describe, expect, it } from 'vitest';
import { dayOfIso } from '../../src/shared/calendar';
import { EventKind } from '../../src/shared/events';
import { AiLayer, PLAYER_AI_DEFAULT } from '../../src/sim/ai/layers';
import { OPPORTUNITY, warUtility } from '../../src/sim/ai/strategic';
import type { RisingDef, RisingHelp } from '../../src/sim/data/schemas';
import { HISTORY_STRIDE } from '../../src/sim/history';
import { holderOf, shelterOf, worksOf, type Fortress } from '../../src/sim/fortresses';
import { ANSWERED, DISORDER, drawRisings, Risings } from '../../src/sim/risings';
import { SCENARIO_1805 } from '../../src/sim/scenario1805';
import { NATIONS_1848, SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { capitalCell } from '../../src/sim/systems/capitals';
import { declareWar, makePeace, refusesSuit, RULER_HOLDS_DAYS } from '../../src/sim/systems/war';
import { FlipCause, navOf, PlayerOrderKind, type World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { callShort } from '../../src/ui/i18n';
import en from '../../src/ui/i18n/en.json';
import { alertRows, directorRows, historyRows, tickerRows } from '../../src/worker/historyRows';
import { loadAssets } from '../../tools/headless/assets';
import { checking, fought, hourBreaks, id1848 as id, keep, playRisings, type Was } from '../helpers/risingInvariants';

// ROADMAP R521, ADR-1411: the revolutions of 1848. No script: the seed draws which come, when and with whose help, and the
// armies decide. Ten seeds to 1860 by hand: `npx tsx tools/diag/risings.ts 1 10 12` (PROGRESS, R521).

const DEFS = SCENARIO_1848.risings!;
const START = dayOfIso('1848-01-01');
const tickOf = (iso: string): number => (dayOfIso(iso) - START) * 24;
const world = (seed = 1): Sim => new Sim({ scenario: '1848', seed, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
const drawn = (seed: number, defs = DEFS): ReturnType<typeof drawRisings> => drawRisings(defs, seed, START);
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** The world with these risings and no others. */
function only(w: World, defs: RisingDef[]): void {
  const were = w.risings!;
  w.risings = new Risings(defs, { get: (t: string) => were.nation(t) } as ReadonlyMap<string, number>, { get: (c: string) => were.province(c) } as ReadonlyMap<string, number>);
}
const warBetween = (w: World, a: string, b: string): NonNullable<ReturnType<World['wars']['between']>>['war'] | undefined => w.wars.between(id(a), id(b))?.war;
const truce = (w: World, a: string, b: string): boolean => w.wars.truces.some((t) => (t.a === id(a) && t.b === id(b)) || (t.a === id(b) && t.b === id(a)));

const LOMBARDY = ['ITA-5450', 'ITA-5452', 'ITA-5444', 'ITA-5443', 'ITA-5445', 'ITA-5448', 'ITA-5447'];
const MILAN: RisingDef = { id: 'milan', kind: 'people', nation: 'LOM', from: 'HAB', date: '1848-01-03', days: 0, chance: 1, seat: 'ITA-5450', provinces: LOMBARDY, over: 0.5, raises: { militia_brigade: 4 } };
const PARIS: RisingDef = { id: 'paris', kind: 'government', nation: 'FRA', date: '1848-01-02', days: 0, chance: 1, seat: '48-seine', months: 9, as: 'FRR', ends: { date: '1848-01-04', days: 0, chance: 1 } };

afterEach(() => callShort(false));

describe('the draw (ROADMAP R521)', () => {
  it('ten seeds: a first rising by the end of February 1848, eight or more by the end of 1849, and no two alike', () => {
    const firsts = SEEDS.map((s) => Math.min(...drawn(s).map((x) => x.tick)));
    expect(firsts.filter((t) => t >= tickOf('1848-03-01'))).toEqual([]);
    const counts = SEEDS.map((s) => drawn(s).filter((x) => x.tick < tickOf('1850-01-01')).length);
    expect(counts.filter((n) => n < 8)).toEqual([]);
    expect(new Set(SEEDS.map((s) => JSON.stringify(drawn(s).map((x) => [x.def.id, x.tick])))).size).toBe(SEEDS.length);
    expect(drawn(3)).toEqual(drawn(3));
  });

  it('each comes on one of its days, its help on one of its own, with as many as answer the call', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const x of drawn(seed)) {
        const from = tickOf(x.def.date);
        expect(x.tick).toBeGreaterThanOrEqual(from);
        expect(x.tick).toBeLessThanOrEqual(from + x.def.days * 24);
        for (const h of x.help) {
          expect(h.tick).toBeGreaterThanOrEqual(x.tick + h.def.days[0] * 24);
          expect(h.tick).toBeLessThanOrEqual(x.tick + h.def.days[1] * 24);
          expect(h.until).toBeGreaterThan(h.tick);
        }
        for (const [t, k] of x.raises) {
          const asked = x.def.raises![t]!;
          expect(k).toBeGreaterThanOrEqual(Math.floor(asked * ANSWERED[0]));
          expect(k).toBeLessThanOrEqual(Math.ceil(asked * ANSWERED[1]));
        }
      }
    }
  });

  it('each has a stream of its own: one more in the file, or a last one less, moves none of the others', () => {
    const more: RisingDef = { ...MILAN, id: 'another', nation: 'VNE' };
    for (const seed of SEEDS) {
      const days = (xs: ReturnType<typeof drawn>): unknown => xs.filter((x) => x.def.id !== 'another' && x.def.id !== 'karlsruhe').map((x) => [x.def.id, x.tick, x.raises, x.help.map((h) => [h.def.nation, h.tick, h.until])]);
      expect(days(drawn(seed, [more, ...DEFS]))).toEqual(days(drawn(seed)));
      expect(days(drawn(seed, DEFS.filter((d) => d.id !== 'karlsruhe')))).toEqual(days(drawn(seed)));
    }
  });

  it('one that answers another seldom comes without it', () => {
    const lead: RisingDef = { ...MILAN, id: 'lead', chance: 0.5 };
    const answer: RisingDef = { ...MILAN, id: 'answer', nation: 'VNE', date: '1848-01-10', chance: 0.9, after: ['lead'], without: 0.2 };
    const n = { with: [0, 0], without: [0, 0] };
    for (let seed = 1; seed <= 2000; seed++) {
      const ids = drawn(seed, [lead, answer]).map((x) => x.def.id);
      const at = ids.includes('lead') ? n.with : n.without;
      at[0]!++;
      if (ids.includes('answer')) at[1]!++;
    }
    expect(n.with[1]! / n.with[0]!).toBeCloseTo(0.9, 1);
    expect(n.without[1]! / n.without[0]!).toBeCloseTo(0.18, 1);
  });

  it('each has its headline, and one whose state takes another name the headline of its end', () => {
    const keys = [...DEFS, ...SCENARIO_1805.risings!].flatMap((d) => [`rising.${d.id}`, ...(d.kind === 'government' && d.as ? [`rising.${d.id}.over`, `nation.${d.as}`, `nation.${d.as}.adj`] : []), ...(d.help ?? []).flatMap((h) => [...(h.as ? [`nation.${h.as}`] : []), ...(h.tell ? [`rising.${d.id}.${h.nation}`] : [])])]);
    expect(keys.filter((k) => !(k in en))).toEqual([]);
    // And none for what no start's file has.
    expect(Object.keys(en).filter((k) => k.startsWith('rising.') && !keys.includes(k))).toEqual([]);
  });
});

describe('what a rising does (ROADMAP R521)', () => {
  it('a people rises with half the garrison; its friend comes, breaks a pledge, and goes home with a truce, the pledge standing again at the peace', () => {
    const s = world();
    const w = s.world;
    only(w, [{ ...MILAN, help: [{ nation: 'TUS', days: [2, 2], chance: 1, until: [5, 5] }] }]);
    const pledge = (): boolean => w.alliances.guarantees.some((g) => g.guarantor === id('HAB') && g.target === id('TUS'));
    expect(pledge()).toBe(true);
    s.step(49);
    expect(w.nations.cols.living[id('LOM')]).toBe(1);
    expect(warBetween(w, 'LOM', 'HAB')?.rising).toEqual({ of: id('LOM'), friends: [], end: 'land', lapsed: [] });
    s.step(48);
    expect(warBetween(w, 'LOM', 'HAB')!.rising!.friends).toEqual([id('TUS')]);
    expect(w.wars.atWar(id('TUS'), id('HAB'))).toBe(true);
    expect(pledge()).toBe(false);
    s.step(72);
    expect(w.wars.atWar(id('TUS'), id('HAB'))).toBe(false);
    expect(truce(w, 'TUS', 'HAB')).toBe(true);
    expect(w.wars.atWar(id('LOM'), id('HAB'))).toBe(true);
    // The risen gone, the war ends; the pledge stands again.
    w.nations.cols.gold[id('LOM')] = -1;
    for (let d = 0; d < 60 && w.wars.atWar(id('LOM'), id('HAB')); d++) s.step(24);
    expect(w.wars.atWar(id('LOM'), id('HAB'))).toBe(false);
    expect(pledge()).toBe(true);
  }, 60_000);

  it('a nation the player leads goes to help only where the player leaves its diplomacy to it', () => {
    for (const [layers, comes] of [[PLAYER_AI_DEFAULT, true], [PLAYER_AI_DEFAULT & ~AiLayer.diplomacy, false]] as const) {
      const s = world();
      only(s.world, [{ ...MILAN, help: [{ nation: 'SRD', days: [1, 1], chance: 1 }] }]);
      s.command({ kind: 'setPlayer', nation: id('SRD') });
      s.command({ kind: 'setPlayerAi', layers });
      s.step(73);
      expect(warBetween(s.world, 'LOM', 'HAB')).toBeDefined();
      expect(s.world.wars.atWar(id('SRD'), id('HAB'))).toBe(comes);
    }
  }, 60_000);

  it('a government falls: its state has another name and disorder; put back by the one in its capital it is that one\'s vassal, and no land changes hands', () => {
    const s = world();
    const w = s.world;
    only(w, [{ id: 'rome', kind: 'government', nation: 'PAP', seat: 'ITA-5422', date: '1848-01-02', days: 0, chance: 1, months: 8, as: 'RMR', garrison: 60, help: [{ nation: 'FRA', against: true, days: [2, 2], chance: 1 }] }]);
    const owner = w.cells.owner.slice();
    s.step(25);
    expect(w.identities.get(id('PAP'))).toBe('RMR');
    const disorder = (): number => w.buffs.list.filter((b) => b.targetKind === 'nation' && b.target === id('PAP') && b.nameKey === 'buff.revolution').length;
    expect(disorder()).toBe(DISORDER.length);
    s.step(48);
    expect(warBetween(w, 'FRA', 'PAP')?.rising).toMatchObject({ of: id('PAP'), friends: [id('FRA')], end: 'restored' });
    // France in Rome at the hour the day is judged (its garrison would have the cell again within the day).
    s.step(23);
    w.setController(capitalCell(w, id('PAP')), id('FRA'), false, FlipCause.other);
    s.step(1);
    expect(w.identities.has(id('PAP'))).toBe(false);
    expect(disorder()).toBe(0);
    expect([w.nations.cols.overlord[id('PAP')], w.nations.cols.autonomy[id('PAP')]]).toEqual([id('FRA'), 60]);
    expect(w.wars.list.filter((x) => x.rising)).toEqual([]);
    expect(w.cells.owner.every((o, c) => o === owner[c])).toBe(true);
    // Its end is told by its headline.
    const told: number[] = [];
    for (let i = 0; i < w.history.length; i++) if (w.history.rows[i * HISTORY_STRIDE + 1] === EventKind.Rising) told.push(w.history.rows[i * HISTORY_STRIDE + 2]!);
    expect(told).toEqual([1, 2]);
  }, 60_000);

  it('a vassal beaten is under its overlord again with all its land, whoever stood on it (ROADMAP R523)', () => {
    const s = world();
    const w = s.world;
    only(w, [{ id: 'bucharest', kind: 'vassal', nation: 'WLC', seat: 'ROU-128', date: '1848-01-02', days: 0, chance: 1 }]);
    const owner = w.cells.owner.slice();
    s.step(48);
    expect(w.nations.cols.overlord[id('WLC')]).toBe(0);
    expect(warBetween(w, 'WLC', 'SRB')?.rising).toMatchObject({ of: id('WLC'), end: 'vassal' });
    // Serbia, in that war as the Ottomans' vassal, stands on the west of it, they on the rest but its capital.
    const cells = [...owner.keys()].filter((c) => owner[c] === id('WLC'));
    const [middle, capital] = [cells.map((c) => c % w.cells.w).sort((a, b) => a - b)[cells.length >> 1]!, capitalCell(w, id('WLC'))];
    for (const c of cells) if (c !== capital) w.setController(c, id(c % w.cells.w < middle ? 'SRB' : 'OTT'), false, FlipCause.other);
    s.step(24);
    expect(warBetween(w, 'WLC', 'OTT')).toBeUndefined();
    expect(w.nations.cols.overlord[id('WLC')]).toBe(id('OTT'));
    expect(w.cells.owner.every((o, c) => o === owner[c])).toBe(true);
    expect(cells.every((c) => w.cells.controller[c] === id('WLC'))).toBe(true);
  }, 60_000);

  it('put down, its war ends in that hour and those who came for it go home: what they stood on of its land is the ruler\'s (ROADMAP R527)', () => {
    const s = world();
    const w = s.world;
    only(w, [{ ...MILAN, help: [{ nation: 'SRD', days: [1, 1], chance: 1 }] }]);
    s.step(73);
    expect(warBetween(w, 'LOM', 'HAB')!.rising!.friends).toEqual([id('SRD')]);
    // Sardinia stands on the west of it, Austria on the rest and in its capital.
    const { owner, controller } = w.cells;
    const cells = [...owner.keys()].filter((c) => owner[c] === id('LOM'));
    const [middle, capital] = [cells.map((c) => c % w.cells.w).sort((a, b) => a - b)[cells.length >> 1]!, capitalCell(w, id('LOM'))];
    for (const c of cells) w.setController(c, id(c !== capital && c % w.cells.w < middle ? 'SRD' : 'HAB'), false, FlipCause.other);
    expect(cells.some((c) => controller[c] === id('SRD'))).toBe(true);
    s.step(1);
    expect(w.nations.cols.living[id('LOM')]).toBe(0);
    expect(w.wars.list.filter((x) => x.rising)).toEqual([]);
    expect(truce(w, 'SRD', 'HAB')).toBe(true);
    expect(cells.every((c) => owner[c] === id('HAB') && controller[c] === id('HAB'))).toBe(true);
  }, 60_000);

  it('put down, what those who came against it stood on is its ruler\'s too, whoever came for it and whoever took its last town (ROADMAP R567)', () => {
    const against = { nation: 'BAV', against: true as const, days: [1, 1] as [number, number], chance: 1 };
    for (const [help, last] of [[[against], 'HAB'], [[against, { nation: 'SRD', days: [1, 1] as [number, number], chance: 1 }], 'HAB'], [[against], 'BAV']] as const) {
      const s = world();
      const w = s.world;
      only(w, [{ ...MILAN, help: [...help] }]);
      s.step(73);
      expect([...warBetween(w, 'LOM', 'HAB')!.rising!.friends].sort((a, b) => a - b)).toEqual(help.map((h) => id(h.nation)).sort((a, b) => a - b));
      const { owner, controller, w: width } = w.cells;
      const cells = [...owner.keys()].filter((c) => owner[c] === id('LOM'));
      const across = cells.map((c) => c % width).sort((a, b) => a - b);
      const [west, east, capital] = [across[Math.floor(cells.length / 3)]!, across[Math.floor((2 * cells.length) / 3)]!, capitalCell(w, id('LOM'))];
      // Bavaria stands on the east of it, who came for it on the west, Austria on the rest; its last town is the ruler's or Bavaria's.
      for (const c of cells) w.setController(c, id(c === capital ? last : c % width >= east ? 'BAV' : c % width < west ? help.at(-1)!.nation : 'HAB'), false, FlipCause.other);
      expect(cells.filter((c) => controller[c] === id('BAV')).length).toBeGreaterThan(cells.length / 5);
      // (Of a cell that is no province's middle it is the master still, where Bavaria comes to its last town: by that it ends, and not for want of any land.)
      const kept = last === 'BAV' ? cells.find((c) => c !== capital && !navOf(w).graph.centre.includes(c))! : -1;
      if (kept >= 0) w.setController(kept, id('LOM'), false, FlipCause.other);
      s.step(1);
      expect(w.nations.cols.living[id('LOM')]).toBe(0);
      expect(w.wars.list.filter((x) => x.rising)).toEqual([]);
      expect(cells.filter((c) => owner[c] !== id('HAB') || controller[c] !== id('HAB')).length).toBe(0);
    }
  }, 60_000);

  it('put down with nobody beside it any more, the pledge that its rising broke stands again, though no peace is signed (ROADMAP R567)', () => {
    const s = world();
    const w = s.world;
    only(w, [{ ...MILAN, help: [{ nation: 'TUS', days: [2, 2], chance: 1, until: [5, 5] }] }]);
    const pledge = (): boolean => w.alliances.guarantees.some((g) => g.guarantor === id('HAB') && g.target === id('TUS'));
    s.step(169);
    const { sides, rising } = warBetween(w, 'LOM', 'HAB')!;
    expect([sides.flat().sort((a, b) => a - b), rising!.lapsed, pledge()]).toEqual([[id('LOM'), id('HAB')].sort((a, b) => a - b), [[id('HAB'), id('TUS')]], false]);
    const { owner } = w.cells;
    for (let c = 0; c < owner.length; c++) if (owner[c] === id('LOM')) w.setController(c, id('HAB'), false, FlipCause.other);
    w.out.events.length = 0;
    s.step(1, (x) => {
      for (let i = 0; i < x.out.events.length; i += 6) expect(x.out.events[i + 1]).not.toBe(EventKind.PeaceSigned);
    });
    expect([w.nations.cols.living[id('LOM')], w.wars.list.filter((x) => x.rising).length, pledge()]).toEqual([0, 0, true]);
  }, 60_000);

  /** Milan risen on the third day with Sardinia beside it from the fifth to the eighth, played to hour `h` and one more: what the checker of the risings says of that hour (its rules `drawn` and `armist`), by what it told. */
  const checked = (h: number): { w: World; events: readonly number[]; said: (e?: readonly number[]) => string[] } => {
    checking('1848');
    const s = world();
    const w = s.world;
    only(w, [{ ...MILAN, help: [{ nation: 'SRD', days: [2, 2], chance: 1, until: [5, 5], tell: true }] }]);
    s.step(h);
    const was = keep(w);
    let events: number[] = [];
    s.step(1, (x) => {
      events = x.out.events.slice();
    });
    return { w, events, said: (e = events) => hourBreaks(w, was, e, new Set()).filter((l) => /^(drawn|armist):/.test(l)) };
  };

  it('its checker speaks where a power told as coming is not in that war, unless it joined and had its peace in that very hour (ROADMAP R567)', () => {
    const { w, events, said } = checked(96);
    const war = warBetween(w, 'LOM', 'HAB')!;
    expect(war.sides.flat()).toContain(id('SRD'));
    expect(said()).toEqual([]);
    // That war is over by the hour's end: with no peace told, that is no coming.
    w.wars.end(war);
    const gone = ['drawn: milan: SRD told as coming and not in its war'];
    expect(said()).toEqual(gone);
    const peace = (a: string, b: string): number[] => [w.tick - 1, EventKind.PeaceSigned, id(a), id(b), 0, 0];
    expect(said([...events, ...peace('HAB', 'LOM')])).toEqual([]);
    // The peace of another war is none of its own; nor is that of its war, where it never joined.
    expect(said([...events, ...peace('DEN', 'PRE')])).toEqual(gone);
    const joined = events.findIndex((k, i) => i % 6 === 1 && k === EventKind.WarJoined && events[i + 1] === id('SRD'));
    expect(joined).toBeGreaterThan(0);
    expect(said([...events.slice(0, joined - 1), ...events.slice(joined + 5), ...peace('HAB', 'LOM')])).toEqual(gone);
  }, 60_000);

  it('its checker speaks of what the risen hold beyond their own when their help has gone home, but not of where a formation of theirs stands (ROADMAP R567)', () => {
    const { w, said } = checked(168);
    expect(warBetween(w, 'LOM', 'HAB')!.sides.map((side) => side.length)).toEqual([1, 1]);
    expect(said()).toEqual([]);
    const { owner, controller, province, w: width } = w.cells;
    const { nation, x, y } = w.formations.cols;
    const own = new Set(w.provinces.provincesOf(id('LOM')));
    const mine = w.formations.ids().filter((f) => nation[f] === id('LOM'));
    expect(mine.length).toBeGreaterThan(0);
    const far = [...owner.keys()].find((c) => owner[c] === id('HAB') && controller[c] === id('HAB') && !own.has(province[c]!) && mine.every((f) => Math.hypot(x[f]! - (c % width), y[f]! - Math.floor(c / width)) > 8))!;
    w.setController(far, id('LOM'), false, FlipCause.other);
    const there = (f: number): void => void ([x[f], y[f]] = [(far % width) + 0.5, Math.floor(far / width) + 0.5]);
    // One of Austria's by it is no reason for them to have it.
    there(w.formations.ids().find((f) => nation[f] === id('HAB') && !w.offLand(f))!);
    expect(said()).toEqual(['armist: LOM holds 1 cells of HAB beyond its own, its help gone home']);
    there(mine[0]!);
    expect(said()).toEqual([]);
  }, 60_000);

  it('put down, those who came to help its ruler have a truce with those who came for it, though not with one they fight still (ROADMAP R538)', () => {
    for (const elsewhere of [false, true]) {
      const s = world();
      const w = s.world;
      only(w, [{ ...MILAN, help: [{ nation: 'SRD', days: [1, 1], chance: 1 }, { nation: 'TUS', days: [1, 1], chance: 1 }, { nation: 'BAV', against: true, days: [1, 1], chance: 1 }] }]);
      s.step(73);
      const war = warBetween(w, 'LOM', 'HAB')!;
      expect([...war.rising!.friends].sort((a, b) => a - b)).toEqual([id('SRD'), id('TUS'), id('BAV')].sort((a, b) => a - b));
      // (No help comes from who is at war with one there already: they came to it since, as an ally's friends do.)
      if (elsewhere) w.wars.start([id('SRD')], [id('BAV')], w.tick);
      war.score = war.sides[0].includes(id('HAB')) ? 100 : -100;
      makePeace(w, war);
      expect(w.nations.cols.living[id('LOM')]).toBe(0);
      expect([truce(w, 'SRD', 'HAB'), truce(w, 'TUS', 'HAB'), truce(w, 'BAV', 'TUS')]).toEqual([true, true, true]);
      expect([w.wars.atWar(id('SRD'), id('BAV')), truce(w, 'BAV', 'SRD')]).toEqual([elsewhere, !elsewhere]);
    }
  }, 60_000);

  it('beaten at the table, its army lays down its arms and is not its ruler\'s; what those who came for it stood on is (ROADMAP R527)', () => {
    const s = world();
    const w = s.world;
    only(w, [{ ...MILAN, help: [{ nation: 'SRD', days: [1, 1], chance: 1 }] }]);
    s.step(73);
    const war = warBetween(w, 'LOM', 'HAB')!;
    const f = w.formations.cols;
    const of = (tag: string): number[] => w.formations.ids().filter((i) => f.nation[i] === id(tag));
    const [austrians, lombards] = [of('HAB'), of('LOM')];
    expect(lombards.length).toBeGreaterThan(5);
    const [men, pool] = [lombards.reduce((n, i) => n + f.strength[i]!, 0), w.nations.cols.manpower[id('HAB')]!];
    const { owner, controller } = w.cells;
    const cells = [...owner.keys()].filter((c) => owner[c] === id('LOM'));
    const middle = cells.map((c) => c % w.cells.w).sort((a, b) => a - b)[cells.length >> 2]!;
    for (const c of cells) w.setController(c, id(c % w.cells.w < middle ? 'SRD' : 'HAB'), false, FlipCause.other);
    war.score = war.sides[0].includes(id('HAB')) ? 95 : -95;
    makePeace(w, war);
    expect(w.nations.cols.living[id('LOM')]).toBe(0);
    expect(of('HAB').sort((a, b) => a - b)).toEqual(austrians.sort((a, b) => a - b));
    expect(lombards.some((i) => w.formations.has(i))).toBe(false);
    expect(w.nations.cols.manpower[id('HAB')]! - pool).toBeCloseTo(men, 0);
    expect(cells.every((c) => owner[c] === id('HAB') && controller[c] === id('HAB'))).toBe(true);
  }, 60_000);

  it('the fortresses in the land that rises stay their ruler\'s with who is in them, but for those that go over; of the rest of the garrison the share goes over (ROADMAP R528)', () => {
    const s = world();
    const w = s.world;
    const pest = DEFS.find((d) => d.id === 'pest')! as RisingDef & { kind: 'people' };
    only(w, [{ id: 'pest', kind: 'people', nation: 'HUN', from: 'HAB', date: '1848-01-03', days: 0, chance: 1, seat: pest.seat, over: pest.over, raises: pest.raises }]);
    const f = w.formations.cols;
    const fort = (name: string): Fortress => w.forts!.of(w).find((t) => t.name === name)!;
    const [temesvar, komorn] = [fort('Temesvár'), fort('Komorn')];
    const put = (t: Fortress, n: number): number[] => {
      const some = w.formations.ids().filter((i) => f.nation[i] === id('HAB') && !w.offLand(i) && !shelterOf(w, i)).slice(0, n);
      for (const i of some) [f.x[i], f.y[i], f.moving[i]] = [(t.cell % w.cells.w) + 0.5, Math.floor(t.cell / w.cells.w) + 0.5, 0];
      return some;
    };
    const loyal = put(temesvar, 4);
    const others = put(komorn, 4);
    s.step(49);
    const [HAB, HUN] = [id('HAB'), id('HUN')];
    expect(warBetween(w, 'HUN', 'HAB')?.rising?.of).toBe(HUN);
    for (const c of worksOf(w, temesvar)) expect([w.cells.owner[c], w.cells.controller[c]]).toEqual([HUN, HAB]);
    expect(loyal.map((i) => [f.nation[i], shelterOf(w, i)?.name])).toEqual(loyal.map(() => [HAB, 'Temesvár']));
    expect(holderOf(w, komorn)).toBe(HUN);
    // Who did not go over with it is out of it.
    for (const i of others) expect(shelterOf(w, i) === komorn).toBe(f.nation[i] === HUN);
  }, 60_000);

  it('a people with a fortress of its own that stands neither lays down its arms nor sues, however little land it has; crushed it goes back whole, whatever it holds (ROADMAP R528)', () => {
    const s = world();
    const w = s.world;
    only(w, [{ ...MILAN, id: 'venice', nation: 'VNE', seat: 'ITA-5461', provinces: ['ITA-5461', 'ITA-5463', 'ITA-5462', 'ITA-5466', 'ITA-5465', 'ITA-5467', 'ITA-5455'], over: 0, raises: { militia_brigade: 1 } }]);
    s.step(73);
    const [HAB, VNE] = [id('HAB'), id('VNE')];
    const war = warBetween(w, 'VNE', 'HAB')!;
    const venice = w.forts!.of(w).find((t) => t.name === 'Venice')!;
    const works = new Set(worksOf(w, venice));
    const { owner, controller } = w.cells;
    const land = [...owner.keys()].filter((c) => owner[c] === VNE);
    for (const c of land) w.setController(c, works.has(c) ? VNE : HAB, false, FlipCause.other);
    const risen = war.sides[0].includes(VNE) ? 0 : 1;
    war.exhaustion[risen] = 95;
    s.step(24 * 5);
    expect(w.wars.list).toContain(war);
    expect([...works].some((c) => controller[c] === VNE)).toBe(true);
    // All of its land in its hands, and its army broken in the field.
    for (const c of land) w.setController(c, VNE, false, FlipCause.other);
    war.score = risen === 0 ? -95 : 95;
    makePeace(w, war);
    expect(w.nations.cols.living[VNE]).toBe(0);
    expect(land.every((c) => owner[c] === HAB && controller[c] === HAB)).toBe(true);
  }, 60_000);

  it('nobody declares on a republic it has no way to: Prussia comes to Baden with one who borders it, and not alone (ROADMAP R523)', () => {
    const come = (nation: string, day: number): RisingHelp => ({ nation, against: true, days: [day, day], chance: 1 });
    const against = (help: RisingHelp[]): (string | false)[] => {
      const s = world();
      only(s.world, [{ id: 'karlsruhe', kind: 'government', nation: 'BAD', seat: '48-baden', date: '1848-01-02', days: 0, chance: 1, months: 8, as: 'BDR', help }]);
      s.step(24 * 5);
      expect(s.world.identities.get(id('BAD'))).toBe('BDR');
      return ['HED', 'PRE'].map((t) => warBetween(s.world, t, 'BAD') !== undefined && t);
    };
    expect(against([come('PRE', 2)])).toEqual([false, false]);
    expect(against([come('HED', 2), come('PRE', 3)])).toEqual(['HED', 'PRE']);
  }, 60_000);

  it('its headline stands alone in the ticker for the day it comes, and so does that of a power that comes; what they did is under them in the history', () => {
    const s = world();
    const w = s.world;
    only(w, [{ ...MILAN, help: [{ nation: 'SRD', days: [2, 2], chance: 1, tell: true }, { nation: 'MOD', days: [2, 2], chance: 1 }] }]);
    const name = (n: number): string => `nation.${NATIONS_1848[n - 1]!.tag}`;
    const ticker = (): string[] => tickerRows(w, name).map(historyText);
    // The page of 1848 calls its states by their short names (R558).
    callShort(true);
    s.step(49);
    expect(ticker()).toEqual([en['rising.milan']]);
    s.step(48);
    expect(ticker()).toEqual([en['rising.milan'], en['rising.milan.SRD']]);
    const told = historyRows(w, name, () => '').map(historyText);
    expect(told).toEqual(expect.arrayContaining(['Lombardy returned', 'Austria went to war with Lombardy, which had risen against it', 'Sardinia came to the help of Lombardy', 'Modena came to the help of Lombardy']));
    // A headline first, then what it did.
    expect(told.indexOf(en['rising.milan'])).toBeLessThan(told.indexOf('Austria went to war with Lombardy, which had risen against it'));
  }, 60_000);

  it('the nation it befalls is alerted by its headline, once, and nobody else is; the director goes to each once', () => {
    const s = world();
    const w = s.world;
    only(w, [
      { ...MILAN, help: [{ nation: 'SRD', days: [1, 1], chance: 1, tell: true }] },
      { id: 'vienna', kind: 'government', nation: 'HAB', seat: 'AUT-2331', date: '1848-01-02', days: 0, chance: 1, months: 8 },
      { id: 'bucharest', kind: 'vassal', nation: 'WLC', seat: 'ROU-128', date: '1848-01-03', days: 0, chance: 1 },
    ]);
    s.step(73);
    const alerts = (t: string): string[] => alertRows(w, 0, id(t), (n) => `nation.${NATIONS_1848[n - 1]!.tag}`).map(historyText);
    expect(alerts('HAB')).toEqual([en['rising.vienna'], en['rising.milan']]);
    expect(alerts('OTT')).toEqual([en['rising.bucharest']]);
    expect(alerts('WLC')).toEqual([en['rising.bucharest']]);
    expect(alerts('SRD')).toEqual([en['rising.milan.SRD'], 'Sardinia came to the help of Lombardy']);
    expect(alerts('ENG')).toEqual([]);
    // The director goes to each once: a war's shot, with its two armies, under the headline.
    const shots = directorRows(w, 0, () => 'x').map((r) => [r.kind, historyText(r)]);
    expect(shots).toEqual([
      [EventKind.Rising, en['rising.vienna']],
      [EventKind.WarDeclared, en['rising.milan']],
      [EventKind.WarDeclared, en['rising.bucharest']],
      [EventKind.Rising, en['rising.milan.SRD']],
    ]);
  }, 60_000);

  it('a revolt that no headline tells: its ruler is alerted of it, and the director, the ticker and the history say, that they rose (ROADMAP R569)', () => {
    const s = world();
    const w = s.world;
    only(w, []);
    s.command({ kind: 'spawnRevolt', province: w.cells.province[capitalCell(w, id('FRA'))]! });
    s.step(1);
    const name = (n: number): string => (NATIONS_1848[n - 1] ? `nation.${NATIONS_1848[n - 1]!.tag}` : '=The risen');
    const rose = 'The risen broke away from France';
    for (const rows of [alertRows(w, 0, id('FRA'), name), directorRows(w, 0, name), tickerRows(w, name)]) expect(rows.map(historyText)).toEqual([rose]);
    expect(alertRows(w, 0, id('PRE'), name)).toEqual([]);
    expect(historyRows(w, name, () => '').map(historyText)).toEqual([rose, 'France went to war with The risen, which had risen against it']);
  }, 60_000);

  it('comes in a town that those it rises against hold: each does at the start, and with another in the town it does not', () => {
    const s = world();
    const w = s.world;
    const seat = (d: RisingDef): number => navOf(w).graph.centre[w.risings!.province(d.seat)] ?? -1;
    expect(DEFS.filter((d) => w.cells.owner[seat(d)] !== id(d.kind === 'people' ? d.from : d.nation)).map((d) => d.id)).toEqual([]);
    only(w, [PARIS]);
    s.step(24);
    w.setController(seat(PARIS), id('ENG'), false, FlipCause.other);
    s.step(1);
    expect(w.identities.has(id('FRA'))).toBe(false);
    expect(tickerRows(w, () => 'France')).toEqual([]);
  }, 60_000);

  it('a republic has its end on its day: its state takes its old name again', () => {
    const s = world();
    const w = s.world;
    only(w, [PARIS]);
    s.step(25);
    expect(w.identities.get(id('FRA'))).toBe('FRR');
    s.step(48);
    expect(w.identities.has(id('FRA'))).toBe(false);
  }, 60_000);

  it('the ruler holds two years however worn, and ahead of the risen refuses their suit; no other war knows either rule', () => {
    const s = world();
    const w = s.world;
    only(w, [MILAN]);
    s.step(49);
    const war = warBetween(w, 'LOM', 'HAB')!;
    const ruler = war.sides[0].includes(id('HAB')) ? 0 : 1;
    const ahead = ruler === 0 ? 40 : -40;
    expect(refusesSuit({ ...war, score: ahead, exhaustion: [10, 10] }, ruler, w.tick)).toBe(true);
    expect(refusesSuit({ ...war, score: ahead, exhaustion: [10, 10], rising: undefined } as never, ruler, w.tick)).toBe(false);
    expect(refusesSuit({ ...war, score: -ahead, exhaustion: [10, 10] }, ruler, w.tick)).toBe(false);
    // Austria worn out: its men a tenth of what they were at the first.
    const worn = (days: number): boolean => {
      war.startTick = w.tick - days * 24;
      war.startMen[ruler] = 1e8;
      s.step(24);
      return w.wars.list.includes(war);
    };
    expect(worn(RULER_HOLDS_DAYS - 30)).toBe(true);
    expect(worn(RULER_HOLDS_DAYS + 30)).toBe(false);
  }, 60_000);

  it('nor does it take their suit in those years before they are crushed, however worn they are, unless it is broke (ROADMAP R523)', () => {
    const wornOut = (days: number, gold?: number): boolean => {
      const s = world();
      const w = s.world;
      only(w, [MILAN]);
      s.step(49);
      const war = warBetween(w, 'LOM', 'HAB')!;
      war.startTick = w.tick - days * 24;
      war.startMen[war.sides[0].includes(id('LOM')) ? 0 : 1] = 1e8;
      if (gold !== undefined) w.nations.cols.gold[id('HAB')] = gold;
      s.step(24);
      return w.wars.list.includes(war);
    };
    expect(wornOut(RULER_HOLDS_DAYS - 30)).toBe(true);
    expect(wornOut(RULER_HOLDS_DAYS - 30, -1e6)).toBe(false);
    expect(wornOut(RULER_HOLDS_DAYS + 30)).toBe(false);
  }, 60_000);

  it('a rising\'s war is nobody\'s opening; another war is', () => {
    const s = world();
    const w = s.world;
    only(w, [MILAN]);
    s.step(49);
    const asked = (): number => warUtility(w, id('FRA'), id('HAB'), 100, 100, 0, 0).opportunity;
    expect(asked()).toBe(0);
    declareWar(w, id('SRB'), id('HAB'), true);
    expect(asked()).toBe(OPPORTUNITY);
  }, 60_000);

  it('the garrisons stay where they stand until 1850: the AI leaves them, the player may move them', () => {
    const s = world();
    const w = s.world;
    const f = w.formations.cols;
    const until = tickOf('1850-01-01');
    const kept = [...w.playerOrders].filter(([, o]) => o.kind === PlayerOrderKind.kept);
    expect(kept.length).toBeGreaterThan(100);
    expect(kept.filter(([, o]) => o.until !== until)).toEqual([]);
    // Of the five powers and those with a war at the door, a part of each army; of the others none need it.
    expect(new Set(kept.map(([i]) => f.nation[i])).has(id('HAB'))).toBe(true);
    const at = new Map(kept.map(([i]) => [i, [f.x[i], f.y[i]]]));
    only(w, []);
    s.step(24 * 20);
    expect([...at].filter(([i, [x, y]]) => f.x[i] !== x || f.y[i] !== y).map(([i]) => i)).toEqual([]);
  }, 60_000);
});

describe('the revolutions played (ROADMAP R521)', () => {
  it.each([3, 10])('seed %i: two years and a quarter, no rule of theirs or of war and peace broken', (seed) => {
    const run = playRisings(seed, 820);
    expect(run.lines).toEqual([]);
    expect(run.came.length).toBeGreaterThanOrEqual(8);
    expect(run.came[0]!.tick).toBeLessThan(tickOf('1848-03-01'));
    // Every one the seed drew, that the world still allowed, and none beside.
    const ids = drawn(seed).map((x) => x.def.id);
    expect(run.came.filter((c) => !ids.includes(c.id))).toEqual([]);
    expect(run.world.nations.cols.living[id('HAB')]).toBe(1);
  }, 240_000);

  it('the checker knows whose war land changed hands in: another\'s that ends in the same hour is not this one\'s (ROADMAP R538)', () => {
    const [PRE, POL, DEN, SHO] = [id('PRE'), id('POL'), id('DEN'), id('SHO')];
    const all = (sides: Record<number, [number[], number[]]>): Pick<Was, 'all'> => ({ all: new Map(Object.entries(sides).map(([k, v]) => [Number(k), { sides: v, short: false, stands: 0, frontless: 0, arms: 0 }])) });
    // Prussia is Holstein's friend in war 5; Posen is its own war 4.
    const both = all({ 4: [[PRE], [POL]], 5: [[DEN], [SHO, PRE]] });
    expect([fought(both, POL, PRE, 5), fought(both, PRE, POL, 5)]).toEqual([true, true]);
    // What it took of Denmark is of war 5, and of one it fought nowhere, no war's.
    expect([fought(both, DEN, PRE, 5), fought(both, SHO, PRE, 5), fought(all({ 5: [[DEN], [SHO, PRE]] }), POL, PRE, 5)]).toEqual([false, false, false]);
  });

  it('saved and loaded in the midst of them, a game goes on as it was', () => {
    const a = world(7);
    a.step(24 * 90);
    const bytes = a.save();
    const b = world(7);
    b.load(bytes);
    expect(b.world.wars.list.some((x) => x.rising)).toBe(true);
    a.step(24 * 40);
    b.step(24 * 40);
    expect(b.hash()).toBe(a.hash());
  }, 120_000);
});
