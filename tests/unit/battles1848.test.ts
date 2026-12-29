import { describe, expect, it } from 'vitest';
import { FrontStance } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { filterHistory, NO_FILTER, TOLD_LOSSES } from '../../src/shared/history';
import { geometryOf } from '../../src/shared/scenarios';
import { Terrain } from '../../src/shared/terrain';
import { massesOf } from '../../src/sim/ai/fieldArmies';
import { AiLayer } from '../../src/sim/ai/layers';
import { cellOf } from '../../src/sim/data/terrain';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { cellDist, destroyFormation, equipFormation } from '../../src/sim/systems/elements';
import { END_CELLS, MAJOR_END_HOURS } from '../../src/sim/systems/majorBattles';
import { orderMove } from '../../src/sim/systems/movement';
import { declareWar, makePeace } from '../../src/sim/systems/war';
import { Warfare } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';
import type { World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { alertRows, historyRows, tickerNews, tickerRows } from '../../src/worker/historyRows';
import { BattleBook } from '../helpers/battleInvariants';
import { loadAssets } from '../../tools/headless/assets';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R527, ADR-1417: the battles of 1848. Two armies meet, one is beaten and goes back together, and is weeks out of the field; it is not gone.
// Campaigns by hand: `npx tsx tools/diag/warList.ts --seeds 1 --lines`.

const RULES = SCENARIO_1848.warfare!.battles;
const { w: W, h: H } = geometryOf('1848', 'M');
const [HAB, SRD, RUE] = [id('HAB'), id('SRD'), id('RUE')];
/** Before Novara, on Sardinia's side of the Ticino. */
const [X0, Y0] = cellOf(8.6, 45.4, W, H).map(Math.floor) as [number, number];

/** Austria at war with Sardinia, nobody in the field, no AI and no rising: the plain before Novara. */
function plain(seed = 1): { sim: Sim; w: World; war: War } {
  const sim = new Sim({ scenario: '1848', seed, assets: loadAssets('1848', 'M'), options: { size: 'M' } });
  const w = sim.world;
  w.risings = null;
  w.settings.aiEnabled = false;
  for (const f of w.formations.ids()) destroyFormation(w, f);
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) w.cells.terrain[(Y0 + dy) * W + X0 + dx] = Terrain.Plains;
  const war = declareWar(w, HAB, SRD)!;
  // The two alone: whom their bonds called stays out of it.
  for (const s of [0, 1] as const) war.sides[s] = war.sides[s].slice(0, 1);
  w.wars.changed();
  return { sim, w, war };
}

/** `count` line divisions of nation `n` on the cell (x, y). */
function stand(w: World, n: number, count: number, x: number, y: number, template = 'line_division'): number[] {
  const t = w.rules!.templates.findIndex((q) => q.id === template);
  return Array.from({ length: count }, () => {
    const f = w.formations.create();
    const c = w.formations.cols;
    [c.nation[f], c.template[f], c.x[f], c.y[f], c.supply[f], c.org[f]] = [n, t, x + 0.5, y + 0.5, 1, 1];
    equipFormation(w, f, t);
    return f;
  });
}

type Row = [kind: number, a: number, b: number, x: number, y: number];
/** Steps `hours`, or until `done`; the battles' events of them, in order. */
function hours(sim: Sim, n: number, done: () => boolean = () => false): Row[] {
  const out: Row[] = [];
  const kinds = new Set<number>([EventKind.MajorBattleStarted, EventKind.MajorBattleEnded, EventKind.BattleToll]);
  for (let h = 0; h < n && !done(); h++) {
    sim.step(1, (w) => {
      const e = w.out.events;
      for (let i = 0; i < e.length; i += 6) if (kinds.has(e[i + 1]!)) out.push(e.slice(i + 1, i + 6) as Row);
      e.length = 0;
      w.out.fires.length = 0;
    });
  }
  return out;
}
const kinds = (rows: Row[]): number[] => rows.map((r) => r[0]);
const men = (w: World, ids: readonly number[]): number => ids.reduce((s, f) => s + (w.formations.has(f) ? w.formations.cols.strength[f]! : 0), 0);
/** The world with other figures for its battles than the file's. */
function withBattles(w: World, change: Partial<Warfare['battles']>): void {
  w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { battles: { ...w.warfare!.battles, ...change } });
}

