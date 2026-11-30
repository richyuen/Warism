import { describe, expect, it } from 'vitest';
import { dayOfIso } from '../../src/shared/calendar';
import { unproject } from '../../src/sim/data/projection';
import type { TimelineEvent, TimelineFile } from '../../src/sim/data/schemas';
import { neighbours4 } from '../../src/sim/nav/grid';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { destroyFormation } from '../../src/sim/systems/elements';
import { Domain, type World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R252 (ADR-1187; found by R247's read). The armies the timeline lands in Normandy stood there from September 1944
// to May 1945: the front in the West is frozen and an ally's, France's, so no planner of theirs has a sector there (ADR-971),
// and the timeline gave them no order after their last stage. Now it does: to the Moselle and northern Belgium as France
// is freed, and the Americans to the Saar and the Rhine with Alsace and Lorraine. Told by the timeline's own arrivals and
// orders, run on a world whose front with Germany is France's and frozen, the planners at work.

type Of<K extends TimelineEvent['kind']> = Extract<TimelineEvent, { kind: K }>;
const { w: W, h: H } = SIZE_1938;
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const [FRA, GER, BEL] = [id('FRA'), id('GER'), id('BEL')];
const ARMIES = ['USA', 'ENG', 'CAN'];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

const events = TIMELINE_1938H.events;
/** The armies set down in Normandy in the summer of 1944, and the orders to march of that autumn. */
const LANDED = events.filter((e): e is Of<'forces'> => e.kind === 'forces' && ARMIES.includes(e.nation) && e.date >= '1944-06-05' && e.date < '1944-09-01' && Math.abs(e.at[0]) < 2 && Math.abs(e.at[1] - 49) < 1);
const ORDERS = events.filter((e): e is Of<'redeploy'> => e.kind === 'redeploy' && ARMIES.includes(e.nation) && e.date >= '1944-09-01' && e.date < '1945-01-01');
/** The autumn's land that is Germany's until a stage gives it to France: Alsace and Lorraine. */
const ALSACE = events.find((e): e is Of<'transfer'> => e.kind === 'transfer' && e.note === 'Alsace and Lorraine')!;

type Event = TimelineFile['events'][number];
/** The days of the autumn of 1944 told in January to March 1938: 15 September its 10 January. */
const FIRST = dayOfIso('1944-09-15') - 9;
const day = (iso: string): string => new Date(Date.UTC(1938, 0, 1 + dayOfIso(iso) - FIRST)).toISOString().slice(0, 10);
const tickOf = (iso: string): number => (dayOfIso(iso) - FIRST) * 24;

/** The world of the events a day in: France and Belgium (freed days before, R255) at war with Germany beside the three, the front frozen, their armies in Normandy. */
function world(): Sim {
  const told: Event[] = [
    { date: '1938-01-01', kind: 'war', attackers: ['GER'], defenders: ['FRA', 'BEL', ...ARMIES] },
    { date: '1938-01-02', kind: 'hold', sides: [['GER'], ['FRA', 'BEL', ...ARMIES]], until: '1939-01-01' },
    ...LANDED.map((e) => ({ date: '1938-01-02', hour: 1, kind: e.kind, nation: e.nation, template: e.template, count: e.count, at: e.at })),
    ...ORDERS.map((e) => ({ ...e, date: day(e.date) })),
  ];
  const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(W) }, { events: told });
  sim.step(30, quiet);
  // No wings: their strikes would move the war.
  for (const [wing] of [...sim.world.wingBase]) destroyFormation(sim.world, wing);
  expect(sim.world.frozenFront(FRA, GER)).toBe(true);
  return sim;
}

