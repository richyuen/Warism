import { describe, expect, it } from 'vitest';
import { cellOf } from '../../src/sim/data/terrain';
import { PLAN_PROBE, planArmies } from '../../src/sim/ai/fieldArmies';
import { AT_ONCE, LOAD, railKmPerHour, Rails, RUN, WORTH } from '../../src/sim/railways';
import { stepKm } from '../../src/sim/nav/grid';
import { RULES_1848, TEMPLATES_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { equipFormation } from '../../src/sim/systems/elements';
import { MARCH_DUTY, marchHoursLeft, marchLeft, orderMove } from '../../src/sim/systems/movement';
import { grantTechs, techMask } from '../../src/sim/tech';
import { navOf, type World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { RailBook } from '../helpers/railInvariants';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R559: railways that carry armies, and the telegraph along them. 1866: 285,000 men over five lines in 25 days.

type Place = readonly [lon: number, lat: number];
const [NANTES, STRASBOURG, ORLEANS, TOURS]: readonly [Place, Place, Place, Place] = [[-1.55, 47.22], [7.6, 48.58], [1.9, 47.9], [0.69, 47.39]];
const KOLN: Place = [6.96, 50.94];
const [FRA, PRE] = ['FRA', 'PRE'].map(id) as [number, number];
const RAILWAYS = techMask([RULES_1848.techs.findIndex((t) => t.rail)]);
/** A world of 1848 in which nobody orders anything. */
function still(): { s: Sim; w: World } {
  const s = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
  s.world.settings.aiEnabled = false;
  s.world.risings = null;
  return { s, w: s.world };
}
/** `k` divisions of `n` at `from`, ordered to `to`. */
function send(w: World, n: number, from: Place, to: Place, k = 3, of = 'line_division'): number[] {
  const c = w.formations.cols;
  const t = TEMPLATES_1848.findIndex((q) => q.id === of);
  const [x, y] = cellOf(from[0], from[1], w.cells.w, w.cells.h).map(Math.floor) as [number, number];
  const [tx, ty] = cellOf(to[0], to[1], w.cells.w, w.cells.h).map(Math.floor) as [number, number];
  return Array.from({ length: k }, () => {
    const f = w.formations.create();
    [c.nation[f], c.template[f], c.x[f], c.y[f], c.supply[f], c.org[f]] = [n, t, x + 0.5, y + 0.5, 1, 1];
    equipFormation(w, f, t);
    expect(orderMove(w, f, tx + 0.5, ty + 0.5)).toBe(true);
    return f;
  });
}
/** The days until all of `ids` are there. */
function days(s: Sim, ids: readonly number[], most = 60): number {
  const c = s.world.formations.cols;
  let h = 0;
  for (; h < most * 24 && ids.some((f) => c.moving[f] === 1); h++) s.step(1);
  return h / 24;
}

describe('armies by rail (ROADMAP R559)', () => {
  it('a corps crosses France in a week where it marched for three; and a way of a hundred kilometres is no shorter by train', () => {
    const way = (rail: boolean, from: Place, to: Place, of?: string): number => {
      const { s, w } = still();
      if (rail) grantTechs(w, FRA, RAILWAYS);
      return days(s, send(w, FRA, from, to, 3, of));
    };
    const [train, foot] = [way(true, NANTES, STRASBOURG), way(false, NANTES, STRASBOURG)];
    expect(foot).toBeGreaterThan(20);
    // Loaded, its turn on the line, and the run: 1866's figures.
    expect(train).toBeGreaterThan(LOAD);
    expect(train).toBeLessThan(9);
    expect(way(true, ORLEANS, TOURS)).toBeCloseTo(way(false, ORLEANS, TOURS), 0);
    // Horse is as fast as it was on a way on which the train would keep it back.
    expect(way(true, TOURS, NANTES, 'horse_brigade')).toBe(way(false, TOURS, NANTES, 'horse_brigade'));
    expect(railKmPerHour(1000) * 24 * (LOAD + 1000 / RUN)).toBeCloseTo(1000, 6);
    // From WORTH on a train is the faster than the foot of the line on a road over a plain.
    const foot4 = 4 * MARCH_DUTY;
    expect(railKmPerHour(WORTH)).toBeGreaterThan(foot4);
    expect(railKmPerHour(WORTH - 10)).toBeLessThan(foot4);
  });

  it('a whole army goes in its turns, as in 1866: so many divisions of a state at a time, and who waits for a place marches', () => {
    const { s, w } = still();
    grantTechs(w, FRA, RAILWAYS);
    const c = w.formations.cols;
    // 285,000 men.
    const army = send(w, FRA, NANTES, STRASBOURG, 36);
    const riding = (): number[] => army.filter((f) => c.moving[f] === 1 && new Rails(w).pace(f, w.paths.get(f)![c.pathStep[f]! + 1]!) > 0);
    const first = riding();
    expect(first).toHaveLength(AT_ONCE);
    s.step(24 * 3);
    // The same ones still, and ahead of the rest, who have marched meanwhile.
    expect(riding()).toEqual(first);
    const [ahead, behind] = [first[0]!, army.find((f) => !first.includes(f))!];
    const [x0] = cellOf(NANTES[0], NANTES[1], w.cells.w, w.cells.h).map(Math.floor) as [number, number];
    expect(c.x[ahead]! - x0).toBeGreaterThan(2 * (c.x[behind]! - x0));
    expect(c.x[behind]! - x0).toBeGreaterThan(2);
    let d = 3;
    const there: number[] = [];
    for (; d < 40 && there.length < army.length; d++) {
      s.step(24);
      expect(riding().length).toBeLessThanOrEqual(AT_ONCE);
      for (const f of army) if (c.moving[f] === 0 && !there.includes(f)) there.push(f);
      if (d === 9) expect(there.length).toBe(AT_ONCE);
    }
    expect(there.slice(0, AT_ONCE).sort((a, b) => a - b)).toEqual([...first].sort((a, b) => a - b));
    expect(d).toBeGreaterThan(12);
    expect(d).toBeLessThanOrEqual(25);
  });

  it('saved on the way and loaded, it goes on as it would have: who has a place on a train is no state of its own', () => {
    const { s, w } = still();
    grantTechs(w, FRA, RAILWAYS);
    const ids = send(w, FRA, NANTES, STRASBOURG, 24);
    s.step(3 * 24 + 7);
    const t = still().s;
    t.load(s.save());
    expect(ids.filter((f) => t.world.formations.cols.moving[f] === 1).length).toBe(24);
    for (let d = 1; d <= 12; d++) {
      s.step(24);
      t.step(24);
      expect(t.hash(), `day ${d}`).toBe(s.hash());
    }
    // Some are there by then, and some not.
    const there = ids.filter((f) => w.formations.cols.moving[f] !== 1).length;
    expect(there).toBeGreaterThan(0);
    expect(there).toBeLessThan(24);
  });

  it('no place is taken by who has no use for it: on a short way, or on the retreat', () => {
    const { w } = still();
    grantTechs(w, FRA, RAILWAYS);
    const c = w.formations.cols;
    const near = send(w, FRA, ORLEANS, TOURS, AT_ONCE);
    const back = send(w, FRA, NANTES, STRASBOURG, AT_ONCE);
    for (const f of back) c.retreat[f] = 24;
    const [last] = send(w, FRA, NANTES, STRASBOURG, 1) as [number];
    const pace = (f: number): number => new Rails(w).pace(f, w.paths.get(f)![c.pathStep[f]! + 1]!);
    expect(near.map(pace)).toEqual(near.map(() => 0));
    expect(pace(last)).toBeGreaterThan(2);
    // The retreat over, they are before it: none has come farther than another, and they set out first.
    for (const f of back) c.retreat[f] = 0;
    expect(back.map(pace).every((p) => p > 2)).toBe(true);
    expect(pace(last)).toBe(0);
  });

  it('the hours that it has left are those it takes', () => {
    const { s, w } = still();
    grantTechs(w, FRA, RAILWAYS);
    const ids = send(w, FRA, NANTES, STRASBOURG);
    const told = marchHoursLeft(w, ids[0]!) / 24;
    expect(days(s, ids)).toBeCloseTo(told, 0);
  });

  it('is told of an army that some of its way goes by train, and of none that goes on foot, falls back or has no railways', () => {
    const { w } = still();
    const c = w.formations.cols;
    const [far] = send(w, FRA, NANTES, STRASBOURG) as [number, number, number];
    const [near] = send(w, FRA, ORLEANS, TOURS) as [number, number, number];
    expect(marchLeft(w, far).rail).toBe(false);
    const onFoot = marchLeft(w, far).hours;
    grantTechs(w, FRA, RAILWAYS);
    expect(marchLeft(w, far)).toMatchObject({ rail: true });
    expect(marchLeft(w, far).hours).toBeLessThan(onFoot / 2);
    expect(marchLeft(w, near).rail).toBe(false);
    c.retreat[far] = 24;
    expect(marchLeft(w, far)).toEqual({ hours: onFoot, rail: false });
    c.moving[far] = 0;
    expect(marchLeft(w, far)).toEqual({ hours: 0, rail: false });
  });

  it('no train goes for who has no railways, over land that is held by another than whose it is, nor where an enemy stands', () => {
    const { w } = still();
    const [f] = send(w, FRA, NANTES, STRASBOURG) as [number, number, number];
    const cell = w.formations.cols.originCell[f]!;
    const pace = (): number => new Rails(w).pace(f, cell);
    expect(pace()).toBe(0);
    grantTechs(w, FRA, RAILWAYS);
    expect(pace()).toBeGreaterThan(2);
    // An enemy by the town.
    w.wars.start([PRE], [FRA], w.tick);
    expect(pace()).toBeGreaterThan(2);
    const [foe] = send(w, PRE, NANTES, ORLEANS) as [number, number, number];
    expect(pace()).toBe(0);
    [w.formations.cols.x[foe], w.formations.cols.y[foe]] = cellOf(STRASBOURG[0], STRASBOURG[1], w.cells.w, w.cells.h).map((v) => Math.floor(v) + 0.5) as [number, number];
    for (const g of w.formations.ids()) if (g !== foe && w.formations.cols.nation[g] === PRE) w.formations.remove(g);
    expect(pace()).toBeGreaterThan(2);
    // Over the enemy's own land, with railways or without.
    grantTechs(w, PRE, RAILWAYS);
    const [ex, ey] = cellOf(...KOLN, w.cells.w, w.cells.h).map(Math.floor) as [number, number];
    const over = ey * w.cells.w + ex;
    for (const g of w.formations.ids()) if (w.formations.cols.nation[g] === PRE) w.formations.remove(g);
    expect([w.cells.owner[over], w.cells.controller[over]]).toEqual([PRE, PRE]);
    expect(new Rails(w).pace(f, over)).toBe(0);
    // Taken by it.
    w.setController(cell, PRE);
    expect(pace()).toBe(0);
  });

  it('by the telegraph along them a state\'s generals plan twice a day', () => {
    const { w } = still();
    w.settings.aiEnabled = true;
    for (const x of [...w.wars.list]) w.wars.end(x);
    w.wars.start([PRE], [FRA], w.tick);
    /** The plans that the two make in a day. */
    const plans = (): number => {
      let k = 0;
      PLAN_PROBE.after = () => void k++;
      const from = w.tick;
      for (let h = 0; h < 24; h += 6) {
        (w as { tick: number }).tick = from + h;
        planArmies(w);
      }
      (w as { tick: number }).tick = from;
      delete PLAN_PROBE.after;
      return k;
    };
    expect(plans()).toBe(2);
    grantTechs(w, FRA, RAILWAYS);
    expect(plans()).toBe(3);
    grantTechs(w, PRE, RAILWAYS);
    expect(plans()).toBe(4);
  });
});

describe('the checker of the railways, red with each rule out', () => {
  /** What the checker says of six days of `k` divisions on their way from `from` to `to`, `each` after an hour's step, before the checker reads it; and how often it saw a train. */
  const said = (k: number, each: (w: World, ids: readonly number[]) => void = () => {}, from = NANTES, to = STRASBOURG, after: (w: World) => void = () => {}): [lines: string[], seen: boolean, most: number] => {
    const { s, w } = still();
    grantTechs(w, FRA, RAILWAYS);
    const ids = send(w, FRA, from, to, k);
    const book = new RailBook(tag1848);
    const out = new Set<string>();
    book.open(w);
    s.step(6 * 24, (x) => {
      each(x, ids);
      for (const l of book.check(x)) out.add(l.split(':')[0]!);
      after(x);
      book.open(x);
    });
    return [[...out].sort(), book.seen > 0, book.most];
  };

  it('a corps and an army on their way by the rules have nothing said of them, and are seen to go by train', () => {
    expect(said(3)).toEqual([[], true, 3]);
    expect(said(14)).toEqual([[], true, AT_ONCE]);
    expect(said(3, undefined, ORLEANS, TOURS)).toEqual([[], false, 0]);
  });
  /** Every sixth hour, the one that is looked at, carries who has made less than `km` of his way in it on to that. */
  const on = (km: number): ((w: World, ids: readonly number[]) => void) => {
    const was = new Map<number, number>();
    return (w, ids) => {
      const f = w.formations.cols;
      const { grid } = navOf(w);
      for (const g of ids) {
        const route = w.paths.get(g);
        if (!route) continue;
        const long = (k: number): number => {
          const [a, b] = [route[k]!, route[k + 1]!];
          const [ay, by] = [Math.floor(a / grid.w), Math.floor(b / grid.w)];
          return stepKm(grid, Math.min(ay, by), (b % grid.w) - (a % grid.w), by - ay);
        };
        let done = f.stepFrac[g]! * long(f.pathStep[g]!);
        for (let k = 0; k < f.pathStep[g]!; k++) done += long(k);
        if (w.tick % 6 === 1 && was.has(g) && done < was.get(g)! + km) {
          done = was.get(g)! + km;
          let k = 0;
          let left = done;
          for (; k + 2 < route.length && left >= long(k); k++) left -= long(k);
          [f.pathStep[g], f.stepFrac[g]] = [k, Math.min(1, left / long(k))];
        }
        was.set(g, done);
      }
    };
  };
  /** In an hour more than the feet's 1.2 km, and less than the 4.5 of a train from Nantes to Strasbourg. */
  const BY_TRAIN = 4;
  it('over the land of a state with no railways, that another holds, or that is the enemy\'s', () => {
    const carried = on(BY_TRAIN);
    expect(said(3, (w, ids) => { w.nations.cols.tech0[FRA] = 0; carried(w, ids); })[0]).toEqual(['train']);
    /**
     * At war with a Prussia that has no army, which holds the land about the corps (`own`: by right too) as the second hour that is looked at opens, as it ends, or both; in an hour for
     * which it holds it no train goes of itself, so the corps is carried on.
     */
    const held = (own: boolean, opens = true, ends = true): [lines: string[], seen: boolean, most: number] => {
      const mine: number[] = [];
      const carry = on(BY_TRAIN);
      const to = (w: World, n: number, about = 0): void => {
        const [x, y] = [w.formations.cols.x[about]!, w.formations.cols.y[about]!].map(Math.floor) as [number, number];
        if (mine.length === 0) for (let i = 0; i < w.cells.owner.length; i++) if (w.cells.owner[i] === FRA && Math.hypot((i % w.cells.w) - x, Math.floor(i / w.cells.w) - y) < 4) mine.push(i);
        for (const i of mine) {
          w.cells.controller[i] = n;
          if (own) w.cells.owner[i] = n;
        }
      };
      return said(3, (w, ids) => {
        grantTechs(w, PRE, RAILWAYS);
        if (!w.wars.atWar(FRA, PRE)) w.wars.start([PRE], [FRA], w.tick);
        for (const g of w.formations.ids()) if (w.formations.cols.nation[g] === PRE) w.formations.remove(g);
        if (w.tick === 6 && opens) to(w, PRE, ids[0]);
        if (opens && w.tick < 8) carry(w, ids);
        if (w.tick === 7) to(w, ends ? PRE : FRA, ids[0]);
      }, undefined, undefined, (w) => void (w.tick === 7 && to(w, FRA)));
    };
    expect(held(false)[0]).toEqual(['train']);
    expect(held(true)[0]).toEqual(['train']);
    // Taken after the march, or given back before it: no fault.
    expect(held(false, false, true)).toEqual([[], true, 3]);
    expect(held(false, true, false)[0]).toEqual([]);
  });
  it('where an enemy stood; on a short way; more than the lines carry; and faster than they do', () => {
    const PRUSSIA = TEMPLATES_1848.findIndex((q) => q.id === 'line_division');
    const carried = on(BY_TRAIN);
    const beside = (w: World, ids: readonly number[]): void => {
      if (!w.wars.atWar(FRA, PRE)) w.wars.start([PRE], [FRA], w.tick);
      carried(w, ids);
    };
    /** A Prussian division where the first of them is, from before the hour: the train is there all the same. */
    const stands = (w: World): void => {
      const f = w.formations.cols;
      for (const g of w.formations.ids()) if (f.nation[g] === PRE) w.formations.remove(g);
      const first = w.formations.ids().find((g) => f.nation[g] === FRA && f.moving[g] === 1 && w.paths.get(g)!.length > 6);
      if (first === undefined || w.tick % 6 !== 0) return;
      const g = w.formations.create();
      [f.nation[g], f.template[g], f.x[g], f.y[g], f.supply[g], f.org[g]] = [PRE, PRUSSIA, f.x[first]!, f.y[first]!, 1, 1];
      equipFormation(w, g, PRUSSIA);
    };
    expect(said(1, beside, undefined, undefined, stands)[0]).toContain('train');
    // Who is carried on a way of a hundred kilometres, and whom the lines have no place for.
    expect(said(2, on(BY_TRAIN), ORLEANS, TOURS)[0]).toEqual(['train']);
    expect(said(14, on(BY_TRAIN))[0]).toEqual(['places']);
    expect(said(2, on(6))[0]).toEqual(['train']);
  });
  it('a march round a bay, or with another order on the way, is no train', () => {
    // Its place on the map alone is shifted, by as much as nearly half a cell: of its route it has made what its feet have.
    const shifted = (w: World, ids: readonly number[]): void => {
      if (w.tick % 6 === 1) for (const g of ids) w.formations.cols.x[g] = w.formations.cols.x[g]! + 0.4;
    };
    expect(said(3, shifted, ORLEANS, TOURS)).toEqual([[], false, 0]);
    // Ordered elsewhere in every hour that is looked at, it is set back into the middle of its cell.
    let orders = 0;
    const turned = (w: World, ids: readonly number[]): void => {
      if (w.tick % 6 !== 1) return;
      const [x, y] = cellOf(TOURS[0], TOURS[1], w.cells.w, w.cells.h).map(Math.floor) as [number, number];
      for (const g of ids) if (orderMove(w, g, x + 0.5 + (w.tick % 12 === 1 ? 1 : 0), y + 0.5)) orders++;
    };
    expect(said(3, turned, ORLEANS, TOURS)).toEqual([[], false, 0]);
    expect(orders).toBeGreaterThan(20);
  });
});