describe('a battle of 1848', () => {
  it(`is a fight of ${RULES.men} men or more with ${RULES.each} on either side in order: told once, by the nearest town`, () => {
    const begun = (a: number, b: number, prepare: (w: World, sard: number[]) => void = () => {}): Row[] => {
      const { sim, w } = plain();
      stand(w, HAB, a, X0 + 1, Y0);
      prepare(w, stand(w, SRD, b, X0, Y0));
      return hours(sim, 2).filter((r) => r[0] === EventKind.MajorBattleStarted);
    };
    // 17,000 in all; 25,500, but one side with a brigade; then two divisions and one.
    expect(begun(1, 1)).toEqual([]);
    const { w } = plain();
    const small = stand(w, SRD, 1, X0, Y0, 'line_brigade');
    expect(men(w, small)).toBeLessThan(RULES.each);
    const rows = begun(2, 1);
    expect(rows).toHaveLength(1);
    expect(rows[0]![2]).toBeGreaterThan(0);
    // An army beaten days ago, whose order is gone, gives no battle: it is overrun, or goes back by itself.
    expect(begun(2, 1, (x, sard) => sard.forEach((f) => (x.formations.cols.org[f] = RULES.stands - 0.05)))).toEqual([]);
  });

  it('is lost by the side of which the share that breaks broke; the news has who won, who lost and the men both lost', () => {
    const { sim, w } = plain();
    const hab = stand(w, HAB, 6, X0 + 1, Y0);
    const sard = stand(w, SRD, 3, X0, Y0);
    const before = [men(w, hab), men(w, sard)];
    const rows = hours(sim, 72, () => w.battles.history.some((h) => h.kind === EventKind.MajorBattleEnded));
    expect(kinds(rows)).toEqual([EventKind.MajorBattleStarted, EventKind.MajorBattleEnded, EventKind.BattleToll]);
    const [began, ended, toll] = rows as [Row, Row, Row];
    expect(ended.slice(1, 3)).toEqual([began[1], HAB]);
    expect(toll.slice(1, 3)).toEqual([HAB, SRD]);
    expect(toll[3]).toBeCloseTo(before[0]! - men(w, hab), 0);
    expect(toll[4]).toBeCloseTo(before[1]! - men(w, sard), 0);
    // It is beaten, not gone: a day or two of it, and nine men of ten are left, or near it.
    expect(w.tick).toBeLessThanOrEqual(48);
    expect(men(w, sard) / before[1]!).toBeGreaterThan(0.75);
    expect(toll[4]).toBeGreaterThan(toll[3]);
    expect(w.battles.majors).toEqual([]);
  });

  it('the beaten go back together, who fought and who stood behind: to one place, days off, out of every fight on the way, with little order left', () => {
    const { sim, w } = plain();
    const hab = stand(w, HAB, 6, X0 + 1, Y0);
    const front = stand(w, SRD, 3, X0, Y0);
    // One behind the field that fires no shot, with its order lost already, and one a week's march off.
    const behind = stand(w, SRD, 1, X0 - 3, Y0);
    const c = w.formations.cols;
    c.org[behind[0]!] = RULES.stands - 0.1;
    const [fx, fy] = cellOf(7.2, 43.9, W, H).map(Math.floor) as [number, number];
    const far = stand(w, SRD, 1, fx, fy);
    hours(sim, 72, () => w.battles.history.some((h) => h.kind === EventKind.MajorBattleEnded));
    const beaten = [...front, ...behind];
    for (const f of beaten) {
      expect(c.retreat[f]).toBe(RULES.hours);
      expect(c.org[f]).toBeLessThanOrEqual(RULES.order);
      expect(c.moving[f]).toBe(1);
    }
    expect(c.retreat[far[0]!]).toBe(0);
    expect(c.org[far[0]!]).toBe(1);
    // One place: its cells beside each other, about `back` cells off and away from the winners.
    const places = beaten.map((f) => [c.targetCell[f]! % W, Math.floor(c.targetCell[f]! / W)] as const);
    for (const [x, y] of places) {
      expect(cellDist(w, x, y, places[0]![0], places[0]![1])).toBeLessThanOrEqual(4);
      expect(cellDist(w, x, y, X0, Y0)).toBeGreaterThanOrEqual(RULES.back / 2);
      expect(x).toBeLessThan(X0);
    }
    // Nobody fights them on the way, though the winners stand among them; their order is back in `regain` hours out of contact, no sooner.
    const left = men(w, beaten);
    hours(sim, RULES.hours - 1);
    expect(men(w, beaten)).toBe(left);
    for (const f of beaten) expect(c.engaged[f]).toBe(0);
    for (const f of hab) destroyFormation(w, f);
    hours(sim, RULES.regain / 2);
    for (const f of beaten) expect(c.org[f]).toBeLessThan(0.8);
    hours(sim, RULES.regain / 2);
    for (const f of beaten) expect(c.org[f]).toBeGreaterThan(0.9);
  });

  it('the beaten of two wars go back from one field, and it weighs in both by the share of each army that was there (R530)', () => {
    const { sim, w, war } = plain();
    const FRA = id('FRA');
    const other = declareWar(w, HAB, FRA)!;
    for (const s of [0, 1] as const) other.sides[s] = other.sides[s].slice(0, 1);
    w.wars.changed();
    stand(w, HAB, 8, X0 + 1, Y0);
    // France's is the larger part of the beaten army, and Sardinia's is in a war of its own; as many French again stand at home.
    const french = stand(w, FRA, 3, X0, Y0);
    const sard = stand(w, SRD, 1, X0, Y0);
    const [px, py] = cellOf(2.3, 47, W, H).map(Math.floor) as [number, number];
    stand(w, FRA, 3, px, py);
    hours(sim, 72, () => w.battles.history.some((h) => h.kind === EventKind.MajorBattleEnded));
    const c = w.formations.cols;
    expect(w.battles.history.at(-1)!.b).toBe(HAB);
    for (const f of [...french, ...sard]) {
      expect(c.retreat[f], tag1848(c.nation[f]!)).toBeGreaterThan(0);
      expect(c.org[f]).toBeLessThanOrEqual(RULES.order);
    }
    expect(war.routs![1]).toBe(1);
    expect(other.routs![1]).toBeGreaterThan(0.4);
    expect(other.routs![1]).toBeLessThan(0.55);
    expect([war.routs![0], other.routs![0]]).toEqual([0, 0]);
  });

  it('an army with nowhere to go stands and fights on', () => {
    const { sim, w } = plain();
    stand(w, HAB, 6, X0 + 1, Y0);
    const sard = stand(w, SRD, 3, X0, Y0);
    // All the land about it is Austria's.
    const r = 4 * RULES.back;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const cell = (Y0 + dy) * W + X0 + dx;
      if ((dx !== 0 || dy !== 0) && w.cells.controller[cell] !== 0) w.setController(cell, HAB);
    }
    // On the march at the enemy when the battle is lost: it goes no farther.
    for (const f of sard) orderMove(w, f, X0 + 3.5, Y0 + 0.5);
    const rows = hours(sim, 72, () => w.battles.history.some((h) => h.kind === EventKind.MajorBattleEnded));
    expect(kinds(rows)).toContain(EventKind.BattleToll);
    for (const f of sard) if (w.formations.has(f)) expect([w.formations.cols.retreat[f], w.formations.cols.moving[f]]).toEqual([0, 0]);
    // It is worn down where it stands, and no battle is told of it every hour.
    const at = men(w, sard);
    expect(kinds(hours(sim, 48))).toEqual([]);
    expect(men(w, sard)).toBeLessThan(at);
  });

  it(`one that nobody won ends after ${MAJOR_END_HOURS} hours out of contact, with no winner and nobody beaten`, () => {
    const { sim, w } = plain();
    const hab = stand(w, HAB, 3, X0 + 1, Y0);
    const sard = stand(w, SRD, 3, X0, Y0);
    hours(sim, 2);
    expect(w.battles.majors).toHaveLength(1);
    for (const f of hab) w.formations.cols.x[f] = X0 + END_CELLS + 1.5;
    const rows = hours(sim, MAJOR_END_HOURS + 2);
    expect(rows.map((r) => [r[0], r[2]])).toEqual([[EventKind.MajorBattleEnded, 0]]);
    expect(sard.every((f) => w.formations.cols.retreat[f] === 0)).toBe(true);
    expect(w.wars.list[0]!.routs ?? [0, 0]).toEqual([0, 0]);
  });

  it('a vanguard that broke while its army stood by and did not come has lost the field when the lull is over: who fought goes back, the army stays', () => {
    const { sim, w, war } = plain();
    withBattles(w, { luck: 0 });
    const van = stand(w, HAB, 1, X0 + 1, Y0);
    const army = stand(w, HAB, 6, X0 + 4, Y0);
    stand(w, SRD, 4, X0, Y0);
    const c = w.formations.cols;
    // Broken in a day; its battle goes on while the army may come.
    hours(sim, 48, () => c.retreat[van[0]!]! > 0);
    expect(w.battles.majors).toHaveLength(1);
    expect(kinds(hours(sim, MAJOR_END_HOURS - 2))).toEqual([]);
    const rows = hours(sim, 4);
    expect(rows.map((r) => r.slice(0, 3))).toEqual([[EventKind.MajorBattleEnded, expect.any(Number), SRD], [EventKind.BattleToll, SRD, HAB]]);
    for (const f of army) expect([c.retreat[f], c.org[f]]).toEqual([0, 1]);
    // It weighs as the seventh of the army that was in it, and no more.
    expect(war.routs![0]).toBeLessThanOrEqual(1 / 7 + 0.01);
    expect(war.routs![1]).toBe(0);
  });

  it('a nation that goes home in the middle of it is out of it, with its formations: they are not beaten, nor told of', () => {
    const { sim, w, war } = plain();
    withBattles(w, { luck: 0 });
    war.sides[0].push(RUE);
    w.wars.changed();
    const hab = stand(w, HAB, 2, X0 + 1, Y0);
    const rus = stand(w, RUE, 3, X0 + 1, Y0);
    stand(w, SRD, 6, X0, Y0);
    hours(sim, 3);
    const [mb] = w.battles.majors;
    expect(mb!.camps.map((x) => [...x].sort((a, b) => a - b))).toContainEqual([RUE, HAB]);
    expect(mb!.fought!).toHaveLength(11);
    const before = men(w, hab);
    w.wars.leave(war, [RUE]);
    const kept = men(w, rus);
    hours(sim, 1);
    expect(mb!.camps.flat()).not.toContain(RUE);
    expect(mb!.fought!.some((x) => rus.includes(x[0]))).toBe(false);
    const rows = hours(sim, 72, () => w.battles.majors.length === 0);
    const toll = rows.find((r) => r[0] === EventKind.BattleToll)!;
    expect(toll.slice(1, 3)).toEqual([SRD, HAB]);
    expect(toll[4]).toBeGreaterThan(before - men(w, hab));
    expect(toll[4]).toBeLessThan(2 * 8500);
    for (const f of rus) expect([w.formations.cols.retreat[f], w.formations.cols.engaged[f]]).toEqual([0, 0]);
    expect(men(w, rus)).toBe(kept);
  });

  it('saved in the middle of it, it goes on as it would have', () => {
    const { sim, w } = plain();
    stand(w, HAB, 6, X0 + 1, Y0);
    stand(w, SRD, 4, X0, Y0);
    // One that is broken and one that stands are in the save, and who fought for whom.
    hours(sim, 9);
    expect(w.battles.majors).toHaveLength(1);
    const again = plain().sim;
    again.load(sim.save());
    again.world.risings = null;
    expect(again.world.battles.majors).toEqual(w.battles.majors);
    expect(again.hash()).toBe(sim.hash());
    const [a, b] = [hours(sim, 72), hours(again, 72)];
    expect(kinds(a)).toContain(EventKind.BattleToll);
    expect(b).toEqual(a);
    expect(again.world.wars.list[0]!.routs).toEqual(w.wars.list[0]!.routs);
    expect(again.hash()).toBe(sim.hash());
  });

  it('is broken off in the hour after its war ended, by a peace or because one of the two is no more: nobody has won it', () => {
    for (const how of ['peace', 'gone'] as const) {
      const { sim, w, war } = plain();
      stand(w, HAB, 6, X0 + 1, Y0);
      const sard = stand(w, SRD, 6, X0, Y0);
      hours(sim, 2);
      expect(w.battles.majors).toHaveLength(1);
      if (how === 'peace') makePeace(w, war);
      else {
        for (const f of sard) destroyFormation(w, f);
        w.nations.cols.living[SRD] = 0;
        w.wars.endAllOf(SRD);
        w.wars.changed();
      }
      expect(hours(sim, 1).map((r) => [r[0], r[2]]), how).toEqual([[EventKind.MajorBattleEnded, 0]]);
      expect(w.battles.majors, how).toEqual([]);
    }
  });

  it('weighs in the war as much as the share of its army that a side was beaten with: in the score, and in how weary it is', () => {
    const run = (elsewhere: number): { war: War; w: World } => {
      const { sim, w, war } = plain();
      stand(w, HAB, 6, X0 + 1, Y0);
      stand(w, SRD, 3, X0, Y0);
      const [fx, fy] = cellOf(7.2, 43.9, W, H).map(Math.floor) as [number, number];
      if (elsewhere > 0) stand(w, SRD, elsewhere, fx, fy);
      hours(sim, 72, () => w.battles.history.some((h) => h.kind === EventKind.MajorBattleEnded));
      hours(sim, 24);
      return { war, w };
    };
    const whole = run(0);
    const half = run(3);
    expect(whole.war.routs![0]).toBe(0);
    expect(whole.war.routs![1]).toBeCloseTo(1, 1);
    expect(half.war.routs![1]).toBeGreaterThan(0.4);
    expect(half.war.routs![1]).toBeLessThan(0.55);
    // In the score of the one who began the war, and in the weariness of the beaten alone.
    expect(whole.war.score - half.war.score).toBeGreaterThan(0.4 * RULES.score);
    expect(whole.war.score).toBeGreaterThanOrEqual(RULES.score);
    expect(whole.war.exhaustion[1] - half.war.exhaustion[1]).toBeGreaterThan(0.35 * RULES.weary);
    expect(whole.war.exhaustion[0]).toBeLessThan(5);
  });

  it('each side has its fortune of the day, the seed\'s: of two armies alike either may win, and the stronger most often', () => {
    const wins = (a: number, b: number, luck: number): string => {
      let out = '';
      for (let seed = 1; seed <= 12; seed++) {
        const { sim, w } = plain(seed);
        withBattles(w, { luck });
        stand(w, HAB, a, X0 + 1, Y0);
        stand(w, SRD, b, X0, Y0);
        const rows = hours(sim, 96, () => w.battles.history.some((h) => h.kind === EventKind.MajorBattleEnded));
        out += rows.find((r) => r[0] === EventKind.MajorBattleEnded)?.[2] === HAB ? 'H' : 'S';
      }
      return out;
    };
    const even = wins(3, 3, RULES.luck);
    expect(even).toContain('H');
    expect(even).toContain('S');
    expect(wins(3, 3, RULES.luck)).toBe(even);
    const strong = wins(5, 3, RULES.luck);
    expect([...strong].filter((x) => x === 'H').length).toBeGreaterThanOrEqual(9);
  }, 120_000);
});

