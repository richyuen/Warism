import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import { capitalCell } from '../../src/sim/systems/capitals';
import { orderMove } from '../../src/sim/systems/movement';
import { declareWar, makePeace } from '../../src/sim/systems/war';
import { Warfare } from '../../src/sim/warfare';
import type { War } from '../../src/sim/wars';
import { navOf, type World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { callShort } from '../../src/ui/i18n';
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

  it('is something done in its war, as is the smallest fight, on land and at sea; in no other (ROADMAP R544)', () => {
    const { sim, w, war } = plain();
    const other = w.wars.start([id('DEN')], [SRD], w.tick);
    const last = (): [number | undefined, number | undefined] => [war.stirred, other.stirred];
    hours(sim, 5);
    expect(last()).toEqual([0, 0]);
    // A division on each side, no battle by the rules.
    const two = [...stand(w, HAB, 1, X0 + 1, Y0), ...stand(w, SRD, 1, X0, Y0)];
    expect(hours(sim, 1)).toEqual([]);
    expect(last()).toEqual([5, 0]);
    for (const f of two) destroyFormation(w, f);
    hours(sim, 3);
    expect(last()).toEqual([5, 0]);
    const [ax, ay] = cellOf(14.6, 43.2, W, H).map(Math.floor) as [number, number];
    for (const n of [HAB, SRD]) stand(w, n, 1, ax, ay, 'line_squadron');
    hours(sim, 1);
    expect(w.seaBattles).toHaveLength(1);
    expect(last()).toEqual([9, 0]);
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

  /** Two of Sardinia's divisions stand by Austria's army, fourteen of it farther off: the day on which the two are met, -1 for not in eight, and the most that were bound for them. */
  const met = ({ sim, w, hab, srd }: ReturnType<typeof field>): [day: number, bound: number] => {
    const c = w.formations.cols;
    const [a, b] = srd as [number, number];
    const cell = Math.floor(c.y[a]!) * W + Math.floor(c.x[a]!);
    const over = (): boolean => [a, b].some((f) => !w.formations.has(f) || c.engaged[f] === 1);
    let bound = 0;
    for (let d = 1; d <= 8; d++) {
      hours(sim, 24, () => over());
      bound = Math.max(bound, hab.filter((f) => c.moving[f] === 1 && c.targetCell[f] === cell).length);
      if (over()) return [d, bound];
    }
    return [-1, bound];
  };
  /** What Austria besieges. */
  const besieged = (w: World): string[] => w.sieges.filter((s) => s.by === HAB).map((s) => w.forts!.byId(w, s.fort)!.name);
  /** `count` of Austria's divisions before Mantua, which Sardinia holds with `inside` of its own; then `fresh` more of them `by` it, `two` of Sardinia's, and `first` farther off. */
  const siege = (count: number, inside = 0, fresh = 0, first = 14, by: readonly [number, number] = [12, 1], two: readonly [number, number] = [14, -1]): ReturnType<typeof field> => {
    const x = field([[count, 12, 2]], [[inside, 13, 2]]);
    const mantua = x.w.forts!.of(x.w).find((y) => y.name === 'Mantua')!;
    expect(mantua.reach).toEqual([(Y0 + 2) * W + X0 + 13]);
    for (const c of mantua.reach) x.w.setController(c, SRD);
    hours(x.sim, 30);
    expect(besieged(x.w)).toContain('Mantua');
    return { ...x, hab: [...x.hab, ...stand(x.w, HAB, fresh, X0 + by[0], Y0 + by[1])], srd: [...stand(x.w, SRD, 2, X0 + two[0], Y0 + two[1]), ...stand(x.w, SRD, first, X0 + 2, Y0)] };
  };

  it('an enemy at hand that it has twice the might of is met before his first army farther off, though that lies within a march of it or would take every man: by as many as that takes; not one inside a fortress, nor by the men of a siege (ROADMAP R547)', () => {
    const first = [14, -6, 0] as const;
    // His first army eighteen cells from the two, and fifteen.
    for (const [ours, two] of [[8, 12], [5, 9]]) expect(met(field([[12, ours!, 0]], [[2, two!, 1], first]))).toEqual([2, 4]);
    // Three have not twice the might of two; and seven cells off is not at hand.
    expect(met(field([[3, 5, 0]], [[2, 9, 1], first]))).toEqual([-1, 0]);
    expect(met(field([[12, 5, 0]], [[2, 9, 6], first]))).toEqual([-1, 0]);
    // In Alessandria.
    expect(met(field([[12, 3, 3]], [[2, 0, 4], [14, -9, 1]]))).toEqual([-1, 0]);
    // Before Mantua, which Sardinia holds: three besiege it, and one stays at home. Two are too few for the two; three go together.
    expect(met(siege(6))).toEqual([-1, 0]);
    const [day, bound] = met(siege(8));
    expect(day).toBeGreaterThan(0);
    expect(bound).toBe(3);
  }, 120_000);

  it('who stands outside a fortress is no army with those inside, whom its siege sees to: what that does not take goes for him (ROADMAP R549)', () => {
    // Three divisions in Mantua with the garrison: whoever besieges them goes on with it, and four go for the two outside, as many as if nobody were inside; with no other army of his
    // in the field too. And two days' march from the siege, by themselves: three of four, who are fewer than his men inside and outside together.
    for (const [go, ...at] of [[4, 8], [4, 8, 0], [3, 4, 14, [18, -3], [16, -2]]] as [number, number, number?, [number, number]?, [number, number]?][]) {
      const x = siege(13, 3, ...at);
      const c = x.w.formations.cols;
      const sit = (): number[] => x.hab.slice(0, 13).filter((f) => cellDist(x.w, c.x[f]!, c.y[f]!, X0 + 13.5, Y0 + 2.5) < 1.6);
      const sat = sit();
      expect(sat.length).toBeGreaterThanOrEqual(11);
      expect(met(x), String(at)).toEqual([2, go]);
      expect(sit(), String(at)).toEqual(sat);
      expect(besieged(x.w)).toContain('Mantua');
    }
    // The siege takes them all.
    expect(met(siege(13, 3, 1))).toEqual([-1, 0]);
  }, 120_000);

  it('of two friends each with the odds by itself neither waits for the other\'s greater army, which stays where it is: they march, and nobody who marched is called back (ROADMAP R545)', () => {
    // A division of Sardinia's; before it five of Austria's, fourteen of Russia's by them, and twelve more of Austria's behind.
    const { sim, w, hab, srd } = field([[5, 8, 0], [12, 20, 2]], [[1, -1, 0]]);
    w.wars.list[0]!.sides[0].push(RUE);
    w.wars.changed();
    w.nations.cols.aiOff[RUE] = 0;
    const all = [...hab, ...stand(w, RUE, 14, X0 + 11, Y0)];
    const c = w.formations.cols;
    const met = (): boolean => !w.formations.has(srd[0]!) || c.engaged[srd[0]!] === 1;
    const off = (f: number): number => cellDist(w, c.x[f]!, c.y[f]!, X0 - 0.5, Y0 + 0.5);
    const gone = new Map<number, number>();
    for (let d = 0; d < 12 && !met(); d++) {
      hours(sim, 24, met);
      for (const f of all) {
        if (c.moving[f] === 0 && !gone.has(f)) continue;
        expect(off(f), `day ${d}`).toBeLessThanOrEqual((gone.get(f) ?? Infinity) + 0.5);
        gone.set(f, off(f));
      }
    }
    expect(met()).toBe(true);
    // Of both.
    expect(new Set([...gone.keys()].map((f) => c.nation[f]))).toEqual(new Set([HAB, RUE]));
  }, 60_000);

  /**
   * The island of Sardinia with the north of it in Naples's hands but for the middle of its province, and Naples's own from of old its south-western corner: four divisions of
   * Sardinia's in the south, whose generals are at work, and nobody else in the field; no peace for want of anything.
   */
  const isle = (): { sim: Sim; w: World; army: number[]; lost: number[]; corner: number[] } => {
    const sim = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'M'), options: { size: 'M' } });
    const w = sim.world;
    const NAP = id('NAP');
    w.risings = null;
    for (const f of w.formations.ids()) destroyFormation(w, f);
    const { grid, graph } = navOf(w);
    const at = cellOf(9, 40.1, W, H).map(Math.floor) as [number, number];
    const land = grid.component[at[1] * W + at[0]]!;
    const cells = Array.from(grid.component.keys()).filter((c) => grid.component[c] === land && w.cells.owner[c] === SRD);
    const north = w.cells.province[at[1] * W + at[0]]!;
    const middle = graph.centre[north]!;
    const south = Math.max(...cells.map((c) => Math.floor(c / W)));
    const corner = cells.filter((c) => Math.floor(c / W) >= south - 1);
    const lost = cells.filter((c) => w.cells.province[c] === north && cellDist(w, (c % W) + 0.5, Math.floor(c / W) + 0.5, (middle % W) + 0.5, Math.floor(middle / W) + 0.5) > 2.5);
    expect([corner.length, lost.length].map((n) => n > 0)).toEqual([true, true]);
    for (const c of [...corner, ...lost]) w.setController(c, NAP);
    for (const c of corner) w.cells.owner[c] = NAP;
    const war = declareWar(w, SRD, NAP)!;
    for (const s of [0, 1] as const) war.sides[s] = war.sides[s].slice(0, 1);
    w.wars.changed();
    w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { peace: { ...w.warfare!.peace, least: 10_000, still: 10_000 } });
    w.settings.aiEnabled = true;
    for (let n = 1; n < w.nations.highWater; n++) if (n !== SRD && w.nations.has(n)) w.nations.cols.aiOff[n] = 1;
    sim.command({ kind: 'setPlayer', nation: SRD });
    sim.command({ kind: 'setPlayerAi', layers: AiLayer.army });
    return { sim, w, army: stand(w, SRD, 4, middle % W, Math.floor(middle / W) + 4), lost, corner };
  };

  it('what an enemy holds of a province whose middle is still the side\'s own is won back, and none of the enemy\'s own is gone for (ROADMAP R546)', () => {
    const { sim, w, lost, corner } = isle();
    const held = (cells: readonly number[], n: number): number => cells.filter((c) => w.cells.controller[c] === n).length;
    hours(sim, 24 * 60, () => held(lost, SRD) === lost.length);
    expect(held(lost, SRD)).toBe(lost.length);
    hours(sim, 24 * 20);
    expect(held(corner, id('NAP'))).toBe(corner.length);
  }, 60_000);

  it('the checker says of an army that it has stood still thirty days with such land to win back; not one whose generals send it there, nor with an enemy there, nor of a lone division (ROADMAP R546)', () => {
    /** The checker's lines of forty days in which nobody moves; `change`: the world before them. */
    const lines = (change: (x: ReturnType<typeof isle>) => void = () => {}, kept = true): string[] => {
      const x = isle();
      change(x);
      const { sim, w } = x;
      const c = w.formations.cols;
      const was = w.formations.ids().map((f) => [f, c.x[f]!, c.y[f]!] as const);
      const book = new BattleBook(tag1848);
      const out: string[] = [];
      book.open(w);
      sim.step(24 * 40, (y) => {
        if (kept) for (const [f, px, py] of was) [c.moving[f], c.x[f], c.y[f], c.org[f], c.supply[f]] = [0, px, py, 1, 1];
        out.push(...book.check(y, y.out.events));
        y.out.events.length = 0;
        y.out.fires.length = 0;
        book.open(y);
      });
      return out;
    };
    expect(lines()).toEqual(["idle: SRD's army has stood still for 30 days with land of SRD's in NAP's hands and nobody on it"]);
    expect(lines(() => {}, false)).toEqual([]);
    expect(lines(({ w, lost }) => void stand(w, id('NAP'), 1, lost[0]! % W, Math.floor(lost[0]! / W), 'line_brigade'))).toEqual([]);
    expect(lines(({ w, army }) => void army.slice(1).forEach((f) => destroyFormation(w, f)))).toEqual([]);
  }, 60_000);

  type Place = [lon: number, lat: number];
  it.each<[string, Place, Place, Place]>([
    ['across a strait, two days\' march from it as the crow flies', [15.15, 37.95], [15.75, 38.1], [14.3, 37.6]],
    ['across a strait, farther from it', [14.3, 37.4], [15.75, 38.1], [13.4, 37.7]],
    ['behind a land at peace', [15.1, 40.6], [16.2, 39.7], [14.4, 41.1]],
  ])('an enemy\'s army that nobody can march to stands before no other, and is not met beside it: %s (ROADMAP R542)', (_, landed, far, home) => {
    const sim = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'XL'), options: { size: 'XL' } });
    const w = sim.world;
    const { w: width, h, province } = w.cells;
    const NAP = id('NAP');
    w.risings = null;
    for (const f of w.formations.ids()) destroyFormation(w, f);
    const { component } = navOf(w).grid;
    const at = ([lon, lat]: Place): [number, number] => cellOf(lon, lat, width, h).map(Math.floor) as [number, number];
    const cell = (p: Place): number => at(p)[1] * width + at(p)[0];
    const give = (n: number, of: (c: number) => boolean): void => {
      for (let c = 0; c < component.length; c++) if (component[c] !== 0 && of(c)) w.setController(c, n);
    };
    // Sicily is Sardinia's, and Campania; Calabria Naples's still, and nobody's enemy holds the land between those two.
    give(SRD, (c) => component[c] === component[cell([14.3, 37.6])] || province[c] === province[cell([14.9, 40.8])]);
    give(id('TUS'), (c) => province[c] === province[cell([16, 40.5])]);
    const war = declareWar(w, SRD, NAP)!;
    for (const s of [0, 1] as const) war.sides[s] = war.sides[s].slice(0, 1);
    w.wars.changed();
    w.settings.aiEnabled = true;
    for (let n = 1; n < w.nations.highWater; n++) if (n !== SRD && w.nations.has(n)) w.nations.cols.aiOff[n] = 1;
    sim.command({ kind: 'setPlayer', nation: SRD });
    sim.command({ kind: 'setPlayerAi', layers: AiLayer.army });
    // Two divisions of Naples's by Sardinia's eight, and ten that have no way to either.
    const [x, y] = at(landed);
    give(NAP, (c) => Math.abs((c % width) - x) <= 2 && Math.abs(Math.floor(c / width) - y) <= 2);
    stand(w, NAP, 2, x, y);
    stand(w, NAP, 10, ...at(far));
    stand(w, SRD, 8, ...at(home));
    expect(cellDist(w, x, y, ...at(far))).toBeLessThan(w.atSize(16));
    hours(sim, 24 * 20, () => began(w));
    expect(began(w)).toBe(true);
    const [mb] = w.battles.majors;
    expect(cellDist(w, mb!.x, mb!.y, x + 0.5, y + 0.5)).toBeLessThan(6);
  }, 60_000);

  it('an enemy\'s army on a cell shut in by a land at peace, where its province is open, keeps nobody from what else there is to do (ROADMAP R542)', () => {
    // Four divisions of Sardinia's, who would take all that Austria may send; its capital is open.
    const { sim, w, hab, srd } = field([[9, 8, 0]], [[4, -1, 0]]);
    const c = w.formations.cols;
    const cell = Y0 * W + X0 - 1;
    const { graph } = navOf(w);
    expect([-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => cell + dy * W + dx))).not.toContain(graph.centre[graph.nodeOf[cell]!]);
    for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) if (dx !== 0 || dy !== 0) w.setController(cell + dy * W + dx, id('SWI'));
    const seat = capitalCell(w, SRD);
    const bound = (): number => hab.filter((f) => c.moving[f] === 1 && c.targetCell[f] === seat).length;
    hours(sim, 24 * 3, () => bound() > 0);
    // As many as a capital takes, and all of them away from the army that nobody can come at.
    expect(bound()).toBeGreaterThanOrEqual(6);
    hours(sim, 24 * 4);
    expect(srd.every((f) => c.engaged[f] === 0)).toBe(true);
    expect(hab.filter((f) => cellDist(w, c.x[f]!, c.y[f]!, X0 + 8.5, Y0 + 0.5) > 3).length).toBeGreaterThanOrEqual(6);
  }, 60_000);

  it('the checker says of an army that it has stood thirty days by one it could beat; not where it has no way to it, nor where it is too weak for all of it, nor of a remnant (ROADMAP R542); and twenty by one at hand, though it besieges a fortress, but for as many as that takes (R547)', () => {
    /** The checker's lines of forty days in which Austria's nine divisions are kept where they are, nine cells from Sardinia's one; `change`: the world before them; `east`: the cells Austria's and Sardinia's go to the east after sixteen of them. */
    const lines = (change: (w: World, srd: number) => void = () => {}, at: Parameters<typeof field> = [[[9, 8, 0]], [[1, -1, 0]]], east: readonly [hab: number, srd: number] = [0, 0]): string[] => {
      const { sim, w, hab, srd } = field(...at);
      change(w, srd[0]!);
      const c = w.formations.cols;
      const kept = w.formations.ids().map((f) => [f, c.x[f]!, c.y[f]!, c.strength[f]!] as const);
      expect(kept.length).toBeGreaterThanOrEqual(hab.length + srd.length);
      const book = new BattleBook(tag1848);
      const out: string[] = [];
      const start = w.tick;
      book.open(w);
      sim.step(24 * 40, (x) => {
        const go = (f: number): number => (x.tick < start + 24 * 16 ? 0 : east[hab.includes(f) ? 0 : 1]);
        for (const [f, px, py, men] of kept) [c.moving[f], c.x[f], c.y[f], c.strength[f], c.org[f], c.supply[f]] = [0, px + go(f), py, men, 1, 1];
        out.push(...book.check(x, x.out.events));
        x.out.events.length = 0;
        x.out.fires.length = 0;
        book.open(x);
      });
      return out;
    };
    expect(lines()).toEqual(["stands: 77k of HAB's have stood 30 days by 9k of SRD's, with a way to them"]);
    // Sixteen days here and twenty-four 400 km on: they march after it. But where it alone went by them, from one side of theirs to the other, they stood.
    const chased: Parameters<typeof field> = [[[9, 8, 0]], [[1, -1, 0]]];
    expect(lines(() => {}, chased, [21, 21])).toEqual([]);
    expect(lines(() => {}, [[[9, 5, 0]], [[1, -1, 0]]], [0, 12])).toEqual(["stands: 77k of HAB's have stood 30 days by 9k of SRD's, with a way to them"]);
    // Two more of Sardinia's behind it, an army of their own: with them it has a third of Austria's.
    expect(lines((w, f) => {
      const [far] = stand(w, SRD, 2, X0 - 9, Y0);
      expect(massesOf(w, [f, far!])).toHaveLength(2);
    })).toEqual([]);
    expect(lines((w, f) => void (w.formations.cols.strength[f] = RULES.each - 500))).toEqual([]);
    // Every province about its own is Switzerland's, who lets nobody through; Austria's army stands beyond them, on its own land.
    expect(lines((w) => {
      const { province } = w.cells;
      const own = province[Y0 * W + X0 - 1]!;
      const about = new Set<number>();
      for (let i = W; i < province.length - W; i++) if (province[i] === own) for (const d of [-1, 1, -W, W, -W - 1, 1 - W, W - 1, W + 1]) about.add(province[i + d]!);
      about.delete(own);
      about.delete(0);
      expect(about.has(province[Y0 * W + X0 + 8]!)).toBe(false);
      for (let i = 0; i < province.length; i++) if (about.has(province[i]!) && w.cells.controller[i] !== 0) w.setController(i, id('SWI'));
      expect(w.cells.controller[Y0 * W + X0 + 8]).toBe(HAB);
    })).toEqual([]);
    // Before Casale and Alessandria, which take 27,000 of them, with one of Sardinia's four cells off: with five there are 16,000 left, not three times as many as that.
    expect(lines(() => {}, [[[9, 1, 2]], [[1, 4, 0]]])).toEqual(["stands: 50k of HAB's have stood 20 days by 9k of SRD's, with a way to them"]);
    expect(lines(() => {}, [[[5, 1, 2]], [[1, 4, 0]]])).toEqual([]);
    // Nor where each man is worth a third more: it is men that the fortresses take, and might that is left of the others (ROADMAP R565: 26 French divisions before Cádiz).
    expect(lines((w) => void (w.warfare!.worthOf = (_, n) => (n === HAB ? 1.35 : 1)), [[[5, 1, 2]], [[1, 4, 0]]])).toEqual([]);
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
  // The page of 1848 calls its states by their short names (R558).
  beforeAll(() => callShort(true));
  afterAll(() => callShort(false));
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
    expect(historyText(told!)).toMatch(/^Austria beat Sardinia at [A-Z][^:]+: [\d,]+ men lost against [\d,]+$/);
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
    expect(ticker(great.w, great.town)).toEqual([expect.stringMatching(/^Austria beat Sardinia at /)]);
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
  it('nothing of one that broke in the hour before a battle by hand: it is on its way back, and has not fought on it (ROADMAP R560)', () => {
    const { w } = plain();
    const [broke] = stand(w, SRD, 1, X0, Y0);
    [w.formations.cols.retreat[broke!], w.formations.cols.engaged[broke!]] = [96, 1];
    const book = new BattleBook(tag1848);
    const says = (hand: boolean): string[] => {
      book.open(w);
      return book.check(w, [], hand).map((l) => l.split(':')[0]!);
    };
    expect(says(true)).toEqual([]);
    expect(says(false)).toEqual(['out']);
  });
  it('a war in which nobody fights, besieges or takes land for longer than the file has it; not one that is to last to its day, nor one with a fight in it, on land or at sea (ROADMAP R544)', () => {
    const { still } = SCENARIO_1848.warfare!.peace;
    /** What it says of `still` days and ten of Austria's war with Sardinia in which the world has no such rule; `each`: the world and the war after each hour. */
    const lines = (each: (w: World, x: War, hour: number) => void = () => {}): string[] => {
      const { sim, w, war } = plain();
      w.warfare = Object.assign(Object.create(Warfare.prototype) as Warfare, w.warfare, { peace: { ...w.warfare!.peace, least: 10_000, still: 10_000 } });
      const book = new BattleBook(tag1848);
      const out: string[] = [];
      let hour = 0;
      book.open(w);
      sim.step(24 * (still + 10), (x) => {
        each(x, war, hour++);
        out.push(...book.check(x, x.out.events));
        x.out.events.length = 0;
        x.out.fires.length = 0;
        book.open(x);
      });
      return out;
    };
    const red = lines();
    expect(red[0]).toBe(`quiet: the war of HAB on SRD goes on after ${still + 1} days in which nobody fought, besieged or took land, over ${still}`);
    expect(red.length).toBeGreaterThan(5);
    expect(lines((_, x) => void (x.stands = 24 * (still + 20)))).toEqual([]);
    const day = 24 * 40;
    // Two brigades that meet for an hour, and two squadrons.
    const meet = (template: string, x: number, y: number) => {
      const both: number[] = [];
      return (w: World, _: War, hour: number): void => {
        if (hour === day) both.push(...stand(w, HAB, 1, x, y, template), ...stand(w, SRD, 1, x, y, template));
        if (hour === day + 2) for (const f of both) if (w.formations.has(f)) destroyFormation(w, f);
      };
    };
    expect(lines(meet('line_brigade', X0, Y0))).toEqual([]);
    expect(lines(meet('line_squadron', ...(cellOf(14.6, 43.2, W, H).map(Math.floor) as [number, number])))).toEqual([]);
  }, 60_000);
  it('one in its list that is of the other camp, a nation that is in no war with it; a side beaten with more than its army', () => {
    expect(said({}, (x) => x.battles.majors.forEach((m) => m.fought!.forEach((q) => (q[1] = 0))))).toContain('fought');
    expect(said({}, (x) => x.battles.majors.forEach((m) => m.camps[0].includes(RUE) || m.camps[0].push(RUE)))).toEqual(['left']);
    expect(said({}, (x) => x.wars.list.forEach((y) => y.routs && (y.routs[1] += 1)))).toEqual(['routs']);
  });
});
