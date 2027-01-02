import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { AiLayer } from '../../src/sim/ai/layers';
import { budgetOf, economicAi } from '../../src/sim/ai/economic';
import { HOLLOW_MEN } from '../../src/sim/ai/hollow';
import { invasionAi } from '../../src/sim/ai/invasion';
import { massPoints, massStep } from '../../src/sim/ai/massing';
import { strengths } from '../../src/sim/ai/strategic';
import { awaitsMen, callUp, fillOf, keptMen, leaveOf, takeClass } from '../../src/sim/footing';
import { BUILD_MIX_1805, SCENARIO_1805, TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { BUILD_MIX_1848, SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { eliminateNation } from '../../src/sim/systems/capitals';
import { bleedFormation, destroyFormation, elementIndex, equipFormation, recomputeStrength } from '../../src/sim/systems/elements';
import { cellOf } from '../../src/sim/data/terrain';
import { monthlyAccounts, UPKEEP_SCALE } from '../../src/sim/systems/economy';
import { PEACE_CE, WAR_CE } from '../../src/sim/systems/efficiency';
import { annexNation, integratePuppet } from '../../src/sim/systems/puppets';
import { soldiersOf } from '../../src/sim/systems/research';
import { declareWar, menLost, menOf, warSystem } from '../../src/sim/systems/war';
import { applyCommand } from '../../src/sim/tick';
import { Domain, PlayerOrderKind, portSeaOf, type World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import type { OldWorld } from '../helpers/europeFiles';
import { FootingBook } from '../helpers/footingInvariants';
import { apart, atWar, cellAt, stand, W } from '../helpers/generals1805';
import { id1805, id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R589: after a war the men go home, and a war calls them back (`src/sim/footing.ts`).

const RULE = SCENARIO_1848.warfare!.footing!;
const PRE = id('PRE');
const start = (scenario: OldWorld = '1848'): World => {
  const w = new Sim({ scenario, seed: 1, assets: loadAssets(scenario, 'S'), options: { size: 'S' } }).world;
  // Nobody orders anything new: a treasury of two months' income, under what each keeps in hand, and a pool for all. (Combat efficiency as at the first month's end: a peace's, which costs nothing.)
  for (const n of w.nations.ids()) [w.nations.cols.gold[n], w.nations.cols.manpower[n], w.nations.cols.efficiency[n]] = [2 * w.nations.cols.income[n]!, 200_000, w.wars.fights(n) ? WAR_CE : PEACE_CE];
  return w;
};
const of = (w: World, n: number): number[] => w.formations.ids().filter((i) => w.formations.cols.nation[i] === n && !w.isFleet(i) && !w.isWing(i));
const men = (w: World, n: number): number => of(w, n).reduce((s, i) => s + w.formations.cols.strength[i]!, 0);
const full = (w: World, i: number): number => w.rules!.templates[w.formations.cols.template[i]!]!.manpower;
const pool = (w: World, n: number): number => w.nations.cols.manpower[n]!;
/** The first of the `k`th month after the start, and what the AI's economy does on it. */
const month = (w: World, k: number, mix = BUILD_MIX_1848, from = Date.UTC(1848, 0, 1)): void => {
  const day = new Date(from);
  (w as { tick: number }).tick = Math.round((Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + k, 1) - from) / 36e5);
  economicAi(w.rules!.tables, mix)(w);
};
/** Nation `n`'s army costs twice what it did as the game began, for what it takes in. */
const grown = (w: World, n: number): void => {
  w.footing.get(n)!.share /= 2;
};
const fillNow = (w: World, n: number): number => {
  const { tables } = w.rules!;
  const all = of(w, n).reduce((s, i) => s + UPKEEP_SCALE * tables.templateUpkeep[w.formations.cols.template[i]!]!, 0);
  return fillOf(w, n, budgetOf(w, n, monthlyAccounts(w, tables)).income, all);
};

describe('the footing of peace (ROADMAP R589)', () => {
  it('is what each army cost as the game began, and while none has grown nobody goes home', () => {
    const w = start();
    const powers = ['PRE', 'FRA', 'HAB', 'RUE', 'ENG', 'OTT', 'SRD', 'ESP'].map(id);
    for (const n of powers) expect(fillNow(w, n), String(n)).toBeGreaterThan(0.97);
    const before = powers.map((n) => men(w, n));
    month(w, 1);
    expect(powers.map((n) => leaveOf(w, n))).toEqual(powers.map(() => 0));
    expect(powers.map((n) => men(w, n))).toEqual(before);
  }, 60_000);

  it('sends home a tenth of a formation a month, down to its part, into the pool and to the man', () => {
    const w = start();
    grown(w, PRE);
    const [had, inPool, weighed] = [men(w, PRE), pool(w, PRE), strengths(w)[PRE]!];
    const each = new Map(of(w, PRE).map((i) => [i, w.formations.cols.strength[i]!]));
    month(w, 1);
    for (const [i, s] of each) {
      const gone = s - w.formations.cols.strength[i]!;
      expect(gone).toBeGreaterThan(0.05 * full(w, i));
      expect(gone).toBeLessThanOrEqual(RULE.month * full(w, i));
    }
    // To the man (a formation's strength is a whole number, a gun's crew is not).
    const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(each.size);
    near(leaveOf(w, PRE), had - men(w, PRE));
    near(pool(w, PRE) - inPool, leaveOf(w, PRE));
    near(pool(w, PRE) - inPool, had - men(w, PRE));
    // Who weighs a war counts them.
    near(strengths(w)[PRE]!, weighed);
    for (let k = 2; k <= 9; k++) month(w, k);
    const fill = fillNow(w, PRE);
    expect(fill).toBeGreaterThan(0.45);
    expect(fill).toBeLessThan(0.6);
    for (const i of each.keys()) {
      const s = w.formations.cols.strength[i]!;
      expect(s).toBeGreaterThanOrEqual(keptMen(w, i, fill) - 1);
      expect(s).toBeLessThan(keptMen(w, i, fill) + 0.06 * full(w, i));
      expect(s).toBeGreaterThanOrEqual(HOLLOW_MEN);
    }
    near(pool(w, PRE) - inPool, leaveOf(w, PRE));
    near(pool(w, PRE) - inPool, had - men(w, PRE));
    near(strengths(w)[PRE]!, weighed);
  }, 60_000);

  it('a war has them back in four weeks, a part of them each day, for no gold', () => {
    const w = start();
    grown(w, PRE);
    const [had, inPool] = [men(w, PRE), pool(w, PRE)];
    for (let k = 1; k <= 6; k++) month(w, k);
    const home = leaveOf(w, PRE);
    expect(home).toBeGreaterThan(0.3 * had);
    for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
    w.alliances.guarantees = [];
    expect(declareWar(w, PRE, id('DEN'))).not.toBeNull();
    const gold = w.nations.cols.gold[PRE];
    const back: number[] = [];
    for (let d = 1; d <= RULE.days; d++) {
      (w as { tick: number }).tick = (Math.floor(w.tick / 24) + 1) * 24;
      economicAi(w.rules!.tables, BUILD_MIX_1848)(w);
      back.push(men(w, PRE));
      // Who is back is on leave no more.
      if (d < RULE.days / 2) expect(Math.abs(leaveOf(w, PRE) - (home - (back.at(-1)! - (had - home))))).toBeLessThan(0.02 * had);
    }
    // A like part each day: a quarter of them in a week, and none of its formations whole long before the others.
    for (const week of [1, 2, 3]) expect((back[7 * week - 1]! - (had - home)) / home, `week ${week}`).toBeCloseTo(week / 4, 1);
    expect(men(w, PRE)).toBeGreaterThan(had - 0.01 * had);
    for (const i of of(w, PRE)) expect(w.formations.cols.strength[i]!).toBeGreaterThan(0.98 * full(w, i));
    expect(pool(w, PRE)).toBeLessThanOrEqual(inPool + 0.01 * had);
    expect(w.nations.cols.gold[PRE]).toBe(gold);
    // Whoever is told of a war prepared on it, and who prepares one, does the same; one at peace has nobody back.
  }, 60_000);

  it('all of them, the gunners too, where each formation is short of a few: as many a day, by turns', () => {
    const w = start();
    const had = men(w, PRE);
    // As the refills of a peace leave an army at near its whole strength: its battalions full, and two guns of the eight of each battery without a crew.
    const { rules, elements } = w;
    for (const i of of(w, PRE)) {
      for (const e of elementIndex(w).get(i)!) if (rules!.units[elements.cols.unit[e]!]!.menPerUnit > 1) elements.cols.strength[e] = elements.cols.strength[e]! - 2;
      recomputeStrength(w, i);
    }
    w.footing.get(PRE)!.leave = had - men(w, PRE);
    const home = leaveOf(w, PRE);
    expect(home / had).toBeGreaterThan(0.01);
    expect(home / had).toBeLessThan(0.03);
    // A day's men are fewer than serve a gun in each formation: 21.
    expect(home / RULE.days / of(w, PRE).length).toBeLessThan(8);
    w.wars.start([PRE], [id('DEN')], w.tick);
    for (let d = 1; d <= RULE.days; d++) {
      (w as { tick: number }).tick = (Math.floor(w.tick / 24) + 1) * 24;
      const before = leaveOf(w, PRE);
      callUp(w);
      // (And what the last of a day's formations has beside, a crew or its part of the day.)
      expect(before - leaveOf(w, PRE), `day ${d}`).toBeLessThan(1.25 * (home / RULE.days) + 22);
    }
    expect(leaveOf(w, PRE)).toBeLessThan(0.02 * home);
    // (But for one gun: a formation's men are told to the whole man, and a crew is 21 and a quarter.)
    expect(had - men(w, PRE)).toBeLessThan(22);
  }, 60_000);

  it('no recruit is paid for in the place of a man who is on his way back', () => {
    const w = start();
    grown(w, PRE);
    const had = men(w, PRE);
    for (let k = 1; k <= 6; k++) month(w, k);
    for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
    w.alliances.guarantees = [];
    // Eleven days of war, and a month's first, with gold for many.
    w.nations.cols.gold[PRE] = 20 * w.nations.cols.income[PRE]!;
    const first = (Date.UTC(1848, 7, 1) - Date.UTC(1848, 0, 1)) / 36e5;
    (w as { tick: number }).tick = first - 24 * 11;
    expect(declareWar(w, PRE, id('DEN'))).not.toBeNull();
    for (let d = 0; d < 11; d++) {
      callUp(w);
      (w as { tick: number }).tick += 24;
    }
    expect(w.tick).toBe(first);
    const [there, away] = [men(w, PRE), leaveOf(w, PRE)];
    expect(away).toBeGreaterThan(0.2 * had);
    economicAi(w.rules!.tables, BUILD_MIX_1848)(w);
    // That day's part of them, and nobody else.
    expect(Math.abs(men(w, PRE) - there - (away - leaveOf(w, PRE)))).toBeLessThanOrEqual(of(w, PRE).length);
    expect(men(w, PRE) - there).toBeLessThan(0.05 * had);
    // Once they are back a formation that lost men has recruits again.
    for (let d = 1; d <= RULE.days; d++) {
      (w as { tick: number }).tick += 24;
      callUp(w);
    }
    const [i] = of(w, PRE) as [number];
    bleedFormation(w, i, 0.5);
    w.footing.get(PRE)!.leave = 0;
    month(w, 8);
    expect(w.formations.cols.strength[i]!).toBeGreaterThan(0.75 * full(w, i));
  }, 60_000);

  it('called up a second time they take their four weeks again, however few they are', () => {
    const w = start();
    grown(w, PRE);
    for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
    w.alliances.guarantees = [];
    const days = (count: number): void => {
      for (let d = 0; d < count; d++) {
        (w as { tick: number }).tick = (Math.floor(w.tick / 24) + 1) * 24;
        callUp(w);
      }
    };
    for (let k = 1; k <= 4; k++) month(w, k);
    w.massing.set(PRE, { target: id('DEN'), since: w.tick });
    const first = leaveOf(w, PRE);
    days(RULE.days);
    expect(leaveOf(w, PRE)).toBeLessThan(0.02 * first);
    w.massing.delete(PRE);
    month(w, 9);
    const second = leaveOf(w, PRE);
    expect(second).toBeGreaterThan(0);
    expect(second).toBeLessThan(0.5 * first);
    w.massing.set(PRE, { target: id('DEN'), since: w.tick });
    days(RULE.days / 4);
    expect(leaveOf(w, PRE) / second).toBeCloseTo(0.75, 1);
  }, 60_000);

  it('who prepares a war declares it once his men are back, but for a tenth; and after four weeks without those who stand abroad', () => {
    const FRA = id('FRA');
    /** The day on which Prussia declares the war it prepares on France, its army at the border from the first but for `abroad` of it, which stands in Belgium. */
    const declares = (months: number, abroad = 0): number => {
      const w = start();
      grown(w, PRE);
      for (let k = 1; k <= months; k++) month(w, k);
      for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
      w.alliances.guarantees = [];
      w.settings.aiEnabled = true;
      if (months === 0) (w as { tick: number }).tick = 24 * 31;
      const day = w.tick / 24;
      const f = w.formations.cols;
      const mine = of(w, PRE);
      const border = massPoints(w, PRE, FRA)[0]!;
      const brussels = cellOf(4.35, 50.85, w.cells.w, w.cells.h).map(Math.floor) as [number, number];
      mine.forEach((i, k) => ([f.x[i], f.y[i]] = k < abroad * mine.length ? [brussels[0] + 0.5, brussels[1] + 0.5] : [(border % w.cells.w) + 0.5, Math.floor(border / w.cells.w) + 0.5]));
      w.massing.set(PRE, { target: FRA, since: day });
      for (let d = 0; d < 80; d++) {
        massStep(w, day + d, () => true);
        if (w.wars.atWar(PRE, FRA)) return d;
        callUp(w);
        (w as { tick: number }).tick += 24;
      }
      return -1;
    };
    expect(declares(0)).toBe(0);
    expect(declares(6)).toBe(Math.ceil(0.9 * RULE.days));
    expect(declares(6, 0.25)).toBe(RULE.days);
  }, 120_000);

  it('no ship takes a division whose men are on their way to it', () => {
    const [ENG, FRA, ESP] = ['ENG', 'FRA', 'ESP'].map(id1805) as [number, number, number];
    /** How many of Britain's eight divisions by Plymouth go aboard on the day it is its turn: with `share` of their men, `away` of those called up still on leave. */
    const aboard = (share: number, away: number): number => {
      const { w } = atWar([FRA], [ENG, ESP]);
      const plymouth = cellAt([-4.15, 50.4]);
      const army = stand(w, ENG, 8, [-4.15, 50.4]);
      const water = portSeaOf(w);
      const port = w.ports.reduce((best, p, i) => (water[i]! >= 0 && (best < 0 || apart(p.cell, plymouth) < apart(w.ports[best]!.cell, plymouth)) ? i : best), -1);
      const f = w.formations.cols;
      for (const [kind, count] of [['line_squadron', 6], ['troopship_group', 5]] as const)
        for (let k = 0; k < count; k++) {
          const t = TEMPLATES_1805.findIndex((q) => q.id === kind);
          const i = w.formations.create();
          [f.nation[i], f.template[i], f.x[i], f.y[i], f.supply[i], f.org[i]] = [ENG, t, (water[port]! % W) + 0.5, Math.floor(water[port]! / W) + 0.5, 1, 1];
          equipFormation(w, i, t);
        }
      for (const i of army) bleedFormation(w, i, 1 - share);
      w.footing.set(ENG, { share: 0.1, leave: away * 30_000, called: 30_000 });
      w.nations.cols.manpower[ENG] = 500_000;
      // Nobody comes to who stands abroad: he waits for none.
      const [abroad] = stand(w, ENG, 1, [-5.9, 43.3]) as [number];
      bleedFormation(w, abroad, 1 - share);
      expect([awaitsMen(w, abroad), awaitsMen(w, army[0]!)]).toEqual([false, share < 0.9 && away > 0.1]);
      destroyFormation(w, abroad);
      w.settings.aiEnabled = true;
      for (let d = 0; d < 7; d++) {
        (w as { tick: number }).tick += 24;
        invasionAi(w);
      }
      return army.filter((i) => w.embarked.has(i)).length;
    };
    expect(aboard(0.6, 0)).toBeGreaterThan(1);
    expect(aboard(0.6, 0.5)).toBe(0);
    // Nearly all of them are back, or nearly all of its own: it does not wait for the last.
    expect(aboard(0.6, 0.09)).toBeGreaterThan(1);
    expect(aboard(0.95, 0.5)).toBeGreaterThan(1);
  }, 120_000);

  it('nobody goes home in the first three months of a peace, nor while a war is prepared or one on it is known of', () => {
    const goes = (before: (w: World) => void): boolean => {
      const w = start();
      grown(w, PRE);
      before(w);
      month(w, 6);
      return leaveOf(w, PRE) > 0;
    };
    const june = (Date.UTC(1848, 6, 1) - Date.UTC(1848, 0, 1)) / 36e5;
    expect(goes(() => {})).toBe(true);
    expect(goes((w) => w.wars.lastFought.set(PRE, june - 24 * 80))).toBe(false);
    expect(goes((w) => w.wars.lastFought.set(PRE, june - 24 * 100))).toBe(true);
    expect(goes((w) => w.massing.set(PRE, { target: id('DEN'), since: 0 }))).toBe(false);
    const by = (told: boolean) => (w: World) => {
      w.massing.set(id('RUE'), { target: PRE, since: 0 });
      if (told) w.massTold.add(id('RUE'));
    };
    expect(goes(by(true))).toBe(false);
    expect(goes(by(false))).toBe(true);
  }, 120_000);

  it('keeps a quarter of its men at the least, however little its army may cost', () => {
    const w = start();
    w.footing.get(PRE)!.share /= 100;
    expect(fillNow(w, PRE)).toBe(RULE.least);
  }, 60_000);

  it('a war is as tiring as its losses are to the whole army, those on leave as it began too, and a rifle is made for each of them', () => {
    const w = start();
    grown(w, PRE);
    const [all, soldiers] = [menOf(w).get(PRE)!, soldiersOf(w).get(PRE)!];
    for (let k = 1; k <= 6; k++) month(w, k);
    const away = leaveOf(w, PRE);
    expect(away).toBeGreaterThan(0.3 * soldiers);
    expect(Math.abs(menOf(w).get(PRE)! - all)).toBeLessThan(of(w, PRE).length);
    expect(Math.abs(soldiersOf(w).get(PRE)! - soldiers)).toBeLessThan(of(w, PRE).length);
    const war = w.wars.start([PRE], [id('DEN')], w.tick)!;
    (w as { tick: number }).tick = (Math.floor(w.tick / 24) + 1) * 24;
    warSystem(w);
    expect(war.startMen[0]).toBeCloseTo(menOf(w).get(PRE)!, 3);
    // Half of those who are there fall: more than a fifth of all it has.
    for (const i of of(w, PRE)) bleedFormation(w, i, 0.5);
    expect(menLost(w, war, 0)).toBeGreaterThan(0.2);
    expect(menLost(w, war, 0)).toBeLessThan(0.4);
  }, 60_000);

  it('raises nobody in the place of those on leave, nor out of them', () => {
    const ordered = (w: World, n: number): number => w.production.ids().filter((i) => w.production.cols.nation[i] === n && w.rules!.templates[w.production.cols.template[i]!]!.domain === Domain.land).length;
    // Prussia's army at its full strength costs all that the AI spends on one in peace: with half of it at home it orders no more.
    const w = start();
    grown(w, PRE);
    for (let k = 1; k <= 6; k++) {
      w.nations.cols.gold[PRE] = 1e6;
      month(w, k);
    }
    expect(leaveOf(w, PRE)).toBeGreaterThan(0.3 * men(w, PRE));
    expect(ordered(w, PRE)).toBe(0);
    // Britain's is far under it, and it does; but only of men who are not on leave.
    const ENG = id('ENG');
    const raises = (others: number): number => {
      const v = start();
      grown(v, ENG);
      month(v, 1);
      expect(leaveOf(v, ENG)).toBeGreaterThan(0);
      [v.nations.cols.manpower[ENG], v.nations.cols.gold[ENG]] = [leaveOf(v, ENG) + others, 1e6];
      month(v, 2);
      return ordered(v, ENG);
    };
    expect(raises(0)).toBe(0);
    expect(raises(200_000)).toBeGreaterThan(0);
  }, 60_000);

  it('nor a ship\'s crew out of them, nor the refills of a peace, and a player\'s order for a division is refused', () => {
    const ENG = id('ENG');
    /** What is ordered with all the pool on leave but `others`: of the AI's ships, by the player's order, and how often an order was refused. */
    const orders = (others: number): { ships: number; asked: number; refused: number } => {
      const w = start();
      w.footing.get(ENG)!.leave = pool(w, ENG) - others;
      w.nations.cols.gold[ENG] = 1e6;
      const refused = (): number => w.out.events.filter((x, i) => i % 6 === 1 && x === EventKind.ProductionRejected).length;
      month(w, 2);
      const ships = w.production.ids().filter((i) => w.production.cols.nation[i] === ENG && w.rules!.templates[w.production.cols.template[i]!]!.domain === Domain.sea).length;
      const [before, had] = [refused(), w.production.count];
      expect(before).toBe(0);
      applyCommand(w, { kind: 'queueFormation', nation: ENG, template: BUILD_MIX_1848.infantry });
      return { ships, asked: w.production.count - had, refused: refused() };
    };
    expect(orders(0)).toEqual({ ships: 0, asked: 0, refused: 1 });
    expect(orders(100_000)).toEqual({ ships: 1, asked: 1, refused: 0 });
    // A division down to a fifth, and the rest of the army at its part: it is brought up to its own by others, and by nobody where all are on leave.
    const refilled = (others: number): number => {
      const w = start();
      grown(w, PRE);
      for (let k = 1; k <= 6; k++) month(w, k);
      const [one] = of(w, PRE);
      bleedFormation(w, one!, 0.6);
      const left = w.formations.cols.strength[one!]!;
      [w.nations.cols.manpower[PRE], w.nations.cols.gold[PRE]] = [leaveOf(w, PRE) + others, 1e6];
      month(w, 7);
      return w.formations.cols.strength[one!]! - left;
    };
    expect(refilled(0)).toBe(0);
    expect(refilled(50_000)).toBeGreaterThan(500);
    // In a war one that stands abroad, where nobody comes to it, is sent them as recruits, for gold, once it waits for its own no more.
    const w = start();
    const DEN = id('DEN');
    const f = w.formations.cols;
    const [one] = of(w, PRE);
    const there = of(w, DEN)[0]!;
    w.wars.start([PRE], [DEN], w.tick);
    w.setController(Math.floor(f.y[there]!) * w.cells.w + Math.floor(f.x[there]!), PRE);
    [f.x[one!], f.y[one!]] = [f.x[there]!, f.y[there]!];
    bleedFormation(w, one!, 0.5);
    const left = f.strength[one!]!;
    Object.assign(w.footing.get(PRE)!, { leave: pool(w, PRE), called: 20 * pool(w, PRE) });
    w.nations.cols.gold[PRE] = 1e6;
    month(w, 2);
    expect(f.strength[one!]! - left).toBeGreaterThan(500);
  }, 60_000);

  it('goes home only who stands in his own country with nothing to do', () => {
    const w = start();
    grown(w, PRE);
    const f = w.formations.cols;
    const [marches, fights, ordered, abroad, plain] = of(w, PRE) as [number, number, number, number, number];
    f.moving[marches] = 1;
    f.engaged[fights] = 1;
    w.playerOrders.set(ordered, { kind: PlayerOrderKind.march, until: 0, through: false });
    const there = of(w, id('DEN'))[0]!;
    [f.x[abroad], f.y[abroad]] = [f.x[there]!, f.y[there]!];
    const before = [marches, fights, ordered, abroad].map((i) => f.strength[i]);
    month(w, 1);
    expect([marches, fights, ordered, abroad].map((i) => f.strength[i])).toEqual(before);
    expect(f.strength[plain]).toBeLessThan(full(w, plain));
  }, 60_000);

  it('a formation that has lost men in a war is brought up to its part of them in peace, not above it', () => {
    const w = start();
    grown(w, PRE);
    for (let k = 1; k <= 6; k++) month(w, k);
    const i = of(w, PRE)[0]!;
    bleedFormation(w, i, 0.8);
    const left = w.formations.cols.strength[i]!;
    w.formations.cols.supply[i] = 1;
    w.nations.cols.gold[PRE] = 1e6;
    month(w, 7);
    const kept = keptMen(w, i, fillNow(w, PRE));
    expect(w.formations.cols.strength[i]).toBeGreaterThan(left + 0.1 * full(w, i));
    for (let k = 8; k <= 9; k++) month(w, k);
    expect(w.formations.cols.strength[i]).toBeLessThanOrEqual(kept + 1);
    expect(w.formations.cols.strength[i]).toBeGreaterThan(0.9 * kept);
  }, 60_000);

  it('an army beaten in a war comes back to what it cost as the game began, though that is more than the AI spends on one in peace', () => {
    const BAV = id('BAV');
    for (const byAi of [true, false]) {
      const w = start();
      const had = men(w, BAV);
      for (const i of of(w, BAV)) bleedFormation(w, i, 0.5);
      const nc = w.nations.cols;
      if (!byAi) {
        w.settings.player = BAV;
        w.playerAi &= ~AiLayer.economy;
        w.standsDown.add(BAV);
      }
      // Half of it costs .144 of Bavaria's income as it is, where the AI's own share for an army in peace is .130.
      for (let k = 1; k <= 6; k++) {
        nc.gold[BAV] = 20 * nc.income[BAV]!;
        month(w, k);
      }
      expect(men(w, BAV), String(byAi)).toBeGreaterThan(0.95 * had);
      expect(men(w, BAV)).toBeLessThanOrEqual(1.001 * had);
    }
  }, 60_000);

  it('the men of the formations it has come before the price of another: a small state does not save up for a brigade for years, its only one at a third of its men', () => {
    const w = start();
    const BRK = id('BRK');
    const c = w.nations.cols;
    const [only] = of(w, BRK);
    bleedFormation(w, only!, 0.7);
    const left = men(w, BRK);
    // Less than four years of its income: enough to fill that one up, and three quarters of what another costs.
    c.gold[BRK] = 44 * c.income[BRK]!;
    expect(c.gold[BRK]!).toBeLessThan(0.75 * w.rules!.templates[BUILD_MIX_1848.cadre]!.gold);
    for (let k = 4; k <= 7; k++) month(w, k);
    expect(of(w, BRK)).toEqual([only]);
    expect([left < 0.31 * full(w, only!), men(w, BRK) > 0.95 * full(w, only!)]).toEqual([true, true]);
    // Once it is whole the state saves for the next as before: nothing more is spent.
    const gold = c.gold[BRK]!;
    month(w, 8);
    expect(c.gold[BRK]!).toBeGreaterThan(0.99 * gold);
  }, 60_000);

  it('takes in a class of recruits a year for those who fell, and they go home on leave: in some years of peace a war has the whole army again', () => {
    for (const byAi of [true, false]) {
      const w = start();
      grown(w, PRE);
      const nc = w.nations.cols;
      if (!byAi) {
        w.settings.player = PRE;
        w.playerAi &= ~AiLayer.economy;
        w.standsDown.add(PRE);
      }
      // Half of its men fell, and but for a thousand nobody is on leave: as many are left as it keeps.
      for (const i of of(w, PRE)) bleedFormation(w, i, 0.5);
      w.footing.get(PRE)!.leave = 1000;
      const [all, inPool] = [of(w, PRE).reduce((s, i) => s + full(w, i), 0), pool(w, PRE)];
      const there = men(w, PRE);
      for (let k = 1; k <= 12; k++) {
        nc.gold[PRE] = 20 * nc.income[PRE]!;
        month(w, k);
      }
      expect(RULE.class).toBe(0.25);
      expect((leaveOf(w, PRE) - 1000) / (0.25 * men(w, PRE)), String(byAi)).toBeCloseTo(1, 1);
      expect(Math.abs(men(w, PRE) - there)).toBeLessThan(0.1 * there);
      // They are of the pool, which has them still (but for a ship's crew, 1,500 men).
      expect(Math.abs(inPool - pool(w, PRE) - (men(w, PRE) - there))).toBeLessThan(3000);
      // Until they are as many as its formations are short of, and no more.
      for (let k = 13; k <= 60; k++) {
        nc.gold[PRE] = 20 * nc.income[PRE]!;
        month(w, k);
      }
      expect(Math.abs(leaveOf(w, PRE) + men(w, PRE) - all)).toBeLessThan(of(w, PRE).length);
      const last = leaveOf(w, PRE);
      month(w, 61);
      expect(Math.abs(leaveOf(w, PRE) - last)).toBeLessThan(0.01 * all);
      for (const a of [...w.alliances.list]) for (const m of [...a.members]) w.alliances.leave(m);
      w.alliances.guarantees = [];
      expect(declareWar(w, PRE, id('DEN'))).not.toBeNull();
      for (let d = 1; d <= RULE.days; d++) {
        (w as { tick: number }).tick = (Math.floor(w.tick / 24) + 1) * 24;
        callUp(w);
      }
      expect(men(w, PRE)).toBeGreaterThan(0.98 * all);
    }
  }, 120_000);

  it('a recruit costs what a refill does, and is taken by nobody who has not the gold, the men or the need', () => {
    const w = start();
    const mine = of(w, PRE);
    for (const i of mine) bleedFormation(w, i, 0.5);
    const { rules } = w;
    const templates = mine.map((i) => rules!.templates[w.formations.cols.template[i]!]!);
    const each = templates.reduce((s, t) => s + t.gold, 0) / templates.reduce((s, t) => s + t.manpower, 0);
    const lack = mine.reduce((s, i) => s + full(w, i) - w.formations.cols.strength[i]!, 0);
    const takes = (gold: number, leave: number, inPool = 200_000): [number, number] => {
      w.footing.set(PRE, { share: 0.1, leave, called: 77 });
      w.nations.cols.manpower[PRE] = inPool;
      const paid = takeClass(w, PRE, mine, gold);
      return [leaveOf(w, PRE) - leave, Math.round(paid / each)];
    };
    const most = Math.floor((0.25 / 12) * men(w, PRE));
    expect(takes(1e6, 5000)).toEqual([most, most]);
    expect(w.footing.get(PRE)).toEqual({ share: 0.1, leave: 5000 + most, called: 0 });
    expect(takes(100.5 * each, 5000)).toEqual([100, 100]);
    expect(takes(0, 5000)).toEqual([0, 0]);
    expect(takes(-50, 5000)).toEqual([0, 0]);
    expect(w.footing.get(PRE)!.called).toBe(77);
    expect(takes(1e6, 5000, 5300)).toEqual([300, 300]);
    expect(takes(1e6, 5000, 5000)).toEqual([0, 0]);
    expect(takes(1e6, lack - 40)).toEqual([40, 40]);
    expect(takes(1e6, lack)).toEqual([0, 0]);
    // A state that came later has the file's share from its first recruit on.
    w.footing.delete(PRE);
    w.nations.cols.manpower[PRE] = 200_000;
    takeClass(w, PRE, mine, 1e6);
    expect(w.footing.get(PRE)).toEqual({ share: RULE.share, leave: most, called: 0 });
    // And a treasury keeps its three months' income: with two nobody is taken in.
    const v = start();
    grown(v, PRE);
    for (const i of of(v, PRE)) bleedFormation(v, i, 0.5);
    v.footing.get(PRE)!.leave = 1000;
    for (let k = 1; k <= 3; k++) month(v, k);
    expect(leaveOf(v, PRE)).toBeLessThanOrEqual(1000);
  }, 60_000);

  it('a state that joins another brings it those on leave with its army, and one that is no more has none', () => {
    for (const how of ['annexed', 'a vassal taken in']) {
      const w = start();
      const BAV = id('BAV');
      for (const n of [PRE, BAV]) grown(w, n);
      month(w, 1);
      const [own, theirs, inPool, share] = [leaveOf(w, PRE), leaveOf(w, BAV), pool(w, PRE), w.footing.get(PRE)!.share];
      expect(Math.min(own, theirs)).toBeGreaterThan(1000);
      const army = of(w, BAV);
      if (how === 'annexed') expect(annexNation(w, PRE, BAV)).toBe(true);
      else {
        w.nations.cols.overlord[BAV] = PRE;
        integratePuppet(w, BAV);
      }
      expect(w.footing.get(PRE), how).toEqual({ share, leave: own + theirs, called: 0 });
      expect(pool(w, PRE) - inPool).toBe(theirs);
      expect([w.nations.cols.living[BAV], w.footing.get(BAV)!.leave, leaveOf(w, BAV)]).toEqual([0, 0, 0]);
      // And a war has Bavaria's divisions whole again, as Prussia's.
      w.wars.start([PRE], [id('DEN')], w.tick);
      for (let d = 1; d <= RULE.days; d++) {
        (w as { tick: number }).tick = (Math.floor(w.tick / 24) + 1) * 24;
        callUp(w);
      }
      for (const i of army) expect(w.formations.cols.strength[i]! / full(w, i), how).toBeGreaterThan(0.98);
    }
    // To one that had no army of its own on leave, nor a footing: the file's share, and no more men than the pool of the other holds.
    const w = start();
    const BAV = id('BAV');
    w.footing.delete(PRE);
    w.footing.set(BAV, { share: 0.3, leave: 9000, called: 9000 });
    w.nations.cols.manpower[BAV] = 7000;
    const inPool = pool(w, PRE);
    annexNation(w, PRE, BAV);
    expect(w.footing.get(PRE)).toEqual({ share: RULE.share, leave: 7000, called: 0 });
    expect(pool(w, PRE) - inPool).toBe(7000);
    // One that is beaten to the end: nobody's, and none of a state that rises in its name again.
    w.footing.set(id('DEN'), { share: 0.1, leave: 5000, called: 6000 });
    eliminateNation(w, id('DEN'));
    expect(w.footing.get(id('DEN'))).toEqual({ share: 0.1, leave: 0, called: 0 });
    expect(leaveOf(w, PRE)).toBe(7000);
  }, 60_000);

  it('a player whose economy no AI runs sends nobody home; with it he does', () => {
    const goes = (byAi: boolean): boolean => {
      const w = start();
      grown(w, PRE);
      w.settings.player = PRE;
      if (byAi) w.playerAi |= AiLayer.economy;
      else w.playerAi &= ~AiLayer.economy;
      month(w, 1);
      return leaveOf(w, PRE) > 0;
    };
    expect(goes(false)).toBe(false);
    expect(goes(true)).toBe(true);
  }, 60_000);

  it('is saved with those on leave', () => {
    const s = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    s.world.footing.set(PRE, { share: 0.08, leave: 1234, called: 5678 });
    const t = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    t.load(s.save());
    expect(t.world.footing.get(PRE)).toEqual({ share: 0.08, leave: 1234, called: 5678 });
    expect(t.hash()).toBe(s.hash());
  }, 60_000);

  it('in 1805, a game that begins with a war, it is six tenths of what the armies cost then; who is at war sends nobody home', () => {
    const w = start('1805');
    const [DEN, FRA] = [id1805('DEN'), id1805('FRA')];
    expect(SCENARIO_1805.warfare!.footing!.starts).toBe(0.6);
    expect(fillNow(w, DEN)).toBeCloseTo(0.6, 1);
    expect(fillNow(w, FRA)).toBe(1);
    const from = Date.UTC(1805, 8, 8);
    const [had, fra] = [men(w, DEN), men(w, FRA)];
    for (let k = 1; k <= 6; k++) month(w, k, BUILD_MIX_1805, from);
    expect(men(w, DEN)).toBeLessThan(0.7 * had);
    expect(men(w, DEN)).toBeGreaterThan(0.5 * had);
    expect(men(w, FRA)).toBeGreaterThanOrEqual(fra);
  }, 60_000);

  it('but Russia sent nobody home after 1815, having no reserve to send its men into', () => {
    const w = start('1805');
    const { tables } = w.rules!;
    const acc = monthlyAccounts(w, tables);
    /** What a nation's army costs in peace, of what it costs now. */
    const keeps = (n: number): number => {
      const cost = of(w, n).reduce((s, i) => s + (UPKEEP_SCALE * tables.templateUpkeep[w.formations.cols.template[i]!]! * w.formations.cols.strength[i]!) / full(w, i), 0);
      return (w.footing.get(n)!.share * budgetOf(w, n, acc).income) / cost;
    };
    for (const t of ['FRA', 'HAB', 'PRE', 'ENG', 'SVE']) expect(keeps(id1805(t)), t).toBeCloseTo(0.6, 2);
    expect(keeps(id1805('RUE'))).toBeCloseTo(1, 2);
  }, 60_000);

  it('1938 has none: its armies stay under arms', () => {
    const w = new Sim({ scenario: '1938', seed: 1, assets: loadAssets('1938', 'S'), options: { size: 'S' } }).world;
    expect([w.footing.size, w.warfare]).toEqual([0, null]);
  }, 60_000);
});

describe('the checker of the footing of peace, red with each rule out', () => {
  const rules = (lines: readonly string[]): string[] => [...new Set(lines.map((l) => l.split(':')[0]!))].sort();
  /** What an hour that opens at `tick` breaks by the book when `change` is all that happens in it. `before`: what the book knows from before. */
  const broke = (change: (w: World, mine: number[]) => void, tick: number, before: (w: World, book: FootingBook, mine: number[]) => void = () => {}): string[] => {
    const w = start();
    const book = new FootingBook(tag1848, '1848', w);
    const mine = of(w, PRE);
    before(w, book, mine);
    (w as { tick: number }).tick = tick;
    book.open(w);
    change(w, mine);
    (w as { tick: number }).tick = tick + 1;
    return rules(book.check(w));
  };
  const days = (y: number, m: number): number => Math.round((Date.UTC(y, m, 1) - Date.UTC(1848, 0, 1)) / 36e5);
  /** So many men of a formation on leave. */
  const send = (w: World, i: number, share: number): void => {
    const gone = share * full(w, i);
    w.formations.cols.strength[i] = w.formations.cols.strength[i]! - gone;
    w.nations.cols.manpower[PRE] = w.nations.cols.manpower[PRE]! + gone;
    w.footing.get(PRE)!.leave += gone;
  };

  it('has nothing to say of half a year as it goes, in which men go home and a war has them back', () => {
    const s = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    const w = s.world;
    grown(w, PRE);
    const book = new FootingBook(tag1848, '1848', w);
    const lines: string[] = [];
    let home = 0;
    s.step(24 * 183, (x) => {
      lines.push(...book.check(x));
      home = Math.max(home, leaveOf(x, PRE));
      if (x.tick === 24 * 95) x.wars.start([PRE], [id('DEN')], x.tick);
      book.open(x);
      x.out.events.length = 0;
      x.out.fires.length = 0;
    });
    expect(home).toBeGreaterThan(0.1 * men(w, PRE));
    expect(rules(lines)).toEqual([]);
  }, 60_000);

  it('a pool without those on leave', () => {
    const at = days(1848, 2);
    expect(broke((w, [i]) => send(w, i!, 0.1), at)).toEqual([]);
    expect(broke((w, [i]) => { send(w, i!, 0.1); w.nations.cols.manpower[PRE] = 10; }, at)).toEqual(['kept']);
  }, 60_000);

  it('men who go home within a month, in a war, or before its peace is three months old', () => {
    const at = days(1848, 2);
    expect(broke((w, [i]) => send(w, i!, 0.1), at + 50)).toEqual(['home']);
    expect(broke((w, [i]) => send(w, i!, 0.1), at, (w) => void w.wars.start([PRE], [id('DEN')], 0))).toEqual(['home']);
    const fought = (w: World, book: FootingBook): void => {
      const war = w.wars.start([PRE], [id('DEN')], 0)!;
      (w as { tick: number }).tick = at - 24 * 20;
      book.open(w);
      w.wars.end(war);
    };
    expect(broke((w, [i]) => send(w, i!, 0.1), at, fought)).toEqual(['home']);
    expect(broke((w, [i]) => send(w, i!, 0.1), at + 24 * 92, fought)).toEqual([]);
  }, 60_000);

  it('too many at a time, too few left, and one who is not at home', () => {
    const at = days(1848, 2);
    expect(broke((w, [i]) => send(w, i!, 0.2), at)).toEqual(['part']);
    expect(broke((w, [i]) => send(w, i!, 0.1), at, (w, _, [i]) => void (w.formations.cols.strength[i!] = 0.3 * full(w, i!)))).toEqual(['part']);
    expect(broke((w, [i]) => send(w, i!, 0.1), at, (w, _, [i]) => void (w.formations.cols.moving[i!] = 1))).toEqual(['part']);
  }, 60_000);

  it('men still at home five weeks after a war began', () => {
    const at = days(1848, 1) + 12;
    const war = (w: World, _: FootingBook, [i]: number[]): void => {
      send(w, i!, 0.2);
      w.wars.start([PRE], [id('DEN')], 0);
      _.open(w);
    };
    expect(broke(() => {}, at - 24 * 5, war)).toEqual([]);
    expect(broke(() => {}, at + 24 * 6, war)).toEqual(['back']);
  }, 60_000);

  it('a war declared, and a division sent over the sea, before the men are back', () => {
    const at = days(1848, 2);
    const FRA = id('FRA');
    /** Prussia prepares a war on France since `since`, with men on leave; and declares it, or one on Denmark. */
    const prepared = (since: number, share: number) => (w: World, _: FootingBook, mine: number[]): void => {
      for (const i of mine) send(w, i, share);
      w.massing.set(PRE, { target: FRA, since });
    };
    const declare = (on: number) => (w: World): void => void w.wars.start([PRE], [on], at);
    expect(broke(declare(FRA), at, prepared(at / 24 - 27, 0.1))).toEqual(['early']);
    expect(broke(declare(FRA), at, prepared(at / 24 - 28, 0.1))).toEqual([]);
    expect(broke(declare(FRA), at, prepared(at / 24 - 27, 0))).toEqual([]);
    expect(broke(declare(id('DEN')), at, prepared(at / 24 - 27, 0.1))).toEqual([]);
    /** One of its formations goes aboard for a shore of `whose`, short of `share` of its men. */
    const sails = (whose: number, share: number): string[] => {
      const capital = (w: World, n: number): number => w.cells.controller.findIndex((c) => c === n);
      return broke((w, [i]) => void w.embarked.set(i!, { fleet: 0, land: capital(w, whose), water: 0, target: capital(w, whose) }), at, (w, _, mine) => {
        mine.forEach((i, k) => send(w, i, k === 0 ? share : 0.1));
        w.wars.start([PRE], [FRA], 0);
      });
    };
    expect(sails(FRA, 0.3)).toEqual(['aboard']);
    expect(sails(PRE, 0.3)).toEqual([]);
    expect(sails(FRA, 0.05)).toEqual([]);
  }, 60_000);

  it('more recruits than a class, or than its formations are short of', () => {
    const at = days(1848, 2);
    /** So many men more on leave, of whom no formation knows; its formations have `share` of their men. */
    const take = (part: number, share: number): string[] =>
      broke((w) => void (w.footing.get(PRE)!.leave += part * (0.25 / 12) * men(w, PRE)), at, (w, _, mine) => {
        for (const i of mine) bleedFormation(w, i, 1 - share);
      });
    expect(take(1, 0.5)).toEqual([]);
    expect(take(1.2, 0.5)).toEqual(['class']);
    expect(take(0.5, 1)).toEqual(['class']);
  }, 60_000);

  it('an army left at half of what it cost as the game began, in years of peace and with a full treasury', () => {
    const left = (share: number, gold: number): string[] => {
      const w = start();
      const book = new FootingBook(tag1848, '1848', w);
      for (const i of of(w, PRE)) bleedFormation(w, i, 1 - share);
      const lines: string[] = [];
      for (let k = 12; k <= 24; k++) {
        w.nations.cols.gold[PRE] = gold * w.nations.cols.income[PRE]!;
        (w as { tick: number }).tick = days(1848, k);
        book.open(w);
        (w as { tick: number }).tick += 1;
        lines.push(...book.check(w));
      }
      return rules(lines);
    };
    expect(left(0.5, 20)).toEqual(['low']);
    expect(left(0.5, 5)).toEqual([]);
    expect(left(0.9, 20)).toEqual([]);
  }, 60_000);

  it('men on leave who are gone as their state joins another', () => {
    const joins = (men: number): string[] =>
      broke(
        (w) => {
          const inPool = pool(w, PRE);
          annexNation(w, PRE, id('BAV'));
          w.footing.get(PRE)!.leave = 4000 + men;
          w.nations.cols.manpower[PRE] = inPool + men;
        },
        days(1848, 2) + 50,
        (w) => {
          w.footing.get(PRE)!.leave = 4000;
          w.footing.get(id('BAV'))!.leave = 9000;
        },
      );
    expect(joins(9000)).toEqual([]);
    expect(joins(0)).toEqual(['heir']);
    expect(joins(20_000)).toEqual(['home']);
  }, 60_000);

  it('a whole army with the colours after two years of peace', () => {
    // As the book began the state paid for half of it.
    const half = (share: number) => {
      const w = start();
      const mine = of(w, PRE);
      for (const i of mine) w.formations.cols.strength[i] = 0.5 * full(w, i);
      const book = new FootingBook(tag1848, '1848', w);
      for (const i of mine) w.formations.cols.strength[i] = share * full(w, i);
      (w as { tick: number }).tick = days(1850, 0);
      book.open(w);
      (w as { tick: number }).tick += 1;
      return rules(book.check(w));
    };
    expect(half(0.5)).toEqual([]);
    expect(half(1)).toEqual(['size']);
    // One raised a month ago is still at full strength, under whatever number it stands: that of one gone since.
    const w = start();
    const [first, ...rest] = of(w, PRE) as [number, ...number[]];
    for (const i of [first, ...rest]) w.formations.cols.strength[i] = 0.5 * full(w, i);
    const book = new FootingBook(tag1848, '1848', w);
    const c = w.formations.cols;
    const [x, y, t] = [c.x[first]!, c.y[first]!, c.template[first]!];
    destroyFormation(w, first);
    (w as { tick: number }).tick = days(1849, 11);
    book.open(w);
    const raised = w.formations.create();
    [c.nation[raised], c.template[raised], c.x[raised], c.y[raised], c.supply[raised], c.org[raised]] = [PRE, t, x, y, 1, 1];
    equipFormation(w, raised, t);
    expect(raised).toBe(first);
    for (const tick of [days(1849, 11) + 24, days(1850, 0)]) {
      (w as { tick: number }).tick = tick;
      book.open(w);
    }
    (w as { tick: number }).tick += 1;
    expect(c.strength[raised]).toBeGreaterThan(0.9 * full(w, raised));
    expect(rules(book.check(w))).toEqual([]);
  }, 60_000);
});