describe('the armies of 1848 in the field', () => {
  /** The plain with Austria's generals at work, and nobody else's: `hab` and `srd` the armies, [divisions, cells east of the Ticino, cells south]. */
  const field = (hab: readonly (readonly [number, number, number])[], srd: readonly (readonly [number, number, number])[]): { sim: Sim; w: World; hab: number[]; srd: number[] } => {
    const { sim, w } = plain();
    withBattles(w, { luck: 0 });
    w.settings.aiEnabled = true;
    for (let n = 1; n < w.nations.highWater; n++) if (n !== HAB && w.nations.has(n)) w.nations.cols.aiOff[n] = 1;
    sim.command({ kind: 'setPlayer', nation: HAB });
    sim.command({ kind: 'setPlayerAi', layers: AiLayer.army });
    const put = (n: number, at: readonly (readonly [number, number, number])[]): number[] => at.flatMap(([count, dx, dy]) => stand(w, n, count, X0 + dx, Y0 + dy));
    return { sim, w, hab: put(HAB, hab), srd: put(SRD, srd) };
  };
  const began = (w: World): boolean => w.battles.history.some((h) => h.kind === EventKind.MajorBattleStarted);
  const middle = (w: World, ids: readonly number[]): [number, number] => {
    const c = w.formations.cols;
    return [ids.reduce((s, f) => s + c.x[f]!, 0) / ids.length, ids.reduce((s, f) => s + c.y[f]!, 0) / ids.length];
  };

  it('two armies that are apart gather before they fight: each alone is weaker than the enemy, and they come to the field together', () => {
    const { sim, w, hab, srd } = field([[3, 5, 0], [3, 13, 0]], [[4, -1, 0]]);
    hours(sim, 24 * 30, () => began(w));
    expect(began(w)).toBe(true);
    // Of the farther, thirteen cells off at first, one stays at home; two are about the field.
    const about = hab.filter((f) => cellDist(w, w.formations.cols.x[f]!, w.formations.cols.y[f]!, ...middle(w, srd)) <= END_CELLS);
    expect(about).toHaveLength(5);
    const [mb] = w.battles.majors;
    const rows = hours(sim, 96, () => w.battles.majors.length === 0);
    expect(rows.find((r) => r[0] === EventKind.MajorBattleEnded)![2]).toBe(HAB);
    for (const f of about) expect(mb!.fought!.some((x) => x[0] === f)).toBe(true);
  }, 60_000);

  it('one that is much the weaker keeps out of its enemy\'s way; the player\'s orders hold: on Attack it marches on it against the odds, on Hold not at the best', () => {
    const order = (sim: Sim, stance: FrontStance): void => void sim.command({ kind: 'setFrontOrder', nation: HAB, target: SRD, stance });
    const weak = field([[2, 5, 0]], [[6, -1, 0]]);
    const at = middle(weak.w, weak.hab)[0];
    /** Whether one of the army marches on the enemy's cell. */
    const marches = (x: typeof weak): boolean => x.hab.some((f) => x.w.formations.cols.moving[f] === 1 && x.w.formations.cols.targetCell[f] === Y0 * W + X0 - 1);
    for (let d = 0; d < 10; d++) {
      hours(weak.sim, 24);
      expect(marches(weak)).toBe(false);
    }
    expect(middle(weak.w, weak.hab)[0]).toBeGreaterThanOrEqual(at);
    const bold = field([[2, 5, 0]], [[6, -1, 0]]);
    order(bold.sim, FrontStance.attack);
    hours(bold.sim, 48);
    expect(marches(bold)).toBe(true);
    const strong = field([[8, 5, 0]], [[2, -1, 0]]);
    order(strong.sim, FrontStance.hold);
    hours(strong.sim, 24 * 20);
    expect(marches(strong) || began(strong.w)).toBe(false);
    order(strong.sim, FrontStance.auto);
    hours(strong.sim, 24 * 20, () => began(strong.w));
    expect(began(strong.w)).toBe(true);
  }, 60_000);

  it('a side has its orders in the same hours: who stands by a friend\'s battle is sent into it the day it begins, and called back the day it is lost', () => {
    /** Russia beside Austria, whose generals have given the day's orders an hour ago. */
    const allied = (): { sim: Sim; w: World } => {
      const { sim, w } = field([], []);
      w.wars.list[0]!.sides[0].push(RUE);
      w.wars.changed();
      hours(sim, 1);
      return { sim, w };
    };
    const marching = (w: World, ids: readonly number[]): number => ids.filter((f) => w.formations.cols.moving[f] === 1 && w.formations.cols.targetCell[f] === Y0 * W + X0).length;
    const { sim, w } = allied();
    stand(w, RUE, 3, X0 + 1, Y0);
    const hab = stand(w, HAB, 4, X0 + 2, Y0);
    stand(w, SRD, 5, X0, Y0);
    hours(sim, 7);
    expect(w.battles.majors).toHaveLength(1);
    expect(marching(w, hab)).toBe(3); // one stays at home
    const lost = allied();
    for (const f of stand(lost.w, RUE, 3, X0 + 3, Y0)) [lost.w.formations.cols.retreat[f], lost.w.formations.cols.org[f]] = [RULES.hours, RULES.order];
    const few = stand(lost.w, HAB, 2, X0 + 3, Y0);
    for (const f of few) orderMove(lost.w, f, X0 + 0.5, Y0 + 0.5);
    stand(lost.w, SRD, 6, X0, Y0);
    expect(marching(lost.w, few)).toBe(2);
    hours(lost.sim, 7);
    expect(marching(lost.w, few)).toBe(0);
  }, 60_000);

  it('who is sent against an enemy gathers with who is sent, and is not called back to the greater army that stays at home (ROADMAP R528)', () => {
    // A brigade of Sardinia's across the river; four divisions by it, and thirty by the capital's road.
    const { sim, w, hab, srd } = field([[4, 6, 0], [30, 22, 2]], [[1, -1, 0]]);
    for (const f of srd.slice(1)) destroyFormation(w, f);
    const near = hab.slice(0, 4);
    const at = near.map((f) => cellDist(w, w.formations.cols.x[f]!, w.formations.cols.y[f]!, X0 - 0.5, Y0 + 0.5));
    for (let d = 0; d < 12 && !began(w) && w.formations.has(srd[0]!) && w.formations.cols.engaged[srd[0]!] === 0; d++) {
      hours(sim, 24);
      for (const [i, f] of near.entries()) {
        const now = cellDist(w, w.formations.cols.x[f]!, w.formations.cols.y[f]!, X0 - 0.5, Y0 + 0.5);
        expect(now, `day ${d}`).toBeLessThanOrEqual(at[i]! + 0.5);
        at[i] = now;
      }
    }
    expect(Math.min(...at)).toBeLessThan(3);
  }, 60_000);

  it('a march stops before no cell that only touches its side\'s land at a corner: it takes it itself, but where its enemy presses more (ROADMAP R528)', () => {
    /** Austria's division on the one side of a corner between two cells of Modena's, bound for the cell of Sardinia's on the other, with `srd` divisions a cell beyond; the days until that cell is Austria's, -1: not in ten. */
    const corner = (srd: number, change: (w: World) => void = () => {}): number => {
      const { sim, w } = plain();
      change(w);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) w.setController((Y0 + dy) * W + X0 + dx, dx <= 0 && dy <= 0 ? HAB : dx > 0 && dy > 0 && dx === dy ? SRD : id('MOD'));
      const b = (Y0 + 1) * W + X0 + 1;
      const [g] = stand(w, HAB, 1, X0, Y0);
      if (srd > 0) stand(w, SRD, srd, X0 + 2, Y0 + 2);
      expect(orderMove(w, g!, X0 + 1.5, Y0 + 1.5)).toBe(true);
      expect([...w.paths.get(g!)!]).toEqual([Y0 * W + X0, b]);
      hours(sim, 240, () => w.cells.controller[b] === HAB);
      return w.cells.controller[b] === HAB ? w.tick / 24 : -1;
    };
    expect(corner(0)).toBeGreaterThan(0);
    expect(corner(0)).toBeLessThan(3);
    expect(corner(4)).toBe(-1);
    // As in every world without the rules of the time.
    expect(corner(0, (w) => void (w.warfare = null))).toBe(-1);
  }, 60_000);

  it('an army stands where the most of it does, not where its one strongest division comes up', () => {
    const { w } = plain();
    const army = stand(w, SRD, 5, X0, Y0);
    // Worn by a day under fire, with a fresh one coming.
    for (const f of army) w.formations.cols.org[f] = 0.5;
    const fresh = stand(w, SRD, 1, X0 - 3, Y0 + 2);
    const [mass] = massesOf(w, [...army, ...fresh]);
    expect(mass!.ids).toHaveLength(6);
    expect(mass!.cell).toBe(Y0 * W + X0);
  });
});