const geo = (w: World, f: number): [number, number] => unproject(w.formations.cols.x[f]! / W, w.formations.cols.y[f]! / H);
const km = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]): number => {
  const r = Math.PI / 180;
  const q = Math.sin(((b - d) * r) / 2) ** 2 + Math.cos(b * r) * Math.cos(d * r) * Math.sin(((a - c) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(q));
};
/** The line in the West: Germany's cells beside France's. */
function line(w: World): [number, number][] {
  const out: [number, number][] = [];
  const { controller } = w.cells;
  for (let c = 0; c < controller.length; c++) {
    if (controller[c] !== GER || !neighbours4(c, W, H, w.settings.loopingMap, []).some((q) => controller[q] === FRA)) continue;
    const [lon, lat] = unproject(((c % W) + 0.5) / W, (Math.floor(c / W) + 0.5) / H);
    out.push([lon, lat]);
  }
  return out;
}
/** A nation's land formations on France's ground, Belgium's or Germany's, with how far each stands from the line. */
function inTheWest(w: World, tag: string): { f: number; km: number; on: number }[] {
  const c = w.formations.cols;
  const l = line(w);
  const out: { f: number; km: number; on: number }[] = [];
  w.formations.forEach((f) => {
    if (c.nation[f] !== id(tag) || w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const on = w.cells.controller[Math.floor(c.y[f]!) * W + Math.floor(c.x[f]!)]!;
    const p = geo(w, f);
    if ((on === FRA || on === BEL || on === GER) && p[0] > -6 && p[0] < 12 && p[1] > 42 && p[1] < 52) out.push({ f, km: l.reduce((m, q) => Math.min(m, km(p, q)), Infinity), on });
  });
  return out;
}
const landed = (tag: string): number => LANDED.filter((e) => e.nation === tag).reduce((n, e) => n + e.count, 0);

describe('the armies of Normandy in the autumn of 1944 (ROADMAP R252)', () => {
  it('the Americans stand by the line with Germany three weeks after the first order and a week after the last, and stay', () => {
    const sim = world();
    const w = sim.world;
    const there = (): string => {
      const l = inTheWest(w, 'USA');
      return `${l.length} in the West, ${l.filter((x) => x.km <= 200).length} within 200 km of the line, ${l.filter((x) => x.km <= 60).length} within 60, ${l.filter((x) => x.on === FRA).length} on France's ground`;
    };
    const n = landed('USA');
    expect(n).toBeGreaterThanOrEqual(15);
    expect(there()).toBe(`${n} in the West, 0 within 200 km of the line, 0 within 60, ${n} on France's ground`);
    sim.step(tickOf('1944-10-06') - sim.tick, quiet);
    expect(there()).toMatch(new RegExp(`^${n} in the West, ${n} within 200 km of the line`));
    sim.step(tickOf('1944-11-30') - sim.tick, quiet);
    const near = `${n} in the West, ${n} within 200 km of the line, ${n} within 60, ${n} on France's ground`;
    expect(there()).toBe(near);
    // The last of them come to their places.
    sim.step(tickOf('1944-12-05') - sim.tick, quiet);
    const at = (): string => inTheWest(w, 'USA').map(({ f }) => `${f} ${geo(w, f).map((v) => v.toFixed(2)).join(',')}`).join(' ');
    const stood = at();
    // To a day before the year's end told here: the planners, who have no sector of theirs there, leave them be.
    sim.step(tickOf('1945-01-01') - sim.tick, quiet);
    expect(at()).toBe(stood);
    expect(there()).toBe(near);
    expect(w.track!.ended).toBe(false);
  });

  it('the British and the Canadians go to northern Belgium, at war with Germany since R255, and stay', () => {
    const sim = world();
    const w = sim.world;
    // North of Brussels, from Ghent to Hasselt, on Belgium's ground.
    const north = (tag: string): number => inTheWest(w, tag).filter(({ f, on }) => { const [lon, lat] = geo(w, f); return on === BEL && lat > 50.8 && lon > 3.5 && lon < 6; }).length;
    for (const tag of ['ENG', 'CAN']) expect(`${tag} ${north(tag)}`).toBe(`${tag} 0`);
    sim.step(tickOf('1944-10-06') - sim.tick, quiet);
    for (const tag of ['ENG', 'CAN']) expect(`${tag} ${north(tag)}`).toBe(`${tag} ${landed(tag)}`);
    sim.step(tickOf('1944-12-01') - sim.tick, quiet);
    for (const tag of ['ENG', 'CAN']) expect(`${tag} ${north(tag)}`).toBe(`${tag} ${landed(tag)}`);
  });

  it('each order is given as the land falls, and none takes an army over the Channel', () => {
    expect(ORDERS.map((e) => `${e.nation} ${e.date}`)).toEqual(['USA 1944-09-15', 'ENG 1944-09-15', 'CAN 1944-09-15', 'USA 1944-11-23']);
    const freed = events.findIndex((e) => e.kind === 'transfer' && e.note === 'France freed: the Provisional Government');
    const alsace = events.indexOf(ALSACE);
    const inside = ([x, y]: readonly [number, number], ring: readonly (readonly [number, number])[]): boolean => {
      let on = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [[xi, yi], [xj, yj]] = [ring[i]!, ring[j]!];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
      }
      return on;
    };
    for (const e of ORDERS) {
      expect(e.share).toBe(1);
      // After France is freed, on its road; November's after the stage that gives Alsace and Lorraine.
      expect(events.indexOf(e)).toBeGreaterThan(e.date < '1944-11-01' ? freed : alsace);
      // The ring takes no army in England.
      for (const [lon, lat] of e.from) expect(lat, `${lon},${lat}`).toBeLessThan(49.95);
      if (e.date >= '1944-11-01') for (const p of e.to) expect(inside(p, ALSACE.ring!) || p[0] < 6.5, `${p} not by the new line`).toBe(true);
    }
    // Every army landed is in the September orders' ring when it is given.
    for (const e of LANDED) {
      const order = ORDERS.find((o) => o.nation === e.nation)!;
      expect(inside(e.at, order.from), `${e.nation} at ${e.at}`).toBe(true);
    }
  });
});