describe('the news of a battle', () => {
  const nation = (n: number): string => `nation.${tag1848(n)}`;
  /** The plain once a battle of `a` divisions of Austria's against `b` of Sardinia's has ended, a town's name by its row, and the men the two lost. */
  const after = (a: number, b: number): { w: World; town: (row: number) => string; lost: number } => {
    const { sim, w } = plain();
    stand(w, HAB, a, X0 + 1, Y0);
    stand(w, SRD, b, X0, Y0);
    const rows = hours(sim, 96, () => w.battles.history.some((h) => h.kind === EventKind.MajorBattleEnded));
    const toll = rows.find((r) => r[0] === EventKind.BattleToll)!;
    return { w, town: (row) => SCENARIO_1848.cities[w.cities.cols.def[row]!]!.name, lost: toll[3] + toll[4] };
  };

  it('is one line: who beat whom, where, and the men each lost; it is of the beaten as well as of the winner', () => {
    const { w, town } = after(6, 3);
    const rows = historyRows(w, nation, town);
    const [told] = rows.filter((r) => r.kind === EventKind.MajorBattleEnded);
    expect(historyText(told!)).toMatch(/^Austrian Empire beat Sardinia at [A-Z][^:]+: [\d,]+ men lost against [\d,]+$/);
    expect(rows.map((r) => r.kind)).not.toContain(EventKind.BattleToll);
    for (const n of [HAB, SRD]) {
      expect(filterHistory(rows, { ...NO_FILTER, nation: n }, w.startDay)).toContain(told);
      expect(filterHistory(rows, { ...NO_FILTER, mine: n }, w.startDay)).toContain(told);
      expect(alertRows(w, 0, n, nation, town).filter((r) => r.kind === EventKind.MajorBattleEnded).map(historyText)).toEqual([historyText(told!)]);
    }
    expect(filterHistory(rows, { ...NO_FILTER, nation: id('FRA') }, w.startDay)).not.toContain(told);
    expect(alertRows(w, 0, id('FRA'), nation, town)).toEqual([]);
  });

  it(`is in the ticker from ${TOLD_LOSSES} men lost on, with its place; one that nobody won never is`, () => {
    const ticker = (w: World, town: (row: number) => string): string[] => tickerRows(w, nation, town).filter((r) => r.kind === EventKind.MajorBattleEnded).map(historyText);
    // What is not told is not heard either: the news a message's sound is asked of.
    const heard = (w: World): boolean => tickerNews(w, 0).includes(EventKind.MajorBattleEnded);
    const small = after(4, 2);
    expect(small.lost).toBeLessThan(TOLD_LOSSES);
    expect(ticker(small.w, small.town)).toEqual([]);
    expect(heard(small.w)).toBe(false);
    const great = after(12, 7);
    expect(great.lost).toBeGreaterThan(TOLD_LOSSES);
    expect(heard(great.w)).toBe(true);
    expect(ticker(great.w, great.town)).toEqual([expect.stringMatching(/^Austrian Empire beat Sardinia at /)]);
    const [row] = tickerRows(great.w, nation, great.town).filter((r) => r.kind === EventKind.MajorBattleEnded);
    expect(cellDist(great.w, row!.x, row!.y, X0 + 0.5, Y0 + 0.5)).toBeLessThan(3);
    // Neither side beaten: the two part.
    const { sim, w } = plain();
    const hab = stand(w, HAB, 9, X0 + 1, Y0);
    stand(w, SRD, 9, X0, Y0);
    hours(sim, 2);
    for (const f of hab) w.formations.cols.x[f] = X0 + END_CELLS + 1.5;
    hours(sim, MAJOR_END_HOURS + 2);
    expect(w.battles.history.map((h) => h.kind)).toContain(EventKind.MajorBattleEnded);
    expect(ticker(w, () => 'Novara')).toEqual([]);
    expect(heard(w)).toBe(false);
  });
});

describe('the checker of it all, red with each rule out', () => {
  /** What the checker says of the hours of a battle of six divisions against three, to its end; `each` after an hour's step, before the checker reads it. */
  const said = (change: Partial<Warfare['battles']>, each: (w: World, hour: number) => void = () => {}, sard = 3): string[] => {
    const { sim, w } = plain();
    withBattles(w, change);
    stand(w, HAB, 6, X0 + 1, Y0);
    stand(w, SRD, sard, X0, Y0);
    const book = new BattleBook(tag1848);
    const out = new Set<string>();
    let hour = 0;
    book.open(w);
    sim.step(60, (x) => {
      each(x, hour++);
      for (const l of book.check(x, x.out.events)) out.add(l.split(':')[0]!);
      x.out.events.length = 0;
      x.out.fires.length = 0;
      book.open(x);
    });
    expect(w.battles.history.length).toBeGreaterThan(0);
    return [...out].sort();
  };
  /** The hour's events without those of `kind`. */
  const without = (w: World, kind: number): void => {
    const e = w.out.events;
    const kept: number[] = [];
    for (let i = 0; i < e.length; i += 6) if (e[i + 1] !== kind) kept.push(...e.slice(i, i + 6));
    e.length = 0;
    for (const x of kept) e.push(x);
  };
  it('a battle by the rules has nothing said of it', () => {
    expect(said({})).toEqual([]);
  });
  it('one of too few men; one that ends untold, or with no word of what it cost', () => {
    const { sim, w } = plain();
    withBattles(w, { men: 5000, each: 2000 });
    stand(w, HAB, 1, X0 + 1, Y0);
    stand(w, SRD, 1, X0, Y0);
    const book = new BattleBook(tag1848);
    book.open(w);
    const lines: string[] = [];
    sim.step(1, (x) => void lines.push(...book.check(x, x.out.events)));
    expect(lines.map((l) => l.split(':')[0])).toEqual(['begun']);
    // Of a battle nobody was told the end of, neither the toll nor what it weighs in the war has a cause.
    expect(said({}, (x) => without(x, EventKind.MajorBattleEnded))).toEqual(['routs', 'told', 'toll']);
    expect(said({}, (x) => without(x, EventKind.BattleToll))).toEqual(['toll']);
    expect(said({}, (x) => without(x, EventKind.MajorBattleStarted))).toContain('told');
  });
  it('a beaten army with order left, or out of the fight for longer; one that fights on its way back', () => {
    expect(said({ order: 0.9 })).toEqual(['beaten']);
    expect(said({ hours: 200 })).toEqual(['beaten']);
    expect(said({}, (x) => x.formations.forEach((f) => void (x.formations.cols.retreat[f]! > 0 && x.formations.cols.nation[f] === SRD && (x.formations.cols.engaged[f] = 1))))).toEqual(['out']);
  });
  it('one in its list that is of the other camp, a nation that is in no war with it; a side beaten with more than its army', () => {
    expect(said({}, (x) => x.battles.majors.forEach((m) => m.fought!.forEach((q) => (q[1] = 0))))).toContain('fought');
    expect(said({}, (x) => x.battles.majors.forEach((m) => m.camps[0].includes(RUE) || m.camps[0].push(RUE)))).toEqual(['left']);
    expect(said({}, (x) => x.wars.list.forEach((y) => y.routs && (y.routs[1] += 1)))).toEqual(['routs']);
  });
});
